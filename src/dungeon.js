import {
  CANVAS_W,
  ROOM_LEFT,
  ROOM_RIGHT,
  ROOM_TOP,
  ROOM_BOTTOM,
  ROOM_TYPES,
  FLOOR_THEMES,
  DIRS,
} from './constants.js';
import { pickRandomRelic, WEAPONS } from './items.js';

function keyOf(gx, gy) {
  return `${gx},${gy}`;
}

function buildArchitectureForRoom(type, doors) {
  const platforms = [];
  const movingPlatforms = [];
  const jumpPads = [];
  const solids = [];
  const lasers = [];
  const bgProps = [];
  const midX = CANVAS_W / 2;

  if (type === ROOM_TYPES.START) {
    platforms.push(
      { x: 210, y: 540, w: 240, h: 16 },
      { x: 830, y: 540, w: 240, h: 16 },
      { x: 510, y: 410, w: 260, h: 16 }
    );
    jumpPads.push({ x: 355, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -840, flash: 0 });
    bgProps.push(
      { kind: 'arcade', x: 270, y: ROOM_BOTTOM - 60 },
      { kind: 'vending', x: 960, y: ROOM_BOTTOM - 60 }
    );
  } else if (type === ROOM_TYPES.TREASURE) {
    platforms.push(
      { x: 440, y: 530, w: 400, h: 16 },
      { x: 170, y: 400, w: 200, h: 16 },
      { x: 910, y: 400, w: 200, h: 16 }
    );
    jumpPads.push(
      { x: 250, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -840, flash: 0 },
      { x: 975, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -840, flash: 0 }
    );
  } else if (type === ROOM_TYPES.SHOP) {
    platforms.push(
      { x: 240, y: 515, w: 800, h: 16 },
      { x: 470, y: 365, w: 340, h: 16 }
    );
    bgProps.push(
      { kind: 'vending', x: 150, y: ROOM_BOTTOM - 60 },
      { kind: 'arcade', x: 1065, y: ROOM_BOTTOM - 60 }
    );
  } else if (type === ROOM_TYPES.EVENT) {
    platforms.push(
      { x: 420, y: 525, w: 440, h: 16 },
      { x: 180, y: 410, w: 200, h: 16 },
      { x: 900, y: 410, w: 200, h: 16 }
    );
    bgProps.push(
      { kind: 'arcade', x: 220, y: ROOM_BOTTOM - 60 },
      { kind: 'arcade', x: 990, y: ROOM_BOTTOM - 60 }
    );
  } else if (type === ROOM_TYPES.CHALLENGE) {
    platforms.push(
      { x: 190, y: 530, w: 210, h: 16 },
      { x: 880, y: 530, w: 210, h: 16 },
      { x: 490, y: 385, w: 300, h: 16 }
    );
    jumpPads.push(
      { x: 115, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -860, flash: 0 },
      { x: 1110, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -860, flash: 0 }
    );
    movingPlatforms.push({
      x: 560,
      y: 520,
      w: 160,
      h: 16,
      baseX: 640,
      baseY: 520,
      ampX: 160,
      ampY: 0,
      speed: 1.5,
      phase: 0,
      vx: 0,
      vy: 0,
    });
  } else if (type === ROOM_TYPES.BOSS) {
    platforms.push(
      { x: 170, y: 545, w: 220, h: 16 },
      { x: 890, y: 545, w: 220, h: 16 },
      { x: 500, y: 440, w: 280, h: 16 },
      { x: 230, y: 315, w: 190, h: 16 },
      { x: 860, y: 315, w: 190, h: 16 }
    );
    jumpPads.push(
      { x: 100, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -880, flash: 0 },
      { x: 1126, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -880, flash: 0 }
    );
  } else {
    // 6 Varied Combat Room Templates with Gimmicks!
    const variant = Math.floor(Math.random() * 6);
    if (variant === 0) {
      // Jump-Pad Vertical Shaft
      platforms.push(
        { x: 170, y: 520, w: 220, h: 16 },
        { x: 890, y: 520, w: 220, h: 16 },
        { x: 470, y: 400, w: 340, h: 16 },
        { x: 200, y: 270, w: 220, h: 16 },
        { x: 860, y: 270, w: 220, h: 16 }
      );
      jumpPads.push(
        { x: 410, y: ROOM_BOTTOM - 12, w: 56, h: 12, power: -880, flash: 0 },
        { x: 814, y: ROOM_BOTTOM - 12, w: 56, h: 12, power: -880, flash: 0 }
      );
      bgProps.push({ kind: 'arcade', x: 610, y: ROOM_BOTTOM - 60 });
    } else if (variant === 1) {
      // Moving Cyber Bridges
      platforms.push(
        { x: 150, y: 520, w: 210, h: 16 },
        { x: 920, y: 520, w: 210, h: 16 },
        { x: 480, y: 295, w: 320, h: 16 }
      );
      movingPlatforms.push(
        { x: 560, y: 455, w: 170, h: 16, baseX: 555, baseY: 455, ampX: 180, ampY: 0, speed: 1.65, phase: 0, vx: 0, vy: 0 },
        { x: 560, y: 560, w: 150, h: 16, baseX: 565, baseY: 560, ampX: 160, ampY: 0, speed: 1.35, phase: Math.PI, vx: 0, vy: 0 }
      );
      bgProps.push({ kind: 'vending', x: 210, y: ROOM_BOTTOM - 60 });
    } else if (variant === 2) {
      // Bunker Cover Fortress (Solid Cover Blocks!)
      platforms.push(
        { x: 220, y: 510, w: 240, h: 16 },
        { x: 820, y: 510, w: 240, h: 16 },
        { x: 480, y: 375, w: 320, h: 16 }
      );
      solids.push(
        { x: 350, y: ROOM_BOTTOM - 86, w: 46, h: 86 },
        { x: 884, y: ROOM_BOTTOM - 86, w: 46, h: 86 },
        { x: 617, y: 375 - 70, w: 46, h: 70 }
      );
      jumpPads.push({ x: 613, y: ROOM_BOTTOM - 12, w: 54, h: 12, power: -850, flash: 0 });
    } else if (variant === 3) {
      // Pulse Laser Corridor
      platforms.push(
        { x: 180, y: 535, w: 240, h: 16 },
        { x: 510, y: 455, w: 260, h: 16 },
        { x: 860, y: 535, w: 240, h: 16 },
        { x: 320, y: 320, w: 210, h: 16 },
        { x: 750, y: 320, w: 210, h: 16 }
      );
      lasers.push(
        { x: 380, y: ROOM_BOTTOM - 14, w: 180, h: 14, period: 3.4, phase: 0 },
        { x: 720, y: ROOM_BOTTOM - 14, w: 180, h: 14, period: 3.4, phase: 1.7 }
      );
      bgProps.push({ kind: 'arcade', x: 180, y: ROOM_BOTTOM - 60 });
    } else if (variant === 4) {
      // Twin-Elevator Arena (Vertical Moving Lifts!)
      platforms.push(
        { x: 460, y: 545, w: 360, h: 16 },
        { x: 430, y: 335, w: 420, h: 16 }
      );
      movingPlatforms.push(
        { x: 200, y: 440, w: 150, h: 16, baseX: 200, baseY: 440, ampX: 0, ampY: 115, speed: 1.6, phase: 0, vx: 0, vy: 0 },
        { x: 930, y: 440, w: 150, h: 16, baseX: 930, baseY: 440, ampX: 0, ampY: 115, speed: 1.6, phase: Math.PI, vx: 0, vy: 0 }
      );
      solids.push({ x: 616, y: ROOM_BOTTOM - 80, w: 48, h: 80 });
      bgProps.push({ kind: 'vending', x: 1040, y: ROOM_BOTTOM - 60 });
    } else {
      // Multi-Tier Neon Club
      platforms.push(
        { x: 170, y: 550, w: 260, h: 16 },
        { x: 850, y: 550, w: 260, h: 16 },
        { x: 460, y: 445, w: 360, h: 16 },
        { x: 240, y: 325, w: 210, h: 16 },
        { x: 830, y: 325, w: 210, h: 16 }
      );
      jumpPads.push({ x: 613, y: 445 - 12, w: 54, h: 12, power: -760, flash: 0 });
      bgProps.push(
        { kind: 'arcade', x: 240, y: ROOM_BOTTOM - 60 },
        { kind: 'vending', x: 960, y: ROOM_BOTTOM - 60 }
      );
    }
  }

  // Ensure top doorway is always reachable
  if (doors.up) {
    const hasHighCenter = platforms.some(
      (p) => p.y <= 310 && p.x <= midX && p.x + p.w >= midX
    );
    if (!hasHighCenter) {
      platforms.push({ x: midX - 105, y: 265, w: 210, h: 16 });
    }
    const hasMidStep = platforms.some(
      (p) => p.y > 310 && p.y <= 460 && p.x <= midX + 130 && p.x + p.w >= midX - 130
    );
    if (!hasMidStep) {
      platforms.push({ x: midX - 110, y: 410, w: 220, h: 16 });
    }
  }

  return { platforms, movingPlatforms, jumpPads, solids, lasers, bgProps };
}

function buildPropsForRoom(type) {
  if (
    type === ROOM_TYPES.BOSS ||
    type === ROOM_TYPES.SHOP ||
    type === ROOM_TYPES.EVENT ||
    type === ROOM_TYPES.CHALLENGE
  ) {
    return [];
  }
  const crates = [];
  const count = type === ROOM_TYPES.START ? 2 : 3 + Math.floor(Math.random() * 2);
  const spots = [
    { x: 160, y: ROOM_BOTTOM - 36 },
    { x: 210, y: ROOM_BOTTOM - 36 },
    { x: 1045, y: ROOM_BOTTOM - 36 },
    { x: 1095, y: ROOM_BOTTOM - 36 },
    { x: 455, y: ROOM_BOTTOM - 36 },
    { x: 785, y: ROOM_BOTTOM - 36 },
  ];
  for (let i = 0; i < count && spots.length > 0; i++) {
    const idx = Math.floor(Math.random() * spots.length);
    const s = spots.splice(idx, 1)[0];
    const isBarrel = type === ROOM_TYPES.COMBAT && i === 0;
    crates.push({
      x: s.x,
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

function buildEnemySpawns(floor, isEliteRoom) {
  const count = 3 + Math.min(4, floor) + Math.floor(Math.random() * 2);
  const pool = ['hopper', 'turret', 'dasher', 'caster'];
  const spawns = [];
  for (let i = 0; i < count; i++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    const x = ROOM_LEFT + 140 + Math.random() * (ROOM_RIGHT - ROOM_LEFT - 280);
    const y =
      type === 'turret' || type === 'caster'
        ? ROOM_TOP + 100 + Math.random() * 220
        : ROOM_TOP + 180 + Math.random() * 280;
    spawns.push({ type, x, y, elite: isEliteRoom && i === 0 });
  }
  return spawns;
}

function buildAmbientSparks() {
  const sparks = [];
  for (let i = 0; i < 28; i++) {
    sparks.push({
      x: ROOM_LEFT + Math.random() * (ROOM_RIGHT - ROOM_LEFT),
      y: ROOM_TOP + Math.random() * (ROOM_BOTTOM - ROOM_TOP),
      vy: -(8 + Math.random() * 18),
      size: 1.5 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return sparks;
}

function createEventConfig() {
  const kinds = ['blood_altar', 'gacha', 'vault_hack'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  if (kind === 'blood_altar') {
    return {
      kind,
      x: CANVAS_W / 2,
      y: 525 - 48,
      title: '血祭超频祭坛',
      subtitle: '献祭 1 点红心 → 开启免费高阶 3 选 1 改造终端（按 E）',
      usesLeft: 1,
    };
  }
  if (kind === 'gacha') {
    return {
      kind,
      x: CANVAS_W / 2,
      y: 525 - 48,
      title: '霓虹脉冲扭蛋机',
      subtitle: '每次 $6 随机掉落遗物/武器/宠物蛋/护盾（按 E 抽奖）',
      usesLeft: 4,
      cost: 6,
    };
  }
  return {
    kind: 'vault_hack',
    x: CANVAS_W / 2,
    y: 525 - 48,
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

  // Assign Special Rooms: Treasure, Shop, Event, Challenge!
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
    const arch = buildArchitectureForRoom(node.type, doors);

    const room = {
      id,
      gx: node.gx,
      gy: node.gy,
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
      crates: buildPropsForRoom(node.type),
      enemySpawns: node.type === ROOM_TYPES.COMBAT ? buildEnemySpawns(floorNum, isEliteRoom) : [],
      enemies: [],
      pickups: [],
      droppedWeapons: [],
      terminals: [],
      shopItems: [],
      eventNode: node.type === ROOM_TYPES.EVENT ? createEventConfig() : null,
      trialPillar:
        node.type === ROOM_TYPES.CHALLENGE
          ? { x: CANVAS_W / 2, y: ROOM_BOTTOM - 48, state: 'idle', wave: 0 }
          : null,
      portal: null,
      neonSign: pickNeonSign(node.type, floorNum, isEliteRoom),
      sparks: buildAmbientSparks(),
    };

    if (node.type === ROOM_TYPES.START) {
      room.pickups.push({
        x: CANVAS_W / 2 + 230,
        y: ROOM_BOTTOM - 26,
        vx: 0,
        vy: 0,
        type: 'egg',
        bob: Math.random() * 6,
      });
      if (floorNum === 1) {
        room.terminals.push({
          x: 330,
          y: 540 - 44,
          label: '起始改造终端 [3选1]',
          used: false,
          rerolls: 1,
        });
      }
    }

    if (node.type === ROOM_TYPES.TREASURE) {
      room.terminals.push({
        x: CANVAS_W / 2,
        y: 530 - 44,
        label: '高能脉冲改造终端 [3选1]',
        used: false,
        rerolls: 1,
      });
    }

    if (node.type === ROOM_TYPES.SHOP) {
      const shopRelic = pickRandomRelic(usedRelics);
      usedRelics.push(shopRelic.id);
      const shopWeapon = WEAPONS[1 + Math.floor(Math.random() * (WEAPONS.length - 1))];
      room.shopItems = [
        { x: 340, y: 515 - 34, kind: 'heart', name: '红心补给', desc: '恢复 2 点红心', price: 6, bought: false },
        { x: 495, y: 515 - 34, kind: 'shield', name: '全息护盾', desc: '获得 +2 护盾', price: 8, bought: false },
        { x: 650, y: 515 - 34, kind: 'egg', name: '神秘宠物蛋', desc: '清房孵化战斗宠物', price: 10, bought: false },
        { x: 805, y: 515 - 34, kind: 'relic', item: shopRelic, name: shopRelic.name, desc: shopRelic.desc, price: 16, bought: false },
        { x: 960, y: 515 - 34, kind: 'weapon', item: shopWeapon, name: shopWeapon.name, desc: shopWeapon.desc, price: 14, bought: false },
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
