// Station rules and state, with no drawing and no browser in it: the deck
// maze, power cells, the airlock door, gravity panels, radiation zones,
// magnetic boots, suit power, the filling map and the counted run.
// stepPlayer() advances one player action and returns what happened as bit
// flags. findPath() searches the same transitions the player uses, so an
// autopilot can only ever walk a route a player could walk.

import { LEVELS, SUIT_DRAIN, SUIT_MAX, SUIT_RECOVER, REVEAL_RADIUS } from './config.js';
import { createSeededRandom, shuffledIndexes } from './rng.js';
import { DIRS, TILE_FLOOR, carveMaze, floorDistances, keyOf } from './maze.js';
import { simulateSlide } from './gravity.js';

export const EVENT_MOVE = 1;
export const EVENT_CELL = 2;
export const EVENT_DOOR = 4;
export const EVENT_WIN = 8;
export const EVENT_RADIATION = 16;
export const EVENT_RESPAWN = 32;
export const EVENT_FLIP = 64;
export const EVENT_BLOCKED = 128;

export function createStationWorld(seed) {
  const state = {
    levelIndex: 0,
    levelName: LEVELS[0].name,
    size: LEVELS[0].size,
    grid: [],
    start: { x: 1, y: 1 },
    exit: { x: 1, y: 1 },
    door: { x: 1, y: 1 },
    cells: [],
    panels: new Set(),
    radiation: new Set(),
    player: { x: 1, y: 1 },
    magnetised: true,
    moves: 0,
    elapsed: 0,
    suit: SUIT_MAX,
    won: false,
    explored: new Set(),
    slideTiles: [],
    flipFlash: 0,
    cellFlash: 0,
    doorFlash: 0,
    inRadiation: false,
    radiationTicks: 0,
    lastAction: '',
  };

  function doorIsOpen(mask) {
    return mask === (1 << state.cells.length) - 1;
  }

  function isDoorTile(x, y) {
    return x === state.door.x && y === state.door.y;
  }

  function blockedAt(x, y, open) {
    if (y < 0 || y >= state.size || x < 0 || x >= state.size) return true;
    if (state.grid[y][x] !== TILE_FLOOR) return true;
    if (isDoorTile(x, y) && !open) return true;
    return false;
  }

  function cellIndexAt(x, y) {
    for (let i = 0; i < state.cells.length; i += 1) {
      if (state.cells[i].x === x && state.cells[i].y === y) return i;
    }
    return -1;
  }

  function maskFromCells() {
    let mask = 0;
    for (let i = 0; i < state.cells.length; i += 1) {
      if (state.cells[i].taken) mask |= 1 << i;
    }
    return mask;
  }

  function revealAround(x, y) {
    for (let dy = -REVEAL_RADIUS; dy <= REVEAL_RADIUS; dy += 1) {
      for (let dx = -REVEAL_RADIUS; dx <= REVEAL_RADIUS; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) > REVEAL_RADIUS + 1) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= state.size || ny >= state.size) continue;
        state.explored.add(keyOf(nx, ny));
      }
    }
  }

  function buildLevel(index, preserveTime) {
    const level = LEVELS[index];
    const random = createSeededRandom(seed + index * 7919 + 101);
    const size = level.size;
    const grid = carveMaze(size, random);
    const start = { x: 1, y: 1 };
    const exit = { x: size - 2, y: size - 2 };
    // The airlock door is a floor neighbour of the exit; it stays shut
    // until every power cell is held, so cells are only ever placed on
    // the start side of it and the deck can never lock the player out.
    let door = null;
    for (const dir of DIRS) {
      const nx = exit.x + dir.dx;
      const ny = exit.y + dir.dy;
      if (nx >= 0 && ny >= 0 && nx < size && ny < size && grid[ny][nx] === TILE_FLOOR) {
        door = { x: nx, y: ny };
        break;
      }
    }
    if (!door) door = { x: exit.x - 1, y: exit.y };
    const dist = floorDistances(grid, size, start.x, start.y, (x, y) => x === door.x && y === door.y);
    const candidates = [];
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        if (grid[y][x] !== TILE_FLOOR) continue;
        if (x === start.x && y === start.y) continue;
        if (x === exit.x && y === exit.y) continue;
        if (x === door.x && y === door.y) continue;
        if (dist[y][x] < 6) continue;
        candidates.push({ x, y, d: dist[y][x] });
      }
    }
    candidates.sort((a, b) => b.d - a.d);
    const cells = [];
    const used = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y), keyOf(door.x, door.y)]);
    // Spread cells along the distance ranking so they sit in different
    // reaches of the deck instead of bunching in one corner.
    for (let i = 0; i < level.cells && candidates.length > 0; i += 1) {
      const pickAt = Math.min(candidates.length - 1, Math.floor((i * candidates.length) / level.cells));
      const picked = candidates.splice(pickAt, 1)[0];
      cells.push({ x: picked.x, y: picked.y, taken: false });
      used.add(keyOf(picked.x, picked.y));
    }
    const floorSpots = [];
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        if (grid[y][x] !== TILE_FLOOR) continue;
        if (used.has(keyOf(x, y))) continue;
        if (dist[y][x] < 3) continue;
        floorSpots.push({ x, y });
      }
    }
    const spotOrder = shuffledIndexes(random, floorSpots.length).map((i) => floorSpots[i]);
    const panels = new Set();
    for (const spot of spotOrder) {
      if (panels.size >= level.panels) break;
      panels.add(keyOf(spot.x, spot.y));
      used.add(keyOf(spot.x, spot.y));
    }
    const radiation = new Set();
    let patches = 0;
    for (const spot of spotOrder) {
      if (patches >= level.radiation) break;
      if (panels.has(keyOf(spot.x, spot.y))) continue;
      if (used.has(keyOf(spot.x, spot.y))) continue;
      radiation.add(keyOf(spot.x, spot.y));
      used.add(keyOf(spot.x, spot.y));
      for (const dir of DIRS) {
        const nx = spot.x + dir.dx;
        const ny = spot.y + dir.dy;
        if (nx < 1 || ny < 1 || nx >= size - 1 || ny >= size - 1) continue;
        if (grid[ny][nx] !== TILE_FLOOR) continue;
        if (used.has(keyOf(nx, ny))) continue;
        radiation.add(keyOf(nx, ny));
        used.add(keyOf(nx, ny));
        break;
      }
      patches += 1;
    }
    state.levelIndex = index;
    state.levelName = level.name;
    state.size = size;
    state.grid = grid;
    state.start = start;
    state.exit = exit;
    state.door = door;
    state.cells = cells;
    state.panels = panels;
    state.radiation = radiation;
    state.player = { x: start.x, y: start.y };
    state.magnetised = true;
    state.won = false;
    state.explored = new Set();
    state.slideTiles = [];
    state.flipFlash = 0;
    state.cellFlash = 0;
    state.doorFlash = 0;
    state.inRadiation = false;
    state.radiationTicks = 0;
    state.suit = SUIT_MAX;
    if (!preserveTime) {
      state.elapsed = 0;
      state.moves = 0;
    }
    revealAround(start.x, start.y);
  }

  function resetRun() {
    buildLevel(0, false);
  }

  function loadLevel(index, preserveTime) {
    buildLevel(index, preserveTime);
  }

  function exploredPercent() {
    if (state.size === 0) return 0;
    return Math.round((state.explored.size / (state.size * state.size)) * 100);
  }

  function cellsHeld() {
    let held = 0;
    for (const cell of state.cells) if (cell.taken) held += 1;
    return held;
  }

  function applyTileArrival(x, y, events) {
    const idx = cellIndexAt(x, y);
    if (idx >= 0 && !state.cells[idx].taken) {
      state.cells[idx].taken = true;
      state.cellFlash = 1;
      events |= EVENT_CELL;
      if (doorIsOpen(maskFromCells())) {
        state.doorFlash = 1;
        events |= EVENT_DOOR;
      }
    }
    if (state.radiation.has(keyOf(x, y))) {
      state.inRadiation = true;
      state.radiationTicks += 1;
      state.suit -= SUIT_DRAIN;
      events |= EVENT_RADIATION;
    } else {
      state.inRadiation = false;
    }
    return events;
  }

  /**
   * One player action in direction `dir` (0 up, 1 right, 2 down, 3 left).
   * Magnetised: one corridor step. Unmagnetised: one slide push, which
   * counts as one move however many tiles it crosses.
   */
  function stepPlayer(dir) {
    if (state.won) return 0;
    const direction = DIRS[dir];
    if (!direction) return EVENT_BLOCKED;
    const open = doorIsOpen(maskFromCells());
    let events = 0;
    // The slide trail is the last slide's path: a magnetised step does
    // not erase it, so the trail stays visible until the next slide.
    if (state.magnetised) {
      const nx = state.player.x + direction.dx;
      const ny = state.player.y + direction.dy;
      if (blockedAt(nx, ny, open)) return EVENT_BLOCKED;
      state.player.x = nx;
      state.player.y = ny;
      state.moves += 1;
      state.lastAction = `step ${direction.name}`;
      events |= EVENT_MOVE;
      events = applyTileArrival(nx, ny, events);
    } else {
      const stopAt = (x, y) => {
        if (x === state.exit.x && y === state.exit.y) return true;
        const idx = cellIndexAt(x, y);
        if (idx >= 0 && !state.cells[idx].taken) return true;
        return false;
      };
      const slide = simulateSlide(
        state.player.x,
        state.player.y,
        direction.dx,
        direction.dy,
        (x, y) => blockedAt(x, y, open),
        stopAt,
        (x, y) => state.panels.has(keyOf(x, y)),
      );
      if (slide.path.length === 0) return EVENT_BLOCKED;
      state.slideTiles = slide.path;
      if (slide.flipped) {
        state.flipFlash = 1;
        events |= EVENT_FLIP;
      }
      for (const tile of slide.path) {
        state.player.x = tile.x;
        state.player.y = tile.y;
        revealAround(tile.x, tile.y);
        if (state.radiation.has(keyOf(tile.x, tile.y))) {
          state.suit -= SUIT_DRAIN;
          state.radiationTicks += 1;
          events |= EVENT_RADIATION;
        }
      }
      state.moves += 1;
      state.lastAction = `slide ${direction.name}${slide.flipped ? ' (flipped)' : ''}`;
      events |= EVENT_MOVE;
      const end = slide.path[slide.path.length - 1];
      const before = cellsHeld();
      // The slide loop already drained suit for the end tile; undo one
      // drain so applyTileArrival below counts it exactly once.
      if (state.radiation.has(keyOf(end.x, end.y))) {
        state.suit += SUIT_DRAIN;
        state.radiationTicks -= 1;
      }
      events = applyTileArrival(end.x, end.y, events);
      if (cellsHeld() === before && state.radiation.has(keyOf(end.x, end.y))) {
        state.inRadiation = true;
      } else if (!state.radiation.has(keyOf(end.x, end.y))) {
        state.inRadiation = false;
      }
    }
    revealAround(state.player.x, state.player.y);
    if (!state.inRadiation) {
      state.suit = Math.min(SUIT_MAX, state.suit + SUIT_RECOVER);
    }
    if (state.suit <= 0) {
      state.player.x = state.start.x;
      state.player.y = state.start.y;
      state.suit = SUIT_MAX;
      state.inRadiation = false;
      state.radiationTicks = 0;
      state.moves += 5;
      revealAround(state.player.x, state.player.y);
      events |= EVENT_RESPAWN;
    }
    if (state.player.x === state.exit.x && state.player.y === state.exit.y && doorIsOpen(maskFromCells())) {
      state.won = true;
      events |= EVENT_WIN;
    }
    return events;
  }

  function toggleBoots() {
    state.magnetised = !state.magnetised;
    state.moves += 0;
    state.lastAction = state.magnetised ? 'boots magnetised' : 'boots free-float';
    return state.magnetised;
  }

  /** Search state transitions shared by findPath and the autopilot. */
  function searchTransitions(node, mask) {
    const open = doorIsOpen(mask);
    const out = [];
    for (let dir = 0; dir < 4; dir += 1) {
      const direction = DIRS[dir];
      if (node.magnetised) {
        const nx = node.x + direction.dx;
        const ny = node.y + direction.dy;
        if (blockedAt(nx, ny, open)) continue;
        let nextMask = mask;
        const idx = cellIndexAt(nx, ny);
        if (idx >= 0) nextMask |= 1 << idx;
        let cost = 1;
        if (state.radiation.has(keyOf(nx, ny))) cost += 4;
        out.push({ x: nx, y: ny, magnetised: true, mask: nextMask, action: { type: 'move', dir }, cost });
      } else {
        const slide = simulateSlide(
          node.x,
          node.y,
          direction.dx,
          direction.dy,
          (x, y) => blockedAt(x, y, open),
          (x, y) => {
            if (x === state.exit.x && y === state.exit.y) return true;
            const idx = cellIndexAt(x, y);
            return idx >= 0 && !(mask & (1 << idx));
          },
          (x, y) => state.panels.has(keyOf(x, y)),
        );
        if (slide.path.length === 0) continue;
        const end = slide.path[slide.path.length - 1];
        let nextMask = mask;
        const idx = cellIndexAt(end.x, end.y);
        if (idx >= 0) nextMask |= 1 << idx;
        let cost = 1;
        for (const tile of slide.path) {
          if (state.radiation.has(keyOf(tile.x, tile.y))) cost += 4;
        }
        out.push({ x: end.x, y: end.y, magnetised: false, mask: nextMask, action: { type: 'move', dir }, cost });
      }
    }
    out.push({
      x: node.x,
      y: node.y,
      magnetised: !node.magnetised,
      mask,
      action: { type: 'toggle' },
      cost: 1,
    });
    return out;
  }

  /**
   * Cheapest action list to a goal. `goal(node, mask)` decides arrival.
   * Dijkstra over (x, y, boots, cells held), so slides, panels, doors
   * and cells are all honoured exactly as the player meets them.
   */
  function searchPath(goal) {
    const startMask = maskFromCells();
    const startKey = `${state.player.x},${state.player.y},${state.magnetised ? 1 : 0},${startMask}`;
    const best = new Map([[startKey, 0]]);
    const prev = new Map();
    const queue = [{ x: state.player.x, y: state.player.y, magnetised: state.magnetised, mask: startMask, cost: 0, key: startKey }];
    const seenGoal = new Map();
    while (queue.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < queue.length; i += 1) if (queue[i].cost < queue[bestIdx].cost) bestIdx = i;
      const node = queue.splice(bestIdx, 1)[0];
      if (best.get(node.key) < node.cost) continue;
      if (goal(node, node.mask)) {
        seenGoal.set(node.key, node);
        const actions = [];
        let cursor = node.key;
        while (prev.has(cursor)) {
          const step = prev.get(cursor);
          actions.unshift(step.action);
          cursor = step.from;
        }
        return actions;
      }
      for (const next of searchTransitions(node, node.mask)) {
        const key = `${next.x},${next.y},${next.magnetised ? 1 : 0},${next.mask}`;
        const cost = node.cost + next.cost;
        if (best.has(key) && best.get(key) <= cost) continue;
        best.set(key, cost);
        prev.set(key, { from: node.key, action: next.action });
        queue.push({ x: next.x, y: next.y, magnetised: next.magnetised, mask: next.mask, cost, key });
      }
    }
    return [];
  }

  function findPathToExit() {
    return searchPath((node, mask) => node.x === state.exit.x && node.y === state.exit.y && doorIsOpen(mask));
  }

  function findPathToTile(tx, ty) {
    return searchPath((node) => node.x === tx && node.y === ty);
  }

  function findPath() {
    return findPathToExit();
  }

  resetRun();
  return {
    state,
    reset: resetRun,
    resetRun,
    loadLevel,
    stepPlayer,
    toggleBoots,
    findPath,
    findPathToExit,
    findPathToTile,
    exploredPercent,
    cellsHeld,
    doorIsOpen: () => doorIsOpen(maskFromCells()),
    cellIndexAt,
    isRadiation: (x, y) => state.radiation.has(keyOf(x, y)),
    isPanel: (x, y) => state.panels.has(keyOf(x, y)),
  };
}
