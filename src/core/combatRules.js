/**
 * 原版战棋核心规则引擎：
 * - 单位占格阻挡（敌对单位不可穿越）
 * - 地形通行技能判定（tree_walk / water_walk / long_jump）
 * - 同角色模型支援判定（含影分身与变化术变身后的模型）
 * - 攻击前损伤/成功率预测（含背面+4 / 侧面+2 朝向加成）
 * - 替身术预扣 3 查克拉与手动选择瞬移落点范围
 */
import { CHAIN_COMBOS, SKILLS, getEffectiveSkillStats } from '../data/skills.js';
import { TOOLS } from '../data/tools.js';
import { markBonus } from './beastInsectBattle.js';
import { shadowWalk } from './shadowDuel.js';
import {advancePartOneEffects} from './partOneCombat.js';
import {hpAfterDamage} from './tacticalHealth.js';
import {isLateMission, lateActionFloor, lateDefense} from './lateMission.js';
import {roofRidges} from '../data/invasionChapters.js';
import {facingToward} from './deploymentFacing.js';
import { pincerPartner } from './formation.js';
export {faceDeploymentOpponent,facingToward} from './deploymentFacing.js';

const CARDINAL_DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const DIAGONAL_DIRECTIONS = [[1, -1], [1, 1], [-1, 1], [-1, -1]];

export function barrierBlocks(battle, unit, x, y) {
  if (battle.stage?.tactical?.blocksLanding?.(battle,unit,{x,y})) return true;
  const side = unit.side === 'guest' ? 'player' : unit.side;
  return battle.fieldEffects?.some(
    effect => effect.kind === 'barrier' && (effect.wallPlacement || effect.side !== side) && effect.x === x && effect.y === y,
  ) ?? false;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function occupies(unit,x,y) {
  const size=unit.size??1;
  return x>=unit.x && y>=unit.y && x<unit.x+size && y<unit.y+size;
}

function footprintCanMove(battle,unit,x,y) {
  if (!(unit.size>1)) return true;
  for (let oy=0;oy<unit.size;oy++) for(let ox=0;ox<unit.size;ox++){
    const cx=x+ox, cy=y+oy;
    if (!canPassTerrain(battle.map.terrainRows[cy]?.[cx],unit) || barrierBlocks(battle,unit,cx,cy) ||
      battle.units.some(other=>other.id!==unit.id && other.hp>0 && occupies(other,cx,cy)))return false;
  }
  return true;
}

function isOpposingUnit(a, b) {
  return (a.side === 'enemy') !== (b.side === 'enemy');
}

function isZocStopCell(battle, unit, x, y) {
  return battle.units.some(u => u.hp > 0 && isOpposingUnit(unit, u) && Math.abs(u.x - x) + Math.abs(u.y - y) === 1);
}

export function canPassTerrain(terrainCode, unit) {
  if (terrainCode === 0) return true; // 平地
  if (terrainCode === 15) return false; // 边界墙/密林
  // 1=河流/水，3=凹障碍物，7=凸岩石障碍物
  if (terrainCode === 1) return unit.skills.includes('water_walk');
  if (terrainCode === 3) return unit.skills.includes('long_jump');
  if (terrainCode === 7) return unit.skills.includes('tree_walk');
  return false;
}

/**
 * 计算单位可达移动格子（BFS，受移动力、地形技能、敌对占格阻挡与原版 ZOC 临敌停步影响）
 */
export function computeMoveRange(battle, unit) {
  if (battle.exam?.shadowLink?.owner===unit.id && unit.id) return shadowWalk(battle,unit,canPassTerrain).cells;
  if (unit.bound) return [];
  const { width, height, terrainRows } = battle.map;
  const maxMove = unit.stats.move + (unit.fourLegTurns>0 || unit.unweighted ? 1 : 0);
  const dist = Array.from({ length: height }, () => Array(width).fill(Infinity));
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  dist[unit.y][unit.x] = 0;

  const occupiedByEnemy = (x, y) =>
    battle.units.some(u => u.hp > 0 && isOpposingUnit(unit, u) && occupies(u,x,y));
  const occupiedByAlly = (x, y) =>
    battle.units.some(u => u.hp > 0 && u.id !== unit.id && !isOpposingUnit(unit, u) && occupies(u,x,y));

  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.cost >= maxMove) continue;
    if (cur.cost > 0 && isZocStopCell(battle, unit, cur.x, cur.y)) continue; // 踏入敌人相邻黄格即停步，不可穿过绕背
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      if (!canPassTerrain(terrainRows[ny][nx], unit) || barrierBlocks(battle, unit, nx, ny)) continue;
      if (!footprintCanMove(battle,unit,nx,ny) || occupiedByEnemy(nx, ny)) continue; // 敌方单位占格不可穿越
      const nextCost = cur.cost + 1;
      if (nextCost <= maxMove && nextCost < dist[ny][nx]) {
        dist[ny][nx] = nextCost;
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }

  const cells = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (dist[y][x] <= maxMove && !occupiedByAlly(x, y) && !occupiedByEnemy(x, y)) {
        cells.push({ x, y });
      }
    }
  }
  return cells;
}

/**
 * 计算从单位当前位置到目标格 (tx, ty) 的 BFS 最短路径（与 ZOC 临敌停步规则保持一致）
 */
export function findMovePath(battle, unit, tx, ty) {
  if (battle.exam?.shadowLink?.owner===unit.id && unit.id) return shadowWalk(battle,unit,canPassTerrain).pathTo(tx,ty);
  if (unit.x === tx && unit.y === ty) return [];
  const { width, height, terrainRows } = battle.map;
  const maxMove = unit.stats.move + (unit.fourLegTurns>0 || unit.unweighted ? 1 : 0);
  const visited = Array.from({ length: height }, () => Array(width).fill(false));
  const parent = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  visited[unit.y][unit.x] = true;

  const occupiedByEnemy = (x, y) =>
    battle.units.some(u => u.hp > 0 && isOpposingUnit(unit, u) && occupies(u,x,y));

  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      found = true;
      break;
    }
    if (cur.cost >= maxMove) continue;
    if (cur.cost > 0 && isZocStopCell(battle, unit, cur.x, cur.y)) continue;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      if (visited[ny][nx]) continue;
      if (!canPassTerrain(terrainRows[ny][nx], unit) || barrierBlocks(battle, unit, nx, ny)) continue;
      if (!footprintCanMove(battle,unit,nx,ny) || occupiedByEnemy(nx, ny)) continue;
      visited[ny][nx] = true;
      parent.set(`${nx},${ny}`, { x: cur.x, y: cur.y });
      queue.push({ x: nx, y: ny, cost: cur.cost + 1 });
    }
  }

  if (!found) return [];
  const path = [];
  let curKey = `${tx},${ty}`;
  let cur = { x: tx, y: ty };
  while (cur.x !== unit.x || cur.y !== unit.y) {
    path.unshift(cur);
    cur = parent.get(curKey);
    if (!cur) break;
    curKey = `${cur.x},${cur.y}`;
  }
  return path;
}

/**
 * 计算攻击/技能可选格（含直线投掷、全图、普通菱形射程）
 */
export function computeAttackCells(battle, unit, range, { lineOnly = false, diagonal = false, globalMap = false } = {}) {
  if (unit.darknessUntil>=battle.round) {range=Math.min(2,range);globalMap=false;}
  const { width, height, terrainRows } = battle.map;
  const cells = [];
  if (globalMap) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (x !== unit.x || y !== unit.y) cells.push({ x, y });
      }
    }
    return cells;
  }

  if (lineOnly || diagonal) {
    const dirs = diagonal ? [...CARDINAL_DIRECTIONS, ...DIAGONAL_DIRECTIONS] : CARDINAL_DIRECTIONS;
    for (const [dx, dy] of dirs) {
      for (let step = 1; step <= range; step++) {
        const nx = unit.x + dx * step;
        const ny = unit.y + dy * step;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) break;
        if (terrainRows[ny][nx] === 15 || battle.fieldEffects?.some(effect=>effect.wallPlacement && effect.x===nx && effect.y===ny)) break;
        cells.push({ x: nx, y: ny });
        if (battle.units.some(u => u.hp > 0 && u.x === nx && u.y === ny)) break;
      }
    }
    return cells;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= range) cells.push({ x, y });
    }
  }
  return cells;
}

/**
 * 获取十字形 5 格 AOE 落点
 */
export function getCross5Cells(battle, cx, cy) {
  const { width, height } = battle.map;
  return [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]]
    .map(([dx, dy]) => ({ x: cx + dx, y: cy + dy }))
    .filter(p => p.x >= 0 && p.x < width && p.y >= 0 && p.y < height);
}

/**
 * 同角色模型支援判定：
 * 只有 visualActorId 与主攻方相同，且位于目标相邻格（曼哈顿距离=1）的存活友军才可支援！
 */
export function findSupporters(battle, attacker, target) {
  return battle.units.filter(u =>
    u.hp > 0 &&
    !u.bound &&
    u.cloneKind !== 'illusion' &&
    u.id !== attacker.id &&
    u.side === attacker.side &&
    u.visualActorId === attacker.visualActorId &&
    manhattan(u, target) === 1
  );
}

/**
 * 朝向判定（facing: 0上 1右 2下 3左）
 * 背面攻击+4，侧面+2，正面0
 */

function getDirectionalBonus(attacker, target) {
  const attackDir = facingToward(attacker, target);
  if (attackDir === target.facing) return { behind: true, side: false, dmgBonus: 4, accBonus: 10 };
  if ((attackDir + 2) % 4 === target.facing) return { behind: false, side: false, dmgBonus: 0, accBonus: 0 };
  return { behind: false, side: true, dmgBonus: 2, accBonus: 5 };
}

function withGateBonus(value, unit) {
  return unit.gateTurns > 0 ? value * (100 + 15 * unit.gateStage) / 100 : value;
}

export function effectiveAttack(unit) {
  return Math.floor(withGateBonus(unit.stats.attack, unit) * (unit.fourLegTurns>0 ? 1.25 : 1) * (1 + (unit.attackBuff?.pct ?? 0)) * (1 - (unit.statDown?.pct ?? 0)));
}

export function effectiveDefense(unit) {
  const pct = unit.defenseDown?.turns > 0 ? unit.defenseDown.pct : 0;
  const statDown = unit.statDown?.affectsDefense === false ? 0 : unit.statDown?.pct ?? 0;
  return Math.floor(unit.stats.defense * (1 + (unit.defenseBuff?.pct ?? 0)) * (1 - pct) * (1 - statDown));
}

export function effectiveAgility(unit) {
  return Math.floor(withGateBonus(unit.stats.agility, unit)*(unit.unweighted?1.45:1) * (1 - (unit.statDown?.pct ?? 0)));
}

export function applyStatDown(unit, { statDownPct, statDownTurns, statDownAffectsDefense }) {
  if (statDownPct > 0 && statDownTurns > 0) {
    unit.statDown = { pct: statDownPct, turns: statDownTurns, started: false };
    if (statDownAffectsDefense === false) unit.statDown.affectsDefense = false;
  }
}

export function applyDefenseDown(unit, { defenseDownPct, debuffTurns }) {
  if (defenseDownPct > 0 && debuffTurns > 0) {
    unit.defenseDown = { pct: Math.min(1, defenseDownPct), turns: debuffTurns };
  }
}

export function applyBound(unit, turns) {
  if (turns > 0 && (!unit.bound || unit.bound.turns <= turns)) {
    unit.bound = { turns };
    unit.boundTurnStarted = false;
  }
}

export function cleanseAilments(unit) {
  delete unit.darknessUntil;
  delete unit.poison;
  delete unit.defenseDown;
  delete unit.statDown;
  delete unit.bound;
  delete unit.boundTurnStarted;
}

export function applySkillBuffs(unit, { attackUpPct, defenseUpPct, buffTurns }) {
  if (!(buffTurns > 0)) return;
  if (attackUpPct > 0) unit.attackBuff = { pct: attackUpPct, turns: buffTurns };
  if (defenseUpPct > 0) unit.defenseBuff = { pct: defenseUpPct, turns: buffTurns };
}

export function advanceUnitEffects(unit) {
  advancePartOneEffects(unit);
  if (unit.gateTurns > 0) --unit.gateTurns;
  // A newly bound unit must sit out its next turn before a turn of the effect expires.
  if (unit.bound && unit.boundTurnStarted && --unit.bound.turns === 0) delete unit.bound;
  unit.boundTurnStarted = Boolean(unit.bound);
  if (unit.statDown) {
    if (unit.statDown.started && --unit.statDown.turns === 0) delete unit.statDown;
    else unit.statDown.started = true;
  }
  for (const key of ['attackBuff', 'defenseBuff']) {
    if (unit[key] && --unit[key].turns === 0) delete unit[key];
  }
}

/**
 * 计算单次攻击预测（损伤、成功率、支援单位列表）
 */
export function canCounterGrab(battle, attacker, target, action) {
  return target.aiType === 'yoroi' && target.openRound === battle.round && battle.phase === 'player'
    && attacker.actorId === 2 && !attacker.isClone && action.category === 'taijutsu';
}

// HP grows much faster than attack minus defense in the opening campaign.
// Budget the bonus once per action, then spread it over the displayed hits.
function missionImpact(battle, attacker, target, advantage, direction) {
  // A different damage preview would reveal a hidden decoy before it is hit.
  const owner = target.isClone && target.ownerId && battle.units.find(u => u.id === target.ownerId);
  const hp = target.maskedMaxHp ?? target.maxHp ?? 0;
  const balance = Math.max(.7, Math.min(1.35, 1 + advantage / 60));
  const cloneScale = attacker.isClone && attacker.cloneKind !== 'beast' ? .5 : 1;
  return hp * ((owner || target).isBoss ? .14 : .21) * balance * (1 + direction / 20) * cloneScale;
}

export function predictAttack(battle, attacker, target, { power, hits = 1, accuracy = 95, skillName = '攻击', skillId, category, chakraCost = 0, hpCost = 0, toolId, sureHit, soloAttack, minHitDamage = 1, maxHitDamage = Infinity, minTargetHpRatio = 0, followUp, secondaryTarget }) {
  if (attacker.darknessUntil>=battle.round && manhattan(attacker,target)>1) accuracy-=20;
  const mark=markBonus(attacker,target,skillId);
  if (mark.fang || mark.insects) power=Math.ceil(power*1.35);
  if (mark.tracked) accuracy+=24;
  const dir = getDirectionalBonus(attacker, target);
  const attack = effectiveAttack(attacker);
  const control = power === 0;
  const late = isLateMission(battle.stage) && !control && hits > 0 && minHitDamage === 1 && maxHitDamage === Infinity &&
    (!battle.stage.exam?.training || battle.tactical?.lesson === 'chidori');
  const guard = late && attacker.side === 'enemy' && target.side === 'player' && !attacker.isClone
    ? lateDefense(battle.stage, target) : null;
  const defense = effectiveDefense(target) + (guard?.defense ?? 0);
  const sealDiff = category === 'ninjutsu' ? (attacker.stats.seal ?? 10) - (target.stats.seal ?? 10) : 0;
  const sealPower = Math.max(-2, Math.min(3, Math.trunc(sealDiff / 5)));
  const sealAccuracy = Math.max(-6, Math.min(6, Math.trunc(sealDiff / 3)));
  if(skillId==='hidden_lotus' && attacker.gateStage>=5 && attacker.gateTurns)power+=5;
  if(skillId==='front_lotus' && target.airborneBy===attacker.id)power+=9;
  const baseDamage = power + sealPower + attack - defense - 8 + dir.dmgBonus;
  const threshold = power * 2 / 3;
  // Beyond one third of the move's power, further damage reduction has diminishing returns.
  // Scripted grabs and telegraphs supply their own damage bounds.
  const soften = battle.stage?.softenLowDamage && !control && minHitDamage === 1 && maxHitDamage === Infinity && baseDamage < threshold;
  const adjusted = soften ? Math.max(2, Math.ceil(threshold * threshold / (2 * threshold - baseDamage))) : baseDamage;
  // Yoroi threatens an undertrained Sasuke over several attacks. His scripted
  // opener and sustained hold already supply their own damage limits.
  if (attacker.aiType === 'yoroi' && maxHitDamage === Infinity && target.maxHp)
    maxHitDamage = Math.max(minHitDamage, Math.ceil(target.maxHp * .25));
  let perHit = control ? 0 : Math.max(minHitDamage, Math.min(maxHitDamage, adjusted));
  let assistBonus = 0;
  if (battle.stage?.standardMission && !battle.stage.free && !battle.stage.practice &&
      !control && hits > 0 && minHitDamage === 1 && maxHitDamage === Infinity && !minTargetHpRatio) {
    if (attacker.side === 'player' && target.side === 'enemy') {
      const impact = missionImpact(battle, attacker, target, attack - defense, dir.dmgBonus);
      const strength = Math.min(2.25, .7 + power * hits / 40 + (chakraCost > 0 ? .25 : 0));
      perHit += Math.round(impact * strength / hits);
      assistBonus = Math.round(impact * .4);
    } else if (attacker.side === 'enemy' && target.side === 'player' && skillId === 'combo' && !attacker.defensiveOnly && target.maxHp) {
      perHit = Math.max(perHit, Math.round(target.maxHp * .06 + (attack - defense) / 2) + dir.dmgBonus);
    }
  }
  const supporters = control || soloAttack ? [] : findSupporters(battle, attacker, target);
  // The late duels use boss-scale HP. Add their encounter power once per damaging
  // action, so training extra hits and calling a supporter don't multiply it.
  const encounter=battle.stage?.tactical;
  const stationaryFront=attacker.side==='player' && !attacker.moved && !dir.behind && !dir.side;
  const frontPower = stationaryFront ? encounter?.roles?.[target.id]?.stationaryFrontPower : null;
  const strikePower = control || (encounter?.batchA || encounter?.round3) && attacker.isClone ? 0 :
    frontPower ?? encounter?.strikePower?.[attacker.side] ?? 0;
  let attackDamage = perHit * hits + strikePower;
  const lateStrike = late && attacker.side === 'player' && target.side === 'enemy' && !attacker.isClone && !minTargetHpRatio;
  if (lateStrike) {
    const floor = lateActionFloor(battle.stage, target, {
      power, hits, chakraCost, hpCost, advantage: attack - defense, direction: dir.dmgBonus,
      guarded: frontPower != null,
      strikePower, tool: toolId && !chakraCost,
    });
    attackDamage = Math.max(attackDamage, floor);
    assistBonus = Math.round(floor * .2);
  }
  if (guard) attackDamage = Math.max(1, Math.round(attackDamage * guard.scale));
  if (late && attacker.side === 'enemy' && target.side === 'player' && !target.isClone && !attacker.isClone &&
      !battle.stage.fixedDeployment && !minTargetHpRatio && skillId === 'combo' && target.maxHp) {
    // Keep unguarded enemy blows relevant without cancelling defensive training.
    const pressure = Math.min(target.maxHp, 560) * .04 - Math.max(0, defense - attack) / 2;
    attackDamage = Math.max(attackDamage, Math.round(pressure));
  }
  const supportDamage = supporters.length > 0
    ? Math.max(1, 10 + attack - defense - 8) + assistBonus
    : 0;
  const rawDamage = Math.max(attackDamage, minTargetHpRatio ? Math.ceil(target.maxHp*minTargetHpRatio) : 0) + supportDamage;
  const counter = canCounterGrab(battle, attacker, target, { category });
  const finishingMove = skillId === 'lions_barrage' || (skillId === 'combo' && !attacker.skills?.includes('lions_barrage'));
  const finisher = counter && finishingMove &&
    (target.grabKind === 'sweep' ? target.counteredStraight : target.counteredSweep);
  const sandFront=encounter?.roles?.[target.id]?.openingShield && target.defenseBuff && !dir.behind && !dir.side;
  const received=target.rotationTurns ? Math.ceil(rawDamage*.45) : sandFront ? Math.ceil(rawDamage*.7) : rawDamage;
  let totalDamage = finisher ? target.hp : counter ? Math.floor(received * 1.25) : received;
  const modifier = encounter?.damageModifier?.(battle, attacker, target, skillId) ?? 1;
  if (modifier !== 1) totalDamage = Math.round(totalDamage * modifier);
  if (skillId==='reaper_seal' && battle.stage?.id===161) {totalDamage=target.hp;sureHit=true;}
  const waterWall = skillId==='fire_dragon_flame' && target.waterWallUntil>=battle.round;
  if (waterWall) totalDamage=0;
  if (battle.stage?.id===161 && roofRidges.some(p=>p.x===target.x && p.y===target.y) &&
      ['shuriken_shadow','shuriken','kunai'].includes(skillId)) totalDamage=Math.ceil(totalDamage*.85);
  const agiDiff = Math.floor((effectiveAgility(attacker) - effectiveAgility(target)) * 0.5);
  const trapped=skillId==='mind_transfer' && target.bound?.skill==='hair_snare' || skillId==='dragon_fire' && target.bound;
  const dodge=(target.unweighted?12:0)+(target.drunkenTurns?22:0);
  const finalAcc = sureHit || counter || mark.fang || trapped ? 100 : Math.max(30, Math.min(99, accuracy + dir.accBonus + agiDiff + sealAccuracy-dodge));

  // A crossfire needs two actual teammates on opposite sides of the target.
  // Keep the reward separate from clones, critical hits and follow-up attacks.
  let pincer;
  if (battle.stage?.squadMatch && power>0 && totalDamage>0 && !followUp && !secondaryTarget &&
      !soloAttack && !finisher && !supporters.length && !minTargetHpRatio) {
    const mate=pincerPartner(battle,attacker,target);
    if (mate) {
      const visible=target.maskedMaxHp ? {...target,hp:target.maskedMaxHp,maxHp:target.maskedMaxHp} : target;
      const extra=Math.min(36,Math.round(visible.maxHp*.08));
      const damage=hpAfterDamage(battle,visible,totalDamage)-hpAfterDamage(battle,visible,totalDamage+extra);
      if (damage>0) {
        pincer={id:mate.id,name:mate.shortName??mate.name,x:mate.x,y:mate.y,damage};
        totalDamage+=damage;
      }
    }
  }
  let guardHint;
  if (lateStrike) {
    if (waterWall) guardHint = '水阵壁会挡下火遁并反击，换招再攻。';
    else if (target.rotationTurns) guardHint = '回天正在减伤，等它结束再出重招。';
    else if (sandFront) guardHint = '砂盾挡住正面，绕到侧后方再攻。';
    else if (frontPower != null) guardHint = '原地正攻受阻，移动后从侧面或背后出招。';
    else if (modifier < 1 && battle.tactical?.readFace != null) guardHint = '这侧拳路已被看穿，换侧进攻。';
  }
  return {
    skillName,
    ...(guardHint && { guardHint }),
    ...(pincer && {pincer}),
    perHit,
    hits,
    supportDamage,
    totalDamage,
    accuracy: finalAcc,
    criticalChance: control || finisher ? 0 : Math.max(0, Math.min(50, 5 + dir.accBonus + agiDiff)),
    supporters,
  };
}

export function rollAttack(prediction, random = Math.random) {
  const hit = random() * 100 < prediction.accuracy;
  const critical = hit && prediction.totalDamage > 0 && random() * 100 < prediction.criticalChance;
  const flat=prediction.pincer?.damage??0;
  const damage = hit ? Math.floor((prediction.totalDamage-flat) * (critical ? 1.5 : 1))+flat : 0;
  return { hit, critical, damage };
}

/**
 * 查找连携派生技（若不满足特定搭配则返回 null，表示常规两段连携）
 */
export function resolveChainCombo(firstSkillId, secondId) {
  return CHAIN_COMBOS[`${firstSkillId}+${secondId}`] || null;
}

/**
 * 计算替身术触发后的橙色可选瞬移落点范围
 */
export function computeSubstituteLandingCells(battle, unit, escapeRange = 2) {
  const { width, height, terrainRows } = battle.map;
  const cells = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d < 1 || d > escapeRange) continue;
      if (!canPassTerrain(terrainRows[y][x], unit) || barrierBlocks(battle, unit, x, y)) continue;
      if (battle.units.some(u => u.hp > 0 && occupies(u,x,y))) continue;
      cells.push({ x, y });
    }
  }
  return cells;
}

export function computeThreatCells(battle, unit, moves = computeMoveRange(battle, unit)) {
  if (unit.bound || unit.aiType === 'flee') return [];
  const cells = new Map();
  for (const origin of moves) {
    for (const cell of computeAttackCells(battle, origin, 1)) {
      if (battle.map.terrainRows[cell.y][cell.x] === 15) continue;
      cells.set(`${cell.x},${cell.y}`, cell);
    }
  }
  return [...cells.values()];
}

export function getBlastCells(battle, center, radius) {
  return [{ x: center.x, y: center.y }, ...computeAttackCells(battle, center, radius)];
}

export function applyPoison(unit, { poisonTurns = 3, poisonRate = 0.1 } = {}) {
  unit.poison = { turns: Math.max(1, Math.floor(poisonTurns)), rate: Math.max(0, poisonRate) };
}

export function tickPoison(unit, battle) {
  if (!unit.poison || unit.hp <= 0) return false;
  const loss = unit.poison.rate > 0 ? Math.max(1, Math.floor(unit.maxHp * unit.poison.rate)) : 0;
  const before=unit.hp;
  unit.hp = hpAfterDamage(battle, unit, loss, 1);
  if (--unit.poison.turns === 0) delete unit.poison;
  return unit.hp < before;
}

export function getSkillInfo(skillId, member) {
  const rank = member?.skillRanks?.[skillId] || 0;
  return getEffectiveSkillStats(skillId, rank) || SKILLS[skillId];
}

export function getToolInfo(toolId) {
  return TOOLS[toolId] || null;
}
