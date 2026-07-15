import type { RunLike, CardInstance, GameMap } from './types';
import { RNG } from './rng';
import { generateMap } from './map';
import { STARTER_DECK } from '../data/cards';
import { STARTER_RELIC, RELICS } from '../data/relics';

// 注：core/run.ts 是全局组合点，允许值引入 data/（cards/relics 仅类型引入 core/types，
// 无运行时回环）；core/ 其余模块仍不得引入 data/ 或渲染层。

const SAVE_KEY = 'pixelspire_save';

export class RunState implements RunLike {
  hp = 80;
  maxHp = 80;
  gold = 99;
  deck: CardInstance[] = [];
  relics: string[] = [];
  potions: string[] = [];
  map: GameMap = { nodes: [], rows: 0 };
  currentNode = -1;   // -1 = 尚未出发（可选第0行任意节点）
  seed = 0;
  floor = 0;          // 当前层数（显示用），moveTo 后 = row + 1
  seenEvents?: string[];       // 已触发事件 id（防重复），序列化随 JSON 持久
  phoenixUsed?: boolean;       // 本局是否已使用凤凰羽复活，序列化随 JSON 持久
  // 全局卡 uid 计数器；随 JSON 一起序列化，读档后继续自增不重复
  private uidCounter = 0;

  static newRun(seed?: number): RunState {
    const r = new RunState();
    r.seed = seed ?? ((Math.random() * 0xffffffff) >>> 0);
    r.map = generateMap(new RNG(r.seed));
    for (const defId of STARTER_DECK) r.addCard(defId);
    r.addRelic(STARTER_RELIC);
    return r;
  }

  // ---------- 地图行进 ----------

  availableNodes(): number[] {
    if (this.currentNode === -1) {
      return this.map.nodes.filter(n => n.row === 0).map(n => n.id);
    }
    const cur = this.map.nodes.find(n => n.id === this.currentNode);
    return cur ? [...cur.next] : [];
  }

  moveTo(nodeId: number): void {
    if (!this.availableNodes().includes(nodeId)) {
      throw new Error(`moveTo: 节点 ${nodeId} 不可达（当前 ${this.currentNode}）`);
    }
    const node = this.map.nodes.find(n => n.id === nodeId)!;
    this.currentNode = nodeId;
    this.floor = node.row + 1;
  }

  // ---------- 卡组 / 遗物 / 药水 / 生命 ----------

  nextCardUid(): number {
    return ++this.uidCounter;
  }

  addCard(defId: string): void {
    this.deck.push({ uid: this.nextCardUid(), defId, upgraded: false });
  }

  removeCard(uid: number): void {
    const i = this.deck.findIndex(c => c.uid === uid);
    if (i >= 0) this.deck.splice(i, 1);
  }

  upgradeCard(uid: number): void {
    const c = this.deck.find(c => c.uid === uid);
    if (c) c.upgraded = true;
  }

  addRelic(id: string): void {
    this.relics.push(id);
    RELICS[id]?.onPickup?.(this);   // 黄金神像：拾取立得100金币
  }

  addPotion(id: string): boolean {
    if (this.potions.length >= 3) return false;
    this.potions.push(id);
    return true;
  }

  heal(n: number): void {
    this.hp = Math.min(this.maxHp, this.hp + n);
  }

  damage(n: number): void {
    this.hp = Math.max(0, this.hp - n);
  }

  // ---------- 存档（localStorage，无环境时静默跳过） ----------

  save(): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(this));
  }

  static load(): RunState | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    try {
      // 全量 JSON 快照（含 map 与 uidCounter），直接铺回裸实例
      return Object.assign(new RunState(), JSON.parse(raw) as Partial<RunState>);
    } catch {
      return null;    // 存档损坏视为无存档
    }
  }

  static clearSave(): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SAVE_KEY);
  }
}
