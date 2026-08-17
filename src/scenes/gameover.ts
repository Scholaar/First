import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { characterPortrait, pixelButton, pixelPanel } from '../art/uiArt';
import { CHARACTERS } from '../data/characters';
import { ParticleSystem } from '../engine/particles';
import { sfx } from '../engine/audio';
import { tweenAsync, delay } from '../engine/tween';
import { RunState } from '../core/run';

// 结算场景
export interface GameOverParams { win: boolean }

export class GameOverScene extends Scene {
  private t = 0;
  private particles!: ParticleSystem;
  private win = false;
  private timer = 0;

  constructor(game: Game) { super(game); }

  onEnter(params?: unknown): void {
    const p = (params ?? { win: false }) as GameOverParams;
    this.win = p.win;
    const run = this.game.run;

    if (!run) { this.game.goto('menu'); return; }

    // Phoenix Feather 复活检测
    if (!this.win && run.relics.includes('phoenixFeather')) {
      const used = run.phoenixUsed;
      if (!used) {
        // 复活！
        run.phoenixUsed = true;
        const healAmount = Math.floor(run.maxHp * 0.3);
        run.hp = healAmount;
        // 移除 phoenixFeather
        const idx = run.relics.indexOf('phoenixFeather');
        if (idx >= 0) run.relics.splice(idx, 1);
        run.save();
        sfx('heal');
        // Delay to show revive banner
        void (async () => {
          await delay(2.0, () => {});
          this.game.goto('map');
        })();
        // Simple revive UI
        this.buildReviveUi(healAmount);
        return;
      }
    }

    this.particles = new ParticleSystem();
    this.addChild(this.particles);
    this.buildUi();
  }

  private buildReviveUi(healAmount: number): void {
    const bg = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.bgDark, alpha: 1 });
    this.addChild(bg);

    const msg = new Text({
      text: '凤凰羽涅槃重生！',
      style: { fontSize: 42, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.orange1, stroke: { color: PAL.black, width: 5 } },
    });
    msg.anchor.set(0.5);
    msg.position.set(VW / 2, VH / 2 - 40);
    this.addChild(msg);

    const hpMsg = new Text({
      text: `回复 ${healAmount} 生命，继续攀登！`,
      style: { fontSize: 24, fontFamily: 'sans-serif', fill: PAL.green3, stroke: { color: PAL.black, width: 3 } },
    });
    hpMsg.anchor.set(0.5);
    hpMsg.position.set(VW / 2, VH / 2 + 30);
    this.addChild(hpMsg);

    // 火焰粒子
    this.particles = new ParticleSystem();
    this.addChild(this.particles);
    void (async () => {
      for (let i = 0; i < 3; i++) {
        this.emitFirework(VW / 2 + (Math.random() - 0.5) * 400, VH / 2 + (Math.random() - 0.5) * 200);
        await delay(0.2, () => {});
      }
    })();
  }

  override update(dt: number): void {
    this.t += dt;
    if (!this.particles || this.particles.destroyed) return;
    this.particles.update(dt);

    if (this.win && !this.particles.destroyed) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0.3;
        this.emitFirework(
          Math.random() * VW,
          Math.random() * VH * 0.6 + 100,
        );
      }
    } else if (!this.win && !this.particles.destroyed) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0.25;
        this.emitAsh();
      }
    }
  }

  private buildUi(): void {
    const run = this.game.run!;
    const portrait = new Sprite(characterPortrait(run.characterId));
    portrait.anchor.set(0.5); portrait.scale.set(3); portrait.position.set(VW / 2, 115); this.addChild(portrait);
    const characterName = new Text({ text: CHARACTERS[run.characterId].name, style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 } });
    characterName.anchor.set(0.5); characterName.position.set(VW / 2, 180); this.addChild(characterName);

    if (this.win) {
      sfx('win');
      // 金色背景
      const bg = new Graphics()
        .rect(0, 0, VW, VH).fill({ color: PAL.gold1, alpha: 0.15 })
        .rect(0, VH / 2 - 80, VW, 160).fill({ color: PAL.gold2, alpha: 0.25 });
      this.addChild(bg);

      // 横幅
      const banner = new Text({
        text: '征服尖塔！',
        style: {
          fontSize: 64, fontFamily: 'sans-serif', fontWeight: 'bold',
          fill: PAL.gold3, stroke: { color: PAL.gold1, width: 6 }, letterSpacing: 12,
        },
      });
      banner.anchor.set(0.5);
      banner.position.set(VW / 2, VH / 2 - 80);
      this.addChild(banner);

      // 统计面板
      const panel = new Sprite(pixelPanel(400, 280));
      panel.anchor.set(0.5);
      panel.position.set(VW / 2, VH / 2 + 80);
      this.addChild(panel);

      const stats = [
        { label: '最终层数', value: `${run.floor}` },
        { label: '剩余生命', value: `${run.hp}/${run.maxHp}` },
        { label: '金币', value: `${run.gold}` },
        { label: '卡组数量', value: `${run.deck.length} 张` },
        { label: '遗物数量', value: `${run.relics.length} 个` },
      ];

      stats.forEach((s, i) => {
        const label = new Text({
          text: s.label,
          style: { fontSize: 20, fontFamily: 'sans-serif', fill: PAL.silver },
        });
        label.position.set(VW / 2 - 150, VH / 2 + 20 + i * 40);
        const value = new Text({
          text: s.value,
          style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 },
        });
        value.position.set(VW / 2 + 60, VH / 2 + 20 + i * 40);
        this.addChild(label, value);
      });

      // 返回按钮
      const btn = this.makeButton(VW / 2, VH / 2 + 240, '返回主菜单', () => {
        RunState.clearSave();
        this.game.goto('menu');
      });
      this.addChild(btn);

      // 初始撒花
      for (let i = 0; i < 8; i++) {
        this.emitFirework(
          Math.random() * VW,
          Math.random() * VH * 0.4 + 100,
        );
      }
    } else {
      sfx('lose');
      // 暗红背景
      const bg = new Graphics()
        .rect(0, 0, VW, VH).fill({ color: 0x1a0808, alpha: 1 })
        .rect(0, VH / 2 - 80, VW, 120).fill({ color: PAL.red1, alpha: 0.3 });
      this.addChild(bg);

      const banner = new Text({
        text: '旅途终结',
        style: {
          fontSize: 56, fontFamily: 'sans-serif', fontWeight: 'bold',
          fill: PAL.red2, stroke: { color: PAL.shadow, width: 5 }, letterSpacing: 10,
        },
      });
      banner.anchor.set(0.5);
      banner.position.set(VW / 2, VH / 2 - 60);
      this.addChild(banner);

      const sub = new Text({
        text: `你到达了第 ${run.floor} 层`,
        style: { fontSize: 22, fontFamily: 'sans-serif', fill: PAL.gray3 },
      });
      sub.anchor.set(0.5);
      sub.position.set(VW / 2, VH / 2 + 40);
      this.addChild(sub);

      // 返回按钮
      const btn = this.makeButton(VW / 2, VH / 2 + 120, '返回主菜单', () => {
        RunState.clearSave();
        this.game.goto('menu');
      });
      this.addChild(btn);

      // 初始灰烬
      for (let i = 0; i < 15; i++) {
        this.emitAsh();
      }
    }
  }

  private emitFirework(x: number, y: number): void {
    this.particles.emit({
      x, y,
      count: 15,
      colors: [PAL.gold3, PAL.gold2, PAL.yellow1, PAL.orange2, PAL.red2, PAL.white],
      speed: [60, 220],
      life: [0.6, 1.4],
      size: [2, 6],
      gravity: 60,
      spread: [0, Math.PI * 2],
    });
  }

  private emitAsh(): void {
    this.particles.emit({
      x: Math.random() * VW,
      y: -20,
      count: 2,
      colors: [PAL.gray2, PAL.gray3, PAL.stone2, PAL.shadow],
      speed: [10, 40],
      life: [2, 5],
      size: [2, 4],
      gravity: 20,
      spread: [Math.PI * 0.3, Math.PI * 0.7],
    });
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(180, 50));
    bg.anchor.set(0.5);
    const text = new Text({
      text: label,
      style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    text.anchor.set(0.5);
    ctr.addChild(bg, text);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.on('pointertap', onClick);
    return ctr;
  }
}
