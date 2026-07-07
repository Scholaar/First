import { Application, Container, Graphics } from 'pixi.js';
import type { RunState } from '../core/run';
import { tweenAsync, updateTweens } from './tween';
import { updateShakes } from './shake';

// 场景管理：createGame 内部拥有唯一的 ticker 挂钩，按帧依次驱动
// updateTweens(dt) → 当前场景 update(dt) → updateShakes(dt)（抖动最后覆盖位移）。
// main.ts 只需 createGame + register + goto，无需再挂 ticker。

export abstract class Scene extends Container {
  constructor(protected game: Game) {
    super();
  }
  /** 进场（构建显示对象） */
  abstract onEnter(params?: unknown): void;
  /** 离场清理；默认空。场景对象本身由 goto 负责 destroy */
  onExit(): void {}
  /** 每帧（dt 秒） */
  update(dt: number): void {
    void dt;
  }
}

export interface Game {
  app: Application;
  root: Container;
  /** 场景切换：0.3s 淡入黑屏 → 销毁旧场景、工厂新建目标场景 → 0.3s 淡出 */
  goto(name: string, params?: unknown): void;
  register(name: string, factory: (g: Game) => Scene): void;
  /** 全局单局状态挂这里 */
  run: RunState | null;
}

const FADE = 0.3;

export function createGame(app: Application, root: Container): Game {
  const factories = new Map<string, (g: Game) => Scene>();
  let current: Scene | null = null;
  let switching = false;
  let queued: { name: string; params?: unknown } | null = null;

  // 全屏黑幕：挂在 app.stage 上、root 之上（app.stage 未被 resize 缩放，
  // 因此每次切换按当前 renderer 尺寸重画）。空闲时 eventMode='none' 不挡点击。
  const overlay = new Graphics();
  overlay.alpha = 0;
  overlay.eventMode = 'none';
  app.stage.addChild(overlay);

  const drawOverlay = (): void => {
    overlay.clear().rect(0, 0, app.screen.width, app.screen.height).fill(0x000000);
  };

  const game: Game = {
    app,
    root,
    run: null,
    register(name, factory) {
      factories.set(name, factory);
    },
    goto(name, params) {
      if (!factories.has(name)) throw new Error(`goto: 未注册场景 "${name}"`);
      queued = { name, params };            // 过渡中重复 goto：后者胜
      if (!switching) void transition();
    },
  };

  function switchTo(name: string, params?: unknown): void {
    if (current) {
      current.onExit();
      root.removeChild(current);
      current.destroy({ children: true });  // 每次 goto 都由工厂新建，旧实例销毁
    }
    current = factories.get(name)!(game);
    root.addChild(current);
    current.onEnter(params);
  }

  async function transition(): Promise<void> {
    switching = true;
    drawOverlay();
    overlay.eventMode = 'static';           // 整个过渡期挡住输入（含 alpha=0 瞬间）
    while (queued) {
      if (current) {
        await tweenAsync(overlay, { alpha: 1 }, FADE);
      } else {
        overlay.alpha = 1;                  // 首个场景：无需淡出，直接黑屏进入
      }
      const q = queued;
      queued = null;
      switchTo(q.name, q.params);
      await tweenAsync(overlay, { alpha: 0 }, FADE);
    }
    overlay.eventMode = 'none';
    switching = false;
  }

  // 唯一的每帧驱动入口（dt 秒；ticker.speed 受 hitStop 影响 → 全局慢放）
  app.ticker.add(ticker => {
    const dt = ticker.deltaMS / 1000;
    updateTweens(dt);
    current?.update(dt);
    updateShakes(dt);
  });

  return game;
}
