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