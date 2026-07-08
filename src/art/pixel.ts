import { Texture } from 'pixi.js';

// 逐像素绘制工具：内部维护 (number|null) 二维颜色缓冲，全部绘制操作只改缓冲，
// 到 texture()/canvas 读取时才渲染到 HTMLCanvasElement（putImageData，无插值）。
// 用法约定：多次 draw()/px()/rect() 分层叠加（后画覆盖先画），最后 outline(PAL.black) 全身描边。
export class PixelCanvas {
  readonly w: number;
  readonly h: number;
  private buf: (number | null)[][];          // [y][x]，null=透明
  private el: HTMLCanvasElement | null = null;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.buf = Array.from({ length: h }, () => Array<number | null>(w).fill(null));
  }

  /** 单像素（越界静默忽略，便于画到边缘的笔触） */
  px(x: number, y: number, color: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.buf[y][x] = color;
  }

  /** 读取单像素（越界返回 null）；供测试/预览工具检查缓冲 */
  getPx(x: number, y: number): number | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.buf[y][x];
  }

  /** 实心矩形 */
  rect(x: number, y: number, w: number, h: number, color: number): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.px(xx, yy, color);
    }
  }

  /**
   * 字符画绘制：art 每行一串字符，map 把字符映射到颜色；'.' 与 ' ' 为透明（跳过）。
   * 未在 map 中登记的字符直接抛错——尽早暴露手绘笔误。
   */
  draw(art: string[], map: Record<string, number>, ox = 0, oy = 0): void {
    for (let r = 0; r < art.length; r++) {
      const row = art[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.' || ch === ' ') continue;
        const color = map[ch];
        if (color === undefined) throw new Error(`PixelCanvas.draw: 未知字符 '${ch}'（第 ${r} 行第 ${c} 列）`);
        this.px(ox + c, oy + r, color);
      }
    }
  }

  /** 给已有像素描 1px 外描边：所有与非透明像素四邻接的透明格填充 color */
  outline(color: number): void {
    const add: Array<[number, number]> = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.buf[y][x] !== null) continue;
        if (
          (y > 0 && this.buf[y - 1][x] !== null) ||
          (y < this.h - 1 && this.buf[y + 1][x] !== null) ||
          (x > 0 && this.buf[y][x - 1] !== null) ||
          (x < this.w - 1 && this.buf[y][x + 1] !== null)
        ) add.push([x, y]);
      }
    }
    for (const [x, y] of add) this.buf[y][x] = color;
  }

  /** 左右镜像补全：把已画像素复制到镜像位（仅当镜像位为空）。画一半 → mirror() → 再叠不对称细节 */
  mirror(): void {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.buf[y][x];
        if (c === null) continue;
        const mx = this.w - 1 - x;
        if (this.buf[y][mx] === null) this.buf[y][mx] = c;
      }
    }
  }

  /** 渲染缓冲到画布（透明背景 + 不透明像素） */
  get canvas(): HTMLCanvasElement {
    if (!this.el) {
      this.el = document.createElement('canvas');
      this.el.width = this.w;
      this.el.height = this.h;
    }
    const ctx = this.el.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.buf[y][x];
        if (c === null) continue;
        const i = (y * this.w + x) * 4;
        img.data[i] = (c >> 16) & 0xff;
        img.data[i + 1] = (c >> 8) & 0xff;
        img.data[i + 2] = c & 0xff;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return this.el;
  }

  /**
   * 生成 nearest 纹理。scale>1 时先按整数倍无插值放大到新画布再建纹理
   * （通常保持 1x，由场景层用 sprite.scale 放大即可）。
   */
  texture(scale = 1): Texture {
    const src = this.canvas;
    if (scale === 1) return Texture.from(src);
    const big = document.createElement('canvas');
    big.width = this.w * scale;
    big.height = this.h * scale;
    const ctx = big.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, big.width, big.height);
    return Texture.from(big);
  }
}
