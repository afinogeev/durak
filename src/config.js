// Global game configuration and layout constants.
export const GAME_W = 720;
export const GAME_H = 1280; // logical portrait canvas; scaled responsively

export const AD_BANNER_H = 50; // reserved at top of the real page (outside canvas)

export const COLORS = {
  felt: 0x1a6b34,
  feltDark: 0x124d25,
  gold: 0xf2c14e,
  cream: 0xfff8e7,
  white: 0xffffff,
  red: 0xd94a3a,
  black: 0x1b1b1b,
  panel: 0x0f3f1f,
  panelLight: 0x1f6a3a,
  muted: 0xcfe6d6,
  shadow: 0x000000,
};

export const UI = {
  pad: 24,
  cardW: 110,
  cardH: 154,
  cardRadius: 10,
  // Safe in-canvas top margin (extra breathing room below page banner)
  topSafe: 24,
  bottomSafe: 24,
};

export const STORAGE_KEY = 'durak_v1_state';

export const DIFFICULTIES = {
  easy:   { name: 'Лёгкий',  thinkMs: 650, randomness: 0.35 },
  normal: { name: 'Средний', thinkMs: 500, randomness: 0.12 },
  hard:   { name: 'Сложный', thinkMs: 350, randomness: 0.0  },
};

export const DEFAULT_SETTINGS = {
  difficulty: 'normal',
  sound: true,
  vibration: true,
  showHints: true,
  sortHand: true,
};
