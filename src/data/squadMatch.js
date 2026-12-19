// A self-contained practice roster. The campaign party, chosen gear, ranks
// and chapter flags are deliberately never inputs into a match.
export const arenas=[
  {key:'dojo',map:47,name:'木叶道场',note:'两翼开阔，木柱挡火线',
    seals:[[3,10],[7,10],[11,10]],
    props:[[2,8,1],[12,12,1],[5,9,2],[9,11,2],[5,11,2],[9,9,2],[2,12,1],[12,8,1]],
    blue:[[3,14],[7,14],[11,14]],red:[[3,6],[7,6],[11,6]],rival:[11,14,16]},
  {key:'forest',map:72,name:'林间岩道',note:'高岩截路，抢占两侧缺口',
    seals:[[3,10],[6,11],[10,10]],
    props:[[2,9,1],[9,11,1],[4,13,2],[7,7,2],[9,13,2],[2,14,1],[11,9,1]],
    blue:[[3,14],[6,15],[10,14]],red:[[2,6],[5,7],[10,6]],rival:[16,11,14]},
  {key:'roof',map:67,name:'医院屋顶',note:'借水塔掩护，击退抢中线',
    seals:[[2,11],[6,11],[10,11]],
    props:[[1,9,1],[3,13,2],[9,13,2],[11,9,1],[6,14,1],[6,8,1]],
    blue:[[2,15],[5,15],[10,15]],red:[[2,7],[7,7],[10,7]],rival:[14,16,11]},
];

function role(job,tip,hp,chakra,attack,defense,move,skills) {
  return {job,tip,params:{hp,chakra,attack,defense,move,agility:46,seal:12},skills:['combo',...skills]};
}

export const squadRoles={
  1:role('突击','螺旋丸推离阵心',258,8,48,42,3,['naruto_rasengan','shadow_clone','substitute','tree_walk']),
  2:role('远攻','龙火贯线，千鸟破障',218,9,49,40,3,['dragon_fire','sasuke_chidori','fireball','long_jump']),
  3:role('支援','医疗续战，解开束缚',225,10,45,41,3,['heal','dispel','blink','tree_walk']),
  5:role('控制','先定身，再用影首缚颈术',210,9,46,40,3,['shadow_possession','shadow_strangle','substitute']),
  6:role('守阵','耐打，肉弹战车推人',305,7,50,47,2,['human_boulder','partial_expansion','tree_walk']),
  12:role('游击','移动四格，体力换爆发',244,0,49,39,4,['leaf_whirlwind','leaf_hurricane','front_lotus','long_jump']),
  11:role('近战','贴身封穴',235,7,47,42,3,['byakugan_strike','sixty_four']),
  14:role('守阵','缚住抢点者',270,7,45,45,2,['sand_arm','sand_coffin','sand_burial']),
  16:role('远攻','风遁吹离阵心',205,8,46,38,3,['wind_scythe','great_wind_scythe']),
};
export const squadChoices=[1,2,3,5,6,12];
export const posts=['西','中','东'];
export const pointGoal=7;
export const roundLimit=8;
export const defaultSquad=()=>({arena:'dojo',team:[1,2,5]});

export function squadStage(options,stages) {
  const layout=arenas.find(a=>a.key===options?.arena);
  const team=options?.team;
  if (!layout || !Array.isArray(team) || team.length!==3 || new Set(team).size!==3 ||
      team.some(id=>!squadChoices.includes(id))) return null;
  const base=stages[layout.map];
  const spawn=(actorId,[x,y],side,i)=>{
    const role=squadRoles[actorId];
    return {actorId,level:35,x,y,facing:side==='player'?0:2,
      ...(side==='enemy' && {id:'e_'+i}),skills:[...role.skills],params:{...role.params},gear:[]};
  };
  const enemies=layout.rival.map((id,i)=>spawn(id,layout.red[i],'enemy',i));
  return {
    id:901+arenas.indexOf(layout),title:'小队夺阵 · '+layout.name,chapterTitle:'小队夺阵',
    squadMatch:{arena:layout.key,team:[...team]},fixedDeployment:true,
    goal:'control',mapId:base.mapId,mapImage:base.mapImage,bgm:base.bgm,battleCue:base.battleCue,
    playerUnits:team.map((id,i)=>spawn(id,layout.blue[i],'player',i)),enemies,guests:[],chests:[],
    victoryConditions:[
      '每轮阵心算 2、上下左右各算 1，人数占优的一方每阵得 1 分，分身不计。',
      '胜利 · 先得 7 分并领先，或击倒全部敌方本体。',
      '败北 · 敌方先胜。第 8 轮结束比分相同则平局。',
    ],
    tactical:{
      phases:[],strikePower:{player:24,enemy:24},objective:()=>false,
      hint:'站阵心算 2，紧邻算 1。每轮占优方每阵得 1 分，分身不计。',
      roles:Object.fromEntries(enemies.map((u,lane)=>[u.id,{lane,skills:u.skills,
        archetype:u.actorId===16?'skirmisher':'duelist',preferredRange:3}])),
      skillMods:{heal:{power:78},shadow_possession:{requiresLineOfSight:true},
        sand_coffin:{requiresLineOfSight:true,bindTurns:1},fireball:{requiresLineOfSight:true,range:3}},
    },
  };
}
