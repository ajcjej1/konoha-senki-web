// Campaign objectives share the regular board, terrain and the enemy phase.
import { gridLine } from './tacticalAI.js';
import { computeMoveRange, facingToward } from './combatRules.js';
import { akamaruUnit, initKibaDuel, kibaAttack } from './kibaDuel.js';
import { initInoDuel } from './inoDuel.js';
import { isThreeKibaMelee } from './kibaConfusion.js';
import { linkShadows, wallFinishCells } from './shadowDuel.js';

const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const sameTile = (a, b) => a.x === b.x && a.y === b.y;
const meleeWarning={name:'三牙混战',skill:'combo',cells:[],confused:true};
export function visibleExamWarning(battle) {
  if (battle.stage?.tactical) return battle.tactical?.areaWarning ?? Object.values(battle.tactical?.charges ?? {})[0] ?? null;
  return isThreeKibaMelee(battle) ? meleeWarning : battle.exam.warning;
}
export function cutsSpiderWeb(unit,skillId) {
  return skillId==='spider_web' && unit.actorId===11 && unit.skills?.includes('byakugan_strike');
}
// Terrain skills allow landing on water, pits and rocks. Telegraphs cover those landings too.
const canTargetTile = (map, x, y) => [0, 1, 3, 7].includes(map.terrainRows[y]?.[x]);

function shotArea(map, from, aim, shape) {
  const cells = [];
  const dx = aim.x - from.x, dy = aim.y - from.y;
  const length = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (!canTargetTile(map, x, y) || x === from.x && y === from.y) continue;
    const off = distance({x, y}, aim);
    const forward = (x - from.x) * dx + (y - from.y) * dy;
    const width = Math.abs((x - from.x) * dy - (y - from.y) * dx) / length;
    let inside;
    switch (shape) {
      case 'lane': inside = forward >= 0 && width <= .55; break;
      case 'fan': inside = forward > 0 && width <= .6 + distance({x,y},from) / 4; break;
      case 'cross': inside = x === aim.x || y === aim.y; break;
      case 'sweep': inside = y === aim.y || x === aim.x && off <= 1; break;
      case 'ring': inside = distance({x,y},from) <= 3 || off === 0; break;
      case 'blast': inside = off <= 1; break;
      default: inside = off === 0;
    }
    if (inside && map.mapId===79 && ['lane','fan','cross'].includes(shape)) {
      inside=gridLine(from,{x,y}).every(p=>map.terrainRows[p.y][p.x]!==15);
    }
    if (inside) cells.push({x,y});
  }
  return cells;
}

export function armExamAttack(battle, target, enemy, round = battle.round) {
  const state = battle.exam;
  if (state.shadowLink) return;
  const spec = battle.stage.exam;
  const normal = spec.attacks[(round - 1) % spec.attacks.length];
  const enraged = state.index >= 4 ? spec.enragedAttack : null;
  const human = state.form === 'human' ? spec.humanAttack : null;
  const attack = spec.kibaDuel ? kibaAttack(battle,target,enemy,round) : human ?? state.nextAttack ?? enraged ?? normal;
  const casterActor=attack.casterActor ?? (attack.skill==='serpent_coil' ? 82 : null);
  const summoned=casterActor && battle.units.filter(u=>u.actorId===casterActor && u.ownerId===enemy.id);
  const living=summoned && summoned.filter(u=>u.hp>0);
  const waiting=Boolean(attack.casterActor && !summoned.length);
  const inactive=waiting || Boolean(summoned?.length && !living.length);
  if (living?.length) enemy=living[(round-1)%living.length];
  delete state.nextAttack;
  const aim = state.decoy ?? target;
  let cells = shotArea(battle.map, enemy, aim, attack.shape);
  if (spec.kibaDuel && attack.skill!=='fang_over_fang') {
    const routes=computeMoveRange(battle,enemy);
    cells=[];
    for (let y=0;y<battle.map.height;y++) for (let x=0;x<battle.map.width;x++) {
      if (canTargetTile(battle.map,x,y) && routes.some(p=>distance(p,{x,y})===1)) cells.push({x,y});
    }
  } else if (spec.kibaDuel) {
    cells=cells.filter(p=>distance(p,enemy)<=enemy.stats.move+1);
  }
  if (spec.kibaDuel && attack.skill==='fang_over_fang') {
    const dog=akamaruUnit(battle);
    for (const cell of shotArea(battle.map,dog,aim,'lane').filter(p=>distance(p,dog)<=dog.stats.move+1)) {
      const overlap = cells.find(other => sameTile(cell, other));
      if (overlap) overlap.overlap = true;
      else cells.push(cell);
    }
  }
  state.warning = {...attack, cells:inactive?[]:cells,origin: {x: enemy.x,y: enemy.y}, aim: {x: aim.x,y: aim.y},
    ...(inactive ? {inactive:true,name:waiting?'等待通灵':attack.name+'（通灵兽已退场）'} : {}),
    ...(enemy.cloneKind==='beast' ? {casterId:enemy.id} : {})};
  enemy.facing = facingToward(enemy, aim);
}

export function createExamState(battle) {
  battle.exam = {index: 0, evades: 0, hits: 0, treeHits: 0, marks: [], warning: null};
  if (battle.stage.tactical) { battle.exam.form=battle.stage.exam.initialForm; return; }
  if (battle.stage.exam.inoDuel) { initInoDuel(battle); return; }
  if (battle.stage.exam.kibaDuel) initKibaDuel(battle);
  if (battle.stage.exam.initialForm) battle.exam.form = battle.stage.exam.initialForm;
  if (battle.stage.id === 60) battle.exam.chidoriUses = 1;
  armExamAttack(battle, battle.units[0], battle.units.find(u => u.side === 'enemy'));
}

// Keep the telegraphed squares from an older suspend save while adopting the current move.
export function restoreExamWarning(battle) {
  const warning=battle.exam.warning, spec=battle.stage.exam;
  if (!warning || spec.inoDuel || battle.exam.shadowLink) return;
  const formerNames={55:{'柔拳封穴':'八卦六十四掌','八卦回天':'八卦掌回天'},61:{'追击砂团':'砂手里剑·连投'},
    63:{'写轮眼盯视':'月读'},73:{'怒鬼合击':'怒鬼吐出查克拉灵体'}};
  const name=formerNames[battle.stage.id]?.[warning.name] ?? warning.name;
  const move=[...spec.attacks,spec.humanAttack,spec.enragedAttack,...spec.steps.map(step=>step.newAttack)].find(s=>s?.name===name);
  if (!move) return;
  warning.name=move.name;
  warning.skill=move.skill;
  if(move.casterActor) warning.casterActor=move.casterActor;
  if (battle.map?.mapId===79 && warning.origin && warning.aim)
    warning.cells=shotArea(battle.map,warning.origin,warning.aim,warning.shape);
}

export function currentExamStep(battle) {
  return battle.stage.tactical ? undefined : battle.stage.exam?.steps?.[battle.exam?.index];
}

export function examPositions(battle) {
  const step = currentExamStep(battle);
  if (!step) return [];
  if (step.wallFinish) return wallFinishCells(battle);
  const previous = battle.exam.lastPosition;
  const enemy = battle.units.find(unit => unit.side === 'enemy' && !unit.isClone);
  if (step.besideKiba) return [[1,0],[-1,0],[0,1],[0,-1]]
    .map(([dx,dy])=>({x:enemy.x+dx,y:enemy.y+dy}))
    .filter(p=>canTargetTile(battle.map,p.x,p.y) && !(step.changeFlank && previous && sameTile(p,previous)));
  return step.cells.filter(cell => {
    if (step.opposite && previous && (cell.x - enemy.x) * (previous.x - enemy.x) >= 0) return false;
    if (step.straight && previous && cell.x !== previous.x && cell.y !== previous.y) return false;
    return true;
  });
}

function hpCost(battle, step) {
  return battle.stage.id === 60 && step.skill === 'sasuke_chidori' && battle.exam.chidoriUses >= 2 ? .16 : step.hpCost ?? 0;
}
export function examSkillCostLabel(battle, unit) {
  const step = currentExamStep(battle);
  const hp = Math.ceil(unit.maxHp * hpCost(battle, step));
  return (hp ? hp + '体力 · ' : '') + (step.cost ?? 0) + '查';
}
export function examActionLimit(battle, unit) {
  const step = currentExamStep(battle);
  if (!step || unit.isClone || unit.side !== 'player') return '仅限出场本体';
  if (!examPositions(battle).some(cell => sameTile(cell,unit))) return '移动至金色菱格';
  if (battle.exam.evades < (step.evades ?? 0)) return '先避开一次预告攻击';
  if (unit.chakra < (step.cost ?? 0)) return '需要 ' + step.cost + ' 查克拉';
  if (unit.hp <= Math.ceil(unit.maxHp * hpCost(battle, step))) return '体力不足';
  return '';
}

export function commitExamStep(battle, unit) {
  if (examActionLimit(battle, unit)) return false;
  const state = battle.exam, step = currentExamStep(battle);
  if (step.linkWire) linkShadows(battle,unit,battle.units.find(u=>u.side==='enemy'));
  unit.chakra -= step.cost ?? 0;
  unit.hp -= Math.ceil(unit.maxHp * hpCost(battle, step));
  if (battle.stage.id === 60 && step.skill === 'sasuke_chidori') state.chidoriUses++;
  if (step.refill) unit.chakra = Math.min(unit.maxChakra, unit.chakra + step.refill);
  state.lastPosition = {x: unit.x,y: unit.y};
  if (battle.stage.exam.kibaDuel && step.changeFlank) {
    state.beastClone=false;
    akamaruUnit(battle).visualActorId=87;
  }
  if (step.decoy) {
    const bait = battle.stage.exam.kibaDuel ? unit.moveOrigin ?? state.warning.aim : unit;
    state.decoy = {x:bait.x,y:bait.y};
  }
  if (step.mark) state.marks.push({...((step.decoy && state.decoy) || state.lastPosition),label:step.mark});
  if (step.guard) state.guard = true;
  if (step.newAttack) state.nextAttack = step.newAttack;
  if (step.form) state.form = step.form;
  if (step.shift) {
    const [x,y] = step.shift;
    const enemy = battle.units.find(u => u.side === 'enemy' && !u.isClone);
    if (!battle.units.some(u => u.hp > 0 && u.x === x && u.y === y)) Object.assign(enemy,{x,y});
  }
  state.index++;
  state.evades = 0;
  if (step.deadline) state.deadline = battle.round + step.deadline;
  else delete state.deadline;
  return true;
}

export function examHint(battle) {
  const step = currentExamStep(battle);
  if (!step) return '';
  const state = battle.exam;
  const chidori = battle.stage.id === 60 ? (state.chidoriUses < 2 ? ' · 安全千鸟剩 1 次' : ' · 再用千鸟将透支体力') : '';
  const limit = state.deadline ? ' · 剩 ' + Math.max(0, state.deadline - battle.round + 1) + ' 回合挣脱' : '';
  const protection = battle.stage.exam.protect ? ' · 砂缚 ' + state.treeHits + '/2' : '';
  return step.hint + limit + protection + chidori;
}
