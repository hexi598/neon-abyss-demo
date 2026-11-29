import { COLORS } from './constants.js';

export const WEAPONS = [
  {
    id: 'pulse',
    name: '脉冲冲锋枪',
    desc: '高射速均衡能量弹',
    tags: ['超频'],
    color: COLORS.cyan,
    damage: 14,
    fireRate: 0.14,
    bulletSpeed: 780,
    spread: 0.04,
    pellets: 1,
    bulletRadius: 5,
    pierce: 0,
    bounces: 0,
    homing: 0,
    chain: 0,
    recoil: 50,
  },
  {
    id: 'scatter',
    name: '霓虹霰弹枪',
    desc: '五连扇形近战爆裂弹',
    tags: ['散射'],
    color: COLORS.pink,
    damage: 11,
    fireRate: 0.42,
    bulletSpeed: 700,
    spread: 0.34,
    pellets: 5,
    bulletRadius: 5,
    pierce: 0,
    bounces: 0,
    homing: 0,
    chain: 0,
    recoil: 165,
  },
  {
    id: 'rail',
    name: '电浆轨炮',
    desc: '超高速多目标穿透光束弹',
    tags: ['暴击'],
    color: COLORS.lime,
    damage: 30,
    fireRate: 0.34,
    bulletSpeed: 1120,
    spread: 0.01,
    pellets: 1,
    bulletRadius: 6,
    pierce: 3,
    bounces: 0,
    homing: 0,
    chain: 0,
    recoil: 115,
  },
  {
    id: 'seeker',
    name: '棱镜追踪枪',
    desc: '自动追踪并折射墙壁',
    tags: ['追踪', '弹跳'],
    color: COLORS.violet,
    damage: 14,
    fireRate: 0.21,
    bulletSpeed: 620,
    spread: 0.08,
    pellets: 1,
    bulletRadius: 6,
    pierce: 0,
    bounces: 2,
    homing: 6.0,
    chain: 0,
    recoil: 60,
  },
  {
    id: 'tesla',
    name: '弧光链电枪',
    desc: '命中目标后释放跳跃链状闪电',
    tags: ['链电'],
    color: '#38bdf8',
    damage: 15,
    fireRate: 0.24,
    bulletSpeed: 840,
    spread: 0.03,
    pellets: 1,
    bulletRadius: 5.5,
    pierce: 0,
    bounces: 0,
    homing: 1.5,
    chain: 3,
    recoil: 55,
  },
];

export const RELICS = [
  {
    id: 'split_prism',
    name: '分裂棱镜',
    icon: '◈',
    rarity: 'epic',
    tags: ['散射'],
    color: COLORS.cyan,
    desc: '每次射击额外发射 +2 枚散射子弹',
    apply(mods) {
      mods.bonusPellets += 2;
    },
  },
  {
    id: 'tesla_coil',
    name: '特斯拉线圈',
    icon: '⚡',
    rarity: 'epic',
    tags: ['链电'],
    color: '#38bdf8',
    desc: '所有子弹命中敌人触发 2 次跳跃链电',
    apply(mods) {
      mods.chainLightning += 2;
    },
  },
  {
    id: 'bounce_core',
    name: '折射核心',
    icon: '↻',
    rarity: 'rare',
    tags: ['弹跳'],
    color: COLORS.gold,
    desc: '子弹可额外反弹 +2 次，伤害 +15%',
    apply(mods) {
      mods.bonusBounces += 2;
      mods.damageMult *= 1.15;
    },
  },
  {
    id: 'prism_shatter',
    name: '裂变折射镜',
    icon: '❖',
    rarity: 'legendary',
    tags: ['弹跳', '散射'],
    color: COLORS.pink,
    desc: '子弹弹墙时分裂出 2 枚霓虹破片弹（+1 反弹）',
    apply(mods) {
      mods.bonusBounces += 1;
      mods.bounceSplit += 1;
    },
  },
  {
    id: 'explosive_rounds',
    name: '爆裂霓虹弹头',
    icon: '✹',
    rarity: 'epic',
    tags: ['爆破'],
    color: COLORS.orange,
    desc: '子弹命中引发霓虹范围冲击波爆炸',
    apply(mods) {
      mods.explosive += 1;
    },
  },
  {
    id: 'homing_chip',
    name: '赛博追踪芯片',
    icon: '◎',
    rarity: 'epic',
    tags: ['追踪'],
    color: COLORS.violet,
    desc: '所有子弹获得强力自动弯曲追踪效果',
    apply(mods) {
      mods.bonusHoming += 6.5;
    },
  },
  {
    id: 'overclock_trigger',
    name: '极速超频扳机',
    icon: '⏩',
    rarity: 'rare',
    tags: ['超频'],
    color: COLORS.lime,
    desc: '射击速度大幅提升 +35%',
    apply(mods) {
      mods.fireRateMult *= 0.72;
    },
  },
  {
    id: 'heavy_caliber',
    name: '量子巨弹模块',
    icon: '●',
    rarity: 'rare',
    tags: ['暴击', '爆破'],
    color: COLORS.pink,
    desc: '子弹体积扩大 +35%，基础伤害 +45%',
    apply(mods) {
      mods.damageMult *= 1.45;
      mods.bulletSizeMult *= 1.35;
    },
  },
  {
    id: 'cryo_core',
    name: '零度液氮芯',
    icon: '❄',
    rarity: 'rare',
    tags: ['冰霜'],
    color: COLORS.ice,
    desc: '子弹附加冰霜减速（降低敌人 45% 移速）',
    apply(mods) {
      mods.frost += 1;
    },
  },
  {
    id: 'crit_visor',
    name: '神经暴击目镜',
    icon: '✦',
    rarity: 'rare',
    tags: ['暴击'],
    color: COLORS.gold,
    desc: '暴击率 +24%，暴击造成 2.1 倍伤害',
    apply(mods) {
      mods.critChance += 0.24;
    },
  },
  {
    id: 'double_tap',
    name: '双联脉冲阵列',
    icon: '⇶',
    rarity: 'legendary',
    tags: ['超频', '散射'],
    color: COLORS.cyan,
    desc: '每次开火有 40% 概率瞬发额外一轮齐射',
    apply(mods) {
      mods.doubleTapChance = Math.min(0.85, mods.doubleTapChance + 0.4);
    },
  },
  {
    id: 'aero_boots',
    name: '跃迁脉冲靴',
    icon: '▲',
    rarity: 'rare',
    tags: ['机动'],
    color: COLORS.lime,
    desc: '额外 +1 次空中跳跃，移速 +18%，冲刺冷却缩短',
    apply(mods) {
      mods.maxJumps += 1;
      mods.speedMult *= 1.18;
      mods.dashCdMult *= 0.75;
    },
  },
  {
    id: 'orbital_blades',
    name: '环绕等离子刃',
    icon: '⚔',
    rarity: 'epic',
    tags: ['召唤'],
    color: COLORS.pink,
    desc: '召唤 2 把环绕光刃，切碎靠近敌人并拦截弹幕',
    apply(mods) {
      mods.orbitalBlades += 2;
    },
  },
  {
    id: 'vampiric_chip',
    name: '虹吸修复芯片',
    icon: '♥',
    rarity: 'epic',
    tags: ['防御'],
    color: COLORS.red,
    desc: '每清理一个战斗房间恢复 1 点红心（满血转护盾）',
    apply(mods) {
      mods.vampiric += 1;
    },
  },
  {
    id: 'neon_shield_gen',
    name: '全息护盾发生器',
    icon: '◆',
    rarity: 'rare',
    tags: ['防御'],
    color: COLORS.cyan,
    desc: '立即获得 +2 最大红心、恢复 2 生命与 +2 护盾',
    apply(mods, player) {
      player.maxHp += 2;
      player.hp = Math.min(player.maxHp, player.hp + 2);
      player.shield += 2;
    },
  },
  {
    id: 'core_magnet',
    name: '夜城拾荒增幅器',
    icon: '⬡',
    rarity: 'rare',
    tags: ['召唤', '机动'],
    color: COLORS.gold,
    desc: '金币与脉冲核心收益 +50%，并立刻附赠 1 枚神秘宠物蛋',
    apply(mods, player, helpers) {
      mods.greedMult *= 1.5;
      if (helpers && helpers.addEgg) {
        helpers.addEgg(player.x + player.w / 2, player.y);
      }
    },
  },
];

export const SYNERGIES = [
  {
    id: 'storm_prism',
    name: '雷暴棱镜',
    icon: '⚡◈',
    color: '#38bdf8',
    requires: ['散射', '链电'],
    desc: '散射弹幕附带高压链电，链电伤害 +50% 且弹跳次数 +2！',
  },
  {
    id: 'cluster_nova',
    name: '集束星爆',
    icon: '✹↻',
    color: COLORS.orange,
    requires: ['爆破', '弹跳'],
    desc: '每次子弹爆炸额外迸发 4 枚弹跳集束霓虹子母弹！',
  },
  {
    id: 'phantom_volley',
    name: '幽灵齐射',
    icon: '◎⏩',
    color: COLORS.violet,
    requires: ['追踪', '超频'],
    desc: '每射击 4 次自动额外发射 3 枚高能追踪飞弹！',
  },
  {
    id: 'cryo_superconductor',
    name: '零度超导',
    icon: '❄⚡',
    color: COLORS.ice,
    requires: ['冰霜', '链电'],
    desc: '被冰霜减速的敌人受到伤害 +50%，且链电必定暴击！',
  },
  {
    id: 'neon_inferno',
    name: '霓虹炼狱',
    icon: '✦✹',
    color: COLORS.pink,
    requires: ['暴击', '爆破'],
    desc: '暴击时触发超大范围霓虹星爆冲击波！',
  },
  {
    id: 'drone_armada',
    name: '武装浮游阵',
    icon: '⚔⏩',
    color: COLORS.gold,
    requires: ['召唤', '超频'],
    desc: '所有宠物攻速翻倍，环绕等离子刃转速提升 +65%！',
  },
];

export const PET_TYPES = [
  {
    id: 'laser_drone',
    name: '激光浮游炮',
    color: COLORS.cyan,
    desc: '自动瞄准敌人发射脉冲激光',
    cooldown: 0.8,
  },
  {
    id: 'shield_bot',
    name: '全息护盾机',
    color: COLORS.violet,
    desc: '环绕主角并拦截敌方弹幕',
    cooldown: 0,
  },
  {
    id: 'magnet_wisp',
    name: '磁力拾荒灵',
    color: COLORS.gold,
    desc: '大范围高速吸附金币、核心与补给',
    cooldown: 0,
  },
  {
    id: 'bomb_buddy',
    name: '爆破迷你机',
    color: COLORS.pink,
    desc: '定时向敌人发射微型追踪爆裂弹',
    cooldown: 2.0,
  },
  {
    id: 'healer_wisp',
    name: '霓虹治愈精灵',
    color: COLORS.lime,
    desc: '清房时高概率回复红心或护盾',
    cooldown: 0,
  },
];

export function cloneWeapon(template) {
  return { ...template, level: 1 };
}

export function getPlayerTags(player) {
  const counts = {};
  for (const r of player.relics) {
    for (const tag of r.tags || []) {
      counts[tag] = (counts[tag] || 0) + 1;
    }
  }
  for (const w of player.weapons) {
    for (const tag of w.tags || []) {
      counts[tag] = (counts[tag] || 0) + 1;
    }
  }
  if (player.pets.length >= 2) {
    counts['召唤'] = (counts['召唤'] || 0) + 1;
  }
  return counts;
}

export function evaluateSynergies(player) {
  const tags = getPlayerTags(player);
  const active = [];
  for (const syn of SYNERGIES) {
    const ok = syn.requires.every((req) => (tags[req] || 0) >= 1);
    if (ok) active.push(syn);
  }
  return active;
}

export function pickRandomRelic(ownedIds = []) {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id));
  const list = pool.length > 0 ? pool : RELICS;
  return list[Math.floor(Math.random() * list.length)];
}

export function pickRandomPetType() {
  return PET_TYPES[Math.floor(Math.random() * PET_TYPES.length)];
}

export function generateDraftChoices(player) {
  const ownedIds = player.relics.map((r) => r.id);
  const availableRelics = RELICS.filter((r) => !ownedIds.includes(r.id));
  const relicPool = availableRelics.length >= 3 ? [...availableRelics] : [...RELICS];
  const choices = [];

  // Helper weighted pick
  const pickWeightedRelic = () => {
    if (relicPool.length === 0) return null;
    const weights = relicPool.map((r) =>
      r.rarity === 'legendary' ? 0.55 : r.rarity === 'epic' ? 0.9 : 1.3
    );
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < relicPool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return relicPool.splice(i, 1)[0];
    }
    return relicPool.pop();
  };

  // Slot 1 & 2: Relics (always give build-shaping modules!)
  for (let i = 0; i < 2; i++) {
    const rel = pickWeightedRelic();
    if (rel) {
      choices.push({
        kind: 'relic',
        id: rel.id,
        name: rel.name,
        icon: rel.icon,
        rarity: rel.rarity,
        tags: rel.tags,
        color: rel.color,
        desc: rel.desc,
        item: rel,
      });
    }
  }

  // Slot 3: Either Unlock a New Weapon, Upgrade Active Weapon, or a 3rd Relic
  const unownedWeapons = WEAPONS.filter(
    (w) => !player.weapons.some((pw) => pw.id === w.id)
  );
  const activeW = player.weapon;
  const roll = Math.random();

  if (unownedWeapons.length > 0 && roll < 0.36) {
    const w = unownedWeapons[Math.floor(Math.random() * unownedWeapons.length)];
    choices.push({
      kind: 'weapon',
      id: `weapon_${w.id}`,
      name: `新武器：${w.name}`,
      icon: '🔫',
      rarity: 'epic',
      tags: w.tags,
      color: w.color,
      desc: `${w.desc}（加入武器槽并可随时切换）`,
      item: w,
    });
  } else if (activeW.level < 3 && roll < 0.72) {
    choices.push({
      kind: 'weapon_upgrade',
      id: `up_${activeW.id}`,
      name: `武器超频 · ${activeW.name} Lv.${activeW.level + 1}`,
      icon: '⬆',
      rarity: activeW.level === 2 ? 'legendary' : 'rare',
      tags: [...activeW.tags, '超频'],
      color: COLORS.gold,
      desc: `${activeW.name} 伤害 +28%、射速 +12% 并强化弹幕规模`,
      item: activeW,
    });
  } else {
    const rel = pickWeightedRelic();
    if (rel) {
      choices.push({
        kind: 'relic',
        id: rel.id,
        name: rel.name,
        icon: rel.icon,
        rarity: rel.rarity,
        tags: rel.tags,
        color: rel.color,
        desc: rel.desc,
        item: rel,
      });
    }
  }

  return choices;
}
