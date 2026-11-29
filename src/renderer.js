import {
  CANVAS_W,
  CANVAS_H,
  WALL,
  DOOR_W,
  DOOR_H,
  COLORS,
  ROOM_TYPES,
} from './constants.js';
import { getSprites } from './sprites.js';
import { getAsset } from './assets.js';

export function getDoorRect(dir, room) {
  const W = room ? room.width : CANVAS_W;
  const H = room ? room.height : CANVAS_H;
  const midX = W / 2;
  const midY = H - WALL - 165;
  if (dir === 'left') return { x: 8, y: midY - DOOR_H / 2, w: WALL - 8, h: DOOR_H };
  if (dir === 'right') return { x: W - WALL, y: midY - DOOR_H / 2, w: WALL - 8, h: DOOR_H };
  if (dir === 'up') return { x: midX - DOOR_W / 2, y: 8, w: DOOR_W, h: WALL - 8 };
  return { x: midX - DOOR_W / 2, y: H - WALL, w: DOOR_W, h: WALL - 8 };
}

export function getLaserState(laser, time) {
  const t = ((time + laser.phase) % laser.period) / laser.period;
  if (t < 0.48) return 'off';
  if (t < 0.68) return 'warn';
  return 'active';
}

export function renderGame(ctx, state) {
  const { room, floor, player, bullets, enemyBullets, bombs, particles, time, shake, mouse, camera } = state;
  const sprites = getSprites();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const sx = shake.mag > 0.2 ? (Math.random() - 0.5) * shake.mag * 2 : 0;
  const sy = shake.mag > 0.2 ? (Math.random() - 0.5) * shake.mag * 2 : 0;

  // 1. Parallax Pixel-Art Background (Screen-space parallax driven by camera!)
  drawParallaxBackdrop(ctx, room, floor, camera, time);

  // --- ENTER WORLD SPACE (Camera Transform) ---
  ctx.save();
  ctx.translate(Math.round(-camera.x + sx), Math.round(-camera.y + sy));

  // 2. Room Interior Architecture, Props, Signs & Outer Walls
  drawRoomInteriorAndWalls(ctx, room, floor, sprites, time);

  // 3. Doors
  drawDoors(ctx, room, floor.rooms, time);

  // 4. Platforms, Moving Lifts, Solid Cover, Jump Pads, Timed Lasers
  drawPlatforms(ctx, room, floor.theme, time);
  drawSolids(ctx, room, floor.theme);
  drawJumpPads(ctx, room, time);
  drawLasers(ctx, room, time);

  // 5. Shopkeeper NPC or Hub Interactive Sanctuary Facilities
  if (room.type === ROOM_TYPES.SHOP) {
    drawShopkeeper(ctx, room, sprites, time);
  }
  if (room.type === ROOM_TYPES.HUB) {
    drawHubWorld(ctx, room, player, state.meta, time);
  }

  // 6. Boss Portal (with E-key prompt!)
  if (room.portal) {
    drawPortal(ctx, room.portal, player, time);
  }

  // 7. Crates & Explosive Barrels
  drawCratesAndBarrels(ctx, room, sprites, time);

  // 8. Terminals, Event Nodes, Trial Pillar, Shop Items & Dropped Weapons
  drawTerminalsAndSpecials(ctx, room, player, sprites, time);

  // 9. Pickups
  drawPickups(ctx, room, time);

  // 10. Particles / Casings / Lightning / Rings / Floating Text
  particles.draw(ctx);

  // 11. Trailing Eggs, Hatched Pets & Orbital Blades
  drawEggsPetsAndBlades(ctx, player, time);

  // 12. Enemies & Boss (with Warp-in Telegraphs, Directional Shields & Sniper Lasers!)
  for (const e of room.enemies) {
    drawEnemy(ctx, e, sprites, time);
  }

  // 13. Player (High-craft Pixel Hero + Unique Pixel Weapon!)
  drawPlayer(ctx, player, mouse, sprites, time);

  // 14. Bombs & Projectiles
  for (const b of bombs) drawBomb(ctx, b, time);
  drawBullets(ctx, bullets, false);
  drawBullets(ctx, enemyBullets, true);

  // 15. Reflective Floor Glow
  drawFloorReflection(ctx, room, player, floor.theme, time);

  ctx.restore();
  // --- EXIT WORLD SPACE ---

  // 16. Screen-space Crosshair, Vignette & Transition Flash
  drawCrosshair(ctx, mouse.screenX, mouse.screenY, player.weapon.color);
  drawVignette(ctx);

  if (state.transitionAlpha > 0.01) {
    ctx.fillStyle = `rgba(8, 4, 20, ${state.transitionAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.restore();
}

function drawParallaxBackdrop(ctx, room, floor, camera, time) {
  const bgImg =
    room.type === ROOM_TYPES.HUB
      ? getAsset('bgHub')
      : room.type === ROOM_TYPES.BOSS
      ? getAsset('bgBoss')
      : getAsset('bgUndercity');
  const theme = floor.theme;

  if (bgImg) {
    // Parallax pan across the room cleanly with subtle zoom for seamless edge margin
    const maxCamX = Math.max(1, room.width - CANVAS_W);
    const maxCamY = Math.max(1, room.height - CANVAS_H);
    const px = (camera.x / maxCamX) * 110;
    const py = (camera.y / maxCamY) * 56;
    ctx.drawImage(bgImg, -px, -py, CANVAS_W + 120, CANVAS_H + 64);

    // Floor theme color tint veil so different floors feel visually distinct while preserving detail
    ctx.save();
    ctx.fillStyle = theme.tint;
    ctx.globalAlpha = room.type === ROOM_TYPES.HUB ? 0.16 : room.type === ROOM_TYPES.BOSS ? 0.25 : 0.32;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, '#05030d');
    grad.addColorStop(0.55, theme.tint);
    grad.addColorStop(1, '#140b2a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // Subtle falling neon rain streaks in background
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.08;
  ctx.lineWidth = 1;
  for (let i = 0; i < 28; i++) {
    const rx = ((i * 93 - camera.x * 0.25 + time * 30) % CANVAS_W + CANVAS_W) % CANVAS_W;
    const ry = ((i * 127 + time * 220) % CANVAS_H + CANVAS_H) % CANVAS_H;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + 24);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoomInteriorAndWalls(ctx, room, floor, sprites, time) {
  const theme = floor.theme;
  const W = room.width;
  const H = room.height;

  // Decorative background club props along the bottom floor
  if (room.bgProps) {
    ctx.save();
    ctx.globalAlpha = 0.78;
    for (const prop of room.bgProps) {
      const sp = sprites[prop.kind];
      if (sp) ctx.drawImage(sp, prop.x, prop.y);
    }
    ctx.restore();
  }

  // Volumetric Spotlight Cone in Special Rooms
  if (
    room.type === ROOM_TYPES.TREASURE ||
    room.type === ROOM_TYPES.SHOP ||
    room.type === ROOM_TYPES.EVENT ||
    room.type === ROOM_TYPES.CHALLENGE ||
    room.type === ROOM_TYPES.BOSS
  ) {
    ctx.save();
    const coneColor =
      room.type === ROOM_TYPES.TREASURE
        ? 'rgba(255, 214, 10, 0.08)'
        : room.type === ROOM_TYPES.SHOP
        ? 'rgba(168, 85, 247, 0.09)'
        : room.type === ROOM_TYPES.EVENT
        ? 'rgba(236, 72, 153, 0.09)'
        : 'rgba(255, 42, 133, 0.08)';
    ctx.fillStyle = coneColor;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 48, room.top);
    ctx.lineTo(W / 2 + 48, room.top);
    ctx.lineTo(W / 2 + 290, room.bottom);
    ctx.lineTo(W / 2 - 290, room.bottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Ambient Drifting Neon Dust
  ctx.save();
  for (const sp of room.sparks || []) {
    const span = room.bottom - room.top;
    const sy = room.top + ((((sp.y + sp.vy * time - room.top) % span) + span) % span);
    const sx = sp.x + Math.sin(time * 1.4 + sp.phase) * 16;
    ctx.globalAlpha = 0.28 + 0.24 * Math.sin(time * 3 + sp.phase);
    ctx.fillStyle = sp.phase > 3.1 ? theme.accent : theme.secondary;
    ctx.fillRect(sx, sy, sp.size, sp.size);
  }
  ctx.restore();

  // Glowing Neon Wall Sign (skip in Hub since drawHubWorld renders a bespoke Sanctuary banner)
  if (room.type !== ROOM_TYPES.HUB && room.neonSign) {
    const flicker = Math.sin(time * 22) > -0.92 ? 1 : 0.42;
    const signColor =
      room.type === ROOM_TYPES.BOSS
        ? COLORS.pink
        : room.type === ROOM_TYPES.TREASURE
        ? COLORS.gold
        : room.type === ROOM_TYPES.SHOP
        ? COLORS.violet
        : room.type === ROOM_TYPES.EVENT
        ? COLORS.pink
        : room.type === ROOM_TYPES.CHALLENGE
        ? COLORS.orange
        : room.isEliteRoom
        ? COLORS.orange
        : theme.accent;

    ctx.save();
    ctx.globalAlpha = 0.4 * flicker;
    ctx.fillStyle = 'rgba(8, 5, 20, 0.65)';
    ctx.fillRect(W / 2 - 210, room.top + 56, 420, 62);
    ctx.strokeStyle = signColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = signColor;
    ctx.shadowBlur = 22;
    ctx.strokeRect(W / 2 - 210, room.top + 56, 420, 62);
    ctx.font = '900 28px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = signColor;
    ctx.fillText(room.neonSign, W / 2, room.top + 98);
    ctx.restore();
  }

  // Start room wall graffiti tutorial
  if (room.type === ROOM_TYPES.START) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 5, 20, 0.55)';
    ctx.fillRect(W / 2 - 335, room.top + 132, 670, 50);
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillStyle = '#9be8ff';
    ctx.fillText(
      'A / D 移动 · W / 空格 多段跳 · S 下穿/进下门 · SHIFT/右键/C 冲刺 · 绿色跳板高跳',
      W / 2,
      room.top + 153
    );
    ctx.fillStyle = '#ffb3d9';
    ctx.fillText(
      '左键射击 · Q/1-5 切枪 · X 卸下武器 · E 交互终端/商店/事件/传送门 · TAB 构筑与羁绊',
      W / 2,
      room.top + 173
    );
    ctx.restore();
  }

  // Outer Textured Cyber-Brick Perimeter Walls
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(0, 0, W, WALL);
  ctx.fillRect(0, room.bottom, W, WALL);
  ctx.fillRect(0, 0, WALL, H);
  ctx.fillRect(room.right, 0, WALL, H);

  ctx.fillStyle = 'rgba(54, 42, 108, 0.55)';
  for (let x = 0; x < W; x += 40) {
    ctx.fillRect(x, 0, 2, WALL);
    ctx.fillRect(x + 20, room.bottom, 2, WALL);
  }
  for (let y = 0; y < H; y += 36) {
    ctx.fillRect(0, y, WALL, 2);
    ctx.fillRect(room.right, y + 18, WALL, 2);
  }

  // Inner Neon Border
  const trimCol = room.locked ? COLORS.pink : theme.accent;
  ctx.save();
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 3;
  ctx.shadowColor = trimCol;
  ctx.shadowBlur = 14;
  ctx.strokeRect(room.left, room.top, room.right - room.left, room.bottom - room.top);
  ctx.restore();
}

function drawFloorReflection(ctx, room, player, theme, time) {
  const cx = player.x + player.w / 2;
  ctx.save();
  const sheen = ctx.createLinearGradient(0, room.bottom - 20, 0, room.bottom);
  sheen.addColorStop(0, 'rgba(0, 245, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 245, 255, 0.13)');
  ctx.fillStyle = sheen;
  ctx.fillRect(room.left, room.bottom - 20, room.right - room.left, 20);

  const distToFloor = Math.max(0, room.bottom - (player.y + player.h));
  const strength = Math.max(0.08, 0.36 - distToFloor * 0.0007);
  ctx.globalAlpha = strength * (0.9 + Math.sin(time * 8) * 0.1);
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.ellipse(cx, room.bottom - 2, 26, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShopkeeper(ctx, room, sprites, time) {
  const bob = Math.sin(time * 3.5) * 3;
  const cx = room.width / 2;
  const cy = room.bottom - 315;
  ctx.save();
  ctx.fillStyle = '#1d143d';
  ctx.fillRect(cx - 88, cy - 26, 176, 26);
  ctx.strokeStyle = COLORS.violet;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.violet;
  ctx.shadowBlur = 12;
  ctx.strokeRect(cx - 88, cy - 26, 176, 26);
  const sp = sprites.shopkeeper;
  ctx.drawImage(sp, cx - sp.width / 2, cy - 26 - sp.height + 8 + bob);
  ctx.shadowBlur = 0;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText('“挑点硬货吧，夜城行者！”', cx, cy - 78 + bob);
  ctx.restore();
}

function getDoorColor(targetRoom) {
  if (!targetRoom) return COLORS.cyan;
  if (targetRoom.type === ROOM_TYPES.BOSS) return COLORS.red;
  if (targetRoom.type === ROOM_TYPES.TREASURE) return COLORS.gold;
  if (targetRoom.type === ROOM_TYPES.SHOP) return COLORS.violet;
  if (targetRoom.type === ROOM_TYPES.EVENT) return COLORS.pink;
  if (targetRoom.type === ROOM_TYPES.CHALLENGE) return COLORS.orange;
  if (targetRoom.isEliteRoom) return COLORS.orange;
  return COLORS.cyan;
}

function drawDoors(ctx, room, allRooms, time) {
  for (const [dir, targetId] of Object.entries(room.doors)) {
    const rect = getDoorRect(dir, room);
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
      const pulse = 0.6 + Math.sin(time * 5) * 0.35;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = baseColor;
      ctx.font = '900 17px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        targetRoom?.type === ROOM_TYPES.BOSS
          ? '☠'
          : targetRoom?.type === ROOM_TYPES.TREASURE
          ? '★'
          : targetRoom?.type === ROOM_TYPES.SHOP
          ? '$'
          : targetRoom?.type === ROOM_TYPES.EVENT
          ? '✦'
          : targetRoom?.type === ROOM_TYPES.CHALLENGE
          ? '⚔'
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
        ctx.font = '800 11px "Segoe UI", sans-serif';
        ctx.fillText('按 S 进入下层', rect.x + rect.w / 2, rect.y - 12);
      }
    }
    ctx.restore();
  }
}

function drawPlatforms(ctx, room, theme, time) {
  const drawOne = (p, isMoving) => {
    ctx.save();
    ctx.fillStyle = isMoving ? '#25174a' : '#181234';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    ctx.fillStyle = isMoving ? COLORS.gold : '#312661';
    ctx.fillRect(p.x, p.y, 8, p.h);
    ctx.fillRect(p.x + p.w - 8, p.y, 8, p.h);

    ctx.fillStyle = '#0f0a24';
    for (let rx = p.x + 14; rx < p.x + p.w - 14; rx += 16) {
      ctx.fillRect(rx, p.y + 6, 8, 4);
    }

    const glowCol = isMoving ? COLORS.gold : theme.accent;
    ctx.fillStyle = glowCol;
    ctx.shadowColor = glowCol;
    ctx.shadowBlur = 12;
    ctx.fillRect(p.x, p.y, p.w, 3);

    if (isMoving) {
      const flicker = 6 + Math.sin(time * 28) * 3;
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(p.x + 18, p.y + p.h, 14, flicker);
      ctx.fillRect(p.x + p.w - 32, p.y + p.h, 14, flicker);
    }
    ctx.restore();
  };

  for (const p of room.platforms) drawOne(p, false);
  for (const mp of room.movingPlatforms || []) drawOne(mp, true);
}

function drawSolids(ctx, room, theme) {
  for (const s of room.solids || []) {
    ctx.save();
    ctx.fillStyle = '#1b143b';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = 'rgba(255, 214, 10, 0.24)';
    for (let y = s.y + 8; y < s.y + s.h - 8; y += 18) {
      ctx.fillRect(s.x + 4, y, s.w - 8, 5);
    }
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 10;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.restore();
  }
}

function drawJumpPads(ctx, room, time) {
  for (const pad of room.jumpPads || []) {
    const bounce = pad.flash > 0 ? 5 : 0;
    ctx.save();
    ctx.fillStyle = '#14262b';
    ctx.fillRect(pad.x, pad.y - bounce, pad.w, pad.h + bounce);
    ctx.fillStyle = COLORS.lime;
    ctx.shadowColor = COLORS.lime;
    ctx.shadowBlur = pad.flash > 0 ? 22 : 12;
    ctx.fillRect(pad.x + 3, pad.y - bounce, pad.w - 6, 4);

    const rise = (time * 26) % 18;
    ctx.globalAlpha = 0.85 - rise / 22;
    ctx.font = '900 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲', pad.x + pad.w / 2, pad.y - 6 - rise);
    ctx.restore();
  }
}

function drawLasers(ctx, room, time) {
  for (const l of room.lasers || []) {
    const st = getLaserState(l, time);
    ctx.save();
    ctx.fillStyle = '#2d1b4e';
    ctx.fillRect(l.x - 8, l.y - 4, 10, l.h + 4);
    ctx.fillRect(l.x + l.w - 2, l.y - 4, 10, l.h + 4);

    if (st === 'warn') {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y + l.h / 2);
      ctx.lineTo(l.x + l.w, l.y + l.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (st === 'active') {
      ctx.fillStyle = COLORS.red;
      ctx.shadowColor = COLORS.red;
      ctx.shadowBlur = 18;
      ctx.fillRect(l.x, l.y + 1, l.w, l.h - 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(l.x, l.y + l.h / 2 - 2, l.w, 4);
    }
    ctx.restore();
  }
}

function drawPortal(ctx, portal, player, time) {
  const dist = Math.hypot(player.x + player.w / 2 - portal.x, player.y + player.h / 2 - portal.y);
  const near = dist < 82;

  ctx.save();
  ctx.translate(portal.x, portal.y);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(time * (1.2 + i * 0.5) * (i % 2 === 0 ? 1 : -1));
    ctx.strokeStyle = i === 0 ? COLORS.cyan : i === 1 ? COLORS.pink : COLORS.gold;
    ctx.lineWidth = near ? 4 : 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = near ? 24 : 16;
    ctx.beginPath();
    ctx.ellipse(0, 0, 36 - i * 8, 50 - i * 10, 0, 0, Math.PI * 1.6);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.font = '800 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = near ? COLORS.lime : COLORS.cyan;
  ctx.shadowColor = near ? COLORS.lime : COLORS.cyan;
  ctx.shadowBlur = 12;
  ctx.fillText(near ? '▶ 按 E 潜入下一层街区 ◀' : '深渊传送门（靠近按 E 进入）', portal.x, portal.y - 66);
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

function drawTerminalsAndSpecials(ctx, room, player, sprites, time) {
  const bob = Math.sin(time * 4) * 5;
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;

  for (const term of room.terminals) {
    const dist = Math.hypot(pcx - term.x, pcy - term.y);
    ctx.save();
    ctx.fillStyle = '#1b143b';
    ctx.fillRect(term.x - 24, term.y + 4, 48, 40);
    ctx.strokeStyle = term.used ? '#475569' : COLORS.gold;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = term.used ? 'transparent' : COLORS.gold;
    ctx.shadowBlur = term.used ? 0 : 16;
    ctx.strokeRect(term.x - 24, term.y + 4, 48, 40);

    ctx.fillStyle = term.used ? '#1e293b' : '#0ea5e9';
    ctx.fillRect(term.x - 16, term.y + 12, 32, 18);

    if (!term.used) {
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
      ctx.fillStyle = dist < 82 ? COLORS.lime : '#e2e8f0';
      ctx.fillText(dist < 82 ? '▶ 按 E 开启改造终端 ◀' : '靠近按 E 选择改造', term.x, term.y - 29 + bob);
    } else {
      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('改造已完成', term.x, term.y - 8);
    }
    ctx.restore();
  }

  if (room.eventNode) {
    const ev = room.eventNode;
    const dist = Math.hypot(pcx - ev.x, pcy - ev.y);
    const done = ev.usesLeft <= 0;
    const col = ev.kind === 'blood_altar' ? COLORS.red : ev.kind === 'gacha' ? COLORS.pink : COLORS.cyan;

    ctx.save();
    ctx.fillStyle = '#1f1236';
    ctx.fillRect(ev.x - 28, ev.y, 56, 48);
    ctx.strokeStyle = done ? '#475569' : col;
    ctx.lineWidth = 3;
    ctx.shadowColor = done ? 'transparent' : col;
    ctx.shadowBlur = done ? 0 : 20;
    ctx.strokeRect(ev.x - 28, ev.y, 56, 48);

    ctx.fillStyle = done ? '#475569' : col;
    ctx.font = '900 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ico = ev.kind === 'blood_altar' ? '♥' : ev.kind === 'gacha' ? '🎲' : '⬡';
    ctx.fillText(ico, ev.x, ev.y + 24);

    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 15px "Segoe UI", sans-serif';
    ctx.fillStyle = done ? '#64748b' : col;
    ctx.fillText(ev.title, ev.x, ev.y - 28 + bob * 0.5);

    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillStyle = done ? '#64748b' : dist < 84 ? COLORS.lime : '#e2e8f0';
    ctx.fillText(
      done ? '事件已结束' : `${ev.subtitle}${ev.usesLeft > 1 ? ` (剩${ev.usesLeft}次)` : ''}`,
      ev.x,
      ev.y - 10 + bob * 0.5
    );
    ctx.restore();
  }

  if (room.trialPillar) {
    const tp = room.trialPillar;
    const dist = Math.hypot(pcx - tp.x, pcy - tp.y);
    const active = tp.state === 'active';
    const done = tp.state === 'done';
    const col = done ? '#64748b' : active ? COLORS.pink : COLORS.orange;

    ctx.save();
    ctx.fillStyle = '#241438';
    ctx.fillRect(tp.x - 22, tp.y, 44, 48);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.shadowColor = col;
    ctx.shadowBlur = done ? 0 : 18;
    ctx.strokeRect(tp.x - 22, tp.y, 44, 48);
    ctx.fillStyle = col;
    ctx.font = '900 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚔', tp.x, tp.y + 32);

    ctx.font = '800 13px "Segoe UI", sans-serif';
    if (tp.state === 'idle') {
      ctx.fillStyle = dist < 84 ? COLORS.lime : COLORS.gold;
      ctx.fillText('超频试炼柱 · 按 E 开启双波次挑战（双倍大奖）', tp.x, tp.y - 14 + bob * 0.6);
    } else if (active) {
      ctx.fillStyle = COLORS.pink;
      ctx.fillText(`试炼进行中 · 第 ${tp.wave} / 2 波`, tp.x, tp.y - 14);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('试炼已完成！', tp.x, tp.y - 12);
    }
    ctx.restore();
  }

  for (const dw of room.droppedWeapons || []) {
    const dist = Math.hypot(pcx - dw.x, pcy - dw.y);
    const sp = sprites.weapons[dw.weapon.id];
    ctx.save();
    ctx.shadowColor = dw.weapon.color;
    ctx.shadowBlur = 16;
    if (sp) ctx.drawImage(sp, dw.x - sp.width / 2, dw.y - sp.height / 2 + bob * 0.8);
    ctx.font = '800 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = dw.weapon.color;
    ctx.fillText(`${dw.weapon.name} Lv.${dw.weapon.level}`, dw.x, dw.y - 22 + bob * 0.8);
    if (dist < 64) {
      ctx.fillStyle = COLORS.lime;
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText('按 E 重新装备', dw.x, dw.y - 36 + bob * 0.8);
    }
    ctx.restore();
  }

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

    if (dist < 68) {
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
  const aimAngle = Math.atan2(mouse.worldY - cy, mouse.worldX - cx);
  const facing = Math.cos(aimAngle) >= 0 ? 1 : -1;

  const heroImg = getAsset('hero');

  ctx.save();
  if (heroImg) {
    // Dynamic procedural run bob / squash-stretch on high-detail 32-bit pixel sprite!
    const running = player.grounded && Math.abs(player.vx) > 25;
    const bob = running ? Math.abs(Math.sin(time * 16)) * -4 : Math.sin(time * 4.5) * 1.2;
    const tilt = running ? Math.sin(time * 16) * 0.06 : !player.grounded ? (player.vy < 0 ? -0.08 : 0.08) : 0;
    const drawH = 54;
    const drawW = Math.round((heroImg.width / heroImg.height) * drawH);

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(player.y + player.h + bob));
    ctx.rotate(tilt);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.shadowColor = player.dashTimer > 0 ? COLORS.pink : COLORS.cyan;
    ctx.shadowBlur = player.dashTimer > 0 ? 22 : 10;
    ctx.drawImage(heroImg, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  } else {
    const dirSet = facing >= 0 ? sprites.player.right : sprites.player.left;
    let sp = dirSet.idle;
    if (!player.grounded) sp = dirSet.jump;
    else if (Math.abs(player.vx) > 25) sp = dirSet.run[Math.floor(time * 12) % dirSet.run.length];
    ctx.drawImage(sp, Math.round(cx - sp.width / 2), Math.round(player.y + player.h - sp.height));
  }

  // Unique Pixel-Art Weapon rotating smoothly toward cursor
  const wSprite = sprites.weapons[player.weapon.id];
  ctx.translate(cx, cy + 4);
  ctx.rotate(aimAngle);
  if (facing < 0) ctx.scale(1, -1);
  const kick = player.muzzleFlash > 0 ? -5 : 0;
  ctx.shadowColor = player.weapon.color;
  ctx.shadowBlur = 12;
  if (wSprite) {
    ctx.drawImage(wSprite, 4 + kick, -wSprite.height / 2);
  }

  if (player.muzzleFlash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = player.weapon.color;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(36 + kick, -1, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, sprites, time) {
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;

  // Fair Warp-In Teleport Column Telegraph!
  if (e.spawnDelay > 0) {
    const progress = 1 - e.spawnDelay / 0.78;
    ctx.save();
    ctx.globalAlpha = 0.25 + progress * 0.6;
    ctx.fillStyle = e.color;
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 18;
    const beamW = Math.max(4, e.w * (1 - progress * 0.55));
    ctx.fillRect(cx - beamW / 2, e.y - 120, beamW, e.h + 120);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(8, (1 - progress) * 44), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const hit = e.flash > 0;

  ctx.save();
  // Turret laser sight
  if (e.type === 'turret' && e.telegraph > 0) {
    ctx.strokeStyle = `rgba(255, 42, 133, ${0.25 + e.telegraph * 0.7})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(e.aimAngle) * 380, cy + Math.sin(e.aimAngle) * 380);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Sniper long-range laser sight!
  if (e.type === 'sniper' && (e.sniperState === 'track' || e.sniperState === 'lock')) {
    const ang = e.sniperState === 'lock' ? e.lockedAngle : e.aimAngle;
    const locked = e.sniperState === 'lock';
    ctx.strokeStyle = locked ? '#ffffff' : COLORS.red;
    ctx.shadowColor = COLORS.red;
    ctx.shadowBlur = locked ? 18 : 8;
    ctx.lineWidth = locked ? 3 : 1.5;
    if (!locked) ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 950, cy + Math.sin(ang) * 950);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (e.elite) {
    ctx.save();
    ctx.strokeStyle = COLORS.gold;
    ctx.globalAlpha = 0.55 + Math.sin(time * 8) * 0.25;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(e.w, e.h) * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (e.isBoss) {
    const bossImg = getAsset('boss');
    const accent = e.phase === 2 ? COLORS.gold : COLORS.pink;
    const hover = Math.sin(time * 4) * 5;
    if (bossImg && !hit) {
      const drawW = 176;
      const drawH = Math.round((bossImg.height / bossImg.width) * drawW);
      ctx.shadowColor = accent;
      ctx.shadowBlur = e.phase === 2 ? 32 : 20;
      ctx.drawImage(bossImg, Math.round(cx - drawW / 2), Math.round(cy - drawH / 2 + hover), drawW, drawH);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 24;
      ctx.fillRect(e.x, e.y + hover, e.w, e.h);
    }
  } else if (e.type === 'shield_knight') {
    const skImg = getAsset('shieldKnight');
    ctx.shadowColor = e.chillTimer > 0 ? COLORS.ice : '#38bdf8';
    ctx.shadowBlur = hit ? 20 : 12;
    if (hit) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(e.x, e.y, e.w, e.h);
    } else if (skImg) {
      ctx.save();
      ctx.translate(cx, cy);
      if (e.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(skImg, -e.w * 0.65, -e.h * 0.58, e.w * 1.3, e.h * 1.15);
      ctx.restore();
    } else {
      ctx.fillStyle = '#251a48';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.fillRect(e.x, e.y, e.w, e.h);
      ctx.strokeRect(e.x, e.y, e.w, e.h);
    }
    // Glowing Directional Front Energy Shield Arc!
    ctx.save();
    ctx.strokeStyle = '#00f5ff';
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 5;
    ctx.beginPath();
    const sx = cx + e.facing * (e.w * 0.56);
    ctx.moveTo(sx, e.y + 2);
    ctx.lineTo(sx, e.y + e.h - 2);
    ctx.stroke();
    ctx.restore();
  } else if (e.type === 'sniper') {
    const snImg = getAsset('sniper');
    ctx.shadowColor = e.chillTimer > 0 ? COLORS.ice : COLORS.red;
    ctx.shadowBlur = hit ? 20 : 12;
    if (hit) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(e.x, e.y, e.w, e.h);
    } else if (snImg) {
      ctx.save();
      ctx.translate(cx, cy);
      if (Math.cos(e.aimAngle) < 0) ctx.scale(-1, 1);
      ctx.drawImage(snImg, -e.w * 0.72, -e.h * 0.6, e.w * 1.44, e.h * 1.2);
      ctx.restore();
    } else {
      ctx.fillStyle = '#26102b';
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, e.y);
      ctx.lineTo(e.x + e.w, cy);
      ctx.lineTo(cx, e.y + e.h);
      ctx.lineTo(e.x, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const key = e.elite ? `${e.type}Elite` : e.type;
    let sp = sprites[key] || sprites.hopper[0];
    if (Array.isArray(sp)) sp = sp[Math.floor(time * 6) % sp.length];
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

  if (e.elite && e.affix) {
    ctx.shadowBlur = 6;
    ctx.font = '800 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = e.affix.color;
    ctx.fillText(`★ ${e.affix.label}精英`, cx, e.y - 14);
  }

  if (!e.isBoss && (e.hp < e.maxHp || e.elite)) {
    ctx.shadowBlur = 0;
    const bw = e.w + 6;
    const bx = e.x - 3;
    const by = e.y - 9;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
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

    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = b.r * 1.15;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.028, b.y - b.vy * 0.028);
    ctx.stroke();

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

function drawCrosshair(ctx, x, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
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
    CANVAS_H * 0.46,
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_W * 0.68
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

  for (const { room, rx, ry } of positions.values()) {
    ctx.save();
    let fill = room.visited ? '#221a45' : '#120d26';
    let stroke = room.visited ? '#5a5096' : '#322a54';

    if (room.type === ROOM_TYPES.BOSS) stroke = COLORS.red;
    else if (room.type === ROOM_TYPES.TREASURE) stroke = COLORS.gold;
    else if (room.type === ROOM_TYPES.SHOP) stroke = COLORS.violet;
    else if (room.type === ROOM_TYPES.EVENT) stroke = COLORS.pink;
    else if (room.type === ROOM_TYPES.CHALLENGE) stroke = COLORS.orange;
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
      room.type === ROOM_TYPES.HUB
        ? '🏠'
        : room.type === ROOM_TYPES.BOSS
        ? '☠'
        : room.type === ROOM_TYPES.TREASURE
        ? '★'
        : room.type === ROOM_TYPES.SHOP
        ? '$'
        : room.type === ROOM_TYPES.EVENT
        ? '✦'
        : room.type === ROOM_TYPES.CHALLENGE
        ? '⚔'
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

// =========================================================
// UNDERCITY HUB WORLD RENDERER (5 Evolving Facilities + Dummy + Dive Gate)
// =========================================================
function drawHubWorld(ctx, room, player, meta, time) {
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;
  const floorY = room.bottom;

  // Hub overhead neon banner sign
  ctx.save();
  const bx = room.width / 2;
  const by = room.top + 48;
  ctx.fillStyle = 'rgba(10, 7, 26, 0.72)';
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(bx - 240, by - 22, 480, 44);
  ctx.strokeRect(bx - 240, by - 22, 480, 44);
  ctx.font = '900 18px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.cyan;
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 12;
  ctx.fillText('PULSE SANCTUARY // 脉冲夜城地下据点', bx, by + 2);
  ctx.shadowBlur = 0;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.fillStyle = '#cbd5f5';
  ctx.fillText('走近任意设施按 E 建造与经营 · 收集脉冲核心升级家园 · 前往最右侧闸门潜入地牢', bx, by + 17);
  ctx.restore();

  // 5 Buildable & Upgradeable Facilities
  for (const fac of room.hubFacilities || []) {
    const x = fac.x;
    const lv = fac.level || 0;
    const near = Math.hypot(pcx - x, pcy - fac.y) < 84;

    ctx.save();

    // Spotlight when nearby or built
    if (lv > 0 || near) {
      const grad = ctx.createRadialGradient(x, floorY - 40, 8, x, floorY - 40, near ? 95 : 70);
      grad.addColorStop(0, lv > 0 ? `${fac.color}33` : 'rgba(255, 214, 10, 0.2)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 100, floorY - 140, 200, 140);
    }

    if (lv === 0) {
      // Holographic unbuilt blueprint pad
      ctx.strokeStyle = near ? COLORS.gold : 'rgba(0, 245, 255, 0.5)';
      ctx.lineWidth = near ? 2.5 : 1.5;
      ctx.setLineDash([6, 4]);
      ctx.fillStyle = 'rgba(12, 10, 30, 0.58)';
      ctx.fillRect(x - 52, floorY - 94, 104, 94);
      ctx.strokeRect(x - 52, floorY - 94, 104, 94);
      ctx.setLineDash([]);

      // Blueprint icon & construction label
      ctx.font = '26px "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.65 + Math.sin(time * 3.5) * 0.2;
      ctx.fillText(fac.icon, x, floorY - 48);
      ctx.globalAlpha = 1;
      ctx.font = '800 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`待建造 (${fac.costs[0]}核心)`, x, floorY - 14);
    } else {
      // Built pixel-cyber station tailored per facility!
      drawFacilityProp(ctx, fac, floorY, lv, time);
    }

    // Facility Nameplate + Stars
    const tagY = floorY - 112;
    ctx.fillStyle = 'rgba(10, 8, 28, 0.86)';
    ctx.strokeStyle = lv > 0 ? fac.color : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = near ? 2 : 1;
    ctx.fillRect(x - 58, tagY - 18, 116, 22);
    ctx.strokeRect(x - 58, tagY - 18, 116, 22);
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = lv > 0 ? '#ffffff' : '#cbd5f5';
    const stars = lv > 0 ? ' ' + '★'.repeat(lv) : '';
    ctx.fillText(`${fac.shortName}${stars}`, x, tagY - 3);

    // Farm harvest ready indicator
    if (fac.id === 'farm' && lv > 0 && ((meta?.farmBank?.cores || 0) > 0 || (meta?.farmBank?.coins || 0) > 0)) {
      const bob = Math.sin(time * 5) * 4;
      ctx.fillStyle = 'rgba(20, 42, 14, 0.92)';
      ctx.strokeStyle = COLORS.lime;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 56, tagY - 44 + bob, 112, 20);
      ctx.strokeRect(x - 56, tagY - 44 + bob, 112, 20);
      ctx.font = '800 10px "Segoe UI", sans-serif';
      ctx.fillStyle = COLORS.lime;
      ctx.fillText(`🌱 可收获 +${meta.farmBank.cores}核`, x, tagY - 30 + bob);
    }

    // Nearby E interact prompt
    if (near) {
      const bob = Math.sin(time * 7) * 3;
      ctx.fillStyle = 'rgba(20, 12, 42, 0.94)';
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.8;
      ctx.fillRect(x - 56, tagY - 68 + bob, 112, 22);
      ctx.strokeRect(x - 56, tagY - 68 + bob, 112, 22);
      ctx.font = '900 11px "Segoe UI", sans-serif';
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(lv === 0 ? '[E] 建造设施' : '[E] 经营 / 升级', x, tagY - 53 + bob);
    }
    ctx.restore();
  }

  // Roaming Hub Pets near Nursery
  for (const pet of room.hubPets || []) {
    ctx.save();
    ctx.shadowColor = pet.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = pet.color;
    ctx.beginPath();
    ctx.arc(pet.x, pet.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(pet.x - 4, pet.y - 2, 3, 3);
    ctx.fillRect(pet.x + 1, pet.y - 2, 3, 3);
    ctx.restore();
  }

  // Cyber Training Dummy on Upper-Right Platform
  if (room.trainingDummy) {
    const d = room.trainingDummy;
    const sway = Math.sin(time * 42) * d.wobble * 9;
    ctx.save();
    ctx.translate(d.x + d.w / 2, d.y + d.h);
    ctx.rotate(sway * 0.025);

    // Base stand
    ctx.fillStyle = '#334155';
    ctx.fillRect(-16, -6, 32, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-4, -22, 8, 16);

    // Torso target
    ctx.fillStyle = d.hitFlash > 0 ? '#ffffff' : '#1e1b4b';
    ctx.strokeStyle = d.hitFlash > 0 ? COLORS.gold : COLORS.pink;
    ctx.lineWidth = 2;
    ctx.fillRect(-15, -48, 30, 28);
    ctx.strokeRect(-15, -48, 30, 28);

    // Target bullseye ring
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -34, 7, 0, Math.PI * 2);
    ctx.stroke();

    // Head
    ctx.fillStyle = d.hitFlash > 0 ? '#ffffff' : '#312e81';
    ctx.fillRect(-10, -60, 20, 12);
    ctx.fillStyle = COLORS.pink;
    ctx.fillRect(-6, -56, 12, 3);
    ctx.restore();

    // DPS readout above dummy
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.fillStyle = d.dps > 0 ? COLORS.gold : '#94a3b8';
    ctx.fillText(d.dps > 0 ? `🎯 靶场 DPS: ${d.dps}` : '🎯 试枪测伤假人', d.x + d.w / 2, d.y - 12);
    ctx.restore();
  }

  // Subway Dive Gate on Far Right
  if (room.diveGate) {
    const g = room.diveGate;
    const nearGate = Math.hypot(pcx - g.x, pcy - g.y) < 92;
    ctx.save();
    // Gate arch
    ctx.fillStyle = '#0e0a24';
    ctx.strokeStyle = nearGate ? COLORS.gold : COLORS.cyan;
    ctx.lineWidth = nearGate ? 3.5 : 2.5;
    ctx.shadowColor = nearGate ? COLORS.gold : COLORS.cyan;
    ctx.shadowBlur = nearGate ? 22 : 14;
    ctx.fillRect(g.x - 46, floorY - 134, 92, 134);
    ctx.strokeRect(g.x - 46, floorY - 134, 92, 134);

    // Animated neon vortex interior
    const vGrad = ctx.createLinearGradient(g.x, floorY - 128, g.x, floorY);
    vGrad.addColorStop(0, 'rgba(0, 245, 255, 0.38)');
    vGrad.addColorStop(0.5, 'rgba(255, 42, 133, 0.34)');
    vGrad.addColorStop(1, 'rgba(10, 6, 26, 0.85)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(g.x - 38, floorY - 126, 76, 124);

    // Animated downward dive chevrons
    ctx.shadowBlur = 0;
    ctx.font = '900 16px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const cy = floorY - 102 + ((i * 28 + time * 42) % 84);
      ctx.fillStyle = `rgba(0, 245, 255, ${0.35 + (i % 2) * 0.4})`;
      ctx.fillText('▼', g.x, cy);
    }

    // Header sign
    ctx.fillStyle = 'rgba(10, 7, 26, 0.92)';
    ctx.strokeStyle = COLORS.pink;
    ctx.lineWidth = 1.5;
    ctx.fillRect(g.x - 62, floorY - 160, 124, 22);
    ctx.strokeRect(g.x - 62, floorY - 160, 124, 22);
    ctx.font = '900 11px "Segoe UI", sans-serif';
    ctx.fillStyle = COLORS.pink;
    ctx.fillText('⚡ 地铁潜入闸门', g.x, floorY - 145);

    if (nearGate) {
      const bob = Math.sin(time * 7) * 3;
      ctx.fillStyle = 'rgba(24, 12, 46, 0.95)';
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.fillRect(g.x - 68, floorY - 190 + bob, 136, 24);
      ctx.strokeRect(g.x - 68, floorY - 190 + bob, 136, 24);
      ctx.fillStyle = COLORS.gold;
      ctx.font = '900 12px "Segoe UI", sans-serif';
      ctx.fillText('[E] 潜入第 1 层地牢', g.x, floorY - 174 + bob);
    }
    ctx.restore();
  }
}

function drawFacilityProp(ctx, fac, floorY, lv, time) {
  const x = fac.x;
  ctx.save();
  if (fac.id === 'farm') {
    // Hydroponic glass pod with glowing neon sprouts
    ctx.fillStyle = '#141e2e';
    ctx.fillRect(x - 52, floorY - 22, 104, 22);
    ctx.fillStyle = 'rgba(16, 48, 36, 0.72)';
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = 2;
    ctx.fillRect(x - 46, floorY - 90, 92, 68);
    ctx.strokeRect(x - 46, floorY - 90, 92, 68);
    // Glowing plants & crystals (more lush per level!)
    const stalks = lv + 2;
    for (let i = 0; i < stalks; i++) {
      const sx = x - 34 + (i * 68) / Math.max(1, stalks - 1);
      const sway = Math.sin(time * 2.5 + i) * 3;
      ctx.strokeStyle = COLORS.lime;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, floorY - 24);
      ctx.lineTo(sx + sway, floorY - 46 - lv * 7);
      ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? COLORS.cyan : COLORS.gold;
      ctx.beginPath();
      ctx.arc(sx + sway, floorY - 48 - lv * 7, 4 + lv, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fac.id === 'bar') {
    // Cyber Neon Bar counter + backlit bottle shelf + cocktail sign
    ctx.fillStyle = '#1a0f2e';
    ctx.strokeStyle = COLORS.pink;
    ctx.lineWidth = 2;
    ctx.fillRect(x - 54, floorY - 42, 108, 42);
    ctx.strokeRect(x - 54, floorY - 42, 108, 42);
    // Countertop neon strip
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(x - 54, floorY - 44, 108, 4);
    // Back shelf & bottles
    ctx.fillStyle = 'rgba(18, 10, 38, 0.85)';
    ctx.fillRect(x - 44, floorY - 92, 88, 46);
    const colors = [COLORS.cyan, COLORS.pink, COLORS.gold, COLORS.lime, COLORS.violet];
    for (let i = 0; i < 3 + lv; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x - 36 + i * 13, floorY - 72, 7, 18);
    }
    // Neon cocktail glass icon
    ctx.font = '20px "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍸', x, floorY - 75 + Math.sin(time * 3) * 2);
  } else if (fac.id === 'armory') {
    // Weapon workbench + glowing cyan holo gun wall
    ctx.fillStyle = '#121830';
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 2;
    ctx.fillRect(x - 52, floorY - 92, 104, 92);
    ctx.strokeRect(x - 52, floorY - 92, 104, 92);
    // Gun silhouettes on rack
    for (let row = 0; row < lv; row++) {
      const ry = floorY - 74 + row * 22;
      ctx.fillStyle = row === 0 ? COLORS.cyan : row === 1 ? COLORS.pink : COLORS.gold;
      ctx.fillRect(x - 34, ry, 46, 7);
      ctx.fillRect(x - 16, ry + 7, 10, 7);
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 50, floorY - 22, 100, 22);
  } else if (fac.id === 'nursery') {
    // Golden translucent incubator dome
    ctx.fillStyle = '#241b12';
    ctx.fillRect(x - 50, floorY - 24, 100, 24);
    ctx.fillStyle = 'rgba(255, 214, 10, 0.14)';
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, floorY - 24, 44, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pulsing eggs inside
    for (let i = 0; i < lv; i++) {
      const ex = x + (i - (lv - 1) / 2) * 24;
      const ey = floorY - 36 + Math.sin(time * 4 + i) * 3;
      ctx.fillStyle = i === 0 ? COLORS.lime : i === 1 ? COLORS.cyan : COLORS.pink;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fac.id === 'lab') {
    // Violet cybernetic cryo-chamber + glowing DNA helix
    ctx.fillStyle = '#181034';
    ctx.strokeStyle = COLORS.violet;
    ctx.lineWidth = 2;
    ctx.fillRect(x - 42, floorY - 96, 84, 96);
    ctx.strokeRect(x - 42, floorY - 96, 84, 96);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
    ctx.fillRect(x - 30, floorY - 84, 60, 66);
    // Animated DNA / pulse strands
    for (let k = 0; k < 6; k++) {
      const y = floorY - 78 + k * 10;
      const off = Math.sin(time * 4 + k * 0.9) * 16;
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.arc(x + off, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.pink;
      ctx.beginPath();
      ctx.arc(x - off, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
