import type { GameMap, MapNode, NodeType } from './types';
import type { RNG } from './rng';

const ROWS = 15;
const ALL_COLS = [0, 1, 2, 3, 4, 5, 6];
const BOSS_COL = 3;

// 非固定行的类型权重（elite 仅第 5 行起；rest 第 12 行禁止）
const BASE_WEIGHTS: { type: NodeType; w: number }[] = [
  { type: 'combat', w: 45 },
  { type: 'event', w: 22 },
  { type: 'elite', w: 10 },
  { type: 'rest', w: 12 },
  { type: 'shop', w: 8 },
  { type: 'treasure', w: 3 },
];

function rollType(rng: RNG, row: number): NodeType {
  const table = BASE_WEIGHTS.filter(
    e => !(e.type === 'elite' && row < 5) && !(e.type === 'rest' && row === 12),
  );
  const total = table.reduce((s, e) => s + e.w, 0);
  let r = rng.next() * total;
  for (const e of table) {
    r -= e.w;
    if (r < 0) return e.type;
  }
  return table[table.length - 1].type;
}

// 去交叉：父行内两条边 (a→x, b→y) 若 a.col<b.col 且 x.col>y.col：
// 1) 目标互换（不改变出边数/入边数，无孤儿性质保持）；
// 2) 互换会产生重复边时，删除交叉边中冗余的一条（父出边≥2 且目标入边≥2 才删，
//    保证每父仍有出边、每子仍有入边）。
function uncross(parents: MapNode[], childColOf: Map<number, number>): void {
  const inDeg = new Map<number, number>();
  for (const p of parents) {
    for (const id of p.next) inDeg.set(id, (inDeg.get(id) ?? 0) + 1);
  }
  for (let pass = 0; pass < 50; pass++) {
    let changed = false;
    for (let i = 0; i < parents.length; i++) {
      for (let j = i + 1; j < parents.length; j++) {
        const a = parents[i]; // 行内已按 col 升序
        const b = parents[j];
        for (let x = 0; x < a.next.length; x++) {
          for (let y = 0; y < b.next.length; y++) {
            const ca = a.next[x];
            const cb = b.next[y];
            if (childColOf.get(ca)! <= childColOf.get(cb)!) continue;
            if (!a.next.includes(cb) && !b.next.includes(ca)) {
              a.next[x] = cb;
              b.next[y] = ca;
              changed = true;
              break; // ca 已失效，跳出内层重扫
            } else if (a.next.length > 1 && inDeg.get(ca)! > 1) {
              a.next.splice(x, 1);
              inDeg.set(ca, inDeg.get(ca)! - 1);
              changed = true;
              x--;
              break;
            } else if (b.next.length > 1 && inDeg.get(cb)! > 1) {
              b.next.splice(y, 1);
              inDeg.set(cb, inDeg.get(cb)! - 1);
              changed = true;
              y--;
            }
          }
        }
      }
    }
    if (!changed) return;
  }
}

export function generateMap(rng: RNG): GameMap {
  const nodes: MapNode[] = [];
  const byRow: MapNode[][] = [];
  let nextId = 0;

  // ---- 1. 逐行生成节点：row0 固定 3 个，row14 单 boss，其余 2-4 个，列 0-6 不重复 ----
  for (let row = 0; row < ROWS; row++) {
    const count = row === 0 ? 3 : row === ROWS - 1 ? 1 : rng.int(2, 4);
    const cols =
      row === ROWS - 1
        ? [BOSS_COL]
        : rng.shuffle(ALL_COLS).slice(0, count).sort((a, b) => a - b);
    const rowNodes = cols.map(col => {
      const n: MapNode = { id: nextId++, row, col, type: 'combat', next: [] };
      nodes.push(n);
      return n;
    });
    byRow.push(rowNodes);
  }

  // ---- 2. 连边：每个节点连到下一行 1-2 个列距离最近的节点 ----
  for (let row = 0; row < ROWS - 1; row++) {
    const parents = byRow[row];
    const children = byRow[row + 1];
    for (const p of parents) {
      const sorted = [...children].sort(
        (a, b) => Math.abs(a.col - p.col) - Math.abs(b.col - p.col) || a.col - b.col,
      );
      const want = Math.min(rng.int(1, 2), children.length);
      for (const c of sorted.slice(0, want)) p.next.push(c.id);
    }
    // ---- 3. 孤儿修补：无入边的子节点接入最近父节点，尽量保持每父出边 ≤2 ----
    const inDeg = new Map<number, number>(children.map(c => [c.id, 0]));
    for (const p of parents) {
      for (const id of p.next) inDeg.set(id, inDeg.get(id)! + 1);
    }
    for (const c of children) {
      if (inDeg.get(c.id)! > 0) continue;
      const cand = [...parents].sort(
        (a, b) => Math.abs(a.col - c.col) - Math.abs(b.col - c.col) || a.col - b.col,
      );
      const nearest = cand[0];
      const nearestFree = cand.find(p => p.next.length < 2);
      let placed = false;
      if (nearest.next.length < 2) {
        nearest.next.push(c.id); // 最近父未满：直接加边
        placed = true;
      } else {
        // 最近父已满：替换其一条冗余出边（原目标另有入边，不产生新孤儿）
        const vi = nearest.next.findIndex(id => inDeg.get(id)! >= 2);
        if (vi >= 0) {
          inDeg.set(nearest.next[vi], inDeg.get(nearest.next[vi])! - 1);
          nearest.next[vi] = c.id;
          placed = true;
        } else if (nearestFree) {
          nearestFree.next.push(c.id); // 次选：最近的未满父
          placed = true;
        } else {
          for (const p of cand) {
            const vj = p.next.findIndex(id => inDeg.get(id)! >= 2);
            if (vj >= 0) {
              inDeg.set(p.next[vj], inDeg.get(p.next[vj])! - 1);
              p.next[vj] = c.id;
              placed = true;
              break;
            }
          }
        }
      }
      if (!placed) nearest.next.push(c.id); // 理论不可达兜底（父全满且无冗余边）
      inDeg.set(c.id, 1);
    }
    // ---- 4. 去交叉并整理出边顺序 ----
    const childColOf = new Map(children.map(c => [c.id, c.col]));
    uncross(parents, childColOf);
    for (const p of parents) {
      p.next.sort((a, b) => childColOf.get(a)! - childColOf.get(b)!);
    }
  }

  // ---- 5. 类型分配：固定行 + 权重掷点 ----
  for (let row = 0; row < ROWS; row++) {
    for (const n of byRow[row]) {
      if (row === 0) n.type = 'combat';
      else if (row === 7) n.type = 'treasure';
      else if (row === 13) n.type = 'rest';
      else if (row === ROWS - 1) n.type = 'boss';
      else n.type = rollType(rng, row);
    }
  }

  // ---- 6. 冲突修正：elite/rest/shop 不与父节点同类型连续（冲突改 combat） ----
  // 按行升序遍历，父类型先定案再检查子；固定行（0/7/13/14）不参与改动。
  const FIXED_ROWS = new Set([0, 7, 13, ROWS - 1]);
  const byId = new Map(nodes.map(n => [n.id, n]));
  for (let row = 0; row < ROWS - 1; row++) {
    for (const p of byRow[row]) {
      for (const id of p.next) {
        const c = byId.get(id)!;
        if (FIXED_ROWS.has(c.row)) continue;
        if (
          (c.type === 'elite' || c.type === 'rest' || c.type === 'shop') &&
          c.type === p.type
        ) {
          c.type = 'combat';
        }
      }
    }
  }

  return { nodes, rows: ROWS };
}
