import { computeAttackCells, computeMoveRange } from './combatRules.js';
import { TOOLS } from '../data/tools.js';

const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const directions = [[0,1],[1,0],[0,-1],[-1,0]];

export function initInoDuel(battle) {
  const state = battle.exam;
  const ino = battle.units.find(u => u.side === 'enemy');
  ino.fixed = false;
  if (!state.duelVersion) {
    // The original six objectives distinguished the loose hair, possession, escape and final exchange.
    const oldIndex=state.index;
    state.index = state.deadline ? 2 : oldIndex >= 4 ? 3 : 0;
    if (!state.deadline && (oldIndex===1 || oldIndex===2)) {
      layInoHair(battle,ino,battle.units.find(u=>u.side==='player'&&!u.isClone));
    }
    if (oldIndex===5 && !state.deadline) state.finalExchangeReady=true;
    ino.gear = [...battle.stage.enemies[0].gear];
    state.marks = [];
    state.duelVersion = 1;
  }
  if (state.duelVersion === 1) {
    ino.gear = ino.gear.map(id => id === 'shuriken' ? 'feather_dart' : id);
    state.duelVersion = 2;
  }
  state.warning = {name:'',cells:[]};
}

export function inoDestination(battle, ino, target) {
  const cells = [ino,...computeMoveRange(battle,ino)];
  const tool = ino.gear.map(id=>TOOLS[id]).find(item=>item?.category==='projectile');
  if (tool && distance(ino,target)>1 && battle.round%2===1) {
    // Keep a short throwing lane when one can be reached this turn.
    const afterMove={...battle,units:battle.units.filter(u=>u!==ino)};
    const lane = cells.filter(cell => distance(cell,target)>1 &&
      computeAttackCells(afterMove,cell,tool.range,tool).some(p=>distance(p,target)===0));
    if (lane.length) return lane.sort((a,b)=>distance(a,target)-distance(b,target))[0];
  }
  return cells.reduce((best,cell)=>distance(cell,target)<distance(best,target)?cell:best,ino);
}

export function layInoHair(battle, ino, sakura) {
  const cells = directions.map(([x,y])=>({x:ino.x+x,y:ino.y+y}))
    .filter(p => [0,1,3,7].includes(battle.map.terrainRows[p.y]?.[p.x]) && distance(p,sakura)>0)
    .sort((a,b)=>distance(a,sakura)-distance(b,sakura));
  battle.exam.hair = cells.slice(0,2);
  battle.exam.trapRound = battle.round;
  battle.exam.index = 1;
}

export function inoCommand(battle, hero) {
  if (!battle.exam.deadline) return null;
  return {ready:hero.chakra>=2};
}

export function inoHint(battle) {
  const s=battle.exam;
  if (s.deadline) return '心转身控制中 · 用「樱的内心」挣脱，剩 '+(s.deadline-battle.round+1)+' 回合';
  if (s.index===1) return '断发布阵 · 在金色发束上结束行动会被心转身控制，亦可绕开';
  if (s.finalExchangeReady) return '最后交锋 · 用「忍者组合拳」命中井野';
  if (s.index===3) return '最后交锋 · 击伤井野后，用「忍者组合拳」命中她';
  return '自由交手 · 井野会移动，近身出拳，隔开距离时寻找直线投掷羽翅飞镖';
}
