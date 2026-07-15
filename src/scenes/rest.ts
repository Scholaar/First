import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { pixelButton, pixelPanel, heroPortrait } from '../art/uiArt';
import { ParticleSystem } from '../engine/particles';
import { sfx } from '../engine/audio';
import { tweenAsync } from '../engine/tween';
import { CardPickOverlay } from './cardPickOverlay';

// 篝火场景：休息回血 或 升级一张卡
export class RestScene extends Scene {
  private t = 0;
  private particles!: ParticleSystem;
  private heroSpr!: Sprite;
  private timer = 0;

  constructor(game: Game) { super(game); }

  onEnter(): void {
    const run = this.game.run;
    if (!run) { this.game.goto('menu'); return; }

    // 暗背景
    const bg = new Graphics().rect(0, 0, VW, VH).fill({ color: 0x0a0712, alpha: 1 });
    this.addChild(bg);

    // 石头地面
    const floor = new Graphics().rect(0, VH * 0.72, VW, VH * 0.28).fill({ color: PAL.stone1, alpha: 0.6 });
    this.addChild(floor);

    // 篝火粒子
    this.particles = new ParticleSystem();
    this.addChild(this.particles);

    // 主角剪影受火光
    const hs = heroPortrait();
    this.heroSpr = new Sprite(hs);
    this.heroSpr.anchor.set(0.5, 1);
    this.heroSpr.scale.set(7);
    this.heroSpr.position.set(VW / 2, VH * 0.68);
    this.heroSpr.tint = 0xffcc88; // 暖光
    this.addChild(this.heroSpr);

    // 面板
    const panel = new Sprite(pixelPanel(500, 300));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH * 0.85);
    this.addChild(panel);

    // 标题
    const title = new Text({
      text: '篝火营地',
      style: { fontSize: 30, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH * 0.70);
    this.addChild(title);

    // HP/N 信息
    const healAmount = Math.floor(run.maxHp * 0.3) + (run.relics.includes('campfireKit') ? 10 : 0);
    const hpInfo = new Text({
      text: `HP: ${run.hp}/${run.maxHp}`,
      style: { fontSize: 20, fontFamily: 'sans-serif', fill: PAL.red2 },
    });
    hpInfo.anchor.set(0.5);
    hpInfo.position.set(VW / 2, VH * 0.754);
    this.addChild(hpInfo);

    // 休息按钮
    const restBtn = this.makeButton(VW / 2 - 100, VH * 0.85 - 30, '休息', `回复 ${healAmount} HP`, () => {
      run.heal(healAmount);
      run.save();
      sfx('heal');
      this.game.goto('map');
    });
    this.addChild(restBtn);

    // 升级按钮
    const upgBtn = this.makeButton(VW / 2 + 100, VH * 0.85 - 30, '锻造', '升级一张卡牌', () => {
      if (run.deck.length === 0) return;
      this.showUpgradeOverlay();
    });
    this.addChild(upgBtn);

    // 篝火木柴底座
    const sticks = new Graphics();
    const baseY = VH * 0.68 + 20;
    for (let i = -3; i <= 3; i++) {
      sticks.moveTo(VW / 2 + i * 16, baseY + 30)
            .lineTo(VW / 2, baseY - 10)
            .stroke({ width: 3, color: PAL.bronze });
    }
    this.addChild(sticks);
  }

  private showUpgradeOverlay(): void {
    const run = this.game.run!;
    // 只显示可升级的卡（未升级的）
    const upgradeable = run.deck.filter(c => !c.upgraded);
    if (upgradeable.length === 0) return;

    const overlay = new CardPickOverlay({
      cards: upgradeable.length > 0 ? upgradeable : run.deck,
      mode: 'upgrade',
      title: '选择一张卡牌升级',
      confirmLabel: '升级',
    });

    this.addChild(overlay);
    overlay.promise.then((selected) => {
      if (selected && 'uid' in selected && typeof selected.uid === 'number') {
        run.upgradeCard(selected.uid);
        run.save();
        sfx('upgrade');
      }
      this.removeChild(overlay);
      overlay.destroy({ children: true });
      this.game.goto('map');
    });
  }

  private makeButton(x: number, y: number, label: string, sub: string, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(140, 90));
    bg.anchor.set(0.5);
    const mainText = new Text({
      text: label,
      style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    mainText.anchor.set(0.5);
    mainText.position.set(0, -14);
    const subText = new Text({
      text: sub,
      style: { fontSize: 13, fontFamily: 'sans-serif', fill: PAL.silver },
    });
    subText.anchor.set(0.5);
    subText.position.set(0, 16);
    ctr.addChild(bg, mainText, subText);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.on('pointertap', onClick);
    return ctr;
  }

  override update(dt: number): void {
    this.t += dt;
    this.particles.update(dt);

    // 火焰粒子持续发射
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.06;
      const baseX = VW / 2;
      const baseY = VH * 0.68 - 40;
      this.particles.emit({
        x: baseX + (Math.random() * 20 - 10),
        y: baseY + (Math.random() * 10),
        count: 2,
        colors: [PAL.orange1, PAL.orange2, PAL.yellow1, PAL.red2],
        speed: [30, 90],
        life: [0.3, 0.8],
        size: [2, 6],
        gravity: -80,
        spread: [-Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3],
      });
      // 底部余烬
      this.particles.emit({
        x: baseX + (Math.random() * 30 - 15),
        y: baseY + 30,
        count: 1,
        colors: [PAL.orange1, PAL.red2],
        speed: [5, 20],
        life: [0.3, 0.6],
        size: [1, 2],
        gravity: -20,
      });
    }

    // 主角呼吸火光
    if (this.heroSpr && !this.heroSpr.destroyed) {
      this.heroSpr.skew.x = Math.sin(this.t * 2) * 0.02;
      const warm = 0.5 + Math.sin(this.t * 3) * 0.15;
      const r = Math.round(0xff * warm);
      const g = Math.round(0xcc * warm);
      const b = Math.round(0x88 * warm * 0.7);
      this.heroSpr.tint = (r << 16) | (g << 8) | b;
    }
  }
}
