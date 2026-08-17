import { describe, expect, it } from 'vitest';
import { EVENTS } from './events';
import { RunState } from '../core/run';
import { RNG } from '../core/rng';
import { CARDS } from './cards';

it('诅咒祭坛只授予当前角色合法稀有牌', () => {
  const altar = EVENTS.find(e => e.id === 'cursedAltar')!;
  for (const id of ['knight', 'assassin', 'mage'] as const) {
    const run = RunState.newRun(id, 1);
    altar.choices[0].apply(run, new RNG(7));
    const card = CARDS[run.deck.at(-1)!.defId];
    expect(card.rarity).toBe('rare');
    expect(['neutral', id]).toContain(card.owner);
  }
});

describe('新增事件', () => {
  it('所有事件 id 唯一，且至少保留一个无条件选项', () => {
    expect(new Set(EVENTS.map(event => event.id)).size).toBe(EVENTS.length);
    for (const event of EVENTS) {
      expect(event.choices.some(choice => choice.available === undefined), event.id).toBe(true);
    }
  });

  it('金币和药水前置条件会正确禁用炼金师交易', () => {
    const alchemist = EVENTS.find(event => event.id === 'wanderingAlchemist')!;
    const run = RunState.newRun('knight', 3);
    run.gold = 34;
    expect(alchemist.choices[0].available!(run)).toBe(false);
    run.gold = 35;
    expect(alchemist.choices[0].available!(run)).toBe(true);
    run.potions.push('healPotion', 'healPotion', 'healPotion');
    expect(alchemist.choices[0].available!(run)).toBe(false);
    expect(alchemist.choices[1].available!(run)).toBe(false);
  });

  it('裂镜交易扣除最大生命且不会让当前生命超过上限', () => {
    const mirror = EVENTS.find(event => event.id === 'shatteredMirror')!;
    const run = RunState.newRun('mage', 5);
    mirror.choices[0].apply(run, new RNG(1));
    expect(run.maxHp).toBe(68);
    expect(run.hp).toBe(68);
    expect(mirror.choices[0].cardAction).toBe('upgrade');
  });

  it('骨匠交易使用删除卡牌动作并发放金币', () => {
    const collector = EVENTS.find(event => event.id === 'boneCollector')!;
    const run = RunState.newRun('assassin', 9);
    const before = run.gold;
    collector.choices[0].apply(run, new RNG(1));
    expect(run.gold).toBe(before + 45);
    expect(collector.choices[0].cardAction).toBe('remove');
  });
});
