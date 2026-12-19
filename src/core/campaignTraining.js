import { availableFighterSkills } from '../data/campaignSkills.js';
import { storyStageNumber } from '../data/stages.js';

export function learnedThrough(state) {
  return Math.max(0,...(state.clearedStages ?? []).map(id=>storyStageNumber(id) ?? 0));
}

export function restoreCampaignTraining(state) {
  const chapter=learnedThrough(state);
  const awards=[];
  for (const member of state.party) {
    // The toad pact, Chidori and Rasengan are awarded at the end of their training battle.
    const skills=availableFighterSkills(member.actorId,chapter);
    if (chapter>=43 && member.actorId===1) skills.push('toad_pact');
    if (chapter>=43 && member.actorId===2) skills.push('sasuke_chidori');
    if (chapter>=54 && member.actorId===1) skills.push('naruto_rasengan');
    for (const skill of skills) {
      if (member.learnedSkills.includes(skill)) continue;
      member.learnedSkills.push(skill);
      awards.push({actorId:member.actorId,skill});
    }
  }
  return awards;
}
