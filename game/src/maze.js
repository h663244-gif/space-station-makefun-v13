// Maze carving for one deck: an iterative depth-first carve over the odd grid,
// then a few extra openings so dead ends stay short and slides stay useful.
// Tiles: 1 = hull wall, 0 = corridor floor. Start is (1,1), exit is (size-2,size-2).

import { shuffledIndexes } from './rng.js';

export const TILE_WALL = 1;
export const TILE_FLOOR = 0;

export const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 1, dy: 0, name: 'right' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
];

export function carveMaze(size, random) {
  const grid = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) row.push(TILE_WALL);
    grid.push(row);
  }
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = TILE_FLOOR;
  const seen = new Set(['1,1']);
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const order = shuffledIndexes(random, 4);
    let moved = false;
    for (const oi of order) {
      const dir = DIRS[oi];
      const nx = cell.x + dir.dx * 2;
      const ny = cell.y + dir.dy * 2;
      if (nx < 1 || ny < 1 || nx > size - 2 || ny > size - 2) continue;
      if (seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      grid[cell.y + dir.dy][cell.x + dir.dx] = TILE_FLOOR;
      grid[ny][nx] = TILE_FLOOR;
      stack.push({ x: nx, y: ny });
      moved = true;
      break;
    }
    if (!moved) stack.pop();
  }
  // Braid a few loops: knock a wall between two floors so a wrong slide
  // does not always mean a long walk back.
  const loops = Math.floor(size / 3);
  let made = 0;
  let tries = 0;
  while (made < loops && tries < 300) {
    tries += 1;
    const x = 1 + Math.floor(random() * (size - 2));
    const y = 1 + Math.floor(random() * (size - 2));
    if (grid[y][x] !== TILE_WALL) continue;
    const horizontal = grid[y][x - 1] === TILE_FLOOR && grid[y][x + 1] === TILE_FLOOR;
    const vertical = grid[y - 1][x] === TILE_FLOOR && grid[y + 1][x] === TILE_FLOOR;
    if (horizontal !== vertical) {
      grid[y][x] = TILE_FLOOR;
      made += 1;
    }
  }
  return grid;
}

/** Breadth-first distances from (sx,sy) over floor tiles, -1 where unreachable. */
export function floorDistances(grid, size, sx, sy, blocked) {
  const dist = [];
  for (let y = 0; y < size; y += 1) dist.push(new Array(size).fill(-1));
  if (blocked && blocked(sx, sy)) return dist;
  const queue = [{ x: sx, y: sy }];
  dist[sy][sx] = 0;
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head];
    head += 1;
    for (const dir of DIRS) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (dist[ny][nx] !== -1) continue;
      if (grid[ny][nx] !== TILE_FLOOR) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist[ny][nx] = dist[cell.y][cell.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function keyOf(x, y) {
  return `${x},${y}`;
}
