import {
  CANVAS_W,
  ROOM_LEFT,
  ROOM_RIGHT,
  ROOM_TOP,
  ROOM_BOTTOM,
  PHYSICS,
  COLORS,
} from './constants.js';
import { audio } from './audio.js';

const BOSS_NAMES = [
  'WARDEN-01 // 脉冲狱卒',
  'VOLT REX // 超频电君',
  'PRISM CORE // 裂隙中枢',
  'OMEGA DJ // 午夜主宰',
];

const ELITE_AFFIXES = [
  { id: 'frenzy', label: '狂暴', color: COLORS.pink },
  { id: 'armored', label: '重甲', color: COLORS.gold },
  { id: 'splitter', label: '分裂', color: COLORS.cyan },
];

export function createEnemy(type, x, y, floorNum = 1, elite = false) {
  const scale = (1 + (floorNum - 1) * 0.28) * (elite ? 1.75 : 1);
  const affix = elite ? ELITE_AFFIXES[Math.floor(Math.random() * ELITE_AFFIXES.length)] : null;
  const base = {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    flash: 0,
    chillTimer: 0,
    isBoss: false,
    elite,
    affix,
    contactDamage: 1,
  };

  if (type === 'hopper') {
    const hp = Math.round(48 * scale * (affix?.id === 'armored' ? 1.3 : 1));
    return {
      ...base,
      w: elite ? 42 : 36,
      h: elite ? 36 : 30,
      hp,
      maxHp: hp,
      color: elite ? COLORS.gold : COLORS.lime,
      grounded: false,
      timer: 0.45 + Math.random() * 0.65,
      flying: false,
    };
  }
  if (type === 'turret') {
    const hp = Math.round(54 * scale * (affix?.id === 'armored' ? 1.3 : 1));
    return {
      ...base,
      w: elite ? 42 : 36,
      h: elite ? 42 : 36,
      hp,
      maxHp: hp,
      color: elite ? COLORS.gold : COLORS.cyan,
      timer: 0.95 + Math.random() * 0.75,
      burstLeft: 0,
      burstDelay: 0,
      aimAngle: 0,
      telegraph: 0,
      hoverPhase: Math.random() * Math.PI * 2,
      flying: true,
    };
  }
  if (type === 'dasher') {
    const hp = Math.round(62 * scale * (affix?.id === 'armored' ? 1.3 : 1));
    return {
      ...base,
      w: elite ? 44 : 38,
      h: elite ? 38 : 34,
      vx: 95 * (Math.random() < 0.5 ? -1 : 1),
      hp,
      maxHp: hp,
      color: elite ? COLORS.gold : COLORS.orange,
      state: 'patrol',
      timer: 0.75 + Math.random() * 0.75,
      dashDir: 1,
      grounded: false,
      flying: false,
    };
  }
  const hp = Math.round(58 * scale * (affix?.id === 'armored' ? 1.3 : 1));
  return {
    ...base,
    type: 'caster',
    w: elite ? 42 : 36,
    h: elite ? 46 : 42,
    hp,
    maxHp: hp,
    color: elite ? COLORS.gold : COLORS.violet,
    timer: 1.15 + Math.random() * 0.75,
    tpTimer: 3.3 + Math.random() * 1.4,
    hoverPhase: Math.random() * Math.PI * 2,
    flying: true,
  };
}

export function createBoss(floorNum = 1) {
  const hp = Math.round(560 * (1 + (floorNum - 1) * 0.45));
  return {
    type: 'boss',
    name: BOSS_NAMES[(floorNum - 1) % BOSS_NAMES.length],
    x: CANVAS_W / 2 - 52,
    y: 185,
    w: 104,
    h: 104,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    color: COLORS.pink,
    phase: 1,
    attackIndex: 0,
    state: 'hover',
    timer: 1.25,
    subTimer: 0,
    spiralAngle: 0,
    targetX: CANVAS_W / 2,
    targetY: 205,
    summonedPhase2: false,
    flash: 0,
    chillTimer: 0,
    flying: true,
    isBoss: true,
    elite: false,
    contactDamage: 1,
  };
}

export function updateEnemy(e, rawDt, player, room, spawnEnemyBullet, particles, spawnHelper) {
  if (e.flash > 0) e.flash = Math.max(0, e.flash - rawDt);
  if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - rawDt);

  const timeMult =
    (e.chillTimer > 0 ? 0.55 : 1) * (e.affix?.id === 'frenzy' ? 1.35 : 1);
  const dt = rawDt * timeMult;

  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;
  const ecx = e.x + e.w / 2;
  const ecy = e.y + e.h / 2;

  if (e.isBoss) {
    updateBoss(e, dt, pcx, pcy, ecx, ecy, spawnEnemyBullet, particles, spawnHelper);
    return;
  }

  if (e.type === 'hopper') {
    e.vy = Math.min(PHYSICS.MAX_FALL, e.vy + PHYSICS.GRAVITY * dt);
    e.timer -= dt;
    if (e.grounded && e.timer <= 0) {
      const dir = pcx >= ecx ? 1 : -1;
      e.vx = dir * (185 + Math.random() * 110);
      e.vy = -(500 + Math.random() * 130);
      e.grounded = false;
      e.timer = 1.0 + Math.random() * 0.5;
      particles.burst(ecx, e.y + e.h, e.color, 6, 130, 3, 0.28);
      if (e.elite) {
        spawnEnemyBullet(ecx, ecy, -0.45, 250, 6, COLORS.gold);
        spawnEnemyBullet(ecx, ecy, -Math.PI + 0.45, 250, 6, COLORS.gold);
      }
    }
    if (e.grounded) {
      e.vx *= 0.82;
    }
    moveGroundEntity(e, dt, room);
  } else if (e.type === 'turret') {
    e.hoverPhase += dt * 3.2;
    const dx = pcx - ecx;
    const dy = pcy - ecy;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > 340) {
      e.vx += (dx / dist) * 145 * dt;
      e.vy += (dy / dist) * 145 * dt;
    } else if (dist < 170) {
      e.vx -= (dx / dist) * 125 * dt;
      e.vy -= (dy / dist) * 125 * dt;
    }
    e.vx *= 0.94;
    e.vy *= 0.94;
    e.x = clamp(e.x + e.vx * dt, ROOM_LEFT + 20, ROOM_RIGHT - e.w - 20);
    e.y = clamp(e.y + (e.vy + Math.sin(e.hoverPhase) * 28) * dt, ROOM_TOP + 24, ROOM_BOTTOM - e.h - 80);

    e.aimAngle = Math.atan2(pcy - ecy, pcx - ecx);
    e.timer -= dt;
    e.telegraph = e.timer <= 0.45 && e.timer > 0 ? 1 - e.timer / 0.45 : 0;

    if (e.timer <= 0 && e.burstLeft === 0) {
      e.burstLeft = e.elite ? 5 : 3;
      e.burstDelay = 0;
      e.timer = 2.05 + Math.random() * 0.55;
    }
    if (e.burstLeft > 0) {
      e.burstDelay -= dt;
      if (e.burstDelay <= 0) {
        const spread = (Math.random() - 0.5) * 0.1;
        spawnEnemyBullet(ecx, ecy, e.aimAngle + spread, 335, 6, e.elite ? COLORS.gold : COLORS.pink);
        e.burstLeft--;
        e.burstDelay = 0.12;
      }
    }
  } else if (e.type === 'dasher') {
    e.vy = Math.min(PHYSICS.MAX_FALL, e.vy + PHYSICS.GRAVITY * dt);
    if (e.state === 'patrol') {
      if (Math.abs(e.vx) < 90) e.vx = (pcx >= ecx ? 1 : -1) * 115;
      e.timer -= dt;
      const sameRow = Math.abs(pcy - ecy) < 95;
      if (e.timer <= 0 && sameRow) {
        e.state = 'windup';
        e.timer = 0.42;
        e.dashDir = pcx >= ecx ? 1 : -1;
        e.vx = 0;
      }
    } else if (e.state === 'windup') {
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'dash';
        e.timer = 0.48;
        e.vx = e.dashDir * (e.elite ? 580 : 520);
        particles.burst(ecx, ecy, e.color, 8, 180, 3, 0.25);
      }
    } else if (e.state === 'dash') {
      e.timer -= dt;
      if (Math.random() < 0.45) {
        particles.ghost(e.x, e.y, e.w, e.h, e.color);
      }
      if (e.timer <= 0) {
        e.state = 'patrol';
        e.timer = 1.05;
        e.vx = e.dashDir * 110;
      }
    }
    const prevX = e.x;
    moveGroundEntity(e, dt, room);
    if (e.state === 'patrol' && Math.abs(e.x - prevX) < 0.2) {
      e.vx = -e.vx;
    }
  } else if (e.type === 'caster') {
    e.hoverPhase += dt * 2.5;
    e.y = clamp(e.y + Math.sin(e.hoverPhase) * 24 * dt, ROOM_TOP + 40, ROOM_BOTTOM - 160);
    e.timer -= dt;
    e.tpTimer -= dt;

    if (e.timer <= 0) {
      const count = e.elite ? 12 : 8;
      const baseAngle = Math.atan2(pcy - ecy, pcx - ecx);
      for (let i = 0; i < count; i++) {
        const ang = baseAngle + (Math.PI * 2 * i) / count;
        spawnEnemyBullet(ecx, ecy, ang, 240, 6, e.elite ? COLORS.gold : COLORS.violet);
      }
      particles.ring(ecx, ecy, 58, e.color, 0.28, 3);
      e.timer = 2.35 + Math.random() * 0.65;
    }

    if (e.tpTimer <= 0) {
      particles.ring(ecx, ecy, 44, e.color, 0.25, 3);
      e.x = ROOM_LEFT + 110 + Math.random() * (ROOM_RIGHT - ROOM_LEFT - 220);
      e.y = ROOM_TOP + 80 + Math.random() * 240;
      particles.ring(e.x + e.w / 2, e.y + e.h / 2, 52, COLORS.cyan, 0.3, 3);
      e.tpTimer = 3.7 + Math.random() * 1.4;
    }
  }
}

function updateBoss(b, dt, pcx, pcy, ecx, ecy, spawnEnemyBullet, particles, spawnHelper) {
  if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
    b.phase = 2;
    b.color = COLORS.gold;
    audio.playBossRoar();
    particles.ring(ecx, ecy, 230, COLORS.gold, 0.5, 6);
    particles.burst(ecx, ecy, COLORS.pink, 38, 430, 6, 0.6);
    if (!b.summonedPhase2 && spawnHelper) {
      b.summonedPhase2 = true;
      spawnHelper('turret', ROOM_LEFT + 140, 180);
      spawnHelper('turret', ROOM_RIGHT - 180, 180);
    }
  }

  const speedScale = b.phase === 2 ? 1.32 : 1;
  b.timer -= dt;

  if (b.state === 'hover') {
    const dx = b.targetX - ecx;
    const dy = b.targetY - ecy;
    b.x += dx * 2.4 * dt;
    b.y += dy * 2.4 * dt;

    if (b.timer <= 0) {
      b.attackIndex = (b.attackIndex + 1) % 3;
      if (b.attackIndex === 0) {
        b.state = 'spiral';
        b.timer = b.phase === 2 ? 2.6 : 2.1;
        b.subTimer = 0;
      } else if (b.attackIndex === 1) {
        b.state = 'fan_dash';
        b.timer = 1.6;
        b.subTimer = 0;
        b.targetX = pcx < CANVAS_W / 2 ? CANVAS_W - 260 : 260;
        b.targetY = 180 + Math.random() * 120;
      } else {
        b.state = 'slam_rise';
        b.timer = 0.55;
        b.targetX = clamp(pcx, ROOM_LEFT + 140, ROOM_RIGHT - 140);
      }
    }
  } else if (b.state === 'spiral') {
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      const arms = b.phase === 2 ? 5 : 4;
      for (let i = 0; i < arms; i++) {
        const ang = b.spiralAngle + (Math.PI * 2 * i) / arms;
        spawnEnemyBullet(ecx, ecy, ang, 255 * speedScale, 7, b.phase === 2 ? COLORS.gold : COLORS.pink);
      }
      b.spiralAngle += 0.28;
      b.subTimer = b.phase === 2 ? 0.13 : 0.17;
    }
    if (b.timer <= 0) {
      b.state = 'hover';
      b.timer = 0.95;
      b.targetX = 280 + Math.random() * (CANVAS_W - 560);
      b.targetY = 170 + Math.random() * 110;
    }
  } else if (b.state === 'fan_dash') {
    b.x += (b.targetX - ecx) * 3.8 * dt;
    b.y += (b.targetY - ecy) * 3.8 * dt;
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      const base = Math.atan2(pcy - ecy, pcx - ecx);
      const count = b.phase === 2 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.17;
        spawnEnemyBullet(ecx, ecy, base + offset, 330 * speedScale, 7, COLORS.cyan);
      }
      b.subTimer = b.phase === 2 ? 0.45 : 0.6;
    }
    if (b.timer <= 0) {
      b.state = 'hover';
      b.timer = 0.85;
    }
  } else if (b.state === 'slam_rise') {
    b.x += (b.targetX - ecx) * 5.2 * dt;
    b.y += (130 - ecy) * 6 * dt;
    if (b.timer <= 0) {
      b.state = 'slam_drop';
      b.vy = 980;
    }
  } else if (b.state === 'slam_drop') {
    b.y += b.vy * dt;
    if (Math.random() < 0.5) particles.ghost(b.x, b.y, b.w, b.h, b.color);
    if (b.y + b.h >= ROOM_BOTTOM) {
      b.y = ROOM_BOTTOM - b.h;
      audio.playExplosion();
      particles.ring(ecx, ROOM_BOTTOM - 10, 175, COLORS.pink, 0.4, 5);
      particles.burst(ecx, ROOM_BOTTOM - 10, COLORS.gold, 26, 350, 5, 0.45);
      spawnEnemyBullet(ecx, ROOM_BOTTOM - 18, 0, 410 * speedScale, 9, COLORS.gold);
      spawnEnemyBullet(ecx, ROOM_BOTTOM - 18, Math.PI, 410 * speedScale, 9, COLORS.gold);
      const fanCount = b.phase === 2 ? 9 : 6;
      for (let i = 0; i < fanCount; i++) {
        const ang = -Math.PI + (Math.PI * (i + 0.5)) / fanCount;
        spawnEnemyBullet(ecx, ROOM_BOTTOM - 22, ang, 240 * speedScale, 7, COLORS.pink);
      }
      b.state = 'hover';
      b.timer = 1.0;
      b.targetX = CANVAS_W / 2;
      b.targetY = 210;
    }
  }

  b.x = clamp(b.x, ROOM_LEFT + 16, ROOM_RIGHT - b.w - 16);
  b.y = clamp(b.y, ROOM_TOP + 16, ROOM_BOTTOM - b.h);
}

function moveGroundEntity(e, dt, room) {
  e.x += e.vx * dt;
  if (e.x < ROOM_LEFT) {
    e.x = ROOM_LEFT;
    e.vx = Math.abs(e.vx);
  }
  if (e.x + e.w > ROOM_RIGHT) {
    e.x = ROOM_RIGHT - e.w;
    e.vx = -Math.abs(e.vx);
  }

  const prevBottom = e.y + e.h;
  e.y += e.vy * dt;
  e.grounded = false;

  if (e.vy >= 0) {
    for (const p of room.platforms) {
      if (
        e.x + e.w > p.x + 4 &&
        e.x < p.x + p.w - 4 &&
        prevBottom <= p.y + 8 &&
        e.y + e.h >= p.y
      ) {
        e.y = p.y - e.h;
        e.vy = 0;
        e.grounded = true;
      }
    }
  }

  if (e.y + e.h >= ROOM_BOTTOM) {
    e.y = ROOM_BOTTOM - e.h;
    e.vy = 0;
    e.grounded = true;
  }
  if (e.y < ROOM_TOP) {
    e.y = ROOM_TOP;
    e.vy = 0;
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
