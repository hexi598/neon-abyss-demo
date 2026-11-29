import {
  WALL,
  ROOM_TYPES,
  FLOOR_THEMES,
  DIRS,
} from './constants.js';
import { pickRandomRelic, WEAPONS } from './items.js';

function keyOf(gx, gy) {
  return `${gx},${gy}`;
}

function getRoomDimensions(type) {
  if (type === ROOM_TYPES.COMBAT || type === ROOM_TYPES.CHALLENGE) {
    return { width: 2160, height: 980 };
  }
  if (type === ROOM_TYPES.BOSS) {
    return { width: 1920, height: 940 };
  }
  // START, TREASURE, SHOP, EVENT: comfortably spacious
  return { width: 1480, height: 820 };
}

function buildArchitectureForRoom(type, doors, W, H) {
  const platforms = [];
  const movingPlatforms = [];
  const jumpPads = [];
  const solids = [];
  const lasers = [];
  const bgProps = [];

  const left = WALL;
  const right = W - WALL;
  const bottom = H - WALL;
  const midX = W / 2;

  if (type === ROOM_TYPES.START) {
    platforms.push(
      { x: 200, y: bottom - 140, w: 280, h: 16 },
      { x: W - 480, y: bottom - 140, w: 280, h: 16 },
      { x: midX - 150, y: bottom - 270, w: 300, h: 16 }
    );
    jumpPads.push({ x: 355, y: bottom - 12, w: 56, h: 12, power: -880, flash: 0 });
    bgProps.push(
      { kind: 'arcade', x: 240, y: bottom - 60 },
      { kind: 'vending', x: W - 320, y: bottom - 60 }
    );
  } else if (type === ROOM_TYPES.TREASURE) {
    platforms.push(
      { x: midX - 220, y: bottom - 145, w: 440, h: 16 },
      { x: 180, y: bottom - 285, w: 240, h: 16 },
      { x: W - 420, y: bottom - 285, w: 240, h: 16 }
    );
    jumpPads.push(
      { x: 260, y: bottom - 12, w: 56, h: 12, power: -880, flash: 0 },
      { x: W - 316, y: bottom - 12, w: 56, h: 12, power: -880, flash: 0 }
    );
  } else if (type === ROOM_TYPES.SHOP) {
    platforms.push(
      { x: 220, y: bottom - 155, w: W - 440, h: 16 },
      { x: midX - 190, y: bottom - 315, w: 380, h: 16 }
    );
    bgProps.push(
      { kind: 'vending', x: 140, y: bottom - 60 },
      { kind: 'arcade', x: W - 210, y: bottom - 60 }
    );
  } else if (type === ROOM_TYPES.EVENT) {
    platforms.push(
      { x: midX - 240, y: bottom - 150, w: 480, h: 16 },
      { x: 190, y: bottom - 280, w: 230, h: 16 },
      { x: W - 420, y: bottom - 280, w: 230, h: 16 }
    );
    bgProps.push(
      { kind: 'arcade', x: 240, y: bottom - 60 },
      { kind: 'arcade', x: W - 310, y: bottom - 60 }
    );
  } else if (type === ROOM_TYPES.CHALLENGE) {
    // Expansive 2160x980 Arena!
    platforms.push(
      { x: 210, y: bottom - 150, w: 320, h: 16 },
      { x: W - 530, y: bottom - 150, w: 320, h: 16 },
      { x: midX - 240, y: bottom - 290, w: 480, h: 16 },
      { x: 300, y: bottom - 430, w: 280, h: 16 },
      { x: W - 580, y: bottom - 430, w: 280, h: 16 }
    );
    jumpPads.push(
      { x: 140, y: bottom - 12, w: 58, h: 12, power: -920, flash: 0 },
      { x: W - 198, y: bottom - 12, w: 58, h: 12, power: -920, flash: 0 }
    );
    movingPlatforms.push(
      { x: midX - 380, y: bottom - 165, w: 170, h: 16, baseX: midX - 380, baseY: bottom - 165, ampX: 160, ampY: 0, speed: 1.45, phase: 0, vx: 0, vy: 0 },
      { x: midX + 210, y: bottom - 165, w: 170, h: 16, baseX: midX + 210, baseY: bottom - 165, ampX: 160, ampY: 0, speed: 1.45, phase: Math.PI, vx: 0, vy: 0 }
    );
    solids.push(
      { x: 640, y: bottom - 92, w: 50, h: 92 },
      { x: W - 690, y: bottom - 92, w: 50, h: 92 }
    );
  } else if (type === ROOM_TYPES.BOSS) {
    platforms.push(
      { x: 220, y: bottom - 145, w: 300, h: 16 },
      { x: W - 520, y: bottom - 145, w: 300, h: 16 },
      { x: midX - 210, y: bottom - 275, w: 420, h: 16 },
      { x: 320, y: bottom - 420, w: 260, h: 16 },
      { x: W - 580, y: bottom - 420, w: 260, h: 16 }
    );
    jumpPads.push(
      { x: 145, y: bottom - 12, w: 58, h: 12, power: -920, flash: 0 },
      { x: W - 203, y: bottom - 12, w: 58, h: 12, power: -920, flash: 0 }
    );
  } else {
    // 6 Large Multi-Screen Combat Arenas (2160x980)
    const variant = Math.floor(Math.random() * 6);
    if (variant === 0) {
      // Multi-Story Neon Mall
      platforms.push(
        { x: 200, y: bottom - 150, w: 340, h: 16 },
        { x: midX - 210, y: bottom - 150, w: 420, h: 16 },
        { x: W - 540, y: bottom - 150, w: 340, h: 16 },
        { x: 420, y: bottom - 310, w: 380, h: 16 },
        { x: W - 800, y: bottom - 310, w: 380, h: 16 },
        { x: midX - 240, y: bottom - 470, w: 480, h: 16 }
      );
      jumpPads.push(
        { x: 610, y: bottom - 12, w: 58, h: 12, power: -920, flash: 0 },
        { x: W - 668, y: bottom - 12, w: 58, h: 12, power: -920, flash: 0 }
      );
      bgProps.push(
        { kind: 'arcade', x: 310, y: bottom - 60 },
        { kind: 'vending', x: W - 380, y: bottom - 60 }
      );
    } else if (variant === 1) {
      // Moving Sky-Bridges & Sniper Towers
      platforms.push(
        { x: 180, y: bottom - 165, w: 280, h: 16 },
        { x: W - 460, y: bottom - 165, w: 280, h: 16 },
        { x: 260, y: bottom - 390, w: 260, h: 16 },
        { x: W - 520, y: bottom - 390, w: 260, h: 16 },
        { x: midX - 220, y: bottom - 480, w: 440, h: 16 }
      );
      movingPlatforms.push(
        { x: midX - 360, y: bottom - 240, w: 180, h: 16, baseX: midX - 360, baseY: bottom - 240, ampX: 190, ampY: 0, speed: 1.5, phase: 0, vx: 0, vy: 0 },
        { x: midX + 180, y: bottom - 240, w: 180, h: 16, baseX: midX + 180, baseY: bottom - 240, ampX: 190, ampY: 0, speed: 1.5, phase: Math.PI, vx: 0, vy: 0 },
        { x: midX - 90, y: bottom - 350, w: 180, h: 16, baseX: midX - 90, baseY: bottom - 350, ampX: 0, ampY: 90, speed: 1.4, phase: 0.7, vx: 0, vy: 0 }
      );
      bgProps.push({ kind: 'vending', x: 240, y: bottom - 60 });
    } else if (variant === 2) {
      // Tactical Cover Bunker Complex
      platforms.push(
        { x: 260, y: bottom - 170, w: 360, h: 16 },
        { x: W - 620, y: bottom - 170, w: 360, h: 16 },
        { x: midX - 260, y: bottom - 320, w: 520, h: 16 },
        { x: 400, y: bottom - 460, w: 300, h: 16 },
        { x: W - 700, y: bottom - 460, w: 300, h: 16 }
      );
      solids.push(
        { x: 520, y: bottom - 96, w: 52, h: 96 },
        { x: W - 572, y: bottom - 96, w: 52, h: 96 },
        { x: midX - 240, y: bottom - 320 - 76, w: 46, h: 76 },
        { x: midX + 194, y: bottom - 320 - 76, w: 46, h: 76 }
      );
      jumpPads.push(
        { x: 760, y: bottom - 12, w: 58, h: 12, power: -910, flash: 0 },
        { x: W - 818, y: bottom - 12, w: 58, h: 12, power: -910, flash: 0 }
      );
    } else if (variant === 3) {
      // Safe-Spaced Pulse Laser Foundry
      platforms.push(
        { x: 200, y: bottom - 150, w: 320, h: 16 },
        { x: 640, y: bottom - 230, w: 320, h: 16 },
        { x: W - 960, y: bottom - 230, w: 320, h: 16 },
        { x: W - 520, y: bottom - 150, w: 320, h: 16 },
        { x: midX - 240, y: bottom - 400, w: 480, h: 16 }
      );
      // Placed far from left/right/down doorways & center teleport spot!
      lasers.push(
        { x: 520, y: bottom - 14, w: 200, h: 14, period: 3.6, phase: 0 },
        { x: W - 720, y: bottom - 14, w: 200, h: 14, period: 3.6, phase: 1.8 }
      );
      bgProps.push({ kind: 'arcade', x: 260, y: bottom - 60 });
    } else if (variant === 4) {
      // Twin Vertical Lift Hangar
      platforms.push(
        { x: midX - 320, y: bottom - 155, w: 640, h: 16 },
        { x: midX - 380, y: bottom - 365, w: 760, h: 16 },
        { x: midX - 200, y: bottom - 535, w: 400, h: 16 }
      );
      movingPlatforms.push(
        { x: 260, y: bottom - 290, w: 180, h: 16, baseX: 260, baseY: bottom - 290, ampX: 0, ampY: 165, speed: 1.5, phase: 0, vx: 0, vy: 0 },
        { x: W - 440, y: bottom - 290, w: 180, h: 16, baseX: W - 440, baseY: bottom - 290, ampX: 0, ampY: 165, speed: 1.5, phase: Math.PI, vx: 0, vy: 0 }
      );
      solids.push(
        { x: midX - 250, y: bottom - 90, w: 48, h: 90 },
        { x: midX + 202, y: bottom - 90, w: 48, h: 90 }
      );
    } else {
      // Neon Club Balconies & Side Shafts
      platforms.push(
        { x: 180, y: bottom - 150, w: 380, h: 16 },
        { x: W - 560, y: bottom - 150, w: 380, h: 16 },
        { x: midX - 260, y: bottom - 280, w: 520, h: 16 },
        { x: 260, y: bottom - 420, w: 320, h: 16 },
        { x: W - 580, y: bottom - 420, w: 320, h: 16 }
      );
      jumpPads.push(
        { x: 640, y: bottom - 12, w: 56, h: 12, power: -900, flash: 0 },
        { x: W - 696, y: bottom - 12, w: 56, h: 12, power: -900, flash: 0 }
      );
      bgProps.push(
        { kind: 'arcade', x: 250, y: bottom - 60 },
        { kind: 'vending', x: W - 330, y: bottom - 60 }
      );
    }
  }

  // GUARANTEE: Never place a Jump Pad above/near a bottom doorway!
  if (doors.down) {
    for (let i = jumpPads.length - 1; i >= 0; i--) {
      const padCenter = jumpPads[i].x + jumpPads[i].w / 2;
      if (Math.abs(padCenter - midX) < 165) {
        jumpPads.splice(i, 1);
      }
    }
  }

  // GUARANTEE: Lasers never sit near doorways (left, right, down) or center landing
  for (let i = lasers.length - 1; i >= 0; i--) {
    const l = lasers[i];
    const lcx = l.x + l.w / 2;
    const nearLeft = l.x < left + 220;
    const nearRight = l.x + l.w > right - 220;
    const nearDownCenter = Math.abs(lcx - midX) < 180;
    if (nearLeft || nearRight || nearDownCenter) {
      lasers.splice(i, 1);
    }
  }

  // GUARANTEE: Smooth stair-stepping platforms up to the top doorway if present
  if (doors.up) {
    const steps = [bottom - 170, bottom - 340, bottom - 510, WALL + 210];
    for (const sy of steps) {
      if (sy <= WALL + 110 || sy >= bottom - 90) continue;
      const hasStep = platforms.some(
        (p) => Math.abs(p.y - sy) < 95 && p.x <= midX + 90 && p.x + p.w >= midX - 90
      );
      if (!hasStep) {
        platforms.push({ x: midX - 120, y: sy, w: 240, h: 16 });
      }
    }
  }

  return { platforms, movingPlatforms, jumpPads, solids, lasers, bgProps };
}

function buildPropsForRoom(type, W, H) {
  if (
    type === ROOM_TYPES.BOSS ||
    type === ROOM_TYPES.SHOP ||
    type === ROOM_TYPES.EVENT ||
    type === ROOM_TYPES.CHALLENGE
  ) {
    return [];
  }
  const bottom = H - WALL;
  const crates = [];
  const count = type === ROOM_TYPES.START ? 2 : 5 + Math.floor(Math.random() * 3);
  const spots = [
    { x: 240, y: bottom - 36 },
    { x: 290, y: bottom - 36 },
    { x: W * 0.32, y: bottom - 36 },
    { x: W * 0.44, y: bottom - 36 },
    { x: W * 0.56, y: bottom - 36 },
    { x: W * 0.68, y: bottom - 36 },
    { x: W - 320, y: bottom - 36 },
    { x: W - 260, y: bottom - 36 },
  ];
  for (let i = 0; i < count && spots.length > 0; i++) {
    const idx = Math.floor(Math.random() * spots.length);
    const s = spots.splice(idx, 1)[0];
    const isBarrel = type === ROOM_TYPES.COMBAT && i < 2;
    crates.push({
      x: Math.round(s.x),
      y: s.y,
      w: 36,
      h: 36,
      hp: isBarrel ? 18 : 24,
      maxHp: isBarrel ? 18 : 24,
      kind: isBarrel ? 'barrel' : 'crate',
      flash: 0,
    });
  }
  return crates;
}

function buildEnemySpawns(floor, isEliteRoom, W, H) {
  // Large arenas have richer, denser enemy squads (6–10 enemies + optional Wave 2!)
  const wave1Count = 5 + Math.min(4, floor) + Math.floor(Math.random() * 2);
  const pool = ['hopper', 'turret', 'dasher', 'caster', 'shield_knight', 'sniper'];
  const wave1 = [];
  for (let i = 0; i < wave1Count; i++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    const x = WALL + 240 + Math.random() * (W - WALL * 2 - 480);
    const y =
      type === 'turret' || type === 'caster' || type === 'sniper'
        ? WALL + 140 + Math.random() * 280
        : H - WALL - 260 - Math.random() * 180;
    wave1.push({ type, x, y, elite: isEliteRoom && i === 0 });
  }

  // Reinforcement Wave 2 for Elite rooms & Floor 2+ combat rooms!
  const wave2 = [];
  if (isEliteRoom || floor >= 2 || Math.random() < 0.45) {
    const w2Count = 3 + Math.min(3, floor);
    for (let i = 0; i < w2Count; i++) {
      const type = pool[Math.floor(Math.random() * pool.length)];
      const x = WALL + 260 + Math.random() * (W - WALL * 2 - 520);
      const y =
        type === 'turret' || type === 'caster' || type === 'sniper'
          ? WALL + 150 + Math.random() * 260
          : H - WALL - 280;
      wave2.push({ type, x, y, elite: isEliteRoom && i === 0 });
    }
  }

  return { wave1, wave2 };
}

function buildAmbientSparks(W, H) {
  const sparks = [];
  for (let i = 0; i < 42; i++) {
    sparks.push({
      x: WALL + Math.random() * (W - WALL * 2),
      y: WALL + Math.random() * (H - WALL * 2),
      vy: -(8 + Math.random() * 18),
      size: 1.5 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return sparks;
}

function createEventConfig(W, H) {
  const bottom = H - WALL;
  const kinds = ['blood_altar', 'gacha', 'vault_hack'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  if (kind === 'blood_altar') {
    return {
      kind,
      x: W / 2,
      y: bottom - 150 - 48,
      title: '血祭超频祭坛',
      subtitle: '献祭 1 点红心 → 开启免费高阶 3 选 1 改造终端（按 E）',
      usesLeft: 1,
    };
  }
  if (kind === 'gacha') {
    return {
      kind,
      x: W / 2,
      y: bottom - 150 - 48,
      title: '霓虹脉冲扭蛋机',
      subtitle: '每次 $6 随机掉落遗物/武器/宠物蛋/护盾（按 E 抽奖）',
      usesLeft: 4,
      cost: 6,
    };
  }
  return {
    kind: 'vault_hack',
    x: W / 2,
    y: bottom - 150 - 48,
    title: '加密赛博保险箱',
    subtitle: '按 E 骇入：必定掉脉冲核心，有几率触发 3 选 1 终端或安保警报！',
    usesLeft: 1,
  };
}

export function generateFloor(floorNum, ownedRelics = []) {
  const theme = FLOOR_THEMES[(floorNum - 1) % FLOOR_THEMES.length];
  const targetRooms = Math.min(12, 9 + floorNum);
  const coords = new Map();
  coords.set(keyOf(0, 0), { gx: 0, gy: 0, type: ROOM_TYPES.START, dist: 0 });

  const list = [coords.get(keyOf(0, 0))];
  const dirKeys = Object.keys(DIRS);

  let guard = 0;
  while (list.length < targetRooms && guard < 450) {
    guard++;
    const base = list[Math.floor(Math.random() * list.length)];
    const dKey = dirKeys[Math.floor(Math.random() * dirKeys.length)];
    const d = DIRS[dKey];
    const nx = base.gx + d.dx;
    const ny = base.gy + d.dy;
    const k = keyOf(nx, ny);
    if (coords.has(k)) continue;
    if (Math.abs(nx) > 3 || Math.abs(ny) > 2) continue;

    let neighbors = 0;
    for (const dk of dirKeys) {
      if (coords.has(keyOf(nx + DIRS[dk].dx, ny + DIRS[dk].dy))) neighbors++;
    }
    if (neighbors > 1 && Math.random() < 0.72) continue;

    const node = { gx: nx, gy: ny, type: ROOM_TYPES.COMBAT, dist: base.dist + 1 };
    coords.set(k, node);
    list.push(node);
  }

  const nonStart = list.filter((n) => !(n.gx === 0 && n.gy === 0));
  nonStart.sort((a, b) => b.dist - a.dist);
  const bossNode = nonStart[0];
  bossNode.type = ROOM_TYPES.BOSS;

  const candidates = nonStart.filter((n) => n !== bossNode);
  const countNeighbors = (n) =>
    dirKeys.reduce((acc, dk) => acc + (coords.has(keyOf(n.gx + DIRS[dk].dx, n.gy + DIRS[dk].dy)) ? 1 : 0), 0);
  candidates.sort((a, b) => countNeighbors(a) - countNeighbors(b));

  if (candidates[0]) candidates[0].type = ROOM_TYPES.TREASURE;
  if (candidates[1]) candidates[1].type = ROOM_TYPES.SHOP;
  if (candidates[2]) candidates[2].type = ROOM_TYPES.EVENT;
  if (candidates[3]) candidates[3].type = ROOM_TYPES.CHALLENGE;

  const combatNodes = list.filter((n) => n.type === ROOM_TYPES.COMBAT);
  const eliteSet = new Set();
  combatNodes.forEach((n, idx) => {
    if (idx === combatNodes.length - 1 || (floorNum >= 2 && idx === 0)) {
      eliteSet.add(keyOf(n.gx, n.gy));
    }
  });

  const rooms = new Map();
  const usedRelics = [...ownedRelics];

  for (const node of list) {
    const id = keyOf(node.gx, node.gy);
    const doors = {};
    for (const dk of dirKeys) {
      const nk = keyOf(node.gx + DIRS[dk].dx, node.gy + DIRS[dk].dy);
      if (coords.has(nk)) {
        doors[dk] = nk;
      }
    }

    const isSafe =
      node.type === ROOM_TYPES.START ||
      node.type === ROOM_TYPES.TREASURE ||
      node.type === ROOM_TYPES.SHOP ||
      node.type === ROOM_TYPES.EVENT ||
      node.type === ROOM_TYPES.CHALLENGE;

    const isEliteRoom = eliteSet.has(id);
    const { width, height } = getRoomDimensions(node.type);
    const bottom = height - WALL;
    const arch = buildArchitectureForRoom(node.type, doors, width, height);
    const spawns = node.type === ROOM_TYPES.COMBAT ? buildEnemySpawns(floorNum, isEliteRoom, width, height) : { wave1: [], wave2: [] };

    const room = {
      id,
      gx: node.gx,
      gy: node.gy,
      width,
      height,
      left: WALL,
      right: width - WALL,
      top: WALL,
      bottom,
      type: node.type,
      isEliteRoom,
      doors,
      visited: node.type === ROOM_TYPES.START,
      cleared: isSafe,
      locked: false,
      platforms: arch.platforms,
      movingPlatforms: arch.movingPlatforms,
      jumpPads: arch.jumpPads,
      solids: arch.solids,
      lasers: arch.lasers,
      bgProps: arch.bgProps,
      crates: buildPropsForRoom(node.type, width, height),
      enemySpawns: spawns.wave1,
      wave2Spawns: spawns.wave2,
      wave2Triggered: false,
      enemies: [],
      pickups: [],
      droppedWeapons: [],
      terminals: [],
      shopItems: [],
      eventNode: node.type === ROOM_TYPES.EVENT ? createEventConfig(width, height) : null,
      trialPillar:
        node.type === ROOM_TYPES.CHALLENGE
          ? { x: width / 2, y: bottom - 48, state: 'idle', wave: 0 }
          : null,
      portal: null,
      neonSign: pickNeonSign(node.type, floorNum, isEliteRoom),
      sparks: buildAmbientSparks(width, height),
    };

    if (node.type === ROOM_TYPES.START) {
      room.pickups.push({
        x: width / 2 + 240,
        y: bottom - 26,
        vx: 0,
        vy: 0,
        type: 'egg',
        bob: Math.random() * 6,
      });
      if (floorNum === 1) {
        room.terminals.push({
          x: 340,
          y: bottom - 140 - 44,
          label: '起始改造终端 [3选1]',
          used: false,
          rerolls: 1,
        });
      }
    }

    if (node.type === ROOM_TYPES.TREASURE) {
      room.terminals.push({
        x: width / 2,
        y: bottom - 145 - 44,
        label: '高能脉冲改造终端 [3选1]',
        used: false,
        rerolls: 1,
      });
    }

    if (node.type === ROOM_TYPES.SHOP) {
      const shopRelic = pickRandomRelic(usedRelics);
      usedRelics.push(shopRelic.id);
      const shopWeapon = WEAPONS[1 + Math.floor(Math.random() * (WEAPONS.length - 1))];
      const baseY = bottom - 155 - 34;
      const startX = width / 2 - 360;
      room.shopItems = [
        { x: startX, y: baseY, kind: 'heart', name: '红心补给', desc: '恢复 2 点红心', price: 6, bought: false },
        { x: startX + 180, y: baseY, kind: 'shield', name: '全息护盾', desc: '获得 +2 护盾', price: 8, bought: false },
        { x: startX + 360, y: baseY, kind: 'egg', name: '神秘宠物蛋', desc: '清房孵化战斗宠物', price: 10, bought: false },
        { x: startX + 540, y: baseY, kind: 'relic', item: shopRelic, name: shopRelic.name, desc: shopRelic.desc, price: 16, bought: false },
        { x: startX + 720, y: baseY, kind: 'weapon', item: shopWeapon, name: shopWeapon.name, desc: shopWeapon.desc, price: 14, bought: false },
      ];
    }

    rooms.set(room.id, room);
  }

  return {
    floorNum,
    theme,
    rooms,
    startId: keyOf(0, 0),
  };
}

function pickNeonSign(type, floor, isElite) {
  if (type === ROOM_TYPES.START) return `SECTOR 0${floor} // SUBWAY`;
  if (type === ROOM_TYPES.TREASURE) return 'PULSE TERMINAL';
  if (type === ROOM_TYPES.SHOP) return 'NIGHT MARKET';
  if (type === ROOM_TYPES.EVENT) return 'NEON ENCOUNTER';
  if (type === ROOM_TYPES.CHALLENGE) return 'CYBER ARENA';
  if (type === ROOM_TYPES.BOSS) return 'OVERLORD CORE';
  if (isElite) return 'WARNING // ELITE';
  const signs = ['PULSE CLUB', 'BYTE BAR', 'SYNTH ARCADE', 'STATIC LAB', 'NEON ALLEY'];
  return signs[Math.floor(Math.random() * signs.length)];
}
