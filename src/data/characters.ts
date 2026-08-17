import type { CharacterDef, CharacterId } from '../core/types';

export const DEFAULT_CHARACTER_ID: CharacterId = 'knight';

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  knight: {
    id: 'knight', name: '灰烬骑士', maxHp: 80, complexity: '易上手',
    tags: ['力量', '格挡', '自伤'],
    summary: '以稳定格挡承受攻势，再用力量与重击结束战斗。',
    starterDeck: ['strike', 'strike', 'strike', 'strike', 'strike', 'defend', 'defend', 'defend', 'defend', 'bash'],
    starterRelic: 'ashenEmblem',
    passive: { kind: 'firstBlockBonus', name: '铁壁', desc: '每回合第一次实际获得格挡时，额外获得2点格挡。', amount: 2 },
    skill: { kind: 'warCry', id: 'warCry', name: '不屈战吼', desc: '获得12点格挡和1点能量。', target: 'self', block: 12, energy: 1 },
    skillChargeMax: 6, skillChargeStart: 3,
  },
  assassin: {
    id: 'assassin', name: '蛇影刺客', maxHp: 68, complexity: '需规划',
    tags: ['中毒', '连击', '抽牌'],
    summary: '连续打出攻击积累连击，以中毒和多段攻击收割敌人。',
    starterDeck: ['assassinStrike', 'assassinStrike', 'assassinStrike', 'assassinStrike', 'assassinDefend', 'assassinDefend', 'assassinDefend', 'assassinDefend', 'poisonStab', 'quickSlash'],
    starterRelic: 'snakeFangClasp',
    passive: { kind: 'firstSingleAttackPoison', name: '淬毒兵刃', desc: '每回合第一张成功命中且未击杀目标的单体攻击额外施加2层中毒。', amount: 2 },
    skill: { kind: 'poisonCatalyst', id: 'poisonCatalyst', name: '毒素催化', desc: '使一名中毒敌人直接失去等同于其中毒层数的生命。', target: 'enemy' },
    skillChargeMax: 6, skillChargeStart: 3,
  },
  mage: {
    id: 'mage', name: '烬火秘法师', maxHp: 72, complexity: '高策略',
    tags: ['灼烧', '聚能', '能量'],
    summary: '保存聚能调度费用，以灼烧铺场并在关键时刻引爆。',
    starterDeck: ['mageStrike', 'mageStrike', 'mageStrike', 'mageStrike', 'mageDefend', 'mageDefend', 'mageDefend', 'mageDefend', 'flameSlash', 'focus'],
    starterRelic: 'emberCore',
    passive: { kind: 'firstBurnDraw', name: '余烬回响', desc: '每回合第一次使存活敌人的灼烧实际增加时抽1张牌。', cards: 1 },
    skill: { kind: 'burnDetonate', id: 'burnDetonate', name: '焚火引爆', desc: '移除一名敌人的全部灼烧，并使其直接失去灼烧层数两倍的生命。', target: 'enemy', multiplier: 2 },
    skillChargeMax: 6, skillChargeStart: 3,
  },
};

export function isCharacterId(value: unknown): value is CharacterId {
  return value === 'knight' || value === 'assassin' || value === 'mage';
}

export function characterDef(id: CharacterId): CharacterDef {
  return CHARACTERS[id];
}