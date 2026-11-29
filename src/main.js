import { CANVAS_W, CANVAS_H, ROOM_LABELS } from './constants.js';
import { audio } from './audio.js';
import { NeonAbyssGame } from './game.js';
import { renderGame, renderMinimap } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');

const hudEl = document.getElementById('hud');
const heartsEl = document.getElementById('hud-hearts');
const coinsEl = document.getElementById('hud-coins');
const bombsEl = document.getElementById('hud-bombs');
const keysEl = document.getElementById('hud-keys');
const petsEl = document.getElementById('hud-pets');
const weaponEl = document.getElementById('hud-weapon-name');
const relicsEl = document.getElementById('hud-relics');
const floorEl = document.getElementById('hud-floor');
const roomTagEl = document.getElementById('hud-room-type');

const bossHudEl = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossPhaseEl = document.getElementById('boss-phase');
const bossFillEl = document.getElementById('boss-hp-fill');

const toastEl = document.getElementById('toast-banner');
const toastTitleEl = document.getElementById('toast-title');
const toastDescEl = document.getElementById('toast-desc');

const startScreen = document.getElementById('screen-start');
const pauseScreen = document.getElementById('screen-pause');
const gameoverScreen = document.getElementById('screen-gameover');
const pauseStatsEl = document.getElementById('pause-stats');
const gameoverStatsEl = document.getElementById('gameover-stats');

let toastTimeout = null;
let minimapHitBoxes = [];
let hudDirty = true;

function showToast(title, desc) {
  toastTitleEl.textContent = title;
  toastDescEl.textContent = desc;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2800);
}

function renderStatsGrid(targetEl, game) {
  targetEl.innerHTML = `
    <div>到达层数：<strong>第 ${game.floor.floorNum} 层</strong></div>
    <div>击败敌人：<strong>${game.stats.kills}</strong></div>
    <div>清理房间：<strong>${game.stats.roomsCleared}</strong></div>
    <div>孵化宠物：<strong>${game.stats.eggsHatched}</strong></div>
    <div>收集道具：<strong>${game.player.relics.length}</strong></div>
    <div>剩余金币：<strong>$${game.player.coins}</strong></div>
  `;
}

const game = new NeonAbyssGame({
  onHudDirty() {
    hudDirty = true;
  },
  onToast(title, desc) {
    showToast(title, desc);
  },
  onBossUpdate(boss) {
    if (!boss) {
      bossHudEl.classList.add('hidden');
      return;
    }
    bossHudEl.classList.remove('hidden');
    bossNameEl.textContent = boss.name;
    bossPhaseEl.textContent = boss.phase === 2 ? 'PHASE II // OVERDRIVE' : 'PHASE I';
    const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
    bossFillEl.style.width = `${pct}%`;
  },
  onStateChange(nextState) {
    startScreen.classList.toggle('hidden', nextState !== 'title');
    pauseScreen.classList.toggle('hidden', nextState !== 'paused');
    gameoverScreen.classList.toggle('hidden', nextState !== 'gameover');
    hudEl.classList.toggle('hidden', nextState === 'title');

    if (nextState === 'paused') {
      renderStatsGrid(pauseStatsEl, game);
    } else if (nextState === 'gameover') {
      bossHudEl.classList.add('hidden');
      renderStatsGrid(gameoverStatsEl, game);
    }
    hudDirty = true;
  },
});

function syncHud() {
  const p = game.player;

  // Hearts + Shields
  let heartsHtml = '';
  for (let i = 0; i < p.maxHp; i++) {
    heartsHtml += `<span class="heart-icon ${i < p.hp ? '' : 'empty'}">♥</span>`;
  }
  for (let s = 0; s < p.shield; s++) {
    heartsHtml += `<span class="heart-icon shield">◆</span>`;
  }
  heartsEl.innerHTML = heartsHtml;

  coinsEl.textContent = String(p.coins);
  bombsEl.textContent = String(p.bombs);
  keysEl.textContent = String(p.keys);
  petsEl.textContent = `${p.eggs.length}蛋 / ${p.pets.length}宠`;
  weaponEl.textContent = `${p.weapon.name} (${p.weaponIndex + 1}/${p.weapons.length})`;

  relicsEl.innerHTML = p.relics
    .map((r) => `<span class="relic-chip" title="${r.desc}">${r.icon} ${r.name}</span>`)
    .join('');

  floorEl.textContent = `深渊 ${game.floor.floorNum} 层 · 霓虹地牢`;
  const statusSuffix = game.room.locked ? ' [战斗中]' : '';
  roomTagEl.textContent = `${ROOM_LABELS[game.room.type] || '未知房间'}${statusSuffix}`;

  minimapHitBoxes = renderMinimap(miniCtx, game.floor, game.room);
  hudDirty = false;
}

// Input listeners
window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  game.onKeyDown(e.code);
});

window.addEventListener('keyup', (e) => {
  game.onKeyUp(e.code);
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  game.mouse.x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
  game.mouse.y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
});

canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (e.button === 0) {
    game.mouse.down = true;
  } else if (e.button === 2) {
    game.tryDash();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) game.mouse.down = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Minimap click-to-teleport
miniCanvas.addEventListener('click', (e) => {
  const rect = miniCanvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * miniCanvas.width;
  const my = ((e.clientY - rect.top) / rect.height) * miniCanvas.height;
  for (const box of minimapHitBoxes) {
    if (mx >= box.x && mx <= box.x + box.w && my >= box.y && my <= box.y + box.h) {
      game.teleportToRoom(box.room);
      break;
    }
  }
});

// UI Buttons
document.getElementById('btn-start').addEventListener('click', () => game.startGame());
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-restart-pause').addEventListener('click', () => game.startGame());
document.getElementById('btn-retry').addEventListener('click', () => game.startGame());
document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());

const muteBtn = document.getElementById('btn-mute');
muteBtn.addEventListener('click', () => {
  audio.unlock();
  const muted = audio.toggleMute();
  muteBtn.textContent = muted ? '🔇 静音' : '🔊 音效';
});

// Main animation loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  game.update(dt);
  if (hudDirty) {
    syncHud();
  }
  renderGame(ctx, game);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
