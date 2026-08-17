import type { EventDef } from '../core/types';
import { eligibleCardIds } from './cards';
import { availableRewardRelics } from './relics';
import { POTIONS } from './potions';

// 11 个事件。事件选项可声明前置条件，并可在结算后打开通用选卡弹窗。
export const EVENTS: EventDef[] = [
  {
    id: 'gamble', name: '地穴赌徒',
    desc: '昏暗的地穴角落里，一个披着斗篷的身影摇晃着骰盅，冲你露出参差不齐的牙齿："来一把？赢了翻倍，输了……嘿嘿。"',
    choices: [
      {
        text: '赌上30金币（50%翻倍 / 50%全失）',
        result: '骰子在石桌上跳动，赌徒的笑声在地穴里回荡。',
        available: run => run.gold >= 30,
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
          run.addCard(rng.pick(eligibleCardIds(run.characterId, 'rare')));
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
        available: run => run.potions.length < 3,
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
        result: '火星飞溅，铁砧下传来沉闷而满足的回响。',
        available: run => run.deck.some(card => !card.upgraded),
        cardAction: 'upgrade',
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
        available: run => availableRewardRelics(run.relics).length > 0,
        apply: (run, rng) => {
          if (rng.next() < 0.6) {
            const avail = availableRewardRelics(run.relics);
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
  {
    id: 'forbiddenLibrary', name: '禁书库',
    desc: '铁门后堆满了被锁链捆住的书卷。烛火没有风却不停摇曳，最深处的一本书正自行翻页。',
    choices: [
      {
        text: '阅读禁书（失去8生命，获得一张罕见卡牌）',
        result: '文字像烧红的针刺入脑海。你合上书时，已经掌握了一段不属于凡人的知识。',
        apply: (run, rng) => {
          run.damage(8);
          run.addCard(rng.pick(eligibleCardIds(run.characterId, 'uncommon')));
        },
      },
      {
        text: '撕下书页（回复8生命）',
        result: '书页化作温热的灰烬，短暂地缝合了你的伤口。',
        apply: run => run.heal(8),
      },
      {
        text: '关上铁门',
        result: '锁链重新安静下来，书库的低语被关在门后。',
        apply: () => {},
      },
    ],
  },
  {
    id: 'boneCollector', name: '骨匠的收藏',
    desc: '一位戴着鹿角面具的骨匠正在给骨片编号。他抬头看了看你的牌组："丢掉一件旧东西，我就给你一袋真正有用的硬通货。"',
    choices: [
      {
        text: '交出一张卡牌（获得45金币）',
        result: '骨匠满意地收起卡牌，把一袋沉甸甸的金币推到你面前。',
        available: run => run.deck.length > 0,
        cardAction: 'remove',
        apply: run => { run.gold += 45; },
      },
      {
        text: '拒绝交易（失去8点生命）',
        result: '骨匠的面具裂开一道缝，尖锐的骨屑划过你的皮肤。',
        apply: run => run.damage(8),
      },
    ],
  },
  {
    id: 'shatteredMirror', name: '裂镜回廊',
    desc: '回廊两侧立着无数碎裂的镜子。每一块镜面里的你都握着不同的武器，只有最中央的倒影空着双手。',
    choices: [
      {
        text: '触摸裂镜（升级一张卡牌，失去4点最大生命）',
        result: '镜中倒影替你挥下了锤子。卡牌焕然一新，而你的生命被镜面永久割去一角。',
        available: run => run.deck.some(card => !card.upgraded) && run.maxHp > 4,
        cardAction: 'upgrade',
        apply: run => {
          run.maxHp = Math.max(1, run.maxHp - 4);
          run.hp = Math.min(run.hp, run.maxHp);
        },
      },
      {
        text: '凝视完整的自己（回复12生命）',
        result: '你从碎片中找回了自己的轮廓，心跳也重新变得稳定。',
        apply: run => run.heal(12),
      },
      {
        text: '砸碎最后一面镜子',
        result: '镜片落地，回廊恢复了寂静。',
        apply: () => {},
      },
    ],
  },
  {
    id: 'wanderingAlchemist', name: '流浪炼金师',
    desc: '一个背着玻璃罐的炼金师从阴影中钻出来。罐中液体五光十色，他却只盯着你的钱袋和伤口。',
    choices: [
      {
        text: '花35金币购买药水',
        result: '炼金师打了个响指，一支随机药水落入你的掌心。',
        available: run => run.gold >= 35 && run.potions.length < 3,
        apply: (run, rng) => {
          run.gold -= 35;
          run.addPotion(rng.pick(Object.keys(POTIONS)));
        },
      },
      {
        text: '以10生命交换药水',
        result: '炼金师抽走一缕生命力，递来一支冒着气泡的药水。',
        available: run => run.hp > 10 && run.potions.length < 3,
        apply: (run, rng) => {
          run.damage(10);
          run.addPotion(rng.pick(Object.keys(POTIONS)));
        },
      },
      {
        text: '谢绝他的好意',
        result: '炼金师耸耸肩，带着满袋玻璃瓶消失在雾里。',
        apply: () => {},
      },
    ],
  },
  {
    id: 'moonlitWell', name: '月影井',
    desc: '井口映着一轮不属于地底的月亮。井水中漂着银色花瓣，远处传来钟声，却找不到钟楼。',
    choices: [
      {
        text: '投入20金币许愿（回复25%最大生命）',
        result: '金币沉入井底，月光沿着你的血管流动，疲惫一扫而空。',
        available: run => run.gold >= 20,
        apply: run => {
          run.gold -= 20;
          run.heal(Math.floor(run.maxHp * 0.25));
        },
      },
      {
        text: '饮下月光（最大生命-5，获得随机遗物）',
        result: '冰冷的月光灌入胸口。你变得更强，也被永远烙上了井底的印记。',
        available: run => run.maxHp > 5 && availableRewardRelics(run.relics).length > 0,
        apply: (run, rng) => {
          run.maxHp = Math.max(1, run.maxHp - 5);
          run.hp = Math.min(run.hp, run.maxHp);
          run.addRelic(rng.pick(availableRewardRelics(run.relics)));
        },
      },
      {
        text: '离开井边',
        result: '你没有回应井底的月亮，钟声也随脚步渐渐远去。',
        apply: () => {},
      },
    ],
  },
];
