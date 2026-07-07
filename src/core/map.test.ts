import { describe, it, expect } from 'vitest';
import { generateMap } from './map';
import { RNG } from './rng';
import type { GameMap } from './types';

function reachableToBoss(m: GameMap): boolean {
  const boss = m.nodes.find(n => n.type === 'boss')!;
  const visited = new Set<number>();
  const stack = m.nodes.filter(n => n.row === 0).map(n => n.id);
  while (stack.length) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = m.nodes.find(n => n.id === id)!;
    stack.push(...node.next);
  }
  return visited.has(boss.id);
}

describe('地图生成（100个种子）', () => {
  it('结构与连通性约束全部满足', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const m = generateMap(new RNG(seed));
      expect(m.rows).toBe(15);
      expect(m.nodes.filter(n => n.row === 0).length).toBe(3);
      expect(m.nodes.filter(n => n.type === 'boss').length).toBe(1);
      expect(m.nodes.filter(n => n.row === 13).every(n => n.type === 'rest')).toBe(true);
      expect(m.nodes.filter(n => n.row === 7).every(n => n.type === 'treasure')).toBe(true);
      expect(reachableToBoss(m)).toBe(true);
      // 无孤儿：每个 row>0 节点至少一条入边
      for (const n of m.nodes.filter(n => n.row > 0)) {
        expect(m.nodes.some(p => p.next.includes(n.id))).toBe(true);
      }
      // 所有边都指向下一行
      for (const n of m.nodes) for (const nx of n.next) {
        expect(m.nodes.find(t => t.id === nx)!.row).toBe(n.row + 1);
      }
      // 精英不出现在前5行
      expect(m.nodes.filter(n => n.type === 'elite' && n.row < 5).length).toBe(0);
    }
  });
});
