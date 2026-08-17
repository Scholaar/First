import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { pixelButton, pixelPanel } from '../art/uiArt';
import { EVENTS } from '../data/events';
import { RNG } from '../core/rng';
import { sfx } from '../engine/audio';
import { delay } from '../engine/tween';
import { eventIllustration } from '../art/eventArt';
import { CardPickOverlay } from './cardPickOverlay';
import type { EventDef, EventChoice } from '../core/types';
import { formatEventResult, snapshotEventRun } from '../ui/formatters';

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
  private rng!: RNG;

  constructor(game: Game) { super(game); }

  onEnter(): void {
    const run = this.game.run;
    if (!run) { this.game.goto('menu'); return; }

    this.rng = new RNG(run.seed * 13 + run.floor);
    // 已见过的事件不重复（临时字段）
    const seen = run.seenEvents ?? [];
    const pool = EVENTS.filter(e => !seen.includes(e.id));
    if (pool.length === 0) {
      // 全部见过，重置
      run.seenEvents = [];
      this.game.goto('map');
      return;
    }
    this.event = this.rng.pick(pool);
    // 标记已见
    if (!seen.includes(this.event.id)) {
      seen.push(this.event.id);
    run.seenEvents = seen;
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
    const illusSpr = new Sprite(eventIllustration(this.event.id));
    illusSpr.scale.set(3);
    illusSpr.anchor.set(0.5);
    illusSpr.position.set(VW / 2, VH / 2 - 95);
    // 加装饰边框
    const border = new Graphics();
    border.rect(illusSpr.x - 160 * 3 / 2 - 4, illusSpr.y - 90 * 3 / 2 - 4, 160 * 3 + 8, 90 * 3 + 8)
      .stroke({ width: 3, color: PAL.gold1 });
    this.addChild(border);
    this.addChild(illusSpr);

    // 描述（打字机效果）
    this.descText = new Text({
      text: '',
      style: { fontSize: 17, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, breakWords: true, wordWrapWidth: 620, lineHeight: 22 },
    });
    this.descText.position.set(VW / 2 - 320, VH / 2 + 60);
    this.descFull = this.event.desc;
    this.descIndex = 0;
    this.descTimer = 0;
    this.addChild(this.descText);

    // 结果文本
    this.resultText = new Text({
      text: '',
      style: { fontSize: 16, fontFamily: 'sans-serif', fill: PAL.gray3, wordWrap: true, breakWords: true, wordWrapWidth: 620, lineHeight: 20 },
    });
    this.resultText.position.set(VW / 2 - 320, VH / 2 + 140);
    this.resultText.visible = false;
    this.addChild(this.resultText);

    // 选项按钮
    this.buildChoices();
  }

  private buildChoices(): void {
    const startY = VH / 2 + 145;
    this.event.choices.forEach((choice, i) => {
      const enabled = choice.available?.(this.game.run!) ?? true;
      const btn = this.makeChoiceButton(VW / 2, startY + i * 45, choice, enabled, () => this.onChoice(choice));
      this.choiceCtrs.push(btn);
      this.addChild(btn);
    });
  }

  private async onChoice(choice: EventChoice): Promise<void> {
    if (this.choiceMade) return;
    const run = this.game.run!;
    if (choice.available && !choice.available(run)) return;

    this.choiceMade = true;
    sfx('click');

    // Hide all choice buttons
    for (const c of this.choiceCtrs) c.visible = false;

    const before = snapshotEventRun(run);
    const refreshResult = (): void => {
      this.resultText.text = formatEventResult(choice.result, before, snapshotEventRun(run));
      this.resultText.visible = true;
    };

    // Apply immediate event effects and show the actual reward/penalty.
    choice.apply(run, this.rng);
    refreshResult();
    run.save();

    if (choice.cardAction) {
      await new Promise<void>(r => delay(0.7, r));
      const cards = choice.cardAction === 'upgrade'
        ? run.deck.filter(card => !card.upgraded)
        : run.deck;
      if (cards.length > 0) {
        const isUpgrade = choice.cardAction === 'upgrade';
        const overlay = new CardPickOverlay({
          cards,
          mode: choice.cardAction,
          title: isUpgrade ? '选择要升级的卡牌' : '选择要移除的卡牌',
          confirmLabel: isUpgrade ? '确认升级' : '确认移除',
        });
        this.addChild(overlay);
        const selected = await overlay.promise;
        if (selected && 'uid' in selected && typeof selected.uid === 'number') {
          if (isUpgrade) {
            run.upgradeCard(selected.uid);
            sfx('upgrade');
          } else {
            run.removeCard(selected.uid);
            sfx('click');
          }
          refreshResult();
          run.save();
        }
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

  private makeChoiceButton(x: number, y: number, choice: EventChoice, enabled: boolean, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(560, 36));
    bg.anchor.set(0.5);
    const text = new Text({
      text: enabled ? choice.text : `${choice.text}（条件不足）`,
      style: { fontSize: 15, fontFamily: 'sans-serif', fill: enabled ? PAL.white : PAL.gray2, wordWrap: true, breakWords: true, wordWrapWidth: 520 },
    });
    text.anchor.set(0.5);
    ctr.addChild(bg, text);
    ctr.alpha = enabled ? 1 : 0.5;
    ctr.eventMode = enabled ? 'static' : 'none';
    ctr.cursor = enabled ? 'pointer' : 'default';
    if (enabled) ctr.on('pointertap', onClick);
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


}
