import { invasionMaps, roofRoots } from '../data/invasionChapters.js';
import { computeMoveRange, facingToward, manhattan, occupies } from './combatRules.js';
import { tacticalAttackCells } from './tacticalAI.js';

const same=(a,b)=>a.x===b.x && a.y===b.y;
const at=(battle,id)=>battle.units.find(u=>u.id===id);
const neighbors=({x,y})=>[{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}];
const key=({x,y})=>x+','+y;
const baseRoof=invasionMaps[0];

export function restoreRoofTerrain(battle, saved=false) {
  if (battle.stage.id!==161) return;
  if (saved && !battle.tactical.roofLayout) {
    // The original 11×13 roof occupies the same tiles two columns and two rows in.
    const cells=new Set([battle.cursor,...battle.units,...battle.fieldEffects,...(battle.tactical.obstacles??[]),
      ...(battle.tactical.roots??[]),...battle.units.map(u=>u.moveOrigin)]);
    for (const p of cells) if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {p.x+=2;p.y+=2;}
    for (const u of battle.units) {delete u.renderX;delete u.renderY;}
    battle.cameraX+=64;battle.cameraY+=32;
  }
  battle.tactical.roofLayout=2;
  battle.map={...baseRoof,terrainRows:baseRoof.terrainRows.map(row=>[...row])};
  battle.tactical.obstacles??=[];
  for (const p of battle.tactical.obstacles) battle.map.terrainRows[p.y][p.x]=15;
}

export function canBuildObstacle(battle,p) {
  if (battle.map.terrainRows[p.y]?.[p.x]!==0 ||
      battle.units.some(u=>u.hp>0 && occupies(u,p.x,p.y))) return false;
  if (battle.stage.id!==161) return !battle.fieldEffects.some(effect=>same(effect,p)) &&
    !battle.chests?.some(chest=>!chest.opened && same(chest,p));
  const east=battle.map.width-2;
  if (p.x===1 || p.x===east) return false;
  // Reject a placement that cuts off one of the live fighters or both side passages.
  const queue=[at(battle,'p_88')],seen=new Set([key(queue[0])]);
  for (let i=0;i<queue.length;i++) for (const next of neighbors(queue[i])) {
    if (battle.map.terrainRows[next.y]?.[next.x]!==0 || same(next,p) || seen.has(key(next))) continue;
    seen.add(key(next));
    queue.push(next);
  }
  return queue.some(q=>q.x===1) && queue.some(q=>q.x===east) && battle.units.every(u=>u.hp<=0 || seen.has(key(u)));
}

function build(battle,p,kind,hp,expires) {
  if (!canBuildObstacle(battle,p)) return false;
  battle.tactical.obstacles.push({x:p.x,y:p.y,kind,hp,expires});
  battle.map.terrainRows[p.y][p.x]=15;
  return true;
}
export function buildEarthWall(battle,p,owner) {
  if (battle.stage.id===161) return build(battle,p,'wall',70,battle.round+2);
  if (!canBuildObstacle(battle,p)) return false;
  battle.fieldEffects.push({...p,kind:'barrier',wallPlacement:true,owner,side:owner.side,
    expires:battle.round+2,placedAt:performance.now()});
  return true;
}
function removeObstacle(battle,p) {
  battle.tactical.obstacles=battle.tactical.obstacles.filter(obstacle=>obstacle!==p);
  battle.map.terrainRows[p.y][p.x]=baseRoof.terrainRows[p.y][p.x];
}
export function expireEarthWalls(battle) {
  for (const p of battle.tactical?.obstacles??[]) {
    if (p.expires!=null && p.expires<=battle.round) removeObstacle(battle,p);
  }
}
export function damageRoofTree(battle,p,amount) {
  const tree=battle.tactical?.obstacles?.find(o=>o.kind==='tree' && same(o,p));
  if (!tree || !amount) return false;
  tree.hp-=amount;
  if (tree.hp<=0) {
    removeObstacle(battle,tree);
    if (!battle.tactical.openedWood && amount>=80) {
      battle.tactical.openedWood=true;
      queueInvasionEvent(battle,'enma');
    }
  }
  return true;
}
export function burningTreeBehind(battle,attacker,target,range) {
  const dx=Math.sign(target.x-attacker.x),dy=Math.sign(target.y-attacker.y);
  if (dx && dy) return null;
  for (let n=1;n<=range;n++) {
    const p={x:attacker.x+dx*n,y:attacker.y+dy*n};
    if (!battle.map.terrainRows[p.y] || battle.map.terrainRows[p.y][p.x]==null) break;
    if (battle.map.terrainRows[p.y][p.x]===15) return p;
    if (battle.units.some(u=>same(u,p) && u.hp>0 && u.waterWallUntil>=battle.round)) break;
  }
  return null;
}

function queueInvasionEvent(battle,event) {
  (battle.tactical.eventsPending??=[]).push(event);
}
// A downed Edo body remains on the roster, even if Tobirama fell before Hashirama.
export function reconcileSeals(battle) {
  if (battle.stage.id!==161 || !at(battle,'p_88')?.hp) return;
  const s=battle.tactical;
  for (const [id,event] of [['e_1','first'],['e_2','second']]) {
    if (at(battle,id)?.hp>0) return;
    if (!s[event]) {
      s[event]=true;
      queueInvasionEvent(battle,event);
      if (id==='e_1') delete s.roots;
    }
  }
  if (!at(battle,'e_0').hp) s.armsSealed=true;
}
export function sealTarget(battle,unit,target) {
  if (!target || target.side!=='enemy' || target.hp<=0 || unit.id!=='p_88') return false;
  const boss=target.id==='e_0';
  if (boss && !battle.tactical.second) return false;
  const threshold=boss ? (unit.hp<=unit.maxHp*.30 ? .35 : .25) : (unit.hp<=unit.maxHp*.40 ? .45 : .35);
  return ['e_0','e_1','e_2'].includes(target.id) && target.hp<=target.maxHp*threshold;
}
export function invasionLimit(battle,unit,skill) {
  if (battle.stage.id===161 && skill.id==='reaper_seal' && !battle.units.some(u=>sealTarget(battle,unit,u) && manhattan(unit,u)===1))
    return '需邻接已达封印线的对手';
  if (skill.id==='adamant_staff' && unit.actorId===88) {
    const besideEnma=battle.units.some(ally=>ally.hp>0 && ally.actorId===91 && ally.side===unit.side && manhattan(unit,ally)===1);
    if (!besideEnma) return '须与存活的同侧猿魔相邻';
  }
  return '';
}

export function invasionHint(battle) {
  if (battle.stage.id===162) return '援军还需 '+Math.max(0,8-battle.round)+' 回合。鼬或鬼鲛体力≤35%也会撤退。';
  if (battle.stage.id!==161) return '';
  const state=battle.tactical,hero=at(battle,'p_88');
  const goal=state.second ? '两位先代已封印。近身封臂线 '+(hero.hp<=hero.maxHp*.30?'35%':'25%') :
    '已封印 '+Number(Boolean(state.first))+'/2 位先代。近身分魂线 '+(hero.hp<=hero.maxHp*.40?'45%':'35%');
  return goal+(state.roots?'。根须正在破瓦，离开根格可躲开束缚。':'。击倒同样可触发封印。');
}

export function noteInvasionHit(battle,attacker,target,skill) {
  const id=skill?.skillId??skill?.id;
  if (id==='darkness') target.darknessUntil=battle.round+1;
  if (battle.stage.id===162 && id==='tsukuyomi' && !battle.tactical.tsukuyomi) {
    battle.tactical.tsukuyomi=true;
    queueInvasionEvent(battle,'tsukuyomi');
  }
  if (battle.stage.id===161 && id==='reaper_seal' && target.id!=='e_0' && target.hp===0)
    attacker.hp-=Math.floor(attacker.hp*.08);
}
export function shareGuardDamage(battle,target,damage) {
  if (battle.stage.id!==161 || target.id!=='p_88' || damage<=0) return damage;
  const enma=at(battle,'p_91');
  if (!enma?.hp || !(enma.guardUntil>=battle.round) || manhattan(enma,target)!==1) return damage;
  const share=Math.min(enma.hp,Math.floor(damage*.4));
  enma.hp-=share;
  delete enma.guardUntil;
  return damage-share;
}

function growRoots(battle) {
  for (const p of battle.tactical.roots) {
    const unit=battle.units.find(u=>u.hp>0 && same(u,p));
    if (unit?.side==='player') unit.bound={turns:1,skill:'wood_emergence'};
    const cell=[p,...neighbors(p)].find(q=>canBuildObstacle(battle,q));
    if (cell && battle.tactical.obstacles.filter(o=>o.kind==='tree').length<4) build(battle,cell,'tree',80);
  }
  delete battle.tactical.roots;
}
async function castWithinReach(battle,unit,target,id,io) {
  const skill=io.skill(unit,id);
  if (!target?.hp || !io.canUse(unit,skill)) return false;
  const moves=[unit,...computeMoveRange(battle,unit)];
  const p=moves.find(pos=>tacticalAttackCells(battle,{...unit,x:pos.x,y:pos.y},skill).some(q=>same(q,target)));
  if (!p) return false;
  if (!same(unit,p)) {await io.move(unit,p.x,p.y);unit.moved=true;}
  if (battle.destroyed || !unit.hp || !tacticalAttackCells(battle,unit,skill).some(q=>same(q,target))) return false;
  unit.facing=facingToward(unit,target);
  await io.attack(unit,target,{...skill,skillId:id,skillName:skill.name});
  return true;
}

export async function runInvasionTechnique(battle,unit,io) {
  const s=battle.tactical;
  if (battle.stage.id===162 && unit.id==='e_0' && !s.tsukuyomi && battle.round>=2)
    return castWithinReach(battle,unit,at(battle,'p_7'),'tsukuyomi',io);
  if (battle.stage.id!==161) return false;
  if (unit.id==='e_0' && !s.second && battle.round%3!==0) {
    // Maintain the Edo binding. The other two have independent turns.
    unit.facing=facingToward(unit,at(battle,'p_88'));
    return true;
  }
  if (unit.id==='e_1') {
    if (s.roots) {
      growRoots(battle);
      await io.vfx(unit.x,unit.y,'seal',280);
      return true;
    }
    if ((s.nextRoots??0)<=battle.round && unit.chakra>=3 && s.obstacles.filter(o=>o.kind==='tree').length<4) {
      const roots=roofRoots.filter(p=>!s.obstacles.some(o=>same(p,o)));
      if (roots.length) {
        const skill=io.skill(unit,'wood_emergence'),beforeCaster={hp:unit.hp,chakra:unit.chakra};
        unit.chakra-=skill.chakraCost;
        s.roots=roots;
        s.nextRoots=battle.round+5;
        await io.scene(unit,skill,{beforeCaster,effect:'support',title:'木遁·树界降诞 · 瓦下生根'});
        return true;
      }
    }
  }
  if (unit.id==='e_2') {
    if (battle.round%4===1 && await castWithinReach(battle,unit,at(battle,'p_88'),'darkness',io)) return true;
    if (battle.round%4===2 && unit.chakra>=2) {
      await io.self(unit,io.skill(unit,'water_wall'));
      return true;
    }
  }
  return false;
}
