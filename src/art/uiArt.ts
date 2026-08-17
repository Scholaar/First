import { Container, Sprite, Texture } from 'pixi.js';
import type { CardType, CharacterId, IntentKind, NodeType, Rarity, StatusId } from '../core/types';
import { PAL } from './palette';
import { PixelCanvas } from './pixel';
import { disc, flame, halo, ring, spark, stamp } from './cardArt';
import { characterPainters } from './sprites';

// 全套 UI 像素美术：整卡框 / 能量球 / 意图·状态·节点·遗物·药水图标 / 石质按钮 /
// 深色面板 / 战斗与地图背景 / 主角头像。
// paintXxx 导出裸画布工厂（node 测试与 PNG 预览，不触碰 DOM）；
// 同名无 paint 前缀的函数在浏览器侧生成 nearest 纹理并按 key 缓存；
// 背景类返回全新 Container（场景自持有、自销毁），内部纹理仍走缓存。

// ---------------------------------------------------------------- 卡框布局常量
// 供战斗/奖励场景对位（内部分辨率坐标，卡框整体 120×168）：
export const FRAME_W = 120;
export const FRAME_H = 168;
/** 插画窗口内沿：x∈[8,112) × y∈[26,104)，即 104×78。64×48 的 cardIllustration 等比 ×1.625（=104/64）恰好铺满 */
export const ILLUS_WINDOW = { x: 8, y: 26, w: 104, h: 78 } as const;
/** 名称条（文本区）内沿 */
export const NAME_BAR = { x: 30, y: 7, w: 84, h: 16 } as const;
/** 描述区内沿 */
export const DESC_AREA = { x: 8, y: 108, w: 104, h: 52 } as const;
/** 费用宝石座圆心与半径 */
export const COST_GEM = { cx: 15, cy: 15, r: 11 } as const;

// ---------------------------------------------------------------- 局部助手
/** 水平翻转字符画 */
function flipH(art: string[]): string[] {
  return art.map(r => [...r].reverse().join(''));
}
/** 垂直翻转字符画 */
function flipV(art: string[]): string[] {
  return [...art].reverse();
}

/** 切角矩形填充（corner=切角尺寸） */
function chamferRect(p: PixelCanvas, x0: number, y0: number, w: number, h: number, cut: number, c: number): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const dx = Math.min(x - x0, x0 + w - 1 - x);
      const dy = Math.min(y - y0, y0 + h - 1 - y);
      if (dx + dy >= cut) p.px(x, y, c);
    }
  }
}

/** 1px 空心矩形 */
function frameRect(p: PixelCanvas, x0: number, y0: number, w: number, h: number, c: number): void {
  p.rect(x0, y0, w, 1, c);
  p.rect(x0, y0 + h - 1, w, 1, c);
  p.rect(x0, y0, 1, h, c);
  p.rect(x0 + w - 1, y0, 1, h, c);
}

// ---------------------------------------------------------------- 整卡框 120×168
const TIER = {
  bronze: { base: PAL.bronze, light: PAL.skin2, dark: PAL.gold1 },
  silver: { base: PAL.silver, light: PAL.white, dark: PAL.gray2 },
  gold: { base: PAL.gold2, light: PAL.gold3, dark: PAL.gold1 },
} as const;
const TYPE_COLOR: Record<CardType, { base: number; light: number }> = {
  attack: { base: PAL.red1, light: PAL.red2 },
  skill: { base: PAL.blue1, light: PAL.blue2 },
  power: { base: PAL.purple1, light: PAL.purple2 },
};

export function paintCardFrame(rarity: Rarity, type: CardType): PixelCanvas {
  const p = new PixelCanvas(FRAME_W, FRAME_H);
  const tier = rarity === 'rare' ? TIER.gold : rarity === 'uncommon' ? TIER.silver : TIER.bronze;
  const tc = TYPE_COLOR[type];

  // —— 边框：黑色外圈 → 金属主体 → 上左受光/下右压暗 → 内沿黑线 ——
  chamferRect(p, 0, 0, FRAME_W, FRAME_H, 3, PAL.black);
  chamferRect(p, 1, 1, FRAME_W - 2, FRAME_H - 2, 3, tier.base);
  p.rect(3, 1, FRAME_W - 6, 1, tier.light);
  p.rect(1, 3, 1, FRAME_H - 6, tier.light);
  p.rect(3, FRAME_H - 2, FRAME_W - 6, 1, tier.dark);
  p.rect(FRAME_W - 2, 3, 1, FRAME_H - 6, tier.dark);
  frameRect(p, 5, 5, FRAME_W - 10, FRAME_H - 10, PAL.black);
  // 内部底色 + 稀疏噪点
  p.rect(6, 6, FRAME_W - 12, FRAME_H - 12, PAL.bgMid);
  for (let y = 8; y < FRAME_H - 8; y += 5) {
    for (let x = 8; x < FRAME_W - 8; x += 7) {
      if ((x * 13 + y * 7) % 23 === 0) p.px(x, y, PAL.stone1);
    }
  }

  // —— 稀有度纹饰 ——
  if (rarity === 'starter' || rarity === 'common') {
    // 铜边简纹：四边中点凿刻短痕；common 额外四角方铆（与 starter 区分）
    for (let x = 16; x < FRAME_W - 16; x += 12) {
      p.px(x, 2, tier.dark); p.px(x + 1, 3, tier.dark);
      p.px(x, FRAME_H - 3, tier.dark); p.px(x + 1, FRAME_H - 4, tier.dark);
    }
    for (let y = 16; y < FRAME_H - 16; y += 12) {
      p.px(2, y, tier.dark); p.px(3, y + 1, tier.dark);
      p.px(FRAME_W - 3, y, tier.dark); p.px(FRAME_W - 4, y + 1, tier.dark);
    }
    if (rarity === 'common') {
      for (const [cx, cy] of [[3, 3], [FRAME_W - 6, 3], [3, FRAME_H - 6], [FRAME_W - 6, FRAME_H - 6]] as const) {
        p.rect(cx, cy, 3, 3, tier.dark);
        p.px(cx, cy, tier.light);
      }
    }
  } else if (rarity === 'uncommon') {
    // 银边双线纹：边框内再走两圈刻线（gray2 + white 错层）
    frameRect(p, 2, 2, FRAME_W - 4, FRAME_H - 4, PAL.gray2);
    frameRect(p, 4, 4, FRAME_W - 8, FRAME_H - 8, PAL.gray3);
    p.rect(3, 2, 30, 1, PAL.white);
    p.rect(2, 3, 1, 30, PAL.white);
    // 四角斜切装饰
    for (const [sx, sy, dx, dy] of [[6, 6, 1, 1], [FRAME_W - 7, 6, -1, 1], [6, FRAME_H - 7, 1, -1], [FRAME_W - 7, FRAME_H - 7, -1, -1]] as const) {
      for (let i = 0; i < 5; i++) p.px(sx + dx * i, sy + dy * (4 - i), PAL.silver);
    }
  } else {
    // 金边雕花：波纹刻点 + 四角宝石雕花
    for (let x = 14; x < FRAME_W - 14; x += 4) {
      p.px(x, 2, x % 8 === 2 ? PAL.gold3 : PAL.gold1);
      p.px(x, FRAME_H - 3, x % 8 === 2 ? PAL.gold3 : PAL.gold1);
    }
    for (let y = 14; y < FRAME_H - 14; y += 4) {
      p.px(2, y, y % 8 === 2 ? PAL.gold3 : PAL.gold1);
      p.px(FRAME_W - 3, y, y % 8 === 2 ? PAL.gold3 : PAL.gold1);
    }
    const gem = [
      '...gg...',
      '..gttg..',
      '.gtBBtg.',
      'gtBBwBtg',
      'gtBBBBtg',
      '.gtBBtg.',
      '..gttg..',
      '...gg...',
    ];
    const gm = { g: PAL.gold1, t: PAL.gold3, B: PAL.blue3, w: PAL.white };
    p.draw(gem, gm, 1, 1);
    p.draw(gem, gm, FRAME_W - 9, 1);
    p.draw(gem, gm, 1, FRAME_H - 9);
    p.draw(gem, gm, FRAME_W - 9, FRAME_H - 9);
  }

  // —— 名称条（类型色）——
  p.rect(NAME_BAR.x - 2, NAME_BAR.y - 1, NAME_BAR.w + 4, NAME_BAR.h + 2, PAL.black);
  p.rect(NAME_BAR.x - 1, NAME_BAR.y, NAME_BAR.w + 2, NAME_BAR.h, tc.base);
  p.rect(NAME_BAR.x - 1, NAME_BAR.y, NAME_BAR.w + 2, 1, tc.light);
  p.rect(NAME_BAR.x - 1, NAME_BAR.y + NAME_BAR.h - 1, NAME_BAR.w + 2, 1, PAL.shadow);
  p.px(NAME_BAR.x, NAME_BAR.y + 1, PAL.white);
  p.rect(NAME_BAR.x - 1, NAME_BAR.y + NAME_BAR.h + 1, NAME_BAR.w + 2, 1, tier.dark);

  // —— 插画窗口：暗底 + 内投影 + 金属内框线 ——
  frameRect(p, ILLUS_WINDOW.x - 1, ILLUS_WINDOW.y - 1, ILLUS_WINDOW.w + 2, ILLUS_WINDOW.h + 2, tier.dark);
  p.rect(ILLUS_WINDOW.x, ILLUS_WINDOW.y, ILLUS_WINDOW.w, ILLUS_WINDOW.h, PAL.bgDark);
  p.rect(ILLUS_WINDOW.x, ILLUS_WINDOW.y, ILLUS_WINDOW.w, 1, PAL.black);
  p.rect(ILLUS_WINDOW.x, ILLUS_WINDOW.y, 1, ILLUS_WINDOW.h, PAL.black);
  p.rect(ILLUS_WINDOW.x, ILLUS_WINDOW.y + ILLUS_WINDOW.h - 1, ILLUS_WINDOW.w, 1, PAL.stone1);

  // —— 描述区：凹陷暗面板 ——
  frameRect(p, DESC_AREA.x - 1, DESC_AREA.y - 1, DESC_AREA.w + 2, DESC_AREA.h + 2, PAL.stone1);
  p.rect(DESC_AREA.x, DESC_AREA.y, DESC_AREA.w, DESC_AREA.h, PAL.shadow);
  p.rect(DESC_AREA.x, DESC_AREA.y, DESC_AREA.w, 1, PAL.black);
  p.rect(DESC_AREA.x, DESC_AREA.y, 1, DESC_AREA.h, PAL.black);

  // —— 底部中央类型徽记（菱形）——
  const emy = FRAME_H - 6;
  disc(p, 60, emy, 3, PAL.black);
  p.px(60, emy - 2, tc.light); p.px(59, emy - 1, tc.light); p.px(60, emy - 1, tc.light); p.px(61, emy - 1, tc.base);
  p.px(58, emy, tc.light); p.px(59, emy, tc.light); p.px(60, emy, tc.base); p.px(61, emy, tc.base); p.px(62, emy, tc.base);
  p.px(59, emy + 1, tc.base); p.px(60, emy + 1, tc.base); p.px(61, emy + 1, tc.base);
  p.px(60, emy + 2, tc.base);

  // —— 费用宝石座（叠在左上角边框之上）——
  disc(p, COST_GEM.cx, COST_GEM.cy, COST_GEM.r, PAL.black);
  disc(p, COST_GEM.cx, COST_GEM.cy, COST_GEM.r - 1, tier.base);
  ring(p, COST_GEM.cx, COST_GEM.cy, COST_GEM.r - 1, tier.light, Math.PI * 0.75, Math.PI * 1.75);
  ring(p, COST_GEM.cx, COST_GEM.cy, COST_GEM.r - 1, tier.dark, Math.PI * -0.25, Math.PI * 0.75);
  disc(p, COST_GEM.cx, COST_GEM.cy, COST_GEM.r - 3, PAL.black);
  disc(p, COST_GEM.cx, COST_GEM.cy, COST_GEM.r - 4, PAL.orange1);
  disc(p, COST_GEM.cx - 1, COST_GEM.cy - 1, COST_GEM.r - 6, PAL.orange2);
  p.px(COST_GEM.cx - 3, COST_GEM.cy - 3, PAL.yellow1);
  p.px(COST_GEM.cx - 2, COST_GEM.cy - 4, PAL.white);
  p.px(COST_GEM.cx - 3, COST_GEM.cy - 4, PAL.white);
  return p;
}

// ---------------------------------------------------------------- 能量球 48×48
export function paintEnergyOrb(): PixelCanvas {
  const p = new PixelCanvas(48, 48);
  // 主体：红缘→橙身→黄核 火球，左上受光
  disc(p, 24, 27, 17, PAL.red1);
  disc(p, 24, 27, 16, PAL.red2);
  disc(p, 23, 26, 14, PAL.orange1);
  disc(p, 22, 25, 11, PAL.orange2);
  disc(p, 20, 23, 7, PAL.yellow1);
  disc(p, 18, 21, 3, PAL.gold3);
  p.px(17, 20, PAL.white); p.px(18, 20, PAL.white); p.px(17, 21, PAL.white);
  // 底部暗面收口
  ring(p, 24, 27, 15, PAL.red1, Math.PI * 0.15, Math.PI * 0.85);
  ring(p, 24, 27, 13, PAL.red2, Math.PI * 0.25, Math.PI * 0.75);
  // 顶部火舌（三束，中高侧低）
  flame(p, 24, 13, 10, 4);
  flame(p, 15, 17, 6, 2);
  flame(p, 33, 16, 7, 2);
  // 环绕金色余烬
  p.px(7, 18, PAL.gold3); p.px(41, 22, PAL.gold3); p.px(10, 34, PAL.orange2);
  p.px(39, 36, PAL.orange2); p.px(30, 5, PAL.yellow1);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 主角头像 32×32
export function paintHeroPortrait(): PixelCanvas {
  const p = new PixelCanvas(32, 32);
  // 底：暗色渐变 + 角落压暗
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) p.px(x, y, y < 12 ? PAL.bgDark : y < 24 ? PAL.bgMid : PAL.shadow);
  }
  for (let x = 0; x < 32; x++) {
    if ((x + 12) % 2 === 0) p.px(x, 11, PAL.bgMid);
    if ((x + 24) % 2 === 0) p.px(x, 23, PAL.shadow);
  }
  halo(p, 16, 15, 13, PAL.stone1);
  // 头盔特写（T 型开口 + 余烬双目 + 盔顶冠羽向左）
  stamp(p, 30, 30, 1, 2, s => {
    s.draw([
      '......OOOOOO..',
      '...OOOOOOoo...',
      '.OOOooooo.....',
      'OOooo.........',
      'Ooo...........',
    ], { O: PAL.orange2, o: PAL.orange1 }, 4, 1);
    s.draw([
      '....wwSSSSSss....',
      '..wwSSSSSSSSSss..',
      '.wSSSSSSSSSSSSss.',
      '.wSSSSSSSSSSSSss.',
      'wSSSSSSSSSSSSSSss',
      'wSSkkkkkkkkkkkkss',
      'wSSkkYYkkkYYkkkss',
      'wSSSSSSkkSSSSssss',
      'wSSSSSSkkSSSSssss',
      'wSSSSSSkkSSSSssss',
      '.wSSSSSkkSSSSsss.',
      '.wSSSSSkkSSSSsss.',
      '..ssSSSSSSSSsss..',
      '...ddddddddddd...',
      '....ddddddddd....',
    ], { S: PAL.silver, s: PAL.gray3, w: PAL.white, k: PAL.black, Y: PAL.yellow1, d: PAL.gray1 }, 5, 5);
    // 护颈甲片
    s.draw(['dSSSSSSSSSd', 'ddSSSSSSSdd'], { S: PAL.gray1, d: PAL.shadow }, 8, 20);
  });
  // 边框：黑外圈 + 金内线
  frameRect(p, 0, 0, 32, 32, PAL.black);
  frameRect(p, 1, 1, 30, 30, PAL.gold1);
  p.px(1, 1, PAL.gold2); p.px(30, 1, PAL.gold2); p.px(1, 30, PAL.gold2); p.px(30, 30, PAL.gold2);
  return p;
}

// ---------------------------------------------------------------- 石质按钮 / 深色面板
export function paintPixelButton(w: number, h: number, pressed = false): PixelCanvas {
  const bw = Math.max(10, Math.round(w));
  const bh = Math.max(10, Math.round(h));
  const p = new PixelCanvas(bw, bh);
  const hi = pressed ? PAL.black : PAL.stone3;
  const lo = pressed ? PAL.stone3 : PAL.black;
  const body = pressed ? PAL.stone1 : PAL.stone2;
  chamferRect(p, 0, 0, bw, bh, 2, PAL.black);
  chamferRect(p, 1, 1, bw - 2, bh - 2, 1, body);
  // 上左/下右斜面（按下态反转）
  p.rect(2, 1, bw - 4, 1, hi);
  p.rect(1, 2, 1, bh - 4, hi);
  p.rect(2, bh - 2, bw - 4, 1, lo);
  p.rect(bw - 2, 2, 1, bh - 4, lo);
  if (!pressed) {
    p.rect(2, 2, bw - 4, 1, PAL.stone2);
    p.px(2, 2, PAL.stone3);
  }
  // 石面噪点与凿痕（哈希散布，避免规律感）
  for (let y = 3; y < bh - 3; y++) {
    for (let x = 3; x < bw - 3; x++) {
      const v = ((x * 374761393 + y * 668265263) ^ ((x * 374761393 + y * 668265263) >> 13)) % 37;
      if (v === 0) p.px(x, y, pressed ? PAL.shadow : PAL.stone1);
      else if (v === 17 && !pressed) p.px(x, y, PAL.stone3);
    }
  }
  // 四角碎裂缺口
  p.px(1, 1, PAL.black);
  p.px(bw - 2, bh - 2, PAL.black);
  return p;
}

export function paintPixelPanel(w: number, h: number): PixelCanvas {
  const bw = Math.max(20, Math.round(w));
  const bh = Math.max(20, Math.round(h));
  const p = new PixelCanvas(bw, bh);
  chamferRect(p, 0, 0, bw, bh, 2, PAL.black);
  chamferRect(p, 1, 1, bw - 2, bh - 2, 1, PAL.stone1);
  p.rect(2, 2, bw - 4, bh - 4, PAL.bgMid);
  frameRect(p, 3, 3, bw - 6, bh - 6, PAL.stone1);
  p.rect(4, 4, bw - 8, bh - 8, PAL.bgMid);
  // 内部微噪点
  for (let y = 5; y < bh - 5; y += 3) {
    for (let x = 5; x < bw - 5; x += 5) {
      if ((x * 11 + y * 17) % 29 === 0) p.px(x, y, PAL.shadow);
    }
  }
  // 金属护角（四角 L 形银包边 + 铆钉）
  const corner = [
    'SSSSSS.',
    'SwwSSS.',
    'SwSSSS.',
    'SSS....',
    'SSS.gg.',
    'SSS.gg.',
    '.......',
  ];
  const cm = { S: PAL.silver, w: PAL.white, g: PAL.gray3 };
  p.draw(corner, cm, 0, 0);
  p.draw(flipH(corner), cm, bw - 7, 0);
  p.draw(flipV(corner), cm, 0, bh - 7);
  p.draw(flipH(flipV(corner)), cm, bw - 7, bh - 7);
  return p;
}

// ---------------------------------------------------------------- 意图图标 16×16 ×7
const INTENT: Record<IntentKind, (p: PixelCanvas) => void> = {
  // 单剑（斜向右上，红晕示攻）
  attack(p) {
    p.draw([
      '...........ww.',
      '..........wSs.',
      '.........wSs..',
      '........wSs...',
      '.......wSs....',
      '......wSs.....',
      '.....wSs......',
      '....wSs.......',
      '..ggSs........',
      '..ggg.........',
      '.rrgg.........',
      'rr..gg........',
    ], { w: PAL.white, S: PAL.silver, s: PAL.gray3, g: PAL.gold2, r: PAL.red2 }, 1, 2);
  },
  // 双剑交叉
  multiattack(p) {
    p.draw([
      'ww..........ww',
      'wSs........wSs',
      '.wSs......wSs.',
      '..wSs....wSs..',
      '...wSs..wSs...',
      '....wSswSs....',
      '.....wSSs.....',
      '.....wSSs.....',
      '....wSswSs....',
      '...gSs..wSg...',
      '..ggg....ggg..',
      '..gg......gg..',
    ], { w: PAL.white, S: PAL.silver, s: PAL.gray3, g: PAL.gold2 }, 1, 2);
  },
  // 盾
  defend(p) {
    p.draw([
      '.BBBBBBBBBB.',
      'BbbbbbbbbbBB',
      'Bbbwwbbbbb.B',
      'Bbwwbbbbbb.B',
      'Bbbbggbbbb.B',
      'Bbbgttgbbb.B',
      'Bbbbggbbbb.B',
      '.Bbbbbbbb.B.',
      '.Bbbbbbbb.B.',
      '..Bbbbbb.B..',
      '...Bbbb.B...',
      '....BbBB....',
      '.....B......',
    ], { B: PAL.blue1, b: PAL.blue2, w: PAL.blue3, g: PAL.gold2, t: PAL.gold3 }, 2, 1);
  },
  // 上箭头（增益·绿）
  buff(p) {
    p.draw([
      '.....GG.....',
      '....GggG....',
      '...GggggG...',
      '..GggggggG..',
      '.GggggggggG.',
      'GggGGggGGggG',
      'GgG.Ggg.GgG.',
      '....Ggg.....',
      '....Ggg.....',
      '....Ggg.....',
      '....Ggg.....',
      '....GGG.....',
    ], { G: PAL.green1, g: PAL.green3 }, 2, 2);
    p.px(7, 4, PAL.white);
  },
  // 下箭头（削弱·紫）
  debuff(p) {
    p.draw([
      '....PPP.....',
      '....Ppp.....',
      '....Ppp.....',
      '....Ppp.....',
      '....Ppp.....',
      'PpP.Ppp.PpP.',
      'PppPPppPPppP',
      '.PppppppppP.',
      '..PppppppP..',
      '...PppppP...',
      '....PppP....',
      '.....PP.....',
    ], { P: PAL.purple1, p: PAL.purple3 }, 2, 2);
    p.px(7, 8, PAL.white);
  },
  // 召唤法阵（紫环 + 内三角 + 星点）
  summon(p) {
    ring(p, 7, 8, 6, PAL.purple2);
    ring(p, 7, 8, 5, PAL.purple3);
    p.px(7, 4, PAL.white); p.px(4, 10, PAL.white); p.px(10, 10, PAL.white);
    p.px(7, 5, PAL.purple3); p.px(5, 9, PAL.purple3); p.px(9, 9, PAL.purple3);
    p.px(6, 8, PAL.purple2); p.px(8, 8, PAL.purple2); p.px(7, 7, PAL.purple2);
    p.px(1, 2, PAL.purple3); p.px(13, 3, PAL.purple3); p.px(12, 13, PAL.purple3);
  },
  // 未知（问号）
  unknown(p) {
    p.draw([
      '..GGGG..',
      '.GggggG.',
      'GgG..GgG',
      'GG...Ggg',
      '....GgG.',
      '...GgG..',
      '...Gg...',
      '...GG...',
      '........',
      '...gg...',
      '...gg...',
    ], { G: PAL.gray3, g: PAL.white }, 4, 2);
  },
};

export function paintIntentIcon(kind: IntentKind): PixelCanvas {
  const p = new PixelCanvas(16, 16);
  INTENT[kind](p);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 状态图标 12×12 ×12
const STATUS: Record<StatusId, (p: PixelCanvas) => void> = {
  // 力量：红拳
  strength(p) {
    p.draw([
      '.RRRRRRRR.',
      'RrwRwRwRrR',
      'RrwRwRwRrR',
      'RrrrrrrrrR',
      'RrrrrrrrrR',
      '.RrrrrrrR.',
      '.RrrrrrrR.',
      '..RRRRRR..',
    ], { R: PAL.red1, r: PAL.red2, w: PAL.white }, 1, 2);
  },
  // 敏捷：绿羽（带羽枝缺口）
  dexterity(p) {
    p.draw([
      '.......gG.',
      '.....ggGG.',
      '....ggg.G.',
      '...ggGGG..',
      '..gg.gG...',
      '.gggGG....',
      '.gg.G.....',
      'FgG.......',
      'F.........',
    ], { g: PAL.green3, G: PAL.green2, F: PAL.green1 }, 1, 1);
    p.px(8, 2, PAL.white);
  },
  // 虚弱：下垂弯剑（灰蓝）
  weak(p) {
    p.draw([
      'ss........',
      'Fss.......',
      'F.ss......',
      '...ss.....',
      '....ss....',
      '.....ss...',
      '......sB..',
      '......sB..',
      '.......BB.',
    ], { s: PAL.gray2, F: PAL.gold1, B: PAL.blue1 }, 1, 1);
    p.px(2, 1, PAL.gray3);
  },
  // 易伤：碎裂橙盾
  vulnerable(p) {
    p.draw([
      '.OOOOOOOO.',
      'OoookoooOO',
      'Oookoooo.O',
      'Ooookooo.O',
      'Ooookooo.O',
      '.Ooooko.O.',
      '..Ookoo.O.',
      '...OoO.O..',
      '....OO....',
    ], { O: PAL.orange1, o: PAL.orange2, k: PAL.black }, 1, 1);
  },
  // 中毒：毒滴
  poison(p) {
    p.draw([
      '....P.....',
      '...PP.....',
      '...PPP....',
      '..PPPPP...',
      '.PwPPPPP..',
      '.PwPPPPP..',
      '.PPPPPPP..',
      '..PPPPP...',
      '...PPP....',
    ], { P: PAL.poison, w: PAL.white }, 1, 1);
    p.px(4, 5, PAL.green3);
  },
  // 灼烧：火苗
  burn(p) {
    flame(p, 5, 10, 8, 3);
  },
  // 再生：绿十字
  regen(p) {
    p.rect(4, 2, 3, 8, PAL.green2);
    p.rect(2, 4, 7, 3, PAL.green2);
    p.rect(5, 2, 1, 8, PAL.green3);
    p.rect(2, 5, 7, 1, PAL.green3);
    p.px(5, 3, PAL.white);
  },
  // 荆棘：交叉棘刺
  thorns(p) {
    p.draw([
      'g.......g.',
      'Gg.....gG.',
      '.Gg.w.gG..',
      '..GggggG..',
      '...GggG...',
      '..GggggG..',
      '.Gg.g.gG..',
      'Gg..w..gG.',
      'g.......g.',
    ], { G: PAL.green1, g: PAL.green2, w: PAL.white }, 1, 1);
  },
  // 仪式：紫符文
  ritual(p) {
    p.draw([
      '..pPPp....',
      '.pP..Pp...',
      '.P.pp.P...',
      '.P.pp.P...',
      '.pP..Pp...',
      '..pPPp....',
      '...PP.....',
      '...PP.....',
    ], { P: PAL.purple2, p: PAL.purple3 }, 1, 2);
    p.px(4, 3, PAL.white);
  },
  // 金属化：钢锭
  metallicize(p) {
    p.draw([
      '..SSSSSS..',
      '.SwwSSSSs.',
      'SSSSSSSSss',
      'SSSSSSSSss',
      'Ssssssssss',
      '.sGGGGGGs.',
    ], { S: PAL.silver, s: PAL.gray3, w: PAL.white, G: PAL.gray1 }, 1, 3);
  },
  // 街垒：城垛
  barricade(p) {
    p.draw([
      'UU.UU.UU..',
      'UU.UU.UU..',
      'UUUUUUUU..',
      'uUuUUuUu..',
      'UUUUUUUU..',
      'UUuUUUuU..',
      'UUUUUUUU..',
    ], { U: PAL.stone3, u: PAL.gray3 }, 1, 3);
    p.px(1, 3, PAL.gray3);
  },
  // 恶魔形态：红角
  demonForm(p) {
    p.draw([
      'R........R',
      'Rr......rR',
      'Rrr....rrR',
      '.Rr....rR.',
      '.Rrr..rrR.',
      '..kkkkkk..',
      '..kRkkRk..',
      '..kkkkkk..',
    ], { R: PAL.red2, r: PAL.red1, k: PAL.black }, 1, 2);
  },
};

export function paintStatusIcon(st: StatusId): PixelCanvas {
  const p = new PixelCanvas(12, 12);
  STATUS[st](p);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 地图节点图标 24×24 ×7
const NODE: Record<NodeType, (p: PixelCanvas) => void> = {
  // 交叉双剑
  combat(p) {
    p.draw([
      'ww..............ww',
      'wSs............wSs',
      '.wSs..........wSs.',
      '..wSs........wSs..',
      '...wSs......wSs...',
      '....wSs....wSs....',
      '.....wSs..wSs.....',
      '......wSswSs......',
      '.......wSSs.......',
      '.......wSSs.......',
      '......wSswSs......',
      '.....wSs..wSs.....',
      '....gSs....wSg....',
      '...ggg......ggg...',
      '..gg..........gg..',
    ], { w: PAL.white, S: PAL.silver, s: PAL.gray3, g: PAL.gold2 }, 3, 4);
  },
  // 精英：燃焰之剑
  elite(p) {
    flame(p, 12, 14, 12, 5);
    p.draw([
      '....ww....',
      '...wSs....',
      '...wSs....',
      '...wSs....',
      '...wSs....',
      '...wSs....',
      '...wSs....',
      '...wSs....',
      '..ggggg...',
      '....gg....',
      '....rr....',
      '....gg....',
    ], { w: PAL.white, S: PAL.silver, s: PAL.gray3, g: PAL.gold2, r: PAL.red1 }, 8, 6);
    p.px(6, 6, PAL.orange2); p.px(18, 8, PAL.orange2); p.px(8, 3, PAL.yellow1);
  },
  // 事件：金问号
  event(p) {
    p.draw([
      '..GGGGG..',
      '.GgggggG.',
      'GggG..GgG',
      'GgG...Ggg',
      '.....GgG.',
      '....GgG..',
      '...GgG...',
      '...Gg....',
      '...GG....',
      '.........',
      '...gg....',
      '...gg....',
    ], { G: PAL.gold1, g: PAL.gold3 }, 7, 5);
    p.px(9, 6, PAL.white);
  },
  // 篝火
  rest(p) {
    flame(p, 12, 16, 11, 4);
    p.draw([
      'bBBBBBBBBBBb..',
      '..bBBBBBBb....',
    ], { B: PAL.bronze, b: PAL.gold1 }, 5, 17);
    p.draw(['bBBBb.', '...bBBBb'], { B: PAL.bronze, b: PAL.gold1 }, 6, 15);
    p.px(7, 8, PAL.yellow1); p.px(17, 10, PAL.orange2);
  },
  // 商店：钱袋
  shop(p) {
    p.draw([
      '.....rr......',
      '....rGGr.....',
      '.....GG......',
      '....GGGG.....',
      '...GGGGGG....',
      '..GGgGGGGG...',
      '.GGgGGGGGGG..',
      '.GGgGGGGGGG..',
      '.GGgGGGGGGGg.',
      '.GGGGGGGGGGg.',
      '..GGGGGGGGg..',
      '...GGGGGGg...',
    ], { G: PAL.gold2, g: PAL.gold1, r: PAL.red1 }, 5, 5);
    p.px(8, 10, PAL.gold3); p.px(9, 11, PAL.gold3);
    p.draw(['tt', 'tt'], { t: PAL.gold3 }, 10, 12);
  },
  // 宝箱
  treasure(p) {
    p.draw([
      '..BBBBBBBBBBBB..',
      '.BbbbbbbbbbbbbB.',
      'BbbGGbbbbbbGGbbB',
      'BBBBBBBBBBBBBBBB',
      'BbbbbbGttGbbbbbB',
      'BbbbbbGttGbbbbbB',
      'BbbbbbbGGbbbbbbB',
      'BbbbbbbbbbbbbbbB',
      '.BBBBBBBBBBBBBB.',
    ], { B: PAL.gold1, b: PAL.bronze, G: PAL.gold2, t: PAL.gold3 }, 4, 8);
    p.px(6, 9, PAL.gold3); p.px(7, 9, PAL.gold3);
    p.px(11, 12, PAL.white);
  },
  // Boss：骷髅头
  boss(p) {
    p.draw([
      '...WWWWWWWW...',
      '..WWWWWWWWWW..',
      '.WWWWWWWWWWWG.',
      'WWWWWWWWWWWWGG',
      'WWkkWWWWWkkWGG',
      'WkkkkWWWkkkkGG',
      'WkkkkWWWkkkkGG',
      'WWkkWWWWWkkWGG',
      'WWWWWkkWWWWWGG',
      '.WWWkWWkWWWGG.',
      '..kkkkkkkkkk..',
      '..WkWkWWkWkG..',
      '..WWWWWWWWWG..',
    ], { W: PAL.white, G: PAL.gray3, k: PAL.black }, 5, 5);
  },
};

export function paintNodeIcon(t: NodeType): PixelCanvas {
  const p = new PixelCanvas(24, 24);
  NODE[t](p);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 遗物图标 16×16 ×15
const RELIC: Record<string, (p: PixelCanvas) => void> = {
  // 灰烬纹章：橙黄余烬菱形盾徽
  ashenEmblem(p) {
    p.draw([
      '.UUUUUUUUUU.',
      'UuuuuuuuuuuU',
      'Uuu..OO..uuU',
      'Uu..OYYO..uU',
      'Uu.OYYYYO.uU',
      'Uu.OYYYYr.uU',
      'Uu..OYYr..uU',
      '.U...Or...U.',
      '.Uu......uU.',
      '..Uu....uU..',
      '...Uu..uU...',
      '....UuuU....',
      '.....UU.....',
    ], { U: PAL.gray1, u: PAL.stone2, O: PAL.orange2, Y: PAL.yellow1, r: PAL.red1 }, 2, 1);
  },
  // 血瓶：软木塞圆试管红液
  bloodVial(p) {
    p.draw([
      '..bb..',
      '..bb..',
      '.GggG.',
      '.G..G.',
      '.G..G.',
      '.GrrG.',
      '.GRrG.',
      '.GRrG.',
      'GRRrrG',
      'GRRrrG',
      '.GGGG.',
    ], { G: PAL.gray3, g: PAL.white, b: PAL.bronze, R: PAL.red2, r: PAL.red1 }, 5, 2);
    p.px(6, 9, PAL.white);
  },
  // 铁鳞片：三叠银鳞
  ironScale(p) {
    const scale = (x: number, y: number): void => {
      p.draw(['.SSSS.', 'SwSSSs', 'SSSSSs', '.SSSs.', '..ss..'], { S: PAL.silver, s: PAL.gray3, w: PAL.white }, x, y);
    };
    scale(2, 2); scale(8, 4); scale(4, 8);
  },
  // 磨刀石：石砖上斜放刃口 + 火星
  whetstone(p) {
    p.draw([
      '.........ww.',
      '........wSs.',
      '.......wSs..',
      '......wSs...',
      '.....wSs....',
      'UUUUUuUUUU..',
      'UuuuuuuuuU..',
      'UUUUUUUUUU..',
    ], { w: PAL.white, S: PAL.silver, s: PAL.gray3, U: PAL.gray1, u: PAL.stone3 }, 2, 3);
    p.px(8, 7, PAL.yellow1); p.px(11, 5, PAL.orange2);
  },
  // 幸运金币：金币星纹
  luckyCoin(p) {
    disc(p, 7, 8, 6, PAL.gold1);
    disc(p, 7, 8, 5, PAL.gold2);
    ring(p, 7, 8, 5, PAL.gold3, Math.PI * 0.75, Math.PI * 1.75);
    p.px(7, 5, PAL.gold3); p.px(7, 11, PAL.gold3); p.px(4, 8, PAL.gold3); p.px(10, 8, PAL.gold3);
    p.px(7, 8, PAL.white); p.px(7, 7, PAL.gold3); p.px(6, 8, PAL.gold3); p.px(8, 8, PAL.gold3); p.px(7, 9, PAL.gold3);
    p.px(4, 5, PAL.white);
  },
  // 商人印记：红蜡印挂签
  merchantSeal(p) {
    p.draw([
      '.WWWWWWWW.',
      '.WwwwwwwW.',
      '.WwwwwwwW.',
      '.WwwwwwwWW',
      '.WwwwwwwwW',
      '.WWWwwwwwW',
      '...WWWWWWW',
    ], { W: PAL.gray3, w: PAL.gold3 }, 3, 2);
    disc(p, 7, 10, 3, PAL.red1);
    disc(p, 7, 10, 2, PAL.red2);
    p.px(7, 10, PAL.gold3); p.px(6, 9, PAL.white);
    p.px(11, 3, PAL.gold1); p.px(12, 2, PAL.gold1);
  },
  // 行军毯：捆扎的铺盖卷
  campfireKit(p) {
    p.draw([
      '..rrrrrrrrrr..',
      '.rRRRRRRRRRRr.',
      'rRRbbRRRRbbRRr',
      'rRRbbRRRRbbRRr',
      'rRRbbRRRRbbRRr',
      '.rRRRRRRRRRRr.',
      '..rrrrrrrrrr..',
    ], { R: PAL.red2, r: PAL.red1, b: PAL.gold1 }, 1, 4);
    ring(p, 7, 7, 2.5, PAL.gold3, 0, Math.PI * 2);
    p.px(7, 7, PAL.red1);
  },
  // 蛇毒指环：金环 + 盘绕其上的绿蛇（红眼吐信）
  poisonRing(p) {
    ring(p, 8, 10, 5, PAL.gold2);
    ring(p, 8, 10, 4, PAL.gold1, Math.PI * 0.1, Math.PI * 0.9);
    p.px(6, 5, PAL.gold3); p.px(4, 7, PAL.gold3);
    p.draw([
      '.ggG....',
      'gRgGG...',
      'ggg.GG..',
      'w....GG.',
      '....GGg.',
      '..GGgg..',
      '..Gg....',
    ], { g: PAL.poison, G: PAL.green2, R: PAL.red2, w: PAL.poison }, 3, 1);
    p.px(2, 3, PAL.red2);
  },
  // 荆棘护符：棘环包裹红珠吊坠
  thornAmulet(p) {
    p.px(8, 1, PAL.gold2); p.px(8, 2, PAL.gold1);
    ring(p, 8, 9, 5, PAL.green1);
    ring(p, 8, 9, 4, PAL.green2, Math.PI * 0.75, Math.PI * 1.75);
    for (const [x, y] of [[3, 5], [13, 6], [3, 13], [12, 13], [8, 3]] as const) p.px(x, y, PAL.white);
    disc(p, 8, 9, 2, PAL.red1);
    p.px(8, 9, PAL.red2); p.px(7, 8, PAL.white);
  },
  // 能量核心：钢壳蓝芯
  energyCore(p) {
    disc(p, 8, 8, 6, PAL.gray1);
    ring(p, 8, 8, 6, PAL.silver, Math.PI * 0.7, Math.PI * 1.8);
    disc(p, 8, 8, 4, PAL.blue1);
    disc(p, 8, 8, 3, PAL.blue2);
    disc(p, 7, 7, 1.5, PAL.blue3);
    p.px(7, 7, PAL.white);
    p.px(8, 1, PAL.blue3); p.px(15, 8, PAL.blue3); p.px(8, 15, PAL.blue3); p.px(1, 8, PAL.blue3);
  },
  // 治疗吊坠：金链绿十字坠
  healingCharm(p) {
    ring(p, 8, 5, 4, PAL.gold2, Math.PI * 1.05, Math.PI * 1.95);
    p.px(4, 5, PAL.gold1); p.px(12, 5, PAL.gold1);
    p.rect(7, 6, 3, 7, PAL.green2);
    p.rect(5, 8, 7, 3, PAL.green2);
    p.rect(8, 7, 1, 5, PAL.green3);
    p.rect(6, 9, 5, 1, PAL.green3);
    p.px(8, 8, PAL.white);
  },
  // 疾行之靴：翼靴 + 速度线
  swiftBoots(p) {
    p.draw([
      '...bBB....',
      '...bBB....',
      '...bBB....',
      '..wbBB....',
      'ww.bBBB...',
      '...bBBBBB.',
      '...bbbbbBB',
      '...GGGGGGG',
    ], { B: PAL.bronze, b: PAL.gold1, G: PAL.gray1, w: PAL.white }, 3, 3);
    p.px(2, 6, PAL.gray3); p.px(1, 8, PAL.gray3); p.px(2, 10, PAL.gray3);
    p.px(9, 4, PAL.gold2);
  },
  // 泰坦之握：巨石拳套
  titanGrip(p) {
    p.draw([
      '.GGGGGGGG.',
      'GgGgGgGgGG',
      'GggGggGggG',
      'GGGGGGGGGG',
      'GgggggggGG',
      'GgggggggGG',
      '.GggggGG..',
      '.GGGGGG...',
      '..uuuu....',
    ], { G: PAL.gray1, g: PAL.gray2, u: PAL.stone2 }, 3, 3);
    p.px(4, 4, PAL.gray3); p.px(6, 4, PAL.gray3); p.px(8, 4, PAL.gray3);
    p.px(4, 7, PAL.stone3);
  },
  // 凤凰羽：橙红渐层羽毛（羽枝缺口 + 中轴）
  phoenixFeather(p) {
    p.draw([
      '.........YY.',
      '........YYY.',
      '.......YY.O.',
      '......YYOO..',
      '.....YO.O...',
      '....YOOOr...',
      '...OO.Or....',
      '..OOOrr.....',
      '.OO.rr......',
      '.OOrr.......',
      'brr.........',
      'b...........',
    ], { Y: PAL.yellow1, O: PAL.orange2, r: PAL.orange1, b: PAL.gold1 }, 2, 2);
    p.px(11, 3, PAL.white); p.px(5, 12, PAL.red2);
    p.px(6, 11, PAL.gold3); p.px(8, 9, PAL.gold3); p.px(10, 7, PAL.gold3);
  },
  // 黄金神像：小金人坐像
  goldenIdol(p) {
    p.draw([
      '...GGG....',
      '..GtGgG...',
      '..GGGGG...',
      '...GgG....',
      '.GGGGGGG..',
      'GtGGGGGgG.',
      'GGGGGGGGG.',
      '.GGgGgGG..',
      '.GGGGGGG..',
      'uuuuuuuuu.',
      'UuUuUuUuU.',
    ], { G: PAL.gold2, g: PAL.gold1, t: PAL.gold3, u: PAL.gold1, U: PAL.bronze }, 3, 2);
    p.px(5, 3, PAL.white); p.px(4, 7, PAL.gold3);
  },
  snakeFangClasp(p) {
    p.rect(3, 3, 10, 10, PAL.green1); p.rect(5, 5, 6, 6, PAL.poison);
    p.px(4, 2, PAL.silver); p.px(11, 2, PAL.silver); p.px(7, 12, PAL.purple2); p.px(8, 13, PAL.purple3);
  },
  emberCore(p) {
    p.rect(4, 4, 8, 8, PAL.orange1); p.rect(6, 2, 4, 12, PAL.orange2);
    p.rect(2, 6, 12, 4, PAL.gold2); p.rect(7, 5, 2, 6, PAL.yellow1);
  },
};

export function paintRelicIcon(id: string): PixelCanvas {
  const p = new PixelCanvas(16, 16);
  const paint = RELIC[id];
  if (paint) paint(p);
  else {
    // 缺省：问号圆章
    disc(p, 8, 8, 6, PAL.gray1);
    p.px(8, 6, PAL.white); p.px(8, 8, PAL.white); p.px(8, 10, PAL.white);
  }
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 药水图标 12×16 ×5
const POTION: Record<string, (p: PixelCanvas) => void> = {
  // 火焰瓶：圆瓶红橙液 + 气泡
  firePotion(p) {
    p.draw([
      '...bb...',
      '...bb...',
      '..GggG..',
      '..G..G..',
      '.G....G.',
      'Gw..OOOG',
      'Gw.OOROG',
      'G.ORRROG',
      'G.RRRROG',
      '.GRRROG.',
      '..GGGG..',
    ], { G: PAL.gray3, g: PAL.white, b: PAL.bronze, O: PAL.orange2, R: PAL.red2, w: PAL.white }, 2, 3);
    p.px(6, 10, PAL.yellow1);
  },
  // 格挡药水：方瓶蓝液
  blockPotion(p) {
    p.draw([
      '...bb...',
      '..GggG..',
      '.G....G.',
      '.Gw...G.',
      '.Gw.BBG.',
      '.Gw.BbG.',
      '.G.BBbG.',
      '.G.BBbG.',
      '.GBBBbG.',
      '.GGGGGG.',
    ], { G: PAL.gray3, g: PAL.white, b: PAL.blue1, B: PAL.blue2, w: PAL.white }, 2, 3);
    p.px(6, 9, PAL.blue3);
  },
  // 力量药水：尖锥瓶深红液
  strengthPotion(p) {
    p.draw([
      '...bb...',
      '...GG...',
      '..Gg.G..',
      '..G..G..',
      '..Gw.G..',
      '.Gw.rG..',
      '.Gw.RrG.',
      'G..RRrG.',
      'G.RRRrrG',
      'GRRRRrrG',
      'GGGGGGGG',
    ], { G: PAL.gray3, g: PAL.white, b: PAL.bronze, R: PAL.red2, r: PAL.red1, w: PAL.white }, 2, 3);
    p.px(5, 9, PAL.orange1);
  },
  // 抽牌药水：细长瓶青液
  drawPotion(p) {
    p.draw([
      '..bb..',
      '..bb..',
      '.GggG.',
      '.G..G.',
      '.Gw.G.',
      '.GwBG.',
      '.GBBG.',
      '.GBBG.',
      '.GBBG.',
      '.GBBG.',
      '.GBcG.',
      '.GGGG.',
    ], { G: PAL.gray3, g: PAL.white, b: PAL.bronze, B: PAL.blue3, c: PAL.blue2, w: PAL.white }, 3, 2);
    p.px(4, 8, PAL.white);
  },
  // 治疗药水：圆底烧瓶绿液
  healPotion(p) {
    p.draw([
      '...bb...',
      '...GG...',
      '...gG...',
      '...gG...',
      '..Gg.G..',
      '.Gw...G.',
      'Gw..ggeG',
      'Gw.geeeG',
      'G.geeeeG',
      '.GgeeeG.',
      '..GGGG..',
    ], { G: PAL.gray3, g: PAL.green3, b: PAL.bronze, e: PAL.green2, w: PAL.white }, 2, 3);
    p.px(6, 10, PAL.white);
  },
};

export function paintPotionIcon(id: string): PixelCanvas {
  const p = new PixelCanvas(12, 16);
  const paint = POTION[id];
  if (paint) paint(p);
  else {
    p.rect(4, 4, 4, 9, PAL.gray3);
    p.rect(5, 8, 2, 4, PAL.green2);
  }
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 背景（内部 400×225，×4 铺满 1600×900）
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
/** 有序抖动：强度 t∈[0,1] 决定覆盖密度 */
function dith(p: PixelCanvas, x: number, y: number, t: number, c: number): void {
  if (t * 16 > BAYER[y & 3][x & 3]) p.px(x, y, c);
}
/** 确定性伪随机（无状态） */
function hash(x: number, y: number): number {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return (h ^ (h >> 16)) >>> 0;
}

/** 战斗背景·远景石壁：顶部渐入 bgDark + 砖墙 ≥3 明度层次（400×170） */
export function paintCombatWall(): PixelCanvas {
  const p = new PixelCanvas(400, 170);
  p.rect(0, 0, 400, 170, PAL.bgMid);
  p.rect(0, 0, 400, 44, PAL.bgDark);
  for (let y = 44; y < 58; y++) {
    for (let x = 0; x < 400; x++) dith(p, x, y, 1 - (y - 44) / 14, PAL.bgDark);
  }
  // 砖墙：26×12 错缝砌筑，砂浆缝 shadow / 竖缝 black
  for (let row = 0; row * 12 + 58 < 170; row++) {
    const y0 = 58 + row * 12;
    const off = (row % 2) * 13;
    for (let x = 0; x < 400; x++) {
      const bi = Math.floor((x + off) / 26);
      const h = hash(bi, row);
      const lum = h % 7;
      for (let y = y0; y < Math.min(y0 + 12, 170); y++) {
        const inBrickY = y - y0;
        if (inBrickY === 11) { p.px(x, y, PAL.shadow); continue; }             // 横向砂浆
        if ((x + off) % 26 === 25) { p.px(x, y, PAL.black); continue; }        // 竖缝
        let c: number = lum === 0 ? PAL.stone2 : PAL.stone1;                   // 少数亮砖
        if (inBrickY === 0) c = lum === 0 ? PAL.stone3 : PAL.stone2;           // 砖顶受光
        if (hash(x, y) % 97 === 0) c = PAL.shadow;                             // 麻点
        p.px(x, y, c);
      }
    }
  }
  // 墙体上半渐隐入黑暗
  for (let y = 58; y < 92; y++) {
    for (let x = 0; x < 400; x++) dith(p, x, y, (92 - y) / 34 * 0.85, PAL.bgDark);
  }
  // 零星裂纹与苔藓
  for (const [cx, cy] of [[80, 120], [210, 100], [330, 132], [150, 148]] as const) {
    p.px(cx, cy, PAL.black); p.px(cx + 1, cy + 1, PAL.black); p.px(cx + 1, cy + 2, PAL.black); p.px(cx + 2, cy + 3, PAL.black);
  }
  p.px(60, 160, PAL.green1); p.px(61, 160, PAL.green2); p.px(300, 156, PAL.green1); p.px(301, 157, PAL.green1);
  // 墙脚收边
  p.rect(0, 166, 400, 1, PAL.stone3);
  p.rect(0, 167, 400, 2, PAL.stone1);
  p.rect(0, 169, 400, 1, PAL.black);
  return p;
}

/** 战斗背景·地面：透视砖缝 + 前缘渐暗（400×55，放在 y=680/4=170 处） */
export function paintCombatFloor(): PixelCanvas {
  const p = new PixelCanvas(400, 55);
  p.rect(0, 0, 400, 55, PAL.stone1);
  const rows = [0, 7, 16, 28, 43, 55];  // 行高向前递增（透视）
  for (let r = 0; r < rows.length - 1; r++) {
    const y0 = rows[r];
    const y1 = rows[r + 1];
    p.rect(0, y0, 400, 1, PAL.black);                       // 横缝
    p.rect(0, y0 + 1, 400, 1, PAL.stone2);                  // 缝后受光
    const gap = 30 + r * 12;
    const off = (r % 2) * (gap >> 1);
    for (let x = (off % gap); x < 400; x += gap) {
      for (let y = y0 + 1; y < y1; y++) p.px(x, y, PAL.shadow); // 竖缝
    }
    for (let y = y0 + 1; y < y1; y++) {
      for (let x = 0; x < 400; x++) {
        const h = hash(x, y + 500);
        if (h % 89 === 0) p.px(x, y, PAL.stone2);
        else if (h % 113 === 0) p.px(x, y, PAL.shadow);
      }
    }
  }
  // 贴墙接触阴影 + 前缘渐入黑暗
  for (let x = 0; x < 400; x++) {
    dith(p, x, 1, 0.7, PAL.shadow);
    dith(p, x, 2, 0.4, PAL.shadow);
  }
  for (let y = 47; y < 55; y++) {
    for (let x = 0; x < 400; x++) dith(p, x, y, (y - 46) / 8 * 0.8, PAL.bgDark);
  }
  return p;
}

/** 火把座锚点（屏幕坐标，×4 后）：场景层在此叠加火焰粒子 */
export const TORCH_POINTS = [
  { x: 492, y: 278 },
  { x: 1108, y: 278 },
] as const;

/** 战斗背景·中景立柱 + 火把座（透明底 400×225；左半手绘 → mirror 补右） */
export function paintCombatPillars(): PixelCanvas {
  const p = new PixelCanvas(400, 225);
  // —— 左立柱 ——
  // 柱头两级
  p.rect(42, 36, 42, 5, PAL.stone3);
  p.rect(42, 36, 42, 1, PAL.stone3);
  p.rect(43, 38, 40, 3, PAL.stone2);
  p.rect(42, 41, 42, 1, PAL.black);
  p.rect(46, 42, 34, 4, PAL.stone2);
  p.rect(46, 45, 34, 1, PAL.black);
  // 柱身（左受光 → 右压暗 + 双凹槽）
  for (let y = 46; y < 164; y++) {
    p.px(50, y, PAL.stone3); p.px(51, y, PAL.stone3);
    for (let x = 52; x <= 70; x++) p.px(x, y, PAL.stone2);
    for (let x = 71; x <= 75; x++) p.px(x, y, PAL.stone1);
    p.px(76, y, PAL.shadow);
    p.px(58, y, PAL.stone1);
    p.px(65, y, PAL.stone1);
    if (hash(3, y) % 23 === 0) { p.px(55, y, PAL.stone1); p.px(69, y, PAL.stone2); }
  }
  // 横向砌缝
  for (let y = 62; y < 164; y += 24) {
    p.rect(50, y, 27, 1, PAL.shadow);
    p.rect(50, y + 1, 27, 1, PAL.stone3);
  }
  // 柱础两级
  p.rect(46, 164, 34, 5, PAL.stone2);
  p.rect(46, 164, 34, 1, PAL.stone3);
  p.rect(42, 169, 42, 6, PAL.stone1);
  p.rect(42, 169, 42, 1, PAL.stone3);
  p.rect(42, 174, 42, 1, PAL.black);
  // 裂纹
  p.px(62, 90, PAL.black); p.px(63, 91, PAL.black); p.px(63, 92, PAL.black); p.px(64, 93, PAL.black);
  // —— 火把座（挂在两柱之间的墙上）——
  // 静态光晕（抖动棋盘，模拟半透光照）
  for (let y = 56; y <= 96; y++) {
    for (let x = 103; x <= 143; x++) {
      const d = Math.hypot(x - 123, y - 74);
      if (d < 20) dith(p, x, y, (1 - d / 20) * 0.55, d < 9 ? PAL.orange1 : PAL.red1);
    }
  }
  // 铁艺挂架（墙面底板 + 竖杆 + 托座）+ 铜碗 + 余烬
  p.rect(117, 82, 12, 3, PAL.gray1);
  p.px(118, 83, PAL.gold1); p.px(127, 83, PAL.gold1);
  p.rect(121, 84, 4, 14, PAL.gray1);
  p.px(121, 84, PAL.gray3); p.px(121, 90, PAL.gray3);
  p.rect(119, 96, 8, 2, PAL.gray1);
  p.draw([
    '.bGGGGGGb.',
    '.bGGGGGGb.',
    '..bGGGGb..',
    '...bGGb...',
  ], { G: PAL.bronze, b: PAL.gold1 }, 118, 78);
  p.rect(119, 77, 8, 1, PAL.gold2);
  p.draw(['.OO.oo.', 'oOOOOo.', '.oooo..'], { O: PAL.orange2, o: PAL.orange1 }, 119, 74);
  p.px(121, 73, PAL.yellow1); p.px(124, 73, PAL.yellow1);
  // 镜像补全右柱与右火把，再叠不对称细节
  p.mirror();
  p.px(330, 110, PAL.black); p.px(330, 111, PAL.black); p.px(331, 112, PAL.black);
  p.draw(['ee.', 'egg'], { e: PAL.green2, g: PAL.green1 }, 44, 162);
  p.px(352, 170, PAL.green1); p.px(353, 170, PAL.green2);
  return p;
}

/** 地图背景·羊皮纸（400×225）：米色斑驳纸面 + 深色双线框 + 四角卷纹 */
export function paintParchment(): PixelCanvas {
  const p = new PixelCanvas(400, 225);
  p.rect(0, 0, 400, 225, PAL.gold3);
  // 斑驳纸纹（暖色调做旧，极少量灰纤维）
  for (let y = 0; y < 225; y++) {
    for (let x = 0; x < 400; x++) {
      const h = hash(x >> 1, y >> 1);
      if (h % 41 === 0) p.px(x, y, PAL.gold2);
      else if (h % 727 === 0) p.px(x, y, PAL.gray3);
    }
  }
  // 几处大块黄渍
  for (const [cx, cy, r] of [[70, 60, 9], [330, 150, 12], [180, 190, 7], [260, 40, 8]] as const) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r) dith(p, x, y, (1 - d / r) * 0.5, PAL.gold2);
      }
    }
  }
  // 边缘做旧
  for (let y = 0; y < 225; y++) {
    for (let x = 0; x < 400; x++) {
      const d = Math.min(x, y, 399 - x, 224 - y);
      if (d < 12) dith(p, x, y, (12 - d) / 12 * 0.6, PAL.gold2);
      if (d < 3) dith(p, x, y, (3 - d) / 3 * 0.7, PAL.gold1);
    }
  }
  // 深色装饰框：外粗内细
  frameRect(p, 6, 6, 388, 213, PAL.gold1);
  frameRect(p, 7, 7, 386, 211, PAL.gold1);
  frameRect(p, 11, 11, 378, 203, PAL.bronze);
  // 边中点菱形饰
  for (const [mx, my] of [[200, 8], [200, 216], [8, 112], [391, 112]] as const) {
    p.px(mx, my - 2, PAL.bronze); p.px(mx - 1, my - 1, PAL.bronze); p.px(mx + 1, my - 1, PAL.bronze);
    p.px(mx - 2, my, PAL.bronze); p.px(mx + 2, my, PAL.bronze); p.px(mx, my, PAL.gold1);
    p.px(mx - 1, my + 1, PAL.bronze); p.px(mx + 1, my + 1, PAL.bronze); p.px(mx, my + 2, PAL.bronze);
    p.px(mx, my - 1, PAL.gold1); p.px(mx - 1, my, PAL.gold1); p.px(mx + 1, my, PAL.gold1); p.px(mx, my + 1, PAL.gold1);
  }
  // 四角卷草纹（画一角 → 翻转到其余三角）
  const curl = [
    'BBBBBBB.....',
    'B..........',
    'B..bbb......',
    'B.bb.bb.....',
    'B.b...b.....',
    'B.b..bb.....',
    'B....b......',
    'B...b.......',
    '....b.......',
    '...b........',
  ];
  const cm2 = { B: PAL.bronze, b: PAL.gold1 };
  p.draw(curl, cm2, 14, 14);
  p.draw(flipH(curl), cm2, 374, 14);
  p.draw(flipV(curl), cm2, 14, 201);
  p.draw(flipH(flipV(curl)), cm2, 374, 201);
  return p;
}


export function paintCharacterPortrait(id: CharacterId): PixelCanvas {
  if (id === 'knight') return paintHeroPortrait();
  const p = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) p.px(x, y, y < 17 ? PAL.bgDark : PAL.bgMid);
  }
  const source = characterPainters[id].idle();
  // Crop the detailed combat sprite around its head and upper torso.
  for (let y = 0; y < 30; y++) {
    for (let x = 0; x < 30; x++) {
      const color = source.getPx(x + 10, y + 6);
      if (color !== null) p.px(x + 1, y + 1, color);
    }
  }
  p.rect(1, 29, 30, 2, id === 'assassin' ? PAL.purple2 : PAL.gold2);
  p.px(2, 2, id === 'assassin' ? PAL.poison : PAL.orange2);
  p.px(29, 2, id === 'assassin' ? PAL.green3 : PAL.yellow1);
  return p;
}

export function paintCharacterSelectArt(id: CharacterId): PixelCanvas {
  const p = new PixelCanvas(96, 112);
  const accent = id === 'knight' ? PAL.red1 : id === 'assassin' ? PAL.purple2 : PAL.orange2;
  const secondary = id === 'knight' ? PAL.silver : id === 'assassin' ? PAL.poison : PAL.blue3;

  p.rect(0, 0, 96, 112, PAL.bgDark);
  p.rect(5, 5, 86, 102, PAL.bgMid);
  p.rect(8, 8, 80, 96, PAL.shadow);
  p.rect(10, 10, 76, 2, accent);
  p.rect(10, 100, 76, 2, accent);
  p.rect(10, 12, 2, 88, PAL.stone2);
  p.rect(84, 12, 2, 88, PAL.stone2);

  // Copy the detailed 48x64 combat sprite into the centre of the selection card.
  const source = characterPainters[id].idle();
  const ox = 24;
  const oy = 25;
  for (let y = 0; y < source.h; y++) {
    for (let x = 0; x < source.w; x++) {
      const color = source.getPx(x, y);
      if (color !== null) p.px(ox + x, oy + y, color);
    }
  }

  // Pedestal and character-specific ambient marks.
  p.rect(18, 90, 60, 3, PAL.black);
  p.rect(25, 93, 46, 2, PAL.stone2);
  p.px(15, 30, secondary);
  p.px(18, 24, accent);
  p.px(78, 28, secondary);
  p.px(81, 36, accent);
  p.px(14, 72, accent);
  p.px(80, 68, secondary);
  return p;
}

export function paintCharacterSkillIcon(id: CharacterId): PixelCanvas {
  const p = new PixelCanvas(32, 32);
  p.rect(1, 1, 30, 30, PAL.bgMid);
  if (id === 'knight') { p.rect(8, 5, 16, 20, PAL.silver); p.rect(12, 9, 8, 12, PAL.gray2); }
  else if (id === 'assassin') { p.rect(5, 14, 22, 5, PAL.poison); p.rect(12, 6, 8, 20, PAL.purple2); }
  else { p.rect(7, 7, 18, 18, PAL.orange2); p.rect(11, 3, 10, 26, PAL.yellow1); }
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 纹理缓存与公开 API
const cache = new Map<string, Texture>();

function tex(key: string, paint: () => PixelCanvas): Texture {
  let t = cache.get(key);
  if (!t) {
    t = paint().texture();
    cache.set(key, t);
  }
  return t;
}

/** 整卡框 120×168（缓存 per 稀有度×类型） */
export function cardFrame(rarity: Rarity, type: CardType): Texture {
  return tex(`frame:${rarity}:${type}`, () => paintCardFrame(rarity, type));
}

/** 能量球 48×48 */
export function energyOrb(): Texture {
  return tex('orb', paintEnergyOrb);
}

/** 意图图标 16×16 */
export function intentIcon(kind: IntentKind): Texture {
  return tex(`intent:${kind}`, () => paintIntentIcon(kind));
}

/** 状态图标 12×12 */
export function statusIcon(st: StatusId): Texture {
  return tex(`status:${st}`, () => paintStatusIcon(st));
}

/** 地图节点图标 24×24 */
export function nodeIcon(t: NodeType): Texture {
  return tex(`node:${t}`, () => paintNodeIcon(t));
}

/** 石质像素按钮（normal / pressed 沉入态） */
export function pixelButton(w: number, h: number, pressed = false): Texture {
  return tex(`btn:${Math.round(w)}x${Math.round(h)}:${pressed ? 1 : 0}`, () => paintPixelButton(w, h, pressed));
}

/** 深色面板 + 金属护角 */
export function pixelPanel(w: number, h: number): Texture {
  return tex(`panel:${Math.round(w)}x${Math.round(h)}`, () => paintPixelPanel(w, h));
}

/** 遗物图标 16×16（未知 id → 问号圆章） */
export function relicIcon(id: string): Texture {
  return tex(`relic:${id in RELIC ? id : '?'}`, () => paintRelicIcon(id));
}

/** 药水图标 12×16（未知 id → 通用小瓶） */
export function potionIcon(id: string): Texture {
  return tex(`potion:${id in POTION ? id : '?'}`, () => paintPotionIcon(id));
}

/** 主角头像 32×32 */
export function characterPortrait(id: CharacterId): Texture { return tex(`portrait:${id}`, () => paintCharacterPortrait(id)); }
export function characterSelectArt(id: CharacterId): Texture { return tex(`select:${id}`, () => paintCharacterSelectArt(id)); }
export function characterSkillIcon(id: CharacterId): Texture { return tex(`skill:${id}`, () => paintCharacterSkillIcon(id)); }

export function heroPortrait(): Texture { return characterPortrait('knight'); }

/**
 * 战斗背景（1600×900 就绪）：远景石壁(far) → 地面(floor) → 立柱火把(mid)。
 * 每次调用返回全新 Container（场景自行 addChild/destroy）；内部纹理共享缓存。
 * 视差：场景可按 label 取子层做微位移（far 最慢）。火焰粒子挂 TORCH_POINTS。
 */
export function combatBackground(): Container {
  const c = new Container();
  const far = new Sprite(tex('bg:wall', paintCombatWall));
  far.scale.set(4);
  far.label = 'far';
  const floor = new Sprite(tex('bg:floor', paintCombatFloor));
  floor.scale.set(4);
  floor.position.set(0, 680);
  floor.label = 'floor';
  const mid = new Sprite(tex('bg:pillars', paintCombatPillars));
  mid.scale.set(4);
  mid.label = 'mid';
  c.addChild(far, floor, mid);
  return c;
}

/** 地图背景（1600×900 就绪）：羊皮纸 + 装饰框。每次调用返回全新 Container */
export function mapBackground(): Container {
  const c = new Container();
  const paper = new Sprite(tex('bg:parchment', paintParchment));
  paper.scale.set(4);
  paper.label = 'paper';
  c.addChild(paper);
  return c;
}
