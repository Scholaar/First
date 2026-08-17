import type { RelicDef } from '../core/types';

// 初始遗物 id（开局自带，不进商店/奖励池）
export const STARTER_RELIC = 'ashenEmblem';

// 15 个遗物。战斗数值类走声明式字段（combat.ts 通用读取），时机类走钩子。
export const RELICS: Record<string, RelicDef> = {
  ashenEmblem: {
    id: 'ashenEmblem', name: '灰烬纹章', price: 0,
    desc: '初始遗物：每场战斗第1回合获得1点额外能量。',
    firstTurnEnergy: 1, starterOnly: true,
  },

  snakeFangClasp: {
    id: 'snakeFangClasp', name: '蛇牙扣', price: 0, starterOnly: true,
    desc: '初始遗物：每场战斗第一名死亡时仍有中毒的敌人额外提供8金币。',
    firstPoisonKillGold: 8,
  },
  emberCore: {
    id: 'emberCore', name: '余烬核心', price: 0, starterOnly: true,
    desc: '初始遗物：每场战斗第一回合额外抽1张牌。',
    firstTurnExtraDraw: 1,
  },
  bloodVial: {
    id: 'bloodVial', name: '血瓶', price: 90,
    desc: '每场战斗开始时回复2点生命。',
    onCombatStart: c => c.heal(2),
  },
  ironScale: {
    id: 'ironScale', name: '铁鳞片', price: 100,
    desc: '每回合开始时获得3点格挡。',
    onTurnStart: c => c.gainBlock(3),
  },
  whetstone: {
    id: 'whetstone', name: '磨刀石', price: 110,
    desc: '战斗开始时获得1点力量。',
    onCombatStart: c => c.applyStatus('player', 'strength', 1),
  },
  luckyCoin: {
    id: 'luckyCoin', name: '幸运金币', price: 85,
    desc: '战斗奖励的金币增加25%。',
    goldBonus: 0.25,
  },
  merchantSeal: {
    id: 'merchantSeal', name: '商人印记', price: 80,
    desc: '商店所有商品打8折。',
    shopDiscount: 0.8,
  },
  campfireKit: {
    id: 'campfireKit', name: '行军毯', price: 90,
    desc: '篝火休息时额外回复10点生命。',
    restBonus: true,
  },
  poisonRing: {
    id: 'poisonRing', name: '蛇毒指环', price: 120,
    desc: '每场战斗打出的第一张攻击牌额外附加3层中毒。',
    firstAttackPoison: 3,
  },
  thornAmulet: {
    id: 'thornAmulet', name: '荆棘护符', price: 100,
    desc: '战斗开始时获得2层荆棘。',
    onCombatStart: c => c.applyStatus('player', 'thorns', 2),
  },
  energyCore: {
    id: 'energyCore', name: '能量核心', price: 220,
    desc: '每回合能量上限增加1点。',
    maxEnergyBonus: 1,
  },
  healingCharm: {
    id: 'healingCharm', name: '治疗吊坠', price: 110,
    desc: '每场战斗胜利后回复5点生命。',
    onCombatEnd: run => run.heal(5),
  },
  swiftBoots: {
    id: 'swiftBoots', name: '疾行之靴', price: 120,
    desc: '每场战斗第1回合额外抽2张牌。',
    firstTurnExtraDraw: 2,
  },
  titanGrip: {
    id: 'titanGrip', name: '泰坦之握', price: 150,
    desc: '你获得力量时，额外获得1点（仅正向增益）。',
    strengthBonus: 1,
  },
  phoenixFeather: {
    id: 'phoenixFeather', name: '凤凰羽', price: 200,
    desc: '本局第一次死亡时，以30%最大生命值复活（一次性）。',
    // 标记遗物：复活结算在 RunState 层实现
  },
  goldenIdol: {
    id: 'goldenIdol', name: '黄金神像', price: 130,
    desc: '拾取时立即获得100金币。',
    onPickup: run => { run.gold += 100; },
  },
};


export function availableRewardRelics(owned: string[]): string[] {
  const ownedSet = new Set(owned);
  return Object.values(RELICS)
    .filter(relic => !relic.starterOnly && relic.price > 0 && !ownedSet.has(relic.id))
    .map(relic => relic.id);
}
