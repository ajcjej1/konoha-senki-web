import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES } from '../src/data/stages.js';
import { continuationMaps } from '../src/data/retrievalCampaign.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { battleOutcome, initTacticalBattle, recordTacticalHit, advanceTacticalPhases } from '../src/core/tacticalEncounter.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { computeMoveRange, occupies, canPassTerrain } from '../src/core/combatRules.js';
import { visibleExamWarning } from '../src/core/examEncounter.js';

const romMaps=JSON.parse(readFileSync(new URL('../data/original-maps-actors.json',import.meta.url),'utf8')).maps;
function field(id) {
  const stage=STAGES[id],map=[...continuationMaps,...romMaps].find(m=>m.mapId===stage.mapId);
  const units=createBattleUnits(stage,{party:[]}),battle={stage,map,units,round:1,fieldEffects:[]};
  initTacticalBattle(battle,units);
  return {battle,player:units[0],foe:units.at(-1),spec:stage.tactical};
}

export async function checkRound3Finale() {
  for (const [id,hp] of [[67,760],[68,720],[74,920],[75,950],[76,860]]) {
    const {battle,player,foe,spec}=field(id);
    assert(spec && !foe.fixed && !battle.stage.exam.steps.length && !battle.stage.exam.attacks.length);
    assert.equal(foe.maxHp,hp);
    assert.equal(battleOutcome(battle),null);
    if (spec.arrivalRound) {
      battle.round=spec.arrivalRound-1;
      foe.hp=Math.floor(hp*spec.finishAt)+1;
      assert.equal(battleOutcome(battle),null);
      battle.round++;assert.equal(battleOutcome(battle),'victory');
      battle.round=1;foe.hp--;assert.equal(battleOutcome(battle),'victory');
    }
    foe.hp=0;assert.equal(battleOutcome(battle),'victory');
    player.hp=0;assert.equal(battleOutcome(battle),'defeat');
  }
  {
    const {battle,foe,player}=field(67);
    Object.assign(foe,{x:4,y:6});Object.assign(player,{x:4,y:9});
    const shot={id:'fireball',range:4,requiresLineOfSight:true};
    assert(!tacticalAttackCells(battle,foe,shot).some(p=>occupies(player,p.x,p.y)));
    assert(!computeMoveRange(battle,player).some(p=>p.x===4 && p.y===8));
    Object.assign(foe,{x:5,y:6});Object.assign(player,{x:5,y:9});
    assert(tacticalAttackCells(battle,foe,shot).some(p=>occupies(player,p.x,p.y)));
  }
  for (const id of [68,76]) {
    const {battle,player,foe,spec}=field(id);
    foe.hp=Math.floor(foe.maxHp*.65);advanceTacticalPhases(battle);
    Object.assign(player,{x:foe.x+1,y:foe.y});
    recordTacticalHit(battle,player,foe,{id:'combo'},15);
    assert(spec.damageModifier(battle,player,foe)<1 && spec.statusHint(battle).includes('东'));
    player.x-=2;assert(spec.damageModifier(battle,player,foe)>1);
  }
  {
    const {battle,foe,spec,player}=field(74);
    const preset=spec.reinforcement;
    const deploy=p=>createBattleUnits({...battle.stage,playerUnits:[p],enemies:[],guests:[]},{party:[]})[0];
    const openGround=(u,p)=>canPassTerrain(battle.map.terrainRows[p.y][p.x],u) && !battle.units.some(t=>t.hp>0 && occupies(t,p.x,p.y));
    const io={deploy,openGround,story:async()=>{}};
    battle.round=3;Object.assign(foe,{x:preset.x,y:preset.y});
    await spec.onPhase(battle,'player',{...io,openGround:()=>false});
    assert(!battle.units.some(u=>u.id==='p_12'));
    await spec.onPhase(battle,'player',io);
    const lee=battle.units.find(u=>u.id==='p_12');
    assert(lee.ended && lee.skills.includes('drunken_fist') && !occupies(foe,lee.x,lee.y));
    battle.units.push({...player,id:'clone',isClone:true,ownerId:player.id,y:5});
    await spec.onPhase(battle,'enemy',io);assert(battle.units.includes(player));
    player.y=10;await spec.onPhase(battle,'enemy',io);
    assert(!battle.units.includes(player) && !battle.units.some(u=>u.ownerId===player.id));
    assert.equal(battleOutcome(battle),null);foe.hp=0;lee.hp=0;assert.equal(battleOutcome(battle),'defeat');
  }
  {
    const {battle,foe,spec}=field(74);
    const fresh=[...battle.units];
    const [oldLee]=createBattleUnits({...battle.stage,playerUnits:[spec.reinforcement],enemies:[]},{party:[]});
    Object.assign(oldLee,{hp:167,skills:['combo','leaf_whirlwind']});
    battle.units=[oldLee,foe];battle.round=5;
    initTacticalBattle(battle,fresh,{exam:{index:2},units:battle.units});
    assert(!battle.units.some(u=>u.id==='p_1'));
    assert(battle.tactical.narutoEscaped && oldLee.skills.includes('drunken_fist'));
    assert.equal(oldLee.hp,167);
  }
  {
    const {battle,foe,spec,player}=field(75),lee=battle.units.find(u=>u.id==='p_12');
    assert.equal(lee.maxHp,250);
    foe.hp=600;advanceTacticalPhases(battle);
    assert(['clematis_vine','clematis','bracken'].every(id=>foe.skills.includes(id)));
    Object.assign(lee,{x:player.x+1,y:player.y});
    player.defenseBuff={source:'shukaku_shield'};
    assert(spec.damageModifier(battle,foe,lee)<.5);
    lee.x+=3;assert.equal(spec.damageModifier(battle,foe,lee),1);
    const hits=[],io={attack:async(e,v,a)=>hits.push([v.id,a]),scene:async()=>{}};
    battle.round=6;assert.equal(await spec.enemyTechnique(battle,foe,[player,lee],io),false);
    battle.round=8;const chakra=foe.chakra;
    assert(await spec.enemyTechnique(battle,foe,[player,lee],io));assert.equal(foe.chakra,chakra-4);
    assert(visibleExamWarning(battle).cells.some(p=>occupies(lee,p.x,p.y)));
    const saved=structuredClone(battle.tactical);
    const escape=computeMoveRange(battle,lee).find(p=>!saved.areaWarning.cells.some(c=>c.x===p.x && c.y===p.y));
    assert(escape);Object.assign(lee,escape);battle.tactical=saved;battle.round++;
    assert(await spec.enemyTechnique(battle,foe,[player,lee],io));
    assert.deepEqual(hits.map(([id])=>id),['p_14']);assert.equal(hits[0][1].chakraCost,0);
    assert.equal(battleOutcome(battle),'victory');lee.hp=0;assert.equal(battleOutcome(battle),'defeat');
  }
  assert.equal(STAGES[76].nextStageId,77);
  return '双塔挡线、换侧破读招、援军受阻重试与本体交棒、早蕨预警续档、护卫和双胜线';
}
