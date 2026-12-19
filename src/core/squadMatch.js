import { pointGoal, posts, roundLimit } from '../data/squadMatch.js';

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const weight=(unit,p)=>Math.max(0,2-distance(unit,p));
const wins=(a,b)=>a>b?'player':b>a?'enemy':null;

// A projection substitutes positions or HP without mutating the live roster.
// A diagonal unit, a fallen unit, or a clone has no influence.
export function controlPosts(battle,moving,landing,victim,afterHit) {
  if (!battle.stage.squadMatch) return [];
  return battle.map.route.seals.map((p,i)=>{
    let player=0,enemy=0;
    for(const u of battle.units) {
      if (u.isClone || u.ownerId || u.hp<=0) continue;
      const at=moving?.id===u.id ? landing : victim?.id===u.id ? afterHit : u;
      if (!at || at.hp===0) continue;
      if(u.side==='player')player+=weight(at,p);
      if(u.side==='enemy')enemy+=weight(at,p);
    }
    return {name:posts[i],x:p.x,y:p.y,player,enemy,side:wins(player,enemy)};
  });
}

export const startControl=()=>({player:0,enemy:0,history:[]});
export function settlePosts(battle) {
  if (!battle.stage.squadMatch || battle.phase!=='enemy') return null;
  const scores=battle.tactical.control;
  if (scores.history.length>=battle.round) return null;
  const fields=controlPosts(battle);
  const result={round:battle.round,player:0,enemy:0,owners:fields.map(p=>p.side)};
  for(const p of fields)if (p.side)result[p.side]++;
  scores.player+=result.player;
  scores.enemy+=result.enemy;
  scores.history.push(result);
  return result;
}

export function matchResult(battle) {
  if(!battle.stage.squadMatch)return null;
  const table=battle.tactical.control;
  const has=side=>battle.units.some(u=>u.side===side && !u.isClone && u.hp>0);
  const blue=has('player'),red=has('enemy');
  const result=(winner,reason)=>({winner,reason,round:battle.round,...table});
  if(!blue || !red)return result(blue?'player':red?'enemy':'draw','队伍退场');
  const ahead=wins(table.player,table.enemy);
  if (ahead && Math.max(table.player,table.enemy)>=pointGoal)return result(ahead,'率先夺分');
  if (table.history.length>=roundLimit)return result(ahead??'draw','回合结束');
  return null;
}

export function pointChange(battle,unit,from,to) {
  if (!battle.stage.squadMatch || unit.isClone) return '';
  const a=controlPosts(battle,unit,from),b=controlPosts(battle,unit,to);
  const change=b.filter((p,i)=>p.side!==a[i].side);
  return change.map(p=>p.name+'阵'+(p.side==='player'?'归我方':p.side==='enemy'?'归敌方':'相持')).join('、');
}

// Only forecast the primary target. Other units still have their turns
// before the score is committed, including a possible recapture.
export function aimChange(battle,target,prediction) {
  if (!battle.stage.squadMatch || !target || target.side!=='enemy' || !prediction) return '';
  const next=prediction.totalDamage>=target.hp?null:prediction.impact?.to;
  return next===undefined?'':pointChange(battle,target,target,next);
}

function fieldValue(battle,spots) {
  const table=battle.tactical.control;
  const mine=spots.filter(p=>p.side==='enemy').length;
  const theirs=spots.filter(p=>p.side==='player').length;
  const blue=table.player+theirs,red=table.enemy+mine;
  // A point which could decide this round outweighs an ordinary attack.
  const last=battle.round>=roundLimit || Math.max(blue,red)>=pointGoal;
  return (mine-theirs)*53+(last?Math.sign(red-blue)*135:0);
}

// Rival units have preferred lanes to spread the opening. When an ally falls,
// unclaimed or vulnerable posts can pull the remaining units off their lanes.
export function laneValue(battle,unit,role,cell) {
  if (!battle.stage.squadMatch) return 0;
  const fields=controlPosts(battle,unit,cell);
  const near=Math.max(...fields.map((p,i)=>{
    const lane=role.lane===i;
    const surplus=p.enemy-weight(cell,p);
    const held=surplus>p.player;
    return (lane?9:0)-distance(cell,p)*6+(held?-22:0)+weight(cell,p)*7;
  }));
  return fieldValue(battle,fields)+near;
}

export function pushValue(battle,unit,cell,target,plan,damage) {
  if (!battle.stage.squadMatch || target.isClone) return 0;
  const next=damage>=target.hp?null:plan?.to;
  if (next===undefined || next && !plan?.distance)return 0;
  const after=controlPosts(battle,unit,cell,target,next);
  return fieldValue(battle,after)-fieldValue(battle,controlPosts(battle,unit,cell));
}
