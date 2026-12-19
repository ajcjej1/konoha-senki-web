import { bindHotelCorridor, hotelObjective, recordRasengan, waterBallHint } from '../core/round3Hotel.js';

const unit=(actorId,x,y,skills,params={})=>({actorId,x,y,level:35,facing:0,skills,params,gear:[]});
const foe=(actorId,x,y,skills,params)=>({...unit(actorId,x,y,skills,params),facing:2,aiType:'tactical'});
const role=(archetype,skills,extra)=>({archetype,skills,...extra});
const encounter=(hint,roles,mustLiveIds,extra={})=>({hotel:true,hint,roles,mustLiveIds,phases:[],objective:hotelObjective,...extra});
const itachi=['crow_genjutsu','tsukuyomi','combo'];
const kisame=['shark_skin','water_shark'];
const kabuto=['chakra_scalpel','mystical_palm','combo'];
const orochimaru=['snake_hands','soft_body','orochimaru_wind'];
const manda=['serpent_fang','serpent_coil'];

export const round3Hotel={
  63:{
    player:unit(2,5,11,['combo','sharingan','fireball','sasuke_chidori'],{chakra:8}),
    extraPlayers:[unit(1,5,9,['combo','shadow_clone','substitute'],{hp:360,defense:42,chakra:6})],
    enemy:foe(70,5,5,itachi,{hp:880,attack:68,defense:58,chakra:10,move:3}),
    extraEnemies:[foe(71,7,7,kisame,{hp:800,attack:66,defense:50,chakra:6,move:3})],
    brief:'佐助截住追兵，鸣人可绕到门柱后或放下影分身引开鬼鲛。',keyword:'门柱',
    goal:'护住鸣人坚持至第8回合，或将鼬、鬼鲛任一人的体力压至35%',
    defeat:'败北条件　鸣人或佐助倒下',
    tactical:encounter('鬼鲛会抢向鸣人的廊口。门柱能遮断视线，月读瞄准后还有一回合可以离开射线。',{
      e_0:role('skirmisher',itachi,{preferredRange:3,chargedSkill:'tsukuyomi',lineRange:4,phaseHp:0,decoyPriority:true,targetPriority:{p_2:30}}),
      e_1:role('duelist',kisame,{decoyPriority:true,targetPriority:{p_1:46}}),
    },['p_1','p_2'],{
      strikePower:{player:53,enemy:42},skillMods:{crow_genjutsu:{requiresLineOfSight:true,bindTurns:1}},
      mentor:unit(78,3,11,['combo','toad_mouth'],{chakra:6}),onPhase:bindHotelCorridor,
      phases:[{at:.65,trigger:b=>b.round>=3,roles:{e_0:{phaseHp:1}},story:[{speaker:'佐助',text:'别跟他对上眼！鸣人，躲到柱子后面！'}]}],
    }),
  },
  64:{
    player:unit(1,7,14,['shadow_clone','water_walk'],{chakra:6}),enemy:null,
    brief:'在任一段浅岸观察水纹，然后移步换手，让两股旋转相撞。',keyword:'浅岸',
    goal:'完成观察、换手旋转、分身托球三段练习',defeat:'可随时跳过演练',
    tactical:encounter('每段练两次。最后让实体影分身留在本体邻格，移步仍能握稳水球。',{},['p_1'],{statusHint:waterBallHint}),
  },
  65:{
    player:unit(1,7,14,['combo','shadow_clone','naruto_rasengan'],{chakra:10}),
    extraPlayers:[{...unit(73,8,12,['mystical_palm'],{hp:260,defense:40,chakra:2}),fixed:true}],
    enemy:foe(72,7,6,kabuto,{hp:760,attack:66,defense:50,chakra:10,move:3}),
    brief:'挡住从河对岸追来的兜，影分身能吸引他的手术刀。',keyword:'影分身',
    goal:'护住伤员，螺旋丸实中令兜体力降至60%，或将他击倒',defeat:'败北条件　鸣人或纲手倒下',rewardSkill:'naruto_rasengan',
    tactical:encounter('让自己的影分身在邻格帮助塑形。兜在受创时会用掌仙术自愈；越过伤员的防线会吃到手术刀。',{
      e_0:role('duelist',kabuto,{targetPriority:{p_73:40},decoyPriority:true,healCooldown:3}),
    },['p_1','p_73'],{strikePower:{player:48,enemy:30},onHit:recordRasengan}),
  },
  66:{
    player:unit(73,5,15,['heaven_kick','nervous_shock','chakra_rebirth','slug_pact','mystical_palm','combo'],{chakra:9}),
    extraPlayers:[
      unit(78,4,14,['naruto_rasengan','underworld_swamp','toad_oil_flame','toad_pact','needle_jizo','combo'],{chakra:9}),
      unit(81,7,15,['slug_heal','slug_acid'],{hp:425,chakra:9,move:2}),
      unit(80,4,13,['toad_blade','water_bullet','toad_leap'],{hp:610,chakra:8,move:3}),
    ],
    enemy:foe(29,6,5,orochimaru,{hp:900,attack:68,defense:58,chakra:9,move:4}),
    extraEnemies:[
      foe(72,8,6,kabuto,{hp:620,attack:58,defense:48,chakra:8,move:3}),
      foe(82,4,7,manda,{hp:780,attack:70,defense:54,chakra:7,move:2}),
    ],
    brief:'文太与蛞蝓随两位三忍上阵。万蛇横占四格，侧翼可以绕过蛇首。',keyword:'万蛇',
    goal:'击破万蛇，或将大蛇丸逼至35%体力',defeat:'败北条件　纲手或自来也倒下',
    tactical:encounter('兜会治疗伤势较重的同伴。蛞蝓酸液削防，文太近身挥刀，自来也能借文太的油施火遁。',{
      e_0:role('skirmisher',orochimaru,{preferredRange:3,targetPriority:{p_73:12}}),
      e_1:role('duelist',kabuto,{healCooldown:2}),
      e_2:role('duelist',manda,{targetPriority:{p_78:12}}),
    },['p_73','p_78'],{strikePower:{player:22,enemy:18}}),
  },
};
