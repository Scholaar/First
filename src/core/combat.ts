import type {
  CardDef, CardInstance, Combatant, CombatEvent, EffectCtx, EnemyCtx, EnemyDef,
  EnemyMove, EnemyState, FxKind, PotionDef, RelicDef, StatusId,
} from './types';
import type { RNG } from './rng';

export interface CombatPlayerInit {
  hp: number; maxHp: number; deck: CardInstance[]; relics: string[]; potions: string[]; gold: number;
}

export class CombatEngine {
  player: Combatant & { energy: number; maxEnergy: number };
  enemies: EnemyState[] = [];
  hand: CardInstance[] = [];
  drawPile: CardInstance[] = [];
  discardPile: CardInstance[] = [];
  exhaustPile: CardInstance[] = [];
  potions: string[];
  turn = 0;
  goldStolen = 0;
  over: 'win' | 'lose' | null = null;

  private events: CombatEvent[] = [];
  private uidNext = 1000;
  // 已掷定的招式 + 掷定时的 HP（行动前 HP 有变则重新决策）
  private moves = new Map<number, { move: EnemyMove; hp: number }>();
  private relics: string[];
  // 蛇毒指环：本场战斗第一张攻击牌附加的中毒层数（start() 时按遗物聚合，触发后清零）
  private firstAttackPoison = 0;

  constructor(
    private init: CombatPlayerInit,
    enemyIds: string[],
    private rng: RNG,
    private cards: Record<string, CardDef>,
    private enemyDefs: Record<string, EnemyDef>,
    private relicDefs: Record<string, RelicDef>,
    private potionDefs: Record<string, PotionDef> = {},
  ) {
    this.player = { hp: init.hp, maxHp: init.maxHp, block: 0, statuses: {}, energy: 3, maxEnergy: 3 };
    this.potions = [...init.potions];
    this.relics = [...init.relics];
    this.drawPile = rng.shuffle(init.deck);
    for (const id of enemyIds) this.spawn(id, true);
  }

  // ---------- 公共 API ----------

  start(): void {
    this.emit({
      kind: 'combatStart',
      enemies: this.enemies.map(e => ({ uid: e.uid, defId: e.defId, hp: e.hp, maxHp: e.maxHp })),
    });
    for (const e of this.enemies) this.enemyDefs[e.defId]?.onSpawn?.(this.makeEnemyCtx(e));
    for (const e of this.enemies) this.rollIntent(e);
    // 声明式遗物数值：能量上限加成 / 首张攻击牌附毒 flag（在首回合开始前生效）
    for (const rid of this.relics) {
      const def = this.relicDefs[rid];
      if (!def) continue;
      if (def.maxEnergyBonus) this.player.maxEnergy += def.maxEnergyBonus;
      if (def.firstAttackPoison) this.firstAttackPoison += def.firstAttackPoison;
    }
    for (const rid of this.relics) this.relicDefs[rid]?.onCombatStart?.(this.makeCtx());
    this.startPlayerTurn();
  }

  // 意图伤害预览：基础值 + 敌人力量，×虚弱0.75 ×玩家易伤1.5，向下取整（多段攻击为单段值）
  previewIntentDamage(enemy: EnemyState): number {
    if (enemy.intent.dmg === undefined) return 0;
    let amount = enemy.intent.dmg + (enemy.statuses.strength ?? 0);
    if (enemy.statuses.weak) amount *= 0.75;
    if (this.player.statuses.vulnerable) amount *= 1.5;
    return Math.max(0, Math.floor(amount));
  }

  canPlay(uid: number): boolean {
    if (this.over) return false;
    const card = this.hand.find(c => c.uid === uid);
    if (!card) return false;
    const def = this.cards[card.defId];
    if (!def) return false;
    if (this.player.energy < this.costOf(card)) return false;
    if (def.target === 'enemy' && !this.enemies.some(e => e.hp > 0)) return false;
    return true;
  }

  playCard(uid: number, targetUid?: number): boolean {
    if (!this.canPlay(uid)) return false;
    const card = this.hand.find(c => c.uid === uid)!;
    const def = this.cards[card.defId];
    if (def.target === 'enemy') {
      const t = targetUid !== undefined ? this.enemies.find(e => e.uid === targetUid) : undefined;
      if (!t || t.hp <= 0) return false;
    }
    this.player.energy -= this.costOf(card);
    this.emit({ kind: 'energy', value: this.player.energy });
    this.hand = this.hand.filter(c => c.uid !== uid);
    this.emit({ kind: 'playCard', card, targetUid });
    def.play(this.makeCtx(targetUid, card));
    // 蛇毒指环：本场战斗第一张攻击牌附加中毒（单体攻击→打出目标；群体攻击→所有存活敌人）
    if (def.type === 'attack' && this.firstAttackPoison > 0) {
      const n = this.firstAttackPoison;
      this.firstAttackPoison = 0;
      if (def.target === 'allEnemies') {
        for (const e of this.enemies) if (e.hp > 0) this.addStatus(e, e.uid, 'poison', n);
      } else {
        const t = this.enemies.find(e => e.uid === targetUid);
        if (t && t.hp > 0) this.addStatus(t, t.uid, 'poison', n);
      }
    }
    if (def.type === 'power') {
      // 能力牌：打出后直接移除，不进任何牌堆
    } else if (def.exhaust && !(card.upgraded && def.noExhaustWhenUpgraded)) {
      this.exhaustPile.push(card);
      this.emit({ kind: 'exhaust', card });
    } else {
      this.discardPile.push(card);
      this.emit({ kind: 'discard', card });
    }
    return true;
  }

  usePotion(index: number, targetUid?: number): boolean {
    if (this.over) return false;
    const pid = this.potions[index];
    if (!pid) return false;
    const def = this.potionDefs[pid];
    if (!def) return false;
    if (def.needsTarget) {
      const t = targetUid !== undefined ? this.enemies.find(e => e.uid === targetUid) : undefined;
      if (!t || t.hp <= 0) return false;
    }
    this.potions.splice(index, 1);
    def.use(this.makeCtx(targetUid));
    return true;
  }

  endTurn(): void {
    if (this.over) return;
    // 弃掉手牌
    for (const card of this.hand) {
      this.discardPile.push(card);
      this.emit({ kind: 'discard', card });
    }
    this.hand = [];
    // 玩家回合结束状态结算
    this.endOfTurnStatuses(this.player, 'player');
    if (this.over) return;
    // 敌人行动
    this.enemyTurn();
    if (this.over) return;
    // 新回合
    this.startPlayerTurn();
  }

  drain(): CombatEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ---------- 内部实现 ----------

  private emit(ev: CombatEvent): void { this.events.push(ev); }

  private costOf(card: CardInstance): number {
    const def = this.cards[card.defId];
    return card.upgraded && def.upCost !== undefined ? def.upCost : def.cost;
  }

  private spawn(defId: string, initial = false): EnemyState {
    const def = this.enemyDefs[defId];
    const state: EnemyState = {
      uid: this.uidNext++,
      defId,
      hp: 0,
      maxHp: this.rng.int(def.maxHp[0], def.maxHp[1]),
      block: 0,
      statuses: {},
      intent: { kind: 'unknown' },
      moveHistory: [],
      phase: 0,
    };
    state.hp = state.maxHp;
    this.enemies.push(state);
    if (!initial) {
      this.emit({ kind: 'summon', uid: state.uid, defId, hp: state.hp, maxHp: state.maxHp });
      def.onSpawn?.(this.makeEnemyCtx(state));
      this.rollIntent(state);
    }
    return state;
  }

  private static readonly BOSS_PHASE_NAMES = ['深渊苏醒', '深渊震怒', '深渊狂暴'];

  // Boss 阶段随 HP 单向推进：>66% 阶段0；>33% 阶段1；其余阶段2。提升时发 phase 事件
  private updateBossPhase(enemy: EnemyState): void {
    const phase = enemy.hp > enemy.maxHp * 0.66 ? 0 : enemy.hp > enemy.maxHp * 0.33 ? 1 : 2;
    if (phase > enemy.phase) {
      enemy.phase = phase;
      this.emit({ kind: 'phase', uid: enemy.uid, phase, name: CombatEngine.BOSS_PHASE_NAMES[phase] });
    }
  }

  private rollIntent(enemy: EnemyState): void {
    const def = this.enemyDefs[enemy.defId];
    if (def.kind === 'boss') this.updateBossPhase(enemy);
    const allies = this.enemies.filter(e => e.hp > 0 && e.uid !== enemy.uid);
    const move = def.nextMove(enemy, this.rng, allies);
    this.moves.set(enemy.uid, { move, hp: enemy.hp });
    enemy.intent = move.intent;
    this.emit({ kind: 'intent', uid: enemy.uid, intent: move.intent });
  }

  private startPlayerTurn(): void {
    this.turn++;
    this.emit({ kind: 'turnStart', who: 'player', turn: this.turn });
    if (this.player.block > 0 && !this.player.statuses.barricade) { // 街垒：不清格挡
      this.player.block = 0;
      this.emit({ kind: 'block', target: 'player', amount: 0, total: 0 });
    }
    // 恶魔形态：回合开始获得等量力量
    const demon = this.player.statuses.demonForm ?? 0;
    if (demon > 0) this.addStatus(this.player, 'player', 'strength', demon);
    this.player.energy = this.player.maxEnergy;
    // 灰烬纹章类：第1回合额外能量
    if (this.turn === 1) {
      for (const rid of this.relics) this.player.energy += this.relicDefs[rid]?.firstTurnEnergy ?? 0;
    }
    this.emit({ kind: 'energy', value: this.player.energy });
    for (const rid of this.relics) this.relicDefs[rid]?.onTurnStart?.(this.makeCtx());
    // 疾行之靴类：第1回合额外抽牌
    let drawN = 5;
    if (this.turn === 1) {
      for (const rid of this.relics) drawN += this.relicDefs[rid]?.firstTurnExtraDraw ?? 0;
    }
    this.draw(drawN);
  }

  private draw(n: number): void {
    for (let i = 0; i < n; i++) {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) return;
        this.drawPile = this.rng.shuffle(this.discardPile);
        this.discardPile = [];
        this.emit({ kind: 'shuffle' });
      }
      // 牌堆顶 = 数组末尾；新抽的牌插到手牌头部（手牌保持牌堆内的先后顺序）
      const card = this.drawPile.pop()!;
      this.hand.unshift(card);
      this.emit({ kind: 'draw', card });
    }
  }

  private makeCtx(targetUid?: number, card?: CardInstance): EffectCtx {
    const up = card?.upgraded ?? false;
    const def = card ? this.cards[card.defId] : undefined;
    return {
      up,
      targetUid,
      n: (key: string) => (def ? def.v[key][up ? 1 : 0] : 0),
      attack: (target, dmg, times = 1, fx = 'slash') => {
        let total = 0;
        for (let i = 0; i < times; i++) {
          if (this.over) return total;
          if (target === 'all') {
            for (const e of this.enemies) {
              if (this.over) break;
              if (e.hp > 0) total += this.dealDamage(this.player, e, dmg, fx);
            }
          } else {
            const e = this.enemies.find(x => x.uid === target);
            if (e && e.hp > 0) total += this.dealDamage(this.player, e, dmg, fx);
          }
        }
        return total;
      },
      gainBlock: (amount) => {
        const total = amount + (this.player.statuses.dexterity ?? 0);
        this.player.block += Math.max(0, total);
        this.emit({ kind: 'block', target: 'player', amount: Math.max(0, total), total: this.player.block });
      },
      applyStatus: (target, st, amount) => {
        if (target === 'player') this.addStatus(this.player, 'player', st, amount);
        else if (target === 'all') {
          for (const e of this.enemies) if (e.hp > 0) this.addStatus(e, e.uid, st, amount);
        } else {
          const e = this.enemies.find(x => x.uid === target);
          if (e && e.hp > 0) this.addStatus(e, e.uid, st, amount);
        }
      },
      draw: (n) => this.draw(n),
      gainEnergy: (n) => {
        this.player.energy += n;
        this.emit({ kind: 'energy', value: this.player.energy });
      },
      heal: (n) => this.heal(this.player, 'player', n),
      loseHp: (n) => this.loseHp(this.player, 'player', n, 'none'),
      blockValue: () => this.player.block,
      exhaustRandomHand: (n) => {
        for (let i = 0; i < n; i++) {
          if (this.hand.length === 0) return;
          this.exhaustFromHand(this.rng.pick(this.hand));
        }
      },
      exhaustCard: (uid) => {
        const c = this.hand.find(x => x.uid === uid);
        if (c) this.exhaustFromHand(c);
      },
      exhaustNonAttacks: () => {
        const targets = this.hand.filter(c => this.cards[c.defId]?.type !== 'attack');
        for (const c of targets) this.exhaustFromHand(c);
        return targets.length;
      },
      upgradeRandomHand: () => {
        const candidates = this.hand.filter(c => !c.upgraded);
        if (candidates.length === 0) return;
        this.rng.pick(candidates).upgraded = true;
      },
      doubleStatus: (st) => {
        const cur = this.player.statuses[st] ?? 0;
        if (cur > 0) this.addStatus(this.player, 'player', st, cur);
      },
      playerStatus: (st) => this.player.statuses[st] ?? 0,
      maxHpValue: () => this.player.maxHp,
      isDead: (uid) => {
        const e = this.enemies.find(x => x.uid === uid);
        return !e || e.hp <= 0;
      },
    };
  }

  private exhaustFromHand(card: CardInstance): void {
    this.hand = this.hand.filter(c => c.uid !== card.uid);
    this.exhaustPile.push(card);
    this.emit({ kind: 'exhaust', card });
  }

  private makeEnemyCtx(enemy: EnemyState): EnemyCtx {
    return {
      self: enemy,
      attackPlayer: (dmg, times = 1, fx = 'slash') => {
        for (let i = 0; i < times; i++) {
          if (this.over || enemy.hp <= 0) return;
          this.dealDamage(enemy, this.player, dmg, fx);
        }
      },
      gainBlock: (n) => {
        const total = Math.max(0, n + (enemy.statuses.dexterity ?? 0));
        enemy.block += total;
        this.emit({ kind: 'block', target: enemy.uid, amount: total, total: enemy.block });
      },
      applyToPlayer: (st, n) => this.addStatus(this.player, 'player', st, n),
      applyToSelf: (st, n) => this.addStatus(enemy, enemy.uid, st, n),
      applyToAllies: (st, n) => {
        for (const e of this.enemies) {
          if (e.hp > 0 && e.uid !== enemy.uid) this.addStatus(e, e.uid, st, n);
        }
      },
      summon: (defId) => { this.spawn(defId); },
      stealGold: (n) => {
        const amount = Math.min(n, this.init.gold - this.goldStolen);
        if (amount <= 0) return;
        this.goldStolen += amount;
        this.emit({ kind: 'goldStolen', amount });
      },
      heal: (n) => this.heal(enemy, enemy.uid, n),
    };
  }

  private addStatus(who: Combatant, ref: 'player' | number, st: StatusId, amount: number): void {
    // 泰坦之握：玩家获得正向力量时额外加成（仅玩家、仅正增量）
    if (who === this.player && st === 'strength' && amount > 0) {
      for (const rid of this.relics) amount += this.relicDefs[rid]?.strengthBonus ?? 0;
    }
    who.statuses[st] = (who.statuses[st] ?? 0) + amount;
    this.emit({ kind: 'status', target: ref, status: st, amount, total: who.statuses[st]! });
  }

  private dealDamage(source: Combatant, target: Combatant, base: number, fx: FxKind): number {
    const targetRef: 'player' | number = target === this.player ? 'player' : (target as EnemyState).uid;
    const str = source.statuses.strength ?? 0;
    let amount = (base + str);
    if (target.statuses.vulnerable) amount *= 1.5;
    if (source.statuses.weak) amount *= 0.75;
    amount = Math.max(0, Math.floor(amount));
    const blocked = Math.min(target.block, amount);
    target.block -= blocked;
    const hpBefore = Math.max(0, target.hp);
    const hpLoss = amount - blocked;
    target.hp -= hpLoss;
    this.emit({ kind: 'damage', target: targetRef, amount, blocked, hpAfter: target.hp, fx });
    // 荆棘反弹（不受力量/虚弱/易伤影响，走格挡）
    const thorns = target.statuses.thorns ?? 0;
    if (thorns > 0 && source.hp > 0) {
      const srcRef: 'player' | number = source === this.player ? 'player' : (source as EnemyState).uid;
      const tBlocked = Math.min(source.block, thorns);
      source.block -= tBlocked;
      source.hp -= thorns - tBlocked;
      this.emit({ kind: 'damage', target: srcRef, amount: thorns, blocked: tBlocked, hpAfter: source.hp, fx: 'none' });
      this.checkDeath(source);
    }
    this.checkDeath(target);
    // 实际伤害 = 穿透格挡的 HP 损失（不计溢出斩杀部分）
    return Math.min(hpLoss, hpBefore);
  }

  private loseHp(who: Combatant, ref: 'player' | number, n: number, fx: FxKind): void {
    if (n <= 0 || who.hp <= 0) return;
    who.hp -= n;
    this.emit({ kind: 'damage', target: ref, amount: n, blocked: 0, hpAfter: who.hp, fx });
    this.checkDeath(who);
  }

  private heal(who: Combatant, ref: 'player' | number, n: number): void {
    if (n <= 0 || who.hp <= 0) return;
    const before = who.hp;
    who.hp = Math.min(who.maxHp, who.hp + n);
    this.emit({ kind: 'heal', target: ref, amount: who.hp - before, hpAfter: who.hp });
  }

  private checkDeath(who: Combatant): void {
    if (this.over) return;
    if (who === this.player) {
      if (this.player.hp <= 0) {
        this.player.hp = 0;
        this.over = 'lose';
        this.emit({ kind: 'lose' });
      }
      return;
    }
    const enemy = who as EnemyState;
    if (enemy.hp <= 0) {
      // moves 里仍有记录说明尚未发过 die，保证 die 只发一次
      if (this.moves.has(enemy.uid)) {
        this.moves.delete(enemy.uid);
        this.emit({ kind: 'die', uid: enemy.uid });
      }
      if (this.enemies.every(e => e.hp <= 0)) {
        this.over = 'win';
        this.emit({ kind: 'win' });
      }
    }
  }

  private enemyTurn(): void {
    this.emit({ kind: 'turnStart', who: 'enemy', turn: this.turn });
    // 快照：本回合中被召唤的新敌人不在当回合行动
    for (const enemy of [...this.enemies]) {
      if (this.over) return;
      if (enemy.hp <= 0) continue;
      if (enemy.block > 0 && !enemy.statuses.barricade) { // 敌人在自己行动前清格挡（街垒除外）
        enemy.block = 0;
        this.emit({ kind: 'block', target: enemy.uid, amount: 0, total: 0 });
      }
      // 掷定意图后 HP 有变（本回合挨打）且敌人声明 reassessOnHpChange → 行动前重新决策：
      // 史莱姆分裂 / Boss 阶段切换即时生效；随机 AI 敌人不重掷，显示意图必须兑现
      const rec = this.moves.get(enemy.uid);
      if (rec && rec.hp !== enemy.hp && this.enemyDefs[enemy.defId]?.reassessOnHpChange) this.rollIntent(enemy);
      const move = this.moves.get(enemy.uid)?.move;
      if (move) {
        this.emit({ kind: 'enemyMove', uid: enemy.uid, moveId: move.id });
        move.act(this.makeEnemyCtx(enemy));
        enemy.moveHistory.push(move.id);
      }
      if (this.over) return;
      if (enemy.hp > 0) {
        this.endOfTurnStatuses(enemy, enemy.uid);
      }
      if (this.over) return;
      if (enemy.hp > 0) {
        this.rollIntent(enemy);
      }
    }
  }

  private endOfTurnStatuses(who: Combatant, ref: 'player' | number): void {
    const st = who.statuses;
    // 中毒：扣 HP=层数（无视格挡），再减 1 层
    if (st.poison && who.hp > 0) {
      this.loseHp(who, ref, st.poison, 'poison');
      st.poison -= 1;
      this.emit({ kind: 'status', target: ref, status: 'poison', amount: -1, total: Math.max(0, st.poison) });
      if (st.poison <= 0) delete st.poison;
    }
    // 灼烧：扣 HP=层数，不衰减
    if (st.burn && who.hp > 0) {
      this.loseHp(who, ref, st.burn, 'fire');
    }
    // 再生：回 HP=层数，再减 1 层
    if (st.regen && who.hp > 0) {
      this.heal(who, ref, st.regen);
      st.regen -= 1;
      this.emit({ kind: 'status', target: ref, status: 'regen', amount: -1, total: Math.max(0, st.regen) });
      if (st.regen <= 0) delete st.regen;
    }
    // 虚弱/易伤衰减
    if (st.weak) {
      st.weak -= 1;
      this.emit({ kind: 'status', target: ref, status: 'weak', amount: -1, total: Math.max(0, st.weak) });
      if (st.weak <= 0) delete st.weak;
    }
    if (st.vulnerable) {
      st.vulnerable -= 1;
      this.emit({ kind: 'status', target: ref, status: 'vulnerable', amount: -1, total: Math.max(0, st.vulnerable) });
      if (st.vulnerable <= 0) delete st.vulnerable;
    }
    // 仪式：回合结束获得等量力量
    if (st.ritual && who.hp > 0) {
      this.addStatus(who, ref, 'strength', st.ritual);
    }
    // 金属化：回合结束获得等量格挡
    if (st.metallicize && who.hp > 0) {
      who.block += st.metallicize;
      this.emit({ kind: 'block', target: ref, amount: st.metallicize, total: who.block });
    }
  }
}
