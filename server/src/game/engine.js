const crypto = require("crypto");
const {
  STARTING_MONEY,
  PASS_START_REWARD,
  JAIL_BAIL,
  AUCTION_DURATION_MS,
  PLAYER_COLORS,
  DEFAULT_MAP_SIZE,
  normalizeMapSize,
  getBoardConfig,
  getSpace,
  isPurchasable,
} = require("../data/board");
const { drawCard } = require("../data/cards");

const MAX_PLAYERS = 6;
const MIN_PLAYERS = 2;
const MAX_LOGS = 120;
const MAX_CHAT = 100;
const VALID_STARTING_MONEY = [1500, 2000, 2500, 3000];
const VALID_TURN_TIMERS = [0, 30, 60, 90];

function normalizeRoomSettings(raw = {}) {
  const startingMoney = VALID_STARTING_MONEY.includes(Number(raw.startingMoney))
    ? Number(raw.startingMoney)
    : STARTING_MONEY;
  const vacationJackpot =
    raw.vacationJackpot === undefined ? true : Boolean(raw.vacationJackpot);
  const allowMortgage =
    raw.allowMortgage === undefined ? true : Boolean(raw.allowMortgage);
  const turnTimerSeconds = VALID_TURN_TIMERS.includes(Number(raw.turnTimerSeconds))
    ? Number(raw.turnTimerSeconds)
    : 0;
  return { startingMoney, vacationJackpot, allowMortgage, turnTimerSeconds };
}

function createId(prefix = "id") {
  if (typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateRoomCode(rooms) {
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

function serializePlayer(player) {
  return {
    id: player.id,
    name: player.name,
    color: player.color,
    ready: Boolean(player.ready),
    isHost: Boolean(player.isHost),
    connected: Boolean(player.connected),
    money: Number(player.money ?? STARTING_MONEY),
    position: Number(player.position ?? 0),
    properties: Array.isArray(player.properties) ? [...player.properties] : [],
    inJail: Boolean(player.inJail),
    jailTurns: Number(player.jailTurns ?? 0),
    bankrupt: Boolean(player.bankrupt),
  };
}

function serializeAuction(auction) {
  if (!auction) return null;
  return {
    propertyIndex: auction.propertyIndex,
    propertyName: auction.propertyName,
    originalPrice: auction.originalPrice,
    startingPrice: auction.startingPrice,
    currentBid: auction.currentBid,
    highestBidderId: auction.highestBidderId,
    highestBidderName: auction.highestBidderName,
    passedPlayers: [...(auction.passedPlayers || [])],
    endsAt: auction.endsAt,
  };
}

function serializeGame(game) {
  if (!game) return null;
  return {
    activePlayerIndex: game.activePlayerIndex,
    dice: game.dice ? { ...game.dice } : null,
    hasRolled: Boolean(game.hasRolled),
    canRollAgain: Boolean(game.canRollAgain),
    doublesCount: Number(game.doublesCount ?? 0),
    pendingPurchase: game.pendingPurchase ?? null,
    pendingDebt: game.pendingDebt ? { ...game.pendingDebt } : null,
    lastCard: game.lastCard ? { ...game.lastCard } : null,
    lastAction: game.lastAction || "",
    turnNumber: Number(game.turnNumber ?? 1),
    turnEndsAt: game.turnEndsAt ?? null,
    jackpotPool: Number(game.jackpotPool ?? 0),
    auction: serializeAuction(game.auction),
    propertyStates: game.propertyStates ? { ...game.propertyStates } : {},
    trades: Array.isArray(game.trades) ? game.trades.map((t) => ({ ...t })) : [],
    logs: Array.isArray(game.logs) ? game.logs.slice(-MAX_LOGS) : [],
    chat: Array.isArray(game.chat) ? game.chat.slice(-MAX_CHAT) : [],
    winner: game.winner ? { ...game.winner } : null,
  };
}

function serializeRoom(room) {
  if (!room) return null;
  return {
    code: room.code,
    status: room.status,
    mapSize: normalizeMapSize(room.mapSize),
    settings: normalizeRoomSettings(room.settings),
    hostId: room.hostId,
    players: room.players.map(serializePlayer),
    game: serializeGame(room.game),
  };
}

function addLog(room, text, type = "info") {
  if (!room.game) return;
  room.game.lastAction = text;
  room.game.logs.push({
    id: createId("log"),
    text,
    type,
    timestamp: Date.now(),
  });
  if (room.game.logs.length > MAX_LOGS) {
    room.game.logs = room.game.logs.slice(-MAX_LOGS);
  }
}

function createInitialPropertyStates(mapSize = DEFAULT_MAP_SIZE) {
  const states = {};
  const config = getBoardConfig(mapSize);
  for (const space of config.spaces) {
    if (isPurchasable(space)) {
      states[space.index] = {
        ownerId: null,
        houses: 0,
        mortgaged: false,
      };
    }
  }
  return states;
}

function createRoom({
  rooms,
  playerName,
  playerId,
  socketId,
  mapSize = DEFAULT_MAP_SIZE,
  settings = {},
}) {
  const code = generateRoomCode(rooms);
  const stableId = playerId || createId("player");
  const normalizedSettings = normalizeRoomSettings(settings);

  const room = {
    code,
    hostId: stableId,
    status: "waiting",
    mapSize: normalizeMapSize(mapSize),
    settings: normalizedSettings,
    createdAt: Date.now(),
    disconnectTimers: new Map(),
    players: [
      {
        id: stableId,
        socketId,
        name: playerName,
        color: PLAYER_COLORS[0],
        ready: true,
        isHost: true,
        connected: true,
        money: normalizedSettings.startingMoney,
        position: 0,
        properties: [],
        inJail: false,
        jailTurns: 0,
        bankrupt: false,
      },
    ],
    game: null,
  };

  rooms.set(code, room);
  return { room, player: room.players[0] };
}

function startGameState(room) {
  room.status = "playing";
  room.settings = normalizeRoomSettings(room.settings);
  const startCash = room.settings.startingMoney;

  room.players.forEach((player) => {
    player.money = startCash;
    player.position = 0;
    player.properties = [];
    player.inJail = false;
    player.jailTurns = 0;
    player.bankrupt = false;
    player.ready = true;
  });

  room.game = {
    activePlayerIndex: 0,
    dice: null,
    hasRolled: false,
    canRollAgain: false,
    doublesCount: 0,
    pendingPurchase: null,
    pendingDebt: null,
    lastCard: null,
    lastAction: "Game started! Roll the dice to begin.",
    turnNumber: 1,
    turnEndsAt:
      room.settings.turnTimerSeconds > 0
        ? Date.now() + room.settings.turnTimerSeconds * 1000
        : null,
    jackpotPool: 0,
    auction: null,
    propertyStates: createInitialPropertyStates(room.mapSize),
    trades: [],
    logs: [
      {
        id: createId("log"),
        text: "Game started! Roll the dice to begin.",
        type: "system",
        timestamp: Date.now(),
      },
    ],
    chat: [],
    winner: null,
  };
}

function getCurrentPlayer(room) {
  if (!room?.game) return null;
  return room.players[room.game.activePlayerIndex] || null;
}

function findPlayerById(room, playerId) {
  if (!room || !playerId) return null;
  return room.players.find((p) => p.id === playerId) || null;
}

function findPlayerBySocketId(room, socketId) {
  if (!room || !socketId) return null;
  return room.players.find((p) => p.socketId === socketId) || null;
}

function clearAuctionTimer(room) {
  if (room?.game?.auction?.timer) {
    clearTimeout(room.game.auction.timer);
    room.game.auction.timer = null;
  }
}

function allEligiblePlayersPassed(room, auction) {
  const eligible = room.players.filter((p) => !p.bankrupt);
  return eligible.every((player) => {
    if (player.id === auction.highestBidderId) return true;
    return auction.passedPlayers.includes(player.id);
  });
}

function assignProperty(room, player, propertyIndex) {
  if (!player.properties.includes(propertyIndex)) {
    player.properties.push(propertyIndex);
  }
  if (!room.game.propertyStates[propertyIndex]) {
    room.game.propertyStates[propertyIndex] = {
      ownerId: player.id,
      houses: 0,
      mortgaged: false,
    };
  } else {
    room.game.propertyStates[propertyIndex].ownerId = player.id;
  }
}

function transferProperty(room, fromPlayer, toPlayer, propertyIndex) {
  fromPlayer.properties = fromPlayer.properties.filter((idx) => idx !== propertyIndex);
  if (!toPlayer.properties.includes(propertyIndex)) {
    toPlayer.properties.push(propertyIndex);
  }
  if (room.game.propertyStates[propertyIndex]) {
    room.game.propertyStates[propertyIndex].ownerId = toPlayer.id;
  }
}

function groupHasBuildings(room, group) {
  const members = getBoardConfig(room.mapSize).groupMembers[group] || [];
  return members.some((idx) => (room.game.propertyStates[idx]?.houses || 0) > 0);
}

function groupHasMortgaged(room, group) {
  const members = getBoardConfig(room.mapSize).groupMembers[group] || [];
  return members.some((idx) => Boolean(room.game.propertyStates[idx]?.mortgaged));
}

function buildHouse(room, player, propertyIndex) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }
  if (player.bankrupt) return { error: "Bankrupt players cannot build." };
  if (room.game.auction) return { error: "Finish the auction before building." };

  const space = getSpace(propertyIndex, room.mapSize);
  if (!space || space.type !== "property") {
    return { error: "Houses can only be built on residential properties." };
  }

  const state = room.game.propertyStates[propertyIndex];
  if (!state || state.ownerId !== player.id) {
    return { error: "You do not own this property." };
  }

  if (!ownsFullGroup(room, player.id, space.group)) {
    return { error: "You must own the full color group before building." };
  }

  if (groupHasMortgaged(room, space.group)) {
    return { error: "Unmortgage all properties in this color group first." };
  }

  if (state.houses >= 5) {
    return { error: `${space.name} already has a hotel.` };
  }

  const groupMembers = getBoardConfig(room.mapSize).groupMembers[space.group] || [];
  const minHouses = Math.min(
    ...groupMembers.map((idx) => room.game.propertyStates[idx]?.houses || 0)
  );
  if (state.houses > minHouses) {
    return { error: "Build evenly across all properties in this color group." };
  }

  if (player.money < space.houseCost) {
    return { error: `You need $${space.houseCost} to build here.` };
  }

  player.money -= space.houseCost;
  state.houses += 1;

  const label = state.houses === 5 ? "a hotel" : `house #${state.houses}`;
  addLog(room, `${player.name} built ${label} on ${space.name} (-$${space.houseCost}).`, "build");
  return { success: true, houses: state.houses };
}

function sellHouse(room, player, propertyIndex) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }

  const space = getSpace(propertyIndex, room.mapSize);
  if (!space || space.type !== "property") {
    return { error: "No buildings on this space." };
  }

  const state = room.game.propertyStates[propertyIndex];
  if (!state || state.ownerId !== player.id) {
    return { error: "You do not own this property." };
  }

  if (state.houses <= 0) {
    return { error: "There are no houses to sell on this property." };
  }

  const groupMembers = getBoardConfig(room.mapSize).groupMembers[space.group] || [];
  const maxHouses = Math.max(
    ...groupMembers.map((idx) => room.game.propertyStates[idx]?.houses || 0)
  );
  if (state.houses < maxHouses) {
    return { error: "Sell houses evenly across this color group." };
  }

  const refund = Math.floor(space.houseCost / 2);
  state.houses -= 1;
  player.money += refund;

  addLog(room, `${player.name} sold a building on ${space.name} (+$${refund}).`, "build");
  return { success: true, houses: state.houses, refund };
}

function mortgageProperty(room, player, propertyIndex) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }

  if (room.settings && room.settings.allowMortgage === false) {
    return { error: "Mortgages are disabled in this room." };
  }

  const space = getSpace(propertyIndex, room.mapSize);
  if (!space || !isPurchasable(space)) {
    return { error: "Invalid property." };
  }

  const state = room.game.propertyStates[propertyIndex];
  if (!state || state.ownerId !== player.id) {
    return { error: "You do not own this property." };
  }

  if (state.mortgaged) {
    return { error: "This property is already mortgaged." };
  }

  if (space.type === "property" && groupHasBuildings(room, space.group)) {
    return { error: "Sell all buildings in this color group before mortgaging." };
  }

  const mortgageValue = Math.floor(space.price / 2);
  state.mortgaged = true;
  player.money += mortgageValue;

  addLog(
    room,
    `${player.name} mortgaged ${space.name} (+$${mortgageValue}).`,
    "mortgage"
  );
  return { success: true, mortgageValue };
}

function unmortgageProperty(room, player, propertyIndex) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }

  const space = getSpace(propertyIndex, room.mapSize);
  if (!space || !isPurchasable(space)) {
    return { error: "Invalid property." };
  }

  const state = room.game.propertyStates[propertyIndex];
  if (!state || state.ownerId !== player.id) {
    return { error: "You do not own this property." };
  }

  if (!state.mortgaged) {
    return { error: "This property is not mortgaged." };
  }

  const cost = Math.ceil(Math.floor(space.price / 2) * 1.1);
  if (player.money < cost) {
    return { error: `You need $${cost} to unmortgage ${space.name}.` };
  }

  player.money -= cost;
  state.mortgaged = false;

  addLog(
    room,
    `${player.name} unmortgaged ${space.name} (-$${cost}).`,
    "mortgage"
  );
  return { success: true, cost };
}

function sellProperty(room, player, propertyIndex) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }
  if (player.bankrupt) return { error: "Bankrupt players cannot sell properties." };
  if (room.game.auction) return { error: "Finish the auction before selling properties." };

  const space = getSpace(propertyIndex, room.mapSize);
  if (!space || !isPurchasable(space)) {
    return { error: "Invalid property." };
  }

  const state = room.game.propertyStates[propertyIndex];
  if (!state || state.ownerId !== player.id) {
    return { error: "You do not own this property." };
  }

  if (state.mortgaged) {
    return { error: "Unmortgage this property before selling it." };
  }

  if (space.type === "property" && groupHasBuildings(room, space.group)) {
    return { error: "Sell all buildings in this color group before selling the property." };
  }

  const saleValue = Math.floor(space.price / 2);
  player.money += saleValue;
  player.properties = player.properties.filter((idx) => idx !== propertyIndex);
  room.game.propertyStates[propertyIndex] = {
    ownerId: null,
    houses: 0,
    mortgaged: false,
  };

  // Cancel any pending trades referencing this sold property
  room.game.trades.forEach((t) => {
    if (
      t.status === "pending" &&
      (t.offerProperties.includes(propertyIndex) ||
        t.requestProperties.includes(propertyIndex))
    ) {
      t.status = "cancelled";
    }
  });

  addLog(
    room,
    `${player.name} sold ${space.name} back to the bank (+$${saleValue}).`,
    "purchase"
  );
  return { success: true, saleValue };
}

function validateTradeOffer(room, trade) {
  const fromPlayer = findPlayerById(room, trade.fromPlayerId);
  const toPlayer = findPlayerById(room, trade.toPlayerId);
  if (!fromPlayer || !toPlayer || fromPlayer.bankrupt || toPlayer.bankrupt) {
    return { error: "One of the players is no longer active." };
  }

  if (fromPlayer.id === toPlayer.id) {
    return { error: "You cannot trade with yourself." };
  }

  if (trade.offerCash < 0 || trade.requestCash < 0) {
    return { error: "Cash amounts cannot be negative." };
  }

  if (fromPlayer.money < trade.offerCash) {
    return { error: `${fromPlayer.name} does not have $${trade.offerCash}.` };
  }

  if (toPlayer.money < trade.requestCash) {
    return { error: `${toPlayer.name} does not have $${trade.requestCash}.` };
  }

  for (const idx of trade.offerProperties) {
    const state = room.game.propertyStates[idx];
    const space = getSpace(idx, room.mapSize);
    if (!state || state.ownerId !== fromPlayer.id) {
      return { error: `${fromPlayer.name} no longer owns ${space?.name || idx}.` };
    }
    if (space?.type === "property" && groupHasBuildings(room, space.group)) {
      return { error: `Sell buildings on ${space.name}'s group before trading it.` };
    }
  }

  for (const idx of trade.requestProperties) {
    const state = room.game.propertyStates[idx];
    const space = getSpace(idx, room.mapSize);
    if (!state || state.ownerId !== toPlayer.id) {
      return { error: `${toPlayer.name} no longer owns ${space?.name || idx}.` };
    }
    if (space?.type === "property" && groupHasBuildings(room, space.group)) {
      return { error: `Sell buildings on ${space.name}'s group before trading it.` };
    }
  }

  if (
    trade.offerCash === 0 &&
    trade.requestCash === 0 &&
    trade.offerProperties.length === 0 &&
    trade.requestProperties.length === 0
  ) {
    return { error: "Trade must include cash or at least one property." };
  }

  return { fromPlayer, toPlayer };
}

function calculatePlayerNetWorth(room, player) {
  let worth = Math.max(0, Number(player.money || 0));
  for (const idx of player.properties || []) {
    const space = getSpace(idx, room.mapSize);
    const state = room.game?.propertyStates?.[idx];
    if (!space) continue;
    worth += state?.mortgaged ? Math.floor(space.price / 2) : space.price;
    if (space.houseCost && state?.houses) {
      worth += state.houses * space.houseCost;
    }
  }
  return worth;
}

function buildRankings(room, winnerId = null) {
  return [...room.players]
    .map((p) => ({
      playerId: p.id,
      name: p.name,
      color: p.color,
      bankrupt: Boolean(p.bankrupt),
      money: Number(p.money || 0),
      propertiesCount: p.properties?.length || 0,
      netWorth: p.bankrupt ? 0 : calculatePlayerNetWorth(room, p),
    }))
    .sort((a, b) => {
      if (a.playerId === winnerId) return -1;
      if (b.playerId === winnerId) return 1;
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      return b.netWorth - a.netWorth;
    });
}

function declareBankruptcy(room, player) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }
  if (!player || player.bankrupt) {
    return { error: "Player is already bankrupt." };
  }

  const debt =
    room.game.pendingDebt && room.game.pendingDebt.playerId === player.id
      ? room.game.pendingDebt
      : null;

  // Liquidate any houses/hotels on player's properties at 50% value
  let cashPool = Math.max(0, Number(player.money || 0));
  for (const idx of player.properties || []) {
    const space = getSpace(idx, room.mapSize);
    const state = room.game.propertyStates[idx];
    if (space?.houseCost && state?.houses > 0) {
      cashPool += state.houses * Math.floor(space.houseCost / 2);
      state.houses = 0;
    }
  }

  const creditor =
    debt?.creditorId && debt.creditorId !== "ALL_OTHERS"
      ? findPlayerById(room, debt.creditorId)
      : null;

  if (creditor && !creditor.bankrupt) {
    creditor.money += cashPool;
    for (const idx of [...(player.properties || [])]) {
      transferProperty(room, player, creditor, idx);
    }
    addLog(
      room,
      `${player.name} went bankrupt! Cash ($${cashPool}) and properties transferred to ${creditor.name}.`,
      "bankrupt"
    );
  } else {
    if (debt?.creditorId === "ALL_OTHERS" && cashPool > 0) {
      const others = room.players.filter((p) => p.id !== player.id && !p.bankrupt);
      const each = Math.floor(cashPool / Math.max(1, others.length));
      others.forEach((other) => {
        other.money += each;
      });
    }
    for (const idx of [...(player.properties || [])]) {
      if (room.game.propertyStates[idx]) {
        room.game.propertyStates[idx] = {
          ownerId: null,
          houses: 0,
          mortgaged: false,
        };
      }
    }
    addLog(
      room,
      `${player.name} declared bankruptcy and exited the game.`,
      "bankrupt"
    );
  }

  player.bankrupt = true;
  player.money = 0;
  player.properties = [];
  player.inJail = false;

  if (debt) {
    room.game.pendingDebt = null;
  }
  if (getCurrentPlayer(room)?.id === player.id) {
    room.game.pendingPurchase = null;
  }

  // Cancel any pending trades involving the bankrupt player
  room.game.trades.forEach((t) => {
    if (
      t.status === "pending" &&
      (t.fromPlayerId === player.id || t.toPlayerId === player.id)
    ) {
      t.status = "cancelled";
    }
  });

  const activePlayers = room.players.filter((p) => !p.bankrupt);
  if (activePlayers.length <= 1) {
    const winner = activePlayers[0] || null;
    room.status = "finished";
    room.game.canRollAgain = false;
    room.game.auction = null;
    room.game.winner = {
      playerId: winner?.id || null,
      playerName: winner?.name || "No Winner",
      netWorth: winner ? calculatePlayerNetWorth(room, winner) : 0,
      rankings: buildRankings(room, winner?.id),
      finishedAt: Date.now(),
    };
    addLog(
      room,
      `${room.game.winner.playerName} wins PROPERTYVERSE!`,
      "winner"
    );
    return { success: true, gameEnded: true, winner: room.game.winner };
  }

  if (getCurrentPlayer(room)?.id === player.id) {
    advanceTurn(room);
  }

  return { success: true, gameEnded: false };
}

function hydrateRoomFromSnapshot(snapshot) {
  if (!snapshot?.code) return null;
  return {
    code: snapshot.code,
    status: snapshot.status,
    mapSize: normalizeMapSize(snapshot.mapSize),
    hostId: snapshot.hostId,
    createdAt: Date.now(),
    disconnectTimers: new Map(),
    players: (snapshot.players || []).map((p) => ({
      ...p,
      socketId: null,
      connected: false,
    })),
    game: snapshot.game
      ? {
          ...snapshot.game,
          auction: snapshot.game.auction
            ? { ...snapshot.game.auction, timer: null }
            : null,
        }
      : null,
  };
}

function ownsFullGroup(room, playerId, group) {
  const members = getBoardConfig(room.mapSize).groupMembers[group];
  if (!members || !members.length) return false;
  return members.every(
    (idx) => room.game.propertyStates[idx]?.ownerId === playerId
  );
}

function calculateRent(room, space, diceTotal = 7) {
  if (!space || !isPurchasable(space)) return 0;
  const state = room.game.propertyStates[space.index];
  if (!state?.ownerId || state.mortgaged) return 0;
  const { groupMembers } = getBoardConfig(room.mapSize);

  if (space.type === "airport") {
    const ownedCount = (groupMembers.airport || []).filter(
      (idx) => room.game.propertyStates[idx]?.ownerId === state.ownerId
    ).length;
    return space.rent[Math.max(0, ownedCount - 1)] || 25;
  }

  if (space.type === "utility") {
    const ownedCount = (groupMembers.utility || []).filter(
      (idx) => room.game.propertyStates[idx]?.ownerId === state.ownerId
    ).length;
    const multiplier = ownedCount >= 2 ? 10 : 4;
    return multiplier * Math.max(2, Number(diceTotal || 7));
  }

  const houses = Number(state.houses || 0);
  if (houses > 0) {
    return space.rent[Math.min(houses, 5)];
  }

  const base = space.rent[0];
  return ownsFullGroup(room, state.ownerId, space.group) ? base * 2 : base;
}

function chargePlayer(room, player, amount, creditorId, reason) {
  if (amount <= 0) return { paid: true };

  if (player.money >= amount) {
    player.money -= amount;
    if (creditorId === "ALL_OTHERS") {
      const others = room.players.filter(
        (p) => p.id !== player.id && !p.bankrupt
      );
      const each = Math.floor(amount / Math.max(1, others.length));
      others.forEach((other) => {
        other.money += each;
      });
    } else if (creditorId) {
      const creditor = findPlayerById(room, creditorId);
      if (creditor) creditor.money += amount;
    } else if (room.settings?.vacationJackpot && room.game) {
      room.game.jackpotPool = Number(room.game.jackpotPool || 0) + amount;
    }
    return { paid: true };
  }

  room.game.pendingDebt = {
    playerId: player.id,
    amount,
    creditorId: creditorId || null,
    reason,
  };
  return { paid: false };
}

function sendPlayerToJail(room, player, reasonText) {
  const { jailIndex } = getBoardConfig(room.mapSize);
  player.position = jailIndex;
  player.inJail = true;
  player.jailTurns = 0;
  room.game.canRollAgain = false;
  room.game.doublesCount = 0;
  room.game.pendingPurchase = null;
  if (reasonText) {
    addLog(room, reasonText, "jail");
  }
}

function resolveCard(room, player, space, diceTotal) {
  const config = getBoardConfig(room.mapSize);
  const card = drawCard(space.type);
  room.game.lastCard = {
    ...card,
    playerId: player.id,
    playerName: player.name,
    drawnAt: Date.now(),
  };

  addLog(
    room,
    `${player.name} drew ${space.name}: "${card.title}" — ${card.description}`,
    "card"
  );

  switch (card.action) {
    case "collect": {
      player.money += card.amount;
      break;
    }
    case "pay": {
      const res = chargePlayer(room, player, card.amount, null, card.title);
      if (!res.paid) {
        addLog(
          room,
          `${player.name} owes $${card.amount} for ${card.title}.`,
          "debt"
        );
      }
      break;
    }
    case "pay_each": {
      const others = room.players.filter(
        (p) => p.id !== player.id && !p.bankrupt
      );
      const total = card.amount * others.length;
      const res = chargePlayer(room, player, total, "ALL_OTHERS", card.title);
      if (!res.paid) {
        addLog(
          room,
          `${player.name} owes $${total} ($${card.amount} to each player).`,
          "debt"
        );
      }
      break;
    }
    case "collect_from_each": {
      const others = room.players.filter(
        (p) => p.id !== player.id && !p.bankrupt
      );
      others.forEach((other) => {
        const paid = Math.min(other.money, card.amount);
        other.money -= paid;
        player.money += paid;
      });
      break;
    }
    case "go_to_jail": {
      sendPlayerToJail(room, player, `${player.name} was sent directly to Jail!`);
      break;
    }
    case "move_to": {
      const oldPos = player.position;
      let target = card.targetIndex ?? 0;
      if (card.targetId) {
        const found = config.spaces.find((s) => s.id === card.targetId);
        if (found) target = found.index;
      }
      if (card.collectStart && (target <= oldPos || target === 0)) {
        player.money += PASS_START_REWARD;
        addLog(
          room,
          `${player.name} passed Start and collected $${PASS_START_REWARD}.`,
          "reward"
        );
      }
      player.position = target;
      resolveLanding(room, player, diceTotal, true);
      break;
    }
    case "move_relative": {
      const oldPos = player.position;
      const raw = oldPos + card.steps;
      if (card.steps > 0 && raw >= config.boardSize) {
        player.money += PASS_START_REWARD;
        addLog(
          room,
          `${player.name} passed Start and collected $${PASS_START_REWARD}.`,
          "reward"
        );
      }
      player.position = ((raw % config.boardSize) + config.boardSize) % config.boardSize;
      resolveLanding(room, player, diceTotal, true);
      break;
    }
    default:
      break;
  }
}

function resolveLanding(room, player, diceTotal, fromCard = false) {
  const space = getSpace(player.position, room.mapSize);
  if (!space) return;

  if (space.type === "corner") {
    if (space.id === "go-to-jail") {
      sendPlayerToJail(room, player, `${player.name} landed on Go To Jail!`);
    } else if (space.id === "vacation") {
      if (room.settings?.vacationJackpot && room.game.jackpotPool > 0) {
        const pot = room.game.jackpotPool;
        player.money += pot;
        room.game.jackpotPool = 0;
        addLog(
          room,
          `${player.name} landed on Vacation and won the $${pot} Tax Jackpot!`,
          "reward"
        );
      } else {
        addLog(room, `${player.name} is relaxing at Vacation.`, "info");
      }
    } else if (space.id === "jail") {
      addLog(room, `${player.name} is visiting Jail.`, "info");
    }
    return;
  }

  if (space.type === "tax") {
    const amount = space.taxAmount || 100;
    const res = chargePlayer(room, player, amount, null, space.name);
    if (res.paid) {
      addLog(room, `${player.name} paid $${amount} for ${space.name}.`, "tax");
    } else {
      addLog(room, `${player.name} owes $${amount} for ${space.name}!`, "debt");
    }
    return;
  }

  if ((space.type === "surprise" || space.type === "treasure") && !fromCard) {
    resolveCard(room, player, space, diceTotal);
    return;
  }

  if (isPurchasable(space)) {
    const state = room.game.propertyStates[space.index];
    if (!state?.ownerId) {
      room.game.pendingPurchase = space.index;
      return;
    }

    if (state.ownerId === player.id) {
      addLog(room, `${player.name} landed on their own ${space.name}.`, "info");
      return;
    }

    const owner = findPlayerById(room, state.ownerId);
    if (!owner || owner.bankrupt) return;

    if (state.mortgaged) {
      addLog(room, `${space.name} is mortgaged. No rent is due.`, "info");
      return;
    }

    const rent = calculateRent(room, space, diceTotal);
    const res = chargePlayer(
      room,
      player,
      rent,
      owner.id,
      `Rent for ${space.name}`
    );
    if (res.paid) {
      addLog(
        room,
        `${player.name} paid $${rent} rent to ${owner.name} for ${space.name}.`,
        "rent"
      );
    } else {
      addLog(
        room,
        `${player.name} owes $${rent} rent to ${owner.name} for ${space.name}!`,
        "debt"
      );
    }
  }
}

function validateLandingPurchase(room, playerId, propertyIndex) {
  if (!room || room.status !== "playing" || !room.game) {
    return { error: "Game is not running." };
  }

  const currentPlayer = getCurrentPlayer(room);
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return { error: "It is not your turn." };
  }

  if (!room.game.hasRolled) {
    return { error: "Roll the dice first." };
  }

  if (room.game.auction) {
    return { error: "An auction is already running." };
  }

  if (currentPlayer.position !== propertyIndex) {
    return { error: "You are not on this property." };
  }

  const space = getSpace(propertyIndex, room.mapSize);
  if (!isPurchasable(space)) {
    return { error: "This space cannot be purchased." };
  }

  const state = room.game.propertyStates[propertyIndex];
  if (state?.ownerId) {
    return { error: "This property is already owned." };
  }

  return { player: currentPlayer, property: space };
}

function advanceTurn(room) {
  const game = room.game;
  if (!game) return null;

  const totalPlayers = room.players.length;
  let nextIndex = game.activePlayerIndex;
  let wrapped = false;

  for (let i = 0; i < totalPlayers; i += 1) {
    nextIndex = (nextIndex + 1) % totalPlayers;
    if (nextIndex === 0) wrapped = true;
    if (!room.players[nextIndex].bankrupt) break;
  }

  if (wrapped) {
    game.turnNumber += 1;
  }

  game.activePlayerIndex = nextIndex;
  game.hasRolled = false;
  game.canRollAgain = false;
  game.doublesCount = 0;
  game.dice = null;
  game.pendingPurchase = null;
  game.pendingDebt = null;
  game.lastCard = null;
  game.turnEndsAt =
    room.settings?.turnTimerSeconds > 0
      ? Date.now() + room.settings.turnTimerSeconds * 1000
      : null;

  const nextPlayer = getCurrentPlayer(room);
  if (nextPlayer) {
    addLog(room, `${nextPlayer.name}'s turn.`, "turn");
  }
  return nextPlayer;
}

module.exports = {
  STARTING_MONEY,
  PASS_START_REWARD,
  JAIL_BAIL,
  AUCTION_DURATION_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_COLORS,
  normalizeRoomSettings,
  createId,
  serializePlayer,
  serializeAuction,
  serializeGame,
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
  groupHasBuildings,
  groupHasMortgaged,
  buildHouse,
  sellHouse,
  mortgageProperty,
  unmortgageProperty,
  sellProperty,
  validateTradeOffer,
  calculatePlayerNetWorth,
  declareBankruptcy,
  hydrateRoomFromSnapshot,
  ownsFullGroup,
  calculateRent,
  chargePlayer,
  sendPlayerToJail,
  resolveLanding,
  validateLandingPurchase,
  advanceTurn,
};
