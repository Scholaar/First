import type { ActionBlockReason, CardDef, CardInstance, CharacterDef, Intent } from '../core/types';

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