import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Crown,
  Users,
  Copy,
  Check,
  Shield,
  Gamepad2,
  ArrowLeft,
  Wifi,
  Link2,
} from "lucide-react";

import { getServerUrl, socket } from "../socket";
import { VALID_MAP_SIZES, formatMoney } from "../data/board";
import {
  clearRoomSession,
  getPlayerId,
  getRoomSession,
  saveRoomSession,
} from "../utils/session";
import "./Lobby.css";

export default function Lobby() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRoom = location.state?.room || null;
  const targetRoomCode = useMemo(() => {
    const fromUrl = searchParams.get("room")?.trim().toUpperCase();
    const fromState = location.state?.roomCode || initialRoom?.code;
    const fromSession = getRoomSession()?.roomCode;
    return fromUrl || fromState || fromSession || "";
  }, [searchParams, location.state, initialRoom]);

  const [room, setRoom] = useState(initialRoom);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [connected, setConnected] = useState(socket.connected);
  const [error, setError] = useState("");
  const [rejoining, setRejoining] = useState(!initialRoom && Boolean(targetRoomCode));

  const myPlayerId = getPlayerId();

  useEffect(() => {
    if (!targetRoomCode) {
      navigate("/", { replace: true });
      return;
    }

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
            setError(response?.message || "Could not rejoin this room.");
            return;
          }

          setRoom(response.room);
          saveRoomSession({ roomCode: response.room.code });

          if (response.room.status === "playing") {
            navigate(`/game?room=${response.room.code}`, {
              replace: true,
              state: { room: response.room },
            });
          }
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

    const handleRoomUpdate = (updatedRoom) => {
      if (updatedRoom?.code === targetRoomCode) {
        setRoom(updatedRoom);
      }
    };

    const handleGameStarted = (updatedRoom) => {
      if (updatedRoom?.code === targetRoomCode) {
        setRoom(updatedRoom);
        navigate(`/game?room=${updatedRoom.code}`, {
          state: { room: updatedRoom },
        });
      }
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room-updated", handleRoomUpdate);
    socket.on("game-started", handleGameStarted);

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
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room-updated", handleRoomUpdate);
      socket.off("game-started", handleGameStarted);
    };
  }, [targetRoomCode, myPlayerId, navigate]);

  if (rejoining) {
    return (
      <main className="lobby-page">
        <section className="lobby-container">
          <div className="room-code-card">
            <div>
              <span className="room-label">RECONNECTING</span>
              <h2>{targetRoomCode}</h2>
              <p>Restoring your lobby session...</p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="lobby-page">
        <section className="lobby-container">
          <div className="room-code-card">
            <div>
              <span className="room-label">SESSION ENDED</span>
              <h2>Room Unavailable</h2>
              <p>{error || "Please create or join a room from the home screen."}</p>
            </div>
            <button
              className="copy-code-button"
              onClick={() => navigate("/", { replace: true })}
            >
              <ArrowLeft size={18} /> BACK TO HOME
            </button>
          </div>
        </section>
      </main>
    );
  }

  const currentPlayer = room.players.find((player) => player.id === myPlayerId);
  const isHost = room.hostId === myPlayerId;
  const allReady = room.players.every((player) => player.ready);
  const canStart = room.players.length >= 2 && allReady;

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setError("Could not copy room code. Please copy it manually.");
    }
  };

  const copyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setError(`Share this invite link: ${inviteUrl}`);
    }
  };

  const toggleReady = () => {
    setError("");
    socket.emit("player-ready", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setError(response?.message || "Could not update ready status.");
      }
    });
  };

  const startGame = () => {
    setError("");
    socket.emit("start-game", { roomCode: room.code }, (response) => {
      if (!response?.success) {
        setError(response?.message || "Could not start the game.");
      }
    });
  };

  const leaveLobby = () => {
    socket.emit("leave-room", { roomCode: room.code }, () => {
      clearRoomSession();
      navigate("/");
    });
  };

  const changeMapSize = (size) => {
    if (!isHost) return;
    setError("");
    socket.emit("set-map-size", { roomCode: room.code, mapSize: size }, (res) => {
      if (!res?.success) {
        setError(res?.message || "Could not update map size.");
      }
    });
  };

  const updateSettings = (partial) => {
    if (!isHost) return;
    setError("");
    socket.emit(
      "update-room-settings",
      { roomCode: room.code, settings: partial },
      (res) => {
        if (!res?.success) {
          setError(res?.message || "Could not update room settings.");
        }
      }
    );
  };

  const settings = room.settings || {
    startingMoney: 1500,
    vacationJackpot: true,
    allowMortgage: true,
    turnTimerSeconds: 0,
  };

  return (
    <main className="lobby-page">
      <nav className="lobby-navbar">
        <div className="lobby-brand">
          <Crown size={24} />
          PROPERTY<span>VERSE</span>
        </div>

        <div className="connection-status">
          <span
            className={`status-dot ${connected ? "" : "status-dot-offline"}`}
          ></span>
          {connected ? "CONNECTED" : "RECONNECTING..."}
        </div>
      </nav>

      <section className="lobby-container">
        <div className="lobby-heading">
          <div>
            <div className="lobby-eyebrow">MULTIPLAYER EXPERIENCE</div>
            <h1>Game Lobby</h1>
            <p>Gather your players. Prepare your strategy.</p>
          </div>

          <div className="waiting-badge">
            <span></span> WAITING FOR PLAYERS
          </div>
        </div>

        <div className="room-code-card">
          <div>
            <span className="room-label">YOUR ROOM CODE</span>
            <h2>{room.code}</h2>
            <p>Share this code or invite link with your friends.</p>
          </div>

          <div className="room-share-actions">
            <button className="copy-code-button" onClick={copyRoomCode}>
              {copiedCode ? <Check size={18} /> : <Copy size={18} />}
              {copiedCode ? "COPIED" : "COPY CODE"}
            </button>
            <button className="copy-code-button" onClick={copyInviteLink}>
              {copiedLink ? <Check size={18} /> : <Link2 size={18} />}
              {copiedLink ? "LINK COPIED" : "INVITE LINK"}
            </button>
          </div>
        </div>

        <div className="lobby-grid">
          <section className="players-panel">
            <div className="panel-heading">
              <div>
                <h2>Players</h2>
                <p>Players in your room</p>
              </div>

              <span className="player-count">{room.players.length}/6</span>
            </div>

            <div className="player-list">
              {room.players.map((player, index) => (
                <div className="player-row" key={player.id}>
                  <div
                    className="player-avatar"
                    style={{ borderColor: player.color, color: player.color }}
                  >
                    {player.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="player-info">
                    <h3>
                      {player.name}
                      {player.id === myPlayerId && (
                        <span className="you-label">YOU</span>
                      )}
                      {player.connected === false && (
                        <span className="offline-label">OFFLINE</span>
                      )}
                    </h3>
                    <p>
                      {player.isHost ? "Room Host" : `Player ${index + 1}`}
                    </p>
                  </div>

                  {player.isHost && (
                    <Crown className="host-crown" size={19} />
                  )}

                  <span
                    className={`ready-indicator ${
                      player.ready ? "is-ready" : ""
                    }`}
                  >
                    {player.ready ? "READY" : "NOT READY"}
                  </span>
                </div>
              ))}

              {room.players.length < 6 &&
                Array.from(
                  { length: 6 - room.players.length },
                  (_, index) => (
                    <div className="empty-player" key={`empty-${index}`}>
                      <Users size={18} />
                      Waiting for player...
                    </div>
                  )
                )}
            </div>
          </section>

          <aside className="lobby-side">
            <div className="rules-panel">
              <h2>
                <Shield size={19} /> Game Setup
              </h2>

              <div className="rule-row">
                <span>Minimum players</span>
                <strong>2</strong>
              </div>

              <div className="rule-row">
                <span>Maximum players</span>
                <strong>6</strong>
              </div>

              <div className="rule-row">
                <span>Room status</span>
                <strong className="waiting-text">Waiting</strong>
              </div>

              <div className="rule-row">
                <span>Your role</span>
                <strong>{isHost ? "Host" : "Player"}</strong>
              </div>

              <div className="rule-row">
                <span>Map Size</span>
                <strong>{room.mapSize || 40} Spaces</strong>
              </div>

              {isHost && (
                <div className="lobby-map-picker">
                  {VALID_MAP_SIZES.map((size) => (
                    <button
                      type="button"
                      key={size}
                      className={`lobby-map-chip ${
                        (room.mapSize || 40) === size ? "active" : ""
                      }`}
                      onClick={() => changeMapSize(size)}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              )}

              <div className="rule-row">
                <span>Starting Cash</span>
                <strong>{formatMoney(settings.startingMoney)}</strong>
              </div>

              {isHost && (
                <div className="lobby-map-picker">
                  {[1500, 2000, 2500, 3000].map((amount) => (
                    <button
                      type="button"
                      key={amount}
                      className={`lobby-map-chip ${
                        settings.startingMoney === amount ? "active" : ""
                      }`}
                      onClick={() => updateSettings({ startingMoney: amount })}
                    >
                      {formatMoney(amount)}
                    </button>
                  ))}
                </div>
              )}

              <div className="rule-row">
                <span>Vacation Tax Jackpot</span>
                <strong>{settings.vacationJackpot ? "ON" : "OFF"}</strong>
              </div>

              {isHost && (
                <div className="lobby-map-picker lobby-picker-2">
                  {[
                    { label: "ON", val: true },
                    { label: "OFF", val: false },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.label}
                      className={`lobby-map-chip ${
                        settings.vacationJackpot === opt.val ? "active" : ""
                      }`}
                      onClick={() =>
                        updateSettings({ vacationJackpot: opt.val })
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="rule-row">
                <span>Allow Mortgages</span>
                <strong>{settings.allowMortgage !== false ? "ON" : "OFF"}</strong>
              </div>

              {isHost && (
                <div className="lobby-map-picker lobby-picker-2">
                  {[
                    { label: "ON", val: true },
                    { label: "OFF", val: false },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={`mort-${opt.label}`}
                      className={`lobby-map-chip ${
                        (settings.allowMortgage !== false) === opt.val
                          ? "active"
                          : ""
                      }`}
                      onClick={() =>
                        updateSettings({ allowMortgage: opt.val })
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="rule-row">
                <span>Turn Timer</span>
                <strong>
                  {settings.turnTimerSeconds > 0
                    ? `${settings.turnTimerSeconds}s`
                    : "Off"}
                </strong>
              </div>

              {isHost && (
                <div className="lobby-map-picker">
                  {[0, 30, 60, 90].map((secs) => (
                    <button
                      type="button"
                      key={secs}
                      className={`lobby-map-chip ${
                        settings.turnTimerSeconds === secs ? "active" : ""
                      }`}
                      onClick={() =>
                        updateSettings({ turnTimerSeconds: secs })
                      }
                    >
                      {secs === 0 ? "Off" : `${secs}s`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lobby-action-panel">
              {isHost ? (
                <>
                  <Crown size={24} className="action-crown" />
                  <h2>You're the Host</h2>
                  <p>
                    Wait for at least 2 players and make sure everyone is ready
                    before starting.
                  </p>

                  <button
                    className="start-game-button"
                    disabled={!canStart}
                    onClick={startGame}
                  >
                    <Gamepad2 size={19} />
                    START GAME
                  </button>

                  {!canStart && (
                    <span className="start-hint">
                      {room.players.length < 2
                        ? "Waiting for at least one more player."
                        : "Waiting for all players to get ready."}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <Wifi size={24} className="action-crown" />
                  <h2>Ready to Play?</h2>
                  <p>Let the host know when you're ready to begin.</p>

                  <button
                    className="start-game-button ready-button"
                    onClick={toggleReady}
                  >
                    {currentPlayer?.ready ? "CANCEL READY" : "I'M READY"}
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>

        {error && <p className="lobby-error">{error}</p>}

        <button className="leave-lobby" onClick={leaveLobby}>
          <ArrowLeft size={16} /> Back to Home
        </button>
      </section>

      <footer className="lobby-footer">
        PROPERTYVERSE © 2026
        <span>YOUR MOVE. YOUR EMPIRE.</span>
      </footer>
    </main>
  );
}
