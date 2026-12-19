import { facingToward, manhattan } from './combatRules.js';

const living = (battle,id) => battle.units.find(u=>u.id===id && u.hp>0);
const front = (defender,attacker) => facingToward(defender,attacker)===defender.facing;
const byPit = (battle,unit) => [[0,0],[0,1],[0,-1],[1,0],[-1,0]]
  .some(([dx,dy])=>battle.map.terrainRows[unit.y+dy]?.[unit.x+dx]===3);

// Use the same checks for the existing story objectives and skill reminders.
export const atCrossroads = u => !!u && u.hp>0 && u.y>=7 && u.y<=12 && u.x>=3 && u.x<=9;

export function palmSide(attacker,target) {
  const dx=attacker.x-target.x, dy=attacker.y-target.y;
  const side=[dx,dy,-dx,-dy][target.facing];
  return side ? (side<0?'左':'右') : null;
}

export function uppercutReady(battle,attacker,target) {
  const state=battle.tactical;
  return attacker.id==='p_1' && !target.rotationTurns && !front(target,attacker) && byPit(battle,attacker) &&
    (state.tunnelRound>=battle.round-1 || Boolean(state.rotationRound) ||
     battle.units.some(u=>u.hp>0 && u.ownerId===attacker.id && manhattan(u,target)<=2));
}

export function canWake(battle,attacker,target) {
  const state=battle.tactical;
  const gap=Math.max(target.x-attacker.x,0,attacker.x-target.x-1)+Math.max(target.y-attacker.y,0,attacker.y-target.y-1);
  return attacker.id==='p_1' && !attacker.isClone && gap===1 &&
    (state.grappleUntil>=battle.round || target.hp<=target.maxHp*.3 || state.stabilityHits>=2 && target.hp<=target.maxHp*.65);
}

export function batchObjective(battle) {
  const {id,tactical:spec}=battle.stage, state=battle.tactical;
  const boss=battle.units.find(u=>u.id==='e_0');
  if (id===58) {
    const rear=living(battle,'p_5');
    const escaped=['p_1','p_83'].every(id=>living(battle,id)?.y<=4);
    return escaped || (atCrossroads(rear) && battle.round>=8 && state.holdRounds>=2);
  }
  if (id===61 && state.knotsCut===2 && living(battle,'p_3')?.y>=13)return true;
  if (!boss) return false;
  if (boss.hp===0 || state.finishingHit) return true;
  if (spec.arrivalRound && battle.round>=spec.arrivalRound) return true;
  if (spec.finishAt && boss.hp<=boss.maxHp*spec.finishAt) return true;
  return id===56 && state.shadowBoundRound<battle.round && boss.bound?.skill==='shadow_possession';
}

export function batchHit(battle,attacker,target,action,damage) {
  const {id}=battle.stage,state=battle.tactical,key=action.skillId??action.id;
  if (id===61 && attacker.id==='e_0' && target.ownerId==='p_1' && key==='sand_arm') state.decoyRound=battle.round;
  if (target.id!=='e_0' || attacker.side!=='player') return;
  if(id===56 && key==='shadow_possession' && target.bound?.skill===key) state.shadowBoundRound=battle.round;
  if (damage<=0) return;
  const flank=!front(target,attacker);
  switch(id) {
    case 48: {
      if (key!=='insect_plug' || attacker.isClone) break;
      const palm=palmSide(attacker,target);
      if(!palm) break;
      const palms=state.sealedPalms??=[];
      if(!palms.includes(palm))palms.push(palm);
      if(palms.length===2)state.finishingHit=true;
      break;
    }
    case 53:
    case 57: {
      const faces=state.shellFaces??=[];
      const face=facingToward(target,attacker);
      if(flank && !faces.includes(face))faces.push(face);
      if(id===53 && (faces.length>=2 || target.hp<=target.maxHp*.65) && ['front_lotus','hidden_lotus'].includes(key))state.finishingHit=true;
      if(id===57 && flank && (key==='sasuke_chidori' && (faces.length>=2 || state.phase>0) || faces.length>=3))state.finishingHit=true;
      break;
    }
    case 55:
      if(key==='combo' && uppercutReady(battle,attacker,target))state.finishingHit=true;
      break;
    case 61:
      if(attacker.id==='p_1' && key==='two_thousand' && state.decoyRound>=battle.round-1 && flank)state.finishingHit=true;
      break;
    case 62:
      if(attacker.id==='p_80' && (flank || key==='water_bullet'))state.stabilityHits=(state.stabilityHits??0)+1;
      if(canWake(battle,attacker,target))state.finishingHit=true;
      break;
  }
}

export function canGrapple(battle,unit) {
  if(!battle.stage.tactical?.batchA || battle.stage.id!==62 || unit?.id!=='p_80' || unit.bound || unit.chakra<2)return false;
  const boss=living(battle,'e_0'),naruto=living(battle,'p_1');
  if(!boss || !naruto || manhattan(unit,naruto)>2)return false;
  const distance=Math.max(boss.x-unit.x,0,unit.x-boss.x-1)+Math.max(boss.y-unit.y,0,unit.y-boss.y-1);
  return distance===1 && !front(boss,unit) && (boss.hp<=boss.maxHp*.65 || battle.tactical.stabilityHits>=2);
}

export function otherPit(battle,unit) {
  if(![55,56].includes(battle.stage?.id))return null;
  const pits=[{x:4,y:9},{x:6,y:9}].filter(p=>battle.map.terrainRows[p.y]?.[p.x]===3);
  if(pits.length!==2)return null;
  pits.sort((a,b)=>manhattan(a,unit)-manhattan(b,unit));
  return manhattan(unit,pits[0])<=1 ? pits[1] : null;
}

export function batchShadowRange(battle,unit,skill) {
  if (battle.stage?.id!==56 || (skill.skillId??skill.id)!=='shadow_possession') return skill.range??1;
  return (skill.range??1)+Number(Boolean(unit.coatUntil>=battle.round))*2;
}

export function batchPriority(battle,role,target) {
  if(role.decoyPriority && target.isClone && target.cloneKind!=='beast') return 110;
  return role.targetPriority?.[target.id]??0;
}

export async function batchGuard(battle,enemy,targets,skills,memory,io) {
  const role=battle.stage.tactical.roles[enemy.id];
  const surrounded=targets.filter(t=>manhattan(enemy,t)<=2);
  const flanked=surrounded.some(a=>surrounded.some(b=>
    (facingToward(enemy,a)+2)%4===facingToward(enemy,b)));
  const rotation=role.flankGuard && flanked && (memory.buffReadyRound??0)<=battle.round;
  const shield=role.openingShield && !memory.lastSkill;
  const guard=skills.find(s=>s.id===(rotation?'rotation':shield?'sand_shield':null));
  if(!guard) return false;
  await io.self(enemy,guard);
  if(rotation)battle.tactical.rotationRound=battle.round;
  if(shield)memory.anchoredUntil=battle.round+1;
  memory.buffReadyRound=battle.round+3;
  memory.lastSkill=guard.id;
  return true;
}

export function batchHint(battle) {
  const s=battle.tactical;
  switch(battle.stage.id) {
    case 48:return '已封掌口 '+(s.sealedPalms?.join('、')||'无')+'　从侧翼以虫塞封另一掌，或击倒萨克。';
    case 53:return '砂壳受击面 '+(s.shellFaces?.length??0)+'　凯将在第 8 回合介入。';
    case 56:return s.shadowBoundRound ? '影子已经接上，维持到下一回合。' : '紧靠坑口或投出外衣，可延长拟影术两格。';
    case 57:return '已打穿 '+(s.shellFaces?.length??0)+' 面砂壳　从另一侧对准千鸟。';
    case 58:return '鸣人与帕克都到北侧（纵坐标≤4），或让鹿丸在中央岔口（横3–9、纵7–12）连续两次迎来我方回合，第 8 回合起判定。';
    case 60:return '千鸟已用 '+battle.exam.chidoriUses+' 次　'+(battle.exam.chidoriUses>=2?'再用将消耗 16% 最大体力':'下一次仍可安全使用')+'。';
    case 61:return '砂缚结点 '+(2-(s.knotsCut??0))+'/2　贴近小樱可斩断砂缚，护送她退至南侧（纵坐标≥13），或将我爱罗压至40%。';
    case 62:return '文太破稳 '+Math.min(s.stabilityHits??0,2)+'/2　假寐后由鸣人近击打醒。';
    default:return '';
  }
}
