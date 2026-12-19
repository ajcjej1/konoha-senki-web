import { batchHit } from './batchATactics.js';
import { startControl } from './squadMatch.js';
import { initPursuit, pursuitDogFallen, splitTwins } from './round3Pursuit.js';
import { prepareHotelBattle } from './round3Hotel.js';
import { canPassTerrain, barrierBlocks, facingToward, manhattan } from './combatRules.js';
import { puppetThreadCells, tacticalPullLanding } from './tacticalAI.js';
import { SKILLS } from '../data/skills.js';
import {valleyDuel} from '../data/tacticalEncounters.js';

const heroOf = battle => battle.units.find(u=>u.side==='player' && !u.isClone);
export const tacticalBoss = battle => battle.units.find(u=>u.id===(battle.stage.tactical.bossId ?? 'e_0'));

function awakeningConfig(battle,unit){
  if(battle.stage.tactical)return battle.stage.tactical.awakenings?.[unit.id];
  if(!battle.stage.free || (battle.stage.timelineChapter??66)<66)return null;
  const key={1:'p_1',2:'e_0'}[unit.actorId];
  return key?valleyDuel.awakenings[key]:null;
}
export function awakeningStatus(battle,unit) {
  const config=awakeningConfig(battle,unit);
  if (!config || unit.isClone) return null;
  const opponent=battle.stage.free?battle.units.find(u=>u.side!==unit.side && u.actorId===(unit.actorId===1?2:1) && u.battleForm):battle.units.find(u=>u.id===config.opponent);
  const threshold=opponent?.battleForm ? config.afterOpponent : config.at;
  return {config,threshold,ready:unit.hp>0 && !unit.battleForm && (unit.awakeningReady || unit.hp<=unit.maxHp*threshold)};
}

// A clone keeps its own HP, chakra, inventory and turn. Only the owner's form is shared.
export function syncAwakeningSkills(battle,unit) {
  const spec=awakeningConfig(battle,unit);
  if (!spec) return;
  const known=unit.skills.filter(id=>!spec.skills.includes(id));
  const normal=battle.stage.tactical?.roles?.[unit.id]?.skills ?? battle.stage.tactical?.kit?.skills ?? [];
  unit.skills=[...new Set([spec.skill,...normal,...known,...(unit.battleForm===spec.form ? spec.skills : [])])];
  for (const copy of battle.units.filter(u=>u.isClone && u.cloneKind!=='beast' && u.ownerId===unit.id)) {
    copy.battleForm=unit.battleForm;
    copy.skills=unit.side==='enemy' ? ['combo',...unit.skills.filter(id=>SKILLS[id]?.category==='passive_terrain')] : unit.skills.filter(id=>id!==spec.skill);
    if (unit.battleForm) copy.stats={...copy.stats,attack:unit.stats.attack};
  }
}

export function refreshAwakenings(battle) {
  for (const id of Object.keys(battle.stage.tactical?.awakenings ?? {})) {
    const unit=battle.units.find(u=>u.id===id);
    if (unit && awakeningStatus(battle,unit).ready) unit.awakeningReady=true;
  }
}

export function awakenUnit(battle,unit) {
  const status=awakeningStatus(battle,unit);
  if (!status?.ready) return false;
  const {config}=status;
  unit.battleForm=config.form;
  unit.awakeningReady=false;
  unit.stats={...unit.stats,attack:unit.stats.attack+config.attackBonus};
  unit.chakra=battle.stage.tactical?.skillMods?.[config.skill]?.restoreChakraFull
    ? unit.maxChakra : Math.min(unit.maxChakra,unit.chakra+config.restoreChakra);
  syncAwakeningSkills(battle,unit);
  refreshAwakenings(battle);
  return true;
}

export function tacticalLinks(battle) {
  const links=[], state=battle.tactical;
  if (state.threadRevealed) {
    for (const [id,role] of Object.entries(battle.stage.tactical.roles)) {
      if (!role.puppetId) continue;
      const from=battle.units.find(u=>u.id===id && u.hp>0), to=battle.units.find(u=>u.id===role.puppetId && u.hp>0);
      if (from && to) links.push({from,to,color:'#5bccaa',cells:puppetThreadCells(battle,from,to)});
    }
  }
  if (state.web) {
    const from=battle.units.find(u=>u.id===state.web.caster && u.hp>0), to=battle.units.find(u=>u.id===state.web.target && u.hp>0);
    if (from && to) links.push({from,to,color:'#e0ddce',cells:[]});
  }
  return links;
}

export function cutTacticalWeb(battle,unit) {
  if (battle.tactical.web?.target!==unit.id) return;
  delete battle.tactical.web;
  if (unit.bound?.skill==='spider_web') delete unit.bound;
}

function deploymentFits(battle,unit,x,y,occupied) {
  const size=unit.size??1;
  for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++){
    const cx=x+dx,cy=y+dy;
    if(occupied.has(cx+','+cy) || !canPassTerrain(battle.map.terrainRows[cy]?.[cx],unit) || barrierBlocks(battle,unit,cx,cy))return false;
  }
  return true;
}

function reserveDeployment(unit,occupied) {
  const size=unit.size??1;
  for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++)occupied.add((unit.x+dx)+','+(unit.y+dy));
}

export function nearestLegalLanding(battle,unit,occupied) {
  const score = (x,y) => Math.abs(x-unit.x)+Math.abs(y-unit.y);
  let best, distance=Infinity;
  for (let y=0;y<battle.map.height;y++) for (let x=0;x<battle.map.width;x++) {
    const d=score(x,y);
    if (d>=distance || !deploymentFits(battle,unit,x,y,occupied)) continue;
    best={x,y}; distance=d;
  }
  return best;
}

// Recover only milestones that the old EXM command has already committed.
function recoverExamMilestones(battle,old) {
  if (!old) return;
  const {id}=battle.stage, state=battle.tactical;
  const lead=heroOf(battle), boss=tacticalBoss(battle);
  const index=old.index ?? 0;
  if (id===48 && index>0 && boss) {
    const mark=old.marks?.find(m=>m.label==='虫') ?? old.lastPosition;
    state.sealedPalms=[mark && mark.x<boss.x ? '左' : '右'];
  }
  if (id===53 && lead) {
    if (index>=1) lead.unweighted=true;
    if (index>=5 && lead.gateStage==null) { lead.gateStage=1; lead.gateTurns=2; }
  }
  if ((id===53 || id===57) && index>=3 && boss && old.lastPosition)
    state.shellFaces=[facingToward(boss,old.lastPosition)];
  if (id===55 && index>=3) state.rotationRound=battle.round;
  if (id===61 && old.treeHits>0) {
    const sakura=battle.units.find(u=>u.id==='p_3');
    if (sakura) sakura.hp=Math.min(sakura.hp,Math.ceil(sakura.maxHp*(1-Math.min(2,old.treeHits)/2)));
  }
  if (id===62 && index>=5) {
    state.stabilityHits=2;
    if (index>=7 && boss) boss.hp=Math.min(boss.hp,Math.ceil(boss.maxHp*.3));
  }
  if (id===74 && lead?.id==='p_12') {
    state.narutoEscaped=true;
    lead.skills=[...new Set([...lead.skills,...battle.stage.tactical.reinforcement.skills])];
  }
  if (id===75 && old.form==='curse-seal-two' && boss?.hp>0) state.phase=1;
}

export function initTacticalBattle(battle,fresh,resume) {
  const spec=battle.stage.tactical;
  const legacy=resume && !resume.tactical;
  const savedIds=new Set();
  if (legacy) {
    // The EXM relay replaced the lead unit in-place. Start from the suspended roster
    // so that a departed lead, a fallen summon and a living replacement stay distinct.
    const saved=battle.units;
    const remaining=new Set(fresh);
    const aliases=new Map();
    battle.units=saved.map(old=>{
      const sameRole=base=>base.side===old.side && base.actorId===old.actorId;
      const base=[...remaining].find(u=>sameRole(u) && u.id===old.id)
        ?? (old.cloneKind==='beast' && [...remaining].find(u=>sameRole(u) && !u.isClone));
      if (!base) { savedIds.add(old.id); return old; }
      remaining.delete(base);
      savedIds.add(base.id);
      if (base.id!==old.id) aliases.set(old.id,base.id);
      const hp=old.hp>0 ? Math.max(1,Math.round(base.maxHp*old.hp/(old.maxHp || base.maxHp))) : 0;
      return {...base,...old,id:base.id,stats:base.stats,maxHp:base.maxHp,maxChakra:base.maxChakra,
        hp:Math.min(hp,base.maxHp),chakra:Math.min(old.chakra ?? base.chakra,base.maxChakra),
        isClone:base.isClone,cloneKind:base.cloneKind,fixed:base.fixed,isTarget:base.isTarget,
        aiType:base.aiType,skills:base.side==='player'?[...new Set([...base.skills,...(old.skills ?? [])])]:base.skills};
    });
    // During the old rear-guard sequence Naruto, Sakura and Pakkun have left the board.
    const rearGuard=battle.stage.id===58 && saved.some(u=>u.id==='p_5') && resume.exam?.index>=4;
    const lead=fresh.find(u=>u.side==='player');
    const relayed=lead && !saved.some(u=>u.id===lead.id) && saved.some(u=>u.side==='player' && !u.isClone);
    for (const base of remaining) {
      if (base.side==='player' && (rearGuard || (battle.stage.id!==58 && relayed && base===lead))) continue;
      if (!battle.units.some(u=>u.id===base.id)) battle.units.push(base);
    }
    for (const u of battle.units) if (aliases.has(u.ownerId)) u.ownerId=aliases.get(u.ownerId);
    battle.restoredUnitId=id=>aliases.get(id) ?? id;
  }
  battle.tactical=resume?.tactical ? structuredClone(resume.tactical) :
    {version:1,phase:0,hits:0,charges:{},units:{}};
  if (battle.stage.squadMatch) battle.tactical.control??=startControl();
  if (resume?.tactical && !resume.tactical.enemyStatsVersion) {
    for (const base of fresh.filter(u=>u.side==='enemy' && !u.isClone)) {
      const unit=battle.units.find(u=>u.id===base.id);
      if (!unit) continue;
      const ratio=unit.hp / (unit.maxHp || base.maxHp);
      unit.maxHp=base.maxHp;
      unit.hp=unit.hp>0 ? Math.max(1,Math.min(base.maxHp,Math.round(base.maxHp*ratio))) : 0;
      const awakened=spec.awakenings?.[unit.id];
      unit.stats={...unit.stats,hp:base.maxHp,defense:base.stats.defense,
        attack:base.stats.attack+(awakened && unit.battleForm===awakened.form ? awakened.attackBonus : 0)};
    }
  }
  if(spec.hotel) prepareHotelBattle(battle,legacy ? resume.exam : null);
  if (legacy) recoverExamMilestones(battle,resume.exam);
  battle.tactical.enemyStatsVersion=1;
  if(battle.stage.id===62)tacticalBoss(battle).size=2;
  if (legacy && battle.stage.id===58 && resume.exam?.index>=4 && savedIds.has('p_5')) battle.tactical.legacyEscorted=true;
  const leadId=fresh.find(u=>u.side==='player' && !u.isClone)?.id;
  const hero=battle.units.find(u=>u.id===leadId);
  if (hero) {
    hero.skills=[...new Set([...hero.skills,...(spec.kit?.skills ?? [])])];
    if (!resume && !hero.gear.length) hero.gear=[...(spec.kit?.gear ?? [])];
  }
  if (legacy || resume && [55,78,79,178].includes(battle.map?.mapId) && !resume.tactical?.terrainRevision) {
    if (!legacy) for (const unit of battle.units) savedIds.add(unit.id);
    const occupied=new Set();
    const alive=battle.units.filter(u=>u.hp>0).sort((a,b)=>(b.size??1)-(a.size??1));
    // Reserve valid saved positions before placing displaced units or a newly deployed puppet.
    const relocate=alive.filter(u=>{
      if (!savedIds.has(u.id) || !deploymentFits(battle,u,u.x,u.y,occupied))return true;
      reserveDeployment(u,occupied);
      return false;
    }).sort((a,b)=>Number(savedIds.has(b.id))-Number(savedIds.has(a.id)));
    for (const u of relocate) {
      const cell=nearestLegalLanding(battle,u,occupied);
      if (cell && (u.x!==cell.x || u.y!==cell.y)) Object.assign(u,cell,{moveOrigin:null});
      reserveDeployment(u,occupied);
    }
  }
  battle.tactical.terrainRevision=1;
  battle.exam={index:0,marks:[],warning:null,form:battle.tactical.form ?? battle.stage.exam?.initialForm};
  if (battle.stage.id===60) battle.exam.chidoriUses = resume?.exam?.chidoriUses ?? (legacy && resume.exam?.index>=2 ? 2 : 1);
  if (spec.phases?.length && !spec.awakenings) {
    const reached=spec.phases.slice(0,battle.tactical.phase);
    const locked=spec.phases.slice(battle.tactical.phase).flatMap(phase=>phase.skills ?? []);
    const boss=tacticalBoss(battle);
    boss.skills=[...new Set([...boss.skills.filter(id=>!locked.includes(id)),...reached.flatMap(phase=>phase.skills ?? [])])];
    const form=reached.filter(phase=>phase.form).at(-1)?.form;
    if (form) battle.tactical.form=battle.exam.form=form;
  }
  if (spec.awakenings) {
    const oldValley=resume && !resume.tactical?.awakeningVersion &&
      (resume.exam?.form==='valley-duel' || resume.tactical || resume.units?.some(u=>u.skills?.includes('fox_arm')));
    for (const unit of battle.units) {
      const form=spec.awakenings[unit.id];
      if (!form) continue;
      if (oldValley) unit.battleForm=form.form;
      syncAwakeningSkills(battle,unit);
    }
    if (oldValley) battle.tactical.phase=spec.phases.length;
    battle.tactical.awakeningVersion=1;
    refreshAwakenings(battle);
  }
  if(spec.round3)initPursuit(battle,resume,fresh);
}

export function advanceTacticalPhases(battle) {
  const state=battle.tactical, phases=battle.stage.tactical.phases ?? [], boss=tacticalBoss(battle);
  const crossed=[];
  while (boss?.hp>0 && state.phase<phases.length) {
    const next=phases[state.phase];
    if (next.requiresForm ? boss.battleForm!==next.requiresForm : boss.hp>boss.maxHp*next.at && !next.trigger?.(battle)) break;
    const phase=phases[state.phase++];
    if (phase.form) state.form=battle.exam.form=phase.form;
    if (phase.skills) boss.skills=[...new Set([...boss.skills,...phase.skills])];
    crossed.push(phase);
  }
  if(battle.stage.id===72)splitTwins(battle);
  return crossed;
}

export function tacticalObjectiveMet(battle) {
  const spec=battle.stage.tactical, boss=tacticalBoss(battle);
  if (spec.objective) return spec.objective(battle);
  return Boolean(boss) && (boss.hp===0 || battle.tactical.counterFinish ||
    (boss.hp<=boss.maxHp*(spec.finishAt ?? 0) && battle.tactical.hits>=(spec.finishAfterHits ?? 0)));
}

export function battleOutcome(battle) {
  const living = battle.units.filter(u => u.hp > 0 && !u.isClone);
  if (!living.some(u => u.side === 'player')) return 'defeat';
  const {protectActorId, tactical} = battle.stage;
  if (protectActorId && battle.units.some(u => !u.isClone && u.side !== 'enemy' && u.actorId === protectActorId && u.hp <= 0)) return 'defeat';
  if (!tactical) return null;
  if (pursuitDogFallen(battle)) return 'defeat';
  if (tactical.defeated?.(battle)) return 'defeat';
  const evacuated = battle.tactical?.legacyEscorted && battle.stage.id === 58 ? ['p_1','p_3','p_83'] : [];
  if (tactical.mustLiveIds?.some(id => !evacuated.includes(id) && !living.some(u => u.id === id))) return 'defeat';
  return tacticalObjectiveMet(battle) ? 'victory' : null;
}

export function recordTacticalHit(battle,attacker,target,action,damage=1) {
  const spec=battle.stage.tactical, state=battle.tactical, boss=tacticalBoss(battle), hero=heroOf(battle);
  const effect=spec.effects?.[action.skillId ?? action.id] ?? {};
  spec.onHit?.(battle,attacker,target,action,damage);
  if(spec.batchA)batchHit(battle,attacker,target,action,damage);
  const defender=state.units[target.id];
  if (defender?.anchoredUntil && (target.bound || action.defenseDownPct>0 || effect.breakGuard)) {
    delete defender.anchoredUntil;
  }
  if (target===hero && attacker===boss && damage>0) state.lastBossHit=battle.round;
  if (target===boss && attacker.side==='player' && damage>0) {
    state.hits++;
    const counter=spec.counterFinish;
    const flanking=facingToward(target,attacker)!==target.facing;
    if (attacker===hero && counter && (flanking || hero.defenseBuff) && manhattan(attacker,target)===1 && hero.hp<=hero.maxHp*counter.heroHp && state.lastBossHit>=battle.round-1) {
      state.counterHits=(state.counterHits ?? 0)+1;
      if (state.counterHits>=(counter.hits ?? 1)) state.counterFinish=true;
    }
  }
  if (effect.revealThread && (spec.roles[target.id]?.archetype==='puppeteer_pair' || spec.roles[target.id]?.partner)) state.threadRevealed=true;
  if (effect.web) state.web={caster:attacker.id,target:target.id};
  if ((effect.cutWeb || effect.requiresWeb) && state.web?.target===attacker.id) {
    cutTacticalWeb(battle,attacker);
  }
  const charge=state.charges[target.id];
  if (charge && (!target.hp || effect.interrupt || target.bound || manhattan(attacker,target)===1 && facingToward(target,attacker)!==target.facing)) {
    delete state.charges[target.id];
    state.lastInterruption=battle.round;
  }
  if (effect.pull && target.hp>0 && !target.fixed) {
    const cell=tacticalPullLanding(battle,attacker,target);
    if (cell) Object.assign(target,cell);
  }
}
