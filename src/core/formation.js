// Keep these rules independent of rendering and turn order. Both the aim
// preview and the enemy's placement search query the same board positions.
const axis=[[0,-1],[1,0],[0,1],[-1,0]];
const ready=u=>u && u.hp>0 && !u.fixed && !u.bound && !u.heldByYoroi && !u.isClone &&
  !u.ownerId && !(u.size>1) && !u.disguisedAsEnemy;
const same=(a,b)=>a.x===b.x && a.y===b.y;

// Terrain is shared with the campaign. Orders belong to the 3v3 exercise only.
export const usesSquadOrders=battle=>Boolean(battle.stage?.squadMatch && battle.map?.route);

// Remove obsolete orders from a suspended story battle, without replaying a
// spent action or refunding its cost. The stored snapshot stays untouched.
export function clearLegacyOrders(battle) {
  if (battle.stage.squadMatch) return;
  for (const unit of battle.units) {
    delete unit.watch;
    delete unit.watchReady;
    delete unit.interceptedRound;
  }
  if (battle.tactical) delete battle.tactical.control;
}

export function pincerPartner(battle,attacker,target) {
  if (!usesSquadOrders(battle) || !ready(attacker) || !target?.hp || target.size>1 || target.fixed ||
      target.side===attacker.side || !['player','enemy'].includes(target.side) ||
      !['player','enemy'].includes(attacker.side)) return null;
  const dx=target.x-attacker.x,dy=target.y-attacker.y;
  if (Math.abs(dx)+Math.abs(dy)!==1) return null;
  return battle.units.find(u=>u.id!==attacker.id && u.side===attacker.side && ready(u) &&
    u.x===target.x+dx && u.y===target.y+dy)??null;
}

// The step costs deliberately belong to the order. Lee has no chakra.
export function watchCost(unit) {
  return unit.maxChakra===0 ? {hp:10,chakra:0} : {hp:0,chakra:1};
}
export function watchAvailable(battle,u) {
  return !!(usesSquadOrders(battle) &&
    battle.phase==='player' && ready(u) && u.side==='player' && !u.ended &&
    !u.sealedTurns && !u.insectSeal && !u.tenketsuTurns &&
    !battle.exam?.shadowLink && !battle.exam?.deadline);
}
export function watchLimit(battle,u) {
  if (!watchAvailable(battle,u)) return '当前无法警戒';
  if (u.watchReady>battle.round) return '下回合恢复';
  const cost=watchCost(u);
  if (u.chakra<cost.chakra) return '查克拉不足';
  if (u.hp<=cost.hp) return '体力不足';
  return '';
}

// A short, two-row zone. A rock in the first row also shields the
// corresponding cell behind it. Recheck cover when a unit steps inside.
export function watchCells(battle,u,face=u.facing) {
  const cells=[];
  if (!usesSquadOrders(battle) || !axis[face]) return cells;
  const [dx,dy]=axis[face];
  for (const offset of [0,-1,1]) {
    for (let depth=1;depth<=2;depth++) {
      const x=u.x+depth*dx-offset*dy, y=u.y+depth*dy+offset*dx;
      const t=battle.map.terrainRows[y]?.[x];
      if (t==null || t===7 || t===15 || battle.stage.tactical?.blocksLanding?.(battle,u,{x,y}) ||
          battle.fieldEffects?.some(o=>o.x===x && o.y===y && (o.wallPlacement || o.kind==='barrier'))) break;
      cells.push({x,y});
    }
  }
  return cells;
}

export function startWatch(battle,u,face) {
  if (watchLimit(battle,u) || !watchCells(battle,u,face).length) return false;
  const cost=watchCost(u);
  u.hp-=cost.hp;
  u.chakra-=cost.chakra;
  u.facing=face;
  u.moveOrigin=null;
  u.watchReady=battle.round+2;
  u.watch={face,round:battle.round,x:u.x,y:u.y};
  return true;
}

export function activeWatch(battle,u) {
  return !!(usesSquadOrders(battle) && u.watch && u.watch.round===battle.round && same(u.watch,u) && ready(u) &&
    !u.insectSeal && !u.sealedTurns && !u.tenketsuTurns && u.facing===u.watch.face);
}

// Passing through an allied unit must not strand two units on one tile.
export function watchingUnit(battle,enemy,at=enemy) {
  if (!usesSquadOrders(battle) || enemy.side!=='enemy' || enemy.hp<=0 || enemy.size>1 ||
      enemy.interceptedRound===battle.round || !battle.units.some(u=>u.watch)) return null;
  if (battle.units.some(u=>u.id!==enemy.id && u.hp>0 && at.x>=u.x && at.x<u.x+(u.size??1) &&
         at.y>=u.y && at.y<u.y+(u.size??1))) return null;
  return battle.units.find(u=>u.side==='player' && activeWatch(battle,u) &&
    watchCells(battle,u).some(p=>same(p,at)))??null;
}

export function triggerWatch(battle,enemy) {
  if (battle.phase!=='enemy') return null;
  const guard=watchingUnit(battle,enemy);
  if (!guard) return null;
  delete guard.watch;
  enemy.interceptedRound=battle.round;
  return {guard,damage:Math.max(1,Math.min(48,Math.round((enemy.maskedMaxHp??enemy.maxHp)*.09)))};
}
