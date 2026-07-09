import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { heroSprites, enemySprites, type UnitSprites } from '../art/sprites';
import { cardIllustration } from '../art/cardArt';
import {
  cardFrame, energyOrb, intentIcon, statusIcon, nodeIcon, relicIcon, potionIcon,
  pixelButton, pixelPanel, heroPortrait, combatBackground, mapBackground,
  ILLUS_WINDOW, FRAME_W,
} from '../art/uiArt';
import { CARDS } from '../data/cards';
import { RELICS } from '../data/relics';
import { POTIONS } from '../data/potions';
import type { CardType, IntentKind, NodeType, Rarity, StatusId } from '../core/types';
import { FxLayer } from '../fx/effects';
import { showBanner } from '../fx/banner';

// 开发用美术画廊，四页：
//   1. 单位精灵（Task 10）  2. 卡框 + 合成卡  3. 全部图标 / 按钮 / 面板 / 背景缩略
//   4. 特效试验场（Task 12：木桩 + 按键触发各特效 + 泄漏计数器）
// ← → 键或屏幕按钮翻页。后续会被真实场景替换路由。

interface Cell {
  id: string;
  name: string;
  cx: number;
  baseline: number;
}

const ROW_A = 340;
const ROW_B = 810;

const CELLS: Cell[] = [
  { id: 'hero', name: '灰烬骑士', cx: 133, baseline: ROW_A },
  { id: 'slime', name: '腐液史莱姆', cx: 400, baseline: ROW_A },
  { id: 'slimeSmall', name: '小史莱姆', cx: 666, baseline: ROW_A },
  { id: 'bandit', name: '地穴盗贼', cx: 933, baseline: ROW_A },
  { id: 'cultist', name: '暗誓狂信徒', cx: 1200, baseline: ROW_A },
  { id: 'mushroom', name: '孢子蘑菇怪', cx: 1466, baseline: ROW_A },
  { id: 'skeleton', name: '白骨卫兵', cx: 160, baseline: ROW_B },
  { id: 'bats', name: '嗜血蝠群', cx: 480, baseline: ROW_B },
  { id: 'stoneGuard', name: '石像守卫', cx: 800, baseline: ROW_B },
  { id: 'bloodMage', name: '血法师', cx: 1120, baseline: ROW_B },
  { id: 'abyssLord', name: '深渊主宰', cx: 1440, baseline: ROW_B },
];

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare'];
const TYPES: CardType[] = ['attack', 'skill', 'power'];
const RARITY_CN: Record<string, string> = { starter: '初始', common: '普通·铜', uncommon: '罕见·银', rare: '稀有·金' };
const TYPE_CN: Record<CardType, string> = { attack: '攻击', skill: '技能', power: '能力' };
const INTENTS: IntentKind[] = ['attack', 'multiattack', 'defend', 'buff', 'debuff', 'summon', 'unknown'];
const INTENT_CN: Record<IntentKind, string> = {
  attack: '攻击', multiattack: '连击', defend: '防御', buff: '增益', debuff: '削弱', summon: '召唤', unknown: '未知',
};
const STATUSES: StatusId[] = ['strength', 'dexterity', 'weak', 'vulnerable', 'poison', 'burn', 'regen', 'thorns', 'ritual', 'metallicize', 'barricade', 'demonForm'];
const STATUS_CN: Record<StatusId, string> = {
  strength: '力量', dexterity: '敏捷', weak: '虚弱', vulnerable: '易伤', poison: '中毒', burn: '灼烧',
  regen: '再生', thorns: '荆棘', ritual: '仪式', metallicize: '金属化', barricade: '街垒', demonForm: '恶魔形态',
};
const NODES: NodeType[] = ['combat', 'elite', 'event', 'rest', 'shop', 'treasure', 'boss'];
const NODE_CN: Record<NodeType, string> = {
  combat: '战斗', elite: '精英', event: '事件', rest: '篝火', shop: '商店', treasure: '宝箱', boss: '首领',
};
/** 第二页展示的 12 张代表卡（覆盖各稀有度/类型） */
const SAMPLE_CARDS = [
  'strike', 'defend', 'bash', 'cleave', 'poisonStab', 'shrugItOff',
  'whirlwind', 'ghostArmor', 'inflame', 'demonForm', 'bludgeon', 'offering',
];

export class GalleryScene extends Scene {
  private pages: Container[] = [];
  private page = 0;
  private pageLabel!: Text;
  private fx!: FxLayer;
  private fxCounter!: Text;
  private floatKindIdx = 0;
  private bannerIdx = 0;
  private onKey = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft') this.flip(-1);
    else if (e.key === 'ArrowRight') this.flip(1);
    else if (this.page === 3) this.triggerFx(e.key);
  };

  onEnter(): void {
    this.addChild(new Graphics().rect(0, 0, VW, VH).fill(PAL.bgDark));

    this.pages = [this.buildUnitsPage(), this.buildCardsPage(), this.buildIconsPage(), this.buildFxPage()];
    for (const pg of this.pages) this.addChild(pg);

    // —— 页脚翻页条 ——
    this.pageLabel = new Text({
      text: '',
      style: { fill: PAL.gold3, fontSize: 20, fontFamily: 'sans-serif' },
    });
    this.pageLabel.anchor.set(0.5);
    this.pageLabel.position.set(VW / 2, VH - 26);
    this.addChild(this.pageLabel);
    this.addPageButton(VW / 2 - 350, VH - 26, '← 上一页', () => this.flip(-1));
    this.addPageButton(VW / 2 + 350, VH - 26, '下一页 →', () => this.flip(1));

    window.addEventListener('keydown', this.onKey);
    this.show(0);
  }

  onExit(): void {
    window.removeEventListener('keydown', this.onKey);
  }

  private flip(d: number): void {
    this.show((this.page + d + this.pages.length) % this.pages.length);
  }

  private show(i: number): void {
    this.page = i;
    this.pages.forEach((pg, k) => (pg.visible = k === i));
    const names = ['单位精灵', '卡框与合成卡', '图标与界面元素', '特效试验场'];
    this.pageLabel.text = `第 ${i + 1}/${this.pages.length} 页 · ${names[i]}（← → 翻页）`;
  }

  private addPageButton(cx: number, cy: number, label: string, onTap: () => void): void {
    const btn = new Container();
    const normal = new Sprite(pixelButton(38, 9));
    const pressed = new Sprite(pixelButton(38, 9, true));
    normal.scale.set(3);
    pressed.scale.set(3);
    pressed.visible = false;
    const txt = new Text({
      text: label,
      style: { fill: PAL.gold3, fontSize: 17, fontFamily: 'sans-serif' },
    });
    txt.anchor.set(0.5);
    txt.position.set(57, 13.5);
    btn.addChild(normal, pressed, txt);
    btn.pivot.set(57, 13.5);
    btn.position.set(cx, cy);
    btn.eventMode = 'static';
    btn.cursor = 'pointer';
    btn.on('pointerdown', () => {
      normal.visible = false;
      pressed.visible = true;
    });
    const release = (): void => {
      normal.visible = true;
      pressed.visible = false;
    };
    btn.on('pointerup', () => {
      release();
      onTap();
    });
    btn.on('pointerupoutside', release);
    this.addChild(btn);
  }

  private title(pg: Container, text: string): void {
    const t = new Text({
      text,
      style: { fill: PAL.gold3, fontSize: 30, fontFamily: 'sans-serif', fontWeight: 'bold' },
    });
    t.anchor.set(0.5, 0);
    t.position.set(VW / 2, 20);
    pg.addChild(t);
  }

  private caption(pg: Container, text: string, cx: number, y: number, size = 15, color: number = PAL.gray3): void {
    const t = new Text({ text, style: { fill: color, fontSize: size, fontFamily: 'sans-serif' } });
    t.anchor.set(0.5, 0);
    t.position.set(cx, y);
    pg.addChild(t);
  }

  // ---------------------------------------------------------------- 页1：单位精灵（原样保留）
  private buildUnitsPage(): Container {
    const pg = new Container();
    this.title(pg, '像素尖塔 · 单位精灵画廊（32 色 / 3x）');

    const floors = new Graphics();
    for (const cell of CELLS) {
      floors.rect(cell.cx - 72, cell.baseline + 2, 144, 2).fill(PAL.stone2);
    }
    pg.addChild(floors);

    for (const cell of CELLS) {
      const unit: UnitSprites = cell.id === 'hero' ? heroSprites() : enemySprites(cell.id);
      const sp = new Sprite(unit.idle);
      sp.anchor.set(0.5, 1);
      sp.scale.set(unit.scale);
      sp.position.set(cell.cx, cell.baseline);
      pg.addChild(sp);

      this.caption(pg, cell.name, cell.cx, cell.baseline + 12, 20);
      this.caption(pg, `${cell.id} ${unit.idle.width}×${unit.idle.height} @${unit.scale}x`, cell.cx, cell.baseline + 38, 13, PAL.gray2);
    }
    return pg;
  }

  // ---------------------------------------------------------------- 页2：卡框 + 合成卡
  /** 合成卡：卡框 + 插画贴入窗口（+ 名称文本），整体 scale 缩放 */
  private assembledCard(id: string, scale: number): Container {
    const card = new Container();
    const data = CARDS[id];
    const frame = new Sprite(cardFrame(data?.rarity ?? 'common', data?.type ?? 'attack'));
    const illus = new Sprite(cardIllustration(id));
    illus.position.set(ILLUS_WINDOW.x, ILLUS_WINDOW.y);
    illus.scale.set(ILLUS_WINDOW.w / illus.texture.width);
    const name = new Text({
      text: data?.name ?? id,
      style: { fill: PAL.white, fontSize: 11, fontFamily: 'sans-serif', fontWeight: 'bold' },
    });
    name.anchor.set(0.5);
    name.position.set(FRAME_W / 2 + 8, 15);
    const cost = new Text({
      text: String(data?.cost ?? 1),
      style: { fill: PAL.white, fontSize: 13, fontFamily: 'sans-serif', fontWeight: 'bold' },
    });
    cost.anchor.set(0.5);
    cost.position.set(15, 15);
    card.addChild(frame, illus, name, cost);
    card.scale.set(scale);
    return card;
  }

  private buildCardsPage(): Container {
    const pg = new Container();
    this.title(pg, '像素尖塔 · 卡框三档 × 三类型 + 合成卡样例');

    // 顶行：9 个空卡框（rarity × type），scale 1.1
    const fs = 1.1;
    for (let ri = 0; ri < RARITIES.length; ri++) {
      for (let ti = 0; ti < TYPES.length; ti++) {
        const i = ri * 3 + ti;
        const x = 105 + i * 158;
        const sp = new Sprite(cardFrame(RARITIES[ri], TYPES[ti]));
        sp.scale.set(fs);
        sp.position.set(x, 70);
        pg.addChild(sp);
        this.caption(pg, `${RARITY_CN[RARITIES[ri]]}·${TYPE_CN[TYPES[ti]]}`, x + (120 * fs) / 2, 70 + 168 * fs + 4);
      }
    }

    // 下方两行：12 张合成卡，scale 1.55
    const cs = 1.55;
    const cw = 120 * cs;
    for (let i = 0; i < SAMPLE_CARDS.length; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const x = 70 + col * (cw + 65);
      const y = 300 + row * (168 * cs + 22);
      const card = this.assembledCard(SAMPLE_CARDS[i], cs);
      card.position.set(x, y);
      pg.addChild(card);
    }
    return pg;
  }

  // ---------------------------------------------------------------- 页3：图标 / 按钮 / 面板 / 背景
  private icon(pg: Container, texGetter: () => Sprite, name: string, cx: number, cy: number): void {
    const sp = texGetter();
    sp.anchor.set(0.5, 1);
    sp.position.set(cx, cy);
    pg.addChild(sp);
    this.caption(pg, name, cx, cy + 6, 14);
  }

  private buildIconsPage(): Container {
    const pg = new Container();
    this.title(pg, '像素尖塔 · 图标与界面元素');

    // —— 行1：意图 7（4x）——
    this.caption(pg, '意图', 40, 96, 18, PAL.gold2);
    INTENTS.forEach((k, i) => {
      this.icon(pg, () => {
        const s = new Sprite(intentIcon(k));
        s.scale.set(4);
        return s;
      }, INTENT_CN[k], 130 + i * 100, 130);
    });

    // —— 行1右：节点 7（4x）——
    this.caption(pg, '地图节点', 880, 96, 18, PAL.gold2);
    NODES.forEach((n, i) => {
      this.icon(pg, () => {
        const s = new Sprite(nodeIcon(n));
        s.scale.set(4);
        return s;
      }, NODE_CN[n], 990 + i * 90, 145);
    });

    // —— 行2：状态 12（4x）——
    this.caption(pg, '状态', 40, 216, 18, PAL.gold2);
    STATUSES.forEach((st, i) => {
      this.icon(pg, () => {
        const s = new Sprite(statusIcon(st));
        s.scale.set(4);
        return s;
      }, STATUS_CN[st], 140 + i * 92, 246);
    });

    // —— 行3：遗物 15（4x）——
    this.caption(pg, '遗物', 40, 330, 18, PAL.gold2);
    Object.values(RELICS).forEach((r, i) => {
      this.icon(pg, () => {
        const s = new Sprite(relicIcon(r.id));
        s.scale.set(4);
        return s;
      }, r.name, 140 + i * 97, 366);
    });

    // —— 行4：药水 5 + 能量球 + 头像 + 按钮 + 面板 ——
    this.caption(pg, '药水', 40, 448, 18, PAL.gold2);
    Object.values(POTIONS).forEach((po, i) => {
      this.icon(pg, () => {
        const s = new Sprite(potionIcon(po.id));
        s.scale.set(4);
        return s;
      }, po.name, 140 + i * 100, 492);
    });
    this.icon(pg, () => {
      const s = new Sprite(energyOrb());
      s.scale.set(2);
      return s;
    }, '能量球', 700, 496);
    this.icon(pg, () => {
      const s = new Sprite(heroPortrait());
      s.scale.set(3);
      return s;
    }, '头像', 810, 496);
    const bn = new Sprite(pixelButton(52, 14));
    bn.scale.set(3);
    bn.position.set(880, 430);
    const bp = new Sprite(pixelButton(52, 14, true));
    bp.scale.set(3);
    bp.position.set(880, 480);
    pg.addChild(bn, bp);
    this.caption(pg, '按钮 常态/按下', 958, 528, 14);
    const panel = new Sprite(pixelPanel(120, 34));
    panel.scale.set(3);
    panel.position.set(1090, 428);
    pg.addChild(panel);
    this.caption(pg, '深色面板', 1270, 536, 14);

    // —— 行5：背景缩略（0.28x）——
    const combat = combatBackground();
    combat.scale.set(0.28);
    combat.position.set(160, 580);
    const map = mapBackground();
    map.scale.set(0.28);
    map.position.set(700, 580);
    pg.addChild(combat, map);
    const border = new Graphics()
      .rect(160, 580, 1600 * 0.28, 900 * 0.28).stroke({ width: 2, color: PAL.gold1 })
      .rect(700, 580, 1600 * 0.28, 900 * 0.28).stroke({ width: 2, color: PAL.gold1 });
    pg.addChild(border);
    this.caption(pg, '战斗背景（石壁/立柱/火把座/地砖）', 160 + 224, 838, 15);
    this.caption(pg, '地图背景（羊皮纸）', 700 + 224, 838, 15);

    // 空白处放一张放大插画窗口对位示意
    const demo = this.assembledCard('reaper', 1.7);
    demo.position.set(1360, 566);
    pg.addChild(demo);
    this.caption(pg, '合成卡放大（收割）', 1360 + 102, 542, 15);
    return pg;
  }

  // ---------------------------------------------------------------- 页4：特效试验场（Task 12）
  private static readonly FX_TARGET = { x: 800, y: 430 };

  private buildFxPage(): Container {
    const pg = new Container();
    this.title(pg, '像素尖塔 · 特效试验场');

    const { x, y } = GalleryScene.FX_TARGET;
    // 木桩：史莱姆 + 地面线
    const floor = new Graphics().rect(x - 90, y + 2, 180, 2).fill(PAL.stone2);
    pg.addChild(floor);
    const unit = enemySprites('slime');
    const dummy = new Sprite(unit.idle);
    dummy.anchor.set(0.5, 1);
    dummy.scale.set(unit.scale);
    dummy.position.set(x, y);
    pg.addChild(dummy);

    // 快捷键说明
    const lines = [
      '1 刀光    2 重击(hitStop)    3 火焰    4 毒云    5 魔法汇聚    6 护盾',
      '7 能力升腾    8 死亡溶解    9 飘字(循环5种)    0 治疗    Q 金币    W 横幅(循环3种)',
    ];
    lines.forEach((s, i) => this.caption(pg, s, VW / 2, 90 + i * 30, 20, PAL.gold3));

    // 泄漏计数器：FxLayer 子对象数（粒子容器算 1）+ 粒子数，每帧刷新
    this.fxCounter = new Text({
      text: '',
      style: { fill: PAL.gray3, fontSize: 18, fontFamily: 'monospace' },
    });
    this.fxCounter.position.set(40, VH - 90);
    pg.addChild(this.fxCounter);

    // 特效层放在木桩之上
    this.fx = new FxLayer(this.game.app);
    pg.addChild(this.fx);
    return pg;
  }

  private triggerFx(key: string): void {
    const { x, y } = GalleryScene.FX_TARGET;
    const cx = x, cy = y - 50;                      // 木桩身体中心
    switch (key) {
      case '1': void this.fx.slash(cx, cy); break;
      case '2': void this.fx.slash(cx, cy, true); break;
      case '3': void this.fx.fire(cx, cy); break;
      case '4': void this.fx.poisonCloud(cx, cy); break;
      case '5': void this.fx.magic(cx, cy); break;
      case '6': void this.fx.shieldFlash(cx, cy); break;
      case '7': void this.fx.powerSurge(cx, cy); break;
      case '8': {
        // 溶解一个临时史莱姆副本（保留主木桩）
        const unit = enemySprites('slime');
        const s = new Sprite(unit.idle);
        s.anchor.set(0.5, 1);
        s.scale.set(unit.scale);
        s.position.set(x + 180, y);
        this.pages[3].addChild(s);
        void this.fx.dissolve(s);
        break;
      }
      case '9': {
        const kinds = ['damage', 'crit', 'block', 'heal', 'poison'] as const;
        const texts = ['12', '25!', '+8', '+6', '3'];
        const i = this.floatKindIdx++ % kinds.length;
        void this.fx.floatText(cx, cy - 30, texts[i], kinds[i]);
        break;
      }
      case '0': void this.fx.healGlow(cx, cy); break;
      case 'q': case 'Q': void this.fx.coinBurst(cx, cy); break;
      case 'w': case 'W': {
        const styles = ['boss', 'turn', 'victory'] as const;
        const texts = ['深渊主宰', '你的回合', '战斗胜利'];
        const i = this.bannerIdx++ % styles.length;
        void showBanner(this.pages[3], texts[i], styles[i]);
        break;
      }
    }
  }

  override update(dt: number): void {
    if (!this.fx) return;
    this.fx.update(dt);
    if (this.page === 3) {
      // 基线为 1（内部 ParticleSystem 常驻）；触发 50 次后应回落到 1
      this.fxCounter.text =
        `FxLayer.children = ${this.fx.children.length}（基线 1）  粒子 = ${this.fx.children[0]?.children.length ?? 0}（基线 0）`;
    }
  }
}
