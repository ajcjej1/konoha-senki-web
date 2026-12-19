import { audio } from '../core/audio.js';

import { ACTORS } from '../data/actors.js';
import { examFormArt } from './examField.js';
import { campaignSkills } from '../data/campaignSkills.js';
import { MODEL_SHEETS, loadSkillPoseSheet } from '../data/directionalModels.js';
import { COMBAT_SHEETS, SKILL_RECORD_MAP, VFX_STRIPS } from '../data/battleAssetManifest.js';
import { stageFrame, stagePlacement, paintStageSprite, paintStageCombatants, drawModelCutin } from './stageSprite.js';
export { sideSpriteFrame } from './stageSprite.js';
import { customSkillCutins } from '../data/customPlay.js';
import { SKILLS } from '../data/skills.js';
import { TOOLS } from '../data/tools.js';
import { drawStrip, loadArena, loadBattleImage, loadCutinRecord, resolveCutinRecord } from './battleAssets.js';
import { resolveBattleAudioCue, resolveBattleSfx } from './battleAudio.js';
import { drawInvasionObstacle } from './invasionField.js';
import { battleSkillPose, cameraJolt, clamp01, CONTACT_STOP_MS, createBattleMotion, motionPoses, segment } from './battleMotion.js';
import { drawAwakening, drawButterflyWings, drawImpactFlash, drawMotionAction, drawMotionGround, drawPoison, drawRecovery } from './battleStageEffects.js';

export function toStageUnit(unit, loadSprite, form) {
  if (!unit) return null;
  const template = ACTORS[unit.visualActorId] || ACTORS[unit.actorId];
  const combat = COMBAT_SHEETS[template.actorId];
  const view = {
    ...unit,
    modelImage: MODEL_SHEETS[template.actorId] ? loadSprite(MODEL_SHEETS[template.actorId]) : null,
    image: template.mapCombatSheet ? null : loadSprite(template.sprite),
    sideImage: template.sideSprite ? loadSprite(template.sideSprite) : null,
    isSheet: template.isSheet,
    facesLeft: template.actorId === 1 || (!template.isSheet && Boolean(template.sideSprite)),
    combat,
    combatImage: loadBattleImage(combat?.src),
  };
  if (form) Object.assign(view, {
    form, image: examFormArt[form] ? loadSprite(examFormArt[form]) : null,
    modelImage: loadSprite(MODEL_SHEETS[form]), sideImage: null, combat: null, isSheet: false,
    facesLeft: ['shukaku', 'half-gaara', 'curse-two'].includes(form),
  });
  return view;
}

export function getStageCutin(actorId, skillId, shouts) {
  const presets = customSkillCutins[actorId] ?? {};
  return { ...presets['*'], ...presets[skillId], ...shouts };
}

function stageEffect(action, title, style, assists) {
  const { category } = action;
  if (['sasuke_chidori','chidori'].includes(action.skillId??action.id)) return 'lightning';
  if (category?.startsWith('summon_')) return 'clone';
  if (category === 'teleport' || category === 'heal') return category;
  if (['defense', 'defense_substitute'].includes(category)) return 'evade';
  if (action.delay != null) return 'explosion';
  if (['dispel', 'disguise', 'passive_terrain', 'barrier'].includes(category)) return 'support';
  if (/火遁|豪火球|凤仙火/.test(title)) return 'fire';
  if (/连弹|重击/.test(title)) return 'heavy';
  if (category === 'projectile' || action.isProjectile || action.lineOnly || style) return 'projectile';
  return assists ? 'support' : 'strike';
}

function inferProjectile(effect, skillId, weapon) {
  if (effect === 'fire') return skillId === 'phoenix_flower' ? 'phoenix' : 'fire';
  if (effect !== 'projectile') return undefined;
  if (/windmill|fuma/.test(weapon)) return 'fuma';
  if (/senbon/.test(weapon)) return 'senbon';
  if (/dart|kunai/.test(weapon)) return 'kunai';
  return 'shuriken';
}

export function getStagePresentation(actorId, action, assists = false) {
  const skillId = action.skillId ?? action.id;
  const skill = SKILLS[skillId];
  const category = action.category ?? skill?.category;
  const title = action.skillName ?? action.name ?? skill?.name;
  // A tool chained into a named technique keeps the first technique's cut-in.
  // A follow-up throw and an ordinary two-person melee assist are still basic actions.
  const usedTool = action.toolId != null || action.toolIndex != null || action.kind === 'gear' || TOOLS[skillId]?.kind === 'gear';
  const namedChain = action.source?.skillId && skillId && skillId !== action.toolId && !TOOLS[skillId];
  const sharinganFollowup = action.sharinganChain && action.source?.skillId === 'sharingan';
  const recordSkill = sharinganFollowup ? 'sharingan' : skillId;
  const direct = (skillId === 'combo' && !sharinganFollowup) || skillId === 'haku_recovery' || skill?.basicAction || action.basicAction ||
    category?.startsWith('passive') || category === 'teleport' || (usedTool && !namedChain);
  const technique = campaignSkills[skillId];
  const spec = direct ? {} : getStageCutin(actorId, recordSkill);
  if (technique && !direct) spec.castShout = title + '！';
  const style = action.projectileStyle ?? technique?.projectileStyle ?? spec.projectileStyle;
  const effect = action.effect ?? technique?.effect ?? spec.effect ?? stageEffect(action, title, style, assists);
  const projectileStyle = style ?? inferProjectile(effect, skillId, action.toolId ?? skillId ?? '');
  const impactArt = action.impactArt ?? technique?.impactArt ?? (/水遁|水龙弹|水翔|大瀑布/.test(title) || skillId === 'haku_water' ? 'water'
    : skillId === 'kancho' ? 'thrust' : /斩首大刀|斩击/.test(title) || skillId === 'zabuza_cleaver' ? 'slash' : undefined);
  const jutsu = !direct && Boolean(action.recordId != null || technique || spec.jutsu || namedChain ||
    resolveCutinRecord(actorId, skillId, action.gateStage) != null || category === 'ninjutsu' ||
    (action.chakraCost ?? skill?.chakraCost) > 0 || (action.hpCost ?? skill?.hpCost) > 0 ||
    skill?.castPose || action.awakening || effect === 'crisis');
  return { skillId, title: spec.title ?? title, spec, effect, impactArt, projectileStyle, gateStage: action.gateStage, jutsu,
    ...(sharinganFollowup && {recordId:resolveCutinRecord(actorId, recordSkill)}) };
}

const WIDTH = 240;
const HEIGHT = 160;
const STRIP_Y = 36;
const STRIP_H = 76;
// The focal points are the eyes in the original dialogue portraits, in image fractions.
const formEyes = {
  'one-tail':['./assets/art/models/one-tail-face.png',.49,.56],
  'curse-two':['./assets/art/models/curse-two-face.png',.59,.50],
  'curse-74':['./assets/art/models/jirobo-curse-face.png',.50,.50],
  'curse-75':['./assets/art/models/kidomaru-curse-face.png',.49,.49],
  'curse-76':['./assets/art/models/tayuya-curse-face.png',.54,.48],
  'curse-77':['./assets/art/models/sakon-curse-face.png',.52,.50],
  'curse-79':['./assets/art/models/kimimaro-curse-face.png',.48,.36],
};
const actorEyes = {70:[.68,.39],71:[.73,.49],72:[.70,.48],73:[.67,.45],74:[.71,.45],
  75:[.64,.53],76:[.63,.48],77:[.70,.44],78:[.68,.55],79:[.65,.44]};
function portraitEye(unit) {
  const form=formEyes[unit?.form];
  if(form)return {image:loadBattleImage(form[0]),x:form[1],y:form[2]};
  const points=!unit?.form && actorEyes[unit?.visualActorId??unit?.actorId];
  if(points)return {image:loadBattleImage(ACTORS[unit.visualActorId??unit.actorId].portrait),x:points[0],y:points[1]};
  return null;
}
const SKIPPABLE = new Set(['eye', 'flash', 'cast']);
export const CUTIN_PHASES = [['eye', 620], ['flash', 120], ['cast', 690]];

// A canvas can lose its context between frames on a phone. Reject the animation
// promise on a render error so the stage's owner can release its modal and turn.
function animationFrames(advance) {
  return new Promise((resolve, reject) => {
    function frame(now) {
      try {
        const done = advance(now);
        if (done === undefined) requestAnimationFrame(frame);
        else resolve(done);
      } catch (error) {
        reject(error);
      }
    }
    requestAnimationFrame(frame);
  });
}

export async function animateAtSpeed(duration, getSpeed, alive, paint = () => {}, skip = () => false) {
  let last = performance.now();
  let elapsed = 0;
  paint(0);
  return animationFrames(now => {
    if (!alive()) return false;
    if (skip()) return true;
    elapsed += Math.max(0, now - last) * getSpeed();
    last = now;
    const progress = Math.min(1, elapsed / duration);
    paint(progress);
    if (progress === 1) return true;
  });
}

async function animateResolve(motion, getSpeed, alive, paint, onContact, onShot) {
  const { duration, contacts, shots } = motion;
  let last = performance.now();
  let time = 0;
  let index = 0;
  let shotIndex = 0;
  let stopped = 0;
  let contact;
  motion.clock = 0;
  paint(0);
  return animationFrames(now => {
    if (!alive()) return false;
    let advance = Math.max(0, now - last) * getSpeed();
    last = now;
    motion.clock += advance;
    if (stopped > 0) {
      const dwell = Math.min(stopped, advance);
      stopped -= dwell;
      advance -= dwell;
    }
    const next = contacts[index];
    const contactReached = next && time + advance >= next.at * duration;
    const frameEnd = contactReached ? next.at * duration : Math.min(duration, time + advance);
    while (shotIndex < shots.length && shots[shotIndex].from * duration <= frameEnd) {
      shotIndex++;
      onShot();
    }
    if (contactReached) {
      contact = next;
      time = contact.at * duration;
      contact.clock = motion.clock;
      stopped = CONTACT_STOP_MS;
      onContact(contact, ++index);
    } else {
      time = frameEnd;
    }
    const p = contact && stopped ? contact.at : time / duration;
    paint(p, contact && { contact, age: motion.clock - contact.clock });
    if (time >= duration) return true;
  });
}

const preparedImages = new WeakSet();
function prepareStageImages(images) {
  const pending = [];
  for (const image of images) {
    if (!image?.src || image.complete || !image.decode || preparedImages.has(image)) continue;
    preparedImages.add(image);
    pending.push(image.decode().catch(() => {}));
  }
  if (!pending.length) return;
  // The opening transition runs concurrently. Slow optional art can join a later
  // frame; it must never hold the combat action or a second cast of the same skill.
  return new Promise(resolve => {
    const timeout = setTimeout(resolve, 250);
    Promise.all(pending).then(() => { clearTimeout(timeout); resolve(); });
  });
}

export async function playBattleStage({
  modal, caster, target, obstacle, support, disguiseAppearance, arena = 'forest', backdrop, sheet, spec = {}, title, effect = 'strike',
  skillId, recordId, gateStage, impactArt, projectileStyle, incomingEffect, recoveryTarget = 'caster', stageBattleCue,
  jutsu = false, cost = 0, hpCost = 0, beforeCaster = caster, beforeTarget = target,
  hit = true, damage = 0, hits = 1, targetCount = 1, supportDamage = 0, poisoned = false, critical = false, evadeKind,
  isControl = false, missLabel = '未命中', bindTurns = 0, chakraDrain = 0, chakraDrained = 0, boundInflicted = false,
  cloneSfxOnField = false, gains = [], chakraGained = 0, getSpeed, alive,
}) {
  const view = document.createElement('section');
  view.className = 'skill-stage';
  view.dataset.effect = effect;
  if (skillId) view.dataset.skill = skillId;
  if (evadeKind) view.dataset.defense = evadeKind;
  view.dataset.arena = arena;
  if (projectileStyle) view.dataset.projectile = projectileStyle;
  const background = backdrop ? loadBattleImage(backdrop) : loadArena(arena);
  const fallbackArena = loadArena('forest');
  const sharingan = evadeKind === 'sharingan';
  const puppetDecoy=evadeKind==='puppet'?toStageUnit({actorId:35},loadBattleImage):null;
  const awakening = ['valley_one_tail_awaken','valley_curse_awaken'].includes(skillId);
  const pact=campaignSkills[skillId],summonId=pact?.beast;
  const stageSummon=summonId?toStageUnit({actorId:summonId,side:caster.side},loadBattleImage):null;
  const oilPartner=skillId==='toad_oil_flame'?toStageUnit({actorId:80,side:caster.side},loadBattleImage):null;
  const trackingDog=skillId==='tracking_fang'&&caster.actorId===7?toStageUnit({actorId:83,side:caster.side},loadBattleImage):null;
  const previewImages=[caster.modelImage,target?.modelImage,disguiseAppearance?.modelImage,stageSummon?.modelImage,
    loadSkillPoseSheet(caster),oilPartner?.modelImage,oilPartner&&loadSkillPoseSheet(oilPartner),trackingDog?.modelImage,trackingDog&&loadSkillPoseSheet(trackingDog),
    puppetDecoy?.image,disguiseAppearance&&loadSkillPoseSheet(disguiseAppearance),jutsu&&portraitEye(sharingan?target:caster)?.image];
  const cutinRecord = recordId ?? resolveCutinRecord(caster.actorId, skillId, gateStage);
  const {castPose,resolvePose,motionKind}=battleSkillPose(skillId,caster.actorId);
  if(castPose)spec={...spec,skillPose:castPose};
  if(motionKind)view.dataset.motionKind=motionKind;
  if (jutsu && !sharingan && cutinRecord != null) view.dataset.cutinRecord = cutinRecord;
  const layers = sharingan ? loadCutinRecord(null, target.actorId) : jutsu ? loadCutinRecord(cutinRecord, caster.actorId) : {};
  const matchingRecord=SKILL_RECORD_MAP[caster.actorId]?.[skillId]!=null || recordId!=null;
  if (!sharingan && (campaignSkills[skillId] || castPose&&!matchingRecord || effect === 'disguise')) {
    // Keep the eye/flash/cast timing, but do not flash the title or illustration of an unrelated old technique.
    delete layers.titleArt; delete layers.main; delete layers.extra;
    if (!caster.form) layers.portrait=loadBattleImage(ACTORS[caster.actorId]?.portrait);
    sheet=null;
  }
  const motion = createBattleMotion({ effect, impactArt, projectileStyle, skillId, motionKind,castPose,resolvePose,jutsu, hits, damage, supportDamage, support, hit, target, obstacle, incomingEffect, critical, evadeKind });
  const smokeEffect = ['clone', 'teleport', 'disguise'].includes(effect) || ['substitute', 'smoke'].includes(evadeKind);
  const strips = [damage > 0 && 'hit', effect, incomingEffect, impactArt, projectileStyle,
    smokeEffect && 'smoke', evadeKind === 'substitute' && 'log'];
  for (const name of new Set(strips)) if (VFX_STRIPS[name]) loadBattleImage(VFX_STRIPS[name].src);
  motion.casterActor=caster.visualActorId??caster.actorId;
  const art = document.createElement('canvas');
  art.id = 'cutscene-canvas';
  art.width = WIDTH;
  art.height = HEIGHT;
  art.setAttribute('aria-label', title);
  const ctx = art.getContext('2d');
  if (!ctx || !alive()) return;
  ctx.imageSmoothingEnabled = false;
  const cue = document.createElement('button');
  cue.type = 'button';
  cue.className = 'skill-stage-cue';
  const caption = document.createElement('span');
  caption.className = 'skill-stage-only';
  caption.textContent = title;
  view.append(art, cue, caption);
  modal.replaceChildren(view);
  modal.hidden = false;
  let phase = 'iris-in';
  let skipCutin = false;
  let skipResolve = false;
  const active = () => alive() && view.isConnected && view.parentElement === modal && !ctx.isContextLost?.();
  let openingPlayed = false;
  let scenePlayback;
  const sceneAudio = resolveBattleAudioCue({
    stageBattleCue, skillId, effect, jutsu,
  });
  const sounds = resolveBattleSfx({ skillId, actorId: caster.actorId, effect, impactArt, projectileStyle,
    shots: motion.shots.length, obstacle, evadeKind, bindTurns, chakraDrain });
  const audioPhase = jutsu ? 'eye' : 'resolve';

  function stopAudio() {
    if (scenePlayback) audio.stopSceneCue(scenePlayback);
    scenePlayback = null;
  }

  const sequence = [
    ['iris-in', 170], ['open', cost ? 440 : 235],
    ...(jutsu ? CUTIN_PHASES : []),
    ['resolve', motion.duration],
    ['iris-out', 170],
  ];
  function skip(event) {
    const key = event.type === 'keydown';
    if (key && (!['Enter', 'KeyZ', 'KeyJ', 'Space'].includes(event.code) || event.repeat)) return;
    if (view.parentElement !== modal) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (jutsu && (phase === 'open' || SKIPPABLE.has(phase))) {
      skipCutin = true;
      stopAudio();
    } else if (phase === 'resolve' && event.target === cue) {
      skipResolve = true;
      stopAudio();
    }
  }
  view.addEventListener('click', skip);
  window.addEventListener('keydown', skip, true);

  function render(p, impact) {
    if (phase === 'eye' || phase === 'flash' || phase === 'cast') {
      drawCutin(ctx, sharingan ? { phase, p, title, caster: target, layers } : { phase, p, title, skillId, spec, caster, sheet, layers, sealCast:effect === 'disguise'||awakening });
      return;
    }
    const deploying = phase === 'resolve';
    const settled = phase === 'iris-out';
    const recovering = effect === 'heal' || (effect === 'crisis' && !motion.exchange);
    const recovery = settled ? 1 : deploying ? clamp01((p - .13) / .73) : 0;
    const cast = phase === 'open' ? p : phase === 'iris-in' ? 0 : 1;
    const targetDamage = damage > 0 ? motion.contacts.reduce((total, contact) => {
      if (contact.clock == null) return total;
      return total + contact.amount * clamp01((motion.clock - contact.clock) / 105);
    }, 0) / damage : 0;
    const casterVitals = interpolate(beforeCaster, caster, effect === 'crisis' ? recovery : cast);
    if (chakraGained) casterVitals.chakra = interpolate(beforeCaster, caster, targetDamage).chakra;
    if (effect === 'heal' && recoveryTarget === 'caster') casterVitals.hp = interpolate(beforeCaster, caster, recovery).hp;
    const targetVitals = target && interpolate(beforeTarget, target,
      settled ? 1 : effect === 'heal' ? recovery : deploying ? targetDamage : 0);
    if (targetVitals && chakraDrained > 0 && deploying) {
      targetVitals.chakra = interpolate(beforeTarget, target, Math.max(targetDamage, clamp01((p - .34) / .35))).chakra;
    }
    const cloneVisible = !stageSummon && effect === 'clone' && (settled || deploying && p > .67);
    const casterGone = effect === 'teleport' && (settled || deploying && p > .58);
    const linger = settled && effect === 'evade';
    const endPose = linger || (settled && target?.hp <= 0);
    const poses = motionPoses(motion, deploying ? p : Number(endPose), impact, target?.hp, target?.maxHp);
    if (phase === 'open' && jutsu && effect !== 'crisis' && p > .12) poses.caster.action = 'seal';
    const changed=disguiseAppearance && (effect==='disguise'||effect==='awaken') && (settled || deploying && p>=.5);
    const activeCaster=changed ? disguiseAppearance : caster;
    view.dataset.casterForm=activeCaster.form??'base';
    const c=poses.caster,t=poses.target;
    c.breathStep=t.breathStep=Math.floor(performance.now()/420)%2;
    if(deploying && castPose && p>.02 && p<.78 && motion.motionKind) {
      const travel=['run1','run2','jump'].includes(c.action);
      const release=motionKind==='cloakArm'?.12:motion.shots[0]?.from??motion.contacts[0]?.at??.38;
      if(!travel)c.skillPose=p>=release?resolvePose:castPose;
    }
    const casterFrame=stageFrame(activeCaster,c), targetFrame=stageFrame(target,t);
    c.authoredPose=casterFrame?.skillPose;
    let casterPlace=stagePlacement(casterFrame,c);
    const targetPlace=stagePlacement(targetFrame,t,1.2,true);
    if (deploying && motion.melee && !motion.arm && casterPlace && targetPlace) {
      const reach=segment(p,.16,.34)*(1-segment(p,.69,.90));
      const source=skillId==='heaven_kick'?(casterPlace.anchors.heel??casterPlace.anchors.foot):
        motionKind==='bladeStrike'?(casterPlace.anchors.tip??casterPlace.anchors.hand):casterPlace.anchors.hand;
      const correction=skillId==='heaven_kick'?Math.min(targetPlace.anchors.foot.x-15-source.x,
        targetPlace.anchors.torso.x-22-casterPlace.anchors.face.x):targetPlace.anchors.torso.x-source.x-(!hit?16:motion.rasengan?7:2);
      c.x+=Math.max(-29,Math.min(29,correction))*reach;
      casterPlace=stagePlacement(casterFrame,c);
    }
    // A missing target (a self technique) still has an aim point for the old debug previews.
    c.anchors=casterPlace?.anchors ?? fallbackAnchors(c);
    t.anchors=targetPlace?.anchors ?? fallbackAnchors(t);
    const [dx, dy] = cameraJolt(impact);

    ctx.fillStyle = '#16231a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    ctx.translate(dx, dy);
    drawArena(ctx, background.naturalWidth ? background : fallbackArena, (deploying || linger) && motion.exchange);
    const extras=[];
    if(puppetDecoy && deploying && p>=(motion.contacts[0]?.at??1) && p<.87){
      extras.push({key:'puppet-decoy',placement:stagePlacement(stageFrame(puppetDecoy),{x:180,y:114},1.2,true),
        opacity:1-segment(p,.72,.87)});
    }
    if(trackingDog && deploying && p>.12 && p<.89){
      const u=segment(p,.12,.38);
      const position=stagePlacement(stageFrame(trackingDog,{skillPose:u<1?'dig':'claw'}),{x:t.x-39+26*u,y:114},1);
      extras.push({key:'tracking-dog',placement:position,opacity:segment(p,.12,.26)*(1-segment(p,.76,.89))});
    }
    if(oilPartner && deploying){
      const position=stagePlacement(stageFrame(oilPartner,{skillPose:'spit'}),{x:100,y:114},.91);
      if(position){
        extras.push({key:'oil-partner',placement:position});
        motion.oilMouth=position.anchors.mouth??position.anchors.face;
      }
    }
    if (support && poses.assist.opacity > 0) {
      const a = poses.assist;
      extras.push({key:'assist',placement:stagePlacement(stageFrame(support,a),a,1.12,true),opacity:a.opacity});
    }
    if (cloneVisible) extras.push({key:'clone',placement:stagePlacement(stageFrame(caster),{x:180,y:114},1.2,true)});
    if(stageSummon && (settled || deploying&&p>.36)) {
      const copies=pact.summonCount??1;
      for(let i=0;i<copies;i++){
        const x=copies===1?177:155+i*19,footY=copies===1?114:108+(i%2)*6;
        const frame=stageFrame(stageSummon,{action:'idle'});
        extras.push({key:'summon-'+i,placement:stagePlacement(frame,{x,y:footY},copies===1?1.12:.88),floorY:footY,opacity:settled?1:segment(p,.36,.58)});
      }
    }
    const front=deploying && impact?.contact.style==='assist'?'assist':deploying && motion.melee?'caster':null;
    paintStageCombatants(ctx,{caster:!casterGone&&{key:'caster',placement:casterPlace,white:c.white},
      target:{key:'target',placement:targetPlace,opacity:t.opacity,white:t.white},extras,front,groundEffects:()=>{
        if(deploying) drawMotionGround(ctx,motion,p,poses,impact);
        if (obstacle) {
          const remaining = motion.contacts[0]?.clock != null ? obstacle.hp : obstacle.hp + damage;
          if (remaining>0) {
            ctx.save();
            ctx.translate(t.x,t.y);
            ctx.scale(2,2);
            drawInvasionObstacle(ctx,obstacle.kind,-16,-15,remaining);
            ctx.restore();
          }
        }
        if(activeCaster.butterfly)drawButterflyWings(ctx,c.anchors,deploying?p:0);
        if(target?.butterfly)drawButterflyWings(ctx,t.anchors,deploying?p:0);
        for(const ghost of poses.ghosts)sprite(ctx,caster,ghost.x,ghost.y,1.2,ghost.mirrored??false,ghost.opacity,true,ghost);
      }});
    view.dataset.frontUnit=front??'';

    if (deploying || linger) drawMotionAction(ctx, motion, linger ? 1 : p, poses);
    if (deploying) {
      if (awakening) {
        drawAwakening(ctx,c.anchors,p,skillId==='valley_one_tail_awaken');
      } else if (effect === 'disguise') {
        if (p > .22 && p < .85) smoke(ctx, c.anchors.torso.x, c.anchors.torso.y, (p - .22) / .63, ['#fff', '#e3eee7', '#aebdaf']);
      } else if (effect === 'clone' || effect === 'teleport') {
        smoke(ctx, c.anchors.torso.x, c.anchors.torso.y, p * 1.7, ['#fbfff2', '#dbe8df', '#b1c1b4']);
        if (effect === 'clone' && p > .24) {
          const burst = (p - .24) / .76;
          smoke(ctx, c.anchors.torso.x, c.anchors.torso.y, burst, ['#fff', '#e3eee7', '#aebdaf']);
          smoke(ctx, 180+c.x-c.anchors.torso.x, c.anchors.torso.y, burst, ['#fff', '#e3eee7', '#aebdaf']);
        }
      } else if (recovering || effect === 'support' && !motion.exchange && !isControl && !['summon','gaze','sand','channel','guard','flute','ground','trap'].includes(motionKind)) {
        const anchors = recoveryTarget === 'target' && target ? t.anchors : c.anchors;
        drawRecovery(ctx, anchors, p, effect === 'crisis', skillId === 'dispel');
        gains.forEach((label, i) => floating(ctx, label, anchors.head.x, Math.max(42,anchors.head.y)-13*i, clamp01((p - .12) / .88), '#afff86'));
      }
      if (chakraGained && motion.contacts[0]?.clock != null) {
        const age = (motion.clock - motion.contacts[0].clock) / 590;
        if (age < 1) floating(ctx, '+' + chakraGained + ' 查', c.anchors.head.x,
          Math.max(42, c.anchors.head.y - 7), age, '#afff86');
      }
      if (boundInflicted && p > .32) {
        ctx.strokeStyle = '#c8a4ff';
        ctx.lineWidth = 2;
        for (const offset of [0, 8, 16]) {
          ctx.beginPath();
          ctx.ellipse(t.anchors.torso.x, t.anchors.torso.y + 8 - offset, 17 + Math.sin(p * 13) * 3, 5, -.16, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    const screenFlash = impact?.contact.critical || impact?.contact.slam || ['grand', 'lightning'].includes(impact?.contact.style);
    if (deploying) {
      if (!screenFlash) drawImpactFlash(ctx, impact);
      if (hit) {
        damageNumbers(ctx, motion, t.anchors.head);
        if (p > .36) {
          const age = (p - .36) / .64;
          if (chakraDrained > 0) floating(ctx, `-${chakraDrained} 查克拉`, t.anchors.head.x, Math.max(42,t.anchors.head.y-6), age, '#8ff3ff');
          if (boundInflicted) floating(ctx, '定身！', t.anchors.head.x, Math.max(32,t.anchors.head.y-18), age, '#e9c8ff');
        }
        const first = motion.contacts[0];
        if (poisoned && first?.clock != null) {
          const age = (motion.clock - first.clock) / 680;
          if (age < 1) {
            drawPoison(ctx, t.anchors.torso.x, t.anchors.torso.y, age);
            floating(ctx, '中毒！', t.anchors.head.x, Math.max(36,t.anchors.head.y-7), age, '#e9a6ff');
          }
        }
      } else if ((motion.exchange || isControl) && p > .34) {
        floating(ctx, missLabel, t.anchors.head.x, Math.max(36,t.anchors.head.y-4), (p - .34) / .66, '#fff5bd');
      }
    }
    panel(ctx, 4, 4, Math.min(232, 26 + title.length * 12), 21);
    ink(ctx, title, 11, 19, '#314b24', 12);
    const sideColor = u => (u?.side === 'enemy' ? '#a24448' : '#426db0');
    statusCard(ctx, 2, casterVitals, sideColor(caster));
    if (targetVitals) statusCard(ctx, 122, targetVitals, sideColor(target));
    else if (cloneVisible) statusCard(ctx, 122, { ...casterVitals, hp: 1, maxHp: 1 }, sideColor(caster));
    else panel(ctx, 122, 123, 116, 35);
    if (screenFlash) drawImpactFlash(ctx, impact);
    const firstHit = motion.contacts[0];
    if (deploying && firstHit?.clock != null && motion.clock - firstHit.clock < 570) {
      if (critical) ink(ctx, '会心一击！', WIDTH / 2, 44, '#ffe388', 17, 'center', '#54251c');
      if (sharingan) ink(ctx, '写轮眼 · 格挡', WIDTH / 2, 44, '#ffb9ad', 15, 'center', '#491f2c');
    }
    if (phase === 'open' && cost > 0) floating(ctx, '-' + cost, 58, 65, p, '#84f390');
    if (phase === 'open' && hpCost > 0) floating(ctx, `-${hpCost} HP`, 58, 50, p, '#ffb286');
    if (phase === 'iris-in' || phase === 'iris-out') iris(ctx, phase === 'iris-in' ? p : 1 - p);
  }

  try {
    const ready = prepareStageImages([...previewImages, background, sheet, ...Object.values(layers),
      caster.image, caster.combatImage, target?.image, target?.combatImage]);
    for (const [step, duration] of sequence) {
      if (step === 'eye' || step === 'resolve') await ready;
      if (!active()) break;
      if (SKIPPABLE.has(step) && skipCutin) continue;
      phase = step;
      view.dataset.phase = step;
      cue.hidden = step !== 'resolve' && !(jutsu && (step === 'open' || SKIPPABLE.has(step)));
      cue.textContent = step === 'resolve' ? '跳过演出' : '跳过特写';
      if (step === audioPhase && sceneAudio) {
        scenePlayback = audio.playSceneCue(sceneAudio.file, { loop: sceneAudio.loop, maxWait: 350 });
      }
      if (sounds.opening && !openingPlayed && (step === audioPhase || step === 'resolve')) {
        openingPlayed = true;
        audio.playSfx(sounds.opening);
      }
      if (step === 'resolve') {
        if (hit && !(effect === 'clone' && cloneSfxOnField)) audio.playSfx(sounds.cast);
        else if (!motion.thrown && (motion.exchange || isControl)) audio.playSfx('evade');
        await animateResolve(motion, getSpeed, () => active() && !skipResolve, render, (contact, count) => {
          view.dataset.impact = String(count);
          if (effect === 'evade') {
            for (const sound of evadeKind ? sounds.defense : ['evade']) audio.playSfx(sound);
            return;
          }
          const impact = contact.style === 'assist' ? 'hit' : sounds.impact;
          if (contact.critical) audio.playSfx('critHit');
          if (impact !== 'hit' || !contact.critical) audio.playSfx(impact);
          if (count === 1 && boundInflicted && impact !== 'bind') audio.playSfx('bind');
        }, () => audio.playSfx(sounds.launch));
        if (!skipResolve && !hit && motion.thrown) audio.playSfx('evade');
      } else {
        // Keep the closing overlay for a physical double-tap interval after an
        // explicit skip, even at high game speed, to absorb a second touch.
        const dismissing = step === 'iris-out' && skipResolve;
        await animateAtSpeed(dismissing ? 260 : duration, dismissing ? () => 1 : getSpeed, active, render,
          () => skipCutin && (step === 'open' || SKIPPABLE.has(step)));
      }
    }
  } catch (error) {
    console.warn('战斗演出已结束', title, error);
  } finally {
    stopAudio();
    window.removeEventListener('keydown', skip, true);
    if (view.parentElement === modal) {
      modal.replaceChildren();
      modal.hidden = true;
    }
  }
}

function interpolate(before, after, progress) {
  const mix = (a, b) => a + (b - a) * progress;
  return { ...after, hp: mix(before.hp, after.hp), chakra: mix(before.chakra, after.chakra) };
}

function ink(ctx, text, x, y, color, size, align = 'left', outline = null) {
  ctx.textAlign = align;
  ctx.font = `bold ${size}px "Microsoft YaHei", sans-serif`;
  if (outline) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = outline;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = '#223e22';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#799653';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#ecf2ce';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
}

export function drawArena(ctx, bg, fullWidth) {
  ctx.fillStyle = '#354c2a';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (bg?.naturalWidth && fullWidth) {
    ctx.drawImage(bg, 0, 0, WIDTH, 123);
  } else if (bg?.naturalWidth) {
    const half = bg.naturalWidth / 2;
    ctx.drawImage(bg, 0, 0, half, bg.naturalHeight, 0, 0, 119, 123);
    ctx.drawImage(bg, half, 0, half, bg.naturalHeight, 121, 0, 119, 123);
  }
  if (!fullWidth) {
    ctx.fillStyle = '#090d08';
    ctx.fillRect(119, 0, 2, 160);
  }
}

export function statusCard(ctx, x, unit, nameColor) {
  panel(ctx, x, 123, 116, 35);
  ink(ctx, unit.name, x + 6, 135, nameColor, 9);
  const rows = [['HP', unit.hp, unit.maxHp, '#dfa23e'], ['查', unit.chakra, unit.maxChakra, '#5db17a']];
  rows.forEach(([label, value, max, color], i) => {
    const y = 143 + 9 * i;
    ink(ctx, label, x + 6, y, '#31472c', 8);
    ctx.fillStyle = '#404839';
    ctx.fillRect(x + 20, y - 5, 60, 5);
    ctx.fillStyle = color;
    ctx.fillRect(x + 20, y - 5, Math.round(60 * (max > 0 ? Math.max(0, Math.min(1, value / max)) : 0)), 5);
    ink(ctx, String(Math.round(value)), x + 106, y, '#243729', 8, 'right');
  });
}

function sprite(ctx,unit,x,y,scale,mirrored=false,opacity=1,sidePose=false,pose={}) {
  const frame=stageFrame(unit,pose,sidePose);
  paintStageSprite(ctx,stagePlacement(frame,{...pose,x,y},scale,mirrored),opacity,pose.white);
}

export function drawCutin(ctx, { phase, p, title, skillId, spec = {}, caster, sheet, layers = {}, showShoutBox = true, sealCast = false }) {
  if (caster?.form) {
    // The transformed fighter uses its own eyes and pose with the same three cut-in phases.
    sheet = null;
    layers = {bg:layers.bg};
  }
  const strip={x:0,y:STRIP_Y,w:WIDTH,h:STRIP_H};
  ctx.fillStyle = '#090e16';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (!(phase === 'cast' && drawCenteredLayer(ctx, layers.titleArt, WIDTH / 2, 17, 228, 30))) {
    ink(ctx, title, WIDTH / 2, 24, '#ffffff', 17, 'center', '#000000');
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, STRIP_Y, WIDTH, STRIP_H);
  ctx.clip();
  if (phase === 'flash') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, STRIP_Y, WIDTH, STRIP_H);
  } else {
    const eye = phase === 'eye';
    const frame = eye ? spec.eyeFrame : spec.castFrames?.[Math.min(spec.castFrames.length - 1, Math.floor(p * spec.castFrames.length))];
    speeds(ctx, p, eye);
    if (eye) {
      const offset = -248 * Math.pow(1 - Math.min(1, p * 2), 3);
      ctx.translate(Math.round(offset), 0);
      ctx.beginPath();
      ctx.moveTo(0, STRIP_Y);
      for (let i = 0; i <= 10; i++) ctx.lineTo(i % 2 ? 231 : 239, STRIP_Y + i * 8);
      ctx.lineTo(0, STRIP_Y + STRIP_H);
      ctx.closePath();
      ctx.clip();
      const eyeArt = layers.eye?.naturalWidth ? layers.eye : layers.recordEye;
      const portrait=portraitEye(caster);
      if (portrait?.image.naturalWidth) {
        const image=portrait.image,zoom=Math.min(2.7*96/image.naturalWidth,STRIP_H/(image.naturalHeight*.31));
        ctx.drawImage(image,WIDTH/2-image.naturalWidth*portrait.x*zoom,STRIP_Y+STRIP_H/2-image.naturalHeight*portrait.y*zoom,image.naturalWidth*zoom,image.naturalHeight*zoom);
        if(skillId==='amaterasu' && p>.30) {
          // The visible iris in Itachi's 3/4 portrait is left of the crop's focus.
          const x=WIDTH/2-7, y=STRIP_Y+STRIP_H/2+12;
          const length=Math.round(15*segment(p,.30,.72));
          ctx.fillStyle='#832934';ctx.fillRect(x,y,2,length);
          if(length>6)ctx.fillRect(x-1,y+6,2,length-5);
        }
      } else if (eyeArt?.naturalWidth) {
        const sy = eyeArt.naturalHeight === 112 ? 32 : 0;
        ctx.drawImage(eyeArt, 0, STRIP_Y - sy);
      } else if (caster?.modelImage?.naturalWidth && drawModelCutin(ctx,caster,true,strip)) {
        // The head crop follows the active pose, including horns, tails and wide silhouettes.
      } else if (layers.portrait?.naturalWidth) {
        const image=layers.portrait;
        const zoom=Math.min(184/image.naturalWidth,STRIP_H/(image.naturalHeight*.48));
        ctx.drawImage(image,(WIDTH-image.naturalWidth*zoom)/2,STRIP_Y+STRIP_H/2-image.naturalHeight*.38*zoom,image.naturalWidth*zoom,image.naturalHeight*zoom);
      } else if (!atlas(ctx, sheet, frame, spec, 0, WIDTH) && caster) {
        drawModelCutin(ctx,caster,true,strip);
      }
    } else if (sealCast && caster) {
      drawModelCutin(ctx,caster,false,strip,'seal',spec.skillPose);
    } else if (layers.main?.naturalWidth) {
      drawCastLayers(ctx, layers, p);
    } else if (spec.dualBust) {
      const sway = Math.round(Math.sin(p * Math.PI) * 8);
      // Distinct cropped panels keep the moving speed lines visible between silhouettes.
      const backed = atlas(ctx, sheet, frame, spec, 22 + sway, 94, 60);
      if (!backed) drawModelCutin(ctx,caster,false,{...strip,x:18+sway,w:96});
      ctx.save();
      ctx.translate(WIDTH, 0);
      ctx.scale(-1, 1);
      if (!atlas(ctx, sheet, frame, spec, 22 + sway, 94, 60)) drawModelCutin(ctx,caster,false,{...strip,x:18+sway,w:96});
      ctx.restore();
    } else if (!atlas(ctx, sheet, frame, spec, 0, WIDTH) && caster) {
      drawModelCutin(ctx,caster,false,strip,spec.skillPose??spec.pose??'idle',spec.skillPose);
    }
  }
  ctx.restore();
  if (!showShoutBox) return;
  panel(ctx, 5, 119, 230, 34);
  const cast = phase === 'cast';
  const defaultEyeShout = caster?.maxChakra === 0 ? '全力以赴！' : '集中查克拉！';
  ink(ctx, cast ? (spec.castShout ?? title + '！') : (spec.eyeShout ?? defaultEyeShout),
    WIDTH / 2, 140, cast ? '#192017' : '#4b48a4', 13, 'center');
}

function drawCenteredLayer(ctx, image, x, y, maxWidth, maxHeight) {
  if (!image?.naturalWidth) return false;
  const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const w = Math.round(image.naturalWidth * scale);
  const h = Math.round(image.naturalHeight * scale);
  ctx.drawImage(image, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  return true;
}

function drawCastLayers(ctx, { bg, main, extra }, p) {
  if (bg?.naturalWidth) {
    const sy = bg.naturalHeight === 112 ? 32 : 0;
    const x = -Math.floor(p * 290) % bg.naturalWidth;
    for (let tile = x; tile < WIDTH; tile += bg.naturalWidth) ctx.drawImage(bg, tile, STRIP_Y - sy);
  }
  const push = 1 + p * .06;
  const breath = Math.sin(p * 2 * Math.PI) * 1.5;
  const center = STRIP_Y + STRIP_H / 2;
  const hasMain = Boolean(main?.naturalWidth);
  const hasExtra = Boolean(extra?.naturalWidth);
  if (hasMain && hasExtra) {
    if (main.naturalWidth <= 144 && extra.naturalWidth < 240) {
      // 施法者居左、忍术主体（火遁/豪火球/凤仙火/风遁等）从施法者身前向右喷射展开，避免遮挡角色脸部
      const mainH = Math.round(STRIP_H * push);
      const mainW = Math.round(main.naturalWidth * (mainH / main.naturalHeight));
      ctx.drawImage(main, Math.round(-6 + p * 6), Math.round(center - mainH / 2 + breath), mainW, mainH);
      const exScale = STRIP_H / extra.naturalHeight;
      const exW = Math.round(extra.naturalWidth * exScale);
      const exH = STRIP_H;
      const exLeft = Math.round(78 + p * 38);
      ctx.drawImage(extra, exLeft, Math.round(STRIP_Y - breath * .5), exW, exH);
    } else if (extra.naturalWidth >= 240) {
      // 全宽叠加层（分身/冰镜/特效线）置于底层或随节奏显影
      drawCenteredLayer(ctx, extra, WIDTH / 2, center, WIDTH, STRIP_H);
      drawCenteredLayer(ctx, main, WIDTH / 2 + (p - .5) * 8, center + breath, Math.min(WIDTH, main.naturalWidth) * push, STRIP_H * push);
    } else {
      // 两段式切镜（如连弹双画面）前后段接力呈现
      const active = p < .5 ? main : extra;
      drawCenteredLayer(ctx, active, WIDTH / 2 + (p - .5) * 10, center + breath, 232 * push, STRIP_H * push);
    }
  } else {
    drawCenteredLayer(ctx, main, WIDTH / 2 + (p - .5) * 9, center + breath, 232 * push, STRIP_H * push);
    drawCenteredLayer(ctx, extra, WIDTH / 2 - (p - .5) * 9, center - breath, 232, STRIP_H);
  }
  const flash = Math.max(0, 1 - Math.abs(p - .11) / .065, 1 - Math.abs(p - .68) / .045);
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash * .28})`;
    ctx.fillRect(0, STRIP_Y, WIDTH, STRIP_H);
  }
}

export function drawPosePreview(ctx, unit, arena, action) {
  drawArena(ctx, loadArena(arena), true);
  const pose={action,x:WIDTH/2,y:action==='jump'?97:114};
  const placement=stagePlacement(stageFrame(unit,pose),pose,1.48);
  paintStageCombatants(ctx,{caster:{key:'caster',placement}});
}

function atlas(ctx, sheet, index, spec, x, width, sideCut = 0) {
  const columns = spec.atlasColumns ?? 5;
  const rows = spec.atlasRows ?? 5;
  if (!(sheet?.naturalWidth >= columns * WIDTH && sheet.naturalHeight >= rows * HEIGHT)
      || !Number.isInteger(index) || index < 0 || index >= rows * columns) return false;
  const cropY = Math.max(0, Math.min(159, spec.cropY ?? 36));
  const cropH = Math.max(1, Math.min(160 - cropY, spec.cropH ?? 76));
  ctx.drawImage(sheet, index % columns * WIDTH + sideCut, Math.floor(index / columns) * HEIGHT + cropY,
    WIDTH - sideCut * 2, cropH, x, STRIP_Y, width, STRIP_H);
  return true;
}

function speeds(ctx, p, eye) {
  ctx.fillStyle = eye ? '#263e73' : '#176d87';
  ctx.fillRect(0, STRIP_Y, WIDTH, STRIP_H);
  for (let i = 0; i < 34; i++) {
    ctx.fillStyle = ['#3cb5ca', '#91e4ef', '#104c7d', '#257d9f'][i % 4];
    ctx.fillRect(((i * 73 - p * 535) % 310 + 310) % 310 - 58, STRIP_Y + (i * 23 % 76), 15 + i % 9 * 8, i % 3 + 1);
  }
}

function smoke(ctx, x, y, p, colors) {
  if (p >= 1) return;
  if (drawStrip(ctx, 'smoke', p, x, y, 1.85)) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - p * .87);
  for (let i = 0; i < 23; i++) {
    const step = i * 2.399;
    const radius = 7 + p * (12 + i % 9);
    const size = 2 * Math.round((1 - p) * (3 + i % 5)) + 3;
    const sx = Math.round(x + Math.cos(step) * radius - size / 2);
    const sy = Math.round(y + Math.sin(step) * radius * .8 - p * 9 - size / 2);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(sx, sy + 2, size + 4, size);
    ctx.fillRect(sx + 2, sy, size, size + 4);
  }
  ctx.restore();
}

function fallbackAnchors(pose) {
  return {foot:{x:pose.x,y:pose.y},hand:{x:pose.x+11,y:pose.y-24},torso:{x:pose.x,y:pose.y-22},
    head:{x:pose.x,y:pose.y-35},face:{x:pose.x,y:pose.y-32}};
}

function damageNumbers(ctx, motion, head) {
  for (const [i, contact] of motion.contacts.entries()) {
    if (contact.clock == null || !contact.amount) continue;
    const age = (motion.clock - contact.clock) / 590;
    if (age < 1) floating(ctx, '-' + contact.amount, Math.max(16,Math.min(218,head.x - 7 + i % 3 * 11)),
      Math.max(42,head.y-7) - i % 2 * 8, age, contact.style === 'assist' ? '#fbf5b6' : '#ffd373');
  }
}

function floating(ctx, text, x, y, p, color) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, 2 * (1 - p));
  ink(ctx, text, x, y - Math.round(p * 20), color, 14, 'center', '#211f24');
  ctx.restore();
}

function iris(ctx, openness) {
  if (openness <= 0) {
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    return;
  }
  if (openness >= 1) return;
  ctx.fillStyle = '#07090b';
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + (1 - openness) * .45;
    const radius = openness * (i % 2 ? 168 : 242);
    const x = 120 + Math.cos(angle) * radius;
    const y = 80 + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill('evenodd');
}
