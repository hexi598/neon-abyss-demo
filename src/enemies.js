import { PHYSICS, COLORS } from './constants.js';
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
    spawnDelay: 0.78, // Fair warp-in telegraph before enemy can act or hurt player!
    isBoss: false,
    elite,
    affix,
    facing: -1,
    contactDamage: 1,
  };

  if (type === 'hopper') {
    const hp = Math.round(50 * scale * (affix?.id === 'armored' ? 1.3 : 1));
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
    const hp = Math.round(56 * scale * (affix?.id === 'armored' ? 1.3 : 1));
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
    const hp = Math.round(64 * scale * (affix?.id === 'armored' ? 1.3 : 1));
    return {
      ...base,
      w: elite ? 44 : 38,
      h: elite ? 38 : 34,
      vx: 100 * (Math.random() < 0.5 ? -1 : 1),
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
  if (type === 'shield_knight') {
    const hp = Math.round(92 * scale * (affix?.id === 'armored' ? 1.35 : 1));
    return {
      ...base,
      w: elite ? 48 : 42,
      h: elite ? 52 : 46,
      hp,
      maxHp: hp,
      color: elite ? COLORS.gold : '#38bdf8',
      hasFrontShield: true,
      timer: 1.4 + Math.random() * 0.7,
      grounded: false,
      flying: false,
    };
  }
  if (type === 'sniper') {
    const hp = Math.round(52 * scale * (affix?.id === 'armored' ? 1.3 : 1));
    return {
      ...base,
      w: elite ? 42 : 36,
      h: elite ? 42 : 36,
      hp,
      maxHp: hp,
      color: elite ? COLORS.gold : COLORS.red,
      timer: 1.8 + Math.random() * 0.8,
      aimAngle: 0,
      lockedAngle: 0,
      sniperState: 'idle', // idle | track | lock
      hoverPhase: Math.random() * Math.PI * 2,
      flying: true,
    };
  }
  // caster
  const hp = Math.round(60 * scale * (affix?.id === 'armored' ? 1.3 : 1));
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

export function createBoss(floorNum = 1, room) {
  const hp = Math.round(620 * (1 + (floorNum - 1) * 0.45));
  const w = 112;
  const h = 112;
  return {
    type: 'boss',
    name: BOSS_NAMES[(floorNum - 1) % BOSS_NAMES.length],
    x: room.width / 2 - w / 2,
    y: room.top + 170,
    w,
    h,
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
    targetX: room.width / 2,
    targetY: room.top + 190,
    summonedPhase2: false,
    flash: 0,
    chillTimer: 0,
    spawnDelay: 0.9,
    flying: true,
    isBoss: true,
    elite: false,
    facing: -1,
    contactDamage: 1,
  };
}

export function updateEnemy(e, rawDt, player, room, spawnEnemyBullet, particles, spawnHelper) {
  if (e.flash > 0) e.flash = Math.max(0, e.flash - rawDt);
  if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - rawDt);

  // Materialization warp-in telegraph
  if (e.spawnDelay > 0) {
    e.spawnDelay = Math.max(0, e.spawnDelay - rawDt);
    return;
  }

  const timeMult =
    (e.chillTimer > 0 ? 0.55 : 1) * (e.affix?.id === 'frenzy' ? 1.35 : 1);
  const dt = rawDt * timeMult;

  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;
  const ecx = e.x + e.w / 2;
  const ecy = e.y + e.h / 2;

  if (e.isBoss) {
    updateBoss(e, dt, room, pcx, pcy, ecx, ecy, spawnEnemyBullet, particles, spawnHelper);
    return;
  }

  if (e.type === 'hopper') {
    e.vy = Math.min(PHYSICS.MAX_FALL, e.vy + PHYSICS.GRAVITY * dt);
    e.timer -= dt;
    if (e.grounded && e.timer <= 0) {
      const dir = pcx >= ecx ? 1 : -1;
      e.facing = dir;
      e.vx = dir * (200 + Math.random() * 120);
      e.vy = -(520 + Math.random() * 140);
      e.grounded = false;
      e.timer = 0.95 + Math.random() * 0.5;
      particles.burst(ecx, e.y + e.h, e.color, 6, 130, 3, 0.28);
      if (e.elite) {
        spawnEnemyBullet(ecx, ecy, -0.45, 260, 6, COLORS.gold);
        spawnEnemyBullet(ecx, ecy, -Math.PI + 0.45, 260, 6, COLORS.gold);
      }
    }
    if (e.grounded) e.vx *= 0.82;
    moveGroundEntity(e, dt, room);
  } else if (e.type === 'turret') {
    e.hoverPhase += dt * 3.2;
    const dx = pcx - ecx;
    const dy = pcy - ecy;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > 390) {
      e.vx += (dx / dist) * 165 * dt;
      e.vy += (dy / dist) * 165 * dt;
    } else if (dist < 180) {
      e.vx -= (dx / dist) * 135 * dt;
      e.vy -= (dy / dist) * 135 * dt;
    }
    e.vx *= 0.94;
    e.vy *= 0.94;
    e.x = clamp(e.x + e.vx * dt, room.left + 20, room.right - e.w - 20);
    e.y = clamp(e.y + (e.vy + Math.sin(e.hoverPhase) * 28) * dt, room.top + 24, room.bottom - e.h - 90);

    e.aimAngle = Math.atan2(pcy - ecy, pcx - ecx);
    e.timer -= dt;
    e.telegraph = e.timer <= 0.45 && e.timer > 0 ? 1 - e.timer / 0.45 : 0;

    if (e.timer <= 0 && e.burstLeft === 0) {
      e.burstLeft = e.elite ? 5 : 3;
      e.burstDelay = 0;
      e.timer = 2.0 + Math.random() * 0.55;
    }
    if (e.burstLeft > 0) {
      e.burstDelay -= dt;
      if (e.burstDelay <= 0) {
        const spread = (Math.random() - 0.5) * 0.1;
        spawnEnemyBullet(ecx, ecy, e.aimAngle + spread, 345, 6, e.elite ? COLORS.gold : COLORS.pink);
        e.burstLeft--;
        e.burstDelay = 0.12;
      }
    }
  } else if (e.type === 'dasher') {
    e.vy = Math.min(PHYSICS.MAX_FALL, e.vy + PHYSICS.GRAVITY * dt);
    if (e.state === 'patrol') {
      if (Math.abs(e.vx) < 95) e.vx = (pcx >= ecx ? 1 : -1) * 125;
      e.facing = e.vx >= 0 ? 1 : -1;
      e.timer -= dt;
      const sameRow = Math.abs(pcy - ecy) < 110 && Math.abs(pcx - ecx) < 620;
      if (e.timer <= 0 && sameRow) {
        e.state = 'windup';
        e.timer = 0.42;
        e.dashDir = pcx >= ecx ? 1 : -1;
        e.facing = e.dashDir;
        e.vx = 0;
      }
    } else if (e.state === 'windup') {
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'dash';
        e.timer = 0.52;
        e.vx = e.dashDir * (e.elite ? 600 : 540);
        particles.burst(ecx, ecy, e.color, 8, 180, 3, 0.25);
      }
    } else if (e.state === 'dash') {
      e.timer -= dt;
      if (Math.random() < 0.45) {
        particles.ghost(e.x, e.y, e.w, e.h, e.color);
      }
      if (e.timer <= 0) {
        e.state = 'patrol';
        e.timer = 1.0;
        e.vx = e.dashDir * 120;
      }
    }
    const prevX = e.x;
    moveGroundEntity(e, dt, room);
    if (e.state === 'patrol' && Math.abs(e.x - prevX) < 0.2) {
      e.vx = -e.vx;
    }
  } else if (e.type === 'shield_knight') {
    // Advances slowly with directional frontal energy shield; fires 3-shot cyber spread!
    e.vy = Math.min(PHYSICS.MAX_FALL, e.vy + PHYSICS.GRAVITY * dt);
    const dx = pcx - ecx;
    const wantDir = dx >= 0 ? 1 : -1;
    // Slight turn delay so player can dash behind them to flank!
    e.timer -= dt;
    if (Math.abs(dx) > 48) {
      e.facing = wantDir;
      e.vx = wantDir * (e.elite ? 115 : 88);
    } else {
      e.vx *= 0.7;
    }
    if (e.timer <= 0 && Math.abs(dx) < 560) {
      const baseAng = Math.atan2(pcy - ecy, pcx - ecx);
      const count = e.elite ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 0.18;
        spawnEnemyBullet(ecx + e.facing * 20, ecy, baseAng + off, 315, 6.5, '#38bdf8');
      }
      particles.burst(ecx + e.facing * 20, ecy, '#38bdf8', 7, 160, 3, 0.24, 0);
      e.timer = 2.15 + Math.random() * 0.55;
    }
    moveGroundEntity(e, dt, room);
  } else if (e.type === 'sniper') {
    // High-altitude laser sniper drone with clear track -> lock -> blazing rail shot!
    e.hoverPhase += dt * 2.4;
    e.y = clamp(e.y + Math.sin(e.hoverPhase) * 20 * dt, room.top + 50, room.bottom - 240);
    // Keep away from player horizontally
    const dx = pcx - ecx;
    if (Math.abs(dx) < 260) {
      e.x = clamp(e.x - Math.sign(dx || 1) * 110 * dt, room.left + 40, room.right - e.w - 40);
    }

    e.timer -= dt;
    if (e.sniperState === 'idle') {
      e.aimAngle = Math.atan2(pcy - ecy, pcx - ecx);
      if (e.timer <= 0 && Math.hypot(pcx - ecx, pcy - ecy) < 920) {
        e.sniperState = 'track';
        e.timer = 0.95;
      }
    } else if (e.sniperState === 'track') {
      e.aimAngle = Math.atan2(pcy - ecy, pcx - ecx);
      if (e.timer <= 0) {
        e.sniperState = 'lock';
        e.lockedAngle = e.aimAngle;
        e.timer = 0.32;
      }
    } else if (e.sniperState === 'lock') {
      if (e.timer <= 0) {
        // Fire ultra-fast sniper rail slug!
        spawnEnemyBullet(ecx, ecy, e.lockedAngle, 720, 6.5, COLORS.red);
        if (e.elite) {
          spawnEnemyBullet(ecx, ecy, e.lockedAngle + 0.08, 690, 5.5, COLORS.gold);
          spawnEnemyBullet(ecx, ecy, e.lockedAngle - 0.08, 690, 5.5, COLORS.gold);
        }
        particles.directionalSparks(ecx, ecy, e.lockedAngle, COLORS.red, 10, 280);
        e.sniperState = 'idle';
        e.timer = 2.0 + Math.random() * 0.7;
      }
    }
  } else if (e.type === 'caster') {
    e.hoverPhase += dt * 2.5;
    e.y = clamp(e.y + Math.sin(e.hoverPhase) * 24 * dt, room.top + 50, room.bottom - 180);
    e.timer -= dt;
    e.tpTimer -= dt;

    if (e.timer <= 0) {
      const count = e.elite ? 12 : 8;
      const baseAngle = Math.atan2(pcy - ecy, pcx - ecx);
      for (let i = 0; i < count; i++) {
        const ang = baseAngle + (Math.PI * 2 * i) / count;
        spawnEnemyBullet(ecx, ecy, ang, 245, 6, e.elite ? COLORS.gold : COLORS.violet);
      }
      particles.ring(ecx, ecy, 58, e.color, 0.28, 3);
      e.timer = 2.3 + Math.random() * 0.65;
    }

    if (e.tpTimer <= 0) {
      particles.ring(ecx, ecy, 44, e.color, 0.25, 3);
      e.x = clamp(pcx + (Math.random() < 0.5 ? -1 : 1) * (220 + Math.random() * 240), room.left + 90, room.right - 130);
      e.y = room.top + 90 + Math.random() * 280;
      particles.ring(e.x + e.w / 2, e.y + e.h / 2, 52, COLORS.cyan, 0.3, 3);
      e.tpTimer = 3.7 + Math.random() * 1.4;
    }
  }
}

function updateBoss(b, dt, room, pcx, pcy, ecx, ecy, spawnEnemyBullet, particles, spawnHelper) {
  if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
    b.phase = 2;
    b.color = COLORS.gold;
    audio.playBossRoar();
    particles.ring(ecx, ecy, 250, COLORS.gold, 0.5, 6);
    particles.burst(ecx, ecy, COLORS.pink, 38, 430, 6, 0.6);
    if (!b.summonedPhase2 && spawnHelper) {
      b.summonedPhase2 = true;
      spawnHelper('turret', room.left + 220, room.top + 180);
      spawnHelper('turret', room.right - 260, room.top + 180);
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
        b.timer = 1.7;
        b.subTimer = 0;
        b.targetX = pcx < room.width / 2 ? room.right - 340 : room.left + 340;
        b.targetY = room.top + 180 + Math.random() * 150;
      } else {
        b.state = 'slam_rise';
        b.timer = 0.55;
        b.targetX = clamp(pcx, room.left + 160, room.right - 160);
      }
    }
  } else if (b.state === 'spiral') {
    b.subTimer -= dt;
    if (b.subTimer <= 0) {
      const arms = b.phase === 2 ? 5 : 4;
      for (let i = 0; i < arms; i++) {
        const ang = b.spiralAngle + (Math.PI * 2 * i) / arms;
        spawnEnemyBullet(ecx, ecy, ang, 265 * speedScale, 7, b.phase === 2 ? COLORS.gold : COLORS.pink);
      }
      b.spiralAngle += 0.28;
      b.subTimer = b.phase === 2 ? 0.13 : 0.17;
    }
    if (b.timer <= 0) {
      b.state = 'hover';
      b.timer = 0.9;
      b.targetX = clamp(pcx + (Math.random() - 0.5) * 320, room.left + 260, room.right - 260);
      b.targetY = room.top + 190 + Math.random() * 120;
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
        spawnEnemyBullet(ecx, ecy, base + offset, 340 * speedScale, 7, COLORS.cyan);
      }
      b.subTimer = b.phase === 2 ? 0.45 : 0.6;
    }
    if (b.timer <= 0) {
      b.state = 'hover';
      b.timer = 0.85;
    }
  } else if (b.state === 'slam_rise') {
    b.x += (b.targetX - ecx) * 5.2 * dt;
    b.y += (room.top + 130 - ecy) * 6 * dt;
    if (b.timer <= 0) {
      b.state = 'slam_drop';
      b.vy = 1040;
    }
  } else if (b.state === 'slam_drop') {
    b.y += b.vy * dt;
    if (Math.random() < 0.5) particles.ghost(b.x, b.y, b.w, b.h, b.color);
    if (b.y + b.h >= room.bottom) {
      b.y = room.bottom - b.h;
      audio.playExplosion();
      particles.ring(ecx, room.bottom - 10, 190, COLORS.pink, 0.4, 5);
      particles.burst(ecx, room.bottom - 10, COLORS.gold, 26, 350, 5, 0.45);
      spawnEnemyBullet(ecx, room.bottom - 18, 0, 440 * speedScale, 9, COLORS.gold);
      spawnEnemyBullet(ecx, room.bottom - 18, Math.PI, 440 * speedScale, 9, COLORS.gold);
      const fanCount = b.phase === 2 ? 9 : 6;
      for (let i = 0; i < fanCount; i++) {
        const ang = -Math.PI + (Math.PI * (i + 0.5)) / fanCount;
        spawnEnemyBullet(ecx, room.bottom - 22, ang, 260 * speedScale, 7, COLORS.pink);
      }
      b.state = 'hover';
      b.timer = 1.0;
      b.targetX = room.width / 2;
      b.targetY = room.top + 210;
    }
  }

  b.x = clamp(b.x, room.left + 16, room.right - b.w - 16);
  b.y = clamp(b.y, room.top + 16, room.bottom - b.h);
}

function moveGroundEntity(e, dt, room) {
  e.x += e.vx * dt;
  if (e.x < room.left) {
    e.x = room.left;
    e.vx = Math.abs(e.vx);
  }
  if (e.x + e.w > room.right) {
    e.x = room.right - e.w;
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
        prevBottom <= p.y + 10 &&
        e.y + e.h >= p.y
      ) {
        e.y = p.y - e.h;
        e.vy = 0;
        e.grounded = true;
      }
    }
  }

  if (e.y + e.h >= room.bottom) {
    e.y = room.bottom - e.h;
    e.vy = 0;
    e.grounded = true;
  }
  if (e.y < room.top) {
    e.y = room.top;
    e.vy = 0;
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
