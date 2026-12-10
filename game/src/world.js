// The farm itself: beds, crops and their growth, the energy a day gives, coins, the barn's
// chickens and the market's daily prices. Pure state and rules, no drawing: every action returns
// what happened so the screen can show it and the HUD can read the same numbers.
import { CROPS, CROP_ORDER, DAYS_PER_SEASON, GRID, RULES, SEASONS } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_ACTION = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_SLEEP = 4;

const BED_COUNT = GRID.cols * GRID.rows;
/** One bed: locked until bought, then tilled, then sown, watered and grown. */
function makeBed(index) {
  return {
    index,
    unlocked: index < 6,
    tilled: false,
    watered: false,
    crop: null,
    age: 0,
    dead: false,
  };
}

export function createFarm() {
  return {
    beds: Array.from({ length: BED_COUNT }, (_, index) => makeBed(index)),
    coins: RULES.startCoins,
    energy: RULES.startEnergy,
    day: 1,
    seasonIndex: 0,
    year: 1,
    cursor: 0,
    tool: 'hoe',
    seed: CROP_ORDER[0],
    inventory: { turnip: 4, carrot: 2, wheat: 0, tomato: 0, pumpkin: 0 },
    seeds: { turnip: 4, carrot: 2, wheat: 2, tomato: 0, pumpkin: 0 },
    eggs: 0,
    chickens: 2,
    coop: false,
    market: { turnip: 26, carrot: 34, wheat: 40, tomato: 62, pumpkin: 96 },
    marketTrend: { turnip: 0, carrot: 0, wheat: 0, tomato: 0, pumpkin: 0 },
    coinsEarned: 0,
    harvests: 0,
    // Where the farmer stands and how far through a swing he is: the renderer draws him there.
    farmer: { x: 200, y: 610, swing: 0, tool: 'hoe', facing: 1 },
    // A short price history for the market board's chart.
    history: [],
    popup: null,
    popupX: 0,
    popupY: 0,
    message: 'Till a bed with the hoe, then plant a seed.',
  };
}

/** The bed the cursor stands on. */
export function bedAt(farm, index) {
  return farm.beds[index];
}

export function seasonName(farm) {
  return SEASONS[farm.seasonIndex];
}

export function dayOfSeason(farm) {
  return ((farm.day - 1) % DAYS_PER_SEASON) + 1;
}

/** 0..1, how far this bed's crop has come; 0 when nothing is sown. */
export function growth(farm, bed) {
  if (bed.crop === null) return 0;
  const crop = CROPS[bed.crop];
  const ripe = readyIn(farm, bed);
  if (ripe <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - ripe / Math.max(1, crop.days)));
}

/** Watered beds ripen a day sooner, so watering is worth its energy. */
function growthUnits(farm, bed) {
  return bed.watered ? 1.5 : 1;
}

/** Days left before the bed can be harvested, as the HUD and the toolbar show it. */
export function readyIn(farm, bed) {
  if (bed.crop === null) return Infinity;
  const crop = CROPS[bed.crop];
  const need = crop.days * 1;
  if (bed.watered) return Math.max(0, Math.ceil(need - bed.age * 1.5));
  return Math.max(0, Math.ceil(need - bed.age));
}

/** The stage a bed is drawn at: 0 seed, 1 sprout, 2 growing, 3 ready to harvest. */
export function stage(farm, bed) {
  if (bed.crop === null) return -1;
  if (readyIn(farm, bed) <= 0) return 3;
  const crop = CROPS[bed.crop];
  const share = bed.age * growthUnits(farm, bed) / crop.days;
  if (share < 0.34) return 0;
  if (share < 0.72) return 1;
  return 2;
}

/** Move the cursor one bed in a direction, clamped to the grid. */
export function moveCursor(farm, dx, dy) {
  const col = Math.max(0, Math.min(GRID.cols - 1, (farm.cursor % GRID.cols) + dx));
  const row = Math.max(0, Math.min(GRID.rows - 1, Math.floor(farm.cursor / GRID.cols) + dy));
  farm.cursor = row * GRID.cols + col;
  return farm.beds[farm.cursor];
}

/** Spend energy, or report that the day is spent. */
function spend(farm, amount) {
  if (farm.energy < amount) return false;
  farm.energy -= amount;
  return true;
}

/** Work the bed under the cursor with the current tool. */
export function useTool(farm) {
  const bed = farm.beds[farm.cursor];
  if (!bed.unlocked) {
    if (farm.coins < RULES.landPrice) {
      farm.message = `This bed needs ${RULES.landPrice} coins to clear.`;
      return EVENT_BLOCKED;
    }
    farm.coins -= RULES.landPrice;
    bed.unlocked = true;
    bed.tilled = true;
    farm.message = 'Bought a fresh bed and tilled it.';
    return EVENT_ACTION;
  }
  if (farm.tool === 'hoe') {
    if (bed.tilled) {
      farm.message = 'Already tilled.';
      return EVENT_BLOCKED;
    }
    if (!spend(farm, RULES.tillingCost)) return outOfEnergy(farm);
    bed.tilled = true;
    farm.message = 'The soil is turned and ready for seed.';
    return EVENT_ACTION;
  }
  if (farm.tool === 'seed') {
    if (!bed.tilled) {
      farm.message = 'Till the bed before sowing.';
      return EVENT_BLOCKED;
    }
    if (bed.crop !== null) {
      farm.message = 'Something is already growing here.';
      return EVENT_BLOCKED;
    }
    const crop = CROPS[farm.seed];
    if (farm.seeds[farm.seed] <= 0) {
      if (farm.coins < crop.seedCost) {
        farm.message = `Out of ${crop.label} seed and short of ${crop.seedCost} coins.`;
        return EVENT_BLOCKED;
      }
      farm.coins -= crop.seedCost;
      farm.seeds[farm.seed] += 1;
      farm.message = `Bought ${crop.label} seed for ${crop.seedCost} coins.`;
      return EVENT_ACTION;
    }
    if (!spend(farm, RULES.plantCost)) return outOfEnergy(farm);
    farm.seeds[farm.seed] -= 1;
    bed.crop = farm.seed;
    bed.age = 0;
    bed.watered = false;
    farm.message = `Sowed ${crop.label}. It ripens in ${crop.days} days.`;
    return EVENT_ACTION;
  }
  if (farm.tool === 'can') {
    if (bed.crop === null) {
      farm.message = 'Nothing to water here.';
      return EVENT_BLOCKED;
    }
    if (bed.watered) {
      farm.message = 'Already watered today.';
      return EVENT_BLOCKED;
    }
    if (!spend(farm, RULES.wateringCost)) return outOfEnergy(farm);
    bed.watered = true;
    farm.message = 'Watered: this crop will ripen faster.';
    return EVENT_ACTION;
  }
  if (farm.tool === 'hand') {
    if (bed.crop === null || stage(farm, bed) < 3) {
      farm.message = 'Nothing ripe in this bed yet.';
      return EVENT_BLOCKED;
    }
    if (!spend(farm, RULES.harvestCost)) return outOfEnergy(farm);
    const crop = CROPS[bed.crop];
    farm.inventory[bed.crop] += 1;
    farm.harvests += 1;
    bed.crop = null;
    bed.age = 0;
    bed.watered = false;
    bed.tilled = true;
    farm.message = `Harvested one ${crop.label}.`;
    return EVENT_ACTION;
  }
  return EVENT_NONE;
}

function outOfEnergy(farm) {
  farm.message = 'Out of energy: end the day at the bed roll.';
  return EVENT_BLOCKED;
}

/** Sell everything in the sack at today's price. */
export function sellAll(farm) {
  let total = 0;
  for (const id of CROP_ORDER) {
    const count = farm.inventory[id];
    if (count <= 0) continue;
    total += count * farm.market[id];
    farm.inventory[id] = 0;
  }
  for (let egg = 0; egg < farm.eggs; egg += 1) total += RULES.eggPrice;
  farm.eggs = 0;
  if (total === 0) {
    farm.message = 'The sack is empty: harvest something first.';
    return EVENT_BLOCKED;
  }
  farm.coins += total;
  farm.coinsEarned += total;
  farm.message = `Sold the harvest for ${total} coins.`;
  return EVENT_ACTION;
}

/** Buy the coop, which gives the farm a daily egg. */
export function buyCoop(farm) {
  if (farm.coop) {
    farm.message = 'The coop is already built.';
    return EVENT_BLOCKED;
  }
  if (farm.coins < RULES.coopPrice) {
    farm.message = `The coop costs ${RULES.coopPrice} coins.`;
    return EVENT_BLOCKED;
  }
  farm.coins -= RULES.coopPrice;
  farm.coop = true;
  farm.chickens += 2;
  farm.message = 'Built the coop: four hens lay an egg each day.';
  return EVENT_ACTION;
}

/** Prices drift a little each day, so the calendar matters and selling early can pay. */
function rollPrices(farm, random) {
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const drift = random.chance(0.5) ? 1 : -1;
    farm.marketTrend[id] = drift;
    const swing = Math.round(crop.sellPrice * 0.18 * random.next());
    farm.market[id] = Math.max(Math.round(crop.sellPrice * 0.6), crop.sellPrice + drift * swing);
  }
  if (farm.coop) farm.market.wheat = Math.max(farm.market.wheat, Math.round(CROPS.wheat.sellPrice * 0.7));
}

/** End the day: crops grow, the coop lays, prices move, and the morning gives energy back. */
export function endDay(farm, random) {
  for (const bed of farm.beds) {
    if (bed.crop === null) {
      bed.watered = false;
      continue;
    }
    bed.age += bed.watered ? 1.5 : 1;
    bed.watered = false;
  }
  const eggs = farm.coop ? farm.chickens : 0;
  if (eggs > 0) farm.eggs += eggs;
  farm.day += 1;
  if ((farm.day - 1) % DAYS_PER_SEASON === 0) {
    farm.seasonIndex = (farm.seasonIndex + 1) % SEASONS.length;
    if (farm.seasonIndex === 0) farm.year += 1;
  }
  farm.energy = RULES.maxEnergy;
  rollPrices(farm, random);
  farm.history.push({ ...farm.market });
  if (farm.history.length > 12) farm.history.shift();
  farm.message = `Day ${farm.day}: ${seasonName(farm)}. Energy back to ${RULES.maxEnergy}.`;
  return EVENT_SLEEP;
}

/** Choose the crop the seed bag holds. */
export function cycleSeed(farm, step) {
  const index = CROP_ORDER.indexOf(farm.seed);
  const next = (index + step + CROP_ORDER.length) % CROP_ORDER.length;
  farm.seed = CROP_ORDER[next];
  farm.message = `Seed bag: ${CROPS[farm.seed].label} seed, ${CROPS[farm.seed].seedCost} coins each.`;
}

/** Choose the tool by key or by cycling. */
export function setTool(farm, id) {
  farm.tool = id;
  const names = { hoe: 'Hoe', can: 'Watering can', seed: 'Seed bag', hand: 'Harvest basket' };
  farm.message = `Holding the ${names[id]}.`;
}

/** The farm a screenshot scene starts from: ripe beds, half-grown beds, a full sack. */
export function seedShowcase(farm) {
  const plant = (index, crop, age, watered) => {
    const bed = farm.beds[index];
    bed.unlocked = true;
    bed.tilled = true;
    bed.crop = crop;
    bed.age = age;
    bed.watered = watered;
  };
  // Stage 3 (READY): pumpkin, tomato, wheat, turnip — the harvest the cover shows.
  plant(0, 'pumpkin', 6, false);
  plant(1, 'tomato', 5, false);
  plant(2, 'wheat', 4, true);
  plant(3, 'turnip', 3, true);
  // Stage 2 (GROWING): two beds mid-way.
  plant(4, 'tomato', 3, true);
  plant(5, 'pumpkin', 3, false);
  // Stage 1 (SPROUT) and 0 (SEED): the young beds.
  plant(6, 'carrot', 1, true);
  plant(7, 'turnip', 0, false);
  plant(8, 'wheat', 2, true);
  // The rest: mixed ages, so every stage is on screen at once.
  plant(9, 'carrot', 3, true);
  plant(10, 'wheat', 1, false);
  plant(11, 'tomato', 0, false);
  farm.beds[12].unlocked = true;
  farm.beds[12].tilled = true;
  farm.beds[13].unlocked = true;
  farm.beds[13].tilled = false;
  farm.beds[14].unlocked = false;
  farm.inventory = { turnip: 6, carrot: 4, wheat: 9, tomato: 3, pumpkin: 2 };
  farm.seeds = { turnip: 5, carrot: 3, wheat: 6, tomato: 2, pumpkin: 1 };
  farm.coins = 486;
  farm.coinsEarned = 366;
  farm.harvests = 31;
  farm.eggs = 6;
  farm.coop = true;
  farm.chickens = 4;
  farm.day = 12;
  farm.seasonIndex = 1;
  farm.market = { turnip: 24, carrot: 38, wheat: 44, tomato: 71, pumpkin: 88 };
  farm.marketTrend = { turnip: -1, carrot: 1, wheat: 1, tomato: 1, pumpkin: -1 };
  farm.energy = 9;
  farm.message = 'Day 12: the pumpkin bed is ready. Harvest it, then sow turnip seed.';
  return farm;
}
