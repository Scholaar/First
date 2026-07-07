import type { Application, Container } from 'pixi.js';

// 屏幕/容器抖动 + 打击停顿。updateShakes 由 createGame（scene.ts）内部挂到 ticker。

interface ShakeItem {
  target: Container;
  strength: number;
  dur: number;
  elapsed: number;
  baseX: number;
  baseY: number;
}

const items: ShakeItem[] = [];

/**
 * 让 target 随机抖动 dur 秒，幅度 strength 像素线性衰减到 0，结束后归位到开始时的位置。
 * 注意：抖动期间直接改写 target.x/y —— 请勿同时用 tween 等再修改同一目标的 x/y，
 * 否则归位位置会以 shake 开始瞬间为准。同一目标重复 shake 会重置时长并取较大幅度。
 */
export function shake(target: Container, strength: number, dur: number): void {
  const ex = items.find(s => s.target === target);
  if (ex) {
    ex.strength = Math.max(ex.strength, strength);
    ex.dur = dur;
    ex.elapsed = 0;      // 保留最初记录的 base，避免把抖动中的位置当作原点
    return;
  }
  items.push({ target, strength, dur, elapsed: 0, baseX: target.x, baseY: target.y });
}

/** 每帧驱动（dt 秒）；由 createGame 内部的 ticker 调用 */
export function updateShakes(dt: number): void {
  for (let i = items.length - 1; i >= 0; i--) {
    const s = items[i];
    if (s.target.destroyed) {
      items.splice(i, 1);
      continue;
    }
    s.elapsed += dt;
    if (s.elapsed >= s.dur) {
      s.target.position.set(s.baseX, s.baseY);
      items.splice(i, 1);
      continue;
    }
    const a = s.strength * (1 - s.elapsed / s.dur);
    s.target.position.set(
      s.baseX + Math.round((Math.random() * 2 - 1) * a),
      s.baseY + Math.round((Math.random() * 2 - 1) * a),
    );
  }
}

let hitStopCount = 0;

/**
 * 打击停顿：ticker.speed 降到 0.05，经 dur 秒（真实时间，setTimeout 计时）后恢复 1。
 * 重叠调用安全：用计数器保证所有 hitStop 都到期才恢复，不会被先到期者提前解除。
 */
export function hitStop(app: Application, dur: number): void {
  hitStopCount++;
  app.ticker.speed = 0.05;
  setTimeout(() => {
    hitStopCount--;
    if (hitStopCount <= 0) {
      hitStopCount = 0;
      app.ticker.speed = 1;
    }
  }, dur * 1000);
}
