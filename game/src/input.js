// Keyboard, mouse and on-screen buttons for the station. Arrow/WASD presses
// queue one grid action each (a press between frames is never lost); clicks
// on the maze queue a step toward the clicked corridor, and clicks on the
// HUD buttons queue boots, sound, restart and start actions.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BOOTS = 4;
export const ACTION_SOUND = 8;
export const ACTION_RESTART = 16;

export const DIR_UP = 0;
export const DIR_RIGHT = 1;
export const DIR_DOWN = 2;
export const DIR_LEFT = 3;

const KEY_DIRS = new Map([
  ['ArrowUp', DIR_UP],
  ['KeyW', DIR_UP],
  ['ArrowRight', DIR_RIGHT],
  ['KeyD', DIR_RIGHT],
  ['ArrowDown', DIR_DOWN],
  ['KeyS', DIR_DOWN],
  ['ArrowLeft', DIR_LEFT],
  ['KeyA', DIR_LEFT],
]);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createStationInput(canvas) {
  const queuedDirs = [];
  let actions = 0;
  let clickCell = null;
  let clickPoint = null;

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS.has(event.code)) {
      if (!event.repeat) queuedDirs.push(KEY_DIRS.get(event.code));
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_BOOTS;
    } else if (event.code === 'KeyN') {
      if (!event.repeat) actions |= ACTION_SOUND;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    queuedDirs.length = 0;
  });
  canvas.addEventListener('pointerdown', (event) => {
    clickPoint = { x: event.clientX, y: event.clientY };
    actions |= ACTION_CONFIRM;
  });

  return {
    takeDirection() {
      return queuedDirs.length > 0 ? queuedDirs.shift() : -1;
    },
    hasDirection() {
      return queuedDirs.length > 0;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    queueAction(flag) {
      actions |= flag;
    },
    queueDirection(dir) {
      queuedDirs.push(dir);
    },
    takeClickPoint() {
      const point = clickPoint;
      clickPoint = null;
      return point;
    },
    setClickCell(cell) {
      clickCell = cell;
    },
    takeClickCell() {
      const cell = clickCell;
      clickCell = null;
      return cell;
    },
  };
}
