import { ARENA_BACKGROUNDS, BATTLE_BANNERS, COMBAT_SHEETS, CUTIN_EYES, SKILL_RECORD_MAP, TECHNIQUE_LAYERS, VFX_STRIPS } from '../data/battleAssetManifest.js';
import { EXTRA_ARENA_BACKDROPS } from '../data/uiAssetManifest.js';
import { loadBattleImage } from '../core/imageCache.js';
import { MODEL_SHEETS, loadSkillPoseSheet } from '../data/directionalModels.js';
import { ACTORS } from '../data/actors.js';
export { loadBattleImage };

export const BATTLE_ARENAS = { ...ARENA_BACKGROUNDS, ...EXTRA_ARENA_BACKDROPS };

export function battlefieldArt(stage) {
  const ice = stage.id === 7 || stage.id === 107;
  return {
    map: ice ? './assets/art/haku-ice-floor.png' : stage.id === 8 ? './assets/art/zabuza-mist-floor.png' : stage.mapImage,
    chest: ice ? './assets/art/haku-chest.png' : './assets/art/chest.png',
  };
}

function preloadFieldActor(template) {
  const model = MODEL_SHEETS[template.actorId];
  if (model) loadBattleImage(model, 'high');
  else {
    loadBattleImage(template.sprite, 'high');
    loadBattleImage(template.sideSprite, 'high');
  }
}

function preloadDetails(template) {
  if (navigator.connection?.saveData) return;
  loadBattleImage(template.portrait, 'low');
  loadBattleImage(COMBAT_SHEETS[template.actorId]?.src, 'low');
  loadSkillPoseSheet(template, 'low');
}

export function preloadActor(template) {
  if (!template) return;
  preloadFieldActor(template);
  preloadDetails(template);
}

// Queue every field sprite before optional poses, even on a six-connection HTTP server.
export function preloadRoster(units, { fieldOnly = false } = {}) {
  const roster = new Set(units.map(u => ACTORS[u.visualActorId] ?? ACTORS[u.actorId]).filter(Boolean));
  roster.forEach(preloadFieldActor);
  if (!fieldOnly) roster.forEach(preloadDetails);
}

export function resolveCutinRecord(actorId, skillId, gateStage) {
  const skills = SKILL_RECORD_MAP[actorId];
  const gateRecord = skillId === 'eight_gates' ? skills?.['gate_' + gateStage] : undefined;
  return gateRecord ?? skills?.[skillId];
}

export function loadCutinLayers(actorId, skillId, gateStage) {
  return loadCutinRecord(resolveCutinRecord(actorId, skillId, gateStage), actorId);
}

export function loadCutinRecord(recordId, actorId = TECHNIQUE_LAYERS[recordId]?.actorId) {
  const record = TECHNIQUE_LAYERS[recordId];
  return {
    eye: loadBattleImage(CUTIN_EYES[actorId] ?? record?.eye),
    recordEye: loadBattleImage(record?.eye),
    bg: loadBattleImage(record?.bg),
    main: loadBattleImage(record?.main),
    extra: loadBattleImage(record?.extra),
    titleArt: loadBattleImage(record?.titleArt),
  };
}

export function preloadBattleEffects() {
  for (const { src } of [...Object.values(VFX_STRIPS), ...Object.values(BATTLE_BANNERS)]) loadBattleImage(src);
}

const stageArenas = { 40: 'academy', 41: 'academy', 44: 'academy', 45: 'academy', 107: 'bridge' };
const mapArenas = {
  6: 'bridge', 7: 'ice', 8: 'bridge', 9: 'town', 10: 'alley', 11: 'alley', 12: 'town',
  21: 'warehouse', 22: 'warehouse', 23: 'warehouse', 24: 'death_forest', 25: 'death_forest', 26: 'death_forest',
  27: 'death_forest', 28: 'death_forest', 29: 'death_forest', 30: 'death_forest', 31: 'corridor',
  34: 'warehouse', 35: 'town', 36: 'death_forest', 46: 'death_forest',
};

export function battleArena(stage, map) {
  const specified = stage.arena ?? map.arena;
  if (Object.hasOwn(BATTLE_ARENAS, specified)) return specified;
  if (!stage.free && Object.hasOwn(stageArenas, stage.id)) return stageArenas[stage.id];
  const terrain = [stage.mapType, stage.terrainType, map.type, map.terrainType, stage.title, map.name].filter(Boolean).join(' ');
  if (/冰|雪|ice|snow/i.test(terrain)) return 'ice';
  if (/大桥|桥上|bridge/i.test(terrain)) return 'bridge';
  if (/死亡森林|死之森|death[_ -]?forest/i.test(terrain)) return 'death_forest';
  if (/忍者学校|教室|academy|classroom/i.test(terrain)) return 'academy';
  if (/走廊|木墙|corridor|hallway/i.test(terrain)) return 'corridor';
  if (/仓库|室内|warehouse|indoor/i.test(terrain)) return 'warehouse';
  if (/街巷|后街|巷|alley/i.test(terrain)) return 'alley';
  if (/城镇|小镇|町|town/i.test(terrain)) return 'town';
  return mapArenas[stage.mapId ?? map.mapId] ?? 'forest';
}

export function loadArena(arena) {
  return loadBattleImage(BATTLE_ARENAS[arena] ?? BATTLE_ARENAS.forest);
}

export function drawStrip(ctx, name, progress, x, y, scale = 1, { first = 0, last, mirrored = false } = {}) {
  const strip = VFX_STRIPS[name];
  if (!strip) return false;
  const { src, frames, frameWidth, frameHeight } = strip;
  const image = loadBattleImage(src);
  if (image.naturalWidth < frames * frameWidth || image.naturalHeight < frameHeight) return false;
  const count = (last ?? frames - 1) - first + 1;
  const p = Math.min(1, Math.max(0, progress));
  const index = first + Math.min(count - 1, Math.floor(p * count));
  const w = Math.round(frameWidth * scale);
  const h = Math.round(frameHeight * scale);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;
  if (mirrored) ctx.scale(-1, 1);
  ctx.drawImage(image, index * frameWidth, 0, frameWidth, frameHeight, -Math.floor(w / 2), -Math.floor(h / 2), w, h);
  ctx.restore();
  return true;
}

export function drawBattleBanner(ctx, name, x, y, width) {
  const banner = BATTLE_BANNERS[name];
  if (!banner) return false;
  const image = loadBattleImage(banner.src);
  if (!image.naturalWidth) return false;
  const height = Math.round(width * banner.height / banner.width);
  ctx.drawImage(image, Math.round(x - width / 2), Math.round(y - height / 2), width, height);
  return true;
}
