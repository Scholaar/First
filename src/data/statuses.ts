import type { StatusId } from '../core/types';

// 所有状态的中文元数据（名称/描述/是否负面）
export const STATUS_META: Record<StatusId, { name: string; desc: string; bad: boolean }> = {
  strength:    { name: '力量',     desc: '攻击伤害提高等同层数。', bad: false },
  dexterity:   { name: '敏捷',     desc: '获得的格挡提高等同层数。', bad: false },
  weak:        { name: '虚弱',     desc: '造成的攻击伤害降低25%，每回合层数减1。', bad: true },
  vulnerable:  { name: '易伤',     desc: '受到的攻击伤害提高50%，每回合层数减1。', bad: true },
  poison:      { name: '中毒',     desc: '回合结束时失去等同层数的生命（无视格挡），随后层数减1。', bad: true },
  burn:        { name: '灼烧',     desc: '回合结束时失去等同层数的生命，不会衰减。', bad: true },
  regen:       { name: '再生',     desc: '回合结束时回复等同层数的生命，随后层数减1。', bad: false },
  thorns:      { name: '荆棘',     desc: '受到攻击时，对攻击者反弹等同层数的伤害。', bad: false },
  ritual:      { name: '仪式',     desc: '回合结束时获得等同层数的力量。', bad: false },
  metallicize: { name: '金属化',   desc: '回合结束时获得等同层数的格挡。', bad: false },
  barricade:   { name: '街垒',     desc: '回合开始时格挡不再清除。', bad: false },
  demonForm:   { name: '恶魔形态', desc: '每回合开始时获得等同层数的力量。', bad: false },
};
