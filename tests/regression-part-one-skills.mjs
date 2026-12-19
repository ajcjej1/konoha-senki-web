import assert from 'node:assert/strict';
import test from 'node:test';
import {SKILLS} from '../src/data/skills.js';
import {customFreeBattle} from '../src/data/customPlay.js';
import {availableFighterSkills,fighterSkills} from '../src/data/campaignSkills.js';
import {ACTORS,createInitialPartyMember} from '../src/data/actors.js';
import {STAGES,storyStageNumber} from '../src/data/stages.js';
import {createBattleUnits,deployedSkills} from '../src/screens/battleDeployment.js';
import {partOneLimit,applyPartOneSelf,springHairSnare,partOneCounter,pierceVictims} from '../src/core/partOneCombat.js';
import {predictAttack,advanceUnitEffects,effectiveAgility} from '../src/core/combatRules.js';
import {awakeningStatus,awakenUnit} from '../src/core/tacticalEncounter.js';

const state={party:[1,2,3].map(id=>createInitialPartyMember(id,35))};
const fighter=(id,side='player')=>({id:side+id,actorId:id,visualActorId:id,side,x:0,y:0,level:35,
  stats:{attack:45,defense:35,agility:35},hp:200,maxHp:200,chakra:12,maxChakra:14,facing:1,skills:['combo']});
const arena=()=>({stage:{free:true},map:{width:6,height:4,terrainRows:Array.from({length:4},()=>Array(6).fill(0))},units:[],fieldEffects:[]});
test('逐章审核实际出战和旧预设，终末战保持合法技能，46人自由名单覆盖后期敌我',()=>{
  for(const [id,nodes] of Object.entries(fighterSkills)){
    for(const [chapter,...ids] of nodes){
      assert(ACTORS[id]);assert(chapter>=1&&chapter<=66);
      for(const skill of ids){assert(SKILLS[skill],id+'/'+skill);assert(availableFighterSkills(id,chapter).includes(skill));}
    }
  }
  for(const stage of Object.values(STAGES).filter(s=>storyStageNumber(s.id)>=36)){
    for(const u of createBattleUnits(stage,state)){
      const expected=stage.fixedDeployment
        ? [...stage.playerUnits,...stage.enemies].find(sp=>sp.actorId===u.actorId).skills
        : availableFighterSkills(u.actorId,storyStageNumber(stage.id));
      const missing=expected.filter(s=>!u.skills.includes(s));
      assert.deepEqual(missing,[],stage.id+'/'+u.actorId);
      assert(u.skills.every(id=>SKILLS[id]),stage.id+'/'+u.id);
    }
  }
  assert.equal(customFreeBattle.roster.length,46);
  assert(!deployedSkills(STAGES[48],11,['combo','hundred_twenty_eight']).includes('hundred_twenty_eight'));
  assert(deployedSkills({free:true},73,['combo'],true).includes('nervous_shock'));
  assert(!deployedSkills({free:true,timelineChapter:41},12,['combo','drunken_fist']).includes('drunken_fist'));
});
test('三色药丸按序、辣椒扣真实HP并开启蝶化；砂葬、骨蔓和影缚只追击指定定身',()=>{
  const battle=arena(),u=fighter(6),foe=fighter(79,'enemy');battle.units=[u,foe];
  const use=id=>{assert.equal(partOneLimit(battle,u,SKILLS[id]),'');applyPartOneSelf(u,SKILLS[id]);};
  assert(partOneLimit(battle,u,SKILLS.super_expansion));assert(partOneLimit(battle,u,SKILLS.chili_pill));
  use('spinach_pill');use('curry_pill');assert(u.skills.includes('super_expansion'));use('chili_pill');
  assert.deepEqual([u.hp,u.butterfly,u.skills.includes('butterfly_bomb')],[160,true,true]);assert(partOneLimit(battle,u,SKILLS.chili_pill));
  for(const [finish,setup] of [['giant_sand_burial','sand_tsunami'],['sand_burial','sand_coffin'],['clematis','clematis_vine'],['shadow_strangle','shadow_possession'],['black_ant','black_ant_trap']]){
    foe.bound={skill:'unrelated',turns:1};assert(partOneLimit(battle,u,SKILLS[finish]));
    foe.bound.skill=setup;assert.equal(partOneLimit(battle,u,SKILLS[finish]),'');
  }
});
test('发束触格与心转身必中、回天近战反伤、开门、解除负重、龙火贯通及血线觉醒',()=>{
  const b=arena(),lee=fighter(12),ino=fighter(4,'enemy');Object.assign(ino,{x:1,y:0});
  b.units=[lee,ino];applyPartOneSelf(lee,SKILLS.remove_weights);assert(effectiveAgility(lee)>45);
  assert(partOneLimit(b,lee,SKILLS.hidden_lotus));lee.gateTurns=3;lee.gateStage=3;
  assert.equal(partOneLimit(b,lee,SKILLS.hidden_lotus),'');
  b.fieldEffects=[{fieldSnare:true,x:0,y:0,side:'enemy'}];assert(springHairSnare(b,lee));
  assert.equal(predictAttack(b,ino,lee,{...SKILLS.mind_transfer,skillId:'mind_transfer',accuracy:1}).accuracy,100);
  applyPartOneSelf(lee,SKILLS.rotation);assert(partOneCounter(ino,lee,40)>0);
  ino.x=3;assert.equal(partOneCounter(ino,lee,40),0);advanceUnitEffects(lee);assert(!lee.rotationTurns);
  const next=fighter(75,'enemy');next.x=4;b.units.push(next);assert.deepEqual(pierceVictims(b,lee,ino,SKILLS.dragon_fire),[next]);
  b.map.terrainRows[0][4]=15;assert.deepEqual(pierceVictims(b,lee,ino,SKILLS.dragon_fire),[]);
  const na=fighter(1);b.units=[na];na.skills.push('toad_pact');assert(!awakeningStatus(b,na).ready);
  na.hp=100;assert(awakenUnit(b,na));assert(na.skills.includes('fox_arm')&&na.skills.includes('toad_pact'));assert(!awakenUnit(b,na));
});
