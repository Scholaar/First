import { describe, it, expect } from 'vitest';
import { CARDS, STARTER_DECK } from './cards';
import { STATUS_META } from './statuses';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import type { EnemyDef } from '../core/types';

describe('卡牌数据完整性', () => {
  it('共42张卡且 id 与 key 一致', () => {
    expect(Object.keys(CARDS).length).toBe(42);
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
  const e = new CombatEngine({ hp: 80, maxHp: 80, deck, relics: [], potions: [], gold: 0 }, ['dummy'], new RNG(1), CARDS, DUMMY, {});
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
