import { soundFinalForms } from '../data/partOneSkills.js';

const addSkills=(unit,ids)=>{unit.skills=[...new Set([...unit.skills,...ids])];};
const pillState=unit=>unit.pillStage??0;
export function partOneLimit(battle,unit,skill) {
  const id=skill.id??skill.skillId;
  if(id==='thread_gentle_fist' && battle.stage.free && !battle.units.some(u=>u.id===unit.silkCaster && u.hp>0))return '须先接上鬼童丸的蛛丝';
  if(unit.sealedTurns>0 && !['combo','five_element_release'].includes(id) && (skill.chakraCost??0)>0)return '五行封印阻断查克拉';
  if(unit.tenketsuTurns>0 && (skill.chakraCost??0)>0)return '经络穴位已封';
  if(skill.requiresBind && !battle.units.some(u=>u.hp>0 && u.side!==unit.side && u.bound?.skill===skill.requiresBind))
    return '须先以'+({sand_coffin:'砂缚柩',sand_tsunami:'流砂瀑流',clematis_vine:'铁线花之舞·蔓',shadow_possession:'拟影术',black_ant_trap:'黑蚁·收牢'}[skill.requiresBind]??'前一招')+'困住敌人';
  switch(id){
    case 'front_lotus': return !unit.gateTurns ? '须先开启开门' : '';
    case 'hidden_lotus': return !(unit.gateTurns && unit.gateStage>=3) ? '须先开启第三门·生门' : '';
    case 'remove_weights': return unit.unweighted?'已卸下负重':'';
    case 'spinach_pill': return pillState(unit)>0?'本场已服用':'';
    case 'curry_pill': return pillState(unit)!==1?(pillState(unit)>1?'本场已服用':'须先服绿色菠菜丸'):'';
    case 'chili_pill': return pillState(unit)!==2?(pillState(unit)>2?'本场已服用':'须先服黄色咖喱丸'):unit.hp<=Math.ceil(unit.maxHp*.2)?'体力不足以蝶化':'';
    case 'super_expansion': return pillState(unit)<2?'须先服黄色咖喱丸':'';
    case 'butterfly_bomb': return !unit.butterfly?'须先服红色辣椒丸进入蝶化':'';
    case 'chidori': return unit.actorId===7 && !unit.sharinganTurns && unit.preparedDefense!=='sharingan' &&
      !(battle.mode==='chainPrompt' && battle.activeUnit===unit && battle.chainFirstSkill==='sharingan') ? '须先开启写轮眼':'';
    case 'toad_oil_flame': return battle.units.some(u=>u.hp>0 && u.actorId===80 && u.ownerId===unit.id)?'':'须先通灵蛤蟆文太';
    case 'tracking_fang':return unit.actorId===7 && !battle.units.some(u=>u.hp>0 && u.actorId===83 && u.ownerId===unit.id)?'须先通灵忍犬':'';
    case 'sand_manifest': case 'sound_seal_two': return unit.battleForm?'已变身':'';
    case 'puppet_substitution': return unit.preparedDefense?'已有替身或防御准备':'';
    case 'wound_recovery': return unit.preemptiveHeal?'已在伤处集中查克拉':'';
    default:return '';
  }
}

export function applyPartOneSelf(unit,skill) {
  const id=skill.skillId??skill.id;
  switch(id){
    case 'sharingan':unit.sharinganTurns=skill.buffTurns??3;return '';
    case 'rotation':unit.rotationTurns=1;return '回天护身';
    case 'needle_jizo':unit.needleGuardTurns=2;return '发针护身';
    case 'wound_recovery':unit.preemptiveHeal=true;return '预先治疗';
    case 'puppet_substitution':unit.preparedDefense='puppet';return '傀儡替身就位';
    case 'remove_weights':unit.unweighted=true;return '移动 +1 · 敏捷提升';
    case 'spinach_pill':unit.pillStage=1;return '菠菜丸生效';
    case 'curry_pill':unit.pillStage=2;addSkills(unit,['super_expansion']);return '超倍化解锁';
    case 'chili_pill':
      unit.pillStage=3;unit.butterfly=true;unit.hp-=Math.ceil(unit.maxHp*.2);
      addSkills(unit,['butterfly_bomb']);return '查克拉蝶翼展开';
    case 'sand_manifest':
      unit.battleForm='shukaku';addSkills(unit,['sand_arm','air_bullet']);return '守鹤化';
    case 'sound_seal_two':
      unit.battleForm='curse-'+unit.actorId;addSkills(unit,soundFinalForms[unit.actorId]??[]);return '咒印二';
    default:return '';
  }
}

export function advancePartOneEffects(unit){
  if(unit.airborneTurns>0 && --unit.airborneTurns===0)delete unit.airborneBy;
  if(unit.sealedTurns>0)--unit.sealedTurns;
  if(unit.tenketsuTurns>0)--unit.tenketsuTurns;
  if(unit.silkTurns>0 && --unit.silkTurns===0)delete unit.silkCaster;
  for(const key of ['rotationTurns','needleGuardTurns','sharinganTurns','drunkenTurns']){
    if(unit[key]>0 && --unit[key]===0)delete unit[key];
  }
}
export function springHairSnare(battle,unit){
  const index=battle.fieldEffects.findIndex(e=>e.fieldSnare && (e.side==='enemy')!==(unit.side==='enemy') && e.x===unit.x && e.y===unit.y);
  if(index<0)return false;
  battle.fieldEffects.splice(index,1);
  unit.bound={skill:'hair_snare',turns:1};unit.boundTurnStarted=false;unit.moveOrigin=null;
  return true;
}

export function partOneCounter(attacker,defender,damage){
  if(!damage || defender.hp<=0 || attacker.hp<=0 || Math.abs(attacker.x-defender.x)+Math.abs(attacker.y-defender.y)!==1)return 0;
  return defender.rotationTurns ? Math.max(1,Math.ceil(damage*.6)) : defender.needleGuardTurns ? Math.max(1,Math.ceil(damage*.35)) :
    defender.drunkenTurns ? Math.max(2,Math.ceil(defender.stats.attack*.28))*2 : 0;
}

export function pierceVictims(battle,attacker,target,action){
  if(!action.pierceLine)return [];
  const dx=Math.sign(target.x-attacker.x),dy=Math.sign(target.y-attacker.y);
  if(dx && dy || !dx && !dy)return [];
  const others=[];
  for(let n=1;n<=action.range;n++){
    const x=attacker.x+dx*n,y=attacker.y+dy*n;
    const terrain=battle.map.terrainRows[y]?.[x];
    if(terrain==null || terrain===15 || (terrain===7 && (action.requiresLineOfSight || battle.stage?.tactical)) ||
      battle.fieldEffects?.some(effect=>effect.wallPlacement && effect.x===x && effect.y===y))break;
    others.push(...battle.units.filter(u=>u!==target && u.hp>0 && (u.side==='enemy')!==(attacker.side==='enemy') && u.x===x && u.y===y));
    if(action.skillId==='fire_dragon_flame' && battle.units.some(u=>u.x===x && u.y===y && u.hp>0 && u.waterWallUntil>=battle.round))break;
  }
  return others;
}

export function paintButterflyWings(ctx,x,y,clock) {
  const span=Math.round(14+Math.sin(clock/150)*2);
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    for(const [color,points] of [['#408aca',[[0,0],[5,-12],[span+6,-19],[span+3,-7],[8,0],[span-1,4],[7,9],[0,3]]],
      ['#92e6fc',[[2,-1],[7,-10],[span+3,-16],[span-1,-8],[6,-1]]],['#d6ffff',[[4,-3],[span,-13],[8,-5]]]]){
      ctx.fillStyle=color;ctx.beginPath();points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
