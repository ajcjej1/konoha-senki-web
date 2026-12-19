import { ACTORS } from '../data/actors.js';
import { barrierBlocks, canPassTerrain, computeAttackCells } from './combatRules.js';
import { faceDeploymentOpponent } from './deploymentFacing.js';

export function openSummonCells(battle,owner,range) {
  return computeAttackCells(battle,owner,range).filter(({x,y})=>
    canPassTerrain(battle.map.terrainRows[y][x],owner) && !barrierBlocks(battle,owner,x,y) &&
    !battle.units.some(unit=>unit.hp>0 && unit.x===x && unit.y===y));
}

export function beastStats(owner,actorId,hp=Math.max(1,Math.floor(owner.maxHp*.45))) {
  return {...owner.stats,hp,chakra:5,move:actorId===81?2:3,attack:Math.round(owner.stats.attack*.8)};
}

export function placeBeast(battle,owner,actorId,cell,summonHp) {
  const actor=ACTORS[actorId];
  const stats=beastStats(owner,actorId,summonHp);
  const hp=stats.hp;
  const beast={id:'beast_'+(++battle.cloneSerial),ownerId:owner.id,actorId,visualActorId:actorId,
    name:actor.name,shortName:actor.shortName,side:owner.side,level:owner.level,stats,hp,maxHp:hp,chakra:5,maxChakra:5,
    x:cell.x,y:cell.y,facing:owner.facing,fixed:false,moved:true,ended:true,isClone:true,cloneKind:'beast',
    aiType:'chase',skills:[...actor.initialSkills],skillRanks:{},gear:[]};
  if (battle.stage && !battle.stage.free && !battle.stage.practice) faceDeploymentOpponent(beast,battle.units);
  battle.units.push(beast);
  return beast;
}

export function ensureStorySummons(battle) {
  const spec=battle.stage.exam;
  const expected=[...(spec.enemySummons ?? []),...spec.steps.slice(0,battle.exam.index).flatMap(step=>step.enemySummons ?? [])];
  if (!expected.length) return false;
  const master=battle.units.find(u=>u.side==='enemy' && !u.isClone);
  const objectives=spec.steps.flatMap(step=>step.cells);
  let spawned=false;
  for (const actorId of new Set(expected)) {
    const count=expected.filter(id=>id===actorId).length;
    // Include fallen units: loading a save or advancing the objective must not revive them.
    const existing=battle.units.filter(u=>u.ownerId===master.id && u.actorId===actorId).length;
    for(let i=existing;i<count;i++) {
      const cells=openSummonCells(battle,master,3);
      const dest=cells.find(p=>!objectives.some(g=>g.x===p.x && g.y===p.y)) ?? cells[0];
      if (!dest) break;
      const beast=placeBeast(battle,master,actorId,dest,spec.summonHp?.[actorId]);
      beast.aiType='examSummon';
      if(count>1) beast.name=beast.shortName=beast.shortName+'·'+(i+1);
      spawned=true;
    }
  }
  return spawned;
}
