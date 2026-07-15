import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { heroSprites } from '../art/sprites';
import { pixelButton } from '../art/uiArt';
import { ParticleSystem } from '../engine/particles';
import { sfx, setMuted, isMuted } from '../engine/audio';
import { RunState } from '../core/run';

/** 主菜单场景：标题闪耀、主角呼吸、浮尘粒子、按钮。 */
export class MenuScene extends Scene {
  private t = 0;
  private dust = new ParticleSystem();
  private heroSprite!: Sprite;
  private shimmerBar!: Graphics;
  private muteText!: Text;

  onEnter(): void {
    // 暗底
    this.addChild(new Graphics().rect(0, 0, VW, VH).fill(PAL.bgDark));
    this.addChild(this.dust);

    // ====== 标题 "像素尖塔" 金色大字 + 扫光 ======
    const title = new Text({
      text: '像素尖塔',
      style: {
        fontSize: 96,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: PAL.gold3,
        stroke: { color: PAL.black, width: 6 },
      },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, 140);
    this.addChild(title);

    // 扫光条（半透明白色竖条，在标题上方扫过）
    this.shimmerBar = new Graphics();
    this.shimmerBar.rect(-30, -70, 60, 140).fill({ color: PAL.white, alpha: 0.18 });
    this.shimmerBar.position.set(VW / 2 - 320, 140);
    this.addChild(this.shimmerBar);

    // ====== 主角立绘（呼吸浮动） ======
    const hs = heroSprites();
    this.heroSprite = new Sprite(hs.idle);
    this.heroSprite.anchor.set(0.5, 1);
    this.heroSprite.scale.set(5);
    this.heroSprite.position.set(VW / 2, 530);
    this.addChild(this.heroSprite);

    // 脚下椭圆阴影
    this.addChild(
      new Graphics()
        .ellipse(VW / 2, 532, 140, 16)
        .fill({ color: PAL.black, alpha: 0.45 }),
    );

    // ====== 按钮 ======
    this.makeBtn(VW / 2, 660, '新的征程', () => {
      sfx('click');
      this.game.run = RunState.newRun();
      this.game.run.save();
      this.game.goto('map');
    });

    const saved = RunState.load();
    if (saved) {
      this.makeBtn(VW / 2, 740, '继续冒险', () => {
        sfx('click');
        this.game.run = saved;
        this.game.goto('map');
      });
    }

    // ====== 静音切换 ======
    const muteCtr = new Container();
    const muteBg = new Sprite(pixelButton(60, 16));
    muteBg.scale.set(3);
    muteBg.anchor.set(0.5);
    this.muteText = new Text({
      text: isMuted() ? '静音: 关' : '静音: 开',
      style: {
        fontSize: 22,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: PAL.gold3,
        stroke: { color: PAL.black, width: 3 },
      },
    });
    this.muteText.anchor.set(0.5);
    muteCtr.addChild(muteBg, this.muteText);
    muteCtr.position.set(VW / 2, 820);
    muteCtr.eventMode = 'static';
    muteCtr.cursor = 'pointer';
    muteCtr.on('pointertap', () => {
      setMuted(!isMuted());
      this.muteText.text = isMuted() ? '静音: 关' : '静音: 开';
    });
    this.addChild(muteCtr);
  }

  /** 创建一个石质按钮容器，含常态/按下态纹理与文字 */
  private makeBtn(cx: number, cy: number, label: string, onClick: () => void): void {
    const ctr = new Container();
    const normal = new Sprite(pixelButton(80, 20));
    normal.scale.set(4);
    normal.anchor.set(0.5);
    const pressed = new Sprite(pixelButton(80, 20, true));
    pressed.scale.set(4);
    pressed.anchor.set(0.5);
    pressed.visible = false;

    const txt = new Text({
      text: label,
      style: {
        fontSize: 32,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: PAL.gold3,
        stroke: { color: PAL.black, width: 4 },
      },
    });
    txt.anchor.set(0.5);

    ctr.addChild(normal, pressed, txt);
    ctr.position.set(cx, cy);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';

    ctr.on('pointerdown', () => {
      normal.visible = false;
      pressed.visible = true;
    });
    const release = (): void => {
      normal.visible = true;
      pressed.visible = false;
    };
    ctr.on('pointerup', () => {
      release();
      onClick();
    });
    ctr.on('pointerupoutside', release);
    this.addChild(ctr);
  }

  override update(dt: number): void {
    this.t += dt;
    this.dust.update(dt);

    // 主角呼吸（上下浮动 + 微缩放）
    if (!this.heroSprite.destroyed) {
      this.heroSprite.y = 530 + Math.sin(this.t * 1.5) * 6;
      this.heroSprite.scale.x = 5 + Math.sin(this.t * 1.5) * 0.06;
      this.heroSprite.scale.y = 5 + Math.cos(this.t * 1.5) * 0.04;
    }

    // 扫光：2.0s 从标题左侧扫到右侧，周期 3.5s
    const phase = (this.t % 3.5) / 3.5;
    this.shimmerBar.x = VW / 2 - 280 + phase * 560;

    // 浮尘：持续少量发射
    this.dust.emit({
      x: Math.random() * VW,
      y: Math.random() * VH,
      count: 1,
      colors: [PAL.stone3, PAL.gray3, PAL.gold1],
      speed: [2, 10],
      life: [1.5, 4],
      size: [1, 3],
      gravity: -4,
    });
  }
}
