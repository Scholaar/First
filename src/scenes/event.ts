import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { pixelButton, pixelPanel } from '../art/uiArt';
import { EVENTS } from '../data/events';
import { RNG } from '../core/rng';
import { sfx } from '../engine/audio';
import { delay } from '../engine/tween';
import { PixelCanvas } from '../art/pixel';
import { CardPickOverlay } from './cardPickOverlay';
import type { EventDef, EventChoice } from '../core/types';

// 事件场景
export class EventScene extends Scene {
  private event!: EventDef;
  private choiceMade = false;
  private descText!: Text;
  private resultText!: Text;
  private descTimer = 0;
  private descIndex = 0;
  private descFull = '';
  private choiceCtrs: Container[] = [];

  constructor(game: Game) { super(game); }

  onEnter(): void {
    const run = this.game.run;
    if (!run) { this.game.goto('menu'); return; }

    const rng = new RNG(run.seed * 13 + run.floor);
    // 已见过的事件不重复（临时字段）
    const seen = ((run as unknown) as { seenEvents?: string[] }).seenEvents ?? [];
    const pool = EVENTS.filter(e => !seen.includes(e.id));
    if (pool.length === 0) {
      // 全部见过，重置
      (run as any).seenEvents = [];
      this.game.goto('map');
      return;
    }
    this.event = rng.pick(pool);
    // 标记已见
    if (!seen.includes(this.event.id)) {
      seen.push(this.event.id);
      ((run as unknown) as { seenEvents?: string[] }).seenEvents = seen;
    }

    this.buildUi();
  }

  private buildUi(): void {
    const bg = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.bgDark, alpha: 1 });
    this.addChild(bg);

    // Panel
    const panel = new Sprite(pixelPanel(700, 620));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    this.addChild(panel);

    // 标题
    const title = new Text({
      text: this.event.name,
      style: { fontSize: 28, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - 270);
    this.addChild(title);

    // 事件场景插图 160x90
    const sceneIllus = this.paintEventScene(this.event.id);
    const illusSpr = new Sprite(sceneIllus.texture());
    illusSpr.scale.set(3);
    illusSpr.anchor.set(0.5);
    illusSpr.position.set(VW / 2, VH / 2 - 170);
    // 加装饰边框
    const border = new Graphics();
    border.rect(illusSpr.x - 160 * 3 / 2 - 4, illusSpr.y - 90 * 3 / 2 - 4, 160 * 3 + 8, 90 * 3 + 8)
      .stroke({ width: 3, color: PAL.gold1 });
    this.addChild(border);
    this.addChild(illusSpr);

    // 描述（打字机效果）
    this.descText = new Text({
      text: '',
      style: { fontSize: 17, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, wordWrapWidth: 620, lineHeight: 22 },
    });
    this.descText.position.set(VW / 2 - 320, VH / 2 - 60);
    this.descFull = this.event.desc;
    this.descIndex = 0;
    this.descTimer = 0;
    this.addChild(this.descText);

    // 结果文本
    this.resultText = new Text({
      text: '',
      style: { fontSize: 16, fontFamily: 'sans-serif', fill: PAL.gray3, wordWrap: true, wordWrapWidth: 620, lineHeight: 20 },
    });
    this.resultText.position.set(VW / 2 - 320, VH / 2 + 140);
    this.resultText.visible = false;
    this.addChild(this.resultText);

    // 选项按钮
    this.buildChoices();
  }

  private buildChoices(): void {
    const startY = VH / 2 + 60;
    this.event.choices.forEach((choice, i) => {
      const btn = this.makeChoiceButton(VW / 2, startY + i * 45, choice, () => this.onChoice(choice, i));
      this.choiceCtrs.push(btn);
      this.addChild(btn);
    });
  }

  private async onChoice(choice: EventChoice, idx: number): Promise<void> {
    if (this.choiceMade) return;
    this.choiceMade = true;
    sfx('click');

    // Hide all choice buttons
    for (const c of this.choiceCtrs) c.visible = false;

    // Show result
    const finalResult = choice.result;
    this.resultText.text = finalResult;
    this.resultText.visible = true;

    // Apply
    const run = this.game.run!;
    const rng = new RNG(run.seed * 13 + run.floor);
    choice.apply(run, rng);
    run.save();

    // If 'upgrade' result: show upgrade overlay
    if (choice.result === 'upgrade') {
      await new Promise<void>(r => delay(1.0, r));
      const upgradeable = run.deck.filter(c => !c.upgraded);
      if (upgradeable.length > 0) {
        const overlay = new CardPickOverlay({
          cards: upgradeable.length > 0 ? upgradeable : run.deck,
          mode: 'upgrade',
          title: '选择一张卡牌升级',
          confirmLabel: '升级',
        });
        this.addChild(overlay);
        const selected = await overlay.promise;
        if (selected && 'uid' in selected && typeof selected.uid === 'number') {
          run.upgradeCard(selected.uid);
          run.save();
          sfx('upgrade');
        }
        overlay.destroy({ children: true });
      }
    }

    // Confirm button
    const confirmBtn = this.makeButton(VW / 2, VH / 2 + 250, '继续', () => {
      sfx('click');
      run.save();
      this.game.goto('map');
    });
    this.addChild(confirmBtn);
  }

  private makeChoiceButton(x: number, y: number, choice: EventChoice, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(560, 36));
    bg.anchor.set(0.5);
    const text = new Text({
      text: choice.text,
      style: { fontSize: 15, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, wordWrapWidth: 520 },
    });
    text.anchor.set(0.5);
    ctr.addChild(bg, text);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.on('pointertap', onClick);
    return ctr;
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(140, 44));
    bg.anchor.set(0.5);
    const text = new Text({
      text: label,
      style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    text.anchor.set(0.5);
    ctr.addChild(bg, text);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.on('pointertap', onClick);
    return ctr;
  }

  override update(dt: number): void {
    // 打字机效果
    if (this.descIndex < this.descFull.length) {
      this.descTimer -= dt;
      if (this.descTimer <= 0) {
        this.descTimer = 0.03;
        this.descIndex++;
        this.descText.text = this.descFull.slice(0, this.descIndex);
      }
    }
  }

  // 160x90 事件场景图
  private paintEventScene(id: string): PixelCanvas {
    const p = new PixelCanvas(160, 90);
    p.rect(0, 0, 160, 90, PAL.bgMid);

    if (id === 'cursedAltar') {
      // 诅咒祭坛：紫光祭坛
      p.draw([
        '.....PPPP.................',
        '....PPPPPP................',
        '...PPPPPPPP...............',
        '..PPPPPPPPPP..............',
        '..PPPwwwwPPP..............',
        '..PPPwkkwPPP..............',
        '..PPPwwwwPPP..............',
        '..PPPppppPPP..............',
        '.PPPpPPPPpPPP.............',
        '.PPppPPPPppPP.......BB....',
        '.PpppPPPPpppP.....BBBB...',
        'PPPPppPPppPPPP...BBBBB...',
        'PPPPppPPppPPPPP.BBBBBB...',
        'PPPPPPPPPppPPPPPBBBBB....',
        'PPPPPPPPPppPPPPPBBB......',
        '.PPPPPPPPPpPPP.PB.........',
        '..PPPPPPPPPPP............',
        '...PPPPPPPPP.............',
        '....PPPPPPP..............',
        '.....UUUUU...............',
        '.....UUUUU...............',
      ], { P: PAL.purple2, p: PAL.purple3, w: PAL.white, k: PAL.black, B: PAL.stone1, U: PAL.stone2 }, 60, 40);

      // 紫光晕
      for (let y = 30; y < 80; y++) {
        for (let x = 50; x < 110; x++) {
          const d = Math.hypot(x - 75, y - 52);
          if (d < 28 && d > 10 && (x + y) % 5 === 0) p.px(x, y, PAL.purple1);
        }
      }
    } else if (id === 'spring') {
      // 治愈之泉：水面 + 蓝光
      p.rect(0, 40, 160, 50, PAL.stone2);
      for (let y = 40; y < 70; y++) {
        for (let x = 0; x < 160; x++) {
          if (y < 48) {
            if ((x + y * 3) % 8 === 0) p.px(x, y, PAL.blue3);
          } else {
            const d = Math.abs(x - 80);
            if (d < 50) {
              const shade = d < 30 ? PAL.blue2 : PAL.blue1;
              if ((x * 7 + y * 13) % 5 === 0) p.px(x, y, shade);
            }
          }
        }
      }
      // 岩壁
      for (let y = 0; y < 40; y++) {
        for (let x = 0; x < 160; x++) {
          if ((x * 3 + y * 7) % 11 < 2) p.px(x, y, PAL.gray2);
        }
      }
      // 蓝色发光
      p.rect(60, 30, 40, 20, PAL.blue3);
      p.rect(65, 35, 30, 10, PAL.blue2);
      p.px(80, 40, PAL.white);
    } else if (id === 'forge') {
      // 铁匠铺：铁砧 + 火花
      p.draw([
        '.........GGGGGGGGGGG..................',
        '.........GgggggggggG..................',
        '.........GgggggggggG..................',
        '..........GGGGGGGGG...................',
        '..........SSSSSSSS....................',
        '..........SwwSSSSS....................',
        '..........SSSSSSSS....................',
        '...........SSSSSS.....................',
        '...........SSSSSS.....................',
        '..........UUUUUUUU....................',
        '..........UuuuuuuU....................',
        '..........UuuuuuuU....................',
        '..........UUUUUUUU....................',
        '.........UUUUUUUUUU...................',
        '........UUUUUUUUUUUU..................',
        '........UUUUUUUUUUUU..................',
        '.......UUUUUUUUUUUUU..................',
        '.......UUUUUUUUUUUUU..................',
        '.......UUUUUUUUUUUUU..................',
      ], {
        G: PAL.gray1, g: PAL.gray3, S: PAL.silver, w: PAL.white, U: PAL.stone2, u: PAL.stone1,
      }, 55, 55);

      // 火花
      p.px(70, 40, PAL.yellow1);
      p.px(85, 38, PAL.orange2);
      p.px(75, 50, PAL.red2);
      p.px(90, 45, PAL.orange1);
      p.px(65, 48, PAL.yellow1);
    } else if (id === 'ghost') {
      // 幽灵：半透明轮廓
      p.draw([
        '.......WWW................',
        '.....WWWWWWW..............',
        '.....WWkkkWW..............',
        '....WWkkkkkWW.............',
        '....WkkWWWkkW.............',
        '....WWWWWWWWW.............',
        '.....WWWWWWW..............',
        '......WWWWW...............',
        '......WWWWW...............',
        '......WW.WW...............',
        '......WW.WW...............',
        '......W...W...............',
        '......W...W...............',
        '......W...W...............',
        '......W...W...............',
      ], { W: PAL.gray3, k: PAL.black }, 70, 20);

      // 幽灵光晕
      for (let y = 15; y < 50; y++) {
        for (let x = 60; x < 100; x++) {
          if ((x + y) % 7 === 0 && Math.hypot(x - 80, y - 30) < 22) p.px(x, y, PAL.purple1);
        }
      }
    } else if (id === 'gamble') {
      // 赌桌：骰子 + 桌面
      p.rect(40, 50, 80, 20, PAL.bronze);
      p.rect(40, 50, 80, 3, PAL.gold1);
      p.rect(38, 48, 84, 4, PAL.stone2);
      // 骰子
      p.draw(['.BBBB.', 'BkkBkB', 'BkBkkB', 'BkkBkB', '.BBBB.'], { B: PAL.white, k: PAL.black }, 60, 35);
      p.draw(['.BBBB.', 'BkBBkB', 'BBkkBB', 'BkBBkB', '.BBBB.'], { B: PAL.white, k: PAL.black }, 80, 32);
      // 金币
      p.px(55, 42, PAL.gold2); p.px(95, 40, PAL.gold3);
      p.px(65, 55, PAL.gold1); p.px(90, 52, PAL.gold2);
    } else if (id === 'mimic') {
      // 宝箱怪：箱子带牙
      p.draw([
        '....BBBBBBBBBBBBBB....',
        '...BBBBBBBBBBBBBBBB...',
        '..BBGGGGGBBGGGGGGBB...',
        '.BBGGGGGBBBGGGGGGBB..',
        'BBBBBBBBBBBBBBBBBBBB.',
        'BBwwwwBBwwBBwwwwBBBB.',
        'BBwwwwBBwwBBwwwwBBBB.',
        'BBwwwwBBwwBBwwwwBBBB.',
        'BBBBBBBBBBBBBBBBBBBB.',
        '.BBBBBBBBBBBBBBBBBBB..',
        '..BBBBBBBBBBBBBBBB...',
      ], { B: PAL.gold1, G: PAL.gold2, w: PAL.white }, 40, 25);
      // 牙齿
      p.draw(['kWk.kWk.', 'WkW.WkW.'], { W: PAL.white, k: PAL.black }, 50, 28);
      p.draw(['kkk.kkk.', 'WkW.WkW.'], { W: PAL.white, k: PAL.black }, 90, 28);
      // 红光眼
      p.px(65, 22, PAL.red2);
      p.px(85, 22, PAL.red2);
    } else {
      // 默认：问号
      p.draw([
        '...GGGGGG...',
        '..GGggggGG..',
        '.GGggggggGG.',
        'GggG....GggG',
        'GgG.....GggG',
        '......GggG..',
        '.....GggG...',
        '....GggG....',
        '....GgG.....',
        '....GG......',
        '...........',
        '....gg.....',
        '....gg.....',
      ], { G: PAL.gold1, g: PAL.gold3 }, 70, 35);
    }

    p.outline(PAL.black);
    return p;
  }
}
