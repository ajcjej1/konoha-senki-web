import { STORY_COMICS } from './storyComics.js';
import { pursuitObjective, pursuitPhase, pursuitHit, pursuitTechnique, pursuitHint, domeBlocksLanding } from '../core/round3Pursuit.js';

const unit = (actorId,x,y,skills,params={}) => ({actorId,x,y,level:35,facing:0,skills,params,gear:[]});
const role = (skills,extra={}) => ({archetype:'duelist',skills,...extra});
const comic = (speaker,text,id) => [{speaker,text,bg:STORY_COMICS[id]}];
const rocks = ['combo','earth_boulder','rock_strike','earth_slab'];
const twins = ['combo','twin_fists','twin_kicks'];
const doki = ['ogre_club','ogre_spirit'];
const curse = (skills,text,roles) => [{at:.65,form:'curse-seal-two',skills,roles,story:[{speaker:'',text}]}];
function encounter(player,enemy,goal,hint,defeat,tactical,extra={}) {
  return {player,enemy,goal,brief:hint,keyword:goal.split('，')[0],defeat,
    tactical:{round3:true,hint,statusHint:pursuitHint,objective:pursuitObjective,onPhase:pursuitPhase,onHit:pursuitHit,
      enemyTechnique:pursuitTechnique,kit:{skills:player.skills,gear:['pill']},phases:[],...tactical},...extra};
}

export const round3Pursuit = {
  69:encounter(unit(5,5,15,['combo','shadow_possession']),unit(74,6,7,['combo','earth_dome','earth_boulder'],{hp:780,attack:64,defense:52,chakra:7}),
    '破开土壁，让两名队员抵达北侧林缘（纵坐标≤6），或击倒次郎坊',
    '土壁每轮恢复。用宁次的白眼辨流，或敲击不同壁面比较修复量。贴壁可用拳，丁次可用肉弹倍伤。被困越久，吸尽查克拉后的体力损耗越大。',
    '败北条件　鹿丸或丁次倒下',
    {mustLiveIds:['p_5','p_6'],blocksLanding:domeBlocksLanding,strikePower:{player:30},roles:{e_0:role(['combo','earth_boulder','rock_strike'])}},
    {extraPlayers:[unit(1,7,15,['combo','shadow_clone']),unit(11,4,14,['combo','byakugan','byakugan_strike']),
      unit(8,6,14,['combo','tunneling_fang']),unit(6,5,14,['combo','human_boulder'])]}),
  70:encounter(unit(6,5,14,['combo','human_boulder','partial_expansion','spiked_boulder','spinach_pill','curry_pill','chili_pill'],{chakra:16}),
    unit(74,6,5,rocks,{hp:780,attack:66,defense:54,chakra:8}),
    '击倒次郎坊','依次服用绿、黄、红丸。黄丸开放超倍化，红丸消耗两成最大体力开启蝶化。保留三点查克拉和二十点体力从侧面使出蝶弹爆击。',
    '败北条件　丁次倒下',{mustLiveIds:['p_6'],strikePower:{player:85,enemy:10},skillMods:{butterfly_bomb:{power:212}},
      roles:{e_0:role(rocks)},phases:curse(['rising_palm'],'硬角从次郎坊额上隆起。他踏碎脚下的岩石，翻掌托起面前的巨石。')}),
  72:encounter(unit(8,5,14,['combo','four_legs','beast_clone','fang_over_fang','tunneling_fang','dynamic_mark','two_headed_wolf'],{chakra:14}),
    {...unit(77,6,6,twins,{hp:780,attack:66,defense:54,chakra:9}),name:'左近',shortName:'左近'},
    '保护牙和赤丸，击破左右近','左近剩六成半体力时两体分离。沿赤丸的标记直线发动牙狼牙。第五回合或牙半血时，勘九郎携傀儡入场，黑蚁收牢后可让乌鸦穿刺。',
    '败北条件　牙或赤丸倒下',{mustLiveIds:['p_8'],strikePower:{player:55,enemy:10},
      skillMods:{black_ant:{power:98},wolf_fang:{power:44}},
      roles:{e_0:role(twins,{flankPartner:'e_ukon',targetPriority:{p_8:10}}),
        e_ukon:role(['combo','parasitic_demon','twin_kicks'],{flankPartner:'e_0',targetPriority:{p_87:8}})},
      phases:curse(['twin_rashomon'],'左近肩后探出另一只角。右近睁开眼，盯住赤丸留下的足印。'),
      events:{two_headed_wolf:comic('','牙与赤丸的身影聚在一起，一头双首巨狼从烟里跃了出来。','kiba-two-headed-wolf'),
        sand:comic('勘九郎','还有我。黑蚁收牢，乌鸦封住另一面。','sand-kankuro')},
      reinforcements:[unit(15,7,10,['combo','black_ant_trap','black_ant','puppet_needles'],{chakra:10}),
        {...unit(35,8,10,['combo','puppet_needles','black_ant'],{hp:235,attack:42,chakra:7}),name:'乌鸦',owner:'p_15'},
        {...unit(35,7,11,['combo','black_ant_trap'],{hp:260,attack:38,chakra:7}),id:'p_black_ant',name:'黑蚁',owner:'p_15'}]},
    {extraPlayers:[unit(87,6,14,['combo','tunneling_fang'],{hp:245,attack:40,defense:34,chakra:6})]}),
  73:encounter(unit(5,5,14,['combo','shadow_possession','shadow_strangle'],{chakra:12}),
    unit(76,6,5,['ogre_flute','dream_flute'],{hp:740,attack:65,defense:53,chakra:10}),
    '击倒多由也，或清开防线后困住她一整轮','三只怒鬼独立行动。拟影术可牵制单鬼，捉住笛手则同时截断号令。第五回合或鹿丸半血时手鞠与镰多利入场；用斩斩舞打开缺口再困住笛手。',
    '败北条件　鹿丸倒下',{mustLiveIds:['p_5'],strikePower:{player:48,enemy:5},
      skillMods:{beheading_dance:{power:150}},
      roles:{e_0:role(['ogre_flute'],{archetype:'skirmisher',preferredRange:3}),
        ...Object.fromEntries([1,2,3].map(i=>['e_'+i,role(doki)]))},
      phases:curse(['dream_flute'],'笛声陡然低了下去。多由也的皮肤变深，骨角撑开护额，梦幻音锁从林间响起。',
        {e_0:{skills:['dream_flute'],preferredRange:4}}),
      events:{sand:comic('手鞠','你能捆住吹笛子的手吗？前面这片林子就交给我和镰多利。','sand-temari')},
      reinforcements:[unit(16,8,10,['combo','wind_scythe','great_wind_scythe','weasel_pact','beheading_dance'],{chakra:16}),
        {...unit(84,7,11,['combo','sickle_slash'],{hp:255,attack:43,chakra:7}),owner:'p_16'}]},
    {extraEnemies:[[3,8],[6,7],[9,8]].map(([x,y],i)=>({...unit(86,x,y,doki,{hp:160,attack:44,defense:34,move:2,chakra:4}),
      id:'e_'+(i+1),name:'怒鬼·'+(i+1),shortName:'怒鬼·'+(i+1),facing:2,aiType:'tactical'}))}),
};
