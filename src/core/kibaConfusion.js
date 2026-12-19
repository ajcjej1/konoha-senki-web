import { computeMoveRange, manhattan } from './combatRules.js';
import { SKILLS } from '../data/skills.js';
import { AKAMARU_ID, akamaruUnit } from './kibaDuel.js';

export function isThreeKibaMelee(battle) {
  if (!battle.stage?.exam?.kibaDuel || !battle.exam?.beastClone) return false;
  const fighters=battle.units.filter(unit=>unit.hp>0 && unit.visualActorId===8);
  return fighters.some(u=>u.actorId===1 && u.side==='player' && !u.isClone && u.disguiseTurns>0)
    && fighters.some(u=>u.actorId===8 && u.side==='enemy' && u.id!==AKAMARU_ID && !u.isClone)
    && fighters.some(u=>u.id===AKAMARU_ID && u.side==='enemy');
}

function chase(battle, attacker, candidates) {
  const cells=[attacker,...computeMoveRange(battle,attacker)];
  const plans=candidates.map(target=>{
    const [cell]=cells.filter(p=>manhattan(p,target)>0).sort((a,b)=>
      manhattan(a,target)-manhattan(b,target) || manhattan(a,attacker)-manhattan(b,attacker));
    return {cell,target,distance:manhattan(cell,target)};
  });
  // Prefer a reachable opponent, then the closest body. The incoming order settles an exact tie.
  return plans.sort((a,b)=>Number(b.distance===1)-Number(a.distance===1)
    || manhattan(attacker,a.target)-manhattan(attacker,b.target) || a.distance-b.distance)[0];
}

export async function runKibaConfusion(battle,kiba,naruto,{move,attack}) {
  if (!isThreeKibaMelee(battle)) return false;
  if (battle.exam.interrupted || battle.exam.guard) return true;
  const dog=akamaruUnit(battle);
  for (const attacker of [kiba,dog]) {
    if (battle.ending || battle.destroyed || !isThreeKibaMelee(battle)) break;
    if (attacker.bound) continue;
    const partner=attacker===kiba ? dog : kiba;
    const candidates=(battle.round%2===0)===(attacker===kiba) ? [partner,naruto] : [naruto,partner];
    const plan=chase(battle,attacker,candidates);
    if (manhattan(attacker,plan.cell)>0) await move(attacker,plan.cell.x,plan.cell.y);
    if (battle.ending || battle.destroyed || manhattan(attacker,plan.target)!==1) continue;
    await attack(attacker,plan.target,{...SKILLS.combo,skillId:'combo',skillName:'混战 · 近身出拳',soloAttack:true},{finishTurn:false});
  }
  return true;
}
