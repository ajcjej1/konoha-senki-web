import { STAGE_SOUNDTRACK } from './soundtrackManifest.js';
import { STORY_COMICS } from './storyComics.js';

// Grid tiles are 32 × 16 pixels, shared by the artwork, cover and collision.
export const roofRidgeRuns = [[6,5,3],[5,9,4],[6,12,3],[2,4,2],[11,12,2]];
export const roofRidges = roofRidgeRuns.flatMap(([x,y,length])=>Array.from({length},(_,i)=>({x:x+i,y})));
export const roofRoots = [[7,8],[6,7],[8,8],[5,10]].map(([x,y])=>({x,y}));
export const roofRubble = [[5,6],[4,9],[10,8],[9,10],[2,2],[12,14]].map(([x,y])=>({x,y}));
function grid(mapId,width,height,terrain) {
  return {mapId,width,height,terrainRows:Array.from({length:height},(_,y)=>
    Array.from({length:width},(_,x)=>terrain(x,y)))};
}
const roof = grid(179,15,17,(x,y)=>x===0 || x===14 || y===0 || y===16 ||
  roofRubble.some(p=>p.x===x && p.y===y) ? 15 : 0);
// The bridge is on row 7. Gravel bars cross the full width of the river on 4 and 11.
const river = grid(180,13,15,(x,y)=>{
  if ([[1,1],[2,4],[0,6],[1,9],[3,11],[0,13],[9,1],[11,2],[10,5],[12,8],[10,10],[12,12],[10,14]]
    .some(([tx,ty])=>tx===x && ty===y)) return 15;
  const left=y<3 ? 5 : y>=12 ? 4 : 5;
  const right=y<3 ? 8 : 7;
  return x>=left && x<=right && ![4,7,11].includes(y) ? 1 : 0;
});
export const invasionMaps = [roof,river];

const portraitLine = (speaker,text,comic)=>({speaker,text,...(comic && {bg:STORY_COMICS[comic]})});
function fighter(actorId,x,y,hp,attack,defense,agility,move,chakra,skills) {
  return {actorId,x,y,level:35,facing:0,params:{hp,attack,defense,agility,move,chakra},skills,gear:[]};
}
const roofPlayers = [
  fighter(88,7,11,760,85,72,67,4,9,['combo','fire_dragon_flame','earth_wall','shuriken_shadow','adamant_staff','reaper_seal']),
  fighter(91,6,11,490,76,62,64,4,5,['enma_claw','enma_guard','adamant_staff']),
];
const roofEnemies = [
  fighter(29,7,6,880,76,62,61,3,9,['kusanagi','snake_hands','orochimaru_wind']),
  fighter(89,5,7,680,72,62,54,3,8,['wood_palm','wood_emergence']),
  fighter(90,9,7,680,71,59,63,3,9,['water_wall','water_dragon','darkness']),
];
const riverPlayers = [
  fighter(7,4,7,675,73,63,67,4,9,['combo','sharingan','chidori','zabuza_dragon','substitute','water_walk']),
  fighter(92,3,6,675,79,60,62,4,7,['combo','chakra_blades','ash_cloud']),
  fighter(93,3,8,585,64,56,69,4,8,['combo','tree_bind','dispel']),
];
const riverEnemies = [
  fighter(70,8,7,880,75,58,70,4,9,['crow_genjutsu','tsukuyomi','water_fang_bullet','fireball','water_walk']),
  fighter(71,9,9,840,78,63,53,3,9,['shark_skin','water_shark','water_walk']),
];
function chapter(id,title,mapId,image,players,enemies,nextStageId,goal,defeat,tactical,before,after) {
  return {id,title,chapterTitle:title,mapId,mapImage:image,region:'konoha',arena:'forest',
    bgm:STAGE_SOUNDTRACK[id].fieldFile,nextStageId,enterHubAfter:true,softenLowDamage:true,fixedDeployment:true,
    playerUnits:players,playerSpawns:players.map(({x,y})=>({x,y})),chests:[],fixedSupplies:[],taskFlow:[],
    enemies:enemies.map((u,i)=>({...u,id:'e_'+i,slot:i+1,facing:2,fixed:false,aiType:'tactical'})),
    exam:{steps:[],attacks:[],goal,brief:tactical.hint,ko:true},
    briefingLines:[{text:goal,color:'blue'},{text:tactical.hint,color:'red'}],
    victoryConditions:['胜利条件　'+goal,'败北条件　'+defeat],
    tactical,scoreRule:{clearExp:id===161?320:200,enemyScores:{}},
    turnBonus:{cutoff:id===161?12:8,bonusExp:60,tipText:(id===161?'12':'8')+' 回合内完成 +60 经验。'},
    preBattleStory:before,postBattleStory:after};
}

export const invasionStages = [
  chapter(161,'木叶崩溃 · 四紫炎阵屋顶战',179,'./assets/art/maps/roof-four-flames.webp?v=970c41475a5e',roofPlayers,roofEnemies,62,
    '击倒两位先代，或以尸鬼封尽封印体力≤35%的先代。两印齐后击倒大蛇丸，或在其体力≤25%时封臂。','日斩倒下',
    {mustLiveIds:['p_88'],objective:b=>Boolean(b.tactical.armsSealed),phases:[],strikePower:{player:83,enemy:11},
      hint:'紫焰封住屋檐。东西两翼可绕过树界，站上瓦脊可减轻投射伤害。日斩能烧木、筑墙，猿魔出棒一击破木。',
      roles:{e_0:{archetype:'duelist',skills:roofEnemies[0].skills},e_1:{archetype:'duelist',skills:['wood_palm']},
        e_2:{archetype:'skirmisher',preferredRange:3,skills:['water_dragon']}},
      events:{
        enma:[portraitLine('猿魔','握紧！先撬开这截树根，再去找那两个老朋友。','hiruzen-enma')],
        first:[portraitLine('初代火影','猴子，辛苦你了。树根的另一边，还得由你守住。')],
        second:[portraitLine('二代火影','能把村子托付给你，我很放心。')],
      },
      finale:{story:[portraitLine('三代火影','不能把你的魂全部带走……至少把这双施术的手，留在这里。','hiruzen-reaper-seal'),
        portraitLine('','大蛇丸的双臂失去了力气。日斩望见少年时的弟子，微微一笑，松开了手。')]}},
    [portraitLine('','四角的紫焰骤然合拢。暗部收回被灼伤的手，阵内只剩五道影子。','hiruzen-four-flames'),
      portraitLine('三代火影','初代大人、二代大人……猿魔，帮我最后一次。')],
    [portraitLine('','结界外，暗部的脚步停在瓦脊边。远处仍传来巨兽的吼声。')]),
  chapter(162,'木叶水道 · 晓的潜入',180,'./assets/art/maps/konoha-waterway.webp',riverPlayers,riverEnemies,63,
    '至少一人存活至第8回合凯赶到，或将鼬或鬼鲛打至35%体力（含击倒）。','我方三人全灭',
    {objective:b=>b.units.some(u=>u.side==='player' && !u.isClone && u.hp>0) &&
      (b.round>=8 || b.units.some(u=>['e_0','e_1'].includes(u.id) && u.hp<=u.maxHp*.35)),
      phases:[],strikePower:{player:44,enemy:22},hint:'水上行走能横穿河道。阿斯玛与红可过桥或踩浅滩，树干能截住射线。',
      roles:{e_0:{archetype:'skirmisher',preferredRange:3,skills:riverEnemies[0].skills},
        e_1:{archetype:'duelist',skills:riverEnemies[1].skills}},
      events:{tsukuyomi:[portraitLine('鼬','在月读里，时间由我决定。','itachi-tsukuyomi'),
        portraitLine('卡卡西','别看他的眼睛！阿斯玛，护着红过桥！')]},
      finale:{story:[{...portraitLine('凯','木叶刚力旋风！卡卡西，把这里交给我。'),when:b=>b.round>=8},
        {...portraitLine('','红云袍沿水道退去。桥头还在木叶手中。'),when:b=>b.round<8},
        portraitLine('鼬','鬼鲛，走。再打下去就要引来整个木叶了。')]}},
    [portraitLine('','红云袍倒映在水面上。鬼鲛解开刀上的绷带，阿斯玛的双刀也离开了腰间。','kakashi-itachi-waterway'),
      portraitLine('卡卡西','三个人分开站。挡住他们，别给他们闯进村里的机会。')],
    [portraitLine('红','先把伤员送回医院。那两个人问的，是鸣人。')]),
];
