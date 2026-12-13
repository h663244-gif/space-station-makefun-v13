// Boot and the one loop for the abandoned station: input is read every
// frame, queued moves step the deck one action at a time, the timer runs
// while a deck is being played, and the renderer paints what is there.
// Screens: title, play, paused, deck clear, all decks cleared.
//
// ?seed=N fixes the deck layouts. ?shot=start|slide|map|win (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.STATION_MAZE exposes the
// world for scripted play-testing.
import { BEST_KEY, MUTE_KEY } from './config.js';
import { createSeededRandom } from './rng.js';
import { createStationWorld, EVENT_BLOCKED, EVENT_CELL, EVENT_DOOR, EVENT_FLIP, EVENT_RADIATION, EVENT_RESPAWN, EVENT_WIN } from './world.js';
import { ACTION_BOOTS, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SOUND, createStationInput } from './input.js';
import { createStationAudio } from './audio.js';
import { SCREEN_LEVEL, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createStationRenderer } from './render.js';
import { stageStationShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 13013;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createStationWorld(seed);
const renderer = createStationRenderer(canvas);
const audio = createStationAudio();
const input = createStationInput(canvas);

window.STATION_MAZE = {
  getWorld() {
    return world;
  },
  findPath() {
    return world.findPathToExit();
  },
  stepPlayer(dir) {
    return world.stepPlayer(dir);
  },
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best run then lasts this visit only.
  }
}

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMuted(value) {
  try {
    window.localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Storage can be off: the mute choice then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageStationShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, audio.isMuted(), performance.now() / 1000);
    painted += 1;
    if (painted < 4) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  window.__repaint = function repaintShot() {
    renderer.draw(world, scene.screen, scene.best, audio.isMuted(), performance.now() / 1000);
  };
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = readMuted();
  audio.setMuted(muted);
  let last = performance.now();
  let autoPath = [];
  let autoTimer = 0;
  let runStartElapsed = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    world.resetRun();
    runStartElapsed = 0;
    autoPath = [];
    screen = SCREEN_PLAY;
    announce(`Boarding. Deck 1, ${world.state.cells.length} power cells.`);
  }

  function advanceDeck() {
    if (world.state.levelIndex + 1 >= 6) {
      screen = SCREEN_OVER;
      const total = Math.floor(world.state.elapsed);
      if (best === 0 || total < best) {
        best = total;
        saveBest(best);
      }
      announce(`All decks cleared in ${renderer.formatTime(world.state.elapsed)}.`);
      return;
    }
    world.loadLevel(world.state.levelIndex + 1, true);
    autoPath = [];
    screen = SCREEN_PLAY;
    announce(`Deck ${world.state.levelIndex + 1}: ${world.state.levelName}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_BLOCKED) audio.blocked();
    else if (events & EVENT_WIN) audio.win();
    else if (events & EVENT_CELL) audio.cell();
    else if (events & EVENT_DOOR) audio.door();
    else if (events & EVENT_FLIP) audio.flip();
    else if (events & EVENT_RADIATION) audio.radiation();
    else if (events & EVENT_RESPAWN) announce('Suit failed. Back at the docking bay.');
    if (events & EVENT_CELL) announce(`Power cell ${world.cellsHeld()} of ${world.state.cells.length}.`);
    if (events & EVENT_DOOR) announce('Airlock open. Reach the EXIT.');
    if (events & EVENT_WIN) {
      if (world.state.levelIndex + 1 >= 6) {
        screen = SCREEN_OVER;
        const total = Math.floor(world.state.elapsed);
        if (best === 0 || total < best) {
          best = total;
          saveBest(best);
        }
      } else {
        screen = SCREEN_LEVEL;
      }
      announce(`Deck clear. ${renderer.formatTime(world.state.elapsed)}, ${world.state.moves} moves.`);
    }
  }

  function doMove(dir) {
    const wasMagnetised = world.state.magnetised;
    const events = world.stepPlayer(dir);
    if (events & EVENT_WIN) {
      handleEvents(events);
      return;
    }
    if (events === EVENT_BLOCKED) {
      handleEvents(events);
      return;
    }
    if (wasMagnetised) audio.step();
    else audio.slide();
    handleEvents(events);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_SOUND) {
      muted = audio.toggleMute();
      saveMuted(muted);
    }
    if (actions & ACTION_BOOTS && screen === SCREEN_PLAY) {
      world.toggleBoots();
      announce(world.state.magnetised ? 'Boots magnetised. One step per press.' : 'Boots off. You will slide.');
    }
    if (actions & ACTION_RESTART && screen === SCREEN_PLAY) {
      world.loadLevel(world.state.levelIndex, true);
      autoPath = [];
      announce('Deck restarted.');
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startRun();
      else if (screen === SCREEN_LEVEL) advanceDeck();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function handleClick(point) {
    if (!point) return;
    const logical = renderer.toLogical(point.x, point.y);
    for (const button of renderer.buttons) {
      if (logical.x >= button.x && logical.x <= button.x + button.w && logical.y >= button.y && logical.y <= button.y + button.h) {
        if (button.id === 'boots') input.queueAction(ACTION_BOOTS);
        else if (button.id === 'sound') input.queueAction(ACTION_SOUND);
        else if (button.id === 'restart') input.queueAction(ACTION_RESTART);
        return;
      }
    }
    if (screen !== SCREEN_PLAY) return;
    // Click a corridor tile: walk there with the game's own pathfinder.
    const geo = renderer.mazeGeometry(world.state.size);
    const cx = Math.floor((logical.x - geo.x) / geo.cell);
    const cy = Math.floor((logical.y - geo.y) / geo.cell);
    if (cx < 0 || cy < 0 || cx >= world.state.size || cy >= world.state.size) return;
    if (world.state.grid[cy][cx] !== 0) return;
    autoPath = world.findPathToTile(cx, cy);
    autoTimer = 0;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    const clickPoint = input.takeClickPoint();
    if (clickPoint) handleClick(clickPoint);
    if (screen === SCREEN_PLAY) {
      world.state.elapsed += dt;
      runStartElapsed += dt;
      const dir = input.takeDirection();
      if (dir >= 0) {
        autoPath = [];
        doMove(dir);
      } else if (autoPath.length > 0) {
        autoTimer += dt;
        if (autoTimer >= 0.12) {
          autoTimer = 0;
          const action = autoPath.shift();
          if (action.type === 'toggle') world.toggleBoots();
          else doMove(action.dir);
        }
      }
      if (world.state.flipFlash > 0) world.state.flipFlash = Math.max(0, world.state.flipFlash - dt * 2);
      if (world.state.cellFlash > 0) world.state.cellFlash = Math.max(0, world.state.cellFlash - dt * 2);
      if (world.state.doorFlash > 0) world.state.doorFlash = Math.max(0, world.state.doorFlash - dt * 2);
    }
    renderer.draw(world, screen, best, muted, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Abandoned Station. Press Space or click to board.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
