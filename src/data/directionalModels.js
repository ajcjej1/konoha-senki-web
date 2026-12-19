import { ACTION_ANATOMY, ACTION_ENDPOINTS, ACTION_SHEETS, MODEL_ACTIONS, MODEL_ANATOMY, MODEL_POSES } from './modelPoseMetrics.js';
import { loadBattleImage } from '../core/imageCache.js';

// Front, back, right, stride, side hit, two front and two rear steps, front hit, rear hit, side cast.
export const MODEL_SHEETS = {
  14: './assets/art/models/gaara.png?v=814181b5b901',
  15: './assets/art/models/kankuro.png?v=93cdff6723e6',
  16: './assets/art/models/temari.png?v=ffc23b3fa026',
  35: './assets/art/models/karasu.png?v=86cdf028a730',
  88: './assets/art/models/hiruzen.png?v=66126b5c9746',
  89: './assets/art/models/hashirama.png?v=a1c1dec5af42',
  90: './assets/art/models/tobirama.png?v=1022e1fa40d0',
  91: './assets/art/models/enma.png?v=7cb948e478ae',
  92: './assets/art/models/asuma.png?v=55d7cee44429',
  93: './assets/art/models/kurenai.png?v=a5de2ced0735',
  'four-legs':'./assets/art/models/four-legs.png',
  'double-wolf':'./assets/art/models/double-wolf.png',
  80: './assets/art/models/gamabunta.png',
  81: './assets/art/models/katsuyu.png',
  82: './assets/art/models/manda.png',
  83: './assets/art/models/pakkun.png',
  84: './assets/art/models/kamatari.png',
  85: './assets/art/models/rain-spider.png',
  86: './assets/art/models/doki.png',
  87: './assets/art/models/akamaru.png',
  30: './assets/art/models/konohamaru.png',
  70: './assets/art/models/itachi.png',
  71: './assets/art/models/kisame.png',
  72: './assets/art/models/kabuto.png',
  73: './assets/art/models/tsunade.png',
  74: './assets/art/models/jirobo.png',
  75: './assets/art/models/kidomaru.png',
  76: './assets/art/models/tayuya.png',
  77: './assets/art/models/sakon.png',
  78: './assets/art/models/jiraiya.png',
  79: './assets/art/models/kimimaro.png',
  'one-tail': './assets/art/models/one-tail.png',
  'curse-two': './assets/art/models/curse-two.png',
  'half-gaara': './assets/art/models/half-gaara.png',
  manda: './assets/art/models/manda.png',
  katsuyu: './assets/art/models/katsuyu.png',
  gamabunta: './assets/art/models/gamabunta.png',
  shukaku: './assets/art/models/shukaku.png',
  fox: './assets/art/models/fox.png',
  akamaru: './assets/art/models/akamaru.png',
  pakkun: './assets/art/models/pakkun.png',
  'curse-74': './assets/art/models/jirobo-curse.png',
  'curse-75': './assets/art/models/kidomaru-curse.png',
  'curse-76': './assets/art/models/tayuya-curse.png',
  'curse-77': './assets/art/models/sakon-curse.png',
  'curse-79': './assets/art/models/kimimaro-curse.png',
};

// The low side frames of Kiba's four-limbed stance use fewer source pixels
// than its idle pose. Keep the crouch readable with the foot still planted.
function poseScale(key,measurements) {
  if (key!=='four-legs') return 1;
  const [,crown,,,,foot]=measurements;
  return Math.max(1,34/(foot-crown));
}

export function modelSheetKey(src) {
  return src.split(/[?#]/,1)[0].split('/').at(-1).replace(/\.png$/,'');
}

export function modelFrame(image, column, flip = false) {
  if (!image?.naturalWidth) return null;
  const key = modelSheetKey(image.currentSrc || image.src || '');
  const frames = MODEL_POSES[key];
  const count = frames?.length ?? 9;
  const w = image.naturalWidth / count, h = image.naturalHeight;
  const index = column < count ? column : 4;
  const pose = frames?.[index];
  const frame = {image, sx:index*w, sy:0, w, h, flip, scale:1, index, key};
  if (pose) {
    frame.anchors = anatomy(pose);
    frame.anatomy = MODEL_ANATOMY[key][index];
    frame.scale = poseScale(key,frame.anatomy);
  }
  return frame;
}

function anatomy([footX,footY,headX,headY,headW,headH,faceX,faceY,handX,handY,torsoX,torsoY]) {
  return {
    foot:{x:footX,y:footY}, head:{x:headX+headW/2,y:headY+headH/2},
    headBounds:{x:headX,y:headY,w:headW,h:headH}, face:{x:faceX,y:faceY},
    hand:{x:handX,y:handY}, torso:{x:torsoX,y:torsoY},
  };
}

const legacyBodies = {
  1:'naruto', 2:'sasuke', 3:'sakura', 4:'ino', 5:'shikamaru', 6:'choji', 7:'kakashi',
  8:'kiba', 9:'shino', 10:'hinata', 11:'neji', 12:'lee', 13:'tenten', 14:'gaara',
  15:'kankuro', 16:'temari', 17:'zaku', 18:'dosu', 19:'kin', 20:'zabuza', 21:'haku', 22:'oboro', 23:'mubi', 24:'kagari',
  25:'gozu', 26:'meizu', 27:'zori', 28:'waraji', 29:'orochimaru', 36:'bear', 37:'tiger', 55:'bee', 56:'yoroi',
};

function poseBody(unit) {
  if (!unit) return null;
  const id = unit.visualActorId ?? unit.actorId;
  const sheet = MODEL_SHEETS[unit.form || id];
  const key = sheet ? modelSheetKey(sheet) : legacyBodies[id];
  return key;
}

export function loadSkillPoseSheet(unit, priority) {
  const key = poseBody(unit);
  if (typeof Image === 'undefined') return null;
  return loadBattleImage(ACTION_SHEETS[key], priority);
}

export function skillPoseFrame(unit, pose) {
  const key = poseBody(unit);
  const data = MODEL_ACTIONS[key]?.[pose];
  const image = loadSkillPoseSheet(unit);
  if (!data || !image?.naturalWidth) return null;
  const [sx,w,h,...points] = data;
  const anchors=anatomy(points);
  for (const [name,[x,y]] of Object.entries(ACTION_ENDPOINTS[key]?.[pose] ?? {})) anchors[name]={x,y};
  const measurements=ACTION_ANATOMY[key][pose];
  return {image,sx,sy:0,w,h,flip:false,scale:poseScale(key,measurements),key,skillPose:pose,anchors,anatomy:measurements};
}

// Side-view inhalation cels share the standing pose's foot. Running silhouettes
// stay in the walk cycle so a waiting ninja never appears to sprint in place.
const breathRows = 'akamaru asuma curse-two doki double-wolf enma four-legs fox gaara gamabunta half-gaara hashirama hiruzen itachi jiraiya jirobo-curse jirobo kabuto kamatari kankuro karasu katsuyu kidomaru-curse kidomaru kimimaro-curse kimimaro kisame konohamaru kurenai manda one-tail pakkun rain-spider sakon-curse sakon shukaku tayuya-curse tayuya temari tobirama tsunade'.split(' ');
export const FIELD_BREATH_SHEET='./assets/art/field-motion/side-breath.png?v=d33c7d410cef';
let breathAtlas;
function sideCycleFrame(frame, stride = false) {
  const row=frame && breathRows.indexOf(frame.key);
  if (!frame || row<0 || typeof Image==='undefined') return frame;
  if (!breathAtlas) {
    breathAtlas=loadBattleImage(FIELD_BREATH_SHEET);
  }
  const y=Math.floor(row/6)+(stride?Math.ceil(breathRows.length/6):0);
  return breathAtlas.naturalWidth ? {...frame,image:breathAtlas,sx:row%6*144,sy:y*80} : frame;
}

export function fieldModelFrame(image, facing, step = 0, attack = false, idle = false) {
  let column;
  if (facing === 0) column = step ? 6 + step : 1;
  else if (facing === 2) column = step ? 4 + step : 0;
  else column = !idle && step === 1 ? 3 : 2;
  if (attack) column = facing === 0 ? 10 : facing === 2 ? 9 : 4;
  const frame=modelFrame(image, column, facing === 3);
  return step && column===2 ? sideCycleFrame(frame,!idle) : frame;
}

export function combatModelFrame(image, action, breathStep = 0) {
  const column = {idle:2, hurt:2, strike1:4, strike2:4, throw:4, windup:11, seal:11, jump:3, run1:3, run2:2, down:3}[action];
  const frame=column == null ? null : modelFrame(image, column);
  if(action==='run2') return sideCycleFrame(frame,true);
  return action==='idle' && breathStep ? sideCycleFrame(frame) : frame;
}

export const poseAnchors = frame => frame?.anchors ?? null;

export function drawFieldPose(ctx,frame,x,y,zoom=1) {
  const foot=frame.anchors?.foot ?? {x:frame.w/2,y:frame.h};
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.translate(Math.round(x),Math.round(y));
  const factor=zoom*frame.scale;
  ctx.scale(frame.flip?-factor:factor,factor);
  ctx.drawImage(frame.image,frame.sx,frame.sy,frame.w,frame.h,-foot.x,-foot.y,frame.w,frame.h);
  ctx.restore();
}
