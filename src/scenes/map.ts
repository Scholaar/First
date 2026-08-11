import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { Scene } from '../engine/scene';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';
import { nodeIcon, pixelButton, pixelPanel, heroPortrait, mapBackground } from '../art/uiArt';
import { sfx } from '../engine/audio';
import type { MapNode, NodeType } from '../core/types';
import { BOSS_ID, encounterPool } from '../data/enemies';
import { RELICS, STARTER_RELIC } from '../data/relics';
import { RNG } from '../core/rng';
import { CARDS } from '../data/cards';

// ---- 布局常量 ----
const ROW_H = 96;
const COL_W = 150;
const NODE_X0 = 350;
const NODE_Y0 = 120;
const MAP_BOTTOM_PAD = 90;
const TOP_BAR_H = 56;

// Enlarged map-node dimensions; current spacing already leaves enough room.
const NODE_OUTER_R = 26;
const NODE_MIDDLE_R = 23;
const NODE_INNER_R = 20;
const NODE_RING_R = 30;
const NODE_ICON_SCALE = 1.5;
const MINI_HEAD_OFFSET_Y = 38;

/** DFS 寻找从 row0 起始到目标节点的任意一条路径（地图为分层 DAG） */
function findPath(nodes: MapNode[], targetId: number): Set<number> {
  const path = new Set<number>();
  const visited = new Set<number>();
  function dfs(id: number): boolean {
    if (visited.has(id)) return false;
    visited.add(id);
    if (id === targetId) { path.add(id); return true; }
    const node = nodes.find(n => n.id === id);
    if (!node) return false;
    for (const nid of node.next) if (dfs(nid)) { path.add(id); return true; }
    return false;
  }
  for (const s of nodes.filter(n => n.row === 0)) if (dfs(s.id)) return path;
  return path;
}

/** 随机选取一件玩家尚未拥有的遗物（排除初始遗物） */
function randomUnownedRelic(owned: string[]): string | null {
  const pool = Object.keys(RELICS).filter(id => id !== STARTER_RELIC && !owned.includes(id));
  return pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
}

/** 地图场景：羊皮纸背景上绘制节点/连线/路径，点击节点按类型跳转。 */
export class MapScene extends Scene {
  private t = 0;
  private scrollY = 0;
  private maxScroll = 0;
  private dragging = false;
  private dragLastY = 0;

  private availableIds: number[] = [];
  private pathIds = new Set<number>();
  private reachableIds = new Set<number>();

  private mapLayer!: Container;
  private topBar!: Container;
  private nodeCtrs = new Map<number, Container>();
  private nodeRings = new Map<number, Graphics>();
  private miniHead!: Sprite;
  private hpText!: Text;
  private goldText!: Text;
  private floorText!: Text;
  private deckLabel!: Text;

  // ---- 进场 ----
  onEnter(): void {
    const run = this.game.run;
    if (!run) { this.game.goto('menu'); return; }

    this.availableIds = run.availableNodes();
    this.pathIds = run.currentNode >= 0 ? findPath(run.map.nodes, run.currentNode) : new Set();
    this.reachableIds = this.computeReachable();

    // 计算是否需要滚动
    const contentH = NODE_Y0 + 14 * ROW_H + MAP_BOTTOM_PAD;
    this.maxScroll = Math.max(0, contentH - (VH - TOP_BAR_H));
    this.scrollY = 0;

    // 背景
    this.addChild(mapBackground());

    // 可滚动地图层
    this.mapLayer = new Container();
    this.addChild(this.mapLayer);

    this.buildMapContent();

    // 顶部信息栏（不随滚动）
    this.topBar = new Container();
    this.buildTopBar();
    this.addChild(this.topBar);

    // 滚动交互
    this.eventMode = 'static';
    this.on('wheel', (ev) => {
      if (this.maxScroll <= 0) return;
      this.scrollY = Math.max(-this.maxScroll, Math.min(0, this.scrollY - ev.deltaY * 0.6));
    });
    this.on('pointerdown', (ev) => { this.dragging = true; this.dragLastY = ev.global.y; });
    this.on('pointermove', (ev) => {
      if (!this.dragging || this.maxScroll <= 0) return;
      this.scrollY = Math.max(-this.maxScroll, Math.min(0, this.scrollY + (ev.global.y - this.dragLastY)));
      this.dragLastY = ev.global.y;
    });
    this.on('pointerup', () => { this.dragging = false; });
    this.on('pointerupoutside', () => { this.dragging = false; });
  }

  // ---- 计算可达节点集合（路径节点 + 可用节点 + 它们的后代） ----
  private computeReachable(): Set<number> {
    const reachable = new Set<number>();
    const queue: number[] = [];
    for (const id of this.availableIds) queue.push(id);
    for (const id of this.pathIds) queue.push(id);
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (reachable.has(id)) continue;
      reachable.add(id);
      const node = this.game.run!.map.nodes.find(n => n.id === id);
      if (!node) continue;
      for (const nid of node.next) if (!reachable.has(nid)) queue.push(nid);
    }
    return reachable;
  }

  /** 坐标换算 */
  private nX(c: number): number { return NODE_X0 + c * COL_W; }
  private nY(r: number): number { return NODE_Y0 + r * ROW_H; }

  // ---- 构建/重建地图内容（边线→节点→路径高亮→小头） ----
  private buildMapContent(): void {
    this.mapLayer.removeChildren().forEach(c => c.destroy({ children: true }));
    this.nodeCtrs.clear();
    this.nodeRings.clear();

    this.drawEdges();
    this.buildNodes();
    this.drawPathHighlight();
    this.buildMiniHead();
  }

  // ---- 边线：像素点组成的虚线 ----
  private drawEdges(): void {
    const g = new Graphics();
    const nodes = this.game.run!.map.nodes;
    for (const node of nodes) {
      for (const nid of node.next) {
        const child = nodes.find(n => n.id === nid);
        if (!child) continue;
        const x1 = this.nX(node.col), y1 = this.nY(node.row);
        const x2 = this.nX(child.col), y2 = this.nY(child.row);
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        const ux = dx / len, uy = dy / len;
        for (let pos = 0; pos < len; pos += 10) {
          g.circle(x1 + ux * pos, y1 + uy * pos, 1.5).fill({ color: PAL.stone2, alpha: 0.55 });
        }
      }
    }
    this.mapLayer.addChild(g);
  }

  // ---- 节点：石座 + 图标 + 金环 ----
  private buildNodes(): void {
    const run = this.game.run!;
    for (const node of run.map.nodes) {
      const x = this.nX(node.col);
      const y = this.nY(node.row);
      const ctr = new Container();

      // 圆形石座
      const pedestal = new Graphics()
        .circle(0, 0, NODE_OUTER_R).fill(PAL.stone1)
        .circle(0, 0, NODE_MIDDLE_R).fill(PAL.stone2)
        .circle(0, 0, NODE_INNER_R).fill(PAL.stone1);
      ctr.addChild(pedestal);

      // 节点图标
      const icon = new Sprite(nodeIcon(node.type));
      icon.anchor.set(0.5);
      icon.scale.set(NODE_ICON_SCALE);
      ctr.addChild(icon);

      ctr.position.set(x, y);

      // 不可达节点降暗
      if (!this.reachableIds.has(node.id)) ctr.alpha = 0.25;

      // 金环（可用节点闪烁用）
      const ring = new Graphics();
      if (this.availableIds.includes(node.id)) {
        ring.circle(0, 0, NODE_RING_R).stroke({ width: 3, color: PAL.gold3 });
      }
      ctr.addChild(ring);
      this.nodeRings.set(node.id, ring);

      // 可用节点可点击
      if (this.availableIds.includes(node.id)) {
        ctr.eventMode = 'static';
        ctr.cursor = 'pointer';
        ctr.on('pointertap', () => void this.onNodeTap(node));
      }

      this.nodeCtrs.set(node.id, ctr);
      this.mapLayer.addChild(ctr);
    }
  }

  // ---- 已走路径金色高亮（边 + 节点金圈） ----
  private drawPathHighlight(): void {
    if (this.pathIds.size === 0) return;
    const g = new Graphics();
    const nodes = this.game.run!.map.nodes;
    const byId = new Map(nodes.map(n => [n.id, n]));

    // 节点金圈
    for (const id of this.pathIds) {
      const n = byId.get(id);
      if (!n) continue;
      g.circle(this.nX(n.col), this.nY(n.row), NODE_RING_R).stroke({ width: 4, color: PAL.gold2 });
    }
    // 金边连线
    for (const id of this.pathIds) {
      const n = byId.get(id);
      if (!n) continue;
      for (const nid of n.next) {
        if (!this.pathIds.has(nid)) continue;
        const child = byId.get(nid);
        if (!child) continue;
        g.moveTo(this.nX(n.col), this.nY(n.row))
         .lineTo(this.nX(child.col), this.nY(child.row))
         .stroke({ width: 3, color: PAL.gold2 });
      }
    }
    this.mapLayer.addChild(g);
  }

  // ---- 当前位置主角小头像（闪烁） ----
  private buildMiniHead(): void {
    const run = this.game.run!;
    if (run.currentNode < 0) return;
    const node = run.map.nodes.find(n => n.id === run.currentNode);
    if (!node) return;
    this.miniHead = new Sprite(heroPortrait());
    this.miniHead.anchor.set(0.5);
    this.miniHead.scale.set(0.9);
    this.miniHead.position.set(this.nX(node.col), this.nY(node.row) - MINI_HEAD_OFFSET_Y);
    this.mapLayer.addChild(this.miniHead);
  }

  // ---- 顶部信息栏 ----
  private buildTopBar(): void {
    const barW = VW / 4;
    const bg = new Sprite(pixelPanel(barW, TOP_BAR_H / 4));
    bg.scale.set(4);
    this.topBar.addChild(bg);

    const run = this.game.run!;
    const curNode = run.map.nodes.find(n => n.id === run.currentNode);

    this.hpText = this.barText(`HP ${run.hp}/${run.maxHp}`, PAL.red2, 40);
    this.goldText = this.barText(`${run.gold}`, PAL.gold3, 280);
    this.floorText = this.barText(`第 ${run.floor || 1} 层`, PAL.white, 460);

    // 卡组按钮
    const deckBtn = new Container();
    const btnBg = new Sprite(pixelButton(55, 14));
    btnBg.scale.set(2.5);
    const btnPressed = new Sprite(pixelButton(55, 14, true));
    btnPressed.scale.set(2.5);
    btnPressed.visible = false;
    this.deckLabel = new Text({
      text: `卡组 ${run.deck.length}`,
      style: { fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.blue3, stroke: { color: PAL.black, width: 3 } },
    });
    this.deckLabel.position.set(12, 6);
    deckBtn.addChild(btnBg, btnPressed, this.deckLabel);
    deckBtn.position.set(680, 12);
    deckBtn.eventMode = 'static';
    deckBtn.cursor = 'pointer';
    deckBtn.on('pointerdown', () => { btnBg.visible = false; btnPressed.visible = true; });
    const release = (): void => { btnBg.visible = true; btnPressed.visible = false; };
    deckBtn.on('pointerup', () => { release(); this.showDeckOverlay(); });
    deckBtn.on('pointerupoutside', release);
    this.topBar.addChild(deckBtn);
  }

  private barText(txt: string, fill: number, x: number): Text {
    const t = new Text({
      text: txt,
      style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill, stroke: { color: PAL.black, width: 3 } },
    });
    t.position.set(x, 14);
    this.topBar.addChild(t);
    return t;
  }

  // ---- 卡组查看弹窗 ----
  private showDeckOverlay(): void {
    const run = this.game.run!;
    const layer = new Container();
    const dim = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.black, alpha: 0.6 });
    dim.eventMode = 'static';
    layer.addChild(dim);

    const panel = new Sprite(pixelPanel(520, 580));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    layer.addChild(panel);

    const title = new Text({
      text: `卡组（${run.deck.length} 张）`,
      style: { fontSize: 26, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 },
    });
    title.anchor.set(0.5);
    title.position.set(VW / 2, VH / 2 - 250);
    layer.addChild(title);

    // 按类型→名称排序
    const sorted = [...run.deck].sort((a, b) => {
      const da = CARDS[a.defId] ?? { type: 'attack' as const, name: a.defId };
      const db = CARDS[b.defId] ?? { type: 'attack' as const, name: b.defId };
      const o = { attack: 0, skill: 1, power: 2 } as const;
      return o[da.type] - o[db.type] || da.name.localeCompare(db.name);
    });

    if (sorted.length === 0) {
      const empty = new Text({ text: '（空）', style: { fontSize: 20, fontFamily: 'sans-serif', fill: PAL.gray3 } });
      empty.anchor.set(0.5);
      empty.position.set(VW / 2, VH / 2);
      layer.addChild(empty);
    } else {
      const cols = 2;
      const perCol = Math.ceil(sorted.length / cols);
      const colW = 220;
      sorted.forEach((c, i) => {
        const col = Math.floor(i / perCol);
        const row = i % perCol;
        const def = CARDS[c.defId];
        const name = def?.name ?? c.defId;
        const type = def?.type ?? 'attack';
        const color = type === 'attack' ? PAL.red2 : type === 'skill' ? PAL.blue3 : PAL.purple3;
        const cx = VW / 2 - ((cols - 1) * colW) / 2 + col * colW;
        const cy = VH / 2 - 195 + row * 30;
        const t = new Text({
          text: `${name}${c.upgraded ? '+' : ''}`,
          style: { fontSize: 17, fontFamily: 'sans-serif', fill: color },
        });
        t.position.set(cx, cy);
        layer.addChild(t);
      });
    }

    dim.on('pointertap', () => layer.destroy({ children: true }));
    this.addChild(layer);
  }

  // ---- 宝箱内联奖励面板（临时：Task 15 奖励场景就绪后移除） ----
  private showTreasureReward(nodeId: number): void {
    const run = this.game.run!;
    const relicId = randomUnownedRelic(run.relics);
    const layer = new Container();
    const dim = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.black, alpha: 0.6 });
    dim.eventMode = 'static';
    layer.addChild(dim);

    const panel = new Sprite(pixelPanel(380, 300));
    panel.anchor.set(0.5);
    panel.position.set(VW / 2, VH / 2);
    layer.addChild(panel);

    if (relicId) {
      const def = RELICS[relicId];
      const title2 = new Text({
        text: '获得一件遗物！',
        style: { fontSize: 30, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 },
      });
      title2.anchor.set(0.5);
      title2.position.set(VW / 2, VH / 2 - 100);
      layer.addChild(title2);

      const rname = new Text({
        text: def?.name ?? relicId,
        style: { fontSize: 24, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white },
      });
      rname.anchor.set(0.5);
      rname.position.set(VW / 2, VH / 2 - 45);
      layer.addChild(rname);

      const rdesc = new Text({
        text: def?.desc ?? '',
        style: { fontSize: 18, fontFamily: 'sans-serif', fill: PAL.gray3, wordWrap: true, wordWrapWidth: 320 },
      });
      rdesc.anchor.set(0.5, 0);
      rdesc.position.set(VW / 2, VH / 2 - 15);
      layer.addChild(rdesc);
    } else {
      const empty = new Text({
        text: '宝箱是空的...',
        style: { fontSize: 28, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gray3 },
      });
      empty.anchor.set(0.5);
      empty.position.set(VW / 2, VH / 2 - 30);
      layer.addChild(empty);
    }

    // 确定按钮 — 添加遗物 + 存档 + 刷新地图
    const btnCtr = new Container();
    const btnN = new Sprite(pixelButton(50, 14));
    btnN.scale.set(3);
    btnCtr.addChild(btnN);
    const btnTxt = new Text({
      text: '确定',
      style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3, stroke: { color: PAL.black, width: 3 } },
    });
    btnTxt.position.set(20, 6);
    btnCtr.addChild(btnTxt);
    btnCtr.position.set(VW / 2 - 75, VH / 2 + 80);
    btnCtr.eventMode = 'static';
    btnCtr.cursor = 'pointer';
    btnCtr.on('pointertap', () => {
      if (relicId) {
        run.addRelic(relicId);
        run.save();
      }
      layer.destroy({ children: true });
      // 刷新地图状态（路径/可用节点/可达节点均变化）
      this.refreshMapState();
    });
    layer.addChild(btnCtr);

    this.addChild(layer);
  }

  /** 重算路径/可用/可达集并重建地图内容 */
  private refreshMapState(): void {
    const run = this.game.run!;
    this.availableIds = run.availableNodes();
    this.pathIds = run.currentNode >= 0 ? findPath(run.map.nodes, run.currentNode) : new Set();
    this.reachableIds = this.computeReachable();
    this.buildMapContent();
  }

  // ---- 节点点击分发 ----
  private onNodeTap(node: MapNode): void {
    if (!this.availableIds.includes(node.id)) return;
    sfx('click');
    const run = this.game.run!;
    run.moveTo(node.id);
    run.save();

    switch (node.type) {
      case 'combat': {
        const rng = new RNG(run.seed * 31 + node.id);
        this.game.goto('combat', { enemies: encounterPool('normal', rng), kind: 'normal' });
        break;
      }
      case 'elite': {
        const rng = new RNG(run.seed * 31 + node.id);
        this.game.goto('combat', { enemies: encounterPool('elite', rng), kind: 'elite' });
        break;
      }
      case 'boss':
        this.game.goto('combat', { enemies: [BOSS_ID], kind: 'boss' });
        break;
      case 'treasure':
        // 内联奖励 → 面板确认后刷新继续地图选节点
        this.showTreasureReward(node.id);
        break;
      case 'rest':
        this.game.goto('rest');
        break;
      case 'shop':
        this.game.goto('shop');
        break;
      case 'event':
        this.game.goto('event');
        break;
    }
  }

  // ---- 每帧 ----
  override update(dt: number): void {
    this.t += dt;
    this.mapLayer.y = Math.round(this.scrollY);

    if (this.game.run) {
      const run = this.game.run;
      this.hpText.text = `HP ${run.hp}/${run.maxHp}`;
      this.goldText.text = `${run.gold}`;
      this.floorText.text = `第 ${run.floor || 1} 层`;
      this.deckLabel.text = `卡组 ${run.deck.length}`;
    }

    // 小头闪烁
    if (this.miniHead && !this.miniHead.destroyed) {
      this.miniHead.alpha = 0.5 + Math.sin(this.t * 4) * 0.5;
    }

    // 可用节点呼吸放大 + 金环脉冲
    const pulse = 1 + Math.sin(this.t * 3) * 0.08;
    const ringAlpha = 0.5 + Math.sin(this.t * 3.5) * 0.5;
    for (const id of this.availableIds) {
      const ctr = this.nodeCtrs.get(id);
      if (ctr && !ctr.destroyed) ctr.scale.set(pulse);
      const ring = this.nodeRings.get(id);
      if (ring && !ring.destroyed) ring.alpha = ringAlpha;
    }
  }
}
