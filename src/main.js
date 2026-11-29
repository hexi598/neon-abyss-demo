import { CANVAS_W, CANVAS_H, PHYSICS, RARITY, ROOM_LABELS } from './constants.js';
import { audio } from './audio.js';
import { initAssets } from './assets.js';
import { WEAPONS, PET_TYPES, SYNERGIES } from './items.js';
import { HUB_FACILITIES, COCKTAILS, WEAPON_UNLOCK_COSTS, LAB_UPGRADES, getHubPowerSummary } from './hub.js';
import { PulseUndercityGame } from './game.js';
import { renderGame, renderMinimap } from './renderer.js';
import { setupTouchControls } from './touch.js';
import { setupPWA } from './pwa.js';

initAssets();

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
const buildSummaryEl = document.getElementById('hud-build-summary');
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
const hubFacilityScreen = document.getElementById('screen-hub-facility');
const hubFacTitleEl = document.getElementById('hub-fac-title');
const hubModalCoresEl = document.getElementById('hub-modal-cores');
const hubFacTabsEl = document.getElementById('hub-fac-tabs');
const hubFacBodyEl = document.getElementById('hub-fac-body');
const hubQuickBarEl = document.getElementById('hub-quick-bar');
const pauseScreen = document.getElementById('screen-pause');
const gameoverScreen = document.getElementById('screen-gameover');
const pauseStatsEl = document.getElementById('pause-stats');
const gameoverStatsEl = document.getElementById('gameover-stats');

let toastTimeout = null;
let minimapHitBoxes = [];
let hudDirty = true;
let touchControls = null;

function showToast(title, desc) {
  toastTitleEl.textContent = title;
  toastDescEl.textContent = desc;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 3200);
}

function renderMetaStrip(game) {
  const m = game.meta;
  const hubSum = getHubPowerSummary(m);
  startMetaStrip.innerHTML = `
    <span class="meta-badge">⬡ 永久脉冲核心：<strong>${m.pulseCores}</strong></span>
    <span class="meta-badge">🏠 据点建设：<strong>Lv.${hubSum.totalLv} / ${hubSum.maxLv}</strong></span>
    <span class="meta-badge">🏆 最高到达：<strong>第 ${m.bestFloor} 层</strong></span>
    <span class="meta-badge">⚡ 累计潜入：<strong>${m.totalRuns} 次</strong></span>
  `;
}

function renderHubFacilityModal(facilityId, game) {
  const def = HUB_FACILITIES.find((f) => f.id === facilityId) || HUB_FACILITIES[0];
  const m = game.meta;
  const lv = m.facilities?.[def.id] || 0;
  const isMax = lv >= def.maxLevel;
  const nextCost = isMax ? 0 : def.costs[lv];
  const canAfford = !isMax && (m.pulseCores || 0) >= nextCost;

  hubFacTitleEl.textContent = `${def.icon} ${def.name} ${lv > 0 ? `Lv.${lv}` : '(未建造)'}`;
  hubModalCoresEl.textContent = String(m.pulseCores || 0);

  // Facility quick-switch tabs
  hubFacTabsEl.innerHTML = HUB_FACILITIES.map((f) => {
    const flv = m.facilities?.[f.id] || 0;
    const active = f.id === def.id ? 'active' : '';
    const hasHarvest = f.id === 'farm' && flv > 0 && ((m.farmBank?.cores || 0) > 0 || (m.farmBank?.coins || 0) > 0);
    return `
      <button class="hub-tab-btn ${active}" data-tab="${f.id}" style="--tab-color:${f.color}" type="button">
        <span>${f.icon} ${f.shortName}</span>
        <span class="hub-tab-lv">${flv > 0 ? `Lv.${flv}` : '待建'}${hasHarvest ? ' ●' : ''}</span>
      </button>
    `;
  }).join('');

  hubFacTabsEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.activeHubFacility = btn.dataset.tab;
      renderHubFacilityModal(btn.dataset.tab, game);
      btn.blur();
    });
  });

  // Top summary + upgrade card
  const upgradeCardHtml = `
    <div class="hub-upgrade-banner" style="border-color:${def.color}">
      <div class="hub-upgrade-info">
        <div class="hub-upgrade-sub">${def.summary}</div>
        <div class="hub-upgrade-cur"><strong>当前效果：</strong>${def.levelDescs[lv]}</div>
        ${!isMax ? `<div class="hub-upgrade-next"><strong>下一级 (Lv.${lv + 1})：</strong>${def.levelDescs[lv + 1]}</div>` : '<div class="hub-upgrade-next">★ 已升至最高等级！</div>'}
      </div>
      <div class="hub-upgrade-act">
        <button id="btn-hub-upgrade" class="neon-btn ${canAfford ? 'primary' : 'secondary'}" ${isMax || !canAfford ? 'disabled' : ''} type="button">
          ${isMax ? '★ 已满级' : lv === 0 ? `🔨 建造 (${nextCost} 核心)` : `⬆ 升级 (${nextCost} 核心)`}
        </button>
      </div>
    </div>
  `;

  // Facility-specific interactive management section
  let customHtml = '';
  if (def.id === 'farm') {
    const cores = m.farmBank?.cores || 0;
    const coins = m.farmBank?.coins || 0;
    customHtml = `
      <div class="hub-section-box">
        <h4>🌱 水培晶体收获仓</h4>
        ${
          lv === 0
            ? '<div class="hub-empty-hint">建造 Lv.1 水培农场后，每次探索地牢与挂机都会自动产出脉冲核心与下局开局金币！</div>'
            : `<div class="farm-harvest-row">
                 <div>
                   <div class="farm-yield-val">待收获：<strong>+${cores} 脉冲核心</strong> · <strong>+$${coins} 下局开局金币</strong></div>
                   <div class="hub-muted">已储备下局开局金币：<strong>+$${m.pendingStartCoins || 0}</strong>（进入地牢自动带入）</div>
                 </div>
                 <button id="btn-farm-harvest" class="neon-btn ${cores > 0 || coins > 0 ? 'primary' : 'secondary'}" ${cores <= 0 && coins <= 0 ? 'disabled' : ''} type="button">
                   🌱 一键收获
                 </button>
               </div>`
        }
      </div>
    `;
  } else if (def.id === 'bar') {
    customHtml = `
      <div class="hub-section-box">
        <h4>🍸 选择战前免费调酒 Buff（每局生效）</h4>
        <div class="hub-cards-grid">
          ${COCKTAILS.map((c) => {
            const unlocked = lv >= c.reqBarLv;
            const selected = m.selectedCocktail === c.id && unlocked;
            return `
              <button class="hub-choice-card ${selected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-cocktail="${c.id}" ${!unlocked ? 'disabled' : ''} style="--c-color:${c.color}" type="button">
                <div class="hc-top"><span>${c.icon} ${c.name}</span><span class="hc-badge">${selected ? '✓ 已点单' : unlocked ? '免费调制' : `需酒吧 Lv.${c.reqBarLv}`}</span></div>
                <div class="hc-desc">${c.desc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (def.id === 'armory') {
    customHtml = `
      <div class="hub-section-box">
        <h4>🔫 初始主武器整备与蓝图解锁（切换后可直接去右侧假人试射！）</h4>
        <div class="hub-cards-grid">
          ${WEAPONS.map((w) => {
            const unlocked = (m.unlockedWeapons || []).includes(w.id);
            const selected = m.selectedWeapon === w.id;
            const cost = WEAPON_UNLOCK_COSTS[w.id] ?? 6;
            const disabled = lv === 0 || (!unlocked && (m.pulseCores || 0) < cost);
            return `
              <button class="hub-choice-card ${selected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-weapon="${w.id}" data-unlocked="${unlocked ? '1' : '0'}" ${disabled ? 'disabled' : ''} style="--c-color:${w.color}" type="button">
                <div class="hc-top">
                  <span style="color:${w.color}">${w.name}</span>
                  <span class="hc-badge">${selected ? '✓ 装备中' : unlocked ? '点击装备' : lv === 0 ? '需军械库 Lv.1' : `🔓 ${cost} 核心解锁`}</span>
                </div>
                <div class="hc-desc">${w.desc} · 标签：${w.tags.join('/')}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (def.id === 'nursery') {
    customHtml = `
      <div class="hub-section-box">
        <h4>🥚 选择你的开局随行战斗宠物</h4>
        <div class="hub-cards-grid">
          ${PET_TYPES.map((pt) => {
            const unlocked = lv >= 1;
            const selected = m.selectedPet === pt.id && unlocked;
            return `
              <button class="hub-choice-card ${selected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-pet="${pt.id}" ${!unlocked ? 'disabled' : ''} style="--c-color:${pt.color}" type="button">
                <div class="hc-top">
                  <span style="color:${pt.color}">${pt.name}</span>
                  <span class="hc-badge">${selected ? '✓ 随行中' : unlocked ? '选择伙伴' : '需温室 Lv.1'}</span>
                </div>
                <div class="hc-desc">${pt.desc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (def.id === 'lab') {
    customHtml = `
      <div class="hub-section-box">
        <h4>🧬 永久角色义体改造（所有地牢潜入永久生效）</h4>
        <div class="hub-cards-grid">
          ${LAB_UPGRADES.map((u) => {
            const cur = m.labUpgrades?.[u.id] || 0;
            const cap = Math.min(u.max, lv);
            const isCapped = cur >= cap;
            const isFull = cur >= u.max;
            const cost = !isFull ? u.costs[cur] : 0;
            const canBuy = lv > 0 && !isCapped && (m.pulseCores || 0) >= cost;
            return `
              <button class="hub-choice-card ${isFull ? 'selected' : ''} ${!canBuy && !isFull ? 'locked' : ''}" data-lab="${u.id}" ${!canBuy ? 'disabled' : ''} style="--c-color:${u.color}" type="button">
                <div class="hc-top">
                  <span style="color:${u.color}">${u.icon} ${u.name} (${cur}/${u.max})</span>
                  <span class="hc-badge">${isFull ? '★ 满级' : lv === 0 ? '需实验室 Lv.1' : isCapped ? `需实验室 Lv.${cur + 1}` : `强化 ${cost}核心`}</span>
                </div>
                <div class="hc-desc">${u.desc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  hubFacBodyEl.innerHTML = upgradeCardHtml + customHtml;

  const upBtn = document.getElementById('btn-hub-upgrade');
  if (upBtn) {
    upBtn.addEventListener('click', () => {
      game.upgradeHubFacility(def.id);
      upBtn.blur();
    });
  }

  const harvBtn = document.getElementById('btn-farm-harvest');
  if (harvBtn) {
    harvBtn.addEventListener('click', () => {
      game.harvestHubFarm();
      harvBtn.blur();
    });
  }

  hubFacBodyEl.querySelectorAll('[data-cocktail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.selectHubCocktail(btn.dataset.cocktail);
      btn.blur();
    });
  });

  hubFacBodyEl.querySelectorAll('[data-weapon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.unlocked === '1') game.selectHubWeapon(btn.dataset.weapon);
      else game.unlockHubWeapon(btn.dataset.weapon);
      btn.blur();
    });
  });

  hubFacBodyEl.querySelectorAll('[data-pet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.selectHubPet(btn.dataset.pet);
      btn.blur();
    });
  });

  hubFacBodyEl.querySelectorAll('[data-lab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.buyLabUpgrade(btn.dataset.lab);
      btn.blur();
    });
  });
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
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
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

  const canRemove = p.weapons.length > 1;
  const weaponsHtml = p.weapons
    .map(
      (w, idx) => `
        <div class="build-item-row weapon-manage-row" style="border-left-color:${w.color}">
          <div><strong>[${idx + 1}] ${w.name} Lv.${w.level}</strong> · ${w.desc}</div>
          ${
            canRemove
              ? `<div class="weapon-manage-btns">
                   <button class="mini-action-btn drop" data-drop="${idx}" title="卸下丢到地面，可随时按 E 拾回">↓ 卸下</button>
                   <button class="mini-action-btn salvage" data-salvage="${idx}" title="分解换取 $${10 * w.level} 金币">♻ +$${10 * w.level}</button>
                 </div>`
              : ''
          }
        </div>
      `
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

  buildRelicsEl.querySelectorAll('[data-drop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.dropWeapon(Number(btn.dataset.drop));
      renderBuildModal(game);
    });
  });

  buildRelicsEl.querySelectorAll('[data-salvage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      game.salvageWeapon(Number(btn.dataset.salvage));
      renderBuildModal(game);
    });
  });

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
  onHubFacilityOpen(facilityId) {
    renderHubFacilityModal(facilityId, game);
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
    hubFacilityScreen.classList.toggle('hidden', nextState !== 'hub_modal');
    buildScreen.classList.toggle('hidden', nextState !== 'build');
    pauseScreen.classList.toggle('hidden', nextState !== 'paused');
    gameoverScreen.classList.toggle('hidden', nextState !== 'gameover');

    const showGameplayHud = nextState !== 'title';
    hudEl.classList.toggle('hidden', !showGameplayHud);
    weaponDeckEl.classList.toggle('hidden', !showGameplayHud);
    hubQuickBarEl.classList.toggle('hidden', !(nextState === 'playing' && game.isHub));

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
    if (touchControls) touchControls.onStateChange();
    hudDirty = true;
  },
});

touchControls = setupTouchControls(game);
setupPWA({ onToast: showToast });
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
  petsEl.textContent = `${p.eggs.length}蛋/${p.pets.length}宠`;
  coresEl.textContent = String(game.meta.pulseCores);
  buildSummaryEl.textContent = `★${p.activeSynergies.length} ◈${p.relics.length}`;

  if (game.combo.count >= 2) {
    comboEl.classList.remove('hidden');
    comboEl.textContent = `COMBO x${game.combo.count}`;
  } else {
    comboEl.classList.add('hidden');
  }

  const canDrop = p.weapons.length > 1;
  weaponDeckEl.innerHTML = p.weapons
    .map(
      (w, idx) => `
      <div class="weapon-slot ${idx === p.weaponIndex ? 'active' : ''}" data-widx="${idx}" style="--slot-color:${w.color}">
        <div class="weapon-slot-top">
          <span>[${idx + 1}]</span>
          <span class="weapon-slot-lv">Lv.${w.level}</span>
          ${canDrop ? `<button class="slot-drop-btn" data-dropidx="${idx}" title="卸下此武器到地面 [X]">×</button>` : ''}
        </div>
        <div class="weapon-slot-name" style="color:${idx === p.weaponIndex ? w.color : '#e2e8f0'}">${w.name}</div>
      </div>
    `
    )
    .join('');

  weaponDeckEl.querySelectorAll('.weapon-slot').forEach((slot) => {
    slot.addEventListener('click', (e) => {
      if (e.target.closest('.slot-drop-btn')) return;
      const idx = Number(slot.dataset.widx);
      if (idx >= 0 && idx < game.player.weapons.length) {
        game.player.weaponIndex = idx;
        hudDirty = true;
      }
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
  });

  weaponDeckEl.querySelectorAll('.slot-drop-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.dropWeapon(Number(btn.dataset.dropidx));
      btn.blur();
    });
  });

  floorEl.textContent = game.isHub
    ? '地下据点 · 赛博避难所'
    : `第 ${game.floor.floorNum} 层 · ${game.floor.theme.name}`;
  const statusSuffix = game.room.locked ? ' [战斗中]' : '';
  roomTagEl.textContent = `${ROOM_LABELS[game.room.type] || '未知区域'}${statusSuffix}`;

  hubQuickBarEl.classList.toggle('hidden', !(game.state === 'playing' && game.isHub));

  minimapHitBoxes = renderMinimap(miniCtx, game.floor, game.room);
  hudDirty = false;
}

// Normalize key code so IME / caps never breaks WASD movement
function normalizeCode(e) {
  if (e.code) return e.code;
  const k = (e.key || '').toLowerCase();
  if (k === 'a') return 'KeyA';
  if (k === 'd') return 'KeyD';
  if (k === 'w') return 'KeyW';
  if (k === 's') return 'KeyS';
  if (k === 'e') return 'KeyE';
  if (k === 'q') return 'KeyQ';
  if (k === 'x') return 'KeyX';
  return e.code;
}

const PREVENT_KEYS = new Set([
  'Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyG', 'KeyF', 'KeyX', 'KeyC',
]);

window.addEventListener('keydown', (e) => {
  const code = normalizeCode(e);
  if (PREVENT_KEYS.has(code)) {
    e.preventDefault();
  }
  game.onKeyDown(code);
});

window.addEventListener('keyup', (e) => {
  game.onKeyUp(normalizeCode(e));
});

window.addEventListener('compositionend', () => {
  game.clearInput();
});

// Prevent stuck keys if window loses focus or tab switches!
window.addEventListener('blur', () => {
  game.clearInput();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.clearInput();
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const rect = canvas.getBoundingClientRect();
  game.mouse.screenX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
  game.mouse.screenY = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
  game.mouse.worldX = game.mouse.screenX + game.camera.x;
  game.mouse.worldY = game.mouse.screenY + game.camera.y;
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  audio.unlock();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (game.state !== 'playing') return;
  if (e.button === 0) {
    game.mouse.down = true;
  } else if (e.button === 2) {
    game.tryDash();
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'mouse') return;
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

// UI Buttons (always blur after click so Space never accidentally re-clicks buttons)
function bindClick(id, fn) {
  const el = document.getElementById(id);
  el.addEventListener('click', () => {
    fn();
    el.blur();
  });
}

bindClick('btn-enter-hub', () => game.enterHub(false));
bindClick('btn-start', () => game.startGame());
bindClick('btn-resume', () => game.togglePause());
bindClick('btn-return-hub-pause', () => game.enterHub(!game.isHub));
bindClick('btn-return-hub-over', () => game.enterHub(false));
bindClick('btn-restart-pause', () => game.startGame());
bindClick('btn-retry', () => game.startGame());
bindClick('btn-pause', () => game.togglePause());
bindClick('btn-build', () => game.toggleBuildInspector());
bindClick('hud-build-summary', () => game.toggleBuildInspector());
bindClick('btn-close-build', () => game.toggleBuildInspector());
bindClick('btn-reroll', () => game.rerollDraft());
bindClick('btn-hub-manage', () => game.openHubFacility('farm'));
bindClick('btn-hub-dive', () => game.startGame());
bindClick('btn-close-hub-fac', () => game.closeHubFacility());
bindClick('btn-hub-fac-dive', () => game.startGame());

const muteBtn = document.getElementById('btn-mute');
muteBtn.addEventListener('click', () => {
  audio.unlock();
  const muted = audio.toggleMute();
  muteBtn.textContent = muted ? '🔇 静音' : '🔊 音效';
  muteBtn.blur();
});

// Main animation loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  game.update(dt);

  const maxDashCd = PHYSICS.DASH_COOLDOWN * game.player.mods.dashCdMult;
  const dashPct = Math.max(0, Math.min(100, (1 - game.player.dashCooldown / maxDashCd) * 100));
  dashFillEl.style.width = `${dashPct}%`;

  if (hudDirty) {
    syncHud();
  }
  if (touchControls) {
    touchControls.syncFrame();
  }
  renderGame(ctx, game);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
