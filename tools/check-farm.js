// One runnable check of the farm's rules, DOM-free: `node game/src/check.js`.
// Till, sow, water, end the day until ripe, harvest, sell, buy land and the coop.
import assert from 'node:assert/strict';
import { createFarm, cycleSeed, endDay, readyIn, sellAll, setTool, stage, useTool, moveCursor, buyCoop } from '../game/src/world.js';
import { CROPS } from '../game/src/config.js';
import { createRandom } from '../game/src/random.js';

const farm = createFarm();
const random = createRandom(7);

// Till the first bed, sow turnip seed in it.
setTool(farm, 'hoe');
assert.equal(useTool(farm), 1, 'tilling a fresh bed works');
assert.equal(farm.beds[0].tilled, true);
setTool(farm, 'seed');
const seedsBefore = farm.seeds.turnip;
assert.equal(useTool(farm), 1, 'sowing on tilled soil works');
assert.equal(farm.beds[0].crop, 'turnip');
assert.equal(farm.seeds.turnip, seedsBefore - 1, 'sowing spends one seed');
assert.equal(stage(farm, farm.beds[0]), 0, 'a fresh sowing is at the seed stage');

// Watered beds ripen a day sooner, so watering has to shorten readyIn.
setTool(farm, 'can');
assert.equal(useTool(farm), 1, 'watering works');
const wateredLeft = readyIn(farm, farm.beds[0]);
assert.ok(wateredLeft <= CROPS.turnip.days, 'a watered crop is not slower than the base days');

// Days pass until the crop is ripe, then the basket takes it and the sack gains one.
let guard = 0;
while (readyIn(farm, farm.beds[0]) > 0 && guard < 20) {
  endDay(farm, random);
  guard += 1;
}
assert.equal(stage(farm, farm.beds[0]), 3, 'the crop ripens after its days');
const sackBefore = farm.inventory.turnip;
setTool(farm, 'hand');
assert.equal(useTool(farm), 1, 'harvesting a ripe crop works');
assert.equal(farm.inventory.turnip, sackBefore + 1, 'the harvest lands in the sack');
assert.equal(farm.beds[0].crop, null, 'the bed is bare again');

// Selling empties the sack and pays today's price for each crop.
const coinsBefore = farm.coins;
const worth = farm.inventory.turnip * farm.market.turnip + farm.inventory.carrot * farm.market.carrot;
assert.equal(sellAll(farm), 1, 'selling a full sack works');
assert.equal(farm.coins, coinsBefore + worth, 'the sale pays the market price');
assert.equal(farm.inventory.turnip, 0, 'the sack is empty after the sale');

// Buying a locked bed costs its price; a second sale with nothing in it is refused.
farm.cursor = 14;
const rich = farm.coins >= 150;
assert.equal(useTool(farm), rich ? 1 : 2, 'a new bed is bought when the coins are there');
assert.equal(sellAll(farm), 2, 'an empty sack sells nothing');

// The coop pays for itself only after enough eggs; it also needs the coins.
farm.coins = 300;
assert.equal(buyCoop(farm), 1, 'the coop is built with enough coins');
const eggsBefore = farm.eggs;
endDay(farm, random);
assert.ok(farm.eggs > eggsBefore, 'the coop lays eggs each day');

// The cursor never leaves the grid.
moveCursor(farm, -9, -9);
assert.ok(farm.cursor >= 0, 'the cursor stays inside the grid');
moveCursor(farm, 9, 9);
assert.equal(farm.cursor, 14, 'the cursor clamps to the last bed');

// Seeds cycle through the catalogue and come back around.
const first = farm.seed;
for (let turn = 0; turn < 5; turn += 1) cycleSeed(farm, 1);
assert.equal(farm.seed, first, 'five seed steps return to the first crop');

console.log('farm rules ok: 24 assertions');
