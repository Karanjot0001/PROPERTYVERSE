import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Crown,
  Home,
  Gamepad2,
  Trophy,
  User,
  BookOpen,
  Copy,
  LogOut,
  Building2,
  Dice5,
  ShoppingCart,
  ArrowLeftRight,
  Hammer,
  Landmark,
  BarChart3,
  Flag,
  MessageCircle,
  History,
  Zap,
  Handshake,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { getServerUrl, socket } from "../socket";
import PropertyManagerModal from "../components/PropertyManagerModal";
import TradeCenter from "../components/TradeCenter";
import TileInspectorModal from "../components/TileInspectorModal";
import CountryFlag from "../components/CountryFlag";
import {
  LeaderboardModal,
  ProfileModal,
  RulesModal,
  VictoryModal,
} from "../components/InfoModals";
import {
  isSoundMuted,
  playAuctionTick,
  playBuild,
  playCoin,
  playDiceRoll,
  playRentPay,
  playVictory,
  setSoundMuted,
  unlockAudio,
} from "../utils/sound";
import {
  PLAYER_COLORS,
  formatMoney,
  getBoardConfig,
  getBoardPosition,
  getTileColor,
} from "../data/board";
import {
  clearRoomSession,
  getPlayerId,
  getRoomSession,
  saveRoomSession,
} from "../utils/session";
import "./Game.css";

const DICE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export default function Game() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRoom = location.state?.room || null;
  const targetRoomCode = useMemo(() => {
    const fromUrl = searchParams.get("room")?.trim().toUpperCase();
    const fromState = initialRoom?.code;
    const fromSession = getRoomSession()?.roomCode;
    return fromUrl || fromState || fromSession || "";
  }, [searchParams, initialRoom]);

  const myPlayerId = getPlayerId();

  const [room, setRoom] = useState(initialRoom);
  const [rejoining, setRejoining] = useState(!initialRoom && Boolean(targetRoomCode));
  const [connected, setConnected] = useState(socket.connected);
  const [activeTab, setActiveTab] = useState("log");
  const [localNotices, setLocalNotices] = useState([]);
  const [chatMessage, setChatMessage] = useState("");
  const [rolling, setRolling] = useState(false);
  const [displayPositions, setDisplayPositions] = useState({});
  const [movingPlayers, setMovingPlayers] = useState({});
  const [actionError, setActionError] = useState("");
  const [auctionTime, setAuctionTime] = useState(0);
  const [auctionError, setAuctionError] = useState("");
  const [dismissedCardAt, setDismissedCardAt] = useState(null);
  const [showManager, setShowManager] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [counterTradeTarget, setCounterTradeTarget] = useState(null);
  const [dismissedTradeIds, setDismissedTradeIds] = useState([]);
  const [infoModal, setInfoModal] = useState(null);
  const [inspectedSpace, setInspectedSpace] = useState(null);
  const [highlightedPlayerId, setHighlightedPlayerId] = useState(null);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [turnTimeLeft, setTurnTimeLeft] = useState(0);

  const prevPositionsRef = useRef({});
  const animationTimersRef = useRef({});
  const prevMoneyRef = useRef(null);
  const prevWinnerRef = useRef(false);
  const prevDiceRef = useRef(null);
  const rolledLocallyRef = useRef(false);

  const players = useMemo(() => room?.players || [], [room?.players]);
  const game = room?.game;
  const activePlayer = players[game?.activePlayerIndex ?? 0];
  const me = players.find((p) => p.id === myPlayerId) || null;
  const isMyTurn = Boolean(me && activePlayer && activePlayer.id === me.id);
  const auction = game?.auction || null;
  const pendingDebt = game?.pendingDebt || null;
  const isMyDebt = Boolean(me && pendingDebt && pendingDebt.playerId === me.id);
  const pendingProperty =
    isMyTurn && game?.pendingPurchase != null && !auction && !pendingDebt
      ? game.pendingPurchase
      : null;
  const activeCard =
    game?.lastCard && game.lastCard.drawnAt !== dismissedCardAt
      ? game.lastCard
      : null;
  const canRollNow =
    isMyTurn &&
    !me?.bankrupt &&
    (!game?.hasRolled || Boolean(game?.canRollAgain)) &&
    !auction &&
    pendingProperty === null &&
    !pendingDebt &&
    !rolling;

  const boardConfig = useMemo(
    () => getBoardConfig(room?.mapSize || 40),
    [room?.mapSize]
  );
  const spaces = boardConfig.spaces;
  const boardSize = spaces.length;

  const board = useMemo(
    () =>
      spaces.map((space) => ({
        ...space,
        position: getBoardPosition(
          space.index,
          boardConfig.cols,
          boardConfig.rows
        ),
        stripColor: getTileColor(space),
      })),
    [spaces, boardConfig.cols, boardConfig.rows]
  );

  // Tile-by-tile pawn movement animation without stale closures.
  useEffect(() => {
    if (!players.length) return;

    players.forEach((player) => {
      const target = player.position ?? 0;
      const prev = prevPositionsRef.current[player.id];

      if (prev === undefined) {
        prevPositionsRef.current[player.id] = target;
        setDisplayPositions((curr) => ({ ...curr, [player.id]: target }));
        return;
      }

      if (prev !== target) {
        if (animationTimersRef.current[player.id]) {
          animationTimersRef.current[player.id].forEach(clearTimeout);
        }
        animationTimersRef.current[player.id] = [];

        const distance = (target - prev + boardSize) % boardSize;
        prevPositionsRef.current[player.id] = target;

        if (distance === 0) {
          setDisplayPositions((curr) => ({ ...curr, [player.id]: target }));
          return;
        }

        // If sent directly backwards or big jump, step smoothly (cap delay so long jumps stay snappy)
        const stepDelay = distance > 12 ? 55 : 140;
        setMovingPlayers((curr) => ({ ...curr, [player.id]: true }));

        for (let step = 1; step <= distance; step += 1) {
          const nextPos = (prev + step) % boardSize;
          const isFinalStep = step === distance;
          const timer = setTimeout(() => {
            setDisplayPositions((curr) => ({
              ...curr,
              [player.id]: nextPos,
            }));
            if (isFinalStep) {
              setMovingPlayers((curr) => ({ ...curr, [player.id]: false }));
            }
          }, step * stepDelay);
          animationTimersRef.current[player.id].push(timer);
        }
      }
    });
  }, [players, boardSize]);

  useEffect(() => {
    const timersMap = animationTimersRef.current;
    return () => {
      Object.values(timersMap).forEach((timers) => {
        timers.forEach(clearTimeout);
      });
    };
  }, []);

  // Socket connection, automatic rejoin on refresh/reconnect, and live updates.
  useEffect(() => {
    if (!targetRoomCode) return;

    const attemptRejoin = () => {
      socket.emit(
        "rejoin-room",
        { roomCode: targetRoomCode, playerId: myPlayerId },
        (response) => {
          setRejoining(false);
          if (!response?.success || !response.room) {
            if (response?.message === "Room no longer exists.") {
              clearRoomSession();
            }
            setActionError(
              response?.message || "Could not restore your game session."
            );
            return;
          }
          setRoom(response.room);
          setActionError("");
          saveRoomSession({ roomCode: response.room.code });
        }
      );
    };

    const handleConnect = () => {
      setConnected(true);
      attemptRejoin();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === "hidden") return;
      if (socket.connected) {
        attemptRejoin();
      } else {
        socket.connect();
      }
    };

    const handleRoomUpdate = (updatedRoom) => {
      if (updatedRoom?.code === targetRoomCode) {
        setRoom(updatedRoom);
      }
    };

    const handleGameUpdate = (updatedRoom) => {
      if (!updatedRoom || updatedRoom.code !== targetRoomCode) return;
      setRoom(updatedRoom);
      setActionError("");
      if (updatedRoom.game?.auction) {
        setAuctionError("");
      }
    };

    const handleGameStarted = (updatedRoom) => {
      if (updatedRoom?.code === targetRoomCode) {
        setRoom(updatedRoom);
      }
    };

    const handleGameEnded = (result) => {
      setLocalNotices((prev) => [
        ...prev,
        result?.message || "The game has ended.",
      ]);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room-updated", handleRoomUpdate);
    socket.on("game-updated", handleGameUpdate);
    socket.on("game-started", handleGameStarted);
    socket.on("game-ended", handleGameEnded);
    window.addEventListener("online", handleVisibilityOrOnline);
    document.addEventListener("visibilitychange", handleVisibilityOrOnline);

    // Keep Render server awake while a match is open
    const keepAliveTimer = setInterval(() => {
      fetch(`${getServerUrl()}/health`).catch(() => {});
    }, 3 * 60 * 1000);

    if (socket.connected) {
      attemptRejoin();
    } else {
      socket.connect();
    }

    return () => {
      clearInterval(keepAliveTimer);
      window.removeEventListener("online", handleVisibilityOrOnline);
      document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room-updated", handleRoomUpdate);
      socket.off("game-updated", handleGameUpdate);
      socket.off("game-started", handleGameStarted);
      socket.off("game-ended", handleGameEnded);
    };
  }, [targetRoomCode, myPlayerId]);

  // Auction countdown + auto-resync if auction stays at 0s due to brief drop.
  useEffect(() => {
    if (!auction?.endsAt) return;

    let lastSec = null;
    let resyncTriggered = false;
    const updateCountdown = () => {
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((auction.endsAt - now) / 1000));
      setAuctionTime(remaining);
      if (remaining > 0 && remaining <= 3 && remaining !== lastSec) {
        playAuctionTick();
      }
      if (now > auction.endsAt + 1500 && !resyncTriggered && targetRoomCode) {
        resyncTriggered = true;
        if (socket.connected) {
          socket.emit("rejoin-room", {
            roomCode: targetRoomCode,
            playerId: myPlayerId,
          });
        } else {
          socket.connect();
        }
      }
      lastSec = remaining;
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 200);
    return () => clearInterval(interval);
  }, [auction?.endsAt, targetRoomCode, myPlayerId]);

  // Turn timer countdown.
  useEffect(() => {
    if (!game?.turnEndsAt) return;
    const updateTurnTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((game.turnEndsAt - Date.now()) / 1000)
      );
      setTurnTimeLeft(remaining);
    };
    updateTurnTimer();
    const interval = setInterval(updateTurnTimer, 250);
    return () => clearInterval(interval);
  }, [game?.turnEndsAt]);

  // Sound feedback for balance changes, dice, and game victory.
  useEffect(() => {
    if (!me) return;
    if (prevMoneyRef.current !== null && me.money !== prevMoneyRef.current) {
      if (me.money > prevMoneyRef.current) playCoin();
      else playRentPay();
    }
    prevMoneyRef.current = me.money;
  }, [me]);

  useEffect(() => {
    const diceKey = game?.dice
      ? `${game.turnNumber}-${game.activePlayerIndex}-${game.dice.die1}-${game.dice.die2}-${game.doublesCount}`
      : null;
    if (diceKey && diceKey !== prevDiceRef.current) {
      if (rolledLocallyRef.current) {
        rolledLocallyRef.current = false;
      } else {
        playDiceRoll();
      }
      prevDiceRef.current = diceKey;
    }
  }, [game?.dice, game?.turnNumber, game?.activePlayerIndex, game?.doublesCount]);

  useEffect(() => {
    const hasWinner = Boolean(game?.winner);
    if (hasWinner && !prevWinnerRef.current) {
      playVictory();
    }
    prevWinnerRef.current = hasWinner;
  }, [game?.winner]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) {
      unlockAudio();
      playCoin();
    }
  };

  const toggleHighlightPlayer = (playerId) => {
    setHighlightedPlayerId((curr) => (curr === playerId ? null : playerId));
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setLocalNotices((prev) => [...prev, "Room code copied to clipboard."]);
    } catch {
      setLocalNotices((prev) => [...prev, `Room code: ${room.code}`]);
    }
  };

  const leaveGame = () => {
    socket.emit("leave-room", { roomCode: room.code }, () => {
      clearRoomSession();
      navigate("/");
    });
  };

  const rollDice = () => {
    if (!canRollNow) return;
    unlockAudio();

    if (!socket.connected) {
      setActionError("Reconnecting to game server...");
      socket.connect();
      return;
    }

    rolledLocallyRef.current = true;
    playDiceRoll();
    setActionError("");
    setRolling(true);

    socket.emit("roll-dice", { roomCode: room.code }, (response) => {
      setRolling(false);
      if (!response?.success) {
        setActionError(response?.message || "Dice roll was rejected.");
      }
    });
  };

  const payJailBail = () => {
    if (!isMyTurn || !me?.inJail) return;
    setActionError("");
    socket.emit("pay-jail-bail", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setActionError(response?.message || "Could not pay jail bail.");
      }
    });
  };

  const payPendingDebt = () => {
    if (!isMyDebt) return;
    setActionError("");
    socket.emit("pay-debt", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setActionError(response?.message || "Could not settle debt.");
      }
    });
  };

  const declareBankruptcy = () => {
    if (!me || me.bankrupt) return;
    setActionError("");
    socket.emit("declare-bankruptcy", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setActionError(response?.message || "Could not declare bankruptcy.");
      }
    });
  };

  const handleRematch = () => {
    socket.emit("rematch", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setActionError(response?.message || "Could not start rematch.");
      }
    });
  };

  const endTurn = () => {
    if (
      !isMyTurn ||
      !game?.hasRolled ||
      game?.canRollAgain ||
      auction ||
      pendingProperty !== null ||
      pendingDebt
    ) {
      return;
    }
    setActionError("");
    socket.emit("end-turn", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setActionError(response?.message || "Could not end turn.");
      }
    });
  };

  const buyProperty = () => {
    if (pendingProperty === null) return;
    unlockAudio();
    setActionError("");
    socket.emit(
      "buy-property",
      { roomCode: room.code, propertyIndex: pendingProperty },
      (response) => {
        if (!response?.success) {
          setActionError(response?.message || "Purchase failed.");
          return;
        }
        playBuild();
      }
    );
  };

  const startAuction = () => {
    if (pendingProperty === null) return;
    setActionError("");
    setAuctionError("");
    socket.emit(
      "start-auction",
      { roomCode: room.code, propertyIndex: pendingProperty },
      (response) => {
        if (!response?.success) {
          setActionError(response?.message || "Could not start auction.");
        }
      }
    );
  };

  const placeBid = (increment) => {
    if (!auction) return;
    setAuctionError("");
    socket.emit(
      "place-bid",
      { roomCode: room.code, increment },
      (response) => {
        if (!response?.success) {
          setAuctionError(response?.message || "Bid rejected.");
        }
      }
    );
  };

  const passAuction = () => {
    if (!auction) return;
    setAuctionError("");
    socket.emit("pass-auction", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setAuctionError(response?.message || "Could not pass auction.");
      }
    });
  };

  const sendMessage = (event) => {
    event.preventDefault();
    const text = chatMessage.trim();
    if (!text) return;
    socket.emit("send-chat", { roomCode: room.code, text }, (res) => {
      if (!res?.success) {
        setActionError(res?.message || "Could not send chat message.");
        return;
      }
      setChatMessage("");
    });
  };

  const formatTime = (ts) => {
    if (!ts) return "";
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (rejoining) {
    return (
      <main className="game-error">
        <h2>Reconnecting to Room {targetRoomCode}...</h2>
        <p>Restoring your live game state.</p>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="game-error">
        <h2>Game room not found</h2>
        <p>{actionError || "Please create or join a room again."}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {targetRoomCode && (
            <button
              onClick={() => {
                setRejoining(true);
                socket.emit(
                  "rejoin-room",
                  { roomCode: targetRoomCode, playerId: myPlayerId },
                  (res) => {
                    setRejoining(false);
                    if (res?.success && res.room) {
                      setRoom(res.room);
                      setActionError("");
                    } else {
                      setActionError(res?.message || "Room unavailable.");
                    }
                  }
                );
              }}
            >
              Retry Reconnect
            </button>
          )}
          <button onClick={() => navigate("/")}>Back to Home</button>
        </div>
      </main>
    );
  }

  const logItems = [
    ...(game?.logs?.slice().reverse() || []),
    ...localNotices.map((text, i) => ({ id: `local_${i}`, text, timestamp: null })),
  ];
  const chatMessages = game?.chat || [];
  const incomingTrades = (game?.trades || []).filter(
    (t) => t.status === "pending" && t.toPlayerId === myPlayerId
  );
  const incomingTradeCount = incomingTrades.length;
  const alertIncomingTrade =
    incomingTrades.find((t) => !dismissedTradeIds.includes(t.id)) || null;

  const respondTradeOffer = (tradeId, accept) => {
    socket.emit("respond-trade", { roomCode: room.code, tradeId, accept }, (res) => {
      if (!res?.success) {
        setActionError(res?.message || "Could not respond to trade.");
      }
    });
  };

  const hasPassedAuction = Boolean(
    me && auction?.passedPlayers?.includes(me.id)
  );
  const isHighestBidder = Boolean(
    me && auction?.highestBidderId === me.id
  );
  const nextBidBase = auction
    ? auction.highestBidderId
      ? auction.currentBid
      : auction.startingPrice
    : 0;

  return (
    <main className="game-page">
      {/* PROPERTY MANAGER MODAL */}
      {showManager && (
        <PropertyManagerModal
          roomCode={room.code}
          mapSize={boardConfig.mapSize}
          allowMortgage={room.settings?.allowMortgage !== false}
          me={me}
          propertyStates={game?.propertyStates}
          onClose={() => setShowManager(false)}
        />
      )}

      {/* FULL TRADE CENTER MODAL */}
      {showTradeModal && (
        <div
          className="property-modal-overlay"
          onClick={() => {
            setShowTradeModal(false);
            setCounterTradeTarget(null);
          }}
        >
          <div
            className="property-modal manager-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="manager-header">
              <div>
                <span className="modal-eyebrow">PLAYER TRADING</span>
                <h2 style={{ margin: 0 }}>Trade Center</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => {
                  setShowTradeModal(false);
                  setCounterTradeTarget(null);
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div className="info-scroll">
              <TradeCenter
                key={counterTradeTarget?.id || "default-trade"}
                roomCode={room.code}
                mapSize={boardConfig.mapSize}
                players={players}
                me={me}
                trades={game?.trades}
                initialCounterTrade={counterTradeTarget}
                isModal
              />
            </div>
          </div>
        </div>
      )}

      {/* INCOMING TRADE OFFER NOTIFICATION MODAL */}
      {alertIncomingTrade &&
        !showTradeModal &&
        pendingProperty === null &&
        !auction && (
          <div className="property-modal-overlay">
            <div className="property-modal">
              <span className="modal-eyebrow">
                INCOMING TRADE OFFER
                {(alertIncomingTrade.negotiationRound || 1) > 1
                  ? ` · ROUND ${alertIncomingTrade.negotiationRound}`
                  : ""}
              </span>
              <Handshake size={38} color="#00d9ff" />
              <h2>
                {players.find((p) => p.id === alertIncomingTrade.fromPlayerId)?.name ||
                  "A player"}{" "}
                {(alertIncomingTrade.negotiationRound || 1) > 1
                  ? "sent a counter-offer!"
                  : "wants to trade!"}
              </h2>

              <div className="trade-alert-box">
                <div>
                  <strong>You Receive:</strong>{" "}
                  {alertIncomingTrade.offerCash > 0
                    ? formatMoney(alertIncomingTrade.offerCash)
                    : ""}
                  {alertIncomingTrade.offerCash > 0 &&
                  alertIncomingTrade.offerProperties.length > 0
                    ? " + "
                    : ""}
                  {alertIncomingTrade.offerProperties.length > 0
                    ? alertIncomingTrade.offerProperties
                        .map((idx) => spaces[idx]?.name || `#${idx}`)
                        .join(", ")
                    : alertIncomingTrade.offerCash === 0
                      ? "Nothing"
                      : ""}
                </div>
                <div>
                  <strong>You Give:</strong>{" "}
                  {alertIncomingTrade.requestCash > 0
                    ? formatMoney(alertIncomingTrade.requestCash)
                    : ""}
                  {alertIncomingTrade.requestCash > 0 &&
                  alertIncomingTrade.requestProperties.length > 0
                    ? " + "
                    : ""}
                  {alertIncomingTrade.requestProperties.length > 0
                    ? alertIncomingTrade.requestProperties
                        .map((idx) => spaces[idx]?.name || `#${idx}`)
                        .join(", ")
                    : alertIncomingTrade.requestCash === 0
                      ? "Nothing"
                      : ""}
                </div>
              </div>

              <button
                type="button"
                className="buy-property-modal"
                onClick={() => respondTradeOffer(alertIncomingTrade.id, true)}
              >
                Accept Trade
              </button>
              <button
                type="button"
                className="negotiate-trade-modal"
                onClick={() => {
                  setCounterTradeTarget(alertIncomingTrade);
                  setShowTradeModal(true);
                }}
              >
                <ArrowLeftRight size={16} /> Negotiate / Counter-Offer
              </button>
              <button
                type="button"
                className="start-auction-modal"
                onClick={() => respondTradeOffer(alertIncomingTrade.id, false)}
              >
                Decline Trade
              </button>
              <button
                type="button"
                className="trade-later-btn"
                onClick={() =>
                  setDismissedTradeIds((prev) => [...prev, alertIncomingTrade.id])
                }
              >
                View in Trades Tab
              </button>
            </div>
          </div>
        )}

      {/* NAVBAR INFO MODALS */}
      {infoModal === "rules" && (
        <RulesModal onClose={() => setInfoModal(null)} />
      )}
      {infoModal === "leaderboard" && (
        <LeaderboardModal
          mapSize={boardConfig.mapSize}
          players={players}
          propertyStates={game?.propertyStates}
          onClose={() => setInfoModal(null)}
        />
      )}
      {infoModal === "profile" && (
        <ProfileModal
          me={me}
          playerId={myPlayerId}
          onClose={() => setInfoModal(null)}
        />
      )}

      {/* VICTORY MODAL */}
      {game?.winner && (
        <VictoryModal
          winner={game.winner}
          isHost={room.hostId === myPlayerId}
          onRematch={handleRematch}
          onLeave={leaveGame}
        />
      )}

      {/* TILE INSPECTOR MODAL (click any tile on board) */}
      {inspectedSpace && (
        <TileInspectorModal
          space={inspectedSpace}
          propertyState={game?.propertyStates?.[inspectedSpace.index]}
          owner={players.find(
            (p) => p.id === game?.propertyStates?.[inspectedSpace.index]?.ownerId
          )}
          jackpotPool={game?.jackpotPool || 0}
          vacationJackpotEnabled={Boolean(room.settings?.vacationJackpot)}
          onClose={() => setInspectedSpace(null)}
        />
      )}

      {/* CARD EVENT POPUP */}
      {activeCard && !pendingProperty && !auction && (
        <div className="property-modal-overlay">
          <div className="property-modal card-event-modal">
            <span className="modal-eyebrow">
              {activeCard.deck === "surprise" ? "SURPRISE CARD" : "TREASURE CARD"}
            </span>
            <div className="card-event-icon">
              {activeCard.deck === "surprise" ? "?" : "🎁"}
            </div>
            <h2>{activeCard.title}</h2>
            <p className="card-player-tag">Drawn by {activeCard.playerName}</p>
            <p>{activeCard.description}</p>
            <button
              className="buy-property-modal"
              onClick={() => setDismissedCardAt(activeCard.drawnAt)}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* PROPERTY PURCHASE POPUP */}
      {pendingProperty !== null && spaces[pendingProperty] && (
        <div className="property-modal-overlay">
          <div className="property-modal">
            <span className="modal-eyebrow">PROPERTY AVAILABLE</span>
            {spaces[pendingProperty].countryCode ? (
              <div className="modal-flag">
                <CountryFlag
                  code={spaces[pendingProperty].countryCode}
                  className="modal-country-flag"
                />
              </div>
            ) : (
              <Building2 size={42} />
            )}
            <h2>{spaces[pendingProperty].name}</h2>
            <div className="modal-price">
              {formatMoney(spaces[pendingProperty].price)}
            </div>
            <p>
              You landed on an unowned property. Would you like to buy it or
              start an auction?
            </p>

            <button
              className="buy-property-modal"
              onClick={buyProperty}
              disabled={(me?.money ?? 0) < spaces[pendingProperty].price}
            >
              <ShoppingCart size={17} /> Buy Property
            </button>

            <button className="start-auction-modal" onClick={startAuction}>
              <Flag size={17} /> Start Auction
            </button>
          </div>
        </div>
      )}

      {/* LIVE AUCTION POPUP */}
      {auction && (
        <div className="property-modal-overlay">
          <div className="property-modal auction-modal">
            <span className="modal-eyebrow">LIVE PROPERTY AUCTION</span>
            {spaces[auction.propertyIndex]?.countryCode && (
              <div className="modal-flag">
                <CountryFlag
                  code={spaces[auction.propertyIndex].countryCode}
                  className="modal-country-flag"
                />
              </div>
            )}
            <h2>{auction.propertyName}</h2>
            <div className="auction-original-price">
              Original Price:{" "}
              <strong>
                {formatMoney(
                  auction.originalPrice ?? spaces[auction.propertyIndex]?.price
                )}
              </strong>
            </div>

            <p>
              {auction.highestBidderId ? "Current highest bid" : "Starting price"}
            </p>
            <div className="modal-price">
              {formatMoney(auction.currentBid)}
            </div>

            <p>
              Highest bidder:{" "}
              <strong>{auction.highestBidderName || "No bids yet"}</strong>
            </p>

            <div className="auction-countdown">
              {auction?.endsAt ? auctionTime : 0}s
            </div>
            <p>Time remaining to place your bid</p>

            {auctionError && <p className="auction-error">{auctionError}</p>}

            <div className="auction-bid-buttons">
              {[5, 10, 100].map((increment) => (
                <button
                  key={increment}
                  onClick={() => placeBid(increment)}
                  disabled={
                    !me ||
                    me.bankrupt ||
                    isHighestBidder ||
                    hasPassedAuction ||
                    (me.money ?? 0) < nextBidBase + increment
                  }
                >
                  +{formatMoney(increment)}
                </button>
              ))}
            </div>

            <button
              className="start-auction-modal"
              onClick={passAuction}
              disabled={!me || me.bankrupt || isHighestBidder || hasPassedAuction}
            >
              {hasPassedAuction ? "Passed" : "Pass Auction"}
            </button>
          </div>
        </div>
      )}

      <header className="game-navbar">
        <div className="game-brand">
          <span className="brand-building">🏙️</span>
          <div>
            <h1>PROPERTYVERSE</h1>
            <p>Buy · Trade · Build · Dominate</p>
          </div>
        </div>

        <nav className="game-nav-links">
          <button onClick={() => navigate("/")}>
            <Home size={17} /> Home
          </button>
          <button className={!infoModal ? "selected" : ""} onClick={() => setInfoModal(null)}>
            <Gamepad2 size={17} /> Play
          </button>
          <button
            className={infoModal === "leaderboard" ? "selected" : ""}
            onClick={() => setInfoModal("leaderboard")}
          >
            <Trophy size={17} /> Leaderboard
          </button>
          <button
            className={infoModal === "profile" ? "selected" : ""}
            onClick={() => setInfoModal("profile")}
          >
            <User size={17} /> Profile
          </button>
          <button
            className={infoModal === "rules" ? "selected" : ""}
            onClick={() => setInfoModal("rules")}
          >
            <BookOpen size={17} /> Rules
          </button>
        </nav>

        <div className="game-room-info">
          <button
            type="button"
            className="room-chip sound-toggle-btn"
            onClick={toggleMute}
            title={muted ? "Unmute sound effects" : "Mute sound effects"}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button className="room-chip" onClick={copyCode}>
            <span
              className={`online-dot ${connected ? "" : "offline-dot"}`}
            />
            Room: {room.code}
            <Copy size={15} />
          </button>

          <span className="players-chip">Players: {players.length}/6</span>

          <button className="leave-button" onClick={leaveGame}>
            <LogOut size={16} /> Leave
          </button>
        </div>
      </header>

      <div className="game-layout">
        <aside className="game-left">
          <section className="game-panel">
            <h2>Players ({players.length}/6)</h2>

            <div className="game-player-list">
              {players.map((player, index) => {
                let propertyWorth = 0;
                for (const idx of player.properties || []) {
                  const sp = spaces[idx];
                  const st = game?.propertyStates?.[idx];
                  if (!sp) continue;
                  propertyWorth += st?.mortgaged
                    ? Math.floor(sp.price / 2)
                    : sp.price;
                  if (sp.houseCost && st?.houses) {
                    propertyWorth += st.houses * sp.houseCost;
                  }
                }
                const totalWorth = player.bankrupt
                  ? 0
                  : Number(player.money ?? 0) + propertyWorth;
                const isHighlighted = highlightedPlayerId === player.id;

                return (
                  <div
                    className={`game-player-card ${
                      index === game?.activePlayerIndex ? "active-player" : ""
                    } ${isHighlighted ? "player-highlighted" : ""}`}
                    key={player.id}
                    onClick={() => toggleHighlightPlayer(player.id)}
                    title={
                      isHighlighted
                        ? "Click again to clear property highlight"
                        : `Click to highlight ${player.name}'s properties`
                    }
                    style={{
                      "--player-color": player.color || PLAYER_COLORS[index % 6],
                    }}
                  >
                    <div className="game-avatar">
                      {player.name?.charAt(0).toUpperCase()}
                    </div>

                    <div className="game-player-details">
                      <strong>
                        {player.name}
                        {player.id === myPlayerId ? " (You)" : ""}
                      </strong>
                      <span>
                        {player.bankrupt
                          ? "Bankrupt"
                          : player.connected === false
                            ? "Reconnecting..."
                            : player.inJail
                              ? `In Jail (${player.jailTurns || 0}/3)`
                              : player.isHost
                                ? "Room Host"
                                : `Player ${index + 1}`}
                      </span>
                      <b>{formatMoney(player.money ?? 1500)}</b>
                      <small className="player-worth-line">
                        Props: {formatMoney(propertyWorth)} · Net:{" "}
                        {formatMoney(totalWorth)}
                      </small>
                    </div>

                    {index === game?.activePlayerIndex && (
                      <span className="your-turn-tag">
                        {player.id === myPlayerId ? "YOUR TURN" : "TURN"}
                      </span>
                    )}

                    {player.isHost && (
                      <Crown size={17} className="player-crown" />
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="game-panel property-overview">
            <h2>Property Overview</h2>
            <p>
              {highlightedPlayerId
                ? "Click the highlighted player again to reset"
                : "Click a player to highlight their properties"}
            </p>

            {players.some((player) => player.properties?.length) ? (
              players.map((player) =>
                player.properties?.length ? (
                  <div
                    className={`owned-property-group ${
                      highlightedPlayerId === player.id
                        ? "player-highlighted"
                        : ""
                    }`}
                    key={player.id}
                    onClick={() => toggleHighlightPlayer(player.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <strong style={{ color: player.color }}>
                      {player.name}
                    </strong>
                    {player.properties.map((propertyIndex) => (
                      <div className="owned-property" key={propertyIndex}>
                        {spaces[propertyIndex]?.countryCode && (
                          <CountryFlag
                            code={spaces[propertyIndex].countryCode}
                            className="inline-flag"
                          />
                        )}{" "}
                        {spaces[propertyIndex]?.name}
                      </div>
                    ))}
                  </div>
                ) : null
              )
            ) : (
              <div className="property-empty">
                <Building2 size={28} />
                <span>No properties purchased yet</span>
              </div>
            )}
          </section>
        </aside>

        <section className="board-section">
          <div
            className={`property-board board-size-${boardConfig.mapSize}`}
            style={{
              "--board-cols": boardConfig.cols,
              "--board-rows": boardConfig.rows,
            }}
          >
            {board.map((space) => {
              const propState = game?.propertyStates?.[space.index];
              const ownerId = propState?.ownerId;
              const owner = ownerId
                ? players.find((p) => p.id === ownerId)
                : players.find((p) => p.properties?.includes(space.index));
              const houses = propState?.houses || 0;
              const isMortgaged = Boolean(propState?.mortgaged);
              const hasActivePawn = players.some((player) => {
                const pos = displayPositions[player.id] ?? player.position ?? 0;
                return (
                  pos === space.index &&
                  (player.id === activePlayer?.id || movingPlayers[player.id])
                );
              });

              const isFocusActive = Boolean(highlightedPlayerId);
              const isFocusOwned =
                isFocusActive && owner?.id === highlightedPlayerId;
              const isDimmed = isFocusActive && !isFocusOwned;

              return (
                <div
                  className={`board-tile tile-${space.type} ${
                    owner ? "tile-owned" : ""
                  } ${isMortgaged ? "tile-mortgaged" : ""} ${
                    hasActivePawn ? "tile-has-active-pawn" : ""
                  } ${isFocusOwned ? "tile-focus-owned" : ""} ${
                    isDimmed ? "tile-dimmed" : ""
                  }`}
                  key={space.index}
                  onClick={() => setInspectedSpace(space)}
                  title={`Click to inspect ${space.name}`}
                  style={{
                    ...space.position,
                    "--tile-color": space.stripColor,
                    "--owner-color": owner?.color || "transparent",
                  }}
                >
                  {space.type === "corner" ? (
                    <div className="corner-content">
                      <span>{space.icon}</span>
                      <strong>{space.name}</strong>
                      {space.id === "vacation" &&
                        room.settings?.vacationJackpot &&
                        (game?.jackpotPool || 0) > 0 && (
                          <span className="jackpot-badge">
                            {formatMoney(game.jackpotPool)}
                          </span>
                        )}
                    </div>
                  ) : (
                    <>
                      {space.type === "property" && (
                        <span
                          className="tile-group-dot"
                          title={`${space.group} group`}
                        />
                      )}
                      {houses > 0 && (
                        <div className="tile-buildings" title={houses === 5 ? "Hotel" : `${houses} houses`}>
                          {houses === 5 ? (
                            <span className="hotel-pip">H</span>
                          ) : (
                            Array.from({ length: houses }, (_, i) => (
                              <span className="house-pip" key={i} />
                            ))
                          )}
                        </div>
                      )}
                      {isMortgaged && <span className="tile-mortgaged-tag">M</span>}
                      <span className="tile-icon">
                        {space.countryCode ? (
                          <CountryFlag
                            code={space.countryCode}
                            className="tile-flag-svg"
                            title={space.name}
                          />
                        ) : (
                          space.icon ||
                          (space.type === "airport"
                            ? "✈"
                            : space.type === "utility"
                              ? "⚡"
                              : space.type === "tax"
                                ? "▤"
                                : "●")
                        )}
                      </span>
                      <strong>{space.name}</strong>
                      {(space.price || space.taxAmount) && (
                        <b>{formatMoney(space.price || space.taxAmount)}</b>
                      )}
                    </>
                  )}

                  <div className="tile-pawns">
                    {players.map((player, playerIndex) => {
                      const position =
                        displayPositions[player.id] ?? player.position ?? 0;
                      const isMoving = Boolean(movingPlayers[player.id]);
                      const showArrow = isMoving || player.id === activePlayer?.id;

                      return position === space.index ? (
                        <span
                          className={`mini-pawn ${isMoving ? "pawn-moving" : ""}`}
                          key={player.id}
                          title={player.name}
                          style={{
                            color: player.color || PLAYER_COLORS[playerIndex % 6],
                            borderColor:
                              player.color || PLAYER_COLORS[playerIndex % 6],
                          }}
                        >
                          {showArrow && (
                            <span className="pawn-arrow" aria-hidden="true">
                              ▼
                            </span>
                          )}
                          ♟
                        </span>
                      ) : null;
                    })}
                  </div>
                </div>
              );
            })}

            <div
              className="board-centre"
              style={{
                gridColumn: `2 / ${boardConfig.cols}`,
                gridRow: `2 / ${boardConfig.rows}`,
              }}
            >
              <div className="centre-brand">
                <Crown size={30} />
                <h2>PROPERTYVERSE</h2>
                <p>BUILD YOUR EMPIRE</p>
              </div>

              <div className="centre-turn">
                <span>👑</span>
                <strong>
                  {activePlayer?.name || "Waiting for players"}&apos;s Turn
                </strong>
                {game?.turnEndsAt && (
                  <span className="turn-timer-pill">{turnTimeLeft}s</span>
                )}
              </div>

              <div className="dice-display">
                <div className={`dice ${rolling ? "dice-rolling" : ""}`}>
                  {game?.dice?.die1 ? DICE_FACES[game.dice.die1] : "⚄"}
                </div>
                <div className={`dice ${rolling ? "dice-rolling" : ""}`}>
                  {game?.dice?.die2 ? DICE_FACES[game.dice.die2] : "⚅"}
                </div>
              </div>

              <button
                className="roll-dice-button"
                onClick={rollDice}
                disabled={!canRollNow}
              >
                <Dice5 size={23} />
                {rolling
                  ? "ROLLING..."
                  : game?.canRollAgain && isMyTurn
                    ? "ROLL AGAIN (DOUBLES!)"
                    : game?.hasRolled
                      ? "DICE ROLLED"
                      : me?.inJail && isMyTurn
                        ? "ROLL FOR DOUBLES"
                        : "ROLL DICE"}
              </button>

              {isMyTurn && me?.inJail && !game?.hasRolled && (
                <button
                  className="bail-button"
                  onClick={payJailBail}
                  disabled={(me?.money ?? 0) < 50}
                >
                  PAY $50 BAIL
                </button>
              )}

              {isMyDebt && (
                <div className="debt-banner">
                  <strong>
                    Debt Due: {formatMoney(pendingDebt.amount)} ({pendingDebt.reason})
                  </strong>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      className="bail-button"
                      onClick={payPendingDebt}
                      disabled={(me?.money ?? 0) < pendingDebt.amount}
                    >
                      SETTLE DEBT
                    </button>
                    <button
                      className="bankrupt-btn"
                      onClick={declareBankruptcy}
                    >
                      DECLARE BANKRUPTCY
                    </button>
                  </div>
                </div>
              )}

              <button
                className="end-turn-button"
                onClick={endTurn}
                disabled={
                  !isMyTurn ||
                  !game?.hasRolled ||
                  Boolean(game?.canRollAgain) ||
                  !!auction ||
                  pendingProperty !== null ||
                  Boolean(pendingDebt)
                }
              >
                <Flag size={17} /> END TURN
              </button>

              {actionError && <p className="board-error">{actionError}</p>}

              <p className="board-hint">Buy · Trade · Build · Dominate</p>

              <span className="board-status">
                {game?.lastAction || "Waiting for the next move"}
              </span>
            </div>
          </div>
        </section>

        <aside className="game-right">
          <section className="game-panel activity-panel">
            <div className="activity-tabs">
              <button
                className={activeTab === "log" ? "tab-active" : ""}
                onClick={() => setActiveTab("log")}
              >
                <History size={16} /> Game Log
              </button>

              <button
                className={activeTab === "chat" ? "tab-active" : ""}
                onClick={() => setActiveTab("chat")}
              >
                <MessageCircle size={16} /> Chat
              </button>

              <button
                className={activeTab === "trade" ? "tab-active" : ""}
                onClick={() => setActiveTab("trade")}
              >
                <Handshake size={16} /> Trades
                {incomingTradeCount > 0 && (
                  <span className="trade-badge">{incomingTradeCount}</span>
                )}
              </button>
            </div>

            <div className="activity-content">
              {activeTab === "log" && (
                <div className="chat-messages">
                  {logItems.map((entry) => (
                    <div className="log-entry" key={entry.id}>
                      <span>{entry.text}</span>
                      {entry.timestamp && (
                        <small className="entry-time">
                          {formatTime(entry.timestamp)}
                        </small>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "chat" && (
                <>
                  <div className="chat-messages">
                    {chatMessages.length === 0 ? (
                      <div className="log-entry">
                        No chat messages yet. Say hello!
                      </div>
                    ) : (
                      chatMessages.map((msg) => (
                        <div className="log-entry chat-entry" key={msg.id}>
                          <div className="chat-entry-head">
                            <strong style={{ color: msg.playerColor || "#00d9ff" }}>
                              {msg.playerName}
                            </strong>
                            <small className="entry-time">
                              {formatTime(msg.timestamp)}
                            </small>
                          </div>
                          <div>{msg.text}</div>
                        </div>
                      ))
                    )}
                  </div>

                  <form className="chat-form" onSubmit={sendMessage}>
                    <input
                      value={chatMessage}
                      maxLength={200}
                      onChange={(event) => setChatMessage(event.target.value)}
                      placeholder="Write a message (max 200 chars)..."
                    />
                    <button type="submit">
                      <Send size={15} /> Send
                    </button>
                  </form>
                </>
              )}

              {activeTab === "trade" && (
                <TradeCenter
                  roomCode={room.code}
                  mapSize={boardConfig.mapSize}
                  players={players}
                  me={me}
                  trades={game?.trades}
                  onOpenModal={() => {
                    setCounterTradeTarget(null);
                    setShowTradeModal(true);
                  }}
                  onCounterInModal={(trade) => {
                    setCounterTradeTarget(trade);
                    setShowTradeModal(true);
                  }}
                />
              )}
            </div>
          </section>

          <section className="game-panel quick-actions">
            <h2>Quick Actions</h2>

            <div className="action-grid">
              <button
                onClick={() => {
                  setActiveTab("trade");
                  setShowTradeModal(true);
                }}
              >
                <ArrowLeftRight /> Trade
              </button>

              <button
                onClick={() => setShowManager(true)}
                disabled={!me || me.bankrupt}
              >
                <Hammer /> Build
              </button>

              <button
                onClick={() => setShowManager(true)}
                disabled={
                  !me || me.bankrupt || room.settings?.allowMortgage === false
                }
                title={
                  room.settings?.allowMortgage === false
                    ? "Mortgages are disabled in this room"
                    : "Mortgage properties"
                }
              >
                <Landmark />{" "}
                {room.settings?.allowMortgage === false
                  ? "Mortgage (Off)"
                  : "Mortgage"}
              </button>

              <button onClick={() => setShowManager(true)}>
                <BarChart3 /> View Properties
              </button>
            </div>
          </section>
        </aside>
      </div>

      <footer className="game-footer">
        <Zap size={17} />
        <strong>PROPERTYVERSE</strong>
        <span>YOUR MOVE. YOUR EMPIRE.</span>
      </footer>
    </main>
  );
}
