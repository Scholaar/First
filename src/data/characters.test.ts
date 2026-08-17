import { describe, expect, it } from 'vitest';
import { CHARACTERS, characterDef } from './characters';
import { CARDS } from './cards';
import { RELICS } from './relics';

const ids = ['knight', 'assassin', 'mage'] as const;

describe('角色定义', () => {
  it('包含三个完整角色并保持键值一致', () => {
    expect(Object.keys(CHARACTERS)).toEqual(ids);
    for (const id of ids) expect(characterDef(id).id).toBe(id);
  });
  it('生命、技力、初始牌组和初始遗物正确', () => {
    expect(ids.map(id => CHARACTERS[id].maxHp)).toEqual([80, 68, 72]);
    for (const id of ids) {
      const c = CHARACTERS[id];
      expect(c.starterDeck).toHaveLength(10);
      expect(c.skillChargeStart).toBe(3);
      expect(c.skillChargeMax).toBe(6);
      for (const card of c.starterDeck) expect(CARDS[card]).toBeDefined();
      expect(RELICS[c.starterRelic]).toBeDefined();
    }
  });
  it('被动与技能 kind 分别匹配角色', () => {
    expect(CHARACTERS.knight.passive.kind).toBe('firstBlockBonus');
    expect(CHARACTERS.assassin.passive.kind).toBe('firstSingleAttackPoison');
    expect(CHARACTERS.mage.passive.kind).toBe('firstBurnDraw');
    expect(CHARACTERS.knight.skill.kind).toBe('warCry');
    expect(CHARACTERS.assassin.skill.kind).toBe('poisonCatalyst');
    expect(CHARACTERS.mage.skill.kind).toBe('burnDetonate');
  });
});