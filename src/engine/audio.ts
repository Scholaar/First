// WebAudio 程序化合成音效 —— 无音频文件。
// AudioContext 懒创建：首个用户手势（window pointerdown，capture 阶段，先于画布内
// 点击处理）时创建并 resume；在此之前调用 sfx() 是静默 no-op。
// 全部音效 ≤0.5s，总线 GainNode 音量 0.3。

export type SfxName =
  | 'slash' | 'heavy' | 'fire' | 'poison' | 'block' | 'power' | 'draw' | 'click'
  | 'coin' | 'heal' | 'hurt' | 'die' | 'win' | 'lose' | 'upgrade' | 'roar';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;

function unlock(): void {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

// capture: true 保证在 Pixi 画布内的按钮处理器之前解锁，首次点击即可出声
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlock, { once: true, capture: true });
}

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

// ---------- 合成积木（仅在 ctx 就绪后由配方调用） ----------

function noise(): AudioBuffer {
  const c = ctx!;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);   // 1s 白噪声
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** 攻击 5ms + 指数衰减包络，接到总线 */
function envGain(t0: number, dur: number, vol: number): GainNode {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g.connect(master!);
  return g;
}

/** 单振荡器：f1 非空则在 dur 内指数滑到 f1；when 为相对当前的延迟秒数 */
function tone(type: OscillatorType, f0: number, f1: number | null, dur: number, vol: number, when = 0): void {
  const c = ctx!;
  const t0 = c.currentTime + when;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(1, f0), t0);
  if (f1 !== null) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  o.connect(envGain(t0, dur, vol));
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** 白噪声爆发，可选双二阶滤波（f1 非空则滤波频率随时间滑动） */
function noiseHit(dur: number, vol: number, when = 0, filter?: { type: BiquadFilterType; f0: number; f1?: number }): void {
  const c = ctx!;
  const t0 = c.currentTime + when;
  const src = c.createBufferSource();
  src.buffer = noise();
  let node: AudioNode = src;
  if (filter) {
    const bi = c.createBiquadFilter();
    bi.type = filter.type;
    bi.frequency.setValueAtTime(filter.f0, t0);
    if (filter.f1 !== undefined) bi.frequency.exponentialRampToValueAtTime(Math.max(1, filter.f1), t0 + dur);
    node.connect(bi);
    node = bi;
  }
  node.connect(envGain(t0, dur, vol));
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

// ---------- 16 个配方（对应任务书配方表） ----------

const RECIPES: Record<SfxName, () => void> = {
  slash: () => tone('square', 800, 200, 0.12, 0.5),                       // 方波快速下滑 800→200
  heavy: () => {                                                          // 锯齿 200→60 + 噪声
    tone('sawtooth', 200, 60, 0.25, 0.7);
    noiseHit(0.15, 0.4, 0, { type: 'lowpass', f0: 900, f1: 200 });
  },
  fire: () => noiseHit(0.3, 0.5, 0, { type: 'lowpass', f0: 2200, f1: 350 }), // 滤波噪声 0.3s
  poison: () => {                                                         // 正弦 300Hz ±40 抖动
    const c = ctx!;
    const t0 = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(300, t0);
    const lfo = c.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(11, t0);
    const amp = c.createGain();
    amp.gain.setValueAtTime(40, t0);
    lfo.connect(amp);
    amp.connect(o.frequency);
    o.connect(envGain(t0, 0.3, 0.4));
    o.start(t0);
    lfo.start(t0);
    o.stop(t0 + 0.35);
    lfo.stop(t0 + 0.35);
  },
  block: () => {                                                          // 三角波 600Hz 短促×2
    tone('triangle', 600, null, 0.05, 0.5);
    tone('triangle', 600, null, 0.05, 0.5, 0.08);
  },
  power: () => {                                                          // 上行琶音 3 音
    [392, 494, 587].forEach((f, i) => tone('square', f, null, 0.1, 0.3, i * 0.08));
  },
  draw: () => noiseHit(0.08, 0.35, 0, { type: 'highpass', f0: 900, f1: 3000 }), // 噪声嗖 0.08s
  click: () => tone('square', 1000, null, 0.03, 0.3),                     // 方波 1000Hz 0.03s
  coin: () => {                                                           // 方波 1200→1800 双音
    tone('square', 1200, null, 0.06, 0.35);
    tone('square', 1800, null, 0.14, 0.35, 0.06);
  },
  heal: () => tone('sine', 400, 800, 0.25, 0.5),                          // 正弦上行 400→800
  hurt: () => tone('sawtooth', 150, null, 0.15, 0.6),                     // 锯齿 150Hz 0.15s
  die: () => noiseHit(0.4, 0.6, 0, { type: 'lowpass', f0: 1600, f1: 80 }),   // 下行噪声 0.4s
  win: () => {                                                            // 大调琶音 4 音 (C E G C)
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone('square', f, null, 0.12, 0.3, i * 0.09));
  },
  lose: () => {                                                           // 小调下行 3 音 (A F C)
    [440, 349.23, 261.63].forEach((f, i) => tone('triangle', f, null, 0.13, 0.4, i * 0.12));
  },
  upgrade: () => tone('sine', 660, 990, 0.2, 0.5),                        // 正弦 660→990
  roar: () => {                                                           // 低频锯齿 80Hz + 失谐 0.5s
    tone('sawtooth', 80, null, 0.5, 0.55);
    tone('sawtooth', 85, null, 0.5, 0.45);
  },
};

/** 播放合成音效；AudioContext 未就绪（首个手势前）或静音时为静默 no-op */
export function sfx(name: SfxName): void {
  if (muted || !ctx || !master) return;
  if (ctx.state === 'suspended') void ctx.resume();
  try {
    RECIPES[name]();
  } catch {
    // 音频出错不影响游戏
  }
}
