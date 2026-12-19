import { barrierBlocks, canPassTerrain, facingToward, occupies } from './combatRules.js';
import { canCrater, damageObstacle, makeCrater, obstacleAt } from './fieldRoutes.js';
import { hpAfterDamage } from './tacticalHealth.js';

const axes=[[0,-1],[1,0],[0,1],[-1,0]];
const at=({x,y})=>({x,y});
const profiles=new Map();
function register(kind,steps,strength,ids) {
  const profile=Object.freeze({kind,steps,strength});
  for (const id of ids) profiles.set(id,profile);
}

// One terrain interaction per cast, on the chosen target, after the final
// strike. Supporters, splash, poison ticks and individual combo hits do not stack.
register('push',2,1,['naruto_rasengan','human_boulder','fang_over_fang','two_thousand',
  'orochimaru_wind','wind_scythe','slicing_sound_wave','water_shark','water_bullet','sand_tsunami']);
register('push',3,1,['great_wind_scythe','extreme_sound_wave','air_bullet']);
register('push',3,2,['vermilion_rasengan','wolf_fang']);
register('push',2,2,['spiked_boulder','butterfly_bomb','curse_wing']);
register('push',1,1,['lions_barrage','uzumaki_barrage','leaf_whirlwind','leaf_hurricane','tunneling_fang',
  'twin_kicks','rock_strike','rising_palm','ogre_club','sand_arm','drunken_fist']);
register('drive',1,2,['sasuke_chidori','chidori','clematis']);
register('drive',2,3,['dark_chidori']);
register('slam',0,2,['front_lotus','hidden_lotus','heaven_kick','earth_boulder','toad_leap',
  'partial_expansion','giant_sand_burial','bracken']);
register('slam',0,1,['beheading_dance']);
register('burn',0,1,['dragon_fire','fireball','grand_fireball','phoenix_flower','amaterasu','toad_oil_flame']);
register('pin',0,1,['byakugan_strike','sixty_four','hundred_twenty_eight','twin_fists',
  'sand_burial','shadow_strangle','insect_sphere','sand_spikes','larch_dance','tracking_fang']);

export function impactProfile(skillId) {
  return profiles.get(skillId);
}

// Percent per successful cast, never per hit. The crater changes movement,
// not HP, and competes with (rather than stacking on) a scenery collision.
const craterRates=new Map();
for (const [chance,ids] of [
  [8,['lions_barrage','uzumaki_barrage','leaf_hurricane','rock_strike','rising_palm','twin_kicks',
    'tunneling_fang','fang_over_fang','ogre_club','sasuke_chidori','chidori']],
  [12,['naruto_rasengan','two_thousand','human_boulder','spiked_boulder','front_lotus',
    'partial_expansion','dark_chidori','toad_leap','clematis']],
  [18,['vermilion_rasengan','hidden_lotus','heaven_kick','earth_boulder','giant_sand_burial',
    'butterfly_bomb','wolf_fang','bracken']],
]) for (const id of ids) craterRates.set(id,chance);

export function craterChance(skillId) {
  return craterRates.get(skillId)??0;
}

function anchored(battle,target) {
  return target.fixed || target.size>1 || target.heldByYoroi || target.grabCells?.length ||
    target.rotationTurns || battle.exam?.shadowLink || battle.exam?.deadline ||
    battle.tactical?.units?.[target.id]?.anchoredUntil>=battle.round ||
    battle.stage?.tactical?.roles?.[target.id]?.controllerId;
}

function blocked(battle,target,p) {
  return battle.units.some(u=>u.hp>0 && u.id!==target.id && occupies(u,p.x,p.y)) ||
    barrierBlocks(battle,target,p.x,p.y) ||
    battle.fieldEffects?.some(e=>e.x===p.x && e.y===p.y) ||
    (battle.chests??battle.stage?.chests)?.some(c=>!c.opened && c.x===p.x && c.y===p.y);
}

function nextCell(p,facing) {
  const [dx,dy]=axes[facing];
  return {x:p.x+dx,y:p.y+dy};
}

// This is a pure query shared by the forecast, the AI and the hit resolver.
// A solid wall stops a push but only named scenery can cause bonus damage.
export function planImpact(battle,attacker,target,action,includeGround=false) {
  if (!battle.map?.route || !attacker || !target || target.hp<=0 || action.followUp || action.secondaryTarget ||
      (attacker.side==='enemy')===(target.side==='enemy') || action.power===0 ||
      (attacker.isClone && attacker.cloneKind!=='beast') || anchored(battle,target)) return null;
  const id=action.skillId??action.id;
  const profile=impactProfile(id);
  // A one-cell thrust can hit cover directly behind a bound victim without
  // moving them. This matters for the bind followed by clematis.
  if (!profile || battle.stage?.tactical?.effects?.[id]?.pull ||
    (target.bound && profile.steps && !(profile.kind==='drive' && profile.steps===1))) return null;
  const facing=facingToward(attacker,target);
  if (!axes[facing] || attacker.x===target.x && attacker.y===target.y) return null;
  // The sweeping wing catches a flank or an exposed back. Facing the
  // opponent at the end of a turn braces against this particular shove.
  if (id==='curse_wing' && target.facing===facingToward(target,attacker)) return null;
  const from=at(target);
  let to=from, contact=null, prop=null, distance=0;
  if (profile.steps) {
    for (let i=0;i<profile.steps;i++) {
      const p=nextCell(to,facing);
      if (blocked(battle,target,p)) break;
      prop=obstacleAt(battle.map,p);
      if (prop) { contact=p; break; }
      if (!canPassTerrain(battle.map.terrainRows[p.y]?.[p.x],target)) break;
      to=p;
      distance++;
    }
  } else {
    // Check the back first. A shockwave or fire can also catch adjacent cover
    // on a flank. Pinning strikes only work when the victim has its back to it.
    for (const offset of profile.kind==='pin' ? [0] : [0,1,3,2]) {
      const p=nextCell(from,(facing+offset)%4);
      const near=obstacleAt(battle.map,p);
      if (near && !blocked(battle,target,p)) {contact=p;prop=near;break;}
    }
  }
  // Lightning drives through cover. In open space it leaves the pair in
  // melee range, unlike the spinning and wind attacks.
  if (!prop && profile.kind==='drive') {distance=0;to=from;}
  const rate=includeGround && !prop ? craterChance(id) : 0;
  const chance=rate && !battle.fieldEffects?.some(e=>e.x===from.x && e.y===from.y) &&
    canCrater(battle.stage,battle.map,from) ? rate : 0;
  if (!prop && !distance && !chance) return null;
  const wear=prop ? Math.min(prop.remaining,profile.kind==='burn' && prop.kind==='post' ? 2 : profile.strength) : 0;
  const broken=Boolean(prop && wear===prop.remaining);
  // Fixed caps keep boss-scale health and critical hits from multiplying the
  // terrain bonus. Use apparent health to avoid unmasking a disguised clone.
  const hp=target.maskedMaxHp??target.maxHp;
  const collision=prop ? Math.min(36,Math.max(1,Math.round(hp*(profile.kind==='burn' ? .03 : .05)))) : 0;
  const collapse=broken ? Math.min(54,Math.max(1,Math.round(hp*.07))) : 0;
  return {kind:profile.kind,from,to,distance,facing,contact,wear,collision,collapse,bonus:collision+collapse,craterChance:chance,
    obstacle:prop && {...prop},broken,interrupt:Boolean(distance && battle.tactical?.charges?.[target.id])};
}

// Estimate only the extra HP actually removable through the same healing and
// phase protections as the attack. The damage resolver still applies one hit.
export function forecastImpact(battle,attacker,target,action,damage,includeGround=true) {
  if (!(damage>0)) return null;
  const plan=planImpact(battle,attacker,target,action,includeGround);
  if (!plan) return null;
  const loss=n=>target.hp-hpAfterDamage(battle,target,target.preemptiveHeal?Math.ceil(n/2):n,
    !battle.stage?.tactical && battle.stage?.exam && !battle.stage.exam.ko && target.side==='enemy' ? 1 : 0);
  const base=loss(damage);
  const hitExtra=loss(damage+plan.collision)-base;
  const total=loss(damage+plan.bonus);
  if (!total && !plan.contact && !plan.distance) return null;
  return {...plan,base,hitExtra,total,extra:total-base,craterChance:total?plan.craterChance:0};
}

export function commitImpact(battle,target,plan,random=Math.random) {
  if (!plan || target.isClone && target.cloneKind!=='beast') return false;
  const crater=Boolean(plan.craterChance && random()<plan.craterChance/100 &&
    makeCrater(battle.stage,battle.map,plan.from));
  if (!crater && !plan.contact && !plan.distance) return false;
  if (plan.contact) {
    const prop=obstacleAt(battle.map,plan.contact);
    if (prop) damageObstacle(battle.map,prop,plan.wear);
  }
  if (plan.distance && target.hp>0) {
    Object.assign(target,plan.to);
    target.moveOrigin=null;
    if (battle.tactical?.charges?.[target.id]) {
      delete battle.tactical.charges[target.id];
      battle.tactical.lastInterruption=battle.round;
    }
  }
  return {...plan,crater};
}
