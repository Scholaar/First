import { Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { heroSprites, enemySprites, type UnitSprites } from '../art/sprites';

// 开发用精灵画廊：11 个单位按两行网格排开（底边对齐 + 中文名标注），
// 用于逐个目检像素画质量（清晰度/描边/比例/配色）。后续会被真实场景替换路由。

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

export class GalleryScene extends Scene {
  onEnter(): void {
    this.addChild(new Graphics().rect(0, 0, VW, VH).fill(PAL.bgDark));

    const title = new Text({
      text: '像素尖塔 · 单位精灵画廊（32 色 / 3x）',
      style: { fill: PAL.gold3, fontSize: 30, fontFamily: 'sans-serif', fontWeight: 'bold' },
    });
    title.anchor.set(0.5, 0);
    title.position.set(VW / 2, 28);
    this.addChild(title);

    const floors = new Graphics();
    for (const cell of CELLS) {
      floors.rect(cell.cx - 72, cell.baseline + 2, 144, 2).fill(PAL.stone2);
    }
    this.addChild(floors);

    for (const cell of CELLS) {
      const unit: UnitSprites = cell.id === 'hero' ? heroSprites() : enemySprites(cell.id);
      const sp = new Sprite(unit.idle);
      sp.anchor.set(0.5, 1);
      sp.scale.set(unit.scale);
      sp.position.set(cell.cx, cell.baseline);
      this.addChild(sp);

      const label = new Text({
        text: cell.name,
        style: { fill: PAL.gray3, fontSize: 20, fontFamily: 'sans-serif' },
      });
      label.anchor.set(0.5, 0);
      label.position.set(cell.cx, cell.baseline + 12);
      this.addChild(label);

      const sub = new Text({
        text: `${cell.id} ${unit.idle.width}×${unit.idle.height} @${unit.scale}x`,
        style: { fill: PAL.gray2, fontSize: 13, fontFamily: 'monospace' },
      });
      sub.anchor.set(0.5, 0);
      sub.position.set(cell.cx, cell.baseline + 38);
      this.addChild(sub);
    }
  }
}
