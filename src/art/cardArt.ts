import { Texture } from 'pixi.js';
import { PAL } from './palette';
import { PixelCanvas } from './pixel';

// 卡牌插画：42 张，64×48 内部分辨率，每张 = 三段渐变色底 + 光晕/地面等背景层
// + 黑描边主体（stamp() 在独立画布上画完 outline 再贴回，保证主体从底色中清晰浮出）。
// illustrationPainters 导出裸画布工厂（node 测试/PNG 预览用）；cardIllustration 在浏览器侧建纹理并缓存。
// 未知 id → 回退剑图案（不抛错）。

const W = 64;
const H = 48;

// ---------------------------------------------------------------- 公共助手
/** 三段纵向渐变底 + 交界棋盘抖动（背景永远铺满整卡，避免纯色底） */
function grad3(p: PixelCanvas, top: number, mid: number, bot: number, y1 = 16, y2 = 34): void {
  for (let y = 0; y < H; y++) {
    const c = y < y1 ? top : y < y2 ? mid : bot;
    for (let x = 0; x < W; x++) p.px(x, y, c);
  }
  for (let x = 0; x < W; x++) {
    if ((x + y1) % 2 === 0) p.px(x, y1 - 1, mid);
    else p.px(x, y1, top);
    if ((x + y2) % 2 === 0) p.px(x, y2 - 1, bot);
    else p.px(x, y2, mid);
  }
}

/** 主体背后的棋盘抖动光晕（半透感）。供 uiArt 复用 */
export function halo(p: PixelCanvas, cx: number, cy: number, r: number, c: number): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + y) % 2 === 0 && Math.hypot(x - cx, y - cy) <= r) p.px(x, y, c);
    }
  }
}

/** 实心圆。供 uiArt 复用 */
export function disc(p: PixelCanvas, cx: number, cy: number, r: number, c: number): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (Math.hypot(x - cx, y - cy) <= r + 0.4) p.px(x, y, c);
    }
  }
}

/** 圆环（可限制角度范围）。角度：x 正向为 0，顺时针（屏幕 y 向下）。供 uiArt 复用 */
export function ring(p: PixelCanvas, cx: number, cy: number, r: number, c: number, a0 = 0, a1 = Math.PI * 2): void {
  const n = Math.ceil(r * 7);
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.px(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c);
  }
}

/** 8 向冲击星芒。供 uiArt 复用 */
export function burst(p: PixelCanvas, cx: number, cy: number, c: number, r = 5): void {
  for (let i = 1; i <= r; i++) {
    p.px(cx + i, cy, c); p.px(cx - i, cy, c); p.px(cx, cy + i, c); p.px(cx, cy - i, c);
    if (i <= Math.ceil(r * 0.6)) {
      p.px(cx + i, cy + i, c); p.px(cx - i, cy - i, c); p.px(cx + i, cy - i, c); p.px(cx - i, cy + i, c);
    }
  }
  p.px(cx, cy, PAL.white);
}

/** 十字小闪光（白心 + 四臂）。供 uiArt 复用 */
export function spark(p: PixelCanvas, x: number, y: number, c: number): void {
  p.px(x, y, PAL.white);
  p.px(x + 1, y, c); p.px(x - 1, y, c); p.px(x, y + 1, c); p.px(x, y - 1, c);
}

/** 纵向火焰：从 baseY 向上 h 高、半宽 halfW，红缘→橙身→黄核→白心。供 uiArt 复用 */
export function flame(p: PixelCanvas, cx: number, baseY: number, h: number, halfW: number): void {
  for (let i = 0; i < h; i++) {
    const t = i / h;
    const y = baseY - i;
    const wob = i % 5 === 2 ? 1 : i % 5 === 4 ? -1 : 0;
    const hw = Math.max(0, Math.round(halfW * (1 - t * t) - (i % 3 === 1 ? 0.5 : 0)));
    for (let x = cx + wob - hw; x <= cx + wob + hw; x++) {
      const v = Math.abs(x - cx - wob) / (hw + 1);
      const heat = (1 - v) * (1 - t * 0.55);
      p.px(x, y, heat > 0.72 ? PAL.yellow1 : heat > 0.5 ? PAL.orange2 : heat > 0.28 ? PAL.orange1 : PAL.red2);
    }
  }
  p.px(cx, baseY - 1, PAL.white);
  p.px(cx, baseY - 2, PAL.white);
}

/** 在独立画布上作画 → 黑描边 → 贴回主画布（主体获得清晰轮廓）。供 uiArt 复用 */
export function stamp(p: PixelCanvas, w: number, h: number, ox: number, oy: number, paint: (s: PixelCanvas) => void): void {
  const s = new PixelCanvas(w, h);
  paint(s);
  s.outline(PAL.black);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = s.getPx(x, y);
      if (c !== null) p.px(ox + x, oy + y, c);
    }
  }
}

/** 斜 45° 长剑（尖朝右上，i 从尖向左下推进）：白刃光 / 银身 / 灰暗缘 + 金护手 + 缠柄 */
function swordDiag(s: PixelCanvas, tipX: number, tipY: number, len: number): void {
  for (let i = 0; i < len; i++) {
    const x = tipX - i;
    const y = tipY + i;
    s.px(x, y, PAL.silver);
    if (i > 0) { s.px(x, y - 1, PAL.white); s.px(x + 1, y, PAL.gray3); }
  }
  const gx = tipX - len;
  const gy = tipY + len;
  s.px(gx + 1, gy, PAL.gold2); s.px(gx, gy - 1, PAL.gold2); s.px(gx + 2, gy + 1, PAL.gold2);
  s.px(gx - 1, gy - 2, PAL.gold3); s.px(gx + 3, gy + 2, PAL.gold1);
  s.px(gx, gy + 1, PAL.red1); s.px(gx - 1, gy + 2, PAL.bronze); s.px(gx - 2, gy + 3, PAL.red1);
  s.px(gx - 3, gy + 4, PAL.gold3);
}

/** 竖直长剑（尖朝上）：3px 宽刃 + 金护手 + 缠柄 + 金柄头 */
function swordUp(s: PixelCanvas, x: number, tipY: number, len: number): void {
  s.px(x, tipY, PAL.white);
  s.px(x, tipY + 1, PAL.silver);
  for (let y = tipY + 2; y < tipY + len; y++) {
    s.px(x - 1, y, PAL.white); s.px(x, y, PAL.silver); s.px(x + 1, y, PAL.gray3);
  }
  const gy = tipY + len;
  for (let dx = -3; dx <= 3; dx++) s.px(x + dx, gy, PAL.gold2);
  s.px(x - 3, gy, PAL.gold3); s.px(x + 3, gy, PAL.gold1);
  for (let y = gy + 1; y <= gy + 4; y++) s.px(x, y, y % 2 === 0 ? PAL.red1 : PAL.bronze);
  s.px(x, gy + 5, PAL.gold3);
}

// ---------------------------------------------------------------- 42 张插画
type Painter = (p: PixelCanvas) => void;

const ILLUS: Record<string, Painter> = {
  // ========== starter ==========
  // 打击：挥剑轨迹——三重白弧扫过 + 斜剑 + 弧上火花
  strike(p) {
    grad3(p, PAL.bgDark, PAL.bgMid, PAL.stone1);
    halo(p, 30, 22, 15, PAL.stone2);
    ring(p, 14, 40, 34, PAL.gray2, -Math.PI * 0.48, -Math.PI * 0.08);
    ring(p, 14, 40, 30, PAL.gray3, -Math.PI * 0.5, -Math.PI * 0.06);
    ring(p, 14, 40, 26, PAL.white, -Math.PI * 0.52, -Math.PI * 0.04);
    stamp(p, 36, 34, 6, 6, s => swordDiag(s, 30, 3, 22));
    spark(p, 46, 16, PAL.yellow1);
    spark(p, 24, 9, PAL.gray3);
    spark(p, 52, 32, PAL.gray3);
  },
  // 防御：银鸢盾 + 金盾心 + 放射微光
  defend(p) {
    grad3(p, PAL.shadow, PAL.blue1, PAL.bgMid);
    halo(p, 32, 22, 16, PAL.blue2);
    stamp(p, 30, 36, 17, 4, s => {
      s.draw([
        '.SSSSSSSSSSSSSSSSSSSSSS.',
        'wSSSSSSSSSSSSSSSSSSSGGGF',
        'wSSSSSSSSSSSSSSSSSSSGGGF',
        'wSSSSSSSSSSSSSSSSSSSGGGF',
        'wSSSSSSSSggSSSSSSSSSGGGF',
        'wSSSSSSSgttgSSSSSSSSGGGF',
        'wSSSSSSSgttgSSSSSSSSGGGF',
        'wSSSSSSSSggSSSSSSSSSGGGF',
        'wSSSSSSSSSSSSSSSSSSSGGGF',
        '.wSSSSSSSSSSSSSSSSSGGGF.',
        '.wSSSSSSSSSSSSSSSSSGGGF.',
        '..wSSSSSSSSSSSSSSSGGGF..',
        '..wSSSSSSSSSSSSSSSGGGF..',
        '...wSSSSSSSSSSSSSGGGF...',
        '....wSSSSSSSSSSSGGGF....',
        '.....wSSSSSSSSSGGGF.....',
        '......wSSSSSSSGGGF......',
        '........wSSSGGGF........',
        '..........wGF...........',
      ], { S: PAL.silver, w: PAL.white, G: PAL.gray3, F: PAL.gray1, g: PAL.gold2, t: PAL.gold3 }, 0, 0);
    });
    spark(p, 10, 10, PAL.blue3);
    spark(p, 55, 14, PAL.blue3);
    spark(p, 50, 38, PAL.blue3);
  },
  // 重斩：巨刃下劈砸地——冲击星芒 + 地面裂纹 + 崩石
  bash(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.stone2, 14, 32);
    stamp(p, 16, 38, 26, 2, s => {
      for (let y = 0; y < 26; y++) {
        s.px(5, y, PAL.gray3); s.px(6, y, PAL.silver); s.px(7, y, PAL.silver); s.px(8, y, PAL.white);
      }
      s.px(6, 26, PAL.silver); s.px(7, 26, PAL.white); s.px(7, 27, PAL.white);
      for (let dx = 2; dx <= 11; dx++) s.px(dx, 0, PAL.gold2);
      s.px(2, 0, PAL.gold3); s.px(11, 0, PAL.gold1);
    });
    // 柄（伸出画面上缘）
    p.rect(38, 0, 2, 3, PAL.bronze);
    burst(p, 33, 34, PAL.orange2, 7);
    burst(p, 33, 34, PAL.yellow1, 4);
    p.px(26, 38, PAL.black); p.px(24, 39, PAL.black); p.px(22, 39, PAL.black);
    p.px(40, 38, PAL.black); p.px(42, 40, PAL.black); p.px(44, 40, PAL.black);
    p.px(38, 41, PAL.black); p.px(28, 42, PAL.black);
    stamp(p, 8, 6, 14, 28, s => { s.px(2, 2, PAL.stone3); s.px(3, 2, PAL.stone2); s.px(3, 3, PAL.stone2); });
    stamp(p, 8, 6, 46, 26, s => { s.px(3, 2, PAL.stone3); s.px(4, 3, PAL.stone2); });
  },

  // ========== common ==========
  // 横扫：贯穿全幅的弧形白刃光扫过两个暗影敌
  cleave(p) {
    grad3(p, PAL.shadow, PAL.bgMid, PAL.stone1);
    p.rect(0, 41, W, 1, PAL.stone2);
    stamp(p, 18, 26, 8, 19, s => {
      s.draw([
        '...dddd...',
        '..dddddd..',
        '..dRddRd..',
        '..dddddd..',
        '...dddd...',
        '..dddddd..',
        '.dddddddd.',
        '.dddddddd.',
        '.dddddddd.',
        '.dddddddd.',
        '..dd..dd..',
        '..dd..dd..',
      ], { d: PAL.gray1, R: PAL.red2 }, 3, 2);
    });
    stamp(p, 16, 22, 40, 22, s => {
      s.draw([
        '...ddd...',
        '..ddddd..',
        '..dRdRd..',
        '..ddddd..',
        '...ddd...',
        '..dddddd.',
        '.ddddddd.',
        '.ddddddd.',
        '..dd.dd..',
        '..dd.dd..',
      ], { d: PAL.gray1, R: PAL.red2 }, 3, 2);
    });
    // 弧形刃光（3px 厚：上灰过渡/白核/下灰残影）+ 前后速度虚线
    for (let x = 0; x < W; x++) {
      const y = 22 - Math.round(Math.sin((x / (W - 1)) * Math.PI) * 9);
      p.px(x, y - 1, PAL.gray3);
      p.px(x, y, PAL.white);
      p.px(x, y + 1, PAL.white);
      if (x % 3 !== 0) p.px(x, y + 2, PAL.gray3);
      if (x % 4 === 1) p.px(x, y + 4, PAL.gray2);
    }
    // 命中划痕
    p.px(15, 24, PAL.white); p.px(16, 25, PAL.white); p.px(17, 26, PAL.yellow1);
    p.px(46, 26, PAL.white); p.px(47, 27, PAL.yellow1);
    spark(p, 8, 8, PAL.gray3);
    spark(p, 54, 9, PAL.gray3);
  },
  // 迅斩：三道平行斜速线 + 短刃 + 残影虚线
  quickSlash(p) {
    grad3(p, PAL.bgMid, PAL.blue1, PAL.shadow);
    for (let i = 0; i < 40; i++) {
      p.px(10 + i, 40 - i * 0.8 | 0, PAL.blue3);
      if (i % 2 === 0) p.px(4 + i, 44 - i * 0.8 | 0, PAL.blue2);
      if (i % 3 !== 0) p.px(18 + i, 42 - i * 0.8 | 0, PAL.white);
    }
    stamp(p, 30, 28, 26, 4, s => swordDiag(s, 24, 3, 16));
    for (let i = 0; i < 14; i += 2) p.px(6 + i, 14 + (i / 2 | 0), PAL.gray3);
    spark(p, 52, 8, PAL.white);
  },
  // 双重打击：两道交叉弧光成 X + 交点爆星
  twinStrike(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.shadow);
    halo(p, 32, 24, 14, PAL.stone2);
    ring(p, 4, 46, 38, PAL.white, -Math.PI * 0.42, -Math.PI * 0.1);
    ring(p, 4, 46, 34, PAL.gray3, -Math.PI * 0.44, -Math.PI * 0.08);
    ring(p, 60, 46, 38, PAL.silver, -Math.PI * 0.9, -Math.PI * 0.58);
    ring(p, 60, 46, 34, PAL.gray3, -Math.PI * 0.92, -Math.PI * 0.56);
    burst(p, 32, 20, PAL.yellow1, 5);
    spark(p, 14, 12, PAL.gray3);
    spark(p, 50, 12, PAL.gray3);
  },
  // 铁波：银灰金属巨浪向右卷起（白浪峰卷唇 + 浪腹阴影 + 飞溅铁珠）
  ironWave(p) {
    grad3(p, PAL.blue1, PAL.bgMid, PAL.shadow, 14, 30);
    stamp(p, 56, 34, 4, 10, s => {
      s.draw([
        '..................wwwwww........',
        '...............wwwWWWWWWww......',
        '.............wwWWWWWWWWWWWw.....',
        '............wWWWWuuuuuWWWWWw....',
        '...........wWWWuuBBBBuuWWWWw....',
        '..........wWWWuBBBBBBBuWWWWw....',
        '.........wWWWuBBBBBBBBuWWWWw....',
        '........wWWWuBBBBBBBBBuWWSs.....',
        '.......wWWWuBBBBBBBBBuWSSs......',
        '......wWWWWuBBBBBBBBBu.wSs......',
        '.....wWWWWSuuBBBBBBBBu..ws......',
        '....wWWWSSSSuuuBBBBBu....w......',
        '...wWWSSSSSSSwuuuBBu............',
        '..wWWSSSSSSSSSwwuuu.............',
        '.wWWSSSSSSSSSSSSSSSSSSSSSsss....',
        'wWWSSSSSSSSSSSSSSSSSSSSSSssss...',
        'wWSSSSSSSSSSSSSSSSSSSSSSSSssss..',
        'GGSSSSSSSSSSSSSSSSSSSSSSSSSssss.',
        'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
        'FFGGGGGGGGGGGGGGGGGGGGGGGGGGGFFF',
      ], { S: PAL.silver, W: PAL.gray3, w: PAL.white, G: PAL.gray3, s: PAL.gray1, F: PAL.gray1, u: PAL.gray1, B: PAL.blue1 }, 0, 8);
    });
    // 浪尖飞溅
    p.px(46, 10, PAL.white); p.px(50, 7, PAL.silver); p.px(42, 5, PAL.gray3);
    p.px(54, 13, PAL.white); p.px(38, 8, PAL.silver);
    spark(p, 10, 8, PAL.blue3);
  },
  // 剑柄打击：倒握宽刃剑金柄头前突 + 白爆星 + 右上飘出一张牌（抽牌）
  pommelStrike(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.shadow);
    stamp(p, 34, 34, 4, 8, s => {
      for (let i = 0; i < 16; i++) {
        const x = 4 + i;
        const y = 28 - i;
        s.px(x, y, PAL.silver);
        s.px(x, y - 1, PAL.gray3);
        s.px(x - 1, y, PAL.white);
      }
      s.px(20, 12, PAL.gold2); s.px(21, 11, PAL.gold2); s.px(19, 11, PAL.gold3); s.px(22, 12, PAL.gold1);
      s.px(20, 13, PAL.gold2); s.px(19, 12, PAL.gold3);
      for (let i = 0; i < 5; i++) { s.px(22 + i, 10 - i, i % 2 ? PAL.red1 : PAL.bronze); s.px(23 + i, 10 - i, PAL.red1); }
      s.rect(27, 3, 3, 3, PAL.gold2);
      s.px(27, 3, PAL.gold3); s.px(29, 5, PAL.gold1);
    });
    burst(p, 36, 10, PAL.white, 6);
    stamp(p, 14, 18, 46, 26, s => {
      s.rect(2, 2, 9, 13, PAL.gray3);
      s.rect(3, 3, 7, 11, PAL.white);
      s.rect(5, 6, 3, 3, PAL.blue2);
    });
  },
  // 耸肩：巨大银肩甲 + 弹开的箭矢与偏转弧
  shrugItOff(p) {
    grad3(p, PAL.shadow, PAL.blue1, PAL.bgMid);
    stamp(p, 34, 30, 8, 14, s => {
      s.draw([
        '.....wwwSSSS........',
        '...wwSSSSSSSSS......',
        '..wSSSSSSSSSSSS.....',
        '.wSSSSSSSSSSSSSS....',
        '.wSSSSSSSSSSSSSSS...',
        'wSSSSSSSSSSSSSSSS...',
        'wSSSSSSSSSSSSSSSSG..',
        'wSSSSSSSSSSSSSSSSG..',
        '.FFFFFFFFFFFFFFFG...',
        '.wSSSSSSSSSSSSSSG...',
        '.wSSSSSSSSSSSSSG....',
        '..FFFFFFFFFFFFF.....',
        '..wSSSSSSSSSSSG.....',
        '...GGGGGGGGGGG......',
      ], { S: PAL.silver, w: PAL.white, G: PAL.gray3, F: PAL.gray1 }, 0, 2);
    });
    stamp(p, 26, 18, 30, 2, s => {
      for (let i = 0; i < 14; i++) s.px(4 + i, 12 - (i * 0.55 | 0), PAL.bronze);
      s.px(3, 12, PAL.silver); s.px(2, 13, PAL.silver); s.px(4, 13, PAL.silver);
      s.px(18, 4, PAL.orange1); s.px(19, 3, PAL.orange1); s.px(18, 3, PAL.red1);
    });
    ring(p, 30, 20, 12, PAL.white, -Math.PI * 0.75, -Math.PI * 0.2);
    spark(p, 24, 6, PAL.blue3);
  },
  // 淬毒之刃：滴毒短匕 + 三滴坠毒 + 底部毒洼
  poisonStab(p) {
    grad3(p, PAL.shadow, PAL.green1, PAL.bgDark, 18, 36);
    halo(p, 32, 20, 14, PAL.green1);
    stamp(p, 30, 32, 18, 4, s => {
      for (let i = 0; i < 14; i++) {
        const x = 8 + i * 0.6 | 0;
        const y = 3 + i;
        s.px(x, y, PAL.silver); s.px(x + 1, y, PAL.gray3);
        if (i < 10) s.px(x - 1, y, PAL.white);
      }
      s.px(15, 17, PAL.gold2); s.px(17, 17, PAL.gold2); s.px(16, 17, PAL.gold3);
      s.px(16, 18, PAL.bronze); s.px(17, 19, PAL.red1); s.px(17, 20, PAL.bronze);
      s.px(10, 6, PAL.poison); s.px(12, 10, PAL.green3); s.px(13, 13, PAL.poison);
    });
    p.px(26, 30, PAL.poison); p.px(26, 31, PAL.green2);
    p.px(30, 35, PAL.poison); p.px(30, 36, PAL.green2);
    p.px(23, 39, PAL.poison);
    for (let x = 20; x <= 38; x++) if ((x & 1) === 0) p.px(x, 44, PAL.green2);
    p.rect(24, 43, 10, 1, PAL.poison);
    spark(p, 48, 12, PAL.green3);
  },
  // 烈焰斩:火焰弧光沿剑劈落 + 黑剑影
  flameSlash(p) {
    grad3(p, PAL.shadow, PAL.red1, PAL.bgDark, 15, 36);
    ring(p, 10, 44, 36, PAL.red2, -Math.PI * 0.5, -Math.PI * 0.05);
    ring(p, 10, 44, 32, PAL.orange1, -Math.PI * 0.52, -Math.PI * 0.04);
    ring(p, 10, 44, 29, PAL.orange2, -Math.PI * 0.5, -Math.PI * 0.03);
    ring(p, 10, 44, 26, PAL.yellow1, -Math.PI * 0.46, -Math.PI * 0.02);
    stamp(p, 34, 32, 8, 6, s => swordDiag(s, 28, 3, 20));
    flame(p, 40, 20, 9, 3);
    flame(p, 26, 14, 7, 2);
    p.px(52, 34, PAL.orange2); p.px(56, 28, PAL.yellow1); p.px(14, 10, PAL.orange1);
  },
  // 坚毅：正面铁拳（四指甲片黑缝分明 + 侧拇指 + 腕甲）+ 背后岩裂 + 白砂砾
  trueGrit(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.stone2, 14, 34);
    p.px(10, 8, PAL.black); p.px(11, 9, PAL.black); p.px(11, 10, PAL.black); p.px(12, 11, PAL.black);
    p.px(52, 12, PAL.black); p.px(51, 13, PAL.black); p.px(51, 14, PAL.black);
    stamp(p, 30, 32, 17, 8, s => {
      s.draw([
        '..FFFFFFFFFFFFFFFF....',
        '.FSSSSkSSSSkSSSSkSF...',
        '.FwSSSkwSSSkwSSSkSF...',
        '.FwSSSkwSSSkwSSSkSFF..',
        '.FSSSSkSSSSkSSSSkSSFF.',
        '.FFFFFFFFFFFFFFFFFSSF.',
        '.FSSSSSSSSSSSSSSFFSSF.',
        '.FwSSSSSSSSSSSSSFwSSF.',
        '.FSSSSSSSSSSSSSSFSSFF.',
        '.FSSSSSSSSSSSSSSFSSF..',
        '..FSSSSSSSSSSSSFFFF...',
        '..FFSSSSSSSSSSFF......',
        '...FFFFFFFFFFFF.......',
        '...GGGGGGGGGGGG.......',
        '...GSSSSSSSSSSG.......',
        '...GGGGGGGGGGGG.......',
      ], { S: PAL.silver, w: PAL.white, G: PAL.gray3, F: PAL.gray1, k: PAL.black }, 2, 2);
    });
    spark(p, 12, 30, PAL.white);
    spark(p, 52, 26, PAL.white);
    spark(p, 44, 8, PAL.gray3);
  },
  // 晾衣绳:横贯全幅的铁臂横扫 + 速度线 + 右端撞星
  clothesline(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.shadow);
    for (let x = 2; x < 30; x += 3) { p.px(x, 18, PAL.gray3); p.px(x + 1, 18, PAL.gray3); }
    for (let x = 4; x < 26; x += 3) { p.px(x, 26, PAL.gray2); p.px(x + 1, 26, PAL.gray2); }
    stamp(p, 58, 18, 3, 15, s => {
      s.rect(2, 5, 40, 5, PAL.silver);
      s.rect(2, 5, 40, 1, PAL.white);
      s.rect(2, 9, 40, 1, PAL.gray1);
      s.rect(14, 4, 3, 7, PAL.gray3);
      s.rect(28, 4, 3, 7, PAL.gray3);
      s.draw(['..FFFF.', '.FSSSSF', 'FSSwwSS', 'FSSSSSS', '.FSSSSF', '..FFFF.'], { S: PAL.silver, w: PAL.white, F: PAL.gray1 }, 42, 2);
    });
    burst(p, 56, 14, PAL.yellow1, 5);
    spark(p, 48, 32, PAL.gray3);
  },
  // 武装：铁砧上的宽刃剑与落锤 + 锻造火星（升级感）
  armaments(p) {
    grad3(p, PAL.shadow, PAL.bgMid, PAL.stone1);
    stamp(p, 40, 20, 12, 26, s => {
      s.draw([
        'FFFFFFFFFFFFFFFFFFFFFFFFFFFF....',
        'hGGGGGGGGGGGGGGGGGGGGGGGGGGGF...',
        'hGGGGGGGGGGGGGGGGGGGGGGGGGGGGF..',
        '.....hGGGGGGGGGGGGGGF...........',
        '......hGGGGGGGGGGGGF............',
        '......hGGGGGGGGGGGGF............',
        '....hGGGGGGGGGGGGGGGGF..........',
        '...hGGGGGGGGGGGGGGGGGGF.........',
      ], { G: PAL.gray2, h: PAL.gray3, F: PAL.gray1 }, 2, 8);
    });
    stamp(p, 42, 12, 9, 20, s => {
      // 平放的宽刃剑：白刃锋/银身/灰底 + 金护手 + 缠柄
      s.px(2, 5, PAL.silver);
      for (let x = 3; x < 30; x++) {
        s.px(x, 3, PAL.white);
        s.px(x, 4, PAL.silver);
        s.px(x, 5, PAL.gray3);
      }
      s.rect(30, 2, 2, 5, PAL.gold2);
      s.px(30, 2, PAL.gold3); s.px(31, 6, PAL.gold1);
      for (let x = 32; x < 38; x++) s.px(x, 4, x % 2 ? PAL.red1 : PAL.bronze);
      s.px(38, 4, PAL.gold3);
    });
    stamp(p, 18, 18, 30, 2, s => {
      s.rect(4, 2, 8, 6, PAL.gray3);
      s.rect(4, 2, 8, 2, PAL.stone3);
      s.rect(7, 8, 2, 8, PAL.bronze);
    });
    spark(p, 26, 26, PAL.yellow1);
    spark(p, 40, 24, PAL.orange2);
    spark(p, 33, 20, PAL.yellow1);
  },
  // 放血：斜伸的苍白前臂张开手掌，腕口滴血成洼；右侧兑换出两点能量辉光
  bloodletting(p) {
    grad3(p, PAL.bgDark, PAL.shadow, PAL.bgMid, 18, 36);
    stamp(p, 40, 24, 4, 4, s => {
      s.draw([
        'TTTTT.................',
        'TTTTTTTT..............',
        'tTTTTTTTTTT...........',
        'ttTTTTTTTTTTTT........',
        '.ttTTTTTTTTTTTTT......',
        '..ttTTTTTTTTTTTTT.....',
        '...ttTTTTTTTTTTTTT....',
        '....ttTTTTTTTTTTTt....',
        '......ttTTTTTTTTtt....',
        '........ttttttttt.....',
        '..........T.TT.T......',
        '..........T.TT.T......',
        '...........t..t.......',
      ], { T: PAL.skin1, t: PAL.skin2 }, 0, 2);
      // 腕口割痕
      s.px(14, 9, PAL.red2); s.px(15, 9, PAL.red2); s.px(16, 10, PAL.red1);
    });
    // 坠落血滴（大→小）
    p.px(22, 24, PAL.red2); p.px(22, 25, PAL.red2); p.px(21, 25, PAL.red1);
    p.px(26, 30, PAL.red2); p.px(26, 31, PAL.red1);
    p.px(23, 36, PAL.red2);
    // 血洼（椭圆 + 高光）
    stamp(p, 28, 9, 12, 39, s => {
      s.rect(4, 4, 20, 3, PAL.red1);
      s.rect(6, 3, 16, 2, PAL.red1);
      s.rect(8, 3, 9, 1, PAL.red2);
      s.px(9, 4, PAL.red2); s.px(10, 4, PAL.red2);
    });
    // 兑得的能量光点
    spark(p, 50, 13, PAL.yellow1);
    p.px(49, 12, PAL.orange2); p.px(51, 14, PAL.orange2);
    spark(p, 56, 24, PAL.yellow1);
  },
  // 全身撞击：铠甲躯干向右猛冲 + 左侧拖出冲刺线 + 右缘撞击波
  bodySlam(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.stone2, 14, 36);
    for (let i = 0; i < 3; i++) {
      const y = 14 + i * 9;
      for (let x = 2 + i * 2; x < 22 + i * 2; x += 3) { p.px(x, y, PAL.gray3); p.px(x + 1, y, PAL.white); }
    }
    stamp(p, 30, 36, 24, 6, s => {
      s.draw([
        '......wwSSSS..',
        '.....wSSSSSSs.',
        '.....wSSkkSSs.',
        '.....wSSSSSSs.',
        '......ssssss..',
        '...wwSSSSSSSSs',
        '..wwSSSSSSSSSs',
        '.wwSSSSSSSSSSs',
        '.wSSSSwwSSSSSs',
        'wSSSSSwwSSSSSs',
        'wSSSSSSSSSSSss',
        'wSSSSSSSSSSSss',
        'wSSSSSSSSSSsss',
        '.sSSSSSSSSSss.',
        '.sSSSSSSSSss..',
        '..fffffffff...',
        '..wSSs..wSSs..',
        '..wSSs..wSSs..',
        '..ssss..ssss..',
      ], { S: PAL.silver, w: PAL.white, s: PAL.gray3, f: PAL.gray1, k: PAL.black }, 2, 8);
      s.px(9, 10, PAL.yellow1);
    });
    ring(p, 58, 26, 8, PAL.white, Math.PI * 0.6, Math.PI * 1.4);
    ring(p, 58, 26, 11, PAL.gray3, Math.PI * 0.65, Math.PI * 1.35);
    burst(p, 57, 26, PAL.yellow1, 3);
  },

  // ========== uncommon ==========
  // 上勾拳：大号铁拳自下轰起 + 双层上升弧光 + 击星
  uppercut(p) {
    grad3(p, PAL.shadow, PAL.bgMid, PAL.stone1);
    ring(p, 48, 44, 28, PAL.white, Math.PI * 1.12, Math.PI * 1.5);
    ring(p, 48, 44, 29, PAL.white, Math.PI * 1.14, Math.PI * 1.48);
    ring(p, 48, 44, 33, PAL.gray3, Math.PI * 1.16, Math.PI * 1.46);
    stamp(p, 26, 40, 19, 8, s => {
      s.draw([
        '...FFFFFFFF...',
        '..FSSSSSSSSF..',
        '.FSwSkwSkwSSF.',
        '.FSwSkwSkwSSF.',
        '.FSSSkSSkSSSF.',
        'FSSSSSSSSSSSSF',
        'FSwSSSSSSSSSSF',
        'FSwSSSSSSSSSSF',
        'FSSSSSSSSSSSF.',
        '.FSSSSSSSSSF..',
        '.FFSSSSSSSFF..',
        '..FGGGGGGF....',
        '..FSSSSSGF....',
        '..FSSSSSGF....',
        '...GSSSSG.....',
        '...GSSSSG.....',
        '....GGGG......',
      ], { S: PAL.silver, w: PAL.white, G: PAL.gray3, F: PAL.gray1, k: PAL.black }, 2, 4);
    });
    burst(p, 35, 7, PAL.yellow1, 5);
    spark(p, 20, 12, PAL.orange2);
    spark(p, 50, 14, PAL.orange2);
  },
  // 旋风斩：环形旋转刀光——双圈断裂弧 + 四处刃闪 + 中心人影
  whirlwind(p) {
    grad3(p, PAL.shadow, PAL.bgMid, PAL.stone1);
    stamp(p, 12, 16, 26, 16, s => {
      s.draw(['..oo..', '.oooo.', '..oo..', '.oooo.', 'oooooo', 'oooooo', '.o..o.', '.o..o.'],
        { o: PAL.stone1 }, 3, 2);
    });
    for (const [r, c] of [[22, PAL.white], [26, PAL.silver], [30, PAL.gray3]] as const) {
      ring(p, 32, 24, r, c, Math.PI * 0.05, Math.PI * 0.42);
      ring(p, 32, 24, r, c, Math.PI * 0.55, Math.PI * 0.92);
      ring(p, 32, 24, r, c, Math.PI * 1.05, Math.PI * 1.42);
      ring(p, 32, 24, r, c, Math.PI * 1.55, Math.PI * 1.92);
    }
    spark(p, 54, 12, PAL.blue3);
    spark(p, 10, 34, PAL.blue3);
    spark(p, 32, 3, PAL.white);
    spark(p, 30, 45, PAL.white);
  },
  // 震荡波：三重同心扩散环 + 放射地裂
  shockwave(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.stone2, 14, 32);
    halo(p, 32, 26, 8, PAL.blue3);
    ring(p, 32, 26, 6, PAL.white);
    ring(p, 32, 26, 12, PAL.blue3);
    ring(p, 32, 26, 13, PAL.blue3);
    ring(p, 32, 26, 19, PAL.blue2);
    ring(p, 32, 26, 25, PAL.blue1);
    for (const [dx, dy] of [[-1, 1], [1, 1], [-1.6, 0.5], [1.6, 0.5]] as const) {
      for (let i = 8; i < 20; i++) p.px(32 + dx * i | 0, 26 + dy * i * 0.8 | 0, PAL.black);
    }
    spark(p, 32, 26, PAL.white);
  },
  // 幽魂护甲：对称幽蓝板甲（V 领 + 分段腹甲）悬浮，下缘散成雾缕
  ghostArmor(p) {
    grad3(p, PAL.shadow, PAL.purple1, PAL.bgDark, 15, 36);
    stamp(p, 30, 26, 17, 6, s => {
      s.draw([
        '....bbbbbbb....',
        '..bbBBBBBBbb...',
        '.bBBBBBBBBBBbb.',
        'bBBBBBBBBBBBBb.',
        'bBBBBBBBBBBBBBs',
        'bBwwBBBBBBBBBBs',
        'bBwBBBBBBBBBBBs',
        '.bBBBBBBBBBBBBs',
        '.bBBBBBBBBBBBBs',
        '..bBBBBBBBBBBBs',
        '..bBBBBBBBBBBBs',
        '..bbbbbbbbbbbbb',
        '..bBBBBBBBBBBBs',
        '..bBBBBBBBBBBBs',
        '...bbbbbbbbbbbb',
        '...bBBBBBBBBBBs',
        '....bBBBBBBBBBs',
        '.....bbBBBBBBbb',
        '......bbbbbbb..',
        '....b...b..b...',
        '......b....b...',
      ], { B: PAL.blue3, b: PAL.blue2, s: PAL.blue2, w: PAL.white }, 0, 2);
      s.mirror();
    });
    spark(p, 13, 11, PAL.blue3);
    spark(p, 51, 29, PAL.blue3);
    p.px(20, 40, PAL.blue2); p.px(44, 38, PAL.blue2); p.px(32, 42, PAL.blue2);
  },
  // 燃烧契约：羊皮卷右下角起火 + 黑符文 + 红蜡印
  burningPact(p) {
    grad3(p, PAL.shadow, PAL.bgMid, PAL.red1, 16, 38);
    stamp(p, 38, 32, 12, 6, s => {
      s.rect(2, 3, 30, 24, PAL.gold3);
      s.rect(2, 3, 30, 1, PAL.white);
      s.rect(2, 25, 28, 2, PAL.gold2);
      s.rect(30, 5, 2, 20, PAL.gold2);
      for (let i = 0; i < 4; i++) s.rect(6, 7 + i * 4, 18 - i * 3, 1, PAL.gray1);
      s.rect(6, 21, 8, 1, PAL.gray1);
      disc(s, 25, 21, 2, PAL.red2);
      s.px(24, 20, PAL.red1);
      s.px(28, 24, PAL.black); s.px(29, 23, PAL.black); s.px(27, 25, PAL.black);
      s.px(29, 25, PAL.shadow); s.px(28, 26, PAL.shadow);
    });
    flame(p, 46, 40, 12, 4);
    flame(p, 40, 42, 7, 2);
    p.px(52, 24, PAL.orange2); p.px(50, 18, PAL.yellow1); p.px(55, 30, PAL.orange1);
  },
  // 吞噬：黑口三角白獠牙合拢咬向红心 + 垂涎血滴
  feed(p) {
    grad3(p, PAL.bgDark, PAL.shadow, PAL.red1, 16, 40);
    halo(p, 32, 24, 13, PAL.red1);
    stamp(p, 40, 38, 12, 2, s => {
      s.draw(['..RR.RR..', '.RRRRRRR.', '.RwRRRRR.', '..RRRRR..', '...RRR...', '....R....'], { R: PAL.red2, w: PAL.white }, 13, 4);
      s.draw([
        'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
        'kWWkkkWWkkkWWkkkkWWkkkWWkkkWWkkk',
        'kWWWkWWWkkWWWkkkWWWkkWWWkkWWWkkk',
        '.kWkkkWkkkkWkkkkkWkkkkWkkkkWkk..',
        '..kkkkkkkkkkkkkkkkkkkkkkkkkkk...',
        '..kkkkkkkkkkkkkkkkkkkkkkkkkkk...',
        '.kkWkkkkWkkkkWkkkkkWkkkkWkkkkk..',
        'kkWWWkkWWWkkWWWkkkWWWkkWWWkkkkk.',
        'kWWWWkWWWWkWWWWkkWWWWkWWWWkWWkk.',
        'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
      ], { k: PAL.black, W: PAL.white }, 0, 12);
    });
    p.px(24, 44, PAL.red2); p.px(38, 45, PAL.red2); p.px(31, 46, PAL.red1);
    spark(p, 12, 12, PAL.red2);
    spark(p, 52, 14, PAL.red2);
  },
  // 地狱之刃:竖剑被地狱火整体吞没 + 地面熔裂
  infernoBlade(p) {
    grad3(p, PAL.red1, PAL.shadow, PAL.bgDark, 12, 34);
    for (let x = 8; x < 56; x += 2) p.px(x, 40 + (x % 5 === 0 ? 1 : 0), PAL.red2);
    p.rect(24, 41, 16, 1, PAL.orange1);
    flame(p, 32, 40, 34, 9);
    flame(p, 24, 38, 18, 4);
    flame(p, 41, 39, 22, 5);
    stamp(p, 14, 40, 25, 4, s => swordUp(s, 6, 2, 28));
    p.px(14, 16, PAL.orange2); p.px(50, 20, PAL.orange2); p.px(48, 10, PAL.yellow1);
    p.px(16, 30, PAL.yellow1);
  },
  // 毒雾：绿雾团中浮出骷髅面孔 + 边缘雾散点
  venomMist(p) {
    grad3(p, PAL.bgDark, PAL.green1, PAL.shadow, 14, 38);
    halo(p, 32, 24, 19, PAL.green1);
    halo(p, 20, 30, 10, PAL.green2);
    halo(p, 46, 18, 9, PAL.green2);
    stamp(p, 36, 30, 14, 8, s => {
      s.draw([
        '....gggggggg....',
        '..gggGGGGGGgg...',
        '.ggGGGGGGGGGgg..',
        '.gGGGGGGGGGGGg..',
        'ggGkkGGGGkkGGgg.',
        'ggGkkGGGGkkGGgg.',
        'gGGGGGkkGGGGGGg.',
        'gGGGGkkkkGGGGgg.',
        '.gGGGGGGGGGGgg..',
        '.ggGkGkGkGkGg...',
        '..ggGGGGGGGg....',
        '...ggggggggg....',
      ], { g: PAL.green2, G: PAL.green3, k: PAL.black }, 0, 6);
    });
    for (const [x, y] of [[10, 12], [54, 32], [14, 38], [50, 8], [6, 26], [58, 20]] as const) {
      p.px(x, y, PAL.poison);
      p.px(x + 1, y, PAL.green2);
    }
    spark(p, 44, 40, PAL.poison);
  },
  // 回气：粗白螺旋气流盘旋上升 + 水平风尾 + 回复光点
  secondWind(p) {
    grad3(p, PAL.bgMid, PAL.blue1, PAL.shadow, 15, 36);
    // 三圈递缩的粗螺旋（双线加厚）
    for (const [cy, r, a0, a1] of [
      [32, 15, Math.PI * 0.85, Math.PI * 2.05],
      [24, 11, Math.PI * 1.0, Math.PI * 2.35],
      [17, 7, Math.PI * 1.15, Math.PI * 2.7],
      [12, 4, Math.PI * 1.3, Math.PI * 3.0],
    ] as const) {
      ring(p, 32, cy, r, PAL.white, a0, a1);
      ring(p, 32, cy, r - 1, PAL.blue3, a0 + 0.15, a1 - 0.1);
    }
    p.px(33, 7, PAL.white); p.px(34, 6, PAL.white); p.px(35, 6, PAL.blue3);
    // 底部拖出的风尾
    for (let x = 6; x < 26; x += 3) { p.px(x, 40, PAL.blue3); p.px(x + 1, 40, PAL.blue2); }
    for (let x = 40; x < 58; x += 3) { p.px(x, 37, PAL.blue3); p.px(x + 1, 37, PAL.blue2); }
    for (const [x, y] of [[14, 18], [50, 24], [20, 8], [46, 10]] as const) spark(p, x, y, PAL.green3);
  },
  // 战斗专注：额间竖目睁开 + 三张扇形牌背 + 放射专注线
  battleTrance(p) {
    grad3(p, PAL.purple1, PAL.shadow, PAL.bgDark, 14, 34);
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i - 3.5) * 0.28;
      for (let r = 15; r < 20; r++) p.px(32 + Math.cos(a) * r | 0, 15 + Math.sin(a) * r | 0, PAL.purple2);
    }
    stamp(p, 22, 14, 21, 8, s => {
      s.draw([
        '....PPPPPPPPPP....',
        '..PPpppppppppPPP..',
        '.PPppwwWWWwwpppPP.',
        'PPppwWWkkkWWwppPPP',
        '.PPppwwWkWwwpppPP.',
        '..PPpppwWwpppPPP..',
        '....PPPPPPPPPP....',
      ], { P: PAL.purple2, p: PAL.purple3, w: PAL.white, W: PAL.blue3, k: PAL.black }, 0, 3);
    });
    stamp(p, 40, 22, 12, 26, s => {
      const card = (ox: number, oy: number): void => {
        s.rect(ox, oy, 10, 14, PAL.stone1);
        s.rect(ox + 1, oy + 1, 8, 12, PAL.stone2);
        s.rect(ox + 3, oy + 4, 4, 6, PAL.gold1);
        s.px(ox + 4, oy + 6, PAL.gold2);
      };
      card(2, 6); card(13, 3); card(24, 6);
    });
    spark(p, 12, 10, PAL.purple3);
    spark(p, 52, 12, PAL.purple3);
  },
  // 蓄力：屈臂展示鼓起的二头肌（上臂横伸 + 前臂上竖握拳 + 肌峰高光）+ 红色力量弧纹
  flexMuscle(p) {
    grad3(p, PAL.shadow, PAL.red1, PAL.bgMid, 15, 36);
    stamp(p, 34, 34, 16, 6, s => {
      s.draw([
        '..................TTTT..',
        '.................TTTTTT.',
        '.................TwTTTt.',
        '.................TTTTTt.',
        '..................TTTt..',
        '..................TTTt..',
        '.........wwTT.....TTTt..',
        '.......wwTTTTTT...TTTt..',
        '......wTTTTTTTTT..TTTt..',
        '.....wTTTTTTTTTTT.TTTt..',
        '....wTTTTTTTTTTTTTTTTt..',
        '....TTTTTTTTTTTTTTTTTt..',
        'TTTTTTTTTTTTTTTTTTTTTt..',
        'TTTTTTTTTTTTTTTTTTTtt...',
        'TTTTTTTTTTTTTTTTTttt....',
        'tttTTTTTTTTTTTtttt......',
        '..ttttttttttttt.........',
        '..FFFFF.................',
        '..FFFFF.................',
      ], { T: PAL.skin1, t: PAL.skin2, w: PAL.white, F: PAL.gray1 }, 0, 4);
    });
    // 肌峰上方力量弧纹
    ring(p, 30, 20, 15, PAL.red2, -Math.PI * 0.82, -Math.PI * 0.5);
    ring(p, 30, 20, 18, PAL.orange1, -Math.PI * 0.78, -Math.PI * 0.54);
    burst(p, 51, 8, PAL.orange2, 3);
    spark(p, 14, 12, PAL.red2);
    spark(p, 58, 26, PAL.red2);
  },
  // 壁垒：双层城墙堞口 + 蓝旗 —— 「格挡翻倍」的城防意象
  entrench(p) {
    grad3(p, PAL.bgDark, PAL.bgMid, PAL.stone1, 16, 40);
    stamp(p, 52, 16, 6, 8, s => {
      for (let x = 2; x < 50; x++) for (let y = 6; y < 14; y++) s.px(x, y, PAL.stone1);
      for (let x = 2; x < 50; x += 8) s.rect(x, 2, 5, 4, PAL.stone1);
      for (let x = 2; x < 50; x += 8) s.rect(x, 2, 5, 1, PAL.stone2);
      for (let x = 2; x < 50; x += 5) s.px(x, 9, PAL.shadow);
    });
    stamp(p, 60, 22, 2, 24, s => {
      for (let x = 2; x < 58; x++) for (let y = 8; y < 22; y++) s.px(x, y, PAL.stone2);
      for (let x = 2; x < 58; x += 9) s.rect(x, 2, 6, 6, PAL.stone2);
      for (let x = 2; x < 58; x += 9) { s.rect(x, 2, 6, 1, PAL.stone3); s.px(x, 3, PAL.stone3); }
      for (let y = 10; y < 22; y += 4) for (let x = 2; x < 58; x += 7) {
        for (let i = 0; i < 6 && x + i < 58; i++) s.px(x + i + (y % 8 === 2 ? 3 : 0), y, PAL.shadow);
      }
      s.rect(2, 8, 56, 1, PAL.stone3);
      s.px(12, 14, PAL.black); s.px(13, 15, PAL.black);
      s.rect(28, 12, 4, 6, PAL.shadow);
      s.rect(29, 13, 2, 5, PAL.black);
    });
    stamp(p, 10, 14, 28, 3, s => {
      s.rect(3, 2, 1, 10, PAL.gray3);
      s.draw(['BBBB', 'BBB.', 'BB..'], { B: PAL.blue2 }, 4, 2);
    });
    spark(p, 12, 8, PAL.gray3);
  },
  // 仪式匕首：大号弯刃倒悬于烛坛之上 + 紫符文环绕 + 尖端血珠
  ritualDagger(p) {
    grad3(p, PAL.purple1, PAL.shadow, PAL.bgDark, 13, 34);
    halo(p, 32, 18, 9, PAL.purple2);
    stamp(p, 26, 34, 20, 1, s => {
      s.draw([
        '.......gg....',
        '......gAAg...',
        '.......gg....',
        '......SSS....',
        '.....wSSSs...',
        '.....wSSSs...',
        '.....wSSSs...',
        '....wSSSs....',
        '....wSSSs....',
        '....wSSs.....',
        '...wSSSs.....',
        '...wSSs......',
        '..wSSs.......',
        '..wSs........',
        '.wSs.........',
        '.wS..........',
        '.w...........',
      ], { S: PAL.silver, s: PAL.gray3, w: PAL.white, g: PAL.gold2, A: PAL.purple3 }, 4, 2);
      // 金护手横杆
      s.rect(7, 5, 9, 1, PAL.gold2);
      s.px(7, 5, PAL.gold3); s.px(15, 5, PAL.gold1);
    });
    p.px(28, 38, PAL.red2); p.px(28, 39, PAL.red1);
    stamp(p, 36, 10, 14, 40, s => {
      s.rect(2, 3, 30, 4, PAL.stone2);
      s.rect(2, 3, 30, 1, PAL.stone3);
      s.rect(5, 7, 24, 2, PAL.stone1);
      s.px(9, 4, PAL.red2); s.px(24, 5, PAL.red2);
    });
    for (const [x, y] of [[14, 10], [50, 14], [10, 26], [54, 28]] as const) {
      p.px(x, y, PAL.purple3);
      p.px(x, y - 1, PAL.purple2);
      p.px(x + 1, y, PAL.purple2);
    }
    spark(p, 44, 6, PAL.purple3);
  },
  // 巨刃：一柄过大的巨剑插入石地 + 基座裂纹 + 刃身寒光
  heavyBlade(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.stone2, 14, 34);
    halo(p, 32, 18, 13, PAL.stone3);
    stamp(p, 24, 46, 20, 1, s => {
      s.px(11, 1, PAL.white);
      for (let y = 2; y < 30; y++) {
        const hw = y < 4 ? 1 : 2;
        for (let dx = -hw; dx <= hw; dx++) s.px(11 + dx, y, dx === -hw ? PAL.white : dx === hw ? PAL.gray3 : PAL.silver);
      }
      for (let y = 6; y < 28; y += 4) s.px(11, y, PAL.gray3);
      for (let dx = -6; dx <= 6; dx++) s.px(11 + dx, 30, PAL.gold2);
      s.px(5, 30, PAL.gold3); s.px(17, 30, PAL.gold1);
      s.px(5, 31, PAL.gold3); s.px(17, 31, PAL.gold1);
      for (let y = 31; y < 36; y++) s.px(11, y, y % 2 ? PAL.red1 : PAL.bronze);
      s.px(11, 36, PAL.gold3); s.px(10, 36, PAL.gold2); s.px(12, 36, PAL.gold2);
    });
    p.px(28, 44, PAL.black); p.px(26, 45, PAL.black); p.px(24, 45, PAL.black);
    p.px(38, 44, PAL.black); p.px(40, 45, PAL.black);
    p.px(30, 46, PAL.shadow); p.px(36, 46, PAL.shadow);
    spark(p, 34, 14, PAL.white);
    spark(p, 18, 24, PAL.gray3);
  },
  // 燃心：跳动的心脏内燃火焰 + 升腾余烬
  inflame(p) {
    grad3(p, PAL.shadow, PAL.red1, PAL.bgDark, 14, 36);
    halo(p, 32, 24, 14, PAL.red2);
    stamp(p, 30, 28, 17, 10, s => {
      s.draw([
        '..RRRR....RRRR..',
        '.RRRRRR..RRRRRR.',
        'RRwwRRRRRRRRRRRr',
        'RwwRRRRRRRRRRRrr',
        'RwRRRRRRRRRRRRrr',
        'RRRRRRRRRRRRRrrr',
        '.RRRRRRRRRRRrrr.',
        '.RRRRRRRRRRRrrr.',
        '..RRRRRRRRRrrr..',
        '...RRRRRRRrrr...',
        '....RRRRRrrr....',
        '.....RRRrrr.....',
        '......RRrr......',
        '.......Rr.......',
      ], { R: PAL.red2, r: PAL.red1, w: PAL.white }, 0, 4);
    });
    flame(p, 38, 30, 12, 3);
    p.px(44, 12, PAL.orange2); p.px(20, 10, PAL.orange1); p.px(48, 20, PAL.yellow1);
    p.px(16, 22, PAL.orange2);
  },
  // 金属化：宽肩收腰的躯干，左肉右钢，正中铆钉分界 + 钢侧反光
  metallicize(p) {
    grad3(p, PAL.bgMid, PAL.shadow, PAL.stone1, 14, 36);
    stamp(p, 36, 36, 14, 4, s => {
      s.draw([
        '.......TTTkSSS.......',
        '.......TTTkSSS.......',
        '...TTTTTTTkSSSSSSS...',
        '.TTTTTTTTTkSSSSSSSSS.',
        'TTTTTTTTTTkSSSSSSSSSS',
        'TTT.TTTTTTkSSSSSS.SSs',
        'TTT.TTTTTTkSSwSSS.Sss',
        'ttT.TTTTTTkSSwSSS.Sss',
        'ttT.TTTTTTkSSSSSS.sss',
        '.tt.TTTTTTkSSSSSs.ss.',
        '.tt.tTTTTTkSSSSSs.ss.',
        '....tTTTTTkSSSSs.....',
        '.....tTTTTkSSSs......',
        '.....tTTTTkSSSs......',
        '.....tTTTTkSSSs......',
        '....tTTTTTkSSSSs.....',
        '....ttttttkssssss....',
      ], { T: PAL.skin1, t: PAL.skin2, S: PAL.silver, s: PAL.gray3, w: PAL.white, k: PAL.black }, 0, 6);
      // 分界线铆钉
      s.px(10, 8, PAL.gray3); s.px(10, 11, PAL.gray3); s.px(10, 14, PAL.gray3);
      s.px(10, 17, PAL.gray3); s.px(10, 20, PAL.gray3);
    });
    spark(p, 46, 12, PAL.white);
    spark(p, 50, 32, PAL.silver);
    spark(p, 14, 14, PAL.gray3);
  },
  // 再生术：绿十字辉光 + 环形新叶光点上升
  regenPower(p) {
    grad3(p, PAL.bgMid, PAL.green1, PAL.shadow, 15, 36);
    halo(p, 32, 22, 15, PAL.green2);
    ring(p, 32, 22, 14, PAL.green3);
    stamp(p, 20, 22, 22, 12, s => {
      s.rect(7, 2, 6, 16, PAL.green2);
      s.rect(2, 7, 16, 6, PAL.green2);
      s.rect(8, 3, 2, 14, PAL.green3);
      s.rect(3, 8, 14, 2, PAL.green3);
      s.px(8, 4, PAL.white); s.px(4, 9, PAL.white);
    });
    for (const [x, y] of [[14, 10], [50, 16], [12, 34], [52, 34], [32, 6]] as const) spark(p, x, y, PAL.green3);
    p.px(20, 42, PAL.green2); p.px(44, 40, PAL.green2);
  },
  // 荆棘：粗藤花环（双圈藤蔓 + 楔形尖刺白锋）+ 叶点 + 中心血珠
  thornsPower(p) {
    grad3(p, PAL.shadow, PAL.green1, PAL.bgDark, 14, 36);
    ring(p, 32, 23, 15, PAL.green1);
    ring(p, 32, 23, 14, PAL.green2);
    ring(p, 32, 23, 13, PAL.green2);
    ring(p, 32, 23, 12, PAL.green1);
    // 楔形尖刺：由粗到细向外收锋
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.31;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let t = 0; t < 5; t++) {
        const x = Math.round(32 + ca * (14 + t));
        const y = Math.round(23 + sa * (14 + t));
        p.px(x, y, t === 4 ? PAL.white : PAL.green2);
        if (t < 2) {
          p.px(x + Math.round(-sa), y + Math.round(ca), PAL.green1);
          p.px(x - Math.round(-sa), y - Math.round(ca), PAL.green1);
        }
      }
    }
    // 藤上叶点
    for (const [x, y] of [[22, 13], [44, 18], [20, 31], [40, 34]] as const) {
      p.px(x, y, PAL.green3); p.px(x + 1, y, PAL.green3);
    }
    disc(p, 32, 23, 2, PAL.red1);
    p.px(32, 22, PAL.red2); p.px(31, 22, PAL.white);
    spark(p, 10, 8, PAL.green2);
    spark(p, 54, 38, PAL.green2);
  },

  // ========== rare ==========
  // 恶魔形态：长弯角恶魔剪影自画面底部隆起 + 猩红双目辉光 + 紫边光 + 升腾红烬
  demonForm(p) {
    grad3(p, PAL.purple1, PAL.shadow, PAL.bgDark, 13, 33);
    halo(p, 32, 20, 17, PAL.red1);
    stamp(p, 30, 34, 17, 14, s => {
      s.draw([
        '..pk................kp..',
        '..pkk..............kkp..',
        '...pkk............kkp...',
        '...pkkk..........kkkp...',
        '....pkkk........kkkp....',
        '.....pkkk......kkkp.....',
        '.....pkkk......kkkp.....',
        '......pkkk....kkkp......',
        '......pkkkkkkkkkkp......',
        '.....pkkkkkkkkkkkk......',
        '.....pkkkkkkkkkkkkk.....',
        '.....pkRRkkkkkkRRkk.....',
        '.....pkRRkkkkkkRRkk.....',
        '......pkkkkkkkkkkk......',
        '......pkkkkkkkkkk.......',
        '.......kkkkkkkkk........',
        '....ppkkkkkkkkkkkk......',
        '..ppkkkkkkkkkkkkkkkk....',
        '.pkkkkkkkkkkkkkkkkkkkk..',
        'pkkkkkkkkkkkkkkkkkkkkkk.',
        'pkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkskkkkkkkkkkkskkkkkk',
        'kkkkskkkkkkkkkkkkkskkkkk',
        'kkkskkkkkkkkkkkkkkkskkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkkkkkkkkkkkk',
      ], { k: PAL.black, p: PAL.purple2, R: PAL.red2, s: PAL.shadow }, 3, 0);
    });
    // 双目辉光
    p.px(25, 25, PAL.red1); p.px(30, 25, PAL.red1); p.px(27, 23, PAL.red1);
    p.px(33, 25, PAL.red1); p.px(38, 25, PAL.red1); p.px(36, 23, PAL.red1);
    // 升腾红烬
    for (const [x, y] of [[12, 10], [52, 14], [8, 30], [56, 34], [46, 6], [18, 5]] as const) {
      p.px(x, y, PAL.red2);
      p.px(x, y - 1, PAL.orange1);
    }
  },
  // 街垒：巨石堆叠的加固壁垒 + 银钢包板 + 金铆钉 + 顶部蓝辉
  barricade(p) {
    grad3(p, PAL.bgDark, PAL.bgMid, PAL.stone1, 14, 38);
    halo(p, 32, 14, 12, PAL.blue2);
    stamp(p, 56, 34, 4, 12, s => {
      const block = (x: number, y: number, w: number, h: number, light: number, body: number): void => {
        s.rect(x, y, w, h, body);
        s.rect(x, y, w, 1, light);
        s.px(x, y + 1, light);
      };
      block(2, 22, 16, 8, PAL.stone3, PAL.stone2);
      block(19, 22, 18, 8, PAL.stone2, PAL.stone1);
      block(38, 22, 16, 8, PAL.stone3, PAL.stone2);
      block(6, 14, 18, 7, PAL.stone2, PAL.stone1);
      block(25, 14, 16, 7, PAL.stone3, PAL.stone2);
      block(42, 14, 12, 7, PAL.stone2, PAL.stone1);
      block(12, 7, 14, 6, PAL.stone3, PAL.stone2);
      block(27, 7, 15, 6, PAL.stone2, PAL.stone1);
      block(18, 2, 18, 4, PAL.stone3, PAL.stone2);
      s.rect(2, 30, 52, 2, PAL.gray1);
      // 银钢包板斜箍（宽板 + 铆钉）
      for (let i = 0; i < 22; i++) {
        s.px(8 + i, 26 - i | 0, PAL.gray3);
        s.px(9 + i, 26 - i | 0, PAL.silver);
        s.px(10 + i, 26 - i | 0, PAL.silver);
        s.px(11 + i, 26 - i | 0, PAL.gray3);
      }
      for (let i = 0; i < 20; i++) {
        s.px(30 + i, 28 - i | 0, PAL.gray3);
        s.px(31 + i, 28 - i | 0, PAL.silver);
        s.px(32 + i, 28 - i | 0, PAL.gray3);
      }
      s.px(10, 24, PAL.gold2); s.px(16, 18, PAL.gold2); s.px(24, 10, PAL.gold2);
      s.px(34, 24, PAL.gold2); s.px(42, 16, PAL.gold2);
      s.px(28, 4, PAL.blue3);
    });
    spark(p, 14, 6, PAL.blue3);
    spark(p, 50, 8, PAL.blue3);
  },
  // 献祭：石祭坛上的高焰 + 坛沿血珠 + 双侧烛光 —— 以血换力
  offering(p) {
    grad3(p, PAL.bgDark, PAL.shadow, PAL.purple1, 14, 38);
    halo(p, 32, 18, 14, PAL.orange1);
    flame(p, 32, 30, 22, 6);
    stamp(p, 44, 14, 10, 30, s => {
      s.rect(4, 2, 36, 4, PAL.stone2);
      s.rect(4, 2, 36, 1, PAL.stone3);
      s.rect(10, 6, 24, 3, PAL.stone1);
      s.rect(14, 9, 16, 3, PAL.stone2);
      s.px(9, 4, PAL.red2); s.px(34, 4, PAL.red2); s.px(20, 5, PAL.red1);
    });
    p.px(20, 45, PAL.red2); p.px(44, 45, PAL.red2);
    stamp(p, 6, 12, 8, 26, s => { s.rect(2, 4, 2, 6, PAL.gold3); s.px(2, 3, PAL.orange2); s.px(3, 2, PAL.yellow1); });
    stamp(p, 6, 12, 50, 26, s => { s.rect(2, 4, 2, 6, PAL.gold3); s.px(3, 3, PAL.orange2); s.px(2, 2, PAL.yellow1); });
    p.px(28, 4, PAL.orange2); p.px(38, 6, PAL.yellow1); p.px(33, 2, PAL.orange1);
  },
  // 重锤：带刺巨锤斜劈入地 + 接触点特大冲击星 + 裂地飞石
  bludgeon(p) {
    grad3(p, PAL.bgMid, PAL.stone1, PAL.stone2, 14, 32);
    stamp(p, 44, 40, 14, 2, s => {
      // 锤柄：右上→左下斜握
      for (let i = 0; i < 18; i++) {
        const x = 40 - i;
        const y = 4 + i;
        s.px(x, y, PAL.bronze); s.px(x + 1, y, PAL.gold1); s.px(x, y - 1, PAL.red1);
      }
      // 锤头：左下大方块 + 四向凸刺
      s.rect(10, 20, 18, 14, PAL.gray2);
      s.rect(10, 20, 18, 3, PAL.gray3);
      s.rect(10, 31, 18, 3, PAL.gray1);
      s.rect(12, 22, 5, 4, PAL.stone3);
      for (const [x, y, dx, dy] of [[9, 26, -1, 0], [28, 26, 1, 0], [18, 19, 0, -1], [18, 34, 0, 1]] as const) {
        s.px(x, y, PAL.silver); s.px(x, y + (dy === 0 ? 1 : 0), PAL.silver);
        s.px(x + dx, y + dy, PAL.white);
        s.px(x - dx, y - dy, PAL.gray3);
      }
      s.px(11, 21, PAL.white); s.px(12, 21, PAL.white);
    });
    burst(p, 25, 38, PAL.yellow1, 8);
    burst(p, 25, 38, PAL.orange2, 4);
    ring(p, 25, 38, 10, PAL.orange1, Math.PI * 1.05, Math.PI * 1.7);
    p.px(12, 42, PAL.black); p.px(9, 43, PAL.black); p.px(44, 44, PAL.black); p.px(47, 45, PAL.black);
    stamp(p, 7, 6, 8, 30, s => { s.px(2, 2, PAL.stone3); s.px(3, 3, PAL.stone2); });
    stamp(p, 7, 6, 46, 36, s => { s.px(3, 2, PAL.stone3); s.px(2, 3, PAL.stone2); });
    spark(p, 52, 12, PAL.gray3);
  },
  // 固若金汤：连续双弧金色穹顶结界罩住骑士 + 顶点亮星 + 光尘
  impervious(p) {
    grad3(p, PAL.shadow, PAL.blue1, PAL.bgMid, 14, 36);
    stamp(p, 17, 20, 24, 20, s => {
      s.draw([
        '....ooo....',
        '...ooooo...',
        '...okkko...',
        '..oookooo..',
        '..ooooooo..',
        '.ooooooooo.',
        '.o.ooooo.o.',
        '.o.ooooo.o.',
        '...ooooo...',
        '...oo.oo...',
        '...oo.oo...',
      ], { o: PAL.gray1, k: PAL.black }, 2, 4);
      s.px(7, 3, PAL.orange1);
    });
    // 连续穹顶：外金环 + 内亮环 + 外侧微光抖动
    ring(p, 32, 35, 22, PAL.gold2, Math.PI, Math.PI * 2);
    ring(p, 32, 35, 21, PAL.gold3, Math.PI, Math.PI * 2);
    ring(p, 32, 35, 20, PAL.gold1, Math.PI * 1.06, Math.PI * 1.94);
    for (let a = 0; a <= 20; a++) {
      const t = Math.PI + (a / 20) * Math.PI;
      if (a % 2 === 0) p.px(Math.round(32 + Math.cos(t) * 24), Math.round(35 + Math.sin(t) * 24), PAL.gold1);
    }
    p.rect(10, 35, 45, 1, PAL.gold2);
    p.rect(10, 36, 45, 1, PAL.gold1);
    spark(p, 32, 9, PAL.gold3);
    spark(p, 14, 20, PAL.gold3);
    spark(p, 50, 22, PAL.gold3);
    p.px(24, 15, PAL.gold3); p.px(42, 27, PAL.gold3);
  },
  // 收割：粗刃巨镰（新月刃白锋 + 斜杆）+ 两缕升腾的灵魂 —— 伤害转治疗
  reaper(p) {
    grad3(p, PAL.bgDark, PAL.shadow, PAL.purple1, 14, 38);
    halo(p, 34, 22, 9, PAL.purple2);
    stamp(p, 54, 44, 6, 2, s => {
      // 斜杆：右上→左下
      for (let i = 0; i < 34; i++) {
        const x = 44 - i;
        const y = 6 + i;
        s.px(x, y, PAL.stone1); s.px(x + 1, y, PAL.gray1); s.px(x, y - 1, PAL.stone2);
      }
      s.px(38, 12, PAL.gold2); s.px(37, 13, PAL.gold2); s.px(39, 11, PAL.gold1);
      // 新月刃：三层嵌套弧（外白锋 → 银身 → 灰内缘），右端衔接杆顶
      for (const [r, c] of [[15, PAL.white], [14, PAL.silver], [13, PAL.silver], [12, PAL.gray3]] as const) {
        ring(s, 33, 17, r, c, Math.PI * 0.95, Math.PI * 1.77);
      }
    });
    stamp(p, 12, 18, 6, 22, s => {
      s.draw(['..WW.', '.WWWW', '.WkWk', '.WWWW', '.WWW.', 'WWWW.', '.WWW.', 'W.WW.', '..W..'], { W: PAL.white, k: PAL.black }, 2, 3);
    });
    stamp(p, 12, 16, 46, 10, s => {
      s.draw(['.GG..', 'GGGG.', 'GkGk.', 'GGGG.', '.GGG.', '.GG.G', '..G..'], { G: PAL.gray3, k: PAL.black }, 2, 3);
    });
    spark(p, 14, 12, PAL.green3);
    spark(p, 54, 32, PAL.green3);
  },
  // 极限突破：铁链自中点崩断 + 断口爆闪 + 飞散链环 + 红气浪
  limitBreak(p) {
    grad3(p, PAL.shadow, PAL.red1, PAL.bgDark, 14, 36);
    halo(p, 32, 22, 13, PAL.red2);
    const link = (s: PixelCanvas, x: number, y: number): void => {
      s.draw(['.GG.', 'G..G', 'G..G', '.GG.'], { G: PAL.gray3 }, x, y);
      s.px(x + 1, y, PAL.silver);
    };
    stamp(p, 26, 22, 2, 12, s => {
      link(s, 2, 8); link(s, 6, 6); link(s, 10, 8); link(s, 14, 6); link(s, 18, 8);
    });
    stamp(p, 26, 22, 38, 12, s => {
      link(s, 4, 6); link(s, 8, 8); link(s, 12, 6); link(s, 16, 8); link(s, 20, 6);
    });
    burst(p, 32, 21, PAL.yellow1, 8);
    burst(p, 32, 21, PAL.white, 4);
    stamp(p, 8, 8, 24, 6, s => link(s, 2, 2));
    stamp(p, 8, 8, 34, 34, s => link(s, 2, 2));
    ring(p, 32, 22, 17, PAL.red2, Math.PI * 0.15, Math.PI * 0.85);
    ring(p, 32, 22, 17, PAL.red2, Math.PI * 1.15, Math.PI * 1.85);
  },
  // 火焰吐息：骑士头盔侧影向右喷吐烈焰锥 + 漫天余烬
  fireBreathing(p) {
    grad3(p, PAL.bgDark, PAL.shadow, PAL.red1, 14, 38);
    stamp(p, 22, 26, 2, 10, s => {
      s.draw([
        '....SSSSSS....',
        '..SSSSSSSSSS..',
        '.wSSSSSSSSSSs.',
        '.wSSSSSSSSSss.',
        '.wSSkkkkkksss.',
        '.wSSkYYkkksss.',
        '.wSSSSSSSSsss.',
        '.wSSSSSSSSsss.',
        '..wSSSSSSsss..',
        '..ssssssssss..',
        '...sSSSSSss...',
        '...sSSSSSss...',
      ], { S: PAL.silver, s: PAL.gray3, w: PAL.white, k: PAL.black, Y: PAL.yellow1 }, 0, 4);
      s.draw(['.OO.', 'OOo.', 'Oo..'], { O: PAL.orange2, o: PAL.orange1 }, 3, 1);
    });
    for (let i = 0; i < 34; i++) {
      const x = 24 + i;
      const hw = 1 + i * 0.34 | 0;
      for (let dy = -hw; dy <= hw; dy++) {
        const v = Math.abs(dy) / (hw + 1);
        const c = v > 0.72 ? PAL.red2 : v > 0.45 ? PAL.orange1 : v > 0.2 ? PAL.orange2 : PAL.yellow1;
        p.px(x, 22 + dy + (i % 6 === 3 ? 1 : 0), c);
      }
    }
    p.px(34, 12, PAL.white); p.px(44, 20, PAL.white); p.px(52, 26, PAL.white);
    p.px(46, 8, PAL.orange2); p.px(56, 12, PAL.orange1); p.px(50, 40, PAL.orange2);
    p.px(58, 36, PAL.yellow1);
  },
};

// —— 未知 id 回退：竖剑纹章 ——
function fallbackSword(p: PixelCanvas): void {
  grad3(p, PAL.bgDark, PAL.bgMid, PAL.stone1);
  halo(p, 32, 22, 13, PAL.stone2);
  stamp(p, 20, 42, 22, 3, s => swordUp(s, 9, 2, 30));
  spark(p, 20, 12, PAL.gray3);
  spark(p, 44, 30, PAL.gray3);
}

// ---------------------------------------------------------------- 工厂与缓存
/** 裸画布工厂：node 测试 / PNG 预览用，不触碰 DOM */
export const illustrationPainters: Record<string, () => PixelCanvas> = {};
for (const [id, paint] of Object.entries(ILLUS)) {
  illustrationPainters[id] = () => {
    const p = new PixelCanvas(W, H);
    paint(p);
    return p;
  };
}

function strokeLine(
  p: PixelCanvas,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: number,
  radius = 0,
): void {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const sx = x < tx ? 1 : -1;
  const dy = -Math.abs(ty - y);
  const sy = y < ty ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    for (let oy = -radius; oy <= radius; oy++) {
      for (let ox = -radius; ox <= radius; ox++) p.px(x + ox, y + oy, color);
    }
    if (x === tx && y === ty) break;
    const e2 = err * 2;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function daggerBetween(
  p: PixelCanvas,
  tipX: number,
  tipY: number,
  pommelX: number,
  pommelY: number,
  poisoned = false,
): void {
  const vx = pommelX - tipX;
  const vy = pommelY - tipY;
  const length = Math.max(1, Math.hypot(vx, vy));
  const nx = -vy / length;
  const ny = vx / length;
  const guardX = Math.round(tipX + vx * 0.7);
  const guardY = Math.round(tipY + vy * 0.7);

  strokeLine(p, tipX, tipY, guardX, guardY, PAL.black, 1);
  strokeLine(p, tipX, tipY, guardX, guardY, poisoned ? PAL.green3 : PAL.silver);
  strokeLine(
    p,
    tipX + Math.round(nx),
    tipY + Math.round(ny),
    guardX + Math.round(nx),
    guardY + Math.round(ny),
    poisoned ? PAL.poison : PAL.white,
  );

  strokeLine(p, guardX + nx * 4, guardY + ny * 4, guardX - nx * 4, guardY - ny * 4, PAL.black, 1);
  strokeLine(p, guardX + nx * 4, guardY + ny * 4, guardX - nx * 4, guardY - ny * 4, poisoned ? PAL.green2 : PAL.gold2);
  strokeLine(p, guardX, guardY, pommelX, pommelY, PAL.black, 1);
  strokeLine(p, guardX, guardY, pommelX, pommelY, PAL.purple2);
  disc(p, pommelX, pommelY, 2, PAL.black);
  p.px(pommelX, pommelY, poisoned ? PAL.poison : PAL.gold3);
}

function hoodedFigure(
  p: PixelCanvas,
  cx: number,
  top: number,
  cloak: number = PAL.purple1,
  trim: number = PAL.purple2,
  eyes: number = PAL.poison,
): void {
  stamp(p, 20, 31, cx - 10, top, s => {
    s.draw([
      '........cc..........',
      '......cccccc........',
      '....cccccccccc......',
      '...cccttttttccc.....',
      '..ccctkkkkkktccc....',
      '..cctkk....kktcc....',
      '.ccctk.e..e.ktccc...',
      '.ccctkk....kktccc...',
      '..ccctkkkkkktccc....',
      '...cccttttttccc.....',
      '....cccccccccc......',
      '.....cccccccc.......',
      '....cccccccccc......',
      '...cccccccccccc.....',
      '..cccccccccccccc....',
      '..cccctccccctccc....',
      '.ccccttcccccttccc...',
      '.ccccttcccccttccc...',
      '..cccttcccccttcc....',
      '..cccttcccccttcc....',
      '...ccttcccccttcc....',
      '...ccttcccccttcc....',
      '....cttcccccctc.....',
      '....cttcccccctc.....',
      '.....ttcccccct......',
      '.....ttcccccct......',
      '......tcccccct......',
      '......tcccccct......',
      '.......ccc.cc.......',
    ], { c: cloak, t: trim, k: PAL.shadow, e: eyes });
  });
}

const EXTRA_ILLUS: Record<string, Painter> = {
  // 刺击：单把毒匕首高速刺向目标弱点。
  assassinStrike(p) {
    grad3(p, PAL.bgDark, PAL.purple1, PAL.shadow, 13, 34);
    halo(p, 47, 19, 12, PAL.green1);
    ring(p, 49, 19, 9, PAL.poison);
    ring(p, 49, 19, 5, PAL.green3);
    strokeLine(p, 5, 37, 26, 28, PAL.purple2);
    strokeLine(p, 8, 42, 27, 32, PAL.gray2);
    strokeLine(p, 11, 14, 29, 19, PAL.green1);
    daggerBetween(p, 51, 18, 17, 36, true);
    burst(p, 51, 18, PAL.poison, 4);
    p.px(49, 18, PAL.white);
  },

  // 闪身：实体侧移，身后留下半透明感的紫色残影与闪避弧线。
  assassinDefend(p) {
    grad3(p, PAL.shadow, PAL.purple1, PAL.bgDark, 15, 37);
    halo(p, 39, 23, 16, PAL.blue1);
    hoodedFigure(p, 24, 10, PAL.stone2, PAL.purple1, PAL.purple3);
    hoodedFigure(p, 39, 7, PAL.purple1, PAL.purple2, PAL.poison);
    ring(p, 34, 25, 24, PAL.blue3, -Math.PI * 0.65, Math.PI * 0.55);
    ring(p, 35, 25, 20, PAL.purple3, -Math.PI * 0.62, Math.PI * 0.48);
    strokeLine(p, 7, 37, 19, 37, PAL.gray2);
    strokeLine(p, 4, 42, 16, 42, PAL.purple2);
    spark(p, 56, 12, PAL.blue3);
  },

  // 后撤步：靴子向后蹬离，地上留下两枚渐淡足印与防御月牙。
  backstep(p) {
    grad3(p, PAL.bgDark, PAL.stone1, PAL.shadow, 16, 34);
    p.rect(0, 36, W, 12, PAL.stone2);
    ring(p, 37, 25, 19, PAL.blue2, Math.PI * 0.45, Math.PI * 1.55);
    stamp(p, 22, 19, 8, 13, s => {
      s.draw([
        '..........PPPP......',
        '........PPPPPPP......',
        '......PPPPPPPPP......',
        '....PPPPPPPPP........',
        '..PPPPPPPPPP.........',
        '.PPPPPPPPPP..........',
        '.PPPPPPPPPP..........',
        '..PPPPPPPPP..........',
        '...PPPPPPPP..........',
        '....PPPPPPPPPP.......',
        '.....PPPPPPPPPPPP....',
        '......PPPPPPPPPPPPP..',
        '.......ppppppppppppp.',
      ], { P: PAL.purple2, p: PAL.gray2 });
    });
    for (const [x, y, c] of [[38, 38, PAL.gray3], [47, 41, PAL.gray2], [55, 43, PAL.gray1]] as const) {
      p.rect(x, y, 5, 2, c); p.px(x - 1, y - 1, c); p.px(x + 4, y - 1, c);
    }
    strokeLine(p, 33, 9, 10, 9, PAL.poison);
    strokeLine(p, 10, 9, 15, 5, PAL.poison);
    strokeLine(p, 10, 9, 15, 13, PAL.poison);
  },

  // 毒针：银针、毒滴与药瓶三者同时入画，突出“毒”而不是普通投射物。
  poisonNeedle(p) {
    grad3(p, PAL.bgDark, PAL.green1, PAL.purple1, 14, 35);
    halo(p, 38, 20, 15, PAL.poison);
    stamp(p, 16, 22, 5, 22, s => {
      s.draw([
        '.....GGG........',
        '....GwwwG.......',
        '....GwwwG.......',
        '...GGGGGGG......',
        '..GPPPPPPPG.....',
        '.GPPPPPPPPPG....',
        '.GPPgggggPPG....',
        '.GPPgggggPPG....',
        '.GPPgggggPPG....',
        '.GPPgggggPPG....',
        '..GPPPPPPPG.....',
        '...GGGGGGG......',
      ], { G: PAL.gray3, w: PAL.white, P: PAL.purple2, g: PAL.poison });
    });
    strokeLine(p, 17, 34, 53, 11, PAL.black, 1);
    strokeLine(p, 17, 34, 53, 11, PAL.silver);
    strokeLine(p, 19, 32, 51, 12, PAL.white);
    burst(p, 53, 11, PAL.green3, 3);
    disc(p, 47, 22, 3, PAL.black);
    disc(p, 47, 22, 2, PAL.poison);
    p.px(47, 21, PAL.white);
    spark(p, 35, 9, PAL.green3);
  },

  // 连环切：同一目标上连续出现三道交错切痕。
  chainCut(p) {
    grad3(p, PAL.shadow, PAL.red1, PAL.bgDark, 14, 35);
    halo(p, 32, 23, 17, PAL.red2);
    disc(p, 32, 23, 11, PAL.stone2);
    ring(p, 32, 23, 11, PAL.gray2);
    ring(p, 32, 23, 6, PAL.red2);
    strokeLine(p, 9, 35, 49, 10, PAL.black, 2);
    strokeLine(p, 9, 35, 49, 10, PAL.white);
    strokeLine(p, 15, 42, 56, 16, PAL.black, 2);
    strokeLine(p, 15, 42, 56, 16, PAL.green3);
    strokeLine(p, 8, 17, 54, 35, PAL.black, 2);
    strokeLine(p, 8, 17, 54, 35, PAL.silver);
    burst(p, 32, 23, PAL.yellow1, 5);
    spark(p, 51, 9, PAL.poison);
    spark(p, 57, 36, PAL.gray3);
  },

  // 烟幕：多层烟云吞没刺客，只留下兜帽内的一双毒绿色眼睛。
  smokeScreen(p) {
    grad3(p, PAL.bgDark, PAL.purple1, PAL.shadow, 15, 36);
    halo(p, 32, 24, 20, PAL.stone2);
    for (const [x, y, r, c] of [
      [14, 29, 9, PAL.stone2], [23, 19, 11, PAL.purple1], [35, 26, 14, PAL.stone3],
      [48, 20, 10, PAL.purple2], [53, 31, 8, PAL.stone2], [30, 37, 10, PAL.purple1],
    ] as const) disc(p, x, y, r, c);
    hoodedFigure(p, 33, 10, PAL.shadow, PAL.purple1, PAL.poison);
    p.rect(26, 19, 3, 1, PAL.poison);
    p.rect(37, 19, 3, 1, PAL.poison);
    ring(p, 12, 29, 7, PAL.gray2, Math.PI * 0.2, Math.PI * 1.45);
    ring(p, 51, 21, 8, PAL.purple3, -Math.PI * 0.7, Math.PI * 0.55);
    spark(p, 9, 12, PAL.purple3);
    spark(p, 56, 8, PAL.gray3);
  },

  // 乘胜追击：左侧刺客前倾突进，追向右侧踉跄的红色敌影。
  pressAdvantage(p) {
    grad3(p, PAL.bgDark, PAL.purple1, PAL.red1, 14, 37);
    strokeLine(p, 3, 32, 23, 25, PAL.purple3);
    strokeLine(p, 5, 39, 25, 30, PAL.gray2);
    hoodedFigure(p, 20, 12, PAL.purple1, PAL.purple2, PAL.poison);
    daggerBetween(p, 47, 20, 22, 29, true);
    stamp(p, 15, 29, 46, 10, s => {
      s.draw([
        '.....rrrr......',
        '...rrrrrrrr....',
        '..rrrkkkkrrr...',
        '..rrkkkkkkrr...',
        '...rrkkkkrr....',
        '....rrrrrr.....',
        '.....rrrr......',
        '....rrrrrr.....',
        '...rrrrrrrr....',
        '..rrrrrrrrrr...',
        '...rrrrrrrr....',
        '....rrrrrr.....',
        '....rrrrrr.....',
        '.....rrrr......',
        '.....rrrr......',
        '....rr..rr.....',
        '...rr....rr....',
        '..rr......rr...',
      ], { r: PAL.red2, k: PAL.shadow });
    });
    burst(p, 48, 20, PAL.yellow1, 4);
    strokeLine(p, 28, 7, 45, 7, PAL.poison);
    strokeLine(p, 45, 7, 40, 3, PAL.poison);
    strokeLine(p, 45, 7, 40, 11, PAL.poison);
  },

  // 毒刃乱舞：四把淬毒短刃沿环形轨迹旋转，毒液四散。
  toxicBladeDance(p) {
    grad3(p, PAL.shadow, PAL.purple1, PAL.green1, 15, 36);
    halo(p, 32, 23, 19, PAL.purple2);
    ring(p, 32, 23, 18, PAL.poison);
    ring(p, 32, 23, 14, PAL.purple3);
    daggerBetween(p, 33, 4, 42, 14, true);
    daggerBetween(p, 56, 23, 45, 31, true);
    daggerBetween(p, 31, 43, 22, 33, true);
    daggerBetween(p, 8, 22, 19, 14, true);
    hoodedFigure(p, 32, 15, PAL.shadow, PAL.purple1, PAL.poison);
    for (const [x, y] of [[15, 9], [51, 10], [54, 38], [10, 36], [41, 6]] as const) {
      disc(p, x, y, 2, PAL.black); p.px(x, y, PAL.poison); p.px(x, y - 1, PAL.green3);
    }
  },

  // 百刃夜行：月夜中，中央刺客被密集落下的银刃包围。
  hundredBladesNight(p) {
    grad3(p, PAL.bgDark, PAL.blue1, PAL.purple1, 17, 37);
    disc(p, 12, 10, 8, PAL.silver);
    disc(p, 15, 8, 7, PAL.bgDark);
    halo(p, 33, 24, 18, PAL.purple2);
    const blades = [
      [8, 19, 15, 27], [18, 12, 25, 20], [29, 4, 35, 13], [41, 8, 47, 17],
      [53, 4, 59, 13], [5, 33, 12, 41], [20, 27, 27, 35], [39, 28, 46, 36],
      [51, 23, 58, 31], [31, 32, 36, 39],
    ] as const;
    for (let i = 0; i < blades.length; i++) {
      const [x0, y0, x1, y1] = blades[i];
      strokeLine(p, x0, y0, x1, y1, PAL.black, 1);
      strokeLine(p, x0, y0, x1, y1, i % 3 === 0 ? PAL.green3 : i % 2 ? PAL.white : PAL.silver);
      p.px(x1 + 1, y1, PAL.gold2);
    }
    hoodedFigure(p, 32, 16, PAL.shadow, PAL.purple1, PAL.poison);
    spark(p, 55, 17, PAL.gray3);
    spark(p, 24, 6, PAL.poison);
  },

  // 火花：法师掌心发出小而集中的火星，不与大火球混淆。
  mageStrike(p) {
    grad3(p, PAL.bgDark, PAL.blue1, PAL.purple1, 14, 35);
    halo(p, 42, 21, 12, PAL.orange1);
    stamp(p, 25, 18, 3, 24, s => {
      s.draw([
        '................BBBB.....',
        '..............BBBBBB.....',
        '............BBBBBBBB.....',
        '..........BBBBBBBB.......',
        '........BBBBBBBB.........',
        '......BBBBBBBB...........',
        '....BBBBBBBB.............',
        '..BBBBBBBB...............',
        '.BBBBBBBB................',
        '..BBBBBB.................',
      ], { B: PAL.blue2 });
      s.rect(19, 0, 4, 4, PAL.skin1);
      s.px(23, 1, PAL.skin2); s.px(23, 3, PAL.skin2);
    });
    strokeLine(p, 26, 25, 38, 22, PAL.blue3);
    strokeLine(p, 29, 29, 39, 24, PAL.purple3);
    burst(p, 43, 21, PAL.orange2, 5);
    burst(p, 43, 21, PAL.yellow1, 2);
    p.px(43, 21, PAL.white);
    spark(p, 54, 15, PAL.orange2);
    spark(p, 56, 30, PAL.red2);
  },

  // 奥术屏障：带四枚符文的蓝色圆盾，将来袭火弹折向上方。
  mageDefend(p) {
    grad3(p, PAL.shadow, PAL.blue1, PAL.bgDark, 15, 36);
    halo(p, 31, 23, 19, PAL.blue2);
    disc(p, 31, 23, 15, PAL.blue1);
    ring(p, 31, 23, 17, PAL.blue3);
    ring(p, 31, 23, 13, PAL.gold3);
    ring(p, 31, 23, 9, PAL.blue3);
    for (const [x, y, dx, dy] of [[31, 7, 0, 3], [47, 23, -3, 0], [31, 39, 0, -3], [15, 23, 3, 0]] as const) {
      strokeLine(p, x - dy, y + dx, x + dy, y - dx, PAL.gold2);
      strokeLine(p, x, y, x + dx, y + dy, PAL.white);
    }
    strokeLine(p, 62, 30, 48, 25, PAL.red2, 1);
    strokeLine(p, 61, 30, 48, 25, PAL.orange2);
    burst(p, 48, 25, PAL.white, 3);
    strokeLine(p, 49, 22, 55, 9, PAL.blue3);
    spark(p, 55, 8, PAL.gold3);
  },

  // 聚能：四周蓝橙能流向中心收束，环与菱形符文逐层缩小。
  focus(p) {
    grad3(p, PAL.bgDark, PAL.purple1, PAL.blue1, 14, 36);
    halo(p, 32, 23, 20, PAL.blue2);
    for (const [x, y, c] of [
      [4, 6, PAL.blue3], [31, 2, PAL.orange2], [59, 7, PAL.purple3], [61, 38, PAL.blue3],
      [33, 46, PAL.orange1], [4, 40, PAL.purple3], [3, 22, PAL.gold3], [60, 22, PAL.orange2],
    ] as const) strokeLine(p, x, y, 32, 23, c);
    ring(p, 32, 23, 17, PAL.blue3);
    ring(p, 32, 23, 12, PAL.orange2);
    ring(p, 32, 23, 7, PAL.gold3);
    stamp(p, 13, 13, 26, 17, s => {
      s.draw([
        '......w......',
        '.....www.....',
        '....wBBBw....',
        '...wBBBBBw...',
        '..wBBBGBBBw..',
        '.wBBGGGGGBBw.',
        'wBBGGWWWGGBBw',
        '.wBBGGGGGBBw.',
        '..wBBBGBBBw..',
        '...wBBBBBw...',
        '....wBBBw....',
        '.....www.....',
        '......w......',
      ], { w: PAL.white, B: PAL.blue2, G: PAL.gold3, W: PAL.yellow1 });
    });
    spark(p, 32, 23, PAL.white);
  },

  // 灼热弹：高速火弹拥有清晰的蓝色魔力尾迹与炽白弹芯。
  scorchBolt(p) {
    grad3(p, PAL.bgDark, PAL.blue1, PAL.red1, 14, 37);
    for (let i = 0; i < 27; i++) {
      const x = 7 + i;
      const spread = Math.max(1, Math.round((27 - i) * 0.12));
      p.px(x, 23, i < 12 ? PAL.blue2 : PAL.purple3);
      if (i % 3 === 0) { p.px(x, 23 - spread, PAL.blue3); p.px(x, 23 + spread, PAL.blue2); }
    }
    strokeLine(p, 10, 18, 31, 21, PAL.blue3);
    strokeLine(p, 6, 29, 31, 25, PAL.purple2);
    for (let r = 9; r >= 1; r--) {
      disc(p, 43, 23, r, r > 7 ? PAL.red2 : r > 5 ? PAL.orange1 : r > 3 ? PAL.orange2 : r > 1 ? PAL.yellow1 : PAL.white);
    }
    strokeLine(p, 48, 17, 58, 10, PAL.orange1);
    strokeLine(p, 50, 28, 60, 34, PAL.red2);
    spark(p, 57, 21, PAL.yellow1);
  },

  // 火环：环形火焰包围暗色中心，四个方向各有更高的火舌。
  fireRing(p) {
    grad3(p, PAL.bgDark, PAL.red1, PAL.shadow, 14, 37);
    halo(p, 32, 24, 21, PAL.orange1);
    disc(p, 32, 24, 18, PAL.red2);
    disc(p, 32, 24, 12, PAL.bgDark);
    ring(p, 32, 24, 17, PAL.orange2);
    ring(p, 32, 24, 14, PAL.yellow1);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = 16 + (i % 4 === 0 ? 3 : i % 3 === 0 ? 1 : 0);
      const x = Math.round(32 + Math.cos(a) * r);
      const y = Math.round(24 + Math.sin(a) * r);
      p.px(x, y, i % 2 ? PAL.orange2 : PAL.yellow1);
      if (i % 5 === 0) p.px(x, y - 2, PAL.white);
    }
    stamp(p, 12, 18, 26, 21, s => {
      s.draw([
        '....BBBB....',
        '..BBBBBBBB..',
        '.BBBkkkkBBB.',
        '.BBkwwwwkBB.',
        '..BBkkkkBB..',
        '...BBBBBB...',
        '....BBBB....',
        '...BBBBBB...',
        '..BBBBBBBB..',
        '..BBBBBBBB..',
        '...BBBBBB...',
        '...BB..BB...',
        '..BB....BB..',
      ], { B: PAL.blue1, k: PAL.shadow, w: PAL.blue3 });
    });
    spark(p, 8, 10, PAL.orange2);
    spark(p, 56, 9, PAL.yellow1);
  },

  // 法力护盾：大型分面蓝晶盾，左侧能量流持续注入盾心。
  manaShield(p) {
    grad3(p, PAL.shadow, PAL.blue1, PAL.purple1, 15, 37);
    strokeLine(p, 2, 13, 24, 21, PAL.purple3);
    strokeLine(p, 3, 23, 23, 24, PAL.blue3);
    strokeLine(p, 4, 35, 24, 28, PAL.gold3);
    halo(p, 39, 23, 18, PAL.blue2);
    stamp(p, 30, 39, 24, 4, s => {
      s.draw([
        '..........www..........',
        '.......wwwBBBwww.......',
        '....wwwBBBBBBBBBwww....',
        '..wwBBBBBBBBBBBBBBBww..',
        '.wBBBBBBBBBBBBBBBBBBBw.',
        '.wBBBBBBBBBBBBBBBBBBBw.',
        '.wBBBBBBBBBBBBBBBBBBBw.',
        '..wBBBBBBBBBBBBBBBBBw..',
        '..wBBBBBBBBBBBBBBBBBw..',
        '...wBBBBBBBBBBBBBBBw...',
        '...wBBBBBBBBBBBBBBBw...',
        '....wBBBBBBBBBBBBBw....',
        '....wBBBBBBBBBBBBBw....',
        '.....wBBBBBBBBBBBw.....',
        '.....wBBBBBBBBBBBw.....',
        '......wBBBBBBBBBw......',
        '.......wBBBBBBBw.......',
        '........wBBBBBw........',
        '.........wBBBw.........',
        '..........wBw..........',
        '...........w...........',
      ], { w: PAL.blue3, B: PAL.blue2 });
      strokeLine(s, 12, 4, 12, 18, PAL.white);
      strokeLine(s, 4, 7, 12, 12, PAL.blue1);
      strokeLine(s, 20, 7, 12, 12, PAL.gold3);
      strokeLine(s, 7, 17, 12, 12, PAL.purple3);
      strokeLine(s, 17, 17, 12, 12, PAL.blue1);
    });
    burst(p, 36, 23, PAL.white, 4);
    spark(p, 58, 13, PAL.blue3);
  },

  // 余烬汲取：左侧燃烧目标的余烬被吸向右侧法力球。
  emberDrain(p) {
    grad3(p, PAL.bgDark, PAL.red1, PAL.purple1, 15, 37);
    stamp(p, 18, 30, 5, 11, s => {
      s.draw([
        '.....rrrr........',
        '...rrrrrrrr......',
        '..rrrkkkkrrr.....',
        '..rrkkkkkkrr.....',
        '...rrkkkkrr......',
        '....rrrrrr.......',
        '.....rrrr........',
        '....rrrrrr.......',
        '...rrrrrrrr......',
        '..rrrrrrrrrr.....',
        '...rrrrrrrr......',
        '....rrrrrr.......',
        '....rrrrrr.......',
        '.....rrrr........',
        '....rr..rr.......',
        '...rr....rr......',
        '..rr......rr.....',
      ], { r: PAL.red2, k: PAL.shadow });
    });
    flame(p, 14, 20, 13, 6);
    disc(p, 51, 23, 10, PAL.blue1);
    ring(p, 51, 23, 10, PAL.blue3);
    disc(p, 51, 23, 5, PAL.purple2);
    burst(p, 51, 23, PAL.gold3, 3);
    const embers = [[20, 12], [23, 19], [19, 27], [25, 34], [31, 15], [34, 28], [40, 20]] as const;
    for (let i = 0; i < embers.length; i++) {
      const [x, y] = embers[i];
      const tx = 47 - i;
      const ty = 22 + (i % 3) - 1;
      strokeLine(p, x, y, tx, ty, i % 2 ? PAL.orange2 : PAL.yellow1);
      p.px(x, y, PAL.white);
    }
    spark(p, 58, 35, PAL.orange2);
  },

  // 熔核术：暗色岩壳包住炽热核心，橙黄裂纹贯穿球体。
  moltenCore(p) {
    grad3(p, PAL.bgDark, PAL.red1, PAL.stone1, 14, 37);
    halo(p, 32, 23, 20, PAL.orange1);
    disc(p, 32, 23, 16, PAL.black);
    disc(p, 32, 23, 15, PAL.stone2);
    disc(p, 32, 23, 11, PAL.red1);
    disc(p, 32, 23, 7, PAL.orange2);
    disc(p, 32, 23, 3, PAL.yellow1);
    strokeLine(p, 31, 7, 28, 17, PAL.yellow1, 1);
    strokeLine(p, 28, 17, 20, 23, PAL.orange2, 1);
    strokeLine(p, 20, 23, 17, 31, PAL.red2, 1);
    strokeLine(p, 34, 8, 37, 17, PAL.orange2, 1);
    strokeLine(p, 37, 17, 48, 21, PAL.yellow1, 1);
    strokeLine(p, 34, 26, 42, 36, PAL.orange2, 1);
    strokeLine(p, 29, 27, 25, 38, PAL.red2, 1);
    for (const [x, y, r] of [[10, 13, 2], [53, 10, 2], [55, 35, 3], [9, 37, 2]] as const) {
      disc(p, x, y, r, PAL.red2); p.px(x, y, PAL.yellow1);
    }
    spark(p, 32, 23, PAL.white);
  },

  // 流星坠落：巨型陨石自右上斜坠左下，尾焰与地平线冲击同时可见。
  meteorFall(p) {
    grad3(p, PAL.bgDark, PAL.purple1, PAL.red1, 14, 35);
    for (let i = 0; i < 28; i++) {
      const x = 63 - i;
      const y = 2 + Math.round(i * 0.62);
      const width = Math.max(1, Math.round((28 - i) * 0.13));
      disc(p, x, y, width, i < 9 ? PAL.red2 : i < 18 ? PAL.orange1 : PAL.yellow1);
      if (i > 18) p.px(x, y, PAL.white);
    }
    disc(p, 34, 22, 10, PAL.black);
    disc(p, 34, 22, 9, PAL.stone2);
    p.rect(29, 17, 4, 3, PAL.red2);
    p.rect(36, 20, 4, 4, PAL.orange1);
    p.rect(31, 25, 3, 3, PAL.yellow1);
    strokeLine(p, 0, 40, 64, 40, PAL.stone2, 2);
    burst(p, 22, 39, PAL.yellow1, 10);
    burst(p, 22, 39, PAL.white, 4);
    strokeLine(p, 10, 45, 19, 40, PAL.red2);
    strokeLine(p, 34, 40, 50, 46, PAL.orange1);
    p.px(7, 31, PAL.orange2); p.px(54, 34, PAL.yellow1); p.px(59, 43, PAL.red2);
  },
};

for (const [id, paint] of Object.entries(EXTRA_ILLUS)) {
  illustrationPainters[id] = () => {
    const p = new PixelCanvas(W, H);
    paint(p);
    return p;
  };
}

/** 画指定卡的插画缓冲；未知 id 回退剑图案（不抛错） */
export function paintIllustration(cardId: string): PixelCanvas {
  const make = illustrationPainters[cardId];
  if (make) return make();
  const p = new PixelCanvas(W, H);
  fallbackSword(p);
  return p;
}

const texCache = new Map<string, Texture>();

/** 卡牌插画纹理（64×48，按 id 缓存；未知 id → 回退剑图案） */
export function cardIllustration(cardId: string): Texture {
  const key = illustrationPainters[cardId] ? cardId : '__fallback__';
  let t = texCache.get(key);
  if (!t) {
    t = paintIllustration(cardId).texture();
    texCache.set(key, t);
  }
  return t;
}
