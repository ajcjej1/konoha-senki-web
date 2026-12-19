import assert from 'node:assert/strict';
import { STAGES } from '../src/data/stages.js';
import { finalsMap } from '../src/data/examCampaign.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { initTacticalBattle, battleOutcome, recordTacticalHit } from '../src/core/tacticalEncounter.js';
import { computeMoveRange, occupies } from '../src/core/combatRules.js';
import { canGrapple, otherPit } from '../src/core/batchATactics.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';

function setup(id){
  const stage=STAGES[id],units=createBattleUnits(stage,{party:[]});
  const map=stage.mapId===55?finalsMap:{width:13,height:18,terrainRows:Array.from({length:18},()=>Array(13).fill(0))};
  const b={stage,units,map,round:1};
  initTacticalBattle(b,units);
  return {b,hero:units[0],boss:units.find(u=>u.id==='e_0'),hit:(a,t,k,n=1)=>recordTacticalHit(b,a,t,{id:k},n)};
}

export function checkBatchObjectives(){
  const hp={48:655,49:655,50:655,51:670,53:680,54:680,55:700,56:715,57:750,58:700,60:790,61:820,62:920};
  for(const [id,max] of Object.entries(hp))assert.equal(STAGES[id].enemies[0].params.hp,max);
  for(const id of [48,53,55,56,57,58,60,61,62]){
    const {b,boss}=setup(id);
    assert.equal(b.stage.exam.steps.length,0);
    assert.equal(b.stage.exam.attacks.length,0);
    assert.equal(battleOutcome(b),null);
    boss.hp=0;
    assert.equal(battleOutcome(b),id===58?null:'victory');
  }
  {
    const {b,hero,boss,hit}=setup(48);
    Object.assign(boss,{x:5,y:6,facing:0}); Object.assign(hero,{x:6,y:6});
    hit(hero,boss,'insect_plug');hit(hero,boss,'insect_plug');
    assert.equal(b.tactical.sealedPalms.length,1);
    assert.equal(battleOutcome(b),null);
    hero.x=4;hit(hero,boss,'insect_plug');
    assert.equal(battleOutcome(b),'victory');
  }
  for(const id of [53,60]){
    const {b,hero,boss}=setup(id),threshold=b.stage.tactical.finishAt;
    b.round=7;boss.hp=Math.floor(boss.maxHp*threshold)+1;assert.equal(battleOutcome(b),null);
    b.round=8;assert.equal(battleOutcome(b),'victory');
    b.round=7;boss.hp--;assert.equal(battleOutcome(b),'victory');
    hero.hp=0;assert.equal(battleOutcome(b),'defeat');
  }
  {
    const {b,hero,boss}=setup(55);
    Object.assign(hero,{x:4,y:9});assert.deepEqual(otherPit(b,hero),{x:6,y:9});
    boss.facing=1;Object.assign(hero,{x:5,y:9});Object.assign(boss,{x:6,y:9});
    b.tactical.tunnelRound=b.round-1;
    recordTacticalHit(b,hero,boss,{id:'combo'},0);assert.equal(battleOutcome(b),null);
    recordTacticalHit(b,hero,boss,{id:'combo'},5);assert.equal(battleOutcome(b),'victory');
  }
  {
    const {b,hero,boss,hit}=setup(56);
    boss.bound={skill:'shadow_possession',turns:2};
    hit(hero,boss,'shadow_possession',0);assert.equal(battleOutcome(b),null);
    b.round++;assert.equal(battleOutcome(b),'victory');
    delete boss.bound;assert.equal(battleOutcome(b),null);
  }
  {
    const {b,hero,boss,hit}=setup(57);
    Object.assign(boss,{x:6,y:9,facing:2});Object.assign(hero,{x:6,y:10});b.tactical.phase=1;
    hit(hero,boss,'sasuke_chidori');assert.equal(battleOutcome(b),null);
    hero.x=5;hero.y=9;hit(hero,boss,'sasuke_chidori');assert.equal(battleOutcome(b),'victory');
  }
  {
    const {b}=setup(58),rear=b.units.find(u=>u.id==='p_5');
    b.units.filter(u=>u.side==='enemy').forEach(u=>{u.hp=0;});
    assert.equal(battleOutcome(b),null);
    Object.assign(rear,{x:6,y:10});b.round=8;b.tactical.holdRounds=2;assert.equal(battleOutcome(b),'victory');
    rear.y=14;assert.equal(battleOutcome(b),null);
    b.units.find(u=>u.id==='p_1').y=4;
    assert.equal(battleOutcome(b),null);
    b.units.find(u=>u.id==='p_83').y=4;
    assert.equal(battleOutcome(b),'victory');
  }
  {
    const {b,boss}=setup(61),sakura=b.units.find(u=>u.id==='p_3');
    b.units.push({...sakura,id:'clone_1',isClone:true,ownerId:sakura.id,hp:0});
    assert.equal(battleOutcome(b),null);
    b.tactical.knotsCut=2;sakura.y=13;assert.equal(battleOutcome(b),'victory');
    sakura.hp=0;boss.hp=0;assert.equal(battleOutcome(b),'defeat');
  }
  {
    const {b,hero,boss,hit}=setup(62),toad=b.units.find(u=>u.id==='p_80');
    assert.equal(boss.size,2);
    Object.assign(boss,{x:5,y:6,facing:2});
    Object.assign(hero,{x:4,y:7});Object.assign(toad,{x:4,y:6});
    assert(!computeMoveRange(b,hero).some(p=>occupies(boss,p.x,p.y)));
    assert(tacticalAttackCells(b,hero,{range:1}).some(p=>p.x===boss.x && p.y===boss.y));
    assert.equal(canGrapple(b,toad),false);
    hit(toad,boss,'toad_blade');hit(toad,boss,'toad_blade');assert.equal(canGrapple(b,toad),true);
    b.tactical.grappleUntil=b.round+1;hit(hero,boss,'combo');assert.equal(battleOutcome(b),'victory');
    b.map.terrainRows[5][7]=15;
    assert(!computeMoveRange(b,boss).some(p=>p.x===6 && p.y===5));
  }
  return '9 场真实目标及旧专项数值，封掌、回合/血线、绕坑、拟影、护卫、巨兽占格、钳制与同时阵亡';
}
