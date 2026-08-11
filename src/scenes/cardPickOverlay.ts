import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { cardFrame, pixelButton, pixelPanel, ILLUS_WINDOW, NAME_BAR, DESC_AREA, COST_GEM, FRAME_W, FRAME_H } from '../art/uiArt';
import { cardIllustration } from '../art/cardArt';
import { CARDS } from '../data/cards';
import type { CardInstance } from '../core/types';
import { tween } from '../engine/tween';
import { sfx } from '../engine/audio';

const CARD_BASE_SCALE = 1.2;
const CARD_SELECTED_SCALE = CARD_BASE_SCALE * 1.15;

// 公共选卡弹窗组件：用于奖励三选一、篝火升级、商店删卡、事件升级。
// mode: 'pick' = 单选并确认（返回所选 CardInstance）; 'upgrade' = 升级预览（显示升级前后对比）;
//        'remove' = 删卡模式（选中高亮红框）.
// 入参 cards 为待选/待操作列表；onConfirm 回调收到选中的卡；
// 调用方将弹窗挂到场景后，弹窗关闭时调用 close()（自 destroy）。
// 使用方式：await new Promise<CardInstance | null>((resolve) => { overlay = new CardPickOverlay(...); ... })

export type PickMode = 'pick' | 'upgrade' | 'remove';

export interface PickOpts {
  cards: (CardInstance | { uid: number; defId: string; upgraded: boolean })[];
  mode: PickMode;
  title: string;
  /** 可选：模式差异的按钮文案，默认根据 mode 推导 */
  confirmLabel?: string;
  /** 'pick' 模式可跳过（no selection→null）；其余模式必须有选择 */
  allowSkip?: boolean;
  skipLabel?: string;
}

export class CardPickOverlay extends Container {
  // Promise settled by this overlay
  resolve!: (value: CardInstance | { uid: number; defId: string; upgraded: boolean } | null) => void;
  promise: Promise<CardInstance | { uid: number; defId: string; upgraded: boolean } | null>;

  private cards: (CardInstance | { uid: number; defId: string; upgraded: boolean })[];
  private mode: PickMode;
  private selectedIdx = -1;
  private cardViews: Container[] = [];
  private confirmBtn!: Container;
  private skipBtn?: Container;

  constructor(opts: PickOpts) {
    super();
    this.cards = opts.cards;
    this.mode = opts.mode;

    this.promise = new Promise<CardInstance | { uid: number; defId: string; upgraded: boolean } | null>(resolve => {
      this.resolve = resolve;
    });

    // Dim background
    const dim = new Sprite(Texture.WHITE);
    dim.tint = this.mode === 'upgrade' ? PAL.bgDark : 0x000000;
    dim.alpha = this.mode === 'upgrade' ? 0.98 : 0.55;
    dim.width = VW;
    dim.height = VH;
    dim.eventMode = 'static';
    // 点击空白区域不关闭（需明确选择）
    this.addChild(dim);

    if (this.mode === 'upgrade') {
      this.buildUpgradePicker(opts);
      return;
    }

    // Panel
    const cols = Math.min(opts.cards.length, 4);
    const rows = Math.ceil(opts.cards.length / cols);
    const cardW = (FRAME_W + 20) * CARD_BASE_SCALE;
    const cardH = FRAME_H * CARD_BASE_SCALE;
    const panelW = Math.max(400, cols * cardW + 60);
    const panelH = 80 + rows * cardH + 100;
    const panel = new Sprite(pixelPanel(panelW, panelH));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    this.addChild(panel);

    // Title
    const title = new Text({
      text: opts.title,
      style: { fontSize: 26, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - panelH / 2 + 30);
    this.addChild(title);

    // Card grid
    const startX = VW / 2 - (cols * cardW) / 2 + cardW / 2;
    // startY is the card center; keep the full card below the title.
    const cardTop = VH / 2 - panelH / 2 + 70;
    const startY = cardTop + cardH / 2;
    opts.cards.forEach((c, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = startX + col * cardW;
      const cy = startY + row * cardH;
      const cv = this.buildCardView(c, cx, cy);
      cv.eventMode = 'static';
      cv.cursor = 'pointer';
      cv.on('pointertap', () => this.select(i));
      this.cardViews.push(cv);
      this.addChild(cv);


    });

    // Confirm button
    this.confirmBtn = this.makeButton(
      VW / 2 - 80, VH / 2 + panelH / 2 - 60,
      opts.confirmLabel ?? (this.mode === 'remove' ? '\u5220\u9664' : '\u9009\u62e9'),
      () => {
        if (this.selectedIdx < 0) return;
        sfx('click');
        const selected = this.cards[this.selectedIdx];
        this.resolve(selected);
        this.close();
      },
    );
    this.confirmBtn.alpha = 0.5; // 未选择时淡显
    this.addChild(this.confirmBtn);

    // Cancel button
    if (opts.allowSkip || this.mode === 'pick') {
      this.skipBtn = this.makeButton(
        VW / 2 + 100, VH / 2 + panelH / 2 - 60,
        opts.skipLabel ?? '取消',
        () => {
          sfx('click');
          this.resolve(null);
          this.close();
        },
      );
      this.addChild(this.skipBtn);
    }
  }

  private buildUpgradePicker(opts: PickOpts): void {
    const panel = new Sprite(pixelPanel(1300, 780));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    this.addChild(panel);

    const title = new Text({
      text: opts.title,
      style: { fontSize: 34, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, 95);
    this.addChild(title);

    const hint = new Text({
      text: '\u60ac\u505c\u67e5\u770b\u5f3a\u5316\u6548\u679c\uff0c\u9009\u4e2d\u540e\u70b9\u51fb\u201c\u786e\u8ba4\u953b\u9020\u201d',
      style: { fontSize: 17, fontFamily: 'sans-serif', fill: PAL.silver },
    });
    hint.anchor.set(0.5);
    hint.position.set(VW / 2, 138);
    this.addChild(hint);

    const bagLabel = new Text({
      text: '\u80cc\u5305\u5361\u724c',
      style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    bagLabel.position.set(205, 165);
    this.addChild(bagLabel);
    this.addChild(new Graphics().moveTo(955, 165).lineTo(955, 720).stroke({ width: 2, color: PAL.stone2 }));

    const previewTitle = new Text({
      text: '\u5f3a\u5316\u9884\u89c8',
      style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.green3 },
    });
    previewTitle.anchor.set(0.5);
    previewTitle.position.set(1190, 175);
    this.addChild(previewTitle);

    const grid = new Container();
    const previewHolder = new Container();
    previewHolder.position.set(1190, 405);
    const selectedText = new Text({
      text: '\u672a\u9009\u62e9\u5361\u724c',
      style: { fontSize: 18, fontFamily: 'sans-serif', fill: PAL.gray3 },
    });
    selectedText.anchor.set(0.5);
    selectedText.position.set(1190, 570);
    this.addChild(grid, previewHolder, selectedText);

    let page = 0;
    const pageSize = 15;
    const columns = 5;
    const pageCount = Math.max(1, Math.ceil(opts.cards.length / pageSize));
    const highlights: Array<{ uid: number; outline: Graphics }> = [];

    const renderPreview = (card: CardInstance | null): void => {
      previewHolder.removeChildren().forEach(child => child.destroy({ children: true }));
      if (!card) {
        const empty = new Text({
          text: '\u5c06\u9f20\u6807\u79fb\u5230\u5361\u724c\u4e0a\\n\u67e5\u770b\u5f3a\u5316\u540e\u7684\u6548\u679c',
          style: { fontSize: 18, fontFamily: 'sans-serif', fill: PAL.gray3, align: 'center', lineHeight: 26 },
        });
        empty.anchor.set(0.5);
        previewHolder.addChild(empty);
        return;
      }
      const preview = this.buildCardView({ uid: card.uid, defId: card.defId, upgraded: true }, 0, 0, true, false);
      preview.scale.set(1.35);
      previewHolder.addChild(preview);
    };

    this.confirmBtn = this.makeButton(1190, 640, opts.confirmLabel ?? '\u786e\u8ba4\u953b\u9020', () => {
      if (this.selectedIdx < 0) return;
      sfx('click');
      this.resolve(opts.cards[this.selectedIdx]);
      this.close();
    });
    this.confirmBtn.alpha = 0.4;
    this.confirmBtn.eventMode = 'none';
    this.addChild(this.confirmBtn);

    const updateSelection = (card: CardInstance | { uid: number; defId: string; upgraded: boolean }, index: number): void => {
      if (card.upgraded) return;
      this.selectedIdx = index;
      for (const entry of highlights) entry.outline.visible = entry.uid === card.uid;
      selectedText.text = `\u5df2\u9009\u62e9\uff1a${CARDS[card.defId]?.name ?? card.defId}`;
      selectedText.style.fill = PAL.green3;
      this.confirmBtn.alpha = 1;
      this.confirmBtn.eventMode = 'static';
      this.confirmBtn.cursor = 'pointer';
      renderPreview(card as CardInstance);
    };

    const pageText = new Text({ text: '', style: { fontSize: 16, fontFamily: 'sans-serif', fill: PAL.silver } });
    pageText.anchor.set(0.5);
    pageText.position.set(580, 765);
    this.addChild(pageText);

    const renderPage = (): void => {
      grid.removeChildren().forEach(child => child.destroy({ children: true }));
      highlights.length = 0;
      const cards = opts.cards.slice(page * pageSize, (page + 1) * pageSize);
      cards.forEach((card, index) => {
        const col = index % columns;
        const row = Math.floor(index / columns);
        const absoluteIndex = page * pageSize + index;
        const cardView = this.buildCardView(card, 265 + col * 140, 250 + row * 170, false, false);
        cardView.scale.set(0.62);
        const outline = new Graphics()
          .rect(-FRAME_W / 2 - 3, -FRAME_H / 2 - 3, FRAME_W + 6, FRAME_H + 6)
          .stroke({ width: 3, color: PAL.green3 });
        outline.visible = this.selectedIdx === absoluteIndex;
        cardView.addChildAt(outline, 0);
        highlights.push({ uid: card.uid, outline });
        if (card.upgraded) {
          const done = new Text({
            text: '\u5df2\u5f3a\u5316',
            style: { fontSize: 11, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.green3, stroke: { color: PAL.black, width: 2 } },
          });
          done.anchor.set(0.5);
          done.position.set(0, -FRAME_H / 2 - 12);
          cardView.addChild(done);
          cardView.alpha = 0.65;
        } else {
          cardView.cursor = 'pointer';
          cardView.on('pointertap', () => updateSelection(card, absoluteIndex));
        }
        cardView.eventMode = 'static';
        cardView.on('pointerover', () => renderPreview(card as CardInstance));
        cardView.on('pointerout', () => renderPreview(this.selectedIdx >= 0 ? opts.cards[this.selectedIdx] as CardInstance : null));
        grid.addChild(cardView);
      });
      pageText.text = pageCount > 1 ? `${page + 1} / ${pageCount}` : '';
    };

    if (pageCount > 1) {
      const prev = this.makeButton(450, 765, '\u4e0a\u4e00\u9875', () => { if (page > 0) { page--; renderPage(); } });
      const next = this.makeButton(710, 765, '\u4e0b\u4e00\u9875', () => { if (page < pageCount - 1) { page++; renderPage(); } });
      this.addChild(prev, next);
    }
    if (opts.allowSkip) {
      const skip = this.makeButton(1190, 755, opts.skipLabel ?? '\u8fd4\u56de', () => {
        sfx('click');
        this.resolve(null);
        this.close();
      });
      this.addChild(skip);
    }

    renderPreview(null);
    renderPage();
  }

  private select(idx: number): void {
    sfx('click');
    // Unhighlight previous
    if (this.selectedIdx >= 0 && this.selectedIdx < this.cardViews.length) {
      const prev = this.cardViews[this.selectedIdx];
      tween(prev.scale, { x: CARD_BASE_SCALE, y: CARD_BASE_SCALE }, 0.1);
      // remove scale highlights
      for (let i = 0; i < prev.children.length; i++) {
        const ch = prev.children[i] as Sprite;
        if (ch.tint === 0xdd4444) ch.tint = 0xffffff; // reset remove mode tint
      }
    }
    // Highlight new
    this.selectedIdx = idx;
    const cur = this.cardViews[idx];
    tween(cur.scale, { x: CARD_SELECTED_SCALE, y: CARD_SELECTED_SCALE }, 0.1, { ease: 'backOut' });
    if (this.mode === 'remove') {
      // Red tint for remove mode
      for (let i = 0; i < cur.children.length; i++) {
        const ch = cur.children[i] as Sprite;
        if (ch.tint === 0xffffff) ch.tint = 0xdd4444;
      }
    }
    // Enable confirm button
    this.confirmBtn.alpha = 1;
  }

  private buildCardView(
    c: { uid: number; defId: string; upgraded: boolean },
    x: number,
    y: number,
    isPreview = false,
    showUpgradeDiff = true,
  ): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    ctr.scale.set(CARD_BASE_SCALE);

    const def = CARDS[c.defId];
    if (!def) return ctr;

    const frame = new Sprite(cardFrame(def.rarity, def.type));
    frame.anchor.set(0.5);
    ctr.addChild(frame);

    // 插画
    const illus = new Sprite(cardIllustration(def.id));
    illus.anchor.set(0.5);
    illus.position.set(0, ILLUS_WINDOW.y + ILLUS_WINDOW.h / 2 - FRAME_H / 2);
    illus.scale.set((ILLUS_WINDOW.w / illus.texture.width) * (isPreview && c.upgraded ? 1.05 : 1));
    if (isPreview) illus.tint = 0xccffcc; // green tint for upgrade preview
    ctr.addChild(illus);

    // 名字
    const name = new Text({
      text: def.name + (c.upgraded ? '+' : ''),
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: c.upgraded ? PAL.green3 : PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, NAME_BAR.y + NAME_BAR.h / 2 - FRAME_H / 2);
    ctr.addChild(name);

    // 费用
    const cost = c.upgraded && def.upCost !== undefined ? def.upCost : def.cost;
    const costText = new Text({
      text: String(cost),
      style: { fontSize: 16, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    costText.anchor.set(0.5);
    costText.position.set(COST_GEM.cx - FRAME_W / 2, COST_GEM.cy - FRAME_H / 2);
    ctr.addChild(costText);

    // Show the card effect with values for the current upgrade state.
    const valueIndex = c.upgraded ? 1 : 0;
    const description = def.desc.replace(/\{(\w+)\}/g, (_match, key: string) => String(def.v[key]?.[valueIndex] ?? '?'));
    const descText = new Text({
      text: description,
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
    descText.anchor.set(0.5);
    descText.position.set(0, DESC_AREA.y + DESC_AREA.h / 2 - FRAME_H / 2);
    ctr.addChild(descText);

    // Move rarity into a compact badge at the top-right of the illustration.
    const rarityText = def.rarity === 'rare' ? '稀有'
      : def.rarity === 'uncommon' ? '罕见'
        : def.rarity === 'starter' ? '初始' : '普通';
    const rarityColor = def.rarity === 'rare' ? PAL.gold3
      : def.rarity === 'uncommon' ? PAL.silver
        : def.rarity === 'starter' ? PAL.gray3 : PAL.white;
    const rarityBadge = new Container();
    const rarityBg = new Graphics()
      .rect(-18, -7, 36, 14)
      .fill({ color: PAL.bgDark, alpha: 0.9 })
      .stroke({ width: 1, color: rarityColor });
    const rarityLabel = new Text({
      text: rarityText,
      style: { fontSize: 8, fontFamily: 'sans-serif', fontWeight: 'bold', fill: rarityColor },
    });
    rarityLabel.anchor.set(0.5);
    rarityBadge.addChild(rarityBg, rarityLabel);
    rarityBadge.position.set(FRAME_W / 2 - 27, ILLUS_WINDOW.y + 9 - FRAME_H / 2);
    ctr.addChild(rarityBadge);

    // 升级前后差异显示
    if (this.mode === 'upgrade' && !isPreview && showUpgradeDiff) {
      // Show key stat changes
      const changes: string[] = [];
      for (const [k, [base, up]] of Object.entries(def.v)) {
        if (base !== up) {
          changes.push(`${k}: ${base}→${up}`);
        }
      }
      if (changes.length > 0 || (def.upCost !== undefined && def.upCost !== def.cost)) {
        let costChange = '';
        if (def.upCost !== undefined && def.upCost !== def.cost) costChange = `费${def.cost}→${def.upCost}`;
        const diffText = new Text({
          text: [costChange, ...changes].filter(Boolean).join(' '),
          style: { fontSize: 10, fontFamily: 'sans-serif', fill: PAL.green3 },
        });
        diffText.anchor.set(0.5);
        diffText.position.set(0, FRAME_H / 2 + 14);
        ctr.addChild(diffText);
      }
    }

    return ctr;
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(140, 42));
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

  close(): void {
    this.destroy({ children: true });
  }
}
