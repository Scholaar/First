import { describe, it, expect } from 'vitest';
import { PAL } from './palette';

// pixi.js 顶层 import 需要 navigator；node 20 无此全局，先垫再动态引入
(globalThis as Record<string, unknown>).navigator ??= { userAgent: 'node' };
const { painters, characterPainters } = await import('./sprites');

const palColors = new Set<number>(Object.values(PAL));

describe('单位精灵缓冲校验', () => {
  for (const [id, paint] of Object.entries(painters)) {
    it(`${id}：非空、仅用 PAL 颜色、含黑色描边`, () => {
      const p = paint();
      let count = 0;
      let hasBlack = false;
      for (let y = 0; y < p.h; y++) {
        for (let x = 0; x < p.w; x++) {
          const c = p.getPx(x, y);
          if (c === null) continue;
          count++;
          if (!palColors.has(c)) throw new Error(`${id} (${x},${y}) 非 PAL 颜色 0x${c.toString(16)}`);
          if (c === PAL.black) hasBlack = true;
        }
      }
      expect(count).toBeGreaterThan(150); // 剪影至少有实质面积
      expect(hasBlack).toBe(true); // outline(PAL.black) 生效
    });
  }
});



describe('三角色动作帧', () => {
  it('idle/action/hurt/dead 均存在且角色内容不同', () => {
    const signature = (paint: () => import('./pixel').PixelCanvas): string => {
      const p = paint(); const out: number[] = [];
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) out.push(p.getPx(x, y) ?? -1);
      return out.join(',');
    };
    const idle = new Set<string>();
    for (const id of ['knight', 'assassin', 'mage'] as const) {
      const frames = characterPainters[id];
      const sigs = [frames.idle, frames.action, frames.hurt, frames.dead].map(signature);
      expect(new Set(sigs).size).toBe(4);
      idle.add(sigs[0]);
    }
    expect(idle.size).toBe(3);
  });
});
// SPRITE_PNG=1 npx vitest run src/art/sprites.test.ts
// → 把全部精灵按 3x 无插值放大导出 PNG 到 .superpowers/sdd/preview/，供离线目检
if (process.env.SPRITE_PNG) {
  describe('PNG 预览导出', () => {
    it('写出所有精灵 PNG', async () => {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const { deflateSync } = await import('node:zlib');

      const crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
      const crc32 = (buf: Uint8Array): number => {
        let c = 0xffffffff;
        for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
      };
      const chunk = (type: string, data: Uint8Array): Buffer => {
        const body = Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)]);
        const out = Buffer.alloc(body.length + 8);
        out.writeUInt32BE(data.length, 0);
        body.copy(out, 4);
        out.writeUInt32BE(crc32(body), body.length + 4);
        return out;
      };
      const encodePng = (w: number, h: number, rgb: Uint8Array): Buffer => {
        const ihdr = Buffer.alloc(13);
        ihdr.writeUInt32BE(w, 0);
        ihdr.writeUInt32BE(h, 4);
        ihdr[8] = 8; // bit depth
        ihdr[9] = 2; // RGB
        const raw = Buffer.alloc(h * (1 + w * 3));
        for (let y = 0; y < h; y++) {
          raw[y * (1 + w * 3)] = 0;
          Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (1 + w * 3) + 1);
        }
        return Buffer.concat([
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          chunk('IHDR', ihdr),
          chunk('IDAT', deflateSync(raw)),
          chunk('IEND', new Uint8Array(0)),
        ]);
      };

      const dir = path.resolve(__dirname, '../../.superpowers/sdd/preview');
      fs.mkdirSync(dir, { recursive: true });
      const SCALE = 3;
      const PAD = 6;
      const BG = 0x16121f;
      for (const [id, paint] of Object.entries(painters)) {
        const p = paint();
        const w = (p.w + PAD * 2) * SCALE;
        const h = (p.h + PAD * 2) * SCALE;
        const rgb = new Uint8Array(w * h * 3);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const sx = Math.floor(x / SCALE) - PAD;
            const sy = Math.floor(y / SCALE) - PAD;
            const c = p.getPx(sx, sy) ?? BG;
            const i = (y * w + x) * 3;
            rgb[i] = (c >> 16) & 0xff;
            rgb[i + 1] = (c >> 8) & 0xff;
            rgb[i + 2] = c & 0xff;
          }
        }
        fs.writeFileSync(path.join(dir, `${id}.png`), encodePng(w, h, rgb));
      }
      expect(fs.existsSync(dir)).toBe(true);
    });
  });
}
