import { describe, it, expect } from 'vitest';
import { CARDS, STARTER_DECK, cardPool, eligibleCardIds } from './cards';
import { CHARACTERS } from './characters';
import { STATUS_META } from './statuses';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import type { EnemyDef } from '../core/types';

describe('卡牌数据完整性', () => {
  it('共60张卡且 id 与 key 一致', () => {
    expect(Object.keys(CARDS).length).toBe(60);
    for (const [k, c] of Object.entries(CARDS)) expect(c.id).toBe(k);
  });
  it('初始卡组10张且都存在', () => {
    expect(STARTER_DECK.length).toBe(10);
    for (const id of STARTER_DECK) expect(CARDS[id]).toBeDefined();
  });
  it('稀有卡不少于5张', () => {
    expect(Object.values(CARDS).filter(c => c.rarity === 'rare').length).toBeGreaterThanOrEqual(5);
  });
  it('状态元数据齐全', () => {
    for (const key of ['strength','dexterity','weak','vulnerable','poison','burn','regen','thorns','ritual','metallicize','barricade','demonForm'] as const)
      expect(STATUS_META[key].name.length).toBeGreaterThan(0);
  });
});

const DUMMY: Record<string, EnemyDef> = {
  dummy: { id: 'dummy', name: '木桩', maxHp: [100, 100], kind: 'normal',
    nextMove: () => ({ id: 'wait', intent: { kind: 'unknown' }, act: () => {} }) },
};
function eng(ids: string[]) {
  const deck = ids.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
  const e = new CombatEngine({ hp: 80, maxHp: 80, deck, relics: [], potions: [], gold: 0, characterId: 'mage' }, ['dummy'], new RNG(1), CARDS, DUMMY, {});
  e.start(); return e;
}
describe('关键卡行为', () => {
  it('旋风斩全体两段：6×2', () => {
    const e = eng(['whirlwind','strike','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId==='whirlwind')!.uid);
    expect(e.enemies[0].hp).toBe(88);
  });
  it('壁垒使格挡翻倍', () => {
    const e = eng(['defend','entrench','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId==='defend')!.uid);
    e.playCard(e.hand.find(c => c.defId==='entrench')!.uid);
    expect(e.player.block).toBe(10);
  });
  it('献祭：扣6HP得2能量抽卡且消耗', () => {
    const e = eng(['offering','strike','strike','strike','strike','defend','defend','defend']);
    e.playCard(e.hand.find(c => c.defId==='offering')!.uid);
    expect(e.player.hp).toBe(74);
    expect(e.player.energy).toBe(5);
    expect(e.hand.length).toBe(7);
    expect(e.exhaustPile.length).toBe(1);
  });
  it('能力牌打出后不进弃牌堆', () => {
    const e = eng(['inflame','strike','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId==='inflame')!.uid);
    expect(e.discardPile.length).toBe(0);
    expect(e.player.statuses.strength).toBe(2);
  });
  it('收割治疗实际伤害', () => {
    const e = eng(['reaper','strike','strike','strike','strike']);
    e.player.hp = 50;
    e.playCard(e.hand.find(c => c.defId==='reaper')!.uid);
    expect(e.player.hp).toBe(54);
  });
});

describe('角色卡池隔离', () => {
  it('三角色合法卡池只含本角色与中立牌，且排除起始牌', () => {
    for (const id of ['knight', 'assassin', 'mage'] as const) {
      const pool = eligibleCardIds(id);
      const starters = new Set(CHARACTERS[id].starterDeck);
      expect(pool.length).toBeGreaterThan(0);
      for (const cardId of pool) {
        expect(['neutral', id]).toContain(CARDS[cardId].owner);
        expect(CARDS[cardId].rarity).not.toBe('starter');
        expect(starters.has(cardId)).toBe(false);
      }
    }
  });
  it('三角色首版可奖励卡数量固定', () => {
    expect(eligibleCardIds('knight')).toHaveLength(23);
    expect(eligibleCardIds('assassin')).toHaveLength(21);
    expect(eligibleCardIds('mage')).toHaveLength(21);
  });
  it('同次抽取不重复且不跨角色', () => {
    for (const id of ['knight', 'assassin', 'mage'] as const) {
      const ids = cardPool(new RNG(12), id, 12);
      expect(new Set(ids).size).toBe(ids.length);
      for (const cardId of ids) expect(['neutral', id]).toContain(CARDS[cardId].owner);
    }
  });
  it('18张新增卡均存在，聚能保留已有聚能', () => {
    const ids = ['assassinStrike','assassinDefend','backstep','poisonNeedle','chainCut','smokeScreen','pressAdvantage','toxicBladeDance','hundredBladesNight','mageStrike','mageDefend','focus','scorchBolt','fireRing','manaShield','emberDrain','moltenCore','meteorFall'];
    expect(ids).toHaveLength(18);
    for (const id of ids) expect(CARDS[id]).toBeDefined();
    expect(CARDS.focus.preservesFocus).toBe(true);
  });
});