import assert from 'node:assert/strict';
import { ACTORS, createInitialPartyMember } from '../src/data/actors.js';
import { resolveChainCombo } from '../src/core/combatRules.js';
import { applyExpAndGetLevelUps, expNeededForNextLevel } from '../src/core/growth.js';
import { SKILL_RECORD_MAP, TECHNIQUE_LAYERS } from '../src/data/battleAssetManifest.js';
import { customFreeBattle } from '../src/data/customPlay.js';
import { SKILLS, getEffectiveSkillStats } from '../src/data/skills.js';
import { STAGES } from '../src/data/stages.js';

export function checkSignatureData() {
  const roster = customFreeBattle.roster;
  const legacy=roster.filter(entry=>entry.actorId<=29);
  assert.deepEqual(legacy.map(entry => entry.actorId).sort((a, b) => a - b), Object.keys(SKILL_RECORD_MAP).map(Number));
  const mapped = new Set();
  const alternateTriggers = { 1: ['clone', 'harem_jutsu', 'uzumaki_barrage'], 2: ['grand_fireball', 'phoenix_flower'], 20: ['clone'], 21: ['dart'] };
  for (const { actorId, skills } of legacy) {
    const sceneSkills = Object.entries(SKILL_RECORD_MAP[actorId]);
    assert(sceneSkills.some(([skill]) => skill !== '*'));
    for (const [skill, record] of sceneSkills) {
      mapped.add(record);
      assert.equal(TECHNIQUE_LAYERS[record].actorId, actorId);
      const gateAlias = actorId === 12 && /^gate_[1-5]$/.test(skill) && skills.includes('eight_gates');
      assert(skill === '*' || skill === 'crisis' || gateAlias || alternateTriggers[actorId]?.includes(skill)
        || (SKILLS[skill] && skills.includes(skill)), `${actorId}/${skill}`);
    }
  }
  // Sakura's original punch artwork remains available in the art viewer.
  assert.deepEqual(Object.keys(TECHNIQUE_LAYERS).map(Number).filter(id=>!mapped.has(id)),[15]);
  assert.equal(Object.keys(TECHNIQUE_LAYERS).length,75);
  assert.deepEqual([SKILL_RECORD_MAP[2].windmill, SKILL_RECORD_MAP[2].crisis, SKILL_RECORD_MAP[3].dispel,
    SKILL_RECORD_MAP[3].inner_sakura], [7, 78, 16, 17]);
  for (const id of [25, 26, 27]) assert(STAGES[id].enemies.every(enemy => !enemy.skills.includes('fireball')));
  for (const [actor, level, skillId] of [[1, 2, 'sexy_jutsu'], [1, 10, 'multi_clone'], [2, 11, 'lions_barrage'], [3, 8, 'inner_sakura']]) {
    assert(ACTORS[actor].unlockSkillsByLevel.some(entry => entry.level === level && entry.skillId === skillId));
  }
  assert.equal(ACTORS[1].unlockSkillsByLevel.find(rule => rule.skillId === 'sexy_jutsu').grantOnLoad, true);
  const naruto = createInitialPartyMember(1, 1);
  for (let level = 1; level <= 12; level++) {
    assert.equal(naruto.learnedSkills.includes('sexy_jutsu'), level >= 2);
    assert.equal(naruto.learnedSkills.includes('multi_clone'), level >= 10);
    assert(!naruto.learnedSkills.includes('harem_jutsu'));
    applyExpAndGetLevelUps(naruto, ACTORS[1], expNeededForNextLevel(level, 1));
  }
  const narutoRoster = roster.find(entry => entry.actorId === 1).skills;
  assert(narutoRoster.includes('sexy_jutsu') && narutoRoster.includes('multi_clone'));
  assert(!narutoRoster.includes('harem_jutsu') && !SKILLS.harem_jutsu);
  const sexy = SKILLS.sexy_jutsu;
  assert.deepEqual([sexy.chakraCost, sexy.range, sexy.accuracy, sexy.hits], [1, 1, 60, 1]);
  assert.deepEqual([0, 1, 2, 3].map(rank => getEffectiveSkillStats('sexy_jutsu', rank).power), [5, 10, 15, 15]);
  assert.equal(SKILLS.multi_clone.category, 'chain_prep');
  assert.equal(SKILLS.multi_clone.chainable, true);
  assert.deepEqual([0, 1, 2, 3].map(rank => {
    const first = getEffectiveSkillStats('multi_clone', rank);
    return [first.chakraCost, first.chainBonusHits];
  }), [[5, 0], [5, 1], [5, 2], [5, 3]]);
  const harem = resolveChainCombo('multi_clone', 'sexy_jutsu');
  const barrage = resolveChainCombo('multi_clone', 'combo');
  assert.deepEqual([harem.id, harem.power, harem.hits, harem.accuracy, harem.range, harem.aoeShape,
    harem.bindTurns, harem.defenseDownPct, harem.debuffTurns, harem.effect],
  ['harem_jutsu', 7, 5, 98, 1, 'single', 1, .2, 3, 'support']);
  assert.deepEqual([barrage.id, barrage.power, barrage.hits, barrage.accuracy, barrage.range], ['uzumaki_barrage', 10, 5, 95, 1]);
  assert.deepEqual([SKILL_RECORD_MAP[1].harem_jutsu, SKILL_RECORD_MAP[1].uzumaki_barrage], [4, 5]);
  for (const skillId of ['iaido', 'bear_palm', 'tiger_fang', 'bee_sting', 'leaf_whirlwind', 'leaf_hurricane', 'front_lotus', 'hidden_lotus']) {
    assert.equal(SKILLS[skillId].chakraCost, 0);
    assert.equal(SKILLS[skillId].category, 'taijutsu');
  }
  return `${roster.length} 人技能，${mapped.size} 条原版战斗映射，小樱普通拳原画仅在图鉴预览`;
}

export async function checkSignatureArtwork(page) {
  const counts = await page.evaluate(async () => {
    const [{ TECHNIQUE_LAYERS }, { loadCutinRecord }, { drawCutin }] = await Promise.all([
      import('/src/data/battleAssetManifest.js'), import('/src/screens/battleAssets.js'), import('/src/screens/battleStage.js'),
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 160;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const seen = new Set();
    ctx.drawImage = function (image, ...args) {
      seen.add(image);
      CanvasRenderingContext2D.prototype.drawImage.call(this, image, ...args);
    };
    function pixels(y, height) {
      return new Set(new Uint32Array(ctx.getImageData(0, y, 240, height).data.buffer)).size;
    }
    let records = 0;
    let extras = 0;
    for (const record of Object.values(TECHNIQUE_LAYERS)) {
      const layers = loadCutinRecord(record.recordId);
      await Promise.all(Object.values(layers).filter(Boolean).map(image => image.decode()));
      seen.clear();
      drawCutin(ctx, { phase: 'eye', p: .82, title: '预览', layers });
      if (!seen.has(layers.eye) || pixels(37, 65) < 12) throw new Error(`特写 ${record.recordId} 未绘制眼部`);
      seen.clear();
      drawCutin(ctx, { phase: 'cast', p: .28, title: '预览', layers });
      drawCutin(ctx, { phase: 'cast', p: .72, title: '预览', layers });
      if (![layers.bg, layers.main, layers.titleArt, layers.extra].filter(Boolean).every(image => seen.has(image)) || pixels(37, 65) < 12) {
        throw new Error(`特写 ${record.recordId} 未绘制全部图层`);
      }
      if (layers.extra) extras++;
      records++;
    }
    return { records, extras };
  });
  assert.equal(counts.records, 75);
  assert(counts.extras > 0);
  return `${counts.records} 条特写实绘，${counts.extras} 条包含额外叠加层`;
}
