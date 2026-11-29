export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const WALL = 52;
export const ROOM_LEFT = WALL;
export const ROOM_RIGHT = CANVAS_W - WALL;
export const ROOM_TOP = WALL;
export const ROOM_BOTTOM = CANVAS_H - WALL;

export const DOOR_W = 86;
export const DOOR_H = 104;

export const PHYSICS = {
  GRAVITY: 1580,
  MAX_FALL: 920,
  MOVE_ACCEL: 3000,
  MOVE_FRICTION: 2500,
  BASE_SPEED: 350,
  JUMP_VEL: -630,
  DASH_SPEED: 890,
  DASH_DURATION: 0.16,
  DASH_COOLDOWN: 0.62,
};

export const COLORS = {
  bg: '#080512',
  wall: '#120d26',
  wallLight: '#241b4a',
  pink: '#ff2a85',
  cyan: '#00f5ff',
  gold: '#ffd60a',
  lime: '#b4ff00',
  violet: '#a855f7',
  orange: '#ff7b00',
  red: '#ff3355',
  ice: '#7dd3fc',
  white: '#f8fafc',
};

export const RARITY = {
  rare: { label: 'RARE · 精良', color: '#00f5ff', bg: 'rgba(0, 245, 255, 0.12)' },
  epic: { label: 'EPIC · 史诗', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.14)' },
  legendary: { label: 'LEGENDARY · 传说', color: '#ffd60a', bg: 'rgba(255, 214, 10, 0.16)' },
};

export const ROOM_TYPES = {
  HUB: 'hub',
  START: 'start',
  COMBAT: 'combat',
  TREASURE: 'treasure',
  SHOP: 'shop',
  EVENT: 'event',
  CHALLENGE: 'challenge',
  BOSS: 'boss',
};

export const ROOM_LABELS = {
  [ROOM_TYPES.HUB]: '脉冲夜城 · 地下据点',
  [ROOM_TYPES.START]: '地下站台 · 安全区',
  [ROOM_TYPES.COMBAT]: '脉冲街区 · 交战区',
  [ROOM_TYPES.TREASURE]: '脉冲改造站 · 宝藏房',
  [ROOM_TYPES.SHOP]: '午夜黑市 · 商店',
  [ROOM_TYPES.EVENT]: '霓虹奇遇 · 事件房',
  [ROOM_TYPES.CHALLENGE]: '超频角斗场 · 试炼房',
  [ROOM_TYPES.BOSS]: '核心反应厅 · 首领房',
};

export const FLOOR_THEMES = [
  { name: '地下霓虹街区', accent: '#00f5ff', secondary: '#ff2a85', tint: '#120926' },
  { name: '超频电子夜市', accent: '#c084fc', secondary: '#ffd60a', tint: '#160829' },
  { name: '量子工业核心', accent: '#b4ff00', secondary: '#00f5ff', tint: '#091822' },
  { name: '深层脉冲熔炉', accent: '#ff7b00', secondary: '#ff2a85', tint: '#1f0918' },
];

export const DIRS = {
  left: { dx: -1, dy: 0, opp: 'right' },
  right: { dx: 1, dy: 0, opp: 'left' },
  up: { dx: 0, dy: -1, opp: 'down' },
  down: { dx: 0, dy: 1, opp: 'up' },
};
