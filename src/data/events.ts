import type { EventDef } from '../core/types';
import { CARDS } from './cards';
import { RELICS } from './relics';
import { POTIONS } from './potions';

// 稀有卡池（诅咒祭坛用）：直接按稀有度过滤，保证"随机获得1张稀有卡"语义
const RARE_CARDS = Object.values(CARDS).filter(c => c.rarity === 'rare').map(c => c.id);

// 6 个事件。choice.result 为结算后展示的中文文案；
// forge 的升级选项 result 固定为 'upgrade'，事件场景识别后跳转选卡升级界面。
export const EVENTS: EventDef[] = [
  {
    id: 'gamble', name: '地穴赌徒',
    desc: '昏暗的地穴角落里，一个披着斗篷的身影摇晃着骰盅，冲你露出参差不齐的牙齿："来一把？赢了翻倍，输了……嘿嘿。"',
    choices: [
      {
        text: '赌上30金币（50%翻倍 / 50%全失）',
        result: '骰子在石桌上跳动，赌徒的笑声在地穴里回荡。',
        apply: (run, rng) => {
          if (rng.next() < 0.5) run.gold += 30;
          else run.gold = Math.max(0, run.gold - 30);
        },
      },
      {
        text: '离开',
        result: '你捂紧钱袋，头也不回地走了。',
        apply: () => {},
      },
    ],
  },
  {
    id: 'cursedAltar', name: '诅咒祭坛',
    desc: '一座漆黑的祭坛矗立在尖塔的阴影中，坛面上的沟槽里残留着暗红的痕迹。低语声在你耳边盘旋："献上血，换取力量……"',
    choices: [
      {
        text: '献祭7点生命',
        result: '鲜血渗入沟槽，祭坛震颤着吐出一张闪烁着微光的卡牌。',
        apply: (run, rng) => {
          run.damage(7);
          run.addCard(rng.pick(RARE_CARDS));
        },
      },
      {
        text: '祈祷',
        result: '低语声平息了，一股暖流拂过你的伤口。',
        apply: run => run.heal(10),
      },
      {
        text: '离开',
        result: '你转身离开，低语声在身后渐渐消散。',
        apply: () => {},
      },
    ],
  },
  {
    id: 'spring', name: '治愈之泉',
    desc: '岩缝间涌出一汪清泉，泉水泛着柔和的蓝光，水面下似乎沉着什么东西。',
    choices: [
      {
        text: '饮用泉水',
        result: '清冽的泉水顺喉而下，伤口以肉眼可见的速度愈合。',
        apply: run => run.heal(Math.floor(run.maxHp * 0.3)),
      },
      {
        text: '探查泉底（50%获得药水 / 50%失去5点生命）',
        result: '你把手伸进冰冷的泉水深处……',
        apply: (run, rng) => {
          if (rng.next() < 0.5) run.addPotion(rng.pick(Object.keys(POTIONS)));
          else run.damage(5);
        },
      },
    ],
  },
  {
    id: 'forge', name: '废弃铁匠铺',
    desc: '一间废弃的铁匠铺，炉膛里的余烬仍在发烫。铁砧上工具齐全，角落里散落着零钱和废料。',
    choices: [
      {
        text: '借用铁砧，升级一张卡牌',
        result: 'upgrade',
        apply: () => {},
      },
      {
        text: '搜刮铺子（获得40-60金币）',
        result: '你翻遍抽屉和废料堆，凑出了一小袋金币。',
        apply: (run, rng) => { run.gold += rng.int(40, 60); },
      },
    ],
  },
  {
    id: 'ghost', name: '迷途亡魂',
    desc: '一缕半透明的身影飘浮在走廊尽头，它似乎生前也是一位登塔者。"请听我说完……"它的声音像风穿过裂缝。',
    choices: [
      {
        text: '倾听它的故事（最大生命+6）',
        result: '亡魂的记忆涌入你的脑海。它安然消散，而你的意志变得更加坚韧。',
        apply: run => { run.maxHp += 6; run.hp += 6; },
      },
      {
        text: '驱散它（获得50金币）',
        result: '亡魂发出一声叹息，化作光点散去，原地留下一小袋金币。',
        apply: run => { run.gold += 50; },
      },
    ],
  },
  {
    id: 'mimic', name: '宝箱？',
    desc: '走廊正中摆着一只镶金的宝箱，摆放得实在太显眼了。你总觉得它刚才动了一下。',
    choices: [
      {
        text: '打开（60%获得遗物 / 40%被咬）',
        result: '你屏住呼吸，掀开了箱盖……',
        apply: (run, rng) => {
          if (rng.next() < 0.6) {
            const avail = Object.keys(RELICS).filter(id => !run.relics.includes(id));
            if (avail.length > 0) run.addRelic(rng.pick(avail));
          } else {
            run.damage(12);
            run.gold += 30;
          }
        },
      },
      {
        text: '离开',
        result: '你绕开了宝箱。背后似乎传来一声失望的咂嘴。',
        apply: () => {},
      },
    ],
  },
];
