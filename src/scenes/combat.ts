import {
  CanvasTextMetrics, Container, Graphics, Rectangle, Sprite, Text, TextStyle, Texture,
} from 'pixi.js';
import { Scene, type Game } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { tween, tweenAsync, delay } from '../engine/tween';
import { sfx, setMuted, isMuted } from '../engine/audio';
import { ParticleSystem } from '../engine/particles';
import { PAL } from '../art/palette';
import { characterSprites, enemySprites, type UnitSprites } from '../art/sprites';
import { cardIllustration } from '../art/cardArt';
import {
  cardFrame, energyOrb, intentIcon, statusIcon, pixelButton, pixelPanel,
  relicIcon, potionIcon, characterPortrait, characterSkillIcon, combatBackground, TORCH_POINTS,
  ILLUS_WINDOW, NAME_BAR, DESC_AREA, COST_GEM, FRAME_W, FRAME_H,
} from '../art/uiArt';
import { FxLayer } from '../fx/effects';
import { showBanner } from '../fx/banner';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import type { CardInstance, CombatEvent, EnemyState, Intent, StatusId } from '../core/types';
import { CARDS } from '../data/cards';
import { ENEMIES } from '../data/enemies';
import { RELICS } from '../data/relics';
import { POTIONS } from '../data/potions';
import { STATUS_META } from '../data/statuses';
import { CHARACTERS } from '../data/characters';
import { actionBlockReasonText, formatCharacterPassive, formatCharacterSkill } from '../ui/formatters';

// 战斗场景（Task 13）：
//   布局 —— combatBackground + 火把火焰/浮尘粒子；主角 (320,470)，敌人自 (1180,470)
//   向左排开（间距 240，Boss 居中 (1150,400)）；手牌扇形 (800,860)；能量球 (180,760)；
//   结束回合按钮 (1420,760)；左上头像/HP/金币；右上遗物+药水+静音；左下抽牌堆、右下弃牌堆。
//   交互 —— 悬停上浮放大避让；拖拽出牌（enemy 目标需拖到敌人上，红框高亮；self/allEnemies
//   过 y<600 线）；药水点击使用（needsTarget 进入选目标模式）；弃牌堆点击查看列表。
//   事件流 —— playEvents 顺序消费 engine.drain()，每个事件对应一段动画/演出；期间 busy=true
//   锁输入。战斗结束把 hp / 剩余药水 / 被偷金币同步回 RunState（奖励留给 reward 场景）。

export interface CombatParams { enemies: string[]; kind: 'normal' | 'elite' | 'boss' }

const wait = (sec: number): Promise<void> => new Promise(r => delay(sec, r));

// ---------------------------------------------------------------- 布局常量
const HERO_POS = { x: 320, y: 470 };
const ENEMY_X0 = 1180;
const ENEMY_GAP = 240;
const ENEMY_Y = 470;
const BOSS_POS = { x: 1150, y: 400 };
const HAND_CENTER = { x: 800, y: 860 };
const HAND_RADIUS = 1400;   // 大半径平扇：5°/卡时相邻间距 ≈122px，卡面可读
const CARD_SCALE = 1.35;
const HOVER_MUL = 1.35;
const HOVER_Y = HAND_CENTER.y - 60; // 悬停卡统一抬到安全高度，避免扇形边缘卡的描述被屏幕底边裁切
const DRAW_PILE_POS = { x: 70, y: 852 };
const DISCARD_PILE_POS = { x: 1548, y: 852 };
const ENERGY_POS = { x: 180, y: 760 };
const END_TURN_POS = { x: 1420, y: 760 };
const PLAY_LINE_Y = 600;

// ---------------------------------------------------------------- 描述模板 → 分段富文本
interface Seg { text: string; color: number }

/** 卡描述：占位符替换为已含升级/力量/敏捷修正的数值；被修正的数字标绿 */
function descSegments(card: CardInstance, str: number, dex: number, weak: boolean): Seg[] {
  const def = CARDS[card.defId];
  const up = card.upgraded;
  const segs: Seg[] = [];
  const re = /\{(d|b|m|m2)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(def.desc)) !== null) {
    if (m.index > last) segs.push({ text: def.desc.slice(last, m.index), color: PAL.white });
    const key = m[1];
    const raw = def.v[key]?.[up ? 1 : 0] ?? 0;
    let val = raw;
    if (def.type === 'attack' && key === 'd') {
      val = Math.max(0, Math.floor((raw + str) * (weak ? 0.75 : 1)));
    } else if (key === 'b') {
      val = Math.max(0, raw + dex);
    }
    segs.push({ text: String(val), color: val !== raw ? PAL.green3 : PAL.gold3 });
    last = m.index + m[0].length;
  }
  if (last < def.desc.length) segs.push({ text: def.desc.slice(last), color: PAL.white });
  return segs;
}

/** 分段文本手动排版（中文逐字断行），返回生成的 Text 列表 */
function flowText(parent: Container, segs: Seg[], x: number, y: number, w: number, fontSize: number): Text[] {
  const style = new TextStyle({ fontSize, fontFamily: 'sans-serif', fill: 0xffffff });
  const lineH = fontSize + 2;
  let cx = x, cy = y;
  const out: Text[] = [];
  for (const seg of segs) {
    let run = '';
    let runX = cx;
    const flush = (): void => {
      if (!run) return;
      const t = new Text({ text: run, style: { fontSize, fontFamily: 'sans-serif', fill: seg.color } });
      t.position.set(runX, cy);
      parent.addChild(t);
      out.push(t);
      run = '';
    };
    for (const ch of seg.text) {
      const chW = CanvasTextMetrics.measureText(ch, style).width;
      if (cx + chW > x + w) {
        flush();
        cx = x;
        cy += lineH;
        runX = x;
      }
      run += ch;
      cx += chW;
    }
    flush();
  }
  return out;
}

// ---------------------------------------------------------------- 卡牌显示对象
class CardView extends Container {
  card: CardInstance;
  /** 扇形基准位（悬停/松手回位用） */
  base = { x: 0, y: 0, rot: 0, scale: CARD_SCALE };
  private frameSpr: Sprite;
  private illus: Sprite;
  private nameText: Text;
  private costText: Text;
  private descBox: Container;
  private tintables: Array<Sprite | Text> = [];

  constructor(card: CardInstance) {
    super();
    this.card = card;
    const def = CARDS[card.defId];
    this.pivot.set(FRAME_W / 2, FRAME_H / 2);
    this.frameSpr = new Sprite(cardFrame(def.rarity, def.type));
    this.illus = new Sprite(cardIllustration(def.id));
    this.illus.position.set(ILLUS_WINDOW.x, ILLUS_WINDOW.y);
    this.illus.scale.set(ILLUS_WINDOW.w / this.illus.texture.width);
    this.nameText = new Text({
      text: '', style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
    });
    this.nameText.anchor.set(0.5);
    this.nameText.position.set(NAME_BAR.x + NAME_BAR.w / 2, NAME_BAR.y + NAME_BAR.h / 2);
    this.costText = new Text({
      text: '', style: { fontSize: 15, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    this.costText.anchor.set(0.5);
    this.costText.position.set(COST_GEM.cx, COST_GEM.cy);
    this.descBox = new Container();
    this.addChild(this.frameSpr, this.illus, this.nameText, this.costText, this.descBox);
    this.tintables = [this.frameSpr, this.illus, this.nameText, this.costText];
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.refresh(0, 0, false, true);
  }

  /** 依当前力量/敏捷/虚弱重算描述与费用；affordable=false 整卡变灰 */
  refresh(str: number, dex: number, weak: boolean, affordable: boolean, effectiveCost?: number, selected = false): void {
    const def = CARDS[this.card.defId];
    this.nameText.text = def.name + (this.card.upgraded ? '+' : '');
    this.nameText.style.fill = this.card.upgraded ? PAL.green3 : PAL.white;
    const cost = this.card.upgraded && def.upCost !== undefined ? def.upCost : def.cost;
    this.costText.text = String(effectiveCost ?? cost);
    this.costText.style.fill = effectiveCost !== undefined && effectiveCost < cost ? PAL.orange2 : affordable ? PAL.white : PAL.red2;
    this.descBox.removeChildren().forEach(c => c.destroy());
    const texts = flowText(this.descBox, descSegments(this.card, str, dex, weak), DESC_AREA.x + 2, DESC_AREA.y + 3, DESC_AREA.w - 4, 11);
    const tint = selected ? 0xffeeaa : affordable ? 0xffffff : 0x777777;
    for (const t of [...this.tintables, ...texts]) t.tint = tint;
  }

  /** 立即摆到扇形基准位 */
  snapBase(): void {
    this.position.set(this.base.x, this.base.y);
    this.rotation = this.base.rot;
    this.scale.set(this.base.scale);
  }
}

// ---------------------------------------------------------------- 单位视图
class UnitView extends Container {
  sprite: Sprite;
  private spriteSet: UnitSprites;
  baseX: number;
  baseY: number;
  breathe: number;   // 呼吸相位偏移
  hpFg: Graphics;
  hpText: Text;
  blockBadge: Container;
  blockText: Text;
  statusRow: Container;
  intentBox: Container | null = null;
  intentText: Text | null = null;
  intentIconSpr: Sprite | null = null;
  barTop: number;    // 头顶 UI 基线（相对 root）
  unitRef: number | 'player';
  private spriteH: number;

  constructor(
    uid: number | 'player', sprites: UnitSprites, x: number, y: number,
    isEnemy: boolean, onTip: (txt: string, gx: number, gy: number) => void, offTip: () => void,
  ) {
    super();
    this.unitRef = uid;
    this.spriteSet = sprites;
    const idle = sprites.idle;
    const scale = sprites.scale;
    this.baseX = x;
    this.baseY = y;
    this.breathe = Math.random() * Math.PI * 2;
    this.position.set(x, y);

    // 脚下椭圆阴影
    const w = idle.width * scale;
    this.spriteH = idle.height * scale;
    const shadow = new Graphics().ellipse(0, 0, w * 0.42, 12).fill({ color: 0x000000, alpha: 0.45 });
    this.addChild(shadow);

    this.sprite = new Sprite(idle);
    this.sprite.anchor.set(0.5, 1);
    this.sprite.scale.set(scale);
    if (isEnemy) this.sprite.scale.x = -scale;   // 敌人面向左
    this.addChild(this.sprite);

    // —— 头顶 UI：HP 条 + 格挡徽 + 状态行 +（敌人）意图 ——
    // Boss 精灵很高：钳制头顶 UI 不高于全局 y≈150，避免压到右上遗物/药水栏
    this.barTop = Math.max(-this.spriteH - 16, 150 - y);
    const barW = 88;
    const hpBg = new Graphics()
      .rect(-barW / 2 - 1, this.barTop - 1, barW + 2, 10).fill(PAL.black)
      .rect(-barW / 2, this.barTop, barW, 8).fill(PAL.red1);
    this.hpFg = new Graphics();
    this.hpText = new Text({
      text: '', style: { fontSize: 12, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    this.hpText.anchor.set(0.5);
    this.hpText.position.set(0, this.barTop + 4);
    // 格挡：盾图标 + 数字，贴 HP 条左侧
    this.blockBadge = new Container();
    const shield = new Sprite(intentIcon('defend'));
    shield.anchor.set(0.5);
    shield.scale.set(1.6);
    this.blockText = new Text({
      text: '', style: { fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.blue3, stroke: { color: PAL.black, width: 3 } },
    });
    this.blockText.anchor.set(0.5);
    this.blockBadge.addChild(shield, this.blockText);
    this.blockBadge.position.set(-barW / 2 - 20, this.barTop + 4);
    this.blockBadge.visible = false;
    this.statusRow = new Container();
    this.statusRow.position.set(-barW / 2, this.barTop + 14);
    this.addChild(hpBg, this.hpFg, this.hpText, this.blockBadge, this.statusRow);

    if (isEnemy) {
      this.intentBox = new Container();
      this.intentIconSpr = new Sprite();
      this.intentIconSpr.anchor.set(0.5);
      this.intentIconSpr.scale.set(2.2);
      this.intentText = new Text({
        text: '', style: { fontSize: 16, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
      });
      this.intentText.anchor.set(0, 0.5);
      this.intentText.position.set(20, 0);
      this.intentBox.addChild(this.intentIconSpr, this.intentText);
      this.intentBox.position.set(0, this.barTop - 26);
      this.addChild(this.intentBox);
    }
    this.refreshBars({ hp: 1, maxHp: 1, block: 0, statuses: {} }, onTip, offTip);
  }

  setPose(kind: 'idle' | 'action' | 'hurt' | 'dead'): void {
    this.sprite.texture = this.spriteSet[kind];
  }

  refreshBars(
    c: { hp: number; maxHp: number; block: number; statuses: Partial<Record<StatusId, number>> },
    onTip: (txt: string, gx: number, gy: number) => void, offTip: () => void,
  ): void {
    const barW = 88;
    const ratio = Math.max(0, Math.min(1, c.hp / c.maxHp));
    this.hpFg.clear().rect(-barW / 2, this.barTop, barW * ratio, 8).fill(PAL.green2);
    this.hpText.text = `${Math.max(0, c.hp)}/${c.maxHp}`;
    this.blockBadge.visible = c.block > 0;
    this.blockText.text = String(c.block);
    // 状态图标行重建
    this.statusRow.removeChildren().forEach(ch => ch.destroy({ children: true }));
    let ix = 0;
    for (const [st, n] of Object.entries(c.statuses) as Array<[StatusId, number]>) {
      if (!n) continue;
      const cell = new Container();
      const icon = new Sprite(statusIcon(st));
      icon.scale.set(1.6);
      const num = new Text({
        text: String(n), style: { fontSize: 11, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 2 } },
      });
      num.position.set(14, 8);
      cell.addChild(icon, num);
      cell.position.set(ix, 0);
      cell.eventMode = 'static';
      const meta = STATUS_META[st];
      cell.on('pointerover', () => {
        const g = cell.getGlobalPosition();
        onTip(`${meta.name}（${n}）\n${meta.desc}`, g.x, g.y);
      });
      cell.on('pointerout', offTip);
      this.statusRow.addChild(cell);
      ix += 30;
    }
  }

  refreshIntent(intent: Intent, previewDmg: number): void {
    if (!this.intentBox || !this.intentIconSpr || !this.intentText) return;
    this.intentIconSpr.texture = intentIcon(intent.kind);
    if (intent.kind === 'attack') this.intentText.text = String(previewDmg);
    else if (intent.kind === 'multiattack') this.intentText.text = `${previewDmg}×${intent.times ?? 1}`;
    else this.intentText.text = '';
    // 微弹跳提示刷新
    this.intentBox.scale.set(1.25);
    tween(this.intentBox.scale, { x: 1, y: 1 }, 0.2, { ease: 'backOut' });
  }
}

// ---------------------------------------------------------------- 场景
export class CombatScene extends Scene {
  private engine!: CombatEngine;
  private kind: 'normal' | 'elite' | 'boss' = 'normal';
  private fx!: FxLayer;
  private ambient = new ParticleSystem();
  private torchTimer = 0;
  private dustTimer = 0;
  private t = 0;
  private busy = false;

  private hero!: UnitView;
  private enemyViews = new Map<number, UnitView>();
  private enemySlot = 0;              // 已占用的敌位数（召唤续排）
  private unitLayer = new Container();
  private handLayer = new Container();
  private uiLayer = new Container();
  private overlayLayer = new Container();

  private cardViews = new Map<number, CardView>();
  private hoveredUid: number | null = null;
  private pressedCard: { uid: number; startX: number; startY: number } | null = null;
  private drag: { view: CardView; needsEnemy: boolean } | null = null;
  private selectedCardUid: number | null = null;
  private skillTargeting = false;
  private dragHoverEnemy: number | null = null;
  private targetHighlight = new Graphics();
  private potionTargeting: number | null = null;   // 选目标中的药水槽位

  private energyText!: Text;
  private hpTextTop!: Text;
  private goldText!: Text;
  private drawCount!: Text;
  private discardCount!: Text;
  private potionRow = new Container();
  private relicRow = new Container();
  private tooltip = new Container();
  private tooltipText!: Text;
  private tooltipBg!: Graphics;
  private hintText!: Text;
  private skillButton!: Container;
  private skillChargeText!: Text;

  constructor(game: Game) { super(game); }

  onEnter(params?: unknown): void {
    const p = (params ?? { enemies: ['slime'], kind: 'normal' }) as CombatParams;
    this.kind = p.kind;
    const run = this.game.run;
    if (!run) throw new Error('CombatScene 需要 game.run');
    // 卡实例深拷贝：战斗内 armaments 升级不污染卡组
    this.engine = new CombatEngine(
      {
        hp: run.hp, maxHp: run.maxHp, deck: run.deck.map(c => ({ ...c })),
        relics: [...run.relics], potions: [...run.potions], gold: run.gold, characterId: run.characterId,
      },
      p.enemies, new RNG((Math.random() * 0xffffffff) >>> 0), CARDS, ENEMIES, RELICS, POTIONS,
    );

    // —— 层级 —— 背景 → 环境粒子 → 单位 → UI → 手牌 → 特效 → 弹窗
    this.addChild(combatBackground());
    this.addChild(this.ambient);
    this.addChild(this.unitLayer, this.uiLayer, this.handLayer);
    this.fx = new FxLayer(this.game.app);
    this.addChild(this.fx);               // FxLayer 保持场景原点 (0,0)：全屏脉冲依赖
    this.addChild(this.overlayLayer);
    this.handLayer.sortableChildren = true;

    // —— 主角 ——
    const hs = characterSprites(run.characterId);
    this.hero = new UnitView('player', hs, HERO_POS.x, HERO_POS.y, false,
      (t2, x, y) => this.showTip(t2, x, y), () => this.hideTip());
    this.unitLayer.addChild(this.hero);

    // —— 敌人 ——
    for (const e of this.engine.enemies) this.spawnEnemyView(e);

    this.targetHighlight.visible = false;
    this.unitLayer.addChild(this.targetHighlight);

    this.buildUi();
    this.refreshAll();
    // 开发调试句柄（生产构建时移除）
    if (import.meta.env.DEV) (globalThis as { __combat?: unknown }).__combat = this;

    // 全屏拖拽/选目标事件
    this.eventMode = 'static';
    this.hitArea = new Rectangle(0, 0, VW, VH);
    this.on('pointermove', ev => this.onPointerMove(ev.global.x, ev.global.y));
    this.on('pointerup', ev => void this.onPointerUp(ev.global.x, ev.global.y));
    this.on('pointerupoutside', ev => void this.onPointerUp(ev.global.x, ev.global.y));
    this.on('rightdown', () => this.cancelTargeting());
    this.on('pointertap', ev => { if (ev.target === this && !this.drag && !this.pressedCard) this.cancelTargeting(); });

    // 进场演出 + 首回合事件流
    void (async () => {
      this.busy = true;
      if (this.kind === 'boss') {
        const bossDef = ENEMIES[p.enemies[0]];
        await showBanner(this, bossDef?.name ?? 'BOSS', 'boss');
      }
      this.engine.start();
      await this.playEvents(this.engine.drain());
      this.busy = false;
    })();
  }

  // ---------------------------------------------------------------- 敌人视图
  private spawnEnemyView(e: EnemyState): UnitView {
    const spr = enemySprites(e.defId);
    const isBoss = ENEMIES[e.defId]?.kind === 'boss';
    let x: number, y: number;
    if (isBoss) {
      x = BOSS_POS.x; y = BOSS_POS.y;
    } else {
      x = ENEMY_X0 - this.enemySlot * ENEMY_GAP; y = ENEMY_Y;
    }
    this.enemySlot++;
    const v = new UnitView(e.uid, spr, x, y, true,
      (t, gx, gy) => this.showTip(t, gx, gy), () => this.hideTip());
    v.eventMode = 'static';
    v.on('pointertap', () => this.onEnemyTap(e.uid));
    this.enemyViews.set(e.uid, v);
    this.unitLayer.addChild(v);
    return v;
  }

  private unitPos(target: 'player' | number): { x: number; y: number } {
    if (target === 'player') return { x: this.hero.baseX, y: this.hero.baseY - 80 };
    const v = this.enemyViews.get(target);
    if (!v) return { x: VW / 2, y: VH / 2 };
    return { x: v.baseX, y: v.baseY - 80 };
  }

  // ---------------------------------------------------------------- UI 构建
  private buildUi(): void {
    // 左上：头像 + HP + 金币
    const portrait = new Sprite(characterPortrait(this.game.run!.characterId));
    portrait.scale.set(2.5);
    portrait.position.set(20, 18);
    portrait.eventMode = 'static';
    portrait.on('pointerover', () => { const c = CHARACTERS[this.game.run!.characterId]; this.showTip(formatCharacterPassive(c), portrait.getGlobalPosition().x, portrait.getGlobalPosition().y + 80); });
    portrait.on('pointerout', () => this.hideTip());
    this.hpTextTop = new Text({
      text: '', style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.red2, stroke: { color: PAL.black, width: 4 } },
    });
    this.hpTextTop.position.set(112, 22);
    this.goldText = new Text({
      text: '', style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    this.goldText.position.set(112, 58);
    this.uiLayer.addChild(portrait, this.hpTextTop, this.goldText);

    // 能量球
    const orb = new Sprite(energyOrb());
    orb.anchor.set(0.5);
    orb.scale.set(2.4);
    orb.position.set(ENERGY_POS.x, ENERGY_POS.y);
    this.energyText = new Text({
      text: '', style: { fontSize: 26, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 5 } },
    });
    this.energyText.anchor.set(0.5);
    this.energyText.position.set(ENERGY_POS.x, ENERGY_POS.y + 6);
    this.uiLayer.addChild(orb, this.energyText);

    // Character skill
    const character = CHARACTERS[this.game.run!.characterId];
    this.skillButton = new Container();
    this.skillButton.position.set(ENERGY_POS.x + 145, ENERGY_POS.y - 5);
    const skillBg = new Graphics().roundRect(-62, -48, 124, 96, 10).fill(PAL.bgMid).stroke({ width: 3, color: PAL.gold1 });
    const skillIcon = new Sprite(characterSkillIcon(character.id)); skillIcon.anchor.set(0.5); skillIcon.scale.set(1.8); skillIcon.position.set(0, -8);
    this.skillChargeText = new Text({ text: '', style: { fontSize: 15, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white } });
    this.skillChargeText.anchor.set(0.5); this.skillChargeText.position.set(0, 34);
    this.skillButton.addChild(skillBg, skillIcon, this.skillChargeText);
    this.skillButton.eventMode = 'static'; this.skillButton.cursor = 'pointer';
    this.skillButton.on('pointertap', ev => { ev.stopPropagation(); void this.onSkillTap(); });
    this.skillButton.on('pointerover', () => this.showTip(formatCharacterSkill(character, this.engine.skillCharge, this.engine.skillUsedThisTurn), this.skillButton.getGlobalPosition().x, this.skillButton.getGlobalPosition().y + 50));
    this.skillButton.on('pointerout', () => this.hideTip());
    this.uiLayer.addChild(this.skillButton);

    // 结束回合按钮
    const btn = new Container();
    const btnSpr = new Sprite(pixelButton(160, 56));
    btnSpr.anchor.set(0.5);
    const btnText = new Text({
      text: '结束回合', style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    btnText.anchor.set(0.5);
    btn.addChild(btnSpr, btnText);
    btn.position.set(END_TURN_POS.x, END_TURN_POS.y);
    btn.eventMode = 'static';
    btn.cursor = 'pointer';
    btn.on('pointertap', () => void this.onEndTurn());
    btn.on('pointerdown', () => { btnSpr.texture = pixelButton(160, 56, true); });
    btn.on('pointerup', () => { btnSpr.texture = pixelButton(160, 56); });
    btn.on('pointerupoutside', () => { btnSpr.texture = pixelButton(160, 56); });
    this.uiLayer.addChild(btn);

    // 牌堆计数（左下抽 / 右下弃，弃牌堆可点开列表）
    const pile = (x: number, y: number, label: string): Text => {
      const back = new Sprite(cardFrame('starter', 'skill'));
      back.anchor.set(0.5);
      back.scale.set(0.42);
      back.position.set(x, y);
      const cnt = new Text({
        text: '0', style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 4 } },
      });
      cnt.anchor.set(0.5);
      cnt.position.set(x, y);
      const lab = new Text({
        text: label, style: { fontSize: 14, fontFamily: 'sans-serif', fill: PAL.gray3, stroke: { color: PAL.black, width: 3 } },
      });
      lab.anchor.set(0.5);
      lab.position.set(x, y - 52);
      this.uiLayer.addChild(back, cnt, lab);
      return cnt;
    };
    this.drawCount = pile(DRAW_PILE_POS.x, DRAW_PILE_POS.y, '抽牌堆');
    this.discardCount = pile(DISCARD_PILE_POS.x, DISCARD_PILE_POS.y, '弃牌堆');
    // 弃牌堆点击区域
    const discardHit = new Container();
    discardHit.hitArea = new Rectangle(DISCARD_PILE_POS.x - 35, DISCARD_PILE_POS.y - 45, 70, 90);
    discardHit.eventMode = 'static';
    discardHit.cursor = 'pointer';
    discardHit.on('pointertap', () => this.showDiscardList());
    this.uiLayer.addChild(discardHit);

    // 右上：遗物行 + 药水槽 + 静音
    this.relicRow.position.set(0, 0);
    this.potionRow.position.set(0, 0);
    this.uiLayer.addChild(this.relicRow, this.potionRow);
    const mute = new Text({
      text: isMuted() ? '✕' : '♪', style: { fontSize: 28, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white, stroke: { color: PAL.black, width: 3 } },
    });
    mute.anchor.set(0.5);
    mute.position.set(1568, 32);
    mute.eventMode = 'static';
    mute.cursor = 'pointer';
    mute.on('pointertap', () => {
      setMuted(!isMuted());
      mute.text = isMuted() ? '✕' : '♪';
    });
    this.uiLayer.addChild(mute);

    // 提示文字（选目标模式）
    this.hintText = new Text({
      text: '', style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 4 } },
    });
    this.hintText.anchor.set(0.5);
    this.hintText.position.set(VW / 2, 160);
    this.uiLayer.addChild(this.hintText);

    // 悬浮提示框（共享单例，最顶层）
    this.tooltipBg = new Graphics();
    this.tooltipText = new Text({
      text: '', style: { fontSize: 15, fontFamily: 'sans-serif', fill: PAL.white, wordWrap: true, wordWrapWidth: 280, breakWords: true, lineHeight: 20 },
    });
    this.tooltipText.position.set(10, 8);
    this.tooltip.addChild(this.tooltipBg, this.tooltipText);
    this.tooltip.visible = false;
    this.tooltip.eventMode = 'none';
    this.overlayLayer.addChild(this.tooltip);
  }

  private showTip(text: string, gx: number, gy: number): void {
    this.tooltipText.text = text;
    const w = this.tooltipText.width + 20;
    const h = this.tooltipText.height + 16;
    this.tooltipBg.clear().rect(0, 0, w, h).fill({ color: 0x0a0a12, alpha: 0.92 }).stroke({ width: 2, color: PAL.gold1 });
    const local = this.overlayLayer.toLocal({ x: gx, y: gy });
    this.tooltip.position.set(Math.min(local.x + 16, VW - w - 8), Math.max(8, Math.min(local.y + 16, VH - h - 8)));
    this.tooltip.visible = true;
  }

  private hideTip(): void { this.tooltip.visible = false; }

  // ---------------------------------------------------------------- 刷新
  private refreshAll(): void {
    this.refreshUnitBars();
    this.refreshIntents();
    this.refreshEnergy();
    this.refreshSkill();
    this.refreshPiles();
    this.refreshTopBar();
    this.refreshRelics();
    this.refreshPotions();
    this.refreshHand();
  }

  private refreshUnitBars(): void {
    this.hero.refreshBars(this.engine.player, (t, x, y) => this.showTip(t, x, y), () => this.hideTip());
    for (const e of this.engine.enemies) {
      const v = this.enemyViews.get(e.uid);
      if (v && e.hp > 0) v.refreshBars(e, (t, x, y) => this.showTip(t, x, y), () => this.hideTip());
    }
  }

  private refreshIntents(): void {
    for (const e of this.engine.enemies) {
      if (e.hp <= 0) continue;
      this.enemyViews.get(e.uid)?.refreshIntent(e.intent, this.engine.previewIntentDamage(e));
    }
  }

  private refreshEnergy(): void {
    this.energyText.text = `${this.engine.player.energy}/${this.engine.player.maxEnergy}`;
  }

  private refreshSkill(): void {
    if (!this.skillChargeText) return;
    this.skillChargeText.text = this.engine.skillUsedThisTurn ? '本回合已使用' : `技力 ${this.engine.skillCharge}/${this.engine.skillChargeMax}`;
    this.skillButton.alpha = this.engine.skillCharge >= this.engine.skillChargeMax && !this.engine.skillUsedThisTurn ? 1 : 0.55;
  }

  private refreshPiles(): void {
    this.drawCount.text = String(this.engine.drawPile.length);
    this.discardCount.text = String(this.engine.discardPile.length);
  }

  private refreshTopBar(): void {
    this.hpTextTop.text = `❤ ${Math.max(0, this.engine.player.hp)}/${this.engine.player.maxHp}`;
    const gold = (this.game.run?.gold ?? 0) - this.engine.goldStolen + this.engine.bonusGold;
    this.goldText.text = `◆ ${gold}`;
  }

  private refreshRelics(): void {
    this.relicRow.removeChildren().forEach(c => c.destroy({ children: true }));
    const relics = this.game.run?.relics ?? [];
    relics.forEach((rid, i) => {
      const s = new Sprite(relicIcon(rid));
      s.scale.set(2.2);
      s.position.set(1180 + i * 44, 16);
      s.eventMode = 'static';
      const def = RELICS[rid];
      s.on('pointerover', () => this.showTip(`${def?.name ?? rid}\n${def?.desc ?? ''}`, s.getGlobalPosition().x, s.getGlobalPosition().y + 30));
      s.on('pointerout', () => this.hideTip());
      this.relicRow.addChild(s);
    });
  }

  private refreshPotions(): void {
    this.potionRow.removeChildren().forEach(c => c.destroy({ children: true }));
    for (let i = 0; i < 3; i++) {
      const slot = new Container();
      const bg = new Graphics().rect(-16, -20, 32, 44).fill({ color: 0x000000, alpha: 0.4 }).stroke({ width: 2, color: this.potionTargeting === i ? PAL.gold3 : PAL.stone1 });
      slot.addChild(bg);
      const pid = this.engine.potions[i];
      if (pid) {
        const icon = new Sprite(potionIcon(pid));
        icon.anchor.set(0.5);
        icon.scale.set(2.2);
        slot.addChild(icon);
        const def = POTIONS[pid];
        slot.eventMode = 'static';
        slot.cursor = 'pointer';
        slot.on('pointerover', () => this.showTip(`${def.name}\n${def.desc}`, slot.getGlobalPosition().x, slot.getGlobalPosition().y + 30));
        slot.on('pointerout', () => this.hideTip());
        slot.on('pointertap', () => void this.onPotionTap(i));
      }
      slot.position.set(1200 + i * 48, 90);
      this.potionRow.addChild(slot);
    }
  }

  private refreshHand(): void {
    const str = this.engine.player.statuses.strength ?? 0;
    const dex = this.engine.player.statuses.dexterity ?? 0;
    const weak = (this.engine.player.statuses.weak ?? 0) > 0;
    for (const [uid, v] of this.cardViews) {
      const availability = this.engine.cardAvailability(uid);
      v.refresh(str, dex, weak, availability.ok, this.engine.cardCost(uid), this.selectedCardUid === uid);
    }
    this.layoutHand();
  }

  // ---------------------------------------------------------------- 手牌扇形
  private layoutHand(animate = true): void {
    const hand = this.engine.hand;
    const n = hand.length;
    if (n === 0) return;
    // 卡间角度：5°，≥10 张压缩到总跨度 45°
    const step = Math.min(5, 45 / Math.max(1, n - 1)) * (Math.PI / 180);
    const hoverIdx = this.hoveredUid !== null ? hand.findIndex(c => c.uid === this.hoveredUid) : -1;
    hand.forEach((card, i) => {
      const v = this.cardViews.get(card.uid);
      if (!v || this.drag?.view === v) return;
      const a = (i - (n - 1) / 2) * step;
      let x = HAND_CENTER.x + Math.sin(a) * HAND_RADIUS;
      let y = HAND_CENTER.y + HAND_RADIUS - Math.cos(a) * HAND_RADIUS;
      let rot = a;
      let scale = CARD_SCALE;
      let z = i;
      if (i === hoverIdx || card.uid === this.selectedCardUid) {
        // 扇形边缘的基准 y 更低，若只做相对上移，放大后的第二行描述会越过屏幕底边。
        // 使用与中央卡一致的绝对悬停高度，让不同扇形位置拥有相同的可视区域。
        y = HOVER_Y;
        scale = CARD_SCALE * HOVER_MUL;
        rot = 0;
        z = 100;
      } else if (hoverIdx >= 0) {
        x += i < hoverIdx ? -46 : 46;   // 邻牌避让
      }
      v.base = { x, y, rot, scale };
      v.zIndex = z;
      if (animate) {
        tween(v, { x, y, rotation: rot }, 0.12, { ease: 'quadOut' });
        tween(v.scale, { x: scale, y: scale }, 0.12, { ease: 'quadOut' });
      } else {
        v.snapBase();
      }
    });
  }

  private createCardView(card: CardInstance): CardView {
    const v = new CardView(card);
    const str = this.engine.player.statuses.strength ?? 0;
    const dex = this.engine.player.statuses.dexterity ?? 0;
    const availability = this.engine.cardAvailability(card.uid);
    v.refresh(str, dex, (this.engine.player.statuses.weak ?? 0) > 0, availability.ok, this.engine.cardCost(card.uid), this.selectedCardUid === card.uid);
    v.on('pointerover', () => {
      if (this.busy || this.drag || this.pressedCard) return;
      this.hoveredUid = card.uid;
      this.layoutHand();
    });
    v.on('pointerout', () => {
      if (this.hoveredUid === card.uid) {
        this.hoveredUid = null;
        if (!this.drag) this.layoutHand();
      }
    });
    v.on('pointerdown', ev => {
      if (this.busy || this.drag || this.potionTargeting !== null || this.skillTargeting) return;
      const availability = this.engine.cardAvailability(card.uid);
      if (!availability.ok) { this.showFeedback(actionBlockReasonText(availability.reason)); return; }
      this.pressedCard = { uid: card.uid, startX: ev.global.x, startY: ev.global.y };
    });
    this.cardViews.set(card.uid, v);
    this.handLayer.addChild(v);
    return v;
  }

  // ---------------------------------------------------------------- 拖拽 / 选目标
  private enemyAt(gx: number, gy: number): number | null {
    for (const e of this.engine.enemies) {
      if (e.hp <= 0) continue;
      const v = this.enemyViews.get(e.uid);
      if (!v) continue;
      const b = v.sprite.getBounds();
      if (gx >= b.x - 20 && gx <= b.x + b.width + 20 && gy >= b.y - 20 && gy <= b.y + b.height + 20) return e.uid;
    }
    return null;
  }

  private setTargetHighlights(legal: Set<number>, hovered?: number): void {
    this.dragHoverEnemy = hovered ?? null;
    this.targetHighlight.clear();
    for (const uid of legal) {
      const v = this.enemyViews.get(uid); if (!v) continue;
      const b = v.sprite.getBounds(); const tl = this.unitLayer.toLocal({ x: b.x, y: b.y }); const br = this.unitLayer.toLocal({ x: b.x + b.width, y: b.y + b.height });
      this.targetHighlight.rect(tl.x - 6, tl.y - 6, br.x - tl.x + 12, br.y - tl.y + 12).stroke({ width: uid === hovered ? 5 : 3, color: uid === hovered ? PAL.gold3 : PAL.green3 });
    }
    this.targetHighlight.visible = legal.size > 0;
  }

  private setEnemyHighlight(uid: number | null): void {
    this.setTargetHighlights(uid === null ? new Set() : new Set([uid]), uid ?? undefined);
  }

  private onPointerMove(gx: number, gy: number): void {
    if (!this.drag && this.pressedCard) {
      const dx = gx - this.pressedCard.startX, dy = gy - this.pressedCard.startY;
      if (Math.hypot(dx, dy) >= 8) {
        const view = this.cardViews.get(this.pressedCard.uid);
        if (view) {
          const def = CARDS[view.card.defId];
          this.drag = { view, needsEnemy: def.target === 'enemy' };
          this.selectedCardUid = null; this.hoveredUid = null; view.zIndex = 200;
        }
        this.pressedCard = null;
      }
    }
    if (!this.drag) return;
    const local = this.handLayer.toLocal({ x: gx, y: gy });
    this.drag.view.position.set(local.x, local.y);
    if (this.drag.needsEnemy) {
      const hover = this.enemyAt(gx, gy);
      this.setEnemyHighlight(hover);
      // 悬于敌人上方时卡面半透明，露出目标与红框
      this.drag.view.alpha = hover !== null ? 0.35 : 1;
    } else {
      // 过线即可打出的卡：过线后半透明提示"松手即出"
      this.drag.view.alpha = gy < PLAY_LINE_Y ? 0.6 : 1;
    }
  }

  private async onPointerUp(gx: number, gy: number): Promise<void> {
    if (!this.drag && this.pressedCard) {
      const uid = this.pressedCard.uid; this.pressedCard = null;
      await this.onCardClick(uid); return;
    }
    if (!this.drag) return;
    const { view, needsEnemy } = this.drag;
    this.drag = null;
    view.alpha = 1;
    const target = needsEnemy ? this.enemyAt(gx, gy) : null;
    this.setEnemyHighlight(null);
    const uid = view.card.uid;
    let played = false;
    if (!this.busy) {
      if (needsEnemy && target !== null) {
        played = this.engine.playCard(uid, target);
      } else if (!needsEnemy && gy < PLAY_LINE_Y) {
        played = this.engine.playCard(uid);
      }
    }
    if (played) {
      this.selectedCardUid = null;
      this.busy = true;
      await this.playEvents(this.engine.drain());
      this.busy = false;
      this.refreshAll();
    } else {
      // 弹回扇形
      this.layoutHand();
    }
  }

  private async onCardClick(uid: number): Promise<void> {
    if (this.busy) return;
    const card = this.engine.hand.find(c => c.uid === uid); if (!card) return;
    const availability = this.engine.cardAvailability(uid);
    if (!availability.ok) { this.showFeedback(actionBlockReasonText(availability.reason)); return; }
    const def = CARDS[card.defId];
    if (def.target === 'enemy') {
      this.selectedCardUid = uid;
      this.skillTargeting = false; this.potionTargeting = null;
      this.hintText.text = '请选择一个敌人（右键取消）';
      this.setTargetHighlights(new Set(this.engine.enemies.filter(e => e.hp > 0).map(e => e.uid)));
      this.refreshHand(); return;
    }
    if (this.selectedCardUid === uid) { this.selectedCardUid = null; await this.doPlaySelectedCard(uid); }
    else { this.selectedCardUid = uid; this.hintText.text = '再次点击同一张牌确认打出'; this.refreshHand(); }
  }

  private async doPlaySelectedCard(uid: number, targetUid?: number): Promise<void> {
    const availability = this.engine.cardAvailability(uid, targetUid);
    if (!availability.ok) { this.showFeedback(actionBlockReasonText(availability.reason)); this.refreshHand(); return; }
    if (!this.engine.playCard(uid, targetUid)) { this.showFeedback('请选择一个合法敌人'); return; }
    this.cancelTargeting(); this.busy = true;
    await this.playEvents(this.engine.drain()); this.busy = false; this.refreshAll();
  }

  private legalSkillTargets(): Set<number> {
    const id = this.game.run!.characterId;
    return new Set(this.engine.enemies.filter(e => e.hp > 0 && (id === 'assassin' ? (e.statuses.poison ?? 0) > 0 : (e.statuses.burn ?? 0) > 0)).map(e => e.uid));
  }

  private async onSkillTap(): Promise<void> {
    if (this.busy) { this.showFeedback('结算中，请稍候'); return; }
    const a = this.engine.skillAvailability();
    if (!a.ok) { this.showFeedback(actionBlockReasonText(a.reason)); return; }
    if (this.game.run!.characterId === 'knight') { await this.doUseSkill(); return; }
    this.skillTargeting = !this.skillTargeting;
    this.selectedCardUid = null; this.potionTargeting = null;
    this.hintText.text = this.skillTargeting ? '请选择技能目标（右键取消）' : '';
    this.setTargetHighlights(this.skillTargeting ? this.legalSkillTargets() : new Set());
  }

  private async doUseSkill(targetUid?: number): Promise<void> {
    const a = this.engine.skillAvailability(targetUid);
    if (!a.ok || !this.engine.useCharacterSkill(targetUid)) { this.showFeedback(actionBlockReasonText(a.reason)); return; }
    this.cancelTargeting(); this.busy = true;
    await this.playEvents(this.engine.drain()); this.busy = false; this.refreshAll();
  }

  private showFeedback(text: string): void {
    this.hintText.text = text;
    const expected = text; delay(1, () => { if (!this.hintText.destroyed && this.hintText.text === expected) this.hintText.text = ''; });
  }

  private onEnemyTap(uid: number): void {
    if (this.busy) { this.showFeedback('结算中，请稍候'); return; }
    if (this.skillTargeting) { this.skillTargeting = false; this.setTargetHighlights(new Set()); void this.doUseSkill(uid); return; }
    if (this.selectedCardUid !== null) { const cardUid = this.selectedCardUid; this.selectedCardUid = null; this.setTargetHighlights(new Set()); void this.doPlaySelectedCard(cardUid, uid); return; }
    if (this.potionTargeting !== null) { const idx = this.potionTargeting; this.cancelTargeting(); void this.doUsePotion(idx, uid); }
  }

  private cancelTargeting(): void {
    this.potionTargeting = null;
    this.skillTargeting = false;
    this.selectedCardUid = null;
    this.pressedCard = null;
    this.setTargetHighlights(new Set());
    this.hintText.text = '';
    this.refreshPotions();
    this.refreshHand();
  }

  private async onPotionTap(index: number): Promise<void> {
    if (this.busy || this.drag) return;
    const pid = this.engine.potions[index];
    if (!pid) return;
    if (POTIONS[pid].needsTarget) {
      this.potionTargeting = index;
      this.selectedCardUid = null; this.skillTargeting = false;
      this.setTargetHighlights(new Set(this.engine.enemies.filter(e => e.hp > 0).map(e => e.uid)));
      this.hintText.text = '选择一个目标（右键取消）';
      this.refreshPotions();
      return;
    }
    await this.doUsePotion(index);
  }

  private async doUsePotion(index: number, targetUid?: number): Promise<void> {
    if (!this.engine.usePotion(index, targetUid)) return;
    sfx('heal');
    this.busy = true;
    this.refreshPotions();
    await this.playEvents(this.engine.drain());
    this.busy = false;
    this.refreshAll();
  }

  private async onEndTurn(): Promise<void> {
    if (this.busy || this.drag) return;
    this.cancelTargeting();
    this.hideTip();
    sfx('click');
    this.busy = true;
    this.engine.endTurn();
    await this.playEvents(this.engine.drain());
    this.busy = false;
    this.refreshAll();
  }

  // ---------------------------------------------------------------- 弃牌堆列表弹窗
  private showDiscardList(): void {
    if (this.busy) return;
    const layer = new Container();
    const dim = new Sprite(Texture.WHITE);
    dim.tint = 0x000000;
    dim.alpha = 0.6;
    dim.width = VW;
    dim.height = VH;
    dim.eventMode = 'static';
    layer.addChild(dim);
    const panel = new Sprite(pixelPanel(560, 620));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    layer.addChild(panel);
    const title = new Text({
      text: `弃牌堆（${this.engine.discardPile.length}）`, style: { fontSize: 26, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - 270);
    layer.addChild(title);
    const cards = this.engine.discardPile;
    cards.forEach((c, i) => {
      const def = CARDS[c.defId];
      const t = new Text({
        text: `${def.name}${c.upgraded ? '+' : ''}`,
        style: { fontSize: 19, fontFamily: 'sans-serif', fill: def.type === 'attack' ? PAL.red2 : def.type === 'skill' ? PAL.blue3 : PAL.purple3 },
      });
      const col = Math.floor(i / 12);
      t.position.set(VW / 2 - 240 + col * 180, VH / 2 - 225 + (i % 12) * 36);
      layer.addChild(t);
    });
    if (cards.length === 0) {
      const empty = new Text({ text: '（空）', style: { fontSize: 20, fontFamily: 'sans-serif', fill: PAL.gray3 } });
      empty.anchor.set(0.5);
      empty.position.set(VW / 2, VH / 2);
      layer.addChild(empty);
    }
    dim.on('pointertap', () => layer.destroy({ children: true }));
    this.overlayLayer.addChild(layer);
  }

  // ---------------------------------------------------------------- 事件流播放器
  private async playEvents(events: CombatEvent[]): Promise<void> {
    for (const ev of events) {
      switch (ev.kind) {
        case 'combatStart':
          break;   // 视图已在 onEnter 构建
        case 'turnStart':
          if (ev.who === 'player') {
            await showBanner(this, `你的回合 ${ev.turn}`, 'turn');
            this.refreshHand();
          } else {
            await showBanner(this, '敌方回合', 'turn');
          }
          break;
        case 'draw':
          await this.animateDraw(ev.card);
          break;
        case 'playCard':
          this.hero.setPose('action');
          await this.animatePlay(ev.card, ev.targetUid);
          this.hero.setPose('idle');
          break;
        case 'damage': {
          const pos = this.unitPos(ev.target);
          if (ev.fx === 'slash') await this.fx.slash(pos.x, pos.y);
          else if (ev.fx === 'heavy') await this.fx.slash(pos.x, pos.y, true);
          else if (ev.fx === 'fire') await this.fx.fire(pos.x, pos.y);
          else if (ev.fx === 'poison') await this.fx.poisonCloud(pos.x, pos.y);
          else if (ev.fx === 'magic') await this.fx.magic(pos.x, pos.y);
          this.flashWhite(ev.target);
          sfx('hurt');
          const hpLoss = ev.amount - ev.blocked;
          void this.fx.floatText(pos.x, pos.y - 80, `${hpLoss}`, hpLoss >= 15 ? 'crit' : 'damage');
          if (ev.blocked > 0) void this.fx.floatText(pos.x - 50, pos.y - 40, `${ev.blocked}`, 'block');
          this.refreshUnitBars();
          this.refreshTopBar();
          this.refreshIntents();      // 玩家掉血 → 敌人意图伤害可能受易伤影响，顺带刷新
          await wait(0.08);
          break;
        }
        case 'block': {
          if (ev.amount > 0) {
            const pos = this.unitPos(ev.target);
            void this.fx.floatText(pos.x + 30, pos.y - 70, `+${ev.amount}`, 'block');
            await this.fx.shieldFlash(pos.x, pos.y - 40);
          }
          this.refreshUnitBars();
          break;
        }
        case 'status': {
          const pos = this.unitPos(ev.target);
          const meta = STATUS_META[ev.status];
          if (ev.amount > 0) {
            void this.fx.floatText(pos.x, pos.y - 90, `${meta.name}+${ev.amount}`, meta.bad ? 'poison' : 'heal');
            await wait(0.2);
          }
          this.refreshUnitBars();
          this.refreshIntents();
          this.refreshHand();
          break;
        }
        case 'heal': {
          const pos = this.unitPos(ev.target);
          if (ev.amount > 0) {
            void this.fx.floatText(pos.x, pos.y - 80, `+${ev.amount}`, 'heal');
            await this.fx.healGlow(pos.x, pos.y - 40);
          }
          this.refreshUnitBars();
          this.refreshTopBar();
          break;
        }
        case 'die': {
          const v = this.enemyViews.get(ev.uid);
          if (v) {
            v.setPose('dead');
            tween(v, { alpha: 0 }, 0.3);          // 血条/状态行随溶解淡出
            await this.fx.dissolve(v.sprite);
            v.destroy({ children: true });
            this.enemyViews.delete(ev.uid);
          }
          break;
        }
        case 'enemyMove': {
          // 敌人前顶 40px 再回（与其后续 damage 事件衔接）
          const v = this.enemyViews.get(ev.uid);
          if (v) {
            v.setPose('action');
            await tweenAsync(v, { x: v.baseX - 40 }, 0.12, { ease: 'quadOut' });
            tween(v, { x: v.baseX }, 0.25, { ease: 'backOut' });
            delay(0.25, () => { if (!v.destroyed) v.setPose('idle'); });
          }
          break;
        }
        case 'intent':
          this.refreshIntents();
          break;
        case 'energy':
          this.refreshEnergy();
          this.refreshHand();
          break;
        case 'skillCharge':
        case 'combo':
        case 'focus':
          this.refreshSkill();
          this.refreshHand();
          break;
        case 'characterPassive': {
          const character = CHARACTERS[ev.characterId];
          const pos = ev.targetUid !== undefined ? this.unitPos(ev.targetUid) : this.unitPos('player');
          void this.fx.floatText(pos.x, pos.y - 120, character.passive.name, 'heal');
          await wait(0.15);
          break;
        }
        case 'characterSkill': {
          const pos = ev.targetUid !== undefined ? this.unitPos(ev.targetUid) : this.unitPos('player');
          if (ev.characterId === 'knight') await this.fx.shieldFlash(pos.x, pos.y - 40);
          else if (ev.characterId === 'assassin') await this.fx.poisonCloud(pos.x, pos.y);
          else await this.fx.magic(pos.x, pos.y);
          this.refreshSkill();
          break;
        }
        case 'goldGained': {
          sfx('coin');
          const pos = this.unitPos('player');
          void this.fx.floatText(pos.x, pos.y - 110, `+${ev.amount}金币`, 'heal');
          this.refreshTopBar();
          await wait(0.2);
          break;
        }
        case 'shuffle': {
          sfx('draw');
          // 弃牌堆数字缩零 + 抽牌堆弹跳
          this.refreshPiles();
          this.drawCount.scale.set(1.6);
          tween(this.drawCount.scale, { x: 1, y: 1 }, 0.25, { ease: 'backOut' });
          await wait(0.2);
          break;
        }
        case 'discard':
          await this.animateDiscard(ev.card);
          break;
        case 'exhaust':
          await this.animateExhaust(ev.card);
          break;
        case 'summon': {
          const e = this.engine.enemies.find(x => x.uid === ev.uid);
          if (e) {
            const v = this.spawnEnemyView(e);
            v.alpha = 0;
            v.scale.set(0.3);
            sfx('roar');
            await Promise.all([
              tweenAsync(v, { alpha: 1 }, 0.3),
              tweenAsync(v.scale, { x: 1, y: 1 }, 0.3, { ease: 'backOut' }),
            ]);
            v.refreshBars(e, (t, x, y) => this.showTip(t, x, y), () => this.hideTip());
            v.refreshIntent(e.intent, this.engine.previewIntentDamage(e));
          }
          break;
        }
        case 'goldStolen': {
          sfx('coin');
          const pos = this.unitPos('player');
          void this.fx.floatText(pos.x, pos.y - 100, `-${ev.amount}`, 'poison');
          this.refreshTopBar();
          await wait(0.2);
          break;
        }
        case 'phase':
          await showBanner(this, ev.name, 'boss');
          break;
        case 'win': {
          this.syncRunState();
          // 触发 onCombatEnd 遗物钩子（如 healingCharm 战后回血）
          const run = this.game.run;
          if (run) {
            const { RELICS } = await import('../data/relics');
            for (const rid of run.relics) RELICS[rid]?.onCombatEnd?.(run);
          }
          run?.save();
          await showBanner(this, '战斗胜利！', 'victory');
          this.game.goto('reward', { kind: this.kind, goldStolen: this.engine.goldStolen });
          return;
        }
        case 'lose': {
          this.syncRunState();
          sfx('lose');
          await wait(0.6);
          this.game.goto('gameover', { win: false });
          return;
        }
      }
    }
  }

  /** 战斗结果同步回 RunState：HP / 剩余药水 / 被偷金币。奖励金币/卡由 reward 场景发放 */
  private syncRunState(): void {
    const run = this.game.run;
    if (!run) return;
    run.hp = Math.max(0, this.engine.player.hp);
    run.potions = [...this.engine.potions];
    run.gold = Math.max(0, run.gold - this.engine.goldStolen + this.engine.bonusGold);
  }

  // ---------------------------------------------------------------- 卡牌动画
  private async animateDraw(card: CardInstance): Promise<void> {
    sfx('draw');
    const v = this.createCardView(card);
    v.position.set(DRAW_PILE_POS.x, DRAW_PILE_POS.y);
    v.scale.set(0.3);
    v.rotation = -0.4;
    this.refreshPiles();
    this.layoutHand();   // 全手牌（含新卡）滑到新基准位
    await wait(0.15);
  }

  private async animatePlay(card: CardInstance, targetUid?: number): Promise<void> {
    const v = this.cardViews.get(card.uid);
    this.cardViews.delete(card.uid);
    this.refreshEnergy();
    if (!v) return;
    sfx('click');
    const to = targetUid !== undefined ? this.unitPos(targetUid) : { x: VW / 2, y: 420 };
    const local = this.handLayer.toLocal(this.unitLayer.toGlobal(to));
    v.zIndex = 300;
    await Promise.all([
      tweenAsync(v, { x: local.x, y: local.y, rotation: 0, alpha: 0.15 }, 0.22, { ease: 'quadIn' }),
      tweenAsync(v.scale, { x: 0.5, y: 0.5 }, 0.22, { ease: 'quadIn' }),
    ]);
    v.destroy({ children: true });
    this.layoutHand();
  }

  private async animateDiscard(card: CardInstance): Promise<void> {
    this.refreshPiles();
    const v = this.cardViews.get(card.uid);
    if (!v) return;                       // 打出的牌已在 animatePlay 销毁
    this.cardViews.delete(card.uid);
    void tweenAsync(v, { x: DISCARD_PILE_POS.x, y: DISCARD_PILE_POS.y, rotation: 0.4, alpha: 0.4 }, 0.18, { ease: 'quadIn' })
      .then(() => { v.destroy({ children: true }); this.refreshPiles(); });
    await wait(0.05);                     // 多张弃牌呈瀑布错峰
  }

  private async animateExhaust(card: CardInstance): Promise<void> {
    const v = this.cardViews.get(card.uid);
    if (!v) return;
    this.cardViews.delete(card.uid);
    sfx('fire');
    await Promise.all([
      tweenAsync(v, { y: v.y - 60, alpha: 0 }, 0.35, { ease: 'quadOut' }),
      tweenAsync(v.scale, { x: v.scale.x * 1.2, y: v.scale.y * 1.2 }, 0.35),
    ]);
    v.destroy({ children: true });
    this.layoutHand();
  }

  // ---------------------------------------------------------------- 受击闪白
  private flashWhite(target: 'player' | number): void {
    const v = target === 'player' ? this.hero : this.enemyViews.get(target);
    if (!v) return;
    v.sprite.tint = 0xff9999;
    v.sprite.alpha = 0.75;
    delay(0.1, () => {
      if (!v.sprite.destroyed) {
        v.sprite.tint = 0xffffff;
        v.sprite.alpha = 1;
      }
    });
  }

  // ---------------------------------------------------------------- 每帧
  override update(dt: number): void {
    this.t += dt;
    this.fx.update(dt);
    this.ambient.update(dt);
    // 待机呼吸（sin 浮动 ±4）；dissolve 会先行销毁 sprite，需双重判活
    if (!this.hero.sprite.destroyed) {
      this.hero.sprite.y = Math.sin(this.t * 2 + this.hero.breathe) * 4;
    }
    for (const v of this.enemyViews.values()) {
      if (!v.destroyed && !v.sprite.destroyed) v.sprite.y = Math.sin(this.t * 2 + v.breathe) * 4;
    }
    // 火把火焰粒子（低频持续）
    this.torchTimer -= dt;
    if (this.torchTimer <= 0) {
      this.torchTimer = 0.09;
      for (const tp of TORCH_POINTS) {
        this.ambient.emit({
          x: tp.x + (Math.random() * 10 - 5), y: tp.y,
          count: 2,
          colors: [PAL.orange1, PAL.orange2, PAL.yellow1, PAL.red2],
          speed: [20, 70],
          life: [0.4, 0.9],
          size: [2, 5],
          gravity: -120,
          spread: [-Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4],
        });
      }
    }
    // 浮尘粒子
    this.dustTimer -= dt;
    if (this.dustTimer <= 0) {
      this.dustTimer = 0.5;
      this.ambient.emit({
        x: Math.random() * VW, y: Math.random() * 500 + 100,
        count: 1,
        colors: [PAL.stone3, PAL.gray3],
        speed: [4, 16],
        life: [2, 4],
        size: [2, 3],
        gravity: 3,
      });
    }
  }
}
