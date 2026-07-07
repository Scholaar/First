import { Container, Graphics, Text } from 'pixi.js';
import { initApp, VW, VH } from './engine/app';
import { createGame, Scene } from './engine/scene';
import { ParticleSystem } from './engine/particles';
import { shake } from './engine/shake';
import { sfx } from './engine/audio';

// 临时占位场景：验证引擎层（场景/补间/粒子/抖动/音效）联通，后续被真实场景替换
class PlaceholderScene extends Scene {
  private fx = new ParticleSystem();

  onEnter(): void {
    this.addChild(new Graphics().rect(0, 0, VW, VH).fill(0x1a1a2e));

    const title = new Text({
      text: '引擎OK',
      style: { fill: 0xffcc66, fontSize: 72, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - 80);
    this.addChild(title);

    // 按钮用普通 Container 承载（v8 中 Graphics 等 view 容器加子节点已弃用）
    const btn = new Container();
    btn.position.set(VW / 2, VH / 2 + 80);
    btn.eventMode = 'static';
    btn.cursor = 'pointer';
    btn.addChild(new Graphics().rect(-120, -32, 240, 64).fill(0x2a2a4e).stroke({ width: 2, color: 0xffcc66 }));
    const label = new Text({ text: '播放音效', style: { fill: 0xffffff, fontSize: 28, fontFamily: 'monospace' } });
    label.anchor.set(0.5);
    btn.addChild(label);
    btn.on('pointerdown', () => {
      sfx('coin');
      shake(title, 6, 0.25);
      this.fx.emit({
        x: btn.x, y: btn.y - 48, count: 24,
        colors: [0xffcc66, 0xffe9a8, 0xffffff],
        speed: [60, 240], life: [0.4, 0.9], size: [2, 5], gravity: 300,
      });
    });
    this.addChild(btn);
    this.addChild(this.fx);
  }

  override update(dt: number): void {
    this.fx.update(dt);
  }
}

const { app, root } = await initApp();
const game = createGame(app, root);
game.register('placeholder', g => new PlaceholderScene(g));
game.goto('placeholder');

// 开发调试句柄（供浏览器控制台/自动化检查用）
(globalThis as { __game?: unknown }).__game = { app, root, game };
