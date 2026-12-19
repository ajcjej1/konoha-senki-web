import {skillChoreography} from '../data/skillChoreography.js';

export const TAU = 2 * Math.PI;
export const CONTACT_STOP_MS = 60;
export const clamp01 = value => Math.max(0, Math.min(1, value));
export const ease = t => t * t * (3 - 2 * t);
export const segment = (p, from, to) => clamp01((p - from) / (to - from));

export const CASTER_X = 58;
export const TARGET_X = 180;
export const FLOOR = 114;
const CLOSE_X = 148;
const durations = {
  strike: 760, heavy: 975, lightning: 890, projectile: 820, fire: 935, explosion: 850,
  evade: 900, heal: 900, crisis: 900, support: 780, clone: 1040, disguise: 1000, teleport: 650,
};

export function battleSkillPose(skillId,actorId) {
  const entry=skillChoreography[skillId];
  if(skillId==='dispel' && actorId===93)return {castPose:'singleSeal',resolvePose:'sidestep',motionKind:'channel'};
  if(!entry)return {};
  if(skillId==='adamant_staff' && actorId===91)return {...entry,castPose:'transform',resolvePose:'transform'};
  if(skillId==='kancho' && actorId===1)return {...entry,castPose:'throw',resolvePose:'fist'};
  if(skillId==='tracking_fang' && actorId===7)return {castPose:'seal',resolvePose:'slam',motionKind:'summon'};
  if(skillId==='sound_seal_two' && actorId===79)return {...entry,castPose:'slam',resolvePose:'boneBurst'};
  if(skillId==='beheading_dance' && actorId===84)return {...entry,castPose:'sickle',resolvePose:'sickle'};
  return entry;
}

const closeKinds = new Set(['melee','axeKick','kickCombo','palmStrike','bladeStrike','wingDive','rush','barrage','drill','grapple','orbRush','lightningRush']);
const flightKinds = new Set(['weaponThrow','mouthShot','sleeve','fan','palmWave','swarm','fingerShot','bow']);

export function createBattleMotion({ effect, impactArt, projectileStyle, skillId, motionKind, castPose, resolvePose, jutsu, hits, damage, supportDamage, support, hit, target, obstacle, incomingEffect, critical, evadeKind }) {
  const barrage = skillId === 'uzumaki_barrage';
  const kancho = skillId === 'kancho' && effect === 'heavy';
  const lightning = effect === 'lightning' || (effect === 'evade' && incomingEffect === 'lightning');
  const grand = skillId === 'grand_fireball';
  const phoenix = projectileStyle === 'phoenix';
  const windmill = skillId === 'windmill';
  const rasengan=['naruto_rasengan','rasengan','vermilion_rasengan'].includes(skillId);
  const arm=skillId==='fox_arm';
  const actionEffect=effect==='evade'?(incomingEffect??effect):effect;
  const hasTarget=Boolean(target || obstacle);
  const aimed=hasTarget&&(damage>0||!hit||effect==='evade'||['strike','heavy','lightning','projectile','fire'].includes(actionEffect));
  const illusion=Boolean(target && effect==='support' && (skillId==='harem_jutsu'||skillId==='sexy_jutsu'));
  const artAction=motionKind && !(effect==='evade'&&motionKind==='evade');
  const melee = artAction ? aimed && closeKinds.has(motionKind) : ['strike','heavy','lightning'].includes(effect)
    || (rasengan && effect!=='evade') || (effect === 'support' && support);
  const nativeProjectile=['projectile','fire'].includes(actionEffect);
  const thrown = artAction ? aimed&&(flightKinds.has(motionKind)||nativeProjectile&&['channel','puppet','trap','boneWhip'].includes(motionKind)) : nativeProjectile
    || (effect === 'evade' && ['projectile', 'fire'].includes(incomingEffect));
  const targeted = hasTarget && (damage > 0 || !hit);
  const exchange = Boolean(melee || thrown || targeted || illusion || effect === 'evade' || effect === 'explosion');
  const count = phoenix && effect !== 'evade' ? 4
    : effect === 'evade' ? 1 : Math.max(1, Math.min(12, Math.floor(hits || 1)));
  const motion = { skillId, effect, impactArt, projectileStyle, motionKind:artAction?motionKind:null,castPose,resolvePose,jutsu, melee, thrown, exchange, barrage, kancho, lightning, grand, phoenix, windmill, rasengan, arm, hit, support, evadeKind,
    duration: grand ? 1050 : (durations[effect] ?? 650), shots: [], contacts: [] };
  let firstContact = melee && count === 1 && !support ? .44 : .34;
  if (lightning) firstContact = .35;
  if (effect === 'explosion') firstContact = .35;
  if (kancho) firstContact = .39;
  const spread = melee ? (barrage ? .32 : .28) : windmill ? .16 : projectileStyle === 'fuma' ? .20 : .30;
  for (let index = 0; index < count; index++) {
    const at = firstContact + (count > 1 ? index / (count - 1) * spread : 0);
    const y = 78 + (index % 3 - 1) * (melee ? 7 : windmill || phoenix ? 5 : 2);
    if (thrown) motion.shots.push({ from: at - (windmill ? .25 : .21), at, y, index });
    if ((hit && exchange && (hasTarget || effect === 'explosion')) || effect === 'evade') {
      const primary = Math.max(0, damage - supportDamage);
      const amount = Math.floor(primary * (index + 1) / count) - Math.floor(primary * index / count);
      const style = effect === 'evade' ? 'evade' : thrown ? (grand ? 'grand' : projectileStyle ?? 'shuriken') : effect;
      motion.contacts.push({ at, y, amount, style, skillId, slam: barrage && index === count - 1, critical: critical && index === 0 });
    }
  }
  if (support && skillId!=='fang_over_fang' && hit && target && effect !== 'evade') {
    motion.contacts.push({ at: Math.max(.62, (motion.contacts.at(-1)?.at ?? .55) + .075),
      y: 85, amount: supportDamage, style: 'assist', slam: false });
  }
  return motion;
}

export function motionPoses(motion, p, impact, victimHp, victimMaxHp) {
  const { melee, barrage, kancho, lightning, thrown, effect } = motion;
  const caster = { x: CASTER_X, y: FLOOR, lean: 0, angle: 0, walkFrame: 7, action: 'idle' };
  const target = { x: TARGET_X, y: FLOOR, opacity: 1, white: false, action: 'idle' };
  const assist = { x: 231, y: FLOOR, opacity: 0, walkFrame: 7, action: 'idle' };
  const frame = 6 + Math.floor(p * 49) % 3;
  const running = Math.floor(p * 95) % 2 ? 'run2' : 'run1';
  const close = melee && !motion.arm || (effect === 'evade' && !thrown && !motion.motionKind);
  const startRush = lightning ? .12 : .15;
  const endRush = lightning ? .28 : .32;
  const groundX = t => Math.round(CASTER_X + (CLOSE_X - CASTER_X) * (1 - (1 - segment(t, startRush, endRush)) ** 2));
  const retreat = segment(p, .70, 1);
  const reactionAge = Math.max(0, (impact?.age ?? Infinity) - CONTACT_STOP_MS);
  if (close) {
    if (p < startRush) {
      caster.x -= Math.round(5 * Math.sin(segment(p, 0, startRush) * Math.PI));
      caster.lean = -.24 * segment(p, 0, startRush);
      if (p > 0) caster.action = lightning && p < .06 ? 'seal' : 'windup';
    } else if (p < endRush) {
      caster.x = groundX(p);
      caster.lean = lightning ? -.36 : -.26;
      caster.walkFrame = frame;
      caster.action = running;
    } else if (p < .70) {
      const delivered = motion.contacts.filter(contact => contact.at <= p && contact.style !== 'assist');
      const recoil = impact && impact.contact.style !== 'assist' ? 1 - clamp01(reactionAge / 115) : 0;
      caster.x = CLOSE_X + Math.round(8 * recoil);
      caster.y -= Math.round((barrage && delivered.length === 2 ? 15 : 4) * Math.sin(segment(p, .32, .70) * Math.PI));
      caster.lean = -.15 - recoil * .10;
      caster.walkFrame = delivered.length % 2 ? 8 : 6;
      const striking = delivered.length > 0 || !motion.hit && p >= .44;
      if (striking && (recoil > 0 || p < .50)) {
        const beat = Math.floor((impact?.age ?? 0) / 68);
        caster.action = (Math.max(0, delivered.length - 1) + beat) % 2 ? 'strike2' : 'strike1';
      } else caster.action = 'windup';
    } else {
      const jump = Math.sin(Math.PI * retreat);
      caster.x = Math.round(CLOSE_X + (CASTER_X - CLOSE_X) * ease(retreat));
      caster.y -= Math.round(29 * jump);
      caster.angle = barrage ? -TAU * ease(retreat) : -.35 * jump;
      caster.walkFrame = retreat < .65 ? 8 : 6;
      if (retreat > 0 && retreat < .96) caster.action = 'jump';
    }
  } else if (motion.arm) {
    if (p>.08 && p<.78) caster.action=p<.22?'windup':'strike1';
  } else if (thrown) {
    const bend = Math.sin(Math.PI * segment(p, .03, .44));
    caster.x += Math.round(bend * 8);
    caster.lean = -.20 * bend;
    caster.walkFrame = bend > .5 ? 8 : 7;
    if (p > 0 && p < .32) caster.action = effect === 'fire' || motion.impactArt === 'water' ? 'seal' : 'throw';
  } else if (effect === 'crisis' && !motion.exchange && p < .15) {
    caster.action = 'down';
  } else if (p > 0 && p < .78 && (motion.jutsu || effect === 'heal' || effect === 'crisis')) {
    caster.action = 'seal';
  }
  if (motion.skillId==='heaven_kick' && p>=.16 && p<.66) {
    const landing=motion.contacts[0]?.at??.44;
    const lift=segment(p,.16,landing);
    caster.y=FLOOR-Math.round(28*Math.sin(Math.PI*lift));
    caster.action=p<landing-.06?'jump':'kick';
    caster.lean=p<landing-.06?-.12:.12;
  }
  const kind=motion.motionKind,contactAt=motion.contacts[0]?.at??.44;
  if(kind==='wingDive' && p>.14 && p<contactAt+.09) {
    const t=segment(p,.14,contactAt);
    caster.y-=Math.round(20*Math.sin(Math.PI*t));
    caster.lean-=.12*Math.sin(Math.PI*t);
  } else if(kind==='drill' && p>.15 && p<.63){
    caster.angle=Math.sin(p*48)*.50;caster.y-=4;
  } else if(kind==='kickCombo' && p>.22 && p<.64) {
    caster.y-=Math.round(6*Math.abs(Math.sin(p*21)));
    caster.angle=-.16*Math.sin(p*22);
  } else if(kind==='liftRock' && p>.08 && p<.42) {
    caster.lean=-.16*Math.sin(segment(p,.08,.42)*Math.PI);
  }

  if (p >= motion.contacts[0]?.at && motion.evadeKind !== 'sharingan') {
    const last = motion.contacts.filter(contact => contact.at <= p).at(-1);
    const recoil = impact ? Math.sin(clamp01(reactionAge / 128) * Math.PI) : 0;
    const force = last.slam || lightning || motion.grand || motion.projectileStyle === 'fuma' ? 16 : 9;
    target.x += Math.round(force * recoil);
    if (kancho && impact) {
      const lift = clamp01(reactionAge / 285);
      target.y -= Math.round(Math.sin(lift * Math.PI) * 38);
      target.x += Math.round(16 * ease(lift) * (1 - ease(segment(p, .67, 1))));
    }
    target.white = effect !== 'evade' && impact?.age < 1000 / 30;
    if (impact?.age < 155) target.action = 'hurt';
    else if (victimHp <= 0 || victimHp <= victimMaxHp * .1 && p > .63) target.action = 'down';
    if (effect === 'evade') target.opacity = 0;
    if (victimHp <= 0) target.opacity *= 1 - ease(segment(p, .80, 1));
  }
  if (barrage && motion.hit && p >= .40 && p <= .66) {
    target.y -= Math.round(34 * Math.sin(Math.PI * segment(p, .40, .66)));
  }
  if (target.y < FLOOR - 4) target.action = 'down';
  if (effect === 'heal' && p > 0 && p < .78) target.action = 'seal';
  if (motion.support && motion.hit) {
    const approach = segment(p, .18, .44);
    assist.x = Math.round(231 - 23 * ease(approach) + 23 * ease(retreat));
    assist.y -= Math.round(14 * Math.sin(Math.PI * retreat));
    assist.opacity = Math.min(1, approach * 4, (1 - retreat) * 4);
    assist.walkFrame = frame;
    assist.action = p < .44 ? running : p < .62 ? 'windup' : p < .70 ? 'strike1' : 'jump';
    if (motion.skillId==='fang_over_fang') {
      const lunge = ease(segment(p,.15,.34)) * (1-ease(segment(p,.62,.82)));
      assist.x=Math.round(238-52*lunge);
      assist.y=FLOOR-10;
      assist.angle=-Math.sin(p*48)*.55;
      assist.action='strike1';
      assist.skillPose='claw';
      assist.opacity=Math.min(1,segment(p,.06,.16),1-segment(p,.73,.85));
    }
  }

  const ghosts = [];
  if (close && p > startRush + .01 && p < endRush + .02) {
    for (let index = 3; index >= 1; index--) {
      ghosts.push({
        ...caster, x: groundX(p - index * .021),
        walkFrame: 6 + (frame - 6 + index) % 3, opacity: .35 - index * .075,
      });
    }
  }
  if (barrage && p >= .24 && p < .83) {
    const opacity = Math.min(1, segment(p, .24, .34) * 2, 1 - segment(p, .70, .83));
    ghosts.push({ x: 210 - Math.round(13 * Math.sin(segment(p, .35, .68) * Math.PI)), y: FLOOR - (p > .44 && p < .62 ? 15 : 0),
      walkFrame: frame, action: p > .44 && p < .62 ? 'jump' : running, mirrored: true, opacity });
    ghosts.push({ x: 134 + Math.round(12 * Math.sin(segment(p, .24, .65) * Math.PI)), y: FLOOR - 2,
      walkFrame: frame, action: running, opacity: opacity * .77 });
  }
  return { caster, target, assist, ghosts };
}

export function cameraJolt(impact) {
  if (!impact || impact.age >= 142) return [0, 0];
  const { contact, age } = impact;
  const strong = contact.slam || ['heavy', 'lightning', 'fuma', 'explosion', 'grand'].includes(contact.style);
  const strength = Math.round((contact.critical ? 8 : strong ? 5 : 3) * (1 - age / 142));
  const frame = Math.floor(age / 15);
  return [frame % 2 ? -strength : strength, frame % 3 === 0 ? -Math.ceil(strength / 2) : Math.floor(strength / 2)];
}

