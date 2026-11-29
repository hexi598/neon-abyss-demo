import { WALL, ROOM_TYPES, COLORS } from './constants.js';
import { PET_TYPES } from './items.js';

export const HUB_FACILITIES = [
  {
    id: 'farm',
    name: '霓虹水培农场',
    shortName: '水培农场',
    icon: '🌱',
    color: COLORS.lime,
    x: 245,
    maxLevel: 3,
    costs: [3, 6, 10],
    summary: '自动培育荧光晶体，随时间与每次潜入产出脉冲核心与开局金币',
    levelDescs: [
      '未建造：点击消耗脉冲核心开启水培农场经营',
      'Lv.1：每次潜入结算 +2 核心 / +$12，每 90 秒额外积累 1 核心（上限 4）',
      'Lv.2：每次潜入结算 +4 核心 / +$22，每 60 秒额外积累 1 核心（上限 8）',
      'Lv.3：每次潜入结算 +6 核心 / +$35，每 45 秒额外积累 1 核心（上限 14）',
    ],
  },
  {
    id: 'bar',
    name: '脉冲特调酒吧',
    shortName: '脉冲酒吧',
    icon: '🍸',
    color: COLORS.pink,
    x: 530,
    maxLevel: 3,
    costs: [3, 7, 12],
    summary: '战前免费调制赛博鸡尾酒，获得一整局强力增益 Buff',
    levelDescs: [
      '未建造：搭建霓虹吧台解锁战前调酒增益',
      'Lv.1：解锁「霓虹莫吉托」（开局护盾 +2）',
      'Lv.2：解锁「超频浓缩」（全武器射速 +16%、移速 +10%）',
      'Lv.3：解锁「血月特调」（最大生命 +2、暴击率 +14%、额外 +1 跳）',
    ],
  },
  {
    id: 'armory',
    name: '赛博军械工坊',
    shortName: '军械工坊',
    icon: '🔫',
    color: COLORS.cyan,
    x: 825,
    maxLevel: 3,
    costs: [4, 8, 14],
    summary: '永久解锁并自由切换初始武器，高等级可开局超频主武器',
    levelDescs: [
      '未建造：解锁军械架，可在潜入前挑选与试射武器',
      'Lv.1：自由切换已解锁主武器 + 可用核心直接解锁新武器蓝图',
      'Lv.2：主武器开局自动超频至 Lv.2，并额外携带 +2 颗手雷',
      'Lv.3：开局携带双主武器（主副武器均为 Lv.2），全弹药伤害 +12%',
    ],
  },
  {
    id: 'nursery',
    name: '宠物孵化温室',
    shortName: '宠物温室',
    icon: '🥚',
    color: COLORS.gold,
    x: 1110,
    maxLevel: 3,
    costs: [4, 8, 13],
    summary: '在据点培育霓虹宠物，出战即自带已孵化战斗伙伴',
    levelDescs: [
      '未建造：建造全息温室，孵化并挑选你的开局战斗伙伴',
      'Lv.1：自选 1 只已孵化战斗宠物随行出战，并在据点自由巡游',
      'Lv.2：开局额外赠送 1 颗神秘宠物蛋，宠物攻速大幅提升',
      'Lv.3：开局直接携带 2 只战斗宠物（自选核心宠 + 激光浮游炮）出战！',
    ],
  },
  {
    id: 'lab',
    name: '义体改造实验室',
    shortName: '义体实验',
    icon: '🧬',
    color: COLORS.violet,
    x: 1385,
    maxLevel: 3,
    costs: [5, 9, 15],
    summary: '解锁永久角色义体强化（生命、护盾、伤害、资源掉率）',
    levelDescs: [
      '未建造：启动赛博义体舱，开放永久属性基因升级',
      'Lv.1：开放 1 阶永久义体改造（所有改造项上限 Lv.1）',
      'Lv.2：开放 2 阶永久义体改造（所有改造项上限 Lv.2）',
      'Lv.3：满阶义体核心！开放全部改造上限，并额外赠送每层终端刷新机会',
    ],
  },
];

export const COCKTAILS = [
  {
    id: 'mojito',
    name: '霓虹莫吉托',
    reqBarLv: 1,
    icon: '🧊',
    color: COLORS.cyan,
    desc: '开局额外获得 +2 全息护盾与 +10% 冲刺冷却缩减',
  },
  {
    id: 'overclock',
    name: '超频浓缩咖啡',
    reqBarLv: 2,
    icon: '⚡',
    color: COLORS.gold,
    desc: '全武器射速 +16%，移动速度 +10%',
  },
  {
    id: 'bloodmoon',
    name: '血月特调马提尼',
    reqBarLv: 3,
    icon: '🍷',
    color: COLORS.pink,
    desc: '最大生命与当前生命 +2，暴击率 +14%，空中跳跃 +1 段',
  },
];

export const WEAPON_UNLOCK_COSTS = {
  pulse: 0,
  scatter: 0,
  rail: 5,
  seeker: 6,
  tesla: 7,
};

export const LAB_UPGRADES = [
  {
    id: 'hp',
    name: '钛合金心脏',
    icon: '♥',
    color: COLORS.pink,
    max: 3,
    costs: [3, 6, 10],
    desc: '每级永久增加 +1 最大生命值',
  },
  {
    id: 'shield',
    name: '偏导护盾矩阵',
    icon: '◆',
    color: COLORS.cyan,
    max: 3,
    costs: [3, 6, 10],
    desc: '每级开局额外获得 +1 全息护盾',
  },
  {
    id: 'damage',
    name: '脉冲过载芯片',
    icon: '⚡',
    color: COLORS.gold,
    max: 3,
    costs: [4, 8, 12],
    desc: '每级永久提升 +10% 基础伤害倍率',
  },
  {
    id: 'greed',
    name: '黑市寻宝算法',
    icon: '⬡',
    color: COLORS.lime,
    max: 2,
    costs: [5, 10],
    desc: '每级提升 +25% 金币与脉冲核心产出',
  },
];

export function tickFarmProduction(meta, now = Date.now()) {
  const lv = meta.facilities?.farm || 0;
  if (lv <= 0) return false;
  const intervalMs = lv === 1 ? 90000 : lv === 2 ? 60000 : 45000;
  const cap = lv === 1 ? 4 : lv === 2 ? 8 : 14;
  if (!meta.farmBank.lastHarvestTs) {
    meta.farmBank.lastHarvestTs = now;
    return true;
  }
  const elapsed = Math.max(0, now - meta.farmBank.lastHarvestTs);
  const gained = Math.floor(elapsed / intervalMs);
  if (gained > 0 && meta.farmBank.cores < cap) {
    const add = Math.min(cap - meta.farmBank.cores, gained);
    meta.farmBank.cores += add;
    meta.farmBank.coins += add * (lv * 4);
    meta.farmBank.lastHarvestTs = now - (elapsed % intervalMs);
    return true;
  }
  return false;
}

export function grantRunFarmYield(meta, roomsCleared, floorNum) {
  const lv = meta.facilities?.farm || 0;
  if (lv <= 0) return;
  const cap = lv === 1 ? 4 : lv === 2 ? 8 : 14;
  const baseCores = lv === 1 ? 2 : lv === 2 ? 4 : 6;
  const bonusCores = Math.min(3, Math.floor((roomsCleared + floorNum) / 4));
  const baseCoins = lv === 1 ? 12 : lv === 2 ? 22 : 35;
  meta.farmBank.cores = Math.min(cap + 6, (meta.farmBank.cores || 0) + baseCores + bonusCores);
  meta.farmBank.coins = Math.min(120, (meta.farmBank.coins || 0) + baseCoins);
  meta.farmBank.lastHarvestTs = Date.now();
}

export function createHubRoom(meta) {
  const width = 1860;
  const height = 780;
  const left = WALL;
  const right = width - WALL;
  const top = WALL;
  const bottom = height - WALL;

  const facilities = HUB_FACILITIES.map((def) => ({
    ...def,
    y: bottom - 56,
    level: meta.facilities?.[def.id] || 0,
  }));

  const hubRoom = {
    id: 'hub',
    gx: 0,
    gy: 0,
    type: ROOM_TYPES.HUB,
    width,
    height,
    left,
    right,
    top,
    bottom,
    doors: {},
    visited: true,
    cleared: true,
    locked: false,
    isEliteRoom: false,
    platforms: [
      { x: 170, y: bottom - 175, w: 230, h: 14 },
      { x: 640, y: bottom - 220, w: 260, h: 14 },
      { x: 1120, y: bottom - 185, w: 250, h: 14 },
      { x: 1510, y: bottom - 155, w: 210, h: 14 },
    ],
    movingPlatforms: [],
    solids: [],
    jumpPads: [
      { x: 430, y: bottom - 16, w: 68, h: 16, power: -780, flash: 0 },
      { x: 1005, y: bottom - 16, w: 68, h: 16, power: -780, flash: 0 },
    ],
    lasers: [],
    crates: [],
    barrels: [],
    terminals: [],
    shopItems: [],
    droppedWeapons: [],
    eventNode: null,
    trialPillar: null,
    enemySpawns: [],
    wave2Spawns: [],
    wave2Spawned: true,
    enemies: [],
    pickups: [],
    portal: null,
    bgProps: [
      { kind: 'arcade', x: 110, y: bottom - 94 },
      { kind: 'vending', x: 675, y: bottom - 94 },
      { kind: 'arcade', x: 1275, y: bottom - 94 },
    ],
    sparks: Array.from({ length: 34 }, (_, i) => ({
      x: left + ((i * 57) % (width - WALL * 2)),
      y: top + ((i * 41) % (height - WALL * 2)),
      vy: -14 - (i % 5) * 4,
      size: i % 3 === 0 ? 3 : 2,
      phase: (i * 0.7) % (Math.PI * 2),
    })),
    neonSign: '',
    // Hub-exclusive interactive entities
    hubFacilities: facilities,
    diveGate: {
      x: right - 110,
      y: bottom - 70,
    },
    trainingDummy: {
      x: 1595,
      y: bottom - 155 - 58,
      w: 38,
      h: 58,
      hitFlash: 0,
      wobble: 0,
      recentHits: [],
      dps: 0,
      totalDamage: 0,
    },
    hubPets: buildHubPets(meta, bottom),
  };

  return hubRoom;
}

export function buildHubPets(meta, bottom) {
  const nurseryLv = meta.facilities?.nursery || 0;
  if (nurseryLv <= 0) return [];
  const list = [];
  const primary = PET_TYPES.find((pt) => pt.id === meta.selectedPet) || PET_TYPES[0];
  list.push({
    ...primary,
    x: 1080,
    y: bottom - 68,
    baseX: 1110,
    baseY: bottom - 76,
    phase: 0,
  });
  if (nurseryLv >= 2) {
    const second = PET_TYPES.find((pt) => pt.id !== primary.id) || PET_TYPES[1];
    list.push({
      ...second,
      x: 1160,
      y: bottom - 96,
      baseX: 1150,
      baseY: bottom - 102,
      phase: 2.1,
    });
  }
  if (nurseryLv >= 3) {
    const third = PET_TYPES.find((pt) => pt.id !== primary.id && pt.id !== list[1]?.id) || PET_TYPES[2];
    list.push({
      ...third,
      x: 1040,
      y: bottom - 112,
      baseX: 1060,
      baseY: bottom - 115,
      phase: 4.2,
    });
  }
  return list;
}

export function getHubPowerSummary(meta) {
  const f = meta.facilities || {};
  const totalLv = (f.farm || 0) + (f.bar || 0) + (f.armory || 0) + (f.nursery || 0) + (f.lab || 0);
  const lab = meta.labUpgrades || {};
  const labLv = (lab.hp || 0) + (lab.shield || 0) + (lab.damage || 0) + (lab.greed || 0);
  return { totalLv, maxLv: 15, labLv };
}
