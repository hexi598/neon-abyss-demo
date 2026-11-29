import { CANVAS_W, CANVAS_H, PHYSICS, RARITY, ROOM_LABELS } from './constants.js';
import { audio } from './audio.js';
import { SYNERGIES } from './items.js';
import { PulseUndercityGame } from './game.js';
import { renderGame, renderMinimap } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');

const hudEl = document.getElementById('hud');
const heartsEl = document.getElementById('hud-hearts');
const dashFillEl = document.getElementById('hud-dash-fill');
const coinsEl = document.getElementById('hud-coins');
const bombsEl = document.getElementById('hud-bombs');
const petsEl = document.getElementById('hud-pets');
const coresEl = document.getElementById('hud-cores');
const comboEl = document.getElementById('hud-combo');
const synergiesEl = document.getElementById('hud-synergies');
const relicsEl = document.getElementById('hud-relics');
const weaponDeckEl = document.getElementById('weapon-deck');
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
const startMetaStrip = document.getElementById('start-meta-strip');
const draftScreen = document.getElementById('screen-draft');
const draftCardsEl = document.getElementById('draft-cards');
const rerollBtn = document.getElementById('btn-reroll');
const buildScreen = document.getElementById('screen-build');
const buildStatsEl = document.getElementById('build-stats');
const buildRelicsEl = document.getElementById('build-relics');
const buildSynergiesEl = document.getElementById('build-synergies');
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
  }, 3100);
}

function renderMetaStrip(game) {
  const m = game.meta;
  startMetaStrip.innerHTML = `
    <span class="meta-badge">⬡ 永久脉冲核心：<strong>${m.pulseCores}</strong></span>
    <span class="meta-badge">🏆 最高到达：<strong>第 ${m.bestFloor} 层</strong></span>
    <span class="meta-badge">⚡ 累计潜入：<strong>${m.totalRuns} 次</strong></span>
  `;
}

function renderStatsGrid(targetEl, game) {
  targetEl.innerHTML = `
    <div>到达层数：<strong>第 ${game.floor.floorNum} 层</strong></div>
    <div>击败敌人：<strong>${game.stats.kills}</strong></div>
    <div>清理房间：<strong>${game.stats.roomsCleared}</strong></div>
    <div>激活羁绊：<strong>${game.player.activeSynergies.length} 组</strong></div>
    <div>本次核心：<strong>+${game.stats.coresEarned}（总计 ${game.meta.pulseCores}）</strong></div>
    <div>孵化宠物：<strong>${game.stats.eggsHatched}</strong></div>
  `;
}

function renderDraftModal(draft, game) {
  draftCardsEl.innerHTML = draft.choices
    .map((c, idx) => {
      const rar = RARITY[c.rarity] || RARITY.rare;
      const tagsHtml = (c.tags || [])
        .map((t) => `<span class="tag-pill">${t}</span>`)
        .join('');
      return `
        <div class="draft-card" data-idx="${idx}" style="--card-color:${rar.color}">
          <span class="draft-hotkey">${idx + 1}</span>
          <span class="draft-rarity" style="color:${rar.color}; background:${rar.bg}">${rar.label}</span>
          <div class="draft-icon">${c.icon}</div>
          <div class="draft-name">${c.name}</div>
          <div class="draft-tags">${tagsHtml}</div>
          <div class="draft-desc">${c.desc}</div>
        </div>
      `;
    })
    .join('');

  draftCardsEl.querySelectorAll('.draft-card').forEach((card) => {
    card.addEventListener('click', () => {
      game.pickDraftChoice(Number(card.dataset.idx));
    });
  });

  const canReroll = draft.terminal.rerolls > 0 && game.player.coins >= draft.rerollCost;
  rerollBtn.disabled = !canReroll;
  rerollBtn.textContent =
    draft.terminal.rerolls > 0
      ? `🔄 刷新方案 ($${draft.rerollCost} · 剩余${draft.terminal.rerolls}次) [R]`
      : '🔄 本终端已刷新过';
}

function renderBuildModal(game) {
  const p = game.player;
  const m = p.mods;
  buildStatsEl.innerHTML = `
    <div>伤害倍率：<strong>${Math.round(m.damageMult * 100)}%</strong></div>
    <div>射速倍率：<strong>${Math.round((1 / m.fireRateMult) * 100)}%</strong></div>
    <div>暴击几率：<strong>${Math.round(m.critChance * 100)}%</strong></div>
    <div>额外弹丸：<strong>+${m.bonusPellets}</strong></div>
    <div>弹跳次数：<strong>+${m.bonusBounces}</strong></div>
    <div>链电跳跃：<strong>${m.chainLightning} 次</strong></div>
    <div>空中跳跃：<strong>${m.maxJumps} 段</strong></div>
    <div>环绕光刃：<strong>${m.orbitalBlades} 把</strong></div>
  `;

  const weaponsHtml = p.weapons
    .map(
      (w, idx) =>
        `<div class="build-item-row" style="border-left-color:${w.color}"><strong>[${idx + 1}] ${w.name} Lv.${w.level}</strong> · ${w.desc}</div>`
    )
    .join('');

  buildRelicsEl.innerHTML =
    weaponsHtml +
    (p.relics.length === 0
      ? '<div class="build-item-row">尚未装配改造模块，去开启 3 选 1 脉冲终端吧！</div>'
      : p.relics
          .map(
            (r) =>
              `<div class="build-item-row" style="border-left-color:${r.color}"><strong>${r.icon} ${r.name}</strong> · ${r.desc}</div>`
          )
          .join(''));

  buildSynergiesEl.innerHTML = SYNERGIES.map((syn) => {
    const active = p.activeSynergyIds.has(syn.id);
    return `
      <div class="syn-row ${active ? 'active' : ''}">
        <div class="syn-row-head">
          <span style="color:${syn.color}">${syn.icon} ${syn.name}</span>
          <span>${active ? '✓ 已激活' : `需要：${syn.requires.join(' + ')}`}</span>
        </div>
        <div>${syn.desc}</div>
      </div>
    `;
  }).join('');
}

const game = new PulseUndercityGame({
  onHudDirty() {
    hudDirty = true;
  },
  onToast(title, desc) {
    showToast(title, desc);
  },
  onDraftOpen(draft) {
    renderDraftModal(draft, game);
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
    draftScreen.classList.toggle('hidden', nextState !== 'draft');
    buildScreen.classList.toggle('hidden', nextState !== 'build');
    pauseScreen.classList.toggle('hidden', nextState !== 'paused');
    gameoverScreen.classList.toggle('hidden', nextState !== 'gameover');

    const showGameplayHud = nextState !== 'title';
    hudEl.classList.toggle('hidden', !showGameplayHud);
    weaponDeckEl.classList.toggle('hidden', !showGameplayHud);

    if (nextState === 'title') {
      renderMetaStrip(game);
    } else if (nextState === 'build') {
      renderBuildModal(game);
    } else if (nextState === 'paused') {
      renderStatsGrid(pauseStatsEl, game);
    } else if (nextState === 'gameover') {
      bossHudEl.classList.add('hidden');
      renderStatsGrid(gameoverStatsEl, game);
    }
    hudDirty = true;
  },
});

renderMetaStrip(game);

function syncHud() {
  const p = game.player;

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
  petsEl.textContent = `${p.eggs.length}蛋 / ${p.pets.length}宠`;
  coresEl.textContent = String(game.meta.pulseCores);

  if (game.combo.count >= 2) {
    comboEl.classList.remove('hidden');
    comboEl.textContent = `COMBO x${game.combo.count}`;
  } else {
    comboEl.classList.add('hidden');
  }

  synergiesEl.innerHTML = p.activeSynergies
    .map((s) => `<span class="synergy-chip" title="${s.desc}">★ ${s.name}</span>`)
    .join('');

  relicsEl.innerHTML = p.relics
    .map((r) => `<span class="relic-chip" title="${r.desc}">${r.icon} ${r.name}</span>`)
    .join('');

  weaponDeckEl.innerHTML = p.weapons
    .map(
      (w, idx) => `
      <div class="weapon-slot ${idx === p.weaponIndex ? 'active' : ''}" data-widx="${idx}" style="--slot-color:${w.color}">
        <div class="weapon-slot-top">
          <span>[${idx + 1}]</span>
          <span class="weapon-slot-lv">Lv.${w.level}</span>
        </div>
        <div class="weapon-slot-name" style="color:${idx === p.weaponIndex ? w.color : '#e2e8f0'}">${w.name}</div>
      </div>
    `
    )
    .join('');

  weaponDeckEl.querySelectorAll('.weapon-slot').forEach((slot) => {
    slot.addEventListener('click', () => {
      const idx = Number(slot.dataset.widx);
      if (idx >= 0 && idx < game.player.weapons.length) {
        game.player.weaponIndex = idx;
        hudDirty = true;
      }
    });
  });

  floorEl.textContent = `第 ${game.floor.floorNum} 层 · ${game.floor.theme.name}`;
  const statusSuffix = game.room.locked ? ' [战斗中]' : '';
  roomTagEl.textContent = `${ROOM_LABELS[game.room.type] || '未知区域'}${statusSuffix}`;

  minimapHitBoxes = renderMinimap(miniCtx, game.floor, game.room);
  hudDirty = false;
}

// Input listeners
window.addEventListener('keydown', (e) => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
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
  if (game.state !== 'playing') return;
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
document.getElementById('btn-build').addEventListener('click', () => game.toggleBuildInspector());
document.getElementById('btn-close-build').addEventListener('click', () => game.toggleBuildInspector());
rerollBtn.addEventListener('click', () => game.rerollDraft());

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

  // Smoothly update dash charge bar every frame
  const maxDashCd = PHYSICS.DASH_COOLDOWN * game.player.mods.dashCdMult;
  const dashPct = Math.max(0, Math.min(100, (1 - game.player.dashCooldown / maxDashCd) * 100));
  dashFillEl.style.width = `${dashPct}%`;

  if (hudDirty) {
    syncHud();
  }
  renderGame(ctx, game);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
