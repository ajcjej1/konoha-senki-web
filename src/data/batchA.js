import { batchObjective } from '../core/batchATactics.js';
import { STORY_COMICS } from './storyComics.js';

const kit=(...skills)=>({skills,gear:['pill','shuriken']});
const role=(archetype,skills,extra={})=>({archetype,skills,...extra});
const duel=(hint,playerPower,skills,boss,extra={})=>({
  batchA:true, objective:batchObjective, hint, kit:skills, strikePower:{player:playerPower},
  roles:{e_0:boss}, phases:[], ...extra,
});
const ward=role('warden',['combo','sand_shield','sand_coffin','sand_burial'],
  {openingShield:true,anchorSkill:'sand_shield',stationaryFrontPower:12});

export const batchA={
  48:duel('萨克从空旷的侧线瞄准。用虫分身引他转身，从左右两侧用虫塞分别封堵掌口，或击倒他。',66,
    kit('combo','parasitic_insects','insect_double','insect_plug','substitute'),
    role('skirmisher',['combo','slicing_sound_wave'],{preferredRange:3,chargedSkill:'extreme_sound_wave',lineRange:4,phaseHp:.65,decoyPriority:true}),
    {phases:[{at:.65,trigger:b=>b.tactical.sealedPalms?.length>0,roles:{e_0:{phaseHp:1}},skills:['extreme_sound_wave'],story:[{speaker:'萨克',text:'一只手不够？那就两只一起！'}]}]}),
  53:duel('卸重绕过砂盾。两面破壳后用莲华，或将对手体力压至30%。撑到第8回合凯也会介入。',53,
    kit('combo','remove_weights','shadow_leaf','leaf_whirlwind','eight_gates','front_lotus','hidden_lotus'),ward,
    {finishAt:.30,arrivalRound:8,phases:[{at:.65,trigger:b=>b.tactical.shellFaces?.length>=2,skills:['sand_armor'],roles:{e_0:{archetype:'duelist'}},
      story:[{speaker:'小李',text:'砂壳裂开了。还有最后一层砂之铠！'}]}],
      events:{remove_weights:[{speaker:'',text:'小李松开绑带。两副负重直坠下去，石砖轰然裂开。看台上的人还没躲开扑面的灰，他已不在原处。',bg:STORY_COMICS['lee-weights']}]}}),
  55:duel('分身与本体两面包夹可引出回天。靠近坑口可潜入坑道，从另一侧出口绕背出拳，或直接击倒宁次。',77,
    kit('combo','shadow_clone','multi_clone','substitute','long_jump'),
    role('duelist',['combo','byakugan','byakugan_strike','rotation'],{flankGuard:true}),
    {phases:[{at:.65,skills:['sixty_four'],story:[{speaker:'宁次',text:'你的动作，我已经看清楚了。八卦六十四掌！'}]}]}),
  56:duel('紧贴坑口或投出外衣时影距增加。拟影成功并维持到下一行动，或将手鞠压至30%。',60,
    kit('combo','shadow_possession','shadow_coat','substitute','long_jump'),
    role('skirmisher',['combo','wind_scythe','great_wind_scythe'],{preferredRange:3}),{finishAt:.3}),
  57:duel('我爱罗开砂盾时锚定正面。侧击至65%进入砂球阶段，沿不同面直线千鸟见血或击倒。',68,
    kit('combo','fireball','sharingan','shadow_leaf','sasuke_chidori'),ward,
    {skillMods:{sasuke_chidori:{range:3,lineOnly:true,chakraCost:4}},phases:[{at:.65,trigger:b=>b.tactical.shellFaces?.length>=2,skills:['sand_spikes'],form:'sand-sphere',
      story:[{speaker:'卡卡西',text:'砂壳合上了。佐助，看准雷切进去的那条线。'}]}]}),
  58:duel('鸣人与帕克都到北侧林缘（纵坐标≤4），或鹿丸在中央岔口（横3–9、纵7–12）连守两轮，第8回合起判定。',25,
    kit('combo','heal','dispel'),role('duelist',['combo'],{targetPriority:{p_83:16,p_1:10}}),
    {mustLiveIds:['p_3','p_1','p_83','p_5'],
      reinforcement:{actorId:92,x:4,y:15,level:35,skills:['combo','chakra_blades','ash_cloud'],params:{hp:520,attack:62,defense:48,chakra:5,move:3}},
      roles:{e_0:role('duelist',['combo'],{targetPriority:{p_83:16,p_1:10}}),
        e_1:role('duelist',['combo'],{targetPriority:{p_5:8}}),
        e_2:role('skirmisher',['combo','kin_senbon'],{preferredRange:3,targetPriority:{p_1:12}})}}),
  60:duel('我爱罗会后撤投砂。将体力打至45%或坚持到第8回合。会场已经用过一次千鸟，第三发起另耗16%最大体力。',56,
    kit('combo','fireball','sharingan','shadow_leaf','sasuke_chidori'),
    role('warden',['combo','sand_coffin','sand_arm']),
    {finishAt:.45,arrivalRound:8,skillMods:{sasuke_chidori:{range:2,lineOnly:true,chakraCost:4}},
      phases:[{at:.65,skills:['sand_shuriken'],roles:{e_0:{archetype:'skirmisher',preferredRange:3}},
        story:[{speaker:'佐助',text:'砂臂又长出来了……不能再让他拉开距离。'}]}]}),
  61:duel('小樱被砂束缚。护住她，用影分身诱开砂臂后绕背使出两千连弹，或将我爱罗压至40%。还能从小樱身旁斩开两节砂缚，护送她向南撤离。',51,
    kit('combo','shadow_clone','multi_clone','two_thousand','kancho'),
    role('skirmisher',['combo','sand_arm','sand_coffin','sand_shuriken'],{preferredRange:3,targetPriority:{p_3:62},decoyPriority:true}),
    {finishAt:.4,mustLiveIds:['p_1','p_3'],skillMods:{sand_arm:{range:4,lineOnly:true},sand_shuriken:{power:7}}}),
  62:duel('文太从侧翼挥刀或用铁炮玉命中两次，将守鹤压至65%后鸣人近击唤醒。鸣人在文太两格内时，还能由文太从侧面贴身组合变身钳制。也可将其压至30%再近击，或直接击倒。',26,
    kit('combo','shadow_clone','transformation'),role('warden',['combo','air_bullet','sand_arm','sand_shuriken'],
      {chargedSkill:'air_bullet',lineRange:5,phaseHp:1,chargeCooldown:3}),{mustLiveIds:['p_1'],
      phases:[{at:.65,form:'feigned-sleep',story:[{speaker:'蛤蟆文太',text:'小鬼，看见头顶那个睡着的家伙了吗？趁我按住它，跳！'}]}]}),
};
