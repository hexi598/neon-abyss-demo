import {
  CANVAS_W,
  CANVAS_H,
  ROOM_LEFT,
  ROOM_RIGHT,
  ROOM_TOP,
  ROOM_BOTTOM,
  ROOM_TYPES,
  DIRS,
} from './constants.js';
import { pickRandomRelic, WEAPONS } from './items.js';

function keyOf(gx, gy) {
  return `${gx},${gy}`;
}

function buildPlatformsForRoom(type, doors) {
  const platforms = [];
  const midX = CANVAS_W / 2;

  if (type === ROOM_TYPES.START) {
    platforms.push(
      { x: 240, y: 540, w: 220, h: 14 },
      { x: 820, y: 540, w: 220, h: 14 },
      { x: 520, y: 410, w: 240, h: 14 }
    );
  } else if (type === ROOM_TYPES.TREASURE) {
    platforms.push(
      { x: 460, y: 530, w: 360, h: 14 },
      { x: 180, y: 410, w: 190, h: 14 },
      { x: 910, y: 410, w: 190, h: 14 }
    );
  } else if (type === ROOM_TYPES.SHOP) {
    platforms.push(
      { x: 240, y: 510, w: 800, h: 14 },
      { x: 480, y: 360, w: 320, h: 14 }
    );
  } else if (type === ROOM_TYPES.BOSS) {
    platforms.push(
      { x: 160, y: 545, w: 230, h: 14 },
      { x: 890, y: 545, w: 230, h: 14 },
      { x: 500, y: 440, w: 280, h: 14 },
      { x: 230, y: 315, w: 190, h: 14 },
      { x: 860, y: 315, w: 190, h: 14 }
    );
  } else {
    // Combat layouts (4 distinct templates)
    const variant = Math.floor(Math.random() * 4);
    if (variant === 0) {
      platforms.push(
        { x: 180, y: 545, w: 240, h: 14 },
        { x: 860, y: 545, w: 240, h: 14 },
        { x: 490, y: 440, w: 300, h: 14 },
        { x: 210, y: 320, w: 220, h: 14 },
        { x: 850, y: 320, w: 220, h: 14 }
      );
    } else if (variant === 1) {
      platforms.push(
        { x: 320, y: 550, w: 640, h: 14 },
        { x: 150, y: 420, w: 220, h: 14 },
        { x: 910, y: 420, w: 220, h: 14 },
        { x: 480, y: 300, w: 320, h: 14 }
      );
    } else if (variant === 2) {
      platforms.push(
        { x: 170, y: 530, w: 200, h: 14 },
        { x: 540, y: 530, w: 200, h: 14 },
        { x: 910, y: 530, w: 200, h: 14 },
        { x: 340, y: 390, w: 210, h: 14 },
        { x: 730, y: 390, w: 210, h: 14 }
      );
    } else {
      platforms.push(
        { x: 240, y: 550, w: 280, h: 14 },
        { x: 760, y: 550, w: 280, h: 14 },
        { x: 510, y: 430, w: 260, h: 14 },
        { x: 510, y: 270, w: 260, h: 14 }
      );
    }
  }

  // Always guarantee easy climbing platforms to top door if present
  if (doors.up) {
    const hasHighCenter = platforms.some(
      (p) => p.y <= 310 && p.x <= midX && p.x + p.w >= midX
    );
    if (!hasHighCenter) {
      platforms.push({ x: midX - 105, y: 265, w: 210, h: 14 });
    }
    const hasMidStep = platforms.some(
      (p) => p.y > 310 && p.y <= 450 && p.x <= midX + 120 && p.x + p.w >= midX - 120
    );
    if (!hasMidStep) {
      platforms.push({ x: midX - 110, y: 405, w: 220, h: 14 });
    }
  }

  return platforms;
}

function buildCratesForRoom(type) {
  if (type === ROOM_TYPES.BOSS || type === ROOM_TYPES.SHOP) return [];
  const crates = [];
  const count = type === ROOM_TYPES.START ? 2 : 2 + Math.floor(Math.random() * 3);
  const spots = [
    { x: 145, y: ROOM_BOTTOM - 38 },
    { x: 195, y: ROOM_BOTTOM - 38 },
    { x: 1055, y: ROOM_BOTTOM - 38 },
    { x: 1105, y: ROOM_BOTTOM - 38 },
    { x: 430, y: ROOM_BOTTOM - 38 },
    { x: 820, y: ROOM_BOTTOM - 38 },
  ];
  for (let i = 0; i < count && spots.length > 0; i++) {
    const idx = Math.floor(Math.random() * spots.length);
    const s = spots.splice(idx, 1)[0];
    crates.push({
      x: s.x,
      y: s.y,
      w: 38,
      h: 38,
      hp: 24,
      maxHp: 24,
      flash: 0,
    });
  }
  return crates;
}

function buildEnemySpawns(floor) {
  const count = 3 + Math.min(4, floor) + Math.floor(Math.random() * 2);
  const pool = ['hopper', 'turret', 'dasher', 'caster'];
  const spawns = [];
  for (let i = 0; i < count; i++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    const x = ROOM_LEFT + 140 + Math.random() * (ROOM_RIGHT - ROOM_LEFT - 280);
    const y =
      type === 'turret' || type === 'caster'
        ? ROOM_TOP + 100 + Math.random() * 220
        : ROOM_TOP + 180 + Math.random() * 320;
    spawns.push({ type, x, y });
  }
  return spawns;
}

export function generateFloor(floorNum, ownedRelics = []) {
  const targetRooms = Math.min(11, 7 + floorNum);
  const coords = new Map();
  coords.set(keyOf(0, 0), { gx: 0, gy: 0, type: ROOM_TYPES.START, dist: 0 });

  const list = [coords.get(keyOf(0, 0))];
  const dirKeys = Object.keys(DIRS);

  let guard = 0;
  while (list.length < targetRooms && guard < 400) {
    guard++;
    const base = list[Math.floor(Math.random() * list.length)];
    const dKey = dirKeys[Math.floor(Math.random() * dirKeys.length)];
    const d = DIRS[dKey];
    const nx = base.gx + d.dx;
    const ny = base.gy + d.dy;
    const k = keyOf(nx, ny);
    if (coords.has(k)) continue;
    if (Math.abs(nx) > 3 || Math.abs(ny) > 2) continue;

    // Avoid overly dense 2x2 loops to keep dungeon feeling structured
    let neighbors = 0;
    for (const dk of dirKeys) {
      if (coords.has(keyOf(nx + DIRS[dk].dx, ny + DIRS[dk].dy))) neighbors++;
    }
    if (neighbors > 1 && Math.random() < 0.72) continue;

    const node = { gx: nx, gy: ny, type: ROOM_TYPES.COMBAT, dist: base.dist + 1 };
    coords.set(k, node);
    list.push(node);
  }

  // Pick farthest node for BOSS
  const nonStart = list.filter((n) => !(n.gx === 0 && n.gy === 0));
  nonStart.sort((a, b) => b.dist - a.dist);
  const bossNode = nonStart[0];
  bossNode.type = ROOM_TYPES.BOSS;

  // Pick leaf/distinct nodes for TREASURE and SHOP
  const candidates = nonStart.filter((n) => n !== bossNode);
  const countNeighbors = (n) =>
    dirKeys.reduce((acc, dk) => acc + (coords.has(keyOf(n.gx + DIRS[dk].dx, n.gy + DIRS[dk].dy)) ? 1 : 0), 0);
  candidates.sort((a, b) => countNeighbors(a) - countNeighbors(b));

  if (candidates[0]) candidates[0].type = ROOM_TYPES.TREASURE;
  if (candidates[1]) candidates[1].type = ROOM_TYPES.SHOP;

  // Build full room objects
  const rooms = new Map();
  const usedRelics = [...ownedRelics];

  for (const node of list) {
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
      node.type === ROOM_TYPES.SHOP;

    const room = {
      id: keyOf(node.gx, node.gy),
      gx: node.gx,
      gy: node.gy,
      type: node.type,
      doors,
      visited: node.type === ROOM_TYPES.START,
      cleared: isSafe,
      locked: false,
      platforms: buildPlatformsForRoom(node.type, doors),
      crates: buildCratesForRoom(node.type),
      enemySpawns: node.type === ROOM_TYPES.COMBAT ? buildEnemySpawns(floorNum) : [],
      enemies: [],
      pickups: [],
      pedestals: [],
      shopItems: [],
      portal: null,
      neonSign: pickNeonSign(node.type, floorNum),
    };

    // Start room on floor 1 gets a starter weapon showcase pedestal or egg
    if (node.type === ROOM_TYPES.START) {
      room.pickups.push({
        x: CANVAS_W / 2 + 220,
        y: ROOM_BOTTOM - 26,
        vx: 0,
        vy: 0,
        type: 'egg',
        bob: Math.random() * 6,
      });
    }

    if (node.type === ROOM_TYPES.TREASURE) {
      const relic = pickRandomRelic(usedRelics);
      usedRelics.push(relic.id);
      room.pedestals.push({
        x: CANVAS_W / 2,
        y: 530 - 36,
        kind: 'relic',
        item: relic,
        taken: false,
      });
    }

    if (node.type === ROOM_TYPES.SHOP) {
      const shopRelic = pickRandomRelic(usedRelics);
      usedRelics.push(shopRelic.id);
      const shopWeapon = WEAPONS[1 + Math.floor(Math.random() * (WEAPONS.length - 1))];
      room.shopItems = [
        { x: 360, y: 510 - 34, kind: 'heart', name: '红心补给', desc: '恢复 2 点红心', price: 6, bought: false },
        { x: 540, y: 510 - 34, kind: 'shield', name: '全息护盾', desc: '获得 +2 护盾', price: 8, bought: false },
        { x: 720, y: 510 - 34, kind: 'egg', name: '神秘宠物蛋', desc: '清房概率孵化宠物', price: 10, bought: false },
        { x: 900, y: 510 - 34, kind: 'relic', item: shopRelic, name: shopRelic.name, desc: shopRelic.desc, price: 18, bought: false },
        { x: 640, y: 360 - 34, kind: 'weapon', item: shopWeapon, name: shopWeapon.name, desc: shopWeapon.desc, price: 14, bought: false },
      ];
    }

    rooms.set(room.id, room);
  }

  return {
    floorNum,
    rooms,
    startId: keyOf(0, 0),
  };
}

function pickNeonSign(type, floor) {
  if (type === ROOM_TYPES.START) return `ABYSS // 0${floor}`;
  if (type === ROOM_TYPES.TREASURE) return 'GOLD VAULT';
  if (type === ROOM_TYPES.SHOP) return 'CYBER MARKET';
  if (type === ROOM_TYPES.BOSS) return 'DANGER // ARES';
  const signs = ['NEON CLUB', 'SYNTH ZONE', 'CYBER BAR', 'VOID ARCADE', 'OVERDRIVE'];
  return signs[Math.floor(Math.random() * signs.length)];
}
