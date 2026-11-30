/* Kenney Islands – island definitions. Each island is pure data: add a new Kenney kit by
 * copying its models into assets/ and pushing one more entry here.
 *
 *   terrain   weights for the land tiles (the coast ring is always sand, the outer ring water)
 *   tiles     model per terrain type; "build" says which buildings may stand on it
 *   buildings id → { name, model, cost, income (coins/s at level 1), on (terrain types), unlock }
 *             unlock: { earned: lifetime coins } and/or { have: [buildingId, count] }
 *             each extra copy costs 35% more; levels: 5, each doubles income, upgrade cost = cost × 2.6^level
 *             a building can be rebuilt as a later one on the same tile
 *   clear     cost to clear a forest / rocks tile into buildable ground
 *   goal      the building that completes the island
 *   unlock    { island, have }: sail here once that island has that building
 *   beach     share of the coast ring that is sand
 */
window.ISLANDS = [
  {
    id: "meadow", name: "Meadow Isle", radius: 4, seed: 7,
    sky: 0x9fd8ff, sea: 0x3fa3dc,
    start: 25,
    terrain: { grass: 0.5, forest: 0.3, hill: 0.06, stone: 0.14 },
    tiles: {
      grass: { model: "grass" }, forest: { model: "grass-forest", clearTo: "grass", clear: 12 },
      hill: { model: "grass-hill" }, stone: { model: "stone-rocks" }, sand: { model: "sand" },
      water: { model: "water" }, waterDeco: { model: "water-rocks" },
    },
    buildings: [
      { id: "house", name: "Cottage", model: "building-house", cost: 20, income: 1, on: ["grass"] },
      { id: "farm", name: "Farm", model: "building-farm", cost: 300, income: 6, on: ["grass"], unlock: { earned: 220 } },
      { id: "sheep", name: "Sheep Pen", model: "building-sheep", cost: 3400, income: 30, on: ["grass"], unlock: { earned: 2700, have: ["farm", 1] } },
      { id: "mill", name: "Windmill", model: "building-mill", cost: 27000, income: 110, on: ["grass", "hill"], unlock: { earned: 24000, have: ["sheep", 1] } },
      { id: "port", name: "Harbour", model: "building-port", cost: 180000, income: 350, on: ["sand"], unlock: { earned: 150000 }, max: 4 },
      { id: "market", name: "Market", model: "building-market", cost: 1100000, income: 1100, on: ["grass"], unlock: { earned: 910000, have: ["mill", 1] } },
      { id: "mine", name: "Mine", model: "building-mine", cost: 6800000, income: 3300, on: ["stone"], unlock: { earned: 5700000 } },
      { id: "wizard", name: "Wizard Tower", model: "building-wizard-tower", cost: 43000000, income: 10000, on: ["grass", "hill"], unlock: { earned: 34000000, have: ["market", 1] } },
      { id: "castle", name: "Castle", model: "building-castle", cost: 310000000, income: 32000, on: ["grass", "hill"], unlock: { earned: 260000000, have: ["wizard", 1] }, max: 1 },
    ],
    goal: "castle",
  },
  {
    id: "dune", name: "Dune Isle", radius: 4, seed: 23, beach: 0.7,
    sky: 0xffe2b8, sea: 0x2fb5c4, start: 200,
    unlock: { island: "meadow", have: "market" },
    terrain: { desert: 0.55, rocks: 0.25, stone: 0.2 },
    tiles: {
      desert: { model: "sand-desert" }, rocks: { model: "sand-rocks", clearTo: "desert", clear: 150 },
      stone: { model: "stone" }, sand: { model: "sand" },
      water: { model: "water" }, waterDeco: { model: "water-island" },
    },
    buildings: [
      { id: "village", name: "Village", model: "building-village", cost: 200, income: 8, on: ["desert"] },
      { id: "dock", name: "Dock", model: "building-dock", cost: 2500, income: 60, on: ["sand"], unlock: { earned: 1500 }, max: 5 },
      { id: "archery", name: "Archery Range", model: "building-archery", cost: 20000, income: 300, on: ["desert"], unlock: { earned: 15000, have: ["dock", 1] } },
      { id: "smelter", name: "Smelter", model: "building-smelter", cost: 150000, income: 1500, on: ["stone"], unlock: { earned: 120000 } },
      { id: "dmarket", name: "Bazaar", model: "building-market", cost: 1200000, income: 7500, on: ["desert"], unlock: { earned: 1000000, have: ["smelter", 1] } },
      { id: "tower", name: "Watchtower", model: "building-tower", cost: 9000000, income: 36000, on: ["desert", "stone"], unlock: { earned: 8000000, have: ["dmarket", 1] } },
      { id: "fort", name: "Desert Fort", model: "building-castle", cost: 80000000, income: 180000, on: ["desert"], unlock: { earned: 60000000, have: ["tower", 1] }, max: 1 },
    ],
    goal: "fort",
  },
  {
    id: "highland", name: "Highland Isle", radius: 4, seed: 41, beach: 0.35,
    sky: 0xc9d8f0, sea: 0x356fb0, start: 2000,
    unlock: { island: "dune", have: "dmarket" },
    terrain: { grass: 0.35, forest: 0.25, hill: 0.25, peak: 0.15 },
    tiles: {
      grass: { model: "grass" }, forest: { model: "grass-forest", clearTo: "lumber", clear: 1500 }, lumber: { model: "dirt-lumber" },
      hill: { model: "stone-hill" }, peak: { model: "stone-mountain" }, sand: { model: "sand" },
      water: { model: "water" }, waterDeco: { model: "water-rocks" },
    },
    buildings: [
      { id: "cabin", name: "Log Cabin", model: "building-cabin", cost: 2000, income: 70, on: ["grass", "lumber"] },
      { id: "watermill", name: "Watermill", model: "building-watermill", cost: 25000, income: 600, on: ["grass", "sand"], unlock: { earned: 20000 } },
      { id: "hmine", name: "Deep Mine", model: "building-mine", cost: 250000, income: 4000, on: ["hill"], unlock: { earned: 200000, have: ["watermill", 1] } },
      { id: "walls", name: "Stone Walls", model: "building-walls", cost: 2500000, income: 25000, on: ["grass", "lumber"], unlock: { earned: 2000000 } },
      { id: "hwizard", name: "Sky Tower", model: "building-wizard-tower", cost: 25000000, income: 160000, on: ["hill", "grass"], unlock: { earned: 20000000, have: ["hmine", 2] } },
      { id: "citadel", name: "Citadel", model: "building-castle", cost: 300000000, income: 900000, on: ["grass", "lumber", "hill"], unlock: { earned: 250000000, have: ["hwizard", 1] }, max: 1 },
    ],
    goal: "citadel",
  },
];
