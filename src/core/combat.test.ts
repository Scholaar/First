import { describe, it, expect, beforeEach } from 'vitest';
import { CombatEngine, CombatPlayerInit } from './combat';
import { RNG } from './rng';
import type { CardDef, EnemyDef, CardInstance, RelicDef } from './types';

const TCARDS: Record<string, CardDef> = {
  strike: {
    id: 'strike', name: '打击', owner: 'neutral', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    desc: '造成{d}点伤害。', v: { d: [6, 9] },
    play: c => c.attack(c.targetUid!, c.n('d'), 1, 'slash'),
  },
  defend: {
    id: 'defend', name: '防御', owner: 'neutral', type: 'skill', rarity: 'starter', cost: 1, target: 'self',
    desc: '获得{b}点格挡。', v: { b: [5, 8] },
    play: c => c.gainBlock(c.n('b')),
  },
  bash: {
    id: 'bash', name: '重斩', owner: 'neutral', type: 'attack', rarity: 'starter', cost: 2, target: 'enemy',
    desc: '造成{d}点伤害，施加{m}层易伤。', v: { d: [8, 10], m: [2, 3] },
    play: c => { c.attack(c.targetUid!, c.n('d'), 1, 'heavy'); c.applyStatus(c.targetUid!, 'vulnerable', c.n('m')); },
  },
  poisonCard: {
    id: 'poisonCard', name: '淬毒', owner: 'neutral', type: 'skill', rarity: 'common', cost: 0, target: 'enemy',
    desc: '施加{m}层中毒。', v: { m: [4, 6] },
    play: c => c.applyStatus(c.targetUid!, 'poison', c.n('m')),
  },
};

const TENEMIES: Record<string, EnemyDef> = {
  dummy: {
    id: 'dummy', name: '木桩', maxHp: [50, 50], kind: 'normal',
    nextMove: () => ({ id: 'hit', intent: { kind: 'attack', dmg: 10 }, act: c => c.attackPlayer(10, 1, 'slash') }),
  },
  weakling: {
    id: 'weakling', name: '弱鸡', maxHp: [5, 5], kind: 'normal',
    nextMove: () => ({ id: 'hit', intent: { kind: 'attack', dmg: 3 }, act: c => c.attackPlayer(3, 1, 'slash') }),
  },
};
const TRELICS: Record<string, RelicDef> = {};

function deck(ids: string[]): CardInstance[] {
  return ids.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
}
function player(deckIds: string[]): CombatPlayerInit {
  return { hp: 80, maxHp: 80, deck: deck(deckIds), relics: [], potions: [], gold: 100, characterId: 'mage' as const };
}
function engine(deckIds: string[], enemyIds = ['dummy'], seed = 42) {
  const e = new CombatEngine(player(deckIds), enemyIds, new RNG(seed), TCARDS, TENEMIES, TRELICS);
  e.start();
  return e;
}

describe('回合流', () => {
  it('开局抽5张、3能量、敌人有意图', () => {
    const e = engine(['strike','strike','strike','strike','strike','defend','defend','defend']);
    expect(e.hand.length).toBe(5);
    expect(e.player.energy).toBe(3);
    expect(e.drawPile.length).toBe(3);
    expect(e.enemies[0].intent.kind).toBe('attack');
  });
  it('抽牌堆耗尽时洗回弃牌堆', () => {
    const e = engine(['strike','strike','strike','strike','strike','defend']);
    e.endTurn(); // 弃5张，抽牌堆只剩1 → 洗牌
    expect(e.hand.length).toBe(5);
    expect(e.drawPile.length + e.discardPile.length).toBe(1);
    expect(e.drain().some(ev => ev.kind === 'shuffle')).toBe(true);
  });
});

describe('出牌与伤害', () => {
  it('打击造成6点伤害并消耗1能量', () => {
    const e = engine(['strike','strike','strike','strike','strike']);
    const uid = e.hand[0].uid;
    expect(e.playCard(uid, e.enemies[0].uid)).toBe(true);
    expect(e.enemies[0].hp).toBe(44);
    expect(e.player.energy).toBe(2);
    expect(e.hand.length).toBe(4);
    expect(e.discardPile.length).toBe(1);
  });
  it('能量不足不能出牌', () => {
    const e = engine(['bash','bash','bash','bash','bash']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid); // 2费
    expect(e.player.energy).toBe(1);
    expect(e.canPlay(e.hand[0].uid)).toBe(false);
    expect(e.playCard(e.hand[0].uid, e.enemies[0].uid)).toBe(false);
  });
  it('易伤×1.5：重斩后打击造成9点', () => {
    const e = engine(['bash','strike','strike','strike','strike']);
    const bash = e.hand.find(c => c.defId === 'bash')!;
    e.playCard(bash.uid, e.enemies[0].uid);          // 8 伤 + 2易伤
    const strike = e.hand.find(c => c.defId === 'strike')!;
    e.playCard(strike.uid, e.enemies[0].uid);        // 6×1.5=9
    expect(e.enemies[0].hp).toBe(50 - 8 - 9);
  });
  it('格挡吸收敌人攻击', () => {
    const e = engine(['defend','defend','defend','defend','defend']);
    e.playCard(e.hand[0].uid);                        // +5 格挡
    e.endTurn();                                      // 敌人打10 → 扣5格挡5HP
    expect(e.player.hp).toBe(75);
    expect(e.player.block).toBe(0);                   // 新回合清格挡
  });
});

describe('状态效果', () => {
  it('中毒：回合结束扣HP并衰减', () => {
    const e = engine(['poisonCard','strike','strike','strike','strike']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid);      // 4层毒
    e.endTurn();                                      // 敌人回合结束：-4HP，毒→3
    expect(e.enemies[0].hp).toBe(46);
    expect(e.enemies[0].statuses.poison).toBe(3);
  });
  it('虚弱使玩家攻击×0.75', () => {
    const e = engine(['strike','strike','strike','strike','strike']);
    e.player.statuses.weak = 1;
    e.playCard(e.hand[0].uid, e.enemies[0].uid);      // floor(6×0.75)=4
    expect(e.enemies[0].hp).toBe(46);
  });
});

describe('胜负', () => {
  it('敌人全灭→win，产出 die 与 win 事件', () => {
    const e = engine(['strike','strike','strike','strike','strike'], ['weakling']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid);
    expect(e.over).toBe('win');
    const evs = e.drain();
    expect(evs.some(v => v.kind === 'die')).toBe(true);
    expect(evs.some(v => v.kind === 'win')).toBe(true);
  });
  it('玩家HP归零→lose', () => {
    const e = engine(['defend','defend','defend','defend','defend']);
    e.player.hp = 5;
    e.endTurn();  // 挨10
    expect(e.over).toBe('lose');
  });
});

describe('事件流补全', () => {
  it('中毒衰减发出 status 事件（递减后的总层数）', () => {
    const e = engine(['poisonCard','strike','strike','strike','strike']);
    e.playCard(e.hand[0].uid, e.enemies[0].uid);      // 4层毒
    e.drain();
    e.endTurn();                                      // 敌人回合结束：毒 4→3
    const evs = e.drain();
    expect(evs.some(v => v.kind === 'status' && v.status === 'poison' && v.amount === -1 && v.total === 3)).toBe(true);
  });
  it('出牌发出 energy 事件', () => {
    const e = engine(['strike','strike','strike','strike','strike']);
    e.drain();
    e.playCard(e.hand[0].uid, e.enemies[0].uid);      // 1费 → 剩2
    const evs = e.drain();
    expect(evs.some(v => v.kind === 'energy' && v.value === 2)).toBe(true);
  });
});
