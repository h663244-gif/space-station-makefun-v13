// The filling station map: a small deck plan in the side panel that only
// shows corridors the drifter has actually passed near. Unexplored deck
// stays dark hull; explored walls, cells, panels, radiation and the exit
// appear as the run fills the map in.

import { PALETTE } from './config.js';
import { TILE_FLOOR } from './maze.js';
import { keyOf } from './maze.js';

export function drawStationMinimap(context, world, rect) {
  const state = world.state;
  const size = state.size;
  const cellW = rect.w / size;
  const cellH = rect.h / size;
  context.save();
  context.fillStyle = '#05080c';
  context.fillRect(rect.x, rect.y, rect.w, rect.h);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!state.explored.has(keyOf(x, y))) continue;
      const px = rect.x + x * cellW;
      const py = rect.y + y * cellH;
      if (state.grid[y][x] === TILE_FLOOR) {
        context.fillStyle = '#334155';
      } else {
        context.fillStyle = '#141c26';
      }
      context.fillRect(px, py, cellW + 0.5, cellH + 0.5);
    }
  }
  // Markers only where the map has reached them.
  for (const cell of state.cells) {
    if (state.explored.has(keyOf(cell.x, cell.y)) && !cell.taken) {
      context.fillStyle = PALETTE.cell;
      context.fillRect(rect.x + cell.x * cellW + 1, rect.y + cell.y * cellH + 1, cellW - 2, cellH - 2);
    }
  }
  if (state.explored.has(keyOf(state.exit.x, state.exit.y))) {
    context.fillStyle = PALETTE.exit;
    context.fillRect(rect.x + state.exit.x * cellW, rect.y + state.exit.y * cellH, cellW, cellH);
  }
  context.fillStyle = PALETTE.player;
  context.beginPath();
  context.arc(
    rect.x + (state.player.x + 0.5) * cellW,
    rect.y + (state.player.y + 0.5) * cellH,
    Math.max(3, cellW * 0.45),
    0,
    Math.PI * 2,
  );
  context.fill();
  context.strokeStyle = PALETTE.cyan;
  context.lineWidth = 1;
  context.strokeRect(rect.x, rect.y, rect.w, rect.h);
  context.restore();
}

export function minimapPercent(world) {
  return world.exploredPercent();
}
