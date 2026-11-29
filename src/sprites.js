// High-Detail Procedural Pixel-Art Sprite Engine for PULSE UNDERCITY v0.3
// Crisp 16x22+ layered pixel art with shading, weapon silhouettes, animated frames, and cyber props.

function bakePixelSprite(grid, palette, scale = 2.5) {
  const rows = grid.length;
  const cols = grid[0].length;
  const s = Math.round(scale);
  const canvas = document.createElement('canvas');
  canvas.width = cols * s;
  canvas.height = rows * s;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x * s, y * s, s, s);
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

const HERO_PAL = {
  K: '#090614', // deep outline
  H: '#1f1742', // hood/hair dark
  h: '#3e2f7a', // hood mid
  L: '#634eb5', // hood highlight
  F: '#f5d0c5', // skin/chin
  V: '#00f5ff', // neon cyan visor
  v: '#e0faff', // visor white glint
  S: '#ff2a85', // neon pink collar/scarf
  s: '#9d174d', // scarf shadow
  J: '#181433', // cyber trenchcoat dark
  j: '#2d255c', // coat mid
  T: '#433878', // coat highlight
  C: '#ffd60a', // gold belt buckle
  P: '#110d24', // dark trousers
  p: '#231c42', // trouser highlight
  B: '#00f5ff', // neon boot sole
};

// 16x22 High-Detail Pulse Runner (Idle / Breathe)
const HERO_IDLE = [
  '.....KKKKKK.....',
  '....KLLhhHHK....',
  '...KLhhHHHHHK...',
  '...KhHVVvvVHK...',
  '...KhHVVVVVHK...',
  '...KHHFFFFHHK...',
  '....KSSssSSK....',
  '...KSSJJJJSSK...',
  '..KJjJTJJTTjJK..',
  '..KJjJJJJJJjJK..',
  '..KJjjJJJJjjJK..',
  '..KJJJJCCJJJJK..',
  '..KJjJPPPPJjJK..',
  '..KJJPPKKPPJJK..',
  '...KKPpKKpPKK...',
  '....KPp..pPK....',
  '....KPP..PPK....',
  '....KPP..PPK....',
  '...KBBB..BBBK...',
  '...KKKK..KKKK...',
];

// 16x22 Run Frame 1 (Stride Forward)
const HERO_RUN1 = [
  '......KKKKKK....',
  '.....KLLhhHHK...',
  '....KLhhHHHHHK..',
  '....KhHVVvvVHK..',
  '....KhHVVVVVHK..',
  '....KHHFFFFHHK..',
  '....KSSssSSK....',
  '...KSSJJJJSSK...',
  '..KJjJTJJTTjJK..',
  '..KJjJJJJJJjJK..',
  '...KJJJCCJJJK...',
  '...KJPPPPPPJK...',
  '..KPPpK..KpPPK..',
  '.KPPK......KPPK.',
  '.KBBK......KBBK.',
  '..KKK.......KKK.',
  '................',
  '................',
  '................',
  '................',
];

// 16x22 Run Frame 2 (Passing)
const HERO_RUN2 = [
  '.....KKKKKK.....',
  '....KLLhhHHK....',
  '...KLhhHHHHHK...',
  '...KhHVVvvVHK...',
  '...KhHVVVVVHK...',
  '...KHHFFFFHHK...',
  '....KSSssSSK....',
  '...KSSJJJJSSK...',
  '..KJjJTJJTTjJK..',
  '..KJjJJJJJJjJK..',
  '..KJJJJCCJJJJK..',
  '...KJJPPPPJJK...',
  '....KPPpKPPK....',
  '....KPPK.KPK....',
  '...KBBK..KPPK...',
  '...KKK...KBBK...',
  '..........KKK...',
  '................',
  '................',
  '................',
];

// 16x22 Jump Pose
const HERO_JUMP = [
  '.....KKKKKK.....',
  '....KLLhhHHK....',
  '...KLhhHHHHHK...',
  '...KhHVVvvVHK...',
  '...KhHVVVVVHK...',
  '...KHHFFFFHHK...',
  '...KSSSssSSSK...',
  '..KSSJJJJJJSSK..',
  '.KJjJTJJJJTTjJK.',
  '.KJJJJJJCCJJJJK.',
  '..KJPPPPPPPPJK..',
  '..KPPK....KPPK..',
  '..KBBK...KPPK...',
  '...KK....KBBK...',
  '..........KK....',
  '................',
  '................',
  '................',
  '................',
  '................',
];

// Detailed Weapons (16x7 pixel art silhouettes!)
const WEAPON_GRIDS = {
  pulse: [
    '..KKKKKKKKKKK...',
    '.KddCCCCddddCK..',
    'KdddwwwwddddCCK.',
    'KddddddddddddKK.',
    '.KKKKKddKKddK...',
    '.....KddK.KK....',
    '.....KKKK.......',
  ],
  scatter: [
    '.KKKKKKKKKKKKKK.',
    'KddPPddPPPPPPddK',
    'KddddwwddddddPPK',
    'KddPPPPPPPPPPKK.',
    '.KKKKddKKK......',
    '....KddK........',
    '....KKKK........',
  ],
  rail: [
    '..KKKKKKKKKKKKKK',
    '.KddLLddLLddLLdK',
    'KdddwwLLwwLLwwLK',
    'KddLLddLLddLLddK',
    '.KKKKKKddKKKKKKK',
    '......KddK......',
    '......KKKK......',
  ],
  seeker: [
    '....KKKKKKKKK...',
    '..KKddVVVVddKK..',
    '.KddVVwwwwVVddK.',
    'KdddVVVVVVVVddK.',
    '.KKKKKddddKKKK..',
    '.....KddK.......',
    '.....KKKK.......',
  ],
  tesla: [
    '..........KK.KK.',
    '.KKKKKKKKKBBKBBK',
    'KddBBddBBwwBBBBK',
    'KddddBBddddBBKK.',
    '.KKKKKKddKKBBK..',
    '......KddK.KK...',
    '......KKKK......',
  ],
};

// High-Detail 16x14 Cyber Slime (2 frames)
const HOPPER_1 = [
  '.....KKKKKK.....',
  '...KKllLLllKK...',
  '..KllLLLLLLllK..',
  '.KlLLGGGGGGLLlK.',
  '.KlGwwGGGGwwGlK.',
  'KlGGwKGGGGwKGGlK',
  'KlGGGGGGGGGGGGlK',
  'KlGGllGGGGllGGlK',
  'KGGGGGllllGGGGGK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
];

const HOPPER_2 = [
  '................',
  '....KKKKKKKK....',
  '..KKllLLLLllKK..',
  '.KllLGGGGGGllLK.',
  'KlGGwwGGGGwwGGlK',
  'KlGGwKGGGGwKGGlK',
  'KlGGGGGGGGGGGGlK',
  'KGGGllGGGGllGGGK',
  'KDDDDDDDDDDDDDDK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
];

// High-Detail 16x16 Cyber Eye Drone
const TURRET_GRID = [
  '....KKKKKKKK....',
  '..KKddCCCCddKK..',
  '.KddCCddddCCddK.',
  '.KdCddPPPPddCdK.',
  'KdCdPPwwwwPPdCdK',
  'KCCdPwwrrwwPdCCK',
  'KCCdPwwrrwwPdCCK',
  'KdCdPPwwwwPPdCdK',
  '.KdCddPPPPddCdK.',
  '.KddCCddddCCddK.',
  '..KKddCCCCddKK..',
  '....KKddddKK....',
  '.....KCCCCK.....',
  '......KKKK......',
];

// High-Detail 16x16 Cyber Blade Dasher
const DASHER_GRID = [
  '...KKKKKKKKKK...',
  '..KddOOOOOOddK..',
  '.KdOOddddddOOdK.',
  'KdOdrrrrrrrrdOdK',
  'KdOdrwwrrwwrdOdK',
  'KdOOrrrrrrrrOOdK',
  'KddOOOOOOOOOOddK',
  '.KdOOddddddOOdK.',
  '.KddOOKKKKOOddK.',
  '..KOOOK..KOOOK..',
  '.KOOOK....KOOOK.',
  '.KrrK......KrrK.',
  '.KKKK......KKKK.',
];

// High-Detail 16x18 Holo Warlock
const CASTER_GRID = [
  '.......KK.......',
  '......KvvK......',
  '.....KvVVvK.....',
  '....KvVddVvK....',
  '...KvVdCCdVvK...',
  '..KvVdCwwCdVvK..',
  '.KvVVddCCddVVvK.',
  'KvVVVddddddVVVvK',
  '.KvVVVVVVVVVVvK.',
  '..KvVddVVddVvK..',
  '...KvV.KK.VvK...',
  '....Kvv..vvK....',
  '.....KCCCK......',
  '......KKK.......',
];

// Detailed Arcade Cabinet Prop (for background club atmosphere!)
const ARCADE_PROP = [
  '..KKKKKKKKKKKK..',
  '.KppPPPPPPPPppK.',
  '.KpPCCCCCCCCPpK.',
  '.KpPCccccccCPpK.',
  '.KpPCcwwwwcCPpK.',
  '.KpPCccccccCPpK.',
  '.KpPCCCCCCCCPpK.',
  'KpppPPPPPPPPpppK',
  'KpPPrrPyyPbbPPpK',
  '.KppPPPPPPPPppK.',
  '.KpPPddddddPPpK.',
  '.KpPPdCCCCdPPpK.',
  '.KpPPddddddPPpK.',
  '.KpPPPPPPPPPPpK.',
  '.KKKKKKKKKKKKKK.',
];

// Detailed Vending Machine Prop
const VENDING_PROP = [
  '.KKKKKKKKKKKKKK.',
  'KddCCCCCCCCCCddK',
  'KdCddddddddddCdK',
  'KdCdPPdCCdGGdCdK',
  'KdCdPPdCCdGGdCdK',
  'KdCddddddddddCdK',
  'KdCdYYdPPdCCdCdK',
  'KdCdYYdPPdCCdCdK',
  'KdCddddddddddCdK',
  'KddCCCCCCCCCCddK',
  'KddddKKKKKKddddK',
  'KddddKbbbbKddddK',
  'KddddKKKKKKddddK',
  'KddddddddddddddK',
  '.KKKKKKKKKKKKKK.',
];

const SHOPKEEPER_GRID = [
  '....KKKKKKKK....',
  '..KKmmMMMMmmKK..',
  '.KmmMMMMMMMMmmK.',
  '.KmMMCCCCCCMMmK.',
  '.KmMCwwCCwwCMmK.',
  '.KmMMCCCCCCMMmK.',
  '..KMMMMMMMMMMK..',
  '.KddGGGGGGGGddK.',
  'KdddGGggggGGdddK',
  'KdddGGGGGGGGdddK',
  'KKKKKKKKKKKKKKKK',
];

const CRATE_GRID = [
  'KKKKKKKKKKKKKK',
  'KyyyyyyyyyyyyK',
  'KyddddyyddddyK',
  'KydyddddddydyK',
  'KyddyddddyddyK',
  'KyyddyddydyyK.',
  'KyyyddyyddyyyK',
  'KyyyddyyddyyyK',
  'KyydyddddydyyK',
  'KyddyddddyddyK',
  'KydyddddddydyK',
  'KyddddyyddddyK',
  'KyyyyyyyyyyyyK',
  'KKKKKKKKKKKKKK',
].map((r) => (r.length === 14 ? r : r.padEnd(14, 'K')));

const BARREL_GRID = [
  '..KKKKKKKKKK..',
  '.KrrrrrrrrrrK.',
  'KrddrrrrrrddrK',
  'KrrrrrrrrrrrrK',
  'KrddyyyyyyddrK',
  'KrdyyryyryydrK',
  'KrddyyyyyyddrK',
  'KrrrrrrrrrrrrK',
  'KrddrrrrrrddrK',
  'KrrrrrrrrrrrrK',
  '.KKKKKKKKKKKK.',
];

let cache = null;

export function getSprites() {
  if (cache) return cache;

  const hIdleR = bakePixelSprite(HERO_IDLE, HERO_PAL, 2);
  const hRun1R = bakePixelSprite(HERO_RUN1, HERO_PAL, 2);
  const hRun2R = bakePixelSprite(HERO_RUN2, HERO_PAL, 2);
  const hJumpR = bakePixelSprite(HERO_JUMP, HERO_PAL, 2);

  const wPal = {
    K: '#090614',
    d: '#272047',
    w: '#ffffff',
    C: '#00f5ff',
    P: '#ff2a85',
    L: '#b4ff00',
    V: '#a855f7',
    B: '#38bdf8',
  };

  const weapons = {};
  for (const [id, grid] of Object.entries(WEAPON_GRIDS)) {
    weapons[id] = bakePixelSprite(grid, wPal, 2);
  }

  cache = {
    player: {
      right: { idle: hIdleR, run: [hRun1R, hRun2R], jump: hJumpR },
      left: {
        idle: flipHorizontal(hIdleR),
        run: [flipHorizontal(hRun1R), flipHorizontal(hRun2R)],
        jump: flipHorizontal(hJumpR),
      },
    },
    weapons,
    hopper: [
      bakePixelSprite(HOPPER_1, { K: '#090614', l: '#d9f99d', L: '#b4ff00', G: '#65a30d', D: '#365314', w: '#ffffff' }, 2),
      bakePixelSprite(HOPPER_2, { K: '#090614', l: '#d9f99d', L: '#b4ff00', G: '#65a30d', D: '#365314', w: '#ffffff' }, 2),
    ],
    hopperElite: [
      bakePixelSprite(HOPPER_1, { K: '#090614', l: '#fef08a', L: '#ffd60a', G: '#ca8a04', D: '#713f12', w: '#ff2a85' }, 2),
      bakePixelSprite(HOPPER_2, { K: '#090614', l: '#fef08a', L: '#ffd60a', G: '#ca8a04', D: '#713f12', w: '#ff2a85' }, 2),
    ],
    turret: bakePixelSprite(TURRET_GRID, { K: '#090614', d: '#1e1b4b', C: '#00f5ff', P: '#ff2a85', r: '#ff0055', w: '#ffffff' }, 2),
    turretElite: bakePixelSprite(TURRET_GRID, { K: '#090614', d: '#3b0764', C: '#ffd60a', P: '#ff2a85', r: '#ffffff', w: '#fef08a' }, 2),
    dasher: bakePixelSprite(DASHER_GRID, { K: '#090614', d: '#271438', O: '#ff7b00', r: '#ff2a85', w: '#ffffff' }, 2),
    dasherElite: bakePixelSprite(DASHER_GRID, { K: '#090614', d: '#3b0764', O: '#ffd60a', r: '#ff2a85', w: '#ffffff' }, 2),
    caster: bakePixelSprite(CASTER_GRID, { K: '#090614', d: '#1e113a', v: '#e9d5ff', V: '#a855f7', C: '#00f5ff', w: '#ffffff' }, 2),
    casterElite: bakePixelSprite(CASTER_GRID, { K: '#090614', d: '#2e1065', v: '#fef08a', V: '#ff2a85', C: '#ffd60a', w: '#ffffff' }, 2),
    shopkeeper: bakePixelSprite(SHOPKEEPER_GRID, { K: '#090614', m: '#c084fc', M: '#4c1d95', C: '#00f5ff', w: '#ffffff', d: '#1e1b4b', G: '#ffd60a', g: '#fef08a' }, 3),
    crate: bakePixelSprite(CRATE_GRID, { K: '#090614', y: '#ffd60a', d: '#261844' }, 2),
    barrel: bakePixelSprite(BARREL_GRID, { K: '#090614', r: '#ff2a55', d: '#3b0c22', y: '#ffd60a' }, 2),
    arcade: bakePixelSprite(ARCADE_PROP, { K: '#0c081a', p: '#31235c', P: '#1d143b', C: '#00f5ff', c: '#0891b2', w: '#e0faff', r: '#ff2a85', y: '#ffd60a', b: '#a855f7', d: '#110c24' }, 4),
    vending: bakePixelSprite(VENDING_PROP, { K: '#0c081a', d: '#1c1538', C: '#ff2a85', P: '#00f5ff', G: '#b4ff00', Y: '#ffd60a', b: '#090614' }, 4),
  };

  return cache;
}
