import { ACTORS } from '../data/actors.js';
import { availableFighterSkills, fighterSkills } from '../data/campaignSkills.js';
import { lateFreeSkills } from '../data/partOneSkills.js';
import { storyStageNumber } from '../data/stages.js';
import { computeStatsAtLevel } from '../core/growth.js';
import { beastStats } from '../core/battleSummons.js';
import { faceDeploymentOpponent } from '../core/combatRules.js';

export const BATTLE_TILE_WIDTH = 32;
export const BATTLE_TILE_HEIGHT = 16;

// Older suspend slots contain the entire enemy stat block. Keep the damage already
// dealt and all in-progress actions, including fallen summons and the Kiba duo.
export function restoreStoryEnemyStats(stage, fresh, saved) {
  if (stage.id===46 && !stage.free && !stage.practice) {
    const old = saved.find(u=>u.actorId===29 && u.side==='enemy' && !u.isClone);
    const base = fresh.find(u=>u.id===old?.id && u.actorId===29);
    if (base && old.maxHp!==base.maxHp) {
      old.hp=old.hp>0 ? Math.max(1,Math.round(base.maxHp*old.hp/old.maxHp)) : 0;
      old.maxHp=base.maxHp;
      Object.assign(old.stats,base.stats);
      const remaining=old.gear.filter(id=>id==='super_pill').length;
      old.gear=old.gear.filter(id=>id!=='super_pill');
      if (remaining===3) old.gear.push('tower_field_pill');
    }
    return;
  }
  if (stage.free || stage.practice || stage.tactical || !(stage.id >= 47 && stage.id <= 77)) return;
  for (const unit of saved.filter(u => u.side === 'enemy')) {
    let stats = fresh.find(base => base.side === 'enemy' && base.id === unit.id && base.actorId === unit.actorId)?.stats;
    if (!stats && unit.cloneKind === 'beast') {
      const owner = fresh.find(base => base.id === unit.ownerId && base.side === 'enemy');
      if (owner) stats = beastStats(owner, unit.actorId, stage.exam?.summonHp?.[unit.actorId]);
    }
    if (!stats) continue;
    const fraction = unit.hp / unit.maxHp;
    unit.hp = unit.hp > 0 ? Math.max(1, Math.min(stats.hp, Math.round(stats.hp * fraction))) : 0;
    unit.maxHp = stats.hp;
    Object.assign(unit.stats, {hp: stats.hp, attack: stats.attack, defense: stats.defense});
  }
}

export function deployedSkills(stage,actorId,base,encounter) {
  const chapter=stage.free ? (stage.timelineChapter ?? 66) : storyStageNumber(stage.id);
  const permitted=availableFighterSkills(actorId,chapter);
  const later=(fighterSkills[actorId]??[]).filter(([start])=>start>chapter).flatMap(([, ...skills])=>skills);
  return [...new Set([...(encounter?.encounterSkills ?? []),...base.filter(id=>!later.includes(id)),...permitted,
    ...(stage.free && chapter>=66 ? lateFreeSkills[actorId]??[] : [])])];
}

export function createBattleUnits(stage, gameState) {
  const units = [];
  // In story battles the Sand siblings enter as scripted reinforcements.
  // Free battles and practice keep their own roster and selection rules.
  const storyParty = stage.free || stage.practice ? gameState.party
    : gameState.party.filter(member => ![14,15,16].includes(member.actorId));
  let partyMembers = stage.soloActorId
    ? storyParty.filter(m => m.actorId === stage.soloActorId)
    : storyParty.filter(m => m.inSquad);
  if (!stage.playerUnits && !stage.soloActorId && !partyMembers.length && storyParty.length) partyMembers = storyParty.slice(0,1);
  const rosterToSpawn = stage.playerUnits
    ? stage.playerUnits.map(pu => {
        const existing = !stage.free && !stage.fixedDeployment && gameState.party.find(m => m.actorId === pu.actorId);
        return existing ? { member: existing, spawn: pu } : { preset: pu, spawn: pu };
      })
    : partyMembers.map((m, idx) => ({ member: m, spawn: stage.playerSpawns[idx] || stage.playerSpawns[0] }));

  rosterToSpawn.forEach(({ member: m, preset, spawn: sp }) => {
    const actorId = m ? m.actorId : preset.actorId;
    const tpl = ACTORS[actorId];
    const level = m ? m.level : !stage.fixedDeployment && stage.exam && partyMembers.length
      ? Math.round(partyMembers.reduce((sum, member) => sum + member.level, 0) / partyMembers.length) : preset.level;
    const stats = { ...computeStatsAtLevel(tpl, level, m?.attrRanks), ...(stage.tactical ? sp.params : preset?.params) };
    const issuedGear = units.length === 0 ? stage.tactical?.kit?.gear : undefined;
    units.push({
      id: stage.free ? `p_slot_${sp.slot}` : `p_${actorId}`,
      actorId,
      visualActorId: actorId,
      name: tpl.name,
      shortName: tpl.shortName,
      side: 'player',
      level,
      stats,
      hp: stats.hp,
      maxHp: stats.hp,
      chakra: stats.chakra,
      maxChakra: stats.chakra,
      x: sp.x,
      y: sp.y,
      facing: sp.facing ?? 2,
      skills: stage.fixedDeployment ? [...sp.skills] : deployedSkills(stage,actorId,m?.learnedSkills ?? preset?.skills ?? tpl.initialSkills, stage.tactical && {encounterSkills:sp.skills}),
      skillRanks: { ...(m?.skillRanks ?? preset?.skillRanks) },
      fixed: Boolean(sp.fixed),
      gear: [...(m?.equippedTools ?? issuedGear ?? preset?.gear ?? [])],
      moved: false,
      ended: false,
      isClone: false,
      disguiseTurns: 0,
      preparedDefense: null,
    });
  });

  stage.enemies.forEach((e, idx) => {
    const tpl = ACTORS[e.actorId];
    const level = e.matchSoloLevel ? units[0].level : e.level;
    const stats = { ...computeStatsAtLevel(tpl, level), ...e.params };
    const isClone = Boolean(e.isClone || e.cloneKind || e.isDecoy);
    units.push({
      id: e.id ?? `e_${idx}`,
      slot: e.slot ?? idx,
      actorId: e.actorId,
      visualActorId: e.actorId,
      name: e.name || tpl.name,
      shortName: e.shortName || tpl.shortName,
      side: 'enemy',
      level,
      stats,
      hp: isClone ? 1 : stats.hp,
      maxHp: isClone ? 1 : stats.hp,
      chakra: stats.chakra,
      maxChakra: stats.chakra,
      x: e.x,
      y: e.y,
      facing: e.facing ?? 2,
      skills: stage.fixedDeployment ? [...e.skills] : deployedSkills(stage,e.actorId,e.skills ?? ['combo'],e),
      skillRanks: { ...e.skillRanks },
      gear: [...(e.gear || [])],
      moved: false,
      ended: false,
      fixed: Boolean(e.fixed),
      isClone,
      ownerId: isClone ? e.ownerId : undefined,
      cloneKind: isClone ? e.cloneKind ?? 'shadow' : undefined,
      disguiseTurns: 0,
      preparedDefense: null,
      basicAttack: e.basicAttack,
      aiType: e.aiType || (stage.tactics === 'retreat' ? 'flee' : 'chase'),
      defensiveOnly: Boolean(e.defensiveOnly),
      isBoss: Boolean(e.isBoss),
      isTarget: Boolean(e.isTarget),
    });
  });

  for (const clone of units.filter(unit => unit.side === 'enemy' && unit.isClone)) {
    const original = units.find(unit => unit.side === 'enemy' && !unit.isClone
      && (clone.ownerId ? unit.id === clone.ownerId : unit.actorId === clone.actorId));
    clone.ownerId ??= original?.id;
    clone.maskedMaxHp = original?.maxHp ?? (clone.stats.hp > 1 ? clone.stats.hp
      : computeStatsAtLevel(ACTORS[clone.actorId], clone.level).hp);
  }

  (stage.guests || []).forEach((g, idx) => {
    const tpl = ACTORS[g.actorId];
    const stats = g.params ? { ...computeStatsAtLevel(tpl, g.level), ...g.params } : computeStatsAtLevel(tpl, g.level);
    units.push({
      id: `g_${idx}`,
      slot: g.slot ?? idx,
      actorId: g.actorId,
      visualActorId: g.actorId,
      name: g.name || tpl.name,
      shortName: g.shortName || tpl.shortName,
      side: 'guest',
      level: g.level,
      stats,
      hp: stats.hp,
      maxHp: stats.hp,
      chakra: stats.chakra,
      maxChakra: stats.chakra,
      x: g.x,
      y: g.y,
      facing: g.facing ?? 2,
      skills: deployedSkills(stage,g.actorId,g.skills || []),
      skillRanks: {},
      gear: [...(g.gear || [])],
      moved: false,
      ended: false,
      isClone: false,
      disguiseTurns: 0,
      preparedDefense: null,
      isProtectTarget: stage.protectActorId === g.actorId,
      fixed: Boolean(g.fixed),
    });
  });

  if (!stage.free && !stage.practice) for (const unit of units) faceDeploymentOpponent(unit,units);
  return units;
}
