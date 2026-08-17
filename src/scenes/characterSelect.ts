import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { characterSelectArt, cardFrame, ILLUS_WINDOW, NAME_BAR, DESC_AREA, COST_GEM, FRAME_W, FRAME_H } from '../art/uiArt';
import { cardIllustration } from '../art/cardArt';
import { CHARACTERS } from '../data/characters';
import { CARDS } from '../data/cards';
import { RELICS } from '../data/relics';
import type { CharacterId } from '../core/types';
import { RunState } from '../core/run';
import { applyDebugStats } from '../core/debug';
import { formatCardDescription } from '../ui/formatters';

const IDS: CharacterId[] = ['knight', 'assassin', 'mage'];

export class CharacterSelectScene extends Scene {
  private selected: CharacterId = 'knight';
  private cards = new Map<CharacterId, Container>();
  private detail = new Container();

  onEnter(): void {
    this.addChild(new Graphics().rect(0, 0, VW, VH).fill(PAL.bgDark));
    const title = new Text({ text: '选择登塔者', style: { fontSize: 56, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 } });
    title.anchor.set(0.5); title.position.set(VW / 2, 65); this.addChild(title);
    IDS.forEach((id, i) => this.buildCard(id, 330 + i * 470, 310));
    this.detail.position.set(VW / 2, 620); this.addChild(this.detail);
    this.addButton(180, 835, '返回主菜单', () => this.game.goto('menu'));
    this.addButton(VW - 180, 835, '开始征程', () => {
      this.game.run = RunState.newRun(this.selected);
      applyDebugStats(this.game.run);
      this.game.run.save();
      this.game.goto('map');
    });
    this.addButton(VW / 2, 835, '查看初始牌组', () => this.showDeck());
    this.refresh();
  }

  private buildCard(id: CharacterId, x: number, y: number): void {
    const def = CHARACTERS[id];
    const c = new Container(); c.position.set(x, y); c.eventMode = 'static'; c.cursor = 'pointer';
    const bg = new Graphics().roundRect(-180, -180, 360, 410, 14).fill(PAL.bgMid).stroke({ width: 4, color: PAL.stone2 });
    const art = new Sprite(characterSelectArt(id)); art.anchor.set(0.5); art.scale.set(2.1); art.position.set(0, 10);
    const name = new Text({ text: def.name, style: { fontSize: 32, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white } }); name.anchor.set(0.5); name.position.set(0, -145);
    const tags = new Text({ text: def.tags.join(' · '), style: { fontSize: 19, fontFamily: 'sans-serif', fill: PAL.gold2 } }); tags.anchor.set(0.5); tags.position.set(0, 200);
    c.addChild(bg, art, name, tags); c.on('pointertap', () => { this.selected = id; this.refresh(); });
    this.cards.set(id, c); this.addChild(c);
  }

  private refresh(): void {
    for (const [id, c] of this.cards) { const selected = id === this.selected; c.scale.set(selected ? 1.08 : 1); c.alpha = selected ? 1 : 0.72; }
    this.detail.removeChildren().forEach(c => c.destroy({ children: true }));
    const d = CHARACTERS[this.selected];
    const relic = RELICS[d.starterRelic];
    const relicName = relic?.name ?? d.starterRelic;
    const relicDesc = relic?.desc.replace(/^初始遗物：/, '') ?? '暂无效果说明';
    const text = new Text({
      text: `生命 ${d.maxHp}　复杂度 ${d.complexity}\n被动：${d.passive.name} — ${d.passive.desc}\n技能：${d.skill.name} — ${d.skill.desc}\n初始遗物：${relicName} — ${relicDesc}\n技力：战斗开始3/6，打出卡牌+1`,
      style: { fontSize: 21, fontFamily: 'sans-serif', fill: PAL.white, align: 'center', wordWrap: true, wordWrapWidth: 1200, lineHeight: 31 },
    });
    text.anchor.set(0.5); this.detail.addChild(text);
  }

  private showDeck(): void {
    const def = CHARACTERS[this.selected];
    const layer = new Container();
    layer.eventMode = 'static';
    layer.sortableChildren = true;

    const close = (): void => layer.destroy({ children: true });
    const dim = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.black, alpha: 0.82 });
    dim.eventMode = 'static';
    dim.zIndex = 0;
    dim.on('pointertap', close);

    const panel = new Graphics()
      .roundRect(80, 50, VW - 160, VH - 100, 16)
      .fill(PAL.bgMid)
      .stroke({ width: 4, color: PAL.gold2 });
    panel.eventMode = 'static';
    panel.zIndex = 1;
    panel.on('pointertap', ev => ev.stopPropagation());

    const title = new Text({
      text: `${def.name} 初始卡组（${def.starterDeck.length}张）`,
      style: { fontSize: 34, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, 92);
    title.zIndex = 3;

    const hint = new Text({
      text: '重复卡牌已合并，数量显示在卡牌下方 · 悬停可放大查看效果 · 点击面板外关闭',
      style: { fontSize: 17, fontFamily: 'sans-serif', fill: PAL.gray3 },
    });
    hint.anchor.set(0.5);
    hint.position.set(VW / 2, 132);
    hint.zIndex = 3;

    layer.addChild(dim, panel, title, hint);

    const counts = new Map<string, number>();
    for (const defId of def.starterDeck) counts.set(defId, (counts.get(defId) ?? 0) + 1);
    const entries = [...counts.entries()];
    const cols = Math.min(5, entries.length);
    const rows = Math.ceil(entries.length / Math.max(1, cols));
    const baseScale = rows === 1 ? 1.55 : 1.35;
    const gapX = rows === 1 ? 300 : 238;
    const rowY = rows === 1 ? [420] : [315, 610];
    entries.forEach(([defId, count], i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const cardsInRow = Math.min(cols, entries.length - row * cols);
      const x = VW / 2 + (col - (cardsInRow - 1) / 2) * gapX;
      layer.addChild(this.buildDeckCard(defId, count, x, rowY[row] ?? rowY[rowY.length - 1], i, baseScale));
    });

    const closeBtn = new Container();
    closeBtn.position.set(VW - 125, 92);
    closeBtn.eventMode = 'static';
    closeBtn.cursor = 'pointer';
    closeBtn.zIndex = 4;
    const closeBg = new Graphics().roundRect(-48, -22, 96, 44, 7).fill(PAL.stone2).stroke({ width: 2, color: PAL.gold2 });
    const closeText = new Text({ text: '关闭', style: { fontSize: 18, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white } });
    closeText.anchor.set(0.5);
    closeBtn.addChild(closeBg, closeText);
    closeBtn.on('pointertap', ev => { ev.stopPropagation(); close(); });
    layer.addChild(closeBtn);

    this.addChild(layer);
  }

  private buildDeckCard(defId: string, count: number, x: number, y: number, index: number, baseScale: number): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    ctr.scale.set(baseScale);
    ctr.zIndex = 2;
    ctr.eventMode = 'static';
    ctr.cursor = 'help';

    const def = CARDS[defId];
    if (!def) return ctr;

    const frame = new Sprite(cardFrame(def.rarity, def.type));
    frame.anchor.set(0.5);
    ctr.addChild(frame);

    const illus = new Sprite(cardIllustration(def.id));
    illus.anchor.set(0.5);
    illus.position.set(0, ILLUS_WINDOW.y + ILLUS_WINDOW.h / 2 - FRAME_H / 2);
    illus.scale.set(ILLUS_WINDOW.w / illus.texture.width);
    ctr.addChild(illus);

    const name = new Text({
      text: def.name,
      style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, NAME_BAR.y + NAME_BAR.h / 2 - FRAME_H / 2);
    ctr.addChild(name);

    const cost = new Text({
      text: String(def.cost),
      style: { fontSize: 15, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    cost.anchor.set(0.5);
    cost.position.set(COST_GEM.cx - FRAME_W / 2, COST_GEM.cy - FRAME_H / 2);
    ctr.addChild(cost);

    const card = { uid: -(index + 1), defId, upgraded: false };
    const desc = new Text({
      text: formatCardDescription(card, def),
      style: {
        fontSize: 10,
        fontFamily: 'sans-serif',
        fill: PAL.white,
        wordWrap: true,
        breakWords: true,
        wordWrapWidth: DESC_AREA.w - 6,
        lineHeight: 12,
        align: 'center',
      },
    });
    desc.anchor.set(0.5);
    desc.position.set(0, DESC_AREA.y + DESC_AREA.h / 2 - FRAME_H / 2);
    ctr.addChild(desc);

    if (count > 1) {
      const countBadge = new Container();
      const countBg = new Graphics()
        .roundRect(-25, -11, 50, 22, 6)
        .fill(PAL.bgDark)
        .stroke({ width: 2, color: PAL.gold2 });
      const countText = new Text({
        text: `×${count}`,
        style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 },
      });
      countText.anchor.set(0.5);
      countBadge.addChild(countBg, countText);
      countBadge.position.set(0, FRAME_H / 2 + 18);
      ctr.addChild(countBadge);
    }

    ctr.on('pointerover', () => {
      ctr.scale.set(baseScale + 0.2);
      ctr.y = y - 10;
      ctr.zIndex = 20;
    });
    ctr.on('pointerout', () => {
      ctr.scale.set(baseScale);
      ctr.position.set(x, y);
      ctr.zIndex = 2;
    });
    return ctr;
  }

  private addButton(x: number, y: number, label: string, action: () => void): void {
    const c = new Container(); c.position.set(x, y); c.eventMode = 'static'; c.cursor = 'pointer';
    const bg = new Graphics().roundRect(-145, -32, 290, 64, 8).fill(PAL.stone2).stroke({ width: 3, color: PAL.gold2 });
    const t = new Text({ text: label, style: { fontSize: 23, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white } }); t.anchor.set(0.5);
    c.addChild(bg, t); c.on('pointertap', action); this.addChild(c);
  }
}