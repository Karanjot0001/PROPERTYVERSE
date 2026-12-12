const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

app.use(cors({ origin: true }));
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
  },
});

const rooms = new Map();

const STARTING_MONEY = 1500;
const BOARD_SIZE = 40;

function generateRoomCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;

  do {
    code = Array.from(
      { length: 6 },
      () => characters[Math.floor(Math.random() * characters.length)]
    ).join("");
  } while (rooms.has(code));

  return code;
}

function getPublicRoom(room) {
  return {
    code: room.code,
    status: room.status,
    hostId: room.hostId,
    players: room.players,
    game: room.game,
  };
}

function sendRoomUpdate(code) {
  const room = rooms.get(code);

  if (room) {
    io.to(code).emit("room-updated", getPublicRoom(room));
  }
}

function sendGameUpdate(room) {
  io.to(room.code).emit("game-updated", getPublicRoom(room));
}

function startGame(room) {
  room.status = "playing";

  room.players.forEach((player) => {
    player.money = STARTING_MONEY;
    player.position = 0;
    player.properties = [];
    player.inJail = false;
  });

  room.game = {
    activePlayerIndex: 0,
    dice: null,
    hasRolled: false,
    lastAction: "Game started!",
    turnNumber: 1,
  };
}

app.get("/", (req, res) => {
  res.send("PROPERTYVERSE multiplayer server is running!");
});

io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);

  // CREATE ROOM
  socket.on("create-room", ({ playerName }, callback) => {
    const name = String(playerName || "").trim();

    if (!name || name.length > 18) {
      return callback?.({
        success: false,
        message: "Enter a valid name (maximum 18 characters).",
      });
    }

    const code = generateRoomCode();

    const room = {
      code,
      hostId: socket.id,
      status: "waiting",
      players: [
        {
          id: socket.id,
          name,
          color: "#00D9FF",
          ready: true,
          isHost: true,
          money: STARTING_MONEY,
          position: 0,
          properties: [],
          inJail: false,
        },
      ],
      game: null,
    };

    rooms.set(code, room);
    socket.join(code);

    callback?.({
      success: true,
      room: getPublicRoom(room),
    });

    sendRoomUpdate(code);
    console.log("Room created:", code);
  });

  // JOIN ROOM
  socket.on("join-room", ({ roomCode, playerName }, callback) => {
    const code = String(roomCode || "").trim().toUpperCase();
    const name = String(playerName || "").trim();
    const room = rooms.get(code);

    if (!name || name.length > 18) {
      return callback?.({
        success: false,
        message: "Enter a valid player name.",
      });
    }

    if (!room) {
      return callback?.({
        success: false,
        message: "Room not found.",
      });
    }

    if (room.status !== "waiting") {
      return callback?.({
        success: false,
        message: "Game has already started.",
      });
    }

    if (room.players.length >= 6) {
      return callback?.({
        success: false,
        message: "Room is full.",
      });
    }

    const duplicateName = room.players.some(
      (player) => player.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicateName) {
      return callback?.({
        success: false,
        message: "This name is already taken in this room.",
      });
    }

    const colors = [
      "#00D9FF",
      "#FFC83D",
      "#00E69A",
      "#FF5C8A",
      "#A78BFA",
      "#FF8A3D",
    ];

    const player = {
      id: socket.id,
      name,
      color: colors[room.players.length],
      ready: false,
      isHost: false,
      money: STARTING_MONEY,
      position: 0,
      properties: [],
      inJail: false,
    };

    room.players.push(player);
    socket.join(code);

    callback?.({
      success: true,
      room: getPublicRoom(room),
    });

    sendRoomUpdate(code);
    console.log(`${name} joined room ${code}`);
  });

  // READY STATUS
  socket.on("player-ready", ({ roomCode }, callback) => {
    const room = rooms.get(String(roomCode || "").toUpperCase());

    if (!room || room.status !== "waiting") {
      return callback?.({
        success: false,
        message: "Room unavailable.",
      });
    }

    const player = room.players.find((p) => p.id === socket.id);

    if (!player) {
      return callback?.({
        success: false,
        message: "Player not found.",
      });
    }

    if (!player.isHost) {
      player.ready = !player.ready;
    }

    sendRoomUpdate(room.code);
    callback?.({ success: true });
  });

  // START GAME
  socket.on("start-game", ({ roomCode }, callback) => {
    const room = rooms.get(String(roomCode || "").toUpperCase());

    if (!room || room.hostId !== socket.id) {
      return callback?.({
        success: false,
        message: "Only the host can start the game.",
      });
    }

    if (room.status !== "waiting") {
      return callback?.({
        success: false,
        message: "Game has already started.",
      });
    }

    if (room.players.length < 2) {
      return callback?.({
        success: false,
        message: "At least 2 players are required.",
      });
    }

    if (room.players.some((player) => !player.ready)) {
      return callback?.({
        success: false,
        message: "All players must be ready.",
      });
    }

    startGame(room);

    io.to(room.code).emit("game-started", getPublicRoom(room));
    sendGameUpdate(room);

    callback?.({ success: true });
    console.log(`Game started in room ${room.code}`);
  });

  // ROLL DICE
  socket.on("roll-dice", ({ roomCode }, callback) => {
    const code = String(roomCode || "").toUpperCase();
    const room = rooms.get(code);

    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({
        success: false,
        message: "Game is not running.",
      });
    }

    const game = room.game;
    const currentPlayer = room.players[game.activePlayerIndex];

    if (!currentPlayer || currentPlayer.id !== socket.id) {
      return callback?.({
        success: false,
        message: "It is not your turn.",
      });
    }

    if (game.hasRolled) {
      return callback?.({
        success: false,
        message: "You have already rolled this turn.",
      });
    }

    const die1 = Math.floor(Math.random() * 6) + 1;
    const die2 = Math.floor(Math.random() * 6) + 1;
    const total = die1 + die2;

    const oldPosition = currentPlayer.position;
    const newPosition = (oldPosition + total) % BOARD_SIZE;

    // Passing START earns $200.
    if (oldPosition + total >= BOARD_SIZE) {
      currentPlayer.money += 200;
      game.lastAction = `${currentPlayer.name} passed START and collected $200.`;
    } else {
      game.lastAction = `${currentPlayer.name} rolled ${total}.`;
    }

    currentPlayer.position = newPosition;

    game.dice = {
      die1,
      die2,
      total,
    };

    game.hasRolled = true;

    game.lastAction += ` Moved to position ${newPosition}.`;

    sendGameUpdate(room);

    callback?.({
      success: true,
      dice: game.dice,
      player: currentPlayer,
    });

    console.log(
      `${currentPlayer.name} rolled ${die1} + ${die2} in ${code}`
    );
  });

  // END TURN
  socket.on("end-turn", ({ roomCode }, callback) => {
    const code = String(roomCode || "").toUpperCase();
    const room = rooms.get(code);

    if (!room || room.status !== "playing" || !room.game) {
      return callback?.({
        success: false,
        message: "Game is not running.",
      });
    }

    const game = room.game;
    const currentPlayer = room.players[game.activePlayerIndex];

    if (!currentPlayer || currentPlayer.id !== socket.id) {
      return callback?.({
        success: false,
        message: "It is not your turn.",
      });
    }

    if (!game.hasRolled) {
      return callback?.({
        success: false,
        message: "Roll the dice before ending your turn.",
      });
    }

    game.activePlayerIndex =
      (game.activePlayerIndex + 1) % room.players.length;

    if (game.activePlayerIndex === 0) {
      game.turnNumber += 1;
    }

    game.hasRolled = false;
    game.dice = null;

    const nextPlayer = room.players[game.activePlayerIndex];

    game.lastAction = `${nextPlayer.name}'s turn.`;

    sendGameUpdate(room);

    callback?.({ success: true });
  });

  // DISCONNECT
  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);

    for (const [code, room] of rooms.entries()) {
      const index = room.players.findIndex((p) => p.id === socket.id);

      if (index === -1) continue;

      const wasHost = room.hostId === socket.id;
      const wasCurrentPlayer =
        room.game &&
        room.players[room.game.activePlayerIndex]?.id === socket.id;

      room.players.splice(index, 1);

      if (room.players.length === 0) {
        rooms.delete(code);
        continue;
      }

      if (wasHost) {
        room.hostId = room.players[0].id;
        room.players[0].isHost = true;
        room.players[0].ready = true;
      }

      if (room.game) {
        if (room.players.length < 2) {
          room.status = "waiting";
          room.game = null;
          room.players.forEach((player) => {
            player.ready = player.isHost;
          });
          io.to(code).emit("game-ended", {
            message: "Not enough players remain. Game ended.",
          });
        } else {
          if (wasCurrentPlayer) {
            room.game.activePlayerIndex =
              index % room.players.length;
            room.game.hasRolled = false;
            room.game.dice = null;
          } else if (index < room.game.activePlayerIndex) {
            room.game.activePlayerIndex -= 1;
          }

          room.game.lastAction = "A player disconnected.";
        }
      }

      sendRoomUpdate(code);
      if (room.game) sendGameUpdate(room);
    }
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PROPERTYVERSE server running on port ${PORT}`);
});