/**
 * GBA 原版角色数值成长公式：
 * min(cap, base + floor((level - 1) * growthPer100Levels / 100))
 */
export const STAT_CAPS = {
  hp: 999,
  chakra: 9,
  attack: 99,
  defense: 99,
  agility: 99,
  move: 5,
  tools: 9,
  seal: 999,
};

export const MAX_LEVEL = 50;

// Tactical relays award the units present at the finish. Elsewhere a guest-only
// story scene falls back to the active squad, just as on the results screen.
export function experienceParticipants(stage, party, participantActorIds) {
  if (stage.tactical) {
    const ids = participantActorIds ?? stage.playerUnits.map(p => p.actorId);
    return ids.map(actorId => party.find(m => m.actorId === actorId) ?? { actorId, guest: true });
  }
  if (stage.exam) {
    const ids = [stage.playerUnits[0].actorId, ...(stage.exam.steps ?? []).map(s => s.relay?.actorId).filter(Boolean)];
    const members = party.filter(m => ids.includes(m.actorId));
    if (members.length) return members;
  }
  return party.filter(m => stage.soloActorId ? m.actorId === stage.soloActorId : m.inSquad);
}

export function expNeededForNextLevel(level, actorId) {
  return ({ 1: 250, 2: 180, 3: 150 }[actorId] ?? 250) + (level - 1) * 15;
}

export const ATTRIBUTE_TRAINING = {
  hp: ['锻炼', '体力', 10],
  attack: ['筋力训练', '攻击', 2],
  defense: ['受身', '防御', 2],
  move: ['跑步训练', '移动', 1],
  chakra: ['精神统一', '查克拉', 1],
  tools: ['忍具整备', '携带上限', 1],
};

export function computeStatsAtLevel(actorTemplate, level, ranks = {}) {
  const b = actorTemplate.baseParams;
  const g = actorTemplate.growthPer100Levels;
  const calc = (key, capKey = key) =>
    Math.min(STAT_CAPS[capKey], b[key] + Math.floor(((level - 1) * (g[key] || 0)) / 100));

  const stats = {
    hp: calc('hp'),
    chakra: calc('chakra'),
    attack: calc('attack'),
    defense: calc('defense'),
    agility: calc('agility'),
    move: calc('move'),
    tools: Math.min(STAT_CAPS.tools, (actorTemplate.baseTools ?? 5) + Math.floor(((level - 1) * (g.tools || 0)) / 100)),
    seal: b.seal ?? 15,
  };
  for (const [stat, [, , step]] of Object.entries(ATTRIBUTE_TRAINING)) {
    stats[stat] = Math.min(STAT_CAPS[stat], stats[stat] + step * (ranks[stat] || 0));
  }
  return stats;
}

export function applyExpAndGetLevelUps(memberState, actorTemplate, gainedExp) {
  const beforeLevel = memberState.level;
  const beforeStats = computeStatsAtLevel(actorTemplate, beforeLevel, memberState.attrRanks);
  memberState.exp += gainedExp;

  let levelsGained = 0;
  const unlockedSkills = [];
  while (memberState.level < MAX_LEVEL && memberState.exp >= expNeededForNextLevel(memberState.level, actorTemplate.actorId)) {
    memberState.exp -= expNeededForNextLevel(memberState.level, actorTemplate.actorId);
    memberState.level += 1;
    memberState.trainingPoints = (memberState.trainingPoints || 0) + 1;
    levelsGained += 1;

    // 检查是否有在该等级新解锁可修炼的技能
    for (const rule of actorTemplate.unlockSkillsByLevel || []) {
      if (rule.level === memberState.level && !memberState.learnedSkills.includes(rule.skillId)) {
        memberState.learnedSkills.push(rule.skillId);
        unlockedSkills.push(rule.skillId);
      }
    }
  }

  const afterStats = computeStatsAtLevel(actorTemplate, memberState.level, memberState.attrRanks);
  const diff = {
    hp: afterStats.hp - beforeStats.hp,
    chakra: afterStats.chakra - beforeStats.chakra,
    attack: afterStats.attack - beforeStats.attack,
    defense: afterStats.defense - beforeStats.defense,
    agility: afterStats.agility - beforeStats.agility,
    move: afterStats.move - beforeStats.move,
    tools: afterStats.tools - beforeStats.tools,
  };

  return {
    leveledUp: levelsGained > 0,
    beforeLevel,
    afterLevel: memberState.level,
    levelsGained,
    diff,
    unlockedSkills,
  };
}
