import { Container, Sprite, Texture } from 'pixi.js';

// 像素粒子系统：共享白色纹理的 Sprite 着色（比每粒子一个 Graphics 便宜），
// 位置浮点积分、整数吸附渲染保持像素感。纯视觉层，用 Math.random 即可（不走种子 RNG）。

export interface ParticleOpts {
  x: number;
  y: number;
  count: number;
  colors: number[];               // 调色板色（tint）
  speed: [number, number];        // 速度区间 px/s
  life: [number, number];         // 寿命区间 s
  size: [number, number];         // 像素块尺寸（逻辑px，取整渲染）
  gravity?: number;               // px/s^2，默认 0
  spread?: [number, number];      // 发射角度区间（弧度），默认全向
  fade?: boolean;                 // 尾段（寿命最后30%）淡出，默认 true
}

interface P {
  spr: Sprite;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  fade: boolean;
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

// Container 基类（EventEmitter）已有 emit(event, ...args)，契约又要求 emit(opts)。
// 用重载兼容两者：对象参数=发射粒子；string/symbol=透传事件（Pixi 内部会在
// addChild 时 emit('childAdded')，必须保留）。
type EventEmitFn = (event: string | symbol, ...args: unknown[]) => boolean;

export class ParticleSystem extends Container {
  private parts: P[] = [];

  override emit(opts: ParticleOpts): void;
  override emit(event: string | symbol, ...args: unknown[]): boolean;
  override emit(arg: ParticleOpts | string | symbol, ...args: unknown[]): boolean | void {
    if (typeof arg === 'string' || typeof arg === 'symbol') {
      return (Container.prototype.emit as EventEmitFn).call(this, arg, ...args);
    }
    const o = arg;
    for (let i = 0; i < o.count; i++) {
      const ang = o.spread ? rand(o.spread[0], o.spread[1]) : rand(0, Math.PI * 2);
      const spd = rand(o.speed[0], o.speed[1]);
      const size = Math.max(1, Math.round(rand(o.size[0], o.size[1])));
      const spr = new Sprite(Texture.WHITE);
      spr.tint = o.colors[(Math.random() * o.colors.length) | 0] ?? 0xffffff;
      spr.anchor.set(0.5);
      spr.width = size;
      spr.height = size;
      spr.position.set(Math.round(o.x), Math.round(o.y));
      this.addChild(spr);
      const life = rand(o.life[0], o.life[1]);
      this.parts.push({
        spr,
        px: o.x,
        py: o.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
        gravity: o.gravity ?? 0,
        fade: o.fade !== false,
      });
    }
  }

  /** 每帧驱动（dt 秒）；由持有它的场景在 update 中调用 */
  update(dt: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.spr.destroy();          // destroy 自动从父容器移除
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.spr.position.set(Math.round(p.px), Math.round(p.py));
      if (p.fade) {
        const r = p.life / p.maxLife;
        p.spr.alpha = r < 0.3 ? r / 0.3 : 1;
      }
    }
  }
}
