import { OST_TRACKS, STAGE_SOUNDTRACK } from '../data/soundtrackManifest.js';

export function battleCueForStage(stageId) {
  return STAGE_SOUNDTRACK[stageId]?.battleCueFile ?? OST_TRACKS[15].file;
}

export function resolveBattleAudioCue({ stageBattleCue = OST_TRACKS[15].file, skillId, effect, jutsu }) {
  // Basic attacks and item throws are often shorter than a single musical phrase.
  if (!jutsu || ['heal', 'teleport'].includes(effect) || ['dispel', 'blink', 'transformation'].includes(skillId)) return null;
  return { file: stageBattleCue, loop: true };
}

const utilitySfx = {
  transformation: 'transform', blink: 'blink', dispel: 'dispel', pill: 'pill', strong_pill: 'pill', super_pill: 'pill',
  eat_snack: 'eat', poison_smoke: 'insects', cleanse_pill: 'dispel', aroma_smoke: 'heal',
  crisis: 'crisis', sharingan: 'sharingan', hidden_mist: 'mist', sand_shield: 'sand',
  earth_wall: 'earth', darkness: 'bind', reaper_seal: 'bind', water_wall: 'waterSplash',
  enma_guard: 'transform', adamant_staff: 'transform', two_headed_wolf: 'transform',
};
const skillImpacts = {
  chidori: 'lightning', fireball: 'fire', grand_fireball: 'fire', phoenix_flower: 'fire',
  haku_water: 'waterSplash', haku_mirrors: 'ice', zabuza_cleaver: 'slash', iaido: 'slash',
  demon_chain: 'chain', puppet_jutsu: 'puppet', sand_coffin: 'sand', earth_fish: 'earth',
  uzumaki_barrage: 'barrage', lions_barrage: 'barrage', byakugan_strike: 'barrage',
  bear_palm: 'roarBear', tiger_fang: 'roarTiger', melody_arm: 'soundPierce', slicing_sound_wave: 'soundWave',
  extreme_sound_wave: 'soundWave', parasitic_insects: 'insects', bee_sting: 'insects',
  curse_smoke: 'smoke', pollen_smoke: 'smoke', charm_dart: 'bind',
  reaper_seal: 'barrier', chakra_blades: 'blade', insect_plug: 'insects', insect_sphere: 'insects',
  adamant_staff: 'heavyHit', spider_bow: 'pierce', finger_bullets: 'pierce',
};
const projectileImpacts = { fire: 'fire', phoenix: 'fire', water: 'waterSplash', wind: 'blade', shuriken: 'pierce', fuma: 'pierce' };

export function resolveBattleSfx({ skillId, actorId, effect, impactArt, projectileStyle, shots = 0, obstacle, evadeKind, bindTurns, chakraDrain }) {
  const opening = evadeKind === 'sharingan' || skillId === 'sharingan' ? 'sharingan' : effect === 'crisis' ? 'crisis' : null;
  const cast = utilitySfx[skillId] ?? (effect === 'heal' ? 'heal' : effect === 'teleport' ? 'blink'
    : effect === 'clone' ? 'smoke' : effect === 'support' ? (bindTurns ? 'bind' : 'chime') : null);
  const launches = {
    shuriken: shots > 1 ? 'throwMulti' : 'throwSingle', fuma: shots > 1 ? 'throwMulti' : 'throwSingle', kunai: 'throwSingle',
    senbon: 'senbon', wiredSenbon:'senbon', fire: skillId === 'grand_fireball' ? 'fireGrand' : 'fire', phoenix: 'fire',
    water: skillId === 'water_prison' ? 'waterSplash' : 'water', wind: 'wind', insects: 'insects',
    sound: skillId === 'melody_arm' ? 'soundPierce' : 'soundWave', arrow: 'throwSingle', bone: 'senbon',
  };
  const launch = skillId === 'demon_chain' ? 'chain' : skillId === 'haku_water' ? 'waterSplash' : launches[projectileStyle];
  const impact = skillImpacts[skillId] ?? projectileImpacts[projectileStyle]
    ?? ({ slash: 'blade', water: 'waterSplash', thrust: 'heavyHit' })[impactArt]
    ?? ({ explosion: 'explosion', lightning: 'lightning', fire: 'fire', heavy: 'heavyHit' })[effect]
    ?? (actorId === 36 ? 'roarBear' : actorId === 37 ? 'roarTiger' : bindTurns ? 'bind' : chakraDrain ? 'barrage' : 'hit');
  const defense = evadeKind === 'substitute' ? ['smoke', 'logBounce'] : evadeKind === 'smoke' ? ['smoke'] : [];
  return { opening, cast: opening ? null : cast, launch,
    impact:obstacle?.kind==='tree' && projectileStyle==='fire' ? 'logBounce' : impact, defense };
}
