export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const WALL = 52;
export const ROOM_LEFT = WALL;
export const ROOM_RIGHT = CANVAS_W - WALL;
export const ROOM_TOP = WALL;
export const ROOM_BOTTOM = CANVAS_H - WALL;

export const DOOR_W = 84;
export const DOOR_H = 104;

export const PHYSICS = {
  GRAVITY: 1580,
  MAX_FALL: 920,
  MOVE_ACCEL: 2900,
  MOVE_FRICTION: 2400,
  BASE_SPEED: 340,
  JUMP_VEL: -620,
  DASH_SPEED: 860,
  DASH_DURATION: 0.16,
  DASH_COOLDOWN: 0.65,
};

export const COLORS = {
  bg: '#090614',
  wall: '#140f29',
  wallBorder: '#2a2252',
  pink: '#ff2a85',
  cyan: '#00f5ff',
  gold: '#ffd60a',
  lime: '#b4ff00',
  violet: '#a855f7',
  orange: '#ff7b00',
  red: '#ff3355',
  white: '#f8fafc',
};

export const ROOM_TYPES = {
  START: 'start',
  COMBAT: 'combat',
  TREASURE: 'treasure',
  SHOP: 'shop',
  BOSS: 'boss',
};

export const ROOM_LABELS = {
  [ROOM_TYPES.START]: '起始房间 · 安全区',
  [ROOM_TYPES.COMBAT]: '霓虹战场',
  [ROOM_TYPES.TREASURE]: '黄金宝藏房',
  [ROOM_TYPES.SHOP]: '赛博黑市商店',
  [ROOM_TYPES.BOSS]: '深渊首领房',
};

export const DIRS = {
  left: { dx: -1, dy: 0, opp: 'right' },
  right: { dx: 1, dy: 0, opp: 'left' },
  up: { dx: 0, dy: -1, opp: 'down' },
  down: { dx: 0, dy: 1, opp: 'up' },
};
