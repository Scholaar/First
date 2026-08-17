import { describe, expect, it } from 'vitest';
import { RunState } from '../core/run';
import { RNG } from '../core/rng';
import { EVENTS } from '../data/events';
import { formatEventResult, snapshotEventRun } from './formatters';

describe('事件结算提示', () => {
  it('宝箱怪被咬时明确显示生命和金币变化', () => {
    const run = RunState.newRun('knight', 1);
    const choice = EVENTS.find(event => event.id === 'mimic')!.choices[0];
    const before = snapshotEventRun(run);

    choice.apply(run, new RNG(1)); // 首次随机数 >= 0.6，触发被咬
    const result = formatEventResult(choice.result, before, snapshotEventRun(run));

    expect(result).toContain('失去12点生命');
    expect(result).toContain('获得30金币');
  });

  it('宝箱怪成功奖励会显示获得的遗物名称', () => {
    const run = RunState.newRun('knight', 1);
    const choice = EVENTS.find(event => event.id === 'mimic')!.choices[0];
    const before = snapshotEventRun(run);

    choice.apply(run, new RNG(0)); // 首次随机数 < 0.6，获得遗物
    const result = formatEventResult(choice.result, before, snapshotEventRun(run));

    expect(result).toContain('获得遗物「');
  });

  it('能显示卡牌升级、删除和药水变化', () => {
    const run = RunState.newRun('mage', 2);
    const before = snapshotEventRun(run);
    const upgraded = run.deck[0]!;
    const removed = run.deck[1]!;
    run.upgradeCard(upgraded.uid);
    run.removeCard(removed.uid);
    run.addPotion('healPotion');

    const result = formatEventResult('命运发生了变化。', before, snapshotEventRun(run));
    expect(result).toContain('升级卡牌「');
    expect(result).toContain('移除卡牌「');
    expect(result).toContain('获得药水「治疗药水」');
  });
});
