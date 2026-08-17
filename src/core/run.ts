import type { CardInstance, CharacterId, GameMap, RunLike } from './types';
import { RNG } from './rng';
import { generateMap } from './map';
import { CHARACTERS, DEFAULT_CHARACTER_ID, isCharacterId } from '../data/characters';
import { RELICS } from '../data/relics';

const SAVE_KEY = 'pixelspire_save';

function isValidNodePath(path: number[], map: GameMap, currentNode: number): boolean {
  if (currentNode < 0) return path.length === 0;
  if (path.length === 0 || path.at(-1) !== currentNode) return false;
  const byId = new Map(map.nodes.map(node => [node.id, node]));
  const seen = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    const id = path[i]!;
    const node = byId.get(id);
    if (!node || seen.has(id)) return false;
    seen.add(id);
    if (i > 0) {
      const previous = byId.get(path[i - 1]!);
      if (!previous?.next.includes(id)) return false;
    }
  }
  return true;
}

/**
 * 旧存档没有真实路线信息。仅当目标节点只有一条完整来路时自动恢复；
 * 若存在多条可能路线，则只保留当前位置，避免绘制一条玩家没有走过的假路线。
 */
function uniquePathToCurrent(map: GameMap, currentNode: number): number[] | null {
  const byId = new Map(map.nodes.map(node => [node.id, node]));
  if (!byId.has(currentNode)) return null;
  const matches: number[][] = [];
  const visit = (id: number, path: number[]): void => {
    if (matches.length > 1) return;
    const nextPath = [...path, id];
    if (id === currentNode) {
      matches.push(nextPath);
      return;
    }
    const node = byId.get(id);
    if (!node) return;
    for (const nextId of node.next) visit(nextId, nextPath);
  };
  for (const start of map.nodes.filter(node => node.row === 0)) visit(start.id, []);
  return matches.length === 1 ? matches[0]! : null;
}

function restoreNodePath(raw: unknown, map: GameMap, currentNode: number): number[] {
  if (currentNode < 0) return [];
  if (Array.isArray(raw) && raw.every(id => Number.isInteger(id))) {
    const path = raw as number[];
    if (isValidNodePath(path, map, currentNode)) return [...path];
  }
  return uniquePathToCurrent(map, currentNode) ?? (map.nodes.some(node => node.id === currentNode) ? [currentNode] : []);
}

export const SAVE_VERSION = 3;

export class RunState implements RunLike {
  saveVersion = SAVE_VERSION;
  characterId: CharacterId = DEFAULT_CHARACTER_ID;
  hp = 80;
  maxHp = 80;
  gold = 99;
  deck: CardInstance[] = [];
  relics: string[] = [];
  potions: string[] = [];
  map: GameMap = { nodes: [], rows: 0 };
  currentNode = -1;
  nodePath: number[] = [];
  seed = 0;
  floor = 0;
  seenEvents?: string[];
  phoenixUsed?: boolean;
  private uidCounter = 0;

  static newRun(characterId?: CharacterId, seed?: number): RunState;
  static newRun(seed?: number): RunState;
  static newRun(characterOrSeed: CharacterId | number = DEFAULT_CHARACTER_ID, maybeSeed?: number): RunState {
    const characterId = typeof characterOrSeed === 'number' ? DEFAULT_CHARACTER_ID : characterOrSeed;
    const seed = typeof characterOrSeed === 'number' ? characterOrSeed : maybeSeed;
    const def = CHARACTERS[characterId];
    const r = new RunState();
    r.characterId = characterId;
    r.maxHp = def.maxHp;
    r.hp = def.maxHp;
    r.seed = seed ?? ((Math.random() * 0xffffffff) >>> 0);
    r.map = generateMap(new RNG(r.seed));
    for (const defId of def.starterDeck) r.addCard(defId);
    r.addRelic(def.starterRelic);
    return r;
  }

  availableNodes(): number[] {
    if (this.currentNode === -1) return this.map.nodes.filter(n => n.row === 0).map(n => n.id);
    const cur = this.map.nodes.find(n => n.id === this.currentNode);
    return cur ? [...cur.next] : [];
  }

  moveTo(nodeId: number): void {
    if (!this.availableNodes().includes(nodeId)) throw new Error(`moveTo: 节点 ${nodeId} 不可达（当前 ${this.currentNode}）`);
    const node = this.map.nodes.find(n => n.id === nodeId)!;
    this.currentNode = nodeId;
    this.nodePath.push(nodeId);
    this.floor = node.row + 1;
  }

  nextCardUid(): number { return ++this.uidCounter; }
  addCard(defId: string): void { this.deck.push({ uid: this.nextCardUid(), defId, upgraded: false }); }
  removeCard(uid: number): void { const i = this.deck.findIndex(c => c.uid === uid); if (i >= 0) this.deck.splice(i, 1); }
  upgradeCard(uid: number): void { const c = this.deck.find(c => c.uid === uid); if (c) c.upgraded = true; }
  addRelic(id: string): void { if (this.relics.includes(id)) return; this.relics.push(id); RELICS[id]?.onPickup?.(this); }
  addPotion(id: string): boolean { if (this.potions.length >= 3) return false; this.potions.push(id); return true; }
  heal(n: number): void { this.hp = Math.min(this.maxHp, this.hp + n); }
  damage(n: number): void { this.hp = Math.max(0, this.hp - n); }

  save(): void {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this)); } catch { /* storage unavailable */ }
  }

  static load(): RunState | null {
    if (typeof localStorage === 'undefined') return null;
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { return null; }
    if (!raw) return null;
    try {
      const data = JSON.parse(raw) as Partial<RunState> & { characterId?: unknown; saveVersion?: unknown };
      const r = Object.assign(new RunState(), data);
      r.saveVersion = SAVE_VERSION;
      r.characterId = isCharacterId(data.characterId) ? data.characterId : DEFAULT_CHARACTER_ID;
      r.deck = Array.isArray(data.deck) ? data.deck : [];
      r.relics = Array.isArray(data.relics) ? data.relics : [];
      r.potions = Array.isArray(data.potions) ? data.potions : [];
      r.map = data.map && Array.isArray(data.map.nodes) ? data.map : { nodes: [], rows: 0 };
      r.nodePath = restoreNodePath((data as { nodePath?: unknown }).nodePath, r.map, r.currentNode);
      r.uidCounter = Math.max(Number((data as { uidCounter?: number }).uidCounter) || 0, ...r.deck.map(c => c.uid), 0);
      r.save();
      return r;
    } catch { return null; }
  }

  static clearSave(): void {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.removeItem(SAVE_KEY); } catch { /* storage unavailable */ }
  }
}