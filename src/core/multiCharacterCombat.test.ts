import { describe, expect, it } from 'vitest';
import { CombatEngine } from './combat';
import { RNG } from './rng';
import { CARDS } from '../data/cards';
import { RELICS } from '../data/relics';
import type { CharacterId, EnemyDef } from './types';

const ENEMIES: Record<string, EnemyDef> = {
  dummy: { id: 'dummy', name: '木桩', maxHp: [120, 120], kind: 'normal', nextMove: () => ({ id: 'wait', intent: { kind: 'unknown' }, act: () => {} }) },
};

function engine(characterId: CharacterId, ids: string[], relics: string[] = []) {
  const deck = ids.map((defId, i) => ({ uid: i + 1, defId, upgraded: false }));
  const e = new CombatEngine({ hp: 80, maxHp: 80, deck, relics, potions: [], gold: 20, characterId }, ['dummy'], new RNG(2), CARDS, ENEMIES, RELICS);
  e.start(); e.drain(); return e;
}

describe('技力、连击与聚能', () => {
  it('开战3技力，成功出牌增加且上限6', () => {
    const e = engine('mage', ['mageStrike','mageStrike','mageStrike','mageStrike','mageStrike']);
    expect(e.skillCharge).toBe(3);
    e.playCard(e.hand[0].uid, e.enemies[0].uid);
    expect(e.skillCharge).toBe(4);
    e.skillCharge = 6;
    e.playCard(e.hand[0].uid, e.enemies[0].uid);
    expect(e.skillCharge).toBe(6);
  });
  it('攻击牌结算前增加连击，多段攻击只增加1', () => {
    const e = engine('assassin', ['assassinStrike','assassinStrike','chainCut','assassinDefend','assassinDefend']);
    const target = e.enemies[0];
    e.playCard(e.hand.find(c => c.defId === 'assassinStrike')!.uid, target.uid);
    e.playCard(e.hand.find(c => c.defId === 'assassinStrike')!.uid, target.uid);
    const before = target.hp;
    e.playCard(e.hand.find(c => c.defId === 'chainCut')!.uid, target.uid);
    expect(e.combo).toBe(3);
    expect(before - target.hp).toBe(12);
  });
  it('聚能减费并在非聚能牌成功打出后清空', () => {
    const e = engine('mage', ['focus','manaShield','mageStrike','mageDefend','mageDefend']);
    e.playCard(e.hand.find(c => c.defId === 'focus')!.uid);
    expect(e.focus).toBe(1);
    const shield = e.hand.find(c => c.defId === 'manaShield')!;
    expect(e.cardCost(shield.uid)).toBe(0);
    e.playCard(shield.uid);
    expect(e.player.block).toBe(12);
    expect(e.focus).toBe(0);
  });
  it('0费非聚能牌会清空聚能但不触发实际减费分支', () => {
    const e = engine('mage', ['focus','bloodletting','mageStrike','mageDefend','mageDefend']);
    e.playCard(e.hand.find(c => c.defId === 'focus')!.uid);
    e.playCard(e.hand.find(c => c.defId === 'bloodletting')!.uid);
    expect(e.focus).toBe(0);
  });
});

describe('角色被动与主动技能', () => {
  it('骑士每回合首次正数格挡额外+2', () => {
    const e = engine('knight', ['defend','defend','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId === 'defend')!.uid);
    e.playCard(e.hand.find(c => c.defId === 'defend')!.uid);
    expect(e.player.block).toBe(12);
  });
  it('刺客首张存活目标单体攻击附加2中毒', () => {
    const e = engine('assassin', ['assassinStrike','assassinStrike','assassinDefend','assassinDefend','assassinDefend']);
    const target = e.enemies[0];
    e.playCard(e.hand.find(c => c.defId === 'assassinStrike')!.uid, target.uid);
    expect(target.statuses.poison).toBe(2);
    e.playCard(e.hand.find(c => c.defId === 'assassinStrike')!.uid, target.uid);
    expect(target.statuses.poison).toBe(2);
  });
  it('法师本回合第一次真实增加敌人灼烧时抽1', () => {
    const e = engine('mage', ['scorchBolt','scorchBolt','mageStrike','mageDefend','mageDefend']);
    const target = e.enemies[0];
    e.drawPile.push({ uid: 99, defId: 'mageStrike', upgraded: false });
    const before = e.hand.length;
    e.playCard(e.hand.find(c => c.defId === 'scorchBolt')!.uid, target.uid);
    expect(e.hand.length).toBe(before);
    e.playCard(e.hand.find(c => c.defId === 'scorchBolt')!.uid, target.uid);
    expect(e.hand.length).toBe(before - 1);
  });
  it('骑士技能获得14格挡和1能量', () => {
    const e = engine('knight', ['strike','strike','strike','strike','strike']);
    e.skillCharge = 6; const energy = e.player.energy;
    expect(e.useCharacterSkill()).toBe(true);
    expect(e.player.block).toBe(14); expect(e.player.energy).toBe(energy + 1); expect(e.skillCharge).toBe(0);
  });
  it('刺客催化无视格挡且保留中毒', () => {
    const e = engine('assassin', ['assassinStrike','assassinDefend','assassinDefend','assassinDefend','assassinDefend']);
    const target = e.enemies[0]; target.statuses.poison = 7; target.block = 99; e.skillCharge = 6; const hp = target.hp;
    expect(e.useCharacterSkill(target.uid)).toBe(true);
    expect(target.hp).toBe(hp - 7); expect(target.block).toBe(99); expect(target.statuses.poison).toBe(7);
  });
  it('法师引爆先清除灼烧再造成双倍直接伤害', () => {
    const e = engine('mage', ['mageStrike','mageDefend','mageDefend','mageDefend','mageDefend']);
    const target = e.enemies[0]; target.statuses.burn = 6; target.block = 99; e.skillCharge = 6; const hp = target.hp;
    expect(e.useCharacterSkill(target.uid)).toBe(true);
    expect(target.hp).toBe(hp - 12); expect(target.statuses.burn).toBeUndefined(); expect(target.block).toBe(99);
  });
  it('蛇牙扣只奖励第一名带毒死亡敌人', () => {
    const e = engine('assassin', ['assassinStrike','assassinStrike','assassinStrike','assassinStrike','assassinStrike'], ['snakeFangClasp']);
    const target = e.enemies[0]; target.statuses.poison = 5; target.hp = 1; e.skillCharge = 6;
    e.useCharacterSkill(target.uid);
    expect(e.bonusGold).toBe(8);
    expect(e.drain().filter(v => v.kind === 'goldGained')).toHaveLength(1);
  });
});