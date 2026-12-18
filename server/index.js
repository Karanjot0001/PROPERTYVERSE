require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const {
  PASS_START_REWARD,
  JAIL_BAIL,
  AUCTION_DURATION_MS,
  PLAYER_COLORS,
  VALID_MAP_SIZES,
  normalizeMapSize,
  getBoardConfig,
  getSpace,
} = require("./src/data/board");
const {
  MAX_PLAYERS,
  MIN_PLAYERS,
  normalizeRoomSettings,
  createId,
  serializeRoom,
  addLog,
  createRoom,
  startGameState,
  getCurrentPlayer,
  findPlayerById,
  findPlayerBySocketId,
  clearAuctionTimer,
  allEligiblePlayersPassed,
  assignProperty,
  transferProperty,
  buildHouse,
  sellHouse,
  mortgageProperty,
  unmortgageProperty,
  sellProperty,
  validateTradeOffer,
  declareBankruptcy,
  hydrateRoomFromSnapshot,
  chargePlayer,
  sendPlayerToJail,
  resolveLanding,
  validateLandingPurchase,
  advanceTurn,
} = require("./src/game/engine");
const db = require("./src/db/supabase");

const LOBBY_DISCONNECT_GRACE_MS = 60000;
const EMPTY_ROOM_TTL_MS = 2 * 60 * 60 * 1000;

const app = express();
const server = http.createServer(app);

function buildCorsOrigin() {
  const raw = process.env.CORS_ORIGIN;
  if (!raw || raw.trim() === "*") return true;
  const list = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return list.length ? list : true;
}

const corsOrigin = buildCorsOrigin();
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 10000,
  connectTimeout: 45000,
});

const rooms = new Map();

function emitRoomUpdate(code) {
  const room = rooms.get(code);
  if (!room) return;
  const snapshot = serializeRoom(room);
  io.to(code).emit("room-updated", snapshot);
  db.saveRoomSnapshot(snapshot).catch(() => {});
}

function emitGameUpdate(room) {
  if (!room) return;
  const snapshot = serializeRoom(room);
  io.to(room.code).emit("game-updated", snapshot);
  db.saveRoomSnapshot(snapshot).catch(() => {});
}

function clearPlayerDisconnectTimer(room, playerId) {
  if (!room?.disconnectTimers) return;
  const timer = room.disconnectTimers.get(playerId);
  if (timer) {
    clearTimeout(timer);
    room.disconnectTimers.delete(playerId);
  }
}

function clearRoomCleanupTimer(room) {
  if (room?.emptyRoomTimer) {
    clearTimeout(room.emptyRoomTimer);
    room.emptyRoomTimer = null;
  }
}

function clearTurnTimer(room) {
  if (room?.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
}

function startTurnTimer(room) {
  clearTurnTimer(room);
  if (!room || room.status !== "playing" || !room.game) return;
  const seconds = Number(room.settings?.turnTimerSeconds || 0);
  if (seconds <= 0) {
    room.game.turnEndsAt = null;
    return;
  }

  room.game.turnEndsAt = Date.now() + seconds * 1000;
  room.turnTimer = setTimeout(() => {
    const currentRoom = rooms.get(room.code);
    if (!currentRoom || currentRoom.status !== "playing" || !currentRoom.game) return;

    // Wait until any live auction finishes
    if (currentRoom.game.auction) {
      startTurnTimer(currentRoom);
      emitGameUpdate(currentRoom);
      return;
    }

    const active = getCurrentPlayer(currentRoom);
    if (!active) return;

    if (currentRoom.game.pendingDebt && currentRoom.game.pendingDebt.playerId === active.id) {
      const bRes = declareBankruptcy(currentRoom, active);
      addLog(currentRoom, `${active.name}'s turn timed out with unpaid debt.`, "system");
      if (bRes.gameEnded && bRes.winner) {
        clearTurnTimer(currentRoom);
        db.recordCompletedGame(currentRoom, bRes.winner).catch(() => {});
        db.deleteRoomSnapshot(currentRoom.code).catch(() => {});
        io.to(currentRoom.code).emit("game-ended", {
          message: `${bRes.winner.playerName} wins PROPERTYVERSE!`,
          winner: bRes.winner,
        });
        emitGameUpdate(currentRoom);
        return;
      }
    } else {
      addLog(currentRoom, `${active.name}'s turn timed out.`, "turn");
      advanceTurn(currentRoom);
    }

    startTurnTimer(currentRoom);
    emitGameUpdate(currentRoom);
  }, seconds * 1000);
}

function scheduleEmptyRoomCleanup(room) {
  clearRoomCleanupTimer(room);
  const anyConnected = room.players.some((p) => p.connected);
  if (anyConnected) return;

  room.emptyRoomTimer = setTimeout(() => {
    const current = rooms.get(room.code);
    if (!current) return;
    const stillDisconnected = current.players.every((p) => !p.connected);
    if (stillDisconnected) {
      clearAuctionTimer(current);
      clearTurnTimer(current);
      for (const timer of current.disconnectTimers.values()) {
        clearTimeout(timer);
      }
      current.disconnectTimers.clear();
      rooms.delete(current.code);
      console.log(`Cleaned up inactive room ${current.code}`);
    }
  }, EMPTY_ROOM_TTL_MS);
}

function removePlayerFromRoom(room, playerId) {
  const index = room.players.findIndex((p) => p.id === playerId);
  if (index === -1) return;

  const [removed] = room.players.splice(index, 1);
  clearPlayerDisconnectTimer(room, playerId);

  if (room.players.length === 0) {
    clearAuctionTimer(room);
    clearTurnTimer(room);
    clearRoomCleanupTimer(room);
    rooms.delete(room.code);
    db.deleteRoomSnapshot(room.code).catch(() => {});
    return;
  }

  if (room.hostId === playerId) {
    room.hostId = room.players[0].id;
    room.players[0].isHost = true;
    room.players[0].ready = true;
  }

  if (room.status === "playing" && room.game) {
    if (room.game.auction) {
      const auction = room.game.auction;
      if (auction.highestBidderId === playerId) {
        auction.highestBidderId = null;
        auction.highestBidderName = null;
        auction.currentBid = auction.startingPrice;
      }
      auction.passedPlayers = auction.passedPlayers.filter((id) => id !== playerId);
    }

    // Release removed player's properties back to unowned
    for (const propIndex of removed.properties || []) {
      if (room.game.propertyStates?.[propIndex]) {
        room.game.propertyStates[propIndex] = {
          ownerId: null,
          houses: 0,
          mortgaged: false,
        };
      }
    }

    const activePlayers = room.players.filter((p) => !p.bankrupt);
    if (activePlayers.length < MIN_PLAYERS) {
      clearAuctionTimer(room);
      clearTurnTimer(room);
      room.status = "waiting";
      room.game = null;
      room.players.forEach((p) => {
        p.ready = p.isHost;
        p.bankrupt = false;
      });
      io.to(room.code).emit("game-ended", {
        message: `${removed.name} left. Not enough players remain to continue.`,
      });
    } else {
      if (index === room.game.activePlayerIndex) {
        room.game.activePlayerIndex = index % room.players.length;
        if (room.players[room.game.activePlayerIndex]?.bankrupt) {
          advanceTurn(room);
        } else {
          room.game.hasRolled = false;
          room.game.canRollAgain = false;
          room.game.doublesCount = 0;
          room.game.dice = null;
          room.game.pendingPurchase = null;
        }
      } else if (index < room.game.activePlayerIndex) {
        room.game.activePlayerIndex -= 1;
      }

      if (room.game.auction) {
        if (allEligiblePlayersPassed(room, room.game.auction)) {
          finishAuction(room);
        } else {
          addLog(room, `${removed.name} left the room during the auction.`, "system");
          emitGameUpdate(room);
        }
      } else {
        addLog(room, `${removed.name} left the room.`, "system");
      }
    }
  }

  emitRoomUpdate(room.code);
  if (room.game) emitGameUpdate(room);
}

function finishAuction(room) {
  const auction = room.game?.auction;
  if (!auction) return;

  clearAuctionTimer(room);

  const winner = auction.highestBidderId
    ? findPlayerById(room, auction.highestBidderId)
    : null;

  if (winner && !winner.bankrupt) {
    if (winner.money >= auction.currentBid) {
      winner.money -= auction.currentBid;
      assignProperty(room, winner, auction.propertyIndex);
      addLog(
        room,
        `${winner.name} won ${auction.propertyName} at auction for $${auction.currentBid}.`,
        "auction"
      );
    } else {
      addLog(
        room,
        `${winner.name} could not afford ${auction.propertyName}. Auction closed.`,
        "auction"
      );
    }
  } else {
    addLog(
      room,
      `Auction for ${auction.propertyName} ended with no winning bid.`,
      "auction"
    );
  }

  room.game.auction = null;
  room.game.pendingPurchase = null;
  startTurnTimer(room);
  emitGameUpdate(room);
}

function startAuctionTimer(room) {
  const auction = room.game?.auction;
  if (!auction) return;

  clearAuctionTimer(room);
  auction.endsAt = Date.now() + AUCTION_DURATION_MS;

  auction.timer = setTimeout(() => {
    if (!rooms.has(room.code) || !room.game?.auction) return;
    finishAuction(room);
  }, AUCTION_DURATION_MS);
}

function resolveAuthorizedPlayer(room, socket) {
  if (!room) return null;
  const bySocket = findPlayerBySocketId(room, socket.id);
  if (bySocket) return bySocket;

  const authPlayerId = socket.data?.playerId;
  if (!authPlayerId) return null;

  const byId = findPlayerById(room, authPlayerId);
  if (byId && (!byId.connected || byId.socketId === socket.id)) {
    byId.socketId = socket.id;
    byId.connected = true;
    return byId;
  }
  return null;
}

app.get("/", (req, res) => {
  res.json({
    ok: true,
    service: "PROPERTYVERSE multiplayer server",
    rooms: rooms.size,
    supabase: db.isSupabaseEnabled(),
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    ok: true,
    rooms: rooms.size,
    supabase: db.isSupabaseEnabled(),
    uptime: process.uptime(),
  });
});

app.get("/api/leaderboard", async (req, res) => {
  const [leaders, recentGames] = await Promise.all([
    db.getLeaderboard(20),
    db.getRecentGames(10),
  ]);
  res.json({
    ok: true,
    supabase: db.isSupabaseEnabled(),
    leaders,
    recentGames,
  });
});

app.get("/api/profile/:playerId", async (req, res) => {
  const profile = await db.getProfile(req.params.playerId);
  res.json({
    ok: true,
    supabase: db.isSupabaseEnabled(),
    profile,
  });
});

app.post("/api/profile", async (req, res) => {
  const playerId = String(req.body?.playerId || "").trim();
  const displayName = String(req.body?.displayName || "").trim();
  if (!playerId || !displayName || displayName.length > 18) {
    return res.status(400).json({
      ok: false,
      message: "Valid playerId and displayName (max 18 chars) are required.",
    });
  }
  const profile = await db.upsertProfile(playerId, displayName);
  res.json({ ok: true, profile });
});

io.on("connection", (socket) => {
  const initialPlayerId = socket.handshake.auth?.playerId;
  if (typeof initialPlayerId === "string" && initialPlayerId.trim()) {
    socket.data.playerId = initialPlayerId.trim();
  }
  console.log("Socket connected:", socket.id, "playerId:", socket.data.playerId || "none");

  // CREATE ROOM
  socket.on("create-room", ({ playerName, playerId, mapSize, settings } = {}, callback) => {
    const name = String(playerName || "").trim();
    const stableId =
      (typeof playerId === "string" && playerId.trim()) ||
      socket.data.playerId ||
      createId("player");

    if (!name || name.length > 18) {
      return callback?.({
        success: false,
        message: "Enter a valid name (1 to 18 characters).",
      });
    }

    socket.data.playerId = stableId;
    const { room, player } = createRoom({
      rooms,
      playerName: name,
      playerId: stableId,
      socketId: socket.id,
      mapSize: normalizeMapSize(mapSize),
      settings,
    });

    socket.join(room.code);
    db.upsertProfile(player.id, player.name).catch(() => {});
    callback?.({
      success: true,
      playerId: player.id,
      room: serializeRoom(room),
    });
    emitRoomUpdate(room.code);
    console.log("Room created:", room.code, "by", name);
  });

  // JOIN ROOM
  socket.on("join-room", ({ roomCode, playerName, playerId } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const name = String(playerName || "").trim();
    const stableId =
      (typeof playerId === "string" && playerId.trim()) ||
      socket.data.playerId ||
      createId("player");

    const room = rooms.get(code);

    if (!code || code.length !== 6) {
      return callback?.({ success: false, message: "Enter a valid 6-character room code." });
    }

    if (!room) {
      return callback?.({ success: false, message: "Room not found. Check the room code." });
    }

    // Allow seamless rejoin if this exact playerId already belongs to the room
    const existingById = findPlayerById(room, stableId);
    if (existingById) {
      clearPlayerDisconnectTimer(room, existingById.id);
      clearRoomCleanupTimer(room);
      existingById.socketId = socket.id;
      existingById.connected = true;
      socket.data.playerId = existingById.id;
      socket.join(code);

      callback?.({
        success: true,
        playerId: existingById.id,
        reconnected: true,
        room: serializeRoom(room),
      });
      emitRoomUpdate(code);
      if (room.game) emitGameUpdate(room);
      return;
    }

    if (!name || name.length > 18) {
      return callback?.({ success: false, message: "Enter a valid name (1 to 18 characters)." });
    }

    if (room.status !== "waiting") {
      return callback?.({ success: false, message: "Game has already started in this room." });
    }

    if (room.players.length >= MAX_PLAYERS) {
      return callback?.({ success: false, message: "Room is full (maximum 6 players)." });
    }

    if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      return callback?.({
        success: false,
        message: "This player name is already taken in this room.",
      });
    }

    const usedColors = new Set(room.players.map((p) => p.color));
    const assignedColor =
      PLAYER_COLORS.find((c) => !usedColors.has(c)) ||
      PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];

    const player = {
      id: stableId,
      socketId: socket.id,
      name,
      color: assignedColor,
      ready: false,
      isHost: false,
      connected: true,
      money: 1500,
      position: 0,
      properties: [],
      inJail: false,
      jailTurns: 0,
      bankrupt: false,
    };

    room.players.push(player);
    clearRoomCleanupTimer(room);
    socket.data.playerId = stableId;
    socket.join(code);
    db.upsertProfile(player.id, player.name).catch(() => {});

    callback?.({
      success: true,
      playerId: player.id,
      room: serializeRoom(room),
    });
    emitRoomUpdate(code);
    console.log(`${name} joined room ${code}`);
  });

  // REJOIN ROOM (after refresh, navigation, or temporary disconnect)
  socket.on("rejoin-room", async ({ roomCode, playerId } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const stableId =
      (typeof playerId === "string" && playerId.trim()) || socket.data.playerId;

    let room = rooms.get(code);
    if (!room) {
      const snapshot = await db.loadRoomSnapshot(code);
      if (snapshot) {
        room = hydrateRoomFromSnapshot(snapshot);
        if (room) rooms.set(code, room);
      }
    }

    if (!room) {
      return callback?.({ success: false, message: "Room no longer exists." });
    }

    const player = findPlayerById(room, stableId);
    if (!player) {
      return callback?.({
        success: false,
        message: "Your player session was not found in this room.",
      });
    }

    clearPlayerDisconnectTimer(room, player.id);
    clearRoomCleanupTimer(room);
    player.socketId = socket.id;
    player.connected = true;
    socket.data.playerId = player.id;
    socket.join(code);

    if (room.game) {
      addLog(room, `${player.name} reconnected.`, "system");
      if (room.game.auction) {
        if (
          room.game.auction.endsAt &&
          Date.now() > room.game.auction.endsAt
        ) {
          finishAuction(room);
        } else if (!room.game.auction.timer) {
          startAuctionTimer(room);
        }
      }
      if (!room.turnTimer && room.settings?.turnTimerSeconds > 0) {
        startTurnTimer(room);
      }
    }

    callback?.({
      success: true,
      playerId: player.id,
      room: serializeRoom(room),
    });
    emitRoomUpdate(code);
    if (room.game) emitGameUpdate(room);
  });

  // LEAVE ROOM (explicit leave)
  socket.on("leave-room", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      return callback?.({ success: true });
    }
    const player = resolveAuthorizedPlayer(room, socket);
    if (player) {
      socket.leave(code);
      removePlayerFromRoom(room, player.id);
    }
    callback?.({ success: true });
  });

  // READY STATUS
  socket.on("player-ready", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);

    if (!room || room.status !== "waiting") {
      return callback?.({ success: false, message: "Room unavailable." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found in this room." });
    }

    if (!player.isHost) {
      player.ready = !player.ready;
    }

    emitRoomUpdate(room.code);
    callback?.({ success: true, ready: player.ready });
  });

  // CHANGE MAP SIZE (host only, waiting lobby)
  socket.on("set-map-size", ({ roomCode, mapSize } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);

    if (!room || !player || room.hostId !== player.id) {
      return callback?.({ success: false, message: "Only the host can change map size." });
    }

    if (room.status !== "waiting") {
      return callback?.({ success: false, message: "Cannot change map size after game starts." });
    }

    const sizeNum = Number(mapSize);
    if (!VALID_MAP_SIZES.includes(sizeNum)) {
      return callback?.({ success: false, message: "Map size must be 20, 30, 40, or 50." });
    }

    room.mapSize = sizeNum;
    emitRoomUpdate(room.code);
    callback?.({ success: true, mapSize: room.mapSize });
  });

  // UPDATE ROOM SETTINGS (host only, waiting lobby)
  socket.on("update-room-settings", ({ roomCode, settings } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);

    if (!room || !player || room.hostId !== player.id) {
      return callback?.({ success: false, message: "Only the host can update settings." });
    }

    if (room.status !== "waiting") {
      return callback?.({ success: false, message: "Cannot change settings after game starts." });
    }

    room.settings = normalizeRoomSettings({ ...room.settings, ...(settings || {}) });
    room.players.forEach((p) => {
      p.money = room.settings.startingMoney;
    });
    emitRoomUpdate(room.code);
    callback?.({ success: true, settings: room.settings });
  });

  // START GAME
  socket.on("start-game", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);

    if (!room || !player || room.hostId !== player.id) {
      return callback?.({ success: false, message: "Only the host can start the game." });
    }

    if (room.status !== "waiting") {
      return callback?.({ success: false, message: "Game has already started." });
    }

    if (room.players.length < MIN_PLAYERS) {
      return callback?.({ success: false, message: "At least 2 players are required." });
    }

    if (room.players.some((p) => !p.ready)) {
      return callback?.({ success: false, message: "All players must be ready." });
    }

    startGameState(room);
    startTurnTimer(room);

    const payload = serializeRoom(room);
    io.to(room.code).emit("game-started", payload);
    emitGameUpdate(room);
    callback?.({ success: true, room: payload });

    console.log(`Game started in room ${room.code}`);
  });

  // PAY JAIL BAIL
  socket.on("pay-jail-bail", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);

    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    const currentPlayer = getCurrentPlayer(room);

    if (!player || !currentPlayer || currentPlayer.id !== player.id) {
      return callback?.({ success: false, message: "It is not your turn." });
    }

    if (!currentPlayer.inJail) {
      return callback?.({ success: false, message: "You are not in Jail." });
    }

    if (room.game.hasRolled && !room.game.canRollAgain) {
      return callback?.({ success: false, message: "You already rolled this turn." });
    }

    if (currentPlayer.money < JAIL_BAIL) {
      return callback?.({ success: false, message: `You need $${JAIL_BAIL} to post bail.` });
    }

    currentPlayer.money -= JAIL_BAIL;
    if (room.settings?.vacationJackpot && room.game) {
      room.game.jackpotPool = Number(room.game.jackpotPool || 0) + JAIL_BAIL;
    }
    currentPlayer.inJail = false;
    currentPlayer.jailTurns = 0;

    addLog(room, `${currentPlayer.name} paid $${JAIL_BAIL} bail and left Jail.`, "jail");
    emitGameUpdate(room);
    callback?.({ success: true });
  });

  // ROLL DICE
  socket.on("roll-dice", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);

    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    const currentPlayer = getCurrentPlayer(room);

    if (!player || !currentPlayer || currentPlayer.id !== player.id) {
      return callback?.({ success: false, message: "It is not your turn." });
    }

    const game = room.game;
    if (game.auction) {
      return callback?.({ success: false, message: "Finish the active auction first." });
    }

    if (game.pendingPurchase !== null) {
      return callback?.({
        success: false,
        message: "Buy or auction the current property before rolling again.",
      });
    }

    if (game.pendingDebt) {
      return callback?.({
        success: false,
        message: "Settle your pending debt before rolling.",
      });
    }

    if (game.hasRolled && !game.canRollAgain) {
      return callback?.({ success: false, message: "You have already rolled this turn." });
    }

    const die1 = Math.floor(Math.random() * 6) + 1;
    const die2 = Math.floor(Math.random() * 6) + 1;
    const total = die1 + die2;
    const isDouble = die1 === die2;

    game.dice = { die1, die2, total, isDouble };
    game.lastCard = null;
    game.hasRolled = true;
    game.canRollAgain = false;

    // Handle Jail turns
    if (currentPlayer.inJail) {
      if (isDouble) {
        currentPlayer.inJail = false;
        currentPlayer.jailTurns = 0;
        addLog(
          room,
          `${currentPlayer.name} rolled doubles (${die1} + ${die2}) to escape Jail!`,
          "jail"
        );
      } else {
        currentPlayer.jailTurns += 1;
        if (currentPlayer.jailTurns >= 3) {
          const bailRes = chargePlayer(
            room,
            currentPlayer,
            JAIL_BAIL,
            null,
            "Mandatory Jail Bail"
          );
          currentPlayer.inJail = false;
          currentPlayer.jailTurns = 0;
          addLog(
            room,
            `${currentPlayer.name} rolled ${die1} + ${die2} on their 3rd Jail turn and ${
              bailRes.paid ? `paid $${JAIL_BAIL} bail` : `owes $${JAIL_BAIL} bail`
            }.`,
            "jail"
          );
          if (!bailRes.paid) {
            emitGameUpdate(room);
            return callback?.({
              success: true,
              dice: game.dice,
              room: serializeRoom(room),
            });
          }
        } else {
          addLog(
            room,
            `${currentPlayer.name} rolled ${die1} + ${die2} and stays in Jail (turn ${currentPlayer.jailTurns}/3).`,
            "jail"
          );
          emitGameUpdate(room);
          return callback?.({
            success: true,
            dice: game.dice,
            room: serializeRoom(room),
          });
        }
      }
    } else if (isDouble) {
      game.doublesCount += 1;
      if (game.doublesCount >= 3) {
        sendPlayerToJail(
          room,
          currentPlayer,
          `${currentPlayer.name} rolled 3 consecutive doubles and was sent to Jail!`
        );
        emitGameUpdate(room);
        return callback?.({
          success: true,
          dice: game.dice,
          room: serializeRoom(room),
        });
      }
    }

    const { boardSize } = getBoardConfig(room.mapSize);
    const oldPosition = currentPlayer.position;
    const newPosition = (oldPosition + total) % boardSize;

    let actionMessage = `${currentPlayer.name} rolled ${die1} + ${die2} (${total}).`;
    if (oldPosition + total >= boardSize) {
      currentPlayer.money += PASS_START_REWARD;
      actionMessage += ` Passed Start (+$${PASS_START_REWARD}).`;
    }

    currentPlayer.position = newPosition;
    const landedSpace = getSpace(newPosition, room.mapSize);
    actionMessage += ` Landed on ${landedSpace?.name || `Space ${newPosition}`}.`;
    addLog(room, actionMessage, "roll");

    const wasInJailBeforeLanding = currentPlayer.inJail;
    resolveLanding(room, currentPlayer, total);

    // Grant bonus roll on doubles if player didn't just get sent to Jail or escape Jail via doubles
    if (isDouble && !wasInJailBeforeLanding && !currentPlayer.inJail && game.doublesCount > 0) {
      game.canRollAgain = true;
    }

    emitGameUpdate(room);

    callback?.({
      success: true,
      dice: game.dice,
      room: serializeRoom(room),
    });

    console.log(`${currentPlayer.name} rolled ${die1}+${die2} in ${room.code}`);
  });

  // PAY PENDING DEBT
  socket.on("pay-debt", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const debt = room?.game?.pendingDebt;

    if (!room || room.status !== "playing" || !debt) {
      return callback?.({ success: false, message: "No pending debt." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player || player.id !== debt.playerId) {
      return callback?.({ success: false, message: "This debt does not belong to you." });
    }

    if (player.money < debt.amount) {
      return callback?.({
        success: false,
        message: `You still need $${debt.amount - player.money} more to settle this debt.`,
      });
    }

    const res = chargePlayer(room, player, debt.amount, debt.creditorId, debt.reason);
    if (res.paid) {
      room.game.pendingDebt = null;
      addLog(room, `${player.name} settled $${debt.amount} (${debt.reason}).`, "debt");
      emitGameUpdate(room);
      return callback?.({ success: true });
    }

    callback?.({ success: false, message: "Unable to settle debt." });
  });

  // BUY PROPERTY
  socket.on("buy-property", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const index = Number(propertyIndex);
    const validation = validateLandingPurchase(room, player.id, index);
    if (validation.error) {
      return callback?.({ success: false, message: validation.error });
    }

    const { property } = validation;
    if (player.money < property.price) {
      return callback?.({ success: false, message: "Not enough money to buy this property." });
    }

    player.money -= property.price;
    assignProperty(room, player, index);
    room.game.pendingPurchase = null;

    addLog(room, `${player.name} purchased ${property.name} for $${property.price}.`, "purchase");
    emitGameUpdate(room);
    callback?.({ success: true });
  });

  // START AUCTION
  socket.on("start-auction", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const index = Number(propertyIndex);
    const validation = validateLandingPurchase(room, player.id, index);
    if (validation.error) {
      return callback?.({ success: false, message: validation.error });
    }

    const { property } = validation;
    room.game.pendingPurchase = null;
    room.game.auction = {
      propertyIndex: index,
      propertyName: property.name,
      originalPrice: property.price,
      startingPrice: 10,
      currentBid: 10,
      highestBidderId: null,
      highestBidderName: null,
      passedPlayers: [],
      endsAt: null,
      timer: null,
    };

    addLog(
      room,
      `Auction started for ${property.name} (starting at $${room.game.auction.startingPrice}).`,
      "auction"
    );

    startAuctionTimer(room);
    emitGameUpdate(room);
    callback?.({ success: true });
  });

  // PLACE BID
  socket.on("place-bid", ({ roomCode, increment } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const auction = room?.game?.auction;

    if (!room || room.status !== "playing" || !auction) {
      return callback?.({ success: false, message: "No active auction." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player || player.bankrupt) {
      return callback?.({ success: false, message: "Player cannot bid." });
    }

    if (auction.highestBidderId === player.id) {
      return callback?.({ success: false, message: "You already hold the highest bid." });
    }

    if (auction.passedPlayers.includes(player.id)) {
      return callback?.({ success: false, message: "You have already passed this auction." });
    }

    const allowedIncrements = [5, 10, 100];
    const amount = Number(increment);
    if (!allowedIncrements.includes(amount)) {
      return callback?.({ success: false, message: "Invalid bid increment." });
    }

    const newBid = auction.highestBidderId
      ? auction.currentBid + amount
      : auction.startingPrice + amount;

    if (player.money < newBid) {
      return callback?.({ success: false, message: "Not enough money for this bid." });
    }

    auction.currentBid = newBid;
    auction.highestBidderId = player.id;
    auction.highestBidderName = player.name;

    addLog(room, `${player.name} bid $${newBid} for ${auction.propertyName}.`, "auction");
    startAuctionTimer(room);

    if (allEligiblePlayersPassed(room, auction)) {
      finishAuction(room);
    } else {
      emitGameUpdate(room);
    }

    callback?.({ success: true, currentBid: newBid });
  });

  // PASS AUCTION
  socket.on("pass-auction", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const auction = room?.game?.auction;

    if (!room || !auction) {
      return callback?.({ success: false, message: "No active auction." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player || player.bankrupt) {
      return callback?.({ success: false, message: "Player not found." });
    }

    if (auction.highestBidderId === player.id) {
      return callback?.({ success: false, message: "The highest bidder cannot pass." });
    }

    if (!auction.passedPlayers.includes(player.id)) {
      auction.passedPlayers.push(player.id);
    }

    addLog(room, `${player.name} passed on ${auction.propertyName}.`, "auction");

    if (allEligiblePlayersPassed(room, auction)) {
      finishAuction(room);
    } else {
      emitGameUpdate(room);
    }

    callback?.({ success: true });
  });

  // END TURN
  socket.on("end-turn", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);

    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    const currentPlayer = getCurrentPlayer(room);

    if (!player || !currentPlayer || currentPlayer.id !== player.id) {
      return callback?.({ success: false, message: "It is not your turn." });
    }

    if (!room.game.hasRolled) {
      return callback?.({ success: false, message: "Roll the dice before ending your turn." });
    }

    if (room.game.auction) {
      return callback?.({ success: false, message: "Finish the auction before ending your turn." });
    }

    if (room.game.pendingPurchase !== null) {
      return callback?.({
        success: false,
        message: "Buy the property or start an auction before ending your turn.",
      });
    }

    if (room.game.pendingDebt) {
      return callback?.({
        success: false,
        message: "Settle your pending debt before ending your turn.",
      });
    }

    if (room.game.canRollAgain && !currentPlayer.inJail) {
      return callback?.({
        success: false,
        message: "You rolled doubles! Roll again before ending your turn.",
      });
    }

    advanceTurn(room);
    startTurnTimer(room);
    emitGameUpdate(room);
    callback?.({ success: true });
  });

  // BUILD HOUSE / HOTEL
  socket.on("build-house", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }
    const result = buildHouse(room, player, Number(propertyIndex));
    if (result.error) {
      return callback?.({ success: false, message: result.error });
    }
    emitGameUpdate(room);
    callback?.({ success: true, houses: result.houses });
  });

  // SELL HOUSE / HOTEL
  socket.on("sell-house", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }
    const result = sellHouse(room, player, Number(propertyIndex));
    if (result.error) {
      return callback?.({ success: false, message: result.error });
    }
    emitGameUpdate(room);
    callback?.({ success: true, houses: result.houses, refund: result.refund });
  });

  // MORTGAGE PROPERTY
  socket.on("mortgage-property", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }
    const result = mortgageProperty(room, player, Number(propertyIndex));
    if (result.error) {
      return callback?.({ success: false, message: result.error });
    }
    emitGameUpdate(room);
    callback?.({ success: true, mortgageValue: result.mortgageValue });
  });

  // UNMORTGAGE PROPERTY
  socket.on("unmortgage-property", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }
    const result = unmortgageProperty(room, player, Number(propertyIndex));
    if (result.error) {
      return callback?.({ success: false, message: result.error });
    }
    emitGameUpdate(room);
    callback?.({ success: true, cost: result.cost });
  });

  // SELL PROPERTY TO BANK
  socket.on("sell-property", ({ roomCode, propertyIndex } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }
    const result = sellProperty(room, player, Number(propertyIndex));
    if (result.error) {
      return callback?.({ success: false, message: result.error });
    }
    emitGameUpdate(room);
    callback?.({ success: true, saleValue: result.saleValue });
  });

  // PROPOSE TRADE
  socket.on("propose-trade", (payload = {}, callback) => {
    const code = String(payload.roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const fromPlayer = resolveAuthorizedPlayer(room, socket);
    if (!fromPlayer || fromPlayer.bankrupt) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const pendingCount = room.game.trades.filter(
      (t) => t.fromPlayerId === fromPlayer.id && t.status === "pending"
    ).length;
    if (pendingCount >= 3) {
      return callback?.({
        success: false,
        message: "You already have 3 pending trade offers.",
      });
    }

    const offerCash = Math.max(0, Math.floor(Number(payload.offerCash || 0)));
    const requestCash = Math.max(0, Math.floor(Number(payload.requestCash || 0)));
    const offerProperties = Array.isArray(payload.offerProperties)
      ? [...new Set(payload.offerProperties.map(Number).filter(Number.isInteger))]
      : [];
    const requestProperties = Array.isArray(payload.requestProperties)
      ? [...new Set(payload.requestProperties.map(Number).filter(Number.isInteger))]
      : [];

    const trade = {
      id: createId("trade"),
      fromPlayerId: fromPlayer.id,
      toPlayerId: String(payload.toPlayerId || ""),
      offerCash,
      offerProperties,
      requestCash,
      requestProperties,
      status: "pending",
      createdAt: Date.now(),
    };

    const validation = validateTradeOffer(room, trade);
    if (validation.error) {
      return callback?.({ success: false, message: validation.error });
    }

    room.game.trades.unshift(trade);
    if (room.game.trades.length > 25) {
      room.game.trades = room.game.trades.slice(0, 25);
    }

    addLog(
      room,
      `${validation.fromPlayer.name} sent a trade offer to ${validation.toPlayer.name}.`,
      "trade"
    );
    emitGameUpdate(room);
    callback?.({ success: true, trade });
  });

  // RESPOND TO TRADE
  socket.on("respond-trade", ({ roomCode, tradeId, accept } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const trade = room.game.trades.find((t) => t.id === tradeId);
    if (!trade || trade.status !== "pending") {
      return callback?.({ success: false, message: "Trade offer is no longer pending." });
    }

    if (trade.toPlayerId !== player.id) {
      return callback?.({ success: false, message: "Only the recipient can respond." });
    }

    if (!accept) {
      trade.status = "rejected";
      addLog(room, `${player.name} declined a trade offer.`, "trade");
      emitGameUpdate(room);
      return callback?.({ success: true, status: "rejected" });
    }

    const validation = validateTradeOffer(room, trade);
    if (validation.error) {
      trade.status = "cancelled";
      emitGameUpdate(room);
      return callback?.({ success: false, message: validation.error });
    }

    const { fromPlayer, toPlayer } = validation;
    fromPlayer.money -= trade.offerCash;
    toPlayer.money += trade.offerCash;

    toPlayer.money -= trade.requestCash;
    fromPlayer.money += trade.requestCash;

    for (const idx of trade.offerProperties) {
      transferProperty(room, fromPlayer, toPlayer, idx);
    }
    for (const idx of trade.requestProperties) {
      transferProperty(room, toPlayer, fromPlayer, idx);
    }

    trade.status = "accepted";
    addLog(
      room,
      `${toPlayer.name} accepted ${fromPlayer.name}'s trade offer!`,
      "trade"
    );
    emitGameUpdate(room);
    callback?.({ success: true, status: "accepted" });
  });

  // NEGOTIATE / COUNTER-OFFER TRADE
  socket.on("counter-trade", (payload = {}, callback) => {
    const code = String(payload.roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player || player.bankrupt) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const oldTrade = room.game.trades.find((t) => t.id === payload.tradeId);
    if (!oldTrade || oldTrade.status !== "pending") {
      return callback?.({
        success: false,
        message: "This trade offer is no longer pending.",
      });
    }

    if (oldTrade.toPlayerId !== player.id) {
      return callback?.({
        success: false,
        message: "Only the recipient can send a counter-offer.",
      });
    }

    const offerCash = Math.max(0, Math.floor(Number(payload.offerCash || 0)));
    const requestCash = Math.max(0, Math.floor(Number(payload.requestCash || 0)));
    const offerProperties = Array.isArray(payload.offerProperties)
      ? [...new Set(payload.offerProperties.map(Number).filter(Number.isInteger))]
      : [];
    const requestProperties = Array.isArray(payload.requestProperties)
      ? [...new Set(payload.requestProperties.map(Number).filter(Number.isInteger))]
      : [];

    const counterTrade = {
      id: createId("trade"),
      fromPlayerId: player.id,
      toPlayerId: oldTrade.fromPlayerId,
      offerCash,
      offerProperties,
      requestCash,
      requestProperties,
      status: "pending",
      parentTradeId: oldTrade.id,
      negotiationRound: Number(oldTrade.negotiationRound || 1) + 1,
      createdAt: Date.now(),
    };

    const validation = validateTradeOffer(room, counterTrade);
    if (validation.error) {
      return callback?.({ success: false, message: validation.error });
    }

    oldTrade.status = "countered";
    room.game.trades.unshift(counterTrade);
    if (room.game.trades.length > 25) {
      room.game.trades = room.game.trades.slice(0, 25);
    }

    addLog(
      room,
      `${validation.fromPlayer.name} sent a counter-offer (Round ${counterTrade.negotiationRound}) to ${validation.toPlayer.name}.`,
      "trade"
    );
    emitGameUpdate(room);
    callback?.({ success: true, trade: counterTrade });
  });

  // CANCEL TRADE
  socket.on("cancel-trade", ({ roomCode, tradeId } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const trade = room.game.trades.find((t) => t.id === tradeId);
    if (!trade || trade.status !== "pending") {
      return callback?.({ success: false, message: "Trade offer is no longer pending." });
    }

    if (trade.fromPlayerId !== player.id) {
      return callback?.({ success: false, message: "Only the sender can cancel." });
    }

    trade.status = "cancelled";
    addLog(room, `${player.name} cancelled their trade offer.`, "trade");
    emitGameUpdate(room);
    callback?.({ success: true });
  });

  // REAL-TIME CHAT
  socket.on("send-chat", ({ roomCode, text } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || !room.game) {
      return callback?.({ success: false, message: "Game chat is unavailable." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not in this room." });
    }

    const cleaned = String(text || "").trim().slice(0, 200);
    if (!cleaned) {
      return callback?.({ success: false, message: "Message cannot be empty." });
    }

    const message = {
      id: createId("chat"),
      playerId: player.id,
      playerName: player.name,
      playerColor: player.color,
      text: cleaned,
      timestamp: Date.now(),
    };

    room.game.chat.push(message);
    if (room.game.chat.length > 100) {
      room.game.chat = room.game.chat.slice(-100);
    }

    emitGameUpdate(room);
    callback?.({ success: true, message });
  });

  // DECLARE BANKRUPTCY
  socket.on("declare-bankruptcy", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({ success: false, message: "Game is not running." });
    }

    const player = resolveAuthorizedPlayer(room, socket);
    if (!player) {
      return callback?.({ success: false, message: "Player not found." });
    }

    const result = declareBankruptcy(room, player);
    if (result.error) {
      return callback?.({ success: false, message: result.error });
    }

    if (result.gameEnded && result.winner) {
      clearTurnTimer(room);
      db.recordCompletedGame(room, result.winner).catch(() => {});
      db.deleteRoomSnapshot(room.code).catch(() => {});
      io.to(room.code).emit("game-ended", {
        message: `${result.winner.playerName} wins PROPERTYVERSE!`,
        winner: result.winner,
      });
    }

    emitGameUpdate(room);
    callback?.({ success: true, gameEnded: Boolean(result.gameEnded) });
  });

  // REMATCH / BACK TO LOBBY
  socket.on("rematch", ({ roomCode } = {}, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const room = rooms.get(code);
    const player = resolveAuthorizedPlayer(room, socket);

    if (!room || !player || room.hostId !== player.id) {
      return callback?.({ success: false, message: "Only the host can start a rematch." });
    }

    clearAuctionTimer(room);
    clearTurnTimer(room);
    startGameState(room);
    startTurnTimer(room);
    const payload = serializeRoom(room);
    io.to(room.code).emit("game-started", payload);
    emitGameUpdate(room);
    callback?.({ success: true });
  });

  // DISCONNECT (graceful reconnection support)
  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);

    for (const [code, room] of rooms.entries()) {
      const player = findPlayerBySocketId(room, socket.id);
      if (!player) continue;

      player.connected = false;

      if (room.status === "waiting") {
        clearPlayerDisconnectTimer(room, player.id);
        const timer = setTimeout(() => {
          const latestRoom = rooms.get(code);
          if (!latestRoom) return;
          const latestPlayer = findPlayerById(latestRoom, player.id);
          if (latestPlayer && !latestPlayer.connected && latestRoom.status === "waiting") {
            removePlayerFromRoom(latestRoom, player.id);
          }
        }, LOBBY_DISCONNECT_GRACE_MS);

        room.disconnectTimers.set(player.id, timer);
        emitRoomUpdate(code);
      } else {
        if (room.game) {
          addLog(room, `${player.name} disconnected (waiting to reconnect).`, "system");
          emitGameUpdate(room);
        }
        emitRoomUpdate(code);
        scheduleEmptyRoomCleanup(room);
      }
    }
  });
});

// Watchdog: ensure auctions never freeze at 0s if a timer callback was delayed/missed
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const auction = room.game?.auction;
    if (auction?.endsAt && now > auction.endsAt + 1000) {
      finishAuction(room);
    }
  }
}, 1500);

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PROPERTYVERSE server running on port ${PORT}`);
});
