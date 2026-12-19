import { extraSkills } from './customPlay.js';
import { invasionSkills } from './invasionSkills.js';
import { campaignSkills } from './campaignSkills.js';
import { skillChoreography } from './skillChoreography.js';

/**
 * 忍术与体术技能定义表（严格按原版标签：[忍/体/技/他]、[攻/移/防/效]、[连]）
 * 可修炼技能最多修炼 3 次（rank 1..4，对应 3 颗修炼珠子），并标注每次修炼具体提升的属性项（upgradeHint）
 */
export const SKILLS = {
  combo: {
    id: 'combo',
    name: '忍者组合拳',
    tags: [{ label: '体', cls: 'white' }, { label: '攻', cls: 'yellow' }],
    category: 'taijutsu',
    range: 1,
    aoe: 1,
    chakraCost: 0,
    power: 12,
    hits: 1,
    accuracy: 95,
    trainable: true,
    upgradeField: 'power',
    upgradePerRank: 4,
    upgradeHint: '攻击力',
    desc: '近身基础体术攻击。临格有同角色模型时可触发双人合击。',
  },
  clone: {
    id: 'clone',
    name: '分身术',
    tags: [{ label: '忍', cls: 'white' }, { label: '效', cls: 'yellow' }],
    category: 'summon_clone',
    range: 2,
    aoe: 1,
    chakraCost: 2,
    power: 0,
    hits: 1,
    accuracy: 100,
    trainable: true,
    upgradeField: 'range',
    upgradePerRank: 1,
    upgradeHint: '距离',
    desc: '基础忍术，在周围空地制造分身诱饵，被击中一次即消失。',
  },
  shadow_clone: {
    id: 'shadow_clone',
    name: '影分身之术',
    tags: [{ label: '忍', cls: 'white' }, { label: '效', cls: 'yellow' }],
    category: 'summon_clone',
    range: 2,
    aoe: 1,
    chakraCost: 3,
    power: 0,
    hits: 1,
    accuracy: 100,
    trainable: true,
    upgradeField: 'range',
    upgradePerRank: 1,
    upgradeHint: '距离',
    desc: '在周围空地召唤可独立行动与使用技能的影分身，被击中一次消失。',
  },
  multi_clone: {
    id: 'multi_clone',
    name: '多重影分身',
    tags: [{ label: '忍', cls: 'white' }, { label: '连', cls: 'red' }],
    category: 'chain_prep',
    chakraCost: 5,
    accuracy: 100,
    effect: 'clone',
    chainable: true,
    chainBonusHits: 0,
    trainable: true,
    upgradeField: 'chainBonusHits',
    upgradePerRank: 1,
    upgradeHint: '连携攻击次数',
    desc: '消耗 5 查克拉起手连携：连携「色诱术」可发动「后宫术」，连携「忍者组合拳」可发动「漩涡鸣人连弹」，也可连携投掷忍具。',
  },
  transformation: {
    id: 'transformation',
    name: '变化术',
    tags: [{ label: '忍', cls: 'white' }, { label: '效', cls: 'yellow' }],
    category: 'disguise',
    range: 3,
    duration: 3,
    aoe: 1,
    chakraCost: 2,
    power: 0,
    hits: 1,
    accuracy: 100,
    trainable: true,
    upgradeField: 'duration',
    upgradePerRank: 1,
    upgradeHint: '持续回合',
    desc: '变身成目标角色的外貌。变成敌人后不会被敌方主动攻击；变成队友可触发同模型支援。',
  },
  substitute: {
    id: 'substitute',
    name: '替身术',
    tags: [{ label: '忍', cls: 'white' }, { label: '防', cls: 'yellow' }],
    category: 'defense_substitute',
    range: 0,
    aoe: 1,
    chakraCost: 3,
    escapeRange: 2,
    power: 0,
    hits: 1,
    accuracy: 100,
    trainable: true,
    upgradeField: 'escapeRange',
    upgradePerRank: 1,
    upgradeHint: '移动范围',
    desc: '待机时预扣 3 查克拉准备替身。受击时触发，可手动选择瞬移落点。',
  },
  fireball: {
    id: 'fireball',
    name: '火遁术',
    tags: [{ label: '忍', cls: 'white' }, { label: '攻', cls: 'yellow' }, { label: '连', cls: 'red' }],
    category: 'ninjutsu',
    range: 2,
    aoe: 1,
    chakraCost: 2,
    power: 15,
    hits: 1,
    accuracy: 95,
    chainable: true,
    trainable: true,
    upgradeField: 'power',
    upgradePerRank: 4,
    upgradeHint: '攻击力',
    desc: '将查克拉转变成火焰进行攻击。因连发的术不同，距离、范围也不同。',
  },
  blink: {
    id: 'blink',
    name: '瞬身术',
    tags: [{ label: '忍', cls: 'white' }, { label: '移', cls: 'yellow' }],
    category: 'teleport',
    range: 3,
    aoe: 1,
    chakraCost: 2,
    power: 0,
    hits: 1,
    accuracy: 100,
    trainable: true,
    upgradeField: 'range',
    upgradePerRank: 1,
    upgradeHint: '距离',
    desc: '高速移动至指定空地格子。',
  },
  dispel: {
    id: 'dispel',
    name: '解',
    tags: [{ label: '忍', cls: 'white' }, { label: '效', cls: 'yellow' }],
    category: 'dispel',
    range: 3,
    aoe: 1,
    chakraCost: 2,
    power: 0,
    hits: 1,
    accuracy: 100,
    trainable: false,
    desc: '解除异常或幻术状态，并可直接消除敌方分身。',
  },
  heal: {
    id: 'heal',
    name: '医疗忍术',
    tags: [{ label: '忍', cls: 'white' }, { label: '效', cls: 'yellow' }],
    category: 'heal',
    range: 2,
    aoe: 1,
    chakraCost: 3,
    power: 45,
    hits: 1,
    accuracy: 100,
    trainable: true,
    upgradeField: 'power',
    upgradePerRank: 15,
    upgradeHint: '回复量',
    desc: '为射程内的友方单位回复体力。',
  },
  tree_walk: {
    id: 'tree_walk',
    name: '树上行走',
    tags: [{ label: '技', cls: 'white' }],
    category: 'passive_terrain',
    terrainTag: 'tree',
    trainable: true,
    upgradeField: 'passive',
    upgradePerRank: 1,
    upgradeHint: '熟练度',
    desc: '凝聚查克拉于脚底，可穿越地图上的凸障碍物（岩石/树木）。',
  },
  water_walk: {
    id: 'water_walk',
    name: '水上行走',
    tags: [{ label: '技', cls: 'white' }],
    category: 'passive_terrain',
    terrainTag: 'water',
    trainable: true,
    upgradeField: 'passive',
    upgradePerRank: 1,
    upgradeHint: '熟练度',
    desc: '控制查克拉浮于水面，可通过地图上的河流/水面地形。',
  },
  long_jump: {
    id: 'long_jump',
    name: '跳远',
    tags: [{ label: '技', cls: 'white' }],
    category: 'passive_terrain',
    terrainTag: 'pit',
    trainable: true,
    upgradeField: 'passive',
    upgradePerRank: 1,
    upgradeHint: '熟练度',
    desc: '跳跃凹障碍物的技术，可穿越凹障碍物地段。',
  },
};

/**
 * 特定组合连携派生表
 * - key: `${firstSkillId}+${secondId}`
 */
export const CHAIN_COMBOS = {
  'fireball+eight_shuriken': {
    id: 'phoenix_flower',
    name: '凤仙火',
    aoeShape: 'cross5', // 中心 + 上下左右共 5 格
    range: 3,
    power: 10,
    hits: 4, // 每个目标攻击 4 次
    accuracy: 92,
    desc: '火遁术连携八方手里剑，十字形 5 格同时攻击 4 次。',
  },
  'fireball+fireball': {
    id: 'grand_fireball',
    name: '火遁·豪火球',
    aoeShape: 'single',
    range: 3,
    power: 32,
    hits: 1,
    accuracy: 95,
    desc: '双火遁术连携，集中爆发高威力火球。',
  },
  'multi_clone+combo': {
    id: 'uzumaki_barrage',
    name: '漩涡鸣人连弹',
    category: 'ninjutsu',
    aoeShape: 'single',
    range: 1,
    power: 10,
    hits: 5,
    accuracy: 95,
    effect: 'heavy',
    desc: '多重影分身连携忍者组合拳，对单体发动五段踢击。',
  },
  'multi_clone+sexy_jutsu': {
    id: 'harem_jutsu',
    name: '后宫术',
    category: 'ninjutsu',
    aoeShape: 'single',
    range: 1,
    power: 7,
    hits: 5,
    accuracy: 98,
    bindTurns: 1,
    defenseDownPct: .2,
    debuffTurns: 3,
    effect: 'support',
    desc: '多重影分身连携色诱术，发动 5 段「后宫术」奇袭并使目标定身一回合、防御降低 20% 三回合。',
  },
};

for (const [tool, name, power] of [
  ['strong_eight_shuriken', '凤仙火·强', 13], ['super_eight_shuriken', '凤仙火·超', 16],
]) {
  CHAIN_COMBOS[`fireball+${tool}`] = { ...CHAIN_COMBOS['fireball+eight_shuriken'], name, power };
}

for (const combo of Object.values(CHAIN_COMBOS)) {
  if (skillChoreography[combo.id]) Object.assign(combo, skillChoreography[combo.id]);
}

for (const [id, fields] of Object.entries({...extraSkills,...campaignSkills,...invasionSkills})) {
  SKILLS[id] = { ...SKILLS[id], ...fields, id };
}

SKILLS.naruto_rasengan = {
  ...skillChoreography.naruto_rasengan,
  id:'naruto_rasengan', name:'螺旋丸', category:'ninjutsu',
  tags:[{label:'忍',cls:'white'},{label:'攻',cls:'yellow'}],
  range:1, aoe:1, chakraCost:3, power:37, hits:1, accuracy:95, effect:'heavy',
  trainable:false, desc:'与影分身合力稳定旋转的查克拉，命中近身目标。短册街一战后习得。',
};
SKILLS.sasuke_chidori = { ...SKILLS.chidori, ...skillChoreography.sasuke_chidori, id: 'sasuke_chidori', name: '千鸟', desc: '佐助从卡卡西处习得的雷遁突刺。' };

export function getEffectiveSkillStats(skillId, trainedRanks = 0) {
  const base = SKILLS[skillId];
  if (!base) return null;
  const rank = Math.max(0, Math.min(base.maxTrainingRanks ?? 3, trainedRanks));
  const copy = { ...base, trainedRanks: rank };
  if (rank > 0 && base.upgradeField && base.upgradeField !== 'passive') {
    copy[base.upgradeField] = Math.max(1, (base[base.upgradeField] || 0) + base.upgradePerRank * rank);
  }
  return copy;
}
