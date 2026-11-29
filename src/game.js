import {
  CANVAS_W,
  CANVAS_H,
  PHYSICS,
  COLORS,
  ROOM_TYPES,
  DIRS,
} from './constants.js';
import { audio } from './audio.js';
import {
  WEAPONS,
  PET_TYPES,
  cloneWeapon,
  evaluateSynergies,
  generateDraftChoices,
  pickRandomPetType,
  pickRandomRelic,
} from './items.js';
import { ParticleSystem } from './particles.js';
import { generateFloor } from './dungeon.js';
import { createEnemy, createBoss, updateEnemy } from './enemies.js';
import { getDoorRect, getLaserState } from './renderer.js';
import { loadMeta, saveMeta } from './storage.js';
import {
  HUB_FACILITIES,
  COCKTAILS,
  WEAPON_UNLOCK_COSTS,
  LAB_UPGRADES,
  createHubRoom,
  buildHubPets,
  tickFarmProduction,
  grantRunFarmYield,
} from './hub.js';

export class PulseUndercityGame {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.particles = new ParticleSystem();
    this.keys = new Set();
    this.lastMoveDir = 0;
    this.touchMove = { x: 0, down: false, wasDown: false };
    this.touchAim = { active: false, dx: 1, dy: 0, autoAim: false };
    this.camera = { x: 0, y: 0 };
    this.mouse = {
      screenX: CANVAS_W * 0.65,
      screenY: CANVAS_H * 0.5,
      worldX: CANVAS_W * 0.65,
      worldY: CANVAS_H * 0.5,
      down: false,
    };
    this.time = 0;
    this.hitstop = 0;
    this.shake = { mag: 0 };
    this.transitionAlpha = 0;
    this.mode = 'dungeon'; // 'hub' | 'dungeon'
    this.state = 'title'; // title | playing | draft | hub_modal | paused | build | gameover
    this.activeDraft = null;
    this.activeHubFacility = null;
    this.farmTickTimer = 0;
    this.pendingStartCoins = 0;
    this.meta = loadMeta();

    this.resetRun();
  }

  get isHub() {
    return this.mode === 'hub';
  }

  clearInput() {
    this.keys.clear();
    this.lastMoveDir = 0;
    this.touchMove.x = 0;
    this.touchMove.down = false;
    this.touchMove.wasDown = false;
    this.touchAim.active = false;
    this.touchAim.autoAim = false;
    this.mouse.down = false;
  }

  setTouchMove(nx, ny) {
    this.touchMove.x = Math.abs(nx) > 0.2 ? nx : 0;
    const isDown = ny > 0.56;
    if (isDown && !this.touchMove.wasDown && this.state === 'playing') {
      this.player.dropTimer = 0.24;
    }
    this.touchMove.down = isDown;
    this.touchMove.wasDown = isDown;
    if (this.touchMove.x !== 0 && !this.touchAim.active) {
      this.touchAim.dx = Math.sign(this.touchMove.x);
      this.touchAim.dy = 0;
    }
  }

  setTouchAim(active, dx = 0, dy = 0, autoAim = false) {
    this.touchAim.active = active;
    this.touchAim.autoAim = autoAim;
    if (active && !autoAim) {
      const len = Math.hypot(dx, dy);
      if (len > 0.05) {
        this.touchAim.dx = dx / len;
        this.touchAim.dy = dy / len;
      }
    }
    this.mouse.down = active;
  }

  triggerJump() {
    if (this.state !== 'playing') return;
    audio.unlock();
    this.player.jumpBuffer = 0.14;
  }

  applyTouchAim() {
    if (!this.touchAim.active) return;
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    let dx = this.touchAim.dx || 1;
    let dy = this.touchAim.dy || 0;

    if (this.touchAim.autoAim && this.room && this.room.enemies.length > 0) {
      let best = null;
      let bestDist = 900;
      for (const e of this.room.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x + e.w / 2 - pcx, e.y + e.h / 2 - pcy);
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      if (best) {
        const vx = best.x + best.w / 2 - pcx;
        const vy = best.y + best.h / 2 - pcy;
        const len = Math.hypot(vx, vy) || 1;
        dx = vx / len;
        dy = vy / len;
        this.touchAim.dx = dx;
        this.touchAim.dy = dy;
      }
    }

    this.mouse.worldX = pcx + dx * 260;
    this.mouse.worldY = pcy + dy * 260;
    this.mouse.screenX = Math.max(0, Math.min(CANVAS_W, this.mouse.worldX - this.camera.x));
    this.mouse.screenY = Math.max(0, Math.min(CANVAS_H, this.mouse.worldY - this.camera.y));
  }

  getNearbyInteractLabel() {
    if (this.state !== 'playing' || !this.room) return null;
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    if (this.isHub) {
      if (this.room.diveGate && Math.hypot(pcx - this.room.diveGate.x, pcy - this.room.diveGate.y) < 92) {
        return '潜入';
      }
      for (const fac of this.room.hubFacilities || []) {
        if (Math.hypot(pcx - fac.x, pcy - fac.y) < 84) {
          if (fac.id === 'farm' && fac.level > 0 && ((this.meta.farmBank?.cores || 0) > 0 || (this.meta.farmBank?.coins || 0) > 0)) {
            return '收获';
          }
          return fac.shortName;
        }
      }
      return null;
    }
    if (this.room.portal && Math.hypot(pcx - this.room.portal.x, pcy - this.room.portal.y) < 82) {
      return '传送';
    }
    for (const dw of this.room.droppedWeapons || []) {
      if (Math.hypot(pcx - dw.x, pcy - dw.y) < 68) return '拾取';
    }
    for (const term of this.room.terminals || []) {
      if (!term.used && Math.hypot(pcx - term.x, pcy - term.y) < 84) return '终端';
    }
    if (this.room.eventNode && this.room.eventNode.usesLeft > 0) {
      if (Math.hypot(pcx - this.room.eventNode.x, pcy - this.room.eventNode.y) < 86) return '事件';
    }
    if (this.room.trialPillar && this.room.trialPillar.state === 'idle') {
      if (Math.hypot(pcx - this.room.trialPillar.x, pcy - this.room.trialPillar.y) < 86) return '试炼';
    }
    for (const s of this.room.shopItems || []) {
      if (!s.bought && Math.hypot(pcx - s.x, pcy - s.y) < 70) return '购买';
    }
    return null;
  }

  resetRun() {
    this.time = 0;
    this.hitstop = 0;
    this.shake = { mag: 0 };
    this.transitionAlpha = 0.6;
    this.activeDraft = null;
    this.clearInput();
    this.particles.clear();

    this.stats = {
      kills: 0,
      roomsCleared: 0,
      floorsCleared: 0,
      eggsHatched: 0,
      coresEarned: 0,
    };

    this.combo = { count: 0, timer: 0 };

    this.player = {
      x: 700,
      y: 400,
      w: 32,
      h: 48,
      vx: 0,
      vy: 0,
      hp: 6,
      maxHp: 6,
      shield: 2,
      coins: 12,
      bombs: 3,
      keys: 1,
      grounded: false,
      coyote: 0,
      jumpBuffer: 0,
      jumpsLeft: 2,
      dropTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      invuln: 0,
      fireCooldown: 0,
      muzzleFlash: 0,
      shotCounter: 0,
      pendingDoubleTap: 0,
      weapons: [cloneWeapon(WEAPONS[0]), cloneWeapon(WEAPONS[1])],
      weaponIndex: 0,
      get weapon() {
        return this.weapons[this.weaponIndex] || this.weapons[0];
      },
      relics: [],
      activeSynergies: [],
      activeSynergyIds: new Set(),
      eggs: [],
      pets: [],
      trailHistory: [],
      mods: {
        bonusPellets: 0,
        maxJumps: 2,
        speedMult: 1,
        dashCdMult: 1,
        bonusBounces: 0,
        bounceSplit: 0,
        bonusHoming: 0,
        damageMult: 1,
        bulletSizeMult: 1,
        fireRateMult: 1,
        explosive: 0,
        chainLightning: 0,
        frost: 0,
        critChance: 0.08,
        doubleTapChance: 0,
        orbitalBlades: 0,
        vampiric: 0,
        greedMult: 1,
      },
    };

    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.doorCooldown = 0.45;
    this.bladeHitCooldowns = new WeakMap();
    this.laserHitCooldowns = new WeakMap();

    this.loadFloor(1);
    this.applyHubLoadoutToPlayer(true);
    this.refreshSynergies(true);
    this.callbacks.onHudDirty();
  }

  applyHubLoadoutToPlayer(isForRun = true) {
    const p = this.player;
    const f = this.meta.facilities || {};
    const lab = this.meta.labUpgrades || {};

    // Base stats before Hub bonuses
    p.maxHp = 6 + (lab.hp || 0);
    p.hp = p.maxHp;
    p.shield = 2 + (lab.shield || 0);
    p.bombs = 3 + ((f.armory || 0) >= 2 ? 2 : 0);
    p.coins = 12 + (isForRun ? this.meta.pendingStartCoins || 0 : 0);
    if (isForRun && (this.meta.pendingStartCoins || 0) > 0) {
      this.meta.pendingStartCoins = 0;
      saveMeta(this.meta);
    }

    p.mods.damageMult = 1 + (lab.damage || 0) * 0.1 + ((f.armory || 0) >= 3 ? 0.12 : 0);
    p.mods.greedMult = 1 + (lab.greed || 0) * 0.25;
    p.mods.fireRateMult = 1;
    p.mods.speedMult = 1;
    p.mods.dashCdMult = 1;
    p.mods.critChance = 0.08;
    p.mods.maxJumps = 2;

    // Armory starting weapons
    const primaryTpl = WEAPONS.find((w) => w.id === this.meta.selectedWeapon) || WEAPONS[0];
    const secondaryTpl = WEAPONS.find((w) => w.id !== primaryTpl.id && (this.meta.unlockedWeapons || []).includes(w.id)) || WEAPONS[1];
    const primary = cloneWeapon(primaryTpl);
    const secondary = cloneWeapon(secondaryTpl);
    if ((f.armory || 0) >= 2) primary.level = 2;
    if ((f.armory || 0) >= 3) secondary.level = 2;
    p.weapons = [primary, secondary];
    p.weaponIndex = 0;

    // Pulse Bar pre-run cocktail buff
    const barLv = f.bar || 0;
    const drink = COCKTAILS.find((c) => c.id === this.meta.selectedCocktail && barLv >= c.reqBarLv);
    if (drink) {
      if (drink.id === 'mojito') {
        p.shield += 2;
        p.mods.dashCdMult *= 0.9;
      } else if (drink.id === 'overclock') {
        p.mods.fireRateMult *= 0.84;
        p.mods.speedMult *= 1.1;
      } else if (drink.id === 'bloodmoon') {
        p.maxHp += 2;
        p.hp += 2;
        p.mods.critChance += 0.14;
        p.mods.maxJumps += 1;
      }
    }

    // Pet Nursery starting pets & eggs
    p.pets = [];
    p.eggs = [];
    if (isForRun && (f.nursery || 0) >= 1) {
      const petType = PET_TYPES.find((pt) => pt.id === this.meta.selectedPet) || PET_TYPES[0];
      p.pets.push({ type: petType, x: p.x - 24, y: p.y - 10, cooldown: 0.4 });
      if ((f.nursery || 0) >= 2) {
        this.addEgg(p.x - 30, p.y);
      }
      if ((f.nursery || 0) >= 3) {
        const bonusPet = PET_TYPES.find((pt) => pt.id !== petType.id) || PET_TYPES[0];
        p.pets.push({ type: bonusPet, x: p.x + 34, y: p.y - 16, cooldown: 0.4 });
      }
    }
  }

  enterHub(fromDungeon = false) {
    audio.unlock();
    if (fromDungeon && this.stats && this.stats.roomsCleared > 0) {
      grantRunFarmYield(this.meta, this.stats.roomsCleared, this.floor?.floorNum || 1);
      saveMeta(this.meta);
    }

    let welcomeSubsidy = false;
    if (!this.meta.starterGrantGiven) {
      this.meta.starterGrantGiven = true;
      this.meta.pulseCores = (this.meta.pulseCores || 0) + 6;
      saveMeta(this.meta);
      welcomeSubsidy = true;
    }

    if (tickFarmProduction(this.meta)) {
      saveMeta(this.meta);
    }

    this.mode = 'hub';
    this.activeDraft = null;
    this.activeHubFacility = null;
    this.clearInput();
    this.particles.clear();
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.hitstop = 0;
    this.transitionAlpha = 0.7;

    this.room = createHubRoom(this.meta);
    this.floor = {
      floorNum: 0,
      theme: { name: '地下赛博据点', accent: '#00f5ff', secondary: '#ff2a85', tint: '#140c24' },
      rooms: new Map([['hub', this.room]]),
      startId: 'hub',
    };

    const p = this.player;
    p.relics = [];
    this.applyHubLoadoutToPlayer(false);
    this.refreshSynergies(true);
    p.x = 410;
    p.y = this.room.bottom - p.h - 2;
    p.vx = 0;
    p.vy = 0;
    p.dashTimer = 0;
    p.invuln = 0;
    this.snapCamera();

    this.state = 'playing';
    this.callbacks.onBossUpdate(null);
    this.callbacks.onStateChange(this.state);
    this.callbacks.onHudDirty();

    if (welcomeSubsidy) {
      this.callbacks.onToast('🏠 欢迎来到脉冲夜城地下据点！', '已发放启动补贴 +6 脉冲核心，走到设施前按 E 建造吧！');
    } else if ((this.meta.farmBank?.cores || 0) > 0) {
      this.callbacks.onToast('🌱 水培农场有新收成！', `可收获 +${this.meta.farmBank.cores} 核心与 +$${this.meta.farmBank.coins} 开局金币`);
    } else {
      this.callbacks.onToast('🏠 脉冲夜城地下据点', '靠近设施按 E 经营升级 · 右侧假人可试枪 · 最右闸门潜入地牢');
    }
  }

  snapCamera() {
    const p = this.player;
    const tx = p.x + p.w / 2 - CANVAS_W / 2;
    const ty = p.y + p.h / 2 - CANVAS_H / 2;
    this.camera.x = Math.max(0, Math.min(Math.max(0, this.room.width - CANVAS_W), tx));
    this.camera.y = Math.max(0, Math.min(Math.max(0, this.room.height - CANVAS_H), ty));
    this.mouse.worldX = this.mouse.screenX + this.camera.x;
    this.mouse.worldY = this.mouse.screenY + this.camera.y;
  }

  updateCamera(dt) {
    const p = this.player;
    const lookX = (this.mouse.screenX - CANVAS_W / 2) * 0.14;
    const lookY = (this.mouse.screenY - CANVAS_H / 2) * 0.1;
    const targetX = p.x + p.w / 2 - CANVAS_W / 2 + lookX;
    const targetY = p.y + p.h / 2 - CANVAS_H / 2 + lookY;
    const maxX = Math.max(0, this.room.width - CANVAS_W);
    const maxY = Math.max(0, this.room.height - CANVAS_H);
    const clampedX = Math.max(0, Math.min(maxX, targetX));
    const clampedY = Math.max(0, Math.min(maxY, targetY));

    const smooth = Math.min(1, dt * 8.5);
    this.camera.x += (clampedX - this.camera.x) * smooth;
    this.camera.y += (clampedY - this.camera.y) * smooth;
    this.mouse.worldX = this.mouse.screenX + this.camera.x;
    this.mouse.worldY = this.mouse.screenY + this.camera.y;
  }

  loadFloor(floorNum) {
    const ownedIds = this.player.relics.map((r) => r.id);
    this.floor = generateFloor(floorNum, ownedIds);
    this.room = this.floor.rooms.get(this.floor.startId);
    this.room.visited = true;
    this.player.x = this.room.width / 2 - this.player.w / 2;
    this.player.y = this.room.bottom - 270 - this.player.h - 2;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.pendingDoubleTap = 0;
    this.player.invuln = 1.4;
    this.hitstop = 0;
    this.doorCooldown = 0.45;
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.particles.clear();
    this.transitionAlpha = 0.85;
    this.snapCamera();

    if (floorNum > this.meta.bestFloor) {
      this.meta.bestFloor = floorNum;
      saveMeta(this.meta);
    }

    this.callbacks.onToast(
      `第 ${floorNum} 层 · ${this.floor.theme.name}`,
      floorNum === 1 ? '大地图镜头开启！左侧终端可 3 选 1 改造，去探索事件房(✦)与试炼房(⚔)！' : '进入更深层街区，敌军规模与强度全面升级！'
    );
    this.callbacks.onHudDirty();
  }

  startGame() {
    audio.unlock();
    this.mode = 'dungeon';
    this.activeHubFacility = null;
    this.meta.totalRuns += 1;
    saveMeta(this.meta);
    this.resetRun();
    this.state = 'playing';
    this.callbacks.onStateChange(this.state);
  }

  openHubFacility(facilityId) {
    if (!this.isHub) return;
    audio.playTerminal();
    this.clearInput();
    this.player.dashTimer = 0;
    this.activeHubFacility = facilityId;
    this.state = 'hub_modal';
    if (this.callbacks.onHubFacilityOpen) {
      this.callbacks.onHubFacilityOpen(facilityId);
    }
    this.callbacks.onStateChange(this.state);
  }

  closeHubFacility() {
    if (this.state !== 'hub_modal') return;
    this.activeHubFacility = null;
    this.clearInput();
    this.state = 'playing';
    this.callbacks.onStateChange(this.state);
  }

  refreshHubWorld() {
    if (!this.isHub || !this.room) return;
    for (const fac of this.room.hubFacilities || []) {
      fac.level = this.meta.facilities?.[fac.id] || 0;
    }
    this.room.hubPets = buildHubPets(this.meta, this.room.bottom);
    this.applyHubLoadoutToPlayer(false);
    this.refreshSynergies(true);
    this.callbacks.onHudDirty();
    if (this.state === 'hub_modal' && this.activeHubFacility && this.callbacks.onHubFacilityOpen) {
      this.callbacks.onHubFacilityOpen(this.activeHubFacility);
    }
  }

  upgradeHubFacility(facilityId) {
    const def = HUB_FACILITIES.find((f) => f.id === facilityId);
    if (!def) return false;
    const curLv = this.meta.facilities?.[facilityId] || 0;
    if (curLv >= def.maxLevel) return false;
    const cost = def.costs[curLv];
    if ((this.meta.pulseCores || 0) < cost) {
      this.callbacks.onToast('脉冲核心不足', `升级 ${def.name} 需要 ${cost} 脉冲核心`);
      return false;
    }
    this.meta.pulseCores -= cost;
    this.meta.facilities[facilityId] = curLv + 1;
    if (facilityId === 'farm' && curLv === 0) {
      this.meta.farmBank.lastHarvestTs = Date.now();
      this.meta.farmBank.cores = Math.max(this.meta.farmBank.cores || 0, 1);
      this.meta.farmBank.coins = Math.max(this.meta.farmBank.coins || 0, 8);
    }
    if (facilityId === 'bar' && curLv === 0 && !this.meta.selectedCocktail) {
      this.meta.selectedCocktail = 'mojito';
    }
    saveMeta(this.meta);
    audio.playSynergy();
    const fac = this.room?.hubFacilities?.find((f) => f.id === facilityId);
    if (fac) {
      this.particles.ring(fac.x, fac.y - 20, 130, def.color, 0.5, 5);
      this.particles.burst(fac.x, fac.y - 20, def.color, 26, 280, 4, 0.48);
    }
    this.callbacks.onToast(
      `${curLv === 0 ? '建造完成' : '设施升级'}：${def.name} Lv.${curLv + 1}`,
      def.levelDescs[curLv + 1]
    );
    this.refreshHubWorld();
    return true;
  }

  harvestHubFarm() {
    tickFarmProduction(this.meta);
    const cores = this.meta.farmBank?.cores || 0;
    const coins = this.meta.farmBank?.coins || 0;
    if (cores <= 0 && coins <= 0) {
      this.callbacks.onToast('水培槽正在培育中', '完成一局地牢或稍等片刻即可收获脉冲核心与开局金币！');
      return false;
    }
    this.meta.pulseCores = (this.meta.pulseCores || 0) + cores;
    this.meta.pendingStartCoins = (this.meta.pendingStartCoins || 0) + coins;
    this.meta.farmBank.cores = 0;
    this.meta.farmBank.coins = 0;
    this.meta.farmBank.lastHarvestTs = Date.now();
    saveMeta(this.meta);
    audio.playPickup('core');
    const fac = this.room?.hubFacilities?.find((f) => f.id === 'farm');
    if (fac) {
      this.particles.ring(fac.x, fac.y - 20, 110, COLORS.lime, 0.45, 5);
      this.particles.burst(fac.x, fac.y - 20, COLORS.gold, 20, 240, 4, 0.42);
    }
    this.callbacks.onToast('🌱 水培农场收获成功！', `获得 +${cores} 脉冲核心，并储备 +$${coins} 下局开局金币！`);
    this.refreshHubWorld();
    return true;
  }

  unlockHubWeapon(weaponId) {
    const cost = WEAPON_UNLOCK_COSTS[weaponId] ?? 6;
    if ((this.meta.unlockedWeapons || []).includes(weaponId)) return this.selectHubWeapon(weaponId);
    if ((this.meta.pulseCores || 0) < cost) {
      this.callbacks.onToast('脉冲核心不足', `解锁此武器蓝图需要 ${cost} 脉冲核心`);
      return false;
    }
    this.meta.pulseCores -= cost;
    this.meta.unlockedWeapons = Array.from(new Set([...(this.meta.unlockedWeapons || []), weaponId]));
    this.meta.selectedWeapon = weaponId;
    saveMeta(this.meta);
    audio.playSynergy();
    const w = WEAPONS.find((item) => item.id === weaponId);
    this.callbacks.onToast(`🔓 解锁武器蓝图：${w?.name || weaponId}`, '已装备为主武器，可去右侧靶场假人试射！');
    this.refreshHubWorld();
    return true;
  }

  selectHubWeapon(weaponId) {
    if (!(this.meta.unlockedWeapons || []).includes(weaponId)) return false;
    this.meta.selectedWeapon = weaponId;
    saveMeta(this.meta);
    audio.playPickup('relic');
    const w = WEAPONS.find((item) => item.id === weaponId);
    this.callbacks.onToast(`🔫 切换初始主武器：${w?.name || weaponId}`, '快去右侧靶场假人试试手感吧！');
    this.refreshHubWorld();
    return true;
  }

  selectHubCocktail(cocktailId) {
    const barLv = this.meta.facilities?.bar || 0;
    const drink = COCKTAILS.find((c) => c.id === cocktailId);
    if (!drink || barLv < drink.reqBarLv) return false;
    this.meta.selectedCocktail = cocktailId;
    saveMeta(this.meta);
    audio.playPickup('heart');
    this.callbacks.onToast(`🍸 已点单：${drink.name}`, drink.desc);
    this.refreshHubWorld();
    return true;
  }

  selectHubPet(petId) {
    if ((this.meta.facilities?.nursery || 0) < 1) return false;
    const pet = PET_TYPES.find((pt) => pt.id === petId);
    if (!pet) return false;
    this.meta.selectedPet = petId;
    saveMeta(this.meta);
    audio.playEggHatch();
    this.callbacks.onToast(`🥚 选定随行伙伴：${pet.name}`, pet.desc);
    this.refreshHubWorld();
    return true;
  }

  buyLabUpgrade(upgradeId) {
    const labLv = this.meta.facilities?.lab || 0;
    const def = LAB_UPGRADES.find((u) => u.id === upgradeId);
    if (!def || labLv <= 0) return false;
    const cur = this.meta.labUpgrades?.[upgradeId] || 0;
    const cap = Math.min(def.max, labLv);
    if (cur >= cap) return false;
    const cost = def.costs[cur];
    if ((this.meta.pulseCores || 0) < cost) {
      this.callbacks.onToast('脉冲核心不足', `强化 ${def.name} 需要 ${cost} 脉冲核心`);
      return false;
    }
    this.meta.pulseCores -= cost;
    this.meta.labUpgrades[upgradeId] = cur + 1;
    saveMeta(this.meta);
    audio.playSynergy();
    this.callbacks.onToast(`🧬 义体强化成功：${def.name} Lv.${cur + 1}`, def.desc);
    this.refreshHubWorld();
    return true;
  }

  togglePause() {
    if (this.state === 'hub_modal') {
      this.closeHubFacility();
      return;
    }
    if (this.state === 'playing') {
      this.clearInput();
      this.state = 'paused';
      this.callbacks.onStateChange(this.state);
    } else if (this.state === 'paused' || this.state === 'build') {
      this.clearInput();
      this.state = 'playing';
      this.callbacks.onStateChange(this.state);
    }
  }

  toggleBuildInspector() {
    if (this.state === 'playing') {
      this.clearInput();
      this.state = 'build';
      this.callbacks.onStateChange(this.state);
    } else if (this.state === 'build') {
      this.clearInput();
      this.state = 'playing';
      this.callbacks.onStateChange(this.state);
    }
  }

  openDraft(terminal) {
    if (terminal.used) return;
    audio.playTerminal();
    this.clearInput();
    this.player.dashTimer = 0;
    if ((this.meta.facilities?.lab || 0) >= 3 && !terminal._labBonusGiven) {
      terminal.rerolls = (terminal.rerolls || 1) + 1;
      terminal._labBonusGiven = true;
    }
    this.activeDraft = {
      terminal,
      choices: generateDraftChoices(this.player),
      rerollCost: 8,
    };
    this.state = 'draft';
    this.callbacks.onDraftOpen(this.activeDraft);
    this.callbacks.onStateChange(this.state);
  }

  pickDraftChoice(index) {
    if (this.state !== 'draft' || !this.activeDraft) return;
    const choice = this.activeDraft.choices[index];
    if (!choice) return;

    this.activeDraft.terminal.used = true;
    this.activeDraft = null;
    this.clearInput();
    this.player.dashTimer = 0;
    this.hitstop = 0;
    this.state = 'playing';

    if (choice.kind === 'relic') {
      this.grantRelic(choice.item);
    } else if (choice.kind === 'weapon') {
      this.grantWeapon(choice.item);
    } else if (choice.kind === 'weapon_upgrade') {
      this.upgradeWeapon(choice.item);
    }

    this.callbacks.onStateChange(this.state);
    this.callbacks.onHudDirty();
  }

  rerollDraft() {
    if (this.state !== 'draft' || !this.activeDraft) return;
    const d = this.activeDraft;
    if (d.terminal.rerolls <= 0 || this.player.coins < d.rerollCost) return;
    this.player.coins -= d.rerollCost;
    d.terminal.rerolls -= 1;
    d.choices = generateDraftChoices(this.player);
    audio.playTerminal();
    this.callbacks.onDraftOpen(d);
    this.callbacks.onHudDirty();
  }

  dropWeapon(idx = this.player.weaponIndex) {
    const p = this.player;
    if (p.weapons.length <= 1) {
      this.particles.floatingText(p.x + p.w / 2, p.y - 14, '至少保留 1 把武器!', COLORS.pink, 13);
      return false;
    }
    if (idx < 0 || idx >= p.weapons.length) return false;
    const [removed] = p.weapons.splice(idx, 1);
    p.weaponIndex = Math.min(p.weaponIndex, p.weapons.length - 1);
    this.room.droppedWeapons.push({
      x: Math.max(this.room.left + 32, Math.min(this.room.right - 32, p.x + p.w / 2)),
      y: p.y + p.h - 18,
      weapon: removed,
    });
    audio.playPickup('coin');
    this.particles.floatingText(p.x + p.w / 2, p.y - 16, `已卸下 ${removed.name}`, removed.color, 13);
    this.refreshSynergies(true);
    this.callbacks.onHudDirty();
    return true;
  }

  salvageWeapon(idx) {
    const p = this.player;
    if (p.weapons.length <= 1) return false;
    if (idx < 0 || idx >= p.weapons.length) return false;
    const [removed] = p.weapons.splice(idx, 1);
    p.weaponIndex = Math.min(p.weaponIndex, p.weapons.length - 1);
    const gold = 10 * (removed.level || 1);
    p.coins += gold;
    audio.playPickup('coin');
    this.callbacks.onToast(`分解武器：${removed.name}`, `获得 +$${gold} 夜城金币`);
    this.refreshSynergies(true);
    this.callbacks.onHudDirty();
    return true;
  }

  onKeyDown(code) {
    audio.unlock();
    if (this.state === 'draft') {
      if (code === 'Digit1') this.pickDraftChoice(0);
      else if (code === 'Digit2') this.pickDraftChoice(1);
      else if (code === 'Digit3') this.pickDraftChoice(2);
      else if (code === 'KeyR') this.rerollDraft();
      return;
    }

    if (code === 'Tab' && (this.state === 'playing' || this.state === 'build')) {
      this.toggleBuildInspector();
      return;
    }
    if (code === 'Escape' && (this.state === 'playing' || this.state === 'paused' || this.state === 'build' || this.state === 'hub_modal')) {
      this.togglePause();
      return;
    }
    if (code === 'KeyR' && (this.state === 'gameover' || (this.state === 'playing' && !this.isHub))) {
      this.startGame();
      return;
    }
    if (this.state !== 'playing') return;

    if (!this.keys.has(code)) {
      if (code === 'KeyW' || code === 'Space' || code === 'ArrowUp') {
        this.player.jumpBuffer = 0.13;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        this.player.dropTimer = 0.24;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC') {
        this.tryDash();
      } else if (code === 'KeyQ') {
        this.switchWeapon(-1);
      } else if (code === 'KeyX') {
        this.dropWeapon(this.player.weaponIndex);
      } else if (code === 'KeyE') {
        if (!this.tryInteractNearest()) {
          this.switchWeapon(1);
        }
      } else if (code === 'KeyG' || code === 'KeyF') {
        this.throwBomb();
      } else if (code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1;
        if (idx >= 0 && idx < this.player.weapons.length) {
          this.player.weaponIndex = idx;
          this.callbacks.onHudDirty();
        }
      }
    }
    if (code === 'KeyA' || code === 'ArrowLeft') this.lastMoveDir = -1;
    else if (code === 'KeyD' || code === 'ArrowRight') this.lastMoveDir = 1;
    this.keys.add(code);
  }

  onKeyUp(code) {
    this.keys.delete(code);
    const leftHeld = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const rightHeld = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    if (leftHeld && !rightHeld) this.lastMoveDir = -1;
    else if (rightHeld && !leftHeld) this.lastMoveDir = 1;
    else if (!leftHeld && !rightHeld) this.lastMoveDir = 0;
  }

  tryInteractNearest() {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    // 0. Undercity Hub Facilities & Subway Dive Gate
    if (this.isHub) {
      if (this.room.diveGate && Math.hypot(pcx - this.room.diveGate.x, pcy - this.room.diveGate.y) < 92) {
        audio.playPortal();
        this.startGame();
        return true;
      }
      for (const fac of this.room.hubFacilities || []) {
        if (Math.hypot(pcx - fac.x, pcy - fac.y) < 84) {
          this.openHubFacility(fac.id);
          return true;
        }
      }
      return false;
    }

    // 1. Next-Floor Boss Portal (Explicit E press — no accidental touch warp!)
    if (this.room.portal && Math.hypot(pcx - this.room.portal.x, pcy - this.room.portal.y) < 82) {
      audio.playPortal();
      this.loadFloor(this.floor.floorNum + 1);
      return true;
    }

    // 2. Dropped Weapons on Floor
    for (let i = 0; i < (this.room.droppedWeapons || []).length; i++) {
      const dw = this.room.droppedWeapons[i];
      if (Math.hypot(pcx - dw.x, pcy - dw.y) < 68) {
        this.room.droppedWeapons.splice(i, 1);
        p.weapons.push(dw.weapon);
        p.weaponIndex = p.weapons.length - 1;
        audio.playPickup('relic');
        this.particles.floatingText(dw.x, dw.y - 16, `已装备 ${dw.weapon.name}`, dw.weapon.color, 13);
        this.refreshSynergies(false);
        this.callbacks.onHudDirty();
        return true;
      }
    }

    // 3. Upgrade Terminals
    for (const term of this.room.terminals) {
      if (!term.used && Math.hypot(pcx - term.x, pcy - term.y) < 84) {
        this.openDraft(term);
        return true;
      }
    }

    // 4. Event Node
    if (this.room.eventNode && this.room.eventNode.usesLeft > 0) {
      const ev = this.room.eventNode;
      if (Math.hypot(pcx - ev.x, pcy - ev.y) < 86) {
        this.triggerEventNode(ev);
        return true;
      }
    }

    // 5. Challenge Arena Trial Pillar
    if (this.room.trialPillar && this.room.trialPillar.state === 'idle') {
      const tp = this.room.trialPillar;
      if (Math.hypot(pcx - tp.x, pcy - tp.y) < 86) {
        this.startChallengeTrial(tp);
        return true;
      }
    }

    // 6. Shop items
    return this.tryBuyNearestShopItem();
  }

  triggerEventNode(ev) {
    const p = this.player;
    if (ev.kind === 'blood_altar') {
      if (p.hp <= 1) {
        this.particles.floatingText(ev.x, ev.y - 30, '红心不足 (需 >1)!', COLORS.red, 14);
        return;
      }
      p.hp -= 1;
      ev.usesLeft -= 1;
      audio.playHurt();
      this.particles.ring(ev.x, ev.y + 20, 120, COLORS.red, 0.4, 5);
      this.callbacks.onHudDirty();
      this.openDraft({ used: false, rerolls: 1 });
    } else if (ev.kind === 'gacha') {
      if (p.coins < ev.cost) {
        this.particles.floatingText(ev.x, ev.y - 30, '金币不足 ($6)!', COLORS.red, 14);
        return;
      }
      p.coins -= ev.cost;
      ev.usesLeft -= 1;
      audio.playTerminal();
      this.particles.burst(ev.x, ev.y + 10, COLORS.pink, 20, 260, 4, 0.45);
      const roll = Math.random();
      if (roll < 0.3) {
        this.spawnPickup(ev.x, ev.y, 'egg');
        this.callbacks.onToast('扭蛋中奖：神秘宠物蛋！', '清房后孵化为战斗宠物！');
      } else if (roll < 0.56) {
        const rel = pickRandomRelic(p.relics.map((r) => r.id));
        this.grantRelic(rel);
      } else if (roll < 0.8) {
        this.spawnPickup(ev.x - 16, ev.y, 'shield');
        this.spawnPickup(ev.x + 16, ev.y, 'heart');
        this.callbacks.onToast('扭蛋补给包！', '掉落全息护盾与生命红心！');
      } else if (roll < 0.92) {
        const w = WEAPONS[Math.floor(Math.random() * WEAPONS.length)];
        this.grantWeapon(w);
      } else {
        this.bombs.push({ x: ev.x, y: ev.y - 10, vx: (Math.random() - 0.5) * 180, vy: -240, fuse: 1.0 });
        this.callbacks.onToast('哎呀！抽中了一颗哑火手雷！', '快闪开！！');
      }
      this.callbacks.onHudDirty();
    } else if (ev.kind === 'vault_hack') {
      ev.usesLeft -= 1;
      audio.playSynergy();
      this.particles.ring(ev.x, ev.y + 20, 120, COLORS.cyan, 0.45, 5);
      this.spawnPickup(ev.x - 18, ev.y, 'core');
      this.spawnPickup(ev.x + 18, ev.y, 'core');
      for (let i = 0; i < 6; i++) this.spawnPickup(ev.x, ev.y, 'coin');

      if (Math.random() < 0.55) {
        this.room.terminals.push({
          x: ev.x + 135,
          y: this.room.bottom - 150 - 44,
          label: '骇入战利品终端 [3选1]',
          used: false,
          rerolls: 1,
        });
        this.callbacks.onToast('完美骇入保险箱！', '获得双倍脉冲核心与免费 3 选 1 终端！');
      } else {
        this.room.locked = true;
        this.room.cleared = false;
        this.spawnSafeEnemy('turret', this.room.left + 220, this.room.top + 180, false);
        this.spawnSafeEnemy('shield_knight', this.room.right - 260, this.room.bottom - 200, true);
        this.spawnSafeEnemy('sniper', this.room.right - 240, this.room.top + 160, false);
        this.callbacks.onToast('⚠ 触发安保警报！', '已夺取脉冲核心，击败安保小队解锁出口！');
      }
      this.callbacks.onHudDirty();
    }
  }

  // Ensures every spawned enemy is at a fair distance away from player AND has 0.78s warp-in telegraph
  spawnSafeEnemy(type, x, y, elite = false) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    let sx = Math.max(this.room.left + 80, Math.min(this.room.right - 120, x));
    let sy = Math.max(this.room.top + 80, Math.min(this.room.bottom - 100, y));

    if (Math.hypot(sx - pcx, sy - pcy) < 420) {
      sx = pcx < this.room.width / 2
        ? Math.min(this.room.right - 140, pcx + 480)
        : Math.max(this.room.left + 120, pcx - 480);
    }
    const e = createEnemy(type, sx, sy, this.floor.floorNum, elite);
    this.room.enemies.push(e);
    this.particles.ring(sx + e.w / 2, sy + e.h / 2, elite ? 68 : 48, e.color, 0.4, 3);
    return e;
  }

  startChallengeTrial(tp) {
    tp.state = 'active';
    tp.wave = 1;
    this.room.locked = true;
    this.room.cleared = false;
    audio.playBossRoar();
    this.spawnTrialWave(1);
    this.callbacks.onToast('⚔ 超频试炼开启：第 1 / 2 波', '大竞技场敌军正在折跃入场，做好战斗准备！');
    this.callbacks.onHudDirty();
  }

  spawnTrialWave(wave) {
    const types = ['shield_knight', 'sniper', 'hopper', 'turret', 'dasher', 'caster'];
    const count = wave === 1 ? 6 : 7;
    for (let i = 0; i < count; i++) {
      const t = types[(i + wave) % types.length];
      const ex = this.room.left + 180 + (i * (this.room.right - this.room.left - 360)) / Math.max(1, count - 1);
      const ey = t === 'turret' || t === 'caster' || t === 'sniper' ? this.room.top + 180 : this.room.bottom - 260;
      this.spawnSafeEnemy(t, ex, ey, i === 0 || (wave === 2 && i === count - 1));
    }
  }

  switchWeapon(dir) {
    const len = this.player.weapons.length;
    if (len <= 1) return;
    this.player.weaponIndex = (this.player.weaponIndex + dir + len) % len;
    this.particles.floatingText(
      this.player.x + this.player.w / 2,
      this.player.y - 12,
      `${this.player.weapon.name} Lv.${this.player.weapon.level}`,
      this.player.weapon.color,
      14
    );
    this.callbacks.onHudDirty();
  }

  tryDash() {
    const p = this.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0) return;
    let dir = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dir -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dir += 1;
    if (dir === 0 && this.touchMove.x !== 0) {
      dir = Math.sign(this.touchMove.x);
    }
    if (dir === 0) {
      dir = this.mouse.worldX >= p.x + p.w / 2 ? 1 : -1;
    }
    p.dashDir = dir;
    p.dashTimer = PHYSICS.DASH_DURATION;
    p.dashCooldown = PHYSICS.DASH_COOLDOWN * p.mods.dashCdMult;
    p.invuln = Math.max(p.invuln, PHYSICS.DASH_DURATION + 0.08);
    p.vy = 0;
    audio.playDash();
    this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, COLORS.cyan, 10, 220, 3, 0.25, 0);
  }

  throwBomb() {
    const p = this.player;
    if (p.bombs <= 0) return;
    p.bombs--;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const ang = Math.atan2(this.mouse.worldY - cy, this.mouse.worldX - cx);
    this.bombs.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * 480 + p.vx * 0.25,
      vy: Math.sin(ang) * 480 - 150,
      fuse: 1.1,
    });
    this.callbacks.onHudDirty();
  }

  teleportToRoom(targetRoom) {
    if (this.state !== 'playing') return;
    if (!targetRoom || !targetRoom.visited || !targetRoom.cleared || this.room.locked) return;
    if (targetRoom.id === this.room.id) return;

    this.room = targetRoom;
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    // Safe landing on room center-left with 1.4s invulnerability!
    this.player.x = this.room.width / 2 - 140;
    this.player.y = this.room.bottom - this.player.h - 4;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.invuln = 1.4;
    this.doorCooldown = 0.45;
    this.transitionAlpha = 0.65;
    this.snapCamera();
    audio.playPortal();
    this.particles.ring(this.player.x + 15, this.player.y + 22, 70, COLORS.cyan, 0.35, 4);
    this.callbacks.onHudDirty();
  }

  update(dt) {
    if (this.state !== 'playing') return;

    this.time += dt;
    if (this.transitionAlpha > 0) {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.8);
    }
    if (this.shake.mag > 0) {
      this.shake.mag = Math.max(0, this.shake.mag - dt * 26);
    }
    if (this.combo.timer > 0) {
      this.combo.timer -= dt;
      if (this.combo.timer <= 0) {
        this.combo.count = 0;
        this.callbacks.onHudDirty();
      }
    }
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    if (this.doorCooldown > 0) this.doorCooldown -= dt;

    this.updateRoomGimmicks(dt);
    this.updatePlayer(dt);
    this.updateCamera(dt);
    this.updateEggsPetsAndBlades(dt);
    this.updateBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateBombs(dt);
    this.updateEnemies(dt);
    if (this.isHub) this.updateHubExtras(dt);
    this.updatePickupsAndInteractables(dt);
    this.checkDoors();
    this.particles.update(dt, this.room.bottom);
  }

  updateHubExtras(dt) {
    this.farmTickTimer += dt;
    if (this.farmTickTimer >= 4.0) {
      this.farmTickTimer = 0;
      if (tickFarmProduction(this.meta)) {
        saveMeta(this.meta);
        this.callbacks.onHudDirty();
      }
    }

    for (const pet of this.room.hubPets || []) {
      pet.phase += dt * 2.2;
      pet.x = pet.baseX + Math.cos(pet.phase * 0.7) * 34;
      pet.y = pet.baseY + Math.sin(pet.phase * 1.4) * 14;
    }

    const d = this.room.trainingDummy;
    if (d) {
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
      if (d.wobble > 0) d.wobble = Math.max(0, d.wobble - dt * 4.5);
      const cutoff = this.time - 2.5;
      while (d.recentHits.length > 0 && d.recentHits[0].t < cutoff) {
        d.recentHits.shift();
      }
      const sum = d.recentHits.reduce((acc, h) => acc + h.dmg, 0);
      d.dps = d.recentHits.length > 0 ? Math.round(sum / 2.5) : 0;
    }
  }

  updateRoomGimmicks(dt) {
    for (const mp of this.room.movingPlatforms || []) {
      const prevX = mp.x;
      const prevY = mp.y;
      mp.x = mp.baseX + Math.sin(this.time * mp.speed + mp.phase) * mp.ampX;
      mp.y = mp.baseY + Math.sin(this.time * mp.speed + mp.phase) * mp.ampY;
      mp.vx = dt > 0 ? (mp.x - prevX) / dt : 0;
      mp.vy = dt > 0 ? (mp.y - prevY) / dt : 0;
    }

    for (const pad of this.room.jumpPads || []) {
      if (pad.flash > 0) pad.flash = Math.max(0, pad.flash - dt);
    }

    const p = this.player;
    for (const l of this.room.lasers || []) {
      if (getLaserState(l, this.time) !== 'active') continue;
      if (rectOverlap(p.x + 4, p.y + 4, p.w - 8, p.h - 4, l.x, l.y, l.w, l.h)) {
        this.damagePlayer(1);
      }
      for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
        const e = this.room.enemies[ei];
        if (e.isBoss || e.spawnDelay > 0) continue;
        const last = this.laserHitCooldowns.get(e) || 0;
        if (this.time - last > 0.35 && rectOverlap(e.x, e.y, e.w, e.h, l.x, l.y, l.w, l.h)) {
          this.laserHitCooldowns.set(e, this.time);
          this.damageEnemy(e, ei, 24, e.x + e.w / 2, l.y, COLORS.red, false);
        }
      }
    }
  }

  updatePlayer(dt) {
    const p = this.player;
    if (!Number.isFinite(p.vx)) p.vx = 0;
    if (!Number.isFinite(p.vy)) p.vy = 0;
    if (!Number.isFinite(p.x)) p.x = this.room.width / 2 - p.w / 2;
    if (!Number.isFinite(p.y)) p.y = this.room.bottom - 200;

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);

    if (p.pendingDoubleTap > 0) {
      p.pendingDoubleTap -= dt;
      if (p.pendingDoubleTap <= 0) {
        this.firePlayerWeapon(true);
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * PHYSICS.DASH_SPEED;
      p.vy = 0;
      if (Math.random() < 0.7) {
        this.particles.ghost(p.x, p.y, p.w, p.h, COLORS.cyan);
      }
    } else {
      const leftHeld = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const rightHeld = this.keys.has('KeyD') || this.keys.has('ArrowRight');
      let move = 0;
      if (leftHeld && rightHeld) move = this.lastMoveDir || 0;
      else if (leftHeld) move = -1;
      else if (rightHeld) move = 1;
      else if (this.touchMove.x !== 0) move = Math.max(-1, Math.min(1, this.touchMove.x));

      const maxSpd = PHYSICS.BASE_SPEED * p.mods.speedMult;
      if (move !== 0) {
        p.vx += move * PHYSICS.MOVE_ACCEL * dt;
        if (Math.abs(p.vx) > maxSpd) p.vx = Math.sign(p.vx) * maxSpd;
      } else {
        const dec = PHYSICS.MOVE_FRICTION * dt;
        if (Math.abs(p.vx) <= dec) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * dec;
      }

      p.vy = Math.min(PHYSICS.MAX_FALL, p.vy + PHYSICS.GRAVITY * dt);

      if (p.jumpBuffer > 0) {
        if (p.coyote > 0) {
          p.vy = PHYSICS.JUMP_VEL;
          p.grounded = false;
          p.coyote = 0;
          p.jumpBuffer = 0;
          p.jumpsLeft = p.mods.maxJumps - 1;
          audio.playJump(false);
          this.particles.burst(p.x + p.w / 2, p.y + p.h, COLORS.cyan, 6, 120, 3, 0.22);
        } else if (p.jumpsLeft > 0) {
          p.vy = PHYSICS.JUMP_VEL * 0.92;
          p.jumpsLeft--;
          p.jumpBuffer = 0;
          audio.playJump(true);
          this.particles.ring(p.x + p.w / 2, p.y + p.h, 30, COLORS.pink, 0.22, 3);
        }
      }
    }

    // Horizontal move + Solid Cover
    p.x += p.vx * dt;
    for (const s of this.room.solids || []) {
      if (rectOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
        if (p.vx > 0) p.x = s.x - p.w;
        else if (p.vx < 0) p.x = s.x + s.w;
        p.vx = 0;
      }
    }
    if (p.x < this.room.left) {
      p.x = this.room.left;
      p.vx = 0;
    }
    if (p.x + p.w > this.room.right) {
      p.x = this.room.right - p.w;
      p.vx = 0;
    }

    // Vertical move
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;

    const allOneWay = [...this.room.platforms, ...(this.room.movingPlatforms || [])];
    if (p.vy >= 0 && p.dropTimer <= 0) {
      for (const plat of allOneWay) {
        if (
          p.x + p.w > plat.x + 4 &&
          p.x < plat.x + plat.w - 4 &&
          prevBottom <= plat.y + 16 &&
          p.y + p.h >= plat.y
        ) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.coyote = 0.1;
          p.jumpsLeft = p.mods.maxJumps;
          if (plat.vx) {
            p.x = Math.max(this.room.left, Math.min(this.room.right - p.w, p.x + plat.vx * dt));
          }
        }
      }
    }

    for (const s of this.room.solids || []) {
      if (rectOverlap(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
        if (p.vy >= 0 && prevBottom <= s.y + 14) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.coyote = 0.1;
          p.jumpsLeft = p.mods.maxJumps;
        } else if (p.vy < 0) {
          p.y = s.y + s.h;
          p.vy = 0;
        }
      }
    }

    if (p.y + p.h >= this.room.bottom) {
      p.y = this.room.bottom - p.h;
      p.vy = 0;
      p.grounded = true;
      p.coyote = 0.1;
      p.jumpsLeft = p.mods.maxJumps;
    }
    if (p.y < this.room.top) {
      p.y = this.room.top;
      p.vy = 0;
    }

    // Jump Pads (holding S / Down suppresses bounce cleanly!)
    const holdingDown = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchMove.down;
    if (!holdingDown) {
      for (const pad of this.room.jumpPads || []) {
        if (rectOverlap(p.x + 2, p.y + p.h - 10, p.w - 4, 12, pad.x, pad.y - 2, pad.w, pad.h + 4)) {
          p.vy = pad.power;
          p.grounded = false;
          p.jumpsLeft = p.mods.maxJumps;
          pad.flash = 0.25;
          audio.playJump(true);
          this.particles.ring(pad.x + pad.w / 2, pad.y, 44, COLORS.lime, 0.25, 4);
          this.particles.burst(pad.x + pad.w / 2, pad.y, COLORS.lime, 10, 220, 3, 0.3);
        }
      }
    }

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const last = p.trailHistory[0];
    if (!last || Math.hypot(cx - last.x, cy - last.y) > 8) {
      p.trailHistory.unshift({ x: cx, y: cy });
      if (p.trailHistory.length > 80) p.trailHistory.pop();
    }

    this.applyTouchAim();

    if (this.mouse.down && p.fireCooldown <= 0) {
      this.firePlayerWeapon(false);
    }
  }

  firePlayerWeapon(isBonusVolley = false) {
    const p = this.player;
    const w = p.weapon;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2 + 2;
    const baseAngle = Math.atan2(this.mouse.worldY - cy, this.mouse.worldX - cx);
    const facing = Math.cos(baseAngle) >= 0 ? 1 : -1;

    const lvDmgMult = 1 + (w.level - 1) * 0.28;
    const lvFireMult = Math.pow(0.88, w.level - 1);
    const lvBonusPellets = w.level >= 3 ? 1 : 0;

    const totalPellets = w.pellets + p.mods.bonusPellets + lvBonusPellets;
    const spreadArc = Math.max(w.spread, totalPellets > 1 ? 0.14 + totalPellets * 0.045 : w.spread);

    const hasStormPrism = p.activeSynergyIds.has('storm_prism');
    const chainCount = w.chain + p.mods.chainLightning + (hasStormPrism ? 2 : 0);

    for (let i = 0; i < totalPellets; i++) {
      let offset = 0;
      if (totalPellets > 1) {
        offset = (i / (totalPellets - 1) - 0.5) * spreadArc + (Math.random() - 0.5) * 0.03;
      } else {
        offset = (Math.random() - 0.5) * w.spread;
      }
      const ang = baseAngle + offset;
      const spd = w.bulletSpeed * (0.96 + Math.random() * 0.08);
      this.bullets.push({
        x: cx + Math.cos(ang) * 24,
        y: cy + Math.sin(ang) * 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: w.bulletRadius * p.mods.bulletSizeMult,
        damage: Math.round(w.damage * lvDmgMult * p.mods.damageMult),
        color: w.color,
        pierce: w.pierce,
        bounces: w.bounces + p.mods.bonusBounces,
        bounceSplit: p.mods.bounceSplit,
        homing: w.homing + p.mods.bonusHoming,
        explosive: p.mods.explosive,
        chain: chainCount,
        frost: p.mods.frost,
        life: 1.85,
        hitSet: new Set(),
      });
    }

    if (!isBonusVolley) {
      p.shotCounter += 1;
      p.fireCooldown = Math.max(0.055, w.fireRate * lvFireMult * p.mods.fireRateMult);

      if (p.mods.doubleTapChance > 0 && Math.random() < p.mods.doubleTapChance) {
        p.pendingDoubleTap = 0.065;
      }

      if (p.activeSynergyIds.has('phantom_volley') && p.shotCounter % 4 === 0) {
        for (let m = -1; m <= 1; m++) {
          const mang = baseAngle + m * 0.42;
          this.bullets.push({
            x: cx,
            y: cy,
            vx: Math.cos(mang) * 580,
            vy: Math.sin(mang) * 580,
            r: 6,
            damage: Math.round(18 * p.mods.damageMult),
            color: COLORS.violet,
            pierce: 0,
            bounces: 1,
            bounceSplit: 0,
            homing: 9.5,
            explosive: p.mods.explosive,
            chain: chainCount > 0 ? 1 : 0,
            frost: p.mods.frost,
            life: 2.1,
            hitSet: new Set(),
          });
        }
      }
    }

    p.muzzleFlash = 0.06;
    p.vx -= Math.cos(baseAngle) * w.recoil * 0.22;
    this.shake.mag = Math.max(this.shake.mag, w.id === 'scatter' ? 4.5 : 2.1);
    audio.playShoot(w.id);
    this.particles.casing(cx + facing * 6, cy - 2, facing, w.color);
    this.particles.directionalSparks(
      cx + Math.cos(baseAngle) * 26,
      cy + Math.sin(baseAngle) * 26,
      baseAngle,
      w.color,
      4,
      240
    );
  }

  updateEggsPetsAndBlades(dt) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const armada = p.activeSynergyIds.has('drone_armada');

    p.eggs.forEach((egg, idx) => {
      const target = p.trailHistory[Math.min(p.trailHistory.length - 1, (idx + 1) * 5)] || { x: pcx - 24, y: pcy };
      egg.x += (target.x - egg.x) * Math.min(1, dt * 8);
      egg.y += (target.y - egg.y) * Math.min(1, dt * 8);
    });

    p.pets.forEach((pet, idx) => {
      const orbitAng = this.time * 2.3 + (Math.PI * 2 * idx) / Math.max(1, p.pets.length);
      const tx = pcx + Math.cos(orbitAng) * 54;
      const ty = pcy - 10 + Math.sin(orbitAng) * 42;
      pet.x += (tx - pet.x) * Math.min(1, dt * 10);
      pet.y += (ty - pet.y) * Math.min(1, dt * 10);

      if (pet.type.id === 'laser_drone' || pet.type.id === 'bomb_buddy') {
        pet.cooldown -= dt * (armada ? 2.0 : 1.0);
        if (pet.cooldown <= 0 && this.room.enemies.length > 0) {
          const target = this.findNearestEnemy(pet.x, pet.y);
          if (target) {
            const ang = Math.atan2(target.y + target.h / 2 - pet.y, target.x + target.w / 2 - pet.x);
            const isBomb = pet.type.id === 'bomb_buddy';
            this.bullets.push({
              x: pet.x,
              y: pet.y,
              vx: Math.cos(ang) * (isBomb ? 480 : 700),
              vy: Math.sin(ang) * (isBomb ? 480 : 700),
              r: isBomb ? 6 : 4,
              damage: Math.round((isBomb ? 22 : 10) * p.mods.damageMult),
              color: pet.type.color,
              pierce: 0,
              bounces: 0,
              bounceSplit: 0,
              homing: isBomb ? 4 : 0,
              explosive: isBomb ? 1 : 0,
              chain: p.mods.chainLightning > 0 ? 1 : 0,
              frost: p.mods.frost,
              life: 1.5,
              hitSet: new Set(),
            });
            pet.cooldown = pet.type.cooldown;
          }
        }
      }
    });

    if (p.mods.orbitalBlades > 0) {
      const spinSpeed = armada ? 5.6 : 3.4;
      for (let i = 0; i < p.mods.orbitalBlades; i++) {
        const ang = this.time * spinSpeed + (Math.PI * 2 * i) / p.mods.orbitalBlades;
        const bx = pcx + Math.cos(ang) * 66;
        const by = pcy + Math.sin(ang) * 66;

        for (let bi = this.enemyBullets.length - 1; bi >= 0; bi--) {
          const eb = this.enemyBullets[bi];
          if (Math.hypot(eb.x - bx, eb.y - by) < 18 + eb.r) {
            this.particles.burst(eb.x, eb.y, COLORS.pink, 5, 140, 2.5, 0.2, 0);
            this.enemyBullets.splice(bi, 1);
          }
        }

        for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
          const e = this.room.enemies[ei];
          if (e.spawnDelay > 0) continue;
          const lastHit = this.bladeHitCooldowns.get(e) || 0;
          if (this.time - lastHit > 0.22 && circleRectHit(bx, by, 16, e.x, e.y, e.w, e.h)) {
            this.bladeHitCooldowns.set(e, this.time);
            this.damageEnemy(e, ei, Math.round(18 * p.mods.damageMult), bx, by, COLORS.pink, false);
          }
        }
      }
    }
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.homing > 0 && this.room.enemies.length > 0) {
        const target = this.findNearestEnemy(b.x, b.y, b.hitSet);
        if (target) {
          const tx = target.x + target.w / 2;
          const ty = target.y + target.h / 2;
          const desired = Math.atan2(ty - b.y, tx - b.x);
          const speed = Math.hypot(b.vx, b.vy);
          let current = Math.atan2(b.vy, b.vx);
          let diff = desired - current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          current += Math.max(-b.homing * dt, Math.min(b.homing * dt, diff));
          b.vx = Math.cos(current) * speed;
          b.vy = Math.sin(current) * speed;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let hitWall = false;
      let bounced = false;
      if (b.x - b.r < this.room.left || b.x + b.r > this.room.right) {
        if (b.bounces > 0) {
          b.vx = -b.vx;
          b.x = Math.max(this.room.left + b.r, Math.min(this.room.right - b.r, b.x));
          b.bounces--;
          bounced = true;
        } else {
          hitWall = true;
        }
      }
      if (b.y - b.r < this.room.top || b.y + b.r > this.room.bottom) {
        if (b.bounces > 0) {
          b.vy = -b.vy;
          b.y = Math.max(this.room.top + b.r, Math.min(this.room.bottom - b.r, b.y));
          b.bounces--;
          bounced = true;
        } else {
          hitWall = true;
        }
      }

      if (!hitWall) {
        for (const s of this.room.solids || []) {
          if (circleRectHit(b.x, b.y, b.r, s.x, s.y, s.w, s.h)) {
            if (b.bounces > 0) {
              b.vx = -b.vx;
              b.bounces--;
              bounced = true;
            } else {
              hitWall = true;
            }
            break;
          }
        }
      }

      if (bounced) {
        this.particles.burst(b.x, b.y, b.color, 4, 120, 2.5, 0.2, 0);
        if (b.bounceSplit > 0) {
          b.bounceSplit -= 1;
          const baseAng = Math.atan2(b.vy, b.vx);
          const spd = Math.hypot(b.vx, b.vy) * 0.9;
          for (const dAng of [-0.36, 0.36]) {
            this.bullets.push({
              x: b.x,
              y: b.y,
              vx: Math.cos(baseAng + dAng) * spd,
              vy: Math.sin(baseAng + dAng) * spd,
              r: Math.max(3.5, b.r * 0.72),
              damage: Math.max(6, Math.round(b.damage * 0.55)),
              color: COLORS.pink,
              pierce: 0,
              bounces: 0,
              bounceSplit: 0,
              homing: b.homing * 0.7,
              explosive: 0,
              chain: b.chain > 0 ? 1 : 0,
              frost: b.frost,
              life: 0.9,
              hitSet: new Set(),
            });
          }
        }
      }

      if (hitWall) {
        if (b.explosive > 0) this.triggerMiniExplosion(b.x, b.y, b.damage * 0.7, b.color, false);
        this.particles.burst(b.x, b.y, b.color, 5, 140, 2.5, 0.22, 0);
        this.bullets.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
        const c = this.room.crates[ci];
        if (circleRectHit(b.x, b.y, b.r, c.x, c.y, c.w, c.h)) {
          c.hp -= b.damage;
          c.flash = 0.08;
          audio.playHit();
          this.particles.burst(b.x, b.y, c.kind === 'barrel' ? COLORS.red : COLORS.gold, 5, 150, 3, 0.25);
          if (c.hp <= 0) this.breakCrateOrBarrel(ci);
          consumed = true;
          break;
        }
      }
      if (consumed) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Hub Training Dummy target practice!
      if (this.isHub && this.room.trainingDummy) {
        const d = this.room.trainingDummy;
        if (!b.hitSet.has(d) && circleRectHit(b.x, b.y, b.r, d.x, d.y, d.w, d.h)) {
          b.hitSet.add(d);
          const isCrit = Math.random() < this.player.mods.critChance;
          const dmg = Math.max(1, Math.round(b.damage * (isCrit ? 1.85 : 1)));
          d.hitFlash = 0.1;
          d.wobble = 1.0;
          d.totalDamage += dmg;
          d.recentHits.push({ t: this.time, dmg });
          audio.playHit();
          this.particles.burst(b.x, b.y, isCrit ? COLORS.gold : b.color, isCrit ? 9 : 5, 190, 3, 0.24, 0);
          this.particles.floatingText(
            d.x + d.w / 2 + (Math.random() - 0.5) * 16,
            d.y - 6,
            isCrit ? `CRIT ${dmg}!` : `${dmg}`,
            isCrit ? COLORS.gold : COLORS.white,
            isCrit ? 15 : 12
          );
          if (b.pierce > 0) b.pierce--;
          else {
            this.bullets.splice(i, 1);
            continue;
          }
        }
      }

      for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
        const e = this.room.enemies[ei];
        if (e.spawnDelay > 0 || b.hitSet.has(e)) continue;
        if (circleRectHit(b.x, b.y, b.r, e.x, e.y, e.w, e.h)) {
          // Shield Knight Frontal Energy Shield Check! (Non-piercing frontal bullets get blocked!)
          if (e.hasFrontShield && b.pierce <= 0) {
            const bulletFromFront = (b.vx < 0 && e.facing > 0) || (b.vx > 0 && e.facing < 0);
            if (bulletFromFront) {
              audio.playHit();
              this.particles.burst(b.x, b.y, '#00f5ff', 7, 190, 3, 0.22, 0);
              this.particles.floatingText(e.x + e.w / 2, e.y - 8, '盾牌格挡!', '#38bdf8', 12);
              if (b.explosive > 0) this.triggerMiniExplosion(b.x, b.y, Math.round(b.damage * 0.65), COLORS.orange, false);
              if (b.chain > 0) this.triggerChainLightning(e, b.x, b.y, b.damage, b.chain);
              consumed = true;
              break;
            }
          }

          b.hitSet.add(e);
          if (b.frost > 0) e.chillTimer = 2.6;

          const comboCrit = Math.min(0.2, this.combo.count * 0.03);
          const isCrit = Math.random() < this.player.mods.critChance + comboCrit;
          let finalDmg = b.damage;
          if (e.chillTimer > 0 && this.player.activeSynergyIds.has('cryo_superconductor')) {
            finalDmg = Math.round(finalDmg * 1.5);
          }
          if (isCrit) {
            finalDmg = Math.round(finalDmg * 2.1);
            audio.playCrit();
          }

          this.damageEnemy(e, ei, finalDmg, b.x, b.y, isCrit ? COLORS.gold : b.color, isCrit);

          if (b.chain > 0) this.triggerChainLightning(e, b.x, b.y, b.damage, b.chain);

          const infernoCrit = isCrit && this.player.activeSynergyIds.has('neon_inferno');
          if (b.explosive > 0 || infernoCrit) {
            this.triggerMiniExplosion(
              b.x,
              b.y,
              Math.round(finalDmg * (infernoCrit ? 0.95 : 0.72)),
              infernoCrit ? COLORS.pink : COLORS.orange,
              infernoCrit
            );
          }

          if (b.pierce > 0) {
            b.pierce--;
          } else {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.bullets.splice(i, 1);
      }
    }
  }

  triggerChainLightning(sourceEnemy, startX, startY, baseDmg, jumps) {
    const visited = new Set([sourceEnemy]);
    let curX = startX;
    let curY = startY;
    const stormBoost = this.player.activeSynergyIds.has('storm_prism') ? 1.5 : 1.0;
    const cryoZap = this.player.activeSynergyIds.has('cryo_superconductor');

    for (let j = 0; j < jumps; j++) {
      let nearest = null;
      let nearestIdx = -1;
      let bestDist = 270;
      for (let ei = 0; ei < this.room.enemies.length; ei++) {
        const cand = this.room.enemies[ei];
        if (cand.spawnDelay > 0 || visited.has(cand)) continue;
        const d = Math.hypot(cand.x + cand.w / 2 - curX, cand.y + cand.h / 2 - curY);
        if (d < bestDist) {
          bestDist = d;
          nearest = cand;
          nearestIdx = ei;
        }
      }
      if (!nearest) break;
      visited.add(nearest);
      const tx = nearest.x + nearest.w / 2;
      const ty = nearest.y + nearest.h / 2;
      this.particles.lightning(curX, curY, tx, ty, '#38bdf8', 0.18, 2.8);
      audio.playZap();
      const zapCrit = cryoZap && nearest.chillTimer > 0;
      const dmg = Math.round(baseDmg * 0.65 * stormBoost * (zapCrit ? 1.8 : 1));
      this.damageEnemy(nearest, nearestIdx, dmg, tx, ty, '#38bdf8', zapCrit);
      curX = tx;
      curY = ty;
    }
  }

  triggerMiniExplosion(x, y, damage, color, isMega = false) {
    const radius = isMega ? 132 : 84;
    this.particles.ring(x, y, radius, color, 0.28, isMega ? 6 : 4);
    this.particles.burst(x, y, color, isMega ? 18 : 10, isMega ? 290 : 220, 3.8, 0.34);

    for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
      const e = this.room.enemies[ei];
      if (e.spawnDelay > 0) continue;
      if (Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) <= radius + e.w * 0.4) {
        this.damageEnemy(e, ei, damage, x, y, color, false);
      }
    }

    if (this.player.activeSynergyIds.has('cluster_nova') && this.bullets.length < 75) {
      for (let k = 0; k < 4; k++) {
        const ang = (Math.PI * 2 * k) / 4 + Math.random() * 0.5;
        this.bullets.push({
          x,
          y,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          r: 4.5,
          damage: Math.max(8, Math.round(damage * 0.5)),
          color: COLORS.gold,
          pierce: 0,
          bounces: 2,
          bounceSplit: 0,
          homing: 2,
          explosive: 0,
          chain: 0,
          frost: 0,
          life: 0.75,
          hitSet: new Set(),
        });
      }
    }
  }

  updateEnemyBullets(dt) {
    const p = this.player;
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let hitCover = false;
      for (const s of this.room.solids || []) {
        if (circleRectHit(b.x, b.y, b.r, s.x, s.y, s.w, s.h)) {
          hitCover = true;
          break;
        }
      }

      if (
        hitCover ||
        b.life <= 0 ||
        b.x < this.room.left ||
        b.x > this.room.right ||
        b.y < this.room.top ||
        b.y > this.room.bottom
      ) {
        if (hitCover) this.particles.burst(b.x, b.y, b.color, 4, 110, 2, 0.18, 0);
        this.enemyBullets.splice(i, 1);
        continue;
      }

      let blocked = false;
      for (const pet of p.pets) {
        if (pet.type.id === 'shield_bot' && Math.hypot(pet.x - b.x, pet.y - b.y) < 18 + b.r) {
          this.particles.burst(b.x, b.y, COLORS.violet, 6, 150, 3, 0.22, 0);
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      if (circleRectHit(b.x, b.y, b.r * 0.85, p.x + 4, p.y + 4, p.w - 8, p.h - 8)) {
        this.damagePlayer(1);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  updateBombs(dt) {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.vy += PHYSICS.GRAVITY * 0.8 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < this.room.left + 10) {
        b.x = this.room.left + 10;
        b.vx = -b.vx * 0.6;
      }
      if (b.x > this.room.right - 10) {
        b.x = this.room.right - 10;
        b.vx = -b.vx * 0.6;
      }
      if (b.y > this.room.bottom - 10) {
        b.y = this.room.bottom - 10;
        b.vy = -b.vy * 0.45;
        b.vx *= 0.72;
      }

      if (b.fuse <= 0) {
        this.explodeArea(b.x, b.y, 160, 110);
        this.bombs.splice(i, 1);
      }
    }
  }

  explodeArea(x, y, radius, damage) {
    audio.playExplosion();
    this.shake.mag = Math.max(this.shake.mag, 13);
    this.particles.ring(x, y, radius, COLORS.pink, 0.38, 6);
    this.particles.burst(x, y, COLORS.gold, 28, 390, 5, 0.5);
    this.particles.burst(x, y, COLORS.pink, 20, 320, 4, 0.45);

    for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
      const c = this.room.crates[ci];
      if (Math.hypot(c.x + c.w / 2 - x, c.y + c.h / 2 - y) <= radius) {
        this.breakCrateOrBarrel(ci);
      }
    }
    for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
      const e = this.room.enemies[ei];
      if (e.spawnDelay > 0) continue;
      if (Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) <= radius + e.w * 0.4) {
        this.damageEnemy(e, ei, damage, x, y, COLORS.gold, false);
      }
    }
  }

  updateEnemies(dt) {
    const spawnEnemyBullet = (x, y, ang, spd, r, color) => {
      this.enemyBullets.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r,
        color,
        life: 3.6,
      });
    };

    const spawnHelper = (type, x, y) => {
      this.spawnSafeEnemy(type, x, y, false);
    };

    for (const c of this.room.crates) {
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
    }

    for (let i = this.room.enemies.length - 1; i >= 0; i--) {
      const e = this.room.enemies[i];
      updateEnemy(e, dt, this.player, this.room, spawnEnemyBullet, this.particles, spawnHelper);

      if (
        e.spawnDelay <= 0 &&
        rectOverlap(
          this.player.x + 4,
          this.player.y + 4,
          this.player.w - 8,
          this.player.h - 8,
          e.x + 4,
          e.y + 4,
          e.w - 8,
          e.h - 8
        )
      ) {
        this.damagePlayer(e.contactDamage);
      }
    }

    const boss = this.room.enemies.find((e) => e.isBoss);
    this.callbacks.onBossUpdate(boss || null);
  }

  damageEnemy(e, index, dmg, hx, hy, color, isCrit = false) {
    const actualIdx = this.room.enemies[index] === e ? index : this.room.enemies.indexOf(e);
    if (actualIdx === -1) return;

    e.hp -= dmg;
    e.flash = 0.08;
    audio.playHit();
    this.particles.burst(hx, hy, color, isCrit ? 9 : 5, isCrit ? 220 : 160, isCrit ? 4 : 3, 0.24, 0);
    this.particles.floatingText(
      e.x + e.w / 2,
      e.y - 4,
      isCrit ? `CRIT ${dmg}!` : `${dmg}`,
      color,
      isCrit ? 19 : e.isBoss ? 17 : 14
    );

    if (e.hp <= 0) {
      this.room.enemies.splice(actualIdx, 1);
      this.stats.kills++;
      this.meta.totalKills++;
      this.combo.count += 1;
      this.combo.timer = 4.6;
      audio.playEnemyDeath();
      this.shake.mag = Math.max(this.shake.mag, e.isBoss ? 16 : e.elite ? 9 : 5);
      this.hitstop = e.isBoss ? 0.07 : e.elite ? 0.04 : 0.02;

      const cx = e.x + e.w / 2;
      const cy = e.y + e.h / 2;
      this.particles.burst(cx, cy, e.color, e.isBoss ? 48 : 20, e.isBoss ? 440 : 280, e.isBoss ? 6 : 4, 0.55);
      this.particles.ring(cx, cy, e.isBoss ? 185 : e.elite ? 85 : 54, e.color, 0.35, e.isBoss ? 6 : 3);

      if (e.elite && e.affix?.id === 'splitter') {
        for (const ox of [-32, 32]) {
          const child = createEnemy('hopper', cx + ox, cy - 10, this.floor.floorNum, false);
          child.spawnDelay = 0.35;
          child.hp = Math.round(child.hp * 0.55);
          child.maxHp = child.hp;
          this.room.enemies.push(child);
        }
      }

      const coinCount = e.isBoss ? 10 : e.elite ? 5 : 1 + Math.floor(Math.random() * 2);
      for (let c = 0; c < coinCount; c++) {
        this.spawnPickup(cx, cy, 'coin');
      }
      if (e.elite) this.spawnPickup(cx, cy, 'core');
      if (!e.isBoss && Math.random() < 0.16) this.spawnPickup(cx, cy, 'heart');
      if (!e.isBoss && Math.random() < 0.13) this.spawnPickup(cx, cy, 'egg');

      if (e.isBoss) {
        this.onBossDefeated(cx, cy);
      }

      // Combat Room Reinforcement Wave 2!
      if (
        this.room.type === ROOM_TYPES.COMBAT &&
        !this.room.wave2Triggered &&
        this.room.wave2Spawns?.length > 0 &&
        this.room.enemies.length <= 2
      ) {
        this.room.wave2Triggered = true;
        for (const s of this.room.wave2Spawns) {
          this.spawnSafeEnemy(s.type, s.x, s.y, s.elite);
        }
        this.callbacks.onToast('⚡ 敌军增援折跃进场！', '注意盾卫正面格挡与狙击手激光瞄准！');
      }

      // Challenge Trial Wave 1 -> Wave 2
      if (
        this.room.trialPillar &&
        this.room.trialPillar.state === 'active' &&
        this.room.enemies.length === 0
      ) {
        if (this.room.trialPillar.wave === 1) {
          this.room.trialPillar.wave = 2;
          audio.playDoorUnlock();
          this.spawnTrialWave(2);
          this.callbacks.onToast('⚔ 超频试炼：第 2 / 2 波！', '最终波次降临！');
          this.callbacks.onHudDirty();
          return;
        } else {
          this.room.trialPillar.state = 'done';
          const ty = this.room.bottom - 290;
          this.room.terminals.push({
            x: this.room.width / 2,
            y: ty - 44,
            label: '试炼冠军终端 [3选1]',
            used: false,
            rerolls: 1,
          });
          this.spawnPickup(this.room.width / 2 - 40, ty, 'core');
          this.spawnPickup(this.room.width / 2 + 40, ty, 'core');
          this.spawnPickup(this.room.width / 2, ty, 'egg');
          this.callbacks.onToast('🏆 超频试炼征服成功！', '中央平台已解锁冠军 3 选 1 终端与双倍核心！');
        }
      }

      if (this.room.locked && this.room.enemies.length === 0) {
        this.onRoomCleared();
      }
      this.callbacks.onHudDirty();
    }
  }

  onBossDefeated(cx, cy) {
    this.stats.floorsCleared++;
    this.enemyBullets = [];
    this.room.enemies = [];
    this.room.locked = false;
    this.room.cleared = true;
    this.player.dashTimer = 0;

    this.room.terminals.push({
      x: this.room.width / 2 - 150,
      y: this.room.bottom - 44,
      label: '首领超频终端 [3选1]',
      used: false,
      rerolls: 1,
    });
    this.spawnPickup(cx, cy, 'core');
    this.spawnPickup(cx + 22, cy, 'core');
    this.spawnPickup(cx - 22, cy, 'egg');
    this.spawnPickup(cx, cy, 'shield');
    this.room.portal = { x: this.room.width / 2 + 165, y: this.room.bottom - 58 };
    saveMeta(this.meta);
    this.callbacks.onToast('首领已击溃！', '开启左侧终端拾取战利品后，走到右侧传送门按 E 进入下一层！');
    this.callbacks.onBossUpdate(null);
  }

  onRoomCleared() {
    this.room.locked = false;
    this.room.cleared = true;
    this.stats.roomsCleared++;
    audio.playDoorUnlock();

    const cx = this.room.width / 2;
    const cy = this.room.bottom - 36;

    if (this.room.isEliteRoom) {
      this.room.terminals.push({
        x: cx,
        y: this.room.bottom - 44,
        label: '精英悬赏终端 [3选1]',
        used: false,
        rerolls: 1,
      });
      this.callbacks.onToast('精英房已清空！', '悬赏改造终端已降临，靠近按 E 开启 3 选 1！');
    } else if (this.room.type === ROOM_TYPES.COMBAT) {
      const roll = Math.random();
      if (roll < 0.36) this.spawnPickup(cx, cy, 'egg');
      else if (roll < 0.64) this.spawnPickup(cx, cy, 'shield');
      else if (roll < 0.84) this.spawnPickup(cx, cy, 'bomb');
      else this.spawnPickup(cx, cy, 'heart');
    }

    if (this.player.mods.vampiric > 0) {
      if (this.player.hp < this.player.maxHp) this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      else this.player.shield += 1;
      this.particles.floatingText(this.player.x + 15, this.player.y - 16, '虹吸修复 +1', COLORS.red, 14);
    }

    const healers = this.player.pets.filter((pt) => pt.type.id === 'healer_wisp').length;
    if (healers > 0 && Math.random() < 0.6) {
      if (this.player.hp < this.player.maxHp) this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      else this.player.shield += 1;
      this.particles.floatingText(this.player.x + 15, this.player.y - 32, '精灵治愈 +1', COLORS.lime, 14);
    }

    this.tryHatchEggs();
    this.refreshSynergies(false);
    this.callbacks.onHudDirty();
  }

  tryHatchEggs() {
    const p = this.player;
    for (let i = p.eggs.length - 1; i >= 0; i--) {
      const egg = p.eggs[i];
      egg.rooms += 1;
      if (egg.rooms >= 2 || Math.random() < 0.65) {
        p.eggs.splice(i, 1);
        const petType = pickRandomPetType();
        p.pets.push({
          type: petType,
          x: egg.x,
          y: egg.y,
          cooldown: 0.4,
        });
        this.stats.eggsHatched++;
        audio.playEggHatch();
        this.particles.ring(egg.x, egg.y, 64, petType.color, 0.4, 4);
        this.particles.burst(egg.x, egg.y, petType.color, 18, 240, 4, 0.45);
        this.callbacks.onToast(`宠物孵化：${petType.name}！`, petType.desc);
      }
    }
  }

  breakCrateOrBarrel(index) {
    const c = this.room.crates[index];
    if (!c) return;
    this.room.crates.splice(index, 1);
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;

    if (c.kind === 'barrel') {
      this.explodeArea(cx, cy, 175, 115);
      return;
    }

    this.particles.burst(cx, cy, COLORS.gold, 12, 220, 4, 0.35);
    const r = Math.random();
    if (r < 0.45) {
      this.spawnPickup(cx, cy, 'coin');
      this.spawnPickup(cx, cy, 'coin');
    } else if (r < 0.65) {
      this.spawnPickup(cx, cy, 'heart');
    } else if (r < 0.8) {
      this.spawnPickup(cx, cy, 'bomb');
    } else if (r < 0.94) {
      this.spawnPickup(cx, cy, 'egg');
    }
  }

  spawnPickup(x, y, type) {
    this.room.pickups.push({
      x,
      y: y - 8,
      vx: (Math.random() - 0.5) * 180,
      vy: -180 - Math.random() * 140,
      type,
      bob: Math.random() * Math.PI * 2,
    });
  }

  damagePlayer(amount) {
    const p = this.player;
    if (p.invuln > 0) return;

    p.invuln = 1.05;
    this.shake.mag = Math.max(this.shake.mag, 10);
    this.hitstop = 0.04;
    this.combo.count = 0;
    audio.playHurt();
    this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, COLORS.pink, 16, 260, 4, 0.38);

    if (p.shield > 0) {
      p.shield = Math.max(0, p.shield - amount);
      this.particles.floatingText(p.x + 15, p.y - 10, '护盾 -1', COLORS.cyan, 15);
    } else {
      p.hp = Math.max(0, p.hp - amount);
      this.particles.floatingText(p.x + 15, p.y - 10, '生命 -1', COLORS.pink, 15);
    }

    this.callbacks.onHudDirty();

    if (p.hp <= 0) {
      grantRunFarmYield(this.meta, this.stats.roomsCleared, this.floor?.floorNum || 1);
      saveMeta(this.meta);
      this.clearInput();
      this.state = 'gameover';
      this.callbacks.onStateChange(this.state);
    }
  }

  updatePickupsAndInteractables(dt) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const hasMagnet = p.pets.some((pt) => pt.type.id === 'magnet_wisp');
    const magnetRange = hasMagnet ? 400 : 105;

    for (let i = this.room.pickups.length - 1; i >= 0; i--) {
      const it = this.room.pickups[i];
      it.vy = Math.min(PHYSICS.MAX_FALL, it.vy + PHYSICS.GRAVITY * 0.75 * dt);
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vx *= 0.94;

      if (it.x < this.room.left + 12) it.x = this.room.left + 12;
      if (it.x > this.room.right - 12) it.x = this.room.right - 12;
      if (it.y > this.room.bottom - 16) {
        it.y = this.room.bottom - 16;
        it.vy = 0;
      }

      const dist = Math.hypot(pcx - it.x, pcy - it.y);
      if (dist < magnetRange) {
        const pull = hasMagnet ? 560 : 290;
        it.x += ((pcx - it.x) / (dist || 1)) * pull * dt;
        it.y += ((pcy - it.y) / (dist || 1)) * pull * dt;
      }

      if (dist < 28) {
        this.collectPickup(it);
        this.room.pickups.splice(i, 1);
      }
    }
  }

  tryBuyNearestShopItem() {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    for (const s of this.room.shopItems) {
      if (s.bought) continue;
      if (Math.hypot(pcx - s.x, pcy - s.y) < 70) {
        if (p.coins < s.price) {
          this.particles.floatingText(s.x, s.y - 30, '金币不足!', COLORS.red, 14);
          return true;
        }
        p.coins -= s.price;
        s.bought = true;
        audio.playPickup('relic');
        if (s.kind === 'heart') {
          p.hp = Math.min(p.maxHp, p.hp + 2);
          this.callbacks.onToast('购买成功：红心补给', '恢复 2 点生命值');
        } else if (s.kind === 'shield') {
          p.shield += 2;
          this.callbacks.onToast('购买成功：全息护盾', '护盾 +2');
        } else if (s.kind === 'egg') {
          this.addEgg(s.x, s.y);
          this.callbacks.onToast('购买成功：神秘宠物蛋', '清理房间后有概率孵化！');
        } else if (s.kind === 'relic') {
          this.grantRelic(s.item);
        } else if (s.kind === 'weapon') {
          this.grantWeapon(s.item);
        }
        this.callbacks.onHudDirty();
        return true;
      }
    }
    return false;
  }

  collectPickup(it) {
    const p = this.player;
    const comboGold = this.combo.count >= 4 ? 1 : 0;
    if (it.type === 'coin') {
      const gain = Math.round((2 + comboGold) * p.mods.greedMult);
      p.coins += gain;
      audio.playPickup('coin');
      this.particles.floatingText(it.x, it.y - 10, `+$${gain}`, COLORS.gold, 13);
    } else if (it.type === 'core') {
      const gain = Math.max(1, Math.round(1 * p.mods.greedMult));
      this.stats.coresEarned += gain;
      this.meta.pulseCores += gain;
      saveMeta(this.meta);
      audio.playPickup('core');
      this.particles.floatingText(it.x, it.y - 12, `脉冲核心 +${gain}`, '#38bdf8', 15);
    } else if (it.type === 'heart') {
      if (p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        this.particles.floatingText(it.x, it.y - 10, '♥ +1', COLORS.pink, 14);
      } else {
        p.coins += 3;
        this.particles.floatingText(it.x, it.y - 10, '+$3', COLORS.gold, 13);
      }
      audio.playPickup('heart');
    } else if (it.type === 'shield') {
      p.shield += 1;
      audio.playPickup('heart');
      this.particles.floatingText(it.x, it.y - 10, '护盾 +1', COLORS.cyan, 14);
    } else if (it.type === 'bomb') {
      p.bombs += 1;
      audio.playPickup('coin');
      this.particles.floatingText(it.x, it.y - 10, '手雷 +1', COLORS.orange, 14);
    } else if (it.type === 'egg') {
      this.addEgg(it.x, it.y);
      audio.playPickup('egg');
      this.particles.floatingText(it.x, it.y - 10, '获得宠物蛋!', COLORS.lime, 14);
    }
    this.callbacks.onHudDirty();
  }

  addEgg(x, y) {
    const colors = [COLORS.lime, COLORS.cyan, COLORS.pink, COLORS.gold, COLORS.violet];
    this.player.eggs.push({
      x,
      y,
      color: colors[Math.floor(Math.random() * colors.length)],
      phase: Math.random() * Math.PI * 2,
      rooms: 0,
    });
  }

  grantRelic(relic) {
    this.player.relics.push(relic);
    relic.apply(this.player.mods, this.player, { addEgg: (x, y) => this.addEgg(x, y) });
    audio.playPickup('relic');
    this.particles.ring(this.player.x + 15, this.player.y + 22, 100, relic.color, 0.45, 5);
    this.particles.burst(this.player.x + 15, this.player.y + 22, relic.color, 26, 310, 4, 0.45);
    this.callbacks.onToast(`装配模块：${relic.name}`, relic.desc);
    this.refreshSynergies(false);
    this.callbacks.onHudDirty();
  }

  grantWeapon(weaponTemplate) {
    if (!(this.meta.unlockedWeapons || []).includes(weaponTemplate.id)) {
      this.meta.unlockedWeapons = [...(this.meta.unlockedWeapons || []), weaponTemplate.id];
      saveMeta(this.meta);
    }
    const existing = this.player.weapons.find((w) => w.id === weaponTemplate.id);
    if (existing) {
      this.upgradeWeapon(existing);
      return;
    }
    this.player.weapons.push(cloneWeapon(weaponTemplate));
    this.player.weaponIndex = this.player.weapons.length - 1;
    audio.playPickup('relic');
    this.callbacks.onToast(`解锁武器：${weaponTemplate.name}`, weaponTemplate.desc);
    this.refreshSynergies(false);
    this.callbacks.onHudDirty();
  }

  upgradeWeapon(weapon) {
    weapon.level = Math.min(3, (weapon.level || 1) + 1);
    audio.playSynergy();
    this.particles.ring(this.player.x + 15, this.player.y + 22, 110, COLORS.gold, 0.45, 5);
    this.callbacks.onToast(
      `武器超频：${weapon.name} Lv.${weapon.level}`,
      weapon.level === 3 ? '达到满级！伤害大幅提升且额外 +1 发弹丸！' : '伤害 +28%，射速 +12%！'
    );
    this.callbacks.onHudDirty();
  }

  refreshSynergies(silent = false) {
    const prevIds = this.player.activeSynergyIds;
    const nextList = evaluateSynergies(this.player);
    const nextIds = new Set(nextList.map((s) => s.id));
    this.player.activeSynergies = nextList;
    this.player.activeSynergyIds = nextIds;

    if (!silent) {
      for (const syn of nextList) {
        if (!prevIds.has(syn.id)) {
          audio.playSynergy();
          this.shake.mag = Math.max(this.shake.mag, 8);
          this.particles.ring(this.player.x + 15, this.player.y + 22, 140, syn.color, 0.55, 6);
          this.callbacks.onToast(`★ 羁绊激活：${syn.name} ★`, syn.desc);
        }
      }
    }
  }

  checkDoors() {
    if (this.room.locked || this.doorCooldown > 0) return;
    const p = this.player;

    for (const [dir, targetId] of Object.entries(this.room.doors)) {
      const rect = getDoorRect(dir, this.room);
      const trigger = {
        x: rect.x - (dir === 'right' ? 14 : 0),
        y: rect.y - (dir === 'down' ? 14 : 0),
        w: rect.w + (dir === 'left' || dir === 'right' ? 14 : 0),
        h: rect.h + (dir === 'up' || dir === 'down' ? 14 : 0),
      };
      if (dir === 'down' && !this.keys.has('KeyS') && !this.keys.has('ArrowDown') && !this.touchMove.down) {
        continue;
      }
      if (rectOverlap(p.x, p.y, p.w, p.h, trigger.x, trigger.y, trigger.w, trigger.h)) {
        this.enterRoom(targetId, DIRS[dir].opp);
        return;
      }
    }
  }

  enterRoom(targetId, enteredFromDir) {
    const nextRoom = this.floor.rooms.get(targetId);
    if (!nextRoom) return;

    this.room = nextRoom;
    this.room.visited = true;
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.doorCooldown = 0.4;
    this.transitionAlpha = 0.55;

    const p = this.player;
    p.dashTimer = 0;
    p.invuln = 1.4; // Generous entry protection so you NEVER take unfair entry damage!

    const midX = this.room.width / 2 - p.w / 2;
    const sideY = this.room.bottom - 165 - p.h / 2;
    if (enteredFromDir === 'left') {
      p.x = this.room.left + 26;
      p.y = sideY;
    } else if (enteredFromDir === 'right') {
      p.x = this.room.right - p.w - 26;
      p.y = sideY;
    } else if (enteredFromDir === 'up') {
      p.x = midX;
      p.y = this.room.top + 26;
    } else {
      p.x = midX;
      p.y = this.room.bottom - p.h - 26;
      p.vy = -260;
    }

    this.snapCamera();

    if (!this.room.cleared) {
      this.room.locked = true;
      if (this.room.type === ROOM_TYPES.BOSS) {
        const boss = createBoss(this.floor.floorNum, this.room);
        this.room.enemies = [boss];
        audio.playBossRoar();
        this.shake.mag = 10;
        this.callbacks.onToast(boss.name, '街区首领正在折跃降临！善用大场地与两侧跳板！');
        this.callbacks.onBossUpdate(boss);
      } else {
        this.room.enemies = [];
        for (const s of this.room.enemySpawns) {
          this.spawnSafeEnemy(s.type, s.x, s.y, s.elite);
        }
        if (this.room.isEliteRoom) {
          this.callbacks.onToast('⚠ 精英封锁区', '大型战区敌军折跃中！击败精英掉落脉冲核心并解锁 3 选 1 终端！');
        }
      }
    } else {
      this.callbacks.onBossUpdate(null);
      if (this.room.type === ROOM_TYPES.EVENT && this.room.eventNode?.usesLeft > 0) {
        this.callbacks.onToast(`✦ 奇遇事件：${this.room.eventNode.title}`, this.room.eventNode.subtitle);
      } else if (this.room.type === ROOM_TYPES.CHALLENGE && this.room.trialPillar?.state === 'idle') {
        this.callbacks.onToast('⚔ 超频角斗场', '可选双波次高难试炼：按 E 激活试炼柱赢取双倍大奖！');
      }
    }

    this.callbacks.onHudDirty();
  }

  findNearestEnemy(x, y, excludeSet = null) {
    let best = null;
    let bestDist = Infinity;
    for (const e of this.room.enemies) {
      if (e.spawnDelay > 0 || (excludeSet && excludeSet.has(e))) continue;
      const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }
}

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}
