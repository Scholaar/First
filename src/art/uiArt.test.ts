import { describe, expect, it } from 'vitest';
import { PAL } from './palette';
import { CARDS } from '../data/cards';
import { RELICS } from '../data/relics';
import { POTIONS } from '../data/potions';
import { EVENTS } from '../data/events';
import type { CardType, IntentKind, NodeType, Rarity, StatusId } from '../core/types';
import type { PixelCanvas } from './pixel';

// pixi.js 顶层 import 需要 navigator；node 无此全局，先垫再动态引入
(globalThis as Record<string, unknown>).navigator ??= { userAgent: 'node' };
const { illustrationPainters, paintIllustration } = await import('./cardArt');
const { eventIllustrationPainters, paintEventIllustration } = await import('./eventArt');
const ui = await import('./uiArt');

const palColors = new Set<number>(Object.values(PAL));

/** 统计非空像素并校验只用 PAL 颜色；返回 [像素数, 缓冲指纹] */
function scan(tag: string, p: PixelCanvas): [number, string] {
  let count = 0;
  const sig: number[] = [];
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const c = p.getPx(x, y);
      sig.push(c ?? -1);
      if (c === null) continue;
      count++;
      if (!palColors.has(c)) throw new Error(`${tag} (${x},${y}) 非 PAL 颜色 0x${c.toString(16)}`);
    }
  }
  return [count, sig.join(',')];
}

const INTENTS: IntentKind[] = ['attack', 'multiattack', 'defend', 'buff', 'debuff', 'summon', 'unknown'];
const STATUSES: StatusId[] = ['strength', 'dexterity', 'weak', 'vulnerable', 'poison', 'burn', 'regen', 'thorns', 'ritual', 'metallicize', 'barricade', 'demonForm'];
const NODES: NodeType[] = ['combat', 'elite', 'event', 'rest', 'shop', 'treasure', 'boss'];
const RARITIES: Rarity[] = ['starter', 'common', 'uncommon', 'rare'];
const TYPES: CardType[] = ['attack', 'skill', 'power'];

describe('卡牌插画覆盖', () => {
  it('60 张卡全部有专属插画且互不相同', () => {
    const ids = Object.keys(CARDS);
    expect(ids.length).toBe(60);
    const sigs = new Set<string>();
    for (const id of ids) {
      expect(illustrationPainters[id], `缺少插画: ${id}`).toBeDefined();
      const p = paintIllustration(id);
      expect(p.w).toBe(64);
      expect(p.h).toBe(48);
      const [count, sig] = scan(`illus:${id}`, p);
      expect(count, `${id} 背景应铺满`).toBe(64 * 48);
      sigs.add(sig);
    }
    expect(sigs.size, '插画必须逐张不同').toBe(60);
  });
  it('未知 id 回退剑图案（不抛错）', () => {
    const p = paintIllustration('__no_such_card__');
    const [count] = scan('illus:fallback', p);
    expect(count).toBe(64 * 48);
  });
});

describe('事件插画覆盖', () => {
  it('11 个事件全部有专属插画且互不相同', () => {
    expect(EVENTS.length).toBe(11);
    const sigs = new Set<string>();
    for (const event of EVENTS) {
      expect(eventIllustrationPainters[event.id], `缺少事件插画: ${event.id}`).toBeDefined();
      const p = paintEventIllustration(event.id);
      expect(p.w).toBe(160);
      expect(p.h).toBe(90);
      const [count, sig] = scan(`event:${event.id}`, p);
      expect(count, `${event.id} 背景应铺满`).toBe(160 * 90);
      sigs.add(sig);
    }
    expect(sigs.size, '事件插画必须逐张不同').toBe(EVENTS.length);
  });

  it('未知事件 id 使用问号回退图案', () => {
    const p = paintEventIllustration('__no_such_event__');
    expect(scan('event:fallback', p)[0]).toBe(160 * 90);
  });
});

describe('整卡框', () => {
  it('4 稀有度 × 3 类型 全组合非空、仅 PAL、互不相同', () => {
    const sigs = new Set<string>();
    for (const r of RARITIES) {
      for (const t of TYPES) {
        const p = ui.paintCardFrame(r, t);
        expect(p.w).toBe(120);
        expect(p.h).toBe(168);
        const [count, sig] = scan(`frame:${r}:${t}`, p);
        expect(count).toBeGreaterThan(120 * 168 * 0.9);
        sigs.add(sig);
      }
    }
    expect(sigs.size).toBe(12);
  });
});

describe('图标全集', () => {
  it('7 种意图', () => {
    const sigs = new Set<string>();
    for (const k of INTENTS) {
      const [count, sig] = scan(`intent:${k}`, ui.paintIntentIcon(k));
      expect(count).toBeGreaterThan(25);
      sigs.add(sig);
    }
    expect(sigs.size).toBe(INTENTS.length);
  });
  it('12 种状态', () => {
    const sigs = new Set<string>();
    for (const s of STATUSES) {
      const [count, sig] = scan(`status:${s}`, ui.paintStatusIcon(s));
      expect(count).toBeGreaterThan(18);
      sigs.add(sig);
    }
    expect(sigs.size).toBe(STATUSES.length);
  });
  it('7 种地图节点', () => {
    const sigs = new Set<string>();
    for (const n of NODES) {
      const [count, sig] = scan(`node:${n}`, ui.paintNodeIcon(n));
      expect(count).toBeGreaterThan(50);
      sigs.add(sig);
    }
    expect(sigs.size).toBe(NODES.length);
  });
  it('17 个遗物（与 RELICS 数据一一对应）', () => {
    const ids = Object.keys(RELICS);
    expect(ids.length).toBe(17);
    const sigs = new Set<string>();
    for (const id of ids) {
      const [count, sig] = scan(`relic:${id}`, ui.paintRelicIcon(id));
      expect(count).toBeGreaterThan(30);
      sigs.add(sig);
    }
    expect(sigs.size).toBe(17);
  });
  it('5 种药水（与 POTIONS 数据一一对应，瓶形各异）', () => {
    const ids = Object.keys(POTIONS);
    expect(ids.length).toBe(5);
    const sigs = new Set<string>();
    for (const id of ids) {
      const [count, sig] = scan(`potion:${id}`, ui.paintPotionIcon(id));
      expect(count).toBeGreaterThan(30);
      sigs.add(sig);
    }
    expect(sigs.size).toBe(5);
  });
});

describe('其余 UI 元素', () => {
  it('能量球 48×48', () => {
    const [count] = scan('orb', ui.paintEnergyOrb());
    expect(count).toBeGreaterThan(600);
  });
  it('主角头像 32×32', () => {
    const [count] = scan('portrait', ui.paintHeroPortrait());
    expect(count).toBe(32 * 32);
  });
  it('石质按钮 normal / pressed 两态不同', () => {
    const [c1, s1] = scan('btn', ui.paintPixelButton(64, 22));
    const [c2, s2] = scan('btn:pressed', ui.paintPixelButton(64, 22, true));
    expect(c1).toBeGreaterThan(1000);
    expect(c2).toBeGreaterThan(1000);
    expect(s1).not.toBe(s2);
  });
  it('深色面板', () => {
    const [count] = scan('panel', ui.paintPixelPanel(120, 80));
    expect(count).toBeGreaterThan(120 * 80 * 0.9);
  });
  it('战斗背景三层 + 羊皮纸', () => {
    expect(scan('bg:wall', ui.paintCombatWall())[0]).toBe(400 * 170);
    expect(scan('bg:floor', ui.paintCombatFloor())[0]).toBe(400 * 55);
    expect(scan('bg:pillars', ui.paintCombatPillars())[0]).toBeGreaterThan(3000);
    expect(scan('bg:parchment', ui.paintParchment())[0]).toBe(400 * 225);
  });
});

// ART_PNG=1 npx vitest run src/art/uiArt.test.ts
// → 全部美术资产无插值放大导出 PNG 到 .superpowers/sdd/preview/ui/，供离线目检
if (process.env.ART_PNG) {
  describe('PNG 预览导出', () => {
    it('写出全部 UI 美术 PNG', async () => {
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
        ihdr[8] = 8;
        ihdr[9] = 2;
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
      const writePng = (dir: string, name: string, p: PixelCanvas, scale: number, bg = 0x16121f): void => {
        const PAD = 4;
        const w = (p.w + PAD * 2) * scale;
        const h = (p.h + PAD * 2) * scale;
        const rgb = new Uint8Array(w * h * 3);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const c = p.getPx(Math.floor(x / scale) - PAD, Math.floor(y / scale) - PAD) ?? bg;
            const i = (y * w + x) * 3;
            rgb[i] = (c >> 16) & 0xff;
            rgb[i + 1] = (c >> 8) & 0xff;
            rgb[i + 2] = c & 0xff;
          }
        }
        fs.writeFileSync(path.join(dir, `${name}.png`), encodePng(w, h, rgb));
      };

      const dir = path.resolve(__dirname, '../../.superpowers/sdd/preview/ui');
      fs.mkdirSync(dir, { recursive: true });
      for (const id of Object.keys(CARDS)) writePng(dir, `card-${id}`, paintIllustration(id), 3);
      for (const event of EVENTS) writePng(dir, `event-${event.id}`, paintEventIllustration(event.id), 3);
      for (const r of RARITIES) for (const t of TYPES) writePng(dir, `frame-${r}-${t}`, ui.paintCardFrame(r, t), 2);
      for (const k of INTENTS) writePng(dir, `intent-${k}`, ui.paintIntentIcon(k), 6);
      for (const s of STATUSES) writePng(dir, `status-${s}`, ui.paintStatusIcon(s), 6);
      for (const n of NODES) writePng(dir, `node-${n}`, ui.paintNodeIcon(n), 6);
      for (const id of Object.keys(RELICS)) writePng(dir, `relic-${id}`, ui.paintRelicIcon(id), 6);
      for (const id of Object.keys(POTIONS)) writePng(dir, `potion-${id}`, ui.paintPotionIcon(id), 6);
      writePng(dir, 'energy-orb', ui.paintEnergyOrb(), 4);
      writePng(dir, 'hero-portrait', ui.paintHeroPortrait(), 4);
      writePng(dir, 'button-normal', ui.paintPixelButton(64, 22), 3);
      writePng(dir, 'button-pressed', ui.paintPixelButton(64, 22, true), 3);
      writePng(dir, 'panel', ui.paintPixelPanel(140, 90), 3);
      writePng(dir, 'bg-wall', ui.paintCombatWall(), 2, 0x000000);
      writePng(dir, 'bg-floor', ui.paintCombatFloor(), 2, 0x000000);
      writePng(dir, 'bg-pillars', ui.paintCombatPillars(), 2, 0x000000);
      writePng(dir, 'bg-parchment', ui.paintParchment(), 2, 0x000000);
      expect(fs.existsSync(dir)).toBe(true);
    });
  });
}


describe('角色UI资源', () => {
  it('三套头像、选角立绘和技能图标存在且不同', () => {
    for (const fn of [ui.paintCharacterPortrait, ui.paintCharacterSelectArt, ui.paintCharacterSkillIcon]) {
      const sigs = new Set<string>();
      for (const id of ['knight', 'assassin', 'mage'] as const) {
        const [count, sig] = scan(`${fn.name}:${id}`, fn(id));
        expect(count).toBeGreaterThan(20);
        sigs.add(sig);
      }
      expect(sigs.size).toBe(3);
    }
  });
});
