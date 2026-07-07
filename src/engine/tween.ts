// 全局补间系统 —— 无对象池，由 createGame（scene.ts）内部挂到 app.ticker，
// 每帧调用 updateTweens(dt)；业务代码只需 tween / delay / tweenAsync。

export type Ease = 'linear' | 'quadOut' | 'quadIn' | 'backOut' | 'elasticOut';

export interface TweenOpts {
  ease?: Ease;
  delay?: number;          // 秒，开始前等待（等待结束时才捕获起始值）
  onDone?: () => void;
}

const EASES: Record<Ease, (k: number) => number> = {
  linear: k => k,
  quadIn: k => k * k,
  quadOut: k => 1 - (1 - k) * (1 - k),
  backOut: k => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
  },
  elasticOut: k =>
    k === 0 ? 0 : k === 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

interface PropEntry { key: string; from: number; to: number; }

interface Item {
  target: Record<string, number>;
  props: PropEntry[];
  killable: boolean;        // 有属性的普通补间才能被冲突顶掉；delay() 的空补间不参与
  dur: number;
  wait: number;             // 剩余 delay（秒）
  elapsed: number;
  ease: (k: number) => number;
  started: boolean;         // 是否已捕获 from 值
  done: boolean;
  onDone?: () => void;
}

let items: Item[] = [];

/**
 * 对 target 的若干数值属性做补间（dur 秒）。
 * 冲突规则：同一 target 的同名属性，后创建的补间获胜——旧补间的该属性被移除；
 * 若旧补间所有属性都被顶掉，则视为立即结束并回调其 onDone（避免 tweenAsync 悬挂）。
 * 目标若是已 destroy 的 Pixi 显示对象，补间静默丢弃（不回调 onDone）。
 */
export function tween(target: object, props: Record<string, number>, dur: number, opts?: TweenOpts): void {
  const keys = Object.keys(props);
  const killed: Array<() => void> = [];
  if (keys.length > 0) {
    for (const it of items) {
      if (it.done || (it.target as object) !== target) continue;
      it.props = it.props.filter(p => !keys.includes(p.key));
      if (it.killable && it.props.length === 0) {
        it.done = true;
        if (it.onDone) killed.push(it.onDone);
      }
    }
  }
  items.push({
    target: target as Record<string, number>,
    props: keys.map(k => ({ key: k, from: 0, to: props[k] })),
    killable: keys.length > 0,
    dur,
    wait: opts?.delay ?? 0,
    elapsed: 0,
    ease: EASES[opts?.ease ?? 'linear'],
    started: false,
    done: false,
    onDone: opts?.onDone,
  });
  // 在新补间入队之后再触发被顶掉者的 onDone，保证回调里再发起的补间"更晚、获胜"
  for (const cb of killed) cb();
}

/** sec 秒后执行 fn（内部实现为无属性补间，同样受 hitStop 慢放影响） */
export function delay(sec: number, fn: () => void): void {
  tween({}, {}, sec, { onDone: fn });
}

/** Promise 版 tween；注意：若目标中途被 destroy，Promise 不会 resolve */
export function tweenAsync(target: object, props: Record<string, number>, dur: number, opts?: TweenOpts): Promise<void> {
  return new Promise(resolve => {
    tween(target, props, dur, {
      ...opts,
      onDone: () => {
        opts?.onDone?.();
        resolve();
      },
    });
  });
}

/** 每帧驱动（dt 秒）；由 createGame 内部的 ticker 调用 */
export function updateTweens(dt: number): void {
  if (items.length === 0) return;
  const list = items.slice();   // onDone 中可能新增补间：新增者本帧不推进
  for (const it of list) {
    if (it.done) continue;
    if (it.wait > 0) {
      it.wait -= dt;
      if (it.wait > 0) continue;
    }
    if ((it.target as { destroyed?: boolean }).destroyed === true) {
      it.done = true;           // 目标已销毁：静默丢弃
      continue;
    }
    if (!it.started) {
      it.started = true;
      for (const p of it.props) {
        const v = it.target[p.key];
        p.from = typeof v === 'number' ? v : 0;
      }
    }
    it.elapsed += dt;
    const k = it.dur <= 0 ? 1 : Math.min(1, it.elapsed / it.dur);
    const e = it.ease(k);
    for (const p of it.props) {
      it.target[p.key] = k >= 1 ? p.to : p.from + (p.to - p.from) * e;
    }
    if (k >= 1) {
      it.done = true;
      it.onDone?.();
    }
  }
  items = items.filter(it => !it.done);
}
