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

  it('三角色新局使用各自生命、牌组和初始遗物', () => {
    const knight = RunState.newRun('knight', 1);
    const assassin = RunState.newRun('assassin', 1);
    const mage = RunState.newRun('mage', 1);
    expect([knight.maxHp, assassin.maxHp, mage.maxHp]).toEqual([80, 68, 72]);
    expect(assassin.deck.map(c => c.defId)).toContain('assassinStrike');
    expect(mage.deck.map(c => c.defId)).toContain('focus');
    expect([knight.relics[0], assassin.relics[0], mage.relics[0]]).toEqual(['ashenEmblem', 'snakeFangClasp', 'emberCore']);
  });

  it('旧存档迁移为骑士并保留牌组、地图和遗物', () => {
    const store: Record<string, string> = {};
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
      removeItem: (k: string) => { delete store[k]; },
    } as Storage;
    store.pixelspire_save = JSON.stringify({ hp: 42, maxHp: 80, gold: 77, deck: [{ uid: 9, defId: 'cleave', upgraded: true }], relics: ['bloodVial'], potions: [], map: { nodes: [{ id: 1, row: 0, col: 0, type: 'combat', next: [] }], rows: 1 }, currentNode: 1, floor: 1, seed: 3 });
    const loaded = RunState.load()!;
    expect(loaded.characterId).toBe('knight');
    expect(loaded.saveVersion).toBe(2);
    expect(loaded.deck[0]).toEqual({ uid: 9, defId: 'cleave', upgraded: true });
    expect(loaded.relics).toEqual(['bloodVial']);
    expect(loaded.currentNode).toBe(1);
  });

  it('非法角色ID回退骑士且不清除进度', () => {
    const store: Record<string, string> = { pixelspire_save: JSON.stringify({ saveVersion: 2, characterId: 'bad', hp: 20, maxHp: 68, gold: 5, deck: [{ uid: 1, defId: 'assassinStrike', upgraded: false }], relics: ['snakeFangClasp'], potions: [], map: { nodes: [], rows: 0 }, currentNode: -1, floor: 0, seed: 1 }) };
    globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } } as Storage;
    const loaded = RunState.load()!;
    expect(loaded.characterId).toBe('knight');
    expect(loaded.deck[0].defId).toBe('assassinStrike');
    expect(loaded.relics).toEqual(['snakeFangClasp']);
  });});
