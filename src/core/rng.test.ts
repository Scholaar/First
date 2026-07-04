import { describe, it, expect } from 'vitest';
import { RNG } from './rng';

describe('RNG', () => {
  it('相同种子产生相同序列', () => {
    const a = new RNG(123), b = new RNG(123);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });
  it('int 在闭区间内', () => {
    const r = new RNG(7);
    for (let i = 0; i < 200; i++) {
      const v = r.int(2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(5);
    }
  });
  it('shuffle 保留全部元素且不改原数组', () => {
    const r = new RNG(9);
    const src = [1, 2, 3, 4, 5];
    const out = r.shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
