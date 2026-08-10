import { Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { cardFrame, pixelButton, pixelPanel, ILLUS_WINDOW, NAME_BAR, DESC_AREA, COST_GEM, FRAME_W, FRAME_H } from '../art/uiArt';
import { cardIllustration } from '../art/cardArt';
import { CARDS } from '../data/cards';
import type { CardInstance } from '../core/types';
import { tween, tweenAsync } from '../engine/tween';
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
  private upgradePreviews: Container[] = []; // upgrade mode: right-side upgraded card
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
    dim.tint = 0x000000;
    dim.alpha = 0.55;
    dim.width = VW;
    dim.height = VH;
    dim.eventMode = 'static';
    // 点击空白区域不关闭（需明确选择）
    this.addChild(dim);

    // Panel
    const cols = Math.min(opts.cards.length, 4);
    const rows = Math.ceil(opts.cards.length / cols);
    const cardW = (FRAME_W + 20) * CARD_BASE_SCALE;
    const cardH = (this.mode === 'upgrade' ? FRAME_H * 2 + 20 : FRAME_H) * CARD_BASE_SCALE;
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

      // upgrade mode: show upgraded version side by side
      if (this.mode === 'upgrade') {
        const uc = { uid: c.uid, defId: c.defId, upgraded: true };
        const ucv = this.buildCardView(uc, cx + cardW * 0.55, cy, true);
        ucv.alpha = 0.6;
        this.upgradePreviews.push(ucv);
        this.addChild(ucv);

        // Arrow between
        const arrow = new Text({
          text: '→',
          style: { fontSize: 28, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.green3, stroke: { color: PAL.black, width: 3 } },
        });
        arrow.anchor.set(0.5);
        arrow.position.set(cx + cardW * 0.3, cy);
        this.addChild(arrow);
      }
    });

    // Confirm button
    this.confirmBtn = this.makeButton(
      VW / 2 - 80, VH / 2 + panelH / 2 - 60,
      opts.confirmLabel ?? (this.mode === 'remove' ? '删除' : this.mode === 'upgrade' ? '升级' : '选择'),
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
    if (this.mode === 'upgrade' && !isPreview) {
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
