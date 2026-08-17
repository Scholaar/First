import { describe, it, expect } from 'vitest';
import { RELICS, STARTER_RELIC, availableRewardRelics } from './relics';
import { POTIONS } from './potions';
import { EVENTS } from './events';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import { CARDS, STARTER_DECK } from './cards';
import { ENEMIES } from './enemies';

describe('数据完整性', () => {
  it('17遗物/5药水/11事件', () => {
    expect(Object.keys(RELICS).length).toBe(17);
    expect(Object.keys(POTIONS).length).toBe(5);
    expect(EVENTS.length).toBe(11);
    expect(RELICS[STARTER_RELIC]).toBeDefined();
  });
  it('每个事件至少2个选项且文案非空', () => {
    for (const ev of EVENTS) {
      expect(ev.choices.length).toBeGreaterThanOrEqual(2);
      expect(ev.name.length).toBeGreaterThan(0);
      for (const ch of ev.choices) expect(ch.text.length).toBeGreaterThan(0);
    }
  });
});

describe('遗物战斗钩子', () => {
  function eng(relics: string[], potions: string[] = []) {
    const deck = STARTER_DECK.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
    const e = new CombatEngine({ hp: 50, maxHp: 80, deck, relics, potions, gold: 0, characterId: 'mage' }, ['slime'], new RNG(3), CARDS, ENEMIES, RELICS, POTIONS);
    e.start(); return e;
  }
  it('灰烬纹章首回合4能量', () => {
    expect(eng([STARTER_RELIC]).player.energy).toBe(4);
  });
  it('血瓶开战回2HP', () => {
    expect(eng(['bloodVial']).player.hp).toBe(52);
  });
  it('铁鳞片每回合3格挡', () => {
    expect(eng(['ironScale']).player.block).toBe(3);
  });
  it('火焰瓶造成20伤害', () => {
    const e = eng([], ['firePotion']);
    const hp0 = e.enemies[0].hp;
    e.usePotion(0, e.enemies[0].uid);
    expect(e.enemies[0].hp).toBe(hp0 - 20);
    expect(e.potions.length).toBe(0);
  });
});

describe('初始遗物隔离', () => {
  it('三个初始遗物均不进入随机奖励池', () => {
    for (const id of ['ashenEmblem', 'snakeFangClasp', 'emberCore']) {
      expect(RELICS[id].starterOnly).toBe(true);
      expect(RELICS[id].price).toBe(0);
      expect(availableRewardRelics([])).not.toContain(id);
    }
  });
  it('余烬核心首回合额外抽1张', () => {
    const deck = [...STARTER_DECK, 'cleave'].map((defId, i) => ({ uid: i + 1, defId, upgraded: false }));
    const e = new CombatEngine({ hp: 50, maxHp: 80, deck, relics: ['emberCore'], potions: [], gold: 0, characterId: 'mage' }, ['slime'], new RNG(3), CARDS, ENEMIES, RELICS, POTIONS);
    e.start(); expect(e.hand.length).toBe(6);
  });
});