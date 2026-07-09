import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { VW, VH } from '../engine/app';
import { tweenAsync, delay } from '../engine/tween';
import { shake } from '../engine/shake';
import { sfx } from '../engine/audio';
import { PAL } from '../art/palette';

// 全屏横幅演出：boss（压暗+红黑横幅两侧合拢+金字+shake+roar，总时长 ~1.8s）、
// turn（细横幅快速滑入滑出 0.8s）、victory（金色横幅+金币迸溅+win）。
// 全部瞬态对象结束后 destroy；overlay eventMode='none' 不挡输入。

const wait = (sec: number): Promise<void> => new Promise(r => delay(sec, r));

export async function showBanner(parent: Container, text: string, style: 'boss' | 'turn' | 'victory'): Promise<void> {
  const layer = new Container();
  layer.eventMode = 'none';
  parent.addChild(layer);
  const cy = VH / 2;

  if (style === 'boss') {
    sfx('roar');
    // 屏幕压暗 0.4
    const dark = new Sprite(Texture.WHITE);
    dark.tint = 0x000000;
    dark.width = VW;
    dark.height = VH;
    dark.alpha = 0;
    layer.addChild(dark);
    void tweenAsync(dark, { alpha: 0.4 }, 0.2);

    // 红黑横幅两半从两侧合拢
    const bh = 150;
    const half = (dir: -1 | 1): Graphics => {
      const g = new Graphics();
      const w = VW / 2 + 4;
      g.rect(0, -bh / 2, w, bh).fill(PAL.black)
        .rect(0, -bh / 2, w, 8).fill(PAL.red1)
        .rect(0, bh / 2 - 8, w, 8).fill(PAL.red1)
        .rect(0, -bh / 2 + 12, w, 4).fill(PAL.red2)
        .rect(0, bh / 2 - 16, w, 4).fill(PAL.red2);
      // 斜纹装饰
      for (let x = 20; x < w; x += 90) g.rect(x, -bh / 2 + 24, 6, bh - 48).fill(PAL.shadow);
      g.position.set(dir === -1 ? -w : VW + w, cy);
      if (dir === 1) g.pivot.set(w, 0);
      return g;
    };
    const left = half(-1);
    const right = half(1);
    layer.addChild(left, right);
    await Promise.all([
      tweenAsync(left, { x: 0 }, 0.3, { ease: 'quadOut' }),
      tweenAsync(right, { x: VW }, 0.3, { ease: 'quadOut' }),
    ]);
    shake(parent, 10, 0.3);

    // 金字砸出
    const t = new Text({
      text,
      style: {
        fill: PAL.gold3, fontSize: 64, fontFamily: 'sans-serif', fontWeight: 'bold',
        stroke: { color: PAL.black, width: 6 }, letterSpacing: 10,
      },
    });
    t.anchor.set(0.5);
    t.position.set(VW / 2, cy);
    t.scale.set(2.4);
    t.alpha = 0;
    layer.addChild(t);
    void tweenAsync(t, { alpha: 1 }, 0.1);
    await tweenAsync(t.scale, { x: 1, y: 1 }, 0.2, { ease: 'backOut' });

    await wait(1.0);                                       // 停留 1s
    await Promise.all([
      tweenAsync(layer, { alpha: 0 }, 0.25),
    ]);
  } else if (style === 'turn') {
    // 细横幅：0.25 滑入 + 0.3 停留 + 0.25 滑出 = 0.8s
    const bh = 64;
    const bar = new Container();
    const g = new Graphics()
      .rect(0, -bh / 2, VW, bh).fill(PAL.shadow)
      .rect(0, -bh / 2, VW, 3).fill(PAL.gold2)
      .rect(0, bh / 2 - 3, VW, 3).fill(PAL.gold2);
    const t = new Text({
      text,
      style: { fill: PAL.white, fontSize: 34, fontFamily: 'sans-serif', fontWeight: 'bold', letterSpacing: 8 },
    });
    t.anchor.set(0.5);
    t.position.set(VW / 2, 0);
    bar.addChild(g, t);
    bar.position.set(-VW, cy - 120);
    bar.alpha = 0.94;
    layer.addChild(bar);
    await tweenAsync(bar, { x: 0 }, 0.25, { ease: 'quadOut' });
    await wait(0.3);
    await tweenAsync(bar, { x: VW }, 0.25, { ease: 'quadIn' });
  } else {
    // victory：金色横幅从上方落下 + 金币迸溅
    sfx('win');
    const bh = 130;
    const bar = new Container();
    const g = new Graphics()
      .rect(0, -bh / 2, VW, bh).fill(PAL.gold1)
      .rect(0, -bh / 2 + 8, VW, bh - 16).fill(PAL.gold2)
      .rect(0, -bh / 2, VW, 4).fill(PAL.gold3)
      .rect(0, bh / 2 - 4, VW, 4).fill(PAL.gold3);
    const t = new Text({
      text,
      style: {
        fill: PAL.white, fontSize: 56, fontFamily: 'sans-serif', fontWeight: 'bold',
        stroke: { color: PAL.gold1, width: 5 }, letterSpacing: 12,
      },
    });
    t.anchor.set(0.5);
    t.position.set(VW / 2, 0);
    bar.addChild(g, t);
    bar.position.set(0, -bh);
    layer.addChild(bar);
    await tweenAsync(bar, { y: cy - 60 }, 0.35, { ease: 'backOut' });

    // 金币迸溅：tween 驱动的抛物线金块（banner 自身无 update 循环，用双段补间近似）
    const coins: Sprite[] = [];
    const jobs: Promise<void>[] = [];
    for (let i = 0; i < 22; i++) {
      const c = new Sprite(Texture.WHITE);
      c.tint = [PAL.gold2, PAL.gold3, PAL.yellow1][i % 3];
      const sz = 4 + (i % 3) * 2;
      c.width = sz;
      c.height = sz;
      c.anchor.set(0.5);
      c.position.set(VW / 2 + (Math.random() * 2 - 1) * 60, cy - 60);
      layer.addChild(c);
      coins.push(c);
      const tx = c.x + (Math.random() * 2 - 1) * 420;
      const up = cy - 60 - (60 + Math.random() * 160);
      void tweenAsync(c, { x: tx }, 0.75, { ease: 'linear' });
      jobs.push(
        tweenAsync(c, { y: up }, 0.3, { ease: 'quadOut' })
          .then(() => tweenAsync(c, { y: cy + 260, alpha: 0 }, 0.45, { ease: 'quadIn' })),
      );
    }
    await wait(0.6);
    await Promise.all(jobs);
    await tweenAsync(layer, { alpha: 0 }, 0.25);
    for (const c of coins) c.destroy();
  }

  layer.destroy({ children: true });
}
