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
import { getSprites } from './sprites.js';

export function renderGame(ctx, state) {
  const { room, floor, player, bullets, enemyBullets, bombs, particles, time, shake, mouse } = state;
  const sprites = getSprites();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (shake.mag > 0.2) {
    const sx = (Math.random() - 0.5) * shake.mag * 2;
    const sy = (Math.random() - 0.5) * shake.mag * 2;
    ctx.translate(sx, sy);
  }

  // 1. Layered Undercity Background & Brick Walls
  drawDungeonBackground(ctx, room, floor, time);

  // 2. Doors
  drawDoors(ctx, room, floor.rooms, time);

  // 3. One-way Neon Platforms
  drawPlatforms(ctx, room, floor.theme, time);

  // 4. Shopkeeper NPC (in Shop Room)
  if (room.type === ROOM_TYPES.SHOP) {
    drawShopkeeper(ctx, sprites, time);
  }

  // 5. Portal (if Boss defeated)
  if (room.portal) {
    drawPortal(ctx, room.portal, time);
  }

  // 6. Crates & Explosive Barrels
  drawCratesAndBarrels(ctx, room, sprites, time);

  // 7. Upgrade Terminals & Shop Items
  drawTerminalsAndShop(ctx, room, player, time);

  // 8. Pickups
  drawPickups(ctx, room, time);

  // 9. Particles / Casings / Lightning / Rings / Floating Text
  particles.draw(ctx);

  // 10. Trailing Eggs, Hatched Pets & Orbital Blades
  drawEggsPetsAndBlades(ctx, player, time);

  // 11. Enemies & Boss
  for (const e of room.enemies) {
    drawEnemy(ctx, e, sprites, time);
  }

  // 12. Player
  drawPlayer(ctx, player, mouse, sprites, time);

  // 13. Bombs
  for (const b of bombs) {
    drawBomb(ctx, b, time);
  }

  // 14. Projectiles
  drawBullets(ctx, bullets, false);
  drawBullets(ctx, enemyBullets, true);

  // 15. Custom Neon Crosshair
  drawCrosshair(ctx, mouse, player.weapon.color);

  // 16. Subtle CRT/Neon vignette & Room transition flash
  drawVignette(ctx);
  if (state.transitionAlpha > 0.01) {
    ctx.fillStyle = `rgba(8, 4, 20, ${state.transitionAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.restore();
}

function drawDungeonBackground(ctx, room, floor, time) {
  const theme = floor.theme;
  // Deep undercity void gradient
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#070411');
  grad.addColorStop(0.55, theme.tint);
  grad.addColorStop(1, '#120a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Distant Undercity Skyline Silhouettes
  ctx.save();
  ctx.fillStyle = 'rgba(18, 12, 38, 0.8)';
  const buildings = [
    [70, 310, 88], [170, 260, 74], [260, 340, 102], [390, 240, 80],
    [500, 290, 95], [630, 230, 86], [740, 310, 110], [870, 250, 82],
    [980, 295, 96], [1095, 265, 92],
  ];
  for (let i = 0; i < buildings.length; i++) {
    const [bx, by, bw] = buildings[i];
    ctx.fillRect(bx, by, bw, ROOM_BOTTOM - by);
    // Tiny lit cyberpunk windows
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 245, 255, 0.16)' : 'rgba(255, 42, 133, 0.15)';
    for (let wy = by + 18; wy < ROOM_BOTTOM - 40; wy += 24) {
      for (let wx = bx + 12; wx < bx + bw - 14; wx += 18) {
        if (((wx + wy + i) % 3) !== 0) {
          ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }
    ctx.fillStyle = 'rgba(18, 12, 38, 0.8)';
  }
  ctx.restore();

  // Subtle synth grid inside room
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.045)';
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

  // Midground Cyber Pillars & Neon Power Tubes
  for (const px of [190, 470, 770, 1050]) {
    ctx.fillStyle = 'rgba(22, 16, 48, 0.72)';
    ctx.fillRect(px, ROOM_TOP, 38, ROOM_BOTTOM - ROOM_TOP);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(px + 2, ROOM_TOP, 3, ROOM_BOTTOM - ROOM_TOP);
    ctx.save();
    ctx.fillStyle = theme.secondary;
    ctx.globalAlpha = 0.22;
    ctx.shadowColor = theme.secondary;
    ctx.shadowBlur = 12;
    ctx.fillRect(px + 17, ROOM_TOP, 4, ROOM_BOTTOM - ROOM_TOP);
    ctx.restore();
  }

  // Overhead Volumetric Spotlight Cones in Special Rooms
  if (
    room.type === ROOM_TYPES.TREASURE ||
    room.type === ROOM_TYPES.SHOP ||
    room.type === ROOM_TYPES.BOSS
  ) {
    ctx.save();
    const coneColor =
      room.type === ROOM_TYPES.TREASURE
        ? 'rgba(255, 214, 10, 0.08)'
        : room.type === ROOM_TYPES.SHOP
        ? 'rgba(168, 85, 247, 0.09)'
        : 'rgba(255, 42, 133, 0.08)';
    ctx.fillStyle = coneColor;
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2 - 40, ROOM_TOP);
    ctx.lineTo(CANVAS_W / 2 + 40, ROOM_TOP);
    ctx.lineTo(CANVAS_W / 2 + 260, ROOM_BOTTOM);
    ctx.lineTo(CANVAS_W / 2 - 260, ROOM_BOTTOM);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Ambient Drifting Neon Dust / Embers
  ctx.save();
  for (const sp of room.sparks) {
    const sy = ROOM_TOP + (((sp.y + sp.vy * time) - ROOM_TOP) % (ROOM_BOTTOM - ROOM_TOP) + (ROOM_BOTTOM - ROOM_TOP)) % (ROOM_BOTTOM - ROOM_TOP);
    const sx = sp.x + Math.sin(time * 1.4 + sp.phase) * 16;
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 3 + sp.phase);
    ctx.fillStyle = sp.phase > 3.1 ? theme.accent : theme.secondary;
    ctx.fillRect(sx, sy, sp.size, sp.size);
  }
  ctx.restore();

  // Glowing Neon Wall Sign
  const flicker = Math.sin(time * 22) > -0.92 ? 1 : 0.42;
  const signColor =
    room.type === ROOM_TYPES.BOSS
      ? COLORS.pink
      : room.type === ROOM_TYPES.TREASURE
      ? COLORS.gold
      : room.type === ROOM_TYPES.SHOP
      ? COLORS.violet
      : room.isEliteRoom
      ? COLORS.orange
      : theme.accent;

  ctx.save();
  ctx.globalAlpha = 0.28 * flicker;
  ctx.strokeStyle = signColor;
  ctx.lineWidth = 3;
  ctx.shadowColor = signColor;
  ctx.shadowBlur = 24;
  ctx.strokeRect(CANVAS_W / 2 - 205, 114, 410, 64);
  ctx.font = '900 28px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = signColor;
  ctx.fillText(room.neonSign, CANVAS_W / 2, 156);
  ctx.restore();

  // Start room wall graffiti tutorial
  if (room.type === ROOM_TYPES.START) {
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillStyle = '#9be8ff';
    ctx.fillText(
      'A / D 移动  ·  W / 空格 二段跳  ·  S 下穿/进下门  ·  SHIFT / 右键 冲刺',
      CANVAS_W / 2,
      202
    );
    ctx.fillStyle = '#ffb3d9';
    ctx.fillText(
      '左键射击  ·  Q/E 或 1-5 切枪  ·  G 扔雷  ·  TAB 构筑总览  ·  左侧终端开启 3 选 1 改造',
      CANVAS_W / 2,
      223
    );
    ctx.restore();
  }

  // Outer Textured Cyber-Brick Walls
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(0, 0, CANVAS_W, WALL);
  ctx.fillRect(0, ROOM_BOTTOM, CANVAS_W, WALL);
  ctx.fillRect(0, 0, WALL, CANVAS_H);
  ctx.fillRect(ROOM_RIGHT, 0, WALL, CANVAS_H);

  // Pixel brick mortar seams on outer walls
  ctx.fillStyle = 'rgba(42, 34, 82, 0.55)';
  for (let x = 0; x < CANVAS_W; x += 40) {
    ctx.fillRect(x, 0, 2, WALL);
    ctx.fillRect(x + 20, ROOM_BOTTOM, 2, WALL);
  }
  for (let y = 0; y < CANVAS_H; y += 36) {
    ctx.fillRect(0, y, WALL, 2);
    ctx.fillRect(ROOM_RIGHT, y + 18, WALL, 2);
  }

  // Neon Wall Inner Trim
  const trimCol = room.locked ? COLORS.pink : theme.accent;
  ctx.save();
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 3;
  ctx.shadowColor = trimCol;
  ctx.shadowBlur = 14;
  ctx.strokeRect(ROOM_LEFT, ROOM_TOP, ROOM_RIGHT - ROOM_LEFT, ROOM_BOTTOM - ROOM_TOP);
  ctx.restore();
}

function drawShopkeeper(ctx, sprites, time) {
  const bob = Math.sin(time * 3.5) * 3;
  const cx = CANVAS_W / 2;
  const cy = 365;
  // Counter desk
  ctx.save();
  ctx.fillStyle = '#1d143d';
  ctx.fillRect(cx - 88, cy - 26, 176, 26);
  ctx.strokeStyle = COLORS.violet;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.violet;
  ctx.shadowBlur = 12;
  ctx.strokeRect(cx - 88, cy - 26, 176, 26);
  // Shopkeeper sprite behind counter
  const sp = sprites.shopkeeper;
  ctx.drawImage(sp, cx - sp.width / 2, cy - 26 - sp.height + 10 + bob);
  // Speech bubble
  ctx.shadowBlur = 0;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText('“挑点硬货吧，夜城行者！”', cx, cy - 82 + bob);
  ctx.restore();
}

function getDoorColor(targetRoom) {
  if (!targetRoom) return COLORS.cyan;
  if (targetRoom.type === ROOM_TYPES.BOSS) return COLORS.red;
  if (targetRoom.type === ROOM_TYPES.TREASURE) return COLORS.gold;
  if (targetRoom.type === ROOM_TYPES.SHOP) return COLORS.violet;
  if (targetRoom.isEliteRoom) return COLORS.orange;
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
    ctx.fillStyle = room.locked ? '#2b091a' : '#05030d';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = baseColor;
    ctx.shadowBlur = 16;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    if (room.locked) {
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
          : targetRoom?.isEliteRoom
          ? '⚡'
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

function drawPlatforms(ctx, room, theme, time) {
  for (const p of room.platforms) {
    ctx.save();
    // Main metallic body
    ctx.fillStyle = '#181234';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    // Side rivets
    ctx.fillStyle = '#332866';
    for (let rx = p.x + 12; rx < p.x + p.w - 10; rx += 26) {
      ctx.fillRect(rx, p.y + 6, 4, 4);
    }

    // Top glowing neon tube
    const glow = 0.82 + Math.sin(time * 3 + p.x * 0.01) * 0.18;
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = glow;
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 12;
    ctx.fillRect(p.x, p.y, p.w, 3);

    // Under-strip
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = theme.secondary;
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
  ctx.fillText('▼ 潜入下一层街区 ▼', portal.x, portal.y - 62);
  ctx.restore();
}

function drawCratesAndBarrels(ctx, room, sprites, time) {
  for (const c of room.crates) {
    ctx.save();
    if (c.flash > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c.x, c.y, c.w, c.h);
    } else if (c.kind === 'barrel') {
      const pulse = 0.55 + Math.sin(time * 9) * 0.35;
      ctx.shadowColor = COLORS.red;
      ctx.shadowBlur = 12 * pulse;
      ctx.drawImage(sprites.barrel, c.x, c.y, c.w, c.h);
    } else {
      ctx.drawImage(sprites.crate, c.x, c.y, c.w, c.h);
    }
    ctx.restore();
  }
}

function drawTerminalsAndShop(ctx, room, player, time) {
  const bob = Math.sin(time * 4) * 5;
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;

  // 3-Choice Pulse Terminals
  for (const term of room.terminals) {
    const dist = Math.hypot(pcx - term.x, pcy - term.y);
    ctx.save();
    // Base kiosk
    ctx.fillStyle = '#1b143b';
    ctx.fillRect(term.x - 24, term.y + 4, 48, 40);
    ctx.strokeStyle = term.used ? '#475569' : COLORS.gold;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = term.used ? 'transparent' : COLORS.gold;
    ctx.shadowBlur = term.used ? 0 : 16;
    ctx.strokeRect(term.x - 24, term.y + 4, 48, 40);

    // Hologram screen
    ctx.fillStyle = term.used ? '#1e293b' : '#0ea5e9';
    ctx.fillRect(term.x - 16, term.y + 12, 32, 18);

    if (!term.used) {
      // Floating holographic crystal above terminal
      ctx.fillStyle = COLORS.gold;
      ctx.shadowColor = COLORS.gold;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(term.x, term.y - 24 + bob);
      ctx.lineTo(term.x + 12, term.y - 10 + bob);
      ctx.lineTo(term.x, term.y + 2 + bob);
      ctx.lineTo(term.x - 12, term.y - 10 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 8;
      ctx.textAlign = 'center';
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(term.label, term.x, term.y - 44 + bob);

      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = dist < 72 ? COLORS.lime : '#e2e8f0';
      ctx.fillText(dist < 72 ? '▶ 按 E 开启改造终端 ◀' : '靠近按 E 选择改造', term.x, term.y - 29 + bob);
    } else {
      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('改造已完成', term.x, term.y - 8);
    }
    ctx.restore();
  }

  // Shop items
  for (const s of room.shopItems) {
    if (s.bought) continue;
    const dist = Math.hypot(pcx - s.x, pcy - s.y);
    const affordable = player.coins >= s.price;

    ctx.save();
    ctx.fillStyle = '#1b143b';
    ctx.fillRect(s.x - 22, s.y + 16, 44, 18);
    ctx.strokeStyle = affordable ? COLORS.cyan : '#554c7a';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x - 22, s.y + 16, 44, 18);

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
      ctx.fillText(affordable ? '按 E 购买' : '金币不足', s.x, s.y - 44 + bob * 0.7);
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
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(p.x - 2, p.y - 3 + bob, 4, 6);
    } else if (p.type === 'core') {
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 12 + bob);
      ctx.lineTo(p.x + 10, p.y + bob);
      ctx.lineTo(p.x, p.y + 12 + bob);
      ctx.lineTo(p.x - 10, p.y + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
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

function drawEggsPetsAndBlades(ctx, player, time) {
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;

  // Trailing Eggs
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

  // Hatched Orbiting Pets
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

  // Orbital Plasma Blades
  if (player.mods.orbitalBlades > 0) {
    const spinSpeed = player.activeSynergyIds.has('drone_armada') ? 5.6 : 3.4;
    for (let i = 0; i < player.mods.orbitalBlades; i++) {
      const ang = time * spinSpeed + (Math.PI * 2 * i) / player.mods.orbitalBlades;
      const bx = pcx + Math.cos(ang) * 66;
      const by = pcy + Math.sin(ang) * 66;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = COLORS.pink;
      ctx.shadowColor = COLORS.pink;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -8, 3, 16);
      ctx.restore();
    }
  }
}

function drawPlayer(ctx, player, mouse, sprites, time) {
  if (player.invuln > 0 && Math.floor(time * 20) % 2 === 0) {
    return;
  }

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const aimAngle = Math.atan2(mouse.y - cy, mouse.x - cx);
  const facing = Math.cos(aimAngle) >= 0 ? 1 : -1;

  ctx.save();
  // Multi-segment flowing neon scarf
  ctx.strokeStyle = COLORS.pink;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.shadowColor = COLORS.pink;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(cx - facing * 4, player.y + 15);
  for (let i = 1; i <= 4; i++) {
    const wave = Math.sin(time * 16 - i * 0.9) * (2.5 + i);
    ctx.lineTo(
      cx - facing * (6 + i * 6) - player.vx * 0.015 * i,
      player.y + 15 + i * 2 + wave
    );
  }
  ctx.stroke();

  // Pixel Sprite Body
  const set = facing >= 0 ? sprites.player.right : sprites.player.left;
  let frame = 0;
  if (!player.grounded) frame = 1;
  else if (Math.abs(player.vx) > 30) frame = Math.floor(time * 12) % 2 === 0 ? 1 : 2;
  const sp = set[frame];

  ctx.shadowColor = player.dashTimer > 0 ? COLORS.pink : COLORS.cyan;
  ctx.shadowBlur = player.dashTimer > 0 ? 20 : 8;
  ctx.drawImage(sp, Math.round(cx - sp.width / 2), Math.round(player.y + player.h - sp.height));

  // Rotating Cyber Weapon
  ctx.translate(cx, cy + 2);
  ctx.rotate(aimAngle);
  const kick = player.muzzleFlash > 0 ? -5 : 0;
  ctx.fillStyle = '#181230';
  ctx.strokeStyle = player.weapon.color;
  ctx.lineWidth = 2;
  ctx.shadowColor = player.weapon.color;
  ctx.shadowBlur = 10;
  ctx.fillRect(4 + kick, -5, 24, 10);
  ctx.strokeRect(4 + kick, -5, 24, 10);
  // Weapon neon barrel core
  ctx.fillStyle = player.weapon.color;
  ctx.fillRect(10 + kick, -2, 14, 4);

  if (player.muzzleFlash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = player.weapon.color;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(30 + kick, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, sprites, time) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const hit = e.flash > 0;

  ctx.save();
  // Telegraph laser for turret
  if (e.type === 'turret' && e.telegraph > 0) {
    ctx.strokeStyle = `rgba(255, 42, 133, ${0.25 + e.telegraph * 0.7})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(e.aimAngle) * 340, cy + Math.sin(e.aimAngle) * 340);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Elite golden aura ring
  if (e.elite) {
    ctx.save();
    ctx.strokeStyle = COLORS.gold;
    ctx.globalAlpha = 0.55 + Math.sin(time * 8) * 0.25;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(e.w, e.h) * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (e.isBoss) {
    // Multi-layered Pixel-Neon Boss
    ctx.shadowColor = hit ? '#ffffff' : e.color;
    ctx.shadowBlur = 26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * (e.phase === 2 ? 2.8 : 1.3));
    ctx.strokeStyle = e.phase === 2 ? COLORS.gold : COLORS.pink;
    ctx.lineWidth = 3;
    ctx.strokeRect(-e.w / 2 - 8, -e.h / 2 - 8, e.w + 16, e.h + 16);
    ctx.restore();

    ctx.fillStyle = hit ? '#ffffff' : '#1b1130';
    ctx.strokeStyle = hit ? '#ffffff' : e.color;
    ctx.lineWidth = 4;
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.strokeRect(e.x, e.y, e.w, e.h);

    // Inner armor plates & glowing reactor eyes
    if (!hit) {
      ctx.fillStyle = '#2d1b54';
      ctx.fillRect(e.x + 10, e.y + 10, e.w - 20, 14);
      ctx.fillStyle = e.phase === 2 ? COLORS.gold : COLORS.pink;
      ctx.fillRect(e.x + 18, e.y + 32, 24, 12);
      ctx.fillRect(e.x + e.w - 42, e.y + 32, 24, 12);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(e.x + 26, e.y + 66, e.w - 52, 10);
      // Side vents
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(e.x - 6, cy - 12, 6, 24);
      ctx.fillRect(e.x + e.w, cy - 12, 6, 24);
    }
  } else {
    const key = e.elite ? `${e.type}Elite` : e.type;
    const sp = sprites[key] || sprites.hopper;
    ctx.shadowColor = e.chillTimer > 0 ? COLORS.ice : e.color;
    ctx.shadowBlur = hit ? 18 : 10;
    if (hit) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(e.x, e.y, e.w, e.h);
    } else {
      ctx.drawImage(sp, Math.round(e.x), Math.round(e.y), e.w, e.h);
      if (e.chillTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.fillRect(e.x, e.y, e.w, e.h);
      }
    }
  }

  // Elite Affix Badge
  if (e.elite && e.affix) {
    ctx.shadowBlur = 6;
    ctx.font = '800 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = e.affix.color;
    ctx.fillText(`★ ${e.affix.label}精英`, cx, e.y - 14);
  }

  // Mini HP bar
  if (!e.isBoss && (e.hp < e.maxHp || e.elite)) {
    ctx.shadowBlur = 0;
    const bw = e.w + 6;
    const bx = e.x - 3;
    const by = e.y - 9;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = e.elite ? COLORS.gold : e.color;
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
    ctx.shadowBlur = isEnemy ? 12 : 16;

    // Motion trail
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = b.r * 1.15;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.028, b.y - b.vy * 0.028);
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

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_H * 0.42,
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_W * 0.65
  );
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(4,2,12,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

export function renderMinimap(ctx, floor, currentRoom) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cellW = 20;
  const cellH = 14;
  const gap = 5;
  const cx = w / 2 - cellW / 2;
  const cy = h / 2 - cellH / 2;

  const hitBoxes = [];
  const positions = new Map();

  for (const room of floor.rooms.values()) {
    const adjacentToVisited = Object.values(room.doors).some((id) => floor.rooms.get(id)?.visited);
    if (!room.visited && !adjacentToVisited) continue;
    const rx = cx + (room.gx - currentRoom.gx) * (cellW + gap);
    const ry = cy + (room.gy - currentRoom.gy) * (cellH + gap);
    if (rx + cellW < 0 || rx > w || ry + cellH < 0 || ry > h) continue;
    positions.set(room.id, { room, rx, ry });
  }

  // Draw corridor connectors first
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.35)';
  ctx.lineWidth = 2;
  for (const { room, rx, ry } of positions.values()) {
    for (const targetId of Object.values(room.doors)) {
      const t = positions.get(targetId);
      if (!t || room.id > targetId) continue;
      ctx.beginPath();
      ctx.moveTo(rx + cellW / 2, ry + cellH / 2);
      ctx.lineTo(t.rx + cellW / 2, t.ry + cellH / 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Draw room cells
  for (const { room, rx, ry } of positions.values()) {
    ctx.save();
    let fill = room.visited ? '#221a45' : '#120d26';
    let stroke = room.visited ? '#5a5096' : '#322a54';

    if (room.type === ROOM_TYPES.BOSS) stroke = COLORS.red;
    else if (room.type === ROOM_TYPES.TREASURE) stroke = COLORS.gold;
    else if (room.type === ROOM_TYPES.SHOP) stroke = COLORS.violet;
    else if (room.isEliteRoom) stroke = COLORS.orange;

    if (room.id === currentRoom.id) {
      fill = 'rgba(0, 245, 255, 0.38)';
      stroke = COLORS.cyan;
    }

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = room.id === currentRoom.id ? 2 : 1.2;
    ctx.fillRect(rx, ry, cellW, cellH);
    ctx.strokeRect(rx, ry, cellW, cellH);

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
        : room.isEliteRoom
        ? '⚡'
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
