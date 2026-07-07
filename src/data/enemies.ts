import type { EnemyDef, RngLike } from '../core/types';

// 10 种敌人定义。moveHistory 记录已执行招式 id，AI 据此定循环位置/一次性招式；
// Boss 的 phase 由 combat.ts 按 HP 在掷定意图前更新（>66% 阶段0，>33% 阶段1，其余阶段2）。
export const ENEMIES: Record<string, EnemyDef> = {
  // ---------- normal ----------
  slime: {
    id: 'slime', name: '腐液史莱姆', maxHp: [28, 32], kind: 'normal',
    reassessOnHpChange: true,   // 受伤后行动前重掷：低血分裂当回合生效
    nextMove: (self) => {
      // HP≤50% 且未分裂过 → 分裂（moveHistory 记 'split' 后不再触发）
      if (self.hp <= self.maxHp / 2 && !self.moveHistory.includes('split')) {
        return { id: 'split', intent: { kind: 'summon' }, act: c => c.summon('slimeSmall') };
      }
      const i = self.moveHistory.filter(m => m !== 'split').length % 3; // 撞击→撞击→酸液
      if (i === 2) return {
        id: 'acid', intent: { kind: 'attack', dmg: 5 },
        act: c => { c.attackPlayer(5, 1, 'poison'); c.applyToPlayer('weak', 1); },
      };
      return { id: 'tackle', intent: { kind: 'attack', dmg: 8 }, act: c => c.attackPlayer(8, 1, 'slash') };
    },
  },
  slimeSmall: {
    id: 'slimeSmall', name: '小史莱姆', maxHp: [10, 12], kind: 'normal',
    nextMove: () => ({ id: 'tackle', intent: { kind: 'attack', dmg: 4 }, act: c => c.attackPlayer(4, 1, 'slash') }),
  },
  bandit: {
    id: 'bandit', name: '地穴盗贼', maxHp: [30, 34], kind: 'normal',
    nextMove: (self, rng) => {
      if (self.moveHistory.length === 0) return {  // 第 1 回合必偷袭
        id: 'steal', intent: { kind: 'attack', dmg: 6 },
        act: c => { c.stealGold(15); c.attackPlayer(6, 1, 'slash'); },
      };
      if (rng.next() < 0.6) return { id: 'stab', intent: { kind: 'attack', dmg: 9 }, act: c => c.attackPlayer(9, 1, 'slash') };
      return { id: 'slash', intent: { kind: 'multiattack', dmg: 6, times: 2 }, act: c => c.attackPlayer(6, 2, 'slash') };
    },
  },
  cultist: {
    id: 'cultist', name: '暗誓狂信徒', maxHp: [44, 50], kind: 'normal',
    nextMove: (self) => {
      if (self.moveHistory.length === 0) return {
        id: 'ritual', intent: { kind: 'buff' },
        act: c => c.applyToSelf('ritual', 3),
      };
      return { id: 'darkStrike', intent: { kind: 'attack', dmg: 6 }, act: c => c.attackPlayer(6, 1, 'magic') };
    },
  },
  mushroom: {
    id: 'mushroom', name: '孢子蘑菇怪', maxHp: [34, 38], kind: 'normal',
    nextMove: (self) => {
      const i = self.moveHistory.length % 3; // 孢子云→撕咬→撕咬
      if (i === 0) return { id: 'sporeCloud', intent: { kind: 'debuff' }, act: c => c.applyToPlayer('poison', 4) };
      return { id: 'bite', intent: { kind: 'attack', dmg: 7 }, act: c => c.attackPlayer(7, 1, 'slash') };
    },
  },
  skeleton: {
    id: 'skeleton', name: '白骨卫兵', maxHp: [38, 42], kind: 'normal',
    nextMove: (self) => {
      const i = self.moveHistory.length % 3; // 举盾→骨刃→骨刃
      if (i === 0) return { id: 'shieldUp', intent: { kind: 'defend' }, act: c => c.gainBlock(8) };
      return { id: 'boneBlade', intent: { kind: 'attack', dmg: 10 }, act: c => c.attackPlayer(10, 1, 'slash') };
    },
  },
  bats: {
    id: 'bats', name: '嗜血蝠群', maxHp: [26, 30], kind: 'normal',
    nextMove: (_self, rng) => {
      if (rng.next() < 0.7) return {
        id: 'swarm', intent: { kind: 'multiattack', dmg: 3, times: 3 },
        act: c => c.attackPlayer(3, 3, 'slash'),
      };
      return { id: 'screech', intent: { kind: 'debuff' }, act: c => c.applyToPlayer('weak', 2) };
    },
  },

  // ---------- elite ----------
  stoneGuard: {
    id: 'stoneGuard', name: '石像守卫', maxHp: [72, 80], kind: 'elite',
    onSpawn: c => c.applyToSelf('thorns', 3),   // 开局荆棘3
    nextMove: (self) => {
      const i = self.moveHistory.length % 4; // 碾压→石肤→碾压→践踏
      if (i === 1) return { id: 'stoneSkin', intent: { kind: 'defend' }, act: c => c.gainBlock(15) };
      if (i === 3) return {
        id: 'trample', intent: { kind: 'attack', dmg: 9 },
        act: c => { c.attackPlayer(9, 1, 'heavy'); c.applyToPlayer('vulnerable', 2); },
      };
      return { id: 'crush', intent: { kind: 'attack', dmg: 14 }, act: c => c.attackPlayer(14, 1, 'heavy') };
    },
  },
  bloodMage: {
    id: 'bloodMage', name: '血法师', maxHp: [64, 70], kind: 'elite',
    nextMove: (self) => {
      const i = self.moveHistory.length % 3; // 血祭→灼命→蓄血
      if (i === 0) return {
        id: 'bloodRite', intent: { kind: 'attack', dmg: 8 },
        act: c => { c.attackPlayer(8, 1, 'magic'); c.heal(8); },
      };
      if (i === 1) return {
        id: 'searLife', intent: { kind: 'attack', dmg: 6 },
        act: c => { c.attackPlayer(6, 1, 'fire'); c.applyToPlayer('burn', 3); },
      };
      return { id: 'bloodSurge', intent: { kind: 'buff' }, act: c => c.applyToSelf('strength', 2) };
    },
  },

  // ---------- boss ----------
  abyssLord: {
    id: 'abyssLord', name: '深渊主宰', maxHp: [160, 160], kind: 'boss',
    reassessOnHpChange: true,   // 受伤后行动前重掷：阶段切换当回合生效
    nextMove: (self, _rng, allies = []) => {
      if (self.phase === 0) { // 召唤期：触手拍击→召唤爪牙(爪牙<2，否则暗影凝聚)→触手拍击
        const cyc = ['tentacle', 'summonMinion', 'shadowGather'];
        const i = self.moveHistory.filter(m => cyc.includes(m)).length % 3;
        if (i === 1) {
          if (allies.length < 2) return { id: 'summonMinion', intent: { kind: 'summon' }, act: c => c.summon('slimeSmall') };
          return { id: 'shadowGather', intent: { kind: 'defend' }, act: c => c.gainBlock(12) };
        }
        return { id: 'tentacle', intent: { kind: 'attack', dmg: 9 }, act: c => c.attackPlayer(9, 1, 'magic') };
      }
      if (self.phase === 1) { // 蓄力期：蓄力→毁灭重击→触手横扫
        const cyc = ['charge', 'devastate', 'sweep'];
        const i = self.moveHistory.filter(m => cyc.includes(m)).length % 3;
        if (i === 0) return {
          id: 'charge', intent: { kind: 'buff' },
          act: c => { c.gainBlock(10); c.applyToSelf('strength', 2); },
        };
        if (i === 1) return { id: 'devastate', intent: { kind: 'attack', dmg: 24 }, act: c => c.attackPlayer(24, 1, 'heavy') };
        return { id: 'sweep', intent: { kind: 'multiattack', dmg: 7, times: 2 }, act: c => c.attackPlayer(7, 2, 'slash') };
      }
      // 狂暴期：进入时立即狂暴咆哮（仅一次），之后 灭世连击↔深渊之握
      if (!self.moveHistory.includes('enrage')) {
        return { id: 'enrage', intent: { kind: 'buff' }, act: c => c.applyToSelf('strength', 4) };
      }
      const cyc = ['comboSlam', 'abyssGrip'];
      const i = self.moveHistory.filter(m => cyc.includes(m)).length % 2;
      if (i === 0) return {
        id: 'comboSlam', intent: { kind: 'multiattack', dmg: 10, times: 3 },
        act: c => c.attackPlayer(10, 3, 'heavy'),
      };
      return {
        id: 'abyssGrip', intent: { kind: 'attack', dmg: 12 },
        act: c => { c.attackPlayer(12, 1, 'magic'); c.applyToPlayer('weak', 2); },
      };
    },
  },
};

export const BOSS_ID = 'abyssLord';

// 遭遇池：normal 8 组 / elite 2 组，随机取一组（返回副本，防调用方改动池子）
const NORMAL_POOLS: string[][] = [
  ['slime'], ['cultist'], ['bandit', 'bats'], ['mushroom', 'slimeSmall'],
  ['skeleton'], ['bats', 'bats'], ['bandit'], ['mushroom'],
];
const ELITE_POOLS: string[][] = [['stoneGuard'], ['bloodMage']];

export function encounterPool(kind: 'normal' | 'elite', rng: RngLike): string[] {
  return [...rng.pick(kind === 'elite' ? ELITE_POOLS : NORMAL_POOLS)];
}
