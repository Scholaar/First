// ---------- 卡牌 ----------
export type CardType = 'attack' | 'skill' | 'power';
export type Rarity = 'starter' | 'common' | 'uncommon' | 'rare';
export type TargetMode = 'enemy' | 'allEnemies' | 'self';
export type CharacterId = 'knight' | 'assassin' | 'mage';
export type CardOwner = CharacterId | 'neutral';
export type CharacterComplexity = '易上手' | '需规划' | '高策略';

export interface CardDef {
  id: string;
  name: string;
  owner: CardOwner;
  type: CardType;
  rarity: Rarity;
  cost: number;            // 升级不改费的卡填相同值
  upCost?: number;         // 升级后费用（可选）
  target: TargetMode;
  exhaust?: boolean;       // 消耗
  noExhaustWhenUpgraded?: boolean;
  preservesFocus?: boolean; // 升级后不再消耗（配合 exhaust: true）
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
  attack: (targetUid: number | 'all', dmg: number, times?: number, fx?: FxKind) => number; // 返回实际总伤害（reaper 治疗用）
  gainBlock: (amount: number) => void;
  applyStatus: (target: number | 'player' | 'all', st: StatusId, amount: number) => void;
  draw: (n: number) => void;
  gainEnergy: (n: number) => void;
  heal: (n: number) => void;
  loseHp: (n: number) => void;                  // 直接失去HP（无视格挡）
  blockValue: () => number;                     // 玩家当前格挡值（bodySlam/entrench 用）
  exhaustRandomHand: (n: number) => void;       // 随机消耗 n 张手牌
  exhaustCard: (uid: number) => void;           // 消耗指定手牌
  exhaustNonAttacks: () => number;              // 消耗全部非攻击手牌，返回张数（secondWind 用）
  upgradeRandomHand: () => void;                // 随机升级 1 张未升级手牌（战斗内）
  doubleStatus: (st: StatusId) => void;         // 玩家指定状态层数翻倍（limitBreak/entrench 类）
  playerStatus: (st: StatusId) => number;       // 玩家状态层数（heavyBlade 用）
  maxHpValue: () => number;                     // 玩家最大生命值（治疗药水按百分比回复用）
  isDead: (uid: number) => boolean;             // 目标是否已死亡（feed 用）
  targetStatus: (st: StatusId) => number;
  comboValue: () => number;
  gainFocus: (amount: number) => void;
  wasFocusDiscounted: () => boolean;
  targetUid?: number;                           // 指向性卡的目标
}

// ---------- 状态 ----------
export type CharacterPassiveDef =
  | { kind: 'firstBlockBonus'; name: string; desc: string; amount: number }
  | { kind: 'firstSingleAttackPoison'; name: string; desc: string; amount: number }
  | { kind: 'firstBurnDraw'; name: string; desc: string; cards: number };

export type CharacterSkillDef =
  | { kind: 'warCry'; id: 'warCry'; name: string; desc: string; target: 'self'; block: number; energy: number }
  | { kind: 'poisonCatalyst'; id: 'poisonCatalyst'; name: string; desc: string; target: 'enemy' }
  | { kind: 'burnDetonate'; id: 'burnDetonate'; name: string; desc: string; target: 'enemy'; multiplier: number };

export interface CharacterDef {
  id: CharacterId;
  name: string;
  maxHp: number;
  complexity: CharacterComplexity;
  tags: [string, string, string];
  summary: string;
  starterDeck: string[];
  starterRelic: string;
  passive: CharacterPassiveDef;
  skill: CharacterSkillDef;
  skillChargeMax: 6;
  skillChargeStart: 3;
}

export type ActionBlockReason =
  | 'combatOver' | 'notInHand' | 'energy' | 'noEnemy' | 'invalidTarget'
  | 'skillCharge' | 'skillUsed' | 'requiresPoison' | 'requiresBurn';
export interface ActionAvailability { ok: boolean; reason?: ActionBlockReason; }

export type StatusId = 'strength' | 'dexterity' | 'weak' | 'vulnerable' | 'poison' | 'burn' | 'regen' | 'thorns' | 'ritual' | 'metallicize' | 'barricade' | 'demonForm';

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
  // 返回下一招（AI）。self 含 moveHistory/phase/hp 供决策；allies = 场上其余存活敌人（Boss 召唤判定用）
  nextMove: (self: EnemyState, rng: RngLike, allies?: EnemyState[]) => EnemyMove;
  // 入场钩子（战斗开始或被召唤时调用；石像守卫开局荆棘用）
  onSpawn?: (ctx: EnemyCtx) => void;
  // 受伤后行动前重新掷定意图，供分裂/转阶类敌人使用
  reassessOnHpChange?: boolean;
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
  | { kind: 'skillCharge'; value: number; max: number }
  | { kind: 'combo'; value: number }
  | { kind: 'focus'; value: number }
  | { kind: 'characterPassive'; characterId: CharacterId; targetUid?: number }
  | { kind: 'characterSkill'; characterId: CharacterId; skillId: string; targetUid?: number }
  | { kind: 'goldGained'; amount: number; total: number }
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
  onPickup?: (run: RunLike) => void;  // 拾取时立即触发（黄金神像）
  shopDiscount?: number;   // 0.8 = 8折
  restBonus?: boolean;     // 篝火休息额外+10HP
  goldBonus?: number;      // 战斗奖励额外金币
  // 声明式战斗数值：combat.ts 通用读取，避免在引擎里特判遗物 id
  firstTurnEnergy?: number;    // 每场战斗第1回合额外能量（灰烬纹章）
  firstTurnExtraDraw?: number; // 每场战斗第1回合额外抽牌（疾行之靴）
  maxEnergyBonus?: number;     // 能量上限加成（能量核心）
  strengthBonus?: number;      // 玩家获得正向力量时额外+N（泰坦之握）
  firstAttackPoison?: number;
  firstPoisonKillGold?: number;
  starterOnly?: boolean;  // 每场战斗第一张攻击牌附加中毒N（蛇毒指环）
}

// ---------- 药水 ----------
export interface PotionDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  needsTarget: boolean;
  usableOutside?: boolean;  // 战斗外也可使用（场景层直接调 run.heal 等）
  use: (ctx: EffectCtx) => void;
}

// ---------- 地图 ----------
export type NodeType = 'combat' | 'elite' | 'event' | 'rest' | 'shop' | 'treasure' | 'boss';
export interface MapNode { id: number; row: number; col: number; type: NodeType; next: number[]; }
export interface GameMap { nodes: MapNode[]; rows: number; }

// ---------- 事件 ----------
export interface EventChoice {
  text: string;
  result: string;
  apply: (run: RunLike, rng: RngLike) => void;
  available?: (run: RunLike) => boolean;
  cardAction?: 'upgrade' | 'remove';
}
export interface EventDef { id: string; name: string; desc: string; choices: EventChoice[]; }

// ---------- 单局状态（run.ts 实现类，这里是接口给 data 层用） ----------
export interface RunLike {
  characterId: CharacterId;
  hp: number; maxHp: number; gold: number;
  deck: CardInstance[]; relics: string[]; potions: string[];
  addCard(defId: string): void;
  removeCard(uid: number): void;
  addRelic(id: string): void;
  addPotion(id: string): boolean;   // 满3个返回 false
  heal(n: number): void;
  damage(n: number): void;
}
