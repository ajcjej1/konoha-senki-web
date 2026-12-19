import { computeMoveRange, findMovePath, computeAttackCells, facingToward, occupies, predictAttack } from './combatRules.js';
import { tacticalThreatCells, battleAttackCells } from './tacticalAI.js';
import { movementRecovery, sealAt } from './fieldRoutes.js';
import { forecastImpact } from './fieldImpact.js';
import { usesSquadOrders, watchingUnit } from './formation.js';
import { pointChange } from './squadMatch.js';
import { suggestedCast } from './techniqueChoice.js';
import { getEffectiveSkillStats } from '../data/skills.js';
import { hpAfterDamage } from './tacticalHealth.js';

const key=p=>p.x+','+p.y;
const same=(a,b)=>a.x===b.x && a.y===b.y;
const near=(b,u,p)=>b.units.find(v=>v.id!==u.id && v.hp>0 && occupies(v,p.x,p.y));
const basic={id:'combo',name:'近身攻击',power:12,hits:1,range:1};
const strength=skill=>(skill.power??0)*(skill.hits??1)+(skill.bindTurns?20:0);

// Keep one line per opposing unit per cell. Reaching the same cell with
// several techniques or from several origins must never inflate the count.
export function dangerMap(battle,io={},warning=null) {
  const grid=new Map();
  if(!usesSquadOrders(battle))return grid;
  const tile=({x,y})=>{
    const id=x+','+y;
    if (!grid.has(id))grid.set(id,{x,y,foes:[],direct:false,alerts:[]});
    return grid.get(id);
  };
  const alert=(p,name)=>{
    const row=tile(p);
    if(!row.alerts.includes(name))row.alerts.push(name);
  };
  const watched=battle.units.some(u=>u.watch);
  for (const foe of battle.units) {
    if (foe.side!=='enemy' || foe.hp<=0 || foe.aiType==='flee') continue;
    if (foe.grabCells?.length) {
      for(const p of foe.grabCells)alert(p,foe.grabKind==='sweep'?'横扫吸取':'直抓吸取');
      continue;
    }
    if (foe.bound || (foe.actorId===35 && battle.puppetsDisabled))continue;
    const reach=(p,source,skill,charge=false)=>{
      if(battle.map.terrainRows[p.y]?.[p.x]===15)return;
      const unit=near(battle,source,p);
      if (skill.requiresBind && unit?.bound?.skill!==skill.requiresBind) return;
      if (!skill.power && skill.bindTurns && unit?.bound) return;
      if (charge)alert(p,skill.name+'蓄力');
      const row=tile(p),direct=same(source,foe) || charge;
      if(direct)row.direct=true;
      const seen=row.foes.find(f=>f.id===foe.id);
      if (seen && (seen.direct && !direct || seen.direct===direct && seen.power>=strength(skill)))return;
      const info={id:foe.id,name:foe.shortName??foe.name,skill:skill.name,direct,power:strength(skill)};
      if (seen)Object.assign(seen,info);
      else row.foes.push(info);
    };
    const moves=foe.fixed?[]:computeMoveRange(battle,foe);
    const landing=(at,origin)=>{
      if (watched) {
        const path=findMovePath(battle,origin,at.x,at.y);
        if (path.slice(0,-1).some(p=>watchingUnit(battle,origin,p)))return false;
      }
      movementRecovery(battle,at,origin);
      if (sealAt(battle,at))at.chakra=Math.min(at.maxChakra,at.chakra+2);
      return true;
    };
    if (battle.stage.tactical?.roles?.[foe.id]) {
      tacticalThreatCells(battle,foe,moves,{skill:io.skill,canUse:io.canUse,reach,landing});
    } else {
      // Scripted duels have explicit telegraphs in addition to melee range.
      for(const p of [foe,...moves]) {
        const at={...foe,x:p.x,y:p.y};
        if(!same(at,foe) && !landing(at,foe))continue;
        const grab=foe.aiType==='yoroi' && (foe.grabReadyRound??1)<=battle.round;
        for(const q of computeAttackCells(battle,at,1))reach(q,at,basic);
        if(grab)for(const q of computeAttackCells(battle,at,2,{lineOnly:true}))reach(q,at,{name:'可预备吸取'});
      }
    }
  }
  for(const w of [warning,battle.tactical?.areaWarning]) {
    for(const p of w?.cells??[])alert(p,w.name??'招式预警');
  }
  for(const effect of battle.fieldEffects??[]) {
    if(effect.fieldSnare && effect.owner?.side==='enemy')alert(effect,'发束');
  }
  return grid;
}

export function exposureText(cell) {
  if (!cell)return '常规攻击范围外';
  const foes=cell.foes;
  const first=foes.find(f=>f.direct)??foes[0];
  const extra=foes.length>1?'等 '+foes.length+' 人':'';
  const risk=first?first.name+extra+(first.direct?'可直接出招':'移动后可出招'):'';
  return [cell.alerts.join('、'),risk,!cell.alerts.length && first?.skill].filter(Boolean).join(' · ');
}

export function planStep(battle,unit,p,io) {
  if (!usesSquadOrders(battle) || !unit || !unit.hp || unit.ended || unit.bound || unit.moved || unit.heldByYoroi ||
      battle.exam?.shadowLink || battle.exam?.deadline || same(unit,p))return null;
  const path=findMovePath(battle,unit,p.x,p.y);
  if (!path.length || near(battle,unit,p))return null;
  const moved={...unit,x:p.x,y:p.y,moved:true,facing:facingToward(path.at(-2)??unit,p),moveOrigin:null};
  const board={...battle,units:battle.units.map(u=>u===unit?moved:u)};
  const recovered=movementRecovery(board,moved,unit);
  const available=sealAt(board,moved)?Math.min(2,moved.maxChakra-moved.chakra):0;
  const cast=suggestedCast(board,moved,io)?.skill;
  const option=cast && !cast.power && cast.bindTurns ? cast.name+' · 定身 '+cast.bindTurns+' 回合' :
    cast && ['heal','summon_clone'].includes(cast.category) ? '可用'+cast.name : '';
  const attacks=[];
  if (cast?.power>0 && ['ninjutsu','taijutsu','projectile'].includes(cast.category))attacks.push(cast);
  const regular=unit.skills?.includes('combo') && (io.read??getEffectiveSkillStats)('combo',unit.skillRanks?.combo??0);
  if(regular && io.canUse(moved,regular))attacks.push(regular);
  let strike=null;
  for(const skill of attacks) {
    const action={...skill,skillId:skill.id,isProjectile:Boolean(skill.isProjectile||skill.lineOnly||skill.diagonal)};
    const cells=battleAttackCells(board,moved,action);
    for(const u of board.units) {
      if(u.side!=='enemy'||!u.hp || !cells.some(c=>occupies(u,c.x,c.y)) ||
        skill.requiresBind && u.bound?.skill!==skill.requiresBind) continue;
      const target=u.maskedMaxHp?{...u,hp:u.maskedMaxHp,maxHp:u.maskedMaxHp}:u;
      const pred=predictAttack(board,moved,target,action);
      const impact=forecastImpact(board,moved,target,action,pred.totalDamage,false);
      const loss=target.preemptiveHeal?Math.ceil(pred.totalDamage/2):pred.totalDamage;
      const damage=impact?.total??(target.hp-hpAfterDamage(board,target,loss,!board.stage.tactical && board.stage.exam && !board.stage.exam.ko?1:0));
      if(strike && strike.damage>=damage || !damage)continue;
      const direction=(facingToward(moved,target)-target.facing+4)%4;
      strike={id:skill.id,skill:skill.id==='combo'?'普攻':skill.name,name:target.shortName??target.name,
        x:target.x,y:target.y,angle:['背击','侧击','正面','侧击'][direction],
        damage,bonus:impact?.extra??0,pincer:pred.pincer,accuracy:pred.accuracy};
    }
  }
  return {board,step:{x:p.x,y:p.y,path,steps:path.length,chakra:moved.chakra,recovered,available,option,
    order:pointChange(board,unit,unit,p),strike}};
}

export function riskAt(grid,p) {
  return grid?.get(key(p));
}
