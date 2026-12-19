import { faceDeploymentOpponent, facingToward, manhattan } from './combatRules.js';
import { SKILLS } from '../data/skills.js';

const byId=(battle,id)=>battle.units.find(unit=>unit.id===id);

// Track the actual square of a hit. Stepping out before the next strike breaks pursuit.
export function readLastBlow(battle,attacker,target,action,damage) {
  if (attacker.id==='e_0' && damage>0) {
    battle.tactical.lastImpact={id:target.id,x:target.x,y:target.y,round:battle.round};
  }
  if (target.id!=='e_0' || attacker.side!=='player' || damage<=0) return;
  battle.tactical.readFace=facingToward(target,attacker);
}

export function readDamage(battle,attacker,target) {
  if (attacker.id==='e_0') {
    const last=battle.tactical?.lastImpact;
    return last?.id===target.id && last.x===target.x && last.y===target.y && last.round>=battle.round-1 ? 2.6 : 1;
  }
  const read=battle.tactical?.readFace;
  if (read==null || !battle.stage.tactical?.statusHint || !battle.tactical?.phase || target.id!=='e_0' || attacker.side!=='player') return 1;
  return facingToward(target,attacker)===read ? .5 : 1.25;
}

export function duelResult(battle) {
  const boss=byId(battle,'e_0'),spec=battle.stage.tactical;
  return Boolean(boss && (boss.hp<=boss.maxHp*spec.finishAt || battle.round>=spec.arrivalRound));
}

export function readHint(battle) {
  const state=battle.tactical;
  if (!state.phase || state.readFace==null) return '';
  return '已看住'+['北','东','南','西'][state.readFace]+'侧拳路 · 换侧出招；留在上次中招的格子会遭追击。';
}

export async function leeRelay(battle,phase,{deploy,story,openGround}) {
  const boss=byId(battle,'e_0'),naruto=byId(battle,'p_1'),state=battle.tactical;
  let lee=byId(battle,'p_12');
  if (phase==='player' && !lee && (battle.round>=3 || boss.hp<=boss.maxHp*.70)) {
    const preset=battle.stage.tactical.reinforcement;
    lee=deploy(preset);
    const entries=[];
    for (let y=10;y<=14;y++) for (let x=1;x<battle.map.width-1;x++) {
      if (openGround(lee,{x,y})) entries.push({x,y});
    }
    entries.sort((a,b)=>manhattan(a,preset)-manhattan(b,preset) || a.y-b.y || a.x-b.x);
    if (!entries.length) return;
    battle.units.push(faceDeploymentOpponent(Object.assign(lee,entries[0],{ended:true}),battle.units));
    state.leeArrival=battle.round;
    await story([{speaker:'小李',text:'鸣人君，我来接手！绕过他，沿前面的林道去追佐助！'}],'lee-arrival');
  }
  // Perform the handoff at an enemy boundary. A newly arrived, spent Lee
  // never becomes the only selectable piece in an unfinished player phase.
  if (phase==='enemy' && lee?.hp>0 && naruto?.hp>0 && naruto.y<=11) {
    state.narutoEscaped=true;
    battle.units=battle.units.filter(unit=>unit!==naruto && unit.ownerId!==naruto.id);
    if (battle.selectedInspectUnit && !battle.units.includes(battle.selectedInspectUnit)) {
      battle.selectedInspectUnit=lee;
      battle.cursor={x:lee.x,y:lee.y};
    }
    if (battle.activeUnit && !battle.units.includes(battle.activeUnit)) battle.activeUnit=null;
    await story([{speaker:'鸣人',text:'交给你了，粗眉毛！'}],'naruto-escape');
  }
}

export function leeDefeated(battle) {
  const naruto=byId(battle,'p_1'),lee=byId(battle,'p_12');
  return (naruto && naruto.hp<=0) || (lee && lee.hp<=0);
}

export function sandGuardDamage(battle,attacker,target) {
  if (attacker.side!=='enemy') return 1;
  const gaara=byId(battle,'p_14');
  if (!gaara || gaara.hp<=0 || !gaara.defenseBuff || gaara.defenseBuff.source!=='shukaku_shield') return 1;
  return (target.id==='p_12' && manhattan(gaara,target)<=2 || target===gaara) ? .32 : 1;
}

// Each threatened patch is locked in place for a full player phase.
// Moving out of the marked ground and guarding the two fighters are both real responses.
export async function brackenDance(battle,enemy,targets,io) {
  const state=battle.tactical;
  if (!state.phase || enemy.id!=='e_0' || enemy.hp<=0) return false;
  state.bonePhaseRound??=battle.round;
  const warning=state.areaWarning;
  const skill={...SKILLS.bracken,skillId:'bracken',skillName:SKILLS.bracken.name};
  if (warning) {
    const exposed=targets.filter(unit=>unit.hp>0 && warning.cells.some(p=>p.x===unit.x && p.y===unit.y));
    delete state.areaWarning;
    // Each exposed unit has its own cut-in, but the whole forest is one cast.
    for (const [index,victim] of exposed.entries()) {
      if (battle.destroyed || battle.ending || enemy.hp<=0) break;
      await io.attack(enemy,victim,{...skill,aoeShape:null,power:145,chakraCost:0,sureHit:true,soloAttack:true,
        secondaryTarget:index>0});
    }
    if (!exposed.length) await io.scene(enemy,skill,{hit:false,missLabel:'避过骨林',target:targets.find(t=>t.hp>0)});
    state.brackenResolved=true;
    io.checkOutcome?.();
    return true;
  }
  // Give the vine and drill a chance before the last thrust. Depleted chakra delays a cast.
  if (state.brackenResolved || battle.round<state.bonePhaseRound+2 && enemy.hp>enemy.maxHp*.35) return false;
  if (enemy.chakra<skill.chakraCost) {
    const missing=skill.chakraCost-enemy.chakra;
    if (!io.recharge || enemy.hp<=15*missing) return false;
    await io.recharge(enemy,missing);
    return true;
  }
  const cells=[];
  for (let y=0;y<battle.map.height;y++) for (let x=0;x<battle.map.width;x++) {
    if (battle.map.terrainRows[y][x]!==15 && targets.some(t=>t.hp>0 && manhattan(t,{x,y})<=1)) cells.push({x,y});
  }
  const beforeCaster={hp:enemy.hp,chakra:enemy.chakra};
  enemy.chakra-=skill.chakraCost;
  state.areaWarning={name:'早蕨之舞',skill:'bracken',origin:{x:enemy.x,y:enemy.y},cells,round:battle.round};
  await io.scene(enemy,{...skill,skillName:'早蕨之舞 · 骨芽破土'},{beforeCaster,jutsu:true});
  return true;
}
