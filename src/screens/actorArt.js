import { MODEL_SHEETS, modelSheetKey } from '../data/directionalModels.js';
import { ACTION_SHEETS, MODEL_ACTIONS, MODEL_POSES } from '../data/modelPoseMetrics.js';
import { MENU_CHARACTER_ART } from '../data/uiAssetManifest.js';

const DEX_CUTIN_ART = {
  4: './assets/art/cutins/act-21.png',
  5: './assets/art/cutins/act-22.png',
  6: './assets/art/cutins/act-25.png',
  8: './assets/art/cutins/act-30.png',
  9: './assets/art/cutins/act-32.png',
  10: './assets/art/cutins/act-33.png',
  13: './assets/art/cutins/act-41.png',
  15: './assets/art/cutins/act-46.png',
  16: './assets/art/cutins/act-47.png',
  17: './assets/art/cutins/act-48.png',
  18: './assets/art/cutins/act-50.png',
  19: './assets/art/cutins/act-51.png',
  21: './assets/art/cutins/act-60.png',
  22: './assets/art/cutins/act-63.png',
  23: './assets/art/cutins/act-65.png',
  24: './assets/art/cutins/act-67.png',
  25: './assets/art/cutins/act-69.png',
  26: './assets/art/cutins/act-70.png',
  27: './assets/art/cutins/act-71.png',
  28: './assets/art/cutins/act-72.png',
  42: MENU_CHARACTER_ART[7],
};

export function profilePortrait(actor) {
  if (actor.isSheet && actor.portrait === actor.sprite) {
    return `<span class="profile-portrait profile-portrait--sprite" style="background-image:url('${actor.sprite}')" role="img" aria-label="${actor.name}"></span>`;
  }
  return `<img class="profile-portrait" src="${actor.portrait}" alt="${actor.name}">`;
}

const profilePoses = {
  70: 'gaze', 71: 'heavyBlade', 72: 'palm', 73: 'heelDrop', 74: 'lift',
  75: 'bow', 76: 'flute', 77: 'twinKick', 78: 'palm', 79: 'boneSword',
  88: 'staff', 89: 'woodSeal', 90: 'waterDragon', 91: 'roar', 92: 'chakraBlades', 93: 'treeBind',
};

export function profileArt(actor) {
  const pose = profilePoses[actor.actorId];
  if (pose) {
    const key = modelSheetKey(MODEL_SHEETS[actor.actorId]);
    const [left, width, height] = MODEL_ACTIONS[key][pose];
    return `<span class="profile-art profile-art--signature" style="--pose-ratio:${width / height};aspect-ratio:var(--pose-ratio)" role="img" aria-label="${actor.name}招式立绘"><img src="${ACTION_SHEETS[key]}" alt="" style="left:-${left * 100 / width}%"></span>`;
  }
  const art = MENU_CHARACTER_ART[actor.actorId];
  if (art) return `<img class="profile-art" src="${art}" alt="">`;
  const cutin = DEX_CUTIN_ART[actor.actorId];
  if (cutin) {
    const cls = cutin === MENU_CHARACTER_ART[7] ? 'profile-art' : 'profile-art profile-art--cutin';
    return `<img class="${cls}" src="${cutin}" alt="">`;
  }
  if (actor.sprite && MODEL_SHEETS[actor.actorId]===actor.sprite) {
    const key=modelSheetKey(actor.sprite);
    return `<span class="profile-art profile-art--sprite" style="aspect-ratio:auto;overflow:hidden"><img src="${actor.sprite}" alt="${actor.name}" style="display:block;width:${MODEL_POSES[key].length*100}%;max-width:none;height:auto"></span>`;
  }
  if (actor.isSheet) {
    return `<span class="profile-art profile-art--sprite" style="background-image:url('${actor.sprite}')" role="img" aria-label="${actor.name}"></span>`;
  }
  return actor.sprite ? `<img class="profile-art profile-art--unit" src="${actor.sprite}" alt="">` : '';
}
