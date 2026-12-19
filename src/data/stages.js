/**
 * 章节大地图据点 & 关卡配置表
 * - 严格包含：敌方特殊机制警告（红字）、并列胜利条件、回合奖励阈值与经验、固定宝箱与固定过关补给
 */
import { preliminaryDuel } from './preliminaryDuel.js';
import { WORLD_MAPS } from './uiAssetManifest.js';
import { SCENE_TRACKS, STAGE_SOUNDTRACK } from './soundtrackManifest.js';
import { examStoryLocation } from './storyLocations.js';
export { EXAM_STORY_LOCATIONS, examStoryLocation } from './storyLocations.js';

import { continuationStages } from './retrievalCampaign.js';
import { invasionStages } from './invasionChapters.js';
import { examStageById, examStages } from './examCampaign.js';
import { orientStageDeployment } from '../core/deploymentFacing.js';

// Stage IDs and numeric training chapters are permanent save keys.
const examOrder = examStages.flatMap(({id}) => id === 61 ? [61,161] : id === 62 ? [62,162] : [id]);
export const CAMPAIGN_SEQUENCE = [44, 45, 9, 13, 14, 15, 19, 20, 17, 18, 1, 2, 3, 5, 6, 7, 8, 107, 21, 22, 23, 12, 10, 11, 31, 24, 25, 26, 27, 28, 29, 30, 46, 47, ...examOrder, ...continuationStages.map(stage => stage.id)];

const storyOrder = [40, 41, ...CAMPAIGN_SEQUENCE.filter(id => id !== 161 && id !== 162)];
export function storyStageNumber(stageId) {
  const index = storyOrder.indexOf(({161:61,162:62})[stageId] ?? stageId);
  return index < 0 ? null : index + 1;
}

export const storyStageLabel = id => ({161:'50A',162:'51A'})[id] ?? storyStageNumber(id);

export const EXAM_STORY_STAGES = [47, ...examOrder, ...continuationStages.map(stage => stage.id)];

export function campaignPassed(state,id) {
  return state.clearedStages.includes(id) || Boolean(state.flags?.legacyPassed?.includes(id));
}

export function migrateCampaign(state, activeId) {
  state.flags ??= {};
  if (state.campaignVersion >= 2) return state;
  const reached = [...state.clearedStages, activeId];
  const passed = new Set(state.flags.legacyPassed ?? []);
  for (const [inserted, successor] of [[161,62],[162,63]]) {
    if (state.clearedStages.includes(inserted)) continue;
    const index = storyOrder.indexOf(successor);
    if (state.storyCleared || reached.some(id => storyOrder.indexOf(id) >= index)) passed.add(inserted);
    else if (state.flags.examStoryStage === successor) state.flags.examStoryStage = inserted;
  }
  state.flags.legacyPassed = [...passed];
  state.campaignVersion = 2;
  return state;
}

export const HUB_REGIONS = {
  konoha: {
    id: 'konoha',
    name: '木叶之里',
    mapImage: WORLD_MAPS.konoha,
    bgm: SCENE_TRACKS.hubKonoha,
    nodes: [
      {
            "id": "academy",
            "name": "忍者学校演习场",
            "x": 142,
            "y": 88,
            "stageId": 44
      },
      {
            "id": "training_ground",
            "name": "第三演习场",
            "x": 185,
            "y": 112,
            "stageId": 45
      },
      {
            "id": "stage_9",
            "name": "走失的小虎",
            "x": 95,
            "y": 118,
            "stageId": 9
      },
      {
            "id": "stage_13",
            "name": "救出小虎",
            "x": 112,
            "y": 128,
            "stageId": 13
      },
      {
            "id": "stage_14",
            "name": "木叶丸的修行",
            "x": 168,
            "y": 96,
            "stageId": 14
      },
      {
            "id": "stage_15",
            "name": "森林深处的傀儡",
            "x": 176,
            "y": 74,
            "stageId": 15
      },
      {
            "id": "stage_19",
            "name": "田地里的野熊",
            "x": 72,
            "y": 92,
            "stageId": 19
      },
      {
            "id": "stage_20",
            "name": "挖红薯比赛",
            "x": 56,
            "y": 108,
            "stageId": 20
      },
      {
            "id": "stage_17",
            "name": "搜寻猛兽",
            "x": 195,
            "y": 84,
            "stageId": 17
      },
      {
            "id": "stage_18",
            "name": "猛兽之森",
            "x": 210,
            "y": 68,
            "stageId": 18
      },
      {
            "id": "stage_21",
            "name": "仓库一",
            "x": 82,
            "y": 62,
            "stageId": 21
      },
      {
            "id": "stage_22",
            "name": "仓库二",
            "x": 98,
            "y": 56,
            "stageId": 22
      },
      {
            "id": "stage_23",
            "name": "仓库三",
            "x": 114,
            "y": 52,
            "stageId": 23
      },
      {
            "id": "stage_12",
            "name": "兽之町的猛虎",
            "x": 132,
            "y": 126,
            "stageId": 12
      },
      {
            "id": "stage_10",
            "name": "真假鸣人",
            "x": 154,
            "y": 134,
            "stageId": 10
      },
      {
            "id": "stage_11",
            "name": "小镇后街",
            "x": 172,
            "y": 138,
            "stageId": 11
      },
      {
            "id": "konoha_gate",
            "name": "木叶大门（探索秘宝）",
            "x": 171,
            "y": 151,
            "treasureHint": true
      }
],
  },
  wave: {
    id: 'wave',
    name: '波之国',
    mapImage: WORLD_MAPS.wave,
    bgm: SCENE_TRACKS.hubKonoha,
    nodes: [
      {
            "id": "stage_1",
            "name": "鬼兄弟的伏击",
            "x": 46,
            "y": 112,
            "stageId": 1
      },
      {
            "id": "stage_2",
            "name": "卡多的手下",
            "x": 76,
            "y": 98,
            "stageId": 2
      },
      {
            "id": "stage_3",
            "name": "水牢中的卡卡西",
            "x": 104,
            "y": 84,
            "stageId": 3
      },
      {
            "id": "stage_5",
            "name": "守住达兹纳家",
            "x": 130,
            "y": 106,
            "stageId": 5
      },
      {
            "id": "stage_6",
            "name": "桥上的伏击",
            "x": 162,
            "y": 78,
            "stageId": 6
      },
      {
            "id": "stage_7",
            "name": "魔镜冰晶",
            "x": 186,
            "y": 68,
            "stageId": 7
      },
      {
            "id": "stage_8",
            "name": "再战再不斩",
            "x": 198,
            "y": 86,
            "stageId": 8
      },
      {
            "id": "stage_107",
            "name": "九尾的查克拉",
            "x": 176,
            "y": 96,
            "stageId": 107
      }
],
  },
  forest: {
    id: 'forest',
    name: '死之森',
    mapImage: WORLD_MAPS.forest,
    bgm: SCENE_TRACKS.hubKonoha,
    nodes: [
      {
            "id": "stage_31",
            "name": "佐助对小李",
            "x": 62,
            "y": 124,
            "stageId": 31
      },
      {
            "id": "stage_24",
            "name": "死亡森林入口",
            "x": 82,
            "y": 104,
            "stageId": 24
      },
      {
            "id": "stage_25",
            "name": "死亡森林 · 第十班",
            "x": 102,
            "y": 86,
            "stageId": 25
      },
      {
            "id": "stage_26",
            "name": "死亡森林 · 第八班",
            "x": 124,
            "y": 96,
            "stageId": 26
      },
      {
            "id": "stage_27",
            "name": "死亡森林 · 凯班",
            "x": 146,
            "y": 78,
            "stageId": 27
      },
      {
            "id": "stage_28",
            "name": "大蛇丸现身",
            "x": 162,
            "y": 108,
            "stageId": 28
      },
      {
            "id": "stage_29",
            "name": "音忍来袭",
            "x": 178,
            "y": 84,
            "stageId": 29
      },
      {
            "id": "stage_30",
            "name": "争夺地之书",
            "x": 192,
            "y": 66,
            "stageId": 30
      },
      {
            "id": "stage_46",
            "name": "通往高塔 · 大蛇丸",
            "x": 120,
            "y": 48,
            "stageId": 46
      },
      { ...examStoryLocation(47), id: "stage_47", name: "中央塔 · 预选第一战", stageId: 47 }
],
  },
};

export const TUTORIAL_INTRO_STORY = [
  {
    speaker: '伊鲁卡',
    text: '鸣人，在正式编入小队之前，先把忍者的基本行动心得复习一遍吧！',
    panorama: 'academy_class',
  },
  {
    speaker: '鸣人',
    text: '没问题伊鲁卡老师！不就是移动和找宝箱嘛，包在我身上！',
    panorama: 'academy_class',
  },
];

export const OPENING_STORY = [
  {
    speaker: '鸣人',
    text: '糟了，毕业说明会不会已经开始了吧……',
    panorama: 'naruto_room',
  },
  {
    speaker: '春野樱',
    text: '鸣人！',
    bg: './assets/art/academy-arrival-19.png',
  },
  {
    speaker: '鸣人',
    text: '啊！小……小樱！（这个可爱的女孩子叫春野樱，是我喜欢的女孩！）怎么了，难道你……',
    bg: './assets/art/academy-arrival-21.png',
  },
  {
    speaker: '小樱',
    text: '喂，你让开！佐助，我可以坐在你旁边吗？',
    bg: './assets/art/academy-arrival-27.png',
  },
  {
    speaker: '鸣人',
    text: '（这个家伙就是在女生中最受欢迎的宇智波佐助。我最讨厌他了！）喂，佐助！！',
    bg: './assets/art/academy-arrival-32.png',
  },
  {
    speaker: '佐助',
    text: '干什么？',
    bg: './assets/art/academy-arrival-33.png',
  },
  {
    speaker: '伊鲁卡',
    text: '安静！从今天起，你们三个人就正式编入「第七班」，由旗木卡卡西上忍担任指导老师！',
    bg: './assets/art/academy-team7-12.png',
  },
  {
    speaker: '伊鲁卡',
    text: '大家先在木叶之里整备好忍具，然后前往忍者学校演习场接受卡卡西老师的考验吧！',
    bg: './assets/art/academy-team7-30.png',
  },
];

export const STAGES = {
  40: {
    id: 40,
    mapId: 40,
    isTutorial: true,
    soloActorId: 1,
    chapterTitle: '新手教学 1 · 得到宝箱！',
    title: '得到宝箱！',
    mapImage: './assets/art/map-44.webp',
    bgm: STAGE_SOUNDTRACK[40].fieldFile,
    taskFlow: [],
    briefingLines: [
      { text: '练习移动。', highlight: '', color: 'normal' },
      { text: '鸣人站到宝箱之上就可以得到宝箱内的物品。', highlight: '宝箱', color: 'blue' },
    ],
    victoryConditions: [
      '拿到宝箱内伊鲁卡准备好的物品后任务就算结束',
    ],
    turnBonus: {
      cutoff: 2,
      bonusExp: 25,
      tipText: '回合奖励：在 2 回合内取得宝箱，额外获得 25 经验！',
    },
    scoreRule: {
      clearExp: 100,
      enemyScores: {},
    },
    chests: [
      {
        slot: 0,
        x: 4,
        y: 10,
        isGoalChest: true,
        rewards: ['shuriken', 'pill'],
      },
    ],
    fixedSupplies: ['dart'],
    playerSpawns: [{ x: 4, y: 4, facing: 2 }],
    enemies: [],
    preBattleStory: [],
    postBattleStory: [
      { speaker: '鸣人', text: '我说木叶丸，为什么你总和火影爷爷作对呢？', bg: './assets/art/village-story-0.png' },
      { speaker: '木叶丸', text: '大家看到我，只知道我是火影的孙子，没人认同我本人！所以我才想得到「火影」这个称号！', bg: './assets/art/village-story-1.png' },
      { speaker: '鸣人', text: '火影啊，既然那么想要这个称号……先打倒我再说吧！', bg: './assets/art/village-story-17.png' },
    ],
    nextStageId: 41,
  },
  41: {
    "id": 41,
    "mapId": 41,
    "isTutorial": true,
    "soloActorId": 1,
    "chapterTitle": "新手教学 2 · 使劲打木叶丸吧！",
    "title": "使劲打木叶丸吧！",
    "mapImage": "./assets/art/map-45.webp",
    bgm: STAGE_SOUNDTRACK[41].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "练习攻击与使用忍具。",
            "highlight": "",
            "color": "normal"
        },
        {
            "text": "木叶丸受到攻击时会尝试向远处逃跑，注意使用移动与忍具追击！",
            "highlight": "逃跑",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "击败木叶丸即可过关"
    ],
    "turnBonus": {
        "cutoff": 3,
        "bonusExp": 25,
        "tipText": "回合奖励：在 3 回合内击败木叶丸，额外获得 25 经验！"
    },
    "scoreRule": {
        "clearExp": 100,
        "enemyScores": {
            "30": 50
        }
    },
    "chests": [],
    "fixedSupplies": [
        "shuriken",
        "pill"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 10,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 0,
            "actorId": 30,
            "level": 1,
            "x": 4,
            "y": 4,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [],
            "aiType": "flee",
            "isBoss": true
        }
    ],
    "preBattleStory": [
        {
            "speaker": "木叶丸",
            "text": "哼！我知道你们因为我是火影的孙子不敢打我……有本事就试试看！",
            "bg": "./assets/art/practice-konohamaru.png"
        },
        {
            "speaker": "鸣人",
            "text": "少啰嗦！看我好好教训你！",
            "bg": "./assets/art/practice-naruto-angry.png"
        }
    ],
    "postBattleStory": [
        {
            "speaker": "木叶丸",
            "text": "好痛……敢这么打我的人，你还是第一个！从今以后请让我叫你老大吧！",
            "bg": "./assets/art/practice-konohamaru-alone.png"
        },
        {
            "speaker": "鸣人",
            "text": "老大听起来不错嘛！好，以后就跟我一起修炼吧！",
            "bg": "./assets/art/practice-naruto-grin.png"
        }
    ],
    "nextStageId": null
},
  44: {
    "id": 44,
    "mapId": 44,
    "region": "konoha",
    "chapterTitle": "第七班集结 · 卡卡西的宝箱",
    "title": "卡卡西的宝箱",
    "mapImage": "./assets/art/map-44.webp",
    bgm: STAGE_SOUNDTRACK[44].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "注意：只要开启地图最北端的宝箱即可过关，不必硬拼卡卡西！",
            "highlight": "宝箱",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "开启目标宝箱 或 击败卡卡西",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 4,
        "bonusExp": 25,
        "tipText": "回合奖励：在 4 回合内过关，额外获得 25 经验！"
    },
    "scoreRule": {
        "clearExp": 125,
        "enemyScores": {
            "7": 115
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 4,
            "y": 3,
            "isGoalChest": true,
            "rewards": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "pill",
                "忍识卡・旗木卡卡西"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 4,
            "y": 17,
            "facing": 0
        },
        {
            "x": 2,
            "y": 17,
            "facing": 0
        },
        {
            "x": 6,
            "y": 17,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 7,
            "name": "旗木卡卡西",
            "level": 3,
            "x": 4,
            "y": 6,
            "facing": 2,
            "defensiveOnly": true,
            "skills": [
                "combo",
                "substitute"
            ],
            "gear": [
                "smoke"
            ],
            "params": {
                "hp": 100,
                "chakra": 5,
                "attack": 16,
                "defense": 10,
                "agility": 14,
                "move": 3,
                "seal": 6
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [
        {
            "speaker": "卡卡西",
            "text": "你们的任务是在天黑前抢到铃铛，或者打开演习场北侧的宝箱。"
        },
        {
            "speaker": "鸣人",
            "text": "看我用影分身和大家一起冲过去！"
        }
    ],
    "postBattleStory": [
        {
            "speaker": "卡卡西",
            "text": "不错嘛，懂得利用地形与团队配合了。"
        }
    ],
    "nextStageId": 45
},
  45: {
    "id": 45,
    "mapId": 45,
    "region": "konoha",
    "chapterTitle": "第七班集结 · 第七班的考验",
    "title": "第七班的考验",
    "mapImage": "./assets/art/map-45.webp",
    bgm: STAGE_SOUNDTRACK[45].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "警告：卡卡西会使用「替身术」与高机动体术反击！",
            "highlight": "替身术",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "击败旗木卡卡西",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 5,
        "bonusExp": 25,
        "tipText": "回合奖励：在 5 回合内过关，额外获得 25 经验！"
    },
    "scoreRule": {
        "clearExp": 150,
        "enemyScores": {
            "7": 100
        }
    },
    "chests": [],
    "fixedSupplies": [
        "mini_scroll",
        "mini_scroll",
        "smoke",
        "pill"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 5,
            "facing": 2
        },
        {
            "x": 2,
            "y": 6,
            "facing": 2
        },
        {
            "x": 6,
            "y": 6,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 7,
            "name": "旗木卡卡西",
            "level": 3,
            "x": 4,
            "y": 12,
            "facing": 0,
            "skills": [
                "combo",
                "substitute",
                "blink",
                "dispel"
            ],
            "gear": [
                "smoke"
            ],
            "params": {
                "hp": 100,
                "chakra": 5,
                "attack": 16,
                "defense": 10,
                "agility": 14,
                "move": 3,
                "seal": 6
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [
        {
            "speaker": "卡卡西",
            "text": "接下来才是真正的考验。不拿出赌上忍者资格的觉悟，可是赢不了我的。"
        },
        {
            "speaker": "佐助",
            "text": "火遁术配合手里剑……看我的连携攻击！"
        }
    ],
    "postBattleStory": [
        {
            "speaker": "卡卡西",
            "text": "你们合格了。从明天起，第七班正式开始执行任务！"
        }
    ],
    "nextStageId": 9
},
  9: {
    "id": 9,
    "mapId": 9,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 走失的小虎",
    "title": "走失的小虎",
    "mapImage": "./assets/art/map-9.webp",
    bgm: STAGE_SOUNDTRACK[9].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "本关限制：只能使用体术，禁止使用忍术！",
            "highlight": "体术",
            "color": "red"
        },
        {
            "text": "敌方目标会主动逃跑拉远距离，注意包抄围堵！",
            "highlight": "逃跑",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 8,
        "bonusExp": 75,
        "tipText": "回合奖励：在 8 回合内过关，额外获得 75 经验！"
    },
    "scoreRule": {
        "clearExp": 125,
        "enemyScores": {
            "41": 30
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 16,
            "rewards": [
                "shuriken"
            ]
        },
        {
            "slot": 1,
            "x": 14,
            "y": 20,
            "rewards": [
                "iron_wing"
            ]
        }
    ],
    "fixedSupplies": [
        "shuriken",
        "mini_scroll",
        "pill",
        "忍识卡・志治美"
    ],
    "playerSpawns": [
        {
            "x": 11,
            "y": 15,
            "facing": 0
        },
        {
            "x": 9,
            "y": 15,
            "facing": 0
        },
        {
            "x": 13,
            "y": 15,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 41,
            "name": "猫",
            "level": 1,
            "x": 1,
            "y": 5,
            "facing": 1,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 1,
                "chakra": 0,
                "attack": 0,
                "defense": 0,
                "agility": 10,
                "move": 4,
                "seal": 0
            },
            "aiType": "flee"
        },
        {
            "slot": 4,
            "actorId": 41,
            "name": "猫",
            "level": 1,
            "x": 6,
            "y": 4,
            "facing": 1,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 1,
                "chakra": 0,
                "attack": 0,
                "defense": 0,
                "agility": 10,
                "move": 4,
                "seal": 0
            },
            "aiType": "flee"
        },
        {
            "slot": 5,
            "actorId": 41,
            "name": "猫",
            "level": 1,
            "x": 7,
            "y": 9,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 1,
                "chakra": 0,
                "attack": 0,
                "defense": 0,
                "agility": 10,
                "move": 4,
                "seal": 0
            },
            "aiType": "flee"
        },
        {
            "slot": 6,
            "actorId": 41,
            "name": "猫",
            "level": 1,
            "x": 11,
            "y": 5,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 1,
                "chakra": 0,
                "attack": 0,
                "defense": 0,
                "agility": 10,
                "move": 4,
                "seal": 0
            },
            "aiType": "flee"
        },
        {
            "slot": 7,
            "actorId": 41,
            "name": "猫",
            "level": 1,
            "x": 7,
            "y": 22,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 1,
                "chakra": 0,
                "attack": 0,
                "defense": 0,
                "agility": 10,
                "move": 4,
                "seal": 0
            },
            "aiType": "flee"
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 13,
    "enterHubAfter": true,
    "physicalOnly": true,
    "tactics": "retreat"
},
  13: {
    "id": 13,
    "mapId": 13,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 救出小虎",
    "title": "救出小虎",
    "mapImage": "./assets/art/map-13.webp",
    bgm: STAGE_SOUNDTRACK[13].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "救出被神秘忍者围住的小虎。把小队聚在一起，击退所有拦路敌人。",
            "highlight": "救出被神秘忍者围住的小虎",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 8,
        "bonusExp": 75,
        "tipText": "回合奖励：在 8 回合内过关，额外获得 75 经验！"
    },
    "scoreRule": {
        "clearExp": 125,
        "enemyScores": {
            "33": 75
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 4,
            "y": 9,
            "rewards": [
                "dart"
            ]
        },
        {
            "slot": 1,
            "x": 8,
            "y": 15,
            "rewards": [
                "alu_can"
            ]
        }
    ],
    "fixedSupplies": [
        "dart",
        "smoke",
        "paper_tag",
        "iron_wing",
        "steel_stone",
        "忍识卡・第三代火影",
        "忍识卡・伊鲁卡"
    ],
    "playerSpawns": [
        {
            "x": 6,
            "y": 3,
            "facing": 2
        },
        {
            "x": 4,
            "y": 3,
            "facing": 2
        },
        {
            "x": 8,
            "y": 3,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 33,
            "name": "神秘忍者",
            "level": 3,
            "x": 1,
            "y": 10,
            "facing": 0,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 80,
                "chakra": 3,
                "attack": 12,
                "defense": 12,
                "agility": 12,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 4,
            "actorId": 33,
            "name": "神秘忍者",
            "level": 3,
            "x": 3,
            "y": 14,
            "facing": 0,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 80,
                "chakra": 3,
                "attack": 12,
                "defense": 12,
                "agility": 12,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 33,
            "name": "神秘忍者",
            "level": 3,
            "x": 6,
            "y": 16,
            "facing": 0,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 80,
                "chakra": 3,
                "attack": 12,
                "defense": 12,
                "agility": 12,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 6,
            "actorId": 33,
            "name": "神秘忍者",
            "level": 3,
            "x": 9,
            "y": 14,
            "facing": 0,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 80,
                "chakra": 3,
                "attack": 12,
                "defense": 12,
                "agility": 12,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 7,
            "actorId": 33,
            "name": "神秘忍者",
            "level": 3,
            "x": 11,
            "y": 10,
            "facing": 0,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 80,
                "chakra": 3,
                "attack": 12,
                "defense": 12,
                "agility": 12,
                "move": 3,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 14,
    "enterHubAfter": true
},
  14: {
    "id": 14,
    "mapId": 14,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 木叶丸的修行",
    "title": "木叶丸的修行",
    "mapImage": "./assets/art/map-14.webp",
    bgm: STAGE_SOUNDTRACK[14].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "注意保护关键援护角色，其阵亡将直接导致任务失败！",
            "highlight": "保护",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭 或 木叶丸 阵亡"
    ],
    "turnBonus": {
        "cutoff": 8,
        "bonusExp": 75,
        "tipText": "回合奖励：在 8 回合内过关，额外获得 75 经验！"
    },
    "scoreRule": {
        "clearExp": 125,
        "enemyScores": {
            "55": 50
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 4,
            "y": 4,
            "rewards": [
                "steel_stone"
            ]
        },
        {
            "slot": 1,
            "x": 13,
            "y": 5,
            "rewards": [
                "poison_herb"
            ]
        }
    ],
    "fixedSupplies": [
        "shuriken",
        "mini_scroll",
        "pill",
        "alu_can",
        "beef_essence",
        "忍识卡・惠比寿"
    ],
    "playerSpawns": [
        {
            "x": 11,
            "y": 6,
            "facing": 3
        },
        {
            "x": 10,
            "y": 14,
            "facing": 0
        },
        {
            "x": 8,
            "y": 14,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 4,
            "actorId": 55,
            "name": "蜜蜂",
            "level": 5,
            "x": 3,
            "y": 4,
            "facing": 1,
            "skills": [
                "bee_sting",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 25,
                "chakra": 0,
                "attack": 14,
                "defense": 6,
                "agility": 24,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 5,
            "actorId": 55,
            "name": "蜜蜂",
            "level": 5,
            "x": 4,
            "y": 8,
            "facing": 1,
            "skills": [
                "bee_sting",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 25,
                "chakra": 0,
                "attack": 14,
                "defense": 6,
                "agility": 24,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 6,
            "actorId": 55,
            "name": "蜜蜂",
            "level": 5,
            "x": 3,
            "y": 11,
            "facing": 1,
            "skills": [
                "bee_sting",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 25,
                "chakra": 0,
                "attack": 14,
                "defense": 6,
                "agility": 24,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 7,
            "actorId": 55,
            "name": "蜜蜂",
            "level": 5,
            "x": 6,
            "y": 6,
            "facing": 1,
            "skills": [
                "bee_sting",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 25,
                "chakra": 0,
                "attack": 14,
                "defense": 6,
                "agility": 24,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 8,
            "actorId": 55,
            "name": "蜜蜂",
            "level": 5,
            "x": 5,
            "y": 13,
            "facing": 1,
            "skills": [
                "bee_sting",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 25,
                "chakra": 0,
                "attack": 14,
                "defense": 6,
                "agility": 24,
                "move": 3,
                "seal": 0
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 15,
    "enterHubAfter": true,
    "guests": [
        {
            "slot": 3,
            "actorId": 30,
            "name": "木叶丸",
            "level": 3,
            "x": 8,
            "y": 7,
            "facing": 1,
            "params": {
                "hp": 40,
                "chakra": 2,
                "attack": 8,
                "defense": 8,
                "agility": 8,
                "move": 2,
                "seal": 15
            }
        }
    ],
    "protectActorId": 30
},
  15: {
    "id": 15,
    "mapId": 15,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 森林深处的傀儡",
    "title": "森林深处的傀儡",
    "mapImage": "./assets/art/map-15.webp",
    bgm: STAGE_SOUNDTRACK[15].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "注意保护关键援护角色，其阵亡将直接导致任务失败！",
            "highlight": "保护",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭 或 木叶丸 阵亡"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 75,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 75 经验！"
    },
    "scoreRule": {
        "clearExp": 150,
        "enemyScores": {
            "35": 70
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 6,
            "y": 3,
            "rewards": [
                "pill"
            ]
        },
        {
            "slot": 1,
            "x": 9,
            "y": 16,
            "rewards": [
                "gunpowder"
            ]
        }
    ],
    "fixedSupplies": [
        "dart",
        "smoke",
        "paper_tag",
        "steel_stone",
        "horse_essence"
    ],
    "playerSpawns": [
        {
            "x": 1,
            "y": 9,
            "facing": 1
        },
        {
            "x": 2,
            "y": 12,
            "facing": 1
        },
        {
            "x": 3,
            "y": 15,
            "facing": 1
        }
    ],
    "enemies": [
        {
            "slot": 4,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 5,
            "x": 8,
            "y": 6,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "shuriken",
                "smoke"
            ],
            "params": {
                "hp": 110,
                "chakra": 3,
                "attack": 14,
                "defense": 14,
                "agility": 14,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 5,
            "x": 10,
            "y": 7,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "shuriken",
                "smoke"
            ],
            "params": {
                "hp": 110,
                "chakra": 3,
                "attack": 14,
                "defense": 14,
                "agility": 14,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 6,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 5,
            "x": 9,
            "y": 10,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "shuriken",
                "smoke"
            ],
            "params": {
                "hp": 110,
                "chakra": 3,
                "attack": 14,
                "defense": 14,
                "agility": 14,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 7,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 5,
            "x": 7,
            "y": 12,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "shuriken",
                "smoke"
            ],
            "params": {
                "hp": 110,
                "chakra": 3,
                "attack": 14,
                "defense": 14,
                "agility": 14,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 8,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 5,
            "x": 9,
            "y": 15,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "shuriken",
                "smoke"
            ],
            "params": {
                "hp": 110,
                "chakra": 3,
                "attack": 14,
                "defense": 14,
                "agility": 14,
                "move": 3,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 19,
    "enterHubAfter": true,
    "guests": [
        {
            "slot": 3,
            "actorId": 30,
            "name": "木叶丸",
            "level": 3,
            "x": 4,
            "y": 5,
            "facing": 3,
            "params": {
                "hp": 40,
                "chakra": 2,
                "attack": 8,
                "defense": 8,
                "agility": 8,
                "move": 2,
                "seal": 15
            }
        }
    ],
    "protectActorId": 30
},
  19: {
    "id": 19,
    "mapId": 19,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 田地里的野熊",
    "title": "田地里的野熊",
    "mapImage": "./assets/art/map-19.webp",
    bgm: STAGE_SOUNDTRACK[19].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "两头野熊闯进田地。别在窄路上同时引来两头，集中攻击先接近的一头。",
            "highlight": "两头野熊",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 75,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 75 经验！"
    },
    "scoreRule": {
        "clearExp": 150,
        "enemyScores": {
            "36": 150
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 2,
            "y": 15,
            "rewards": [
                "smoke"
            ]
        },
        {
            "slot": 1,
            "x": 12,
            "y": 15,
            "rewards": [
                "iron_wing"
            ]
        }
    ],
    "fixedSupplies": [
        "shuriken",
        "mini_scroll",
        "gunpowder",
        "silvervine"
    ],
    "playerSpawns": [
        {
            "x": 5,
            "y": 5,
            "facing": 2
        },
        {
            "x": 7,
            "y": 5,
            "facing": 2
        },
        {
            "x": 9,
            "y": 5,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 36,
            "name": "野熊",
            "level": 10,
            "x": 5,
            "y": 14,
            "facing": 0,
            "skills": [
                "bear_palm",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 215,
                "chakra": 0,
                "attack": 29,
                "defense": 19,
                "agility": 19,
                "move": 2,
                "seal": 0
            }
        },
        {
            "slot": 4,
            "actorId": 36,
            "name": "野熊",
            "level": 10,
            "x": 9,
            "y": 14,
            "facing": 0,
            "skills": [
                "bear_palm",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 215,
                "chakra": 0,
                "attack": 29,
                "defense": 19,
                "agility": 19,
                "move": 2,
                "seal": 0
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 20,
    "enterHubAfter": true
},
  20: {
    "id": 20,
    "mapId": 20,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 挖红薯比赛",
    "title": "挖红薯比赛",
    "mapImage": "./assets/art/map-20.webp",
    bgm: STAGE_SOUNDTRACK[20].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "与第十班比赛挖红薯。走到作物格并结束行动即可收获，15 回合内收得更多即可获胜。",
            "highlight": "15 回合内收得更多",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "在 15 回合内抢收更多红薯或击败全部对手",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 75,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 75 经验！"
    },
    "scoreRule": {
        "clearExp": 150,
        "enemyScores": {
            "4": 100,
            "5": 100,
            "6": 100
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 4,
            "y": 6,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 1,
            "x": 4,
            "y": 10,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 2,
            "x": 4,
            "y": 12,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 3,
            "x": 4,
            "y": 14,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 4,
            "x": 6,
            "y": 6,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 5,
            "x": 6,
            "y": 8,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 6,
            "x": 6,
            "y": 14,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 7,
            "x": 7,
            "y": 10,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 8,
            "x": 8,
            "y": 6,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 9,
            "x": 8,
            "y": 12,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 10,
            "x": 8,
            "y": 14,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 11,
            "x": 10,
            "y": 6,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 12,
            "x": 10,
            "y": 8,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 13,
            "x": 10,
            "y": 10,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 14,
            "x": 10,
            "y": 14,
            "isCrop": true,
            "rewards": []
        },
        {
            "slot": 15,
            "x": 12,
            "y": 10,
            "rewards": [
                "steel_stone"
            ]
        }
    ],
    "fixedSupplies": [
        "paper_tag",
        "iron_wing",
        "clear_water",
        "忍识卡・山中井野",
        "忍识卡・奈良鹿丸",
        "忍识卡・秋道丁次",
        "忍识卡・猿飞阿斯玛"
    ],
    "playerSpawns": [
        {
            "x": 5,
            "y": 3,
            "facing": 1
        },
        {
            "x": 5,
            "y": 17,
            "facing": 1
        },
        {
            "x": 1,
            "y": 10,
            "facing": 1
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 4,
            "name": "山中井野",
            "level": 10,
            "x": 9,
            "y": 3,
            "facing": 3,
            "skills": [
                "mind_transfer",
                "blink",
                "substitute",
                "combo"
            ],
            "gear": [
                "alu_shuriken",
                "alu_shuriken",
                "alu_shuriken",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 17,
                "defense": 16,
                "agility": 21,
                "move": 4,
                "seal": 8
            }
        },
        {
            "slot": 4,
            "actorId": 5,
            "name": "奈良鹿丸",
            "level": 10,
            "x": 9,
            "y": 17,
            "facing": 3,
            "skills": [
                "shadow_possession",
                "blink",
                "substitute",
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "eight_shuriken",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 17,
                "move": 4,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 6,
            "name": "秋道丁次",
            "level": 10,
            "x": 13,
            "y": 10,
            "facing": 3,
            "skills": [
                "human_boulder",
                "blink",
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "shuriken",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 21,
                "defense": 22,
                "agility": 19,
                "move": 2,
                "seal": 13
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 17,
    "enterHubAfter": true,
    "turnLimit": 15,
    "goal": "crops"
},
  17: {
    "id": 17,
    "mapId": 17,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 搜寻猛兽",
    "title": "搜寻猛兽",
    "mapImage": "./assets/art/map-17.webp",
    bgm: STAGE_SOUNDTRACK[17].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "循着痕迹在林间搜寻猛虎。穿过林中窄道时保持接应，找到猛虎后合力击退它。",
            "highlight": "搜寻猛虎",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 5,
        "bonusExp": 125,
        "tipText": "回合奖励：在 5 回合内过关，额外获得 125 经验！"
    },
    "scoreRule": {
        "clearExp": 175,
        "enemyScores": {
            "37": 175
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 10,
            "y": 9,
            "rewards": [
                "flour"
            ]
        }
    ],
    "fixedSupplies": [
        "dart",
        "mini_scroll",
        "steel_stone",
        "poison_herb"
    ],
    "playerSpawns": [
        {
            "x": 2,
            "y": 6,
            "facing": 1
        },
        {
            "x": 2,
            "y": 10,
            "facing": 1
        },
        {
            "x": 2,
            "y": 14,
            "facing": 1
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 37,
            "name": "猛虎",
            "level": 15,
            "x": 9,
            "y": 14,
            "facing": 3,
            "skills": [
                "tiger_fang",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 260,
                "chakra": 0,
                "attack": 39,
                "defense": 24,
                "agility": 29,
                "move": 5,
                "seal": 0
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 18,
    "enterHubAfter": true
},
  18: {
    "id": 18,
    "mapId": 18,
    "region": "konoha",
    "chapterTitle": "木叶委托 · 猛兽之森",
    "title": "猛兽之森",
    "mapImage": "./assets/art/map-18.webp",
    bgm: STAGE_SOUNDTRACK[18].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "林中有两只猛虎。利用地形隔开它们，避免被两头猛虎同时夹击。",
            "highlight": "两只猛虎",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 125,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 125 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {
            "37": 175
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 8,
            "y": 4,
            "rewards": [
                "pill"
            ]
        },
        {
            "slot": 1,
            "x": 7,
            "y": 10,
            "rewards": [
                "lead_stone"
            ]
        }
    ],
    "fixedSupplies": [
        "fuma_shuriken",
        "smoke",
        "paper_tag",
        "flour",
        "alu_can"
    ],
    "playerSpawns": [
        {
            "x": 3,
            "y": 16,
            "facing": 0
        },
        {
            "x": 7,
            "y": 16,
            "facing": 0
        },
        {
            "x": 11,
            "y": 16,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 37,
            "name": "猛虎",
            "level": 15,
            "x": 4,
            "y": 5,
            "facing": 2,
            "skills": [
                "tiger_fang",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 260,
                "chakra": 0,
                "attack": 39,
                "defense": 24,
                "agility": 29,
                "move": 5,
                "seal": 0
            }
        },
        {
            "slot": 4,
            "actorId": 37,
            "name": "猛虎",
            "level": 15,
            "x": 10,
            "y": 5,
            "facing": 2,
            "skills": [
                "tiger_fang",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 260,
                "chakra": 0,
                "attack": 39,
                "defense": 24,
                "agility": 29,
                "move": 5,
                "seal": 0
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 1,
    "enterHubAfter": true
},
  1: {
    "id": 1,
    "mapId": 1,
    "region": "wave",
    "chapterTitle": "波之国 · 鬼兄弟的伏击",
    "title": "鬼兄弟的伏击",
    "mapImage": "./assets/art/map-1.webp",
    bgm: STAGE_SOUNDTRACK[1].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "注意保护关键援护角色，其阵亡将直接导致任务失败！",
            "highlight": "保护",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "坚守 15 回合或击败全部敌方单位",
        "败北条件：我方全灭 或 达兹纳 阵亡"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {
            "25": 200,
            "26": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 7,
            "y": 7,
            "rewards": [
                "steel_stone"
            ]
        }
    ],
    "fixedSupplies": [
        "shuriken",
        "mini_scroll",
        "poison_herb",
        "忍识卡・业头",
        "忍识卡・冥头"
    ],
    "playerSpawns": [
        {
            "x": 10,
            "y": 9,
            "facing": 3
        },
        {
            "x": 10,
            "y": 6,
            "facing": 3
        },
        {
            "x": 4,
            "y": 6,
            "facing": 1
        }
    ],
    "enemies": [
        {
            "slot": 4,
            "actorId": 25,
            "name": "业头",
            "level": 20,
            "x": 11,
            "y": 4,
            "facing": 2,
            "skills": [
                "demon_chain",
                "blink",
                "substitute",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 335,
                "chakra": 4,
                "attack": 31,
                "defense": 29,
                "agility": 29,
                "move": 3,
                "seal": 12
            }
        },
        {
            "slot": 5,
            "actorId": 26,
            "name": "冥头",
            "level": 20,
            "x": 11,
            "y": 10,
            "facing": 0,
            "skills": [
                "demon_chain",
                "blink",
                "substitute",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 335,
                "chakra": 4,
                "attack": 31,
                "defense": 29,
                "agility": 29,
                "move": 3,
                "seal": 12
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 2,
    "enterHubAfter": true,
    "guests": [
        {
            "slot": 3,
            "actorId": 31,
            "name": "达兹纳",
            "level": 10,
            "x": 6,
            "y": 7,
            "facing": 1,
            "params": {
                "hp": 185,
                "chakra": 0,
                "attack": 9,
                "defense": 15,
                "agility": 15,
                "move": 1,
                "seal": 0
            }
        }
    ],
    "protectActorId": 31,
    "surviveTurns": 15
},
  2: {
    "id": 2,
    "mapId": 2,
    "region": "wave",
    "chapterTitle": "波之国 · 卡多的手下",
    "title": "卡多的手下",
    "mapImage": "./assets/art/map-2.webp",
    bgm: STAGE_SOUNDTRACK[2].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "卡多的部下封住了前路。让第七班相互照应，在他们包抄前逐个击破。",
            "highlight": "卡多的部下",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 8,
        "bonusExp": 50,
        "tipText": "回合奖励：在 8 回合内过关，额外获得 50 经验！"
    },
    "scoreRule": {
        "clearExp": 100,
        "enemyScores": {
            "32": 125
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 4,
            "y": 14,
            "rewards": [
                "iron_wing"
            ]
        }
    ],
    "fixedSupplies": [
        "忍识卡・达兹纳"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 7,
            "facing": 0
        },
        {
            "x": 2,
            "y": 10,
            "facing": 2
        },
        {
            "x": 6,
            "y": 10,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 4,
            "y": 5,
            "facing": 2,
            "skills": [
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 4,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 3,
            "y": 13,
            "facing": 0,
            "skills": [
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 5,
            "y": 13,
            "facing": 0,
            "skills": [
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 3,
    "enterHubAfter": true
},
  3: {
    "id": 3,
    "mapId": 3,
    "region": "wave",
    "chapterTitle": "波之国 · 水牢中的卡卡西",
    "title": "水牢中的卡卡西",
    "mapImage": "./assets/art/map-3.webp",
    bgm: STAGE_SOUNDTRACK[3].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "注意保护关键援护角色，其阵亡将直接导致任务失败！",
            "highlight": "保护",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "识别并击败真正的目标敌人",
        "败北条件：我方全灭 或 达兹纳 阵亡"
    ],
    "turnBonus": {
        "cutoff": 5,
        "bonusExp": 100,
        "tipText": "回合奖励：在 5 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {
            "20": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 7,
            "y": 6,
            "rewards": [
                "silvervine"
            ]
        }
    ],
    "fixedSupplies": [
        "dart",
        "smoke",
        "paper_tag",
        "steel_stone"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 8,
            "facing": 0
        },
        {
            "x": 1,
            "y": 11,
            "facing": 0
        },
        {
            "x": 7,
            "y": 11,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 4,
            "actorId": 20,
            "name": "桃地再不斩",
            "level": 20,
            "x": 4,
            "y": 4,
            "facing": 3,
            "skills": [
                "water_clone",
                "water_walk",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 355,
                "chakra": 4,
                "attack": 36,
                "defense": 29,
                "agility": 31,
                "move": 4,
                "seal": 9
            },
            "isTarget": true,
            "isBoss": true,
            "id": "zabuza-water-prison",
            "fixed": true,
            "aiType": "water_prison_caster"
        },
        {
            "slot": 5,
            "actorId": 20,
            "name": "桃地再不斩",
            "level": 20,
            "x": 4,
            "y": 13,
            "facing": 2,
            "skills": [
                "water_walk",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 355,
                "chakra": 4,
                "attack": 36,
                "defense": 29,
                "agility": 31,
                "move": 4,
                "seal": 9
            },
            "isClone": true,
            "cloneKind": "shadow",
            "ownerId": "zabuza-water-prison"
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 5,
    "enterHubAfter": true,
    "guests": [
        {
            "slot": 3,
            "actorId": 31,
            "name": "达兹纳",
            "level": 10,
            "x": 4,
            "y": 16,
            "facing": 0,
            "params": {
                "hp": 185,
                "chakra": 0,
                "attack": 9,
                "defense": 15,
                "agility": 15,
                "move": 1,
                "seal": 0
            }
        },
        {
            "slot": 6,
            "actorId": 42,
                "fixed": true,
            "name": "被困的卡卡西",
            "level": 1,
            "x": 3,
            "y": 4,
            "facing": 2,
            "params": {
                "hp": 70,
                "chakra": 5,
                "attack": 14,
                "defense": 8,
                "agility": 12,
                "move": 3,
                "seal": 6
            }
        }
    ],
    "protectActorId": 31
},
  5: {
    "id": 5,
    "mapId": 5,
    "region": "wave",
    "chapterTitle": "波之国 · 守住达兹纳家",
    "title": "守住达兹纳家",
    "mapImage": "./assets/art/map-5.webp",
    bgm: STAGE_SOUNDTRACK[5].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "草鞋和草履来袭。避开两格直线内的居合斩，从侧翼反击，守住达兹纳家。",
            "highlight": "居合斩",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 8,
        "bonusExp": 100,
        "tipText": "回合奖励：在 8 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {
            "27": 200,
            "28": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 5,
            "y": 14,
            "rewards": [
                "steel_stone"
            ]
        }
    ],
    "fixedSupplies": [
        "shuriken",
        "alu_can",
        "忍识卡・草鞋",
        "忍识卡・草履",
        "忍识卡・伊那利",
        "忍识卡・津美"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 12,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 1,
            "actorId": 27,
            "name": "草鞋",
            "level": 15,
            "x": 5,
            "y": 6,
            "facing": 2,
            "skills": [
                "iaido",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 260,
                "chakra": 0,
                "attack": 27,
                "defense": 24,
                "agility": 26,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 2,
            "actorId": 28,
            "name": "草履",
            "level": 15,
            "x": 3,
            "y": 6,
            "facing": 2,
            "skills": [
                "iaido",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 260,
                "chakra": 0,
                "attack": 26,
                "defense": 24,
                "agility": 26,
                "move": 3,
                "seal": 0
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 6,
    "enterHubAfter": true,
    "soloActorId": 1
},
  6: {
    "id": 6,
    "mapId": 6,
    "region": "wave",
    "chapterTitle": "波之国 · 桥上的伏击",
    "title": "桥上的伏击",
    "mapImage": "./assets/art/map-6.webp",
    bgm: STAGE_SOUNDTRACK[6].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "卡多雇来的打手在桥上伏击。守住通路，坚守 20 回合或击退所有伏兵。",
            "highlight": "坚守 20 回合",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "坚守 20 回合或击败全部敌方单位",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {
            "32": 125
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 7,
            "rewards": [
                "iron_wing"
            ]
        }
    ],
    "fixedSupplies": [
        "mini_scroll",
        "paper_tag",
        "pill",
        "忍识卡・卡多"
    ],
    "playerSpawns": [
        {
            "x": 11,
            "y": 5,
            "facing": 3
        },
        {
            "x": 11,
            "y": 10,
            "facing": 3
        }
    ],
    "enemies": [
        {
            "slot": 2,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 6,
            "y": 6,
            "facing": 1,
            "skills": [
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 3,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 4,
            "y": 5,
            "facing": 1,
            "skills": [
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 4,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 4,
            "y": 10,
            "facing": 1,
            "skills": [
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 2,
            "y": 5,
            "facing": 1,
            "skills": [
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 6,
            "actorId": 32,
            "name": "卡多的部下",
            "level": 10,
            "x": 2,
            "y": 10,
            "facing": 1,
            "skills": [
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "shuriken",
                "shuriken",
                "dart",
                "dart",
                "smoke"
            ],
            "params": {
                "hp": 185,
                "chakra": 4,
                "attack": 19,
                "defense": 19,
                "agility": 19,
                "move": 3,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 7,
    "enterHubAfter": true,
    "playerUnits": [
        {
            "actorId": 2,
            "level": 21,
            "x": 11,
            "y": 5,
            "facing": 3,
            "params": {
                "hp": 356,
                "chakra": 5,
                "attack": 32,
                "defense": 28,
                "agility": 32,
                "move": 3,
                "seal": 12
            },
            "skills": [
                "combo",
                "substitute",
                "blink"
            ],
            "gear": []
        },
        {
            "actorId": 3,
            "level": 21,
            "x": 11,
            "y": 10,
            "facing": 3,
            "params": {
                "hp": 350,
                "chakra": 4,
                "attack": 27,
                "defense": 27,
                "agility": 30,
                "move": 3,
                "seal": 6
            },
            "skills": [
                "combo",
                "substitute",
                "blink"
            ],
            "gear": []
        }
    ],
    "surviveTurns": 20
},
  7: {
    "id": 7,
    "mapId": 7,
    "region": "wave",
    "chapterTitle": "波之国 · 魔镜冰晶",
    "title": "魔镜冰晶",
    "mapImage": "./assets/art/map-7.webp",
    bgm: STAGE_SOUNDTRACK[7].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "白会在冰镜间瞬身游走。留意他转移后的位置，合围时避免把队伍拉开。",
            "highlight": "在冰镜间瞬身",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 7,
        "bonusExp": 100,
        "tipText": "回合奖励：在 7 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 250,
        "enemyScores": {
            "21": 250
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 7,
            "y": 11,
            "rewards": [
                "steel_stone"
            ]
        }
    ],
    "fixedSupplies": [
        "忍识卡・白"
    ],
    "playerSpawns": [
        {
            "x": 10,
            "y": 8,
            "facing": 3
        },
        {
            "x": 4,
            "y": 8,
            "facing": 1
        }
    ],
    "enemies": [
        {
            "slot": 2,
            "actorId": 21,
            "name": "白",
            "level": 25,
            "x": 7,
            "y": 5,
            "facing": 2,
            "skills": [
                "haku_mirrors",
                "haku_water",
                "haku_senbon",
                "combo",
                "blink",
                "dispel",
                "substitute"
            ],
            "gear": [
                "dart",
                "strong_pill"
            ],
            "params": {
                "hp": 410,
                "chakra": 8,
                "attack": 32,
                "defense": 31,
                "agility": 47,
                "move": 5,
                "seal": 6
            },
            "isBoss": true,
            "aiType": "haku_skirmisher"
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 8,
    "enterHubAfter": true,
    "playerUnits": [
        {
            "actorId": 1,
            "level": 23,
            "x": 10,
            "y": 8,
            "facing": 3,
            "params": {
                "hp": 399,
                "chakra": 5,
                "attack": 36,
                "defense": 35,
                "agility": 30,
                "move": 3,
                "seal": 15
            },
            "skills": [
                "combo",
                "substitute",
                "blink"
            ],
            "gear": []
        },
        {
            "actorId": 2,
            "level": 23,
            "x": 4,
            "y": 8,
            "facing": 1,
            "params": {
                "hp": 385,
                "chakra": 5,
                "attack": 34,
                "defense": 30,
                "agility": 34,
                "move": 3,
                "seal": 12
            },
            "skills": [
                "combo",
                "substitute",
                "blink"
            ],
            "gear": []
        }
    ]
},
  8: {
    "id": 8,
    "mapId": 8,
    "region": "wave",
    "chapterTitle": "波之国 · 再战再不斩",
    "title": "再战再不斩",
    "mapImage": "./assets/art/map-8.webp",
    bgm: STAGE_SOUNDTRACK[8].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "再不斩借雾隐遮住身形。让卡卡西迎战再不斩，认准真身后再集中出手。",
            "highlight": "认准真身",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "识别并击败真正的目标敌人",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 7,
        "bonusExp": 100,
        "tipText": "回合奖励：在 7 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 250,
        "enemyScores": {
            "20": 250
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 10,
            "y": 12,
            "rewards": [
                "alu_can"
            ]
        }
    ],
    "fixedSupplies": [
        "忍识卡・桃地再不斩"
    ],
    "playerSpawns": [
        {
            "x": 9,
            "y": 8,
            "facing": 3
        }
    ],
    "enemies": [
        {
            "slot": 1,
            "actorId": 20,
            "name": "桃地再不斩",
            "level": 25,
            "x": 4,
            "y": 8,
            "facing": 1,
            "skills": [
                "zabuza_cleaver",
                "zabuza_dragon",
                "water_clone",
                "dispel",
                "substitute",
                "combo",
                "zabuza_waterfall"
            ],
            "gear": [
                "pill"
            ],
            "params": {
                "hp": 428,
                "chakra": 7,
                "attack": 41,
                "defense": 34,
                "agility": 36,
                "move": 5,
                "seal": 9
            },
            "isTarget": true,
            "isBoss": true,
            "aiType": "zabuza_rematch"
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 107,
    "enterHubAfter": false,
    "playerUnits": [
        {
            "actorId": 7,
            "level": 25,
            "x": 9,
            "y": 8,
            "facing": 3,
            "params": {
                "hp": 430,
                "chakra": 5,
                "attack": 38,
                "defense": 32,
                "agility": 36,
                "move": 3,
                "seal": 6
            },
            "skills": [
                "combo",
                "chidori",
                "kancho",
                "shadow_clone",
                "substitute",
                "blink",
                "dispel"
            ],
            "gear": [
                "alu_shuriken",
                "feather_dart",
                "smoke",
                "paper_tag",
                "strong_pill"
            ]
        }
    ]
},
  107: {
    "id": 107,
    "mapId": 7,
    "region": "wave",
    "chapterTitle": "波之国 · 九尾的查克拉",
    "title": "九尾的查克拉",
    "mapImage": "./assets/art/map-7.webp",
    bgm: STAGE_SOUNDTRACK[107].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "佐助倒下后，鸣人体内的九尾查克拉涌现。利用觉醒的力量突破白的冰镜，结束这场战斗。",
            "highlight": "九尾查克拉",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 7,
        "bonusExp": 100,
        "tipText": "回合奖励：在 7 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {
            "21": 250
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 7,
            "y": 11,
            "rewards": [
                "steel_stone"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 10,
            "y": 8,
            "facing": 3
        }
    ],
    "enemies": [
        {
            "slot": 1,
            "actorId": 21,
            "name": "白",
            "level": 17,
            "x": 4,
            "y": 8,
            "facing": 1,
            "skills": [
                "combo"
            ],
            "gear": [
                "dart",
                "strong_pill"
            ],
            "params": {
                "hp": 290,
                "chakra": 7,
                "attack": 24,
                "defense": 23,
                "agility": 29,
                "move": 5,
                "seal": 6
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 21,
    "enterHubAfter": true,
    "soloActorId": 1
},
  21: {
    "id": 21,
    "mapId": 21,
    "region": "konoha",
    "chapterTitle": "返回木叶 · 仓库一",
    "title": "仓库一",
    "mapImage": "./assets/art/map-21.webp",
    bgm: STAGE_SOUNDTRACK[21].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "暗号是「子・丑・寅」的「丑」。在三个宝箱中选出对应的暗号箱，空箱不会开门。",
            "highlight": "「子・丑・寅」的「丑」",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "到达并开启目标宝箱即可过关",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 1,
        "bonusExp": 50,
        "tipText": "回合奖励：在 1 回合内过关，额外获得 50 经验！"
    },
    "scoreRule": {
        "clearExp": 50,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 2,
            "y": 7,
            "rewards": []
        },
        {
            "slot": 1,
            "x": 4,
            "y": 7,
            "isGoalChest": true,
            "rewards": []
        },
        {
            "slot": 2,
            "x": 6,
            "y": 7,
            "rewards": []
        }
    ],
    "fixedSupplies": [
        "flour",
        "alu_can"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 12,
            "facing": 0
        },
        {
            "x": 2,
            "y": 12,
            "facing": 0
        },
        {
            "x": 6,
            "y": 12,
            "facing": 0
        }
    ],
    "enemies": [],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 22,
    "enterHubAfter": true,
    "goal": "chest"
},
  22: {
    "id": 22,
    "mapId": 22,
    "region": "konoha",
    "chapterTitle": "返回木叶 · 仓库二",
    "title": "仓库二",
    "mapImage": "./assets/art/map-22.webp",
    bgm: STAGE_SOUNDTRACK[22].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "记住「追往太阳的右手无名指」。避开人偶的投掷，先找傀儡停止开关，再按暗号开箱。",
            "highlight": "傀儡停止开关",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "到达并开启目标宝箱即可过关",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 5,
        "bonusExp": 100,
        "tipText": "回合奖励：在 5 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 250,
        "enemyScores": {
            "35": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 6,
            "rewards": []
        },
        {
            "slot": 1,
            "x": 3,
            "y": 4,
            "rewards": []
        },
        {
            "slot": 2,
            "x": 6,
            "y": 4,
            "rewards": []
        },
        {
            "slot": 3,
            "x": 9,
            "y": 4,
            "isGoalChest": true,
            "rewards": []
        },
        {
            "slot": 4,
            "x": 11,
            "y": 7,
            "rewards": [],
            "isPuppetSwitch": true
        }
    ],
    "fixedSupplies": [
        "smoke",
        "gunpowder",
        "silvervine"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 16,
            "facing": 0
        },
        {
            "x": 6,
            "y": 16,
            "facing": 0
        },
        {
            "x": 8,
            "y": 16,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 22,
            "x": 2,
            "y": 9,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 365,
                "chakra": 4,
                "attack": 31,
                "defense": 31,
                "agility": 31,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 4,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 22,
            "x": 6,
            "y": 8,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 365,
                "chakra": 4,
                "attack": 31,
                "defense": 31,
                "agility": 31,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 22,
            "x": 10,
            "y": 9,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 365,
                "chakra": 4,
                "attack": 31,
                "defense": 31,
                "agility": 31,
                "move": 3,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 23,
    "enterHubAfter": true,
    "goal": "chest"
},
  23: {
    "id": 23,
    "mapId": 23,
    "region": "konoha",
    "chapterTitle": "返回木叶 · 仓库三",
    "title": "仓库三",
    "mapImage": "./assets/art/map-23.webp",
    bgm: STAGE_SOUNDTRACK[23].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "暗号是「找到深处」。留意深处的目标宝箱与沿途空箱，发现傀儡停止开关就先让人偶停机。",
            "highlight": "「找到深处」",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "到达并开启目标宝箱即可过关",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 4,
        "bonusExp": 150,
        "tipText": "回合奖励：在 4 回合内过关，额外获得 150 经验！"
    },
    "scoreRule": {
        "clearExp": 250,
        "enemyScores": {
            "35": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 5,
            "rewards": []
        },
        {
            "slot": 1,
            "x": 3,
            "y": 9,
            "rewards": [],
            "isPuppetSwitch": true
        },
        {
            "slot": 2,
            "x": 6,
            "y": 5,
            "rewards": []
        },
        {
            "slot": 3,
            "x": 12,
            "y": 9,
            "rewards": []
        },
        {
            "slot": 4,
            "x": 13,
            "y": 4,
            "isGoalChest": true,
            "rewards": []
        }
    ],
    "fixedSupplies": [
        "flour",
        "horse_essence",
        "steel_stone"
    ],
    "playerSpawns": [
        {
            "x": 7,
            "y": 13,
            "facing": 0
        },
        {
            "x": 5,
            "y": 13,
            "facing": 0
        },
        {
            "x": 9,
            "y": 13,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 23,
            "x": 2,
            "y": 5,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 380,
                "chakra": 4,
                "attack": 32,
                "defense": 32,
                "agility": 32,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 4,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 23,
            "x": 4,
            "y": 9,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 380,
                "chakra": 4,
                "attack": 32,
                "defense": 32,
                "agility": 32,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 23,
            "x": 7,
            "y": 7,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 380,
                "chakra": 4,
                "attack": 32,
                "defense": 32,
                "agility": 32,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 6,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 23,
            "x": 9,
            "y": 9,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 380,
                "chakra": 4,
                "attack": 32,
                "defense": 32,
                "agility": 32,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 7,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 23,
            "x": 12,
            "y": 5,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 380,
                "chakra": 4,
                "attack": 32,
                "defense": 32,
                "agility": 32,
                "move": 3,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 12,
    "enterHubAfter": true,
    "goal": "chest"
},
  12: {
    "id": 12,
    "mapId": 12,
    "region": "konoha",
    "chapterTitle": "返回木叶 · 兽之町的猛虎",
    "title": "兽之町的猛虎",
    "mapImage": "./assets/art/map-12.webp",
    bgm: STAGE_SOUNDTRACK[12].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "在兽之町迎战猛虎。本关只能使用体术，贴近后再出手，提防猛虎从侧面扑来。",
            "highlight": "只能使用体术",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 125,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 125 经验！"
    },
    "scoreRule": {
        "clearExp": 275,
        "enemyScores": {
            "37": 175
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 2,
            "y": 15,
            "rewards": [
                "alu_can"
            ]
        },
        {
            "slot": 1,
            "x": 9,
            "y": 28,
            "rewards": [
                "cedar_pollen"
            ]
        }
    ],
    "fixedSupplies": [
        "paper_tag",
        "honey",
        "horse_essence",
        "lead_stone"
    ],
    "playerSpawns": [
        {
            "x": 6,
            "y": 4,
            "facing": 3
        },
        {
            "x": 8,
            "y": 4,
            "facing": 3
        },
        {
            "x": 8,
            "y": 8,
            "facing": 3
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 37,
            "name": "猛虎",
            "level": 22,
            "x": 2,
            "y": 19,
            "facing": 1,
            "skills": [
                "tiger_fang",
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 365,
                "chakra": 0,
                "attack": 46,
                "defense": 31,
                "agility": 36,
                "move": 5,
                "seal": 0
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 10,
    "enterHubAfter": true,
    "physicalOnly": true
},
  10: {
    "id": 10,
    "mapId": 10,
    "region": "konoha",
    "chapterTitle": "返回木叶 · 真假鸣人",
    "title": "真假鸣人",
    "mapImage": "./assets/art/map-10.webp",
    bgm: STAGE_SOUNDTRACK[10].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "冒牌鸣人骗过了牙。找出假鸣人并击败他，别让牙拖住全队。",
            "highlight": "找出假鸣人",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "识别并击败真正的目标敌人",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 8,
        "bonusExp": 125,
        "tipText": "回合奖励：在 8 回合内过关，额外获得 125 经验！"
    },
    "scoreRule": {
        "clearExp": 275,
        "enemyScores": {
            "1": 200,
            "8": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 17,
            "rewards": [
                "shuriken"
            ]
        },
        {
            "slot": 1,
            "x": 14,
            "y": 3,
            "rewards": [
                "poison_herb"
            ]
        }
    ],
    "fixedSupplies": [
        "dart",
        "lead_stone",
        "alu_can"
    ],
    "playerSpawns": [
        {
            "x": 4,
            "y": 4,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 1,
            "actorId": 8,
            "name": "犬冢牙",
            "level": 20,
            "x": 1,
            "y": 4,
            "facing": 1,
            "skills": [
                "four_legs",
                "fang_over_fang",
                "dispel",
                "combo"
            ],
            "gear": [
                "alu_shuriken",
                "alu_shuriken",
                "double_dart",
                "double_dart",
                "double_dart"
            ],
            "params": {
                "hp": 341,
                "chakra": 7,
                "attack": 29,
                "defense": 29,
                "agility": 32,
                "move": 4,
                "seal": 13
            }
        },
        {
            "slot": 2,
            "actorId": 1,
            "name": "假鸣人",
            "level": 20,
            "x": 7,
            "y": 12,
            "facing": 1,
            "skills": [
                "shadow_clone",
                "blink",
                "dispel",
                "combo"
            ],
            "gear": [
                "shuriken",
                "double_dart",
                "smoke",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 355,
                "chakra": 7,
                "attack": 33,
                "defense": 32,
                "agility": 37,
                "move": 4,
                "seal": 15
            },
            "isTarget": true,
            "isBoss": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 11,
    "enterHubAfter": true,
    "soloActorId": 1
},
  11: {
    "id": 11,
    "mapId": 11,
    "region": "konoha",
    "chapterTitle": "返回木叶 · 小镇后街",
    "title": "小镇后街",
    "mapImage": "./assets/art/map-11.webp",
    bgm: STAGE_SOUNDTRACK[11].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "不明忍者带着傀儡藏在镇上后街。绕开拦路的人偶，击败藏在后方的不明忍者。",
            "highlight": "击败藏在后方的不明忍者",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "识别并击败真正的目标敌人",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 125,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 125 经验！"
    },
    "scoreRule": {
        "clearExp": 275,
        "enemyScores": {
            "34": 200,
            "35": 200
        }
    },
    "chests": [
        {
            "slot": 0,
            "x": 7,
            "y": 16,
            "rewards": [
                "alu_can"
            ]
        },
        {
            "slot": 1,
            "x": 5,
            "y": 26,
            "rewards": [
                "sweet_perfume"
            ]
        }
    ],
    "fixedSupplies": [
        "pill",
        "poison_herb",
        "steel_stone",
        "忍识卡・犬冢牙",
        "忍识卡・夕日红"
    ],
    "playerSpawns": [
        {
            "x": 6,
            "y": 4,
            "facing": 2
        },
        {
            "x": 8,
            "y": 4,
            "facing": 2
        },
        {
            "x": 10,
            "y": 4,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 34,
            "name": "不明忍者",
            "level": 22,
            "x": 7,
            "y": 14,
            "facing": 0,
            "skills": [
                "blink",
                "dispel",
                "substitute",
                "shadow_clone",
                "combo"
            ],
            "gear": [
                "shuriken",
                "double_dart",
                "double_dart",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 365,
                "chakra": 6,
                "attack": 31,
                "defense": 31,
                "agility": 41,
                "move": 4,
                "seal": 10
            },
            "isTarget": true,
            "isBoss": true
        },
        {
            "slot": 4,
            "actorId": 35,
            "name": "傀儡人偶",
            "level": 22,
            "x": 9,
            "y": 14,
            "facing": 0,
            "skills": [
                "blink",
                "dispel",
                "substitute",
                "shadow_clone",
                "combo"
            ],
            "gear": [
                "shuriken",
                "double_dart",
                "double_dart",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 365,
                "chakra": 6,
                "attack": 31,
                "defense": 31,
                "agility": 41,
                "move": 4,
                "seal": 10
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 31,
    "enterHubAfter": true
},
  31: {
    "id": 31,
    "mapId": 31,
    "region": "forest",
    "chapterTitle": "中忍考试 · 佐助对小李",
    "title": "佐助对小李",
    "mapImage": "./assets/art/map-31.webp",
    bgm: STAGE_SOUNDTRACK[31].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "佐助独自迎战小李。提防近身表莲华，坚守 10 回合或在此之前击败对手。",
            "highlight": "坚守 10 回合",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "坚守 10 回合或击败全部敌方单位",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 2,
            "y": 4,
            "rewards": [
                "steel_stone"
            ]
        },
        {
            "slot": 1,
            "x": 8,
            "y": 4,
            "rewards": [
                "gunpowder"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 5,
            "y": 14,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 1,
            "actorId": 12,
            "name": "李洛克",
            "level": 25,
            "encounterSkills": ["front_lotus", "eight_gates"],
            "x": 5,
            "y": 5,
            "facing": 2,
            "skills": [
                "front_lotus",
                "leaf_hurricane",
                "leaf_whirlwind",
                "combo"
            ],
            "gear": [
                "pill"
            ],
            "params": {
                "hp": 510,
                "chakra": 0,
                "attack": 37,
                "defense": 36,
                "agility": 47,
                "move": 5,
                "seal": 0
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [
        {
            "speaker": "佐助",
            "text": "那套体术的动作，我记住了。"
        },
        {
            "speaker": "伊比喜",
            "text": "现在开始中忍考试第一场，答对十六题就能进入下一场。"
        }
    ],
    "nextStageId": 24,
    "enterHubAfter": true,
    "soloActorId": 2,
    "surviveTurns": 10
},
  24: {
    "id": 24,
    "mapId": 24,
    "region": "forest",
    "chapterTitle": "中忍考试 · 死亡森林入口",
    "title": "死亡森林入口",
    "mapImage": "./assets/art/map-24.webp",
    bgm: STAGE_SOUNDTRACK[24].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "红豆宣布第二场考试开始。先击退入口附近的巨型蜈蚣，利用林地绕开包抄。",
            "highlight": "巨型蜈蚣",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 8,
            "y": 9,
            "rewards": [
                "curse_water"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 1,
            "y": 8,
            "facing": 1
        },
        {
            "x": 1,
            "y": 11,
            "facing": 1
        },
        {
            "x": 1,
            "y": 5,
            "facing": 1
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 38,
            "name": "巨型蜈蚣",
            "level": 24,
            "x": 7,
            "y": 4,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 395,
                "chakra": 0,
                "attack": 33,
                "defense": 33,
                "agility": 33,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 4,
            "actorId": 38,
            "name": "巨型蜈蚣",
            "level": 24,
            "x": 10,
            "y": 5,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 395,
                "chakra": 0,
                "attack": 33,
                "defense": 33,
                "agility": 33,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 5,
            "actorId": 38,
            "name": "巨型蜈蚣",
            "level": 24,
            "x": 10,
            "y": 11,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 395,
                "chakra": 0,
                "attack": 33,
                "defense": 33,
                "agility": 33,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 6,
            "actorId": 38,
            "name": "巨型蜈蚣",
            "level": 24,
            "x": 7,
            "y": 12,
            "facing": 3,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 395,
                "chakra": 0,
                "attack": 33,
                "defense": 33,
                "agility": 33,
                "move": 3,
                "seal": 0
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 25,
    "enterHubAfter": true
},
  25: {
    "id": 25,
    "mapId": 25,
    "region": "forest",
    "chapterTitle": "中忍考试 · 死亡森林 · 第十班",
    "title": "死亡森林 · 第十班",
    "mapImage": "./assets/art/map-25.webp",
    bgm: STAGE_SOUNDTRACK[25].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "第十班在林间拦路。与队友错开站位，留意鹿丸的拟影术和井野的心转身术。",
            "highlight": "拟影术和井野的心转身术",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 8,
            "rewards": [
                "flour"
            ]
        },
        {
            "slot": 1,
            "x": 1,
            "y": 11,
            "rewards": [
                "beef_essence"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 7,
            "y": 16,
            "facing": 0
        },
        {
            "x": 5,
            "y": 15,
            "facing": 0
        },
        {
            "x": 9,
            "y": 15,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 4,
            "name": "山中井野",
            "level": 25,
            "x": 3,
            "y": 5,
            "facing": 2,
            "skills": [
                "mind_transfer",
                "blink",
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "smoke"
            ],
            "params": {
                "hp": 410,
                "chakra": 4,
                "attack": 32,
                "defense": 31,
                "agility": 36,
                "move": 3,
                "seal": 8
            }
        },
        {
            "slot": 4,
            "actorId": 5,
            "name": "奈良鹿丸",
            "level": 25,
            "x": 5,
            "y": 4,
            "facing": 2,
            "skills": [
                "shadow_possession",
                "blink",
                "dispel",
                "combo"
            ],
            "gear": [
                "double_dart",
                "double_dart",
                "smoke"
            ],
            "params": {
                "hp": 410,
                "chakra": 4,
                "attack": 34,
                "defense": 34,
                "agility": 32,
                "move": 3,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 6,
            "name": "秋道丁次",
            "level": 25,
            "x": 7,
            "y": 5,
            "facing": 2,
            "skills": [
                "human_boulder",
                "expansion_jutsu",
                "eat_snack",
                "blink",
                "dispel",
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "double_dart",
                "smoke"
            ],
            "params": {
                "hp": 410,
                "chakra": 4,
                "attack": 36,
                "defense": 37,
                "agility": 34,
                "move": 2,
                "seal": 13
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 26,
    "enterHubAfter": true
},
  26: {
    "id": 26,
    "mapId": 26,
    "region": "forest",
    "chapterTitle": "中忍考试 · 死亡森林 · 第八班",
    "title": "死亡森林 · 第八班",
    "mapImage": "./assets/art/map-26.webp",
    bgm: STAGE_SOUNDTRACK[26].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "牙和雏田截住去路，志乃的寄坏虫会削减查克拉。保住施术所需的查克拉，再突破第八班。",
            "highlight": "寄坏虫会削减查克拉",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 5,
            "rewards": [
                "steel_stone"
            ]
        },
        {
            "slot": 1,
            "x": 9,
            "y": 7,
            "rewards": [
                "poison_herb"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 5,
            "y": 16,
            "facing": 0
        },
        {
            "x": 3,
            "y": 15,
            "facing": 0
        },
        {
            "x": 7,
            "y": 15,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 9,
            "name": "油女志乃",
            "level": 25,
            "x": 3,
            "y": 5,
            "facing": 2,
            "skills": [
                "parasitic_insects",
                "blink",
                "dispel",
                "combo"
            ],
            "gear": [
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 410,
                "chakra": 4,
                "attack": 34,
                "defense": 37,
                "agility": 32,
                "move": 3,
                "seal": 12
            }
        },
        {
            "slot": 4,
            "actorId": 8,
            "name": "犬冢牙",
            "level": 25,
            "x": 5,
            "y": 4,
            "facing": 2,
            "skills": [
                "four_legs",
                "fang_over_fang",
                "beast_clone",
                "dispel",
                "combo"
            ],
            "gear": [
                "double_dart",
                "double_dart",
                "smoke"
            ],
            "params": {
                "hp": 415,
                "chakra": 5,
                "attack": 34,
                "defense": 34,
                "agility": 37,
                "move": 3,
                "seal": 13
            }
        },
        {
            "slot": 5,
            "actorId": 10,
            "name": "日向雏田",
            "level": 25,
            "x": 7,
            "y": 5,
            "facing": 2,
            "skills": [
                "byakugan_strike",
                "blink",
                "dispel",
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "smoke"
            ],
            "params": {
                "hp": 410,
                "chakra": 4,
                "attack": 36,
                "defense": 32,
                "agility": 36,
                "move": 3,
                "seal": 12
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 27,
    "enterHubAfter": true
},
  27: {
    "id": 27,
    "mapId": 27,
    "region": "forest",
    "chapterTitle": "中忍考试 · 死亡森林 · 凯班",
    "title": "死亡森林 · 凯班",
    "mapImage": "./assets/art/map-27.webp",
    bgm: STAGE_SOUNDTRACK[27].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "凯班前来切磋。防备小李贴身突击、宁次用白眼封穴，以及天天的远程忍具。",
            "highlight": "白眼封穴",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 6,
            "rewards": [
                "iron_wing"
            ]
        },
        {
            "slot": 1,
            "x": 9,
            "y": 6,
            "rewards": [
                "sweet_perfume"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 5,
            "y": 17,
            "facing": 0
        },
        {
            "x": 3,
            "y": 16,
            "facing": 0
        },
        {
            "x": 7,
            "y": 16,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 12,
            "name": "李洛克",
            "level": 28,
            "encounterSkills": ["front_lotus", "eight_gates"],
            "x": 3,
            "y": 5,
            "facing": 2,
            "skills": [
                "front_lotus",
                "leaf_hurricane",
                "leaf_whirlwind",
                "combo"
            ],
            "gear": [
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 464,
                "chakra": 0,
                "attack": 40,
                "defense": 39,
                "agility": 40,
                "move": 3,
                "seal": 0
            }
        },
        {
            "slot": 4,
            "actorId": 11,
            "name": "日向宁次",
            "level": 28,
            "x": 5,
            "y": 4,
            "facing": 2,
            "skills": [
                "byakugan_strike",
                "blink",
                "dispel",
                "substitute",
                "shadow_clone",
                "combo"
            ],
            "gear": [
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 459,
                "chakra": 5,
                "attack": 40,
                "defense": 35,
                "agility": 39,
                "move": 2,
                "seal": 10
            }
        },
        {
            "slot": 5,
            "actorId": 13,
            "name": "天天",
            "level": 38,
            "x": 7,
            "y": 5,
            "facing": 2,
            "skills": [
                "tenten_shuriken",
                "tenten_kunai",
                "blink",
                "dispel",
                "shadow_clone",
                "combo"
            ],
            "gear": [
                "fuma_shuriken",
                "strong_feather_dart",
                "smoke",
                "smoke"
            ],
            "params": {
                "hp": 605,
                "chakra": 5,
                "attack": 47,
                "defense": 47,
                "agility": 50,
                "move": 3,
                "seal": 13
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 28,
    "enterHubAfter": true
},
  28: {
    "id": 28,
    "mapId": 28,
    "region": "forest",
    "chapterTitle": "中忍考试 · 大蛇丸现身",
    "title": "大蛇丸现身",
    "mapImage": "./assets/art/map-28.webp",
    bgm: STAGE_SOUNDTRACK[28].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "大蛇丸与巨蛇首尾都固守原地。避开他们重叠的攻击范围，集中火力击破巨蛇头部。",
            "highlight": "巨蛇头部",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "识别并击败真正的目标敌人",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 3,
            "y": 3,
            "rewards": [
                "steel_stone"
            ]
        },
        {
            "slot": 1,
            "x": 7,
            "y": 5,
            "rewards": [
                "cedar_pollen"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 4,
            "y": 18,
            "facing": 0
        },
        {
            "x": 2,
            "y": 18,
            "facing": 0
        },
        {
            "x": 6,
            "y": 18,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 29,
            "name": "大蛇丸",
            "level": 40,
            "x": 4,
            "y": 4,
            "facing": 2,
            "skills": [
                "paralysis_bind",
                "orochimaru_wind",
                "soft_body",
                "dispel",
                "combo"
            ],
            "gear": [
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 655,
                "chakra": 6,
                "attack": 54,
                "defense": 54,
                "agility": 54,
                "move": 5,
                "seal": 6
            },
            "fixed": true
        },
        {
            "slot": 4,
            "actorId": 39,
            "name": "巨蛇头部",
            "level": 30,
            "x": 5,
            "y": 5,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 535,
                "chakra": 0,
                "attack": 49,
                "defense": 39,
                "agility": 39,
                "move": 3,
                "seal": 0
            },
            "isTarget": true,
            "isBoss": true,
            "fixed": true
        },
        {
            "slot": 5,
            "actorId": 40,
            "name": "巨蛇尾部",
            "level": 28,
            "x": 3,
            "y": 8,
            "facing": 2,
            "skills": [
                "combo"
            ],
            "gear": [],
            "params": {
                "hp": 480,
                "chakra": 0,
                "attack": 42,
                "defense": 37,
                "agility": 37,
                "move": 3,
                "seal": 0
            },
            "fixed": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 29,
    "enterHubAfter": true
},
  29: {
    "id": 29,
    "mapId": 29,
    "region": "forest",
    "chapterTitle": "中忍考试 · 音忍来袭",
    "title": "音忍来袭",
    "mapImage": "./assets/art/map-29.webp",
    bgm: STAGE_SOUNDTRACK[29].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "音忍趁夜突袭。散开站位躲避音波，优先阻止正在蓄势的对手。",
            "highlight": "躲避音波",
            "color": "red"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 6,
            "y": 15,
            "rewards": [
                "toad_oil"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 4,
            "y": 11,
            "facing": 0
        },
        {
            "x": 4,
            "y": 15,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 2,
            "actorId": 17,
            "name": "萨克",
            "level": 28,
            "x": 2,
            "y": 4,
            "facing": 2,
            "skills": [
                "slicing_sound_wave",
                "extreme_sound_wave",
                "blink",
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "smoke"
            ],
            "params": {
                "hp": 455,
                "chakra": 5,
                "attack": 40,
                "defense": 34,
                "agility": 39,
                "move": 3,
                "seal": 13
            }
        },
        {
            "slot": 3,
            "actorId": 18,
            "name": "多斯",
            "level": 28,
            "x": 4,
            "y": 6,
            "facing": 2,
            "skills": [
                "melody_arm",
                "blink",
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "eight_shuriken",
                "eight_shuriken",
                "double_dart",
                "double_dart",
                "smoke"
            ],
            "params": {
                "hp": 455,
                "chakra": 5,
                "attack": 37,
                "defense": 37,
                "agility": 39,
                "move": 3,
                "seal": 13
            }
        },
        {
            "slot": 4,
            "actorId": 19,
            "name": "琴",
            "level": 28,
            "x": 6,
            "y": 4,
            "facing": 2,
            "skills": [
                "kin_senbon",
                "blink",
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "double_dart",
                "smoke"
            ],
            "params": {
                "hp": 455,
                "chakra": 5,
                "attack": 37,
                "defense": 37,
                "agility": 39,
                "move": 3,
                "seal": 13
            }
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [],
    "nextStageId": 30,
    "enterHubAfter": true,
    "playerUnits": [
        {
            "actorId": 12,
            "level": 30,
            "x": 4,
            "y": 11,
            "facing": 0,
            "params": {
                "hp": 493,
                "chakra": 0,
                "attack": 42,
                "defense": 41,
                "agility": 42,
                "move": 3,
                "seal": 0
            },
            "skills": [
                "front_lotus",
                "leaf_hurricane",
                "leaf_whirlwind",
                "combo",
                "substitute",
                "blink"
            ],
            "gear": []
        },
        {
            "actorId": 3,
            "level": 41,
            "x": 4,
            "y": 15,
            "facing": 0,
            "params": {
                "hp": 650,
                "chakra": 6,
                "attack": 47,
                "defense": 47,
                "agility": 50,
                "move": 3,
                "seal": 6
            },
            "skills": [
                "combo",
                "substitute",
                "blink"
            ],
            "gear": []
        }
    ]
},
  30: {
    "id": 30,
    "mapId": 30,
    "region": "forest",
    "chapterTitle": "中忍考试 · 争夺地之书",
    "title": "争夺地之书",
    "mapImage": "./assets/art/map-30.webp",
    bgm: STAGE_SOUNDTRACK[30].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "雨忍用隐蔽分身混淆视线。小樱可用「解」识破分身，击败三名真身后夺取地之书。",
            "highlight": "「解」识破分身",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "识别并击败真正的目标敌人",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 1,
            "y": 12,
            "rewards": [
                "iron_wing"
            ]
        },
        {
            "slot": 1,
            "x": 11,
            "y": 12,
            "rewards": [
                "curse_water"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 6,
            "y": 4,
            "facing": 2
        },
        {
            "x": 4,
            "y": 5,
            "facing": 2
        },
        {
            "x": 8,
            "y": 5,
            "facing": 2
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 22,
            "name": "胧",
            "level": 30,
            "x": 1,
            "y": 9,
            "facing": 1,
            "skills": [
                "substitute",
                "combo"
            ],
            "gear": [
                "feather_dart",
                "feather_dart",
                "feather_dart",
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 485,
                "chakra": 5,
                "attack": 37,
                "defense": 36,
                "agility": 41,
                "move": 3,
                "seal": 7
            },
            "isClone": true,
            "cloneKind": "shadow"
        },
        {
            "slot": 4,
            "actorId": 22,
            "name": "胧",
            "level": 30,
            "x": 2,
            "y": 12,
            "facing": 1,
            "skills": [
                "earth_fish",
                "mist_clone",
                "substitute",
                "combo"
            ],
            "gear": [
                "feather_dart",
                "feather_dart",
                "feather_dart",
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 485,
                "chakra": 5,
                "attack": 37,
                "defense": 36,
                "agility": 41,
                "move": 3,
                "seal": 7
            },
            "isTarget": true,
            "isBoss": true
        },
        {
            "slot": 5,
            "actorId": 23,
            "name": "梦火",
            "level": 30,
            "x": 5,
            "y": 15,
            "facing": 0,
            "skills": [
                "earth_fish",
                "mist_clone",
                "substitute",
                "combo"
            ],
            "gear": [
                "feather_dart",
                "feather_dart",
                "feather_dart",
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 450,
                "chakra": 5,
                "attack": 37,
                "defense": 36,
                "agility": 41,
                "move": 3,
                "seal": 7
            },
            "isTarget": true,
            "isBoss": true
        },
        {
            "slot": 6,
            "actorId": 23,
            "name": "梦火",
            "level": 30,
            "x": 7,
            "y": 15,
            "facing": 0,
            "skills": [
                "substitute",
                "combo"
            ],
            "gear": [
                "feather_dart",
                "feather_dart",
                "feather_dart",
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 450,
                "chakra": 5,
                "attack": 37,
                "defense": 36,
                "agility": 41,
                "move": 3,
                "seal": 7
            },
            "isClone": true,
            "cloneKind": "shadow"
        },
        {
            "slot": 7,
            "actorId": 24,
            "name": "篝",
            "level": 30,
            "x": 10,
            "y": 12,
            "facing": 3,
            "skills": [
                "earth_fish",
                "mist_clone",
                "substitute",
                "combo"
            ],
            "gear": [
                "feather_dart",
                "feather_dart",
                "feather_dart",
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 485,
                "chakra": 5,
                "attack": 37,
                "defense": 36,
                "agility": 41,
                "move": 3,
                "seal": 7
            },
            "isTarget": true,
            "isBoss": true
        },
        {
            "slot": 8,
            "actorId": 24,
            "name": "篝",
            "level": 30,
            "x": 11,
            "y": 9,
            "facing": 3,
            "skills": [
                "substitute",
                "combo"
            ],
            "gear": [
                "feather_dart",
                "feather_dart",
                "feather_dart",
                "paper_tag",
                "paper_tag"
            ],
            "params": {
                "hp": 485,
                "chakra": 5,
                "attack": 37,
                "defense": 36,
                "agility": 41,
                "move": 3,
                "seal": 7
            },
            "isClone": true,
            "cloneKind": "shadow"
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [
        {
            "speaker": "小樱",
            "text": "天之书和地之书都齐了，去高塔吧！"
        }
    ],
    "nextStageId": 46,
    "enterHubAfter": true
},
  ...examStageById,
  ...Object.fromEntries(invasionStages.map(stage => [stage.id,stage])),
  ...Object.fromEntries(continuationStages.map(stage => [stage.id,stage])),
  47: preliminaryDuel,
  46: {
    "id": 46,
    "mapId": 46,
    "region": "forest",
    "chapterTitle": "中忍考试 · 通往高塔 · 大蛇丸",
    "title": "通往高塔 · 大蛇丸",
    "mapImage": "./assets/art/map-46.webp",
    bgm: STAGE_SOUNDTRACK[46].fieldFile,
    "taskFlow": [],
    "briefingLines": [
        {
            "text": "大蛇丸在高塔前拦住第七班。他会用影分身扰乱战局、用兵粮丸恢复体力，看准时机集中攻击本体。",
            "highlight": "集中攻击本体",
            "color": "blue"
        }
    ],
    "victoryConditions": [
        "敌方全灭",
        "败北条件：我方全灭"
    ],
    "turnBonus": {
        "cutoff": 10,
        "bonusExp": 100,
        "tipText": "回合奖励：在 10 回合内过关，额外获得 100 经验！"
    },
    "scoreRule": {
        "clearExp": 200,
        "enemyScores": {}
    },
    "chests": [
        {
            "slot": 0,
            "x": 3,
            "y": 3,
            "rewards": [
                "steel_stone"
            ]
        },
        {
            "slot": 1,
            "x": 7,
            "y": 3,
            "rewards": [
                "clear_water"
            ]
        }
    ],
    "fixedSupplies": [],
    "playerSpawns": [
        {
            "x": 5,
            "y": 16,
            "facing": 0
        },
        {
            "x": 2,
            "y": 14,
            "facing": 0
        },
        {
            "x": 8,
            "y": 14,
            "facing": 0
        }
    ],
    "enemies": [
        {
            "slot": 3,
            "actorId": 29,
            "name": "大蛇丸",
            "level": 50,
            "x": 5,
            "y": 5,
            "facing": 2,
            "skills": [
                "paralysis_bind",
                "orochimaru_wind",
                "soft_body",
                "curse_seal",
                "shadow_clone",
                "blink",
                "dispel",
                "substitute",
                "combo"
            ],
            "gear": [
                "paper_tag",
                "paper_tag",
                "tower_field_pill"
            ],
            "params": {
                "hp": 560,
                "chakra": 6,
                "attack": 64,
                "defense": 37,
                "agility": 64,
                "move": 3,
                "seal": 6
            },
            "isBoss": true
        }
    ],
    "preBattleStory": [],
    "postBattleStory": [
        {
            "speaker": "鸣人",
            "text": "大家没事吧？走，高塔就在前面。"
        },
        {
            "speaker": "伊鲁卡",
            "text": "鸣人、佐助、小樱，恭喜你们到达高塔。"
        },
        {
            "speaker": "鸣人",
            "text": "伊鲁卡老师！你看，我们把两份卷轴都带来了！"
        }
    ],
    "nextStageId": 47,
    "enterHubAfter": true
},
};

for (const stage of Object.values(STAGES)) orientStageDeployment(stage);

// Keep both sets of rules off copied free/practice stages and out of save data.
for (const id of CAMPAIGN_SEQUENCE) {
  const stage = STAGES[id];
  if (!EXAM_STORY_STAGES.includes(id)) stage.standardMission = true;
  else if (stage.enemies.length) stage.lateMission = true;
}
