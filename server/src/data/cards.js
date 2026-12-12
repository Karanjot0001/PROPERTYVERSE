const SURPRISE_CARDS = [
  {
    id: "surprise-start",
    deck: "surprise",
    title: "Express Flight to Start",
    description: "Advance directly to Start and collect $200.",
    action: "move_to",
    targetIndex: 0,
    collectStart: true,
  },
  {
    id: "surprise-zurich",
    deck: "surprise",
    title: "Alpine Summit Invitation",
    description: "Fly to Zurich. If you pass Start, collect $200.",
    action: "move_to",
    targetId: "zurich",
    collectStart: true,
  },
  {
    id: "surprise-back-3",
    deck: "surprise",
    title: "Detour Ahead",
    description: "Traffic diversion! Move back 3 spaces.",
    action: "move_relative",
    steps: -3,
  },
  {
    id: "surprise-forward-4",
    deck: "surprise",
    title: "Tailwind Boost",
    description: "Move forward 4 spaces.",
    action: "move_relative",
    steps: 4,
  },
  {
    id: "surprise-dividend",
    deck: "surprise",
    title: "Tech Portfolio Dividend",
    description: "Collect $150 from the bank.",
    action: "collect",
    amount: 150,
  },
  {
    id: "surprise-fine",
    deck: "surprise",
    title: "Zoning Compliance Fine",
    description: "Pay $75 to the bank.",
    action: "pay",
    amount: 75,
  },
  {
    id: "surprise-jail",
    deck: "surprise",
    title: "Audit Investigation",
    description: "Go directly to Jail. Do not pass Start or collect $200.",
    action: "go_to_jail",
  },
  {
    id: "surprise-chair",
    deck: "surprise",
    title: "Boardroom Hosting",
    description: "Pay each active player $25 for summit expenses.",
    action: "pay_each",
    amount: 25,
  },
];

const TREASURE_CARDS = [
  {
    id: "treasure-grant",
    deck: "treasure",
    title: "Urban Development Grant",
    description: "Collect $200 from the bank.",
    action: "collect",
    amount: 200,
  },
  {
    id: "treasure-tax-refund",
    deck: "treasure",
    title: "Tax Refund",
    description: "Collect $100 from the bank.",
    action: "collect",
    amount: 100,
  },
  {
    id: "treasure-birthday",
    deck: "treasure",
    title: "Empire Anniversary",
    description: "Collect $30 from every other active player.",
    action: "collect_from_each",
    amount: 30,
  },
  {
    id: "treasure-maintenance",
    deck: "treasure",
    title: "City Infrastructure Levy",
    description: "Pay $100 to the bank.",
    action: "pay",
    amount: 100,
  },
  {
    id: "treasure-medical",
    deck: "treasure",
    title: "Insurance Premium",
    description: "Pay $50 to the bank.",
    action: "pay",
    amount: 50,
  },
  {
    id: "treasure-bonus",
    deck: "treasure",
    title: "Rental Yield Bonus",
    description: "Collect $75 from the bank.",
    action: "collect",
    amount: 75,
  },
  {
    id: "treasure-start",
    deck: "treasure",
    title: "Priority Boarding",
    description: "Advance to Start and collect $200.",
    action: "move_to",
    targetIndex: 0,
    collectStart: true,
  },
  {
    id: "treasure-jail",
    deck: "treasure",
    title: "Permit Revoked",
    description: "Go directly to Jail. Do not pass Start.",
    action: "go_to_jail",
  },
];

function drawCard(deckType) {
  const deck = deckType === "surprise" ? SURPRISE_CARDS : TREASURE_CARDS;
  return deck[Math.floor(Math.random() * deck.length)];
}

module.exports = {
  SURPRISE_CARDS,
  TREASURE_CARDS,
  drawCard,
};
