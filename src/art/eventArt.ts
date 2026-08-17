import { Texture } from 'pixi.js';
import { PAL } from './palette';
import { PixelCanvas } from './pixel';
import { burst, disc, flame, ring, spark, stamp } from './cardArt';

const W = 160;
const H = 90;
type EventPainter = (p: PixelCanvas) => void;

function bands(p: PixelCanvas, top: number, mid: number, bottom: number, y1 = 30, y2 = 66): void {
  p.rect(0, 0, W, y1, top);
  p.rect(0, y1, W, y2 - y1, mid);
  p.rect(0, y2, W, H - y2, bottom);
  for (let x = 0; x < W; x++) {
    if ((x + y1) % 3 === 0) p.px(x, y1, mid);
    if ((x + y2) % 3 === 0) p.px(x, y2, bottom);
  }
}

function strokeLine(p: PixelCanvas, x0: number, y0: number, x1: number, y1: number, color: number, radius = 0): void {
  let x = Math.round(x0), y = Math.round(y0);
  const tx = Math.round(x1), ty = Math.round(y1);
  const dx = Math.abs(tx - x), sx = x < tx ? 1 : -1;
  const dy = -Math.abs(ty - y), sy = y < ty ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    for (let oy = -radius; oy <= radius; oy++) for (let ox = -radius; ox <= radius; ox++) p.px(x + ox, y + oy, color);
    if (x === tx && y === ty) break;
    const e2 = err * 2;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function glow(p: PixelCanvas, cx: number, cy: number, rx: number, ry: number, color: number, step = 3): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = ((x - cx) * (x - cx)) / (rx * rx) + ((y - cy) * (y - cy)) / (ry * ry);
      if (d <= 1 && (x + y) % step === 0) p.px(x, y, color);
    }
  }
}

function caveBricks(p: PixelCanvas, y0: number, y1: number, color: number): void {
  for (let y = y0; y < y1; y += 9) {
    const shift = ((y - y0) / 9) % 2 === 0 ? 0 : 11;
    for (let x = -shift; x < W; x += 22) {
      strokeLine(p, x, y, x + 17, y, color);
      p.px(x + 18, y + 1, color);
    }
  }
}

function stoneFloor(p: PixelCanvas, y0: number, base: number, seam: number): void {
  p.rect(0, y0, W, H - y0, base);
  strokeLine(p, 0, y0, W - 1, y0, seam);
  for (let y = y0 + 8; y < H; y += 9) strokeLine(p, 0, y, W - 1, y, seam);
  for (let x = 8; x < W; x += 20) {
    const row = ((x / 20) | 0) % 2;
    strokeLine(p, x, y0 + row * 8, x - 5, H - 1, seam);
  }
}

function paintDie(p: PixelCanvas, x: number, y: number, pips: Array<[number, number]>): void {
  stamp(p, 15, 15, x, y, s => {
    s.rect(2, 2, 10, 10, PAL.white);
    s.rect(3, 3, 8, 1, PAL.silver);
    s.rect(3, 10, 8, 1, PAL.gray3);
    for (const [px, py] of pips) disc(s, 4 + px * 4, 4 + py * 4, 1, PAL.black);
  });
}

const EVENT_ILLUS: Record<string, EventPainter> = {
  gamble(p) {
    bands(p, PAL.bgDark, PAL.shadow, PAL.stone1, 28, 67);
    caveBricks(p, 9, 59, PAL.stone2);
    glow(p, 118, 28, 30, 25, PAL.purple1, 4);

    // 赌徒：兜帽、歪笑与抓着骰盅的手。
    stamp(p, 52, 62, 91, 7, s => {
      s.draw([
        '...........pppppp...........',
        '........pppppppppppp........',
        '......pppppppppppppppp......',
        '.....pppppppppppppppppp.....',
        '....ppppppkkkkkkkkpppppp....',
        '...pppppkksssssssskkppppp...',
        '...ppppksssssssssssskpppp...',
        '..ppppkssskksssskkssskpppp..',
        '..ppppkssswwsssswwssskpppp..',
        '..ppppksssssssssssssskpppp..',
        '..ppppksswWwWwWwWssskpppp..',
        '...ppppksskkkkkkkksskpppp...',
        '....ppppkksssssskkpppp....',
        '.....pppppppppppppppp.....',
        '.......pppppppppppp.......',
        '......pppppppppppppp......',
        '.....pppppppppppppppp.....',
        '....pppppppppppppppppp....',
        '...pppppppppppppppppppp...',
        '...pppppppppppppppppppp...',
        '..pppppppppppppppppppppp..',
        '..pppppppppppppppppppppp..',
        '...pppppppppppppppppppp...',
        '....pppppppppppppppppp....',
        '.....pppppppppppppppp.....',
        '......pppppppppppppp......',
        '.......pppppppppppp.......',
        '........pppppppppp........',
      ], { p: PAL.purple1, k: PAL.shadow, s: PAL.skin2, w: PAL.white, W: PAL.yellow1 }, 0, 0);
      s.rect(0, 31, 17, 9, PAL.purple2);
      s.rect(2, 29, 8, 6, PAL.skin1);
      s.rect(35, 31, 13, 8, PAL.purple2);
      s.rect(39, 28, 7, 6, PAL.skin1);
    });

    // 石桌、骰盅、骰子与赌注金币。
    stamp(p, 37, 31, 66, 34, s => {
      s.draw([
        '...........GGGGG...........',
        '.........GGGGGGGGG.........',
        '........GGGGGGGGGGG........',
        '.......GGGGGGGGGGGGG.......',
        '......GGGGGGGGGGGGGGG......',
        '......GGGGGGGGGGGGGGG......',
        '.......GGGGGGGGGGGGG.......',
        '........GGGGGGGGGGG........',
        '.........GGGGGGGGG.........',
        '..........GGGGGGG..........',
        '...........GGGGG...........',
        '...........bbbbb...........',
        '..........bbbbbbb..........',
      ], { G: PAL.red1, b: PAL.bronze });
    });
    p.rect(17, 58, 126, 7, PAL.black);
    p.rect(19, 58, 122, 4, PAL.bronze);
    p.rect(22, 62, 116, 19, PAL.gold1);
    p.rect(25, 65, 110, 16, PAL.bronze);
    strokeLine(p, 26, 68, 134, 68, PAL.skin2);
    paintDie(p, 35, 45, [[0, 0], [1, 1], [2, 2]]);
    paintDie(p, 51, 50, [[0, 0], [2, 0], [0, 2], [2, 2]]);
    for (const [x, y, c] of [[30, 72, PAL.gold3], [42, 75, PAL.gold2], [55, 70, PAL.gold3], [125, 72, PAL.gold2]] as const) {
      disc(p, x, y, 4, PAL.black); disc(p, x, y, 3, c); p.px(x, y, PAL.yellow1);
    }
    spark(p, 17, 24, PAL.gold3);
  },

  cursedAltar(p) {
    bands(p, PAL.bgDark, PAL.purple1, PAL.shadow, 26, 68);
    caveBricks(p, 8, 64, PAL.stone2);
    glow(p, 80, 36, 45, 32, PAL.purple2, 3);
    ring(p, 80, 73, 36, PAL.red1, Math.PI, Math.PI * 2);
    ring(p, 80, 73, 28, PAL.purple3, Math.PI, Math.PI * 2);

    // 悬浮诅咒符文：角、眼与滴血中心。
    stamp(p, 52, 42, 54, 10, s => {
      s.draw([
        '....PP................PP....',
        '...PPPP..............PPPP...',
        '..PPP.PP............PP.PPP..',
        '..PP...PP..........PP...PP..',
        '...PP...PPPPPPPPPPPP...PP...',
        '....PPPPPPPPPPPPPPPPPPPP....',
        '.....PPPPPPPPPPPPPPPPPP.....',
        '....PPPPrrrrrrrrrrPPPP....',
        '...PPPPrrrkkkkkkrrrPPPP...',
        '..PPPrrrkkkrrrrkkkrrrPPP..',
        '..PPPrrkkrrWWrrkkrrPPP..',
        '..PPPrrkkrrrrrrkkrrPPP..',
        '...PPrrrkkrrrrkkrrrPP...',
        '....PPrrrrkkkkrrrrPP....',
        '.....PPrrrrrrrrrrPP.....',
        '......PPPPrrrrPPPP......',
        '.........PPrrPP.........',
        '..........PrrP..........',
        '..........PrrP..........',
        '..........PrrP..........',
        '...........rr...........',
        '...........rr...........',
      ], { P: PAL.purple2, r: PAL.red2, k: PAL.shadow, W: PAL.white });
    });
    burst(p, 80, 30, PAL.red2, 5);

    // 祭坛石台、血槽与献祭碗。
    stamp(p, 78, 36, 41, 46, s => {
      s.draw([
        '...........SSSSSSSSSSSSSSSS...........',
        '.........SSSSSSSSSSSSSSSSSSSS.........',
        '.......SSSSSSSSSSSSSSSSSSSSSSSS.......',
        '.....SSSSSSSSSSSSSSSSSSSSSSSSSSSS.....',
        '...SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS...',
        '..SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS..',
        '.SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS.',
        '.SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS.',
        '..SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS..',
        '...SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS...',
        '.....SSSSSSSSSSSSSSSSSSSSSSSSSSSS.....',
        '......SSSSSSSSSSSSSSSSSSSSSSSSSS......',
        '.......SSSSSSSSSSSSSSSSSSSSSSSS.......',
        '.......SSSSSSSSSSSSSSSSSSSSSSSS.......',
        '......SSSSSSSSSSSSSSSSSSSSSSSSSS......',
        '.....SSSSSSSSSSSSSSSSSSSSSSSSSSSS.....',
        '....SSSSSSSSSSSSSSSSSSSSSSSSSSSSSS....',
        '...SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS...',
      ], { S: PAL.stone2 });
      strokeLine(s, 16, 5, 38, 15, PAL.red1, 1);
      strokeLine(s, 60, 5, 38, 15, PAL.red1, 1);
      strokeLine(s, 38, 2, 38, 23, PAL.red2, 1);
      s.rect(29, 3, 18, 5, PAL.black);
      s.rect(31, 3, 14, 3, PAL.red1);
    });
    p.px(80, 78, PAL.red2); p.px(80, 82, PAL.red1);
    strokeLine(p, 20, 34, 36, 46, PAL.purple3);
    strokeLine(p, 140, 31, 123, 47, PAL.purple3);
    spark(p, 28, 29, PAL.purple3); spark(p, 132, 26, PAL.red2);
  },

  spring(p) {
    bands(p, PAL.bgDark, PAL.stone2, PAL.blue1, 30, 62);
    caveBricks(p, 7, 52, PAL.gray1);
    glow(p, 81, 54, 62, 34, PAL.blue2, 3);

    // 岩缝与从中倾泻的发光泉水。
    strokeLine(p, 62, 0, 72, 17, PAL.black, 4);
    strokeLine(p, 99, 0, 88, 17, PAL.black, 4);
    strokeLine(p, 72, 17, 70, 38, PAL.blue1, 5);
    strokeLine(p, 88, 17, 91, 38, PAL.blue1, 5);
    p.rect(73, 12, 15, 31, PAL.blue2);
    p.rect(77, 10, 8, 35, PAL.blue3);
    p.rect(80, 13, 3, 31, PAL.white);
    for (const [x, y] of [[72, 20], [89, 24], [75, 34], [93, 36]] as const) spark(p, x, y, PAL.blue3);

    // 泉池边缘与多层水面涟漪。
    stoneFloor(p, 61, PAL.stone1, PAL.gray1);
    disc(p, 80, 66, 50, PAL.blue1);
    disc(p, 80, 66, 43, PAL.blue2);
    disc(p, 80, 66, 34, PAL.blue3);
    for (let r = 12; r <= 43; r += 8) ring(p, 80, 61, r, r % 16 === 4 ? PAL.white : PAL.blue3, 0.1, Math.PI - 0.1);
    p.rect(0, 77, W, 13, PAL.stone2);
    strokeLine(p, 0, 77, W - 1, 77, PAL.gray2);

    // 水下药瓶和疗愈叶片，表现“泉底藏着东西”。
    stamp(p, 24, 27, 112, 51, s => {
      s.draw([
        '........GGGG........',
        '.......GwwwwG.......',
        '.......GwwwwG.......',
        '......GGGGGGGG......',
        '.....GBBBBBBBBG.....',
        '....GBBBBBBBBBBG....',
        '....GBBBBBBBBBBG....',
        '....GBBBWWWBBBBG....',
        '....GBBWWWWWBBBG....',
        '....GBBBWWWBBBBG....',
        '.....GBBBBBBBBG.....',
        '......GGGGGGGG......',
      ], { G: PAL.gray3, w: PAL.white, B: PAL.blue2, W: PAL.green3 });
    });
    stamp(p, 25, 22, 22, 48, s => {
      s.draw([
        '..........g..........',
        '.........ggg.........',
        '....g...ggggg........',
        '...ggg...ggg.........',
        '..ggggg...g..........',
        '...ggg....g....ggg...',
        '....g.....g...ggggg..',
        '....gg....g....ggg...',
        '.....gg...g.....g....',
        '......ggggg..........',
      ], { g: PAL.green3 });
    });
    burst(p, 81, 53, PAL.white, 6);
  },

  forge(p) {
    bands(p, PAL.bgDark, PAL.stone1, PAL.shadow, 28, 68);
    caveBricks(p, 4, 65, PAL.gray1);
    stoneFloor(p, 65, PAL.stone2, PAL.gray1);

    // 左侧炉膛和烟囱，余烬仍然明亮。
    stamp(p, 48, 69, 6, 11, s => {
      s.draw([
        '........SSSSSSSSSSSS........',
        '.......SSSSSSSSSSSSSS.......',
        '......SSSSSSSSSSSSSSSS......',
        '.....SSSSSSSSSSSSSSSSSS.....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '....SSSSSSSSSSSSSSSSSSSS....',
        '...SSSSSSSSSSSSSSSSSSSSSS...',
        '..SSSSSSSSSSSSSSSSSSSSSSSS..',
        '.SSSSSSSSSSSSSSSSSSSSSSSSSS.',
      ], { S: PAL.stone2 });
      s.rect(12, 9, 14, 25, PAL.black);
      s.rect(14, 12, 10, 19, PAL.red1);
      s.rect(16, 14, 6, 16, PAL.orange1);
      flame(s, 19, 30, 15, 6);
      s.rect(11, 36, 16, 4, PAL.gray2);
    });
    glow(p, 31, 47, 31, 26, PAL.orange1, 4);

    // 中央铁砧、锤子和仍在发红的剑坯。
    stamp(p, 66, 50, 47, 35, s => {
      s.draw([
        '............................SSSSSSSSSSSSSSSS........',
        '..........................SSSSSSSSSSSSSSSSSSSS......',
        '........................SSSSSSSSSSSSSSSSSSSSSSSS....',
        '......................SSSSSSSSSSSSSSSSSSSSSSSSSS....',
        '....................SSSSSSSSSSSSSSSSSSSSSSSSSSSS....',
        '......................SSSSSSSSSSSSSSSSSSSSSSSS......',
        '........................SSSSSSSSSSSSSSSSSSSS........',
        '..........................SSSSSSSSSSSSSSSS..........',
        '............................SSSSSSSSSSSS............',
        '..............................SSSSSSSS..............',
        '..............................SSSSSSSS..............',
        '..............................SSSSSSSS..............',
        '.............................SSSSSSSSSS.............',
        '............................SSSSSSSSSSSS............',
        '...........................SSSSSSSSSSSSSS...........',
        '..........................SSSSSSSSSSSSSSSS..........',
        '.........................SSSSSSSSSSSSSSSSSS.........',
      ], { S: PAL.gray2 });
      strokeLine(s, 8, 4, 35, 23, PAL.black, 2);
      strokeLine(s, 8, 4, 35, 23, PAL.bronze, 1);
      s.rect(3, 0, 13, 8, PAL.silver);
      s.rect(5, 1, 9, 3, PAL.white);
      strokeLine(s, 30, 8, 55, 2, PAL.red2, 2);
      strokeLine(s, 30, 8, 55, 2, PAL.orange2);
    });
    for (const [x, y] of [[69, 32], [81, 29], [94, 34], [104, 25], [112, 39]] as const) spark(p, x, y, x % 2 ? PAL.yellow1 : PAL.orange2);

    // 右侧挂着的钳子、废料和可搜刮的零钱。
    strokeLine(p, 133, 9, 133, 39, PAL.gray3, 2);
    strokeLine(p, 127, 17, 140, 17, PAL.silver, 1);
    strokeLine(p, 128, 18, 124, 34, PAL.gray2, 1);
    strokeLine(p, 138, 18, 143, 34, PAL.gray2, 1);
    p.rect(122, 67, 29, 10, PAL.gray1);
    strokeLine(p, 123, 67, 148, 73, PAL.silver);
    strokeLine(p, 129, 76, 146, 65, PAL.bronze);
    for (const [x, y] of [[119, 79], [137, 80], [151, 76]] as const) {
      disc(p, x, y, 4, PAL.black); disc(p, x, y, 3, PAL.gold2); p.px(x, y, PAL.gold3);
    }
  },

  ghost(p) {
    bands(p, PAL.bgDark, PAL.blue1, PAL.shadow, 30, 68);
    caveBricks(p, 6, 62, PAL.stone2);
    stoneFloor(p, 62, PAL.stone1, PAL.gray1);
    // 走廊透视线通向亡魂。
    strokeLine(p, 0, 89, 80, 40, PAL.gray2);
    strokeLine(p, 159, 89, 80, 40, PAL.gray2);
    strokeLine(p, 22, 89, 80, 40, PAL.stone3);
    strokeLine(p, 138, 89, 80, 40, PAL.stone3);
    glow(p, 80, 38, 37, 35, PAL.blue3, 3);
    glow(p, 80, 39, 30, 31, PAL.purple2, 4);

    // 生前为登塔者的亡魂：破损兜帽、胸甲、伸出的手和飘散下摆。
    stamp(p, 58, 72, 52, 7, s => {
      s.draw([
        '..................BBBBBB..................',
        '...............BBBBBBBBBBBB...............',
        '.............BBBBBBBBBBBBBBBB.............',
        '...........BBBBBBBBBBBBBBBBBBBB...........',
        '..........BBBBBBBkkkkkkBBBBBBB..........',
        '.........BBBBBBkkkkkkkkkkBBBBBB.........',
        '........BBBBBBkkkbbbbkkkBBBBBB........',
        '........BBBBBBkkbWbbWbkkBBBBBB........',
        '........BBBBBBkkkbbbbkkkBBBBBB........',
        '.........BBBBBBkkkkkkkkBBBBBB.........',
        '..........BBBBBBBBBBBBBBBBBB..........',
        '...........BBBBBBBBBBBBBBBB...........',
        '............BBBBBBBBBBBBBB............',
        '............BBBBBBBBBBBBBB............',
        '...........BBBBBBBBBBBBBBBB...........',
        '..........BBBBBBBBBBBBBBBBBB..........',
        '.........BBBBBBBBBBBBBBBBBBBB.........',
        '........BBBBBBBBBBBBBBBBBBBBBB........',
        '.......BBBBBBBBBBBBBBBBBBBBBBBB.......',
        '.......BBBBBBBBBBBBBBBBBBBBBBBB.......',
        '......BBBBBBBBBBBBBBBBBBBBBBBBBB......',
        '......BBBBBBBBBBBBBBBBBBBBBBBBBB......',
        '.......BBBBBBBBBBBBBBBBBBBBBBBB.......',
        '........BBBBBBBBBBBBBBBBBBBBBB........',
        '.........BBBBBBBBBBBBBBBBBBBB.........',
        '..........BBBBBBBBBBBBBBBBBB..........',
        '..........BBBBBBBBBBBBBBBBBB..........',
        '.........BBBBBBBBBBBBBBBBBBBB.........',
        '........BBBBBBBBBBBBBBBBBBBBBB........',
        '.......BBBBBBBBBBBBBBBBBBBBBBBB.......',
        '......BBBBBBBBBBBBBBBBBBBBBBBBBB......',
        '.....BBBBBBBBBBBBBBBBBBBBBBBBBBBB.....',
        '....BBBBBBBBBBBBBBBBBBBBBBBBBBBBBB....',
        '...BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB...',
        '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
        '.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
        'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
      ], { B: PAL.blue3, k: PAL.shadow, b: PAL.blue1, W: PAL.white });
      // 胸甲裂纹与伸出的手。
      s.rect(17, 14, 12, 10, PAL.silver);
      strokeLine(s, 23, 15, 20, 23, PAL.white);
      s.rect(1, 18, 17, 5, PAL.blue2);
      s.rect(0, 17, 7, 7, PAL.gray3);
      s.px(0, 16, PAL.white);
      // 飘散透明缺口。
      s.rect(8, 31, 5, 5, PAL.purple1);
      s.rect(29, 34, 6, 4, PAL.purple1);
      s.rect(18, 39, 4, 5, PAL.shadow);
    });
    // 风中低语和生前折断的剑。
    ring(p, 80, 40, 42, PAL.blue3, -Math.PI * 0.25, Math.PI * 0.25);
    ring(p, 80, 43, 49, PAL.purple3, Math.PI * 0.8, Math.PI * 1.2);
    strokeLine(p, 116, 73, 142, 58, PAL.black, 2);
    strokeLine(p, 116, 73, 142, 58, PAL.silver);
    strokeLine(p, 114, 69, 121, 77, PAL.gold2, 1);
    strokeLine(p, 109, 78, 116, 73, PAL.bronze, 1);
    spark(p, 31, 26, PAL.blue3); spark(p, 135, 29, PAL.purple3);
  },

  mimic(p) {
    bands(p, PAL.bgDark, PAL.stone1, PAL.shadow, 28, 68);
    caveBricks(p, 6, 60, PAL.gray1);
    stoneFloor(p, 62, PAL.stone2, PAL.gray1);
    glow(p, 80, 45, 57, 36, PAL.red1, 4);

    // 半掀开的宝箱上盖已经变成上颚，红眼藏在金饰之间。
    stamp(p, 114, 68, 23, 10, s => {
      s.draw([
        '...................GGGGGGGGGGGGGGGGGGGGGGGGGG...................',
        '...............GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG................',
        '............GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.............',
        '.........GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..........',
        '......GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.......',
        '....GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.....',
        '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG....',
        '..GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..',
        '.GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..',
        '..GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
        '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG....',
        '.....GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG......',
        '........GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.........',
        '...........GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...............',
        '...............GGGGGGGGGGGGGGGGGGGGGGGGGGGG......................',
        '..................GGGGGGGGGGGGGGGGGGGG...........................',
        '......................GGGGGGGGGGGG...............................',
      ], { G: PAL.gold1 });
      // 眼窝与眼睛。
      s.rect(24, 8, 18, 7, PAL.black);
      s.rect(69, 8, 18, 7, PAL.black);
      s.rect(29, 9, 8, 4, PAL.red2);
      s.rect(74, 9, 8, 4, PAL.red2);
      s.px(32, 9, PAL.white); s.px(77, 9, PAL.white);
      // 上颚牙齿。
      for (let x = 9; x < 102; x += 10) {
        s.rect(x, 18, 6, 8, PAL.white);
        s.px(x + 1, 26, PAL.silver); s.px(x + 4, 26, PAL.silver);
      }
      // 下箱体与下颚。
      s.rect(4, 38, 104, 22, PAL.bronze);
      s.rect(4, 38, 104, 4, PAL.gold2);
      s.rect(9, 44, 94, 11, PAL.red1);
      for (let x = 12; x < 100; x += 10) {
        s.rect(x, 32, 6, 8, PAL.white);
        s.px(x + 2, 31, PAL.silver);
      }
      // 舌头伸出箱外。
      s.rect(46, 45, 22, 13, PAL.red2);
      s.rect(50, 54, 18, 9, PAL.red2);
      s.rect(55, 61, 14, 5, PAL.red2);
      strokeLine(s, 57, 47, 62, 63, PAL.skin2);
      // 锁扣仍像正常宝箱。
      s.rect(51, 34, 12, 11, PAL.gold3);
      s.rect(54, 37, 6, 6, PAL.black);
    });

    // 诱饵金币、骨头与箱后的触须阴影。
    for (const [x, y] of [[19, 76], [31, 82], [141, 77], [129, 84]] as const) {
      disc(p, x, y, 5, PAL.black); disc(p, x, y, 4, PAL.gold2); p.px(x, y, PAL.gold3);
    }
    strokeLine(p, 6, 71, 20, 85, PAL.black, 2); strokeLine(p, 6, 71, 20, 85, PAL.white);
    strokeLine(p, 3, 83, 22, 73, PAL.black, 2); strokeLine(p, 3, 83, 22, 73, PAL.silver);
    ring(p, 31, 47, 24, PAL.purple2, Math.PI * 0.6, Math.PI * 1.45);
    ring(p, 129, 47, 24, PAL.purple2, -Math.PI * 0.45, Math.PI * 0.4);
    spark(p, 80, 9, PAL.gold3);
  },

  forbiddenLibrary(p) {
    bands(p, PAL.bgDark, PAL.shadow, PAL.stone1, 24, 70);
    glow(p, 80, 52, 43, 31, PAL.purple2, 4);
    // 书架与被锁住的禁书。
    for (const x of [8, 30, 112, 136]) {
      p.rect(x, 15, 16, 52, PAL.bronze);
      p.rect(x + 2, 18, 12, 46, PAL.shadow);
      for (let y = 20; y < 62; y += 10) {
        p.rect(x + 3, y, 3, 8, PAL.red1);
        p.rect(x + 7, y + 1, 3, 7, PAL.blue1);
        p.rect(x + 11, y, 2, 8, PAL.gold1);
      }
    }
    // 中央悬浮展开的书。
    p.rect(54, 49, 24, 17, PAL.white);
    p.rect(82, 49, 24, 17, PAL.white);
    p.rect(57, 52, 19, 11, PAL.gray3);
    p.rect(84, 52, 19, 11, PAL.gray3);
    strokeLine(p, 80, 47, 80, 68, PAL.gold2, 1);
    for (let y = 53; y <= 61; y += 4) {
      strokeLine(p, 60, y, 73, y, PAL.purple1);
      strokeLine(p, 87, y, 100, y, PAL.purple1);
    }
    // 铁链从上方锁住书脊。
    for (let y = 4; y < 47; y += 6) {
      ring(p, 80, y, 3, PAL.silver);
    }
    spark(p, 47, 35, PAL.purple3);
    spark(p, 113, 33, PAL.gold3);
  },

  boneCollector(p) {
    bands(p, PAL.bgDark, PAL.stone1, PAL.shadow, 25, 68);
    caveBricks(p, 7, 58, PAL.gray1);
    stoneFloor(p, 67, PAL.stone2, PAL.gray1);
    glow(p, 82, 42, 38, 30, PAL.green1, 4);
    // 骨匠的鹿角面具与长袍。
    p.rect(65, 24, 31, 18, PAL.white);
    p.rect(69, 28, 23, 18, PAL.silver);
    p.rect(72, 32, 5, 4, PAL.black);
    p.rect(85, 32, 5, 4, PAL.black);
    p.rect(79, 38, 4, 7, PAL.black);
    strokeLine(p, 68, 28, 57, 13, PAL.white, 1);
    strokeLine(p, 58, 14, 52, 8, PAL.white, 1);
    strokeLine(p, 58, 14, 49, 16, PAL.white, 1);
    strokeLine(p, 93, 28, 104, 13, PAL.white, 1);
    strokeLine(p, 103, 14, 109, 8, PAL.white, 1);
    strokeLine(p, 103, 14, 112, 16, PAL.white, 1);
    p.rect(61, 45, 40, 32, PAL.green1);
    p.rect(67, 43, 28, 6, PAL.shadow);
    // 编号骨片与金币袋。
    for (const [x, y, angle] of [[19, 74, 0], [34, 82, 1], [125, 76, 0], [139, 83, 1]] as const) {
      if (angle === 0) strokeLine(p, x - 7, y, x + 7, y, PAL.white, 2);
      else strokeLine(p, x - 5, y + 5, x + 5, y - 5, PAL.white, 2);
      disc(p, x - 8, y, 3, PAL.silver);
      disc(p, x + 8, y, 3, PAL.silver);
    }
    p.rect(111, 53, 24, 20, PAL.bronze);
    p.rect(115, 49, 16, 7, PAL.gold2);
    disc(p, 118, 62, 3, PAL.gold3);
    disc(p, 127, 65, 3, PAL.gold2);
  },

  shatteredMirror(p) {
    bands(p, PAL.bgDark, PAL.blue1, PAL.stone1, 22, 69);
    glow(p, 80, 43, 52, 36, PAL.blue3, 5);
    // 高镜框。
    p.rect(48, 8, 64, 70, PAL.gold1);
    p.rect(52, 12, 56, 62, PAL.blue2);
    p.rect(55, 15, 50, 56, PAL.shadow);
    // 裂纹把镜面切成许多不规则碎片。
    strokeLine(p, 80, 15, 78, 70, PAL.white);
    strokeLine(p, 80, 33, 58, 20, PAL.white);
    strokeLine(p, 79, 39, 103, 24, PAL.silver);
    strokeLine(p, 79, 45, 57, 57, PAL.blue3);
    strokeLine(p, 79, 51, 101, 68, PAL.white);
    strokeLine(p, 69, 38, 58, 45, PAL.silver);
    strokeLine(p, 90, 40, 103, 47, PAL.blue3);
    // 镜中空手倒影。
    disc(p, 80, 29, 7, PAL.gray3);
    p.rect(74, 36, 12, 22, PAL.purple1);
    strokeLine(p, 74, 40, 64, 53, PAL.gray3, 1);
    strokeLine(p, 86, 40, 96, 53, PAL.gray3, 1);
    // 地上的碎镜反光。
    for (const [x, y] of [[22, 78], [37, 72], [120, 75], [139, 81]] as const) {
      strokeLine(p, x - 7, y + 3, x, y - 3, PAL.blue3);
      strokeLine(p, x, y - 3, x + 8, y + 2, PAL.white);
      strokeLine(p, x + 8, y + 2, x - 7, y + 3, PAL.silver);
    }
  },

  wanderingAlchemist(p) {
    bands(p, PAL.bgDark, PAL.purple1, PAL.shadow, 27, 69);
    glow(p, 79, 44, 54, 34, PAL.green2, 5);
    stoneFloor(p, 68, PAL.stone1, PAL.gray1);
    // 炼金师：宽帽、护目镜与装满瓶子的背架。
    p.rect(57, 20, 47, 7, PAL.purple2);
    p.rect(66, 12, 28, 11, PAL.purple1);
    disc(p, 80, 35, 12, PAL.skin2);
    p.rect(68, 31, 10, 7, PAL.gold2);
    p.rect(82, 31, 10, 7, PAL.gold2);
    p.rect(71, 33, 5, 3, PAL.blue3);
    p.rect(84, 33, 5, 3, PAL.green3);
    p.rect(63, 46, 34, 31, PAL.purple2);
    p.rect(48, 31, 12, 39, PAL.bronze);
    // 玻璃罐与药水瓶。
    for (const [x, y, color] of [[18, 65, PAL.red2], [34, 76, PAL.blue3], [119, 69, PAL.green3], [141, 77, PAL.orange2]] as const) {
      p.rect(x - 3, y - 12, 6, 5, PAL.silver);
      p.rect(x - 6, y - 8, 12, 15, PAL.white);
      p.rect(x - 4, y - 5, 8, 10, color);
      p.px(x - 3, y - 4, PAL.white);
    }
    spark(p, 25, 30, PAL.green3);
    spark(p, 132, 27, PAL.purple3);
  },

  moonlitWell(p) {
    bands(p, PAL.bgDark, PAL.blue1, PAL.stone1, 29, 68);
    glow(p, 80, 28, 55, 35, PAL.blue3, 4);
    // 地底不应存在的月亮与垂落花瓣。
    disc(p, 80, 22, 15, PAL.white);
    disc(p, 86, 17, 14, PAL.blue1);
    for (const [x, y] of [[49, 18], [112, 28], [34, 39], [128, 48], [61, 43], [99, 52]] as const) {
      p.px(x, y, PAL.white);
      p.px(x + 1, y + 1, PAL.blue3);
    }
    // 石井与银色水面。
    p.rect(43, 57, 74, 24, PAL.stone3);
    p.rect(48, 62, 64, 20, PAL.stone2);
    ring(p, 80, 58, 37, PAL.silver, Math.PI, Math.PI * 2);
    ring(p, 80, 60, 31, PAL.blue3, Math.PI, Math.PI * 2);
    p.rect(52, 56, 56, 5, PAL.blue2);
    strokeLine(p, 58, 58, 101, 58, PAL.white);
    // 投入井中的金币和水面涟漪。
    disc(p, 80, 48, 5, PAL.gold2);
    p.px(80, 48, PAL.gold3);
    ring(p, 80, 67, 13, PAL.blue3, 0, Math.PI * 2);
    ring(p, 80, 68, 22, PAL.blue2, 0, Math.PI * 2);
  },

};

function fallbackEvent(p: PixelCanvas): void {
  bands(p, PAL.bgDark, PAL.stone1, PAL.shadow);
  glow(p, 80, 43, 35, 31, PAL.gold1, 3);
  stamp(p, 36, 55, 62, 16, s => {
    s.draw([
      '.......GGGGGGGG.......',
      '....GGGGGGGGGGGGGG....',
      '..GGGGGGGGGGGGGGGGGG..',
      '.GGGGGGGG....GGGGGGGG.',
      '.GGGGGG......GGGGGGGG.',
      '...GGG......GGGGGGG...',
      '..........GGGGGGGG....',
      '........GGGGGGGG......',
      '.......GGGGGGG........',
      '.......GGGGGG.........',
      '.......GGGG...........',
      '......................',
      '.......GGGG...........',
      '.......GGGG...........',
    ], { G: PAL.gold3 });
  });
}

export const eventIllustrationPainters: Record<string, () => PixelCanvas> = {};
for (const [id, paint] of Object.entries(EVENT_ILLUS)) {
  eventIllustrationPainters[id] = () => {
    const p = new PixelCanvas(W, H);
    paint(p);
    return p;
  };
}

export function paintEventIllustration(eventId: string): PixelCanvas {
  const make = eventIllustrationPainters[eventId];
  if (make) return make();
  const p = new PixelCanvas(W, H);
  fallbackEvent(p);
  return p;
}

const textureCache = new Map<string, Texture>();
export function eventIllustration(eventId: string): Texture {
  const key = eventIllustrationPainters[eventId] ? eventId : '__fallback__';
  let texture = textureCache.get(key);
  if (!texture) {
    texture = paintEventIllustration(eventId).texture();
    textureCache.set(key, texture);
  }
  return texture;
}
