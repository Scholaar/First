import type { CardDef, RngLike } from '../core/types';

// 42 张卡牌定义。v 数值 = [基础, 升级]，desc 占位符 {d}/{b}/{m}/{m2} 对应 v 表键名。
export const CARDS: Record<string, CardDef> = {
  // ---------- starter (3) ----------
  strike: {
    id: 'strike', name: '打击', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [6, 9] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'slash'); },
  },
  defend: {
    id: 'defend', name: '防御', type: 'skill', rarity: 'starter', cost: 1, target: 'self',
    desc: '获得{b}点格挡。', v: { b: [5, 8] },
    play: c => c.gainBlock(c.n('b')),
  },
  bash: {
    id: 'bash', name: '重斩', type: 'attack', rarity: 'starter', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层易伤。', v: { d: [8, 10], m: [2, 3] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'heavy'); c.applyStatus(c.targetUid!, 'vulnerable', c.n('m')); },
  },
  // ---------- common (13) ----------
  cleave: {
    id: 'cleave', name: '横扫', type: 'attack', rarity: 'common', cost: 1, target: 'allEnemies',
    desc: '对所有敌人造成{d}点伤害。', v: { d: [8, 11] },
    play: c => { c.attack('all', c.n('d'), 1, 'slash'); },
  },
  quickSlash: {
    id: 'quickSlash', name: '迅斩', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害，抽1张牌。', v: { d: [8, 12] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'slash'); c.draw(1); },
  },
  twinStrike: {
    id: 'twinStrike', name: '双重打击', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害2次。', v: { d: [5, 7] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 2, 'slash'); },
  },
  ironWave: {
    id: 'ironWave', name: '铁波', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害，获得{b}点格挡。', v: { d: [5, 7], b: [5, 7] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'slash'); c.gainBlock(c.n('b')); },
  },
  pommelStrike: {
    id: 'pommelStrike', name: '剑柄打击', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害，抽{m}张牌。', v: { d: [9, 10], m: [1, 2] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'slash'); c.draw(c.n('m')); },
  },
  shrugItOff: {
    id: 'shrugItOff', name: '耸肩', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    desc: '获得{b}点格挡，抽1张牌。', v: { b: [8, 11] },
    play: c => { c.gainBlock(c.n('b')); c.draw(1); },
  },
  poisonStab: {
    id: 'poisonStab', name: '淬毒之刃', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层中毒。', v: { d: [6, 8], m: [3, 4] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'poison'); c.applyStatus(c.targetUid!, 'poison', c.n('m')); },
  },
  flameSlash: {
    id: 'flameSlash', name: '烈焰斩', type: 'attack', rarity: 'common', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [12, 16] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'fire'); },
  },
  trueGrit: {
    id: 'trueGrit', name: '坚毅', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    desc: '获得{b}点格挡，随机消耗1张手牌（升级后不消耗）。', v: { b: [7, 9] },
    play: c => { c.gainBlock(c.n('b')); if (!c.up) c.exhaustRandomHand(1); },
  },
  clothesline: {
    id: 'clothesline', name: '晾衣绳', type: 'attack', rarity: 'common', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层虚弱。', v: { d: [12, 14], m: [2, 3] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'heavy'); c.applyStatus(c.targetUid!, 'weak', c.n('m')); },
  },
  armaments: {
    id: 'armaments', name: '武装', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    desc: '获得{b}点格挡，随机升级手牌中1张未升级的卡（仅本场战斗）。', v: { b: [5, 5] },
    play: c => { c.gainBlock(c.n('b')); c.upgradeRandomHand(); },
  },
  bloodletting: {
    id: 'bloodletting', name: '放血', type: 'skill', rarity: 'common', cost: 0, target: 'self',
    desc: '失去{m2}点生命，获得2点能量。', v: { m2: [3, 2] },
    play: c => { c.loseHp(c.n('m2')); c.gainEnergy(2); },
  },
  bodySlam: {
    id: 'bodySlam', name: '全身撞击', type: 'attack', rarity: 'common', cost: 1, upCost: 0, target: 'enemy',
    desc: '造成等同于当前格挡值的伤害。', v: {},
    play: c => { c.attack(c.targetUid!, c.blockValue(), 1, 'heavy'); },
  },
  // ---------- uncommon (18) ----------
  uppercut: {
    id: 'uppercut', name: '上勾拳', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层虚弱和{m2}层易伤。', v: { d: [13, 13], m: [1, 2], m2: [1, 2] },
    play: c => {
      c.attack(c.targetUid!, c.n('d'), 1, 'heavy');
      c.applyStatus(c.targetUid!, 'weak', c.n('m'));
      c.applyStatus(c.targetUid!, 'vulnerable', c.n('m2'));
    },
  },
  whirlwind: {
    id: 'whirlwind', name: '旋风斩', type: 'attack', rarity: 'uncommon', cost: 2, target: 'allEnemies',
    desc: '对所有敌人造成{d}点伤害2次。', v: { d: [6, 8] },
    play: c => { c.attack('all', c.n('d'), 2, 'slash'); },
  },
  shockwave: {
    id: 'shockwave', name: '震荡波', type: 'skill', rarity: 'uncommon', cost: 2, target: 'allEnemies', exhaust: true,
    desc: '对所有敌人施加{m}层虚弱和{m}层易伤。消耗。', v: { m: [3, 5] },
    play: c => { c.applyStatus('all', 'weak', c.n('m')); c.applyStatus('all', 'vulnerable', c.n('m')); },
  },
  ghostArmor: {
    id: 'ghostArmor', name: '幽魂护甲', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '获得{b}点格挡。', v: { b: [10, 13] },
    play: c => c.gainBlock(c.n('b')),
  },
  burningPact: {
    id: 'burningPact', name: '燃烧契约', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '随机消耗1张手牌，抽{m}张牌。', v: { m: [2, 3] },
    play: c => { c.exhaustRandomHand(1); c.draw(c.n('m')); },
  },
  feed: {
    id: 'feed', name: '吞噬', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', exhaust: true,
    desc: '造成{d}点伤害，若击杀敌人则回复3点生命。消耗。', v: { d: [10, 12] },
    play: c => {
      const target = c.targetUid!;
      c.attack(target, c.n('d'), 1, 'heavy');
      if (c.isDead(target)) c.heal(3);
    },
  },
  infernoBlade: {
    id: 'infernoBlade', name: '地狱之刃', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层灼烧。', v: { d: [14, 18], m: [3, 4] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'fire'); c.applyStatus(c.targetUid!, 'burn', c.n('m')); },
  },
  venomMist: {
    id: 'venomMist', name: '毒雾', type: 'skill', rarity: 'uncommon', cost: 1, target: 'allEnemies',
    desc: '对所有敌人施加{m}层中毒。', v: { m: [4, 6] },
    play: c => c.applyStatus('all', 'poison', c.n('m')),
  },
  secondWind: {
    id: 'secondWind', name: '回气', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '消耗手牌中所有非攻击牌，每消耗1张获得{b}点格挡。', v: { b: [5, 7] },
    play: c => {
      const count = c.exhaustNonAttacks();
      for (let i = 0; i < count; i++) c.gainBlock(c.n('b'));
    },
  },
  battleTrance: {
    id: 'battleTrance', name: '战斗专注', type: 'skill', rarity: 'uncommon', cost: 0, target: 'self',
    desc: '抽{m}张牌。', v: { m: [3, 4] },
    play: c => c.draw(c.n('m')),
  },
  flexMuscle: {
    id: 'flexMuscle', name: '蓄力', type: 'skill', rarity: 'uncommon', cost: 0, target: 'self',
    desc: '获得{m}点力量。', v: { m: [2, 3] },
    play: c => c.applyStatus('player', 'strength', c.n('m')),
  },
  entrench: {
    id: 'entrench', name: '壁垒', type: 'skill', rarity: 'uncommon', cost: 2, upCost: 1, target: 'self',
    desc: '格挡值翻倍。', v: {},
    play: c => c.gainBlock(c.blockValue()),
  },
  ritualDagger: {
    id: 'ritualDagger', name: '仪式匕首', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', exhaust: true,
    desc: '造成{d}点伤害。消耗。', v: { d: [15, 20] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'magic'); },
  },
  heavyBlade: {
    id: 'heavyBlade', name: '巨刃', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，力量对此卡的加成为{m}倍。', v: { d: [14, 14], m: [2, 4] },
    // 总伤 = d + 力量×m；伤害管线本身会加 1 次力量，故基础值传 d + 力量×(m-1)
    play: c => { c.attack(c.targetUid!, c.n('d') + c.playerStatus('strength') * (c.n('m') - 1), 1, 'heavy'); },
  },
  inflame: {
    id: 'inflame', name: '燃心', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '获得{m}点力量。', v: { m: [2, 3] },
    play: c => c.applyStatus('player', 'strength', c.n('m')),
  },
  metallicize: {
    id: 'metallicize', name: '金属化', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '每回合结束时获得{m}点格挡。', v: { m: [3, 4] },
    play: c => c.applyStatus('player', 'metallicize', c.n('m')),
  },
  regenPower: {
    id: 'regenPower', name: '再生术', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '获得{m}层再生。', v: { m: [3, 4] },
    play: c => c.applyStatus('player', 'regen', c.n('m')),
  },
  thornsPower: {
    id: 'thornsPower', name: '荆棘', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    desc: '获得{m}层荆棘。', v: { m: [3, 5] },
    play: c => c.applyStatus('player', 'thorns', c.n('m')),
  },
  // ---------- rare (8) ----------
  demonForm: {
    id: 'demonForm', name: '恶魔形态', type: 'power', rarity: 'rare', cost: 3, target: 'self',
    desc: '每回合开始时获得{m}点力量。', v: { m: [2, 3] },
    play: c => c.applyStatus('player', 'demonForm', c.n('m')),
  },
  barricade: {
    id: 'barricade', name: '街垒', type: 'power', rarity: 'rare', cost: 3, upCost: 2, target: 'self',
    desc: '格挡在回合开始时不再清除。', v: {},
    play: c => c.applyStatus('player', 'barricade', 1),
  },
  offering: {
    id: 'offering', name: '献祭', type: 'skill', rarity: 'rare', cost: 0, target: 'self', exhaust: true,
    desc: '失去6点生命，获得2点能量，抽{m}张牌。消耗。', v: { m: [3, 5] },
    play: c => { c.loseHp(6); c.gainEnergy(2); c.draw(c.n('m')); },
  },
  bludgeon: {
    id: 'bludgeon', name: '重锤', type: 'attack', rarity: 'rare', cost: 3, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [32, 42] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'heavy'); },
  },
  impervious: {
    id: 'impervious', name: '固若金汤', type: 'skill', rarity: 'rare', cost: 2, target: 'self', exhaust: true,
    desc: '获得{b}点格挡。消耗。', v: { b: [30, 40] },
    play: c => c.gainBlock(c.n('b')),
  },
  reaper: {
    id: 'reaper', name: '收割', type: 'attack', rarity: 'rare', cost: 2, target: 'allEnemies', exhaust: true,
    desc: '对所有敌人造成{d}点伤害，回复等量生命。消耗。', v: { d: [4, 5] },
    play: c => c.heal(c.attack('all', c.n('d'), 1, 'magic')),
  },
  limitBreak: {
    id: 'limitBreak', name: '极限突破', type: 'skill', rarity: 'rare', cost: 1, target: 'self',
    exhaust: true, noExhaustWhenUpgraded: true,
    desc: '力量翻倍。消耗（升级后不消耗）。', v: {},
    play: c => c.doubleStatus('strength'),
  },
  fireBreathing: {
    id: 'fireBreathing', name: '火焰吐息', type: 'attack', rarity: 'rare', cost: 1, target: 'allEnemies',
    desc: '对所有敌人造成{d}点伤害，施加{m}层灼烧。', v: { d: [10, 14], m: [2, 3] },
    play: c => { c.attack('all', c.n('d'), 1, 'fire'); c.applyStatus('all', 'burn', c.n('m')); },
  },
};

// 初始卡组：5 打击 + 4 防御 + 1 重斩
export const STARTER_DECK: string[] = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend', 'defend',
  'bash',
];

// 奖励/商店卡池：60% common / 30% uncommon / 10% rare，同一次抽取不重复
export function cardPool(rng: RngLike, count: number): string[] {
  const byRarity: Record<'common' | 'uncommon' | 'rare', string[]> = { common: [], uncommon: [], rare: [] };
  for (const c of Object.values(CARDS)) {
    if (c.rarity !== 'starter') byRarity[c.rarity as 'common' | 'uncommon' | 'rare'].push(c.id);
  }
  const out: string[] = [];
  const total = byRarity.common.length + byRarity.uncommon.length + byRarity.rare.length;
  while (out.length < Math.min(count, total)) {
    const roll = rng.next();
    const rarity = roll < 0.6 ? 'common' : roll < 0.9 ? 'uncommon' : 'rare';
    let candidates = byRarity[rarity].filter(id => !out.includes(id));
    if (candidates.length === 0) {
      // 该稀有度已抽空：从其余卡中补
      candidates = [...byRarity.common, ...byRarity.uncommon, ...byRarity.rare].filter(id => !out.includes(id));
    }
    out.push(rng.pick(candidates));
  }
  return out;
}
