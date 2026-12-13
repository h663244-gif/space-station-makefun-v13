// Deterministic screenshot scenes behind ?shot=start|slide|map|win.
// Each scene plays the real rules forward from a fresh deck: the autopilot
// is the game's own findPath, so every frame is a position a real run
// reaches, and the same seed always gives the same frame.

import { SCREEN_LEVEL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function runActions(world, actions, limit) {
  let used = 0;
  for (const action of actions) {
    if (used >= limit) break;
    if (action.type === 'toggle') world.toggleBoots();
    else world.stepPlayer(action.dir);
    used += 1;
    if (world.state.won) break;
  }
  return used;
}

/** Snapshot the mutable run state so a staging step can be undone. */
function snapshotRun(world) {
  const s = world.state;
  return {
    player: { ...s.player },
    moves: s.moves,
    suit: s.suit,
    won: s.won,
    explored: new Set(s.explored),
    cellsTaken: s.cells.map((c) => c.taken),
    slideTiles: s.slideTiles.map((t) => ({ ...t })),
    magnetised: s.magnetised,
    inRadiation: s.inRadiation,
    radiationTicks: s.radiationTicks,
    flipFlash: s.flipFlash,
    cellFlash: s.cellFlash,
    doorFlash: s.doorFlash,
    lastAction: s.lastAction,
  };
}

function restoreRun(world, snap) {
  const s = world.state;
  s.player = { ...snap.player };
  s.moves = snap.moves;
  s.suit = snap.suit;
  s.won = snap.won;
  s.explored = new Set(snap.explored);
  s.cells.forEach((c, i) => {
    c.taken = snap.cellsTaken[i];
  });
  s.slideTiles = snap.slideTiles.map((t) => ({ ...t }));
  s.magnetised = snap.magnetised;
  s.inRadiation = snap.inRadiation;
  s.radiationTicks = snap.radiationTicks;
  s.flipFlash = snap.flipFlash;
  s.cellFlash = snap.cellFlash;
  s.doorFlash = snap.doorFlash;
  s.lastAction = snap.lastAction;
}

/**
 * Like runActions, but a step that would win the deck is undone and
 * staging stops there: mid-run shots must stay mid-run.
 */
function runActionsNoWin(world, actions, limit) {
  let used = 0;
  for (const action of actions) {
    if (used >= limit) break;
    const snap = snapshotRun(world);
    if (action.type === 'toggle') world.toggleBoots();
    else world.stepPlayer(action.dir);
    used += 1;
    if (world.state.won) {
      restoreRun(world, snap);
      break;
    }
  }
  return used;
}

function autopilotTowardExit(world, limit) {
  const actions = world.findPathToExit();
  return runActions(world, actions, limit);
}

export function stageStationShot(name, world) {
  world.resetRun();
  if (name === 'win') {
    autopilotTowardExit(world, 400);
    world.state.elapsed = 96;
    world.state.flipFlash = 0;
    world.state.cellFlash = 0;
    world.state.doorFlash = 0;
    return { screen: SCREEN_LEVEL, best: 96 };
  }
  if (name === 'map') {
    world.loadLevel(3, false);
    world.state.elapsed = 187;
    // Wander the deck with the real pathfinder: visit far cells in turn
    // so the minimap genuinely fills, then head part-way to the exit.
    const targets = [];
    for (const cell of world.state.cells) targets.push({ x: cell.x, y: cell.y });
    const size = world.state.size;
    const mid = Math.floor(size / 2);
    targets.push({ x: 2, y: size - 3 });
    targets.push({ x: size - 3, y: 2 });
    targets.push({ x: 2, y: 2 });
    targets.push({ x: size - 3, y: size - 3 });
    targets.push({ x: mid, y: 2 });
    targets.push({ x: mid, y: size - 3 });
    targets.push({ x: 2, y: mid });
    targets.push({ x: size - 3, y: mid });
    for (const target of targets) {
      const actions = world.findPathToTile(target.x, target.y);
      runActionsNoWin(world, actions, 150);
    }
    const exitActions = world.findPathToExit();
    runActionsNoWin(world, exitActions, 10);
    world.state.elapsed = 187;
    world.state.flipFlash = 0;
    world.state.cellFlash = 0;
    world.state.doorFlash = 0;
    return { screen: SCREEN_PLAY, best: 96 };
  }
  if (name === 'slide') {
    // Collect the nearest cell on foot, switch the boots off, then keep
    // sliding until a slide crosses radiation: the suit drain, the
    // radiation exposure count, the slide trail and the held cell are
    // all real consequences of those slides.
    const first = world.state.cells[0];
    const toCell = world.findPathToTile(first.x, first.y);
    runActions(world, toCell, 120);
    // Guarantee free-float for the slides below: the pathfinder may
    // already have toggled the boots off, so only toggle when needed.
    if (world.state.magnetised) world.toggleBoots();
    const startSuit = world.state.suit;
    for (let attempt = 0; attempt < 12 && world.state.suit >= startSuit; attempt += 1) {
      const snap = snapshotRun(world);
      world.stepPlayer(attempt % 4);
      if (world.state.won) {
        restoreRun(world, snap);
        break;
      }
    }
    world.state.elapsed = 47;
    world.state.flipFlash = 0;
    world.state.cellFlash = 0;
    world.state.doorFlash = 0;
    return { screen: SCREEN_PLAY, best: 96 };
  }
  // start: the fresh first deck, title panel over a visible maze.
  world.state.elapsed = 0;
  return { screen: SCREEN_TITLE, best: 0 };
}

export function shotSceneNames() {
  return ['start', 'slide', 'map', 'win'];
}
