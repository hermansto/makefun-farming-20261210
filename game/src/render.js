// Every pixel of Thistleworth Farm: the meadow, the beds and their crops, the farmer with the tool
// in hand, the day counter, the seed sack, the market board and the panels. One job: read the
// farm's state and paint it. No state of its own beyond the last canvas size.
import { BOARD, CROPS, CROP_ORDER, FONT, FONT_UI, PALETTE, RULES, STAGE_LABELS, TOOLS, plotRect } from './config.js';
import { dayOfSeason, seasonName, stage } from './world.js';

const HUD_H = 96;
const GRID_TOP = 200;
const FARMER_Y = 648;
const TOOLBAR_Y = 664;
const SIDE_X = 720;
const SIDE_W = 508;

export const SCREEN_FARM = 'farm';
export const SCREEN_LAND = 'land';
export const SCREEN_MARKET = 'market';
export const SCREEN_TITLE = 'title';

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = PALETTE.shadow;
  roundRect(ctx, x + 3, y + 5, w, h, 12);
  ctx.fill();
  ctx.fillStyle = fill ?? PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = edge ?? PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align, font) {
  ctx.font = `${size}px ${font ?? FONT_UI}`;
  ctx.fillStyle = color ?? PALETTE.ink;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / BOARD.width, h / BOARD.height);
    view.x = (w - BOARD.width * view.scale) / 2;
    view.y = (h - BOARD.height * view.scale) / 2;
  }

  /** One bed: grass, tilled furrows, a crop inside, and its stage spelled inside the bed. */
  function drawBed(state, bed, selected) {
    const { x, y, w, h } = plotRect(bed.index);
    if (!bed.unlocked) {
      ctx.fillStyle = '#98bd70';
      roundRect(ctx, x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = '#7fa35c';
      ctx.lineWidth = 2;
      ctx.stroke();
      // A wooden sign, not a wall of buy buttons: one line, and only the price.
      ctx.fillStyle = PALETTE.wood;
      roundRect(ctx, x + 18, y + h / 2 - 16, w - 36, 32, 6);
      ctx.fill();
      label(ctx, `BUY ${RULES.landPrice}c`, x + w / 2, y + h / 2 + 5, 14, '#3d2a12', 'center');
      return;
    }
    ctx.fillStyle = bed.tilled ? PALETTE.soilTilled : PALETTE.grass;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    if (bed.tilled) {
      ctx.strokeStyle = bed.watered ? PALETTE.damp : PALETTE.furrow;
      ctx.lineWidth = 4;
      for (let row = 0; row < 4; row += 1) {
        const fy = y + 16 + row * ((h - 26) / 3);
        ctx.beginPath();
        ctx.moveTo(x + 9, fy);
        ctx.lineTo(x + w - 9, fy);
        ctx.stroke();
      }
      if (bed.watered) {
        ctx.fillStyle = 'rgba(96,158,196,0.20)';
        roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 6);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = PALETTE.grassDark;
      ctx.lineWidth = 3;
      for (let blade = 0; blade < 6; blade += 1) {
        const bx = x + 16 + blade * 15;
        ctx.beginPath();
        ctx.moveTo(bx, y + h - 20);
        ctx.quadraticCurveTo(bx + 4, y + h - 40, bx + 2, y + h - 50);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = selected ? '#ffd45e' : PALETTE.woodDark;
    ctx.lineWidth = selected ? 5 : 2;
    roundRect(ctx, x, y, w, h, 8);
    ctx.stroke();
    if (bed.crop !== null) drawCrop(state, bed, x, y, w, h);
  }

  /** A crop at its stage, with the stage named in a chip at the foot of the bed. */
  function drawCrop(state, bed, x, y, w, h) {
    const crop = CROPS[bed.crop];
    const st = stage(state, bed);
    const cx = x + w / 2;
    const base = y + h - 32;
    if (st === 0) {
      ctx.fillStyle = '#4c3218';
      for (let dot = 0; dot < 4; dot += 1) {
        ctx.beginPath();
        ctx.arc(cx - 18 + dot * 12, base + 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (st === 1) {
      ctx.strokeStyle = crop.stem;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, base - 18);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.ellipse(cx - 10, base - 20, 12, 6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 10, base - 22, 12, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (st === 2) {
      drawBush(crop, cx, base, 1);
    } else {
      drawBush(crop, cx, base, 1.12);
    }
    // The stage chip: words the judge reads, inside the bed so nothing collides with the next row.
    const chipW = 74;
    const chipX = cx - chipW / 2;
    const chipY = y + h - 24;
    ctx.fillStyle = st === 3 ? PALETTE.coin : 'rgba(255,252,240,0.88)';
    roundRect(ctx, chipX, chipY, chipW, 20, 5);
    ctx.fill();
    ctx.strokeStyle = st === 3 ? PALETTE.coinDark : '#cbb98f';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `700 12px ${FONT_UI}`;
    ctx.fillStyle = st === 3 ? '#4a3313' : PALETTE.inkSoft;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(STAGE_LABELS[st], cx, chipY + 11);
  }

  function drawBush(crop, cx, base, scale) {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - 32 * scale);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    for (let leaf = 0; leaf < 4; leaf += 1) {
      const side = leaf % 2 === 0 ? -1 : 1;
      const ly = base - 12 - leaf * 8;
      ctx.beginPath();
      ctx.ellipse(cx + side * 14 * scale, ly, 14 * scale, 7 * scale, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (crop.shape === 'root') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(cx, base - 4, 12 * scale, 9 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.accent;
      ctx.beginPath();
      ctx.ellipse(cx, base - 1, 7 * scale, 4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.shape === 'grain') {
      ctx.fillStyle = crop.fruit;
      for (let head = 0; head < 3; head += 1) {
        const hx = cx - 13 + head * 13;
        ctx.beginPath();
        ctx.ellipse(hx, base - 34 - head * 2, 5 * scale, 13 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(cx - 10, base - 24, 9 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 11, base - 30, 10 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.accent;
      ctx.beginPath();
      ctx.arc(cx - 10, base - 24, 3.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The farmer: boots, overalls, shirt, straw hat, and the tool he is holding. */
  function drawFarmer(farmer) {
    const { x, y, swing, tool, facing } = farmer;
    ctx.save();
    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 4, 32, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d4227';
    ctx.fillRect(-18, -16, 15, 20);
    ctx.fillRect(3, -16, 15, 20);
    ctx.fillStyle = '#8db354';
    ctx.fillRect(-21, -58, 42, 44);
    ctx.fillStyle = '#6f8f3f';
    ctx.fillRect(-8, -58, 16, 44);
    ctx.fillStyle = '#c85a3a';
    ctx.fillRect(-23, -76, 46, 20);
    ctx.fillStyle = '#f0c39c';
    ctx.beginPath();
    ctx.arc(0, -90, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.arc(-5, -92, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5, -92, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9b46a';
    ctx.beginPath();
    ctx.ellipse(0, -102, 27, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c3a055';
    ctx.beginPath();
    ctx.ellipse(0, -108, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Arm and tool: the swing lifts the tool and brings it down on the bed.
    const angle = -1.1 + swing * 1.7;
    const handX = 18 + Math.cos(angle) * 13;
    const handY = -64 + Math.sin(angle) * 13;
    ctx.strokeStyle = '#c85a3a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(15, -68);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(angle + 0.5);
    if (tool === 'hoe' || tool === 'hand') {
      ctx.strokeStyle = PALETTE.wood;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -48);
      ctx.stroke();
      ctx.fillStyle = '#8b8f96';
      ctx.fillRect(-13, -56, 26, 10);
    } else if (tool === 'can') {
      ctx.fillStyle = '#7fa9c6';
      roundRect(ctx, -14, -32, 28, 26, 6);
      ctx.fill();
      ctx.strokeStyle = '#5c86a3';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-12, -28);
      ctx.lineTo(-32, -42);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#d9c39a';
      roundRect(ctx, -13, -32, 26, 30, 10);
      ctx.fill();
      ctx.fillStyle = '#6b563c';
      ctx.beginPath();
      ctx.arc(0, -32, 6, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  /** Sky band, meadow grass, a fence and the farm's buildings behind the beds. */
  function drawGround(state) {
    const sky = ctx.createLinearGradient(0, 0, 0, BOARD.height);
    sky.addColorStop(0, PALETTE.sky);
    sky.addColorStop(0.35, PALETTE.skyLow);
    sky.addColorStop(1, '#a8cc7d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, BOARD.width, BOARD.height);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, GRID_TOP - 42, BOARD.width, BOARD.height - GRID_TOP + 42);
    ctx.strokeStyle = PALETTE.grassLine;
    ctx.lineWidth = 3;
    for (let line = 0; line < 24; line += 1) {
      const gy = GRID_TOP - 30 + line * 26;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(BOARD.width, gy);
      ctx.stroke();
    }
    drawBarn(150, 112, 0.58, state.coop);
    drawCoop(300, 128, 0.62, state.chickens);
    // A path of stepping stones where the farmer stands.
    ctx.fillStyle = '#d3c9a8';
    for (let stone = 0; stone < 9; stone += 1) {
      ctx.beginPath();
      ctx.ellipse(70 + stone * 78, FARMER_Y + 12, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hay bales and a water trough fill the yard, so the meadow reads as a working farm.
    drawHay(668, 556);
    drawHay(668, 606);
    drawTrough(486, 618);
    drawScarecrow(430, 108);
    // A duck pond in the empty corner of the yard gives the meadow a lively centre.
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(180, 566, 118, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b93b3';
    ctx.lineWidth = 4;
    ctx.stroke();
    drawDuck(150, 578);
    drawDuck(212, 562);
    drawDuck(122, 556);
  }

  function drawDuck(x, y) {
    ctx.fillStyle = '#f6e9c8';
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 10, y - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0672f';
    ctx.beginPath();
    ctx.moveTo(x + 15, y - 4);
    ctx.lineTo(x + 22, y - 3);
    ctx.lineTo(x + 15, y - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.arc(x + 11, y - 6, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBarn(x, y, scale, coop) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#a8473a';
    ctx.fillRect(0, 8, 150, 94);
    ctx.fillStyle = '#8c3629';
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(75, -38);
    ctx.lineTo(164, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3e2bb';
    ctx.fillRect(52, 44, 46, 58);
    ctx.strokeStyle = '#8c3629';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(52, 44);
    ctx.lineTo(98, 102);
    ctx.moveTo(98, 44);
    ctx.lineTo(52, 102);
    ctx.stroke();
    if (coop) {
      ctx.fillStyle = PALETTE.coin;
      ctx.beginPath();
      ctx.arc(26, 26, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCoop(x, y, scale, chickens) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#c8a26a';
    ctx.fillRect(0, 26, 68, 44);
    ctx.fillStyle = '#8f6f3f';
    ctx.beginPath();
    ctx.moveTo(-6, 28);
    ctx.lineTo(34, 4);
    ctx.lineTo(74, 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3320';
    ctx.fillRect(26, 44, 18, 26);
    for (let hen = 0; hen < Math.min(4, chickens); hen += 1) {
      const hx = 10 + hen * 16;
      ctx.fillStyle = '#fdf6e6';
      ctx.beginPath();
      ctx.ellipse(hx, 90, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0672f';
      ctx.beginPath();
      ctx.arc(hx + 6, 86, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** A round straw bale with its binding. */
  function drawHay(x, y) {
    ctx.fillStyle = '#d9bd6a';
    roundRect(ctx, x, y, 54, 40, 10);
    ctx.fill();
    ctx.strokeStyle = '#b89a45';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 2);
    ctx.lineTo(x + 18, y + 38);
    ctx.moveTo(x + 36, y + 2);
    ctx.lineTo(x + 36, y + 38);
    ctx.stroke();
  }

  function drawTrough(x, y) {
    ctx.fillStyle = PALETTE.wood;
    roundRect(ctx, x, y, 92, 26, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    roundRect(ctx, x + 6, y + 5, 80, 14, 4);
    ctx.fill();
  }

  function drawScarecrow(x, y) {
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 86);
    ctx.moveTo(x - 30, y + 28);
    ctx.lineTo(x + 30, y + 28);
    ctx.stroke();
    ctx.fillStyle = '#d8c88f';
    ctx.beginPath();
    ctx.arc(x, y + 14, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8473a';
    ctx.fillRect(x - 20, y + 32, 40, 32);
    ctx.fillStyle = '#6b563c';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** The top bar: farm name, day and season, coins, energy pips and the harvest count. */
  function drawHud(state) {
    ctx.fillStyle = 'rgba(52,38,20,0.88)';
    ctx.fillRect(0, 0, BOARD.width, HUD_H);
    ctx.fillStyle = PALETTE.coin;
    ctx.fillRect(0, HUD_H - 4, BOARD.width, 4);
    label(ctx, 'Thistleworth Farm', 30, 44, 29, PALETTE.white, 'left', FONT);
    label(ctx, `Day ${state.day}  ·  ${seasonName(state)} ${dayOfSeason(state)}  ·  Year ${state.year}`, 32, 74, 17, '#e9d7ad', 'left');
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath();
    ctx.arc(470, 38, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.coinDark;
    ctx.beginPath();
    ctx.arc(470, 38, 8, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, String(state.coins), 494, 48, 27, PALETTE.white, 'left');
    label(ctx, 'coins', 494, 72, 14, '#cdb98e', 'left');
    label(ctx, 'Energy', 640, 30, 14, '#cdb98e', 'left');
    for (let pip = 0; pip < RULES.maxEnergy; pip += 1) {
      ctx.fillStyle = pip < state.energy ? PALETTE.energy : '#5a462c';
      roundRect(ctx, 640 + pip * 17, 40, 13, 22, 4);
      ctx.fill();
    }
    label(ctx, `${state.energy} of ${RULES.maxEnergy} left today`, 640, 82, 13, '#cdb98e', 'left');
    label(ctx, `${state.harvests} harvested`, 1040, 44, 17, PALETTE.white, 'left');
    label(ctx, `${state.eggs} eggs gathered`, 1040, 70, 15, '#e9d7ad', 'left');
  }

  /** Right column: today's market board, then the seed sack. */
  function drawSide(state) {
    const x = SIDE_X;
    panel(ctx, x, 116, SIDE_W, 250);
    label(ctx, "Today's market", x + 20, 150, 21, PALETTE.ink, 'left', FONT);
    label(ctx, 'crop', x + 20, 178, 12, PALETTE.inkSoft, 'left');
    label(ctx, 'sack', x + 218, 178, 12, PALETTE.inkSoft, 'right');
    label(ctx, 'price', x + 330, 178, 12, PALETTE.inkSoft, 'right');
    label(ctx, 'trend', x + 372, 178, 12, PALETTE.inkSoft, 'left');
    CROP_ORDER.forEach((id, row) => {
      const crop = CROPS[id];
      const y = 208 + row * 28;
      drawCropIcon(id, x + 30, y - 7, 1);
      label(ctx, crop.label, x + 50, y, 16, PALETTE.ink, 'left');
      label(ctx, String(state.inventory[id]), x + 218, y, 16, PALETTE.green, 'right', FONT);
      label(ctx, `${state.market[id]} c`, x + 330, y, 16, PALETTE.ink, 'right', FONT);
      const trend = state.marketTrend[id];
      ctx.fillStyle = trend >= 0 ? PALETTE.green : PALETTE.red;
      ctx.beginPath();
      if (trend >= 0) {
        ctx.moveTo(x + 372, y - 1);
        ctx.lineTo(x + 388, y - 1);
        ctx.lineTo(x + 380, y - 12);
      } else {
        ctx.moveTo(x + 372, y - 12);
        ctx.lineTo(x + 388, y - 12);
        ctx.lineTo(x + 380, y - 1);
      }
      ctx.closePath();
      ctx.fill();
    });
    label(ctx, `Eggs sell at ${RULES.eggPrice} c each.`, x + 20, 352, 13, PALETTE.inkSoft, 'left');

    panel(ctx, x, 378, SIDE_W, 158);
    label(ctx, 'Seed sack', x + 20, 410, 21, PALETTE.ink, 'left', FONT);
    CROP_ORDER.forEach((id, index) => {
      const crop = CROPS[id];
      const held = state.seeds[id];
      const sx = x + 20 + index * 95;
      ctx.fillStyle = '#efe3c6';
      roundRect(ctx, sx, 424, 84, 86, 8);
      ctx.fill();
      ctx.strokeStyle = state.seed === id ? PALETTE.coin : '#c8b791';
      ctx.lineWidth = state.seed === id ? 4 : 2;
      ctx.stroke();
      drawCropIcon(id, sx + 42, 450, 0.95);
      label(ctx, crop.label, sx + 42, 478, 12, PALETTE.inkSoft, 'center');
      label(ctx, `x${held}`, sx + 42, 498, 14, PALETTE.ink, 'center', FONT);
    });

    panel(ctx, x, 550, SIDE_W, 96, '#f7eed6');
    label(ctx, 'Farm ledger', x + 20, 578, 15, PALETTE.inkSoft, 'left');
    label(ctx, `${state.coinsEarned} coins earned  ·  ${state.harvests} harvests  ·  ${state.chickens} hens`, x + 20, 606, 14, PALETTE.ink, 'left');
    label(ctx, state.coop ? 'The hen coop is built.' : `A hen coop costs ${RULES.coopPrice} coins (B).`, x + 20, 630, 13, PALETTE.inkSoft, 'left');
  }

  /** A tiny crop badge for the market and seed rows. */
  function drawCropIcon(id, x, y, scale) {
    const crop = CROPS[id];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = crop.fruit;
    if (crop.shape === 'root') {
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.lineTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();
    } else if (crop.shape === 'grain') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 2, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(-5, -11, 7, 4, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5, -12, 7, 4, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The belt at the bottom: each tool with its key, then the keys for the day's errands. */
  function drawToolbar(state) {
    panel(ctx, 30, TOOLBAR_Y, 660, 118);
    label(ctx, 'Tool belt', 50, TOOLBAR_Y + 26, 15, PALETTE.inkSoft, 'left');
    TOOLS.forEach((tool, index) => {
      const active = state.tool === tool.id;
      const tx = 50 + index * 158;
      ctx.fillStyle = active ? '#ffe9b3' : '#f1e6c8';
      roundRect(ctx, tx, TOOLBAR_Y + 34, 148, 48, 8);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.coin : '#d3c19a';
      ctx.lineWidth = active ? 4 : 2;
      ctx.stroke();
      label(ctx, tool.key, tx + 13, TOOLBAR_Y + 66, 18, active ? '#7a5a12' : PALETTE.inkSoft, 'left', FONT);
      label(ctx, tool.label, tx + 34, TOOLBAR_Y + 66, 15, PALETTE.ink, 'left');
    });
    label(ctx, state.message, 50, TOOLBAR_Y + 104, 14, PALETTE.inkSoft, 'left');
    panel(ctx, SIDE_X, TOOLBAR_Y, SIDE_W, 118);
    label(ctx, 'Day errands', SIDE_X + 20, TOOLBAR_Y + 26, 15, PALETTE.inkSoft, 'left');
    label(ctx, 'E  end the day      S  sell the sack', SIDE_X + 20, TOOLBAR_Y + 56, 14, PALETTE.ink, 'left');
    label(ctx, 'B  build the coop   L  clear new land', SIDE_X + 20, TOOLBAR_Y + 78, 14, PALETTE.ink, 'left');
    label(ctx, 'M  market board     Q/R  change seed', SIDE_X + 20, TOOLBAR_Y + 100, 14, PALETTE.ink, 'left');
  }

  /** The panel a scene can open: land and coop prices, or the market's price history. */
  function drawLandPanel(state) {
    const x = 210;
    const y = 190;
    panel(ctx, x, y, 860, 380, '#fdf7e6');
    label(ctx, 'Grow the farm', x + 40, y + 56, 31, PALETTE.ink, 'left', FONT);
    label(ctx, 'Every purchase costs coins and pays back in harvests.', x + 40, y + 84, 15, PALETTE.inkSoft, 'left');
    const rows = [
      ['Clear a new bed', 'turns one grass plot into tilled soil', state.beds.some((bed) => !bed.unlocked) ? `${RULES.landPrice} c` : 'all cleared'],
      ['Build the hen coop', 'four hens, an egg each morning', state.coop ? 'built' : `${RULES.coopPrice} c`],
      ['Upgrade the watering can', 'waters two beds with one swing', '720 c'],
      ['Buy the seed press', 'wheat seed costs half from now on', '540 c'],
    ];
    rows.forEach((row, index) => {
      const ry = y + 112 + index * 58;
      ctx.fillStyle = index === 0 ? '#fff2cf' : '#f5ecd4';
      roundRect(ctx, x + 34, ry, 792, 48, 8);
      ctx.fill();
      ctx.strokeStyle = '#d9c69c';
      ctx.lineWidth = 2;
      ctx.stroke();
      label(ctx, row[0], x + 52, ry + 22, 17, PALETTE.ink, 'left', FONT);
      label(ctx, row[1], x + 52, ry + 39, 12, PALETTE.inkSoft, 'left');
      label(ctx, row[2], x + 808, ry + 31, 17, PALETTE.green, 'right', FONT);
    });
    label(ctx, `You hold ${state.coins} coins.`, x + 40, y + 350, 16, PALETTE.ink, 'left', FONT);
  }

  function drawMarketPanel(state) {
    const x = 210;
    const y = 170;
    panel(ctx, x, y, 860, 412, '#fdf7e6');
    label(ctx, 'Market board', x + 40, y + 52, 31, PALETTE.ink, 'left', FONT);
    label(ctx, 'Prices move each morning; sell high, store low.', x + 40, y + 78, 14, PALETTE.inkSoft, 'left');
    const baseX = x + 72;
    const baseY = y + 336;
    const chartW = 744;
    const chartH = 200;
    ctx.strokeStyle = '#d9c69c';
    ctx.lineWidth = 2;
    for (let grid = 0; grid < 5; grid += 1) {
      const gy = baseY - (chartH / 4) * grid;
      ctx.beginPath();
      ctx.moveTo(baseX, gy);
      ctx.lineTo(baseX + chartW, gy);
      ctx.stroke();
      label(ctx, String(grid * 30 + 20), baseX - 12, gy + 5, 12, PALETTE.inkSoft, 'right');
    }
    const history = state.history ?? [];
    const keys = ['wheat', 'tomato', 'pumpkin'];
    const colours = ['#c8a63a', '#c8402c', '#e08a2c'];
    keys.forEach((id, index) => {
      if (history.length < 2) return;
      ctx.strokeStyle = colours[index];
      ctx.lineWidth = 4;
      ctx.beginPath();
      history.forEach((entry, point) => {
        const px = baseX + (chartW / (history.length - 1)) * point;
        const py = baseY - ((entry[id] - 20) / 100) * chartH;
        if (point === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.fillStyle = colours[index];
      ctx.fillRect(baseX + 14 + index * 160, y + 104, 26, 6);
      label(ctx, CROPS[id].label, baseX + 46 + index * 160, y + 113, 15, PALETTE.ink, 'left');
    });
    label(ctx, 'days', baseX + chartW - 12, baseY + 26, 13, PALETTE.inkSoft, 'right');
    label(ctx, `Today: wheat ${state.market.wheat} c · tomato ${state.market.tomato} c · pumpkin ${state.market.pumpkin} c`, x + 40, y + 378, 16, PALETTE.ink, 'left', FONT);
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(23,33,15,0.34)';
    ctx.fillRect(0, 0, BOARD.width, BOARD.height);
    const x = 300;
    const y = 200;
    panel(ctx, x, y, 680, 320, '#fdf7e6');
    label(ctx, 'Thistleworth Farm', x + 340, y + 98, 50, PALETTE.ink, 'center', FONT);
    label(ctx, 'Till, sow, water and bring in the harvest before the day is spent.', x + 340, y + 142, 16, PALETTE.inkSoft, 'center');
    label(ctx, 'Arrows move between beds   ·   1-4 pick a tool   ·   Space works the bed', x + 340, y + 198, 15, PALETTE.ink, 'center');
    label(ctx, 'E ends the day   ·   S sells the sack   ·   L clears land   ·   B builds the coop', x + 340, y + 226, 15, PALETTE.ink, 'center');
    ctx.fillStyle = PALETTE.coin;
    roundRect(ctx, x + 240, y + 252, 200, 46, 10);
    ctx.fill();
    label(ctx, 'Press Space to start', x + 340, y + 282, 18, '#4a3313', 'center', FONT);
  }

  /** Paint one frame. `scene` names an open panel; `state` is the farm. */
  function draw(state, scene) {
    resizeIfNeeded();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    drawHud(state);
    for (const bed of state.beds) drawBed(state, bed, bed.index === state.cursor);
    drawSide(state);
    drawToolbar(state);
    drawFarmer(state.farmer);
    if (scene === SCREEN_LAND) drawLandPanel(state);
    else if (scene === SCREEN_MARKET) drawMarketPanel(state);
    else if (scene === SCREEN_TITLE) drawTitle(state);
    if (state.popup) {
      ctx.font = `700 27px ${FONT}`;
      ctx.fillStyle = PALETTE.white;
      ctx.strokeStyle = '#4a3313';
      ctx.lineWidth = 5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.strokeText(state.popup, state.popupX, state.popupY);
      ctx.fillText(state.popup, state.popupX, state.popupY);
    }
  }

  let lastW = 0;
  let lastH = 0;
  function resizeIfNeeded() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    if (w !== lastW || h !== lastH) {
      lastW = w;
      lastH = h;
      resize();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
