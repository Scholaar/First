import type { PotionDef } from '../core/types';

// 5 种药水。战斗内经 CombatEngine.usePotion 调 use(ctx)；
// healPotion 标记 usableOutside，战斗外由场景层直接调 run.heal。
export const POTIONS: Record<string, PotionDef> = {
  firePotion: {
    id: 'firePotion', name: '火焰瓶', price: 50, needsTarget: true,
    desc: '对一个敌人造成20点伤害。',
    use: c => { c.attack(c.targetUid!, 20, 1, 'fire'); },
  },
  blockPotion: {
    id: 'blockPotion', name: '格挡药水', price: 45, needsTarget: false,
    desc: '获得12点格挡。',
    use: c => c.gainBlock(12),
  },
  strengthPotion: {
    id: 'strengthPotion', name: '力量药水', price: 55, needsTarget: false,
    desc: '获得2点力量。',
    use: c => c.applyStatus('player', 'strength', 2),
  },
  drawPotion: {
    id: 'drawPotion', name: '抽牌药水', price: 45, needsTarget: false,
    desc: '抽3张牌。',
    use: c => c.draw(3),
  },
  healPotion: {
    id: 'healPotion', name: '治疗药水', price: 60, needsTarget: false,
    desc: '回复20%最大生命值，战斗内外皆可使用。',
    usableOutside: true,
    use: c => c.heal(Math.floor(c.maxHpValue() * 0.2)),
  },
};
