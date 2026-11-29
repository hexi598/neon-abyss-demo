// Procedural Pixel-Art Sprite Baker for PULSE UNDERCITY
// Bakes crisp pixel grids to offscreen canvases once for ultra-fast 60fps rendering.

function bakePixelSprite(grid, palette, scale = 3) {
  const rows = grid.length;
  const cols = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

function flipHorizontal(source) {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return c;
}

const PLAYER_PALETTE = {
  K: '#0c081a', // dark outline
  H: '#271e4d', // helmet/hair dark
  h: '#463780', // helmet highlight
  V: '#00f5ff', // neon cyan visor
  v: '#a5f3fc', // visor shine
  S: '#ff2a85', // neon pink scarf/trim
  J: '#1a1536', // cyber jacket
  j: '#2d2459', // jacket highlight
  C: '#ffd60a', // belt/buckle gold
  P: '#120e24', // pants
  B: '#00f5ff', // neon boot glow
};

const PLAYER_IDLE_GRID = [
  '....KKKK....',
  '...KhhHHK...',
  '..KhVVvVHK..',
  '..KHHHHHHK..',
  '..KSSSSSSK..',
  '..KJjjJJJK..',
  '.KJJjjJJSJK.',
  '.KJJJJJJJJK.',
  '..KJJCCJJK..',
  '..KPPKKPPK..',
  '..KPP..PPK..',
  '..KBB..BBK..',
  '..KKK..KKK..',
];

const PLAYER_RUN1_GRID = [
  '....KKKK....',
  '...KhhHHK...',
  '..KhVVvVHK..',
  '..KHHHHHHK..',
  '..KSSSSSSK..',
  '..KJjjJJJK..',
  '.KJJjjJJSJK.',
  '.KJJJJJJJJK.',
  '..KJJCCJJK..',
  '.KPPK..KPPK.',
  'KPPK....KBBK',
  'KBBK.....KK.',
  '.KK.........',
];

const PLAYER_RUN2_GRID = [
  '....KKKK....',
  '...KhhHHK...',
  '..KhVVvVHK..',
  '..KHHHHHHK..',
  '..KSSSSSSK..',
  '..KJjjJJJK..',
  '.KJJjjJJSJK.',
  '.KJJJJJJJJK.',
  '..KJJCCJJK..',
  '...KPPKPPK..',
  '..KBBK.KPPK.',
  '..KKK...KBBK',
  '.........KK.',
];

const HOPPER_GRID = [
  '....KKKK....',
  '..KKggggKK..',
  '.KggGGGGggK.',
  'KgGGeeeeGGgK',
  'KgGeKGGKeGgK',
  'KgGGGGGGGGgK',
  'KggGggggGggK',
  'KGGGGGGGGGGK',
  '.KKKKKKKKKK.',
];

const TURRET_GRID = [
  '...KKKKKK...',
  '..KddCCddK..',
  '.KdCCddCCdK.',
  'KdCddPPddCdK',
  'KCCdPwwPdCCK',
  'KdCddPPddCdK',
  '.KdCCddCCdK.',
  '..KddCCddK..',
  '...KKKKKK...',
];

const DASHER_GRID = [
  '..KKKKKKKK..',
  '.KddOOOOddK.',
  'KdOOrrrrOOdK',
  'KdOrrwwrrOdK',
  'KdOOOOOOOOdK',
  'KddOddddOddK',
  '.KdOO..OOdK.',
  '.KOO....OOK.',
  '.KKK....KKK.',
];

const CASTER_GRID = [
  '.....KK.....',
  '....KvvK....',
  '...KvVVvK...',
  '..KvVddVvK..',
  '.KvVdCCdVvK.',
  'KvVddCCddVvK',
  '.KvVddddVvK.',
  '..KvVVVVvK..',
  '...KvVVvK...',
  '....KvvK....',
  '.....KK.....',
];

const SHOPKEEPER_GRID = [
  '...KKKKKK...',
  '..KmmMMmmK..',
  '.KmMMMMMMmK.',
  '.KmMCCCCMmK.',
  '.KmMCwwCMmK.',
  '..KMMMMMMK..',
  '.KddGGGGddK.',
  'KdddGggGdddK',
  'KdddGGGGdddK',
  'KKKKKKKKKKKK',
];

const CRATE_GRID = [
  'KKKKKKKKKKKK',
  'KyyyyyyyyyyK',
  'KydddyydddyK',
  'KydyddddydyK',
  'KyddyddydyyK',
  'KyyddyyddyyK',
  'KyyddyyddyyK',
  'KyydyddydyyK',
  'KydyddddydyK',
  'KydddyydddyK',
  'KyyyyyyyyyyK',
  'KKKKKKKKKKKK',
];

const BARREL_GRID = [
  '..KKKKKKKK..',
  '.KrrrrrrrrK.',
  'KrddrrrrddrK',
  'KrrrrrrrrrrK',
  'KrddyyyyddrK',
  'KrdyryyrydrK',
  'KrddyyyyddrK',
  'KrrrrrrrrrrK',
  'KrddrrrrddrK',
  'KrrrrrrrrrrK',
  '.KKKKKKKKKK.',
];

let cache = null;

export function getSprites() {
  if (cache) return cache;

  const pIdleR = bakePixelSprite(PLAYER_IDLE_GRID, PLAYER_PALETTE, 3);
  const pRun1R = bakePixelSprite(PLAYER_RUN1_GRID, PLAYER_PALETTE, 3);
  const pRun2R = bakePixelSprite(PLAYER_RUN2_GRID, PLAYER_PALETTE, 3);

  cache = {
    player: {
      right: [pIdleR, pRun1R, pRun2R],
      left: [flipHorizontal(pIdleR), flipHorizontal(pRun1R), flipHorizontal(pRun2R)],
    },
    hopper: bakePixelSprite(
      HOPPER_GRID,
      { K: '#090614', g: '#b4ff00', G: '#4d7c0f', e: '#ecfccb' },
      3
    ),
    hopperElite: bakePixelSprite(
      HOPPER_GRID,
      { K: '#090614', g: '#ffd60a', G: '#a16207', e: '#ff2a85' },
      3
    ),
    turret: bakePixelSprite(
      TURRET_GRID,
      { K: '#090614', d: '#1e1b4b', C: '#00f5ff', P: '#ff2a85', w: '#ffffff' },
      3
    ),
    turretElite: bakePixelSprite(
      TURRET_GRID,
      { K: '#090614', d: '#3b0764', C: '#ffd60a', P: '#ff2a85', w: '#ffffff' },
      3
    ),
    dasher: bakePixelSprite(
      DASHER_GRID,
      { K: '#090614', d: '#271438', O: '#ff7b00', r: '#ff2a85', w: '#ffffff' },
      3
    ),
    dasherElite: bakePixelSprite(
      DASHER_GRID,
      { K: '#090614', d: '#3b0764', O: '#ffd60a', r: '#ff3355', w: '#ffffff' },
      3
    ),
    caster: bakePixelSprite(
      CASTER_GRID,
      { K: '#090614', d: '#1e113a', v: '#c084fc', V: '#7e22ce', C: '#00f5ff' },
      3
    ),
    casterElite: bakePixelSprite(
      CASTER_GRID,
      { K: '#090614', d: '#2e1065', v: '#ffd60a', V: '#ff2a85', C: '#ffffff' },
      3
    ),
    shopkeeper: bakePixelSprite(
      SHOPKEEPER_GRID,
      { K: '#090614', m: '#c084fc', M: '#4c1d95', C: '#00f5ff', w: '#ffffff', d: '#1e1b4b', G: '#ffd60a', g: '#fef08a' },
      4
    ),
    crate: bakePixelSprite(
      CRATE_GRID,
      { K: '#090614', y: '#ffd60a', d: '#261844' },
      3
    ),
    barrel: bakePixelSprite(
      BARREL_GRID,
      { K: '#090614', r: '#ff2a55', d: '#3b0c22', y: '#ffd60a' },
      3
    ),
  };

  return cache;
}
