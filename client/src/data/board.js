export const VALID_MAP_SIZES = [20, 30, 40, 50];
export const DEFAULT_MAP_SIZE = 40;

export const MAP_LABELS = {
  20: { label: "20 Spaces", subtitle: "Quick Sprint" },
  30: { label: "30 Spaces", subtitle: "Balanced Match" },
  40: { label: "40 Spaces", subtitle: "Classic Board" },
  50: { label: "50 Spaces", subtitle: "Mega World" },
};

export const GROUP_COLORS = {
  brown: "#A86B43",
  sky: "#38BDF8",
  magenta: "#E879F9",
  orange: "#FB923C",
  crimson: "#F43F5E",
  gold: "#FACC15",
  emerald: "#10B981",
  teal: "#14B8A6",
  violet: "#8B5CF6",
  sapphire: "#6366F1",
  airport: "#94A3B8",
  utility: "#22D3EE",
  tax: "#FF6684",
  surprise: "#D946EF",
  treasure: "#FFC83D",
};

export const PLAYER_COLORS = [
  "#00D9FF",
  "#FFC83D",
  "#00E69A",
  "#FF5C8A",
  "#A78BFA",
  "#FF8A3D",
];

const SPACES_20 = [
  { index: 0, id: "start", name: "Start", type: "corner", icon: "➜" },
  { index: 1, id: "lisbon", name: "Lisbon", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [2, 10, 30, 90, 160, 250] },
  { index: 2, id: "treasure-1", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 3, id: "porto", name: "Porto", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450] },
  { index: 4, id: "atlantic-hub", name: "Atlantic Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 5, id: "jail", name: "Jail", type: "corner", icon: "♜" },
  { index: 6, id: "guadalajara", name: "Guadalajara", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 100, houseCost: 50, rent: [6, 30, 90, 270, 400, 550] },
  { index: 7, id: "income-tax", name: "Income Tax", type: "tax", taxAmount: 200 },
  { index: 8, id: "mexico-city", name: "Mexico City", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 120, houseCost: 50, rent: [8, 40, 100, 300, 450, 600] },
  { index: 9, id: "surprise-1", name: "Surprise", type: "surprise", icon: "?" },
  { index: 10, id: "vacation", name: "Vacation", type: "corner", icon: "🌴" },
  { index: 11, id: "bangkok", name: "Bangkok", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 160, houseCost: 100, rent: [12, 60, 180, 500, 700, 900] },
  { index: 12, id: "solar-grid", name: "Solar Grid", type: "utility", group: "utility", price: 150 },
  { index: 13, id: "phuket", name: "Phuket", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 140, houseCost: 100, rent: [10, 50, 150, 450, 625, 750] },
  { index: 14, id: "asia-hub", name: "Asia Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 15, id: "go-to-jail", name: "Go To Jail", type: "corner", icon: "🚨" },
  { index: 16, id: "osaka", name: "Osaka", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 300, houseCost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
  { index: 17, id: "tokyo", name: "Tokyo", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 320, houseCost: 200, rent: [28, 150, 450, 1000, 1200, 1400] },
  { index: 18, id: "geneva", name: "Geneva", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 350, houseCost: 200, rent: [35, 175, 500, 1100, 1300, 1500] },
  { index: 19, id: "zurich", name: "Zurich", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 400, houseCost: 200, rent: [50, 200, 600, 1400, 1700, 2000] },
];

const SPACES_30 = [
  { index: 0, id: "start", name: "Start", type: "corner", icon: "➜" },
  { index: 1, id: "lisbon", name: "Lisbon", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [2, 10, 30, 90, 160, 250] },
  { index: 2, id: "treasure-1", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 3, id: "porto", name: "Porto", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450] },
  { index: 4, id: "income-tax", name: "Income Tax", type: "tax", taxAmount: 200 },
  { index: 5, id: "atlantic-hub", name: "Atlantic Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 6, id: "guadalajara", name: "Guadalajara", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 100, houseCost: 50, rent: [6, 30, 90, 270, 400, 550] },
  { index: 7, id: "surprise-1", name: "Surprise", type: "surprise", icon: "?" },
  { index: 8, id: "mexico-city", name: "Mexico City", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 120, houseCost: 50, rent: [8, 40, 100, 300, 450, 600] },
  { index: 9, id: "jail", name: "Jail", type: "corner", icon: "♜" },
  { index: 10, id: "chiang-mai", name: "Chiang Mai", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 140, houseCost: 100, rent: [10, 50, 150, 450, 625, 750] },
  { index: 11, id: "solar-grid", name: "Solar Grid", type: "utility", group: "utility", price: 150 },
  { index: 12, id: "bangkok", name: "Bangkok", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 160, houseCost: 100, rent: [12, 60, 180, 500, 700, 900] },
  { index: 13, id: "izmir", name: "Izmir", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 180, houseCost: 100, rent: [14, 70, 200, 550, 750, 950] },
  { index: 14, id: "istanbul", name: "Istanbul", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 200, houseCost: 100, rent: [16, 80, 220, 600, 800, 1000] },
  { index: 15, id: "vacation", name: "Vacation", type: "corner", icon: "🌴" },
  { index: 16, id: "seville", name: "Seville", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 220, houseCost: 150, rent: [18, 90, 250, 700, 875, 1050] },
  { index: 17, id: "surprise-2", name: "Surprise", type: "surprise", icon: "?" },
  { index: 18, id: "valencia", name: "Valencia", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 240, houseCost: 150, rent: [20, 100, 300, 750, 925, 1100] },
  { index: 19, id: "euro-hub", name: "Euro Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 20, id: "incheon", name: "Incheon", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 260, houseCost: 150, rent: [22, 110, 330, 800, 975, 1150] },
  { index: 21, id: "water-works", name: "Water Works", type: "utility", group: "utility", price: 150 },
  { index: 22, id: "seoul", name: "Seoul", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 280, houseCost: 150, rent: [24, 120, 360, 850, 1025, 1200] },
  { index: 23, id: "luxury-tax", name: "Luxury Tax", type: "tax", taxAmount: 100 },
  { index: 24, id: "go-to-jail", name: "Go To Jail", type: "corner", icon: "🚨" },
  { index: 25, id: "osaka", name: "Osaka", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 300, houseCost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
  { index: 26, id: "treasure-2", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 27, id: "tokyo", name: "Tokyo", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 320, houseCost: 200, rent: [28, 150, 450, 1000, 1200, 1400] },
  { index: 28, id: "geneva", name: "Geneva", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 350, houseCost: 200, rent: [35, 175, 500, 1100, 1300, 1500] },
  { index: 29, id: "zurich", name: "Zurich", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 400, houseCost: 200, rent: [50, 200, 600, 1400, 1700, 2000] },
];

const SPACES_40 = [
  { index: 0, id: "start", name: "Start", type: "corner", icon: "➜" },
  { index: 1, id: "lisbon", name: "Lisbon", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [2, 10, 30, 90, 160, 250] },
  { index: 2, id: "treasure-1", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 3, id: "porto", name: "Porto", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450] },
  { index: 4, id: "income-tax", name: "Income Tax", type: "tax", taxAmount: 200 },
  { index: 5, id: "atlantic-hub", name: "Atlantic Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 6, id: "guadalajara", name: "Guadalajara", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 100, houseCost: 50, rent: [6, 30, 90, 270, 400, 550] },
  { index: 7, id: "surprise-1", name: "Surprise", type: "surprise", icon: "?" },
  { index: 8, id: "monterrey", name: "Monterrey", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 100, houseCost: 50, rent: [6, 30, 90, 270, 400, 550] },
  { index: 9, id: "mexico-city", name: "Mexico City", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 120, houseCost: 50, rent: [8, 40, 100, 300, 450, 600] },
  { index: 10, id: "jail", name: "Jail", type: "corner", icon: "♜" },
  { index: 11, id: "chiang-mai", name: "Chiang Mai", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 140, houseCost: 100, rent: [10, 50, 150, 450, 625, 750] },
  { index: 12, id: "solar-grid", name: "Solar Grid", type: "utility", group: "utility", price: 150 },
  { index: 13, id: "phuket", name: "Phuket", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 140, houseCost: 100, rent: [10, 50, 150, 450, 625, 750] },
  { index: 14, id: "bangkok", name: "Bangkok", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 160, houseCost: 100, rent: [12, 60, 180, 500, 700, 900] },
  { index: 15, id: "pacific-hub", name: "Pacific Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 16, id: "izmir", name: "Izmir", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 180, houseCost: 100, rent: [14, 70, 200, 550, 750, 950] },
  { index: 17, id: "treasure-2", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 18, id: "antalya", name: "Antalya", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 180, houseCost: 100, rent: [14, 70, 200, 550, 750, 950] },
  { index: 19, id: "istanbul", name: "Istanbul", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 200, houseCost: 100, rent: [16, 80, 220, 600, 800, 1000] },
  { index: 20, id: "vacation", name: "Vacation", type: "corner", icon: "🌴" },
  { index: 21, id: "seville", name: "Seville", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 220, houseCost: 150, rent: [18, 90, 250, 700, 875, 1050] },
  { index: 22, id: "surprise-2", name: "Surprise", type: "surprise", icon: "?" },
  { index: 23, id: "valencia", name: "Valencia", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 220, houseCost: 150, rent: [18, 90, 250, 700, 875, 1050] },
  { index: 24, id: "valencia-central", name: "Valencia Central", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 240, houseCost: 150, rent: [20, 100, 300, 750, 925, 1100] },
  { index: 25, id: "euro-hub", name: "Euro Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 26, id: "incheon", name: "Incheon", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 260, houseCost: 150, rent: [22, 110, 330, 800, 975, 1150] },
  { index: 27, id: "busan", name: "Busan", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 260, houseCost: 150, rent: [22, 110, 330, 800, 975, 1150] },
  { index: 28, id: "water-works", name: "Water Works", type: "utility", group: "utility", price: 150 },
  { index: 29, id: "seoul", name: "Seoul", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 280, houseCost: 150, rent: [24, 120, 360, 850, 1025, 1200] },
  { index: 30, id: "go-to-jail", name: "Go To Jail", type: "corner", icon: "🚨" },
  { index: 31, id: "sapporo", name: "Sapporo", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 300, houseCost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
  { index: 32, id: "osaka", name: "Osaka", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 300, houseCost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
  { index: 33, id: "treasure-3", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 34, id: "tokyo", name: "Tokyo", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 320, houseCost: 200, rent: [28, 150, 450, 1000, 1200, 1400] },
  { index: 35, id: "asia-hub", name: "Asia Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 36, id: "surprise-3", name: "Surprise", type: "surprise", icon: "?" },
  { index: 37, id: "geneva", name: "Geneva", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 350, houseCost: 200, rent: [35, 175, 500, 1100, 1300, 1500] },
  { index: 38, id: "luxury-tax", name: "Luxury Tax", type: "tax", taxAmount: 100 },
  { index: 39, id: "zurich", name: "Zurich", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 400, houseCost: 200, rent: [50, 200, 600, 1400, 1700, 2000] },
];

const SPACES_50 = [
  { index: 0, id: "start", name: "Start", type: "corner", icon: "➜" },
  { index: 1, id: "lisbon", name: "Lisbon", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [2, 10, 30, 90, 160, 250] },
  { index: 2, id: "treasure-1", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 3, id: "porto", name: "Porto", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 60, houseCost: 50, rent: [4, 20, 60, 180, 320, 450] },
  { index: 4, id: "braga", name: "Braga", flag: "🇵🇹", countryCode: "pt", type: "property", group: "brown", price: 80, houseCost: 50, rent: [5, 25, 75, 210, 360, 500] },
  { index: 5, id: "income-tax", name: "Income Tax", type: "tax", taxAmount: 200 },
  { index: 6, id: "atlantic-hub", name: "Atlantic Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 7, id: "guadalajara", name: "Guadalajara", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 100, houseCost: 50, rent: [6, 30, 90, 270, 400, 550] },
  { index: 8, id: "surprise-1", name: "Surprise", type: "surprise", icon: "?" },
  { index: 9, id: "monterrey", name: "Monterrey", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 100, houseCost: 50, rent: [6, 30, 90, 270, 400, 550] },
  { index: 10, id: "mexico-city", name: "Mexico City", flag: "🇲🇽", countryCode: "mx", type: "property", group: "sky", price: 120, houseCost: 50, rent: [8, 40, 100, 300, 450, 600] },
  { index: 11, id: "chiang-mai", name: "Chiang Mai", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 140, houseCost: 100, rent: [10, 50, 150, 450, 625, 750] },
  { index: 12, id: "phuket", name: "Phuket", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 140, houseCost: 100, rent: [10, 50, 150, 450, 625, 750] },
  { index: 13, id: "bangkok", name: "Bangkok", flag: "🇹🇭", countryCode: "th", type: "property", group: "magenta", price: 160, houseCost: 100, rent: [12, 60, 180, 500, 700, 900] },
  { index: 14, id: "jail", name: "Jail", type: "corner", icon: "♜" },
  { index: 15, id: "solar-grid", name: "Solar Grid", type: "utility", group: "utility", price: 150 },
  { index: 16, id: "izmir", name: "Izmir", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 180, houseCost: 100, rent: [14, 70, 200, 550, 750, 950] },
  { index: 17, id: "treasure-2", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 18, id: "antalya", name: "Antalya", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 180, houseCost: 100, rent: [14, 70, 200, 550, 750, 950] },
  { index: 19, id: "istanbul", name: "Istanbul", flag: "🇹🇷", countryCode: "tr", type: "property", group: "orange", price: 200, houseCost: 100, rent: [16, 80, 220, 600, 800, 1000] },
  { index: 20, id: "pacific-hub", name: "Pacific Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 21, id: "seville", name: "Seville", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 220, houseCost: 150, rent: [18, 90, 250, 700, 875, 1050] },
  { index: 22, id: "surprise-2", name: "Surprise", type: "surprise", icon: "?" },
  { index: 23, id: "valencia", name: "Valencia", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 220, houseCost: 150, rent: [18, 90, 250, 700, 875, 1050] },
  { index: 24, id: "madrid", name: "Madrid", flag: "🇪🇸", countryCode: "es", type: "property", group: "crimson", price: 240, houseCost: 150, rent: [20, 100, 300, 750, 925, 1100] },
  { index: 25, id: "vacation", name: "Vacation", type: "corner", icon: "🌴" },
  { index: 26, id: "incheon", name: "Incheon", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 260, houseCost: 150, rent: [22, 110, 330, 800, 975, 1150] },
  { index: 27, id: "busan", name: "Busan", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 260, houseCost: 150, rent: [22, 110, 330, 800, 975, 1150] },
  { index: 28, id: "seoul", name: "Seoul", flag: "🇰🇷", countryCode: "kr", type: "property", group: "gold", price: 280, houseCost: 150, rent: [24, 120, 360, 850, 1025, 1200] },
  { index: 29, id: "euro-hub", name: "Euro Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 30, id: "bengaluru", name: "Bengaluru", flag: "🇮🇳", countryCode: "in", type: "property", group: "teal", price: 290, houseCost: 150, rent: [25, 125, 370, 880, 1060, 1240] },
  { index: 31, id: "treasure-3", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 32, id: "mumbai", name: "Mumbai", flag: "🇮🇳", countryCode: "in", type: "property", group: "teal", price: 300, houseCost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
  { index: 33, id: "delhi", name: "Delhi", flag: "🇮🇳", countryCode: "in", type: "property", group: "teal", price: 310, houseCost: 200, rent: [27, 140, 420, 950, 1150, 1340] },
  { index: 34, id: "water-works", name: "Water Works", type: "utility", group: "utility", price: 150 },
  { index: 35, id: "sapporo", name: "Sapporo", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 320, houseCost: 200, rent: [28, 150, 450, 1000, 1200, 1400] },
  { index: 36, id: "surprise-3", name: "Surprise", type: "surprise", icon: "?" },
  { index: 37, id: "osaka", name: "Osaka", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 320, houseCost: 200, rent: [28, 150, 450, 1000, 1200, 1400] },
  { index: 38, id: "tokyo", name: "Tokyo", flag: "🇯🇵", countryCode: "jp", type: "property", group: "emerald", price: 340, houseCost: 200, rent: [30, 165, 480, 1050, 1250, 1450] },
  { index: 39, id: "go-to-jail", name: "Go To Jail", type: "corner", icon: "🚨" },
  { index: 40, id: "sharjah", name: "Sharjah", flag: "🇦🇪", countryCode: "ae", type: "property", group: "violet", price: 350, houseCost: 200, rent: [32, 170, 490, 1080, 1280, 1480] },
  { index: 41, id: "abu-dhabi", name: "Abu Dhabi", flag: "🇦🇪", countryCode: "ae", type: "property", group: "violet", price: 360, houseCost: 200, rent: [35, 175, 500, 1100, 1300, 1500] },
  { index: 42, id: "treasure-4", name: "Treasure", type: "treasure", icon: "🎁" },
  { index: 43, id: "dubai", name: "Dubai", flag: "🇦🇪", countryCode: "ae", type: "property", group: "violet", price: 380, houseCost: 200, rent: [40, 185, 540, 1200, 1450, 1650] },
  { index: 44, id: "asia-hub", name: "Asia Hub", type: "airport", group: "airport", price: 200, rent: [25, 50, 100, 200] },
  { index: 45, id: "surprise-4", name: "Surprise", type: "surprise", icon: "?" },
  { index: 46, id: "basel", name: "Basel", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 380, houseCost: 200, rent: [40, 185, 540, 1200, 1450, 1650] },
  { index: 47, id: "luxury-tax", name: "Luxury Tax", type: "tax", taxAmount: 100 },
  { index: 48, id: "geneva", name: "Geneva", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 400, houseCost: 200, rent: [45, 195, 580, 1300, 1550, 1800] },
  { index: 49, id: "zurich", name: "Zurich", flag: "🇨🇭", countryCode: "ch", type: "property", group: "sapphire", price: 420, houseCost: 200, rent: [55, 210, 630, 1450, 1750, 2100] },
];

export const MAP_LAYOUTS = {
  20: { mapSize: 20, cols: 6, rows: 6, spaces: SPACES_20 },
  30: { mapSize: 30, cols: 10, rows: 7, spaces: SPACES_30 },
  40: { mapSize: 40, cols: 11, rows: 11, spaces: SPACES_40 },
  50: { mapSize: 50, cols: 15, rows: 12, spaces: SPACES_50 },
};

export const BOARD_SPACES = SPACES_40;

export function getBoardConfig(mapSize = DEFAULT_MAP_SIZE) {
  const num = Number(mapSize);
  return MAP_LAYOUTS[VALID_MAP_SIZES.includes(num) ? num : DEFAULT_MAP_SIZE];
}

export function getBoardPosition(index, cols = 11, rows = 11) {
  if (index <= cols - 1) {
    return { gridRow: rows, gridColumn: cols - index };
  }
  if (index <= cols + rows - 2) {
    return { gridRow: rows - (index - (cols - 1)), gridColumn: 1 };
  }
  if (index <= 2 * cols + rows - 3) {
    return { gridRow: 1, gridColumn: index - (cols + rows - 2) + 1 };
  }
  return { gridRow: index - (2 * cols + rows - 3) + 1, gridColumn: cols };
}

export function getTileColor(space) {
  if (!space) return "#48436d";
  if (space.group && GROUP_COLORS[space.group]) return GROUP_COLORS[space.group];
  if (GROUP_COLORS[space.type]) return GROUP_COLORS[space.type];
  return "#48436d";
}

export function formatMoney(amount) {
  return `$${Number(amount ?? 0).toLocaleString("en-US")}`;
}
