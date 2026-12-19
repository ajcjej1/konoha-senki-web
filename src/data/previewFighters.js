import { customFreeBattle } from './customPlay.js';
import { ACTORS } from './actors.js';
import { soundFinalForms } from './partOneSkills.js';

const skillOwners = new Map();
for (const {actorId, initialSkills, unlockSkillsByLevel} of Object.values(ACTORS)) {
  const rosterSkills = customFreeBattle.roster.find(fighter => fighter.actorId === actorId)?.skills ?? [];
  for (const id of [...initialSkills, ...unlockSkillsByLevel.map(step => step.skillId), ...rosterSkills, ...(soundFinalForms[actorId] ?? [])]) {
    if (!skillOwners.has(id)) skillOwners.set(id, new Set());
    skillOwners.get(id).add(actorId);
  }
}
const casterOverrides = {
  wolf_fang: 8, wolf_bite: 8, release_wolf: 8,
  fox_arm: 1, vermilion_rasengan: 1, dark_chidori: 2, curse_wing: 2,
  shadow_coat: 5, sand_arm: 14, air_bullet: 14, kusanagi: 29,
  bear_palm: 36, tiger_fang: 37, bee_sting: 55, toad_leap: 80,
};

export function previewCaster(action, selected) {
  if (action.actorId) return action.actorId;
  const owners = skillOwners.get(action.id);
  if (action.id === 'sound_seal_two') return owners.has(selected) ? selected : 79;
  return casterOverrides[action.id] ?? (owners?.size === 1 ? [...owners][0] : selected);
}

export function previewAppearance(id, actorId) {
  if (soundFinalForms[actorId]?.includes(id)) return {form: 'curse-' + actorId};
  switch (id) {
    case 'sound_seal_two': return {nextForm: 'curse-' + actorId, effect: 'awaken'};
    case 'valley_curse_awaken': return {nextForm: 'curse-two', effect: 'awaken'};
    case 'valley_one_tail_awaken': return {nextForm: 'one-tail', effect: 'awaken'};
    case 'sand_manifest': return {nextForm: 'shukaku', effect: 'awaken'};
    case 'dark_chidori': case 'curse_wing': return {form: 'curse-two'};
    case 'fox_arm': case 'vermilion_rasengan': return {form: 'one-tail'};
    case 'air_bullet': return {form: 'shukaku'};
    case 'sand_arm': return {form: 'half-gaara'};
    case 'four_legs': return {nextForm: 'four-legs', effect: 'disguise'};
    case 'beast_clone': return {actorId: 87, nextActor: 8, effect: 'disguise'};
    case 'two_headed_wolf': return {form: 'four-legs', nextForm: 'double-wolf', partner: 87, effect: 'disguise'};
    case 'release_wolf': return {form: 'double-wolf', nextActor: 8, effect: 'disguise'};
    case 'wolf_fang': case 'wolf_bite': return {form: 'double-wolf'};
    case 'fang_over_fang': return {form: 'four-legs', partner: 87, partnerModel: 8};
    default: return {};
  }
}
