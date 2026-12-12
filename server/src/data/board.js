const STARTING_MONEY = 1500;
const PASS_START_REWARD = 200;
const JAIL_INDEX = 10;
const GO_TO_JAIL_INDEX = 30;
const JAIL_BAIL = 50;
const BOARD_SIZE = 40;
const AUCTION_DURATION_MS = 10000;

const PLAYER_COLORS = [
  "#00D9FF", // Cyan
  "#FFC83D", // Gold
  "#00E69A", // Mint
  "#FF5C8A", // Rose
  "#A78BFA", // Violet
  "#FF8A3D", // Amber
];

const GROUP_COLORS = {
  brown: "#A86B43",
  sky: "#38BDF8",
  magenta: "#E879F9",
  orange: "#FB923C",
  crimson: "#F43F5E",
  gold: "#FACC15",
  emerald: "#10B981",
  sapphire: "#6366F1",
  airport: "#94A3B8",
  utility: "#22D3EE",
};

// Canonical 40-space board. Indexes 0..39 must match client/src/data/board.js.
const BOARD_SPACES = [
  { index: 0, id: "start", name: "Start", type: "corner", icon: "➜" },
  {
    index: 1,
    id: "lisbon",
    name: "Lisbon",
    type: "property",
    group: "brown",
    price: 60,
    houseCost: 50,
    rent: [2, 10, 30, 90, 160, 250],
  },
  { index: 2, id: "treasure-1", name: "Treasure", type: "treasure", icon: "🎁" },
  {
    index: 3,
    id: "porto",
    name: "Porto",
    type: "property",
    group: "brown",
    price: 60,
    houseCost: 50,
    rent: [4, 20, 60, 180, 320, 450],
  },
  { index: 4, id: "income-tax", name: "Income Tax", type: "tax", taxAmount: 200 },
  {
    index: 5,
    id: "atlantic-hub",
    name: "Atlantic Hub",
    type: "airport",
    group: "airport",
    price: 200,
    rent: [25, 50, 100, 200],
  },
  {
    index: 6,
    id: "guadalajara",
    name: "Guadalajara",
    type: "property",
    group: "sky",
    price: 100,
    houseCost: 50,
    rent: [6, 30, 90, 270, 400, 550],
  },
  { index: 7, id: "surprise-1", name: "Surprise", type: "surprise", icon: "?" },
  {
    index: 8,
    id: "monterrey",
    name: "Monterrey",
    type: "property",
    group: "sky",
    price: 100,
    houseCost: 50,
    rent: [6, 30, 90, 270, 400, 550],
  },
  {
    index: 9,
    id: "mexico-city",
    name: "Mexico City",
    type: "property",
    group: "sky",
    price: 120,
    houseCost: 50,
    rent: [8, 40, 100, 300, 450, 600],
  },
  { index: 10, id: "jail", name: "Jail", type: "corner", icon: "♜" },
  {
    index: 11,
    id: "chiang-mai",
    name: "Chiang Mai",
    type: "property",
    group: "magenta",
    price: 140,
    houseCost: 100,
    rent: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 12,
    id: "solar-grid",
    name: "Solar Grid",
    type: "utility",
    group: "utility",
    price: 150,
  },
  {
    index: 13,
    id: "phuket",
    name: "Phuket",
    type: "property",
    group: "magenta",
    price: 140,
    houseCost: 100,
    rent: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 14,
    id: "bangkok",
    name: "Bangkok",
    type: "property",
    group: "magenta",
    price: 160,
    houseCost: 100,
    rent: [12, 60, 180, 500, 700, 900],
  },
  {
    index: 15,
    id: "pacific-hub",
    name: "Pacific Hub",
    type: "airport",
    group: "airport",
    price: 200,
    rent: [25, 50, 100, 200],
  },
  {
    index: 16,
    id: "izmir",
    name: "Izmir",
    type: "property",
    group: "orange",
    price: 180,
    houseCost: 100,
    rent: [14, 70, 200, 550, 750, 950],
  },
  { index: 17, id: "treasure-2", name: "Treasure", type: "treasure", icon: "🎁" },
  {
    index: 18,
    id: "antalya",
    name: "Antalya",
    type: "property",
    group: "orange",
    price: 180,
    houseCost: 100,
    rent: [14, 70, 200, 550, 750, 950],
  },
  {
    index: 19,
    id: "istanbul",
    name: "Istanbul",
    type: "property",
    group: "orange",
    price: 200,
    houseCost: 100,
    rent: [16, 80, 220, 600, 800, 1000],
  },
  { index: 20, id: "vacation", name: "Vacation", type: "corner", icon: "🌴" },
  {
    index: 21,
    id: "seville",
    name: "Seville",
    type: "property",
    group: "crimson",
    price: 220,
    houseCost: 150,
    rent: [18, 90, 250, 700, 875, 1050],
  },
  { index: 22, id: "surprise-2", name: "Surprise", type: "surprise", icon: "?" },
  {
    index: 23,
    id: "valencia",
    name: "Valencia",
    type: "property",
    group: "crimson",
    price: 220,
    houseCost: 150,
    rent: [18, 90, 250, 700, 875, 1050],
  },
  {
    index: 24,
    id: "valencia-central",
    name: "Valencia Central",
    type: "property",
    group: "crimson",
    price: 240,
    houseCost: 150,
    rent: [20, 100, 300, 750, 925, 1100],
  },
  {
    index: 25,
    id: "euro-hub",
    name: "Euro Hub",
    type: "airport",
    group: "airport",
    price: 200,
    rent: [25, 50, 100, 200],
  },
  {
    index: 26,
    id: "incheon",
    name: "Incheon",
    type: "property",
    group: "gold",
    price: 260,
    houseCost: 150,
    rent: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 27,
    id: "busan",
    name: "Busan",
    type: "property",
    group: "gold",
    price: 260,
    houseCost: 150,
    rent: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 28,
    id: "water-works",
    name: "Water Works",
    type: "utility",
    group: "utility",
    price: 150,
  },
  {
    index: 29,
    id: "seoul",
    name: "Seoul",
    type: "property",
    group: "gold",
    price: 280,
    houseCost: 150,
    rent: [24, 120, 360, 850, 1025, 1200],
  },
  { index: 30, id: "go-to-jail", name: "Go To Jail", type: "corner", icon: "🚨" },
  {
    index: 31,
    id: "sapporo",
    name: "Sapporo",
    type: "property",
    group: "emerald",
    price: 300,
    houseCost: 200,
    rent: [26, 130, 390, 900, 1100, 1275],
  },
  {
    index: 32,
    id: "osaka",
    name: "Osaka",
    type: "property",
    group: "emerald",
    price: 300,
    houseCost: 200,
    rent: [26, 130, 390, 900, 1100, 1275],
  },
  { index: 33, id: "treasure-3", name: "Treasure", type: "treasure", icon: "🎁" },
  {
    index: 34,
    id: "tokyo",
    name: "Tokyo",
    type: "property",
    group: "emerald",
    price: 320,
    houseCost: 200,
    rent: [28, 150, 450, 1000, 1200, 1400],
  },
  {
    index: 35,
    id: "asia-hub",
    name: "Asia Hub",
    type: "airport",
    group: "airport",
    price: 200,
    rent: [25, 50, 100, 200],
  },
  { index: 36, id: "surprise-3", name: "Surprise", type: "surprise", icon: "?" },
  {
    index: 37,
    id: "geneva",
    name: "Geneva",
    type: "property",
    group: "sapphire",
    price: 350,
    houseCost: 200,
    rent: [35, 175, 500, 1100, 1300, 1500],
  },
  { index: 38, id: "luxury-tax", name: "Luxury Tax", type: "tax", taxAmount: 100 },
  {
    index: 39,
    id: "zurich",
    name: "Zurich",
    type: "property",
    group: "sapphire",
    price: 400,
    houseCost: 200,
    rent: [50, 200, 600, 1400, 1700, 2000],
  },
];

const PURCHASABLE_TYPES = new Set(["property", "airport", "utility"]);

const GROUP_MEMBERS = BOARD_SPACES.reduce((acc, space) => {
  if (space.group) {
    if (!acc[space.group]) acc[space.group] = [];
    acc[space.group].push(space.index);
  }
  return acc;
}, {});

function getSpace(index) {
  return BOARD_SPACES[index] || null;
}

function isPurchasable(space) {
  return Boolean(space && PURCHASABLE_TYPES.has(space.type));
}

module.exports = {
  STARTING_MONEY,
  PASS_START_REWARD,
  JAIL_INDEX,
  GO_TO_JAIL_INDEX,
  JAIL_BAIL,
  BOARD_SIZE,
  AUCTION_DURATION_MS,
  PLAYER_COLORS,
  GROUP_COLORS,
  BOARD_SPACES,
  GROUP_MEMBERS,
  getSpace,
  isPurchasable,
};
