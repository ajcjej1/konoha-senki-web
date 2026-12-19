import { brackenDance, duelResult, leeDefeated, leeRelay, readDamage, readHint, readLastBlow, sandGuardDamage } from '../core/round3Finale.js';
import { STORY_COMICS } from './storyComics.js';

const player=(actorId,x,y,skills,params={})=>({actorId,x,y,skills,params,level:35,facing:0,gear:['pill']});
const enemy=(actorId,x,y,hp,attack,defense,chakra,skills)=>({
  actorId,x,y,level:35,skills,params:{hp,attack,defense,chakra,move:3},gear:[],
});
const duel=(playerUnit,enemyUnit,goal,hint,finishAt,arrivalRound,playerPower,enemyPower,options={})=>({
  player:playerUnit,enemy:enemyUnit,goal,brief:goal,keyword:'回合',
  tactical:{
    objective:duelResult,hint,finishAt,arrivalRound,phases:[],
    mustLiveIds:[`p_${playerUnit.actorId}`],onHit:readLastBlow,damageModifier:readDamage,
    strikePower:{player:playerPower,enemy:enemyPower},
    roles:{e_0:{archetype:'duelist',skills:enemyUnit.skills}},
    ...options,
  },
});
const narutoSkills=['combo','shadow_clone','naruto_rasengan','substitute'];
const sasukeSkills=['combo','fireball','sasuke_chidori'];
const boneSkills=['combo','finger_bullets','willow_dance','camellia_dance','larch_dance'];
const leeSkills=['combo','remove_weights','leaf_whirlwind','drunken_fist'];
const shadowRead={at:.65,story:[{speaker:'佐助',text:'看到了。你从这一侧挥拳的时候，脚先往这边踏！'}]};

export const round3Finale={
  67:duel(player(1,6,13,narutoSkills,{chakra:8}),enemy(2,6,6,760,62,52,10,sasukeSkills),
    '将佐助压至四成体力，或坚持到第7回合卡卡西介入。','两座水塔能截断火球和蓄力千鸟的射线。留在上次中招的格子会被追击。',.40,7,88,50,{
      roles:{e_0:{archetype:'duelist',skills:[...sasukeSkills,'dragon_fire'],chargedSkill:'sasuke_chidori',lineRange:4,phaseHp:.60}},
      skillMods:{fireball:{range:4,requiresLineOfSight:true},sasuke_chidori:{lineOnly:true,range:4}},
    }),
  68:duel(player(2,5,11,['combo','sharingan','lions_barrage','fireball'],{chakra:8}),
    enemy(77,5,5,720,61,51,12,['combo','twin_fists','twin_kicks']),
    '将左近压至45%体力，或撑过第6回合。','左近追身连拳，停在上次中招的格子会被追加重击。敌体力到65%时右近护住上次受击的一侧，换侧用狮子连弹反击。',.45,7,60,29,{
      statusHint:readHint,phases:[{at:.65,story:[{speaker:'右近',text:'弟弟，这一边我替你看着。看他还敢不敢从原处打第二拳。'}]}],
    }),
  74:duel(player(1,5,15,['combo','multi_clone','shadow_clone'],{chakra:8}),enemy(79,6,5,920,70,60,12,boneSkills),
    '让鸣人把追击交给小李，撑到第8回合我爱罗赶到，或将君麻吕压至45%体力。','第3回合或敌体力降至七成时小李入场。本体推进到第11行以北，可从林道脱战；小李卸重后以醉拳闪避、反击。留在中招处会遭追刺。',.45,8,82,41,{
      mustLiveIds:[],defeated:leeDefeated,onPhase:leeRelay,
      reinforcement:player(12,7,11,leeSkills,{hp:470,defense:61,agility:70}),
      roles:{e_0:{archetype:'skirmisher',preferredRange:3,skills:boneSkills,targetPriority:{p_12:26}}},
      phases:[{at:.70,roles:{e_0:{archetype:'duelist'}}}],
      storyOnAttack:['drunken_fist'],events:{drunken_fist:[{speaker:'',text:'小李仰身躲开骨刃，脚下忽然一晃。从君麻吕肩旁掠过的脚跟，转眼又扫向他的膝弯。',bg:STORY_COMICS['lee-drunken-kimimaro']}]},
    }),
  75:{
    player:player(14,5,14,['combo','sand_coffin','sand_burial','sand_shield','sand_tsunami','giant_sand_burial','shukaku_shield'],{chakra:9,defense:54,move:3}),
    extraPlayers:[player(12,7,13,['combo','leaf_whirlwind'],{hp:250,defense:38,move:3})],
    enemy:enemy(79,6,5,950,72,62,16,['combo','willow_dance','larch_dance']),
    goal:'我爱罗与小李一同撑过早蕨之舞，或击倒君麻吕。',brief:'小李带伤上阵。君麻吕会越过与你缠斗的位置，去追受伤的小李。',keyword:'小李',
    defeat:'败北条件　小李或我爱罗倒下',
    tactical:{
      objective:b=>Boolean(b.tactical.brackenResolved || b.units.find(u=>u.id==='e_0')?.hp===0),
      mustLiveIds:['p_14','p_12'],strikePower:{player:67,enemy:23},enemyTechnique:brackenDance,damageModifier:sandGuardDamage,
      hint:'小李在守鹤之盾两格内能一起受到庇护。君麻吕65%体力时解放咒印二阶；骨芽破土后，下轮将刺穿标记范围。',
      roles:{e_0:{archetype:'duelist',skills:['combo','willow_dance','larch_dance'],targetPriority:{p_12:42}}},
      phases:[{at:.65,form:'curse-seal-two',skills:['clematis_vine','clematis','bracken'],roles:{e_0:{skills:['combo','clematis_vine','clematis'],scriptedSkills:['bracken']}},
        story:[{speaker:'君麻吕',text:'我的骨头还能动。让开。'},{speaker:'我爱罗',text:'小李，看他的脊骨。不要让他先缚住你。'}]}],
      skillMods:{clematis_vine:{bindTurns:2},shukaku_shield:{chakraCost:1,desc:'守鹤之盾覆盖自身及两格内的小李，使他们受到的伤害降低68%。'}},
    },
  },
  76:duel(player(1,6,12,[...narutoSkills,'multi_clone','water_walk'],{chakra:9}),
    enemy(2,6,6,860,70,56,10,[...sasukeSkills,'lions_barrage','water_walk']),
    '将佐助压至四成体力，或坚持到第7回合进入终末决战。','抢浅滩、借礁石截断火线。佐助一旦读出拳路，重复原侧的打击会被化解；停在中招的格子会被追击。',.40,7,73,33,{
      statusHint:readHint,phases:[shadowRead],skillMods:{fireball:{range:4,requiresLineOfSight:true},sasuke_chidori:{range:2,lineOnly:true}},
    }),
};
