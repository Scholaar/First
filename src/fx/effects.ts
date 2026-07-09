import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { VW, VH } from '../engine/app';
import { ParticleSystem } from '../engine/particles';
import { tweenAsync, delay } from '../engine/tween';
import { shake, hitStop } from '../engine/shake';
import { sfx } from '../engine/audio';
import { PAL } from '../art/palette';
import { PixelCanvas } from '../art/pixel';

// 战斗特效层：FxLayer 挂在场景顶部（战斗单位之上），持有内部粒子系统与
// 瞬态显示对象；所有特效方法返回 Promise，视觉播完 resolve（场景层 await 串联）。
// 瞬态对象在动画结束后 destroy，无泄漏（画廊第 4 页有 children 计数器可验证）。
//
// 飘字采用 3×5 像素点阵字模逐像素绘制（PixelCanvas + 黑描边），比 Text 更贴合
// 像素画风；不在字模表内的字符（如中文）自动回退到等宽粗体 Text。
// 音效对照：slash→slash/heavy、fire→fire、poisonCloud→poison、shieldFlash→block、
// powerSurge→power、magic→upgrade、dissolve→die、healGlow→heal、coinBurst→coin、
// floatText 不发声（伤害音由调用方驱动）。

const wait = (sec: number): Promise<void> => new Promise(r => delay(sec, r));
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

// ---------------------------------------------------------------- 刀光弧线 3 帧（模块级缓存）
let slashFrames: Texture[] | null = null;

/** 32×32 像素弧线帧：外缘黄、内芯白，frame 越大半径越大、越细（收尾） */
function getSlashFrames(): Texture[] {
  if (slashFrames) return slashFrames;
  const params: Array<{ r: number; th: number; a0: number; a1: number }> = [
    { r: 11, th: 6, a0: -2.3, a1: -0.5 },
    { r: 14, th: 5, a0: -2.0, a1: 0.3 },
    { r: 17, th: 3, a0: -1.5, a1: 0.9 },
  ];
  slashFrames = params.map(({ r, th, a0, a1 }) => {
    const p = new PixelCanvas(44, 44);
    const cx = 21, cy = 24;
    for (let a = a0; a <= a1; a += 0.02) {
      for (let d = 0; d < th; d++) {
        const rr = r + d;
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        // 内圈白芯、外圈黄边；弧线两端渐细用黄色
        const edge = a - a0 < 0.25 || a1 - a < 0.25;
        p.px(x, y, d === th - 1 || edge ? PAL.yellow1 : PAL.white);
      }
    }
    return p.texture();
  });
  return slashFrames;
}

// ---------------------------------------------------------------- 3×5 像素字模（飘字用）
const GLYPHS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '!': ['010', '010', '010', '000', '010'],
};

/** 逐像素点阵字纹理（黑描边）；含未登记字符时返回 null（回退 Text） */
function pixelTextTexture(text: string, color: number): Texture | null {
  for (const ch of text) if (!GLYPHS[ch]) return null;
  const w = text.length * 4 + 1;
  const p = new PixelCanvas(w, 7);
  for (let i = 0; i < text.length; i++) {
    const g = GLYPHS[text[i]];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (g[r][c] === '1') p.px(1 + i * 4 + c, 1 + r, color);
      }
    }
  }
  p.outline(PAL.black);
  return p.texture();
}

const FLOAT_STYLE: Record<'damage' | 'block' | 'heal' | 'poison' | 'crit', { color: number; scale: number }> = {
  damage: { color: PAL.white, scale: 3 },
  crit: { color: PAL.gold3, scale: 5 },
  block: { color: PAL.blue3, scale: 3 },
  heal: { color: PAL.green3, scale: 3 },
  poison: { color: PAL.poison, scale: 3 },
};

// ---------------------------------------------------------------- FxLayer
export class FxLayer extends Container {
  private particles = new ParticleSystem();
  /** 自绘动画驱动器（返回 false 表示结束，自动移除） */
  private anims: Array<(dt: number) => boolean> = [];

  constructor(private app: Application) {
    super();
    this.eventMode = 'none';
    this.addChild(this.particles);
  }

  /** 场景 update 每帧转发（dt 秒） */
  update(dt: number): void {
    this.particles.update(dt);
    for (let i = this.anims.length - 1; i >= 0; i--) {
      if (!this.anims[i](dt)) this.anims.splice(i, 1);
    }
  }

  // -------------------------------------------------------------- 刀光
  async slash(x: number, y: number, heavy = false): Promise<void> {
    sfx(heavy ? 'heavy' : 'slash');
    const frames = getSlashFrames();
    const scale = heavy ? 7 : 5;
    const spr = new Sprite(frames[0]);
    spr.anchor.set(0.5);
    spr.scale.set(scale);
    spr.rotation = rand(-0.5, 0.1);
    spr.position.set(x, y);
    this.addChild(spr);
    this.particles.emit({
      x, y,
      count: heavy ? 26 : 14,
      colors: [PAL.white, PAL.yellow1, PAL.gold3],
      speed: [120, heavy ? 420 : 300],
      life: [0.15, 0.35],
      size: [2, heavy ? 5 : 4],
      gravity: 500,
    });
    shake(this, heavy ? 10 : 5, heavy ? 0.3 : 0.18);
    if (heavy) hitStop(this.app, 0.09);
    for (const f of frames) {
      spr.texture = f;
      await wait(0.05);
    }
    await tweenAsync(spr, { alpha: 0 }, 0.08);
    spr.destroy();
  }

  // -------------------------------------------------------------- 火焰
  async fire(x: number, y: number): Promise<void> {
    sfx('fire');
    // 橙色闪光：中心方块快速膨胀淡出
    const flash = new Sprite(Texture.WHITE);
    flash.anchor.set(0.5);
    flash.tint = PAL.orange2;
    flash.alpha = 0.9;
    flash.width = 20;
    flash.height = 20;
    flash.position.set(x, y);
    this.addChild(flash);
    void tweenAsync(flash, { width: 90, height: 90, alpha: 0 }, 0.22, { ease: 'quadOut' }).then(() => flash.destroy());
    // 火苗粒子分两波上飘
    const burst = (cnt: number, when: number): void =>
      delay(when, () =>
        this.particles.emit({
          x: x + rand(-8, 8), y,
          count: cnt,
          colors: [PAL.red2, PAL.orange1, PAL.orange2, PAL.yellow1],
          speed: [60, 190],
          life: [0.25, 0.55],
          size: [2, 5],
          gravity: -260,                                   // 负重力：火苗上飘加速
          spread: [-Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55],
        }));
    burst(22, 0);
    burst(14, 0.08);
    await wait(0.5);
  }

  // -------------------------------------------------------------- 毒云
  async poisonCloud(x: number, y: number): Promise<void> {
    sfx('poison');
    // 雾团：3 个半透明绿块扩散淡出
    for (let i = 0; i < 3; i++) {
      const fog = new Sprite(Texture.WHITE);
      fog.anchor.set(0.5);
      fog.tint = i === 0 ? PAL.green1 : PAL.poison;
      fog.alpha = 0.4;
      fog.width = 30;
      fog.height = 22;
      fog.position.set(x + rand(-18, 18), y + rand(-10, 10));
      this.addChild(fog);
      void tweenAsync(fog, { width: 110, height: 70, alpha: 0 }, rand(0.35, 0.5), { ease: 'quadOut', delay: i * 0.06 })
        .then(() => fog.destroy());
    }
    // 气泡：缓慢上飘的绿粒
    this.particles.emit({
      x, y,
      count: 20,
      colors: [PAL.poison, PAL.green2, PAL.green3],
      speed: [25, 90],
      life: [0.35, 0.6],
      size: [2, 4],
      gravity: -140,
      spread: [-Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9],
    });
    await wait(0.55);
  }

  // -------------------------------------------------------------- 魔法汇聚
  async magic(x: number, y: number): Promise<void> {
    sfx('upgrade');
    // 12 个紫色符文块沿圆环旋转并向中心汇聚
    const runes: Sprite[] = [];
    const colors = [PAL.purple1, PAL.purple2, PAL.purple3];
    for (let i = 0; i < 12; i++) {
      const s = new Sprite(Texture.WHITE);
      s.anchor.set(0.5);
      s.tint = colors[i % 3];
      const sz = 3 + (i % 3) * 2;
      s.width = sz;
      s.height = sz;
      this.addChild(s);
      runes.push(s);
    }
    const dur = 0.42;
    let t = 0;
    this.anims.push(dt => {
      t += dt;
      const k = Math.min(1, t / dur);
      const radius = 62 * (1 - k * k);                     // quadIn 收拢
      for (let i = 0; i < runes.length; i++) {
        const a = (i / runes.length) * Math.PI * 2 + t * 9; // 旋转 9 rad/s
        runes[i].position.set(x + Math.cos(a) * radius, y + Math.sin(a) * radius * 0.7);
        runes[i].alpha = 0.4 + 0.6 * k;
      }
      if (k >= 1) {
        for (const r of runes) r.destroy();
        return false;
      }
      return true;
    });
    await wait(dur);
    // 汇聚完成：中心紫色迸发
    this.particles.emit({
      x, y,
      count: 16,
      colors,
      speed: [80, 220],
      life: [0.15, 0.3],
      size: [2, 4],
    });
    await wait(0.15);
  }

  // -------------------------------------------------------------- 护盾闪光
  async shieldFlash(x: number, y: number): Promise<void> {
    sfx('block');
    const hexes: Graphics[] = [];
    for (let i = 0; i < 2; i++) {
      const g = new Graphics();
      const pts: number[] = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
        pts.push(Math.cos(a) * 34, Math.sin(a) * 34);
      }
      g.poly(pts).stroke({ width: 3, color: i === 0 ? PAL.blue3 : PAL.blue2 });
      g.position.set(x, y);
      g.scale.set(0.4);
      g.alpha = 0.95;
      this.addChild(g);
      hexes.push(g);
    }
    this.particles.emit({
      x, y,
      count: 10,
      colors: [PAL.blue2, PAL.blue3, PAL.white],
      speed: [50, 160],
      life: [0.15, 0.3],
      size: [2, 3],
    });
    const a = tweenAsync(hexes[0].scale, { x: 1.5, y: 1.5 }, 0.3, { ease: 'quadOut' });
    const b = tweenAsync(hexes[1].scale, { x: 1.1, y: 1.1 }, 0.3, { ease: 'quadOut', delay: 0.06 });
    void tweenAsync(hexes[0], { alpha: 0 }, 0.3, { ease: 'quadIn' });
    void tweenAsync(hexes[1], { alpha: 0 }, 0.26, { ease: 'quadIn', delay: 0.06 });
    await Promise.all([a, b]);
    for (const h of hexes) h.destroy();
  }

  // -------------------------------------------------------------- 能力升腾
  async powerSurge(x: number, y: number): Promise<void> {
    sfx('power');
    // 升腾光柱：金色竖条自底向上拉伸再淡出
    const pillar = new Sprite(Texture.WHITE);
    pillar.anchor.set(0.5, 1);
    pillar.tint = PAL.gold3;
    pillar.alpha = 0.85;
    pillar.width = 34;
    pillar.height = 8;
    pillar.position.set(x, y + 30);
    const core = new Sprite(Texture.WHITE);
    core.anchor.set(0.5, 1);
    core.tint = PAL.white;
    core.alpha = 0.9;
    core.width = 12;
    core.height = 6;
    core.position.set(x, y + 30);
    this.addChild(pillar, core);
    // 全屏色彩脉冲 0.15s
    const pulse = new Sprite(Texture.WHITE);
    pulse.tint = PAL.gold2;
    pulse.alpha = 0;
    pulse.width = VW;
    pulse.height = VH;
    pulse.eventMode = 'none';
    this.addChild(pulse);
    pulse.alpha = 0.28;
    void tweenAsync(pulse, { alpha: 0 }, 0.15, { ease: 'quadOut' }).then(() => pulse.destroy());
    // 金色粒子随光柱上升
    this.particles.emit({
      x, y: y + 20,
      count: 24,
      colors: [PAL.gold2, PAL.gold3, PAL.yellow1, PAL.white],
      speed: [90, 260],
      life: [0.25, 0.5],
      size: [2, 4],
      gravity: -320,
      spread: [-Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4],
    });
    await Promise.all([
      tweenAsync(pillar, { height: 220 }, 0.2, { ease: 'quadOut' }),
      tweenAsync(core, { height: 190 }, 0.22, { ease: 'quadOut' }),
    ]);
    await Promise.all([
      tweenAsync(pillar, { alpha: 0, width: 6 }, 0.22, { ease: 'quadIn' }),
      tweenAsync(core, { alpha: 0, width: 2 }, 0.2, { ease: 'quadIn' }),
    ]);
    pillar.destroy();
    core.destroy();
  }

  // -------------------------------------------------------------- 死亡溶解
  async dissolve(sprite: Sprite): Promise<void> {
    sfx('die');
    let spawned = false;
    try {
      // 纹理源是 PixelCanvas 生成的 HTMLCanvasElement：直接读像素栅格
      const res = (sprite.texture.source as { resource?: unknown }).resource;
      if (res instanceof HTMLCanvasElement) {
        const ctx = res.getContext('2d');
        if (ctx) {
          const fr = sprite.texture.frame;
          const img = ctx.getImageData(fr.x, fr.y, fr.width, fr.height).data;
          const tw = fr.width, th = fr.height;
          const stride = Math.max(1, Math.ceil(Math.max(tw, th) / 22)); // 上限 ~480 采样
          const ax = sprite.anchor.x * tw, ay = sprite.anchor.y * th;
          for (let py = 0; py < th; py += stride) {
            for (let px = 0; px < tw; px += stride) {
              const i = (py * tw + px) * 4;
              if (img[i + 3] < 128) continue;              // 透明跳过
              const color = (img[i] << 16) | (img[i + 1] << 8) | img[i + 2];
              // 纹理像素 → 精灵局部 → 世界 → FxLayer 局部
              const g = sprite.toGlobal({ x: px - ax + 0.5, y: py - ay + 0.5 });
              const l = this.toLocal(g);
              this.particles.emit({
                x: l.x, y: l.y,
                count: 1,
                colors: [color],
                speed: [15, 70],
                life: [0.4, 0.75],
                size: [2, Math.max(2, stride + 1)],
                gravity: -60,                              // 微微上飘（灵魂消散感）
                spread: [-Math.PI, 0],
              });
              spawned = true;
            }
          }
        }
      }
    } catch {
      // 读取失败走兜底
    }
    if (!spawned) {
      // 兜底：以精灵包围盒中心做通用迸散
      const g = sprite.getGlobalPosition();
      const l = this.toLocal(g);
      this.particles.emit({
        x: l.x, y: l.y - sprite.height * (1 - sprite.anchor.y) * 0.5,
        count: 60,
        colors: [PAL.gray2, PAL.gray3, PAL.white],
        speed: [30, 140],
        life: [0.4, 0.7],
        size: [2, 4],
        gravity: -60,
      });
    }
    sprite.removeFromParent();
    sprite.destroy();
    await wait(0.7);
  }

  // -------------------------------------------------------------- 飘字
  async floatText(x: number, y: number, text: string, kind: 'damage' | 'block' | 'heal' | 'poison' | 'crit'): Promise<void> {
    const st = FLOAT_STYLE[kind];
    const tex = pixelTextTexture(text, st.color);
    let obj: Sprite | Text;
    if (tex) {
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      s.scale.set(st.scale);
      obj = s;
    } else {
      // 字模外字符（中文等）：等宽粗体 Text 回退
      obj = new Text({
        text,
        style: {
          fill: st.color, fontSize: st.scale * 8, fontFamily: 'monospace', fontWeight: 'bold',
          stroke: { color: PAL.black, width: 3 },
        },
      });
      (obj as Text).anchor.set(0.5);
    }
    obj.position.set(x + rand(-6, 6), y);
    this.addChild(obj);
    // 弹跳上飘：backOut 弹起 → 缓浮 + 淡出
    const s0 = tex ? st.scale : 1;
    obj.scale.set(s0 * 0.3);
    void tweenAsync(obj.scale, { x: s0, y: s0 }, 0.16, { ease: 'backOut' });
    await tweenAsync(obj, { y: y - 42 }, 0.22, { ease: 'quadOut' });
    await tweenAsync(obj, { y: y - 66, alpha: 0 }, 0.3, { ease: 'quadIn' });
    if (tex) (obj as Sprite).destroy({ texture: true, textureSource: true }); // 每次新建的字纹理随精灵销毁
    else obj.destroy();
  }

  // -------------------------------------------------------------- 治疗
  async healGlow(x: number, y: number): Promise<void> {
    sfx('heal');
    // 绿色十字：5 像素十字纹理的瞬态精灵上飘
    const p = new PixelCanvas(5, 5);
    p.rect(2, 0, 1, 5, PAL.green3);
    p.rect(0, 2, 5, 1, PAL.green3);
    p.px(2, 2, PAL.white);
    const tex = p.texture();
    const crosses: Sprite[] = [];
    const jobs: Promise<void>[] = [];
    for (let i = 0; i < 7; i++) {
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      s.scale.set(rand(2, 3.6));
      s.position.set(x + rand(-32, 32), y + rand(-6, 18));
      this.addChild(s);
      crosses.push(s);
      jobs.push(tweenAsync(s, { y: s.y - rand(45, 80), alpha: 0 }, rand(0.35, 0.55), { ease: 'quadOut', delay: i * 0.04 }));
    }
    this.particles.emit({
      x, y,
      count: 12,
      colors: [PAL.green2, PAL.green3, PAL.white],
      speed: [30, 100],
      life: [0.3, 0.55],
      size: [2, 3],
      gravity: -120,
      spread: [-Math.PI / 2 - 0.8, -Math.PI / 2 + 0.8],
    });
    await Promise.all(jobs);
    for (const c of crosses) c.destroy();
    tex.destroy(true);
  }

  // -------------------------------------------------------------- 金币
  async coinBurst(x: number, y: number): Promise<void> {
    sfx('coin');
    this.particles.emit({
      x, y,
      count: 26,
      colors: [PAL.gold1, PAL.gold2, PAL.gold3, PAL.yellow1],
      speed: [130, 330],
      life: [0.35, 0.6],
      size: [3, 5],
      gravity: 700,                                        // 抛物线迸溅
      spread: [-Math.PI * 0.85, -Math.PI * 0.15],          // 向上扇形
    });
    await wait(0.6);
  }
}
