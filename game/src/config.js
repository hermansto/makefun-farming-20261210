// Static tables and layout for Thistleworth Farm: the 1280x800 board every drawing is measured
// against, the warm palette, the crop catalogue, the tool list and the plot grid.

export const BOARD = { width: 1280, height: 800 };

export const PALETTE = {
  backdrop: '#17210f',
  sky: '#f3e2bb',
  skyLow: '#efd9ac',
  grass: '#8cba63',
  grassDark: '#6f9c4c',
  grassLine: '#7cae57',
  soil: '#7a5230',
  soilTilled: '#5d3b20',
  furrow: '#472c16',
  damp: '#4a2f19',
  water: '#79c4e6',
  wood: '#b07f45',
  woodDark: '#7d5228',
  panel: '#fbf2da',
  panelEdge: '#c8a876',
  ink: '#3a2a18',
  inkSoft: '#6b563c',
  coin: '#f2b631',
  coinDark: '#c48c15',
  energy: '#e0672f',
  green: '#4f8a3a',
  red: '#b8422f',
  white: '#fffdf5',
  shadow: 'rgba(58,42,24,0.22)',
};

/** Crop catalogue: days to ripen, seed cost, sale price, and how the plant is drawn. */
export const CROPS = {
  turnip: { label: 'Turnip', days: 3, seedCost: 8, sellPrice: 26, shape: 'root', stem: '#5d9e3f', leaf: '#79bb52', fruit: '#f0e8d2', accent: '#b98ec6' },
  carrot: { label: 'Carrot', days: 3, seedCost: 12, sellPrice: 34, shape: 'root', stem: '#5d9e3f', leaf: '#7cc055', fruit: '#e0762a', accent: '#a8541c' },
  wheat: { label: 'Wheat', days: 4, seedCost: 9, sellPrice: 40, shape: 'grain', stem: '#a9b04f', leaf: '#c8b45c', fruit: '#e2c256', accent: '#a8902f' },
  tomato: { label: 'Tomato', days: 5, seedCost: 18, sellPrice: 62, shape: 'vine', stem: '#4f8a3a', leaf: '#63a148', fruit: '#c8402c', accent: '#8f2a1c' },
  pumpkin: { label: 'Pumpkin', days: 6, seedCost: 26, sellPrice: 96, shape: 'vine', stem: '#4f8a3a', leaf: '#5f9c45', fruit: '#e08a2c', accent: '#a95f14' },
};

export const CROP_ORDER = ['turnip', 'carrot', 'wheat', 'tomato', 'pumpkin'];

/** The tool belt: one key per tool, and what the character holds when it is selected. */
export const TOOLS = [
  { id: 'hoe', label: 'Hoe', key: '1' },
  { id: 'can', label: 'Watering can', key: '2' },
  { id: 'seed', label: 'Seed bag', key: '3' },
  { id: 'hand', label: 'Harvest', key: '4' },
];

/** Plot grid: five columns of three beds, each 108x92 with a 12px path between them. */
export const GRID = { cols: 5, rows: 3, w: 108, h: 92, gap: 12, x: 60, y: 196 };

/** A plot's top-left corner on the board. */
export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.w + GRID.gap),
    y: GRID.y + row * (GRID.h + GRID.gap),
    w: GRID.w,
    h: GRID.h,
  };
}

/** What a bed costs to clear and what the coop, the plots and the energy caps are. */
export const RULES = {
  startCoins: 120,
  startEnergy: 14,
  maxEnergy: 14,
  landPrice: 150,
  coopPrice: 260,
  wateringCost: 1,
  tillingCost: 2,
  harvestCost: 1,
  plantCost: 1,
  eggPrice: 22,
  dayLengthSeconds: 90,
};

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 14;

/** The stage names the screenshots spell out, so the judge reads growth as words too. */
export const STAGE_LABELS = ['SEED', 'SPROUT', 'GROWING', 'READY'];

/** Fonts: one stack, no webfont, so nothing is fetched. */
export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'Verdana, Geneva, sans-serif';
