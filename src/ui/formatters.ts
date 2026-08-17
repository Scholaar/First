import type { ActionBlockReason, CardDef, CardInstance, CharacterDef, Intent, RunLike } from '../core/types';
import { CARDS } from '../data/cards';
import { RELICS } from '../data/relics';
import { POTIONS } from '../data/potions';

export function formatCardDescription(card: CardInstance, def: CardDef): string {
  let text = def.desc;
  for (const [key, values] of Object.entries(def.v)) text = text.replaceAll(`{${key}}`, String(values[card.upgraded ? 1 : 0]));
  return text;
}

export function formatCardUpgradeDiff(def: CardDef): string {
  const changes = Object.entries(def.v).filter(([, v]) => v[0] !== v[1]).map(([k, v]) => `${k}: ${v[0]}→${v[1]}`);
  if (def.upCost !== undefined && def.upCost !== def.cost) changes.unshift(`费用: ${def.cost}→${def.upCost}`);
  return changes.length ? changes.join('，') : '升级后强化特殊效果';
}

export function formatIntentTooltip(intent: Intent, previewDamage: number): string {
  if (intent.kind === 'attack') return `攻击：预计造成${previewDamage}点伤害`;
  if (intent.kind === 'multiattack') return `多段攻击：预计每段${previewDamage}点，共${intent.times ?? 1}次`;
  return `意图：${intent.kind}`;
}

export function formatCharacterPassive(character: CharacterDef): string { return `${character.passive.name}\n${character.passive.desc}`; }
export function formatCharacterSkill(character: CharacterDef, charge: number, used: boolean): string {
  return `${character.skill.name}\n${character.skill.desc}\n技力 ${charge}/${character.skillChargeMax}${used ? '\n本回合已使用' : ''}`;
}

export function actionBlockReasonText(reason?: ActionBlockReason): string {
  const texts: Partial<Record<ActionBlockReason, string>> = {
    combatOver: '战斗已经结束', notInHand: '卡牌不在手牌中', energy: '能量不足', noEnemy: '场上没有可选敌人',
    invalidTarget: '请选择一个合法敌人', skillCharge: '技力尚未充满', skillUsed: '本回合已经使用过技能',
    requiresPoison: '目标没有中毒', requiresBurn: '目标没有灼烧',
  };
  return reason ? texts[reason] ?? '当前不可用' : '';
}

export interface EventRunSnapshot {
  hp: number;
  maxHp: number;
  gold: number;
  deck: CardInstance[];
  relics: string[];
  potions: string[];
}

export function snapshotEventRun(run: RunLike): EventRunSnapshot {
  return {
    hp: run.hp,
    maxHp: run.maxHp,
    gold: run.gold,
    deck: run.deck.map(card => ({ ...card })),
    relics: [...run.relics],
    potions: [...run.potions],
  };
}

function addedMultiset(before: string[], after: string[]): string[] {
  const remaining = new Map<string, number>();
  for (const id of before) remaining.set(id, (remaining.get(id) ?? 0) + 1);
  return after.filter(id => {
    const count = remaining.get(id) ?? 0;
    if (count <= 0) return true;
    remaining.set(id, count - 1);
    return false;
  });
}

/** 将事件前后的状态差异转换为玩家可读的明确结算信息。 */
export function formatEventOutcome(before: EventRunSnapshot, after: EventRunSnapshot): string[] {
  const details: string[] = [];
  const maxHpDelta = after.maxHp - before.maxHp;
  const hpDelta = after.hp - before.hp;
  const goldDelta = after.gold - before.gold;

  if (maxHpDelta > 0) details.push(`最大生命提高${maxHpDelta}点`);
  if (maxHpDelta < 0) details.push(`最大生命降低${-maxHpDelta}点`);
  if (hpDelta > 0) details.push(`回复${hpDelta}点生命`);
  if (hpDelta < 0) details.push(`失去${-hpDelta}点生命`);
  if (goldDelta > 0) details.push(`获得${goldDelta}金币`);
  if (goldDelta < 0) details.push(`失去${-goldDelta}金币`);

  const beforeCards = new Map(before.deck.map(card => [card.uid, card]));
  const afterCards = new Map(after.deck.map(card => [card.uid, card]));
  for (const card of after.deck) {
    if (!beforeCards.has(card.uid)) details.push(`获得卡牌「${CARDS[card.defId]?.name ?? card.defId}」`);
    else if (!beforeCards.get(card.uid)!.upgraded && card.upgraded) details.push(`升级卡牌「${CARDS[card.defId]?.name ?? card.defId}」`);
  }
  for (const card of before.deck) {
    if (!afterCards.has(card.uid)) details.push(`移除卡牌「${CARDS[card.defId]?.name ?? card.defId}」`);
  }

  for (const id of addedMultiset(before.relics, after.relics)) details.push(`获得遗物「${RELICS[id]?.name ?? id}」`);
  for (const id of addedMultiset(after.relics, before.relics)) details.push(`失去遗物「${RELICS[id]?.name ?? id}」`);
  for (const id of addedMultiset(before.potions, after.potions)) details.push(`获得药水「${POTIONS[id]?.name ?? id}」`);
  for (const id of addedMultiset(after.potions, before.potions)) details.push(`失去药水「${POTIONS[id]?.name ?? id}」`);

  return details;
}

export function formatEventResult(narrative: string, before: EventRunSnapshot, after: EventRunSnapshot): string {
  const outcome = formatEventOutcome(before, after);
  return outcome.length > 0 ? `${narrative}\n结算：${outcome.join('；')}` : narrative;
}
