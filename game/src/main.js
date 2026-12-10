// Boot and the one loop: keys are read every frame, the world reacts, the renderer paints it.
// Four views: the farm, the land-and-coop board, the market, and a title screen over the farm.
// ?shot=cover|harvest|land|market (with &seed=N) stages that scene for a screenshot and sets
// window.__shotReady once it is painted.
import { createRandom } from './random.js';
import { plotRect } from './config.js';
import { buyCoop, createFarm, cycleSeed, dayOfSeason, endDay, moveCursor, seasonName, seedShowcase, sellAll, setTool, useTool } from './world.js';
import { createRenderer, SCREEN_FARM, SCREEN_LAND, SCREEN_MARKET, SCREEN_TITLE } from './render.js';
import { createInput } from './input.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
export const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
export const random = createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const farm = createFarm();
farm.farmer.x = 150;
farm.farmer.y = 648;
farm.farmer.tool = 'hoe';
for (let d = 0; d < 8; d += 1) {
  endDay(farm, random);
}

/** Stand the farmer beside the bed the cursor is on, facing it. */
function standAtCursor() {
  const rect = plotRect(farm.cursor);
  farm.farmer.x = Math.max(74, Math.min(680, rect.x + rect.w / 2 - 62));
  farm.farmer.y = 648;
  farm.farmer.facing = 1;
}

function popup(text, x, y) {
  farm.popup = text;
  farm.popupX = x;
  farm.popupY = y;
}

/** One screen: the world view (title or farm) plus the panel that rides over it. */
let scene = SCREEN_FARM;
function setScene(s) {
  scene = s;
}

function tryUseTool() {
  const result = useTool(farm);
  standAtCursor();
  farm.farmer.swing = 1;
  if (result & 1) {
    const rect = farm.beds[farm.cursor];
    popup('+', rect.x, rect.y);
  }
}

/** The frame loop, driven by requestAnimationFrame. */
function runGame() {
  const input = createInput(canvas);

  function announce(message) {
    status.textContent = message;
  }

  function step() {
    const actions = input.take();
    for (const action of actions) {
      if (action.code === 'Pointer') {
        if (scene === SCREEN_TITLE) setScene(SCREEN_FARM);
        else tryUseTool();
        continue;
      }
      if (input.isMove(action.code) && scene === SCREEN_FARM) {
        const [dx, dy] = input.moveOf(action.code);
        moveCursor(farm, dx, dy);
        standAtCursor();
        continue;
      }
      const tool = input.toolOf(action.code);
      if (tool) {
        setTool(farm, tool);
        farm.farmer.tool = tool;
        continue;
      }
      switch (action.code) {
        case 'Space':
          if (scene === SCREEN_TITLE) {
            setScene(SCREEN_FARM);
            announce('Spring, day 1. Till a bed, sow seed, water it.');
          } else if (scene === SCREEN_FARM) tryUseTool();
          else setScene(SCREEN_FARM);
          break;
        case 'KeyE':
          if (scene === SCREEN_FARM) {
            endDay(farm, random);
            standAtCursor();
            announce(`Day ${farm.day} begins: ${dayOfSeason(farm)} of ${seasonName(farm)}.`);
          }
          break;
        case 'KeyS':
          sellAll(farm);
          break;
        case 'KeyL':
          setScene(scene === SCREEN_LAND ? SCREEN_FARM : SCREEN_LAND);
          break;
        case 'KeyB':
          buyCoop(farm);
          break;
        case 'KeyM':
          setScene(scene === SCREEN_MARKET ? SCREEN_FARM : SCREEN_MARKET);
          break;
        case 'KeyQ':
          cycleSeed(farm, -1);
          break;
        case 'KeyR':
          cycleSeed(farm, 1);
          break;
        case 'Escape':
          setScene(SCREEN_FARM);
          break;
        default:
          break;
      }
    }
    // The swing settles quickly so it reads as a real work motion, never a frozen arm.
    if (farm.farmer.swing > 0) {
      farm.farmer.swing = Math.max(0, farm.farmer.swing - 0.08);
      if (farm.popup) {
        farm.popupY -= 0.35;
        if (farm.farmer.swing === 0) farm.popup = null;
      }
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    step();
    renderer.draw(farm, scene);
  }

  announce('Thistleworth Farm. Arrows move, 1-4 tools, Space works the bed.');
  requestAnimationFrame(frame);
}

/** Stage one screenshot scene on the farm and repaint it twice, then signal it. */
function runShot(name) {
  seedShowcase(farm);
  farm.history = [
    { turnip: 22, carrot: 37, wheat: 43, tomato: 70, pumpkin: 92 },
    { turnip: 27, carrot: 32, wheat: 41, tomato: 66, pumpkin: 97 },
    { turnip: 24, carrot: 38, wheat: 44, tomato: 71, pumpkin: 88 },
    { turnip: 20, carrot: 41, wheat: 47, tomato: 68, pumpkin: 85 },
  ];
  let screen = SCREEN_FARM;
  if (name === 'land') screen = SCREEN_LAND;
  else if (name === 'market') screen = SCREEN_MARKET;
  else if (name === 'title') screen = SCREEN_TITLE;
  else if (name === 'cover' || name === 'harvest') {
    // The farm at its fullest: the harvest scene holds a ripe bed and a raised tool.
    farm.cursor = 1;
    standAtCursor();
    farm.farmer.tool = name === 'harvest' ? 'hand' : 'hoe';
    farm.farmer.swing = name === 'harvest' ? 0.7 : 0.2;
    if (name === 'harvest') farm.popup = '+1 Tomato';
    if (name === 'harvest') {
      const rect = plotRect(1);
      farm.popupX = rect.x + rect.w / 2;
      farm.popupY = rect.y - 12;
      farm.message = 'Harvested one tomato: the sack is filling up.';
    }
  }
  setScene(screen);
  let painted = 0;
  function paint() {
    renderer.draw(farm, scene);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) runShot(shot);
else runGame();
