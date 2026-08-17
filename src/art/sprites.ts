import { Texture } from 'pixi.js';
import { PAL } from './palette';
import { PixelCanvas } from './pixel';
import type { CharacterId } from '../core/types';

// 单位精灵：全部以 PixelCanvas 字符画逐像素手绘，分层叠加
// （剪影/主色 → 暗部 → 高光 → 细节 → outline(PAL.black) 全身描边）。
// painters 导出裸画布工厂（测试与 PNG 预览用，不触碰 DOM）；
// heroSprites / enemySprites 在浏览器侧生成 nearest 纹理并缓存。

export interface UnitSprites {
  idle: Texture;
  action: Texture;
  hurt: Texture;
  dead: Texture;
  scale: number;
}

// ---------------------------------------------------------------- 主角
// 灰烬骑士：银灰重甲（白高光/gray1 暗部）+ 灰烬橙披风 + 竖举长剑（白刃光）+ T 型开口头盔（内有余烬双目）
function paintHero(): PixelCanvas {
  const p = new PixelCanvas(48, 64);
  const armor = { S: PAL.silver, s: PAL.gray3, d: PAL.gray1, w: PAL.white, k: PAL.black };
  const capeM = { O: PAL.orange2, o: PAL.orange1, r: PAL.red1 };
  // 第 1 层：披风（最底层，向左后方飘动，左缘受光 O、贴身处 r 暗部、下摆撕裂）
  p.draw([
    '...........oo..',
    '..........oooo.',
    '.........ooooor',
    '........Oooooor',
    '.......OOoooorr',
    '......OOooooorr',
    '.....OOoooooorr',
    '....OOooooooorr',
    '...OOoooooooorr',
    '..OOooooooooorr',
    '..Ooooooooooorr',
    '.OOoooooooooorr',
    '.Ooooooorooooor',
    '.Ooooooorooooor',
    'OOooooorrooooor',
    'OOooooorroooorr',
    'OOooooorroooorr',
    'Oooooorrroooorr',
    'Oooooorrroooorr',
    'Ooooooorroooorr',
    'Ooooooorroooorr',
    'OOoooooroooorrr',
    'OOoooooroooorrr',
    '.Oooooorooorrrr',
    '.Oooooorooorrr.',
    '.Ooooooooorrrr.',
    '..Oooooooorrr..',
    '..Oooooooorrr..',
    '..oooooooorrr..',
    '..oooooooorr...',
    '.ooooooooorr...',
    '.oooooooorrr...',
    '.oooorrooorr...',
    'ooooorr.oorr...',
    'oooorr..oorr...',
    'ooorr...oor....',
    'oorr....rr.....',
    'orr............',
    'rr.............',
  ], capeM, 3, 15);
  // 第 2 层：长剑（剑尖朝上，白色刃光在左缘，金色十字护手，皮革缠柄）
  p.draw([
    '...w......',
    '..ws......',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..sSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..sSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    '..wSs.....',
    'tGGGGGGGt.',
    '.gGGgGGg..',
    '..rbr.....',
    '..brb.....',
    '..rbr.....',
    '..brb.....',
    '..rbr.....',
    '..gGt.....',
    '...G......',
  ], { w: PAL.white, S: PAL.silver, s: PAL.gray3, G: PAL.gold2, g: PAL.gold1, t: PAL.gold3, r: PAL.red1, b: PAL.bronze }, 36, 3);
  // 第 3 层：盔顶灰烬冠羽（向左后掠）
  p.draw([
    '......OOOOO..',
    '...OOOOOooo..',
    '.OOOooooooo..',
    'OOoooo.......',
    'Ooo..........',
    'ro...........',
  ], capeM, 13, 1);
  // 第 4 层：头盔（T 型开口，内藏两点余烬橙光）
  p.draw([
    '...wwSSSSss...',
    '.wSSSSSSSSsss.',
    'wSSSSSSSSSssss',
    'wSSSSSSSSSssss',
    'wSSkkkkkkkkkss',
    'wSSkkYYkkYYkss',
    'wSSSSSkkSSssss',
    'wSSSSSkkSSssss',
    'sSSSSSkkSSssss',
    'sSSSSSkkSSssss',
    '.sSSSSkkSSsss.',
    '..sdddddddds..',
    '...dddddddd...',
  ], { ...armor, Y: PAL.yellow1 }, 16, 3);
  // 第 5 层：躯干（胸甲中脊线/胸部高光/裙甲分段/腰带金扣）
  p.draw([
    '....dddddddd......',
    '..wSSSSSSSSSSsss..',
    '..wSSSSSSSSSSsss..',
    '..wSSSwwSSSSSsss..',
    '..wSSSwwSSSSSsss..',
    '..wSSSSSSSSSSsss..',
    '..wSSSSddSSSSsss..',
    '..wSSSSddSSSSsss..',
    '..wSSSSddSSSSsss..',
    '..wSSSSddSSSSsss..',
    '..wSSSSddSSSSsss..',
    '..sSSSSddSSSSsss..',
    '..sddddddddddds...',
    '..sSSSSSSSSSSss...',
    '..sSSSSSSSSSSss...',
    '...dddddddddds....',
    '...sSSSSSSSSss....',
    '...sSSSSSSSSss....',
    '...ddddddddddd....',
    '..dddddGGddddd....',
    '..dddddgGddddd....',
    '...ssssssssssss...',
    '...ssssssssssss...',
    '....dddd..dddd....',
  ], { ...armor, G: PAL.gold2, g: PAL.gold1 }, 15, 16);
  // 第 6 层：双肩甲（左肩受光更强）
  p.draw([
    '..wwSS...',
    '.wwSSSs..',
    'wwSSSSss.',
    'wSSSSSss.',
    'wSSSSSsss',
    'sSSSSSsss',
    'sSSSSssss',
    '.sSSSsss.',
    '..ddddd..',
  ], armor, 10, 15);
  p.draw([
    '...SSss..',
    '..SSSsss.',
    '.SSSSssss',
    '.SSSSssss',
    'SSSSsssss',
    'sSSSsssss',
    'sSSSsssss',
    '.sSSssss.',
    '..ddddd..',
  ], armor, 28, 15);
  // 第 7 层：双腿（膝甲高光、胫甲、朝右的铁靴）
  p.draw([
    '..dddd...ddddd..',
    '..SSSs...SSSss..',
    '..SSSs...SSSss..',
    '..SSSs...SSSss..',
    '..sSSs...sSSss..',
    '..dddd...ddddd..',
    '..wSSs...wSSss..',
    '..wSSs...wSSss..',
    '..dddd...ddddd..',
    '..sSss...sSsss..',
    '..sSss...sSsss..',
    '..sSss...sSsss..',
    '..sSss...sSsss..',
    '..sSss...sSsss..',
    '..sSss...sSsss..',
    '..sSss...sSsss..',
    '..dddd...ddddd..',
    '.SSSSSSSs.SSSSSs',
    '.SSSSSSss.SSSSss',
    '.ssssssss.sssss.',
  ], armor, 16, 39);
  // 第 8 层：右臂（从右肩斜向下握剑柄，拳套盖住缠柄）
  p.draw([
    '.ssss........',
    '.ssss........',
    '.sssss.......',
    '.sssss.......',
    '..ssss.......',
    '..ssss.......',
    '..dddd.......',
    '...ssss......',
    '...sssss.....',
    '....sssss....',
    '....sssss....',
    '.....ssss....',
    '.......SSSSSS',
    '.......wSSSSs',
    '.......SSSSSs',
    '.......sSSSss',
    '........dddd.',
  ], armor, 29, 21);
  // 第 9 层：左手拳套（披风前，右缘 d 与躯干分界）
  p.draw([
    '.sss.',
    'ssssd',
    'wSSsd',
    'wSSsd',
    'sssd.',
    '.ddd.',
  ], armor, 13, 29);
  // 第 10 层：胸口余烬纹章（橙黄菱形，右下暗红）
  p.draw([
    '.OO.',
    'OYYr',
    'OYYr',
    '.rr.',
  ], { O: PAL.orange2, Y: PAL.yellow1, r: PAL.red1 }, 22, 22);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 盗贼
// 地穴盗贼：兜帽阴影里一对琥珀眼 + 红围巾 + 暗皮甲 + 双匕首反握，蹲伏姿态，面朝左
function paintBandit(): PixelCanvas {
  const p = new PixelCanvas(44, 49);
  // 第 1 层：兜帽下的脸腔（纯黑）+ 琥珀色眼睛
  p.rect(14, 8, 13, 9, PAL.black);
  p.rect(17, 10, 2, 1, PAL.yellow1);
  p.rect(22, 10, 2, 1, PAL.yellow1);
  // 第 2 层：兜帽（左缘受光 stone3，右后垂尾 stone1）
  p.draw([
    '......LLhh............',
    '.....LLhhhh...........',
    '....LLhhhhhhh.........',
    '...LLhhhhhhhhhh.......',
    '..LLhhhhhhhhhhhhh.....',
    '..Lhhhhhhhhhhhhhhhh...',
    '.Lhhhhhhhhhhhhhhhhhh..',
    '.Lh...........hhhHHH..',
    '.Lh...........hhhHHH..',
    '.Lh...........hhHHH...',
    '.Lhh..........hhHH....',
    '..Lhh.........hhHH....',
    '..Lhhh........hhHH....',
    '...Lhhhh....hhhHH.....',
    '....hhhhhhhhhhHHH.....',
    '.....hhhhhhhhHHH......',
  ], { L: PAL.stone3, h: PAL.stone2, H: PAL.stone1 }, 12, 2);
  // 第 3 层：红围巾（盖住下半脸，尾端向右下垂坠）
  p.draw([
    'RRRRRRRRRRR......',
    'rrrrrrrrrrrR.....',
    '.rrrrrrrrr..RRr..',
    '..rrrrrrr....rrr.',
  ], { R: PAL.red2, r: PAL.red1 }, 15, 13);
  // 第 4 层：皮甲躯干（左缘 skin2 受光、右侧 gray1 暗部、黑色斜挂带、腰带金扣）
  p.draw([
    '.TBBBBBBBBBBdd....',
    'TBBBBBBBBBBBBdd...',
    'TBBBBBkBBBBBBdd...',
    'TBBBBBBkBBBBBdd...',
    'TBBBBBBBkBBBBdd...',
    'TBBBBBBBBkBBBdd...',
    '.TBBBBBBBBkBBdd...',
    '.TBBBBBBBBBkBdd...',
    '.TBBBBBBBBBBkdd...',
    '..BBBBBBBBBBBdd...',
    '..BBBBBBBBBBBdd...',
    '..dBBBBBBBBBBdd...',
    '..ddddddddddddd...',
    '..ddddGGddddddd...',
    '..ddddddddddddd...',
    '..HHHHHHHHHHHHH...',
  ], { T: PAL.skin2, B: PAL.bronze, d: PAL.gray1, k: PAL.black, G: PAL.gold2, H: PAL.stone1 }, 13, 18);
  // 第 5 层：左前臂 + 反握匕首（刃尖朝左下，白色刃光）
  p.draw([
    '.........BB.',
    '........BBB.',
    '.......BBB..',
    '......BBB...',
    '.....BBB....',
    '....dBB.....',
    '....ddd.....',
    '...ddd......',
    '...TTd......',
    '...TT.......',
    '.gggg.......',
    '..wS........',
    '..wS........',
    '.wS.........',
    '.wS.........',
    'wS..........',
    'w...........',
  ], { B: PAL.bronze, d: PAL.gray1, T: PAL.skin2, g: PAL.gold1, w: PAL.white, S: PAL.silver }, 4, 19);
  // 第 6 层：右后臂 + 反握匕首（刃尖朝右下）
  p.draw([
    '.BB.........',
    '.BBB........',
    '..BBB.......',
    '...BBB......',
    '....BBB.....',
    '.....dBB....',
    '.....ddd....',
    '......ddd...',
    '......TTd...',
    '.......TT...',
    '......gggg..',
    '.......wS...',
    '........wS..',
    '........wS..',
    '.........wS.',
    '.........wS.',
    '..........w.',
  ], { B: PAL.bronze, d: PAL.gray1, T: PAL.skin2, g: PAL.gold1, w: PAL.white, S: PAL.silver }, 29, 19);
  // 第 7 层：蹲伏双腿 + 尖头皮靴（趾尖朝左）
  p.draw([
    '....dddddd..dddddd....',
    '....dddddd..dddddd....',
    '...ddddddd..ddddddd...',
    '...dddddd....dddddd...',
    '...ddddd......ddddd...',
    '...ddddd......ddddd...',
    '...HHHH........HHHH...',
    '...HHHH........HHHH...',
    '...HHHH........HHHH...',
    '...HHHH........HHHH...',
    '.hHHHHH........hHHHHH.',
    'hHHHHHH........hHHHHH.',
    'HHHHHHH........HHHHHH.',
  ], { d: PAL.gray1, H: PAL.stone1, h: PAL.stone2 }, 10, 34);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 狂信徒
// 暗誓狂信徒：紫袍尖帽 + 骨白仪式面具 + 宽袖拢于身前托紫色法球，下摆破碎悬浮（无腿）
function paintCultist(): PixelCanvas {
  const p = new PixelCanvas(44, 52);
  const robe = { P: PAL.purple1, p: PAL.purple2, s: PAL.shadow };
  // 第 1 层：尖帽 + 长袍剪影（左缘 purple2 受光、右缘与深褶 shadow、下摆撕裂成飘带）
  p.draw([
    '............PPP.......',
    '...........PPPPP......',
    '..........pPPPPP......',
    '.........pPPPPPP......',
    '.......pPPPPPPPPP.....',
    '......pPPPPPPPPPPP....',
    '.....pPPPPPPPPPPPP....',
    '....pPPPPPPPPPPPPPP...',
    '....PPPPPPPPPPPPPPP...',
    '...pPPPPPPPPPPPPPPP...',
    '...pPPPPPPPPPPPPPPPs..',
    '...pPPPPPPPPPPPPPPPs..',
    '...pPPPPPPPPPPPPPPPs..',
    '...pPPPPPPPPPPPPPPPs..',
    '...PPPPPPPPPPPPPPPPs..',
    '....PPPPPPPPPPPPPPss..',
    '..pPPPPPPPPPPPPPPPPs..',
    '.pPPPPPPPPPPPPPPPPPss.',
    '.pPPPPPPPPPPPPPPPPPss.',
    'pPPPPPPPPPPPPPPPPPPsss',
    'pPPPPPPPPPPPPPPPPPPsss',
    'pPPPPPPPPPPPPPPPPPPsss',
    'pPPPPPPPPPPPPPPPPPPsss',
    'pPPPPPPPsPPPPPsPPPPsss',
    'pPPPPPPPsPPPPPsPPPPsss',
    'pPPPPPPPsPPPPPsPPPPsss',
    'pPPPPPPPsPPPPPsPPPPsss',
    '.pPPPPPPsPPPPPsPPPsss.',
    '.pPPPPPPsPPPPPsPPPsss.',
    '.pPPPPPPsPPPPPsPPPsss.',
    '..pPPPPPsPPPPPsPPsss..',
    '..pPPPPPsPPPPPsPPsss..',
    '..pPPPPPsPPPPPsPPsss..',
    '...pPPPPsPPPPPsPsss...',
    '...pPPPPsPPPPPsPsss...',
    '...pPPPPsPPPPPsPsss...',
    '....pPPPsPPPPPssss....',
    '....pPPPsPPPPPssss....',
    '.....PPPsPPPPPsss.....',
    '.....PPPsPPPPssss.....',
    '.....PPP..PPPsss......',
    '.....PP...PPPss.......',
    '.....PP...PPss........',
    '......P...PPs.........',
    '..........Ps..........',
    '......................',
    '......PP....Ps........',
    '......P.....s.........',
  ], robe, 15, 2);
  // 第 2 层：骨白面具（黑色竖长眼孔、右缘 gray3 暗面、下颌刻痕）
  p.draw([
    '.WWWWWWW...',
    'WWWWWWWWG..',
    'WWWWWWWWWG.',
    'WkkWWWkkWG.',
    'WkkWWWkkWG.',
    'WWWWWWWWWG.',
    'WWWGGWWWGG.',
    '.WWWWWWWG..',
    '.GWWWWWGG..',
    '..GGGGGG...',
  ], { W: PAL.white, G: PAL.gray3, k: PAL.black }, 18, 9);
  p.px(22, 16, PAL.black);
  p.px(24, 16, PAL.black);
  // 领口金扣
  p.px(25, 20, PAL.gold2);
  p.px(26, 20, PAL.gold1);
  // 第 3 层：远袖（自右肩横过身前，上缘 purple2 受光，袖口开口 shadow）
  p.draw([
    '............pppp',
    '.........pppPPPP',
    '......pppPPPPP..',
    '....ppPPPPPP....',
    '..ppPPPPPP......',
    '..pPPPPP........',
    '..psPPP.........',
  ], robe, 12, 19);
  // 第 4 层：近袖（自左肩伸向身前下方，受光更亮）
  p.draw([
    '.........ppPPPP.',
    '.......ppPPPPP..',
    '.....ppPPPPP....',
    '...ppPPPPP......',
    '..ppPPPPP.......',
    '..pPPPPP........',
    '..psPPPP........',
    '...sPPP.........',
    '....sPP.........',
  ], robe, 10, 23);
  // 第 5 层：悬浮法球（purple3 主体 + 白色核心 + 周围魔力光点）
  p.draw([
    '..aAAa..',
    '.aAAAAa.',
    'aAAwwAAa',
    'aAwwwAAa',
    'aAAwAAAa',
    'aaAAAAaa',
    '.aaAAaa.',
    '..aaaa..',
  ], { A: PAL.purple3, a: PAL.purple2, w: PAL.white }, 7, 21);
  p.px(5, 19, PAL.purple3);
  p.px(17, 25, PAL.purple3);
  p.px(6, 31, PAL.purple3);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 蘑菇怪
// 孢子蘑菇怪：红伞白点（左上橙色受光）+ 菌褶暗带 + 白胖菌柄怒目獠牙 + 飘浮毒孢子
function paintMushroom(): PixelCanvas {
  const p = new PixelCanvas(48, 44);
  // 第 1 层：红伞（O=橙色受光缘 → R 主体 → r 右下暗部 → 底缘 r + 菌褶 stone1）
  p.draw([
    '...............OOOOOOOOOOO................',
    '...........OOOOOOOORRRRRRRRRRR............',
    '........OOOOOOORRRRRRRRRRRRRRRRRR.........',
    '......OOOOOORRRRRRRRRRRRRRRRRRRRRrr.......',
    '....OOOOORRRRRRRRRRRRRRRRRRRRRRRRrrrr.....',
    '...OOOORRRRRRRRRRRRRRRRRRRRRRRRRRRrrrr....',
    '..OOORRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrr..',
    '.OORRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrr.',
    '.ORRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrr.',
    'ORRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrrr',
    'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrrrr',
    'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrrrrr',
    'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrrrrrr',
    'rRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrrrrrrr',
    'rrRRRRRRRRRRRRRRRRRRRRRRRRRRRRrrrrrrrrrrrr',
    '.rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr.',
    '..UUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUU..',
    '...UUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUU...',
    '.....UUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUU.....',
  ], { O: PAL.orange1, R: PAL.red2, r: PAL.red1, U: PAL.stone1 }, 3, 2);
  // 第 2 层：伞面白点（左上受光、右下 gray3 收边）
  p.draw(['..WW..', '.WWWW.', 'WWWWWW', '.WWWG.', '..GG..'], { W: PAL.white, G: PAL.gray3 }, 10, 6);
  p.draw(['.WW.', 'WWWW', '.WG.'], { W: PAL.white, G: PAL.gray3 }, 26, 4);
  p.draw(['.W.', 'WWG', '.G.'], { W: PAL.white, G: PAL.gray3 }, 36, 10);
  p.draw(['WWW.', 'WWWG', '.GG.'], { W: PAL.white, G: PAL.gray3 }, 19, 12);
  // 第 3 层：菌柄脸（白色主体、右缘两级阴影、外挑怒眉 + 怒目、黑口中一对上獠牙）
  p.draw([
    '..WWWWWWWWWWWWWWGG....',
    '.WWWWWWWWWWWWWWWGGG...',
    '.WWWWWWWWWWWWWWWWGGG..',
    'WkkWWWWWWWWWWkkWWGGGg.',
    'WWWkkWWWWWWkkWWWWGGGg.',
    'WWWkkWWWWWWkkWWWWGGGg.',
    'WWWWWWWWWWWWWWWWWGGGg.',
    'WWWWWWWWWWWWWWWWWGGGg.',
    'WWWWkkkkkkkkkkWWWGGGg.',
    'WWWWkWWkkkkWWkWWWGGGg.',
    'WWWWkWWkkkkWWkWWWGGGg.',
    'WWWWkkkkkkkkkkWWWGGGg.',
    'WWWWWkkkkkkkkWWWWGGGg.',
    'WWWWWWWWWWWWWWWWWGGGg.',
    'WWWWWWWWWWWWWWWWWGGgg.',
    '.WWWWWWWWWWWWWWWWGGg..',
    '.WWWWWWWWWWWWWWWGGg...',
    '..GGGGGGGGGGGGGGGG....',
  ], { W: PAL.white, G: PAL.gray3, g: PAL.gray2, k: PAL.black }, 13, 20);
  // 第 4 层：短足（stone1 + stone2 受光，趾尖朝左）
  p.draw([
    '..UUUUU....UUUUU..',
    '.uUUUUU....uUUUU..',
    '.uUUUUUU...uUUUUU.',
    '.UUUUUUU...UUUUUU.',
  ], { U: PAL.stone1, u: PAL.stone2 }, 15, 38);
  // 第 5 层：飘浮毒孢子（描边后成为独立光点）
  p.px(2, 13, PAL.poison);
  p.px(45, 9, PAL.poison);
  p.px(41, 23, PAL.poison);
  p.px(30, 1, PAL.poison);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 骷髅兵
// 白骨卫兵：白骨骷髅 + 肋骨/骨盆镂空 + 残破圆木盾（缺口/裂纹/金属盾心）+ 锈迹斑斑的直剑
function paintSkeleton(): PixelCanvas {
  const p = new PixelCanvas(44, 54);
  const bone = { W: PAL.white, G: PAL.gray3, g: PAL.gray2, k: PAL.black };
  // 第 1 层：锈剑（gray3 受光刃缘 + gray2 剑身 + 成块锈斑 + 刃口缺损 + gray1 护手）
  p.draw([
    '...GG....',
    '...Ggg...',
    '...Ggg...',
    '...GgB...',
    '...GBB...',
    '...Ggg...',
    '...Ggg...',
    '...Ggg...',
    '...Bgg...',
    '...BBg...',
    '...Ggg...',
    '...Gg....',
    '...Ggg...',
    '...GgB...',
    '...Ggr...',
    '...Ggg...',
    '...Ggg...',
    '...rgg...',
    '...Ggg...',
    '...Ggg...',
    '...Ggg...',
    '.ddddddd.',
    '..ddddd..',
    '....BB...',
    '....BB...',
    '....BB...',
    '....BB...',
    '....dd...',
  ], { g: PAL.gray2, G: PAL.gray3, B: PAL.bronze, r: PAL.red1, d: PAL.gray1 }, 31, 5);
  // 第 2 层：头骨（黑眼窝偏左=面朝左、鼻孔、上齿列、开合下颌）
  p.draw([
    '....WWWWWWW....',
    '..WWWWWWWWWW...',
    '.WWWWWWWWWWWG..',
    'WWWWWWWWWWWWGG.',
    'WWWWWWWWWWWWGG.',
    'WkkkWWWWkkkWGG.',
    'WkkkWWWWkkkWGG.',
    'WWkkWWWWWkkWGG.',
    'WWWWWkkWWWWWGG.',
    '.WWkWkWkWkWGG..',
    '..kkkkkkkkkkG..',
    '..WWWWWWWWWG...',
    '...WWWWWWWG....',
  ], bone, 15, 2);
  // 第 3 层：脊柱/肋排（白骨横带 + 黑色空隙中透出脊柱）/骨盆
  p.draw([
    '.......WW.........',
    '..WWWWWWWWWWWWGG..',
    '..WWWWWWWWWWWWGG..',
    '..WWWWWWWWWWWWGG..',
    '..kkkkkkWWkkkkkk..',
    '..WWWWWWWWWWWWGG..',
    '..kkkkkkWWkkkkkk..',
    '..WWWWWWWWWWWWGG..',
    '...kkkkkWWkkkkk...',
    '...WWWWWWWWWWGG...',
    '....kkkkWWkkkk....',
    '....WWWWWWWWGG....',
    '........WW........',
    '........WW........',
    '....WWWWWWWWWG....',
    '...WWWWWWWWWWGG...',
    '...WWkkWWWWkkWG...',
    '...WWWWWWWWWWGG...',
    '....WWWkkWWWG.....',
    '....WW....WWG.....',
  ], bone, 13, 15);
  // 第 4 层：腿骨（股骨/膝节/胫骨/朝左的足骨）
  p.draw([
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '.WWWWG...WWWG...',
    '.WWWWG...WWWG...',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    '..WWG....WWG....',
    'WWWWWG...WWWWG..',
    'WWWWWG...WWWWG..',
  ], bone, 14, 35);
  // 第 5 层：远侧臂骨 + 握柄手骨
  p.draw([
    '.WW.......',
    '..WW......',
    '...WW.....',
    '...WW.....',
    '....WW....',
    '....WW....',
    '.....WW...',
    '.....WW...',
    '......WW..',
    '..........',
    '.......WWW',
    '.......WWG',
    '.......WW.',
  ], bone, 27, 17);
  // 第 6 层：残破圆盾（bronze 木面 + skin2 受光缘 + gray2 盾心 + 缘口缺损 + 裂纹）
  p.draw([
    '....TTTT.......',
    '..TTTTTTTT.....',
    '.TTBBBBBBBB....',
    '.TBBBBBBBBBBB..',
    'TBBBBBBBBBBBB..',
    'TBBBBgggBBBBBB.',
    'TBBBgggggBBBBB.',
    'TBBBggSggBBBBB.',
    'TBBBgggggBBBBB.',
    'TBBBBgggBBBBBB.',
    'TBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBB..',
    '.BBBBBBBBBBBB..',
    '..BBBBBBBBBB...',
    '..kBBBBBBBBB...',
    '....BBBBBB.....',
    '.....BBB.......',
  ], { T: PAL.skin2, B: PAL.bronze, g: PAL.gray2, S: PAL.silver, k: PAL.black }, 2, 17);
  // 盾面裂纹
  p.px(6, 29, PAL.black);
  p.px(7, 30, PAL.black);
  p.px(7, 31, PAL.black);
  p.px(12, 20, PAL.black);
  p.px(13, 21, PAL.black);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 蝙蝠群
// 嗜血蝠群：三只错位蝙蝠，翅膀相位各异（上扬/平展/下扑），红瞳白獠牙 + 一滴血珠
function paintBats(): PixelCanvas {
  const p = new PixelCanvas(56, 44);
  const m = { p: PAL.purple2, P: PAL.purple1, e: PAL.stone2, B: PAL.stone2, r: PAL.red2, w: PAL.white };
  // 蝙蝠 A：双翅上扬
  p.draw([
    '..pp................pp..',
    '..ppp..............ppp..',
    '..pPpp............ppPp..',
    '..pPPpp..........ppPPp..',
    '...pPPpp..e..e..ppPPp...',
    '...pPPPpp.eBBe.ppPPPp...',
    '....pPPPp.BrBrB.pPPPp...',
    '.....pPPp.BBBBB.pPPp....',
    '......pp..BwBB..pp......',
    '..........BBB...........',
  ], m, 1, 3);
  // 蝙蝠 B：双翅平展
  p.draw([
    '..........e..e..........',
    'pp........eBBe........pp',
    'pPPpp....BBrBrB....ppPPp',
    'pPPPPpppBBBBBBBBpppPPPPp',
    '.pPPPPpp.BBBBBB.ppPPPPp.',
    '..pPPp....BBBB....pPPp..',
    '...pp.....BwB......pp...',
    '..........BB............',
  ], m, 30, 13);
  // 蝙蝠 C：双翅下扑
  p.draw([
    '..........e..e..........',
    '..........eBBe..........',
    '.........BBrBrB.........',
    '....ppppBBBBBBBBpppp....',
    '...pPPPppBBBBBBppPPPp...',
    '..pPPPpp..BwBB..ppPPPp..',
    '..pPPpp....BB....ppPPp..',
    '.pPPpp............ppPPp.',
    '.pPp................pPp.',
    '.pp..................pp.',
  ], m, 8, 28);
  // 坠落的血珠
  p.px(19, 40, PAL.red2);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 石像守卫
// 石像守卫（精英）：巨肩石魔像，画左半 + mirror() 补全，再叠加裂纹/苔藓/胸口青色符文/明暗
function paintStoneGuard(): PixelCanvas {
  const p = new PixelCanvas(64, 64);
  const m = { G: PAL.gray2, h: PAL.gray3, d: PAL.gray1, k: PAL.black, C: PAL.blue3 };
  // 第 1 层：左半身剪影（小头陷在巨肩间、柱状臂、拳拄地、短腿）
  p.draw([
    '..........................hhhhhh',
    '.........................hGGGGGG',
    '.........................hGGGGGG',
    '.........................ddddddd',
    '.........................GkCCkGG',
    '.........................GddddGG',
    '.........................GGGGGGG',
    '.........................dGGGGGG',
    '.....hhhhhhhhhhhhhhhhhhhhhdGGGGG',
    '....hGGGGGGGGGGGGGGGGGGGGGdGGGGG',
    '...hGGGGGGGGGGGGGGGGGGGGGGdGGGGG',
    '...hGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '....GGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '....GGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    '....GGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '....GGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '....GGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '...GGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGGdd.GGGGGGGGGGGGG',
    '..GGGGGGGGGGGGGG....GGGGGGGGGGGG',
    '..GGGGGGGGGGGGGG....GGGGGGGGGGGG',
    '..GGGGGGGGGGGGGG....GGGGGGGGGGGG',
    '..GGGGGGGGGGGGGG....GGGGGGGGGGGG',
    '..GGGGGGGGGGGGGG....GGGGGGGGGGGG',
    '...GGGGGGGGGGGG.....GGGGGGGGGGGG',
    '...GGGGGGGGGGGG.....GGGGGGGGGGGG',
    '....GGGGGGGGGG......GGGGGGGGGGGG',
    '....GGGGGGGGGG......GGGGGGGGGGGG',
    '....GGGGGGGGGG......GGGGGGGGGG..',
    '.....................GGGGGGGGG..',
    '.....................GGGGGGGGG..',
    '.....................GGGGGGGGG..',
    '.....................GGGGGGGGG..',
    '.....................GGGGGGGGG..',
    '.....................GGGGGGGGG..',
    '....................GGGGGGGGGG..',
    '...................GGGGGGGGGGG..',
    '...................GGGGGGGGGGG..',
    '...................ddddddddddd..',
  ], m, 0, 4);
  p.mirror();
  // 第 2 层：左侧受光/右侧压暗（破坏镜像对称）+ 拳节线/肩下投影
  p.rect(2, 32, 1, 12, PAL.gray3);
  p.rect(4, 13, 1, 8, PAL.gray3);
  p.rect(7, 13, 14, 1, PAL.gray3);
  p.rect(60, 32, 2, 12, PAL.gray1);
  p.rect(59, 14, 2, 10, PAL.gray1);
  p.rect(42, 18, 2, 22, PAL.gray1);
  p.rect(3, 44, 12, 1, PAL.gray1);
  p.rect(49, 44, 12, 1, PAL.gray1);
  p.rect(6, 26, 8, 1, PAL.gray1);
  p.rect(49, 26, 10, 1, PAL.gray1);
  // 第 3 层：胸口青色发光符文（菱形，白色核心）
  p.draw([
    '...cc...',
    '..cCCc..',
    '.cCCCCc.',
    'cCCwwCCc',
    'cCCwwCCc',
    '.cCCCCc.',
    '..cCCc..',
    '...cc...',
  ], { c: PAL.blue2, C: PAL.blue3, w: PAL.white }, 28, 25);
  // 第 4 层：裂纹（黑色折线）
  p.px(10, 18, PAL.black); p.px(11, 19, PAL.black); p.px(12, 19, PAL.black); p.px(13, 20, PAL.black);
  p.px(40, 20, PAL.black); p.px(39, 21, PAL.black); p.px(39, 22, PAL.black); p.px(38, 23, PAL.black);
  p.px(6, 36, PAL.black); p.px(7, 37, PAL.black); p.px(8, 37, PAL.black); p.px(9, 38, PAL.black);
  p.px(36, 50, PAL.black); p.px(37, 51, PAL.black); p.px(37, 52, PAL.black);
  p.px(54, 34, PAL.black); p.px(55, 35, PAL.black); p.px(55, 36, PAL.black);
  // 第 5 层：苔藓（头顶/左肩/右前臂/左脚）
  p.draw(['.ee.', 'eegg'], { e: PAL.green2, g: PAL.green1 }, 27, 3);
  p.draw(['.eee.', 'eeegg', '..gg.'], { e: PAL.green2, g: PAL.green1 }, 8, 12);
  p.draw(['eee', 'ggg'], { e: PAL.green2, g: PAL.green1 }, 50, 31);
  p.draw(['ee', 'gg'], { e: PAL.green2, g: PAL.green1 }, 21, 53);
  // 石面质感斑点
  p.px(14, 22, PAL.gray1); p.px(25, 33, PAL.gray1); p.px(45, 27, PAL.gray1);
  p.px(30, 42, PAL.gray1); p.px(52, 40, PAL.gray1); p.px(24, 51, PAL.gray1);
  p.px(38, 56, PAL.gray1); p.px(9, 30, PAL.gray1); p.px(57, 20, PAL.gray1);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 血法师
// 血法师（精英）：深红兜帽长袍 + 苍白凹陷面容红瞳 + 身侧悬浮血珠法杖 + 胸前暗色魔典
function paintBloodMage(): PixelCanvas {
  const p = new PixelCanvas(64, 64);
  // 第 1 层：悬浮法杖（血珠顶端 + 金爪托 + 暗木杖身 + 双金环）
  p.draw([
    '....RRRR....',
    '...RRRRRR...',
    '...RwwRRR...',
    '...RRRRRr...',
    '....RRrr....',
    '....tGGt....',
    '.....GG.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dU.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....GG.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dU.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dU.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....GG.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
    '.....dd.....',
  ], { R: PAL.red2, r: PAL.red1, w: PAL.white, t: PAL.gold3, G: PAL.gold2, d: PAL.gray1, U: PAL.stone1 }, 6, 6);
  // 第 2 层：长袍主体（兜帽内苍白面容、金领线、竖向深褶、金边下摆、袍底阴影）
  p.draw([
    '............rr....................',
    '...........rrrr..................',
    '..........Rrrrrr..................',
    '.........Rrrrrrrr.................',
    '.........Rrrrrrrrr................',
    '.........RrWWWWrrr................',
    '........RrWWWWWFrrr...............',
    '........RrWkWkWFrrr...............',
    '........RrWWWWFFrrr...............',
    '........RrFWWWFFrrr...............',
    '.........rrFFFrrr.................',
    '.........rrrrrrrr.................',
    '.......Rrrrrrrrrrrr...............',
    '......RRrrrrrrrrrrrrr.............',
    '.....Rrrrrrrrrrrrrrss.............',
    '....Rrrrrrrrrrrrrrrrrss...........',
    '....Rggggggggggggggss.............',
    '...Rrrrrrrrrrrrrrrrrsss...........',
    '...Rrrrrrrrrrrrrrrrrsss...........',
    '..Rrrrrrrsrrrrrrrrrssss...........',
    '..Rrrrrrrsrrrrrrrrrssss...........',
    '..Rrrrrrrsrrrrrrrrrssss...........',
    '..Rrrrrrrsrrrrrrrrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '..Rrrrrrrsrrrrrrsrrssss...........',
    '.RRrrrrrrsrrrrrrsrrsssss..........',
    '.RRrrrrrrsrrrrrrsrrsssss..........',
    '.RRrrrrrrsrrrrrrsrrsssss..........',
    'RRrrrrrrrsrrrrrrsrrssssss.........',
    'RRrrrrrrrsrrrrrrsrrssssss.........',
    'RRrrrrrrrsrrrrrrsrrssssss.........',
    'RRrrrrrrrrsrrrrrrsrrsssssss.......',
    'RRrrrrrrrrsrrrrrrsrrsssssss.......',
    'RRrrrrrrrrsrrrrrrsrrsssssss.......',
    'RRrrrrrrrrsrrrrrrsrrsssssss.......',
    'Rggggggggggggggggggggssssss.......',
    'sssssssssssssssssssssssssss.......',
    '.sssssssssssssssssssssssss........',
    '..ssssssssssssssssssssss..........',
  ], { R: PAL.red2, r: PAL.red1, s: PAL.shadow, g: PAL.gold1, W: PAL.white, F: PAL.gray3, k: PAL.black }, 22, 6);
  // 红瞳
  p.px(33, 13, PAL.red2);
  p.px(35, 13, PAL.red2);
  // 第 3 层：近侧袖（伸向法杖）+ 袖口苍白手掌
  p.draw([
    '...........RRrrr',
    '.........RRrrrr.',
    '.......RRrrrr...',
    '.....RRrrrr.....',
    '....RRrrrr......',
    '...RRrrrr.......',
    '..RRrrrss.......',
    '..Rrrrsss.......',
    '...rrsss........',
    '....ssss........',
  ], { R: PAL.red2, r: PAL.red1, s: PAL.shadow }, 14, 23);
  p.draw(['.WWW', 'WWWW', 'FFF.'], { W: PAL.white, F: PAL.gray3 }, 13, 28);
  // 第 4 层：胸前魔典（暗色封皮 + 白色书口 + 金扣 + 苍白手指）
  p.draw([
    '.WWW.....',
    'UUUUUUU..',
    'UWUUUGU..',
    'UWUUUGU..',
    'UWUUUUU..',
    'UUUUUUU..',
    'ssssss...',
  ], { W: PAL.white, U: PAL.stone1, G: PAL.gold2, s: PAL.shadow }, 38, 27);
  // 第 5 层：环绕血珠（红滴上亮下暗）
  p.px(7, 18, PAL.red2); p.px(7, 19, PAL.red1);
  p.px(19, 11, PAL.red2); p.px(19, 12, PAL.red1);
  p.px(4, 34, PAL.red2); p.px(4, 35, PAL.red1);
  p.px(20, 44, PAL.red2); p.px(20, 45, PAL.red1);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 深渊主宰
// 深渊主宰（Boss，96×112）：庞大紫黑穹顶软体 + 金冠金环 + 多只黄色发光眼 + 白牙巨口 + 底部六条异相触手
function paintAbyssLord(): PixelCanvas {
  const p = new PixelCanvas(96, 112);
  const body = { p: PAL.purple2, P: PAL.purple1, s: PAL.shadow };
  // 第 1 层：穹顶左半（左缘 purple2 受光、底部 shadow 收暗）→ mirror() 补全
  p.draw([
    '........................................pppppppp',
    '....................................ppPPPPPPPPPP',
    '................................ppPPPPPPPPPPPPPP',
    '.............................ppPPPPPPPPPPPPPPPPP',
    '...........................ppPPPPPPPPPPPPPPPPPPP',
    '.........................ppPPPPPPPPPPPPPPPPPPPPP',
    '........................ppPPPPPPPPPPPPPPPPPPPPPP',
    '.......................ppPPPPPPPPPPPPPPPPPPPPPPP',
    '......................ppPPPPPPPPPPPPPPPPPPPPPPPP',
    '.....................ppPPPPPPPPPPPPPPPPPPPPPPPPP',
    '....................ppPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '....................ppPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '...................ppPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '...................ppPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................ppPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................pPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '..................PPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '...................PPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '...................PPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    '....................PPPPPPPPssssssssssssssssssss',
    '.....................PPPPPPsssssssssssssssssssss',
    '......................PPPPPsssssssssssssssssssss',
    '.......................PPPPsssssssssssssssssssss',
    '.........................PPPssssssssssssssssssss',
    '...........................PPsssssssssssssssssss',
    '..............................PPssssssssssssssss',
    '..................................ssssssssssssss',
    '.......................................sssssssss',
  ], body, 0, 6);
  p.mirror();
  // 穹顶质感斑点 + 巨眼上方怒纹
  p.px(26, 24, PAL.shadow); p.px(50, 14, PAL.shadow); p.px(68, 35, PAL.shadow);
  p.px(38, 16, PAL.shadow); p.px(30, 31, PAL.shadow); p.px(60, 30, PAL.shadow);
  p.px(42, 21, PAL.shadow); p.px(43, 20, PAL.shadow); p.px(44, 20, PAL.shadow); p.px(45, 19, PAL.shadow);
  p.px(50, 19, PAL.shadow); p.px(51, 20, PAL.shadow); p.px(52, 20, PAL.shadow); p.px(53, 21, PAL.shadow);
  // 第 2 层：金冠（三高两低五尖 + 双层冠带）
  p.draw([
    '.........tt.........',
    '....tt...GG...tt....',
    '....GG...GG...GG....',
    '.tt.GG...GG...GG.tt.',
    '.GG.GG...GG...GG.GG.',
    'GGGGGGGGGGGGGGGGGGGG',
    'gggggggggggggggggggg',
  ], { t: PAL.gold3, G: PAL.gold2, g: PAL.gold1 }, 38, 1);
  // 第 3 层：散布的小发光眼（菱形 3×3 与 2×2 两种）
  const eye3 = ['.Y.', 'YkY', '.Y.'];
  const eyeM = { Y: PAL.yellow1, k: PAL.black };
  p.draw(eye3, eyeM, 29, 17);
  p.draw(eye3, eyeM, 62, 15);
  p.draw(eye3, eyeM, 25, 28);
  p.draw(eye3, eyeM, 67, 26);
  p.draw(eye3, eyeM, 63, 34);
  p.draw(['YY', 'kY'], eyeM, 36, 12);
  p.draw(['YY', 'kY'], eyeM, 56, 10);
  p.draw(['YY', 'kY'], eyeM, 31, 34);
  // 第 4 层：中央巨眼（orange2 眼眶 + yellow1 巩膜 + 黑色竖瞳 + 白高光）
  p.draw([
    '......OOOOOO......',
    '...OOOYYYYYYOOO...',
    '..OYYYYYYYYYYYYO..',
    '.OYYYYYYkkYYYYYYO.',
    'OYYYYYYYkkYYYYYYYO',
    'OYYYYYYYkkYYYYYYYO',
    '.OYYYYYYkkYYYYYYO.',
    '..OYYYYYYYYYYYYO..',
    '...OOOYYYYYYOOO...',
    '......OOOOOO......',
  ], { O: PAL.orange2, Y: PAL.yellow1, k: PAL.black }, 39, 22);
  p.px(44, 25, PAL.white);
  // 第 5 层：巨口（黑色巨咧 + 上下两排白牙）
  p.draw([
    '......kkkkkkkkkkkkkkkkkkkk......',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
    'kWWkkkWWkkkkWWkkkkWWkkkkWWkkkWWk',
    'kkWkkkkWkkkkkWkkkkkkWkkkkWkkkWkk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
    'kkkWWkkkkWWkkkkkWWkkkkWWkkkWWkkk',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '......kkkkkkkkkkkkkkkkkkkk......',
  ], { k: PAL.black, W: PAL.white }, 32, 36);
  // 第 6 层：六条触手（外→内绘制；左缘 purple2 受光、内缘 shadow、正面 purple3 吸盘）
  const tm = { p: PAL.purple2, P: PAL.purple1, s: PAL.shadow, A: PAL.purple3 };
  // T1 最左：向左漂移长触手
  p.draw([
    '......pPPPPPPPPP',
    '.....pPPPPPPPPPs',
    '....pPPPPPPPPPs.',
    '....pPPPPPPPPs..',
    '...pPPPPPPPPs...',
    '...pPPPPPPPs....',
    '...pPPAAPPs.....',
    '..pPPPPPPs......',
    '..pPPPPPPs......',
    '..pPPPPPs.......',
    '..pPPAAPs.......',
    '..pPPPPPs.......',
    '..pPPPPs........',
    '..pPPPPs........',
    '..pPPPPs........',
    '..pPPPs.........',
    '..pAAPs.........',
    '..pPPPs.........',
    '..pPPPs.........',
    '.pPPPs..........',
    '.pPPPs..........',
    '.pPPPs..........',
    '.pPPs...........',
    '.pAAs...........',
    '.pPPs...........',
    '.pPPs...........',
    'pPPs............',
    'pPPs............',
    'pPPs............',
    'pPP.............',
    'pPP.............',
    'pP..............',
    'pP..............',
    'p...............',
  ], tm, 8, 46);
  // T6 最右：向右漂移较短触手
  p.draw([
    'pPPPPPPPPPs.....',
    '.pPPPPPPPPPs....',
    '..pPPPPPPPPs....',
    '..pPPPPPPPPs....',
    '...pPPPPPPPs....',
    '...pPPPPPPs.....',
    '...pPPAAPPs.....',
    '....pPPPPPs.....',
    '....pPPPPPs.....',
    '....pPPPPs......',
    '....pPAAPs......',
    '....pPPPPs......',
    '.....pPPPs......',
    '.....pPPPs......',
    '.....pPPPs......',
    '.....pPPs.......',
    '.....pAAs.......',
    '.....pPPs.......',
    '......pPPs......',
    '......pPPs......',
    '......pPPs......',
    '......pPPs......',
    '.......pPs......',
    '.......pPs......',
    '.......pPs......',
    '.......pP.......',
    '.......pP.......',
    '........P.......',
  ], tm, 72, 46);
  // T2 左二：垂直长触手
  p.draw([
    'pPPPPPPPPs..',
    'pPPPPPPPPs..',
    'pPPAAPPPPs..',
    'pPPPPPPPPs..',
    'pPPPPPPPPs..',
    'pPPPPPPPPs..',
    'pPPAAPPPPs..',
    'pPPPPPPPPs..',
    'pPPPPPPPPs..',
    'pPPPPPPPPs..',
    'pPPAAPPPPs..',
    'pPPPPPPPPs..',
    '.pPPPPPPs...',
    '.pPPPPPPs...',
    '.pPAAPPPs...',
    '.pPPPPPPs...',
    '.pPPPPPPs...',
    '.pPPPPPPs...',
    '.pPAAPPPs...',
    '.pPPPPPPs...',
    '.pPPPPPPs...',
    '.pPPPPPPs...',
    '..pPPPPs....',
    '..pPPPPs....',
    '..pAAPPs....',
    '..pPPPPs....',
    '..pPPPPs....',
    '..pPPPPs....',
    '..pAAPPs....',
    '..pPPPPs....',
    '..pPPPPs....',
    '..pPPPPs....',
    '...pPPs.....',
    '...pPPs.....',
    '...pAAs.....',
    '...pPPs.....',
    '...pPPs.....',
    '...pPPs.....',
    '...pPs......',
    '...pPs......',
    '...pPs......',
    '...pPs......',
    '....Ps......',
    '....P.......',
  ], tm, 24, 48);
  // T5 右二：垂直长触手（相位错开）
  p.draw([
    'pPPPPPPPs.',
    'pPPAAPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPAAPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    '.pPPPPPPs.',
    '.pPPPPPPs.',
    '.pPPPPPPs.',
    '.pPAAPPPs.',
    '.pPPPPPPs.',
    '.pPPPPPPs.',
    '.pPPPPPPs.',
    '.pPAAPPPs.',
    '.pPPPPPPs.',
    '.pPPPPPPs.',
    '.pPPPPPs..',
    '.pPPPPPs..',
    '.pPAAPPs..',
    '.pPPPPPs..',
    '.pPPPPPs..',
    '.pPPPPPs..',
    '.pPAAPPs..',
    '.pPPPPPs..',
    '.pPPPPPs..',
    '.pPPPPPs..',
    '..pPPPPs..',
    '..pPPPPs..',
    '..pPPPPs..',
    '..pAAPPs..',
    '..pPPPPs..',
    '..pPPPPs..',
    '..pPPPPs..',
    '..pPPPPs..',
    '..pPPPs...',
    '..pPPPs...',
    '..pPPPs...',
    '..pPPPs...',
    '..pPPPs...',
    '...pPPs...',
    '...pPPs...',
    '...pPPs...',
    '...pPs....',
    '....P.....',
  ], tm, 60, 52);
  // T3 中左：中长触手
  p.draw([
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPAAPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPAAPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPPs.',
    'pPPPPPPs..',
    'pPAAPPPs..',
    'pPPPPPPs..',
    'pPPPPPPs..',
    'pPPPPPPs..',
    'pPAAPPPs..',
    'pPPPPPPs..',
    'pPPPPPPs..',
    'pPPPPPPs..',
    'pPPPPPPs..',
    '.pPPPPs...',
    '.pPPPPs...',
    '.pPPPPs...',
    '.pAAPPs...',
    '.pPPPPs...',
    '.pPPPPs...',
    '.pPPPPs...',
    '.pPPPPs...',
    '.pPPPs....',
    '.pPPPs....',
    '.pPPPs....',
    '.pAAPs....',
    '.pPPPs....',
    '.pPPPs....',
    '.pPPPs....',
    '.pPPPs....',
    '..pPPs....',
    '..pPPs....',
    '..pPPs....',
    '..pPPs....',
    '..pPPs....',
    '..pPs.....',
    '..pPs.....',
    '..pPs.....',
    '..pP......',
    '...P......',
  ], tm, 36, 52);
  // T4 中右：最长触手，尾端向右卷
  p.draw([
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPAAPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPAAPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPAAPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPPPs.',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPAAPPPs...',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPPPPPPs...',
    'pPPAAPPPs...',
    'pPPPPPPPs...',
    '.pPPPPPs....',
    '.pPPPPPs....',
    '.pPAAPPs....',
    '.pPPPPPs....',
    '.pPPPPPs....',
    '.pPPPPPs....',
    '.pPAAPPs....',
    '.pPPPPPs....',
    '.pPPPPPs....',
    '.pPPPPPs....',
    '..pPPPs.....',
    '..pPPPs.....',
    '..pPPPs.....',
    '..pAAPs.....',
    '..pPPPs.....',
    '..pPPPs.....',
    '..pPPPs.....',
    '..pPPPs.....',
    '...pPPs.....',
    '...pPPs.....',
    '...pPPs.....',
    '...pPPs.....',
    '....pPPs....',
    '.....pPPs...',
    '......pPP...',
    '.......pP...',
  ], tm, 48, 50);
  // 触手金环（T4/T2 各一道）
  p.rect(48, 70, 9, 1, PAL.gold2);
  p.rect(48, 71, 9, 1, PAL.gold1);
  p.rect(25, 64, 9, 1, PAL.gold2);
  p.rect(25, 65, 9, 1, PAL.gold1);
  p.outline(PAL.black);
  return p;
}

// ---------------------------------------------------------------- 史莱姆
// 腐液史莱姆：绿色凝胶穹顶 + 左上大块斜高光 + 内部气泡 + 底部淌液
function paintSlime(): PixelCanvas {
  const p = new PixelCanvas(46, 33);
  const m = { g: PAL.green1, G: PAL.green2, W: PAL.green3, w: PAL.white };
  // 第 1 层：穹顶剪影 + 三级明暗（左上受光 W → 主体 G → 右下暗部 g），底部摊成水洼
  p.draw([
    '.................WWWWWWWWWWWW.................',
    '..............WWWWWWWWWWWWWWGGGG..............',
    '............WWWWWWWWWWWWGGGGGGGGGG............',
    '..........WWWWWWWWWWGGGGGGGGGGGGGGgg..........',
    '.........WWWwwWWWWGGGGGGGGGGGGGGGGGgg.........',
    '........WWWWwwWWWWGGGGGGGGGGGGGGGGGggg........',
    '.......WWWWWWWWWWGGGGGGGGGGGGGGGGGGgggg.......',
    '......WWWWWWWWGGGGGGGGGGGGGGGGGGGGGGgggg......',
    '.....WWWWWWWGGGGGGGGGGGGGGGGGGGGGGGGggggg.....',
    '.....WWWWWWGGGGGGGGGGGGGGGGGGGGGGGGGggggg.....',
    '....WWWWWGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggg....',
    '....WWWWGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggg....',
    '...WWWWGGGGGGGGGGGGGGGGGGGGGGGGGGGGGggggggg...',
    '...WWWGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGggggggg...',
    '..WWWGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggggg..',
    '..WWGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggggg..',
    '..WWGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGggggggggg..',
    '.WWGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggggggg.',
    '.WGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggggggg.',
    '.WGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggggggggg.',
    '.GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGggggggggggg.',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGggggggggggggg',
    'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGgggggggggggggg',
    'ggGGGGGGGGGGGGGGGGGGGGGGGGGGGGGggggggggggggggg',
    'gggGGGGGGGGGGGGGGGGGGGGGGGGGGggggggggggggggggg',
    'gggggggggggggggggggggggggggggggggggggggggggggg',
    '.gggggggggggggggggggggggggggggggggggggggggggg.',
    '..gggggggggggggggggggggggggggggggggggggggggg..',
    '....gggggggggggggggggggggggggggggggggggggg....',
    '..........g.........................gg........',
    '....................................g.........',
  ], m, 0, 2);
  // 第 2 层：内部气泡（浅色圆 + 白色左上反光）
  p.draw(['.WW.', 'WwWW', 'WWWW', '.WW.'], { W: PAL.green3, w: PAL.white }, 30, 9);
  p.draw(['.W.', 'WwW', '.W.'], { W: PAL.green3, w: PAL.white }, 8, 17);
  p.draw(['.W.', 'WwW', '.W.'], { W: PAL.green3, w: PAL.white }, 32, 19);
  p.px(25, 7, PAL.poison);
  p.px(33, 24, PAL.poison);
  p.px(12, 26, PAL.poison);
  // 第 3 层：眼睛（黑瞳 + 左上高光）与上扬的嘴
  p.draw(['.kk.', 'kwkk', 'kkkk', 'kkkk', '.kk.'], { k: PAL.black, w: PAL.white }, 15, 15);
  p.draw(['.kk.', 'kwkk', 'kkkk', 'kkkk', '.kk.'], { k: PAL.black, w: PAL.white }, 27, 15);
  p.draw(['k......k', '.kkkkkk.'], { k: PAL.black }, 19, 22);
  p.outline(PAL.black);
  return p;
}

// 小史莱姆：缩小版，同配色同语言
function paintSlimeSmall(): PixelCanvas {
  const p = new PixelCanvas(26, 19);
  const m = { g: PAL.green1, G: PAL.green2, W: PAL.green3, w: PAL.white, k: PAL.black, P: PAL.poison };
  p.draw([
    '.........WWWWWWWW.........',
    '.......WWWWWWWGGGGG.......',
    '.....WWWWWWGGGGGGGGGg.....',
    '....WWWwwWGGGGGGGGGGgg....',
    '...WWWWWGGGGGGGGGGGGGgg...',
    '..WWWWGGGGGGGGGGGGGGGggg..',
    '..WWWGGGGGGGGGGGGGGGgggg..',
    '.WWWGGGGGGGGGGGGGGGGggggg.',
    '.WWGGGGGGGGGGGGGGGGGggggg.',
    '.WGGGGGGGGGGGGGGGGGgggggg.',
    'GGGGGGGGGGGGGGGGGGGggggggg',
    'GGGGGGGGGGGGGGGGGGgggggggg',
    'ggGGGGGGGGGGGGGGGggggggggg',
    'gggggggggggggggggggggggggg',
    '.gggggggggggggggggggggggg.',
    '...gggggggggggggggggggg...',
    '...................gg.....',
  ], m, 0, 1);
  // 眼睛（黑 + 左上高光点）与嘴
  p.draw(['kk', 'wk', 'kk'], { k: PAL.black, w: PAL.white }, 8, 8);
  p.draw(['kk', 'wk', 'kk'], { k: PAL.black, w: PAL.white }, 16, 8);
  p.draw(['k....k', '.kkkk.'], { k: PAL.black }, 10, 12);
  // 内部小气泡
  p.px(19, 6, PAL.green3);
  p.px(5, 11, PAL.poison);
  p.outline(PAL.black);
  return p;
}


function paintAssassin(): PixelCanvas {
  const p = new PixelCanvas(48, 64);

  // Back layer: torn violet cloak and long scarf.
  p.draw([
    '.........PPPP.......',
    '.......PPPPPPPP.....',
    '......PPPPPPPPPP....',
    '.....PPPPPPPPPPPP...',
    '....PPPPPPPPPPPPP...',
    '...PPPPPPPPPPPPP....',
    '..PPPPPPPPPPPPP.....',
    '..PPPPPPPPPPPP......',
    '.PPPPPPPPPPP........',
    '.PPPPPPPPPP.........',
    'PPPPPPPPPP..........',
    'PPPPPPPP............',
    '.PPPPPP.............',
    '..PPPP..............',
    '...PP...............',
  ], { P: PAL.purple1 }, 4, 23);
  p.draw([
    '....pppp....',
    '..ppppppp...',
    '.pppppppp...',
    'pppppppp....',
    'pppppp......',
    '.pppp.......',
    '..pp........',
  ], { p: PAL.purple2 }, 7, 39);

  // Legs: split light armour over dark boots.
  p.rect(17, 43, 7, 16, PAL.gray1);
  p.rect(27, 43, 7, 16, PAL.gray1);
  p.rect(18, 45, 4, 12, PAL.gray2);
  p.rect(28, 45, 4, 12, PAL.gray2);
  p.rect(16, 57, 9, 4, PAL.shadow);
  p.rect(27, 57, 9, 4, PAL.shadow);
  p.rect(18, 45, 1, 11, PAL.silver);
  p.rect(28, 45, 1, 11, PAL.silver);

  // Torso: layered leather armour and crossed straps.
  p.draw([
    '..GGGGGGGGGGGG..',
    '.GGGGGGGGGGGGGG.',
    'GGGGGGGGGGGGGGGG',
    'GGGggggggggggGGG',
    'GGGggggggggggGGG',
    'GGGggggggggggGGG',
    '.GGGggggggggGGG.',
    '.GGGGGGGGGGGGGG.',
    '..GGGGGGGGGGGG..',
    '...GGGGGGGGGG...',
    '....GGGGGGGG....',
  ], { G: PAL.green1, g: PAL.gray1 }, 17, 24);
  p.rect(19, 27, 13, 2, PAL.gray2);
  p.rect(20, 31, 11, 2, PAL.purple2);
  p.rect(18, 36, 15, 3, PAL.shadow);
  p.rect(18, 39, 15, 2, PAL.gray2);
  p.rect(24, 25, 2, 14, PAL.purple3);
  p.px(25, 37, PAL.poison);
  p.px(22, 38, PAL.silver);
  p.px(29, 38, PAL.silver);

  // Hood, face opening and poisonous eyes.
  p.draw([
    '.......GG.......',
    '.....GGGGGG.....',
    '...GGGGGGGGGG...',
    '..GGGGGGGGGGGG..',
    '.GGGGGGGGGGGGGG.',
    'GGGGGGGGGGGGGGGG',
    'GGGGGggggggGGGGG',
    'GGGGgkkkkkkgGGGG',
    'GGGgkkkkkkkkgGGG',
    'GGGgkkkkkkkkgGGG',
    '.GGGgkkkkkkgGGG.',
    '..GGGggggggGGG..',
    '...GGGGGGGGGG...',
  ], { G: PAL.green1, g: PAL.green2, k: PAL.black }, 17, 8);
  p.rect(21, 16, 3, 2, PAL.green3);
  p.rect(28, 16, 3, 2, PAL.green3);
  p.px(22, 16, PAL.white);
  p.px(29, 16, PAL.white);
  p.rect(22, 21, 8, 2, PAL.shadow);
  p.px(17, 12, PAL.green3);
  p.px(33, 14, PAL.green2);

  // Left arm with a reverse-grip dagger.
  p.draw([
    'GGGGG',
    'GgggG',
    'GgggG',
    '.GggG',
    '.GggG',
    '..GG.',
    '..ss.',
    '..ss.',
  ], { G: PAL.green1, g: PAL.gray1, s: PAL.skin2 }, 12, 27);
  p.rect(7, 39, 13, 3, PAL.gray2);
  p.rect(5, 41, 14, 2, PAL.silver);
  p.rect(3, 43, 13, 2, PAL.white);
  p.px(2, 44, PAL.silver);
  p.rect(16, 38, 5, 2, PAL.purple3);

  // Right arm extends a second blade toward the enemy.
  p.draw([
    'GGGGG',
    'GgggG',
    'GgggG',
    'GgggG',
    '.GggG',
    '..GG.',
    '..ss.',
  ], { G: PAL.green1, g: PAL.gray1, s: PAL.skin2 }, 32, 26);
  p.rect(36, 36, 6, 2, PAL.purple3);
  p.rect(39, 34, 7, 2, PAL.gray2);
  p.rect(40, 32, 7, 2, PAL.silver);
  p.rect(42, 30, 5, 2, PAL.white);
  p.px(46, 29, PAL.silver);

  // Poison vial and small metallic accents.
  p.rect(13, 33, 2, 5, PAL.poison);
  p.px(13, 32, PAL.silver);
  p.px(16, 29, PAL.green3);
  p.px(35, 29, PAL.green3);
  p.px(24, 42, PAL.gold2);
  p.px(27, 42, PAL.gold2);

  p.outline(PAL.black);
  return p;
}

function paintMage(): PixelCanvas {
  const p = new PixelCanvas(48, 64);

  // Back layer: broad midnight cloak with a split, rune-lined hem.
  p.draw([
    '........BBBB........',
    '......BBBBBBBB......',
    '....BBBBBBBBBBBB....',
    '...BBBBBBBBBBBBBB...',
    '..BBBBBBBBBBBBBBBB..',
    '.BBBBBBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBBBBBB.',
    'BBBBBBBBBBBBBBBBBBBB',
    'BBBBBBBBBBBBBBBBBBBB',
    'BBBBBBBBBBBBBBBBBBBB',
    'BBBBBBBBBBBBBBBBBBBB',
    '.BBBBBBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBBBBBB.',
    '..BBBBBBBBBBBBBBBB..',
    '..BBBBBBBB..BBBBBB..',
    '.BBBBBBBB....BBBBBBB.',
    'BBBBBBB......BBBBBBB',
  ], { B: PAL.blue1 }, 13, 27);
  p.rect(16, 46, 6, 12, PAL.blue2);
  p.rect(30, 46, 6, 12, PAL.blue2);
  p.rect(15, 58, 9, 3, PAL.shadow);
  p.rect(29, 58, 9, 3, PAL.shadow);
  p.rect(14, 51, 24, 2, PAL.gold1);
  p.px(18, 52, PAL.gold3);
  p.px(25, 52, PAL.orange2);
  p.px(33, 52, PAL.gold3);

  // Chest and shoulder mantle.
  p.draw([
    '..bbbbbbbbbbbb..',
    '.bbbbbbbbbbbbbb.',
    'bbbbbbbbbbbbbbbb',
    'bbbBBBBBBBBBBbbb',
    'bbbBBBBBBBBBBbbb',
    'bbbBBBBBBBBBBbbb',
    '.bbBBBBBBBBBBbb.',
    '.bbbBBBBBBBBbbb.',
    '..bbbbbbbbbbbb..',
    '...bbbbbbbbbb...',
  ], { b: PAL.blue2, B: PAL.blue1 }, 18, 24);
  p.rect(18, 25, 16, 3, PAL.gold1);
  p.rect(20, 29, 12, 2, PAL.gold2);
  p.rect(24, 31, 3, 13, PAL.orange1);
  p.rect(25, 32, 1, 10, PAL.yellow1);
  p.px(21, 35, PAL.gold3);
  p.px(31, 35, PAL.gold3);
  p.rect(19, 42, 15, 3, PAL.shadow);
  p.rect(20, 43, 13, 1, PAL.gold2);

  // Hood with a deep shadowed face and ember eyes.
  p.draw([
    '......BBBB......',
    '....BBBBBBBB....',
    '..BBBBBBBBBBBB..',
    '.BBBBBBBBBBBBBB.',
    'BBBBBBBBBBBBBBBB',
    'BBBBBbbbbbbBBBBB',
    'BBBBbkkkkkkbBBBB',
    'BBBbkkkkkkkkbBBB',
    'BBBbkkkkkkkkbBBB',
    '.BBBbkkkkkkbBBB.',
    '..BBBbbbbbbBBB..',
    '...BBBBBBBBBB...',
  ], { B: PAL.blue1, b: PAL.blue2, k: PAL.black }, 18, 9);
  p.rect(22, 17, 3, 2, PAL.orange2);
  p.rect(29, 17, 3, 2, PAL.orange2);
  p.px(23, 17, PAL.yellow1);
  p.px(30, 17, PAL.yellow1);
  p.rect(23, 22, 8, 2, PAL.shadow);
  p.px(19, 12, PAL.blue3);
  p.px(34, 14, PAL.gold2);

  // Left sleeve grips a tall rune staff.
  p.draw([
    'bbbbbb',
    'bbBBbb',
    'bbBBbb',
    '.bBBb.',
    '.bBBb.',
    '..bb..',
    '..ss..',
  ], { b: PAL.blue2, B: PAL.blue1, s: PAL.skin1 }, 12, 27);
  p.rect(7, 18, 3, 41, PAL.stone2);
  p.rect(8, 19, 1, 39, PAL.gray3);
  p.rect(5, 14, 7, 6, PAL.gold1);
  p.rect(6, 12, 5, 5, PAL.orange1);
  p.rect(7, 10, 3, 4, PAL.yellow1);
  p.px(8, 9, PAL.white);
  p.rect(5, 57, 7, 3, PAL.gold2);
  p.px(10, 29, PAL.gold3);
  p.px(10, 39, PAL.orange2);
  p.px(10, 49, PAL.gold3);

  // Right arm channels a hovering flame.
  p.draw([
    'bbbbbb',
    'bbBBbb',
    'bbBBbb',
    'bbBBbb',
    '.bBBb.',
    '..bb..',
    '..ss..',
  ], { b: PAL.blue2, B: PAL.blue1, s: PAL.skin1 }, 33, 27);
  p.rect(38, 35, 7, 2, PAL.gold2);
  p.rect(40, 33, 5, 2, PAL.skin1);
  p.draw([
    '..Y..',
    '.YOO.',
    'YOOOY',
    'YOROY',
    '.ORO.',
    '..R..',
  ], { Y: PAL.yellow1, O: PAL.orange2, R: PAL.red2 }, 39, 15);
  p.px(41, 13, PAL.yellow1);
  p.px(45, 18, PAL.orange1);
  p.px(38, 21, PAL.gold3);
  p.px(46, 23, PAL.red1);

  // Floating runes around the silhouette.
  p.px(3, 24, PAL.blue3);
  p.px(4, 23, PAL.gold3);
  p.px(43, 10, PAL.orange2);
  p.px(46, 27, PAL.gold2);
  p.px(4, 45, PAL.blue3);
  p.px(40, 44, PAL.orange1);

  p.outline(PAL.black);
  return p;
}

function pose(base: () => PixelCanvas, kind: 'action' | 'hurt' | 'dead'): PixelCanvas {
  const p = base();
  if (kind === 'action') {
    p.px(43, 24, PAL.gold3);
    p.px(45, 22, PAL.white);
    p.px(46, 27, PAL.orange2);
    p.px(41, 29, PAL.gold2);
  } else if (kind === 'hurt') {
    p.px(2, 18, PAL.red2);
    p.px(3, 22, PAL.red1);
    p.px(1, 27, PAL.red2);
    p.px(4, 31, PAL.orange1);
  } else {
    p.rect(5, 60, 38, 2, PAL.shadow);
    p.rect(10, 62, 28, 1, PAL.gray1);
  }
  return p;
}

export const characterPainters: Record<CharacterId, { idle: () => PixelCanvas; action: () => PixelCanvas; hurt: () => PixelCanvas; dead: () => PixelCanvas }> = {
  knight: { idle: paintHero, action: () => pose(paintHero, 'action'), hurt: () => pose(paintHero, 'hurt'), dead: () => pose(paintHero, 'dead') },
  assassin: { idle: paintAssassin, action: () => pose(paintAssassin, 'action'), hurt: () => pose(paintAssassin, 'hurt'), dead: () => pose(paintAssassin, 'dead') },
  mage: { idle: paintMage, action: () => pose(paintMage, 'action'), hurt: () => pose(paintMage, 'hurt'), dead: () => pose(paintMage, 'dead') },
};

// ---------------------------------------------------------------- 工厂
export const painters: Record<string, () => PixelCanvas> = {
  hero: paintHero,
  knight: paintHero,
  assassin: paintAssassin,
  mage: paintMage,
  slime: paintSlime,
  slimeSmall: paintSlimeSmall,
  bandit: paintBandit,
  cultist: paintCultist,
  mushroom: paintMushroom,
  skeleton: paintSkeleton,
  bats: paintBats,
  stoneGuard: paintStoneGuard,
  bloodMage: paintBloodMage,
  abyssLord: paintAbyssLord,
};

const cache = new Map<string, UnitSprites>();

function fromPainter(id: string): UnitSprites {
  let s = cache.get(id);
  if (!s) {
    const paint = painters[id];
    if (!paint) throw new Error(`sprites: 未知单位 "${id}"`);
    const idle = paint().texture();
    s = { idle, action: idle, hurt: idle, dead: idle, scale: 3 };
    cache.set(id, s);
  }
  return s;
}

export function characterSprites(id: CharacterId): UnitSprites {
  const key = `character:${id}`;
  let sprites = cache.get(key);
  if (!sprites) {
    const p = characterPainters[id];
    sprites = { idle: p.idle().texture(), action: p.action().texture(), hurt: p.hurt().texture(), dead: p.dead().texture(), scale: 3 };
    cache.set(key, sprites);
  }
  return sprites;
}

/** @deprecated use characterSprites */
export function heroSprites(): UnitSprites { return characterSprites('knight'); }

/** 10 种敌人（含 boss），defId 与 data/enemies.ts 一致 */
export function enemySprites(defId: string): UnitSprites {
  return fromPainter(defId);
}
