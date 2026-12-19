import assert from 'node:assert/strict';
import { invasionSkills } from '../src/data/invasionSkills.js';
import { campaignSkills } from '../src/data/campaignSkills.js';
import { customPreviewSkills, extraSkills } from '../src/data/customPlay.js';
import { CHAIN_COMBOS, SKILLS } from '../src/data/skills.js';
import { skillChoreography } from '../src/data/skillChoreography.js';
import { CASTER_X, createBattleMotion, motionPoses } from '../src/screens/battleMotion.js';

export function checkChoreography() {
  const skills = { ...Object.fromEntries(Object.keys(invasionSkills).map(id=>[id,SKILLS[id]])), ...campaignSkills, ...extraSkills, ...customPreviewSkills };
  for (const id of ['sasuke_chidori', 'naruto_rasengan']) skills[id] = SKILLS[id];
  for (const combo of Object.values(CHAIN_COMBOS)) {
    if (['uzumaki_barrage', 'harem_jutsu'].includes(combo.id)) skills[combo.id] = combo;
  }
  assert.deepEqual(Object.keys(skillChoreography).sort(), Object.keys(skills).sort());
  for (const [id, skill] of Object.entries(skills)) {
    for (const field of ['castPose', 'resolvePose', 'motionKind']) {
      assert.ok(skill[field], id + ' 缺少 ' + field);
      assert.equal(skill[field], skillChoreography[id][field], id + ' 的定义与动作表不一致');
      if (SKILLS[id]) assert.equal(SKILLS[id][field], skill[field], id + ' 实战数据不一致');
    }
  }
  assert.equal(SKILLS.heaven_kick.castPose, 'kick');
  assert.equal(SKILLS.heaven_kick.resolvePose, 'heelDrop');
  assert.notEqual(SKILLS.twin_fists.resolvePose, SKILLS.twin_kicks.resolvePose);
  for (const id of ['tsukuyomi', 'amaterasu', 'byakugan', 'sharingan']) {
    assert.equal(SKILLS[id].motionKind, 'gaze', id);
  }
  assert.equal(SKILLS.crow_genjutsu.motionKind, 'crows');
  assert.equal(SKILLS.ogre_flute.resolvePose, 'flute');
  assert.equal(SKILLS.dream_flute.castPose, 'flute');
  assert.equal(SKILLS.spider_bow.resolvePose, 'bow');
  assert.equal(SKILLS.fox_arm.motionKind, 'cloakArm');
  assert.equal(SKILLS.curse_wing.motionKind, 'wingDive');
  assert.equal(SKILLS.toad_mouth.projectileStyle, undefined);
  assert.equal(SKILLS.toad_mouth.resolvePose, 'slam');
  const dances = ['camellia_dance', 'willow_dance', 'larch_dance', 'clematis', 'bracken', 'finger_bullets'];
  assert.equal(new Set(dances.map(id => SKILLS[id].resolvePose)).size, dances.length);
  for (const id of ['tsukuyomi','amaterasu','crow_genjutsu','ogre_flute','dream_flute','sand_coffin',
    'shadow_strangle','thread_gentle_fist','toad_mouth','fox_arm','bracken','larch_dance']) {
    const skill = skills[id];
    const scene = { ...skill, skillId:id, target:{}, hit:true, damage:20, supportDamage:0 };
    for (const variant of [{}, {support:{}, supportDamage:4}, {hit:false, damage:0},
      {effect:'evade', incomingEffect:skill.effect, evadeKind:'substitute', damage:0}]) {
      const motion = createBattleMotion({...scene, ...variant});
      assert.equal(motion.shots.length, 0, id + ' 出现了通用投射弹道');
      for (const time of [.12,.22,.34,.44,.70]) {
        assert.equal(motionPoses(motion,time,null,100,100).caster.x, CASTER_X, id + ' 施术者离开原位');
      }
    }
  }
  return Object.keys(skills).length + ' 招均从实际技能定义绑定特写与出招';
}
