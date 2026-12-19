import { STAGE_SOUNDTRACK } from './soundtrackManifest.js';

// Match the walkable wood floor, stairs and walls of the existing indoor tiles.
export const preliminaryMap = {
  mapId: 47, width: 11, height: 15,
  terrainRows: Array.from({ length: 15 }, (_, y) => Array.from({ length: 11 }, (_, x) => {
    if (y < 3 || y >= 14 || x === 0 || x === 10) return 15;
    if (y < 6 && (x === 1 || x === 9)) return 15;
    return 0;
  })),
};

export const preliminaryDuel = {
  id: 47, mapId: 47, region: 'forest', arena: 'corridor', soloActorId: 2, softenLowDamage: true,
  title: '中忍考试预选第一战 · 佐助对赤胴铠',
  chapterTitle: '中忍考试预选第一战 · 佐助对赤胴铠',
  mapImage: './assets/art/map-47.webp', bgm: STAGE_SOUNDTRACK[47].fieldFile,
  taskFlow: [], chests: [], fixedSupplies: [],
  briefingLines: [
    { text: '中央塔内，佐助独自出场。为压住咒印，本战暂时封住写轮眼。', highlight: '暂时封住写轮眼', color: 'red' },
    { text: '吸取分两击。起手轻伤并吸走 1 点查克拉，下回合仍在标记内会受重击，再失去最多 3 点。', highlight: '吸取分两击', color: 'red' },
    { text: '蓝格直抓向侧面闪。直抓落空后，当心他贴身改用横扫；看到橙格就退开。', highlight: '看到橙格就退开', color: 'blue' },
    { text: '第二击抓牢后，移动挣脱会用去一次行动；留在原地会被持续吸取体力。', highlight: '移动挣脱', color: 'red' },
    { text: '抓空时体术必中。反击过一种抓法后，趁另一种抓法落空使出狮子连弹即可决胜。尚未学会时可用忍者组合拳收尾。', highlight: '狮子连弹', color: 'blue' },
  ],
  victoryConditions: ['胜利条件　击败赤胴铠', '败北条件　佐助倒下'],
  counterBonus: 80,
  turnBonus: { cutoff: 10, bonusExp: 100, tipText: '10 回合内获胜 +100 经验；破绽体术反击 +80 经验。两项可同时获得。' },
  scoreRule: { clearExp: 180, enemyScores: { 56: 80 } },
  playerSpawns: [{ x: 5, y: 9, facing: 0 }],
  enemies: [{ actorId: 56, slot: 1, level: 35, matchSoloLevel: true, params: {hp:560,attack:58,defense:40}, x: 5, y: 4, facing: 2, skills: ['combo'], aiType: 'yoroi' }],
  preBattleStory: [
    { speaker: '月光疾风', text: '通过第二场的人都到齐了。请看上方的对战名单。' },
    { speaker: '小樱', text: '第一场就是佐助？他从进塔起就一直捂着肩膀……' },
    { speaker: '佐助', text: '我自己上。写轮眼先收起来，不能让咒印趁机发作。' },
    { speaker: '月光疾风', text: '宇智波佐助、赤胴铠，请到场中央。开始！' },
  ],
  postBattleStory: [
    { speaker: '月光疾风', text: '赤胴铠已经无法继续。第一场，宇智波佐助胜。' },
    { speaker: '鸣人', expression: '笑', text: '佐助！刚才最后那一下我可看清了！喂，你听见没？' },
    { speaker: '卡卡西', text: '手给我。下一组选手进场前，我们得去处理你肩上的咒印。' },
    { speaker: '佐助', expression: '痛', text: '……别让鸣人跟来。就说我去歇一会儿。' },
  ],
  nextStageId: 48, enterHubAfter: true,
};
