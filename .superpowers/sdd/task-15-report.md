# Task 15: 奖励 / 商店 / 篝火 / 事件 / 结算场景 — 实施报告

## 状态

**已完成** | 提交: `16616aa` feat: 奖励/商店/篝火/事件/结算场景

## 实施概要

创建了 5 个新场景 + 1 个共享选卡弹窗组件，更新了 combat.ts 和 map.ts 的路由，并在 main.ts 注册所有新场景。

## 新增文件

### `src/scenes/cardPickOverlay.ts` — 通用选卡弹窗组件
- 支持三种模式：`pick`（单选）、`upgrade`（升级预览）、`remove`（删卡/红框高亮）
- Pick 模式可跳过（返回 null）
- Upgrade 模式并排显示升级前后版本 + 绿色箭头 + 数值变化标签
- Remove 模式选中显示红色调 + "删除"确认
- 卡片网格布局含稀有度标签 / 名称 / 费用 / 插画

### `src/scenes/reward.ts` — 奖励场景 (route `'reward'`)
- 参数 `{ kind, goldStolen }`：normal/elite/boss 三档
- 金币：normal 15-25 / elite 35-50 / boss 80-100，luckyCoin +25%，goldStolen 扣除
- 卡牌三选一：elite 保证 uncommon+；boss 保证 ≥1 rare（最多 20 次重试）
- elite 额外：随机遗物 + 25% 随机药水
- 所有奖励独立"领取"按钮；boss → gameover(win)，其他 → map
- 面板标题显示中文战斗类型

### `src/scenes/shop.ts` — 商店场景 (route `'shop'`)
- 64×80 石龛商人像素画（灰袍/白须/金色腰带扣/手中卷轴）+ 柜台
- 5 卡牌商品：common 50 / uncommon 75 / rare 120（merchantSeal 打 8 折）
- 2 随机遗物：表中价格 × 折扣
- 2 随机药水：表中价格
- 删卡服务：75 金 × 折扣，调用 CardPickOverlay remove 模式
- 售罄标记 / 金币不足灰显 / 折扣角标
- 顶部实时金币显示（每次购买更新）

### `src/scenes/rest.ts` — 篝火场景 (route `'rest'`)
- 火焰粒子持续发射（橙色/黄色/红色火舌 + 底部余烬）
- 主角剪影（heroPortrait 放大 7x）+ 暖色 tint 呼吸浮动
- 石质篝火木柴底座
- "休息"：回复 30% maxHp + campfireKit 额外 +10
- "锻造"：CardPickOverlay upgrade 模式，显示升级前后差异
- 完成后 → map + save

### `src/scenes/event.ts` — 事件场景 (route `'event'`)
- 随机事件选取（RNG 种子 = seed*13+floor），已见事件不重复
- 6 张事件场景插图（160×90 PixelCanvas）：cursedAltar/spring/forge/ghost/gamble/mimic
- 打字机效果（30ms/字）逐字显示描述
- 选择按钮 → 显示 result 文字 + apply 效果
- result==='upgrade' → CardPickOverlay 选卡升级
- 确认 → map + save
- seenEvents 临时存储在 `(run as any).seenEvents`

### `src/scenes/gameover.ts` — 结算场景 (route `'gameover'`)
- **win**: 金色"征服尖塔！"+ 统计面板（层数/HP/金币/卡组/遗物）+ 撒花粒子（金黄/白/红多色迸溅）+ sfx win
- **lose**: 暗红"旅途终结" + 到达层数 + 灰烬下落粒子 + sfx lose
- **Phoenix Feather 复活**：lose 时检测 phoenixFeather 且未触发 → 复活 30% maxHp，移除遗物，标记 phoenixUsed，延迟 2 秒后 goto map
- 返回主菜单按钮 → RunState.clearSave() → goto('menu')

## 修改文件

### `src/main.ts`
- 导入并注册 reward / shop / rest / event / gameover 五个场景

### `src/scenes/combat.ts`
- win 事件：`goto('reward', { kind, goldStolen })` 替代原来的 goto('map')
- lose 事件：`goto('gameover', { win: false })` 替代原来的 goto('menu')

### `src/scenes/map.ts`
- rest / shop / event 节点点击：`goto('rest')` / `goto('shop')` / `goto('event')` 替代原来的 goto('gallery')

## 验证结果

- **构建**: `tsc --noEmit && vite build` — 0 errors
- **测试**: `npx vitest run` — 9 文件 66 测试全部通过，0 回归
- **Playwright 目检**:
  - 菜单 → 新游戏 → 地图 正常显示
  - reward (elite) — 金币 + 卡牌三选一 + 遗物 + 药水 面板渲染正确
  - shop — 商人像素画 + 5 卡 + 2 遗物 + 2 药水 + 删卡 + 折扣角标
  - rest — 火焰粒子 + 主角暖光剪影 + 休息/锻造按钮
  - event — 事件插图 + 打字机描述 + 选项按钮
  - gameover win — 金色横幅 + 统计 + 撒花
  - gameover lose — 暗红 + 灰烬粒子
  - phoenix feather 复活流程 — 显示复活信息后自动跳转 map
- **控制台**: 0 errors（修复了 rest tint 溢出和 revive particles 未初始化两个运行时 bug）

## 设计取舍

1. **CardPickOverlay 独立文件**: 而非放在 reward.ts 导出。4 个场景共用，独立文件更清晰。
2. **seenEvents 临时字段**: 使用 `(run as any).seenEvents` 而非扩展 RunState schema。符合 brief 指示的 "文档化临时方案"。
3. **phoenixUsed 临时字段**: 同理，phoenixFeather 追踪用 `(run as any).phoenixUsed`。
4. **商人像素画**: 使用 PixelCanvas 字符画 64×80 绘制，而非加载外部图片，保持全像素美术风格一致。
5. **事件插图**: 6 张 160×90 场景图均用 PixelCanvas 绘制，简单但能区分各事件主题。
6. **RewardScene 同时支持内联和弹窗选卡**: 主面板有小型卡预览 + "选卡"按钮触发 CardPickOverlay 弹窗。

## 已知限制
- seenEvents 在 RunState 上以 any 临时字段存储，未来应正式纳入 RunState schema
- CardPickOverlay 的 upgrade 模式不显示完整升级后卡牌（仅显示名称+费用+稀有度+数值 diff），不如完整卡框

## 截图
- reward: v-15-reward.png (普通), v-15-reward-elite.png (精英)
- shop: v-15-shop.png
- rest: v-15-rest.png
- event: v-15-event.png
- gameover: v-15-gameover-win.png, v-15-gameover-lose.png
- menu: v-15-menu.png

## Fix round 1 — 6 项审查结果修复

### 变更内容

1. **Critical 1 - 商店金币可能变为负数** (`shop.ts`)
   - `buildCardSlot` / `buildRelicSlot` / `buildPotionSlot` 各购买处理器开头添加 `if (this.game.run!.gold < slot.price) return;` 运行时守卫
   - 防止一次购买耗光金币后，其余物品仍可点击导致负金

2. **Critical 2 - Reward 继续按钮无守卫** (`reward.ts`)
   - 金币自动发放：`onEnter` 中 `run.gold += this.goldAmount; run.save()`，设 `goldCollected = true`
   - 移除手动"领取"金币按钮，UI 仅显示金额
   - 继续按钮初始 `alpha=0.4, eventMode='none'`
   - 新增 `checkContinue()` 方法：当 goldCollected + cardPicked + relicCollected + potionCollected 全部满足时启用按钮
   - 卡牌"跳过"也设 `cardPicked = true`，避免因跳过导致无法离开

3. **Important 1 - goldStolen 双重减法** (`reward.ts`)
   - 删除 `this.goldAmount = Math.max(0, this.goldAmount - this.goldStolen)` 行
   - combat.ts `syncRunState()` 已在钱包层面扣除 goldStolen；reward 金币是独立奖励，被偷走的金币不返还，但无需再扣奖励金额

4. **Important 2 - Event RNG 确定性** (`event.ts`)
   - 新增 `private rng!: RNG` 字段
   - `onEnter` 中 `this.rng = new RNG(...)` 保存 RNG 实例
   - `onChoice` 中 `choice.apply(run, this.rng)` 使用同一 RNG，避免重复创建导致相同随机序列

5. **Important 3 - 商店 UI 购买后状态不一致** (`shop.ts`)
   - 新增 `slotViews: Array<{ container: Container; slot }>` 数组
   - `buildCardSlot` / `buildRelicSlot` / `buildPotionSlot` 各将 Container 推入 slotViews
   - 新增 `refreshSlots()` 方法：遍历 slotViews，根据 `run.gold >= slot.price` 更新 alpha / eventMode / cursor
   - `refreshGold()` 调用 `refreshSlots()`，同时更新删卡服务按钮 alpha
   - `removeBtn` 改为实例字段以支持刷新

6. **Important 4 - 商店药水未应用 merchantSeal 折扣** (`shop.ts`)
   - 药水价格从 `POTIONS[id]?.price ?? 50` 改为 `Math.floor((POTIONS[id]?.price ?? 50) * this.discount)`

### 验证结果

- **构建**: `npm run build` (`tsc --noEmit && vite build`) — 0 errors
- **测试**: `npx vitest run` — 9 files / 66 tests passed, 0 regressions
