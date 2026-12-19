import { ACTORS } from '../data/actors.js';
import { computeStatsAtLevel } from './growth.js';

export function isLateMission(stage) {
  return stage?.lateMission && !stage.free && !stage.practice && !stage.hotseatPvp && !stage.online;
}

// Size the whole action by the original formation. Summons, losses and swapping
// a fighter mid-battle must never raise or lower everybody else's damage.
const formationShare = [0, .12, .082, .068, .044, .044];

function actionShare(stage, hp) {
  if (hp <= 400) return .20;
  const {round3, finishAt, arrivalRound} = stage.tactical ?? {};
  // In the short duels the fight ends with 40-45% HP still on the board.
  if (round3 && arrivalRound <= 7 && finishAt) return (1 - finishAt) / 7.5;
  const attackers = stage.playerUnits?.filter(p => !p.fixed).length || 1;
  const reinforcements = stage.tactical?.reinforcements?.filter(p => !p.owner).length ?? 0;
  return formationShare[attackers + reinforcements] ?? .044;
}

export function lateActionFloor(stage, target, {power, hits, chakraCost, hpCost, advantage, direction, guarded, strikePower, tool}) {
  const hp = target.maskedMaxHp ?? target.maxHp;
  if (!hp) return 0;
  // A small puppet gets the same frontal guard as its larger counterparts.
  const share = guarded ? .12 : actionShare(stage, hp);
  const position = guarded ? .42 : 1 + direction * .025;
  const stats = Math.max(.91, Math.min(1.15, 1 + (advantage + 15) / 180));
  // Price the full technique once. A six-hit move doesn't get six HP bonuses.
  const effort = Math.min(.4, chakraCost * .10 + hpCost * .008);
  const strength = tool ? .65 : 1 + Math.min(.75, effort + (power * hits - 12) * .009);
  // A large flat encounter bonus can otherwise make spending chakra pointless.
  const technique = strikePower * (1 + Math.min(.32, (strength - 1) * .6));
  return Math.round(Math.max(hp * share * position * stats * strength, technique));
}

// These tactical enemies have fixed attack values tuned against a level 35
// party. Below that level both the defense gap on EACH hit and the smaller
// health pool amplify damage. Compensate only for missing natural growth,
// preserving stat training, scenario-specific HP, and defense modifiers.
export function lateDefense(stage, unit) {
  if (!stage.tactical || stage.fixedDeployment || unit.isClone) return null;
  const spawn = stage.playerUnits?.find(p => p.actorId === unit.actorId) ?? stage.tactical.relayPlayer;
  const actor = ACTORS[unit.actorId];
  if (!actor || spawn?.actorId !== unit.actorId || !(unit.level < spawn.level)) return null;
  const base = computeStatsAtLevel(actor, unit.level);
  const reference = computeStatsAtLevel(actor, spawn.level);
  return {
    defense: spawn.params?.defense == null ? reference.defense - base.defense : 0,
    scale: spawn.params?.hp == null ? base.hp / reference.hp : 1,
  };
}
