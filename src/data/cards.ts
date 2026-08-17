import type { CardDef, CardOwner, CharacterId, Rarity, RngLike } from '../core/types';
import { CHARACTERS, DEFAULT_CHARACTER_ID } from './characters';

type CardInput = Omit<CardDef, 'owner'> & { owner?: CardOwner };

// 42 张卡牌定义。v 数值 = [基础, 升级]，desc 占位符 {d}/{b}/{m}/{m2} 对应 v 表键名。
const RAW_CARDS: Record<string, CardInput> = {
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

  // ---------- assassin additions (9) ----------
  assassinStrike: {
    id: 'assassinStrike', name: '刺击', owner: 'assassin', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [6, 9] }, play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'slash'); },
  },
  assassinDefend: {
    id: 'assassinDefend', name: '闪身', owner: 'assassin', type: 'skill', rarity: 'starter', cost: 1, target: 'self',
    desc: '获得{b}点格挡。', v: { b: [5, 8] }, play: c => c.gainBlock(c.n('b')),
  },
  backstep: {
    id: 'backstep', name: '后撤步', owner: 'assassin', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    desc: '获得{b}点格挡，抽1张牌。', v: { b: [5, 8] }, play: c => { c.gainBlock(c.n('b')); c.draw(1); },
  },
  poisonNeedle: {
    id: 'poisonNeedle', name: '毒针', owner: 'assassin', type: 'skill', rarity: 'common', cost: 0, target: 'enemy', exhaust: true,
    desc: '施加{m}层中毒。消耗。', v: { m: [2, 4] }, play: c => c.applyStatus(c.targetUid!, 'poison', c.n('m')),
  },
  chainCut: {
    id: 'chainCut', name: '连环切', owner: 'assassin', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害2次；连击达到3时额外1次。', v: { d: [4, 6] },
    play: c => c.attack(c.targetUid!, c.n('d'), c.comboValue() >= 3 ? 3 : 2, 'slash'),
  },
  smokeScreen: {
    id: 'smokeScreen', name: '烟幕', owner: 'assassin', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    desc: '获得{b}点格挡；连击达到2时对所有敌人施加1层虚弱。', v: { b: [7, 10] },
    play: c => { c.gainBlock(c.n('b')); if (c.comboValue() >= 2) c.applyStatus('all', 'weak', 1); },
  },
  pressAdvantage: {
    id: 'pressAdvantage', name: '乘胜追击', owner: 'assassin', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害；连击达到2时抽2张牌。', v: { d: [8, 11] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'slash'); if (c.comboValue() >= 2) c.draw(2); },
  },
  toxicBladeDance: {
    id: 'toxicBladeDance', name: '毒刃乱舞', owner: 'assassin', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    desc: '造成3点伤害{m}次；每次命中后若目标仍存活则施加1层中毒。', v: { m: [3, 4] },
    play: c => { for (let i = 0; i < c.n('m'); i++) { c.attack(c.targetUid!, 3, 1, 'poison'); if (!c.isDead(c.targetUid!)) c.applyStatus(c.targetUid!, 'poison', 1); } },
  },
  hundredBladesNight: {
    id: 'hundredBladesNight', name: '百刃夜行', owner: 'assassin', type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害4次；按当前连击追加攻击，最多3次。', v: { d: [4, 5] },
    play: c => c.attack(c.targetUid!, c.n('d'), 4 + Math.min(3, c.comboValue()), 'slash'),
  },
  // ---------- mage additions (9) ----------
  mageStrike: {
    id: 'mageStrike', name: '火花', owner: 'mage', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [6, 9] }, play: c => c.attack(c.targetUid!, c.n('d'), 1, 'fire'),
  },
  mageDefend: {
    id: 'mageDefend', name: '奥术屏障', owner: 'mage', type: 'skill', rarity: 'starter', cost: 1, target: 'self',
    desc: '获得{b}点格挡。', v: { b: [5, 8] }, play: c => c.gainBlock(c.n('b')),
  },
  focus: {
    id: 'focus', name: '聚能', owner: 'mage', type: 'skill', rarity: 'common', cost: 0, target: 'self', exhaust: true,
    noExhaustWhenUpgraded: true, preservesFocus: true,
    desc: '获得1层聚能并消耗（升级后不消耗）；本牌不消耗已有聚能。', v: {}, play: c => c.gainFocus(1),
  },
  scorchBolt: {
    id: 'scorchBolt', name: '灼热弹', owner: 'mage', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层灼烧。', v: { d: [5, 7], m: [3, 4] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'fire'); c.applyStatus(c.targetUid!, 'burn', c.n('m')); },
  },
  fireRing: {
    id: 'fireRing', name: '火环', owner: 'mage', type: 'attack', rarity: 'common', cost: 1, target: 'allEnemies',
    desc: '对所有敌人造成{d}点伤害并施加{m}层灼烧。', v: { d: [4, 6], m: [1, 2] },
    play: c => { c.attack('all', c.n('d'), 1, 'fire'); c.applyStatus('all', 'burn', c.n('m')); },
  },
  manaShield: {
    id: 'manaShield', name: '法力护盾', owner: 'mage', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    desc: '获得{b}点格挡；若实际受到聚能减费，再获得5点格挡。', v: { b: [7, 10] },
    play: c => c.gainBlock(c.n('b') + (c.wasFocusDiscounted() ? 5 : 0)),
  },
  emberDrain: {
    id: 'emberDrain', name: '余烬汲取', owner: 'mage', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害；若目标原本有灼烧，抽2张牌。', v: { d: [7, 10] },
    play: c => { const burned = c.targetStatus('burn') > 0; c.attack(c.targetUid!, c.n('d'), 1, 'fire'); if (burned) c.draw(2); },
  },
  moltenCore: {
    id: 'moltenCore', name: '熔核术', owner: 'mage', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害并施加{m}层灼烧；若实际受到聚能减费，再施加3层灼烧。', v: { d: [10, 14], m: [5, 5] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'fire'); c.applyStatus(c.targetUid!, 'burn', c.n('m') + (c.wasFocusDiscounted() ? 3 : 0)); },
  },
  meteorFall: {
    id: 'meteorFall', name: '流星坠落', owner: 'mage', type: 'attack', rarity: 'rare', cost: 3, upCost: 2, target: 'allEnemies',
    desc: '对所有敌人造成{d}点伤害并施加4层灼烧；若实际受到聚能减费，伤害改为24。', v: { d: [18, 18] },
    play: c => { c.attack('all', c.wasFocusDiscounted() ? 24 : c.n('d'), 1, 'fire'); c.applyStatus('all', 'burn', 4); },
  },
};

const NEUTRAL_IDS = new Set(['cleave', 'ironWave', 'pommelStrike', 'shrugItOff', 'clothesline', 'uppercut', 'ghostArmor', 'battleTrance']);
const ASSASSIN_IDS = new Set(['quickSlash', 'twinStrike', 'poisonStab', 'venomMist', 'ritualDagger', 'feed', 'reaper', 'limitBreak']);
const MAGE_IDS = new Set(['flameSlash', 'whirlwind', 'shockwave', 'burningPact', 'infernoBlade', 'regenPower', 'thornsPower', 'fireBreathing']);

export const CARDS: Record<string, CardDef> = Object.fromEntries(
  Object.entries(RAW_CARDS).map(([id, card]) => {
    const owner: CardOwner = card.owner ?? (NEUTRAL_IDS.has(id) ? 'neutral' : ASSASSIN_IDS.has(id) ? 'assassin' : MAGE_IDS.has(id) ? 'mage' : 'knight');
    return [id, { ...card, owner } as CardDef];
  }),
);


// 骑士初始卡组（兼容旧调用）；新代码使用 CHARACTERS[id].starterDeck。
export const STARTER_DECK: string[] = [...CHARACTERS.knight.starterDeck];

export function eligibleCardIds(characterId: CharacterId, rarity?: Exclude<Rarity, 'starter'>): string[] {
  const starter = new Set(CHARACTERS[characterId].starterDeck);
  return Object.values(CARDS)
    .filter(card => card.owner === characterId || card.owner === 'neutral')
    .filter(card => card.rarity !== 'starter' && !starter.has(card.id))
    .filter(card => rarity === undefined || card.rarity === rarity)
    .map(card => card.id);
}

export function cardPool(rng: RngLike, characterId: CharacterId, count: number): string[];
export function cardPool(rng: RngLike, count: number): string[];
export function cardPool(rng: RngLike, characterOrCount: CharacterId | number, maybeCount?: number): string[] {
  const characterId = typeof characterOrCount === 'number' ? DEFAULT_CHARACTER_ID : characterOrCount;
  const count = typeof characterOrCount === 'number' ? characterOrCount : (maybeCount ?? 0);
  const byRarity: Record<'common' | 'uncommon' | 'rare', string[]> = {
    common: eligibleCardIds(characterId, 'common'), uncommon: eligibleCardIds(characterId, 'uncommon'), rare: eligibleCardIds(characterId, 'rare'),
  };
  const out: string[] = [];
  const total = byRarity.common.length + byRarity.uncommon.length + byRarity.rare.length;
  while (out.length < Math.min(count, total)) {
    const roll = rng.next();
    const rarity = roll < 0.6 ? 'common' : roll < 0.9 ? 'uncommon' : 'rare';
    let candidates = byRarity[rarity].filter(id => !out.includes(id));
    if (candidates.length === 0) candidates = [...byRarity.common, ...byRarity.uncommon, ...byRarity.rare].filter(id => !out.includes(id));
    if (candidates.length === 0) break;
    out.push(rng.pick(candidates));
  }
  return out;
}
