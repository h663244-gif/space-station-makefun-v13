// Drawing only: the station deck, the HUD, the side panel and the overlays.
// The 1280x720 playfield is scaled to fit the window and centred. Hull
// walls, corridor floors, radiation glow, gravity panels, power cells,
// the airlock door and the exit are all flat canvas shapes with text.

import { FIELD, FONT, PALETTE } from './config.js';
import { TILE_FLOOR } from './maze.js';
import { keyOf } from './maze.js';
import { drawStationMinimap } from './minimap.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL = 'level';
export const SCREEN_OVER = 'over';

const HUD_H = 56;
const MAZE_X = 24;
const MAZE_Y = 68;
const MAZE_W = 928;
const MAZE_H = 628;
const SIDE_X = 968;
const SIDE_W = 288;

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createStationRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  const buttons = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function pill(x, y, w, label, value, valueColor) {
    context.fillStyle = '#121a24';
    context.strokeStyle = '#2e3c4e';
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, w, 36, 8);
    context.fill();
    context.stroke();
    text(label, x + 10, y + 23, 13, PALETTE.muted, 'left');
    text(value, x + w - 10, y + 23, 17, valueColor || PALETTE.text, 'right');
  }

  function mazeGeometry(size) {
    const cell = Math.floor(Math.min(MAZE_W / size, MAZE_H / size));
    const w = cell * size;
    const h = cell * size;
    return { cell, x: MAZE_X + (MAZE_W - w) / 2, y: MAZE_Y + (MAZE_H - h) / 2 };
  }

  function drawMaze(world, time) {
    const state = world.state;
    const geo = mazeGeometry(state.size);
    const { cell } = geo;
    for (let y = 0; y < state.size; y += 1) {
      for (let x = 0; x < state.size; x += 1) {
        const px = geo.x + x * cell;
        const py = geo.y + y * cell;
        if (state.grid[y][x] !== TILE_FLOOR) {
          context.fillStyle = PALETTE.hull;
          context.fillRect(px, py, cell, cell);
          context.fillStyle = PALETTE.hullEdge;
          context.fillRect(px, py, cell, 2);
          context.fillRect(px, py, 2, cell);
          context.fillStyle = '#4a5a6e';
          context.fillRect(px + cell - 5, py + cell - 5, 3, 3);
          continue;
        }
        context.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
        context.fillRect(px, py, cell, cell);
        context.strokeStyle = PALETTE.floorLine;
        context.lineWidth = 1;
        context.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      }
    }
    // Radiation zones glow orange with a warning mark.
    const pulse = 0.55 + 0.35 * Math.sin(time * 3);
    for (const key of state.radiation) {
      const [rx, ry] = key.split(',').map(Number);
      const px = geo.x + rx * cell;
      const py = geo.y + ry * cell;
      context.fillStyle = `rgba(255, 90, 26, ${0.28 * pulse + 0.12})`;
      context.fillRect(px, py, cell, cell);
      context.fillStyle = PALETTE.radiation;
      context.beginPath();
      context.moveTo(px + cell / 2, py + cell * 0.24);
      context.lineTo(px + cell * 0.74, py + cell * 0.68);
      context.lineTo(px + cell * 0.26, py + cell * 0.68);
      context.closePath();
      context.fill();
      context.fillStyle = '#0a0e14';
      context.fillRect(px + cell / 2 - 1.5, py + cell * 0.38, 3, cell * 0.16);
      context.fillRect(px + cell / 2 - 1.5, py + cell * 0.58, 3, 3);
    }
    // Gravity-flip panels: cyan chevrons pointing both ways.
    for (const key of state.panels) {
      const [gx, gy] = key.split(',').map(Number);
      const px = geo.x + gx * cell;
      const py = geo.y + gy * cell;
      context.fillStyle = 'rgba(55, 214, 224, 0.16)';
      context.fillRect(px + 2, py + 2, cell - 4, cell - 4);
      context.strokeStyle = PALETTE.cyan;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(px + cell * 0.28, py + cell * 0.32);
      context.lineTo(px + cell * 0.5, py + cell * 0.5);
      context.lineTo(px + cell * 0.28, py + cell * 0.68);
      context.moveTo(px + cell * 0.72, py + cell * 0.32);
      context.lineTo(px + cell * 0.5, py + cell * 0.5);
      context.lineTo(px + cell * 0.72, py + cell * 0.68);
      context.stroke();
    }
    // Slide trail, so a long zero-g slide reads at a glance.
    if (state.slideTiles.length > 1) {
      context.strokeStyle = 'rgba(55, 214, 224, 0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(geo.x + (state.slideTiles[0].x + 0.5) * cell, geo.y + (state.slideTiles[0].y + 0.5) * cell);
      for (const tile of state.slideTiles) {
        context.lineTo(geo.x + (tile.x + 0.5) * cell, geo.y + (tile.y + 0.5) * cell);
      }
      context.stroke();
    }
    // Docking start marker.
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.strokeRect(geo.x + state.start.x * cell + 3, geo.y + state.start.y * cell + 3, cell - 6, cell - 6);
    text('DOCK', geo.x + (state.start.x + 0.5) * cell, geo.y + (state.start.y + 1) * cell - 4, 10, PALETTE.muted, 'center');
    // Airlock door: hazard stripes while shut, open frame once powered.
    const open = world.doorIsOpen();
    const dx = geo.x + state.door.x * cell;
    const dy = geo.y + state.door.y * cell;
    if (!open) {
      context.fillStyle = '#3a2a10';
      context.fillRect(dx, dy, cell, cell);
      context.fillStyle = PALETTE.hazard;
      for (let i = -1; i < 3; i += 1) {
        context.beginPath();
        context.moveTo(dx + i * (cell / 2), dy + cell);
        context.lineTo(dx + i * (cell / 2) + cell / 4, dy);
        context.lineTo(dx + i * (cell / 2) + cell / 2, dy);
        context.lineTo(dx + i * (cell / 2) + cell / 4, dy + cell);
        context.closePath();
        context.fill();
      }
      context.fillStyle = '#0a0e14';
      context.fillRect(dx + cell * 0.32, dy + cell * 0.3, cell * 0.36, cell * 0.4);
      context.fillStyle = PALETTE.hazard;
      context.font = `bold ${Math.max(11, cell * 0.3)}px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('🔒', dx + cell / 2, dy + cell * 0.62);
    } else {
      context.strokeStyle = PALETTE.exit;
      context.lineWidth = 3;
      context.strokeRect(dx + 3, dy + 3, cell - 6, cell - 6);
    }
    // Power cells: bright battery packs.
    for (const cellObj of state.cells) {
      if (cellObj.taken) continue;
      const px = geo.x + cellObj.x * cell;
      const py = geo.y + cellObj.y * cell;
      const pad = cell * 0.24;
      context.fillStyle = PALETTE.cell;
      context.fillRect(px + pad, py + pad, cell - pad * 2, cell - pad * 2);
      context.fillStyle = '#0a0e14';
      context.fillRect(px + pad + 3, py + pad + 3, cell - pad * 2 - 6, (cell - pad * 2) * 0.32);
      context.fillStyle = PALETTE.cell;
      context.fillRect(px + cell / 2 - 2, py - 3, 4, 5);
    }
    // Exit: the green airlock worth finding, labelled in the maze itself.
    const ex = geo.x + state.exit.x * cell;
    const ey = geo.y + state.exit.y * cell;
    context.fillStyle = open ? 'rgba(62, 242, 160, 0.30)' : 'rgba(62, 242, 160, 0.14)';
    context.fillRect(ex, ey, cell, cell);
    context.strokeStyle = PALETTE.exit;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(ex + cell / 2, ey + cell / 2, cell * 0.34, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.exit;
    context.font = `bold ${Math.max(11, cell * 0.22)}px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('EXIT', ex + cell / 2, ey + cell * 0.8);
    // The drifter: white suit, cyan visor, orange boots when magnetised.
    const px = geo.x + (state.player.x + 0.5) * cell;
    const py = geo.y + (state.player.y + 0.5) * cell;
    const r = cell * 0.34;
    context.fillStyle = 'rgba(55, 214, 224, 0.25)';
    context.beginPath();
    context.arc(px, py, r + 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.arc(px, py, r, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.visor;
    context.fillRect(px - r * 0.55, py - r * 0.35, r * 1.1, r * 0.55);
    context.fillStyle = state.magnetised ? PALETTE.orange : PALETTE.cyan;
    context.fillRect(px - r * 0.6, py + r * 0.62, r * 0.45, r * 0.3);
    context.fillRect(px + r * 0.15, py + r * 0.62, r * 0.45, r * 0.3);
    context.strokeStyle = PALETTE.hullEdge;
    context.lineWidth = 2;
    context.strokeRect(geo.x - 2, geo.y - 2, state.size * cell + 4, state.size * cell + 4);
    return geo;
  }

  function drawHud(world, best, muted) {
    const state = world.state;
    context.fillStyle = '#0d1219';
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.strokeStyle = '#2e3c4e';
    context.beginPath();
    context.moveTo(0, HUD_H + 0.5);
    context.lineTo(FIELD.width, HUD_H + 0.5);
    context.stroke();
    text('🛰 STATION MAZE', 24, 35, 22, PALETTE.cyan, 'left');
    pill(268, 10, 210, 'LV', `${state.levelIndex + 1}/6 · ${state.levelName}`, PALETTE.text);
    pill(488, 10, 120, 'TIME', formatTime(state.elapsed), PALETTE.text);
    pill(618, 10, 110, 'MOVES', String(state.moves), PALETTE.text);
    pill(738, 10, 110, 'MAP', `${world.exploredPercent()}%`, PALETTE.cyan);
    pill(858, 10, 140, 'SUIT', `${Math.max(0, Math.round(state.suit))}%`, state.suit < 35 ? PALETTE.danger : PALETTE.exit);
    pill(1008, 10, 130, 'CELLS', `${world.cellsHeld()}/${state.cells.length}`, PALETTE.cell);
    pill(1148, 10, 108, 'BEST', best > 0 ? formatTime(best) : '--:--', PALETTE.muted);
    if (state.inRadiation) {
      const blink = Math.floor(performance.now() / 300) % 2 === 0;
      if (blink) text('⚠ RADIATION — SUIT DRAINING', FIELD.width / 2, HUD_H + 22, 15, PALETTE.radiation, 'center');
    }
    void muted;
  }

  function drawSide(world, muted) {
    const state = world.state;
    context.fillStyle = '#0d1219';
    context.fillRect(SIDE_X, MAZE_Y, SIDE_W, MAZE_H);
    context.strokeStyle = '#2e3c4e';
    context.strokeRect(SIDE_X + 0.5, MAZE_Y + 0.5, SIDE_W - 1, MAZE_H - 1);
    text('DECK MAP — FILLS AS YOU GO', SIDE_X + 16, MAZE_Y + 28, 14, PALETTE.cyan, 'left');
    drawStationMinimap(context, world, { x: SIDE_X + 28, y: MAZE_Y + 40, w: SIDE_W - 56, h: SIDE_W - 56 });
    const mapY = MAZE_Y + 40 + SIDE_W - 56 + 12;
    text(`MAP ${world.exploredPercent()}% explored`, SIDE_X + 16, mapY + 16, 16, PALETTE.text, 'left');
    text(`Airlock: ${world.doorIsOpen() ? 'OPEN — reach EXIT' : `LOCKED — ${state.cells.length - world.cellsHeld()} cell(s) left`}`, SIDE_X + 16, mapY + 40, 14, world.doorIsOpen() ? PALETTE.exit : PALETTE.hazard, 'left');
    text(`Boots: ${state.magnetised ? 'MAGNETISED (step)' : 'FREE-FLOAT (slide)'}`, SIDE_X + 16, mapY + 62, 14, PALETTE.text, 'left');
    text(`Radiation exposure: ${state.radiationTicks} tick(s) · Suit ${Math.max(0, Math.round(state.suit))}%`, SIDE_X + 16, mapY + 82, 13, state.radiationTicks > 0 ? PALETTE.radiation : PALETTE.muted, 'left');
    text('Legend', SIDE_X + 16, mapY + 104, 14, PALETTE.muted, 'left');
    const legend = [
      [PALETTE.cell, 'Power cell — unlocks airlock'],
      [PALETTE.radiation, 'Radiation — drains suit'],
      [PALETTE.cyan, 'Gravity panel — flips a slide'],
      [PALETTE.exit, 'EXIT airlock — the way out'],
    ];
    legend.forEach((row, i) => {
      context.fillStyle = row[0];
      context.fillRect(SIDE_X + 16, mapY + 112 + i * 20, 12, 12);
      text(row[1], SIDE_X + 34, mapY + 123 + i * 20, 13, PALETTE.muted, 'left');
    });
    buttons.length = 0;
    const buttonDefs = [
      { id: 'boots', label: state.magnetised ? 'BOOTS: MAGNET [M]' : 'BOOTS: FLOAT [M]' },
      { id: 'sound', label: muted ? 'SOUND: OFF [N]' : 'SOUND: ON [N]' },
      { id: 'restart', label: 'RESTART DECK [R]' },
    ];
    buttonDefs.forEach((def, i) => {
      const bx = SIDE_X + 16;
      const by = MAZE_Y + MAZE_H - 132 + i * 40;
      const bw = SIDE_W - 32;
      context.fillStyle = '#1a2432';
      context.strokeStyle = PALETTE.cyanDim;
      context.beginPath();
      context.roundRect(bx, by, bw, 32, 8);
      context.fill();
      context.stroke();
      text(def.label, bx + bw / 2, by + 21, 14, PALETTE.text, 'center');
      buttons.push({ id: def.id, x: bx, y: by, w: bw, h: 32 });
    });
    text('Arrows / WASD move · M boots · P pause', SIDE_X + 16, MAZE_Y + MAZE_H - 8, 12, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 12, 18, 0.92)';
    context.strokeStyle = PALETTE.cyan;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, width, height, 12);
    context.fill();
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 40, PALETTE.text, 'center');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 102 + i * 30, 19, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 26, 19, PALETTE.cell, 'center');
  }

  function draw(world, screen, best, muted, time) {
    const state = world.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(world, best, muted);
    const geo = drawMaze(world, time);
    drawSide(world, muted);
    if (screen === SCREEN_TITLE) {
      drawPanel('ABANDONED STATION', [
        'A derelict orbital station. Six decks. One way out.',
        'Collect every power cell to open the airlock, then reach EXIT.',
        'Magnet boots step one corridor. Free-float slides until a wall.',
        'Radiation drains your suit. Gravity panels flip a slide.',
      ], 'Press Space or click to board');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The station drifts on without you.'], 'Press P or click to resume');
    } else if (screen === SCREEN_LEVEL) {
      drawPanel(`DECK CLEAR — ${state.levelName}`, [
        `Time ${formatTime(state.elapsed)} · ${state.moves} moves · Map ${world.exploredPercent()}%`,
        'The next deck is darker, bigger, and hotter.',
      ], 'Press Space or click for the next deck');
    } else if (screen === SCREEN_OVER) {
      drawPanel('ALL DECKS CLEARED', [
        `Escape run: ${formatTime(state.elapsed)} · ${state.moves} moves`,
        'You walked out of the abandoned station. Best run saved.',
      ], 'Press Space or click to board again');
    }
    return geo;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cssX = (clientX - rect.left) * scaleX;
    const cssY = (clientY - rect.top) * scaleY;
    return { x: (cssX - view.x) / view.scale, y: (cssY - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    buttons,
    toLogical,
    mazeGeometry,
    formatTime,
  };
}
