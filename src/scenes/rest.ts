import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { pixelButton, pixelPanel, heroPortrait, cardFrame, ILLUS_WINDOW, NAME_BAR, DESC_AREA, COST_GEM, FRAME_W, FRAME_H } from '../art/uiArt';
import { ParticleSystem } from '../engine/particles';
import { sfx } from '../engine/audio';
import { cardIllustration } from '../art/cardArt';
import { CARDS } from '../data/cards';
import type { CardDef, CardInstance } from '../core/types';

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
    const floor = new Graphics().rect(0, 560, VW, VH - 560).fill({ color: PAL.stone1, alpha: 0.6 });
    this.addChild(floor);

    // 篝火粒子
    this.particles = new ParticleSystem();
    this.addChild(this.particles);

    // 主角剪影受火光
    const hs = heroPortrait();
    this.heroSpr = new Sprite(hs);
    this.heroSpr.anchor.set(0.5, 1);
    this.heroSpr.scale.set(5.5);
    this.heroSpr.position.set(VW / 2, 470);
    this.heroSpr.tint = 0xffcc88; // 暖光
    this.addChild(this.heroSpr);

    // 面板
    const panel = new Sprite(pixelPanel(680, 330));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, 690);
    this.addChild(panel);

    // 标题
    const title = new Text({
      text: '篝火营地',
      style: { fontSize: 30, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, 555);
    this.addChild(title);

    // HP/N 信息
    const healAmount = Math.floor(run.maxHp * 0.3) + (run.relics.includes('campfireKit') ? 10 : 0);
    const hpInfo = new Text({
      text: `HP: ${run.hp}/${run.maxHp}`,
      style: { fontSize: 20, fontFamily: 'sans-serif', fill: PAL.red2 },
    });
    hpInfo.anchor.set(0.5);
    hpInfo.position.set(VW / 2, 610);
    this.addChild(hpInfo);

    // 休息按钮
    const restBtn = this.makeButton(VW / 2 - 150, 710, '休息', `回复 ${healAmount} HP`, () => {
      run.heal(healAmount);
      run.save();
      sfx('heal');
      this.game.goto('map');
    });
    this.addChild(restBtn);

    // 升级按钮
    const upgBtn = this.makeButton(VW / 2 + 150, 710, '锻造', '升级一张卡牌', () => {
      if (run.deck.length === 0 || run.deck.every(card => card.upgraded)) return;
      this.showUpgradeOverlay();
    });
    const canForge = run.deck.some(card => !card.upgraded);
    upgBtn.alpha = canForge ? 1 : 0.4;
    upgBtn.eventMode = canForge ? 'static' : 'none';
    this.addChild(upgBtn);

    // 篝火木柴底座
    const sticks = new Graphics();
    const baseY = 470;
    for (let i = -3; i <= 3; i++) {
      sticks.moveTo(VW / 2 + i * 16, baseY + 30)
            .lineTo(VW / 2, baseY - 10)
            .stroke({ width: 3, color: PAL.bronze });
    }
    this.addChild(sticks);
  }

  private showUpgradeOverlay(): void {
    const run = this.game.run!;
    if (run.deck.length === 0) return;

    const overlay = new Container();
    const dim = new Sprite(Texture.WHITE);
    dim.tint = PAL.bgDark;
    dim.alpha = 0.98;
    dim.width = VW;
    dim.height = VH;
    dim.eventMode = 'static';
    overlay.addChild(dim);

    const panel = new Sprite(pixelPanel(1300, 780));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    overlay.addChild(panel);

    const title = new Text({ text: '锻造台', style: { fontSize: 34, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } } });
    title.anchor.set(0.5); title.position.set(VW / 2, 95); overlay.addChild(title);
    const hint = new Text({ text: '悬停查看强化效果，选中后点击“确认锻造”', style: { fontSize: 17, fontFamily: 'sans-serif', fill: PAL.silver } });
    hint.anchor.set(0.5); hint.position.set(VW / 2, 138); overlay.addChild(hint);
    const bagLabel = new Text({ text: '背包卡牌', style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white } });
    bagLabel.position.set(205, 165); overlay.addChild(bagLabel);
    overlay.addChild(new Graphics().moveTo(955, 165).lineTo(955, 720).stroke({ width: 2, color: PAL.stone2 }));
    const previewTitle = new Text({ text: '强化预览', style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.green3 } });
    previewTitle.anchor.set(0.5); previewTitle.position.set(1190, 175); overlay.addChild(previewTitle);

    const grid = new Container(); overlay.addChild(grid);
    const previewHolder = new Container(); previewHolder.position.set(1190, 405); overlay.addChild(previewHolder);
    const selectedText = new Text({ text: '未选择卡牌', style: { fontSize: 18, fontFamily: 'sans-serif', fill: PAL.gray3 } });
    selectedText.anchor.set(0.5); selectedText.position.set(1190, 570); overlay.addChild(selectedText);

    let selected: CardInstance | null = null;
    let page = 0;
    const pageSize = 15;
    const columns = 5;
    const pageCount = Math.max(1, Math.ceil(run.deck.length / pageSize));
    const highlights: Array<{ uid: number; outline: Graphics }> = [];

    const renderPreview = (card: CardInstance | null): void => {
      previewHolder.removeChildren().forEach(child => child.destroy({ children: true }));
      if (!card) {
        const empty = new Text({ text: '将鼠标移到卡牌上\n查看强化后的效果', style: { fontSize: 18, fontFamily: 'sans-serif', fill: PAL.gray3, align: 'center', lineHeight: 26 } });
        empty.anchor.set(0.5); previewHolder.addChild(empty); return;
      }
      previewHolder.addChild(this.buildForgeCard(card, true, 1.35));
    };

    const confirmBtn = this.makeSimpleButton(1190, 640, '确认锻造', () => {
      if (!selected || selected.upgraded) return;
      run.upgradeCard(selected.uid); run.save(); sfx('upgrade'); this.game.goto('map');
    });
    confirmBtn.alpha = 0.4; confirmBtn.eventMode = 'none'; overlay.addChild(confirmBtn);

    const updateSelection = (card: CardInstance): void => {
      if (card.upgraded) return;
      selected = card;
      for (const entry of highlights) entry.outline.visible = entry.uid === card.uid;
      selectedText.text = `已选择：${CARDS[card.defId]?.name ?? card.defId}`;
      selectedText.style.fill = PAL.green3;
      confirmBtn.alpha = 1; confirmBtn.eventMode = 'static'; confirmBtn.cursor = 'pointer'; renderPreview(card);
    };

    const pageText = new Text({ text: '', style: { fontSize: 16, fontFamily: 'sans-serif', fill: PAL.silver } });
    pageText.anchor.set(0.5); pageText.position.set(580, 765); overlay.addChild(pageText);
    const renderPage = (): void => {
      grid.removeChildren().forEach(child => child.destroy({ children: true })); highlights.length = 0;
      const cards = run.deck.slice(page * pageSize, (page + 1) * pageSize);
      cards.forEach((card, index) => {
        const col = index % columns; const row = Math.floor(index / columns);
        const cardView = this.buildForgeCard(card, false, 0.62);
        cardView.position.set(265 + col * 140, 250 + row * 170);
        const outline = new Graphics().rect(-FRAME_W / 2 - 3, -FRAME_H / 2 - 3, FRAME_W + 6, FRAME_H + 6).stroke({ width: 3, color: PAL.green3 });
        outline.visible = selected?.uid === card.uid; cardView.addChildAt(outline, 0); highlights.push({ uid: card.uid, outline });
        if (card.upgraded) {
          const done = new Text({ text: '已强化', style: { fontSize: 11, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.green3, stroke: { color: PAL.black, width: 2 } } });
          done.anchor.set(0.5); done.position.set(0, -FRAME_H / 2 - 12); cardView.addChild(done); cardView.alpha = 0.65;
        } else { cardView.cursor = 'pointer'; cardView.on('pointertap', () => updateSelection(card)); }
        cardView.eventMode = 'static';
        cardView.on('pointerover', () => renderPreview(card));
        cardView.on('pointerout', () => renderPreview(selected));
        grid.addChild(cardView);
      });
      pageText.text = pageCount > 1 ? `${page + 1} / ${pageCount}` : '';
    };

    if (pageCount > 1) {
      const prev = this.makeSimpleButton(450, 765, '上一页', () => { if (page <= 0) return; page--; renderPage(); });
      const next = this.makeSimpleButton(710, 765, '下一页', () => { if (page >= pageCount - 1) return; page++; renderPage(); });
      overlay.addChild(prev, next);
    }
    const close = (): void => { if (overlay.parent === this) this.removeChild(overlay); if (!overlay.destroyed) overlay.destroy({ children: true }); };
    overlay.addChild(this.makeSimpleButton(1190, 755, '返回营地', close));
    renderPreview(null); renderPage(); this.addChild(overlay);
  }

  private buildForgeCard(card: CardInstance, forceUpgraded: boolean, scale: number): Container {
    const ctr = new Container(); ctr.scale.set(scale);
    const def: CardDef | undefined = CARDS[card.defId]; if (!def) return ctr;
    const upgraded = forceUpgraded || card.upgraded;
    const frame = new Sprite(cardFrame(def.rarity, def.type)); frame.anchor.set(0.5); ctr.addChild(frame);
    const illus = new Sprite(cardIllustration(def.id)); illus.anchor.set(0.5); illus.position.set(0, ILLUS_WINDOW.y + ILLUS_WINDOW.h / 2 - FRAME_H / 2); illus.scale.set(ILLUS_WINDOW.w / illus.texture.width); if (forceUpgraded && !card.upgraded) illus.tint = 0xccffcc; ctr.addChild(illus);
    const name = new Text({ text: def.name + (upgraded ? '+' : ''), style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: upgraded ? PAL.green3 : PAL.white } });
    name.anchor.set(0.5); name.position.set(0, NAME_BAR.y + NAME_BAR.h / 2 - FRAME_H / 2); ctr.addChild(name);
    const cost = upgraded && def.upCost !== undefined ? def.upCost : def.cost;
    const costText = new Text({ text: String(cost), style: { fontSize: 16, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } } });
    costText.anchor.set(0.5); costText.position.set(COST_GEM.cx - FRAME_W / 2, COST_GEM.cy - FRAME_H / 2); ctr.addChild(costText);
    const valueIndex = upgraded ? 1 : 0;
    const description = def.desc.replace(/\{(\w+)\}/g, (_match, key: string) => String(def.v[key]?.[valueIndex] ?? '?'));
    const desc = new Text({ text: description, style: { fontSize: 10, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, breakWords: true, wordWrapWidth: DESC_AREA.w - 6, lineHeight: 12, align: 'center' } });
    desc.anchor.set(0.5); desc.position.set(0, DESC_AREA.y + DESC_AREA.h / 2 - FRAME_H / 2); ctr.addChild(desc);
    return ctr;
  }

  private makeSimpleButton(x: number, y: number, label: string, onClick: () => void): Container {
    const ctr = new Container(); ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(150, 44)); bg.anchor.set(0.5);
    const text = new Text({ text: label, style: { fontSize: 19, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } } }); text.anchor.set(0.5);
    ctr.addChild(bg, text); ctr.eventMode = 'static'; ctr.cursor = 'pointer'; ctr.on('pointertap', onClick); return ctr;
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
      const baseY = 430;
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
