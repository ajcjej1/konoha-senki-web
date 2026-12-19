import assert from 'node:assert/strict';
import { STAGES } from '../src/data/stages.js';
import { arenaFeatures, arenaTerrain } from '../src/data/arenaTerrain.js';
import { canPassTerrain, computeAttackCells, computeMoveRange } from '../src/core/combatRules.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { SKILLS } from '../src/data/skills.js';

export function checkArenaFootprints() {
  const novice={id:'p',side:'player',hp:100,skills:[],stats:{move:5}};
  for(const [mapId,kind] of [[55,'pillars'],[78,'rocks'],[79,'towers'],[178,'rocks']]) {
    const map=arenaTerrain(mapId,mapId===55?4:5,mapId===55?14:15);
    for(const [x,y] of arenaFeatures[mapId][kind]) {
      assert.equal(canPassTerrain(map.terrainRows[y][x],{skills:['long_jump','tree_walk','water_walk']}),false);
    }
    const [x,y]=arenaFeatures[mapId][kind][0];
    const spot={...novice,x,y:y-1};
    const ray=computeAttackCells({map,units:[spot]},spot,5,{lineOnly:true});
    assert(!ray.some(p=>p.x===x&&p.y>=y));
  }
  const roof=arenaTerrain(79), caster={...novice,id:'e_0',x:3,y:6}, target={...novice,x:3,y:10};
  const board={map:roof,stage:STAGES[67],round:1,units:[target,caster],exam:{}};
  const fireball={...SKILLS.fireball,...board.stage.tactical.skillMods.fireball};
  assert(!tacticalAttackCells(board,caster,fireball).some(p=>p.x===target.x && p.y===target.y),'豪火球穿过水塔');
  const valley=arenaTerrain(78),center={...novice,x:6,y:9};
  const moves=hero=>computeMoveRange({map:valley,units:[hero]},hero);
  assert(!moves(center).some(p=>p.x===5&&p.y===9));
  assert(moves({...center,skills:['water_walk']}).some(p=>p.x===5&&p.y===9));
  assert(moves(center).some(p=>p.x===5&&p.y===8));
  const finals=arenaTerrain(55,4,14);
  for(const [x,y] of arenaFeatures[55].pits) {
    assert.equal(canPassTerrain(finals.terrainRows[y][x],novice),false);
    assert.equal(canPassTerrain(finals.terrainRows[y][x],{skills:['long_jump']}),true);
  }
  for(const id of [67,76]) {
    const stage=STAGES[id],map=arenaTerrain(stage.mapId),state={party:[]};
    const board={round:1,stage,map,units:createBattleUnits(stage,state)};
    const lead=board.units[0];
    for(const sign of [-1,1]) {
      let reached=[lead];
      for(let i=0;i<7;i++) {
        const next=new Map();
        for(const p of reached) {
          const from={...lead,x:p.x,y:p.y};
          for(const cell of computeMoveRange({...board,units:[from,...board.units.slice(1)]},from)) {
            if((cell.x-lead.x)*sign>=0) next.set(cell.x+','+cell.y,cell);
          }
        }
        reached=[...next.values()];
      }
      assert(reached.some(p=>(p.x-lead.x)*sign>=2 && p.y<=6),'两翼均能绕到敌后 '+id);
    }
  }
}
