import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES } from '../src/data/stages.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { advanceTacticalPhases, battleOutcome, initTacticalBattle } from '../src/core/tacticalEncounter.js';
import { barrierBlocks, computeMoveRange } from '../src/core/combatRules.js';
import { applyBeastForm } from '../src/core/beastInsectBattle.js';
import { hitEarthPanel, pursuitHit, pursuitPhase, pursuitTechnique } from '../src/core/round3Pursuit.js';

const forest=JSON.parse(readFileSync(new URL('../data/original-maps-actors.json',import.meta.url))).maps.find(m=>m.mapId===30);
function setup(id){
  const stage=STAGES[id],units=createBattleUnits(stage,{party:[]});
  const b={stage,units,map:forest,round:1,fieldEffects:[]};
  initTacticalBattle(b,units);
  return {b,unit:id=>units.find(u=>u.id===id),deploy:p=>createBattleUnits({...stage,playerUnits:[p],enemies:[]},{party:[]})[0]};
}
export async function checkPursuitRules(){
  {
    const {b,unit}=setup(69);
    for(const u of b.units.filter(u=>u.side==='player'))assert(computeMoveRange(b,u).every(p=>p.x>3 && p.x<8 && p.y>12 && p.y<16));
    const choji=unit('p_6'),neji=unit('p_11');
    assert(barrierBlocks(b,neji,4,10));
    Object.assign(choji,{x:6,y:13,chakra:0});Object.assign(neji,{x:4,y:13});
    assert(!hitEarthPanel(b,choji,1,true));
    assert(hitEarthPanel(b,choji,1));assert(hitEarthPanel(b,neji,0));
    await pursuitTechnique(b,unit('e_0'),[],{});
    const weak=b.tactical.earthWalls.find(p=>p.panel===1),strong=b.tactical.earthWalls.find(p=>p.panel===0);
    assert.equal(weak.hp,62);assert.equal(strong.hp,152);
    assert(b.tactical.wallRevealed);assert(choji.hp<choji.maxHp);
    assert(hitEarthPanel(b,choji,1));assert(hitEarthPanel(b,choji,1));
    assert.equal(weak.hp,0);assert.equal(b.map.terrainRows[12][6],0);assert.equal(forest.terrainRows[12][5],0);
    assert(!barrierBlocks(b,neji,4,10));
    assert.equal(battleOutcome(b),null);
    choji.y=5;neji.y=6;assert.equal(battleOutcome(b),'victory');
    choji.hp=0;assert.equal(battleOutcome(b),'defeat');
  }
  {
    const {b,unit,deploy}=setup(72),s=unit('e_0'),k=unit('p_8'),dog=unit('p_87');
    assert(applyBeastForm(b,k,'two_headed_wolf'));assert.equal(battleOutcome(b),null);
    s.hp=507;advanceTacticalPhases(b);
    const right=unit('e_ukon');assert(right);assert.equal(s.hp+right.hp,507);assert.equal(s.maxHp+right.maxHp,780);
    advanceTacticalPhases(b);assert.equal(b.units.filter(u=>u.id==='e_ukon').length,1);
    b.round=5;let scenes=0;
    const engine={deploy,story:async()=>scenes++};
    const originalMap=b.map;
    b.map={...originalMap,terrainRows:originalMap.terrainRows.map(row=>row.map(()=>15))};
    await pursuitPhase(b,'player',engine);
    assert.equal(scenes,0);assert.equal(unit('p_15'),undefined);
    b.map=originalMap;
    await pursuitPhase(b,'player',engine);await pursuitPhase(b,'player',engine);
    assert.equal(scenes,1);
    assert.equal(unit('p_black_ant').ownerId,'p_15');assert.equal(unit('p_35').ownerId,'p_15');
    assert(unit('p_15').ended);s.hp=0;assert.equal(battleOutcome(b),null);
    right.hp=0;assert.equal(battleOutcome(b),'victory');dog.hp=0;assert.equal(battleOutcome(b),'defeat');
  }
  {
    const {b,unit,deploy}=setup(73);
    assert.equal(b.units.filter(u=>u.actorId===86).length,3);
    const boss=unit('e_0');boss.bound={skill:'shadow_possession',turns:2};
    assert(await pursuitTechnique(b,unit('e_2'),[],{}));
    delete boss.bound;unit('e_1').bound={skill:'shadow_possession',turns:1};
    assert.equal(await pursuitTechnique(b,unit('e_2'),[],{}),false);
    for(const u of b.units.filter(u=>u.actorId===86))u.hp=0;
    assert.equal(battleOutcome(b),null);
    b.round=5;await pursuitPhase(b,'player',{deploy,story:async()=>{}});
    assert.equal(unit('p_84').ownerId,'p_16');assert(unit('p_16').ended);
    boss.hp=481;advanceTacticalPhases(b);assert(boss.skills.includes('dream_flute'));
    boss.bound={skill:'shadow_possession',turns:1};
    pursuitHit(b,unit('p_5'),boss,{id:'shadow_possession'},0);
    pursuitHit(b,unit('p_16'),boss,{id:'beheading_dance'},40);
    assert.equal(battleOutcome(b),null);assert.equal(b.tactical.fluteBoundRound,undefined);
    pursuitHit(b,unit('p_5'),boss,{id:'shadow_possession'},0);
    assert.equal(battleOutcome(b),null);b.round=6;assert.equal(battleOutcome(b),'victory');
  }
  {
    const {b}=setup(73),fresh=createBattleUnits(b.stage,{party:[]});
    b.units=structuredClone(fresh);
    for(const [i,hp] of [0,85,255].entries())Object.assign(b.units.find(u=>u.id==='e_'+(i+1)),{
      id:'beast_'+i,isClone:true,cloneKind:'beast',ownerId:'e_0',aiType:'examSummon',hp,maxHp:340});
    initTacticalBattle(b,fresh,{exam:{index:2,form:'curse-seal-two'}});
    const ogres=b.units.filter(u=>u.actorId===86);
    assert.equal(ogres.length,3);
    assert.deepEqual(ogres.map(u=>[u.id,u.hp,u.maxHp,u.isClone,u.aiType]),[
      ['e_1',0,160,false,'tactical'],['e_2',40,160,false,'tactical'],['e_3',120,160,false,'tactical']]);
    assert.equal(b.tactical.phase,1);assert(b.units.find(u=>u.id==='e_0').skills.includes('dream_flute'));
  }
  return '真实土牢通行与修复、无查破壁、合体护犬、65%分体血量守恒、独立怒鬼及砂援入场';
}
