import { describe, it, expect } from 'vitest';
import { RunState } from './run';

describe('RunState', () => {
  it('新局初始状态正确', () => {
    const r = RunState.newRun(7);
    expect(r.hp).toBe(80); expect(r.maxHp).toBe(80);
    expect(r.gold).toBe(99);
    expect(r.deck.length).toBe(10);
    expect(r.relics.length).toBe(1);
    expect(r.currentNode).toBe(-1);
    expect(r.availableNodes().length).toBe(3);   // 第0行3个节点
  });
  it('moveTo 后可去节点为其 next', () => {
    const r = RunState.newRun(7);
    const first = r.availableNodes()[0];
    r.moveTo(first);
    expect(r.currentNode).toBe(first);
    const node = r.map.nodes.find(n => n.id === first)!;
    expect(r.availableNodes()).toEqual(node.next);
  });
  it('存档往返一致', () => {
    const store: Record<string, string> = {};
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
      removeItem: (k: string) => { delete store[k]; },
    } as Storage;
    const r = RunState.newRun(9);
    r.moveTo(r.availableNodes()[0]);
    r.gold = 150; r.addCard('cleave');
    r.save();
    const loaded = RunState.load()!;
    expect(loaded.gold).toBe(150);
    expect(loaded.currentNode).toBe(r.currentNode);
    expect(loaded.deck.length).toBe(11);
    expect(loaded.map.nodes.length).toBe(r.map.nodes.length);
    RunState.clearSave();
    expect(RunState.load()).toBeNull();
  });
  it('addPotion 超过3个返回 false', () => {
    const r = RunState.newRun(1);
    expect(r.addPotion('firePotion')).toBe(true);
    expect(r.addPotion('firePotion')).toBe(true);
    expect(r.addPotion('firePotion')).toBe(true);
    expect(r.addPotion('firePotion')).toBe(false);
  });
});
