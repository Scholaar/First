import { describe, it, expect } from 'vitest';
import { ENEMIES, encounterPool, BOSS_ID } from './enemies';
import { CombatEngine } from '../core/combat';
import { RNG } from '../core/rng';
import { CARDS, STARTER_DECK } from './cards';

function eng(enemyIds: string[], seed = 3) {
  const deck = STARTER_DECK.map((id, i) => ({ uid: i + 1, defId: id, upgraded: false }));
  const e = new CombatEngine({ hp: 80, maxHp: 80, deck, relics: [], potions: [], gold: 100 }, enemyIds, new RNG(seed), CARDS, ENEMIES, {});
  e.start(); return e;
}

describe('敌人数据', () => {
  it('共10种且 id 一致', () => {
    expect(Object.keys(ENEMIES).length).toBe(10);
    for (const [k, d] of Object.entries(ENEMIES)) expect(d.id).toBe(k);
  });
  it('遭遇池的敌人都存在', () => {
    const r = new RNG(5);
    for (let i = 0; i < 20; i++) for (const id of encounterPool('normal', r)) expect(ENEMIES[id]).toBeDefined();
  });
  it('狂信徒第一回合上仪式，之后每回合力量成长', () => {
    const e = eng(['cultist']);
    e.endTurn();  // 敌人执行 ritual，回合末 ritual 转化力量
    expect(e.enemies[0].statuses.ritual).toBe(3);
    expect(e.enemies[0].statuses.strength).toBe(3);
  });
  it('盗贼偷金币产生 goldStolen 事件', () => {
    const e = eng(['bandit']);
    e.endTurn();
    expect(e.goldStolen).toBe(15);
    expect(e.drain().some(ev => ev.kind === 'goldStolen')).toBe(true);
  });
  it('Boss 阶段随 HP 切换并发 phase 事件', () => {
    const e = eng([BOSS_ID]);
    e.enemies[0].hp = 100;   // 100/160=62.5% → 阶段1
    e.endTurn();
    expect(e.enemies[0].phase).toBe(1);
    expect(e.drain().some(ev => ev.kind === 'phase')).toBe(true);
  });
  it('史莱姆低血分裂召唤', () => {
    const e = eng(['slime']);
    e.enemies[0].hp = 10;
    e.endTurn();
    expect(e.enemies.filter(x => x.hp > 0).length).toBe(2);
  });
  it('随机AI敌人（盗贼）受伤后不重掷意图，执行招式与显示一致', () => {
    const e = eng(['bandit'], 2);
    e.endTurn();                       // 第1回合固定偷袭；回合末掷出随机意图并展示
    const bandit = e.enemies[0];
    const shown = bandit.intent;
    expect(shown.kind).toBe('multiattack');  // seed=2 展示连斩；旧的"受伤必重掷"会掷成 stab
    bandit.hp -= 5;                    // 受伤
    expect(bandit.intent).toBe(shown); // endTurn 前意图对象不变
    e.drain();
    e.endTurn();
    const evs = e.drain();
    const ts = evs.findIndex(ev => ev.kind === 'turnStart' && ev.who === 'enemy');
    const mi = evs.findIndex(ev => ev.kind === 'enemyMove' && ev.uid === bandit.uid);
    expect(ts).toBeGreaterThanOrEqual(0);
    expect(mi).toBeGreaterThan(ts);
    // turnStart(enemy) 到 enemyMove 之间不应有针对盗贼的 intent 事件（旧行为会重掷并多发一条）
    expect(evs.slice(ts, mi).some(ev => ev.kind === 'intent' && ev.uid === bandit.uid)).toBe(false);
    // 执行的招式与受伤前展示的意图一致：multiattack ↔ slash
    const move = evs[mi];
    expect(move.kind === 'enemyMove' && move.moveId).toBe('slash');
  });
});
