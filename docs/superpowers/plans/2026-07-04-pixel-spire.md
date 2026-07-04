# 像素尖塔（Pixel Spire）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个浏览器端高分辨率像素风类杀戮尖塔卡牌 Roguelike，完整单章节（15 层地图到 Boss），卡牌/角色/特效精致，`npm run dev` 即玩。

**Architecture:** `core/` 纯逻辑（战斗引擎产出事件流，可单元测试）与渲染完全解耦；`art/` 用离屏 Canvas 逐像素绘制生成纹理；`scenes/` 消费事件流播放动画与 `fx/` 特效。数据驱动：卡牌/敌人/遗物全部在 `data/` 声明。

**Tech Stack:** Vite 5 + TypeScript(strict) + PixiJS v8 (WebGL) + Vitest + WebAudio（合成音效，无音频文件）

## Global Constraints

- 逻辑分辨率 1600×900，自适应窗口缩放，保持宽高比（黑边）
- 所有纹理 nearest 采样：`TextureSource.defaultOptions.scaleMode = 'nearest'`
- 像素精灵内部低分辨率绘制，整数倍放大（角色 3x，详见各任务）
- 全部 UI 文案为简体中文
- 统一调色板 `art/palette.ts`（32 色，暗黑奇幻），画像素时只用调色板颜色
- 运行时依赖仅 `pixi.js`；开发依赖 `vite`、`typescript`、`vitest`
- `core/` 与 `data/` 目录不得 import pixi.js 或任何渲染/DOM 代码（RunState 的 localStorage 访问需做环境守卫）
- 每个任务完成即 `git commit`

## 文件结构总览

```
index.html  package.json  tsconfig.json  vite.config.ts
src/
  main.ts                 # 启动：初始化 App，注册场景，进入主菜单
  engine/
    app.ts                # Pixi Application 初始化、缩放、根容器、ticker
    scene.ts              # Scene 基类 + SceneManager（切换/参数传递）
    tween.ts              # 补间系统 tween()/delay()，缓动函数
    particles.ts          # 通用粒子发射器
    shake.ts              # 屏幕震动 + hit-stop
    audio.ts              # WebAudio 合成音效 sfx(name)，静音开关
  art/
    palette.ts            # 32 色调色板常量
    pixel.ts              # PixelCanvas：逐像素绘制工具 → PIXI.Texture
    sprites.ts            # 主角 + 10 种敌人像素画（分层、多姿态帧）
    cardArt.ts            # 42 张卡牌插画（64×48 各自独立）
    uiArt.ts              # 卡框(3稀有度)、按钮、能量球、意图/状态图标、地图节点图标、背景
  fx/
    effects.ts            # 斩击/火焰/毒雾/护盾/光柱/像素消散/飘字
    banner.ts             # Boss 出场横幅、回合横幅
  core/
    rng.ts                # 种子随机 RNG
    types.ts              # 全部共享类型 + CombatEvent 联合类型
    combat.ts             # CombatEngine 战斗状态机
    map.ts                # 地图生成 generateMap(rng)
    run.ts                # RunState 单局状态 + localStorage 存档
    *.test.ts             # Vitest 单测
  data/
    cards.ts              # 42 张卡定义 CARDS
    enemies.ts            # 10 种敌人定义 ENEMIES（含 AI/Boss 三阶段）
    relics.ts             # 15 个遗物 RELICS
    potions.ts            # 5 种药水 POTIONS
    events.ts             # 6 个事件 EVENTS
    statuses.ts           # 状态效果元数据（名称/描述/正负面）
  scenes/
    menu.ts  map.ts  combat.ts  reward.ts  shop.ts  rest.ts  event.ts  gameover.ts
```

---

### Task 1: 项目脚手架与 Pixi 启动

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/engine/app.ts`, `.gitignore`

**Interfaces:**
- Produces: `initApp(): Promise<{ app: Application; root: Container }>`（root 为 1600×900 逻辑坐标系根容器，窗口缩放自动适配）；常量 `VW=1600, VH=900`

- [ ] **Step 1: 初始化 npm 项目并安装依赖**

```bash
npm init -y
npm install pixi.js
npm install -D vite typescript vitest
```

`package.json` 的 scripts 改为：

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  }
}
```

- [ ] **Step 2: 写配置文件**

`tsconfig.json`：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "types": ["vite/client"],
    "lib": ["ES2022", "DOM", "DOM.Iterable"]
  },
  "include": ["src"]
}
```

`vite.config.ts`：

```ts
import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5173 } });
```

`.gitignore`：

```
node_modules
dist
```

`index.html`：

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>像素尖塔</title>
  <style>
    html, body { margin: 0; padding: 0; background: #0a0a12; overflow: hidden; height: 100%; }
    canvas { display: block; margin: 0 auto; image-rendering: pixelated; }
  </style>
</head>
<body>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

- [ ] **Step 3: 写 `src/engine/app.ts`**

```ts
import { Application, Container, TextureSource } from 'pixi.js';

export const VW = 1600;
export const VH = 900;

export async function initApp(): Promise<{ app: Application; root: Container }> {
  TextureSource.defaultOptions.scaleMode = 'nearest';
  const app = new Application();
  await app.init({ width: VW, height: VH, background: 0x0a0a12, antialias: false });
  document.body.appendChild(app.canvas);

  const root = new Container();
  app.stage.addChild(root);

  const resize = () => {
    const scale = Math.min(window.innerWidth / VW, window.innerHeight / VH);
    app.renderer.resize(Math.floor(VW * scale), Math.floor(VH * scale));
    root.scale.set(scale);
    app.canvas.style.marginTop = `${Math.max(0, (window.innerHeight - VH * scale) / 2)}px`;
  };
  window.addEventListener('resize', resize);
  resize();
  return { app, root };
}
```

- [ ] **Step 4: 写 `src/main.ts`（临时冒烟版）**

```ts
import { Graphics, Text } from 'pixi.js';
import { initApp, VW, VH } from './engine/app';

const { root } = await initApp();
const g = new Graphics().rect(0, 0, VW, VH).fill(0x1a1a2e);
root.addChild(g);
root.addChild(new Text({ text: '像素尖塔', style: { fill: 0xffcc66, fontSize: 48 } }));
```

- [ ] **Step 5: 验证 dev server 启动并渲染**

Run: `npm run dev`（后台），浏览器打开 `http://localhost:5173`
Expected: 深色画布 + "像素尖塔" 文字，控制台无报错。用 Playwright 截图确认。

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: Vite+TS+PixiJS 脚手架与自适应画布"
```

---

### Task 2: 种子 RNG 与核心类型

**Files:**
- Create: `src/core/rng.ts`, `src/core/types.ts`, `src/core/rng.test.ts`

**Interfaces:**
- Produces:
  - `class RNG { constructor(seed: number); next(): number; int(min, max): number; pick<T>(arr: T[]): T; shuffle<T>(arr: T[]): T[] }`（next 返回 [0,1)，int 含两端，shuffle 返回新数组）
  - `types.ts` 全部类型（下方完整代码），后续所有任务按此引用

- [ ] **Step 1: 写失败测试 `src/core/rng.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { RNG } from './rng';

describe('RNG', () => {
  it('相同种子产生相同序列', () => {
    const a = new RNG(123), b = new RNG(123);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });
  it('int 在闭区间内', () => {
    const r = new RNG(7);
    for (let i = 0; i < 200; i++) {
      const v = r.int(2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(5);
    }
  });
  it('shuffle 保留全部元素且不改原数组', () => {
    const r = new RNG(9);
    const src = [1, 2, 3, 4, 5];
    const out = r.shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run src/core/rng.test.ts`
Expected: FAIL（找不到 ./rng）

- [ ] **Step 3: 实现 `src/core/rng.ts`（mulberry32）**

```ts
export class RNG {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number { return min + Math.floor(this.next() * (max - min + 1)); }
  pick<T>(arr: T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
```

- [ ] **Step 4: 写 `src/core/types.ts`（完整，后续任务的契约）**

```ts
// ---------- 卡牌 ----------
export type CardType = 'attack' | 'skill' | 'power';
export type Rarity = 'starter' | 'common' | 'uncommon' | 'rare';
export type TargetMode = 'enemy' | 'allEnemies' | 'self';

export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  rarity: Rarity;
  cost: number;            // 升级不改费的卡填相同值
  upCost?: number;         // 升级后费用（可选）
  target: TargetMode;
  exhaust?: boolean;       // 消耗
  desc: string;            // 中文描述，{d}=伤害 {b}=格挡 {m}=其他数值占位
  // 数值表：base/upgraded 两套，效果函数从这里取数
  v: Record<string, [number, number]>;
  play: (ctx: EffectCtx) => void;
}

export interface CardInstance { uid: number; defId: string; upgraded: boolean; }

// 效果执行上下文（CombatEngine 实现并传入 play）
export interface EffectCtx {
  up: boolean;                                  // 是否已升级
  n: (key: string) => number;                   // 取数值表（自动按升级取）
  attack: (targetUid: number | 'all', dmg: number, times?: number, fx?: FxKind) => void;
  gainBlock: (amount: number) => void;
  applyStatus: (target: number | 'player' | 'all', st: StatusId, amount: number) => void;
  draw: (n: number) => void;
  gainEnergy: (n: number) => void;
  heal: (n: number) => void;
  loseHp: (n: number) => void;                  // 直接失去HP（无视格挡）
  targetUid?: number;                           // 指向性卡的目标
}

// ---------- 状态 ----------
export type StatusId = 'strength' | 'dexterity' | 'weak' | 'vulnerable' | 'poison' | 'burn' | 'regen' | 'thorns' | 'ritual';

// ---------- 战斗单位 ----------
export interface Combatant {
  hp: number;
  maxHp: number;
  block: number;
  statuses: Partial<Record<StatusId, number>>;
}

export type IntentKind = 'attack' | 'multiattack' | 'defend' | 'buff' | 'debuff' | 'summon' | 'unknown';
export interface Intent { kind: IntentKind; dmg?: number; times?: number; }

export interface EnemyState extends Combatant {
  uid: number;
  defId: string;
  intent: Intent;
  moveHistory: string[];   // AI 用：已用招式 id
  phase: number;           // Boss 阶段（普通敌人恒 0）
}

// ---------- 敌人定义 ----------
export interface EnemyMove {
  id: string;
  intent: Intent;
  act: (ctx: EnemyCtx) => void;
}
export interface EnemyDef {
  id: string;
  name: string;
  maxHp: [number, number];        // 随机区间
  kind: 'normal' | 'elite' | 'boss';
  // 返回下一招（AI）。self 含 moveHistory/phase/hp 供决策
  nextMove: (self: EnemyState, rng: RngLike) => EnemyMove;
}
export interface EnemyCtx {
  self: EnemyState;
  attackPlayer: (dmg: number, times?: number, fx?: FxKind) => void;
  gainBlock: (n: number) => void;
  applyToPlayer: (st: StatusId, n: number) => void;
  applyToSelf: (st: StatusId, n: number) => void;
  applyToAllies: (st: StatusId, n: number) => void;
  summon: (defId: string) => void;
  stealGold: (n: number) => void;
  heal: (n: number) => void;
}
export interface RngLike { next(): number; int(min: number, max: number): number; pick<T>(arr: T[]): T; shuffle<T>(arr: T[]): T[]; }

// ---------- 特效种类（事件流里携带，场景层决定播放什么） ----------
export type FxKind = 'slash' | 'heavy' | 'fire' | 'poison' | 'magic' | 'none';

// ---------- 战斗事件流 ----------
export type CombatEvent =
  | { kind: 'combatStart'; enemies: { uid: number; defId: string; hp: number; maxHp: number }[] }
  | { kind: 'turnStart'; who: 'player' | 'enemy'; turn: number }
  | { kind: 'energy'; value: number }
  | { kind: 'draw'; card: CardInstance }
  | { kind: 'shuffle' }
  | { kind: 'playCard'; card: CardInstance; targetUid?: number }
  | { kind: 'discard'; card: CardInstance }
  | { kind: 'exhaust'; card: CardInstance }
  | { kind: 'enemyMove'; uid: number; moveId: string }
  | { kind: 'damage'; target: 'player' | number; amount: number; blocked: number; hpAfter: number; fx: FxKind }
  | { kind: 'block'; target: 'player' | number; amount: number; total: number }
  | { kind: 'status'; target: 'player' | number; status: StatusId; amount: number; total: number }
  | { kind: 'heal'; target: 'player' | number; amount: number; hpAfter: number }
  | { kind: 'die'; uid: number }
  | { kind: 'summon'; uid: number; defId: string; hp: number; maxHp: number }
  | { kind: 'intent'; uid: number; intent: Intent }
  | { kind: 'goldStolen'; amount: number }
  | { kind: 'phase'; uid: number; phase: number; name: string }
  | { kind: 'win' }
  | { kind: 'lose' };

// ---------- 遗物 ----------
export interface RelicDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  // 钩子（都可选）；CombatEngine / RunState 在对应时机调用
  onCombatStart?: (ctx: EffectCtx) => void;
  onTurnStart?: (ctx: EffectCtx) => void;
  onCombatEnd?: (run: RunLike) => void;
  shopDiscount?: number;   // 0.8 = 8折
  restBonus?: boolean;     // 篝火休息额外+10HP
  goldBonus?: number;      // 战斗奖励额外金币
}

// ---------- 药水 ----------
export interface PotionDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  needsTarget: boolean;
  use: (ctx: EffectCtx) => void;
}

// ---------- 地图 ----------
export type NodeType = 'combat' | 'elite' | 'event' | 'rest' | 'shop' | 'treasure' | 'boss';
export interface MapNode { id: number; row: number; col: number; type: NodeType; next: number[]; }
export interface GameMap { nodes: MapNode[]; rows: number; }

// ---------- 事件 ----------
export interface EventChoice { text: string; result: string; apply: (run: RunLike, rng: RngLike) => void; }
export interface EventDef { id: string; name: string; desc: string; choices: EventChoice[]; }

// ---------- 单局状态（run.ts 实现类，这里是接口给 data 层用） ----------
export interface RunLike {
  hp: number; maxHp: number; gold: number;
  deck: CardInstance[]; relics: string[]; potions: string[];
  addCard(defId: string): void;
  removeCard(uid: number): void;
  addRelic(id: string): void;
  addPotion(id: string): boolean;   // 满3个返回 false
  heal(n: number): void;
  damage(n: number): void;
}
```

- [ ] **Step 5: 运行测试通过**

Run: `npx vitest run src/core/rng.test.ts`
Expected: 3 passed

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: 种子RNG与核心类型契约"
```

---

### Task 3: CombatEngine 战斗状态机（核心回合流）

**Files:**
- Create: `src/core/combat.ts`, `src/core/combat.test.ts`

**Interfaces:**
- Consumes: `RNG`（Task 2）、`types.ts` 全部、`CARDS: Record<string, CardDef>`（Task 5，本任务先用测试内注入的卡表）、`ENEMIES: Record<string, EnemyDef>`（Task 6，同上）
- Produces:

```ts
export interface CombatPlayerInit { hp: number; maxHp: number; deck: CardInstance[]; relics: string[]; potions: string[]; gold: number; }
export class CombatEngine {
  constructor(player: CombatPlayerInit, enemyIds: string[], rng: RNG,
              cards: Record<string, CardDef>, enemies: Record<string, EnemyDef>, relics: Record<string, RelicDef>);
  readonly player: Combatant & { energy: number; maxEnergy: number };
  readonly enemies: EnemyState[];           // 存活+死亡都在，死亡 hp<=0
  hand: CardInstance[]; drawPile: CardInstance[]; discardPile: CardInstance[]; exhaustPile: CardInstance[];
  turn: number;
  goldStolen: number;
  over: 'win' | 'lose' | null;
  start(): void;                            // 发 combatStart/turnStart/draw 等事件
  canPlay(uid: number): boolean;
  playCard(uid: number, targetUid?: number): boolean;
  usePotion(index: number, targetUid?: number): boolean;  // index 指向 player potions
  potions: string[];                        // 战斗内药水列表（用掉即移除）
  endTurn(): void;                          // 弃手牌→敌人行动→新回合抽牌
  drain(): CombatEvent[];                   // 取出并清空事件队列
}
```

**关键规则（实现依据）：**
- 回合开始：格挡清零（我方在自己回合开始清，敌方在它行动前清）、能量回满 3、抽 5 张；抽牌堆空则洗弃牌堆（发 `shuffle` 事件）
- 攻击伤害 = (基础 + 力量) × (目标易伤 ? 1.5 : 1) × (攻击者虚弱 ? 0.75 : 1)，向下取整，最低 0；先扣格挡再扣 HP
- 获得格挡 = 基础 + 敏捷
- 回合结束时：中毒（先扣 HP=层数再减 1 层，无视格挡）、灼烧（扣 HP=层数，不减，战斗结束消失）、再生（回 HP=层数再减 1 层）、虚弱/易伤减 1 层；力量/敏捷/荆棘/仪式不衰减
- 仪式（ritual）：该单位回合结束时获得等量力量（狂信徒用）
- 荆棘（thorns）：被攻击时反弹等量伤害给攻击者
- 敌人死亡（hp≤0）发 `die`；全部敌人死亡 → `win`；玩家 HP≤0 → `lose`
- 能力牌（power）打出后不进弃牌堆（直接移除）；`exhaust` 卡进消耗堆
- 出牌合法性：能量足够、卡在手牌、指向性卡必须给目标且目标存活

- [ ] **Step 1: 写失败测试 `src/core/combat.test.ts`（含测试专用迷你卡表/敌表）**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { CombatEngine, CombatPlayerInit } from './combat';
import { RNG } from './rng';
import type { CardDef, EnemyDef, CardInstance, RelicDef } from './types';

const TCARDS: Record<string, CardDef> = {
  strike: {
    id: 'strike', name: '打击', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [6, 9] },
    play: c => c.attack(c.targetUid!, c.n('d'), 1, 'slash'),
  },
  defend: {
    id: 'defend', name: '防御', type: 'skill', rarity: 'starter', cost: 1, target: 'self',
    desc: '获得{b}点格挡。', v: { b: [5, 8] },
    play: c => c.gainBlock(c.n('b')),
  },
  bash: {
    id: 'bash', name: '重斩', type: 'attack', rarity: 'starter', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层易伤。', v: { d: [8, 10], m: [2, 3] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'heavy'); c.applyStatus(c.targetUid!, 'vulnerable', c.n('m')); },
  },
  poisonCard: {
    id: 'poisonCard', name: '淬毒', type: 'skill', rarity: 'common', cost: 0, target: 'enemy',
    desc: '施加{m}层中毒。', v: { m: [4, 6] },
    play: c => c.applyStatus(c.targetUid!, 'poison', c.n('m')),
  },
};

const TENEMIES: Record<string, EnemyDef> = {
  dummy: {
    id: 'dummy', name: '木桩', maxHp: [50, 50], kind: 'normal',
    nextMove: () => ({ id: 'hit', intent: { kind: 'attack', dmg: 10 }, act: c => c.attackPlayer(10, 1, 'slash') }),
  },
  weakling: {
    id: 'weakling', name: '弱鸡', maxHp: [5, 5], kind: 'normal',
    nextMove: () => ({ id: 'hit', intent: { kind: 'attack', dmg: 3 }, act: c => c.attackPlayer(3, 1, 'slash') }),
  },
};
const TRELICS: Record<string, RelicDef> = {};

function deck(ids: string[]): CardInstance[] {
  return ids.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
}
function player(deckIds: string[]): CombatPlayerInit {
  return { hp: 80, maxHp: 80, deck: deck(deckIds), relics: [], potions: [], gold: 100 };
}
function engine(deckIds: string[], enemyIds = ['dummy'], seed = 42) {
  const e = new CombatEngine(player(deckIds), enemyIds, new RNG(seed), TCARDS, TENEMIES, TRELICS);
  e.start();
  return e;
}

describe('回合流', () => {
  it('开局抽5张、3能量、敌人有意图', () => {
    const e = engine(['strike','strike','strike','strike','strike','defend','defend','defend']);
    expect(e.hand.length).toBe(5);
    expect(e.player.energy).toBe(3);
    expect(e.drawPile.length).toBe(3);
    expect(e.enemies[0].intent.kind).toBe('attack');
  });
  it('抽牌堆耗尽时洗回弃牌堆', () => {
    const e = engine(['strike','strike','strike','strike','strike','defend']);
    e.endTurn(); // 弃5张，抽牌堆只剩1 → 洗牌
    expect(e.hand.length).toBe(5);
    expect(e.drawPile.length + e.discardPile.length).toBe(1);
    expect(e.drain().some(ev => ev.kind === 'shuffle')).toBe(true);
  });
});

describe('出牌与伤害', () => {
  it('打击造成6点伤害并消耗1能量', () => {
    const e = engine(['strike','strike','strike','strike','strike']);
    const uid = e.hand[0].uid;
    expect(e.playCard(uid, e.enemies[0].uid)).toBe(true);
    expect(e.enemies[0].hp).toBe(44);
    expect(e.player.energy).toBe(2);
    expect(e.hand.length).toBe(4);
    expect(e.discardPile.length).toBe(1);
  });
  it('能量不足不能出牌', () => {
    const e = engine(['bash','bash','bash','bash','bash']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid); // 2费
    expect(e.player.energy).toBe(1);
    expect(e.canPlay(e.hand[0].uid)).toBe(false);
    expect(e.playCard(e.hand[0].uid, e.enemies[0].uid)).toBe(false);
  });
  it('易伤×1.5：重斩后打击造成9点', () => {
    const e = engine(['bash','strike','strike','strike','strike']);
    const bash = e.hand.find(c => c.defId === 'bash')!;
    e.playCard(bash.uid, e.enemies[0].uid);          // 8 伤 + 2易伤
    const strike = e.hand.find(c => c.defId === 'strike')!;
    e.playCard(strike.uid, e.enemies[0].uid);        // 6×1.5=9
    expect(e.enemies[0].hp).toBe(50 - 8 - 9);
  });
  it('格挡吸收敌人攻击', () => {
    const e = engine(['defend','defend','defend','defend','defend']);
    e.playCard(e.hand[0].uid);                        // +5 格挡
    e.endTurn();                                      // 敌人打10 → 扣5格挡5HP
    expect(e.player.hp).toBe(75);
    expect(e.player.block).toBe(0);                   // 新回合清格挡
  });
});

describe('状态效果', () => {
  it('中毒：回合结束扣HP并衰减', () => {
    const e = engine(['poisonCard','strike','strike','strike','strike']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid);      // 4层毒
    e.endTurn();                                      // 敌人回合结束：-4HP，毒→3
    expect(e.enemies[0].hp).toBe(46);
    expect(e.enemies[0].statuses.poison).toBe(3);
  });
  it('虚弱使玩家攻击×0.75', () => {
    const e = engine(['strike','strike','strike','strike','strike']);
    e.player.statuses.weak = 1;
    e.playCard(e.hand[0].uid, e.enemies[0].uid);      // floor(6×0.75)=4
    expect(e.enemies[0].hp).toBe(46);
  });
});

describe('胜负', () => {
  it('敌人全灭→win，产出 die 与 win 事件', () => {
    const e = engine(['strike','strike','strike','strike','strike'], ['weakling']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid);
    expect(e.over).toBe('win');
    const evs = e.drain();
    expect(evs.some(v => v.kind === 'die')).toBe(true);
    expect(evs.some(v => v.kind === 'win')).toBe(true);
  });
  it('玩家HP归零→lose', () => {
    const e = engine(['defend','defend','defend','defend','defend']);
    e.player.hp = 5;
    e.endTurn();  // 挨10
    expect(e.over).toBe('lose');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run src/core/combat.test.ts`
Expected: FAIL（combat.ts 不存在）

- [ ] **Step 3: 实现 `src/core/combat.ts`**

实现要点（完整实现以测试为准）：

```ts
import type { CardDef, CardInstance, Combatant, CombatEvent, EnemyDef, EnemyState, EffectCtx, EnemyCtx, FxKind, RelicDef, StatusId } from './types';
import type { RNG } from './rng';

export interface CombatPlayerInit { hp: number; maxHp: number; deck: CardInstance[]; relics: string[]; potions: string[]; gold: number; }

export class CombatEngine {
  player: Combatant & { energy: number; maxEnergy: number };
  enemies: EnemyState[] = [];
  hand: CardInstance[] = []; drawPile: CardInstance[] = []; discardPile: CardInstance[] = []; exhaustPile: CardInstance[] = [];
  potions: string[];
  turn = 0; goldStolen = 0; over: 'win' | 'lose' | null = null;
  private events: CombatEvent[] = [];
  private uidNext = 1000;

  constructor(private init: CombatPlayerInit, enemyIds: string[], private rng: RNG,
              private cards: Record<string, CardDef>, private enemyDefs: Record<string, EnemyDef>,
              private relicDefs: Record<string, RelicDef>) {
    this.player = { hp: init.hp, maxHp: init.maxHp, block: 0, statuses: {}, energy: 3, maxEnergy: 3 };
    this.potions = [...init.potions];
    for (const id of enemyIds) this.spawn(id);
    this.drawPile = rng.shuffle(init.deck);
  }
  // ……(实现 start/playCard/endTurn/usePotion/damage 计算/状态结算/事件发射，
  //     行为契约完全以 Step 1 测试 + 上方"关键规则"为准)
  drain(): CombatEvent[] { const e = this.events; this.events = []; return e; }
}
```

实现中必须包含的私有方法（供测试与后续任务依赖的行为）：
- `spawn(defId)`：创建 EnemyState（uid 自增、HP 在 maxHp 区间随机、phase=0），发 `summon`（战斗开始时的除外，由 `combatStart` 事件携带初始敌人）
- `makeCtx(targetUid?): EffectCtx`：实现 attack/gainBlock/applyStatus/draw/gainEnergy/heal/loseHp，全部发对应事件
- `dealDamage(source, target, base, fx)`：按公式计算，处理格挡、荆棘反弹、死亡检测
- `enemyTurn()`：每个存活敌人：清格挡→执行 `intent` 对应 move 的 `act`→回合末状态结算→掷下一个 `intent`（发 `intent` 事件）
- `endOfTurnStatuses(who)`：毒/灼烧/再生/虚弱易伤衰减/仪式
- 遗物钩子：`onCombatStart`、`onTurnStart` 在相应时机对每个已持有遗物调用

- [ ] **Step 4: 运行测试通过**

Run: `npx vitest run src/core/combat.test.ts`
Expected: 全部 passed

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: CombatEngine 战斗状态机与事件流"
```

---

### Task 4: 卡牌数据（42 张）

**Files:**
- Create: `src/data/cards.ts`, `src/data/statuses.ts`, `src/data/cards.test.ts`
- Modify: `src/core/types.ts`（扩展 StatusId 与 EffectCtx，见下）

**Interfaces:**
- Consumes: `CardDef`, `EffectCtx`（Task 2）、`CombatEngine`（Task 3，行为测试用）
- Produces:
  - `export const CARDS: Record<string, CardDef>`
  - `export const STARTER_DECK: string[]`（5 打击 4 防御 1 重斩）
  - `export function cardPool(rng: RngLike, count: number): string[]`（60% common / 30% uncommon / 10% rare，不重复）
  - `src/data/statuses.ts`: `export const STATUS_META: Record<StatusId, { name: string; desc: string; bad: boolean }>`
- types.ts 变更（本任务落实，Task 3 的 combat.ts 同步支持）:
  - `StatusId` 追加 `'metallicize' | 'barricade'`（金属化=回合末+格挡；街垒=回合开始不清格挡）
  - `EffectCtx` 追加：`blockValue(): number`、`exhaustRandomHand(n: number): void`、`exhaustCard(uid: number): void`、`exhaustNonAttacks(): number`（返回消耗张数，secondWind 用）、`upgradeRandomHand(): void`、`doubleStatus(st: StatusId): void`；`attack(...)` 返回值改为 `number`（实际总伤害，reaper 治疗用）

**完整卡表（v 数值 = [基础, 升级]）：**

| id | 名称 | 类型 | 稀有度 | 费用 | 目标 | 效果 |
|---|---|---|---|---|---|---|
| strike | 打击 | attack | starter | 1 | enemy | 伤害 d[6,9] |
| defend | 防御 | skill | starter | 1 | self | 格挡 b[5,8] |
| bash | 重斩 | attack | starter | 2 | enemy | 伤害 d[8,10] + 易伤 m[2,3]，fx:'heavy' |
| cleave | 横扫 | attack | common | 1 | allEnemies | 全体伤害 d[8,11] |
| quickSlash | 迅斩 | attack | common | 1 | enemy | 伤害 d[8,12]，抽 1 张 |
| twinStrike | 双重打击 | attack | common | 1 | enemy | 伤害 d[5,7] ×2 |
| ironWave | 铁波 | attack | common | 1 | enemy | 伤害 d[5,7] + 格挡 b[5,7] |
| pommelStrike | 剑柄打击 | attack | common | 1 | enemy | 伤害 d[9,10]，抽 m[1,2] 张 |
| shrugItOff | 耸肩 | skill | common | 1 | self | 格挡 b[8,11]，抽 1 张 |
| poisonStab | 淬毒之刃 | attack | common | 1 | enemy | 伤害 d[6,8] + 中毒 m[3,4]，fx:'poison' |
| flameSlash | 烈焰斩 | attack | common | 2 | enemy | 伤害 d[12,16]，fx:'fire' |
| trueGrit | 坚毅 | skill | common | 1 | self | 格挡 b[7,9]，随机消耗 1 张手牌（升级后不消耗）|
| clothesline | 晾衣绳 | attack | common | 2 | enemy | 伤害 d[12,14] + 虚弱 m[2,3] |
| armaments | 武装 | skill | common | 1 | self | 格挡 b[5,5]，随机升级手牌 1 张未升级卡（战斗内）|
| bloodletting | 放血 | skill | common | 0 | self | 失去 HP m2[3,2]，获得 2 能量 |
| bodySlam | 全身撞击 | attack | common | 1(up 0) | enemy | 伤害 = 当前格挡值 |
| uppercut | 上勾拳 | attack | uncommon | 2 | enemy | 伤害 d[13,13] + 虚弱 m[1,2] + 易伤 m2[1,2] |
| whirlwind | 旋风斩 | attack | uncommon | 2 | allEnemies | 全体伤害 d[6,8] ×2 |
| shockwave | 震荡波 | skill | uncommon | 2 | allEnemies | 全体虚弱 m[3,5] + 易伤 m[3,5]，消耗 |
| ghostArmor | 幽魂护甲 | skill | uncommon | 1 | self | 格挡 b[10,13] |
| burningPact | 燃烧契约 | skill | uncommon | 1 | self | 随机消耗 1 张手牌，抽 m[2,3] 张 |
| feed | 吞噬 | attack | uncommon | 1 | enemy | 伤害 d[10,12]，击杀则治疗 3，消耗 |
| infernoBlade | 地狱之刃 | attack | uncommon | 2 | enemy | 伤害 d[14,18] + 灼烧 m[3,4]，fx:'fire' |
| venomMist | 毒雾 | skill | uncommon | 1 | allEnemies | 全体中毒 m[4,6]，fx:'poison' |
| secondWind | 回气 | skill | uncommon | 1 | self | 消耗全部非攻击手牌，每张 +b[5,7] 格挡 |
| battleTrance | 战斗专注 | skill | uncommon | 0 | self | 抽 m[3,4] 张 |
| flexMuscle | 蓄力 | skill | uncommon | 0 | self | 力量 +m[2,3] |
| entrench | 壁垒 | skill | uncommon | 2(up 1) | self | 格挡翻倍 |
| ritualDagger | 仪式匕首 | attack | uncommon | 1 | enemy | 伤害 d[15,20]，消耗 |
| heavyBlade | 巨刃 | attack | uncommon | 2 | enemy | 伤害 d[14,14]，力量额外加成 ×m[2,4]（总伤=d+力量×m，m为额外倍率）|
| inflame | 燃心 | power | uncommon | 1 | self | 力量 +m[2,3] |
| metallicize | 金属化 | power | uncommon | 1 | self | 金属化 +m[3,4] |
| regenPower | 再生术 | power | uncommon | 1 | self | 再生 +m[3,4] |
| thornsPower | 荆棘 | power | uncommon | 1 | self | 荆棘 +m[3,5] |
| demonForm | 恶魔形态 | power | rare | 3 | self | 恶魔形态 +m[2,3]（每回合开始力量+层数；StatusId 再追加 'demonForm'）|
| barricade | 街垒 | power | rare | 3(up 2) | self | 街垒（格挡不清除）|
| offering | 献祭 | skill | rare | 0 | self | 失去 6 HP，+2 能量，抽 m[3,5] 张，消耗 |
| bludgeon | 重锤 | attack | rare | 3 | enemy | 伤害 d[32,42]，fx:'heavy' |
| impervious | 固若金汤 | skill | rare | 2 | self | 格挡 b[30,40]，消耗 |
| reaper | 收割 | attack | rare | 2 | allEnemies | 全体伤害 d[4,5]，治疗=实际总伤害，消耗 |
| limitBreak | 极限突破 | skill | rare | 1 | self | 力量翻倍，消耗（升级后不消耗）|
| fireBreathing | 火焰吐息 | attack | rare | 1 | allEnemies | 全体伤害 d[10,14] + 灼烧 m[2,3]，fx:'fire' |

**样例定义（其余 42 张按同一模式逐张实现，数值严格按上表）：**

```ts
import type { CardDef, RngLike } from '../core/types';

export const CARDS: Record<string, CardDef> = {
  cleave: {
    id: 'cleave', name: '横扫', type: 'attack', rarity: 'common', cost: 1, target: 'allEnemies',
    desc: '对所有敌人造成{d}点伤害。', v: { d: [8, 11] },
    play: c => { c.attack('all', c.n('d'), 1, 'slash'); },
  },
  entrench: {
    id: 'entrench', name: '壁垒', type: 'skill', rarity: 'uncommon', cost: 2, upCost: 1, target: 'self',
    desc: '格挡值翻倍。', v: {},
    play: c => c.gainBlock(c.blockValue()),
  },
  reaper: {
    id: 'reaper', name: '收割', type: 'attack', rarity: 'rare', cost: 2, target: 'allEnemies', exhaust: true,
    desc: '对所有敌人造成{d}点伤害，回复等量生命。', v: { d: [4, 5] },
    play: c => c.heal(c.attack('all', c.n('d'), 1, 'magic')),
  },
};
```

- [ ] **Step 1: 写失败测试 `src/data/cards.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { CARDS, STARTER_DECK } from './cards';
import { STATUS_META } from './statuses';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import type { EnemyDef } from '../core/types';

describe('卡牌数据完整性', () => {
  it('共42张卡且 id 与 key 一致', () => {
    expect(Object.keys(CARDS).length).toBe(42);
    for (const [k, c] of Object.entries(CARDS)) expect(c.id).toBe(k);
  });
  it('初始卡组10张且都存在', () => {
    expect(STARTER_DECK.length).toBe(10);
    for (const id of STARTER_DECK) expect(CARDS[id]).toBeDefined();
  });
  it('稀有卡不少于5张', () => {
    expect(Object.values(CARDS).filter(c => c.rarity === 'rare').length).toBeGreaterThanOrEqual(5);
  });
  it('状态元数据齐全', () => {
    for (const key of ['strength','dexterity','weak','vulnerable','poison','burn','regen','thorns','ritual','metallicize','barricade','demonForm'] as const)
      expect(STATUS_META[key].name.length).toBeGreaterThan(0);
  });
});

const DUMMY: Record<string, EnemyDef> = {
  dummy: { id: 'dummy', name: '木桩', maxHp: [100, 100], kind: 'normal',
    nextMove: () => ({ id: 'wait', intent: { kind: 'unknown' }, act: () => {} }) },
};
function eng(ids: string[]) {
  const deck = ids.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
  const e = new CombatEngine({ hp: 80, maxHp: 80, deck, relics: [], potions: [], gold: 0 }, ['dummy'], new RNG(1), CARDS, DUMMY, {});
  e.start(); return e;
}
describe('关键卡行为', () => {
  it('旋风斩全体两段：6×2', () => {
    const e = eng(['whirlwind','strike','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId==='whirlwind')!.uid);
    expect(e.enemies[0].hp).toBe(88);
  });
  it('壁垒使格挡翻倍', () => {
    const e = eng(['defend','entrench','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId==='defend')!.uid);
    e.playCard(e.hand.find(c => c.defId==='entrench')!.uid);
    expect(e.player.block).toBe(10);
  });
  it('献祭：扣6HP得2能量抽卡且消耗', () => {
    const e = eng(['offering','strike','strike','strike','strike','defend','defend','defend']);
    e.playCard(e.hand.find(c => c.defId==='offering')!.uid);
    expect(e.player.hp).toBe(74);
    expect(e.player.energy).toBe(5);
    expect(e.hand.length).toBe(7);
    expect(e.exhaustPile.length).toBe(1);
  });
  it('能力牌打出后不进弃牌堆', () => {
    const e = eng(['inflame','strike','strike','strike','strike']);
    e.playCard(e.hand.find(c => c.defId==='inflame')!.uid);
    expect(e.discardPile.length).toBe(0);
    expect(e.player.statuses.strength).toBe(2);
  });
  it('收割治疗实际伤害', () => {
    const e = eng(['reaper','strike','strike','strike','strike']);
    e.player.hp = 50;
    e.playCard(e.hand.find(c => c.defId==='reaper')!.uid);
    expect(e.player.hp).toBe(54);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run src/data/cards.test.ts`
Expected: FAIL（cards.ts 不存在）

- [ ] **Step 3: 实现 `src/data/cards.ts` + `src/data/statuses.ts` + types.ts/combat.ts 扩展**

- 42 张卡严格按表实现；`STATUS_META` 全部中文名+描述（如 `strength: { name: '力量', desc: '攻击伤害提高等同层数。', bad: false }`）
- combat.ts 补充：`metallicize`（回合末+格挡）、`barricade`（不清格挡）、`demonForm`（回合开始+力量）、attack 返回总伤害

- [ ] **Step 4: 运行全部测试通过**

Run: `npx vitest run`
Expected: rng/combat/cards 全部 passed（combat.test.ts 不得回归）

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: 42张卡牌数据与状态元数据"
```

---

### Task 5: 敌人数据（10 种，含 Boss 三阶段）

**Files:**
- Create: `src/data/enemies.ts`, `src/data/enemies.test.ts`

**Interfaces:**
- Consumes: `EnemyDef`, `EnemyCtx`, `EnemyState`（Task 2）、`CombatEngine`（Task 3）
- Produces:
  - `export const ENEMIES: Record<string, EnemyDef>`
  - `export function encounterPool(kind: 'normal' | 'elite', rng: RngLike): string[]`（返回一场遭遇的敌人 id 数组）
  - `export const BOSS_ID = 'abyssLord'`

**完整敌表：**

| id | 名称 | HP | 类型 | AI 行为 |
|---|---|---|---|---|
| slime | 腐液史莱姆 | 28-32 | normal | 循环：撞击(攻8) → 撞击(攻8) → 酸液(攻5+虚弱1)；HP≤50%且未分裂过 → 分裂（召唤 1 个 slimeSmall，自身不再分裂）|
| slimeSmall | 小史莱姆 | 10-12 | normal | 循环：撞击(攻4) |
| bandit | 地穴盗贼 | 30-34 | normal | 第1回合必偷金币(偷15金+攻6)；之后 60% 刺击(攻9) / 40% 挥砍(攻6×2) |
| cultist | 暗誓狂信徒 | 44-50 | normal | 第1回合：仪式(获得 ritual 3)；之后一直 暗击(攻6，随力量成长) |
| mushroom | 孢子蘑菇怪 | 34-38 | normal | 循环：孢子云(中毒4) → 撕咬(攻7) → 撕咬(攻7) |
| skeleton | 白骨卫兵 | 38-42 | normal | 循环：举盾(格挡8) → 骨刃(攻10) → 骨刃(攻10) |
| bats | 嗜血蝠群 | 26-30 | normal | 70% 群袭(攻3×3) / 30% 尖啸(虚弱2) |
| stoneGuard | 石像守卫 | 72-80 | elite | 开局获得 荆棘3；循环：碾压(攻14) → 石肤(格挡15) → 碾压(攻14) → 践踏(攻9+易伤2) |
| bloodMage | 血法师 | 64-70 | elite | 循环：血祭(攻8，自疗8) → 灼命(攻6+灼烧3) → 蓄血(力量+2) |
| abyssLord | 深渊主宰 | 160-160 | boss | 三阶段（见下） |

**Boss「深渊主宰」三阶段（phase 由 combat.ts 在其 HP 变化后调用 nextMove 前更新：HP>66% 阶段0；33%<HP≤66% 阶段1；HP≤33% 阶段2。阶段切换时 combat.ts 发 `phase` 事件，name 分别为 '深渊苏醒' / '深渊震怒' / '深渊狂暴'）：**
- 阶段 0（召唤期）：循环 触手拍击(攻9) → 召唤爪牙(召唤 slimeSmall，场上爪牙<2 时；否则改为 暗影凝聚(格挡12)) → 触手拍击(攻9)
- 阶段 1（蓄力期）：循环 蓄力(格挡10+力量2，intent kind:'buff') → 毁灭重击(攻24, fx:'heavy') → 触手横扫(攻7×2)
- 阶段 2（狂暴期）：进入时立即（nextMove 首次返回）狂暴咆哮(力量+4，intent kind:'buff')；之后循环 灭世连击(攻10×3) → 深渊之握(攻12+虚弱2)

**普通遭遇池 `encounterPool('normal')`（随机取一组）：** `[slime]`、`[cultist]`、`[bandit, bats]`、`[mushroom, slimeSmall]`、`[skeleton]`、`[bats, bats]`、`[bandit]`、`[mushroom]`
**精英遭遇池 `encounterPool('elite')`：** `[stoneGuard]`、`[bloodMage]`

**样例定义：**

```ts
import type { EnemyDef } from '../core/types';

export const ENEMIES: Record<string, EnemyDef> = {
  cultist: {
    id: 'cultist', name: '暗誓狂信徒', maxHp: [44, 50], kind: 'normal',
    nextMove: (self) => {
      if (self.moveHistory.length === 0) return {
        id: 'ritual', intent: { kind: 'buff' },
        act: c => c.applyToSelf('ritual', 3),
      };
      return { id: 'darkStrike', intent: { kind: 'attack', dmg: 6 }, act: c => c.attackPlayer(6, 1, 'magic') };
    },
  },
  // ……其余按敌表逐个实现
};
```

注意：intent 的 dmg 字段填**基础值**，场景层显示时由 combat.ts 提供的换算函数（`previewIntentDamage(enemy): number`，考虑其力量/虚弱与玩家易伤）计算实际预览值——本任务在 combat.ts 增加该公开方法。

- [ ] **Step 1: 写失败测试 `src/data/enemies.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { ENEMIES, encounterPool, BOSS_ID } from './enemies';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import { CARDS, STARTER_DECK } from './cards';

function eng(enemyIds: string[], seed = 3) {
  const deck = STARTER_DECK.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
  const e = new CombatEngine({ hp: 80, maxHp: 80, deck, relics: [], potions: [], gold: 100 }, enemyIds, new RNG(seed), CARDS, ENEMIES, {});
  e.start(); return e;
}

describe('敌人数据', () => {
  it('共10种且 id 一致', () => {
    expect(Object.keys(ENEMIES).length).toBe(10);
    for (const [k, d] of Object.entries(ENEMIES)) expect(d.id).toBe(k);
  });
  it('遭遇池的敌人都存在', () => {
    const r = new RNG(5);
    for (let i = 0; i < 20; i++) for (const id of encounterPool('normal', r)) expect(ENEMIES[id]).toBeDefined();
  });
  it('狂信徒第一回合上仪式，之后每回合力量成长', () => {
    const e = eng(['cultist']);
    e.endTurn();  // 敌人执行 ritual，回合末 ritual 转化力量
    expect(e.enemies[0].statuses.ritual).toBe(3);
    expect(e.enemies[0].statuses.strength).toBe(3);
  });
  it('盗贼偷金币产生 goldStolen 事件', () => {
    const e = eng(['bandit']);
    e.endTurn();
    expect(e.goldStolen).toBe(15);
    expect(e.drain().some(ev => ev.kind === 'goldStolen')).toBe(true);
  });
  it('Boss 阶段随 HP 切换并发 phase 事件', () => {
    const e = eng([BOSS_ID]);
    e.enemies[0].hp = 100;   // 100/160=62.5% → 阶段1
    e.endTurn();
    expect(e.enemies[0].phase).toBe(1);
    expect(e.drain().some(ev => ev.kind === 'phase')).toBe(true);
  });
  it('史莱姆低血分裂召唤', () => {
    const e = eng(['slime']);
    e.enemies[0].hp = 10;
    e.endTurn();
    expect(e.enemies.filter(x => x.hp > 0).length).toBe(2);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run src/data/enemies.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现 `src/data/enemies.ts`，并在 combat.ts 增加 Boss 阶段检测与 `previewIntentDamage`**

- [ ] **Step 4: 运行全部测试通过**

Run: `npx vitest run`
Expected: 全部 passed

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: 10种敌人AI与Boss三阶段"
```

---

### Task 6: 遗物、药水、事件数据

**Files:**
- Create: `src/data/relics.ts`, `src/data/potions.ts`, `src/data/events.ts`, `src/data/relics.test.ts`

**Interfaces:**
- Consumes: `RelicDef`, `PotionDef`, `EventDef`, `RunLike`（Task 2）
- Produces: `export const RELICS: Record<string, RelicDef>`、`export const POTIONS: Record<string, PotionDef>`、`export const EVENTS: EventDef[]`、`export const STARTER_RELIC = 'ashenEmblem'`

**遗物表（15 个）：**

| id | 名称 | 效果 | 价格 |
|---|---|---|---|
| ashenEmblem | 灰烬纹章 | 初始遗物：每场战斗第 1 回合获得 1 能量（onCombatStart: gainEnergy(1)... 改为 onTurnStart 首回合判定；实现为 onCombatStart 设置玩家 energy+1）| - |
| bloodVial | 血瓶 | 每场战斗开始回复 2 HP | 90 |
| ironScale | 铁鳞片 | 每回合开始获得 3 格挡 | 100 |
| whetstone | 磨刀石 | 战斗开始获得 1 力量 | 110 |
| luckyCoin | 幸运金币 | 战斗奖励金币 +25%（goldBonus: 0.25）| 85 |
| merchantSeal | 商人印记 | 商店价格 8 折（shopDiscount: 0.8）| 80 |
| campfireKit | 行军毯 | 篝火休息额外 +10 HP（restBonus: true）| 90 |
| poisonRing | 蛇毒指环 | 每场战斗第一张攻击牌附加中毒 3（onCombatStart 设 flag，combat.ts 检查）| 120 |
| thornAmulet | 荆棘护符 | 战斗开始获得 2 荆棘 | 100 |
| energyCore | 能量核心 | 每回合能量上限 +1（maxEnergy 4；onCombatStart 修改）| 220 |
| healingCharm | 治疗吊坠 | 每场战斗胜利后回复 5 HP（onCombatEnd: heal 5）| 110 |
| swiftBoots | 疾行之靴 | 每场战斗第 1 回合额外抽 2 张牌 | 120 |
| titanGrip | 泰坦之握 | 力量类状态获得时 +1（combat.ts applyStatus 钩子：strength 增益额外+1，仅玩家）| 150 |
| phoenixFeather | 凤凰羽 | 本局第一次死亡时以 30% HP 复活（消耗品式，RunState 结算）| 200 |
| goldenIdol | 黄金神像 | 立即获得 100 金币（拾取时触发，onPickup 钩子：RelicDef 增加 `onPickup?: (run: RunLike) => void`）| 130 |

**药水表（5 个）：** firePotion 火焰瓶（对单体 20 伤害, needsTarget, 价 50）、blockPotion 格挡药水（+12 格挡, 价 45）、strengthPotion 力量药水（+2 力量, 价 55）、drawPotion 抽牌药水（抽 3 张, 价 45）、healPotion 治疗药水（回 20% maxHp, 价 60，战斗内外皆可用——战斗外使用由场景层直接调 run.heal，POTIONS 定义 `usableOutside: true` 字段，PotionDef 增加该可选字段）

**事件表（6 个，全部中文文案）：**

| id | 名称 | 选项 |
|---|---|---|
| gamble | 地穴赌徒 | ①赌 30 金币：50% 翻倍 / 50% 全失；②离开 |
| cursedAltar | 诅咒祭坛 | ①献祭 7 HP → 随机获得 1 张稀有卡；②祈祷：回复 10 HP；③离开 |
| spring | 治愈之泉 | ①饮用：回满 30% maxHp；②investigate：50% 获得随机药水 / 50% 失去 5 HP |
| forge | 废弃铁匠铺 | ①升级 1 张卡（进入升级选卡界面，result 特殊标记 'upgrade'）；②搜刮：获得 40-60 金币 |
| ghost | 迷途亡魂 | ①倾听：maxHp +6；②驱散：获得 50 金币 |
| mimic | 宝箱？ | ①打开：60% 获得随机遗物 / 40% 失去 12 HP 并获得 30 金币；②离开 |

事件 `apply` 里需要"随机获得稀有卡/遗物/药水"的，调用 `cardPool`/从 RELICS keys 过滤未持有/POTIONS keys 随机。选项 `result` 为结算后展示的中文文案；`forge` 升级选项的 result 填 `'upgrade'`，事件场景识别后跳选卡升级界面。

- [ ] **Step 1: 写失败测试 `src/data/relics.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { RELICS, STARTER_RELIC } from './relics';
import { POTIONS } from './potions';
import { EVENTS } from './events';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import { CARDS, STARTER_DECK } from './cards';
import { ENEMIES } from './enemies';

describe('数据完整性', () => {
  it('15遗物/5药水/6事件', () => {
    expect(Object.keys(RELICS).length).toBe(15);
    expect(Object.keys(POTIONS).length).toBe(5);
    expect(EVENTS.length).toBe(6);
    expect(RELICS[STARTER_RELIC]).toBeDefined();
  });
  it('每个事件至少2个选项且文案非空', () => {
    for (const ev of EVENTS) {
      expect(ev.choices.length).toBeGreaterThanOrEqual(2);
      expect(ev.name.length).toBeGreaterThan(0);
      for (const ch of ev.choices) expect(ch.text.length).toBeGreaterThan(0);
    }
  });
});

describe('遗物战斗钩子', () => {
  function eng(relics: string[], potions: string[] = []) {
    const deck = STARTER_DECK.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
    const e = new CombatEngine({ hp: 50, maxHp: 80, deck, relics, potions, gold: 0 }, ['slime'], new RNG(3), CARDS, ENEMIES, RELICS);
    e.start(); return e;
  }
  it('灰烬纹章首回合4能量', () => {
    expect(eng([STARTER_RELIC]).player.energy).toBe(4);
  });
  it('血瓶开战回2HP', () => {
    expect(eng(['bloodVial']).player.hp).toBe(52);
  });
  it('铁鳞片每回合3格挡', () => {
    expect(eng(['ironScale']).player.block).toBe(3);
  });
  it('火焰瓶造成20伤害', () => {
    const e = eng([], ['firePotion']);
    const hp0 = e.enemies[0].hp;
    e.usePotion(0, e.enemies[0].uid);
    expect(e.enemies[0].hp).toBe(hp0 - 20);
    expect(e.potions.length).toBe(0);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run src/data/relics.test.ts`
Expected: FAIL

- [ ] **Step 3: 实现三个数据文件 + combat.ts 钩子（poisonRing/titanGrip/swiftBoots/energyCore）+ types.ts 补 `onPickup`、`usableOutside`**

- [ ] **Step 4: 运行全部测试通过**

Run: `npx vitest run`
Expected: 全部 passed

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: 遗物药水事件数据"
```

---

### Task 7: 地图生成

**Files:**
- Create: `src/core/map.ts`, `src/core/map.test.ts`

**Interfaces:**
- Consumes: `RNG`、`GameMap`, `MapNode`, `NodeType`（Task 2）
- Produces: `export function generateMap(rng: RNG): GameMap`

**生成规则：**
- 15 行；第 0 行固定 3 个 combat 节点；第 14 行只有 1 个 boss 节点；第 13 行固定全部 rest；第 7 行固定全部 treasure
- 每行 2-4 个节点（首末行除外），列位置 0-6 取不重复随机
- 连边：每个节点连到下一行 1-2 个"列距离最近"的节点；保证下一行每个节点至少有一条入边（无孤儿）；从第 0 行任意节点可达 boss
- 节点类型权重（非固定行）：combat 45%、event 22%、elite 10%（仅第 5 行起出现）、rest 12%（第 12 行禁止，避免连续篝火）、shop 8%、treasure 3%
- 约束：elite/rest/shop 不与父节点同类型连续出现（生成后检查，冲突则改为 combat）

- [ ] **Step 1: 写失败测试 `src/core/map.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { generateMap } from './map';
import { RNG } from './rng';
import type { GameMap } from './types';

function reachableToBoss(m: GameMap): boolean {
  const boss = m.nodes.find(n => n.type === 'boss')!;
  const visited = new Set<number>();
  const stack = m.nodes.filter(n => n.row === 0).map(n => n.id);
  while (stack.length) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = m.nodes.find(n => n.id === id)!;
    stack.push(...node.next);
  }
  return visited.has(boss.id);
}

describe('地图生成（100个种子）', () => {
  it('结构与连通性约束全部满足', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const m = generateMap(new RNG(seed));
      expect(m.rows).toBe(15);
      expect(m.nodes.filter(n => n.row === 0).length).toBe(3);
      expect(m.nodes.filter(n => n.type === 'boss').length).toBe(1);
      expect(m.nodes.filter(n => n.row === 13).every(n => n.type === 'rest')).toBe(true);
      expect(m.nodes.filter(n => n.row === 7).every(n => n.type === 'treasure')).toBe(true);
      expect(reachableToBoss(m)).toBe(true);
      // 无孤儿：每个 row>0 节点至少一条入边
      for (const n of m.nodes.filter(n => n.row > 0)) {
        expect(m.nodes.some(p => p.next.includes(n.id))).toBe(true);
      }
      // 所有边都指向下一行
      for (const n of m.nodes) for (const nx of n.next) {
        expect(m.nodes.find(t => t.id === nx)!.row).toBe(n.row + 1);
      }
      // 精英不出现在前5行
      expect(m.nodes.filter(n => n.type === 'elite' && n.row < 5).length).toBe(0);
    }
  });
});
```

- [ ] **Step 2: 运行确认失败** — Run: `npx vitest run src/core/map.test.ts` Expected: FAIL

- [ ] **Step 3: 实现 `generateMap`**（逐行生成节点→连边→类型分配→冲突修正→孤儿修补）

- [ ] **Step 4: 运行测试通过** — Run: `npx vitest run` Expected: 全部 passed

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: 15层分支地图生成"
```

---

### Task 8: RunState 单局状态与存档

**Files:**
- Create: `src/core/run.ts`, `src/core/run.test.ts`

**Interfaces:**
- Consumes: `generateMap`（Task 7）、`STARTER_DECK`（Task 4）、`STARTER_RELIC`（Task 6）、`RunLike`（Task 2）
- Produces:

```ts
export class RunState implements RunLike {
  hp: number; maxHp: number; gold: number;
  deck: CardInstance[]; relics: string[]; potions: string[];
  map: GameMap;
  currentNode: number;        // -1 = 尚未出发（可选第0行任意节点）
  seed: number;
  floor: number;              // 当前层数（显示用）
  static newRun(seed?: number): RunState;                    // hp 80/80, gold 99, 初始卡组+初始遗物
  availableNodes(): number[]; // 可前往的节点 id 列表
  moveTo(nodeId: number): void;
  upgradeCard(uid: number): void;      // 标记 upgraded
  save(): void;               // localStorage['pixelspire_save']（环境无 localStorage 时静默跳过）
  static load(): RunState | null;
  static clearSave(): void;
  addCard / removeCard / addRelic / addPotion / heal / damage  // RunLike 实现；addRelic 触发 onPickup
  nextCardUid(): number;      // 全局卡 uid 自增
}
```

- [ ] **Step 1: 写失败测试 `src/core/run.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { RunState } from './run';

describe('RunState', () => {
  it('新局初始状态正确', () => {
    const r = RunState.newRun(7);
    expect(r.hp).toBe(80); expect(r.maxHp).toBe(80);
    expect(r.gold).toBe(99);
    expect(r.deck.length).toBe(10);
    expect(r.relics.length).toBe(1);
    expect(r.currentNode).toBe(-1);
    expect(r.availableNodes().length).toBe(3);   // 第0行3个节点
  });
  it('moveTo 后可去节点为其 next', () => {
    const r = RunState.newRun(7);
    const first = r.availableNodes()[0];
    r.moveTo(first);
    expect(r.currentNode).toBe(first);
    const node = r.map.nodes.find(n => n.id === first)!;
    expect(r.availableNodes()).toEqual(node.next);
  });
  it('存档往返一致', () => {
    const store: Record<string, string> = {};
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
      removeItem: (k: string) => { delete store[k]; },
    } as Storage;
    const r = RunState.newRun(9);
    r.moveTo(r.availableNodes()[0]);
    r.gold = 150; r.addCard('cleave');
    r.save();
    const loaded = RunState.load()!;
    expect(loaded.gold).toBe(150);
    expect(loaded.currentNode).toBe(r.currentNode);
    expect(loaded.deck.length).toBe(11);
    expect(loaded.map.nodes.length).toBe(r.map.nodes.length);
    RunState.clearSave();
    expect(RunState.load()).toBeNull();
  });
  it('addPotion 超过3个返回 false', () => {
    const r = RunState.newRun(1);
    expect(r.addPotion('firePotion')).toBe(true);
    expect(r.addPotion('firePotion')).toBe(true);
    expect(r.addPotion('firePotion')).toBe(true);
    expect(r.addPotion('firePotion')).toBe(false);
  });
});
```

- [ ] **Step 2: 运行确认失败** — Run: `npx vitest run src/core/run.test.ts` Expected: FAIL

- [ ] **Step 3: 实现 `src/core/run.ts`**（序列化为 JSON：地图存原样，deck/relics/potions/进度全存；load 用 `Object.assign(new RunState(...), parsed)` 风格重建）

- [ ] **Step 4: 运行全部测试通过** — Run: `npx vitest run` Expected: 全部 passed

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: RunState 与 localStorage 存档"
```

---

### Task 9: 引擎层（场景管理 / 补间 / 粒子 / 震动 / 音效）

**Files:**
- Create: `src/engine/scene.ts`, `src/engine/tween.ts`, `src/engine/particles.ts`, `src/engine/shake.ts`, `src/engine/audio.ts`
- Modify: `src/main.ts`（接入 SceneManager，先注册一个占位场景）

**Interfaces:**
- Consumes: `initApp`（Task 1）
- Produces:

```ts
// scene.ts
export abstract class Scene extends Container {
  constructor(protected game: Game);
  abstract onEnter(params?: unknown): void;      // 进场（构建显示对象）
  onExit(): void;                                 // 默认空
  update(dt: number): void;                       // 每帧（dt 秒）
}
export interface Game {
  app: Application; root: Container;
  goto(name: string, params?: unknown): void;    // 场景切换（带 0.3s 黑屏淡入淡出）
  register(name: string, factory: (g: Game) => Scene): void;
  run: RunState | null;                           // 全局单局状态挂这里
}
export function createGame(app: Application, root: Container): Game;

// tween.ts —— 全局 ticker 驱动，无对象池
export type Ease = 'linear' | 'quadOut' | 'quadIn' | 'backOut' | 'elasticOut';
export function tween(target: Record<string, any>, props: Record<string, number>, dur: number, opts?: { ease?: Ease; delay?: number; onDone?: () => void }): void;
export function delay(sec: number, fn: () => void): void;
export function updateTweens(dt: number): void;   // app.ticker 中调用
export async function tweenAsync(...同 tween 参数): Promise<void>;

// particles.ts
export interface ParticleOpts {
  x: number; y: number; count: number;
  colors: number[];                // 调色板色
  speed: [number, number];         // 速度区间 px/s
  life: [number, number];          // 寿命区间 s
  size: [number, number];          // 像素块尺寸(逻辑px，取整渲染)
  gravity?: number;                // px/s^2
  spread?: [number, number];       // 发射角度区间(弧度)，默认全向
  fade?: boolean;                  // 尾段淡出，默认 true
}
export class ParticleSystem extends Container {
  emit(opts: ParticleOpts): void;
  update(dt: number): void;
}

// shake.ts
export function shake(target: Container, strength: number, dur: number): void;  // 位移抖动，结束归位
export function hitStop(app: Application, dur: number): void;                    // ticker.speed=0.05 后恢复

// audio.ts —— WebAudio 合成，首次用户交互后 resume
export type SfxName = 'slash' | 'heavy' | 'fire' | 'poison' | 'block' | 'power' | 'draw' | 'click' | 'coin' | 'heal' | 'hurt' | 'die' | 'win' | 'lose' | 'upgrade' | 'roar';
export function sfx(name: SfxName): void;
export function setMuted(m: boolean): void;
export function isMuted(): boolean;
```

音效合成配方（OscillatorNode+GainNode 包络，全部 0.05-0.4s 短音）：slash=方波快速下滑 800→200Hz；heavy=锯齿 200→60Hz+噪声；fire=滤波噪声 0.3s；poison=正弦抖动 300Hz±40；block=三角波 600Hz 短促×2；power=上行琶音 3 音；draw=噪声嗖 0.08s；click=方波 1000Hz 0.03s；coin=方波 1200→1800Hz 双音；heal=正弦上行 400→800；hurt=锯齿 150Hz 0.15s；die=下行噪声 0.4s；win=大调琶音 4 音；lose=小调下行 3 音；upgrade=正弦 660→990；roar=低频锯齿 80Hz+失谐 0.5s。噪声用 AudioBuffer 白噪声。

- [ ] **Step 1: 实现全部 5 个文件 + main.ts 接入**（main.ts：`const game = createGame(app, root)`，注册 `'placeholder'` 场景显示"引擎OK"，`app.ticker.add` 中调 `updateTweens` 与当前场景 `update`）

- [ ] **Step 2: 浏览器验证**

Run: dev server + Playwright 打开页面
Expected: 显示占位场景文字；控制台无报错；点击页面后执行 `sfx('coin')` 能听到（用临时按钮验证后移除，或 console 手测）

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: 场景管理/补间/粒子/震动/合成音效引擎层"
```

---

### Task 10: 像素美术基础与角色/敌人精灵

**Files:**
- Create: `src/art/palette.ts`, `src/art/pixel.ts`, `src/art/sprites.ts`

**Interfaces:**
- Produces:

```ts
// palette.ts —— 32 色暗黑奇幻调色板（唯一取色来源）
export const PAL = {
  // 背景/石壁
  bgDark: 0x0a0a12, bgMid: 0x16121f, stone1: 0x2a2438, stone2: 0x3d3450, stone3: 0x554a6b,
  // 中性
  black: 0x0d0b10, gray1: 0x4a4458, gray2: 0x7a7290, gray3: 0xaaa2c0, white: 0xf2eef7,
  // 皮肤/生物
  skin1: 0xe8b796, skin2: 0xc98a5e, green1: 0x3d7d4f, green2: 0x66b45e, green3: 0x9fe07a,
  // 火/暖
  red1: 0x8c2b2b, red2: 0xc9463d, orange1: 0xe07438, orange2: 0xf2a24c, yellow1: 0xf2d16b,
  // 冰/魔法
  blue1: 0x2b4a8c, blue2: 0x4a7ac9, blue3: 0x7ab8f2, purple1: 0x5b2b8c, purple2: 0x8c4ac9, purple3: 0xc98af2,
  // 品质/金属
  gold1: 0x8c6b2b, gold2: 0xd9a441, gold3: 0xf2d98a, silver: 0xc0c8d8, bronze: 0xa8703d,
  // 毒/暗
  poison: 0x7ad948, shadow: 0x1a1426,
} as const;

// pixel.ts —— 逐像素绘制工具
export class PixelCanvas {
  constructor(w: number, h: number);
  px(x: number, y: number, color: number): void;
  rect(x: number, y: number, w: number, h: number, color: number): void;
  // 按字符画绘制：map 中每字符对应颜色，'.' 与 ' ' 为透明
  draw(art: string[], map: Record<string, number>, ox?: number, oy?: number): void;
  outline(color: number): void;              // 给已有像素描 1px 外描边
  mirror(): void;                             // 左右镜像补全（画一半用）
  texture(scale?: number): Texture;          // 生成 nearest 纹理（Texture.from(canvas)）
  canvas: HTMLCanvasElement;
}

// sprites.ts —— 每个单位一个工厂，返回多姿态纹理组
export interface UnitSprites {
  idle: Texture;        // 待机（场景层用正弦浮动做呼吸）
  hurt?: Texture;       // 受击（可选，默认场景层用 tint 闪白替代）
  scale: number;        // 建议渲染倍数
}
export function heroSprites(): UnitSprites;                    // 灰烬骑士
export function enemySprites(defId: string): UnitSprites;      // 10 种敌人 + boss
```

**绘制质量要求（每个精灵必须满足）：**
- 主角 48×64 内部分辨率 ×3 渲染；普通敌人 40×40~56×56 ×3；精英 64×64 ×3；Boss 96×112 ×3
- 字符画（`draw(art, map)`) 方式逐个手绘，**分层**：剪影 → 主色块 → 暗部（至少 1 级）→ 高光（至少 1 级）→ `outline(PAL.black)` 全身描边
- 每个敌人有辨识度设计：史莱姆=半透明感绿色团+气泡高光；盗贼=兜帽+双匕首；狂信徒=紫袍+仪式面具；蘑菇怪=红伞白点+孢子；骷髅=白骨+残破盾；蝙蝠群=3只错位蝙蝠；石像守卫=灰石+苔藓+发光符文；血法师=红袍+漂浮法杖；Boss=多触手深渊怪+紫金主体+发光眼
- 主角：银灰重甲+灰烬橙披风+长剑，剑刃有高光
- 颜色只用 `PAL`

**样例（史莱姆完整写法，其余同模式）：**

```ts
export function enemySprites(defId: string): UnitSprites {
  switch (defId) {
    case 'slime': {
      const p = new PixelCanvas(44, 36);
      p.draw([
        '..........ggggggggggggg.........',
        '.......gggGGGGGGGGGGGGGggg......',
        '.....ggGGGGGWWGGGGGGGGGGGgg.....',
        '....gGGGGGWWWWGGGGGGGGGGGGGg....',
        '...gGGGGGGWWGGGGGGGGGGGDDGGGg...',
        '...gGGGGGGGGGGGkkGGGkkGGDDGGg...',
        '..gGGGGGGGGGGGGkkGGGkkGGGGGGGg..',
        '..gGGDGGGGGGGGGGGGGGGGGGGGGDGg..',
        '..gGDDGGGGGGGkGGGGGGkGGGGGDDGg..',
        '.gGGDGGGGGGGGGkkkkkkGGGGGGGDGGg.',
        '.gGGGGGGGGGGGGGGGGGGGGGGGGGGGGg.',
        'gDDGGGGGGGGGGGGGGGGGGGGGGGGGDDg',
        'gDDDDGGGGGGGGGGGGGGGGGGGGGDDDDg',
        '.gDDDDDDDDDDDDDDDDDDDDDDDDDDDg.',
        '..ggDDDDDDDDDDDDDDDDDDDDDDgg...',
      ], { g: PAL.green1, G: PAL.green2, W: PAL.green3, D: PAL.green1, k: PAL.black }, 6, 10);
      p.outline(PAL.black);
      return { idle: p.texture(), scale: 3 };
    }
    // ……case 其余 9 种 + 'abyssLord'
  }
}
```

（实际绘制时行数/细节可以比样例更多——上面是模式示例，各精灵按"质量要求"用心画，宁多勿简。）

- [ ] **Step 1: 实现 palette.ts / pixel.ts / sprites.ts（全部 11 个单位）**

- [ ] **Step 2: 建临时画廊验证**

main.ts 临时切到"画廊"占位场景：把 11 个精灵按网格排开渲染。
Run: dev server + Playwright 截图
Expected: 全部精灵清晰、锐利（无模糊插值）、风格统一、描边完整。逐个目检不满意的重画。

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: 32色调色板/像素绘制工具/11个单位精灵"
```

---

### Task 11: 卡牌插画与 UI 美术

**Files:**
- Create: `src/art/cardArt.ts`, `src/art/uiArt.ts`

**Interfaces:**
- Consumes: `PixelCanvas`, `PAL`（Task 10）
- Produces:

```ts
// cardArt.ts
export function cardIllustration(cardId: string): Texture;   // 64×48 内部分辨率，42 张全覆盖，缺省回退剑图案

// uiArt.ts
export function cardFrame(rarity: Rarity, type: CardType): Texture;  // 120×168 内部分辨率整卡框（含插画窗口挖空区、名称条、描述区、费用宝石座）
export function energyOrb(): Texture;                          // 能量球 48×48
export function intentIcon(kind: IntentKind): Texture;         // 意图图标 16×16：attack=剑/multiattack=双剑/defend=盾/buff=上箭头/debuff=下箭头/summon=法阵/unknown=?
export function statusIcon(st: StatusId): Texture;             // 状态图标 12×12（12种全部）
export function nodeIcon(t: NodeType): Texture;                // 地图节点 24×24：combat=交叉剑/elite=火焰剑/event=?/rest=篝火/shop=钱袋/treasure=宝箱/boss=骷髅头
export function pixelButton(w: number, h: number, pressed?: boolean): Texture;  // 石质像素按钮九宫格感
export function pixelPanel(w: number, h: number): Texture;     // 深色面板+金属边角
export function combatBackground(): Container;                 // 多层视差：远景石壁/立柱/两支火把(火焰用粒子由场景加)/地面
export function mapBackground(): Container;                    // 羊皮纸底+边框装饰
export function relicIcon(id: string): Texture;                // 15 个遗物图标 16×16
export function potionIcon(id: string): Texture;               // 5 个药水瓶 12×16（不同瓶形+液体色）
export function heroPortrait(): Texture;                       // 左上角头像 32×32
```

**质量要求：**
- 卡框三档：common=铜边简纹、uncommon=银边双线纹、rare=金边+四角宝石雕花；attack 卡名条偏红、skill 偏蓝、power 偏紫
- 插画每张不同且能表意（打击=挥剑轨迹、防御=盾、献祭=祭坛火焰、恶魔形态=恶魔剪影+红眼……42 张逐张画），构图有背景色块（不是纯色底+单图标）
- 能量球：橙金火球感+高光点
- 背景：石壁至少 3 层明度、火把座、地面砖缝；顶部渐变到 `bgDark`

- [ ] **Step 1: 实现 cardArt.ts（42 张插画）**

- [ ] **Step 2: 实现 uiArt.ts（全部函数）**

- [ ] **Step 3: 画廊验证**

临时画廊场景第二页：渲染 3 档卡框 ×3 类型、10 张代表插画合成卡、全部图标、战斗背景。
Run: dev + Playwright 截图
Expected: 卡框精致、三档区分明显；插画表意清楚；图标在小尺寸下可辨识。

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: 42张卡牌插画与全套UI像素美术"
```

---

### Task 12: 特效层（fx）

**Files:**
- Create: `src/fx/effects.ts`, `src/fx/banner.ts`

**Interfaces:**
- Consumes: `ParticleSystem`, `tween/delay`, `shake/hitStop`, `sfx`（Task 9）、`PAL`（Task 10）
- Produces:

```ts
// effects.ts —— 全部返回 Promise，播放完 resolve（场景层 await 串动画）
export class FxLayer extends Container {
  constructor(app: Application);
  update(dt: number): void;                                  // 场景 update 转发
  slash(x: number, y: number, heavy?: boolean): Promise<void>;      // 像素刀光弧线3帧+白色火花粒子+shake(heavy: 更强+hitStop)
  fire(x: number, y: number): Promise<void>;                 // 橙红火苗粒子上飘+橙色闪光
  poisonCloud(x: number, y: number): Promise<void>;          // 绿色气泡粒子+雾团
  magic(x: number, y: number): Promise<void>;                // 紫色符文粒子旋转汇聚
  shieldFlash(x: number, y: number): Promise<void>;          // 蓝色六边形描线扩散+淡出
  powerSurge(x: number, y: number): Promise<void>;           // 升腾光柱(竖条纹理拉伸+透明渐变)+全屏色彩脉冲(半透明覆盖闪0.15s)
  dissolve(sprite: Sprite): Promise<void>;                   // 死亡：精灵碎成像素粒子飘散(按纹理尺寸栅格发射粒子)后移除
  floatText(x: number, y: number, text: string, kind: 'damage' | 'block' | 'heal' | 'poison' | 'crit'): Promise<void>;
  //  像素数字弹跳上飘：damage=白、crit=大号金黄、block=蓝、heal=绿、poison=毒绿
  healGlow(x: number, y: number): Promise<void>;             // 绿色十字粒子上飘
  coinBurst(x: number, y: number): Promise<void>;            // 金币粒子迸溅
}

// banner.ts
export function showBanner(parent: Container, text: string, style: 'boss' | 'turn' | 'victory'): Promise<void>;
// boss: 屏幕压暗0.4 + 红黑横幅从两侧合拢 + 金字 + shake + sfx('roar')，停留1s
// turn: 细横幅快速滑入滑出 0.8s（"你的回合"/"敌方回合"）
// victory: 金色横幅 + coinBurst + sfx('win')
```

伤害飘字规则：`damage` 事件 amount≥15 用 'crit' 样式；fx 字段决定命中特效（slash/heavy/fire/poison/magic → 对应方法，none 只飘字）。

- [ ] **Step 1: 实现 effects.ts 与 banner.ts**

- [ ] **Step 2: 特效试验场验证**

临时画廊第三页：按键 1-9 触发各特效对准一个木桩精灵。
Run: dev + Playwright（逐个触发+截帧）
Expected: 每个特效可见、节奏干脆（0.2-0.6s）、无残留显示对象泄漏（连续触发 50 次 children 数量回落）。

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: 战斗特效层与横幅演出"
```

---

### Task 13: 战斗场景（最大任务）

**Files:**
- Create: `src/scenes/combat.ts`
- Modify: `src/main.ts`（注册 combat 场景；临时入口：直接开一场测试战斗）

**Interfaces:**
- Consumes: `CombatEngine`（Task 3-6）、`Scene/Game`、`tween`、`sfx`（Task 9）、`sprites/uiArt/cardArt`（Task 10-11）、`FxLayer/banner`（Task 12）
- Produces: `class CombatScene extends Scene`；进场参数 `{ enemies: string[]; kind: 'normal' | 'elite' | 'boss' }`；结束后 `game.goto('reward', { kind, goldStolen })`（胜）或 `game.goto('gameover', { win: false })`（负）

**布局（1600×900）：**
- 背景：`combatBackground()` + 火把火焰粒子 + 浮尘粒子（持续低频发射）
- 主角立于 (320, 470)，敌人从 (1180, 470) 起向左排开（多敌间距 240；Boss 居中 (1150, 400)）
- 单位脚下椭圆阴影；头顶：HP 条（红底绿条像素风）+ 格挡盾徽（有格挡时显示数字）+ 状态图标行（图标+层数，悬停显示 `STATUS_META` 中文提示框）
- 敌人头顶再加意图显示：`intentIcon` + 预计伤害数字（`previewIntentDamage`，multiattack 显示 `9×3`）
- 左上：`heroPortrait` + HP 数字 + 金币；左下：抽牌堆数量图标；右下：弃牌堆数量图标（点击可查看列表弹窗）；右上：遗物图标行（悬停提示）+ 药水槽 ×3（点击使用，needsTarget 的进入选目标模式）+ 静音按钮
- 底部：手牌扇形（中心 (800, 860)，卡间角度 5°，最大 10 张压缩间距）；能量球 (180, 760) 显示 `3/3`；结束回合按钮 (1420, 760)

**卡牌交互：**
- `Card` 显示对象 = `cardFrame` + `cardIllustration` + 名称/费用/描述 Text（描述由 `desc` 模板替换 `{d}/{b}/{m}/{m2}` 为实际数值——已含升级与力量修正的绿色数字）
- 悬停：上浮 60px + 放大 1.35 + zIndex 置顶 + 邻牌左右避让；能量不足整卡变灰（tint 0x777777）
- 拖拽：target='enemy' 的卡拖到敌人身上（悬停敌人红色描边高亮）；self/allEnemies 的卡拖过 y<600 线即可打出；松手不满足则弹回
- 出牌流程：调 `engine.playCard` → `await playEvents(engine.drain())` → 刷新手牌/能量/敌人 UI

**事件流播放器（核心方法）：**

```ts
private async playEvents(events: CombatEvent[]): Promise<void> {
  for (const ev of events) {
    switch (ev.kind) {
      case 'turnStart': await showBanner(this, ev.who === 'player' ? '你的回合' : '敌方回合', 'turn'); break;
      case 'draw': await this.animateDraw(ev.card); break;         // 从抽牌堆飞入手牌 0.15s
      case 'playCard': await this.animatePlay(ev.card); break;     // 卡飞向目标/中央并溶解
      case 'damage': {
        const pos = this.unitPos(ev.target);
        if (ev.fx === 'slash') await this.fx.slash(pos.x, pos.y);
        else if (ev.fx === 'heavy') await this.fx.slash(pos.x, pos.y, true);
        else if (ev.fx === 'fire') await this.fx.fire(pos.x, pos.y);
        else if (ev.fx === 'poison') await this.fx.poisonCloud(pos.x, pos.y);
        else if (ev.fx === 'magic') await this.fx.magic(pos.x, pos.y);
        this.flashWhite(ev.target); sfx('hurt');
        void this.fx.floatText(pos.x, pos.y - 80, `${ev.amount}`, ev.amount >= 15 ? 'crit' : 'damage');
        if (ev.blocked > 0) void this.fx.floatText(pos.x - 40, pos.y - 40, `${ev.blocked}`, 'block');
        this.refreshUnitBars(); break;
      }
      case 'block': { sfx('block'); await this.fx.shieldFlash(...); this.refreshUnitBars(); break; }
      case 'status': { void this.fx.floatText(... STATUS_META 名称+层数 ...); this.refreshUnitBars(); break; }
      case 'die': { sfx('die'); await this.fx.dissolve(this.enemyViews.get(ev.uid)!.sprite); break; }
      case 'phase': { await showBanner(this, ev.name, 'boss'); break; }
      case 'win': { await showBanner(this, '战斗胜利！', 'victory'); this.game.goto('reward', {...}); break; }
      case 'lose': { this.game.goto('gameover', { win: false }); break; }
      // energy/shuffle/discard/exhaust/intent/summon/heal/goldStolen → 刷新对应 UI + 轻量动画
    }
  }
}
```

- 敌人攻击动画：敌人向前顶 40px 再回（tween backOut 0.25s），与其造成的 damage 事件衔接（enemyMove 事件时播）
- 主角/敌人待机：`update` 中 `sprite.y = baseY + sin(t*2+offset)*4`
- Boss 战进场：`showBanner('深渊主宰', 'boss')`

- [ ] **Step 1: 实现 CombatScene 全部布局与交互**
- [ ] **Step 2: 实现事件流播放器与所有动画衔接**
- [ ] **Step 3: 浏览器全流程手测（Playwright）**

main.ts 临时直开 `combat`（`{ enemies: ['slime'], kind: 'normal' }`）。
Expected 验证清单：出牌拖拽手感、伤害飘字、格挡、敌人意图刷新、状态图标、死亡溶解、胜利横幅、控制台无报错。再换 `['bandit','bats']` 验证多敌与目标选择、`['abyssLord']` 验证 Boss 三阶段横幅与召唤。

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: 战斗场景——手牌交互/事件流动画/敌人意图"
```

---

### Task 14: 主菜单与地图场景

**Files:**
- Create: `src/scenes/menu.ts`, `src/scenes/map.ts`
- Modify: `src/main.ts`（注册；入口改为 menu）

**Interfaces:**
- Consumes: `RunState`（Task 8）、`nodeIcon/mapBackground/pixelButton/pixelPanel`（Task 11）、`heroSprites`（Task 10）
- Produces: `MenuScene`（'menu'）、`MapScene`（'map'）。MapScene 进场读 `game.run`，选节点后按类型 goto：combat/elite→'combat'（带 `encounterPool` 结果或 BOSS_ID）、event→'event'、rest→'rest'、shop→'shop'、treasure→'treasure 处理'（宝箱直接在地图场景弹奖励面板：随机遗物，`addRelic` 后继续）、boss→'combat'

**MenuScene：** 标题"像素尖塔"大号像素金字（带闪烁高光扫过动画）+ 主角立绘呼吸 + 背景浮尘；按钮：「新的征程」（RunState.newRun → save → goto map）、「继续冒险」（有存档才显示，load → goto map）、「静音」切换。

**MapScene：** `mapBackground()` 上按 `map.nodes` 绘制节点（`nodeIcon` + 圆形石座），行距 52px 纵向排列，可鼠标滚轮/拖动滚动；节点间画像素虚线连线；已走路径金色高亮，当前位置主角小像素头闪烁；`availableNodes()` 呼吸放大+金色描边脉冲，点击 → `run.moveTo` + `run.save()` + 按类型跳转；不可达节点降暗。顶部信息条：HP/金币/层数/卡组按钮（弹窗查看卡组列表）。

- [ ] **Step 1: 实现 MenuScene**
- [ ] **Step 2: 实现 MapScene 与节点跳转分发**
- [ ] **Step 3: 浏览器验证**：新开局→地图渲染正确→点战斗节点进入战斗→胜利后回地图（reward 未实现前临时直接回 map）→存档刷新恢复位置
- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: 主菜单与地图场景"
```

---

### Task 15: 奖励 / 商店 / 篝火 / 事件 / 结算场景

**Files:**
- Create: `src/scenes/reward.ts`, `src/scenes/shop.ts`, `src/scenes/rest.ts`, `src/scenes/event.ts`, `src/scenes/gameover.ts`

**Interfaces:**
- Consumes: 前置全部；`cardPool`（Task 4）、`RELICS/POTIONS/EVENTS`（Task 6）
- Produces: 场景名 'reward' / 'shop' / 'rest' / 'event' / 'gameover'

**RewardScene**（参数 `{ kind, goldStolen }`）：金币奖励（normal 15-25、elite 35-50、boss 80-100，luckyCoin 加成，减去 goldStolen 被偷走的不返还）+ 掉落卡牌三选一（`cardPool(rng,3)`，elite/boss 必含 ≥uncommon；卡牌翻面动画+悬停放大，可跳过）+ elite 额外掉随机遗物、25% 掉药水；全部领取后回 map；boss 胜利 → goto('gameover', { win: true })。

**ShopScene**：石窟商人像素画+柜台；商品：卡 5 张（价 45-160 按稀有度）、遗物 2 个（表中价格）、药水 2 个、删卡服务 75 金（进入选卡删除界面）；merchantSeal 打 8 折；买过的位置显示"售罄"木牌；金币不足灰显；离开按钮回 map。

**RestScene**：篝火动画（粒子火焰+火光照亮主角剪影）；选项：「休息」回 30% maxHp（campfireKit 额外+10）或「锻造」升级一张卡（选卡界面显示升级前后差异对比）；选完回 map。

**EventScene**：事件插图区（每事件用 `PixelCanvas` 画 160×90 场景图，6 张）+ 打字机逐字显示描述 + 选项按钮；选择后显示 result 文案，`apply(run, rng)` 生效；result==='upgrade' 时进入升级选卡界面；确认回 map。

**GameOverScene**（参数 `{ win }`）：win=真：金色"征服尖塔！"+ 统计面板（层数/剩余HP/金币/卡组数）+ 撒花粒子；win=假：暗红"旅途终结"+ 灰烬粒子下落；按钮「返回主菜单」（`RunState.clearSave()` → menu）。

通用组件（放 `src/scenes/reward.ts` 导出或抽 `src/scenes/widgets.ts`，实现者判断）：`CardPickOverlay`（网格选卡弹窗，支持升级预览模式）、`DeckViewOverlay`（查看卡组）。

- [ ] **Step 1: 实现 5 个场景 + 选卡弹窗组件**
- [ ] **Step 2: 浏览器验证各场景**：战斗→奖励三选一入卡组；商店买卡/删卡/售罄/折扣；篝火休息回血与升级差异显示；每个事件走一遍选项；胜利/失败结算画面
- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: 奖励/商店/篝火/事件/结算场景"
```

---

### Task 16: 整合、全流程验收与构建

**Files:**
- Modify: `src/main.ts`（正式入口：注册全部 8 场景，进 menu；移除画廊/临时代码）
- Create: `README.md`（运行方法：`npm install && npm run dev`；构建：`npm run build`）

- [ ] **Step 1: 清理临时代码，正式接线**（treasure 节点、boss 胜利 → gameover(win) 等所有分支确认接通）

- [ ] **Step 2: 单测全绿**

Run: `npm test`
Expected: 全部 passed

- [ ] **Step 3: 类型检查 + 构建**

Run: `npm run build`
Expected: tsc 0 错误，vite build 成功产出 dist/

- [ ] **Step 4: Playwright 完整通关验证（验收核心）**

流程：新的征程 → 地图选路 → 打完普通战（验证奖励入组）→ 商店（买 1 删 1）→ 事件（选一项）→ 篝火（升级卡，验证战斗中数值变化）→ 精英战（验证遗物掉落）→ 宝箱 → 中途刷新页面验证"继续冒险"恢复 → 一路打到 Boss → 三阶段观察 → 通关结算。
同时检查：全程控制台无 error；每个场景截图留档（`docs/superpowers/screenshots/`）。
死亡路径：故意送死一局验证失败结算与清档。

- [ ] **Step 5: `npm run preview` 验证构建产物可玩**

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: 完整流程接线与验收通过"
```

---

## Self-Review 记录

- 规格覆盖：42 卡（Task 4）、10 敌+Boss 三阶段（Task 5）、15 遗物/5 药水/6 事件（Task 6）、15 层地图（Task 7）、存档（Task 8）、特效清单（Task 12：斩击/火焰/毒/护盾/光柱/溶解/横幅/飘字/震动/hit-stop）、音效 16 种（Task 9）、中文 UI（各场景）、验收命令（Task 16）——全部有对应任务
- 类型一致性：`CombatEvent`/`EffectCtx`/`EnemyCtx` 在 Task 2 定义、Task 4/6 扩展点已显式列出（StatusId 扩展、attack 返回值、onPickup、usableOutside）
- 已知妥协：美术类任务（10/11/12）不适用 TDD，以画廊场景 + 浏览器截图目检替代测试步骤

