import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { pixelButton, pixelPanel, relicIcon, potionIcon, cardFrame, ILLUS_WINDOW, NAME_BAR, DESC_AREA, FRAME_W, FRAME_H, COST_GEM } from '../art/uiArt';
import { cardIllustration } from '../art/cardArt';
import { CARDS, cardPool } from '../data/cards';
import { RELICS } from '../data/relics';
import { POTIONS } from '../data/potions';
import { RNG } from '../core/rng';
import { sfx } from '../engine/audio';
import { PixelCanvas } from '../art/pixel';
import { CardPickOverlay } from './cardPickOverlay';
import type { CardDef, PotionDef } from '../core/types';

// 商店场景：商人 + 5卡/2遗物/2药水/删卡服务
export class ShopScene extends Scene {
  private cardSlots: Array<{ id: string; price: number; sold: boolean }> = [];
  private relicSlots: Array<{ id: string; price: number; sold: boolean }> = [];
  private potionSlots: Array<{ id: string; price: number; sold: boolean }> = [];
  private removeServicePrice = 75;
  private discount = 1;
  private slotViews: Array<{ container: Container; slot: { price: number; sold: boolean } }> = [];
  private potionTooltip!: Container;
  private potionTooltipBg!: Graphics;
  private potionTooltipText!: Text;

  constructor(game: Game) { super(game); }

  onEnter(): void {
    const run = this.game.run;
    if (!run) { this.game.goto('menu'); return; }

    const rng = new RNG(run.seed * 7 + run.floor);
    this.discount = run.relics.includes('merchantSeal') ? 0.8 : 1;

    // Card prices: common 50, uncommon 75, rare 120
    const cardPrice = (id: string): number => {
      const r = CARDS[id]?.rarity;
      const base = r === 'rare' ? 120 : r === 'uncommon' ? 75 : 50;
      return Math.floor(base * this.discount);
    };
    const cardIds = cardPool(rng, 5);
    this.cardSlots = cardIds.map(id => ({ id, price: cardPrice(id), sold: false }));

    // Relics (2 random)
    const relicPool = Object.keys(RELICS).filter(id => !run.relics.includes(id) && RELICS[id].price > 0);
    const relicIds = rng.shuffle(relicPool).slice(0, 2);
    this.relicSlots = relicIds.map(id => ({
      id,
      price: Math.floor((RELICS[id]?.price ?? 100) * this.discount),
      sold: false,
    }));

    // Potions (2 random)
    const potionPool = Object.keys(POTIONS);
    const potionIds = rng.shuffle(potionPool).slice(0, 2);
    this.potionSlots = potionIds.map(id => ({
      id,
      price: Math.floor((POTIONS[id]?.price ?? 50) * this.discount),
      sold: false,
    }));

    this.removeServicePrice = Math.floor(75 * this.discount);

    this.buildUi();
  }

  private buildUi(): void {
    const run = this.game.run!;
    const gold = run.gold;
    this.slotViews = [];

    // Background
    const bg = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.bgMid, alpha: 1 });
    this.addChild(bg);

    // 顶部金币条
    const goldBar = new Sprite(pixelPanel(VW / 4 / 4 + 10, 8));
    goldBar.scale.set(4);
    goldBar.position.set(VW - 420, 10);
    this.goldText = new Text({
      text: `金币: ${gold}`,
      style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    this.goldText.position.set(VW - 390, 22);
    this.addChild(goldBar, this.goldText);

    // merchantSeal 激活图标
    if (this.discount < 1) {
      const seal = new Sprite(relicIcon('merchantSeal'));
      seal.scale.set(2.5);
      seal.position.set(VW - 100, 14);
      const sealLabel = new Text({
        text: '8折',
        style: { fontSize: 16, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.green3 },
      });
      sealLabel.position.set(VW - 55, 26);
      this.addChild(seal, sealLabel);
    }

    // 石龛商人像素画
    const merchant = this.paintMerchant();
    const mSpr = new Sprite(merchant.texture());
    mSpr.scale.set(3);
    mSpr.position.set(60, VH - 320);
    this.addChild(mSpr);

    // 柜台
    const counter = new Graphics();
    counter.rect(30, VH - 80, VW - 60, 40).fill(PAL.stone1);
    counter.rect(30, VH - 80, VW - 60, 3).fill(PAL.stone2);
    counter.rect(30, VH - 80, VW - 60, 1).fill(PAL.stone3);
    this.addChild(counter);

    // Panel
    const panelX = VW / 2 + 30;
    const panelY = VH / 2 - 10;
    const panelW = 720;
    const panelH = 660;
    const panelLeft = panelX - panelW / 2;
    const panel = new Sprite(pixelPanel(panelW, panelH));
    panel.anchor.set(0.5);
    panel.position.set(panelX, panelY);
    this.addChild(panel);

    // 标题
    const title = new Text({
      text: '石龛商店',
      style: { fontSize: 32, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(panelX, panelY - panelH / 2 + 35);
    this.addChild(title);

    // ---- 卡牌行 ----
    const cardStartY = panelY - panelH / 2 + 135;
    this.addChild(this.sectionLabel('卡牌', panelLeft + 30, cardStartY - 60));
    this.cardSlots.forEach((slot, i) => {
      const cx = panelX - 250 + i * 125;
      const cy = cardStartY;
      this.buildCardSlot(cx, cy, slot, gold, () => this.rebuildUi());
    });

    // ---- 遗物行 ----
    const relicStartY = cardStartY + 115;
    this.addChild(this.sectionLabel('遗物', panelLeft + 30, relicStartY - 30));
    this.relicSlots.forEach((slot, i) => {
      const cx = panelX - 150 + i * 300;
      const cy = relicStartY + 20;
      this.buildRelicSlot(cx, cy, slot, gold, () => this.refreshGold());
    });

    // ---- 药水行 ----
    const potionStartY = relicStartY + 155;
    this.addChild(this.sectionLabel('药水', panelLeft + 30, potionStartY - 30));
    this.potionSlots.forEach((slot, i) => {
      const cx = panelX - 150 + i * 300;
      const cy = potionStartY + 20;
      this.buildPotionSlot(cx, cy, slot, gold, () => this.refreshGold());
    });

    // ---- 删卡服务 ----
    const removeY = potionStartY + 125;
    this.addChild(this.sectionLabel('服务', panelLeft + 30, removeY - 30));
    const removeLabel = new Text({
      text: `删卡 ${this.removeServicePrice} 金`,
      style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: gold >= this.removeServicePrice ? PAL.red2 : PAL.gray3 },
    });
    removeLabel.anchor.set(0.5);
    removeLabel.position.set(panelX - 180, removeY + 20);
    this.addChild(removeLabel);
    this.removeBtn = this.makeButton(panelX + 120, removeY + 20, '删卡', () => {
      if (run.gold < this.removeServicePrice) return;
      this.showRemoveOverlay();
    });
    this.removeBtn.alpha = run.gold >= this.removeServicePrice ? 1 : 0.4;
    this.addChild(this.removeBtn);

    // ---- 离开 ----
    const leaveBtn = this.makeButton(panelX, panelY + panelH / 2 - 40, '离开商店', () => {
      sfx('click');
      run.save();
      this.game.goto('map');
    });
    this.addChild(leaveBtn);
    this.buildPotionTooltip();
  }

  private goldText!: Text;
  private removeBtn!: Container;
  private rebuildUi(): void {
    this.hidePotionTooltip();
    this.removeChildren().forEach(child => child.destroy({ children: true }));
    this.buildUi();
  }

  private refreshGold(): void {
    if (this.goldText) this.goldText.text = `金币: ${this.game.run!.gold}`;
    this.refreshSlots();
  }

  private refreshSlots(): void {
    const gold = this.game.run!.gold;
    for (const sv of this.slotViews) {
      if (sv.slot.sold) {
        sv.container.alpha = 0.5;
        sv.container.eventMode = 'none';
        continue;
      }
      const affordable = gold >= sv.slot.price;
      sv.container.alpha = affordable ? 1 : 0.5;
      sv.container.eventMode = 'static';
      sv.container.cursor = affordable ? 'pointer' : 'default';
    }
    if (this.removeBtn) {
      this.removeBtn.alpha = gold >= this.removeServicePrice ? 1 : 0.4;
    }
  }

  private sectionLabel(text: string, x: number, y: number): Text {
    const t = new Text({
      text,
      style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.silver },
    });
    t.position.set(x, y);
    return t;
  }

  private buildCardSlot(x: number, y: number, slot: { id: string; price: number; sold: boolean }, gold: number, onBuy: () => void): void {
    const def = CARDS[slot.id];
    if (!def) return;
    const ctr = new Container();
    ctr.position.set(x, y);
    const s = 0.65;
    ctr.scale.set(s);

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
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, NAME_BAR.y + NAME_BAR.h / 2 - FRAME_H / 2);
    ctr.addChild(name);

    const costText = new Text({
      text: String(def.cost),
      style: { fontSize: 16, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    costText.anchor.set(0.5);
    costText.position.set(COST_GEM.cx - FRAME_W / 2, COST_GEM.cy - FRAME_H / 2);
    ctr.addChild(costText);

    // Price tag
    const priceLabel = new Text({
      text: `${slot.price}金`,
      style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: gold >= slot.price && !slot.sold ? PAL.gold3 : PAL.gray3 },
    });
    priceLabel.anchor.set(0.5);
    priceLabel.position.set(0, FRAME_H / 2 + 10);
    ctr.addChild(priceLabel);

    if (slot.sold) {
      const sold = new Text({
        text: '售罄',
        style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gray3 },
      });
      sold.anchor.set(0.5);
      sold.position.set(0, -FRAME_H / 2 - 10);
      ctr.addChild(sold);
      ctr.alpha = 0.5;
    } else {
      ctr.eventMode = 'static';
      ctr.cursor = 'pointer';
      ctr.on('pointertap', () => this.showCardPreview(slot, onBuy));
      if (gold < slot.price) ctr.alpha = 0.5;
    }

    this.slotViews.push({ container: ctr, slot });
    this.addChild(ctr);
  }

  private showCardPreview(
    slot: { id: string; price: number; sold: boolean },
    onBuy: () => void,
  ): void {
    if (slot.sold) return;
    this.hidePotionTooltip();

    const def = CARDS[slot.id];
    if (!def) return;

    const overlay = new Container();
    const dim = new Sprite(Texture.WHITE);
    dim.tint = PAL.black;
    dim.alpha = 0.72;
    dim.width = VW;
    dim.height = VH;
    dim.eventMode = 'static';
    overlay.addChild(dim);

    const panelW = 480;
    const panelH = 600;
    const panel = new Sprite(pixelPanel(panelW, panelH));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    overlay.addChild(panel);

    const title = new Text({
      text: def.name,
      style: { fontSize: 28, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - panelH / 2 + 38);
    overlay.addChild(title);

    const card = this.buildLargeCard(def);
    card.position.set(VW / 2, VH / 2 - 50);
    overlay.addChild(card);

    const price = new Text({
      text: `价格：${slot.price}金`,
      style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: this.game.run!.gold >= slot.price ? PAL.gold3 : PAL.gray3 },
    });
    price.anchor.set(0.5);
    price.position.set(VW / 2, VH / 2 + 112);
    overlay.addChild(price);

    const close = (): void => {
      if (overlay.parent === this) this.removeChild(overlay);
      if (!overlay.destroyed) overlay.destroy({ children: true });
    };

    const buyBtn = this.makeButton(VW / 2, VH / 2 + 168, '购买', () => {
      const run = this.game.run!;
      if (slot.sold || run.gold < slot.price) return;
      slot.sold = true;
      run.gold -= slot.price;
      run.addCard(slot.id);
      run.save();
      sfx('coin');
      close();
      onBuy();
    });
    const affordable = this.game.run!.gold >= slot.price;
    buyBtn.alpha = affordable ? 1 : 0.4;
    buyBtn.eventMode = affordable ? 'static' : 'none';
    overlay.addChild(buyBtn);

    const cancelBtn = this.makeButton(VW / 2, VH / 2 + 230, '取消', close);
    overlay.addChild(cancelBtn);

    this.addChild(overlay);
  }

  private buildLargeCard(def: CardDef): Container {
    const ctr = new Container();
    ctr.scale.set(1.5);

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
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, NAME_BAR.y + NAME_BAR.h / 2 - FRAME_H / 2);
    ctr.addChild(name);

    const cost = new Text({
      text: String(def.cost),
      style: { fontSize: 16, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    cost.anchor.set(0.5);
    cost.position.set(COST_GEM.cx - FRAME_W / 2, COST_GEM.cy - FRAME_H / 2);
    ctr.addChild(cost);

    const description = def.desc.replace(/\{(\w+)\}/g, (_match, key: string) => String(def.v[key]?.[0] ?? '?'));
    const desc = new Text({
      text: description,
      style: { fontSize: 11, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, breakWords: true, wordWrapWidth: DESC_AREA.w, lineHeight: 13, align: 'center' },
    });
    desc.anchor.set(0.5);
    desc.position.set(0, DESC_AREA.y + DESC_AREA.h / 2 - FRAME_H / 2);
    ctr.addChild(desc);

    return ctr;
  }

  private buildRelicSlot(x: number, y: number, slot: { id: string; price: number; sold: boolean }, gold: number, onBuy: () => void): void {
    const def = RELICS[slot.id];
    const ctr = new Container();
    ctr.position.set(x, y);

    const icon = new Sprite(relicIcon(slot.id));
    icon.scale.set(3);
    icon.anchor.set(0.5);
    ctr.addChild(icon);

    const name = new Text({
      text: def?.name ?? slot.id,
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, 32);
    ctr.addChild(name);

    const desc = new Text({
      text: def?.desc ?? '',
      style: { fontSize: 11, fontFamily: 'sans-serif', fill: PAL.gray3, wordWrap: true, breakWords: true, wordWrapWidth: 220, lineHeight: 14 },
    });
    desc.anchor.set(0.5);
    desc.position.set(0, 52);
    ctr.addChild(desc);

    const priceLabel = new Text({
      text: `${slot.price}金`,
      style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: gold >= slot.price && !slot.sold ? PAL.gold3 : PAL.gray3 },
    });
    priceLabel.anchor.set(0.5);
    priceLabel.position.set(0, 78);
    ctr.addChild(priceLabel);

    if (slot.sold) {
      const sold = new Text({
        text: '售罄',
        style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gray3 },
      });
      sold.anchor.set(0.5);
      sold.position.set(0, -40);
      ctr.addChild(sold);
      ctr.alpha = 0.5;
    } else if (gold >= slot.price) {
      ctr.eventMode = 'static';
      ctr.cursor = 'pointer';
      ctr.on('pointertap', () => {
        if (this.game.run!.gold < slot.price) return;
        slot.sold = true;
        const run = this.game.run!;
        run.gold -= slot.price;
        run.addRelic(slot.id);
        run.save();
        sfx('coin');
        onBuy();
        const sold2 = new Text({
          text: '售罄',
          style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gray3 },
        });
        sold2.anchor.set(0.5);
        sold2.position.set(0, -40);
        ctr.addChild(sold2);
        ctr.alpha = 0.5;
        priceLabel.text = '售罄';
        priceLabel.style.fill = PAL.gray3;
        ctr.eventMode = 'none';
      });
    } else {
      ctr.alpha = 0.5;
    }

    this.slotViews.push({ container: ctr, slot });
    this.addChild(ctr);
  }

  private buildPotionTooltip(): void {
    this.potionTooltip = new Container();
    this.potionTooltip.visible = false;
    this.potionTooltip.eventMode = 'none';
    this.potionTooltipBg = new Graphics();
    this.potionTooltipText = new Text({
      text: '',
      style: { fontSize: 16, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, breakWords: true, wordWrapWidth: 240, lineHeight: 21 },
    });
    this.potionTooltipText.position.set(12, 10);
    this.potionTooltip.addChild(this.potionTooltipBg, this.potionTooltipText);
    this.addChild(this.potionTooltip);
  }

  private showPotionTooltip(source: Container, def: PotionDef | undefined): void {
    if (!def || !this.potionTooltip || this.potionTooltip.destroyed) return;
    this.potionTooltipText.text = `${def.name}
${def.desc}`;
    const width = Math.max(220, Math.ceil(this.potionTooltipText.width) + 24);
    const height = Math.ceil(this.potionTooltipText.height) + 20;
    this.potionTooltipBg.clear()
      .rect(0, 0, width, height)
      .fill({ color: PAL.bgDark, alpha: 0.96 })
      .stroke({ width: 2, color: PAL.gold1 });

    const local = this.toLocal(source.getGlobalPosition());
    let x = local.x + 45;
    let y = local.y - height - 35;
    if (x + width > VW - 12) x = VW - width - 12;
    if (y < 12) y = local.y + 45;
    this.potionTooltip.position.set(x, y);
    this.potionTooltip.visible = true;
  }

  private hidePotionTooltip(): void {
    if (this.potionTooltip && !this.potionTooltip.destroyed) this.potionTooltip.visible = false;
  }

  private buildPotionSlot(x: number, y: number, slot: { id: string; price: number; sold: boolean }, gold: number, onBuy: () => void): void {
    const def = POTIONS[slot.id];
    const ctr = new Container();
    ctr.position.set(x, y);

    const icon = new Sprite(potionIcon(slot.id));
    icon.scale.set(3);
    icon.anchor.set(0.5);
    ctr.addChild(icon);

    const name = new Text({
      text: def?.name ?? slot.id,
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, 32);
    ctr.addChild(name);

    const priceLabel = new Text({
      text: `${slot.price}金`,
      style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: gold >= slot.price && !slot.sold ? PAL.gold3 : PAL.gray3 },
    });
    priceLabel.anchor.set(0.5);
    priceLabel.position.set(0, 56);
    ctr.addChild(priceLabel);

    if (slot.sold) {
      const sold = new Text({
        text: '售罄',
        style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gray3 },
      });
      sold.anchor.set(0.5);
      sold.position.set(0, -30);
      ctr.addChild(sold);
      ctr.alpha = 0.5;
    } else {
      ctr.eventMode = 'static';
      ctr.cursor = gold >= slot.price ? 'pointer' : 'default';
      ctr.on('pointerover', () => this.showPotionTooltip(ctr, def));
      ctr.on('pointerout', () => this.hidePotionTooltip());

      if (gold >= slot.price) {
        ctr.on('pointertap', () => {
          const run = this.game.run!;
          if (run.gold < slot.price) return;
          const ok = run.addPotion(slot.id);
          if (!ok) return;
          slot.sold = true;
          run.gold -= slot.price;
          run.save();
          sfx('coin');
          this.hidePotionTooltip();
          onBuy();
          const sold2 = new Text({
            text: '售罄',
            style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gray3 },
          });
          sold2.anchor.set(0.5);
          sold2.position.set(0, -30);
          ctr.addChild(sold2);
          ctr.alpha = 0.5;
          priceLabel.text = '售罄';
          priceLabel.style.fill = PAL.gray3;
          ctr.eventMode = 'none';
        });
      } else {
        ctr.alpha = 0.5;
      }
    }

    this.slotViews.push({ container: ctr, slot });
    this.addChild(ctr);
  }

  private showRemoveOverlay(): void {
    const run = this.game.run!;
    if (run.gold < this.removeServicePrice || run.deck.length === 0) return;

    const overlay = new CardPickOverlay({
      cards: run.deck,
      mode: 'remove',
      title: `选择要删除的卡牌（${this.removeServicePrice}金）`,
      confirmLabel: '删除',
    });

    this.addChild(overlay);
    overlay.promise.then((selected) => {
      if (selected && 'uid' in selected && typeof selected.uid === 'number') {
        const idx = run.deck.findIndex(c => c.uid === selected!.uid);
        if (idx >= 0) {
          run.gold -= this.removeServicePrice;
          run.removeCard(selected.uid);
          run.save();
          sfx('click');
        }
      }
      this.removeChild(overlay);
      overlay.destroy({ children: true });
      // Rebuild to reflect deck changes
      this.removeChildren().forEach(c => c.destroy({ children: true }));
      this.buildUi();
    });
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(130, 42));
    bg.anchor.set(0.5);
    const text = new Text({
      text: label,
      style: { fontSize: 19, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    text.anchor.set(0.5);
    ctr.addChild(bg, text);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.on('pointertap', onClick);
    return ctr;
  }

  // 64x80 石龛商人像素画
  private paintMerchant(): PixelCanvas {
    const p = new PixelCanvas(64, 80);
    const m = {
      S: PAL.silver, s: PAL.gray3, d: PAL.gray1, w: PAL.white, k: PAL.black,
      G: PAL.gold2, g: PAL.gold1, t: PAL.gold3, B: PAL.bronze, U: PAL.stone2,
      R: PAL.red2, r: PAL.red1, O: PAL.orange2, o: PAL.orange1,
    };

    // 灰白胡须（最底层）
    p.draw([
      '............WWWWWWW...............',
      '........WWWWWWWWWWWWW.............',
      '.....WWWWWWWWWWWWWWWWW............',
      '...WWWWWWWWWWWWWWWWWWWWW..........',
      '.WWWWWWWWWWWWWWWWWWWWWWW..........',
      'WWWWWWWWWWWWWWWWWWWWWWW...........',
      'WWWWWWWWWWWWWWWWWWWWWW............',
      '.WWWWWWWWWWWWWWWWWWWW.............',
      '..WWWWWWWWWWWWWW.................',
      '...WWWWWW.....................',
    ], { W: PAL.white }, 22, 24);

    // 灰袍 + 兜帽
    p.draw([
      '...........ggggg............',
      '.........gggggggggg.........',
      '.......ggggggggggggg........',
      '......gggggggggggggg........',
      '.....ggggggggggggggg........',
      '....gggggggggggggggg........',
      '....gggggggggggggggg........',
      '....gggggggggggggggg........',
      '....gggggggggggggggg........',
      '....ggggggggggggggggg.......',
      '....gggggggggggggggggg......',
      '....ggggggggggggggggggg.....',
      '....gggggggggggggggggggg....',
      '....ggggggggggggggggggggg...',
      '.....ggggggggggggggggggggg..',
      '.....ggggggggggggggggggggg..',
      '.....ggggggggggggggggggggg..',
      '.....ggggggggggggggggggggg..',
      '.....ggggggggggggggggggggi..',
      '.....ggggggggggggggggggggi..',
      '.....gggggggggggggggggggggi.',
      '......ggggggggggggggggggggi.',
      '......ggggggggggggggggggggi.',
      '......giiggggggggggggggggii.',
      '......gigiiggggggggggggiiii.',
      '......gigiiigggggggggiiiiii.',
      '.......igiiiiggggggiiiiiii..',
      '......giigiiiiiiiiiiiiiii...',
      '......giiiiiiiiiiiiiiiiii...',
      '......iiiiiiiiiiiiiiii......',
      '.......iiiiiiiiiiiii........',
      '........iiiiiiiii...........',
    ], { g: PAL.gray2, i: PAL.gray3 }, 12, 6);

    // 面部（老人：皮肤 + 深眼窝）
    p.draw([
      '....SSSS.....',
      '...SSSSSSS...',
      '...SSSSSSSS..',
      '.SSSkkSSkkSS.',
      '.SSSkkSSkkSS.',
      '.SSSSSSSSSSS.',
      '..SSSSSSSSS..',
      '..SSSSSSSSS..',
      '...SSSSSSS...',
    ], { S: PAL.skin2, k: PAL.black }, 22, 14);

    // 眼睛（两点灰白）
    p.px(26, 19, PAL.white);
    p.px(34, 19, PAL.white);

    // 金色腰带扣
    p.draw(['..GGG..', '.GgggG.', '.GgggG.', '..GGG..'], { G: PAL.gold2, g: PAL.gold1 }, 26, 40);

    // 手中卷轴
    p.draw([
      'UUUUUU',
      'UuuuuU',
      'UuuuuU',
      'UUUUUU',
    ], { U: PAL.stone3, u: PAL.stone1 }, 5, 35);

    // 兜帽内暗影
    p.rect(20, 6, 18, 10, PAL.shadow);

    p.outline(PAL.black);
    return p;
  }
}
