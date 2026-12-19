import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTORS, createInitialPartyMember } from '../src/data/actors.js';
import { STAGES, CAMPAIGN_SEQUENCE, storyStageLabel, storyStageNumber } from '../src/data/stages.js';
import { getEffectiveSkillStats, SKILLS } from '../src/data/skills.js';
import { preliminaryMap } from '../src/data/preliminaryDuel.js';
import { finalsMap } from '../src/data/examCampaign.js';
import { continuationMaps } from '../src/data/retrievalCampaign.js';
import { invasionMaps } from '../src/data/invasionChapters.js';
import { applyExpAndGetLevelUps, experienceParticipants } from '../src/core/growth.js';
import { restoreCampaignTraining } from '../src/core/campaignTraining.js';
import { predictAttack } from '../src/core/combatRules.js';
import { createExamState } from '../src/core/examEncounter.js';
import { initTacticalBattle } from '../src/core/tacticalEncounter.js';
import { deployTrainingPair, prepareChidoriLesson } from '../src/core/monthTraining.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';

const partyAt = level => [1, 2, 3].map(id => createInitialPartyMember(id, level));
const maps = [...continuationMaps, ...invasionMaps, finalsMap, preliminaryMap];
function deploy(id, party = partyAt(20)) {
  const stage = STAGES[id], units = createBattleUnits(stage, { party });
  const map = maps.find(m => m.mapId === stage.mapId) ??
    JSON.parse(readFileSync(new URL('../src/data/originalMaps/' + stage.mapId + '.json', import.meta.url)));
  const battle = { stage, map: structuredClone(map), units, round: 1, phase: 'player', cloneSerial: 0, fieldEffects: [] };
  if (stage.exam) createExamState(battle);
  if (stage.tactical) initTacticalBattle(battle, units);
  return battle;
}

function forecast(battle, unit, victim, key = 'combo', overrides = {}) {
  const attacker = { ...unit, x: 3, y: 5, facing: 0 };
  const target = { ...victim, x: 3, y: 4, facing: victim.facing ?? 2 };
  const action = { ...getEffectiveSkillStats(key, unit.skillRanks?.[key]), skillId: key,
    ...battle.stage.tactical?.skillMods?.[key], ...overrides };
  return predictAttack({ ...battle, units: [attacker, target] }, attacker, target, action).totalDamage;
}

test('36–66 和两场插章按实战编队检查每次行动的总伤害，覆盖低经验与回合奖励两条进度', () => {
  const labels = CAMPAIGN_SEQUENCE.filter(id => STAGES[id].lateMission).map(storyStageLabel);
  assert.equal(labels.length, 32);
  assert(labels.includes('50A') && labels.includes('51A') && !labels.includes(53));
  for (const bonus of [false, true]) {
    const party = partyAt(1), state = { party, clearedStages: [], flags: {} };
    const visited = new Set();
    for (const id of [40, 41, ...CAMPAIGN_SEQUENCE]) {
      const stage = STAGES[id];
      if (storyStageNumber(id) >= 36) {
        const b = deploy(id, party);
        if (id === 64) assert(!b.units.some(u => u.side === 'enemy'));
        if (id === 54) deployTrainingPair(b, st => createBattleUnits(st, state));
        const players = b.units.filter(u => u.side === 'player' && !u.fixed && !u.isClone);
        const enemies = b.units.filter(u => u.side === 'enemy' && !u.isClone);
        for (const unit of players) for (const foe of enemies) {
          if (!unit.skills.includes('combo')) continue;
          const hero = { ...unit, moved: true }, target = { ...foe, facing: 2 };
          const label = [storyStageLabel(id), unit.shortName, unit.level, foe.shortName].join('/');
          const hit = forecast(b, hero, target);
          // One unguarded hit per active fighter. This is a damage budget, not a turn simulator.
          const hpToGoal = foe.maxHp * (1 - (stage.tactical?.finishAt ?? 0));
          const size = players.length + (stage.tactical?.reinforcements?.filter(p => !p.owner).length ?? 0);
          assert(Math.ceil(hpToGoal / (size * hit)) <= 10, label + ' 普攻太低 ' + hit);
          // A 160-HP summoned guard should take at least three punches, a boss at least four.
          assert(hit <= foe.maxHp * (foe.maxHp <= 400 ? .4 : .3), label + ' 普攻过强 ' + hit);
          assert(forecast(b, hero, { ...target, facing: 0 }) >= hit, label + ' 背击');
          assert(forecast(b, foe, { ...hero, facing: 2 }) <= hero.maxHp * .26, label + ' 敌方普攻');
          visited.add(id);
        }
      }
      // Complete the rock-wall lesson with Sasuke and let Naruto leave after Lee arrives.
      const ids = id === 54 ? [2] : id === 74 ? [12] : undefined;
      for (const member of experienceParticipants(stage, party, ids)) if (!member.guest) {
        applyExpAndGetLevelUps(member, ACTORS[member.actorId], stage.scoreRule.clearExp + (bonus ? stage.turnBonus.bonusExp : 0));
      }
      state.clearedStages.push(id);
      restoreCampaignTraining(state);
    }
    assert.deepEqual([...visited].map(storyStageLabel), labels);
  }
});

test('忍术收益按一次行动计算，起手、破防、背击、修炼、支援与血线限制仍然有效', () => {
  for (const level of [20, 25, 35, 50]) {
    for (const [id, key] of [[47,'lions_barrage'], [57,'sasuke_chidori'], [60,'sasuke_chidori'],
      [65,'naruto_rasengan'], [68,'lions_barrage'], [73,'shadow_strangle'], [76,'naruto_rasengan'], [77,'naruto_rasengan']]) {
      const b = deploy(id, partyAt(level)), hero = { ...b.units[0], moved: true };
      const target = { ...b.units.find(u => u.id === 'e_0'), facing: 2 };
      const normal = forecast(b, hero, target), special = forecast(b, hero, target, key);
      assert(special >= normal * 1.2, [id, key, level, normal, special].join('/'));
      assert(special <= target.maxHp * .30, '一次多段攻击重复计算了体力加成');
    }
  }
  for (const id of [52, 53, 57, 59]) {
    const b = deploy(id), unit = b.units[0];
    const target = { ...b.units.find(u => u.id === (id === 59 ? 'e_1' : 'e_0')), facing: 2 };
    const direct = forecast(b, unit, target), flank = forecast(b, unit, { ...target, facing: 1 });
    assert(direct > 1 && flank >= direct * 1.7, id + ' 正面防御应当有意义');
    assert.equal(forecast(b, unit, { ...target, rotationTurns: 1 }), Math.ceil(direct * .45));
  }
  const b = deploy(47), [hero, foe] = b.units;
  Object.assign(hero, { x: 3, y: 5 });
  Object.assign(foe, { x: 3, y: 4, facing: 2 });
  const basic = forecast(b, hero, foe);
  assert(forecast(b, { ...hero, skillRanks: { combo: 3 } }, foe) > basic);
  assert.equal(forecast(b, hero, { ...foe, openRound: 1 }), Math.floor(basic * 1.25));
  assert.equal(forecast(b, hero, { ...foe, openRound: 1, grabKind: 'sweep', counteredStraight: true, hp: 211 }, 'lions_barrage'), 211);
  const punch = () => predictAttack(b, hero, foe, { ...SKILLS.combo, skillId: 'combo' });
  b.units.push({ ...hero, id: 'copy', x: 2, y: 4, isClone: true });
  const pair = punch();
  assert(pair.supportDamage > 1 && pair.supportDamage < basic / 2);
  assert.equal(pair.totalDamage, basic + pair.supportDamage);
  b.units.push({ ...hero, id: 'copy2', x: 4, y: 4, isClone: true });
  assert.equal(punch().totalDamage, pair.totalDamage);
});

test('低等级队伍能承受追击战的多段技，原地追击、控制技、分身、剧情限伤和对战隔离保留', () => {
  for (const id of [68, 76]) {
    const b = deploy(id), [hero, foe] = b.units;
    const target = { ...hero, facing: 2 };
    const key = id === 68 ? 'twin_fists' : 'lions_barrage';
    const hit = forecast(b, foe, target, key);
    assert(hit > hero.maxHp * .1 && hit <= hero.maxHp * .25);
    b.tactical.lastImpact = { id: target.id, x: 3, y: 4, round: 1 };
    assert.equal(forecast(b, foe, target, key), Math.round(hit * 2.6));
  }
  const b = deploy(65), [hero] = b.units, target = { ...b.units.find(u => u.id === 'e_0'), facing: 2 };
  assert.equal(forecast(b, hero, target, 'shadow_possession'), 0);
  const baseline = { ...b, stage: { ...b.stage, lateMission: false } };
  const clone = { ...hero, isClone: true, cloneKind: 'shadow' };
  assert.equal(forecast(b, clone, target), forecast(baseline, clone, target));
  assert.equal(forecast(b, hero, target, 'combo', { maxHitDamage: 2 }), forecast(baseline, hero, target, 'combo', { maxHitDamage: 2 }));
  for (const key of ['free', 'practice', 'hotseatPvp', 'online']) {
    const copy = { ...b, stage: { ...b.stage, [key]: true } };
    assert.equal(forecast(copy, hero, target), forecast(baseline, hero, target));
    assert.equal(forecast(copy, target, hero), forecast(baseline, target, hero));
  }
});

test('通灵修行后临时补齐写轮眼和千鸟所需查克拉，读档不重复恢复，队伍存档未变', () => {
  const party = partyAt(20), snapshot = structuredClone(party), b = deploy(54, party);
  const { hero, boss } = deployTrainingPair(b, stage => createBattleUnits(stage, { party }));
  assert.equal(hero.chakra, SKILLS.sharingan.chakraCost + SKILLS.sasuke_chidori.chakraCost);
  assert(forecast(b, hero, boss, 'sasuke_chidori') > forecast(b, hero, boss));
  hero.chakra -= SKILLS.sharingan.chakraCost;
  prepareChidoriLesson(hero);
  assert.equal(hero.chakra, SKILLS.sasuke_chidori.chakraCost);
  const old = { stats: { chakra: 5 }, maxChakra: 5, chakra: 3 };
  prepareChidoriLesson(old);
  prepareChidoriLesson(old);
  assert.deepEqual([old.maxChakra, old.chakra, old.stats.chakra], [6, 4, 6]);
  assert.deepEqual(party, snapshot);
});

test('目标预览只在本次出手会受阻时提示砂盾、回天、水阵壁或被读招', () => {
  const setup = id => {
    const b = deploy(id);
    const hero = { ...b.units[0], x: 5, y: 7, moved: true };
    const enemy = { ...b.units.find(u => u.id === 'e_0'), x: 5, y: 6, facing: 2 };
    b.units = [hero, enemy];
    return { b, hero, enemy, hit: (key = 'combo') => predictAttack(b, hero, enemy, { ...SKILLS[key], skillId: key }) };
  };
  const sand = setup(57);
  sand.enemy.defenseBuff = { pct: .3, turns: 2 };
  const guarded = sand.hit();
  assert.match(guarded.guardHint, /砂盾/);
  sand.enemy.facing = 1;
  assert(sand.hit().totalDamage > guarded.totalDamage);
  assert.equal(sand.hit().guardHint, undefined);
  const rotation = setup(55);
  rotation.enemy.rotationTurns = 1;
  assert.match(rotation.hit().guardHint, /回天/);
  const roof = setup(161);
  roof.enemy.waterWallUntil = roof.b.round;
  const fire = roof.hit('fire_dragon_flame');
  assert.equal(fire.totalDamage, 0);
  assert.match(fire.guardHint, /水阵壁/);
  assert.equal(roof.hit().guardHint, undefined);
  const valley = setup(76);
  const original = valley.hit().totalDamage;
  Object.assign(valley.b.tactical, { phase: 1, readFace: 2 });
  assert.equal(valley.hit().totalDamage, Math.round(original / 2));
  assert.match(valley.hit().guardHint, /换侧/);
  valley.b.tactical.readFace = 1;
  assert.equal(valley.hit().guardHint, undefined);
  assert.equal(valley.hit().totalDamage, Math.round(original * 1.25));
});
