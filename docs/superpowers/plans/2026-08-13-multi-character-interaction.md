# 像素尖塔：多角色与桌面交互完善实施计划

> 日期：2026-08-13
> 状态：方案已完成 `/grilling` 审核；本文仅为实施计划，尚未开始功能实现。

## 1. 目标

在不改变现有地图、敌人和 Boss 主流程的前提下，交付三个可从开局选择、机制和美术均明确不同的角色：

- **灰烬骑士**：力量、格挡、自伤；易上手。
- **蛇影刺客**：中毒、连击、抽牌；需规划。
- **烬火秘法师**：灼烧、聚能、能量调度；高策略。

同时完善桌面端鼠标交互：

- 卡牌同时支持拖拽出牌与点击选牌。
- 单体卡牌支持“点击卡牌 → 点击敌人”。
- 自身/全体卡牌支持二次点击确认。
- 角色技能、卡牌、药水的合法目标和不可用原因明确可见。
- 弹窗阻止点击穿透；危险操作有确认。
- 状态、意图、遗物、药水、角色能力的悬停说明完整且不越界。
- 动画期间统一锁定输入并防止重复操作。

## 2. 已批准范围

### 2.1 包含

1. 三个角色默认全部开放。
2. 每个角色具有独立的：
   - 最大生命值
   - 初始牌组
   - 专属卡池
   - 被动能力
   - 主动技能
   - 初始遗物
   - 战斗精灵、头像、选角立绘和技能图标
3. 统一技力系统：
   - 上限 6
   - 每场战斗初始 3
   - 每成功打出一张牌获得 1
   - 主动技能消耗 6
   - 每回合最多使用一次
   - 技力不跨战斗保存
4. 严格卡池隔离：当前角色专属牌 + 中立牌。
5. 在现有 42 张卡基础上新增 18 张卡。
6. 单存档槽；局内不可换角色；新局覆盖需确认；旧存档迁移为灰烬骑士。
7. 仅支持桌面浏览器和鼠标操作。
8. 现有测试继续通过，并为新核心规则补齐单元测试。

### 2.2 不包含

- 手机或平板触屏兼容
- 竖屏或移动端专用布局
- 任何键盘快捷键
- 角色等级、经验、解锁条件或局外成长
- 多存档槽
- 难度选择
- 角色皮肤、换装或逐帧行走动画
- 第四个角色
- 角色专属地图、敌人或 Boss

### 2.3 键盘输入约束

生产游戏不得新增 `keydown`、`keyup` 等游戏快捷键监听。现有开发画廊若仍保留键盘导航，应改为鼠标按钮，确保项目中不存在与已批准规则冲突的键盘操作入口。

## 3. 当前基线与工作区保护

计划编写时的基线：

- `npm test`：9 个测试文件、66 项测试通过。
- `npm run build`：TypeScript 检查与 Vite 生产构建通过。
- 当前工作区已有与本功能无关、尚未提交的部署改动：
  - `README.md`
  - `vite.config.ts`
  - `deploy/`
  - `docs/nginx-deployment.md`

实施期间不得覆盖、回退或混入重构上述部署改动。每个里程碑开始和结束均运行：

```bash
git status --short
npm test
npm run build
```

## 4. 核心数据设计

### 4.1 新增类型

在 `src/core/types.ts` 中增加：

```ts
export type CharacterId = 'knight' | 'assassin' | 'mage';
export type CardOwner = CharacterId | 'neutral';
export type CharacterComplexity = '易上手' | '需规划' | '高策略';
```

`CardDef` 新增：

```ts
owner: CardOwner;
preservesFocus?: boolean; // 仅“聚能”牌使用；打出后不消耗已有聚能
```

新增声明式角色定义，数据层只描述规则，核心层负责执行：

```ts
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
```

被动和技能使用可辨识联合类型，避免核心层按中文名或任意字符串判断：

```ts
export type CharacterPassiveDef =
  | { kind: 'firstBlockBonus'; name: string; desc: string; amount: number }
  | { kind: 'firstSingleAttackPoison'; name: string; desc: string; amount: number }
  | { kind: 'firstBurnDraw'; name: string; desc: string; cards: number };

export type CharacterSkillDef =
  | { kind: 'warCry'; id: 'warCry'; name: string; desc: string; target: 'self'; block: number; energy: number }
  | { kind: 'poisonCatalyst'; id: 'poisonCatalyst'; name: string; desc: string; target: 'enemy' }
  | { kind: 'burnDetonate'; id: 'burnDetonate'; name: string; desc: string; target: 'enemy'; multiplier: number };
```

`RunLike` 增加只读语义字段 `characterId`，使事件奖励能根据角色过滤卡池。

### 4.2 角色定义文件

新增 `src/data/characters.ts`，导出：

```ts
export const DEFAULT_CHARACTER_ID: CharacterId = 'knight';
export const CHARACTERS: Record<CharacterId, CharacterDef> = { ... };
export function characterDef(id: CharacterId): CharacterDef;
```

三名角色的固定数据：

| 角色 | 最大生命 | 复杂度 | 初始遗物 |
|---|---:|---|---|
| 灰烬骑士 | 80 | 易上手 | `ashenEmblem` |
| 蛇影刺客 | 68 | 需规划 | `snakeFangClasp` |
| 烬火秘法师 | 72 | 高策略 | `emberCore` |

初始牌组：

```text
灰烬骑士：打击×5、防御×4、重斩×1
蛇影刺客：刺击×4、闪身×4、淬毒之刃×1、迅斩×1
烬火秘法师：火花×4、奥术屏障×4、烈焰斩×1、聚能×1
```

### 4.3 存档版本

`RunState` 新增：

```ts
saveVersion = 2;
characterId: CharacterId = 'knight';
```

新 API：

```ts
static newRun(characterId: CharacterId = 'knight', seed?: number): RunState;
```

迁移规则：

1. 没有 `saveVersion` 或 `characterId` 的旧存档：补为 `saveVersion: 2`、`characterId: 'knight'`。
2. 非法角色 ID：回退为 `knight`，不删除卡牌、遗物、药水或地图进度。
3. 旧存档中已经存在的跨职业卡牌原样保留；隔离只影响后续生成。
4. 读取成功后按新版格式保存一次，完成惰性迁移。
5. 技力、连击、聚能和“本回合已使用技能”等战斗瞬时状态不写入长期存档。

## 5. 卡池与卡牌清单

### 5.1 现有卡牌归属

#### 中立

- 横扫 `cleave`
- 铁波 `ironWave`
- 剑柄打击 `pommelStrike`
- 耸肩 `shrugItOff`
- 晾衣绳 `clothesline`
- 上勾拳 `uppercut`
- 幽魂护甲 `ghostArmor`
- 战斗专注 `battleTrance`

#### 灰烬骑士专属

- 起始牌：`strike`、`defend`、`bash`
- 坚毅 `trueGrit`
- 武装 `armaments`
- 放血 `bloodletting`
- 全身撞击 `bodySlam`
- 回气 `secondWind`
- 蓄力 `flexMuscle`
- 壁垒 `entrench`
- 巨刃 `heavyBlade`
- 燃心 `inflame`
- 金属化 `metallicize`
- 恶魔形态 `demonForm`
- 街垒 `barricade`
- 献祭 `offering`
- 重锤 `bludgeon`
- 固若金汤 `impervious`

#### 蛇影刺客专属

- 迅斩 `quickSlash`
- 双重打击 `twinStrike`
- 淬毒之刃 `poisonStab`
- 毒雾 `venomMist`
- 仪式匕首 `ritualDagger`
- 吞噬 `feed`
- 收割 `reaper`
- 极限突破 `limitBreak`

#### 烬火秘法师专属

- 烈焰斩 `flameSlash`
- 旋风斩 `whirlwind`
- 震荡波 `shockwave`
- 燃烧契约 `burningPact`
- 地狱之刃 `infernoBlade`
- 再生术 `regenPower`
- 荆棘 `thornsPower`
- 火焰吐息 `fireBreathing`

### 5.2 新增 18 张卡

建议内部 ID：

#### 蛇影刺客

| ID | 名称 | 稀有度 | 费用 | 效果（基础 / 升级） |
|---|---|---|---:|---|
| `assassinStrike` | 刺击 | starter | 1 | 6 / 9 伤害 |
| `assassinDefend` | 闪身 | starter | 1 | 5 / 8 格挡 |
| `backstep` | 后撤步 | common | 1 | 5 / 8 格挡，抽1 |
| `poisonNeedle` | 毒针 | common | 0 | 2 / 4 中毒，消耗 |
| `chainCut` | 连环切 | common | 1 | 4 / 6 伤害×2；连击≥3时额外1次 |
| `smokeScreen` | 烟幕 | common | 1 | 7 / 10 格挡；连击≥2时对所有敌人施加1层虚弱 |
| `pressAdvantage` | 乘胜追击 | uncommon | 1 | 8 / 11 伤害；连击≥2时抽2 |
| `toxicBladeDance` | 毒刃乱舞 | uncommon | 2 | 3伤害×3 / ×4；每次命中后若目标仍存活则施加1中毒 |
| `hundredBladesNight` | 百刃夜行 | rare | 2 | 4 / 5 伤害×4；按当前连击追加，最多3次 |

> “烟幕”本身不选择敌人，因此已批准文案中的“施加1层虚弱”明确落为**对所有存活敌人**。

#### 烬火秘法师

| ID | 名称 | 稀有度 | 费用 | 效果（基础 / 升级） |
|---|---|---|---:|---|
| `mageStrike` | 火花 | starter | 1 | 6 / 9 伤害 |
| `mageDefend` | 奥术屏障 | starter | 1 | 5 / 8 格挡 |
| `focus` | 聚能 | common | 0 | 获得1层聚能并消耗 / 升级后不消耗；本牌不消耗已有聚能 |
| `scorchBolt` | 灼热弹 | common | 1 | 5伤害+3灼烧 / 7伤害+4灼烧 |
| `fireRing` | 火环 | common | 1 | 全体4伤害+1灼烧 / 全体6伤害+2灼烧 |
| `manaShield` | 法力护盾 | common | 1 | 7 / 10 格挡；若实际受到聚能减费，再+5格挡 |
| `emberDrain` | 余烬汲取 | uncommon | 1 | 7 / 10 伤害；目标原本有灼烧则抽2 |
| `moltenCore` | 熔核术 | uncommon | 2 | 10 / 14 伤害+5灼烧；若实际减费，再+3灼烧 |
| `meteorFall` | 流星坠落 | rare | 3 / 2 | 全体18伤害+4灼烧；若实际减费，伤害改为24 |

### 5.3 起始牌排除规则

严格执行“角色起始牌不进入普通奖励池”：当前角色 `starterDeck` 中出现的所有卡牌 ID 均从奖励、商店和随机事件池排除，即使卡牌稀有度不是 `starter`。

按已批准的精确卡牌清单，首版实际可奖励卡数量为：

- 灰烬骑士：23 张
- 蛇影刺客：21 张
- 烬火秘法师：21 张

此前“约23～26张”属于设计阶段估算；实施以已批准的严格排除规则和 18 张新增卡上限为准，不在本阶段额外扩卡。

### 5.4 卡池 API

在 `src/data/cards.ts` 中提供：

```ts
export function eligibleCardIds(
  characterId: CharacterId,
  rarity?: Exclude<Rarity, 'starter'>,
): string[];

export function cardPool(
  rng: RngLike,
  characterId: CharacterId,
  count: number,
): string[];
```

过滤条件：

1. `owner === characterId || owner === 'neutral'`
2. `rarity !== 'starter'`
3. 不在当前角色 `starterDeck` 中
4. 同一次抽取不重复
5. 仍保持 60% common / 30% uncommon / 10% rare；对应稀有度抽空时从其余合法卡补齐

调用点必须全部传入 `run.characterId`：

- `src/scenes/reward.ts`
- `src/scenes/shop.ts`
- `src/data/events.ts`

诅咒祭坛的随机稀有卡也必须调用 `eligibleCardIds(run.characterId, 'rare')`，禁止使用模块级全角色 `RARE_CARDS`。

## 6. 遗物规则

`src/data/relics.ts` 保留：

- `ashenEmblem`：第一回合额外1点能量。

新增：

- `snakeFangClasp` / 蛇牙扣：每场战斗第一名死亡时仍有中毒的敌人额外提供8金币。
- `emberCore` / 余烬核心：第一回合额外抽1张牌。

`RelicDef` 增加声明式字段：

```ts
firstPoisonKillGold?: number;
starterOnly?: boolean;
```

三个初始遗物均标记 `starterOnly: true`、`price: 0`。所有随机遗物来源统一调用一个辅助函数，例如：

```ts
export function availableRewardRelics(owned: string[]): string[];
```

它必须排除 `starterOnly` 和 `price <= 0`，覆盖：

- 精英奖励
- 商店
- 地图宝箱
- “宝箱？”事件

蛇牙扣金币在战斗引擎中记录为 `goldGained`，战斗结束同步回 `RunState`；不得直接修改奖励场景的基础金币区间。

## 7. 战斗规则与结算顺序

### 7.1 新战斗状态

`CombatEngine` 新增公开只读状态：

```ts
skillCharge: number;       // 初始3，上限6
skillUsedThisTurn: boolean;
combo: number;             // 刺客连击；每回合重置
focus: number;             // 法师聚能；跨回合保留，仅被下一张非聚能牌消费
bonusGold: number;         // 蛇牙扣本场获得金币
```

每回合重置：

- `skillUsedThisTurn = false`
- `combo = 0`
- 三种角色被动的“本回合是否触发”标记

聚能不在回合结束时清除。

### 7.2 连击

- 成功打出攻击牌后，在该牌效果结算前将连击加1。
- 多段攻击只加1。
- 非攻击牌、药水和角色技能不增加连击。
- 本回合第三张攻击牌执行时读到的连击值为3。
- 玩家回合开始时重置为0。
- 百刃夜行包含自身提供的连击值。

`EffectCtx` 增加：

```ts
comboValue(): number;
```

### 7.3 聚能

- 每层使下一张非“聚能”牌费用减少1，最低为0。
- 多层全部作用于下一张牌。
- 下一张非聚能牌成功打出后，全部聚能清零。
- 即使下一张牌原费用为0，也会消耗全部聚能，但不视为“实际减费”。
- 取消选择、无效目标、能量不足或其他失败尝试不消耗聚能。
- 角色技能和药水不消耗聚能。
- “聚能”牌本身设置 `preservesFocus: true`，不会消费已有聚能。

`EffectCtx` 增加：

```ts
gainFocus(amount: number): void;
wasFocusDiscounted(): boolean;
```

`CombatEngine.costOf` 拆为公开预览和内部结算：

```ts
cardCost(uid: number): number;
private costBreakdown(card: CardInstance): {
  base: number;
  effective: number;
  focusDiscount: number;
};
```

UI 始终显示当前有效费用，并在实际被聚能减费时用专用颜色提示。

### 7.4 技力

成功打牌的顺序：

1. 完整校验手牌、能量和目标。
2. 计算并扣除有效费用。
3. 记录本次聚能是否实际减费。
4. 若为攻击牌，先增加连击。
5. 从手牌移除并发出 `playCard`。
6. 执行卡牌效果和角色被动。
7. 处理聚能消费。
8. 将技力增加1，最多6。
9. 处理弃牌、消耗或能力牌移除。

药水和角色技能不增加技力。卡牌若造成最终胜利，事件播放器可以直接进入胜利流程；引擎内部状态仍需保持一致，但不得允许胜利动画期间继续操作。

### 7.5 三个被动

#### 灰烬骑士：铁壁

- 每个玩家回合第一次实际获得正数格挡时额外获得2点。
- 卡牌、遗物、金属化和主动技能均可触发。
- 额外2点本身不递归触发。
- 敏捷先作用于原格挡，再追加固定2点。
- 不因“获得0点格挡”消耗触发次数。
- 不屈战吼若为本回合第一次格挡：最终获得14点格挡。

实现时将所有玩家格挡入口收口到 `gainPlayerBlock`，包括当前 `metallicize` 的直接赋值逻辑。

#### 蛇影刺客：淬毒兵刃

- 每回合第一张成功打出的单体攻击牌，在其伤害结算后对仍存活的目标施加2层中毒。
- 多段攻击只触发一次。
- 全体攻击、药水、主动技能不触发。
- 若攻击后目标已经死亡，不触发且不消耗本回合被动次数。

#### 烬火秘法师：余烬回响

- 每回合第一次由玩家效果使任意存活敌人的灼烧层数实际增加时抽1张牌。
- 一张全体灼烧牌最多触发一次。
- 卡牌、药水或遗物来源均可触发；敌人对玩家施加灼烧不触发。
- 主动技能移除灼烧不触发。

需要把“玩家向敌人施加状态”的入口集中，以便区分来源和检测灼烧是否真实增加。

### 7.6 主动技能

新增 API：

```ts
skillAvailability(targetUid?: number): ActionAvailability;
useCharacterSkill(targetUid?: number): boolean;
```

共同校验：

- 战斗未结束
- 技力已满6
- 本回合尚未使用
- 目标合法（若需要）

成功使用时：

1. 技力归零。
2. 标记本回合已使用。
3. 发出角色技能事件。
4. 执行技能效果。
5. 技能不增加技力、不增加连击、不消耗聚能、不占用卡牌能量。

技能效果：

- **不屈战吼**：获得12格挡和1能量；铁壁可使格挡变为14。
- **毒素催化**：仅可选择有中毒的存活敌人；使其直接失去等同当前中毒层数的生命，中毒层数不变。
- **焚火引爆**：仅可选择有灼烧的存活敌人；先移除全部灼烧，再使其直接失去原灼烧两倍生命。

两个伤害技能：

- 无视格挡。
- 不受力量、虚弱和易伤影响。
- 可以击杀并正常触发 `die`、`win` 和蛇牙扣。

### 7.7 行为可用性 API

将只返回布尔值的交互校验扩展为稳定原因码：

```ts
export type ActionBlockReason =
  | 'combatOver'
  | 'notInHand'
  | 'energy'
  | 'noEnemy'
  | 'invalidTarget'
  | 'skillCharge'
  | 'skillUsed'
  | 'requiresPoison'
  | 'requiresBurn';

export interface ActionAvailability {
  ok: boolean;
  reason?: ActionBlockReason;
}
```

新增：

```ts
cardAvailability(uid: number, targetUid?: number): ActionAvailability;
```

保留 `canPlay(uid)` 作为兼容包装，内部委托给新 API。UI 根据原因码显示统一中文反馈，不在核心层硬编码界面文本。

### 7.8 战斗事件流

`CombatEvent` 增加：

```ts
| { kind: 'skillCharge'; value: number; max: number }
| { kind: 'combo'; value: number }
| { kind: 'focus'; value: number }
| { kind: 'characterPassive'; characterId: CharacterId; targetUid?: number }
| { kind: 'characterSkill'; characterId: CharacterId; skillId: string; targetUid?: number }
| { kind: 'goldGained'; amount: number; total: number }
```

场景层据此播放独立技能特效、刷新资源 UI、显示金币变化；不得通过读取事件发生后的最终状态猜测中间动画。

## 8. 美术与场景设计

### 8.1 角色精灵

修改 `src/art/sprites.ts`：

```ts
export interface UnitSprites {
  idle: Texture;
  action: Texture;
  hurt: Texture;
  dead: Texture;
  scale: number;
}

export function characterSprites(id: CharacterId): UnitSprites;
export function enemySprites(defId: string): UnitSprites;
```

三个角色分别制作独立像素画布：

- 灰烬骑士：铁灰重甲、暗红披风、宽刃长剑。
- 蛇影刺客：墨绿兜帽、紫黑轻甲、双短刃。
- 烬火秘法师：深蓝长袍、橙金符文、悬浮火焰。

现有 `heroSprites()` 调用全部迁移到 `characterSprites(run.characterId)`。如需短期兼容，可保留仅返回骑士的已弃用包装，但最终生产调用点不得再依赖它。

### 8.2 头像、选角立绘与技能图标

修改 `src/art/uiArt.ts`，增加：

```ts
export function characterPortrait(id: CharacterId): Texture;
export function characterSelectArt(id: CharacterId): Texture;
export function characterSkillIcon(id: CharacterId): Texture;
```

三种资源必须分别绘制，不能简单将同一张图只换 tint：

- `characterPortrait`：地图、战斗顶部、篝火、结算。
- `characterSelectArt`：选角大卡。
- `characterSkillIcon`：战斗技能按钮。

### 8.3 卡牌插画

`src/art/cardArt.ts` 为18张新卡增加对应 painter，禁止落入通用占位图。新增插画继续使用现有代码绘制像素风和角色主色：刺客为绿/紫，法师为橙/蓝。

### 8.4 角色特效

修改 `src/fx/effects.ts`：

- 骑士：盾形灰烬冲击波。
- 刺客：绿色毒素收缩/催化效果与交叉刀光。
- 法师：目标周围符文环收缩后爆发。

战斗普通攻击仍可复用现有 slash/fire/poison 特效；主动技能必须有可区分的专用组合效果。

### 8.5 场景替换点

至少更新：

- `src/scenes/combat.ts`
- `src/scenes/map.ts`
- `src/scenes/rest.ts`
- `src/scenes/gameover.ts`
- `src/scenes/menu.ts`
- `src/scenes/gallery.ts`（仅开发画廊）

结算画面增加当前角色名称和头像。主菜单有存档时展示存档角色；无存档时默认展示灰烬骑士。

## 9. 角色选择和存档覆盖流程

### 9.1 新场景

新增 `src/scenes/characterSelect.ts`，并在 `src/main.ts` 注册 `characterSelect`。

界面：

- 三张横向角色卡。
- 默认选中灰烬骑士，但不自动开局。
- 选中卡放大约10%、边框发光并显示待机动画。
- 详情区显示最大生命、复杂度、流派标签、被动、技能、初始遗物和技力规则。
- “查看初始牌组”打开预览层。
- 底部只有鼠标按钮：“返回主菜单”“开始征程”。

点击“开始征程”才执行：

```ts
this.game.run = RunState.newRun(selectedCharacterId);
applyDebugStats(this.game.run);
this.game.run.save();
this.game.goto('map');
```

进入选角场景或在角色之间切换不得清除已有存档。

### 9.2 主菜单

修改 `src/scenes/menu.ts`：

- “继续冒险”旁显示：`角色名 · 第N层 · HP/最大HP`；尚未出发显示“尚未出发”。
- 点击“继续冒险”直接载入并进入地图。
- 无存档时，“新的征程”直接进入选角。
- 有存档时，“新的征程”先打开危险确认弹窗：
  - 取消：保留当前进度并关闭。
  - 确认：进入选角，但此时仍不删除存档。
- 最终在选角中点击“开始征程”时由新存档覆盖旧存档。

将当前菜单内的调试模式存取和 `applyDebugStats` 移至可复用模块，例如 `src/core/debug.ts`，供选角场景使用；不改变调试模式现有语义。

### 9.3 初始牌组预览

可复用并扩展 `CardPickOverlay` 的只读模式，或新增 `src/scenes/deckPreviewOverlay.ts`：

- 相同卡牌堆叠并显示数量。
- 悬停显示基础描述及升级变化。
- 明确“关闭”鼠标按钮。
- 点击遮罩关闭。
- 不使用键盘关闭。

## 10. 桌面交互实现规范

### 10.1 卡牌指针状态机

修改 `src/scenes/combat.ts`，将当前“pointerdown 立即进入拖拽”改为区分点击与拖拽：

```ts
private pressedCard: { uid: number; startX: number; startY: number } | null;
private drag: DragState | null;
private selectedCardUid: number | null;
private skillTargeting = false;
private potionTargeting: number | null;
```

使用固定拖拽阈值（建议8个逻辑像素）：

- `pointerdown`：仅记录按下位置。
- 移动超过阈值：进入原有拖拽模式。
- 未超过阈值并释放：视为点击。

点击规则：

- 单体卡：第一次点击选中；点击合法敌人后打出。
- 自身/全体卡：第一次点击选中并展示；第二次点击同一张牌确认打出。
- 点击另一张卡：切换选择。
- 点击战场空白：取消当前卡牌、药水或技能目标选择。
- 鼠标右键：执行同样的取消逻辑。
- 拖拽操作保持现有语义：单体拖到敌人，自身/全体拖过出牌线。

在 `src/engine/app.ts` 对 canvas 的 `contextmenu` 调用 `preventDefault()`，防止右键取消时弹出浏览器菜单。

### 10.2 目标高亮

将单个红框扩展为合法目标集合：

```ts
private setTargetHighlights(
  legal: Set<number>,
  hovered?: number,
): void;
```

- 单体卡：所有存活敌人合法。
- 火焰瓶：所有存活敌人合法。
- 毒素催化：仅有中毒的存活敌人合法。
- 焚火引爆：仅有灼烧的存活敌人合法。
- 合法目标发光；非法目标变暗。
- 鼠标悬停的合法目标使用更强边框。

### 10.3 技能按钮

战斗 UI 固定显示：

- 当前角色技能图标和名称。
- `技力 N/6`。
- 进度槽。
- 未满时灰色；满时发光和轻微脉冲；本回合使用后显示“本回合已使用”。

交互：

- 骑士技能满技力后点击即用。
- 刺客/法师技能满技力后点击进入目标选择。
- 再次点击技能按钮、点击空白或右键取消。
- 没有合法目标时不进入目标模式，直接显示原因。

### 10.4 失败反馈

新增战斗内短暂反馈组件，可放在 `src/scenes/combatFeedback.ts` 或 CombatScene 内部：

- 文本停留约1秒并淡出。
- 对对应卡牌、技能按钮或目标做轻微横向抖动。
- 不打开阻塞弹窗。

原因码映射：

| 原因码 | 文案 |
|---|---|
| `energy` | 能量不足 |
| `noEnemy` | 场上没有可选敌人 |
| `invalidTarget` | 请选择一个合法敌人 |
| `skillCharge` | 技力尚未充满 |
| `skillUsed` | 本回合已经使用过技能 |
| `requiresPoison` | 目标没有中毒 |
| `requiresBurn` | 目标没有灼烧 |
| UI busy | 结算中，请稍候 |

动画锁定期间的重复点击不得改变选择状态或重复调用引擎。

### 10.5 卡牌可用视觉

`CardView.refresh` 改为接收有效费用和可用原因：

- 可用：正常亮度，悬停抬起。
- 能量不足：整体降饱和，费用宝石变红。
- 聚能减费：有效费用使用法师聚能色，并可悬停说明原费用。
- 正在被选中：稳定边框，不依赖悬停。
- 动画锁定：禁止事件并降低交互亮度。

### 10.6 悬停说明

统一格式化辅助函数，建议新增 `src/ui/formatters.ts`：

- `formatCardDescription(card, upgraded)`
- `formatCardUpgradeDiff(def)`
- `formatIntentTooltip(intent, previewDamage)`
- `formatCharacterPassive(character)`
- `formatCharacterSkill(character, charge, used)`
- `actionBlockReasonText(reason)`

更新提示范围：

- 卡牌完整描述、当前有效费用和升级变化。
- 状态名称、层数及结算规则。
- 遗物和药水。
- 敌人意图最终预计单段伤害和次数。
- 角色头像/被动与技能按钮。
- 不可用项目的具体原因。

`showTip` 应基于提示框实际宽高将位置夹在 `0..VW`、`0..VH` 内，并优先放在鼠标目标右下；越界时翻转到左侧或上方。

### 10.7 弹窗与点击穿透

新增可复用 `src/ui/confirmOverlay.ts`：

- 全屏遮罩 `eventMode='static'`。
- 遮罩和面板阻止事件传播，不能点击后方场景。
- 明确的确认与取消按钮。
- 危险确认按钮使用红色并写明后果。
- 无键盘监听。
- 危险弹窗点击遮罩默认执行取消，而非确认。

使用位置：

- 主菜单覆盖存档。
- 奖励场景放弃未领取奖励。
- 商店删卡：保留“先选卡、再点删除”的两阶段确认，并强化危险按钮；不得单击卡牌立即删除。
- 若后续场景增加“返回主菜单并放弃未保存战斗”的入口，必须复用该确认层；本阶段不额外增加战斗返回菜单按钮。

奖励场景新增 `hasUnclaimedRewards()`：点击继续或跳过卡牌时，如果仍有可领取的卡牌、遗物或可容纳的药水，先列出将放弃的内容并确认。

## 11. 分里程碑实施任务

每个任务遵循：先写失败测试 → 实现最小代码 → 跑目标测试 → 跑全量测试 → 构建 → 再进入下一任务。

---

# 里程碑一：多角色数据基础

## Task 1：角色类型与角色定义

**修改：**

- `src/core/types.ts`
- `src/data/characters.ts`（新建）
- `src/data/characters.test.ts`（新建）

**测试先行：**

- 三个角色 ID 完整且键值一致。
- 最大生命分别为80、68、72。
- 每人初始牌组恰好10张。
- 每人初始技力3、上限6。
- 被动和技能 kind 与角色匹配。
- 初始牌和初始遗物引用的 ID 在后续数据集成后存在。

**验证：**

```bash
npx vitest run src/data/characters.test.ts
```

## Task 2：卡牌归属与18张新卡

**修改：**

- `src/core/types.ts`
- `src/data/cards.ts`
- `src/data/cards.test.ts`

**测试先行：**

- 卡牌总数从42变为60。
- 每张卡 `owner` 合法。
- 现有卡归属与第5.1节完全一致。
- 18张新增卡 ID、稀有度、费用、目标模式存在且数值表完整。
- 三套初始牌组引用均有效。
- 聚能牌设置 `preservesFocus`。
- 新卡基础与升级效果通过最小 EffectCtx 假对象验证。

此任务只加入卡牌定义所需的 EffectCtx 契约；连击、聚能的真实结算在里程碑二完成。测试可先使用可控上下文验证 `comboValue` 和 `wasFocusDiscounted` 分支。

**验证：**

```bash
npx vitest run src/data/cards.test.ts src/data/characters.test.ts
```

## Task 3：角色卡池过滤

**修改：**

- `src/data/cards.ts`
- `src/data/cards.test.ts`
- `src/scenes/reward.ts`
- `src/scenes/shop.ts`
- `src/data/events.ts`
- `src/data/relics.test.ts`（事件数据测试目前位于此文件，可拆分为 `events.test.ts`）

**测试先行：**

- 每个角色抽取100次均不出现其他角色专属牌。
- 中立牌可被三个角色抽到。
- 当前角色起始牌不会进入卡池。
- 同次三选一/五张商店牌不重复。
- 精英重掷仍保证至少uncommon；Boss重掷仍保证rare，且不跨角色。
- 诅咒祭坛只授予当前角色合法稀有牌。

**验证：**

```bash
npx vitest run src/data/cards.test.ts src/data/events.test.ts
```

## Task 4：RunState、存档版本与迁移

**修改：**

- `src/core/run.ts`
- `src/core/run.test.ts`
- 所有 `RunState.newRun(...)` 调用点和测试夹具

**测试先行：**

- 三角色新局 HP、牌组和初始遗物正确。
- 角色 ID 存档往返一致。
- 旧存档无版本/角色时迁移为骑士。
- 非法角色 ID 回退骑士。
- 迁移不删除旧牌组和地图进度。
- 选角前未调用 `newRun` 时旧存档仍存在（通过存档 API 级测试保证）。

**验证：**

```bash
npx vitest run src/core/run.test.ts
```

## Task 5：初始遗物与随机遗物池

**修改：**

- `src/core/types.ts`
- `src/data/relics.ts`
- `src/data/relics.test.ts`
- `src/scenes/reward.ts`
- `src/scenes/shop.ts`
- `src/scenes/map.ts`
- `src/data/events.ts`

**测试先行：**

- 遗物总数从15变为17。
- 三个初始遗物均为 starterOnly、price=0。
- 随机遗物池永不包含三个初始遗物。
- 余烬核心首回合额外抽1张。
- 蛇牙扣的战斗金币行为留到里程碑二测试；此处验证声明字段。

**里程碑验收：**

```bash
npm test
npm run build
```

---

# 里程碑二：战斗机制

## Task 6：技力、连击和聚能状态机

**修改：**

- `src/core/types.ts`
- `src/core/combat.ts`
- `src/core/combat.test.ts`

**测试先行：**

- 开战技力为3，成功打牌+1，上限6。
- 失败出牌不加技力。
- 药水不加技力。
- 攻击牌结算前连击已增加；多段只加1；新回合归零。
- 聚能正确减费、最低0、成功打出后清零。
- 聚能牌不消费已有聚能。
- 0费非聚能牌会清空聚能但 `wasFocusDiscounted=false`。
- 取消/非法目标/能量不足不清空聚能。
- 聚能跨回合保留。
- 法力护盾、熔核术、流星坠落的减费分支准确。

**验证：**

```bash
npx vitest run src/core/combat.test.ts src/data/cards.test.ts
```

## Task 7：三个角色被动

**修改：**

- `src/core/combat.ts`
- `src/core/combat.test.ts`

**测试先行：**

骑士：

- 每回合第一次正数格挡+2，第二次不加。
- 新回合重新可触发。
- 敏捷先增加基础格挡，再固定+2。
- 金属化和遗物格挡也可触发。

刺客：

- 第一张单体攻击对存活目标+2中毒。
- 第二张不触发。
- 全体和技能不触发。
- 致死攻击不消耗被动次数；之后打向另一存活目标仍可触发。

法师：

- 本回合第一次真实增加敌人灼烧时抽1。
- 全体灼烧只抽1。
- 第二次不抽；新回合重置。
- 清除灼烧和敌人对玩家施加灼烧不触发。

## Task 8：三个主动技能与原因码

**修改：**

- `src/core/types.ts`
- `src/core/combat.ts`
- `src/core/combat.test.ts`

**测试先行：**

共同：

- 技力不足、本回合已用、非法目标返回准确原因码。
- 使用后技力归零；即使同回合重新充满也不能再用。
- 新回合重置使用标记。
- 技能不改变连击、聚能，也不提供技力。

骑士：

- 首次格挡时获得14格挡和1能量。
- 已触发铁壁时只获得12格挡。

刺客：

- 无中毒目标不可选。
- 直接失去等同中毒层数的生命，中毒不减少，格挡不吸收。
- 能击杀并触发胜利。

法师：

- 无灼烧目标不可选。
- 先清除灼烧，再直接失去两倍生命，格挡不吸收。
- 能击杀并触发胜利。

## Task 9：蛇牙扣金币与事件流

**修改：**

- `src/core/combat.ts`
- `src/core/combat.test.ts`
- `src/data/relics.test.ts`
- `src/scenes/combat.ts`（仅先接同步，不做最终UI）

**测试先行：**

- 本场第一名死亡且死亡时仍有中毒的敌人+8金币。
- 非中毒死亡不消耗机会。
- 第二名中毒死亡不再奖励。
- 毒素催化击杀可以触发。
- `goldGained` 事件只发一次。
- `syncRunState` 最终金币=`原金币 - goldStolen + bonusGold`，无双重结算。

**里程碑验收：**

```bash
npm test
npm run build
```

使用核心测试构造三名角色各完成至少一场普通战斗的确定性冒烟流程。

---

# 里程碑三：选角与角色美术

## Task 10：三套角色精灵

**修改：**

- `src/art/sprites.ts`
- `src/art/sprites.test.ts`

**测试先行：**

- 三个角色的 idle/action/hurt/dead painter 均存在、非空、尺寸有效。
- 三角色帧内容哈希不同，防止误用同图换色。
- 10种敌人导出保持不变。
- PNG 预览导出包含三角色全部动作帧。

**人工检查：**

```bash
SPRITE_PNG=1 npx vitest run src/art/sprites.test.ts
```

查看 `.superpowers/sdd/preview/`，确认朝向、锚点、轮廓和动作尺寸不会明显跳动。

## Task 11：头像、选角立绘、技能图标和新卡插画

**修改：**

- `src/art/uiArt.ts`
- `src/art/uiArt.test.ts`
- `src/art/cardArt.ts`
- `src/art/sprites.test.ts` 或新建 `src/art/cardArt.test.ts`

**测试先行：**

- 三套头像、选角立绘、技能图标均存在且内容不同。
- 18张新卡全部有专属 painter。
- UI PNG 导出包含新资源。

**人工检查：**

```bash
UI_PNG=1 npx vitest run src/art/uiArt.test.ts
```

## Task 12：角色选择场景与菜单流程

**修改：**

- `src/scenes/characterSelect.ts`（新建）
- `src/ui/confirmOverlay.ts`（新建）
- `src/core/debug.ts`（新建或从菜单迁移）
- `src/scenes/menu.ts`
- `src/main.ts`

**实现顺序：**

1. 先完成纯数据布局函数，便于测试角色卡位置和文本。
2. 完成三卡选择、详情刷新和初始牌组预览。
3. 完成返回主菜单。
4. 完成有/无存档的新游戏分支。
5. 最后接入 `RunState.newRun(selected)`，确保此前不清存档。

**人工验收：**

- 无存档：新的征程→选角→返回，仍无意外存档；开始征程后正确创建。
- 有存档：新的征程→取消覆盖，存档可继续。
- 有存档：确认→进入选角→返回，原存档仍可继续。
- 有存档：确认→选其他角色→开始，才覆盖原存档。
- 继续冒险摘要角色、层数和HP正确。

## Task 13：全场景角色形象接线

**修改：**

- `src/scenes/combat.ts`
- `src/scenes/map.ts`
- `src/scenes/rest.ts`
- `src/scenes/gameover.ts`
- `src/scenes/menu.ts`
- `src/scenes/gallery.ts`

**人工验收：**

- 三个角色分别开局，地图头像、战斗单位、顶部头像、篝火形象、结算头像一致。
- 战斗中的动作、受击、死亡帧按事件切换后恢复正确。
- 开发画廊通过鼠标控件查看三名角色，不依赖键盘。

**里程碑验收：**

```bash
npm test
npm run build
```

---

# 里程碑四：桌面交互完善

## Task 14：点击/拖拽统一状态机

**修改：**

- `src/scenes/combat.ts`
- 可选新增 `src/core/pointerSelection.ts` 与纯逻辑测试，避免把状态转换全部埋在Pixi事件中
- `src/engine/app.ts`

**测试与验收：**

- 单体牌：点击卡→点敌人；拖卡→敌人，两条路径结果一致。
- 自身/全体牌：第一次点击选择，第二次点击打出；拖过线仍可打出。
- 点击另一张卡切换；点击空白/右键取消。
- 点击与轻微鼠标移动不会误判拖拽。
- 拖拽失败卡牌回到扇形位置。
- 右键不会打开浏览器菜单。
- 无任何键盘快捷键。

## Task 15：技能UI、合法目标和失败反馈

**修改：**

- `src/scenes/combat.ts`
- `src/fx/effects.ts`
- 可选新增 `src/scenes/combatFeedback.ts`
- `src/ui/formatters.ts`

**验收：**

- 技力0～6每个状态可见；满值发光；使用后显示本回合已使用。
- 骑士点击立即用；刺客/法师进入目标模式。
- 只有中毒/灼烧目标高亮。
- 所有失败原因显示对应文案和轻微抖动。
- 动画中重复点击只显示忙碌反馈，不重复结算。
- 三个主动技能特效和资源刷新顺序正确。

## Task 16：提示框与卡牌可用视觉

**修改：**

- `src/scenes/combat.ts`
- `src/ui/formatters.ts`
- 必要时调整 `src/scenes/cardPickOverlay.ts`、`src/scenes/shop.ts`、`src/scenes/rest.ts`

**验收：**

- 状态、遗物、药水、意图、被动、技能均有完整说明。
- 意图显示最终单段伤害和次数。
- 卡牌显示有效费用、升级变化和不可用原因。
- 提示框在四个屏幕边角都不越界。
- 弹窗打开时不显示背后场景悬停提示。

## Task 17：危险确认和弹窗点击穿透

**修改：**

- `src/ui/confirmOverlay.ts`
- `src/scenes/reward.ts`
- `src/scenes/shop.ts`
- `src/scenes/cardPickOverlay.ts`
- 其他存在全屏遮罩的场景

**验收：**

- 放弃未领取奖励会列出后果并确认。
- 商店删卡必须先选卡再点击危险“删除”按钮。
- 所有遮罩阻止点击后方按钮或地图节点。
- 点击危险弹窗遮罩只取消。
- 弹窗只通过鼠标按钮关闭，不响应键盘。

## Task 18：完整回归、平衡冒烟与文档

**修改：**

- `README.md`：补充角色选择、技力、连击、聚能和桌面操作说明；保留现有未提交的Nginx章节。
- 必要的测试文件。

**自动验证：**

```bash
npm test
npm run build
```

**三角色桌面浏览器验收：**

每个角色至少完成：

1. 新建角色局。
2. 地图选择普通战斗。
3. 使用被动至少一次。
4. 将技力充满并使用主动技能。
5. 获得角色合法卡牌奖励。
6. 进入商店，确认不出现其他角色专属牌。
7. 进入篝火并确认角色形象正确。
8. 刷新页面继续存档，角色不变化。
9. 人为完成胜利和失败结算，头像与统计正确。

专项流程：

- 刺客：连击≥3；毒素催化击杀；蛇牙扣只奖励一次。
- 法师：聚能叠层、0费牌消费、实际减费加成；焚火引爆清除灼烧。
- 骑士：铁壁被卡牌、遗物、金属化和不屈战吼触发。
- 旧存档：迁移为骑士且不丢牌组、地图和遗物。

## 12. 测试矩阵

| 层级 | 测试文件 | 重点 |
|---|---|---|
| 类型/数据 | `characters.test.ts` | 三角色定义、牌组、技能、遗物引用 |
| 卡牌 | `cards.test.ts` | 60张、归属、新卡效果、角色卡池隔离 |
| 单局状态 | `run.test.ts` | 新局、存档版本、旧档迁移 |
| 战斗核心 | `combat.test.ts` | 技力、连击、聚能、被动、技能、结算顺序 |
| 遗物/事件 | `relics.test.ts`、`events.test.ts` | 初始遗物排除、蛇牙扣、事件卡池 |
| 像素精灵 | `sprites.test.ts` | 三角色动作帧、差异与导出 |
| UI美术 | `uiArt.test.ts` | 头像、选角图、技能图标、新卡插画 |
| 构建 | `npm run build` | strict TypeScript + Vite生产构建 |
| 手工浏览器 | 里程碑验收清单 | Pixi指针、弹窗、动画与全流程 |

核心测试不得依赖 `Math.random()`；继续使用种子 `RNG` 或测试专用固定 RNG。

## 13. 预期文件变更总览

### 新建

- `src/data/characters.ts`
- `src/data/characters.test.ts`
- `src/scenes/characterSelect.ts`
- `src/ui/confirmOverlay.ts`
- `src/ui/formatters.ts`
- `src/core/debug.ts`（若采用迁移方案）
- `src/data/events.test.ts`（建议从现有混合测试拆出）
- `src/scenes/deckPreviewOverlay.ts`（若不扩展 CardPickOverlay）
- `src/scenes/combatFeedback.ts`（可选）
- `src/core/pointerSelection.ts` 及测试（可选但推荐）

### 重点修改

- `src/core/types.ts`
- `src/core/run.ts`
- `src/core/run.test.ts`
- `src/core/combat.ts`
- `src/core/combat.test.ts`
- `src/data/cards.ts`
- `src/data/cards.test.ts`
- `src/data/relics.ts`
- `src/data/relics.test.ts`
- `src/data/events.ts`
- `src/art/sprites.ts`
- `src/art/sprites.test.ts`
- `src/art/uiArt.ts`
- `src/art/uiArt.test.ts`
- `src/art/cardArt.ts`
- `src/fx/effects.ts`
- `src/engine/app.ts`
- `src/main.ts`
- `src/scenes/menu.ts`
- `src/scenes/combat.ts`
- `src/scenes/map.ts`
- `src/scenes/reward.ts`
- `src/scenes/shop.ts`
- `src/scenes/rest.ts`
- `src/scenes/event.ts`
- `src/scenes/cardPickOverlay.ts`
- `src/scenes/gameover.ts`
- `src/scenes/gallery.ts`
- `README.md`

## 14. 推荐提交边界（未来实施时）

本文阶段不提交功能代码。实际实施时建议每个提交只覆盖一个可回滚主题：

1. `feat: add character definitions and save migration`
2. `feat: add character-owned card pools and new cards`
3. `feat: add skill charge combo and focus combat rules`
4. `feat: add character passives skills and starter relics`
5. `feat: add character pixel art and selection scene`
6. `feat: wire character visuals across scenes`
7. `feat: add mouse card selection and skill targeting`
8. `feat: unify combat feedback tooltips and confirmations`
9. `test: complete multi-character regression coverage`
10. `docs: document characters and desktop controls`

提交前必须通过：

```bash
npm test && npm run build
```

并确认没有把现有Nginx部署改动误混入功能提交。

## 15. 完成定义

只有同时满足以下条件才算版本完成：

1. 三个角色可选择、可保存、可继续，局内不可切换。
2. 旧存档自动迁移为灰烬骑士且不丢进度。
3. 三角色牌组、被动、主动技能、初始遗物和卡池严格正确。
4. 18张新卡全部有规则、升级、插画和测试。
5. 技力、连击、聚能的所有边界规则通过测试。
6. 奖励、商店、事件不产生其他角色专属卡或起始牌。
7. 三套角色美术在地图、战斗、篝火和结算中不串用。
8. 鼠标点击和拖拽两套出牌方式均可完成整场战斗。
9. 技能目标、不可用原因、提示框和危险确认清晰可见。
10. 没有游戏键盘快捷键，也没有触屏专项代码。
11. 所有自动测试通过，生产构建成功。
12. 三角色各完成一次完整桌面浏览器验收流程。
