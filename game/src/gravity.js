// Zero-g slide rules: with magnetic boots off, one push slides until a hull
// wall, a closed airlock door, the exit, a power cell or a gravity panel.
// A gravity panel flips the slide: the drifter reverses and keeps sliding,
// once per panel per slide, so a panel never traps the slide in a loop.

import { TILE_FLOOR } from './maze.js';

/**
 * Simulate a slide from (sx,sy) in direction (dx,dy).
 * `isBlocked(x,y)` is true for hull walls and closed doors.
 * `isStopTile(x,y)` is true for cells/panels/exit that end a slide on arrival.
 * `isPanel(x,y)` marks gravity-flip panels.
 * Returns { path: [{x,y}...] (every tile entered, in order), flipped: bool }.
 */
export function simulateSlide(sx, sy, dx, dy, isBlocked, isStopTile, isPanel) {
  const path = [];
  const flippedPanels = new Set();
  let x = sx;
  let y = sy;
  let stepDx = dx;
  let stepDy = dy;
  let flipped = false;
  const guard = 400;
  for (let step = 0; step < guard; step += 1) {
    const nx = x + stepDx;
    const ny = y + stepDy;
    if (isBlocked(nx, ny)) break;
    x = nx;
    y = ny;
    path.push({ x, y });
    if (isPanel(x, y) && !flippedPanels.has(`${x},${y}`)) {
      flippedPanels.add(`${x},${y}`);
      flipped = true;
      stepDx = -stepDx;
      stepDy = -stepDy;
      // A flipped slide may re-enter the tile it came from only via the
      // reversal; the next loop step moves it back, which is intended.
      continue;
    }
    if (isStopTile(x, y)) break;
  }
  return { path, flipped };
}

/** True when (x,y) is inside the grid and a corridor floor tile. */
export function isOpenFloor(grid, x, y) {
  if (y < 0 || y >= grid.length) return false;
  if (x < 0 || x >= grid[0].length) return false;
  return grid[y][x] === TILE_FLOOR;
}
