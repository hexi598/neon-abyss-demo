import {
  CANVAS_W,
  CANVAS_H,
  WALL,
  ROOM_LEFT,
  ROOM_RIGHT,
  ROOM_TOP,
  ROOM_BOTTOM,
  DOOR_W,
  DOOR_H,
  COLORS,
  ROOM_TYPES,
} from './constants.js';

export function renderGame(ctx, state) {
  const { room, player, bullets, enemyBullets, bombs, particles, time, shake, mouse } = state;

  ctx.save();
  if (shake.mag > 0.2) {
    const sx = (Math.random() - 0.5) * shake.mag * 2;
    const sy = (Math.random() - 0.5) * shake.mag * 2;
    ctx.translate(sx, sy);
  }

  // 1. Background & Neon Dungeon Architecture
  drawDungeonBackground(ctx, room, time);

  // 2. Doors
  drawDoors(ctx, room, state.floor.rooms, time);

  // 3. One-way Neon Platforms
  drawPlatforms(ctx, room, time);

  // 4. Portal (if Boss defeated)
  if (room.portal) {
    drawPortal(ctx, room.portal, time);
  }

  // 5. Destructible Crates
  drawCrates(ctx, room);

  // 6. Pedestals & Shop Items
  drawPedestalsAndShop(ctx, room, player, time);

  // 7. Pickups
  drawPickups(ctx, room, time);

  // 8. Particles (under/around actors)
  particles.draw(ctx);

  // 9. Trailing Eggs & Hatched Pets
  drawEggsAndPets(ctx, player, time);

  // 10. Enemies & Boss
  for (const e of room.enemies) {
    drawEnemy(ctx, e, time);
  }

  // 11. Player
  drawPlayer(ctx, player, mouse, time);

  // 12. Bombs
  for (const b of bombs) {
    drawBomb(ctx, b, time);
  }

  // 13. Projectiles
  drawBullets(ctx, bullets, false);
  drawBullets(ctx, enemyBullets, true);

  // 14. Custom Neon Crosshair
  drawCrosshair(ctx, mouse, player.weapon.color);

  // 15. Room transition flash
  if (state.transitionAlpha > 0.01) {
    ctx.fillStyle = `rgba(8, 4, 20, ${state.transitionAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.restore();
}

function drawDungeonBackground(ctx, room, time) {
  // Deep void backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#0a0618');
  grad.addColorStop(1, '#130b28');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle synth grid inside room
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.05)';
  ctx.lineWidth = 1;
  const grid = 48;
  for (let x = ROOM_LEFT; x <= ROOM_RIGHT; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, ROOM_TOP);
    ctx.lineTo(x, ROOM_BOTTOM);
    ctx.stroke();
  }
  for (let y = ROOM_TOP; y <= ROOM_BOTTOM; y += grid) {
    ctx.beginPath();
    ctx.moveTo(ROOM_LEFT, y);
    ctx.lineTo(ROOM_RIGHT, y);
    ctx.stroke();
  }

  // Background cyberpunk pillars
  ctx.fillStyle = 'rgba(26, 18, 54, 0.55)';
  for (const px of [190, 470, 770, 1050]) {
    ctx.fillRect(px, ROOM_TOP, 38, ROOM_BOTTOM - ROOM_TOP);
    ctx.fillStyle = 'rgba(255, 42, 133, 0.14)';
    ctx.fillRect(px + 17, ROOM_TOP, 4, ROOM_BOTTOM - ROOM_TOP);
    ctx.fillStyle = 'rgba(26, 18, 54, 0.55)';
  }

  // Glowing Neon Sign on back wall
  const flicker = Math.sin(time * 22) > -0.92 ? 1 : 0.45;
  const signColor =
    room.type === ROOM_TYPES.BOSS
      ? COLORS.pink
      : room.type === ROOM_TYPES.TREASURE
      ? COLORS.gold
      : room.type === ROOM_TYPES.SHOP
      ? COLORS.cyan
      : COLORS.violet;

  ctx.save();
  ctx.globalAlpha = 0.24 * flicker;
  ctx.strokeStyle = signColor;
  ctx.lineWidth = 3;
  ctx.shadowColor = signColor;
  ctx.shadowBlur = 22;
  ctx.strokeRect(CANVAS_W / 2 - 190, 118, 380, 66);
  ctx.font = '900 30px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = signColor;
  ctx.fillText(room.neonSign, CANVAS_W / 2, 162);
  ctx.restore();

  // Start room wall graffiti tutorial
  if (room.type === ROOM_TYPES.START) {
    ctx.save();
    ctx.globalAlpha = 0.56;
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillStyle = '#9be8ff';
    ctx.fillText(
      'A / D 移动   ·   W / 空格 二段跳   ·   S 下穿平台   ·   SHIFT 霓虹冲刺',
      CANVAS_W / 2,
      204
    );
    ctx.fillStyle = '#ffb3d9';
    ctx.fillText(
      '鼠标左键 瞄准射击   ·   Q / E 切换武器   ·   G / F 投掷手雷   ·   清房孵化宠物蛋',
      CANVAS_W / 2,
      225
    );
    ctx.restore();
  }

  // Outer Dungeon Walls
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(0, 0, CANVAS_W, WALL);
  ctx.fillRect(0, ROOM_BOTTOM, CANVAS_W, WALL);
  ctx.fillRect(0, 0, WALL, CANVAS_H);
  ctx.fillRect(ROOM_RIGHT, 0, WALL, CANVAS_H);

  // Neon Wall Inner Trim
  ctx.save();
  ctx.strokeStyle = room.locked ? COLORS.pink : COLORS.cyan;
  ctx.lineWidth = 3;
  ctx.shadowColor = room.locked ? COLORS.pink : COLORS.cyan;
  ctx.shadowBlur = 12;
  ctx.strokeRect(ROOM_LEFT, ROOM_TOP, ROOM_RIGHT - ROOM_LEFT, ROOM_BOTTOM - ROOM_TOP);
  ctx.restore();
}

function getDoorColor(targetRoom) {
  if (!targetRoom) return COLORS.cyan;
  if (targetRoom.type === ROOM_TYPES.BOSS) return COLORS.red;
  if (targetRoom.type === ROOM_TYPES.TREASURE) return COLORS.gold;
  if (targetRoom.type === ROOM_TYPES.SHOP) return COLORS.violet;
  return COLORS.cyan;
}

export function getDoorRect(dir) {
  const midX = CANVAS_W / 2;
  const midY = CANVAS_H / 2 + 40;
  if (dir === 'left') return { x: 8, y: midY - DOOR_H / 2, w: WALL - 8, h: DOOR_H };
  if (dir === 'right') return { x: ROOM_RIGHT, y: midY - DOOR_H / 2, w: WALL - 8, h: DOOR_H };
  if (dir === 'up') return { x: midX - DOOR_W / 2, y: 8, w: DOOR_W, h: WALL - 8 };
  return { x: midX - DOOR_W / 2, y: ROOM_BOTTOM, w: DOOR_W, h: WALL - 8 };
}

function drawDoors(ctx, room, allRooms, time) {
  for (const [dir, targetId] of Object.entries(room.doors)) {
    const rect = getDoorRect(dir);
    const targetRoom = allRooms.get(targetId);
    const baseColor = room.locked ? COLORS.pink : getDoorColor(targetRoom);

    ctx.save();
    // Door cavity
    ctx.fillStyle = room.locked ? '#2b091a' : '#05030d';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    // Glowing frame
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = baseColor;
    ctx.shadowBlur = 16;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    if (room.locked) {
      // Laser barrier bars
      ctx.strokeStyle = COLORS.pink;
      ctx.lineWidth = 2;
      const bars = 4;
      for (let i = 1; i <= bars; i++) {
        ctx.beginPath();
        if (dir === 'left' || dir === 'right') {
          const y = rect.y + (rect.h / (bars + 1)) * i;
          ctx.moveTo(rect.x + 6, y);
          ctx.lineTo(rect.x + rect.w - 6, y);
        } else {
          const x = rect.x + (rect.w / (bars + 1)) * i;
          ctx.moveTo(x, rect.y + 6);
          ctx.lineTo(x, rect.y + rect.h - 6);
        }
        ctx.stroke();
      }
    } else {
      // Pulsing entry arrow / symbol
      const pulse = 0.55 + Math.sin(time * 5) * 0.35;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = baseColor;
      ctx.font = '900 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        targetRoom?.type === ROOM_TYPES.BOSS
          ? '☠'
          : targetRoom?.type === ROOM_TYPES.TREASURE
          ? '★'
          : targetRoom?.type === ROOM_TYPES.SHOP
          ? '$'
          : dir === 'left'
          ? '◀'
          : dir === 'right'
          ? '▶'
          : dir === 'up'
          ? '▲'
          : '▼';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
      if (dir === 'down') {
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.fillText('按 S 进入', rect.x + rect.w / 2, rect.y - 10);
      }
    }
    ctx.restore();
  }
}

function drawPlatforms(ctx, room, time) {
  for (const p of room.platforms) {
    ctx.save();
    ctx.fillStyle = '#1b1438';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    // Top neon strip
    const glow = 0.8 + Math.sin(time * 3 + p.x * 0.01) * 0.2;
    ctx.fillStyle = COLORS.cyan;
    ctx.globalAlpha = glow;
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 10;
    ctx.fillRect(p.x, p.y, p.w, 3);

    // Under brackets
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = COLORS.violet;
    ctx.fillRect(p.x + 8, p.y + p.h - 2, p.w - 16, 2);
    ctx.restore();
  }
}

function drawPortal(ctx, portal, time) {
  ctx.save();
  ctx.translate(portal.x, portal.y);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(time * (1.2 + i * 0.5) * (i % 2 === 0 ? 1 : -1));
    ctx.strokeStyle = i === 0 ? COLORS.cyan : i === 1 ? COLORS.pink : COLORS.gold;
    ctx.lineWidth = 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 - i * 8, 48 - i * 10, 0, 0, Math.PI * 1.6);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.font = '800 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.cyan;
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 10;
  ctx.fillText('▼ 进入下一层深渊 ▼', portal.x, portal.y - 60);
  ctx.restore();
}

function drawCrates(ctx, room) {
  for (const c of room.crates) {
    ctx.save();
    ctx.fillStyle = c.flash > 0 ? '#ffffff' : '#251740';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = c.flash > 0 ? '#ffffff' : COLORS.gold;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 6;
    ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
    // Diagonal cross
    ctx.beginPath();
    ctx.moveTo(c.x + 5, c.y + 5);
    ctx.lineTo(c.x + c.w - 5, c.y + c.h - 5);
    ctx.moveTo(c.x + c.w - 5, c.y + 5);
    ctx.lineTo(c.x + 5, c.y + c.h - 5);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPedestalsAndShop(ctx, room, player, time) {
  const bob = Math.sin(time * 4) * 6;

  // Pedestals
  for (const ped of room.pedestals) {
    // Base pillar
    ctx.save();
    ctx.fillStyle = '#241a4a';
    ctx.fillRect(ped.x - 24, ped.y + 18, 48, 18);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(ped.x - 24, ped.y + 18, 48, 18);

    if (!ped.taken) {
      const col = ped.item.color || COLORS.gold;
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(ped.x, ped.y - 4 + bob, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090614';
      ctx.font = '900 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ped.item.icon || '★', ped.x, ped.y - 3 + bob);

      // Label
      ctx.shadowBlur = 8;
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.fillText(ped.item.name, ped.x, ped.y - 34 + bob);
      ctx.fillStyle = '#d9e3ff';
      ctx.font = '600 11px "Segoe UI", sans-serif';
      ctx.fillText(ped.item.desc, ped.x, ped.y - 18 + bob);
    }
    ctx.restore();
  }

  // Shop items
  for (const s of room.shopItems) {
    if (s.bought) continue;
    const dist = Math.hypot(player.x + player.w / 2 - s.x, player.y + player.h / 2 - s.y);
    const affordable = player.coins >= s.price;

    ctx.save();
    // Stand
    ctx.fillStyle = '#1b143b';
    ctx.fillRect(s.x - 22, s.y + 16, 44, 18);
    ctx.strokeStyle = affordable ? COLORS.cyan : '#554c7a';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x - 22, s.y + 16, 44, 18);

    // Floating icon
    const iconColor =
      s.kind === 'heart'
        ? COLORS.pink
        : s.kind === 'shield'
        ? COLORS.cyan
        : s.kind === 'egg'
        ? COLORS.lime
        : s.item?.color || COLORS.gold;
    ctx.fillStyle = iconColor;
    ctx.shadowColor = iconColor;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 4 + bob * 0.7, 12, 0, Math.PI * 2);
    ctx.fill();

    // Price pill
    ctx.shadowBlur = 0;
    ctx.font = '800 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = affordable ? COLORS.gold : COLORS.red;
    ctx.fillText(`$${s.price}`, s.x, s.y + 29);

    ctx.fillStyle = '#f0f4ff';
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(s.name, s.x, s.y - 28 + bob * 0.7);

    if (dist < 66) {
      ctx.fillStyle = affordable ? COLORS.lime : COLORS.pink;
      ctx.font = '800 11px "Segoe UI", sans-serif';
      ctx.fillText(affordable ? '靠近 / 按 E 购买' : '金币不足', s.x, s.y - 44 + bob * 0.7);
    }
    ctx.restore();
  }
}

function drawPickups(ctx, room, time) {
  for (const p of room.pickups) {
    const bob = Math.sin(time * 5 + (p.bob || 0)) * 4;
    ctx.save();
    if (p.type === 'coin') {
      ctx.fillStyle = COLORS.gold;
      ctx.shadowColor = COLORS.gold;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'heart') {
      ctx.fillStyle = COLORS.pink;
      ctx.shadowColor = COLORS.pink;
      ctx.shadowBlur = 12;
      ctx.font = '900 18px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♥', p.x, p.y + 6 + bob);
    } else if (p.type === 'shield') {
      ctx.fillStyle = COLORS.cyan;
      ctx.shadowColor = COLORS.cyan;
      ctx.shadowBlur = 12;
      ctx.font = '900 17px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆', p.x, p.y + 6 + bob);
    } else if (p.type === 'bomb') {
      ctx.fillStyle = COLORS.orange;
      ctx.shadowColor = COLORS.orange;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(p.x - 1, p.y - 12 + bob, 2, 5);
    } else if (p.type === 'key') {
      ctx.fillStyle = COLORS.cyan;
      ctx.shadowColor = COLORS.cyan;
      ctx.shadowBlur = 12;
      ctx.font = '900 16px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔑', p.x, p.y + 6 + bob);
    } else if (p.type === 'egg') {
      ctx.fillStyle = COLORS.lime;
      ctx.shadowColor = COLORS.lime;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + bob, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c081a';
      ctx.beginPath();
      ctx.arc(p.x - 2, p.y - 2 + bob, 2.5, 0, Math.PI * 2);
      ctx.arc(p.x + 3, p.y + 3 + bob, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawEggsAndPets(ctx, player, time) {
  // Trailing eggs
  for (const egg of player.eggs) {
    const bob = Math.sin(time * 6 + egg.phase) * 3;
    ctx.save();
    ctx.fillStyle = egg.color;
    ctx.shadowColor = egg.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(egg.x, egg.y + bob, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Hatched orbiting pets
  for (const pet of player.pets) {
    ctx.save();
    ctx.fillStyle = pet.type.color;
    ctx.shadowColor = pet.type.color;
    ctx.shadowBlur = 14;
    if (pet.type.id === 'shield_bot') {
      ctx.beginPath();
      ctx.arc(pet.x, pet.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(pet.x, pet.y - 11);
      ctx.lineTo(pet.x + 10, pet.y);
      ctx.lineTo(pet.x, pet.y + 11);
      ctx.lineTo(pet.x - 10, pet.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#090614';
      ctx.fillRect(pet.x - 3, pet.y - 2, 6, 4);
    }
    ctx.restore();
  }
}

function drawPlayer(ctx, player, mouse, time) {
  if (player.invuln > 0 && Math.floor(time * 20) % 2 === 0) {
    return;
  }

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const aimAngle = Math.atan2(mouse.y - cy, mouse.x - cx);
  const facing = Math.cos(aimAngle) >= 0 ? 1 : -1;

  ctx.save();
  // Subtle neon aura
  ctx.shadowColor = player.dashTimer > 0 ? COLORS.pink : COLORS.cyan;
  ctx.shadowBlur = player.dashTimer > 0 ? 22 : 12;

  // Cyber cape / scarf trailing
  ctx.fillStyle = COLORS.pink;
  const wave = Math.sin(time * 14) * 4;
  ctx.beginPath();
  ctx.moveTo(cx - facing * 4, player.y + 12);
  ctx.lineTo(cx - facing * 22, player.y + 18 + wave);
  ctx.lineTo(cx - facing * 16, player.y + 30 + wave);
  ctx.closePath();
  ctx.fill();

  // Body (dark cyber suit with neon trim)
  ctx.fillStyle = '#181433';
  ctx.fillRect(player.x + 4, player.y + 12, player.w - 8, player.h - 14);
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(player.x + 4, player.y + 12, player.w - 8, player.h - 14);

  // Head
  ctx.fillStyle = '#241e4d';
  ctx.fillRect(player.x + 5, player.y, player.w - 10, 15);
  // Glowing Visor
  ctx.fillStyle = COLORS.cyan;
  const visorX = facing > 0 ? player.x + 12 : player.x + 6;
  ctx.fillRect(visorX, player.y + 5, 12, 5);

  // Legs animated
  const runAnim = Math.abs(player.vx) > 25 && player.grounded ? Math.sin(time * 18) * 4 : 0;
  ctx.fillStyle = COLORS.pink;
  ctx.fillRect(player.x + 6, player.y + player.h - 5 + runAnim * 0.4, 6, 5);
  ctx.fillRect(player.x + player.w - 12, player.y + player.h - 5 - runAnim * 0.4, 6, 5);

  // Weapon rotating toward cursor
  ctx.translate(cx, cy + 2);
  ctx.rotate(aimAngle);
  const kick = player.muzzleFlash > 0 ? -5 : 0;
  ctx.fillStyle = '#1c1836';
  ctx.strokeStyle = player.weapon.color;
  ctx.lineWidth = 2;
  ctx.fillRect(4 + kick, -5, 22, 10);
  ctx.strokeRect(4 + kick, -5, 22, 10);

  if (player.muzzleFlash > 0) {
    ctx.fillStyle = player.weapon.color;
    ctx.shadowColor = player.weapon.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(28 + kick, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const hit = e.flash > 0;

  ctx.save();
  // Telegraph laser for turret
  if (e.type === 'turret' && e.telegraph > 0) {
    ctx.strokeStyle = `rgba(255, 42, 133, ${0.25 + e.telegraph * 0.65})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(e.aimAngle) * 320, cy + Math.sin(e.aimAngle) * 320);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.shadowColor = hit ? '#ffffff' : e.color;
  ctx.shadowBlur = e.isBoss ? 24 : 14;
  ctx.fillStyle = hit ? '#ffffff' : '#1b1130';
  ctx.strokeStyle = hit ? '#ffffff' : e.color;
  ctx.lineWidth = e.isBoss ? 4 : 2.5;

  if (e.isBoss) {
    // Rotating outer neon halo
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * (e.phase === 2 ? 2.6 : 1.3));
    ctx.strokeStyle = e.phase === 2 ? COLORS.gold : COLORS.pink;
    ctx.strokeRect(-e.w / 2 - 6, -e.h / 2 - 6, e.w + 12, e.h + 12);
    ctx.restore();

    // Boss core body
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.strokeRect(e.x, e.y, e.w, e.h);

    // Glowing angry eyes / visor
    ctx.fillStyle = e.phase === 2 ? COLORS.gold : COLORS.pink;
    ctx.fillRect(e.x + 18, e.y + 28, 22, 12);
    ctx.fillRect(e.x + e.w - 40, e.y + 28, 22, 12);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(e.x + 26, e.y + 62, e.w - 52, 8);
  } else if (e.type === 'hopper') {
    ctx.beginPath();
    ctx.roundRect(e.x, e.y, e.w, e.h, [14, 14, 4, 4]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hit ? '#111' : COLORS.lime;
    ctx.fillRect(e.x + 8, e.y + 10, 6, 6);
    ctx.fillRect(e.x + e.w - 14, e.y + 10, 6, 6);
  } else if (e.type === 'turret') {
    ctx.beginPath();
    ctx.arc(cx, cy, e.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.pink;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(e.aimAngle) * 7, cy + Math.sin(e.aimAngle) * 7, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'dasher') {
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.strokeRect(e.x, e.y, e.w, e.h);
    ctx.fillStyle = e.state === 'windup' || e.state === 'dash' ? COLORS.red : COLORS.orange;
    ctx.fillRect(e.x + 6, e.y + 10, e.w - 12, 8);
  } else {
    // caster diamond
    ctx.beginPath();
    ctx.moveTo(cx, e.y);
    ctx.lineTo(e.x + e.w, cy);
    ctx.lineTo(cx, e.y + e.h);
    ctx.lineTo(e.x, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mini HP bar for damaged non-boss enemies
  if (!e.isBoss && e.hp < e.maxHp) {
    ctx.shadowBlur = 0;
    const bw = e.w + 4;
    const bx = e.x - 2;
    const by = e.y - 10;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = e.color;
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
  }
  ctx.restore();
}

function drawBomb(ctx, b, time) {
  const pulse = Math.sin(time * (b.fuse < 0.45 ? 36 : 14)) > 0;
  ctx.save();
  ctx.fillStyle = pulse ? COLORS.pink : '#2a1238';
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.pink;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBullets(ctx, list, isEnemy) {
  for (const b of list) {
    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = isEnemy ? 12 : 14;

    // Motion trail
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = b.r * 1.1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025);
    ctx.stroke();

    // Core
    ctx.globalAlpha = 1;
    ctx.fillStyle = isEnemy ? b.color : '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawCrosshair(ctx, mouse, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  const x = mouse.x;
  const y = mouse.y;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 16, y);
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x, y - 6);
  ctx.moveTo(x, y + 6);
  ctx.lineTo(x, y + 16);
  ctx.stroke();
  ctx.restore();
}

export function renderMinimap(ctx, floor, currentRoom) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cellW = 22;
  const cellH = 16;
  const gap = 4;
  const cx = w / 2 - cellW / 2;
  const cy = h / 2 - cellH / 2;

  const hitBoxes = [];

  for (const room of floor.rooms.values()) {
    const adjacentToVisited = Object.values(room.doors).some((id) => floor.rooms.get(id)?.visited);
    if (!room.visited && !adjacentToVisited) continue;

    const rx = cx + (room.gx - currentRoom.gx) * (cellW + gap);
    const ry = cy + (room.gy - currentRoom.gy) * (cellH + gap);

    if (rx + cellW < 0 || rx > w || ry + cellH < 0 || ry > h) continue;

    ctx.save();
    let fill = room.visited ? '#221a45' : '#120d26';
    let stroke = room.visited ? '#5a5096' : '#322a54';

    if (room.type === ROOM_TYPES.BOSS) stroke = COLORS.red;
    else if (room.type === ROOM_TYPES.TREASURE) stroke = COLORS.gold;
    else if (room.type === ROOM_TYPES.SHOP) stroke = COLORS.violet;

    if (room.id === currentRoom.id) {
      fill = 'rgba(0, 245, 255, 0.35)';
      stroke = COLORS.cyan;
    }

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = room.id === currentRoom.id ? 2 : 1.2;
    ctx.fillRect(rx, ry, cellW, cellH);
    ctx.strokeRect(rx, ry, cellW, cellH);

    // Icon
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 9px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sym =
      room.type === ROOM_TYPES.BOSS
        ? '☠'
        : room.type === ROOM_TYPES.TREASURE
        ? '★'
        : room.type === ROOM_TYPES.SHOP
        ? '$'
        : room.type === ROOM_TYPES.START
        ? 'S'
        : room.visited
        ? ''
        : '?';
    if (sym) ctx.fillText(sym, rx + cellW / 2, ry + cellH / 2 + 0.5);
    ctx.restore();

    hitBoxes.push({ room, x: rx, y: ry, w: cellW, h: cellH });
  }

  return hitBoxes;
}
