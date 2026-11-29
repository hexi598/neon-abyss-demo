import { COLORS } from './constants.js';

export const WEAPONS = [
  {
    id: 'pulse',
    name: '霓虹脉冲枪',
    desc: '均衡高射速能量弹',
    color: COLORS.cyan,
    damage: 14,
    fireRate: 0.145,
    bulletSpeed: 760,
    spread: 0.04,
    pellets: 1,
    bulletRadius: 5,
    pierce: 0,
    bounces: 0,
    homing: 0,
    recoil: 55,
  },
  {
    id: 'scatter',
    name: '赛博霰弹枪',
    desc: '五连扇形爆裂霓虹弹',
    color: COLORS.pink,
    damage: 10,
    fireRate: 0.44,
    bulletSpeed: 690,
    spread: 0.34,
    pellets: 5,
    bulletRadius: 5,
    pierce: 0,
    bounces: 0,
    homing: 0,
    recoil: 170,
  },
  {
    id: 'rail',
    name: '电浆穿透炮',
    desc: '超高速穿透激光弹',
    color: COLORS.lime,
    damage: 28,
    fireRate: 0.34,
    bulletSpeed: 1080,
    spread: 0.01,
    pellets: 1,
    bulletRadius: 6,
    pierce: 3,
    bounces: 0,
    homing: 0,
    recoil: 120,
  },
  {
    id: 'seeker',
    name: '弹跳追踪弹',
    desc: '自动追踪并折射墙壁',
    color: COLORS.violet,
    damage: 13,
    fireRate: 0.22,
    bulletSpeed: 600,
    spread: 0.08,
    pellets: 1,
    bulletRadius: 6,
    pierce: 0,
    bounces: 2,
    homing: 5.5,
    recoil: 65,
  },
];

export const RELICS = [
  {
    id: 'split_prism',
    name: '分裂棱镜',
    icon: '◈',
    color: COLORS.cyan,
    desc: '每次射击额外发射 +2 枚散射子弹',
    apply(stats) {
      stats.bonusPellets += 2;
    },
  },
  {
    id: 'aero_boots',
    name: '跃迁脉冲靴',
    icon: '▲',
    color: COLORS.lime,
    desc: '额外 +1 次空中跳跃，移速 +18%',
    apply(stats) {
      stats.maxJumps += 1;
      stats.speedMult *= 1.18;
    },
  },
  {
    id: 'bounce_core',
    name: '霓虹折射核心',
    icon: '↻',
    color: COLORS.gold,
    desc: '子弹可额外反弹 +2 次，伤害 +15%',
    apply(stats) {
      stats.bonusBounces += 2;
      stats.damageMult *= 1.15;
    },
  },
  {
    id: 'homing_chip',
    name: '赛博追踪芯片',
    icon: '◎',
    color: COLORS.violet,
    desc: '所有子弹获得强力自动追踪效果',
    apply(stats) {
      stats.bonusHoming += 6.5;
    },
  },
  {
    id: 'heavy_caliber',
    name: '量子巨弹模块',
    icon: '●',
    color: COLORS.pink,
    desc: '子弹体积扩大，伤害提升 +45%',
    apply(stats) {
      stats.damageMult *= 1.45;
      stats.bulletSizeMult *= 1.38;
    },
  },
  {
    id: 'overclock_trigger',
    name: '极速超频扳机',
    icon: '⚡',
    color: COLORS.orange,
    desc: '射击速度大幅提升 +35%',
    apply(stats) {
      stats.fireRateMult *= 0.72;
    },
  },
  {
    id: 'explosive_rounds',
    name: '爆裂霓虹弹头',
    icon: '✹',
    color: COLORS.red,
    desc: '子弹命中引发霓虹范围爆炸',
    apply(stats) {
      stats.explosive += 1;
    },
  },
  {
    id: 'neon_shield_gen',
    name: '全息护盾发生器',
    icon: '◆',
    color: COLORS.cyan,
    desc: '立即获得 +2 护盾与 +1 最大红心',
    apply(stats, player) {
      player.maxHp += 2;
      player.hp = Math.min(player.maxHp, player.hp + 2);
      player.shield += 2;
    },
  },
];

export const PET_TYPES = [
  {
    id: 'laser_drone',
    name: '激光浮游炮',
    color: COLORS.cyan,
    desc: '自动瞄准敌人发射激光弹',
    cooldown: 0.85,
  },
  {
    id: 'shield_bot',
    name: '全息护盾机',
    color: COLORS.violet,
    desc: '环绕玩家并拦截敌方弹幕',
    cooldown: 0,
  },
  {
    id: 'magnet_wisp',
    name: '磁力拾荒灵',
    color: COLORS.gold,
    desc: '高速吸附房间内金币与补给',
    cooldown: 0,
  },
  {
    id: 'bomb_buddy',
    name: '爆破迷你机',
    color: COLORS.pink,
    desc: '定时向敌人发射微型爆裂弹',
    cooldown: 2.2,
  },
  {
    id: 'healer_wisp',
    name: '霓虹治愈精灵',
    color: COLORS.lime,
    desc: '清房时有高概率恢复红心或护盾',
    cooldown: 0,
  },
];

export function pickRandomRelic(ownedIds = []) {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id));
  const list = pool.length > 0 ? pool : RELICS;
  return list[Math.floor(Math.random() * list.length)];
}

export function pickRandomPetType() {
  return PET_TYPES[Math.floor(Math.random() * PET_TYPES.length)];
}
