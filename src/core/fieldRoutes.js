import { campaignRoute, sceneryNames } from '../data/fieldRoutes.js';
import { arenaFeatures } from '../data/arenaTerrain.js';
import { manhattan, occupies } from './combatRules.js';

const key = p => p.x + ',' + p.y;
const same = (a, b) => a.x === b.x && a.y === b.y;
const steps = [[0,-1], [1,0], [0,1], [-1,0]];

// Grow at the seams, leaving all authored terrain (including the central
// crossings) at its original indices. The art renderer uses these same cuts.
function extend(map) {
  const { mapId:id, width:w, height:h, terrainRows:src } = map;
  const dx = w <= 11 ? 4 : 2;
  // A tile is twice as wide as it is tall. Fill the 3:2 viewport on short
  // stages instead of putting a black bar under the play area.
  const dy = Math.max(2, Math.ceil((w+dx)*4/3)-h);
  const cutX = w - 1;
  const cutY = h - ([47,78,79,178].includes(id) ? 1 : id === 55 ? 2 : 3);
  const width = w + dx, height = h + dy;
  const terrainRows = Array.from({ length:height }, (_, y) => {
    const oldY = y < cutY ? y : Math.max(cutY - 1, y - dy);
    const row = [...src[oldY]];
    const edge = row[cutX-1];
    const extra = Array(dx).fill(edge === 1 || edge === 15 ? edge : 0);
    if (id === 47 && oldY >= 3 && oldY < 6) {
      row[cutX-1] = 0;
      extra.fill(0, 0, dx-1);
    }
    if (edge === 1) extra[dx-1] = 0;
    // The last playable column in the valley contains individual reefs.
    // Extending the shore must not duplicate those blockers into empty space.
    if ([78,178].includes(id) && [7,10,13].includes(oldY)) extra.fill(0);
    row.splice(cutX, 0, ...extra);
    if (y >= cutY && y < cutY+dy) {
      for (let x=1; x<width-1; x++) row[x] = 0;
    }
    return row;
  });
  return { ...map, width, height, terrainRows, route:{cutX,cutY,dx,dy,obstacles:[],seals:[],craters:[],revision:0} };
}

// Preserve each existing connected component of flat ground. Scenery must
// never force a specific skill just to get across a bridge or through a door.
function blocksPassage(rows, point) {
  const near = steps.map(([dx,dy])=>({x:point.x+dx,y:point.y+dy})).filter(p=>rows[p.y]?.[p.x]===0);
  if (near.length < 2) return false;
  const queue = [near[0]], seen = new Set([key(point), key(near[0])]);
  for (const p of queue) {
    for (const [dx,dy] of steps) {
      const cell={x:p.x+dx,y:p.y+dy};
      if (rows[cell.y]?.[cell.x]!==0 || seen.has(key(cell))) continue;
      seen.add(key(cell));
      queue.push(cell);
    }
    if (near.every(next=>seen.has(key(next)))) return false;
  }
  return true;
}

export function prepareField(stage, source, saved, occupants=[]) {
  const route = campaignRoute(stage);
  if (!route || source.mapId !== stage.mapId || source.route) return source;
  const map = extend(source);
  if (stage.exam?.shadowDuel) {
    // The original southern wall is the mirror for the northern wall. The
    // gallery beyond it is accessible by going round its eastern end.
    const { cutY:y, cutX:end }=map.route;
    map.route.southWall={y,end};
    map.terrainRows[y].fill(15,1,end);
  }
  const reserved = new Set();
  for (const u of [stage.playerSpawns,stage.playerUnits,stage.enemies,stage.guests,stage.chests,
    stage.tactical?.reinforcements,stage.tactical?.reinforcement,stage.tactical?.mentor,
    stage.exam?.steps?.map(s=>s.relay)].flat().filter(Boolean)) {
    for (let dy=0;dy<(u.size??1);dy++) for (let dx=0;dx<(u.size??1);dx++) reserved.add(key({x:u.x+dx,y:u.y+dy}));
  }
  for (const [x,y] of route.seals) {
    const k=key({x,y});
    reserved.add(k);
    map.route.seals.push({x,y,ready:saved?.ready?.[k]??1});
  }
  function place([kind,x,y,max,w=1,h=1],landmark) {
    const prop={kind,x,y,w,h,max,remaining:max,landmark};
    if (!landmark && (map.terrainRows[y]?.[x]!==0 || reserved.has(key(prop)) ||
      blocksPassage(map.terrainRows,prop))) return;
    map.route.obstacles.push(prop);
    for (const p of obstacleCells(prop)) {
      reserved.add(key(p));
      if (map.terrainRows[p.y][p.x]!==7) map.terrainRows[p.y][p.x]=15;
    }
  }
  for (const p of route.landmarks) place(p,true);
  for (const p of route.additions) place(p,false);
  // Restore after placing the whole layout. Honour a legacy open gate and
  // never trap a unit or its movement undo tile inside newly added scenery.
  for (const o of map.route.obstacles) {
    const hp=saved?.remaining?.[key(o)];
    const open=obstacleCells(o).some(p=>saved?.open?.includes(key(p)) ||
      (map.terrainRows[p.y][p.x]===15 && occupants.some(u=>u.hp>0 &&
        (occupies(u,p.x,p.y) || (u.moveOrigin && occupies({...u,...u.moveOrigin},p.x,p.y))))));
    if (open || Number.isInteger(hp)) damageObstacle(map,o,open ? o.max : o.max-hp);
  }
  // Restore broken scenery before testing connectivity for the new pits.
  // An occupant already in a pit may step out even without long_jump.
  if (Array.isArray(saved?.craters)) for (const p of saved.craters) makeCrater(stage,map,p);
  return map;
}

// A crater must leave a ground route for units without traversal skills.
// Protect the original crossings, objectives and reinforcements on small maps.
export function canCrater(stage,map,p) {
  if (!map.route || !Number.isInteger(p?.x) || !Number.isInteger(p.y) ||
      map.terrainRows[p.y]?.[p.x]!==0 || obstacleAt(map,p,true) ||
      map.route.seals.some(s=>same(s,p)) || map.route.southWall) return false;
  const {x,y}=p;
  if (stage.id===69 && x>=3 && x<=8 && y>=12 && y<=16) return false;
  if (arenaFeatures[map.mapId]?.shallow?.some(([a,b])=>a===x && b===y)) return false;
  const reserved=[stage.chests,stage.tactical?.reinforcements,stage.tactical?.reinforcement,
    stage.tactical?.mentor,stage.exam?.steps?.map(s=>s.relay)].flat();
  if (reserved.some(u=>u && occupies(u,x,y))) return false;
  const rows=map.terrainRows;
  const exits=steps.filter(([dx,dy])=>rows[y+dy]?.[x+dx]===0);
  if (exits.length<2 || blocksPassage(rows,p)) return false;
  // Do not take the final exit from an existing depression.
  return !steps.some(([dx,dy])=>rows[y+dy]?.[x+dx]===3 &&
    !steps.some(([a,b])=>(dx+a || dy+b) && rows[y+dy+b]?.[x+dx+a]===0));
}

export function makeCrater(stage,map,p) {
  if (!canCrater(stage,map,p)) return false;
  const {x,y}=p;
  map.terrainRows[y][x]=3;
  map.route.craters.push({x,y});
  return true;
}

export function obstacleCells(o) {
  const cells=[];
  for (let dy=0;dy<o.h;dy++) for (let dx=0;dx<o.w;dx++) cells.push({x:o.x+dx,y:o.y+dy});
  return cells;
}

export function obstacleAt(map, p, includeBroken=false) {
  return map.route?.obstacles.find(o=>(includeBroken || o.remaining>0) &&
    p.x>=o.x && p.x<o.x+o.w && p.y>=o.y && p.y<o.y+o.h);
}

// Changing the actual movement grid also opens line of sight and paths for
// the AI. One collapse removes the entire footprint, including painted rocks.
export function damageObstacle(map,o,amount=1) {
  if (!o?.remaining || !Number.isInteger(amount) || amount<=0 || !map.route?.obstacles.includes(o)) return false;
  o.remaining=Math.max(0,o.remaining-amount);
  if (o.remaining) return false;
  for (const {x,y} of obstacleCells(o)) map.terrainRows[y][x]=0;
  map.route.revision++;
  return true;
}

export function routeSnapshot({route}) {
  return route && {
    remaining:Object.fromEntries(route.obstacles.map(o=>[key(o),o.remaining])),
    ready:Object.fromEntries(route.seals.map(p=>[key(p),p.ready])),
    craters:(route.craters??[]).map(({x,y})=>({x,y})),
  };
}

export function routeLabel(map,p,round=1) {
  const r=map.route;
  if (!r) return '';
  if (r.craters?.some(c=>same(c,p))) return '塌陷凹地 · 可以走出，进入需跳远';
  if (r.southWall && p.y===r.southWall.y && p.x>0 && p.x<r.southWall.end) return '南墙 · 同步退到墙前一格';
  const o=obstacleAt(map,p,true);
  if (o) {
    if (!o.remaining) return (o.kind==='tank'?'积水':o.kind==='post'?'断木':'碎石')+' · 可通行';
    return sceneryNames[o.kind]+' · 耐久 '+o.remaining+'/'+o.max+' · 撞击减耐久，归零追加伤害';
  }
  const seal = r.seals.find(s=>same(s,p));
  if (seal) return seal.ready>round ? '查克拉阵 · '+(seal.ready-round)+' 回合后恢复' : '查克拉阵 · 可回 2 查，冷却 3 回合';
  return '';
}

export function canChannel(u) {
  return u && u.hp>0 && u.chakra<u.maxChakra && !u.isClone && !u.fixed && !u.bound &&
    !u.sealedTurns && !u.tenketsuTurns && !u.insectSeal && !u.heldByYoroi;
}

export function canRecoverMoving(battle,u) {
  return battle.map.route && canChannel(u) && !battle.exam?.shadowLink &&
    battle.map.terrainRows[u.y]?.[u.x]!==1 &&
    !battle.units.some(foe=>foe.hp>0 && foe.side!==u.side && foe.grabCells?.length) &&
    (u.nextFlowRound??1)<=battle.round;
}

export function movementRecovery(battle, u, from) {
  // Starting or ending on water uses the same chakra flow for water walking.
  if (!canRecoverMoving(battle,u) || battle.map.terrainRows[from.y]?.[from.x]===1 || manhattan(u,from)<2) return 0;
  if (u.moveOrigin===from) {
    from.chakra=u.chakra;
    from.nextFlowRound=u.nextFlowRound??1;
  }
  u.nextFlowRound=battle.round+2;
  u.chakra++;
  return 1;
}

export function sealAt(battle, u, at=u) {
  return canChannel(u) && battle.map.route?.seals.find(s=>s.ready<=battle.round && same(s,at));
}

export function drawFromSeal(battle, u) {
  const seal=sealAt(battle,u);
  if (!seal) return 0;
  const amount=Math.min(2,u.maxChakra-u.chakra);
  u.chakra+=amount;
  u.moveOrigin=null;
  seal.ready=battle.round+3;
  return amount;
}

export function fieldOptions(battle,u) {
  if (!battle.map.route || !u || u.ended || u.side!=='player' || battle.phase!=='player' ||
    battle.exam?.shadowLink || battle.exam?.deadline || !sealAt(battle,u)) return [];
  return [{type:'seal',label:'吸收 ＋'+Math.min(2,u.maxChakra-u.chakra)+' 查'}];
}

export function useField(battle,u,type) {
  return type==='seal' && fieldOptions(battle,u).length>0 && drawFromSeal(battle,u)>0;
}
