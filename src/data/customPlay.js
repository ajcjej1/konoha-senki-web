// 原版扩展内容配置（中忍考试笔试、自由战斗、多阶忍具配方、影风车、主线剧情与回合事件）
import { ACTORS } from './actors.js';
import { STORY_COMICS } from './storyComics.js';
import { computeStatsAtLevel } from '../core/growth.js';
import { OST_TRACKS } from './soundtrackManifest.js';
import { withSkillChoreography } from './skillChoreography.js';
import { availableFighterSkills } from './campaignSkills.js';
import { lateFreeSkills } from './partOneSkills.js';

export const customExam = {
  "panorama": "chunin_hall",
  "afterStage": 31,
  "nextStage": 24,
  "passScore": 16,
  "questions": [
    {
      "prompt": "一支基本的忍者小队有几个人？",
      "choices": [
        "5 人",
        "3 人",
        "4 人"
      ],
      "answer": 2
    },
    {
      "prompt": "哪种丸药能随身带进战斗，吃下后三天不用进食？",
      "choices": [
        "兵粮丸",
        "烧烤丸",
        "红米丸"
      ],
      "answer": 0
    },
    {
      "prompt": "忍者五大国中，木叶、雾、砂、云之外还有哪个忍村？",
      "choices": [
        "音",
        "石",
        "草"
      ],
      "answer": 1
    },
    {
      "prompt": "以破坏敌人体表为主的体术叫什么？",
      "choices": [
        "柔拳",
        "豪拳",
        "中拳"
      ],
      "answer": 1
    },
    {
      "prompt": "控制查克拉的八门里，最靠下的是哪一门？",
      "choices": [
        "伤门",
        "休门",
        "惊门"
      ],
      "answer": 2
    },
    {
      "prompt": "全身的经络系统一共有多少个查克拉穴？",
      "choices": [
        "461 个",
        "261 个",
        "361 个"
      ],
      "answer": 2
    },
    {
      "prompt": "中忍选拔考试一年举行几次？",
      "choices": [
        "1 次",
        "3 次",
        "2 次"
      ],
      "answer": 2
    },
    {
      "prompt": "中忍通常执行哪两个级别的任务？",
      "choices": [
        "C 级和 D 级",
        "B 级和 C 级",
        "A 级和 B 级"
      ],
      "answer": 1
    },
    {
      "prompt": "体积比一般手里剑大得多的四角手里剑叫什么？",
      "choices": [
        "风魔手里剑",
        "伺魔手里剑",
        "恶魔手里剑"
      ],
      "answer": 0
    },
    {
      "prompt": "发动忍术所需的两种能量，除了身体能量还有什么？",
      "choices": [
        "精神能量",
        "生命能量",
        "性质能量"
      ],
      "answer": 0
    },
    {
      "prompt": "报名参加中忍考试至少要完成多少次任务？",
      "choices": [
        "7 次",
        "9 次",
        "8 次"
      ],
      "answer": 2
    },
    {
      "prompt": "负责追捕叛逃忍者的暗杀人员叫什么？",
      "choices": [
        "追捕忍",
        "追逐忍",
        "追忍"
      ],
      "answer": 2
    },
    {
      "prompt": "设置后延时引爆的忍具叫什么？",
      "choices": [
        "自爆符",
        "发火符",
        "引爆符"
      ],
      "answer": 2
    },
    {
      "prompt": "以血为契约召唤生物的忍术叫什么？",
      "choices": [
        "口先术",
        "口付术",
        "通灵之术"
      ],
      "answer": 2
    },
    {
      "prompt": "通过迷惑对手来制造混乱的术属于哪一类？",
      "choices": [
        "幻术",
        "体术",
        "咒印术"
      ],
      "answer": 0
    },
    {
      "prompt": "身体里像血管一样输送查克拉的通道叫什么？",
      "choices": [
        "颈脉系",
        "经络系",
        "颈椎系"
      ],
      "answer": 1
    },
    {
      "prompt": "开启查克拉通道上的全部八门叫什么？",
      "choices": [
        "八门正门之阵",
        "八门开门之阵",
        "八门遁甲之阵"
      ],
      "answer": 2
    },
    {
      "prompt": "傀儡术用查克拉来操纵什么？",
      "choices": [
        "人偶",
        "影子",
        "刀"
      ],
      "answer": 0
    },
    {
      "prompt": "记载情报并能以查克拉查看的卡片叫什么？",
      "choices": [
        "隐密卡",
        "认识卡",
        "暗号卡"
      ],
      "answer": 1
    },
    {
      "prompt": "忍者护手手背的位置装着什么？",
      "choices": [
        "药",
        "铁板",
        "手里剑"
      ],
      "answer": 1
    }
  ]
};

const freeSignatureSkills = {
  14: ["sand_coffin", "sand_clone", "sand_shield"],
  15: ["puppet_jutsu"],
  16: ["wind_scythe"],
  22: ["earth_fish", "mist_clone"],
  23: ["earth_fish", "mist_clone"],
  24: ["earth_fish", "mist_clone"],
  25: ["demon_chain"],
  26: ["demon_chain"],
  27: ["iaido"],
  28: ["iaido"],
};

export const FREE_BATTLE_LEVEL = 35;

export const NINJA_CARD_PROFILES = Object.fromEntries([
  ['志治美', '火之国大名的夫人，爱猫小虎常让木叶忍者接到寻猫委托。'],
  ['第三代火影', '猿飞日斩，统领木叶隐村，精通多种忍术。'],
  ['伊鲁卡', '忍者学校的教师，也是最早理解和支持鸣人的老师。'],
  ['惠比寿', '擅长指导查克拉控制的木叶特别上忍，担任木叶丸的家庭教师。'],
  ['山中井野', '第十班成员，擅长山中一族的心转身之术。'],
  ['奈良鹿丸', '第十班的战术头脑，以拟影术控制敌人。'],
  ['秋道丁次', '第十班成员，以倍化术和肉弹战车作战，珍视伙伴。'],
  ['猿飞阿斯玛', '第十班的指导上忍，擅长用查克拉刀近身战斗。'],
  ['业头', '鬼兄弟之一，与冥头配合用带毒锁链伏击护送队。'],
  ['冥头', '鬼兄弟之一，擅长与业头联手封锁目标退路。'],
  ['达兹纳', '波之国的造桥名匠，委托第七班护送自己回乡。'],
  ['草鞋', '受卡多雇佣的浪人武士，擅长近距离拔刀。'],
  ['草履', '草鞋的同伴，以居合斩阻挠第七班。'],
  ['伊那利', '达兹纳的外孙，在第七班的影响下重新鼓起勇气。'],
  ['津美', '伊那利的母亲，在波之国照料家人并接待第七班。'],
  ['卡多', '依靠海运垄断控制波之国的商人，雇佣忍者和浪人阻止建桥。'],
  ['白', '追随再不斩的少年，擅用千本和血继限界冰遁。'],
  ['桃地再不斩', '雾隐出身的叛忍，擅长雾隐术、水遁与斩首大刀。'],
  ['犬冢牙', '第八班成员，与忍犬赤丸配合，擅长追踪和牙通牙。'],
  ['夕日红', '第八班的指导上忍，擅长施展和识破幻术。'],
  ['旗木卡卡西', '第七班的指导上忍，曾在暗部任职。左眼的写轮眼能看破并复制忍术，独创雷切，重视团队合作。'],
].map(([name, bio], index) => [`忍识卡・${name}`, { number: index + 1, bio }]));

export const customPracticeStages = [
  [42, '演习场 · 单体木桩练习', './assets/art/map-39.webp', 14, '击败一个木桩。', 'pill', 40],
  [43, '演习场 · 三重木桩演习', './assets/art/map-39.webp', 14, '击败三个木桩。', 'shuriken', 60],
  [39, '演习场 · 第七班对卡卡西', './assets/art/map-39.webp', 10, '与旗木卡卡西对练。', 'smoke', 100],
  [4, '波之国支线 · 卡多伏兵', './assets/art/map-4.webp', 10, '击败卡多的四名部下，途中可开启宝箱。', 'dart', 120],
  [16, '木叶支线 · 森林傀儡阵', './assets/art/map-16.webp', 10, '击败森林里的三个傀儡人偶。', 'mini_scroll', 80],
].map(([id, title, mapImage, fieldSongId, text, supply, clearExp]) => ({
  id, mapId: id, title, chapterTitle: title, practice: true,
  mapImage, bgm: OST_TRACKS[fieldSongId].file, battleCue: OST_TRACKS[15].file,
  ...(fieldSongId === 14 ? { soloActorId: 1 } : {}),
  briefingLines: [{ text }], victoryConditions: ['击败所有敌人', '败北条件：我方全灭'],
  turnBonus: { cutoff: 6, bonusExp: 20, tipText: '6 回合内获胜可额外获得 20 经验。' },
  scoreRule: { clearExp }, fixedSupplies: [supply],
}));

export function deployPracticeStage(stage, map) {
  const { units, objects } = map.variants.find(variant => variant.variantIndex === 0);
  const position = ({ x, y, facingCode }) => ({ x, y, facing: facingCode });
  return {
    ...stage,
    playerSpawns: units.filter(unit => unit.spawnMode === 0).map(position),
    enemies: units.filter(unit => unit.spawnMode === 1).map(unit => ({
      ...position(unit), slot: unit.slot, actorId: unit.actorId, level: unit.levelByte,
      params: unit.baseParamsAtListedLevel, fixed: Boolean(stage.soloActorId),
      ...(unit.actorId === 7 ? { skills: ['combo', 'substitute'] } : {}),
    })),
    chests: objects.filter(object => object.typeCode === 2).map(({ slot, x, y }) => ({ slot, x, y, rewards: ['gunpowder'] })),
  };
}

export const customFreeBattle = {
  "maps": [
    {
      "mapId": 32,
      "title": "林间空地",
      "mapImage": "./assets/art/map-32.webp",
      bgm: OST_TRACKS[6].file,
      "playerSpawns": [
        {
          "x": 2,
          "y": 6,
          "facing": 1
        },
        {
          "x": 1,
          "y": 14,
          "facing": 1
        },
        {
          "x": 2,
          "y": 20,
          "facing": 1
        }
      ],
      "enemySpawns": [
        {
          "x": 10,
          "y": 8,
          "facing": 3
        },
        {
          "x": 11,
          "y": 14,
          "facing": 3
        },
        {
          "x": 11,
          "y": 20,
          "facing": 3
        }
      ]
    },
    {
      "mapId": 33,
      "title": "森林",
      "mapImage": "./assets/art/map-33.webp",
      bgm: OST_TRACKS[6].file,
      "playerSpawns": [
        {
          "x": 1,
          "y": 6,
          "facing": 1
        },
        {
          "x": 1,
          "y": 10,
          "facing": 1
        },
        {
          "x": 1,
          "y": 14,
          "facing": 1
        }
      ],
      "enemySpawns": [
        {
          "x": 7,
          "y": 4,
          "facing": 3
        },
        {
          "x": 7,
          "y": 8,
          "facing": 3
        },
        {
          "x": 7,
          "y": 12,
          "facing": 3
        }
      ]
    },
    {
      "mapId": 34,
      "title": "仓库",
      "mapImage": "./assets/art/map-34.webp",
      bgm: OST_TRACKS[10].file,
      "playerSpawns": [
        {
          "x": 1,
          "y": 8,
          "facing": 1
        },
        {
          "x": 2,
          "y": 10,
          "facing": 1
        },
        {
          "x": 3,
          "y": 12,
          "facing": 1
        }
      ],
      "enemySpawns": [
        {
          "x": 5,
          "y": 3,
          "facing": 3
        },
        {
          "x": 6,
          "y": 5,
          "facing": 3
        },
        {
          "x": 7,
          "y": 7,
          "facing": 3
        }
      ]
    },
    {
      "mapId": 35,
      "title": "兽之町",
      "mapImage": "./assets/art/map-35.webp",
      bgm: OST_TRACKS[10].file,
      "playerSpawns": [
        {
          "x": 1,
          "y": 9,
          "facing": 2
        },
        {
          "x": 9,
          "y": 15,
          "facing": 3
        },
        {
          "x": 3,
          "y": 26,
          "facing": 0
        }
      ],
      "enemySpawns": [
        {
          "x": 7,
          "y": 6,
          "facing": 2
        },
        {
          "x": 1,
          "y": 18,
          "facing": 1
        },
        {
          "x": 9,
          "y": 23,
          "facing": 0
        }
      ]
    },
    {
      "mapId": 36,
      "title": "死亡森林",
      "mapImage": "./assets/art/map-36.webp",
      bgm: OST_TRACKS[12].file,
      "playerSpawns": [
        {
          "x": 2,
          "y": 4,
          "facing": 1
        },
        {
          "x": 2,
          "y": 8,
          "facing": 1
        },
        {
          "x": 2,
          "y": 12,
          "facing": 1
        }
      ],
      "enemySpawns": [
        {
          "x": 10,
          "y": 4,
          "facing": 3
        },
        {
          "x": 10,
          "y": 8,
          "facing": 3
        },
        {
          "x": 10,
          "y": 12,
          "facing": 3
        }
      ]
    },
    {
      "mapId": 37,
      "title": "练习场",
      "mapImage": "./assets/art/map-37.webp",
      bgm: OST_TRACKS[14].file,
      "playerSpawns": [
        {
          "x": 3,
          "y": 5,
          "facing": 2
        },
        {
          "x": 5,
          "y": 4,
          "facing": 2
        },
        {
          "x": 7,
          "y": 5,
          "facing": 2
        }
      ],
      "enemySpawns": [
        {
          "x": 3,
          "y": 16,
          "facing": 0
        },
        {
          "x": 5,
          "y": 17,
          "facing": 0
        },
        {
          "x": 7,
          "y": 16,
          "facing": 0
        }
      ]
    },
    {
      "mapId": 38,
      "title": "红薯田",
      "mapImage": "./assets/art/map-38.webp",
      bgm: OST_TRACKS[14].file,
      "playerSpawns": [
        {
          "x": 5,
          "y": 3,
          "facing": 1
        },
        {
          "x": 1,
          "y": 10,
          "facing": 1
        },
        {
          "x": 5,
          "y": 17,
          "facing": 1
        }
      ],
      "enemySpawns": [
        {
          "x": 9,
          "y": 3,
          "facing": 3
        },
        {
          "x": 13,
          "y": 10,
          "facing": 3
        },
        {
          "x": 9,
          "y": 17,
          "facing": 3
        }
      ]
    }
  ],
  "roster": [
    {
      "actorId": 1,
      "name": "漩涡鸣人",
      "skills": [
        "combo",
        "shadow_clone",
        "multi_clone",
        "blink",
        "substitute",
        "transformation",
        "sexy_jutsu"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill",
        "smoke"
      ]
    },
    {
      "actorId": 2,
      "name": "宇智波佐助",
      "skills": [
        "combo",
        "fireball",
        "clone",
        "blink",
        "substitute",
        "windmill",
        "shadow_shuriken",
        "sharingan",
        "lions_barrage"
      ],
      "gear": [
        "fuma_shuriken",
        "eight_shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 3,
      "name": "春野樱",
      "skills": [
        "combo",
        "clone",
        "heal",
        "dispel",
        "blink",
        "substitute",
        "inner_sakura"
      ],
      "gear": [
        "pill",
        "strong_pill",
        "mini_scroll",
        "smoke"
      ]
    },
    {
      "actorId": 4,
      "name": "山中井野",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "mind_transfer"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 5,
      "name": "奈良鹿丸",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "shadow_possession"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 6,
      "name": "秋道丁次",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "human_boulder",
        "expansion_jutsu",
        "eat_snack"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 7,
      "name": "旗木卡卡西",
      "skills": [
        "combo",
        "chidori",
        "sharingan",
        "kancho",
        "shadow_clone",
        "blink",
        "substitute",
        "dispel"
      ],
      "gear": [
        "dart",
        "paper_tag",
        "pill",
        "smoke"
      ]
    },
    {
      "actorId": 8,
      "name": "犬冢牙",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "four_legs",
        "fang_over_fang",
        "beast_clone"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 9,
      "name": "油女志乃",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "parasitic_insects"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 10,
      "name": "日向雏田",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "byakugan_strike"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 11,
      "name": "日向宁次",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "byakugan_strike"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 12,
      "name": "李洛克",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "front_lotus",
        "leaf_hurricane",
        "leaf_whirlwind",
        "hidden_lotus",
        "eight_gates",
        "lee_promise"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 13,
      "name": "天天",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "tenten_shuriken",
        "tenten_kunai"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 17,
      "name": "萨克",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "slicing_sound_wave",
        "extreme_sound_wave"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 18,
      "name": "多斯",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "melody_arm"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 19,
      "name": "琴",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "kin_senbon"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 20,
      "name": "桃地再不斩",
      "skills": [
        "combo",
        "shadow_clone",
        "blink",
        "substitute",
        "zabuza_cleaver",
        "zabuza_dragon",
        "water_clone",
        "zabuza_waterfall",
        "hidden_mist",
        "water_prison"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 21,
      "name": "白",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "haku_mirrors",
        "haku_water",
        "haku_senbon"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    {
      "actorId": 29,
      "name": "大蛇丸",
      "skills": [
        "combo",
        "blink",
        "substitute",
        "dispel",
        "paralysis_bind",
        "orochimaru_wind",
        "soft_body",
        "curse_seal"
      ],
      "gear": [
        "shuriken",
        "dart",
        "pill"
      ]
    },
    ...[14, 15, 16, 22, 23, 24, 25, 26, 27, 28].map(actorId => ({
      actorId, name: ACTORS[actorId].name,
      skills: [...ACTORS[actorId].initialSkills, ...freeSignatureSkills[actorId]], gear: ['shuriken', 'dart', 'pill'],
    })),
    ...[56,70,71,72,73,74,75,76,77,78,79,88,89,90,91,92,93].map(actorId=>({
      actorId,name:ACTORS[actorId].name,skills:[...ACTORS[actorId].initialSkills],gear:['shuriken','dart','pill'],
    })),
  ].map(entry => ({ ...entry, level: FREE_BATTLE_LEVEL,
    skills:[...new Set([...entry.skills,...availableFighterSkills(entry.actorId,66),...(lateFreeSkills[entry.actorId]??[])])],
    params: computeStatsAtLevel(ACTORS[entry.actorId], FREE_BATTLE_LEVEL) }))
};

const gear = (id, name, category, role, stats, desc) => ({
  id, name, kind: 'gear', category, tags: [{ label: '具', cls: 'white' }, { label: role, cls: 'yellow' }],
  accuracy: 100, hits: 1, ...stats, desc,
});

export const extraTools = {
  strong_paper_tag: gear('strong_paper_tag', '强力引爆符', 'projectile', '攻',
    { power: 36, range: 2, delay: 1, radius: 1 }, '布设一枚强化符咒，下回合在半径 1 格内爆炸。'),
  super_paper_tag: gear('super_paper_tag', '超引爆符', 'projectile', '攻',
    { power: 48, range: 2, delay: 1, radius: 2 }, '布设一枚高威力符咒，下回合在半径 2 格内爆炸。'),
  extended_scroll: gear('extended_scroll', '延续微型卷轴', 'barrier', '效',
    { range: 4, barrier: true, turns: 3 }, '在 4 格内展开结界，阻挡敌方移动与瞬移，持续 3 回合。'),
  heavy_fuma_shuriken: gear('heavy_fuma_shuriken', '重型风魔手里剑', 'projectile', '攻',
    { power: 24, hits: 2, range: 4, lineOnly: true, accuracy: 92, projectileStyle: 'fuma', substitutesForTool: 'fuma_shuriken' },
    '沿直线投出重型四刃手里剑，可用作影风车的前置装备。'),
  cleanse_pill: gear('cleanse_pill', '解毒兵粮丸', 'heal', '效',
    { range: 1, healRatio: .5, cleanse: true }, '回复最大体力的 50%，同时解除自身或临格队友的异常。'),
  curse_smoke: gear('curse_smoke', '诅咒毒烟弹', 'projectile', '效',
    { range: 3, power: 0, effect: 'support', sureHit: true, statDownPct: .15, statDownTurns: 3, poison: true, poisonTurns: 3 },
    '使目标攻击、防御、敏捷降低 15% 并中毒，均持续 3 回合。'),
  pollen_smoke: gear('pollen_smoke', '花粉烟玉', 'projectile', '效',
    { range: 3, power: 0, effect: 'support', sureHit: true, statDownPct: .15, statDownTurns: 2, statDownAffectsDefense: false },
    '使目标攻击与敏捷降低 15%，持续 2 回合。'),
  aroma_smoke: gear('aroma_smoke', '甜香烟玉', 'heal', '效',
    { range: 1, healRatio: .3, restoreChakra: 3 }, '回复自身或临格队友最大体力的 30% 与 3 点查克拉。'),
  charm_dart: gear('charm_dart', '木天蓼飞镖', 'projectile', '攻',
    { range: 3, lineOnly: true, power: 26, bindTurns: 1, projectileStyle: 'kunai' }, '沿直线投掷，命中后使目标定身 1 回合。'),
  poison_smoke: {
    id: 'poison_smoke', name: '强力毒烟弹', kind: 'gear', category: 'projectile', effect: 'support',
    tags: [{ label: '具', cls: 'white' }, { label: '效', cls: 'yellow' }],
    range: 3, power: 0, accuracy: 100, sureHit: true, statDownPct: .1, statDownTurns: 2,
    desc: '使目标攻击、防御、敏捷各降低 10%，持续 2 回合，可用「解」解除。',
  },
  "feather_shuriken": {
    "id": "feather_shuriken",
    "name": "羽根手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 6,
    "hits": 3,
    "range": 4,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 90,
    "desc": "装有铁羽毛的远距离手里剑，射程延长至 4 格。"
  },
  "strong_feather_shuriken": {
    "id": "strong_feather_shuriken",
    "name": "强力羽根手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 6,
    "hits": 3,
    "range": 5,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 90,
    "desc": "进一步强化的羽根手里剑，直线射程可达 5 格。"
  },
  "super_feather_shuriken": {
    "id": "super_feather_shuriken",
    "name": "超羽根手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 10,
    "hits": 3,
    "range": 5,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 92,
    "desc": "最高阶羽根手里剑，5 格远射且单发威力大幅提升。"
  },
  "strong_alu_shuriken": {
    "id": "strong_alu_shuriken",
    "name": "强力铝制手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 6,
    "hits": 5,
    "range": 3,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 90,
    "desc": "超轻铝制手里剑，一次可连续投掷 5 枚。"
  },
  "super_alu_shuriken": {
    "id": "super_alu_shuriken",
    "name": "超铝制手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 10,
    "hits": 5,
    "range": 3,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 92,
    "desc": "最高阶铝制手里剑，5 连发高威力压制。"
  },
  "strong_eight_shuriken": {
    "id": "strong_eight_shuriken",
    "name": "强力八方手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 10,
    "hits": 3,
    "range": 3,
    "lineOnly": true,
    "diagonal": true,
    "aoe": 1,
    "accuracy": 90,
    "desc": "强化后的八方手里剑，可向八方向直线连投 3 枚。"
  },
  "super_eight_shuriken": {
    "id": "super_eight_shuriken",
    "name": "超八方手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 14,
    "hits": 3,
    "range": 3,
    "lineOnly": true,
    "diagonal": true,
    "aoe": 1,
    "accuracy": 92,
    "desc": "最高阶八方手里剑，八方向高威力三连投掷。"
  },
  "poison_shuriken": {
    "id": "poison_shuriken",
    "name": "毒手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 6,
    "hits": 3,
    "range": 3,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 90,
    "poison": true,
    "desc": "涂抹毒草汁液的手里剑，命中后使敌人陷入中毒状态。"
  },
  "strong_poison_shuriken": {
    "id": "strong_poison_shuriken",
    "name": "强力毒手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 10,
    "hits": 3,
    "range": 3,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 90,
    "poison": true,
    "desc": "强力剧毒手里剑，高威力连投并附加中毒。"
  },
  "super_poison_shuriken": {
    "id": "super_poison_shuriken",
    "name": "超毒手里剑",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 14,
    "hits": 3,
    "range": 3,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 92,
    "poison": true,
    "desc": "最高阶剧毒手里剑，兼具猛烈直伤与持续毒素。"
  },
  "super_feather_dart": {
    "id": "super_feather_dart",
    "name": "超羽根苦无",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 30,
    "hits": 1,
    "range": 4,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 96,
    "desc": "最高阶羽根飞镖苦无，4 格远射且威力高达 30。"
  },
  "strong_double_dart": {
    "id": "strong_double_dart",
    "name": "强力两刃苦无",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 32,
    "hits": 1,
    "range": 2,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 95,
    "desc": "进一步锻造的双刃苦无，单发攻击力高达 32。"
  },
  "super_double_dart": {
    "id": "super_double_dart",
    "name": "超两刃苦无",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 36,
    "hits": 1,
    "range": 2,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 96,
    "desc": "最高阶双刃苦无，单发威力达到 36。"
  },
  "poison_dart": {
    "id": "poison_dart",
    "name": "毒苦无",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 24,
    "hits": 1,
    "range": 2,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 95,
    "poison": true,
    "desc": "涂有毒草的飞镖苦无，命中后附加中毒状态。"
  },
  "strong_poison_dart": {
    "id": "strong_poison_dart",
    "name": "强力毒苦无",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 28,
    "hits": 1,
    "range": 2,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 95,
    "poison": true,
    "desc": "强化剧毒苦无，高单发威力并使敌人中毒。"
  },
  "super_poison_dart": {
    "id": "super_poison_dart",
    "name": "超毒苦无",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "projectile",
    "power": 32,
    "hits": 1,
    "range": 2,
    "lineOnly": true,
    "aoe": 1,
    "accuracy": 96,
    "poison": true,
    "desc": "最高阶剧毒苦无，单发 32 威力并附加中毒。"
  },
  "strong_smoke": {
    "id": "strong_smoke",
    "name": "强力烟玉",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "防",
        "cls": "yellow"
      }
    ],
    "category": "defense",
    "escapeRange": 3,
    "accuracy": 100,
    "desc": "行动结束时预备，受击脱身时可选 3 格内任意空地。"
  },
  "super_smoke": {
    "id": "super_smoke",
    "name": "超烟玉",
    "kind": "gear",
    "tags": [
      {
        "label": "具",
        "cls": "white"
      },
      {
        "label": "防",
        "cls": "yellow"
      }
    ],
    "category": "defense",
    "escapeRange": 4,
    "accuracy": 100,
    "desc": "行动结束时预备，受击脱身时可选 4 格内任意空地。"
  }
};

export const extraRecipes = [
  { base: 'smoke', material: 'poison_herb', result: 'poison_smoke' },
  {
    "base": "shuriken",
    "material": "iron_wing",
    "result": "feather_shuriken"
  },
  {
    "base": "feather_shuriken",
    "material": "iron_wing",
    "result": "strong_feather_shuriken"
  },
  {
    "base": "strong_feather_shuriken",
    "material": "enhancer",
    "result": "super_feather_shuriken"
  },
  {
    "base": "alu_shuriken",
    "material": "alu_can",
    "result": "strong_alu_shuriken"
  },
  {
    "base": "strong_alu_shuriken",
    "material": "enhancer",
    "result": "super_alu_shuriken"
  },
  {
    "base": "shuriken",
    "material": "steel_stone",
    "result": "eight_shuriken"
  },
  {
    "base": "eight_shuriken",
    "material": "steel_stone",
    "result": "strong_eight_shuriken"
  },
  {
    "base": "strong_eight_shuriken",
    "material": "enhancer",
    "result": "super_eight_shuriken"
  },
  {
    "base": "shuriken",
    "material": "poison_herb",
    "result": "poison_shuriken"
  },
  {
    "base": "poison_shuriken",
    "material": "poison_herb",
    "result": "strong_poison_shuriken"
  },
  {
    "base": "strong_poison_shuriken",
    "material": "enhancer",
    "result": "super_poison_shuriken"
  },
  {
    "base": "dart",
    "material": "iron_wing",
    "result": "feather_dart"
  },
  {
    "base": "strong_feather_dart",
    "material": "enhancer",
    "result": "super_feather_dart"
  },
  {
    "base": "double_dart",
    "material": "steel_stone",
    "result": "strong_double_dart"
  },
  {
    "base": "strong_double_dart",
    "material": "enhancer",
    "result": "super_double_dart"
  },
  {
    "base": "dart",
    "material": "poison_herb",
    "result": "poison_dart"
  },
  {
    "base": "poison_dart",
    "material": "poison_herb",
    "result": "strong_poison_dart"
  },
  {
    "base": "strong_poison_dart",
    "material": "enhancer",
    "result": "super_poison_dart"
  },
  {
    "base": "pill",
    "material": "flour",
    "result": "strong_pill"
  },
  {
    "base": "strong_pill",
    "material": "enhancer",
    "result": "super_pill"
  },
  {
    "base": "smoke",
    "material": "flour",
    "result": "strong_smoke"
  },
  {
    "base": "strong_smoke",
    "material": "enhancer",
    "result": "super_smoke"
  },
  { base: 'paper_tag', material: 'gunpowder', result: 'strong_paper_tag' },
  { base: 'strong_paper_tag', material: 'toad_oil', result: 'super_paper_tag' },
  { base: 'mini_scroll', material: 'toad_oil', result: 'extended_scroll' },
  { base: 'fuma_shuriken', material: 'lead_stone', result: 'heavy_fuma_shuriken' },
  { base: 'pill', material: 'beef_essence', result: 'strong_pill' },
  { base: 'strong_pill', material: 'horse_essence', result: 'super_pill' },
  { base: 'pill', material: 'clear_water', result: 'cleanse_pill' },
  { base: 'poison_smoke', material: 'curse_water', result: 'curse_smoke' },
  { base: 'smoke', material: 'cedar_pollen', result: 'pollen_smoke' },
  { base: 'smoke', material: 'sweet_perfume', result: 'aroma_smoke' },
  { base: 'dart', material: 'silvervine', result: 'charm_dart' },
];

function technique(name, category, type, role, desc, stats) {
  const colors = { 忍: 'white', 体: 'white', 具: 'white', 他: 'white', 攻: 'yellow', 效: 'yellow', 防: 'yellow' };
  return { name, category, tags: [type, role].map(label => ({ label, cls: colors[label] })), desc,
    accuracy: 95, hits: 1, trainable: false, ...stats };
}

export const LEE_GATE_NAMES = ['第一 开门 开', '第二 休门 开', '第三 生门 开', '第四 伤门 开', '第五 杜门 开'];

export const extraSkills = withSkillChoreography({
  eight_gates: technique('八门遁甲', 'taijutsu', '体', '效', '依次开启至多五门，每开一门提升 15% 攻击与敏捷，强化续至 4 回合。每次消耗 18 体力。',
    { range: 0, chakraCost: 0, hpCost: 18, selfTarget: true, gateDuration: 4, effect: 'crisis' }),
  lee_promise: technique('我同意！！！！', 'taijutsu', '体', '效', '解除自身异常并恢复 25% 最大体力，每场战斗可用一次。',
    { range: 0, chakraCost: 0, hpCost: 0, selfHeal: true, healRatio: .25, cleanseSelf: true, canUseWhileBound: true, effect: 'heal' }),
  sexy_jutsu: technique('色诱术', 'ninjutsu', '忍', '效', '近身攻击一名敌人，使其定身一回合，防御降低 20% 三回合。',
    { range: 1, chakraCost: 1, power: 5, accuracy: 60, bindTurns: 1, defenseDownPct: .2, debuffTurns: 3, effect: 'support',
      trainable: true, maxTrainingRanks: 2, upgradeField: 'power', upgradePerRank: 5, upgradeHint: '攻击力' }),
  shadow_shuriken: technique('影手里剑', 'projectile', '具', '攻', '以藏在飞刃影中的手里剑连击。',
    { range: 3, lineOnly: true, chakraCost: 2, power: 12, hits: 2, projectileStyle: 'shuriken' }),
  sharingan: technique('写轮眼', 'self_buff', '忍', '效', '攻击提高 20%，持续三回合。连携攻击时，该招威力提高 35%。',
    { range: 0, chakraCost: 2, attackUpPct: .2, buffTurns: 3, effect: 'support', chainable: true }),
  lions_barrage: technique('狮子连弹', 'taijutsu', '体', '攻', '挑飞近身敌人后连续三段追击。',
    { range: 1, chakraCost: 3, power: 14, hits: 3, effect: 'heavy' }),
  inner_sakura: technique('樱的内心', 'self_buff', '体', '效', '解除自身中毒、降防和定身，攻击提高 25%，持续三回合。',
    { range: 0, chakraCost: 2, cleanseSelf: true, attackUpPct: .25, buffTurns: 3, effect: 'support' }),
  mind_transfer: technique('心转身术', 'ninjutsu', '忍', '效', '短暂控制目标，使其定身一回合。',
    { range: 3, chakraCost: 2, power: 0, bindTurns: 1, effect: 'support' }),
  shadow_possession: technique('拟影术', 'ninjutsu', '忍', '效', '以影子束缚目标两回合。',
    { range: 3, chakraCost: 2, power: 0, bindTurns: 2, effect: 'support' }),
  expansion_jutsu: technique('倍化术', 'self_buff', '忍', '效', '攻击和防御提高 20%，持续三回合。',
    { range: 0, chakraCost: 2, attackUpPct: .2, defenseUpPct: .2, buffTurns: 3, effect: 'support' }),
  human_boulder: technique('肉弹战车', 'taijutsu', '体', '攻', '沿直线滚动撞击敌人。',
    { range: 2, lineOnly: true, chakraCost: 2, power: 26, effect: 'heavy' }),
  eat_snack: technique('吃', 'heal', '他', '效', '吃下点心，回复自己 90 点体力。',
    { range: 0, chakraCost: 2, selfHeal: true, healHp: 90, effect: 'heal' }),
  beast_clone: technique('兽人分身', 'summon_clone', '忍', '效', '在空地召出一个可独立行动的分身。',
    { range: 2, chakraCost: 3, effect: 'clone' }),
  four_legs: technique('四脚术', 'taijutsu', '体', '攻', '以四脚着地的姿态沿直线疾冲。',
    { range: 3, lineOnly: true, chakraCost: 2, power: 28, effect: 'heavy' }),
  fang_over_fang: technique('牙通牙', 'taijutsu', '体', '攻', '需赤丸处于兽人分身状态。牙和赤丸同时旋转夹击，造成两段伤害。',
    { range: 3, lineOnly: true, chakraCost: 3, power: 24, hits: 2, effect: 'heavy' }),
  parasitic_insects: technique('寄坏虫术', 'ninjutsu', '忍', '攻', '以虫群攻击并削减目标 2 点查克拉。',
    { range: 3, chakraCost: 2, power: 20, chakraDrain: 2, effect: 'projectile', projectileStyle: 'insects' }),
  byakugan_strike: technique('白眼·柔拳', 'taijutsu', '体', '攻', '两段柔拳攻击经络，削减目标 1 点查克拉。',
    { range: 1, chakraCost: 2, power: 14, hits: 2, accuracy: 98, chakraDrain: 1, effect: 'strike' }),
  leaf_whirlwind: technique('木叶旋风', 'taijutsu', '体', '攻', '消耗体力使出近身回旋踢。',
    { range: 1, chakraCost: 0, hpCost: 8, power: 22, effect: 'strike' }),
  leaf_hurricane: technique('木叶烈风', 'taijutsu', '体', '攻', '消耗体力使出重扫踢。',
    { range: 1, chakraCost: 0, hpCost: 14, power: 28, effect: 'heavy' }),
  front_lotus: technique('表莲华', 'taijutsu', '体', '攻', '消耗体力将近身目标挑起并重摔。',
    { range: 1, chakraCost: 0, hpCost: 24, power: 22, hits: 2, effect: 'heavy' }),
  hidden_lotus: technique('里莲华', 'taijutsu', '体', '攻', '大量消耗体力，发动三段高速打击。',
    { range: 1, chakraCost: 0, hpCost: 40, power: 24, hits: 3, effect: 'heavy' }),
  tenten_shuriken: technique('手里剑齐射', 'projectile', '具', '攻', '沿直线投出四枚手里剑。',
    { range: 3, lineOnly: true, chakraCost: 2, power: 7, hits: 4, projectileStyle: 'shuriken' }),
  tenten_kunai: technique('飞镖连投', 'projectile', '具', '攻', '沿直线连续投掷两枚飞镖。',
    { range: 3, lineOnly: true, chakraCost: 2, power: 14, hits: 2, projectileStyle: 'kunai' }),
  sand_clone: technique('砂分身', 'summon_clone', '忍', '效', '在空地凝聚一个砂分身。',
    { range: 2, chakraCost: 3, effect: 'clone' }),
  sand_shield: technique('砂盾', 'self_buff', '忍', '防', '以砂护身，防御提高 30%，持续三回合。',
    { range: 0, chakraCost: 2, defenseUpPct: .3, buffTurns: 3, effect: 'support' }),
  sand_coffin: technique('砂缚柩', 'ninjutsu', '忍', '攻', '以砂包裹并挤压目标，使其定身一回合。',
    { range: 3, chakraCost: 3, power: 30, bindTurns: 1, effect: 'heavy' }),
  puppet_jutsu: technique('傀儡术', 'ninjutsu', '忍', '攻', '操纵傀儡攻击，使目标以 10% 比例中毒三回合。',
    { range: 3, chakraCost: 2, power: 24, poison: true, poisonTurns: 3, poisonRate: .1, effect: 'strike' }),
  wind_scythe: technique('镰鼬术', 'ninjutsu', '忍', '攻', '以风刃扫击目标周围十字五格。',
    { range: 3, chakraCost: 3, power: 24, aoeShape: 'cross5', effect: 'projectile', projectileStyle: 'wind', impactArt: 'slash' }),
  slicing_sound_wave: technique('斩空波', 'ninjutsu', '忍', '攻', '沿直线发射冲击波。',
    { range: 3, lineOnly: true, chakraCost: 2, power: 24, effect: 'projectile', projectileStyle: 'sound' }),
  extreme_sound_wave: technique('斩空极波', 'ninjutsu', '忍', '攻', '沿直线释放高压冲击。',
    { range: 4, lineOnly: true, chakraCost: 3, power: 34, effect: 'heavy' }),
  melody_arm: technique('响鸣穿', 'ninjutsu', '忍', '攻', '以声波扰乱敌人，使其定身一回合。',
    { range: 2, chakraCost: 2, power: 22, bindTurns: 1, effect: 'projectile', projectileStyle: 'sound' }),
  kin_senbon: technique('千本', 'projectile', '具', '攻', '沿直线或斜线射出三枚千本。',
    { range: 3, lineOnly: true, diagonal: true, chakraCost: 2, power: 8, hits: 3, projectileStyle: 'senbon' }),
  zabuza_waterfall: technique('水遁·大瀑布术', 'ninjutsu', '忍', '攻', '洪流冲击目标周围十字五格。',
    { range: 3, chakraCost: 4, power: 36, aoeShape: 'cross5', effect: 'projectile', projectileStyle: 'water', impactArt: 'water' }),
  hidden_mist: technique('雾隐术', 'self_buff', '忍', '效', '浓雾掩护自身，防御提高 20%，持续三回合。',
    { range: 0, chakraCost: 2, defenseUpPct: .2, buffTurns: 3, effect: 'support' }),
  water_prison: technique('水牢术', 'ninjutsu', '忍', '效', '以水牢困住近身目标两回合。',
    { range: 1, chakraCost: 3, power: 12, bindTurns: 2, effect: 'projectile', projectileStyle: 'water', impactArt: 'water' }),
  earth_fish: technique('土遁·土中映鱼术', 'ninjutsu', '忍', '攻', '借地形掩护突袭敌人。',
    { range: 3, chakraCost: 2, power: 24, effect: 'heavy' }),
  mist_clone: technique('胧分身术', 'summon_clone', '忍', '效', '在空地召出一个胧分身。',
    { range: 2, chakraCost: 3, effect: 'clone' }),
  demon_chain: technique('特殊锁链', 'ninjutsu', '忍', '攻', '沿直线甩出带毒锁链，使目标中毒三回合。',
    { range: 5, lineOnly: true, chakraCost: 1, power: 28, poison: true, poisonTurns: 3, projectileStyle: 'kunai' }),
  iaido: technique('居合', 'taijutsu', '体', '攻', '沿直线拔刀斩击，无需查克拉。',
    { range: 2, lineOnly: true, chakraCost: 0, enemyActive: true, power: 22, effect: 'strike', impactArt: 'slash' }),
  soft_body: technique('软改造', 'ninjutsu', '忍', '攻', '伸长躯体打击远处敌人。',
    { range: 3, chakraCost: 2, power: 28, effect: 'strike' }),
  orochimaru_wind: technique('风遁术', 'ninjutsu', '忍', '攻', '以风刃攻击目标周围十字五格。',
    { range: 3, chakraCost: 3, power: 30, aoeShape: 'cross5', effect: 'projectile', projectileStyle: 'wind', impactArt: 'slash' }),
  paralysis_bind: technique('金缚术', 'ninjutsu', '忍', '效', '使目标定身两回合。',
    { range: 3, chakraCost: 2, power: 0, bindTurns: 2, effect: 'support' }),
  curse_seal: technique('咒印', 'ninjutsu', '忍', '攻', '使目标中毒并降低防御 20%，均持续三回合。',
    { range: 1, chakraCost: 3, power: 34, poison: true, poisonTurns: 3, defenseDownPct: .2, debuffTurns: 3, effect: 'strike' }),
  bear_palm: technique('张手', 'taijutsu', '体', '攻', '野熊以重掌近身攻击。',
    { basicAction: true, range: 1, chakraCost: 0, enemyActive: true, power: 24, effect: 'heavy' }),
  tiger_fang: technique('犬齿', 'taijutsu', '体', '攻', '猛虎近身突扑撕咬。',
    { basicAction: true, range: 1, chakraCost: 0, enemyActive: true, power: 24, effect: 'heavy' }),
  bee_sting: technique('蜂刺', 'taijutsu', '体', '攻', '近身蜇刺，使目标中毒两回合。',
    { basicAction: true, range: 1, chakraCost: 0, enemyActive: true, power: 10, poison: true, poisonTurns: 2, effect: 'strike' }),
  water_clone: {
    actorId: 20, name: '水分身之术', category: 'summon_clone', range: 2, chakraCost: 3,
    desc: '在射程内召唤一名水分身。',
  },
  zabuza_cleaver: {
    actorId: 20, name: '斩首大刀', category: 'taijutsu', range: 1, chakraCost: 2, power: 32, accuracy: 96,
  },
  zabuza_dragon: {
    actorId: 20, name: '水遁·水龙弹之术', category: 'ninjutsu', range: 4, chakraCost: 4, power: 42,
    accuracy: 93, isProjectile: true, projectileStyle: 'water',
  },
  haku_water: {
    actorId: 21, name: '千杀水翔', category: 'ninjutsu', range: 3, chakraCost: 3, power: 12, hits: 4, accuracy: 94,
  },
  haku_senbon: {
    actorId: 21, name: '千本', category: 'projectile', range: 4, chakraCost: 2, power: 8, hits: 3,
    accuracy: 95, lineOnly: true, diagonal: true,
  },
  haku_mirrors: {
    actorId: 21, name: '魔镜冰晶', category: 'ninjutsu', range: 1, chakraCost: 4, power: 29,
    hits: 2, accuracy: 94, effect: 'heavy',
  },
  "chidori": {
    "id": "chidori",
    "name": "雷切",
    "tags": [
      { "label": "忍", "cls": "white" },
      { "label": "攻", "cls": "yellow" }
    ],
    "category": "ninjutsu",
    "range": 1,
    "aoe": 1,
    "chakraCost": 4,
    "power": 46,
    "hits": 1,
    "accuracy": 98,
    "trainable": false,
    "desc": "卡卡西独创的 S 级雷遁奥义，将高浓度查克拉化为雷电贯穿对手。"
  },
  "kancho": {
    "id": "kancho",
    "name": "千年杀",
    "tags": [
      { "label": "体", "cls": "white" },
      { "label": "攻", "cls": "yellow" }
    ],
    "category": "taijutsu",
    "range": 1,
    "aoe": 1,
    "chakraCost": 2,
    "power": 28,
    "hits": 1,
    "accuracy": 96,
    "trainable": false,
    "defenseDownPct": 0.2,
    "debuffTurns": 3,
    "desc": "木叶体术奥义。命中使目标防御降低 20%，持续 3 回合。"
  },
  "windmill": {
    "id": "windmill",
    "name": "影风车",
    "tags": [
      {
        "label": "忍",
        "cls": "white"
      },
      {
        "label": "攻",
        "cls": "yellow"
      }
    ],
    "category": "ninjutsu",
    "range": 4,
    "lineOnly": true,
    "aoe": 1,
    "chakraCost": 3,
    "power": 28,
    "hits": 2,
    "accuracy": 94,
    "requiresTool": "fuma_shuriken",
    "trainable": true,
    "upgradeField": "range",
    "upgradePerRank": 1,
    "upgradeHint": "距离",
    "desc": "装备风魔手里剑后可施展，向直线方向连续掷出双层影手里剑。"
  }
});

const forestScenes = {
  24: './assets/art/map-24.webp',
  25: './assets/art/map-25.webp',
  26: './assets/art/map-26.webp',
  27: './assets/art/map-27.webp',
  28: './assets/art/map-28.webp',
  29: './assets/art/map-29.webp',
  30: './assets/art/map-30.webp',
  46: './assets/art/map-46.webp',
};
const forestClearing = './assets/art/battle-bg-forest.png';
const examHall = './assets/art/panoramas/chunin_hall.png';
const dialogue = (bg, lines) => lines.map(([speaker, text, comic]) => ({ speaker, text, bg: comic ? STORY_COMICS[comic] : bg }));

export const customStories = {
  24: {
    before: dialogue(forestClearing, [
      ['红豆', '第二场考试开始。各班手里只有天、地之书中的一卷。集齐两卷，三人一起到中央高塔，才算过关。'],
      ['红豆', '到高塔之前不许打开卷轴。记清楚了，就进死亡森林吧！'],
    ]).concat(dialogue(forestScenes[24], [
      ['小樱', '停一下！前面的落叶全在动……是巨型蜈蚣！'],
      ['鸣人', '才进门就来这么大一群？好，先开出一条路！'],
    ])),
    after: dialogue(forestScenes[24], [
      ['佐助', '巨虫退回树林了。趁路还通着，走。'],
      ['小樱', '卷轴在这里。我们得继续深入森林，别离得太远。'],
    ]),
  },
  25: {
    before: dialogue(forestScenes[25], [
      ['井野', '小樱？在这里碰上你们正好。卷轴交出来吧！'],
      ['鹿丸', '丁次，别追太远。林子这么窄，正好让他们自己走进来。'],
      ['丁次', '好，解决了再吃。'],
      ['小樱', '想拿卷轴，就凭本事来，井野！'],
    ]),
    after: dialogue(forestScenes[25], [
      ['鹿丸', '收手吧。再打下去，别的队伍就该听见了。'],
      ['井野', '这次先让你们过去。小樱，下次我可不会这么客气。'],
      ['小樱', '好啊。我也等着呢。'],
    ]),
  },
  26: {
    before: dialogue(forestScenes[26], [
      ['牙', '赤丸闻到了！鸣人，你们几个早就被我们盯上了！'],
      ['志乃', '我的虫已经沿两边散开。直走只会被夹在中间。'],
      ['雏田', '鸣人君……对不起，这里是考试，我们也得拿到卷轴。'],
      ['鸣人', '要拦第七班？那你们可得追得上我！'],
    ]),
    after: dialogue(forestScenes[26], [
      ['志乃', '虫群散开了。他们已经越过包围线。'],
      ['牙', '啧，鸣人，你们运气真好！'],
      ['佐助', '趁他们重整队形之前走。'],
    ]),
  },
  27: {
    before: dialogue(forestScenes[27], [
      ['宁次', '前面是第七班。两侧都没有其他队伍。'],
      ['小李', '佐助君！刚才那场没打完，这次请再和我比试一次！'],
      ['天天', '小李，先说好，咱们是来拿卷轴的。'],
      ['佐助', '那就一起上吧。'],
    ]),
    after: dialogue(forestScenes[27], [
      ['天天', '胜负已经分了，就到这里吧。'],
      ['宁次', '前面的林子有股不寻常的查克拉。你们过去时当心。'],
      ['小李', '佐助君，下次我们在演习场堂堂正正地比一场！'],
    ]),
  },
  28: {
    before: dialogue(forestScenes[28], [
      ['小樱', '刚才那股气息……佐助，树后面有东西！'],
      ['大蛇丸', '眼力不错。宇智波佐助，让我看看你的写轮眼。'],
      ['鸣人', '好大的蛇！喂，佐助，别被这个家伙吓住！'],
    ]),
    after: dialogue(forestScenes[28], [
      ['大蛇丸', '这一枚咒印送给你，佐助。想变强的时候，你会想起我的。'],
      ['小樱', '佐助！他已经走了。撑住，别睡过去！'],
      ['佐助', '脖子……像在烧。可我还有必须做的事。下次，我不会再动不了。'],
    ]),
  },
  29: {
    before: dialogue(forestScenes[29], [
      ['多斯', '天已经黑了。趁宇智波还没醒，动手。'],
      ['萨克', '小姑娘，一个人挡在前面有用吗？'],
      ['琴', '她身后可还有两个动不了的。'],
      ['小樱', '以前总是你们保护我。今天换我守在这里，谁也别想过去！'],
      ['小李', '樱同学，你布的绊线我看见了。守住后面，这一边让我来！'],
    ]),
    after: dialogue(forestScenes[29], [
      ['井野', '丁次顶住正面！鹿丸，影子再向左一点。小樱一个人撑到现在，我们还躲什么？'],
      ['鹿丸', '抓住了。小樱，把小李拉到树下，快！'],
      ['佐助', '小樱，是谁把你伤成这样的？'],
      ['萨克', '他脖子上的黑纹……怎么一直爬到脸上了？放开我的手！'],
      ['小樱', '佐助，够了！我在这里。求你，停下来！'],
      ['多斯', '咒印退了……卷轴放在这儿。萨克、琴，我们走。'],
      ['井野', '你一直从背后抱着他，手都在抖。行了，小樱，他听见你了。'],
    ]),
  },
  30: {
    before: dialogue(forestScenes[30], [
      ['胧', '想去中央高塔？正好，把你们的天之书留下。'],
      ['梦火', '胧分身已经把路封住了。你们猜，哪个才是真身？'],
      ['篝', '别跟他们废话，抢了卷轴就走。'],
      ['小樱', '他们手上是地之书。盯紧真身，别被假动作牵着走。'],
    ]),
    after: dialogue(forestScenes[30], [
      ['佐助', '地之书拿到了。没有人追上来。'],
      ['小樱', '天之书和地之书都齐了，去高塔吧！'],
      ['鸣人', '再走最后一段路，三个人一起到！'],
    ]),
  },
  31: {
    before: [
      {
        "speaker": "小李",
        "text": "对不起，凯老师，也许我要违背禁令了。",
        "bg": "./assets/art/chunin-lee-field-3.png"
      },
      {
        "speaker": "小李",
        "text": "可能我要用那一招了……",
        "bg": "./assets/art/chunin-lee-field-3.png"
      }
    ],
    after: dialogue('./assets/art/map-31.webp', [
      ['小李', '佐助君，能看穿我的动作，你果然很强。我们在中忍考试里再比一次吧。'],
      ['佐助', '那套体术的动作，我记住了。下次再分胜负。'],
    ]).concat(dialogue(examHall, [
      ['小樱', '笔试就要开始了。鸣人，佐助，快进考场！'],
      ['伊比喜', '现在开始中忍考试第一场，答对十六题就能进入下一场。'],
    ])),
  },
  46: {
    before: dialogue(forestScenes[46], [
      ['小樱', '中央高塔就在前面。我们只要带着卷轴一起进去就行。'],
      ['大蛇丸', '居然一路走到了这里。佐助，这次可没有巨蛇替我挡在前面。'],
      ['佐助', '咒印又在发烫……鸣人，小樱，按我们说好的来。'],
      ['鸣人', '好！这最后一关，第七班一起闯过去！'],
    ]),
    after: dialogue(forestScenes[46], [
      ['大蛇丸', '能逼我退到这一步……佐助，我会等你自己来找我。'],
      ['鸣人', '大家没事吧？走，高塔就在前面。'],
    ]).concat(dialogue(examHall, [
      ['伊鲁卡', '鸣人、佐助、小樱，恭喜你们到达高塔。'],
      ['鸣人', '伊鲁卡老师！你看，我们把两份卷轴都带来了！'],
      ['卡卡西', '你们把彼此都带到了终点。这份成长，比卷轴更难得。'],
    ]), dialogue('./assets/art/village-story-66.png', [
      ['火影', '通过第二场的人比预计更多。下一场进行个人预选，请各班在中央塔集合。'],
    ])),
  },
  "1": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "佐助！卡卡西老师被他们打倒了！",
        "bg": "./assets/art/kakashi-chest-26.png"
      },
      {
        "speaker": "佐助",
        "text": "看那边！现在不是说这个的时候！",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "鸣人",
        "text": "……我知道了！"
      },
      {
        "speaker": "小樱",
        "text": "来了！老伯，小心！",
        "bg": "./assets/art/kakashi-chest-34.png"
      },
      {
        "speaker": "达兹纳",
        "text": "！！"
      }
    ],
    "after": [
      {
        "speaker": "卡卡西",
        "text": "到此为止。剩下的交给我。",
        "bg": "./assets/art/wave1-ending-0.png"
      },
      {
        "speaker": "业头、冥头",
        "text": "呜……放开我！",
        "bg": "./assets/art/wave1-ending-2.png"
      },
      {
        "speaker": "小樱",
        "text": "卡卡西老师！你还活着！",
        "bg": "./assets/art/wave1-ending-3.png"
      },
      {
        "speaker": "佐助",
        "text": "哼……看你又抢了风头。",
        "bg": "./assets/art/wave1-ending-4.png"
      },
      {
        "speaker": "鸣人",
        "text": "我还以为他们真打中了卡卡西老师，原来是替身术！",
        "bg": "./assets/art/wave1-ending-5.png"
      },
      {
        "speaker": "达兹纳",
        "text": "总算没事了……",
        "bg": "./assets/art/wave1-ending-7.png"
      },
      {
        "speaker": "鸣人",
        "text": "老师，这两个家伙到底是什么人？",
        "bg": "./assets/art/wave1-ending-8.png"
      },
      {
        "speaker": "卡卡西",
        "text": "（是雾隐的中忍吗……）",
        "bg": "./assets/art/wave1-ending-10.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你们先回村休息一下。休息好了，再回到这里。",
        "bg": "./assets/art/wave1-ending-11.png"
      }
    ]
  },
  "2": {
    "before": [
      {
        "speaker": "佐助",
        "text": "想要赏金的小喽啰啊！",
        "bg": "./assets/art/wave2-opening-9.png"
      },
      {
        "speaker": "卡多的手下",
        "text": "我们跟你们没什么仇，但这也是我们的工作。",
        "bg": "./assets/art/wave2-opening-10.png"
      },
      {
        "speaker": "鸣人",
        "text": "我们也是有任务在身，绝不会输给你们的！",
        "bg": "./assets/art/wave2-opening-11.png"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "得赶快去告诉卡卡西老师！",
        "bg": "./assets/art/wave2-ending-1.png"
      },
      {
        "speaker": "佐助",
        "text": "这些家伙也是卡多派来的吗……",
        "bg": "./assets/art/wave2-ending-2.png"
      },
      {
        "speaker": "小樱",
        "text": "先去和卡卡西老师会合吧。",
        "bg": "./assets/art/wave2-ending-3.png"
      }
    ]
  },
  "3": {
    "before": [
      {
        "speaker": "再不斩",
        "text": "呵呵，真有活力。",
        "bg": "./assets/art/wave3-opening-8.png"
      },
      {
        "speaker": "再不斩",
        "text": "可在你们这个年纪，我的双手早已染过血了。",
        "bg": "./assets/art/wave3-opening-9.png"
      },
      {
        "speaker": "佐助",
        "text": "这家伙……不过，我们也还有胜算！",
        "bg": "./assets/art/wave3-opening-11.png"
      }
    ],
    "after": [
      {
        "speaker": "小樱",
        "text": "水牢解开了！卡卡西老师脱身了！",
        "bg": "./assets/art/wave3-ending-9.png"
      },
      {
        "speaker": "再不斩",
        "text": "用写轮眼复制了我的动作？水遁・水龙弹术！",
        "bg": "./assets/art/wave3-ending-15.png"
      },
      {
        "speaker": "卡卡西",
        "text": "水遁・大瀑布术！",
        "bg": "./assets/art/wave3-ending-24.png"
      },
      {
        "speaker": "鸣人",
        "text": "怎么回事？再不斩倒下了！",
        "bg": "./assets/art/wave3-ending-30.png"
      },
      {
        "speaker": "白",
        "text": "他已经死了。我是雾隐的追忍，追查这个叛忍已经很久了。",
        "bg": "./assets/art/wave3-ending-36.png"
      },
      {
        "speaker": "白",
        "text": "尸体交给我处理。多谢你们帮了我。",
        "bg": "./assets/art/wave3-ending-39.png"
      },
      {
        "speaker": "鸣人",
        "text": "那家伙看起来和我一样大！我一直在修炼，什么时候才能赶上去？",
        "bg": "./assets/art/wave3-haku-0.png"
      },
      {
        "speaker": "卡卡西",
        "text": "先护送达兹纳先生。剩下的话……",
        "bg": "./assets/art/wave3-haku-12.png"
      },
      {
        "speaker": "小樱",
        "text": "老师？卡卡西老师！",
        "bg": "./assets/art/wave3-haku-18.png"
      },
      {
        "speaker": "达兹纳",
        "text": "到我家去吧，先让他好好休息。",
        "bg": "./assets/art/wave3-haku-21.png"
      }
    ]
  },
  "5": {
    "before": [
      {
        "speaker": "草鞋",
        "text": "嘿嘿！你们打得过我们吗！？还不明白吗！！",
        "bg": "./assets/art/wave-bandit-battle-4.png"
      },
      {
        "speaker": "鸣人",
        "text": "做得到你就试试看！",
        "bg": "./assets/art/wave-bandit-battle-5.png"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "伊那利，干得不错！多亏你站出来，我们才能打倒他们。",
        "bg": "./assets/art/wave5-inari-14.png"
      },
      {
        "speaker": "伊那利",
        "text": "鸣人哥哥……",
        "bg": "./assets/art/wave5-inari-16.png"
      },
      {
        "speaker": "鸣人",
        "text": "对了，昨天对不起。当时我有点火大，那句话我收回。",
        "bg": "./assets/art/wave5-inari-17.png"
      },
      {
        "speaker": "鸣人",
        "text": "你很强的！",
        "bg": "./assets/art/wave5-inari-21.png"
      },
      {
        "speaker": "伊那利",
        "text": "鸣人哥哥……",
        "bg": "./assets/art/wave5-inari-22.png"
      },
      {
        "speaker": "鸣人",
        "text": "这些人再也不会来袭击你们了。达兹纳老伯呢？",
        "bg": "./assets/art/wave5-inari-17.png"
      },
      {
        "speaker": "伊那利",
        "text": "爷爷他们往桥那边去了……",
        "bg": "./assets/art/wave5-inari-16.png"
      },
      {
        "speaker": "鸣人",
        "text": "我去桥那边看看。这里交给你应该没问题吧！",
        "bg": "./assets/art/wave5-inari-17.png"
      },
      {
        "speaker": "伊那利",
        "text": "嗯……",
        "bg": "./assets/art/wave5-inari-16.png"
      },
      {
        "speaker": "鸣人",
        "text": "英雄还真是辛苦啊！",
        "bg": "./assets/art/wave5-inari-21.png"
      }
    ]
  },
  "6": {
    "before": [
      {
        "speaker": "卡多的手下",
        "text": "嘿嘿！就两个小鬼和我们打！？",
        "bg": "./assets/art/wave6-field-8.png"
      },
      {
        "speaker": "佐助",
        "text": "怎么样……要不要试试看啊！",
        "bg": "./assets/art/wave6-field-9.png"
      }
    ],
    "after": [
      {
        "speaker": "小樱",
        "text": "怎么打都打不完！",
        "bg": "./assets/art/wave6-aftermath-10.png"
      },
      {
        "speaker": "鸣人",
        "text": "让你们两个久等了！英雄登场！",
        "bg": "./assets/art/wave6-aftermath-16.png"
      },
      {
        "speaker": "小樱",
        "text": "鸣人！？",
        "bg": "./assets/art/wave6-aftermath-14.png"
      },
      {
        "speaker": "鸣人",
        "text": "什么嘛！谁叫你们把我丢下不管！",
        "bg": "./assets/art/wave6-aftermath-16.png"
      },
      {
        "speaker": "佐助",
        "text": "……有人！",
        "bg": "./assets/art/wave6-aftermath-18.png"
      },
      {
        "speaker": "卡多",
        "text": "这样他们就没法从桥那边过来了……我们这边也能过去了。",
        "bg": "./assets/art/wave6-aftermath-20.png"
      },
      {
        "speaker": "小樱",
        "text": "走掉了。那是谁啊？算了，先去找卡卡西老师吧！",
        "bg": "./assets/art/wave6-aftermath-22.png"
      }
    ]
  },
  "7": {
    "before": [
      {
        "speaker": "白",
        "text": "对我来说，做一个忍者是很难的。可以的话，我并不想跟你们交战。",
        "bg": "./assets/art/wave7-field-4.png"
      },
      {
        "speaker": "白",
        "text": "但是，你们要攻过来的话……我就做一个忍者。",
        "bg": "./assets/art/wave7-field-4.png"
      },
      {
        "speaker": "鸣人",
        "text": "我们也做好那样的准备了！！",
        "bg": "./assets/art/wave7-bridge-23.png"
      }
    ],
    "after": [
      {
        "speaker": "再不斩",
        "text": "嘿嘿……看来白总算认真起来了。",
        "bg": "./assets/art/wave7-aftermath-4.png"
      },
      {
        "speaker": "卡卡西",
        "text": "（赶到鸣人和佐助身边，达兹纳先生就危险了。可我也不能放着他们不管……）",
        "bg": "./assets/art/wave7-aftermath-7.png"
      },
      {
        "speaker": "卡卡西",
        "text": "小樱！带达兹纳先生到离我们远一点的地方去！",
        "bg": "./assets/art/wave7-aftermath-7.png"
      },
      {
        "speaker": "卡卡西",
        "text": "趁这段时间，我来解决再不斩。",
        "bg": "./assets/art/wave7-aftermath-7.png"
      },
      {
        "speaker": "小樱",
        "text": "明白了！达兹纳先生，跟我来！",
        "bg": "./assets/art/wave7-aftermath-10.png"
      },
      {
        "speaker": "达兹纳",
        "text": "嗯，跟紧你就是了！",
        "bg": "./assets/art/wave7-aftermath-11.png"
      }
    ]
  },
  "8": {
    "before": [
      {
        "speaker": "再不斩",
        "text": "卡卡西……你太依赖写轮眼了。",
        "bg": "./assets/art/wave8-bridge-59.png"
      },
      {
        "speaker": "卡卡西",
        "text": "……什么！",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "再不斩",
        "text": "嘿嘿嘿……你根本就看不到什么未来！",
        "bg": "./assets/art/wave8-bridge-59.png"
      }
    ],
    "after": [
      {
        "speaker": "再不斩",
        "text": "说我没有未来……你少在那儿胡扯。",
        "bg": "./assets/art/wave8-bridge-59.png"
      },
      {
        "speaker": "卡卡西",
        "text": "再不斩，你太狂妄了。刺杀水影失败后，你逃离了雾隐，成了叛忍。",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你跟卡多勾结，也是为了筹集政变的资金吧？",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "再不斩",
        "text": "你说什么！",
        "bg": "./assets/art/wave8-bridge-59.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你想杀的达兹纳先生，是这个国家的勇气。他造的桥，是这个国家的希望。",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "卡卡西",
        "text": "用忍术摧毁这些，你会失去人心。",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "再不斩",
        "text": "少管闲事。我是为了自己的理想而战。以后也不会改变。",
        "bg": "./assets/art/wave8-bridge-59.png"
      },
      {
        "speaker": "卡卡西",
        "text": "我再说一次，你没有未来……！？",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "再不斩",
        "text": "怎么了？东张西望干什么？",
        "bg": "./assets/art/wave8-bridge-59.png"
      },
      {
        "speaker": "卡卡西",
        "text": "（好强的查克拉！难道是鸣人……九尾的封印解开了？）",
        "bg": "./assets/art/wave8-bridge-61.png"
      },
      {
        "speaker": "卡卡西",
        "text": "（封印还没有完全解开，可现在的鸣人太危险了……）",
        "bg": "./assets/art/wave8-bridge-61.png"
      }
    ]
  },
  "9": {
    "before": [
      {
        "speaker": "佐助",
        "text": "到底哪只是小虎？"
      },
      {
        "speaker": "小樱",
        "text": "我们一边抓，一边找吧！"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "抓住了！老师，看看这只！"
      },
      {
        "speaker": "卡卡西",
        "text": "右耳上系着蝴蝶结，没错，是小虎。"
      },
      {
        "speaker": "小虎",
        "text": "喵！"
      },
      {
        "speaker": "鸣人",
        "text": "啊，它挣脱了！"
      },
      {
        "speaker": "小樱",
        "text": "鸣人！它都从你手里跑掉了！"
      },
      {
        "speaker": "佐助",
        "text": "这附近已经找不到它了。"
      },
      {
        "speaker": "卡卡西",
        "text": "今天先到这里。我们回学院报告。"
      }
    ]
  },
  "10": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "干什么啊！牙！",
        "bg": "./assets/art/impostor-field-4.png"
      },
      {
        "speaker": "牙",
        "text": "你是假的吧？",
        "bg": "./assets/art/impostor-field-5.png"
      },
      {
        "speaker": "鸣人",
        "text": "你是假的！",
        "bg": "./assets/art/impostor-field-6.png"
      },
      {
        "speaker": "鸣人",
        "text": "啊！？怎么会变成这样啊！",
        "bg": "./assets/art/impostor-field-7.png"
      },
      {
        "speaker": "牙",
        "text": "呀哈！冒牌鸣人！打扁你！",
        "bg": "./assets/art/impostor-field-5.png"
      },
      {
        "speaker": "鸣人",
        "text": "可恶！把假的家伙打倒，就说明我是真的了。",
        "bg": "./assets/art/impostor-field-4.png"
      },
      {
        "speaker": "鸣人",
        "text": "只有这样证明了！",
        "bg": "./assets/art/impostor-field-4.png"
      }
    ],
    "after": [
      {
        "speaker": "牙",
        "text": "什么！？这个是真的！？",
        "bg": "./assets/art/unknown-ninja-story-1.png"
      },
      {
        "speaker": "赤丸",
        "text": "呜……汪……",
        "bg": "./assets/art/unknown-ninja-story-1.png"
      },
      {
        "speaker": "鸣人",
        "text": "我不早说了我是真的嘛！！",
        "bg": "./assets/art/unknown-ninja-story-3.png"
      },
      {
        "speaker": "牙",
        "text": "那……那个是……",
        "bg": "./assets/art/unknown-ninja-story-4.png"
      },
      {
        "speaker": "傀儡人偶",
        "text": "嘎嘎嘎嘎……",
        "bg": "./assets/art/unknown-ninja-story-5.png"
      },
      {
        "speaker": "志乃",
        "text": "！！傀儡人偶！？",
        "bg": "./assets/art/unknown-ninja-story-7.png"
      },
      {
        "speaker": "鸣人",
        "text": "这家伙穿着我的内裤啦！",
        "bg": "./assets/art/unknown-ninja-story-8.png"
      },
      {
        "speaker": "牙",
        "text": "因为这味道太强了，所以才会和真的弄错吗……",
        "bg": "./assets/art/unknown-ninja-story-4.png"
      },
      {
        "speaker": "鸣人",
        "text": "嘿嘿……我今天没穿内裤啦……",
        "bg": "./assets/art/unknown-ninja-story-11.png"
      },
      {
        "speaker": "牙",
        "text": "切！无聊至极！！",
        "bg": "./assets/art/unknown-ninja-story-13.png"
      },
      {
        "speaker": "小樱",
        "text": "也就是说，犯人就是这个失控的人偶！？",
        "bg": "./assets/art/unknown-ninja-story-14.png"
      },
      {
        "speaker": "卡卡西",
        "text": "不对。这个人偶背后有人操纵。",
        "bg": "./assets/art/unknown-ninja-story-16.png"
      },
      {
        "speaker": "志乃",
        "text": "也就是说，在背后操纵的人现在还在某处？",
        "bg": "./assets/art/unknown-ninja-story-19.png"
      },
      {
        "speaker": "卡卡西",
        "text": "从刚刚就已经感觉到那家伙的气息了。",
        "bg": "./assets/art/unknown-ninja-story-22.png"
      },
      {
        "speaker": "夕日红",
        "text": "在那里！快点现身吧！！",
        "bg": "./assets/art/unknown-ninja-story-23.png"
      },
      {
        "speaker": "不明忍者",
        "text": "什么！被发现了！！",
        "bg": "./assets/art/unknown-ninja-story-24.png"
      },
      {
        "speaker": "小樱",
        "text": "那个家伙就是犯人？",
        "bg": "./assets/art/unknown-ninja-story-25.png"
      },
      {
        "speaker": "小樱",
        "text": "犯人要逃跑了！！",
        "bg": "./assets/art/unknown-ninja-story-27.png"
      },
      {
        "speaker": "佐助",
        "text": "哼，怎么能让他跑掉！",
        "bg": "./assets/art/unknown-ninja-story-28.png"
      }
    ]
  },
  "11": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "我要把坏蛋都打扁！",
        "bg": "./assets/art/unknown-ninja-field-6.png"
      },
      {
        "speaker": "不明忍者",
        "text": "哼！小鬼你少得意！",
        "bg": "./assets/art/unknown-ninja-field-7.png"
      }
    ],
    "after": [
      {
        "speaker": "佐助",
        "text": "你就死了这条心吧！",
        "bg": "./assets/art/chunin-back-alley-22.png"
      },
      {
        "speaker": "不明忍者",
        "text": "可……可恶……",
        "bg": "./assets/art/chunin-back-alley-23.png"
      },
      {
        "speaker": "牙",
        "text": "喂，抓住犯人了吗？",
        "bg": "./assets/art/chunin-back-alley-24.png"
      },
      {
        "speaker": "夕日红",
        "text": "你的恶行就到此为止了。你为什么要这么做？",
        "bg": "./assets/art/chunin-back-alley-26.png"
      },
      {
        "speaker": "不明忍者",
        "text": "因为怎么修炼也没什么进步，所以觉得心烦意乱。",
        "bg": "./assets/art/chunin-back-alley-28.png"
      },
      {
        "speaker": "不明忍者",
        "text": "那时候去岩壁上乱涂乱画，心里就觉得很爽……",
        "bg": "./assets/art/chunin-back-alley-28.png"
      },
      {
        "speaker": "志乃",
        "text": "于是从此就变本加厉了吧。",
        "bg": "./assets/art/chunin-back-alley-30.png"
      },
      {
        "speaker": "不明忍者",
        "text": "就是这样……我已经全都招了。我做了很多坏事。",
        "bg": "./assets/art/chunin-back-alley-31.png"
      },
      {
        "speaker": "小樱",
        "text": "那放玩具蟑螂在我包里的人也是你！？",
        "bg": "./assets/art/chunin-back-alley-32.png"
      },
      {
        "speaker": "不明忍者",
        "text": "看到别人吓坏的样子，我就觉得很有意思……",
        "bg": "./assets/art/chunin-back-alley-35.png"
      },
      {
        "speaker": "卡卡西",
        "text": "莫非给火影大人寄恐吓信的人也是你……",
        "bg": "./assets/art/chunin-back-alley-36.png"
      },
      {
        "speaker": "不明忍者",
        "text": "我看中了火影的孙子，所以就寄了恐吓信。",
        "bg": "./assets/art/chunin-back-alley-38.png"
      },
      {
        "speaker": "佐助",
        "text": "那么你又为什么要用鸣人模样的人偶去做恶作剧呢？",
        "bg": "./assets/art/chunin-back-alley-42.png"
      },
      {
        "speaker": "不明忍者",
        "text": "因为我想利用经常在村里恶作剧的人。",
        "bg": "./assets/art/chunin-back-alley-23.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你觉得这样做，就没有人怀疑到你头上了，是吧。",
        "bg": "./assets/art/chunin-back-alley-36.png"
      },
      {
        "speaker": "雏田",
        "text": "竟然利用鸣人来做坏事，不可原谅……",
        "bg": "./assets/art/chunin-back-alley-48.png"
      },
      {
        "speaker": "鸣人",
        "text": "就是嘛！想做恶作剧，就要堂堂正正地做！",
        "bg": "./assets/art/chunin-back-alley-50.png"
      },
      {
        "speaker": "小樱",
        "text": "这不算是什么好事吧，过度的恶作剧也可以算是犯罪了！",
        "bg": "./assets/art/chunin-back-alley-52.png"
      },
      {
        "speaker": "卡卡西",
        "text": "结果你装成鸣人的样子，给村里的人添了那么多麻烦。",
        "bg": "./assets/art/chunin-back-alley-54.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你就到牢房里好好反省一下吧。",
        "bg": "./assets/art/chunin-back-alley-36.png"
      },
      {
        "speaker": "卡卡西",
        "text": "这样就算是完成任务了！",
        "bg": "./assets/art/chunin-back-alley-61.png"
      },
      {
        "speaker": "夕日红",
        "text": "既然抓到了犯人，我们班的任务也结束了。那我们就先走了。",
        "bg": "./assets/art/chunin-back-alley-65.png"
      },
      {
        "speaker": "牙",
        "text": "鸣人，以后你少做点容易让人误会的事！！",
        "bg": "./assets/art/chunin-back-alley-68.png"
      },
      {
        "speaker": "鸣人",
        "text": "我什么也没做啊！",
        "bg": "./assets/art/chunin-back-alley-69.png"
      },
      {
        "speaker": "雏田",
        "text": "鸣人，那么……再见了……",
        "bg": "./assets/art/chunin-back-alley-70.png"
      },
      {
        "speaker": "小樱",
        "text": "还真有以给别人添麻烦为乐趣的人啊！",
        "bg": "./assets/art/chunin-back-alley-74.png"
      },
      {
        "speaker": "小樱",
        "text": "放进我包里的玩具蟑螂真是吓坏我了。",
        "bg": "./assets/art/chunin-back-alley-74.png"
      },
      {
        "speaker": "鸣人",
        "text": "……对不起，小樱。那件事其实是我干的……",
        "bg": "./assets/art/chunin-back-alley-76.png"
      },
      {
        "speaker": "小樱",
        "text": "鸣人！！果然是你！！",
        "bg": "./assets/art/chunin-back-alley-77.png"
      },
      {
        "speaker": "卡卡西",
        "text": "鸣人的事就交给小樱了，我们回去吧。",
        "bg": "./assets/art/chunin-back-alley-83.png"
      }
    ]
  },
  "12": {
    "before": [
      {
        "speaker": "老虎",
        "text": "嗷嗷嗷！",
        "bg": "./assets/art/warehouse-town-field-4.png"
      },
      {
        "speaker": "佐助",
        "text": "这家伙……好像在哪儿见过……",
        "bg": "./assets/art/warehouse-town-field-5.png"
      },
      {
        "speaker": "小樱",
        "text": "是那次从森林里出来的老虎！",
        "bg": "./assets/art/warehouse-town-field-6.png"
      },
      {
        "speaker": "佐助",
        "text": "原来它是被那位太太领走了。",
        "bg": "./assets/art/warehouse-town-field-7.png"
      },
      {
        "speaker": "鸣人",
        "text": "看我来收拾这家伙！！",
        "bg": "./assets/art/warehouse-town-field-8.png"
      },
      {
        "speaker": "小樱",
        "text": "鸣人，不可以伤了它！",
        "bg": "./assets/art/warehouse-town-field-9.png"
      },
      {
        "speaker": "鸣人",
        "text": "……知道啦。",
        "bg": "./assets/art/warehouse-town-field-10.png"
      },
      {
        "speaker": "佐助",
        "text": "看来只能用体术把它打昏，再带回去了。",
        "bg": "./assets/art/warehouse-town-field-11.png"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "快想个办法让小虎安静下来啊！",
        "bg": "./assets/art/impostor-tiger-end-7.png"
      },
      {
        "speaker": "志治美",
        "text": "小虎！不要伤害它啊！！",
        "bg": "./assets/art/impostor-tiger-end-8.png"
      },
      {
        "speaker": "卡卡西",
        "text": "您放心，不会伤害它的。",
        "bg": "./assets/art/impostor-tiger-end-10.png"
      },
      {
        "speaker": "鸣人",
        "text": "没办法呀，小虎实在是太厉害了！",
        "bg": "./assets/art/impostor-tiger-end-12.png"
      },
      {
        "speaker": "卡卡西",
        "text": "好了，总算找到小虎了。",
        "bg": "./assets/art/impostor-tiger-end-16.png"
      },
      {
        "speaker": "小樱",
        "text": "以后您可要好好看紧它，别让它再跑了！",
        "bg": "./assets/art/impostor-tiger-end-17.png"
      },
      {
        "speaker": "志治美",
        "text": "……知道了啦！以后一定会注意的啦！",
        "bg": "./assets/art/impostor-route-0.png"
      },
      {
        "speaker": "志治美",
        "text": "我先带小虎回去了。再见！",
        "bg": "./assets/art/impostor-route-0.png"
      },
      {
        "speaker": "鸣人",
        "text": "受不了！真是个麻烦的委托人啊！",
        "bg": "./assets/art/impostor-route-4.png"
      },
      {
        "speaker": "佐助",
        "text": "也不会有人为了这点事叫来火影大人吧……",
        "bg": "./assets/art/impostor-route-5.png"
      },
      {
        "speaker": "小樱",
        "text": "我以后可不会变成她那样，所以你放心吧，佐助。",
        "bg": "./assets/art/impostor-route-6.png"
      },
      {
        "speaker": "小樱",
        "text": "你说什么，鸣人？！你又惹我生气了！！",
        "bg": "./assets/art/impostor-route-10.png"
      },
      {
        "speaker": "佐助",
        "text": "任务结束了，我们走吧……",
        "bg": "./assets/art/impostor-route-14.png"
      }
    ]
  },
  "13": {
    "before": [
      {
        "speaker": "小樱",
        "text": "我们三个对付他们，真的没问题吗……",
        "bg": "./assets/art/kakashi-chest-22.png"
      },
      {
        "speaker": "鸣人",
        "text": "有我在，当然没问题啦！",
        "bg": "./assets/art/kakashi-chest-4.png"
      },
      {
        "speaker": "小樱",
        "text": "让我担心的就是你呀，笨蛋！",
        "bg": "./assets/art/kakashi-chest-34.png"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "太好了，绑架小虎的忍者都被我们打倒了！",
        "bg": "./assets/art/kakashi-chest-4.png"
      },
      {
        "speaker": "佐助",
        "text": "这些人打到最后，连一招忍术都没用过。",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "卡卡西",
        "text": "他们是冒充忍者的绑匪。现在小虎安全了，先带它回学院吧。",
        "bg": "./assets/art/kakashi-chest-28.png"
      },
      {
        "speaker": "小虎",
        "text": "喵！喵！"
      },
      {
        "speaker": "鸣人",
        "text": "哇！怎么又往我身上扑？"
      },
      {
        "speaker": "小樱",
        "text": "抱稳一点，别再让它跑了！"
      }
    ]
  },
  "14": {
    "before": [
      {
        "speaker": "小樱",
        "text": "鸣人，少惹点麻烦行不行！",
        "bg": "./assets/art/kakashi-chest-34.png"
      },
      {
        "speaker": "鸣人",
        "text": "对……对不起，小樱！",
        "bg": "./assets/art/kakashi-chest-27.png"
      },
      {
        "speaker": "佐助",
        "text": "还不快把蜜蜂赶走？",
        "bg": "./assets/art/kakashi-chest-23.png"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "木叶丸，蜜蜂都赶走了。快过来吧！",
        "bg": "./assets/art/village-story-0.png"
      },
      {
        "speaker": "木叶丸",
        "text": "哇！别过来！",
        "bg": "./assets/art/village-story-1.png"
      },
      {
        "speaker": "小樱",
        "text": "已经没事了。等等，你要去哪儿？",
        "bg": "./assets/art/kakashi-chest-22.png"
      },
      {
        "speaker": "佐助",
        "text": "他往森林深处跑了。",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "卡卡西",
        "text": "他吓坏了。快跟上，别让他跑得太远。",
        "bg": "./assets/art/kakashi-chest-28.png"
      }
    ]
  },
  "15": {
    "before": [
      {
        "speaker": "傀儡人偶",
        "text": "咔哒，咔哒……"
      },
      {
        "speaker": "鸣人",
        "text": "这声音真让人起鸡皮疙瘩！"
      },
      {
        "speaker": "木叶丸",
        "text": "鸣人哥哥，快来救我！"
      }
    ],
    "after": [
      {
        "speaker": "木叶丸",
        "text": "已经没事了吗？",
        "bg": "./assets/art/village-story-1.png"
      },
      {
        "speaker": "鸣人",
        "text": "放心吧，人偶已经不动了！",
        "bg": "./assets/art/village-story-0.png"
      },
      {
        "speaker": "惠比寿",
        "text": "小少爷，快跟我回去。你知道我找了你多久吗？",
        "bg": "./assets/art/village-story-21.png"
      },
      {
        "speaker": "木叶丸",
        "text": "我不回去！我还要跟鸣人哥哥修炼。",
        "bg": "./assets/art/village-story-22.png"
      },
      {
        "speaker": "惠比寿",
        "text": "你待在他身边只会遇到更多麻烦！",
        "bg": "./assets/art/village-story-27.png"
      },
      {
        "speaker": "鸣人",
        "text": "你别小看我们！影分身术！",
        "bg": "./assets/art/village-story-26.png"
      },
      {
        "speaker": "鸣人",
        "text": "接下来是……后宫术！",
        "bg": "./assets/art/village-story-26.png"
      },
      {
        "speaker": "惠比寿",
        "text": "你、你这是……",
        "bg": "./assets/art/village-story-38.png"
      },
      {
        "speaker": "木叶丸",
        "text": "又一次让鸣人哥哥抢先了！",
        "bg": "./assets/art/village-story-41.png"
      },
      {
        "speaker": "小樱",
        "text": "鸣人，你又在教木叶丸什么啊？",
        "bg": "./assets/art/kakashi-chest-34.png"
      },
      {
        "speaker": "火影",
        "text": "到这里就够了。木叶丸，今天先跟我回去。",
        "panorama": "hokage_office",
        "bg": "./assets/art/village-story-66.png"
      },
      {
        "speaker": "木叶丸",
        "text": "可是我还没学会呢！",
        "panorama": "hokage_office",
        "bg": "./assets/art/village-story-67.png"
      },
      {
        "speaker": "火影",
        "text": "卡卡西，护卫任务结束了。恐吓信看来是恶作剧，有消息我再通知你们。",
        "panorama": "hokage_office",
        "bg": "./assets/art/village-story-66.png"
      },
      {
        "speaker": "卡卡西",
        "text": "既然如此，第七班也该回去了。",
        "panorama": "hokage_office",
        "bg": "./assets/art/kakashi-chest-28.png"
      }
    ]
  },
  "17": {
    "before": [
      {
        "speaker": "小樱",
        "text": "这个……莫非是……",
        "bg": "./assets/art/tiger-opening-5.png"
      },
      {
        "speaker": "佐助",
        "text": "这个声音是老虎吗……",
        "bg": "./assets/art/tiger-opening-6.png"
      },
      {
        "speaker": "鸣人",
        "text": "不是熊吗～！！",
        "bg": "./assets/art/tiger-opening-7.png"
      },
      {
        "speaker": "老虎",
        "text": "嗷嗷嗷嗷……！",
        "bg": "./assets/art/tiger-opening-8.png"
      },
      {
        "speaker": "小樱",
        "text": "呀～～～！",
        "bg": "./assets/art/tiger-opening-9.png"
      },
      {
        "speaker": "佐助",
        "text": "小樱！都到这一步了，不要害怕！！",
        "bg": "./assets/art/tiger-opening-10.png"
      },
      {
        "speaker": "小樱",
        "text": "……！",
        "bg": "./assets/art/tiger-opening-11.png"
      },
      {
        "speaker": "鸣人",
        "text": "熊也好老虎也好，都没什么区别！",
        "bg": "./assets/art/tiger-opening-12.png"
      }
    ],
    "after": [
      {
        "speaker": "老虎",
        "text": "呜……"
      },
      {
        "speaker": "鸣人",
        "text": "这只老虎好像已经没什么力气了。",
        "bg": "./assets/art/village-story-0.png"
      },
      {
        "speaker": "小樱",
        "text": "它往森林深处跑了。总算可以放心了。",
        "bg": "./assets/art/kakashi-chest-22.png"
      },
      {
        "speaker": "佐助",
        "text": "走，追上去看看。",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "小樱",
        "text": "什么？还要追啊？",
        "bg": "./assets/art/kakashi-chest-34.png"
      }
    ]
  },
  "18": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "仔细看看，有两只老虎啊！",
        "bg": "./assets/art/two-tiger-opening-6.png"
      },
      {
        "speaker": "小樱",
        "text": "是……是刚才那只吗？",
        "bg": "./assets/art/two-tiger-opening-7.png"
      },
      {
        "speaker": "佐助",
        "text": "不知道，不过看来麻烦了。",
        "bg": "./assets/art/two-tiger-opening-8.png"
      }
    ],
    "after": [
      {
        "speaker": "老虎",
        "text": "呜呜……"
      },
      {
        "speaker": "鸣人",
        "text": "老虎已经不动了。",
        "bg": "./assets/art/village-story-0.png"
      },
      {
        "speaker": "卡卡西",
        "text": "看来已经没有继续打下去的必要了。它们原本就住在森林深处。",
        "bg": "./assets/art/kakashi-chest-28.png"
      },
      {
        "speaker": "小樱",
        "text": "它们为什么一起冲出来？",
        "bg": "./assets/art/kakashi-chest-22.png"
      },
      {
        "speaker": "卡卡西",
        "text": "能配合得这么好，说不定是一对兄弟。",
        "bg": "./assets/art/kakashi-chest-28.png"
      },
      {
        "speaker": "佐助",
        "text": "……兄弟。",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "火影",
        "text": "先别碰它们的伤口。我会派人过来照看。第七班的任务结束了。",
        "panorama": "hokage_office",
        "bg": "./assets/art/village-story-66.png"
      },
      {
        "speaker": "鸣人",
        "text": "任务结束啦！回去吧！",
        "bg": "./assets/art/village-story-59.png"
      }
    ]
  },
  "19": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "哼！这家伙……",
        "bg": "./assets/art/bear-opening-6.png"
      },
      {
        "speaker": "熊",
        "text": "嗷嗷嗷嗷……！",
        "bg": "./assets/art/bear-opening-7.png"
      },
      {
        "speaker": "鸣人",
        "text": "是熊啊！！",
        "bg": "./assets/art/bear-opening-8.png"
      },
      {
        "speaker": "小樱",
        "text": "啊～～～～～！！竟……竟是熊……",
        "bg": "./assets/art/bear-opening-9.png"
      },
      {
        "speaker": "佐助",
        "text": "哼……这正好是热身的好对手……",
        "bg": "./assets/art/bear-opening-10.png"
      }
    ],
    "after": [
      {
        "speaker": "井野",
        "text": "佐助！你们也在这儿啊？"
      },
      {
        "speaker": "小樱",
        "text": "井野！你怎么跟到这儿来了？",
        "bg": "./assets/art/kakashi-chest-34.png"
      },
      {
        "speaker": "鹿丸",
        "text": "真麻烦……我们可不是来找你们的。"
      },
      {
        "speaker": "猿飞阿斯玛",
        "text": "第十班接到的任务，是到甘薯田收甘薯。刚才听见这边有动静，就先来看看。"
      },
      {
        "speaker": "鸣人",
        "text": "那两头熊已经被我们赶跑啦！"
      },
      {
        "speaker": "丁次",
        "text": "没有熊，终于可以挖甘薯了！"
      },
      {
        "speaker": "卡卡西",
        "text": "我们的护卫任务完成了。接下来要看看这片田的收成了。",
        "bg": "./assets/art/kakashi-chest-28.png"
      },
      {
        "speaker": "猿飞阿斯玛",
        "text": "既然两个班都到了，不如看看哪边挖得更多？"
      },
      {
        "speaker": "井野",
        "text": "小樱，我可不会输给你！"
      },
      {
        "speaker": "小樱",
        "text": "那就比吧！先回去准备，待会儿甘薯田见。",
        "bg": "./assets/art/kakashi-chest-34.png"
      }
    ]
  },
  "20": {
    "before": [
      {
        "speaker": "卡卡西",
        "text": "好！现在就开始挖甘薯吧！！",
        "bg": "./assets/art/kakashi-chest-28.png"
      }
    ],
    "after": [
      {
        "speaker": "佐助",
        "text": "比赛结束了，看来是我们赢了。",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "小樱",
        "text": "怎么样，井野？这下看见了吧！",
        "bg": "./assets/art/kakashi-chest-34.png"
      },
      {
        "speaker": "井野",
        "text": "可恶！下次我绝对不会输！"
      },
      {
        "speaker": "丁次",
        "text": "等等，那我的烤甘薯怎么办？"
      },
      {
        "speaker": "鹿丸",
        "text": "还真是场麻烦的比赛。"
      },
      {
        "speaker": "猿飞阿斯玛",
        "text": "卡卡西，这次是我们输了。第十班，先回去吧。"
      },
      {
        "speaker": "井野",
        "text": "小樱，你可要等着！"
      }
    ]
  },
  "21": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "打不开的话，把门砸开不就行了嘛……",
        "bg": "./assets/art/wave107-warehouse-field-4.png"
      },
      {
        "speaker": "小樱",
        "text": "那样做，仓库管理员会生气的！",
        "bg": "./assets/art/wave107-warehouse-field-5.png"
      },
      {
        "speaker": "佐助",
        "text": "确认一下，暗号是「子・丑・寅」的「丑」……",
        "bg": "./assets/art/wave107-warehouse-field-6.png"
      }
    ],
    "after": [
      {
        "speaker": "卡卡西",
        "text": "好！门开了！",
        "bg": "./assets/art/warehouse21-after-10.png"
      },
      {
        "speaker": "小樱",
        "text": "不知道里面有没有放着卷轴……",
        "bg": "./assets/art/warehouse21-after-11.png"
      },
      {
        "speaker": "佐助",
        "text": "好，进去看看吧。",
        "bg": "./assets/art/warehouse21-after-12.png"
      }
    ]
  },
  "22": {
    "before": [
      {
        "speaker": "佐助",
        "text": "再确认一遍。暗号是「追往太阳的右手无名指」。",
        "bg": "./assets/art/warehouse22-field-8.png"
      },
      {
        "speaker": "小樱",
        "text": "追往太阳的右手无名指……？",
        "bg": "./assets/art/warehouse22-field-9.png"
      },
      {
        "speaker": "小樱",
        "text": "那家伙真碍事！",
        "bg": "./assets/art/warehouse22-field-10.png"
      },
      {
        "speaker": "人偶",
        "text": "咔哒咔哒……",
        "bg": "./assets/art/warehouse22-field-11.png"
      }
    ],
    "after": [
      {
        "speaker": "小樱",
        "text": "门好像开了！",
        "bg": "./assets/art/warehouse22-after-4.png"
      },
      {
        "speaker": "佐助",
        "text": "好，进去吧……应该不会再有门了吧。",
        "bg": "./assets/art/warehouse22-after-5.png"
      }
    ]
  },
  "23": {
    "before": [
      {
        "speaker": "小樱",
        "text": "再确认一遍，暗号是「找到深处」，对吧……",
        "bg": "./assets/art/warehouse23-field-9.png"
      },
      {
        "speaker": "鸣人",
        "text": "找到深处……？是什么意思？",
        "bg": "./assets/art/warehouse23-field-10.png"
      },
      {
        "speaker": "鸣人",
        "text": "不过，怎么又是这些家伙啊！",
        "bg": "./assets/art/warehouse23-field-11.png"
      },
      {
        "speaker": "人偶",
        "text": "咔哒咔哒……",
        "bg": "./assets/art/warehouse23-field-12.png"
      }
    ],
    "after": [
      {
        "speaker": "鸣人",
        "text": "成功了！太好了，找到了！",
        "bg": "./assets/art/warehouse23-after-17.png"
      },
      {
        "speaker": "卡卡西",
        "text": "辛苦了，干得不错。",
        "bg": "./assets/art/warehouse23-after-19.png"
      },
      {
        "speaker": "小樱",
        "text": "接下来就把这本密书交给委托人吧！",
        "bg": "./assets/art/warehouse23-after-20.png"
      },
      {
        "speaker": "卡卡西",
        "text": "先等一下。鸣人，你仔细检查一下这本书。",
        "bg": "./assets/art/warehouse23-after-23.png"
      },
      {
        "speaker": "鸣人",
        "text": "这本书？嗯……",
        "bg": "./assets/art/warehouse23-after-24.png"
      }
    ]
  },
  "44": {
    "before": [
      {
        "speaker": "卡卡西",
        "text": "现在，你们试试看能不能拿到我身后的宝箱！",
        "bg": "./assets/art/kakashi-treasure-lesson-5.png"
      },
      {
        "speaker": "卡卡西",
        "text": "我不会攻击你们，放心吧。",
        "bg": "./assets/art/kakashi-treasure-lesson-5.png"
      },
      {
        "speaker": "鸣人",
        "text": "就这样？真是扫兴！",
        "bg": "./assets/art/kakashi-treasure-lesson-7.png"
      },
      {
        "speaker": "佐助",
        "text": "宝箱我来拿，你们两个就休息吧！",
        "bg": "./assets/art/kakashi-treasure-lesson-8.png"
      },
      {
        "speaker": "鸣人",
        "text": "什么！我来给你看看！",
        "bg": "./assets/art/kakashi-treasure-lesson-9.png"
      },
      {
        "speaker": "佐助",
        "text": "哼，你可不要拖后腿！",
        "bg": "./assets/art/kakashi-treasure-lesson-10.png"
      },
      {
        "speaker": "鸣人",
        "text": "可恶！我一定会抢到的！",
        "bg": "./assets/art/kakashi-treasure-lesson-9.png"
      },
      {
        "speaker": "小樱",
        "text": "随便你！",
        "bg": "./assets/art/kakashi-treasure-lesson-12.png"
      }
    ],
    "after": [
      {
        "speaker": "卡卡西",
        "text": "很轻松地把宝箱打开了啊！",
        "bg": "./assets/art/kakashi-chest-20.png"
      },
      {
        "speaker": "鸣人",
        "text": "卡卡西老师，这样的任务太无聊了！",
        "bg": "./assets/art/kakashi-chest-21.png"
      },
      {
        "speaker": "小樱",
        "text": "鸣人！因为现在还只是开始阶段，所以这样也是没办法的！",
        "bg": "./assets/art/kakashi-chest-22.png"
      },
      {
        "speaker": "佐助",
        "text": "哼……",
        "bg": "./assets/art/kakashi-chest-23.png"
      },
      {
        "speaker": "鸣人",
        "text": "我想要更有忍者感觉的战斗，痛快地施展忍术嘛！",
        "bg": "./assets/art/kakashi-chest-24.png"
      },
      {
        "speaker": "卡卡西",
        "text": "原来如此……不过，对于忍者，比起战斗技巧和忍术的知识……",
        "bg": "./assets/art/kakashi-chest-25.png"
      },
      {
        "speaker": "卡卡西",
        "text": "还有更重要的事！",
        "bg": "./assets/art/kakashi-chest-26.png"
      },
      {
        "speaker": "鸣人",
        "text": "更重要的事……？",
        "bg": "./assets/art/kakashi-chest-27.png"
      },
      {
        "speaker": "卡卡西",
        "text": "说明白点，以现在的你们是绝对不可能理解的！",
        "bg": "./assets/art/kakashi-chest-28.png"
      },
      {
        "speaker": "佐助",
        "text": "……什么！？",
        "bg": "./assets/art/kakashi-chest-29.png"
      },
      {
        "speaker": "卡卡西",
        "text": "这件事我现在就告诉你们吧。如果你们听完我的说明以后还是不能理解的话……",
        "bg": "./assets/art/kakashi-chest-30.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你们就不要做忍者了！！",
        "bg": "./assets/art/kakashi-chest-31.png"
      },
      {
        "speaker": "鸣人",
        "text": "什么！？",
        "bg": "./assets/art/kakashi-chest-32.png"
      },
      {
        "speaker": "佐助",
        "text": "……",
        "bg": "./assets/art/kakashi-chest-33.png"
      },
      {
        "speaker": "小樱",
        "text": "不会吧……！！",
        "bg": "./assets/art/kakashi-chest-34.png"
      },
      {
        "speaker": "卡卡西",
        "text": "……就是要这样。",
        "bg": "./assets/art/kakashi-chest-35.png"
      },
      {
        "speaker": "小樱",
        "text": "什么嘛……怎么可能真的说不做就不做……",
        "bg": "./assets/art/kakashi-chest-36.png"
      },
      {
        "speaker": "卡卡西",
        "text": "好了，闲话说得太多了……现在就开始说明了。",
        "bg": "./assets/art/kakashi-chest-37.png"
      },
      {
        "speaker": "小樱",
        "text": "（啊啊……好紧张啊……）",
        "bg": "./assets/art/kakashi-chest-38.png"
      },
      {
        "speaker": "卡卡西",
        "text": "嗯……先休息一下再讲吧！",
        "bg": "./assets/art/kakashi-chest-39.png"
      },
      {
        "speaker": "小樱",
        "text": "（啊……）",
        "bg": "./assets/art/kakashi-chest-40.png"
      }
    ]
  },
  "45": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "我要上了！卡卡西老师！",
        "bg": "./assets/art/kakashi-second-lesson-5.png"
      },
      {
        "speaker": "卡卡西",
        "text": "哎呀，别那么着急……我要先说明一下团队精神。",
        "bg": "./assets/art/kakashi-second-lesson-6.png"
      },
      {
        "speaker": "卡卡西",
        "text": "小樱，什么时候遭到攻击的损伤值会大？",
        "bg": "./assets/art/kakashi-second-lesson-7.png"
      },
      {
        "speaker": "小樱",
        "text": "嗯……休息时和转换查克拉的时候。",
        "bg": "./assets/art/kakashi-second-lesson-8.png"
      },
      {
        "speaker": "小樱",
        "text": "还有，背后遭到攻击的时候，损伤值也会很大……",
        "bg": "./assets/art/kakashi-second-lesson-9.png"
      },
      {
        "speaker": "卡卡西",
        "text": "没错……所以这种时候，互相掩护就是团队精神了。",
        "bg": "./assets/art/kakashi-second-lesson-10.png"
      },
      {
        "speaker": "鸣人",
        "text": "好～！！小樱由我来保护！",
        "bg": "./assets/art/kakashi-second-lesson-11.png"
      }
    ],
    "after": [
      {
        "speaker": "卡卡西",
        "text": "你们做得不错。说说看，刚才学会了什么？",
        "bg": "./assets/art/kakashi-chest-20.png"
      },
      {
        "speaker": "鸣人",
        "text": "原来一个人办不到的事，多几个人就能办到。",
        "bg": "./assets/art/kakashi-chest-27.png"
      },
      {
        "speaker": "小樱",
        "text": "战斗时还要互相照应，不能只顾自己。",
        "bg": "./assets/art/kakashi-chest-22.png"
      },
      {
        "speaker": "卡卡西",
        "text": "你们都合格了。第七班的练习到此结束。",
        "bg": "./assets/art/kakashi-chest-20.png"
      },
      {
        "speaker": "小樱",
        "text": "真的合格了？",
        "bg": "./assets/art/kakashi-chest-36.png"
      },
      {
        "speaker": "鸣人",
        "text": "肚子饿了，回村吃碗拉面吧！",
        "panorama": "ichiraku_ramen",
        "bg": "./assets/art/kakashi-chest-4.png"
      }
    ]
  },
  "107": {
    "before": [
      {
        "speaker": "鸣人",
        "text": "呜啊啊啊啊啊啊！！！",
        "bg": "./assets/art/wave7-bridge-23.png"
      },
      {
        "speaker": "白",
        "text": "这个少年……到底是什么人！！",
        "bg": "./assets/art/wave7-sacrifice-18.png"
      }
    ],
    "after": [
      {
        "speaker": "白",
        "text": "没有梦想，也没有人需要。这才是最痛苦的。",
        "bg": "./assets/art/wave107-haku-0.png"
      },
      {
        "speaker": "鸣人",
        "text": "原来……你就是那个时候的人？",
        "bg": "./assets/art/wave107-haku-1.png"
      },
      {
        "speaker": "白",
        "text": "再不斩先生给了我活下去的理由。我从那时起，就想成为他需要的忍者。",
        "bg": "./assets/art/wave107-haku-2.png"
      },
      {
        "speaker": "白",
        "text": "我的任务失败了。鸣人，请你杀了我吧。",
        "bg": "./assets/art/wave107-haku-12.png"
      },
      {
        "speaker": "鸣人",
        "text": "这种说法我不能接受！你就不能找到别的理由活下去吗？",
        "bg": "./assets/art/wave107-haku-15.png"
      },
      {
        "speaker": "白",
        "text": "在森林里遇见你的时候，我就觉得我们很像。你一定要完成自己的梦想。",
        "bg": "./assets/art/wave107-haku-18.png"
      },
      {
        "speaker": "鸣人",
        "text": "如果在别的时候遇见，说不定我们能成为朋友……",
        "bg": "./assets/art/wave107-haku-26.png"
      },
      {
        "speaker": "白",
        "text": "谢谢你。",
        "bg": "./assets/art/wave107-haku-27.png"
      },
      {
        "speaker": "白",
        "text": "请等一下！对不起，鸣人，我现在还不能死！",
        "bg": "./assets/art/wave107-haku-31.png"
      },
      {
        "speaker": "鸣人",
        "text": "……消失了！",
        "bg": "./assets/art/wave107-haku-33.png"
      },
      ...dialogue('./assets/art/map-7.webp', [
        ['', '卡卡西手中的雷光已经刺到再不斩胸前。白从冰镜间掠来，攥住卡卡西的手腕，将那一击接在自己身上。', 'haku-blocks-raikiri'],
        ['再不斩', '白……你给我让开的空当，我看见了。'],
        ['', '卡多领着打手走上桥，踢了踢白垂下的手。再不斩想去拦他，两条受伤的胳膊却抬不起来。'],
        ['鸣人', '他在林子里跟我说，有个很重要的人。你真的一次也没想告诉他，他对你也很重要吗？'],
        ['再不斩', '小鬼，把你的苦无借我。'],
        ['', '再不斩用牙接住苦无，冲过人群。卡多跌下桥去。伊那利带着村民赶到桥头，剩下的打手扔下了武器。'],
        ['再不斩', '卡卡西，最后帮我一回。把我放到白身边。'],
        ['', '桥上下雪了。再不斩侧过脸，终于能用手碰到白的面颊。鸣人低下头，让他们在雪里待了一会儿。', 'zabuza-snow-farewell'],
        ['小樱', '鸣人！佐助睁眼了！白避开了要害，他还活着！'],
        ['', '第七班离开那天，伊那利一直追到桥头。达兹纳望着鸣人的背影，给这座新桥起了名字——鸣人大桥。'],
      ])
    ]
  }
};

const playerDialogue = (round, bg, lines) => ({ round, phase: 'player', lines: dialogue(bg, lines) });

export const customRoundEvents = {
  13: [playerDialogue(2, './assets/art/map-13.webp', [
    ['小樱', '小虎往树后钻了。鸣人，先别追，左边还有忍者！'],
    ['鸣人', '我把他们引开，你们看住小虎，别让它再跑丢了！'],
  ])],
  20: [playerDialogue(2, './assets/art/map-20.webp', [
    ['丁次', '又挖到一个！这块地下面肯定还有！'],
    ['鹿丸', '先去没人占的垄，和他们挤在一起只会耽误时间。'],
    ['鸣人', '哼，我们第七班可不会输给你们！'],
  ])],
  24: [playerDialogue(2, forestScenes[24], [
    ['小樱', '注意地形！别全往窄道里挤，有蜈蚣正从另一边包抄。'],
    ['佐助', '我守住前面，你们留一个人盯后方。'],
  ])],
  25: [playerDialogue(2, forestScenes[25], [
    ['鹿丸', '都把脚下看清楚。影子搭上了，拟影术就能把人按在原地。'],
    ['井野', '小樱，你光顾着看他的影子，可别忘了我！'],
    ['小樱', '用不着你提醒！井野，我一直盯着你呢。'],
  ])],
  26: [playerDialogue(2, forestScenes[26], [
    ['志乃', '寄坏虫已经靠近了。它们会吞食查克拉，你们最好省着用。'],
    ['鸣人', '牙！别缩在虫子后面，有本事冲我来！'],
    ['牙', '谁缩了？赤丸，让他见识一下我们的速度！'],
  ])],
  27: [playerDialogue(2, forestScenes[27], [
    ['鸣人', '小李刚才还在那边，怎么一眨眼就贴过来了？宁次的白眼还盯着我！'],
    ['小樱', '白眼能看穿动作，别硬闯。我们把他们分开再打。'],
  ])],
  28: [playerDialogue(2, forestScenes[28], [
    ['鸣人', '佐助，看着我！你能动，我们就能一起把这条蛇打回去！'],
    ['佐助', '……不用你说第二遍。盯紧蛇头！'],
    ['大蛇丸', '呵呵，终于肯抬头了。来，让我看看你能做到哪一步。'],
  ])],
  29: [playerDialogue(2, forestScenes[29], [
    ['多斯', '莲华落下之前，萨克就用风把地面吹松了。你的同伴还站得起来吗？'],
    ['琴', '头发留得倒挺漂亮。被我这样拽住，你还能往哪边躲？'],
    ['小樱', '那就留给你。小李，我也能护住他们。', 'sakura-forest-resolve'],
    ['萨克', '又用替身？那块木头后面……糟了，这回她拿自己迎上来了！'],
  ])],
  30: [playerDialogue(2, forestScenes[30], [
    ['小樱', '有些雨忍没有实体。靠近后用「解」，就能识破他们的分身！'],
    ['佐助', '先把挡路的分身解开，空出路来，再打持有卷轴的真身。'],
  ])],
  46: [
    playerDialogue(2, forestScenes[46], [
      ['卡卡西', '第七班，按各自擅长的来。不要让他的分身把你们隔开。'],
      ['小樱', '我辨认真身、照看伤员。鸣人和佐助，找到机会就一起上！'],
      ['鸣人', '好！佐助，看我的信号！'],
    ]),
    playerDialogue(4, forestScenes[46], [
      ['佐助', '他的动作慢下来了。鸣人，从另一面逼他转身。'],
      ['鸣人', '懂了！小樱，跟紧我们！'],
      ['小樱', '我在。一次出手，把通往高塔的路打开！'],
    ]),
  ],
  10: [{ round: 2, phase: 'player', lines: [
    { speaker: '牙', text: '给我老实点！冒牌鸣人！' },
    { speaker: '鸣人', text: '我是真的啦！' },
    { speaker: '牙', text: '嗯，连吵闹的地方也一模一样啊！' },
    { speaker: '鸣人', text: '可恶～这样的话，只能连牙一起打……' },
  ] }],
  "1": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "业头",
          "text": "你们能逃脱掉我们鬼兄弟的锁链吗？"
        },
        {
          "speaker": "冥头",
          "text": "从我们鬼兄弟手下生还的，至今还没有一个……"
        },
        {
          "speaker": "鸣人",
          "text": "这两个家伙是什么人！"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "当心！鸣人！"
        },
        {
          "speaker": "鸣人",
          "text": "知道了！！"
        },
        {
          "speaker": "小樱",
          "text": "不能到这两个家伙中间！"
        },
        {
          "speaker": "佐助",
          "text": "注意那个锁链！"
        },
        {
          "speaker": "小樱",
          "text": "我……必须振作……我必须保护达兹纳先生！"
        },
        {
          "speaker": "达兹纳",
          "text": "小姑娘，别太勉强了。"
        },
        {
          "speaker": "小樱",
          "text": "你看着吧，老伯！"
        },
        {
          "speaker": "小樱",
          "text": "现在是美少女大显神威的时候了！"
        },
        {
          "speaker": "达兹纳",
          "text": "美少女……？"
        },
        {
          "speaker": "业头",
          "text": "……"
        },
        {
          "speaker": "小樱",
          "text": "（不好！要被杀死了！！怎么办！！）"
        },
        {
          "speaker": "业头",
          "text": "碍事！快滚开～"
        }
      ]
    }
  ],
  "2": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "……哼，这种角色，我一个人也能搞定。",
          "bg": "./assets/art/cardo-round2-1.png"
        },
        {
          "speaker": "鸣人",
          "text": "佐助！我是不会输给你的～！",
          "bg": "./assets/art/cardo-round2-2.png"
        },
        {
          "speaker": "鸣人",
          "text": "小樱，你瞧着吧！",
          "bg": "./assets/art/cardo-round2-3.png"
        },
        {
          "speaker": "小樱",
          "text": "我也不会只在一旁看着！",
          "bg": "./assets/art/cardo-round2-4.png"
        },
        {
          "speaker": "鸣人",
          "text": "都给我放马过来吧！",
          "bg": "./assets/art/cardo-round2-5.png"
        },
        {
          "speaker": "卡多的手下",
          "text": "少沾沾自喜了……",
          "bg": "./assets/art/cardo-round2-6.png"
        },
        {
          "speaker": "佐助",
          "text": "哼……这帮家伙真没劲……",
          "bg": "./assets/art/cardo-round2-7.png"
        },
        {
          "speaker": "卡多的手下",
          "text": "看来你是真的瞧不起我们了！我们可不会手软哦！！",
          "bg": "./assets/art/cardo-round2-8.png"
        },
        {
          "speaker": "卡多的手下",
          "text": "……",
          "bg": "./assets/art/cardo-round2-9.png"
        },
        {
          "speaker": "小樱",
          "text": "看什么看！",
          "bg": "./assets/art/cardo-round2-10.png"
        },
        {
          "speaker": "小樱",
          "text": "（这家伙莫非……）",
          "bg": "./assets/art/cardo-round2-11.png"
        },
        {
          "speaker": "卡多的手下",
          "text": "小鬼！觉悟吧！！",
          "bg": "./assets/art/cardo-round2-12.png"
        },
        {
          "speaker": "小樱",
          "text": "呀～！色狼！！",
          "bg": "./assets/art/cardo-round2-13.png"
        },
        {
          "speaker": "卡多的手下",
          "text": "喂！不是……！！我没那打算……",
          "bg": "./assets/art/cardo-round2-14.png"
        }
      ]
    }
  ],
  "3": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "我们的任务是保护达兹纳先生。难道你忘了吗！！",
          "bg": "./assets/art/zabuza-round2-0.png"
        },
        {
          "speaker": "鸣人",
          "text": "老伯……",
          "bg": "./assets/art/zabuza-round2-1.png"
        },
        {
          "speaker": "达兹纳",
          "text": "什么嘛……事情会变成这样，本来是我引起的。现在我怎么能说怕死呢！",
          "bg": "./assets/art/zabuza-round2-3.png"
        },
        {
          "speaker": "达兹纳",
          "text": "抱歉啊……你们就尽管去战斗吧！",
          "bg": "./assets/art/zabuza-round2-4.png"
        },
        {
          "speaker": "佐助",
          "text": "哼……既然这么回事，你们觉悟吧……",
          "bg": "./assets/art/zabuza-round2-5.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "你们忘了任务了吗！！还不快跑！",
          "bg": "./assets/art/zabuza-r3-kakashi-first.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "enemy",
      "once": true,
      "lines": [
        {
          "speaker": "再不斩",
          "text": "哼哼……别以为带上护额就算是忍者了……",
          "bg": "./assets/art/zabuza-r3-zabuza-first.png"
        },
        {
          "speaker": "再不斩",
          "text": "真正的忍者，是那些多次经历出生入死的人！",
          "bg": "./assets/art/zabuza-r3-zabuza-second.png"
        }
      ]
    }
  ],
  "5": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "鸣人",
          "text": "等着吧……我现在就证明给你看，这个世上是有英雄的。",
          "bg": "./assets/art/bandit-r2-naruto.png"
        },
        {
          "speaker": "草履",
          "text": "在嘀咕什么呢！讨厌的小鬼！！",
          "bg": "./assets/art/bandit-r2-zori.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "草鞋",
          "text": "可恶！难缠的小鬼！！",
          "bg": "./assets/art/bandit-r3-first.png"
        },
        {
          "speaker": "鸣人",
          "text": "坏人是肯定会被英雄打败的！",
          "bg": "./assets/art/bandit-r3-naruto.png"
        },
        {
          "speaker": "草鞋",
          "text": "小鬼！不要嚣张～～！！",
          "bg": "./assets/art/bandit-r3-second.png"
        }
      ]
    },
    {
      "round": 4,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "草履",
          "text": "呜！竟会抓住这个时机！",
          "bg": "./assets/art/bandit-r4-first.png"
        },
        {
          "speaker": "草履",
          "text": "竟能这么坚持！！",
          "bg": "./assets/art/bandit-r4-second.png"
        },
        {
          "speaker": "鸣人",
          "text": "嘿嘿！！看我不好好地痛扁你们一顿！",
          "bg": "./assets/art/bandit-r4-naruto.png"
        }
      ]
    }
  ],
  "6": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "佐助……",
          "bg": "./assets/art/bridge-r2-1.png"
        },
        {
          "speaker": "佐助",
          "text": "小樱，集中精神作战！",
          "bg": "./assets/art/bridge-r2-0.png"
        },
        {
          "speaker": "小樱",
          "text": "佐助……",
          "bg": "./assets/art/bridge-r2-1.png"
        },
        {
          "speaker": "小樱",
          "text": "（好帅……！）",
          "bg": "./assets/art/bridge-r2-2.png"
        }
      ]
    }
  ],
  "7": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "这家伙在这镜中好像可以高速移动。",
          "bg": "./assets/art/wave7-bridge-27.png"
        },
        {
          "speaker": "白",
          "text": "以我的速度来看，你们就像静止一样……",
          "bg": "./assets/art/wave7-bridge-21.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "白",
          "text": "请不要恨我。",
          "bg": "./assets/art/wave7-bridge-21.png"
        },
        {
          "speaker": "佐助",
          "text": "你说什么！这句话我原封不动地还给你！！",
          "bg": "./assets/art/wave7-bridge-27.png"
        },
        {
          "speaker": "白",
          "text": "我想保护重要的人……",
          "bg": "./assets/art/wave7-bridge-21.png"
        }
      ]
    }
  ],
  "8": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "……！",
          "bg": "./assets/art/wave8-bridge-61.png"
        },
        {
          "speaker": "再不斩",
          "text": "在这大雾里，我也能清楚地看见你的样子。",
          "bg": "./assets/art/wave8-bridge-59.png"
        },
        {
          "speaker": "卡卡西",
          "text": "（……这雾对他太有利了……）",
          "bg": "./assets/art/wave8-bridge-61.png"
        },
        {
          "speaker": "再不斩",
          "text": "嘿嘿……用写轮眼吗……",
          "bg": "./assets/art/wave8-bridge-59.png"
        },
        {
          "speaker": "卡卡西",
          "text": "你这个样子，果然还是害怕写轮眼啊！再不斩！！",
          "bg": "./assets/art/wave8-bridge-61.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "再不斩",
          "text": "……",
          "bg": "./assets/art/wave8-bridge-59.png"
        },
        {
          "speaker": "卡卡西",
          "text": "不止是写轮眼。我要让你看看一个忍者是怎么战斗的。",
          "bg": "./assets/art/wave8-bridge-61.png"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "再不斩",
          "text": "……你的样子，我可是看得一清二楚……",
          "bg": "./assets/art/wave8-bridge-59.png"
        },
        {
          "speaker": "卡卡西",
          "text": "你的废话我已经听烦了，就用实力来证明吧！",
          "bg": "./assets/art/wave8-bridge-61.png"
        }
      ]
    }
  ],
  "9": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "一直追在后面，它们会钻进另一条巷子。"
        },
        {
          "speaker": "鸣人",
          "text": "那我们分头堵，我从这边过去！"
        }
      ]
    }
  ],
  "11": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "你已经逃不掉了，放弃吧……",
          "bg": "./assets/art/unknown-ninja-round-three-1.png"
        },
        {
          "speaker": "不明忍者",
          "text": "一个臭小鬼，嚣张什么！",
          "bg": "./assets/art/unknown-ninja-round-three-2.png"
        }
      ]
    }
  ],
  "12": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "不能用忍术，还真是有点不安啊……",
          "bg": "./assets/art/town-tiger-round-three-1.png"
        },
        {
          "speaker": "佐助",
          "text": "只会忍术的不算忍者……",
          "bg": "./assets/art/town-tiger-round-three-2.png"
        },
        {
          "speaker": "佐助",
          "text": "试试体术到底多有用，也是挺有意思的嘛！",
          "bg": "./assets/art/town-tiger-round-three-2.png"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "老虎",
          "text": "嗷嗷嗷嗷！",
          "bg": "./assets/art/town-tiger-round-five-1.png"
        },
        {
          "speaker": "小樱",
          "text": "老虎是，肉食类吧……",
          "bg": "./assets/art/town-tiger-round-five-2.png"
        },
        {
          "speaker": "鸣人",
          "text": "肉食类？",
          "bg": "./assets/art/town-tiger-round-five-3.png"
        },
        {
          "speaker": "小樱",
          "text": "就是吃肉的动物啊！",
          "bg": "./assets/art/town-tiger-round-five-4.png"
        },
        {
          "speaker": "鸣人",
          "text": "……啊～啊",
          "bg": "./assets/art/town-tiger-round-five-5.png"
        },
        {
          "speaker": "小樱",
          "text": "我们可能都会被吃掉耶。你还啊什么啊啊！真是的！",
          "bg": "./assets/art/town-tiger-round-five-6.png"
        }
      ]
    }
  ],
  "14": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "木叶丸",
          "text": "哇啊！救命！"
        },
        {
          "speaker": "小樱",
          "text": "没事的！姐姐会保护你的！"
        },
        {
          "speaker": "小樱",
          "text": "（虽是说，其实我还是有点害怕！）"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "真是的！要被叮着了怎么办！那不就伤了我的皮肤了吗！！"
        },
        {
          "speaker": "小樱",
          "text": "（越来越冒火了！可恶～！！）"
        },
        {
          "speaker": "鸣人",
          "text": "真的不好意思啦～！小樱！"
        }
      ]
    },
    {
      "round": 4,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "鸣人",
          "text": "嗡嗡嗡嗡的，吵死了！"
        },
        {
          "speaker": "木叶丸",
          "text": "这声音真是讨厌啊！"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "可恶！这些嗡个没完的蜜蜂！"
        },
        {
          "speaker": "小樱",
          "text": "佐助你怎么样？被叮着了没？要是叮着了佐助，我可跟你没完！"
        },
        {
          "speaker": "佐助",
          "text": "小樱……你也有够吵的……"
        },
        {
          "speaker": "鸣人",
          "text": "来吧！蜜蜂！我把你们各个都打扁！"
        }
      ]
    }
  ],
  "15": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "傀儡人偶",
          "text": "咔哒，咔哒……"
        },
        {
          "speaker": "木叶丸",
          "text": "哇啊！别再跟着我了！"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "这些人偶真是难缠！",
          "bg": "./assets/art/kakashi-chest-34.png"
        },
        {
          "speaker": "傀儡人偶",
          "text": "咔哒，咔哒……"
        },
        {
          "speaker": "木叶丸",
          "text": "哇啊啊！"
        },
        {
          "speaker": "佐助",
          "text": "既然是人偶，就老老实实待着！",
          "bg": "./assets/art/kakashi-chest-23.png"
        }
      ]
    },
    {
      "round": 4,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "傀儡人偶",
          "text": "嘎吱嘎吱……"
        },
        {
          "speaker": "鸣人",
          "text": "真难缠！"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "傀儡",
          "text": "咔哒咔哒……"
        },
        {
          "speaker": "佐助",
          "text": "马上就让你们老实下来！"
        },
        {
          "speaker": "鸣人",
          "text": "来吧！！"
        },
        {
          "speaker": "傀儡",
          "text": "咔哒咔哒……"
        }
      ]
    }
  ],
  "17": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "老虎",
          "text": "嗷嗷嗷嗷……！",
          "bg": "./assets/art/tiger-round2-0.png"
        },
        {
          "speaker": "小樱",
          "text": "……果然可怕！",
          "bg": "./assets/art/tiger-round2-1.png"
        }
      ]
    }
  ],
  "18": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "稍微离老虎远点，来作战吧……",
          "bg": "./assets/art/two-tiger-round3-0.png"
        },
        {
          "speaker": "小樱",
          "text": "对啊，好！",
          "bg": "./assets/art/two-tiger-round3-1.png"
        }
      ]
    }
  ],
  "19": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "熊",
          "text": "嗷嗷嗷嗷……",
          "bg": "./assets/art/bear-round3-0.png"
        },
        {
          "speaker": "小樱",
          "text": "在熊面前装死比较好，不知道是真的假的……",
          "bg": "./assets/art/bear-round3-1.png"
        },
        {
          "speaker": "熊",
          "text": "嗷嗷嗷嗷……！",
          "bg": "./assets/art/bear-round3-2.png"
        },
        {
          "speaker": "小樱",
          "text": "应该是假的吧……要是装死的话，肯定是正中熊的下怀啊……",
          "bg": "./assets/art/bear-round3-3.png"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "鸣人",
          "text": "可是、可是，为什么熊会在这里啊？"
        },
        {
          "speaker": "小樱",
          "text": "肯定是肚子饿了才到这里来的吧……"
        },
        {
          "speaker": "佐助",
          "text": "喂！再不集中精神，会被吃掉的哦！"
        },
        {
          "speaker": "熊",
          "text": "嗷嗷嗷嗷嗷……！"
        },
        {
          "speaker": "小樱",
          "text": "嗷嗷嗷嗷嗷～～～～～！！！"
        }
      ]
    }
  ],
  "21": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "鸣人",
          "text": "嗯～不懂啦～……",
          "bg": "./assets/art/warehouse-21-round-three-1.png"
        },
        {
          "speaker": "佐助",
          "text": "我再确认一遍……「子丑寅的丑」。",
          "bg": "./assets/art/warehouse-21-round-three-2.png"
        },
        {
          "speaker": "小樱",
          "text": "鼠・牛・虎的牛……",
          "bg": "./assets/art/warehouse-21-round-three-3.png"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "鼠・牛・虎的牛……看来牛是关键词。",
          "bg": "./assets/art/warehouse-21-round-five.png"
        }
      ]
    }
  ],
  "22": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "遮住太阳的右手无名指……",
          "bg": "./assets/art/warehouse-22-round-three-1.png"
        },
        {
          "speaker": "小樱",
          "text": "是说用右手遮住太阳吗……？",
          "bg": "./assets/art/warehouse-22-round-three-2.png"
        },
        {
          "speaker": "鸣人",
          "text": "（嗯～？这？是指什么呀？）",
          "bg": "./assets/art/warehouse-22-round-three-3.png"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "遮住太阳的右手无名指……？",
          "bg": "./assets/art/warehouse-22-round-five.png"
        }
      ]
    }
  ],
  "23": [
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "佐助",
          "text": "放到深处……",
          "bg": "./assets/art/warehouse-23-round-three-1.png"
        },
        {
          "speaker": "小樱",
          "text": "什么放到深处……完全不懂是什么意思啊……",
          "bg": "./assets/art/warehouse-23-round-three-2.png"
        },
        {
          "speaker": "鸣人",
          "text": "（嗯～？？？）",
          "bg": "./assets/art/warehouse-23-round-three-3.png"
        },
        {
          "speaker": "鸣人",
          "text": "好，过来吧！",
          "bg": "./assets/art/warehouse-23-round-three-4.png"
        },
        {
          "speaker": "傀儡人偶",
          "text": "喀吱喀吱……",
          "bg": "./assets/art/warehouse-23-round-three-5.png"
        },
        {
          "speaker": "佐助",
          "text": "我们没有工夫和人偶玩，给我滚！",
          "bg": "./assets/art/warehouse-23-round-three-6.png"
        },
        {
          "speaker": "傀儡人偶",
          "text": "喀吱喀吱……",
          "bg": "./assets/art/warehouse-23-round-three-7.png"
        },
        {
          "speaker": "小樱",
          "text": "你是这的守卫人偶吗？不好意思，麻烦你让开吧！",
          "bg": "./assets/art/warehouse-23-round-three-8.png"
        },
        {
          "speaker": "傀儡人偶",
          "text": "喀吱喀吱……",
          "bg": "./assets/art/warehouse-23-round-three-9.png"
        },
        {
          "speaker": "小樱",
          "text": "哇……这声音实在是太恶心了～～！再不快让开的话可是要吃苦头的哦！！",
          "bg": "./assets/art/warehouse-23-round-three-10.png"
        }
      ]
    },
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "小樱",
          "text": "放到深处……",
          "bg": "./assets/art/warehouse-23-round-five-1.png"
        },
        {
          "speaker": "鸣人",
          "text": "嗯，不知道……",
          "bg": "./assets/art/warehouse-23-round-five-2.png"
        }
      ]
    }
  ],
  "40": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "伊鲁卡",
          "text": "也有无法移动的格子，注意点。"
        }
      ]
    }
  ],
  "41": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "木叶丸",
          "text": "回合中可以一次一次地执行行动啊！"
        },
        {
          "speaker": "鸣人",
          "text": "这种事天才就懂！！"
        }
      ]
    }
  ],
  "44": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "小樱好像会「分身术」啊！",
          "bg": "./assets/art/kakashi-clone-hint-0.png"
        },
        {
          "speaker": "小樱",
          "text": "这是基础中的基础吧～",
          "bg": "./assets/art/kakashi-clone-hint-1.png"
        },
        {
          "speaker": "卡卡西",
          "text": "知道是知道，不过……",
          "bg": "./assets/art/kakashi-clone-hint-2.png"
        },
        {
          "speaker": "卡卡西",
          "text": "你的分身和鸣人的影分身不同，所以不能攻击。",
          "bg": "./assets/art/kakashi-clone-hint-3.png"
        },
        {
          "speaker": "卡卡西",
          "text": "那是阻碍敌人的前进……",
          "bg": "./assets/art/kakashi-clone-hint-4.png"
        },
        {
          "speaker": "卡卡西",
          "text": "或转移敌人注意时使用的术。",
          "bg": "./assets/art/kakashi-clone-hint-5.png"
        },
        {
          "speaker": "鸣人",
          "text": "（是这样的吗……）",
          "bg": "./assets/art/kakashi-clone-hint-6.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "佐助好像会「火遁术」。",
          "bg": "./assets/art/kakashi-fire-hint-0.png"
        },
        {
          "speaker": "卡卡西",
          "text": "这种术还可以与其他术一起做出连击。",
          "bg": "./assets/art/kakashi-fire-hint-1.png"
        },
        {
          "speaker": "卡卡西",
          "text": "其他标有红色「连」字的术，也可以这样使用。",
          "bg": "./assets/art/kakashi-fire-hint-2.png"
        },
        {
          "speaker": "佐助",
          "text": "（哼……这样啊！）",
          "bg": "./assets/art/kakashi-fire-hint-3.png"
        },
        {
          "speaker": "鸣人",
          "text": "（我也想用那样的术！）",
          "bg": "./assets/art/kakashi-fire-hint-4.png"
        }
      ]
    },
    {
      "round": 4,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "移动的时候，我觉得某些格子的颜色和移动范围的颜色不一样。",
          "bg": "./assets/art/kakashi-movement-hint-0.png"
        },
        {
          "speaker": "卡卡西",
          "text": "那就说明这个格子是不能通过的。",
          "bg": "./assets/art/kakashi-movement-hint-1.png"
        },
        {
          "speaker": "鸣人",
          "text": "咦？那是什么意思？",
          "bg": "./assets/art/kakashi-movement-hint-2.png"
        },
        {
          "speaker": "卡卡西",
          "text": "即使能到达敌人周围的四格，也不能从这些格子穿过去。",
          "bg": "./assets/art/kakashi-movement-hint-3.png"
        },
        {
          "speaker": "卡卡西",
          "text": "同样，你们周围的格子也不能让敌人通过。",
          "bg": "./assets/art/kakashi-movement-hint-4.png"
        },
        {
          "speaker": "卡卡西",
          "text": "用得好的话，还能拦住敌人呢。你们要牢记！",
          "bg": "./assets/art/kakashi-movement-hint-5.png"
        }
      ]
    }
  ],
  "45": [
    {
      "round": 2,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "使用「变化术」就可以变成同伴或敌人的样子。",
          "bg": "./assets/art/kakashi-disguise-hint-0.png"
        },
        {
          "speaker": "卡卡西",
          "text": "变成同伴的样子，就可以像影分身一样进行支援攻击。",
          "bg": "./assets/art/kakashi-disguise-hint-1.png"
        },
        {
          "speaker": "卡卡西",
          "text": "你们试试看吧！",
          "bg": "./assets/art/kakashi-disguise-hint-2.png"
        },
        {
          "speaker": "卡卡西",
          "text": "变成敌人的样子，有时还能避开其他敌人的攻击……",
          "bg": "./assets/art/kakashi-disguise-hint-3.png"
        },
        {
          "speaker": "卡卡西",
          "text": "对了！若攻击自己的同伴，就有点反团队精神了喔。",
          "bg": "./assets/art/kakashi-disguise-hint-4.png"
        }
      ]
    },
    {
      "round": 3,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "卡卡西",
          "text": "你们知道回避术和防御术吗？",
          "bg": "./assets/art/kakashi-defense-hint-0.png"
        },
        {
          "speaker": "鸣人",
          "text": "嗯……我可不喜欢什么防御、回避什么的！",
          "bg": "./assets/art/kakashi-defense-hint-1.png"
        },
        {
          "speaker": "卡卡西",
          "text": "不要这么说嘛……",
          "bg": "./assets/art/kakashi-defense-hint-2.png"
        },
        {
          "speaker": "卡卡西",
          "text": "行动结束之后，选择防御、回避术及忍具……",
          "bg": "./assets/art/kakashi-defense-hint-3.png"
        },
        {
          "speaker": "卡卡西",
          "text": "在下一回合受到攻击的时候，就可以防御或回避了。",
          "bg": "./assets/art/kakashi-defense-hint-4.png"
        },
        {
          "speaker": "卡卡西",
          "text": "当然，使用一次以后，效果就会消失了。",
          "bg": "./assets/art/kakashi-defense-hint-5.png"
        },
        {
          "speaker": "鸣人",
          "text": "可是！可是！如果敌方这样做的话，我们不就打不到他了！！",
          "bg": "./assets/art/kakashi-defense-hint-6.png"
        },
        {
          "speaker": "卡卡西",
          "text": "没错！那时候重要的就是团队精神了。",
          "bg": "./assets/art/kakashi-defense-hint-7.png"
        },
        {
          "speaker": "卡卡西",
          "text": "准备好以后，在下一回合中，就算被对方避开一次，",
          "bg": "./assets/art/kakashi-defense-hint-8.png"
        },
        {
          "speaker": "卡卡西",
          "text": "我方队中的另一个人再攻击，对方就无法再回避或防御了。",
          "bg": "./assets/art/kakashi-defense-hint-9.png"
        },
        {
          "speaker": "佐助",
          "text": "（团队精神吗……）",
          "bg": "./assets/art/kakashi-defense-hint-10.png"
        }
      ]
    }
  ],
  "107": [
    {
      "round": 5,
      "phase": "player",
      "once": true,
      "lines": [
        {
          "speaker": "白",
          "text": "查克拉太大了！为什么会有这么大的查克拉……",
          "bg": "./assets/art/wave7-sacrifice-18.png"
        }
      ]
    }
  ]
};

// Stage ID -> { before: [...lines], after: [...lines], rewards: [...] }
export const customStageChoices = {
  "1": {
    "before": [
      {
        "id": "wave-attitude",
        "speaker": "鸣人",
        "text": "护送任务开始了。遇到挑衅，该怎么做？",
        "choices": [
          {
            "id": "speak",
            "label": "当面说清楚",
            "rewardItem": "iron_wing",
            "flag": "stage1_speak",
            "reply": "我可是第七班的鸣人，肯定会把任务做完！"
          },
          {
            "id": "wait",
            "label": "先忍一忍",
            "rewardItem": "steel_stone",
            "flag": "stage1_wait",
            "reply": "现在最重要的是把达兹纳大叔平安送到。"
          }
        ]
      }
    ]
  },
  "3": {
    "after": [
      {
        "speaker": "达兹纳",
        "text": "到了。这里就是我家，老师可以在里面歇息。",
        "bg": "./assets/art/wave3-haku-26.png"
      },
      {
        "speaker": "津美",
        "text": "我叫津美。请进，先让老师躺一会儿吧。",
        "bg": "./assets/art/wave3-haku-30.png"
      },
      {
        "speaker": "卡卡西",
        "text": "使出写轮眼以后，身体暂时动不了。可我一直在想再不斩的事……",
        "bg": "./assets/art/wave3-haku-30.png"
      },
      {
        "speaker": "卡卡西",
        "text": "那个戴面具的少年，把再不斩怎么样了？",
        "bg": "./assets/art/wave3-quiz-13.png"
      },
      {
        "id": "debrief-1",
        "speaker": "卡卡西",
        "text": "那个戴面具的少年，把再不斩怎么样了？",
        "choices": [
          {
            "id": "burn",
            "label": "烧了",
            "reply": [
              {
                "speaker": "鸣人",
                "text": "应该是烧了吧……",
                "bg": "./assets/art/wave3-quiz-10.png"
              },
              {
                "speaker": "小樱",
                "text": "他说什么呀！那个戴面具的少年把再不斩带走了！",
                "bg": "./assets/art/wave3-quiz-12.png"
              }
            ]
          },
          {
            "id": "carry",
            "label": "带走了",
            "reply": [
              {
                "speaker": "卡卡西",
                "text": "没错，他把再不斩带走了。",
                "bg": "./assets/art/wave3-quiz-13.png"
              }
            ]
          }
        ]
      },
      {
        "speaker": "卡卡西",
        "text": "你们记得那个少年使用的忍具吗？",
        "bg": "./assets/art/wave3-quiz-18.png"
      },
      {
        "id": "debrief-2",
        "speaker": "卡卡西",
        "text": "那个戴面具的少年使用了什么忍具？",
        "choices": [
          {
            "id": "senbon",
            "label": "千本",
            "reply": [
              {
                "speaker": "卡卡西",
                "text": "对……就是千本。",
                "bg": "./assets/art/wave3-quiz-26.png"
              }
            ]
          },
          {
            "id": "manbon",
            "label": "万本",
            "reply": [
              {
                "speaker": "佐助",
                "text": "哪有什么叫万本的忍具！是千本！",
                "bg": "./assets/art/wave3-quiz-wrong-0.png"
              }
            ]
          }
        ]
      },
      {
        "speaker": "卡卡西",
        "text": "他带走了再不斩，却只用了很难一击致命的千本。这两点说明什么？",
        "bg": "./assets/art/wave3-quiz-31.png"
      },
      {
        "id": "debrief-3",
        "speaker": "卡卡西",
        "text": "那个少年究竟是去做什么的？",
        "choices": [
          {
            "id": "burn",
            "label": "去烧掉再不斩",
            "reply": [
              {
                "speaker": "小樱",
                "text": "卡卡西老师的意思是，那少年去救再不斩了。",
                "bg": "./assets/art/wave3-quiz-37.png"
              }
            ]
          },
          {
            "id": "rescue",
            "label": "去救再不斩",
            "reply": [
              {
                "speaker": "卡卡西",
                "text": "没错，那个少年的目的就是去救再不斩。",
                "bg": "./assets/art/wave3-quiz-38.png"
              }
            ]
          }
        ]
      },
      {
        "speaker": "卡卡西",
        "text": "用千本扎对穴位，可以让人看起来像死了一样。这样想，再不斩现在怎么样？",
        "bg": "./assets/art/wave3-quiz-42.png"
      },
      {
        "id": "debrief-4",
        "speaker": "卡卡西",
        "text": "那么，再不斩现在怎么样了？",
        "choices": [
          {
            "id": "treated",
            "label": "被做针灸治疗了！",
            "reply": [
              {
                "speaker": "小樱",
                "text": "应该是还活着吧！",
                "bg": "./assets/art/wave3-quiz-37.png"
              }
            ]
          },
          {
            "id": "alive",
            "label": "还活着！",
            "reply": [
              {
                "speaker": "卡卡西",
                "text": "对，再不斩应该还活着。",
                "bg": "./assets/art/wave3-quiz-42.png"
              }
            ]
          }
        ]
      }
    ],
    "rewards": [
      {
        "id": "debrief",
        "requires": {
          "debrief-1": "carry",
          "debrief-2": "senbon",
          "debrief-3": "rescue",
          "debrief-4": "alive"
        },
        "rewardItem": "pill",
        "flag": "tazuna_debrief_reward",
        "reply": [
          {
            "speaker": "卡卡西",
            "text": "四题都答对了。给你一颗兵粮丸。",
            "bg": "./assets/art/wave3-quiz-42.png"
          }
        ]
      }
    ]
  },
  "17": {
    "before": [
      {
        "id": "beast-fork",
        "speaker": "佐助",
        "text": "前面有两条岔路。从哪边开始找？",
        "choices": [
          {
            "id": "east",
            "label": "往东边找",
            "rewardItem": "alu_can",
            "flag": "stage17_east",
            "reply": "这边捡到了铝罐。继续找猛虎的踪迹吧。"
          },
          {
            "id": "west",
            "label": "往西边找",
            "rewardItem": "poison_herb",
            "flag": "stage17_west",
            "reply": "这边有毒草。继续找猛虎的踪迹吧。"
          }
        ]
      }
    ]
  },
  "21": {
    "before": [
      {
        "id": "bridge",
        "speaker": "鸣人",
        "text": "波之国的战斗结束了。怎样告别？",
        "choices": [
          {
            "id": "cry",
            "label": "痛痛快快哭一场",
            "reply": "这座桥，我一定会记得。"
          },
          {
            "id": "hold",
            "label": "忍住眼泪",
            "reply": "走吧。大家都在等着回木叶。"
          }
        ]
      },
      {
        "id": "inari",
        "speaker": "伊那利",
        "text": "你们要回木叶了吗？",
        "choices": [
          {
            "id": "farewell",
            "label": "嗯，再见啦",
            "rewardItem": "steel_stone",
            "flag": "inari_farewell",
            "reply": "这个给你。要记得回来啊。"
          },
          {
            "id": "inari",
            "label": "伊那利！",
            "rewardItem": "iron_wing",
            "flag": "inari_call",
            "reply": "下次见面，我也会变得更强！"
          }
        ]
      }
    ]
  }
};

// 舞台拼图按 240×160 分帧，帧号从 0 开始。角色 * 条目提供通用配置。
const cutinSheet = './assets/art/naruto-cut.png';
const sharedCutin = (eyeFrame, castFrames, eyeShout) => ({
  sheet: cutinSheet, eyeFrame, castFrames, cropY: 36, cropH: 76, eyeShout,
});
const cloneCutin = { ...sharedCutin(3, [4, 5], '哼~~~~看着吧!'), dualBust: true };
const fireCutin = sharedCutin(9, [10, 11], '哼！火遁！');
const cleaverCutin = {
  sheet: './assets/art/zabuza-cleaver-cut.png', eyeFrame: 4, castFrames: [11, 12, 13, 14, 15, 16],
  cropY: 32, cropH: 80, title: '斩首大刀', effect: 'heavy', jutsu: true, castShout: '斩首大刀！',
};
const senbonCutin = {
  sheet: './assets/art/haku-senbon-cut.png', atlasRows: 4,
  eyeFrame: 3, castFrames: [10, 11, 12, 13, 14, 15, 16], cropY: 32, cropH: 80,
  title: '千本', effect: 'projectile', projectileStyle: 'senbon', jutsu: true, castShout: '千本！',
};
const hakuPillCutin = {
  sheet: './assets/art/haku-pill-cut.png', atlasColumns: 1, atlasRows: 1,
  eyeFrame: 0, castFrames: [0], cropY: 32, cropH: 80,
  effect: 'heal', jutsu: true, eyeShout: '集中查克拉。', castShout: '回复体力。',
};

// 已有特写预设中未挂到实战技能表的招式，仅供调试台预览。
export const customPreviewSkills = withSkillChoreography({
  haku_recovery: { id: 'haku_recovery', name: '白 · 强力兵粮丸', actorId: 21, category: 'heal', healHp: 140 },
});

export const customSkillCutins = {
  1: {
    '*': sharedCutin(3, [], '哼~~~~看着吧!'),
    shadow_clone: { ...cloneCutin, castShout: '影分身术~~!!' },
    multi_clone: { ...cloneCutin, castShout: '多重影分身术~~!!' },
    uzumaki_barrage: { ...sharedCutin(3, [4, 5], '好~~~~!'), dualBust: true, castShout: '旋！涡！鸣！人！连弹！！' },
  },
  2: {
    '*': sharedCutin(9, [], '哼！'),
    fireball: { ...fireCutin, castShout: '火遁术！' },
    grand_fireball: { ...fireCutin, castShout: '豪火球!!' },
    phoenix_flower: { ...fireCutin, castShout: '凤仙火之术！' },
  },
  3: {
    '*': sharedCutin(15, [], '交给我吧！'),
    heal: sharedCutin(15, [16], '交给我吧！'),
  },
  7: {
    '*': sharedCutin(19, [], '看好了。'),
    chidori: { ...sharedCutin(19, [20, 21], '雷切！'), effect: 'lightning' },
    kancho: { effect: 'heavy', eyeShout: '破绽就在这里。', castShout: '木叶体术奥义·千年杀！' },
  },
  20: {
    '*': { sheet: './assets/art/zabuza-dragon-cut.png', eyeFrame: 3, castFrames: [6, 7, 8, 9], cropY: 36, cropH: 76 },
    zabuza_cleaver: cleaverCutin,
  },
  21: {
    '*': { sheet: './assets/art/haku-mirrors-cut.png', eyeFrame: 3, castFrames: [6, 7, 8, 9], cropY: 36, cropH: 76 },
    haku_water: {
      ...senbonCutin, sheet: './assets/art/haku-water-cut.png', atlasRows: 5, eyeFrame: 4,
      castFrames: [11, 12, 13, 14, 15, 16, 17, 18], title: '千杀水翔', castShout: '千杀水翔！！',
    },
    haku_senbon: senbonCutin,
    haku_recovery: hakuPillCutin,
  },
};

export const customCrisisPassives = {
  1: {
    name: '绝境回气', threshold: 0.1, unlockAfterStage: 107, restoreChakraFull: true,
    eyeShout: '还能继续。', castShout: '查克拉回来了！',
  },
  2: {
    name: '危机觉醒', threshold: 0.1, unlockAfterStage: 28, healHp: 60, attackBonusPct: 0.35,
    eyeShout: '还没到结束的时候。', castShout: '现在反击！',
  },
};
