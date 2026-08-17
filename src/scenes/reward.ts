import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { pixelButton, pixelPanel, relicIcon, potionIcon } from '../art/uiArt';
import { cardIllustration } from '../art/cardArt';
import { cardFrame, ILLUS_WINDOW, NAME_BAR, DESC_AREA, COST_GEM, FRAME_W, FRAME_H } from '../art/uiArt';
import { CARDS, cardPool } from '../data/cards';
import { RELICS, availableRewardRelics } from '../data/relics';
import { POTIONS } from '../data/potions';
import { RNG } from '../core/rng';
import { tween, tweenAsync, delay } from '../engine/tween';
import { sfx } from '../engine/audio';
import { CardPickOverlay } from './cardPickOverlay';
import { confirmOverlay } from '../ui/confirmOverlay';

// 奖励场景：打完战斗后发放金币、卡牌三选一、遗物、药水。
// 参数: { kind: 'normal'|'elite'|'boss'; goldStolen?: number }

export interface RewardParams {
  kind: 'normal' | 'elite' | 'boss';
  goldStolen?: number;
}

export class RewardScene extends Scene {
  private kind: 'normal' | 'elite' | 'boss' = 'normal';
  private goldStolen = 0;
  private goldAmount = 0;
  private cardOptions: string[] = [];
  private relicId: string | null = null;
  private potionId: string | null = null;
  private collected = false; // 是否已全部领取（boss 跳 gameover 用）

  private cardPicked = false;
  private relicCollected = false;
  private potionCollected = false;
  private goldCollected = false;
  private continueBtn!: Container;
  private pickBtn!: Container;

  constructor(game: Game) { super(game); }

  onEnter(params?: unknown): void {
    const p = (params ?? { kind: 'normal' }) as RewardParams;
    this.kind = p.kind;
    this.goldStolen = p.goldStolen ?? 0;

    const run = this.game.run;
    if (!run) { this.game.goto('menu'); return; }

    const rng = new RNG(run.seed + run.floor);

    // 金币
    const ranges: Record<string, [number, number]> = {
      normal: [15, 25],
      elite: [35, 50],
      boss: [80, 100],
    };
    const [lo, hi] = ranges[this.kind] ?? [15, 25];
    this.goldAmount = rng.int(lo, hi);
    if (run.relics.includes('luckyCoin')) {
      this.goldAmount = Math.floor(this.goldAmount * 1.25);
    }
    // 金币自动发放（goldStolen 已在 combat.ts syncRunState 中从钱包扣除，奖励金币不再扣除）
    run.gold += this.goldAmount;
    this.goldCollected = true;
    run.save();

    // 卡牌（3选1）
    this.cardOptions = cardPool(rng, run.characterId, 3);
    if (this.kind === 'elite') {
      // 精英: 保证至少1张uncommon+
      let rerollCount = 0;
      while (
        rerollCount < 20 &&
        this.cardOptions.every(id => CARDS[id]?.rarity === 'common')
      ) {
        this.cardOptions = cardPool(rng, run.characterId, 3);
        rerollCount++;
      }
    } else if (this.kind === 'boss') {
      // Boss: 保证至少1张rare
      let rerollCount = 0;
      while (
        rerollCount < 20 &&
        this.cardOptions.every(id => CARDS[id]?.rarity !== 'rare')
      ) {
        this.cardOptions = cardPool(rng, run.characterId, 3);
        rerollCount++;
      }
    }

    // 精英额外遗物
    if (this.kind === 'elite') {
      const allRelics = availableRewardRelics(run.relics);
      if (allRelics.length > 0) this.relicId = rng.pick(allRelics);
    }

    // 精英25%药水
    if (this.kind === 'elite' && rng.next() < 0.25) {
      const allPotions = Object.keys(POTIONS);
      this.potionId = rng.pick(allPotions);
    }

    this.buildUi();
  }

  private kindLabel(): string {
    switch (this.kind) {
      case 'normal': return '普通战斗';
      case 'elite': return '精英战';
      case 'boss': return 'Boss 战';
    }
  }

  private buildUi(): void {
    // 背景半透暗幕
    const bg = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.bgDark, alpha: 0.92 });
    this.addChild(bg);

    const panelW = 640;
    const panelH = 640;
    const panel = new Sprite(pixelPanel(panelW, panelH));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    this.addChild(panel);

    // Title
    const title = new Text({
      text: `战利品 — ${this.kindLabel()}`,
      style: { fontSize: 30, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - panelH / 2 + 40);
    this.addChild(title);

    // ---- 金币（自动领取） ----
    const goldY = VH / 2 - panelH / 2 + 90;
    const goldLabel = new Text({
      text: `金币 +${this.goldAmount}`,
      style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    goldLabel.position.set(VW / 2 - 200, goldY);
    this.addChild(goldLabel);

    // ---- 卡牌 ----
    const cardY = goldY + 70;
    const cardLabel = new Text({
      text: '选择一张卡牌',
      style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    cardLabel.position.set(VW / 2 - 200, cardY);
    this.addChild(cardLabel);

    // 小型卡预览行
    // Mini cards are centered on cardRowY; reserve enough space for their half-height so they do not cover the label or button.
    const cardRowY = cardY + 110;
    this.cardOptions.forEach((defId, i) => {
      const c = this.buildMiniCard(defId);
      c.position.set(VW / 2 - 160 + i * 130, cardRowY);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      c.on('pointertap', () => {
        if (this.cardPicked) return;
        // Picked glow animation before opening overlay
        this.showCardPickOverlay(defId, i);
      });
      this.addChild(c);
    });

    this.pickBtn = this.makeButton(VW / 2 + 150, cardY, '选卡', () => {
      if (this.cardPicked) return;
      this.showCardPickOverlay(null, -1);
    });
    this.addChild(this.pickBtn);

    // ---- 遗物 (elite only) ----
    if (this.relicId) {
      const relY = cardRowY + 100;
      const relDef = RELICS[this.relicId];
      const relLabel = new Text({
        text: `遗物: ${relDef?.name ?? this.relicId}`,
        style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
      });
      relLabel.position.set(VW / 2 - 200, relY);
      this.addChild(relLabel);
      const relIcon = new Sprite(relicIcon(this.relicId));
      relIcon.scale.set(2.5);
      relIcon.position.set(VW / 2 - 80, relY - 10);
      this.addChild(relIcon);
      const relBtn = this.makeButton(VW / 2 + 150, relY, '拾取', () => {
        if (this.relicCollected) return;
        this.relicCollected = true;
        sfx('coin');
        const run = this.game.run!;
        run.addRelic(this.relicId!);
        run.save();
        relBtn.alpha = 0.4;
        relLabel.style.fill = PAL.gray3;
        this.checkContinue();
      });
      this.addChild(relBtn);
    }

    // ---- 药水 (elite 25%) ----
    if (this.potionId) {
      const potY = (this.relicId ? cardRowY + 170 : cardRowY + 100);
      const potDef = POTIONS[this.potionId];
      const potLabel = new Text({
        text: `药水: ${potDef?.name ?? this.potionId}`,
        style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
      });
      potLabel.position.set(VW / 2 - 200, potY);
      this.addChild(potLabel);
      const potIcon = new Sprite(potionIcon(this.potionId));
      potIcon.scale.set(2.5);
      potIcon.position.set(VW / 2 - 80, potY - 10);
      this.addChild(potIcon);
      const potBtn = this.makeButton(VW / 2 + 150, potY, '拾取', () => {
        if (this.potionCollected) return;
        this.potionCollected = true;
        sfx('click');
        const run = this.game.run!;
        const ok = run.addPotion(this.potionId!);
        run.save();
        if (ok) {
          potBtn.alpha = 0.4;
          potLabel.style.fill = PAL.gray3;
        }
        this.checkContinue();
      });
      this.addChild(potBtn);
    }

    // ---- 继续 ----
    const continueY = VH / 2 + panelH / 2 - 60;
    this.continueBtn = this.makeButton(VW / 2, continueY,
      this.kind === 'boss' ? '查看结算' : '返回地图', () => this.tryContinue());
    this.continueBtn.position.set(VW / 2 - 70, continueY);
    this.continueBtn.alpha = 0.4;
    this.continueBtn.eventMode = 'none';
    this.addChild(this.continueBtn);
    this.checkContinue(); // 如果是 normal 且 gold 已自动领取，检查是否可直接启用
  }

  private buildMiniCard(defId: string): Container {
    const ctr = new Container();
    const def = CARDS[defId];
    if (!def) return ctr;
    const s = 0.55;
    const frame = new Sprite(cardFrame(def.rarity, def.type));
    frame.anchor.set(0.5);
    ctr.addChild(frame);
    ctr.scale.set(s);

    const illus = new Sprite(cardIllustration(def.id));
    illus.anchor.set(0.5);
    illus.position.set(0, ILLUS_WINDOW.y + ILLUS_WINDOW.h / 2 - FRAME_H / 2);
    illus.scale.set((ILLUS_WINDOW.w / illus.texture.width) * 0.95);
    ctr.addChild(illus);

    const name = new Text({
      text: def.name,
      style: { fontSize: 12, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    name.anchor.set(0.5);
    name.position.set(0, NAME_BAR.y + NAME_BAR.h / 2 - FRAME_H / 2);
    ctr.addChild(name);

    const cost = String(def.cost);
    const costText = new Text({
      text: cost,
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 2 } },
    });
    costText.anchor.set(0.5);
    costText.position.set(COST_GEM.cx - FRAME_W / 2, COST_GEM.cy - FRAME_H / 2);
    ctr.addChild(costText);

    return ctr;
  }

  private showCardPickOverlay(defId: string | null, idx: number): void {
    if (this.cardPicked) return;
    const cards = this.cardOptions.map(id => ({ uid: 0, defId: id, upgraded: false }));
    const overlay = new CardPickOverlay({
      cards,
      mode: 'pick',
      title: '选择一张卡牌加入卡组',
      allowSkip: true,
      skipLabel: '取消',
    });

    this.addChild(overlay);
    overlay.promise.then(async (selected) => {
      if (selected) {
        sfx('upgrade');
        const run = this.game.run!;
        run.addCard(selected.defId);
        run.save();
        this.cardPicked = true;
        this.pickBtn.visible = false;
        this.pickBtn.eventMode = 'none';
        this.checkContinue();
      }
      this.removeChild(overlay);
      overlay.destroy({ children: true });
    });
  }

  hasUnclaimedRewards(): string[] {
    const missing: string[] = [];
    if (!this.cardPicked && this.cardOptions.length > 0) missing.push('一张卡牌奖励');
    if (this.relicId && !this.relicCollected) missing.push(`遗物“${RELICS[this.relicId]?.name ?? this.relicId}”`);
    if (this.potionId && !this.potionCollected && (this.game.run?.potions.length ?? 3) < 3) missing.push(`药水“${POTIONS[this.potionId]?.name ?? this.potionId}”`);
    return missing;
  }

  private leaveReward(): void {
    if (this.kind === 'boss') this.game.goto('gameover', { win: true });
    else this.game.goto('map');
  }

  private tryContinue(): void {
    const missing = this.hasUnclaimedRewards();
    if (missing.length === 0) { this.leaveReward(); return; }
    this.addChild(confirmOverlay({
      title: '放弃未领取奖励？',
      message: `离开后将失去：\n${missing.map(v => `• ${v}`).join('\n')}`,
      confirmLabel: '放弃并离开', cancelLabel: '继续选择', danger: true,
      onConfirm: () => this.leaveReward(),
    }));
  }

  private checkContinue(): void {
    if (this.goldCollected && this.continueBtn) {
      this.continueBtn.alpha = 1;
      this.continueBtn.eventMode = 'static';
      this.continueBtn.cursor = 'pointer';
    }
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Container {
    const ctr = new Container();
    ctr.position.set(x, y);
    const bg = new Sprite(pixelButton(120, 40));
    bg.anchor.set(0.5);
    const text = new Text({
      text: label,
      style: { fontSize: 18, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    text.anchor.set(0.5);
    ctr.addChild(bg, text);
    ctr.eventMode = 'static';
    ctr.cursor = 'pointer';
    ctr.on('pointertap', onClick);
    return ctr;
  }
}
