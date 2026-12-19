import { canCounterGrab, computeAttackCells, facingToward, manhattan, occupies, predictAttack, resolveChainCombo } from './combatRules.js';
import { canWake, palmSide, uppercutReady } from './batchATactics.js';
import { isLateMission } from './lateMission.js';
import { battleAttackCells } from './tacticalAI.js';
import { forecastImpact, impactProfile } from './fieldImpact.js';
import { movementRecovery } from './fieldRoutes.js';

export function activeTechniques(stage) {
  if(stage.squadMatch)return true;
  return !stage.free && !stage.practice && !stage.hotseatPvp && !stage.online && !stage.physicalOnly &&
    !stage.fixedDeployment && !stage.exam?.training && stage.enemies?.length>0 && stage.goal!=='crops' &&
    (stage.standardMission || stage.lateMission);
}

// Both the regular chain menu and its shortcut construct exactly the same
// action. A shortcut must never grant a skill or change the original costs.
export function linkedAttack(first,second) {
  const combo=resolveChainCombo(first.id,second.id);
  if (!combo) return null;
  return {
    ...combo,kind:'attack',source:{skillId:first.id,chainSkill:second.id},
    category:combo.category??first.category,skillId:combo.id,skillName:combo.name+'（连携派生）',
    hits:combo.hits+(first.chainBonusHits??0),chakraCost:(first.chakraCost??0)+(second.chakraCost??0),
  };
}

// The quick slot normally favours damage. In story battles rank an available
// mission action above an unrelated hit without selecting a target for the user.
function missionChoice(battle,unit,foe,skill) {
  const {stage,tactical:t}=battle,id=skill.id;
  if (foe.id!=='e_0' || foe.isClone) return 0;
  switch (stage.id) {
    case 47: return id==='lions_barrage' && canCounterGrab(battle,unit,foe,skill) ? 80 : 0;
    case 48: {
      const palm=palmSide(unit,foe);
      return id==='insect_plug' && palm && !t.sealedPalms?.includes(palm) ? 80 : 0;
    }
    case 49:
      return id==='combo' && battle.exam.index===3 && (foe.hp<foe.maxHp || battle.exam.finalExchangeReady) ? 100 : 0;
    case 53:
      return ['front_lotus','hidden_lotus'].includes(id) && (t.shellFaces?.length>=2 || foe.hp<=foe.maxHp*.65) ? 80 : 0;
    case 55:
      if (id==='combo' && uppercutReady(battle,unit,foe)) return 100;
      return id==='uzumaki_barrage' && !foe.rotationTurns ? 25 : 0;
    case 56: return id==='shadow_possession' && !foe.bound ? 80 : 0;
    case 57:
      return id==='sasuke_chidori' && facingToward(foe,unit)!==foe.facing && t.phase>0 ? 80 : 0;
    case 59:
      if (id==='insect_plug' && !foe.insectSeal && t.units?.[foe.id]?.lastSkill==='combo' &&
          battle.units.some(u=>u.id==='e_1' && u.hp>0)) return 40;
      if (id==='insect_sphere' && foe.insectSeal) return 25;
      return 0;
    case 61: return id==='two_thousand' && t.decoyRound>=battle.round-1 && facingToward(foe,unit)!==foe.facing ? 80 : 0;
    case 62: return id==='combo' && canWake(battle,unit,foe) ? 100 : 0;
    case 65: return id==='naruto_rasengan' ? 80 : 0;
    case 73: return id==='shadow_possession' && t.windOpening && !foe.bound ? 80 : 0;
    case 77: return id==='fox_arm' && t.charges?.[foe.id] ? 80 : 0;
    default: return 0;
  }
}

// Offer a single cast, using the same range, target and resource rules as the
// full techniques menu. Never spend a player's chakra or select a victim here.
export function suggestedCast(battle, unit, {read,canUse,open}) {
  if (!activeTechniques(battle.stage) || unit.isClone || unit.fixed || unit.heldByYoroi ||
      unit.side!=='player' || battle.exam?.shadowLink || battle.exam?.deadline) return null;
  let result=null, best=-Infinity;
  const foes=battle.units.filter(u=>u.side==='enemy' && u.hp>0);
  // A thread counter targets its caster directly, even while immobilized.
  const web=battle.tactical?.web;
  if (web?.target===unit.id && foes.some(foe=>foe.id===web.caster)) {
    const id=unit.skills.find(k=>battle.stage.tactical?.effects?.[k]?.requiresWeb);
    const counter=id && read(id,unit.skillRanks?.[id]??0);
    if (counter && canUse(unit,counter)) return {skill:counter};
  }
  if (unit.bound) return null;
  const technique=(skill,score,impact)=>{
    if (score>best) { result={skill,impact}; best=score; }
  };
  const stage=battle.stage;
  const story=isLateMission(stage) && stage.id>=47 && stage.id<=77;
  for (const learned of unit.skills) {
    if (learned==='combo' && !(story && [49,55,62].includes(stage.id)) ||
        stage.tactical?.effects?.[learned]?.requiresWeb) continue;
    let sk=read(learned,unit.skillRanks?.[learned]??0);
    if (!sk || sk.selfTarget || sk.selfHeal || sk.awakening || sk.wallPlacement || sk.fieldSnare || !canUse(unit,sk)) continue;
    if (sk.category==='chain_prep') {
      if (!story || ![55,58].includes(stage.id) || unit.actorId!==1 || learned!=='multi_clone' ||
          !unit.skills.includes('combo')) continue;
      const second=read('combo',unit.skillRanks?.combo??0);
      if (!second || !canUse(unit,second,sk.chakraCost)) continue;
      sk=linkedAttack(sk,second);
      if (!sk || unit.chakra<sk.chakraCost) continue;
    }
    const id=sk.id;
    if (sk.category==='heal') {
      if (battle.units.some(ally=>ally.side==='player' && !ally.isClone && ally.hp>0 &&
          ally.hp<=ally.maxHp*.65 && manhattan(unit,ally)<=(sk.range??1))) technique(sk,110);
      continue;
    }
    if (sk.category==='summon_clone') {
      const cells=computeAttackCells(battle,unit,sk.range,sk);
      const shape=story && stage.id===65 && id==='shadow_clone' &&
        cells.some(p=>manhattan(p,unit)===1 && open(unit,p));
      if (shape) technique(sk,70);
      else if (cells.some(p=>open(unit,p))) technique(sk,5);
      continue;
    }
    if (!['ninjutsu','taijutsu','projectile'].includes(sk.category) || !(sk.power>0 || sk.bindTurns)) continue;
    const action={...sk,skillId:id,isProjectile:Boolean(sk.isProjectile||sk.lineOnly||sk.diagonal)};
    const cells=battleAttackCells(battle,unit,action);
    for (const foe of foes) {
      if (sk.requiresBind && foe.bound?.skill!==sk.requiresBind || !sk.power && foe.bound ||
        !cells.some(p=>occupies(foe,p.x,p.y))) continue;
      const mission=story ? missionChoice(battle,unit,foe,sk) : 0;
      if (id==='combo' && !mission) continue;
      const hit=predictAttack(battle,unit,foe,action);
      if (sk.power>0 && !hit.totalDamage) continue;
      // Never infer a hidden clone's identity from a one-HP lethal prediction.
      const max=foe.maskedMaxHp ?? foe.maxHp;
      const shown=foe.maskedMaxHp ? {...foe,hp:max,maxHp:max} : foe;
      const scenery=forecastImpact(battle,unit,shown,action,hit.totalDamage,false);
      const impact=100*(hit.totalDamage+(scenery?.extra??0))/Math.max(1,max);
      const control=sk.bindTurns && !foe.bound ? 10 : 0;
      const preference=sk.category==='ninjutsu' ? 5 : 0;
      const variety=unit.lastFieldSkill===id ? -3 : 0;
      technique(sk,10+(impact+control)*hit.accuracy/100+preference+variety+mission,scenery);
    }
  }
  return result;
}

export function suggestTechnique(battle,unit,io) {
  return suggestedCast(battle,unit,io)?.skill??null;
}

// Do this once per move command, never in the paint loop. A marker must be a
// real, affordable quick cast from that position, including movement recovery
// but excluding a seal action the player has not chosen to take.
export function impactLandings(battle,unit,cells,io) {
  if (!battle.map.route || unit.isClone || unit.moved || unit.bound || unit.heldByYoroi ||
    !unit.skills.some(id=>impactProfile(id) || id==='multi_clone' && [55,58].includes(battle.stage.id))) return [];
  const options=[];
  for (const {x,y} of cells) {
    if (x===unit.x && y===unit.y) continue;
    const moved={...unit,x,y,moved:true,moveOrigin:null};
    const preview={...battle,units:battle.units.map(u=>u.id===unit.id?moved:u)};
    movementRecovery(preview,moved,unit);
    const cast=suggestedCast(preview,moved,io);
    if (!cast?.impact?.extra) continue;
    options.push({x,y,id:cast.skill.id,name:cast.skill.name,extra:cast.impact.extra,broken:cast.impact.broken});
  }
  return options.sort((a,b)=>b.extra-a.extra || manhattan(unit,a)-manhattan(unit,b)).slice(0,4);
}
