import { batchGuard, batchPriority, batchShadowRange, otherPit } from './batchATactics.js';
import { occupies, barrierBlocks, canPassTerrain, computeAttackCells, computeMoveRange, facingToward, manhattan, predictAttack } from './combatRules.js';
import { getEffectiveSkillStats } from '../data/skills.js';
import { hpAfterDamage } from './tacticalHealth.js';
import { obstacleAt, sealAt } from './fieldRoutes.js';
import { planImpact } from './fieldImpact.js';
import { watchingUnit, pincerPartner } from './formation.js';
import { laneValue, pushValue } from './squadMatch.js';

const directions=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
const point=({x,y})=>({x,y});
const same=(a,b)=>a.x===b.x && a.y===b.y;
const body=(battle,cell,except)=>battle.units.find(u=>u.hp>0 && u.id!==except && occupies(u,cell.x,cell.y));
const opponent=(a,b)=>(a.side==='enemy')!==(b.side==='enemy');
const chargedSkills=new Set(['dark_chidori','spider_bow']);
const charged=(role,id)=>chargedSkills.has(id) || Boolean(id && role.chargedSkill===id);
const controlSkills=new Set(['shadow_possession','spider_web','sand_coffin']);

function blocked(battle,unit,cell) {
  const terrain=battle.map.terrainRows[cell.y]?.[cell.x];
  return terrain==null || terrain===15 || terrain===7 || barrierBlocks(battle,unit,cell.x,cell.y);
}

// Facing 0–3 is north/east/south/west; 4–7 is used only by diagonal projectiles.
export function tacticalRay(battle,origin,facing,range,{ignoreBodies=false,treeDamage=0,fireLine=false}={}) {
  const [dx,dy]=directions[facing] ?? [0,0];
  if (!dx && !dy) return [];
  const cells=[];
  for (let d=1;d<=range;d++) {
    const cell={x:origin.x+dx*d,y:origin.y+dy*d};
    if (blocked(battle,origin,cell)) {
      if (treeDamage && battle.tactical?.obstacles?.some(o=>o.kind==='tree' && same(o,cell))) cells.push(cell);
      break;
    }
    cells.push(cell);
    if (fireLine && body(battle,cell,origin.id)?.waterWallUntil>=battle.round) break;
    if (!ignoreBodies && body(battle,cell,origin.id)) break;
  }
  return cells;
}

// Bresenham grid traversal, excluding origin and including destination.
export function gridLine(from,to) {
  const cells=[];
  let {x,y}=from;
  const dx=Math.abs(to.x-x), dy=-Math.abs(to.y-y);
  const sx=Math.sign(to.x-x), sy=Math.sign(to.y-y);
  let error=dx+dy;
  while (x!==to.x || y!==to.y) {
    const next=2*error;
    if (next>=dy) { error+=dy; x+=sx; }
    if (next<=dx) { error+=dx; y+=sy; }
    cells.push({x,y});
  }
  return cells;
}

// Story skirmishes keep their original ranges. Sight-dependent techniques share
// the tactical grid trace wherever they are equipped, including free battles.
export function battleAttackCells(battle,unit,skill) {
  if (battle.stage?.tactical || skill.requiresLineOfSight || skill.aoeShape==='fan')
    return tacticalAttackCells(battle,unit,skill);
  const cells=computeAttackCells(battle,unit,skill.range??1,skill);
  if (skill.globalMap || !needsSight(battle,skill)) return cells;
  const walls=battle.fieldEffects?.filter(effect=>effect.wallPlacement);
  return walls?.length || battle.map.route ? cells.filter(cell=>gridLine(unit,cell).every(p=>
    !walls?.some(wall=>same(wall,p)) && !obstacleAt(battle.map,p))) : cells;
}

function needsSight(battle,skill) {
  return skill.requiresLineOfSight || skill.projectileStyle || skill.isProjectile ||
    ['projectile','fire'].includes(skill.effect) ||
    (battle.map.route && (skill.category==='projectile' || (skill.skillId??skill.id)==='fireball'));
}

export function tacticalAttackCells(battle,unit,skill) {
  if(!battle.stage?.tactical || !battle.units.some(u=>u.hp>0 && u.size>1))return singleOriginCells(battle,unit,skill);
  const cells=new Map(),size=unit.size??1;
  for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++) {
    const origin={...unit,x:unit.x+dx,y:unit.y+dy};
    for(const p of singleOriginCells(battle,origin,skill))cells.set(p.x+','+p.y,p);
  }
  const giant=battle.units.find(u=>u.hp>0 && u.size>1 && u.id!==unit.id);
  if(giant && [...cells.values()].some(p=>occupies(giant,p.x,p.y))){
    for(let dy=0;dy<giant.size;dy++)for(let dx=0;dx<giant.size;dx++){
      const p={x:giant.x+dx,y:giant.y+dy};cells.set(p.x+','+p.y,p);
    }
  }
  return [...cells.values()];
}

// A three-row fan widens 1 / 3 / 5. An intervening body or solid tile casts a shadow.
export function tacticalFanCells(battle,unit,facing,range) {
  const [dx,dy]=directions[facing],cells=[];
  for (let depth=1;depth<=range;depth++) for (let side=1-depth;side<depth;side++) {
    const cell={x:unit.x+dx*depth-dy*side,y:unit.y+dy*depth+dx*side};
    if (gridLine(unit,cell).every(p=>!blocked(battle,unit,p) && (same(p,cell) || !body(battle,p,unit.id)))) cells.push(cell);
  }
  return cells;
}

function singleOriginCells(battle,unit,skill) {
  // In the forest duel the controller and Crow have separate actions. Check
  // their real thread at the candidate position and again after movement.
  if (battle.stage?.id===59 && unit.id==='e_0' && (skill.skillId??skill.id)==='puppet_jutsu') {
    const role=battle.stage.tactical.roles[unit.id];
    const crow=battle.units.find(u=>u.id===role.puppetId);
    if (unit.bound || unit.insectSeal || crow?.bound || crow?.insectSeal ||
        battle.tactical?.puppetDisabledUntil>=battle.round || !lineViable(battle,unit,crow,role.controlRange)) return [];
  }
  const range=Math.min(batchShadowRange(battle,unit,skill),unit.darknessUntil>=battle.round ? 2 : Infinity);
  if (skill.aoeShape==='fan') return [0,1,2,3].flatMap(facing=>tacticalFanCells(battle,unit,facing,range));
  if (skill.lineOnly || skill.diagonal) {
    const count=skill.diagonal ? 8 : 4;
    return directions.slice(0,count).flatMap((_,facing)=>tacticalRay(battle,unit,facing,range,
      {ignoreBodies:skill.pierceLine,treeDamage:skill.treeDamage,fireLine:(skill.id??skill.skillId)==='fire_dragon_flame'}));
  }
  const cells=computeAttackCells(battle,unit,range,skill);
  if(battle.stage?.id===56 && (skill.id??skill.skillId)==='shadow_possession'){
    const exit=otherPit(battle,unit);
    const visible=(origin,p)=>gridLine(origin,p).every(q=>!blocked(battle,unit,q) && (same(q,p) || !body(battle,q,unit.id)));
    const part=cells.filter(p=>visible(unit,p));
    if(exit)part.push(...[exit,...computeAttackCells(battle,exit,range,skill)].filter(p=>visible(exit,p)));
    return [...new Map(part.map(p=>[p.x+','+p.y,p])).values()];
  }
  if (battle.stage?.tactical?.effects?.[skill.skillId ?? skill.id]?.pull) {
    return cells.filter(cell=>manhattan(unit,cell)<2 || tacticalPullLanding(battle,unit,body(battle,cell,unit.id) ?? {...unit,...cell}));
  }
  const requiresSight = needsSight(battle,skill);
  if (skill.globalMap || !requiresSight) return cells;
  return cells.filter(cell=>gridLine(unit,cell).every(p=>!blocked(battle,unit,p) && (same(p,cell) || !body(battle,p,unit.id))));
}

export function tacticalPullLanding(battle,source,target) {
  if (manhattan(source,target)!==2) return null;
  const steps=[{x:source.x+Math.sign(target.x-source.x),y:source.y},
    {x:source.x,y:source.y+Math.sign(target.y-source.y)}];
  return steps.find(p=>manhattan(p,source)===1 && !body(battle,p,source.id) && !blocked(battle,source,p) &&
    canPassTerrain(battle.map.terrainRows[p.y][p.x],target) && !barrierBlocks(battle,target,p.x,p.y)) ?? null;
}

export function puppetThreadCells(battle,controller,puppet) {
  if (!controller?.hp || !puppet?.hp) return [];
  return gridLine(controller,puppet).slice(0,-1);
}

export function interruptTacticalCharge(battle,unit) {
  const charges=battle.tactical?.charges;
  if (!charges?.[unit.id]) return false;
  delete charges[unit.id];
  return true;
}

function tacticalState(battle) {
  const state=battle.tactical??={};
  state.units??={};
  state.charges??={};
  return state;
}

function readSkill(unit,id,io) {
  return io.skill ? io.skill(unit,id) : getEffectiveSkillStats(id,unit.skillRanks?.[id]??0);
}

function knownSkills(battle,unit,role,io) {
  const spec=battle.stage.tactical, index=battle.tactical?.phase ?? 0;
  const phases=unit.id===(spec.bossId ?? 'e_0') ? spec.phases ?? [] : [];
  const unlocked=phases.slice(0,index).flatMap(phase=>phase.skills ?? []);
  const locked=phases.slice(index).flatMap(phase=>phase.skills ?? []);
  return [...new Set([...(role.skills ?? unit.skills ?? []),...unlocked,'combo'])].filter(id=>!locked.includes(id) && !role.scriptedSkills?.includes(id)).map(id=>{
    // Follow a close exchange with the existing technique. Preserve a turn
    // to cut the thread, and never channel chakra for an unavailable puppet.
    if (id==='puppet_jutsu' && battle.stage.id===59 &&
        (!role.puppetId || battle.tactical?.units?.[unit.id]?.lastSkill!=='combo' ||
         battle.tactical?.puppetDisabledUntil>=battle.round || unit.insectSeal)) return null;
    // The first fireball gives the player time to break the next straight
    // firing line on the roof. Keep the Valley duel's skill pool separate.
    if (id==='dragon_fire' && battle.stage.id===67 &&
        battle.tactical?.units?.[unit.id]?.lastSkill!=='fireball') return null;
    const skill=readSkill(unit,id,io);
    return skill && {...skill,id,skillId:id,skillName:skill.name};
  }).filter(Boolean);
}

const offensiveSkill = skill => skill.category !== 'heal' && (skill.power > 0 || controlSkills.has(skill.id));

function currentSkills(unit,skills,io) {
  return skills.filter(skill=>unit.chakra>=(skill.chakraCost??0) && unit.hp>(skill.hpCost??0)
    && (!io.canUse || io.canUse(unit,skill)));
}

function currentRole(battle,unit) {
  const spec=battle.stage.tactical;
  let role=spec?.roles?.[unit.id];
  for (const phase of (spec?.phases ?? []).slice(0,battle.tactical?.phase ?? 0)) {
    if (phase.roles?.[unit.id]) role={...role,...phase.roles[unit.id]};
  }
  // With no puppet left to control, close in with the controller's own attacks.
  if (role?.puppetId && !battle.units.some(u=>u.id===role.puppetId && u.hp>0)) {
    return {...role,archetype:'duelist',puppetId:null};
  }
  return role;
}

export function tacticalThreatCells(battle,unit,moves=computeMoveRange(battle,unit),io={}) {
  if (unit.hp<=0 || unit.bound) return [];
  const state=battle.tactical??{};
  const charge=state.charges?.[unit.id];
  if (charge) {
    const ray=same(charge.origin,unit)?tacticalRay(battle,{...unit,...charge.launch},charge.facing,charge.range):[];
    if (io.reach) {
      const skill=readSkill(unit,charge.skillId,io);
      if (skill) for(const cell of ray)io.reach(cell,unit,skill,true);
    }
    return ray;
  }
  const role=currentRole(battle,unit) ?? {};
  const controller=role.controllerId && battle.units.find(u=>u.id===role.controllerId);
  if (role.controllerId && (!controller?.hp || controller.bound || controller.insectSeal || state.puppetDisabledUntil>=battle.round
    || !lineViable(battle,controller,unit,role.controlRange??4))) return [];
  const cells=new Map();
  const known=knownSkills(battle,unit,role,io).filter(skill=>offensiveSkill(skill) && !charged(role,skill.id));
  const skills=currentSkills(unit,known,io);
  const rooted=unit.fixed || state.units?.[unit.id]?.anchoredUntil>=battle.round;
  for (const cell of rooted?[unit]:[unit,...moves.filter(p=>!same(unit,p))]) {
    const source={...unit,...point(cell)};
    if (controller && !lineViable(battle,controller,source,role.controlRange??4)) continue;
    if (io.landing && !same(unit,cell) && !io.landing(source,unit)) continue;
    const available=io.landing?currentSkills(source,known,io):skills;
    for (const skill of available) for (const p of tacticalAttackCells(battle,source,skill)) {
      if (role.archetype==='duelist' && skill.id==='fireball' && manhattan(source,p)<2) continue;
      io.reach?.(p,source,skill,false);
      cells.set(p.x+','+p.y,p);
    }
  }
  return [...cells.values()];
}

function lineViable(battle,controller,puppet,range) {
  if (!controller?.hp || !puppet?.hp || manhattan(controller,puppet)>range) return false;
  return puppetThreadCells(battle,controller,puppet).every(cell=>{
    const occupant=body(battle,cell,controller.id);
    return !blocked(battle,controller,cell) && (!occupant || !opponent(controller,occupant));
  });
}

function placementScore(battle,unit,role,target,cell) {
  const distance=manhattan(cell,target);
  const back=facingToward(cell,target)===target.facing;
  let score=-.45*manhattan(unit,cell)+batchPriority(battle,role,target);
  if(battle.stage.squadMatch) {
    if (pincerPartner(battle,{...unit,...point(cell)},target)) score+=14;
    if (!same(cell,unit) && watchingUnit(battle,unit,cell)) score-=20;
    score+=laneValue(battle,unit,role,cell);
  }
  if (sealAt(battle,unit,cell)) score+=Math.min(2,unit.maxChakra-unit.chakra)*3;
  if(role.flankPartner && distance<=2){
    const partner=battle.units.find(other=>other.id===role.flankPartner && other.hp>0);
    if(partner && manhattan(partner,target)<=2 && facingToward(target,partner)===(facingToward(target,cell)+2)%4)score+=12;
  }
  if (role.archetype==='skirmisher') score-=7*Math.abs(distance-(role.preferredRange??4));
  else if (role.puppetId) {
    const puppet=battle.units.find(u=>u.id===role.puppetId);
    score-=3*Math.abs(distance-(role.preferredRange??4));
    if (puppet?.hp>0) score+=lineViable(battle,{...unit,...cell},puppet,role.controlRange??4)?13:-16;
  } else {
    score+=back ? 8 : 0;
    score-=2*Math.abs(distance-1);
    if (role.controllerId) {
      const controller=battle.units.find(u=>u.id===role.controllerId);
      if (!lineViable(battle,controller,{...unit,...cell},role.controlRange??4)) score-=45;
    }
  }
  return score;
}

function interruptReach(battle,targets) {
  const threatened=new Set();
  const spec=battle.stage.tactical;
  for (const target of targets) for (const id of target.skills??[]) {
    if (!spec.effects?.[id]?.interrupt) continue;
    const skill={...getEffectiveSkillStats(id,target.skillRanks?.[id]),...spec.skillMods?.[id],id};
    if (target.chakra<(skill.chakraCost??0) || target.hp<=(skill.hpCost??0) || target.bound && !skill.canUseWhileBound) continue;
    for (const p of tacticalAttackCells(battle,target,skill)) threatened.add(p.y*battle.map.width+p.x);
  }
  return threatened;
}

function firingPositionScore(battle,unit,cell,target,targets,range,interrupts) {
  const separation=manhattan(cell,target);
  const nearest=Math.min(...targets.map(other=>manhattan(cell,other)));
  const ideal=Math.min(range,4);
  // A charged shot must hold this square for a whole player turn. A rear melee square is no advantage here.
  return 4*Math.min(separation,ideal)-Math.max(0,separation-ideal)
    -.45*manhattan(unit,cell) - (nearest===1 ? 26 : 0)
    - (interrupts.has(cell.y*battle.map.width+cell.x) ? 22 : 0);
}

function chooseMove(battle,unit,role,targets,skills,memory,allowMove) {
  if (role.archetype==='skirmisher') {
    const range=Math.max(1,...skills.filter(s=>offensiveSkill(s) && !charged(role,s.id)).map(s=>s.range??1));
    role={...role,preferredRange:Math.min(role.preferredRange??4,range)};
  }
  const anchor=unit.fixed || unit.bound || role.archetype==='warden' && memory.anchoredUntil>=battle.round;
  const cells=allowMove && !anchor ? [unit,...computeMoveRange(battle,unit)] : [unit];
  const low=unit.hp<=unit.maxHp*(role.phaseHp??.6);
  const mayCharge=low && (memory.chargeReadyRound??0)<=battle.round && skills.some(s=>charged(role,s.id));
  const interrupts=mayCharge ? interruptReach(battle,targets) : null;
  let best=null;
  for (const cell of cells) {
    const source={...unit,...point(cell)};
    const attacks=skills.filter(offensiveSkill).map(skill=>{
      if (charged(role,skill.id)) {
        if (!low || (memory.chargeReadyRound??0)>battle.round) return null;
        skill={...skill,lineOnly:true,range:role.lineRange??5};
      }
      return {skill,cells:tacticalAttackCells(battle,source,skill)};
    }).filter(Boolean);
    for (const target of targets) {
      const position=placementScore(battle,unit,role,target,cell);
      if (!best || position>best.score) best={cell,target,score:position};
      for (const attack of attacks) {
        const {skill}=attack;
        if (!attack.cells.some(p=>same(p,target)) || skill.requiresBind && target.bound?.skill!==skill.requiresBind) continue;
        // On the roof Sasuke should keep a tile of space for both fire
        // techniques, instead of lining himself up against a water tank.
        const rangedFire=skill.id==='fireball' || battle.stage.id===67 && skill.id==='dragon_fire';
        if (role.archetype==='duelist' && rangedFire && manhattan(cell,target)<2) continue;
        if (skill.bindTurns && target.bound && !skill.power) continue;
        const prediction=predictAttack(battle,source,target,battle.stage.squadMatch?skill:{...skill,soloAttack:true});
        const placement=charged(role,skill.id)
          ? firingPositionScore(battle,unit,cell,target,targets,skill.range,interrupts)
          : position;
        let score=placement+15+Math.min(target.hp,prediction.totalDamage)*prediction.accuracy/100;
        if (battle.map.route && prediction.totalDamage>0 && (battle.stage.squadMatch || prediction.totalDamage<target.hp)) {
          const impact=planImpact(battle,source,target,skill);
          if (impact?.contact && prediction.totalDamage<target.hp) score+=Math.min(12,impact.bonus)*prediction.accuracy/100;
          if (battle.stage.squadMatch) {
            const damage=prediction.totalDamage+(impact?.bonus??0);
            score+=pushValue(battle,unit,cell,target,impact,damage)*prediction.accuracy/100;
          }
        }
        if (skill.chakraDrain && target.chakra>0) score+=4;
        if ((skill.bindTurns && !target.bound) || (skill.poison && !target.poison)) score+=7;
        if (charged(role,skill.id)) score+=70;
        if (skill.id===memory.lastSkill && skill.id!=='combo') score-=10;
        score-=Math.max(0,(skill.chakraCost??0)-unit.chakra/3)*2;
        // When both moves connect, value the technique, especially after a
        // basic hit. Preserve the charge window, phase locks and lethal moves.
        if (battle.map.route && skill.chakraCost>0 && !charged(role,skill.id)) {
          score+=skill.category==='ninjutsu' ? 17 : 6;
          if (memory.lastSkill==='combo') score+=8;
          // Pin down close pursuers before retreating. A fresh web also
          // gives the target a chance to send chakra back along the thread.
          if (battle.stage.tactical.effects?.[skill.id]?.web && skill.bindTurns &&
              !target.bound && memory.lastSkill!==skill.id) score+=manhattan(unit,target)<=2 ? 14 : 4;
          if (memory.lastSkill===skill.id && memory.previousSkill===skill.id) score-=20;
        }
        if (role.puppetId && battle.units.some(u=>u.id===role.puppetId && u.hp>0)) score-=18;
        if (score>best.score) best={cell,target,skill,score};
      }
    }
  }
  if (!best.skill && allowMove && !anchor && !role.puppetId && !battle.stage.squadMatch) {
    const next=approachFiringPosition(battle,unit,best.target,cells,skills,role);
    if (next) best.cell=next;
  }
  return best;
}

// Search backwards from firing squares, so a melee fighter can go around a wall even when
// the first step temporarily increases its distance to the target.
export function approachFiringPosition(battle,unit,target,moves,skills,role) {
  const key=p=>p.y*battle.map.width+p.x;
  const open=p=>canPassTerrain(battle.map.terrainRows[p.y]?.[p.x],unit) && !barrierBlocks(battle,unit,p.x,p.y) && !body(battle,p,unit.id);
  const queue=[], distance=new Map();
  function add(p,d) {
    const id=key(p);
    if (!distance.has(id) && open(p)) {distance.set(id,d);queue.push(p);}
  }
  const reverse={...unit,...point(target)};
  for (const skill of skills.filter(s=>offensiveSkill(s) && !charged(role,s.id)))
    for (const p of tacticalAttackCells(battle,reverse,skill)) add(p,0);
  for (let i=0;i<queue.length;i++) {
    const p=queue[i],d=distance.get(key(p))+1;
    for (const [dx,dy] of directions.slice(0,4)) add({x:p.x+dx,y:p.y+dy},d);
  }
  const controller=role.controllerId && battle.units.find(u=>u.id===role.controllerId);
  const reachable=moves.filter(p=>distance.has(key(p)) && (!controller || lineViable(battle,controller,{...unit,...point(p)},role.controlRange??4)));
  return reachable.sort((a,b)=>distance.get(key(a))-distance.get(key(b)) || manhattan(unit,a)-manhattan(unit,b))[0];
}

async function resolveCharge(battle,enemy,targets,charge,io) {
  interruptTacticalCharge(battle,enemy);
  if (enemy.bound || !same(enemy,charge.origin)) return;
  const skill=readSkill(enemy,charge.skillId,io);
  if (!skill) return;
  const ray=tacticalRay(battle,{...enemy,...charge.launch},charge.facing,charge.range);
  const occupant=ray.map(cell=>body(battle,cell,enemy.id)).find(Boolean);
  const action={...skill,skillId:charge.skillId,skillName:skill.name,chakraCost:0,hpCost:0,lockFacing:true};
  if (io.canUse && !io.canUse(enemy,action)) return;
  enemy.facing=charge.facing;
  if (occupant && opponent(enemy,occupant)) await io.attack(enemy,occupant,action);
  else await io.scene(enemy,action,{target:targets[0],hit:false,damage:0,missLabel:'避开射线'});
}

async function prepareCharge(battle,enemy,choice,role,memory,io) {
  const {skill,target}=choice;
  const beforeCaster={hp:enemy.hp,chakra:enemy.chakra};
  let launch=point(enemy);
  if(enemy.size>1){
    const origins=[];
    for(let dy=0;dy<enemy.size;dy++)for(let dx=0;dx<enemy.size;dx++)origins.push({x:enemy.x+dx,y:enemy.y+dy});
    launch=origins.sort((a,b)=>manhattan(a,target)-manhattan(b,target)).find(p=>
      tacticalRay(battle,{...enemy,...p},facingToward(p,target),role.lineRange??5).some(c=>same(c,target)))??launch;
  }
  const facing=facingToward(launch,target);
  enemy.facing=facing;
  enemy.chakra-=skill.chakraCost??0;
  enemy.hp-=skill.hpCost??0;
  const range=role.lineRange??5;
  battle.tactical.charges[enemy.id]={skillId:skill.id,origin:point(enemy),...(enemy.size>1?{launch}:{}),facing,range,round:battle.round,
    cells:tacticalRay(battle,{...enemy,...launch},facing,range,{ignoreBodies:true})};
  memory.chargeReadyRound=battle.round+(role.chargeCooldown??3);
  await io.scene(enemy,{...skill,skillName:skill.name+' · 蓄力'},{beforeCaster,effect:'support',jutsu:true});
}

function rechargePlan(battle,unit,role,skills,targets,memory) {
  const low=unit.hp<=unit.maxHp*(role.phaseHp??.6);
  const finisher=low && skills.find(s=>charged(role,s.id));
  const ordinary=skills.filter(s=>offensiveSkill(s) && !charged(role,s.id));
  const wanted=finisher ? finisher.chakraCost : Math.max(0,...ordinary.map(s=>s.chakraCost??0));
  const reserveHp=Math.max(hpAfterDamage(battle,unit,unit.hp,1),Math.floor(unit.maxHp*(battle.stage.tactical.finishAt??0))+1);
  const amount=Math.min(Math.max(0,wanted-unit.chakra),unit.maxChakra-unit.chakra,Math.floor((unit.hp-reserveHp)/15));
  if (amount<=0 || memory.rechargedRound===battle.round-1) return null;
  const distance=p=>Math.min(...targets.map(t=>manhattan(p,t)));
  const canMove=!unit.fixed && !unit.bound && !(memory.anchoredUntil>=battle.round);
  const cells=canMove?[unit,...computeMoveRange(battle,unit)]:[unit];
  const safe=cells.filter(p=>!role.controllerId || lineViable(battle,battle.units.find(u=>u.id===role.controllerId),{...unit,...point(p)},role.controlRange??4));
  const [cell]=battle.stage.squadMatch
    ? safe.map(p=>({p,value:laneValue(battle,unit,role,p)+Math.min(4,distance(p))}))
      .sort((a,b)=>b.value-a.value).map(o=>o.p)
    : safe.sort((a,b)=>Math.min(4,distance(b))-Math.min(4,distance(a)) || manhattan(unit,a)-manhattan(unit,b));
  if (!cell || distance(cell)<2 || !finisher && ordinary.some(s=>s.id!=='combo' && s.chakraCost<=unit.chakra)) return null;
  return {cell,amount};
}

export async function runTacticalEnemy(battle,enemy,targets,io) {
  const role=currentRole(battle,enemy);
  if (!role) return false;
  const state=tacticalState(battle);
  const memory=state.units[enemy.id]??={};
  if (memory.actedRound===battle.round || enemy.hp<=0) return true;
  memory.actedRound=battle.round;
  const charge=state.charges[enemy.id];
  if (charge) {
    await resolveCharge(battle,enemy,targets,charge,io);
    return true;
  }
  if (enemy.bound) return true;
  if (await battle.stage.tactical.enemyTechnique?.(battle,enemy,targets,io)) return true;
  if (io.encounterTechnique && await io.encounterTechnique(enemy,io)) return true;
  if (role.controllerId || role.puppetId) {
    const controller=role.controllerId?battle.units.find(u=>u.id===role.controllerId):enemy;
    const puppet=role.puppetId?battle.units.find(u=>u.id===role.puppetId):enemy;
    if (puppet?.hp>0 && !lineViable(battle,controller,puppet,role.controlRange??4))
      state.puppetDisabledUntil=Math.max(state.puppetDisabledUntil??0,battle.round);
    if (role.controllerId && (!controller?.hp || controller.bound || controller.insectSeal || state.puppetDisabledUntil>=battle.round)) return true;
  }
  targets=targets.filter(u=>u.hp>0 && opponent(enemy,u));
  if (!targets.length) return true;
  const known=knownSkills(battle,enemy,role,io);
  const skills=currentSkills(enemy,known,io);
  if (io.heal && (memory.healReadyRound??0)<=battle.round) {
    const allies=battle.units.filter(u=>!opponent(enemy,u) && u.hp>0 && u.hp<u.maxHp*.65)
      .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
    for (const skill of skills.filter(s=>s.category==='heal')) {
      const target=allies.find(u=>manhattan(enemy,u)<=(skill.range ?? 1));
      if (target) {
        await io.heal(enemy,target,skill);
        if(role.healCooldown) memory.healReadyRound=battle.round+role.healCooldown;
        return true;
      }
    }
  }
  if(battle.stage.tactical.batchA && await batchGuard(battle,enemy,targets,skills,memory,io))return true;
  const recharge=io.recharge && rechargePlan(battle,enemy,role,known,targets,memory);
  if (recharge) {
    if (!same(enemy,recharge.cell)) {
      await io.move(enemy,recharge.cell.x,recharge.cell.y);
      enemy.moved=true;
    }
    if (battle.destroyed || battle.ending || enemy.hp<=0) return true;
    enemy.facing=facingToward(enemy,targets[0]);
    await io.recharge(enemy,recharge.amount);
    memory.rechargedRound=battle.round;
    return true;
  }
  const origin=point(enemy),startingFacing=enemy.facing;
  const plan=chooseMove(battle,enemy,role,targets,skills,memory,true);
  if (!same(plan.cell,enemy)) {
    const wing=plan.skill?.id==='curse_wing' && manhattan(enemy,plan.cell)>=2;
    if (wing) enemy.tacticalWingRush=true;
    try {
      await (wing && io.wingMove ? io.wingMove : io.move)(enemy,plan.cell.x,plan.cell.y);
    } finally {
      if (wing) delete enemy.tacticalWingRush;
    }
    enemy.moved=true;
  }
  if (battle.destroyed || battle.ending || enemy.hp<=0) return true;
  const living=targets.filter(u=>u.hp>0);
  if (!living.length) return true;
  // Recheck range, facing, occupancy and chakra from the actual landing, including interrupted movement.
  const choice=chooseMove(battle,enemy,role,living,currentSkills(enemy,known,io),memory,false);
  const desired=facingToward(enemy,choice.target);
  if(enemy.size>1 && (desired+2)%4===startingFacing){
    enemy.facing=(startingFacing+1)%4;
    return true;
  }
  enemy.facing=desired;
  const buff=skills.find(s=>s.category==='self_buff' && !(role.flankGuard && s.id==='rotation') && !enemy.attackBuff && !enemy.defenseBuff);
  const threatened=living.some(t=>manhattan(enemy,t)<=2);
  if (buff && (memory.buffReadyRound??0)<=battle.round && !charged(role,choice.skill?.id)
    && (!choice.skill || (threatened && memory.lastSkill && enemy.hp<=enemy.maxHp*.75))) {
    if (buff.id==='sharingan' && io.defend) {
      const beforeCaster={hp:enemy.hp,chakra:enemy.chakra};
      await io.defend(enemy,'sharingan');
      if (enemy.preparedDefense==='sharingan') await io.scene(enemy,buff,{beforeCaster});
    } else await io.self(enemy,buff);
    if (buff.id===role.anchorSkill) memory.anchoredUntil=battle.round+1;
    memory.buffReadyRound=battle.round+4;
    memory.lastSkill=buff.id;
  } else if (choice.skill) {
    if (battle.map.route) memory.previousSkill=memory.lastSkill;
    memory.lastSkill=choice.skill.id;
    if (charged(role,choice.skill.id)) await prepareCharge(battle,enemy,choice,role,memory,io);
    else {
      const rush=choice.skill.id==='curse_wing' && manhattan(origin,enemy)>=2;
      const action=rush ? {...choice.skill,skillName:enemy.hp<=enemy.maxHp*(role.phaseHp??.6)?'俯冲翼击':'咒印翼冲'} : choice.skill;
      await io.attack(enemy,choice.target,action);
    }
  } else if (io.defend && enemy.skills?.includes('substitute') && !enemy.preparedDefense) {
    await io.defend(enemy,'substitute');
  }
  return true;
}
