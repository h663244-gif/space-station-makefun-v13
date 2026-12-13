// Station tuning: every number and colour for the derelict orbital station.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to fit
// the window, so no rule here depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

export const LEVELS = [
  { name: 'Docking Bay', size: 13, cells: 2, panels: 2, radiation: 1 },
  { name: 'Reactor Ring', size: 15, cells: 3, panels: 3, radiation: 2 },
  { name: 'Hydroponics', size: 17, cells: 3, panels: 3, radiation: 2 },
  { name: 'Med Bay', size: 19, cells: 4, panels: 4, radiation: 3 },
  { name: 'Command Deck', size: 21, cells: 4, panels: 4, radiation: 3 },
  { name: 'Escape Pod Bay', size: 23, cells: 5, panels: 5, radiation: 4 },
];

export const SUIT_MAX = 100;
export const SUIT_DRAIN = 10;
export const SUIT_RECOVER = 6;
export const REVEAL_RADIUS = 2;

export const PALETTE = {
  backdrop: '#0a0e14',
  hull: '#232c38',
  hullEdge: '#3a4656',
  floor: '#1a2230',
  floorAlt: '#1e2836',
  floorLine: '#2b3748',
  text: '#e8f1f8',
  muted: '#8fa3b5',
  cyan: '#37d6e0',
  cyanDim: '#1d7f88',
  orange: '#ff7a1a',
  hazard: '#ffb020',
  cell: '#ffd23e',
  radiation: '#ff5a1a',
  exit: '#3ef2a0',
  panel: '#101820',
  danger: '#ff4d4d',
  player: '#f2f6f9',
  visor: '#37d6e0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'station-maze.best';
export const MUTE_KEY = 'station-maze.muted';
