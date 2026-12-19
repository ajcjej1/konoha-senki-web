import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTORS, createInitialPartyMember } from '../src/data/actors.js';
import { CAMPAIGN_SEQUENCE, STAGES, storyStageNumber } from '../src/data/stages.js';
import { CHAIN_COMBOS, SKILLS, getEffectiveSkillStats } from '../src/data/skills.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { applyExpAndGetLevelUps } from '../src/core/growth.js';
import { predictAttack, rollAttack } from '../src/core/combatRules.js';
import { withRound4Page } from './browser-runtime.mjs';

const basic = { ...SKILLS.combo, skillId: 'combo' };

test('主线第 3–35 关两种升级进度均能正常破防，保留背击、修炼和连携收益', () => {
  const chapters = CAMPAIGN_SEQUENCE.filter(id => STAGES[id].standardMission).map(storyStageNumber);
  assert.deepEqual(chapters, Array.from({ length: 33 }, (_, i) => i + 3));
  for (const bonus of [false, true]) {
    const party = [1, 2, 3].map(id => createInitialPartyMember(id, 1, []));
    let count = 0;
    for (const id of [40, 41, ...CAMPAIGN_SEQUENCE]) {
      const stage = STAGES[id];
      if (storyStageNumber(id) > 35) break;
      const units = createBattleUnits(stage, { party });
      for (const unit of units.filter(u => u.side === 'player')) {
        const hero = { ...unit, x: 1, y: 2, facing: 0 };
        const foes = units.filter(u => u.side === 'enemy' && !u.isClone && u.maxHp > 1);
        if (stage.standardMission) for (const foe of foes) {
          const target = { ...foe, x: 1, y: 1, facing: 2 };
          const battle = { stage, units: [hero, target], round: 1, phase: 'player' };
          const predict = action => predictAttack(battle, hero, target, action).totalDamage;
          const damage = predict(basic);
          const turns = Math.ceil(target.maxHp / damage);
          const label = [id, hero.actorId, hero.level, target.actorId, damage].join('/');
          assert(turns >= 2 && turns <= (target.isBoss ? 10 : 7), label);
          assert(predictAttack(battle, hero, { ...target, facing: 0 }, basic).totalDamage > damage, label);
          assert(predict(getEffectiveSkillStats('combo', 1)) > damage, label);
          if (!stage.physicalOnly && hero.skills.includes('fireball')) {
            assert(predict(SKILLS.fireball) > damage, label);
          }
          assert(predict({ ...CHAIN_COMBOS['multi_clone+combo'], chakraCost: 5 }) > damage, label);
          assert.equal(predict({ ...basic, power: 0 }), 0);
          assert.equal(predict({ ...basic, minHitDamage: 3, maxHitDamage: 3 }), 3);
          if (!target.defensiveOnly) {
            const counter = predictAttack({ ...battle, phase: 'enemy' }, target, hero,
              { ...basic, ...target.basicAttack }).totalDamage;
            assert(counter > 1 && counter < hero.maxHp, label);
          }
          count++;
        }
        const member = party.find(p => p.actorId === hero.actorId);
        if (member) applyExpAndGetLevelUps(member, ACTORS[hero.actorId],
          stage.scoreRule.clearExp + (bonus ? stage.turnBonus.bonusExp : 0));
      }
    }
    assert(count >= 200);
  }
});

test('隐蔽分身预测与本体一致，支援只结算一次，自由战和演习沿用原规则', () => {
  const stage = STAGES[30];
  const units = createBattleUnits(stage, { party: [createInitialPartyMember(1, 18, [])] });
  const hero = { ...units[0], x: 1, y: 2, facing: 0 };
  const battle = { stage, units, round: 1, phase: 'player' };
  const forecast = u => predictAttack(battle, hero, { ...u, x: 1, y: 1, facing: 2 }, basic);
  const decoys = units.filter(u => u.isClone);
  assert(decoys.length > 0);
  for (const decoy of decoys) {
    const real = units.find(u => u.id === decoy.ownerId);
    assert.deepEqual(forecast(decoy), forecast(real));
  }
  const target = units.find(u => u.side === 'enemy' && !u.isClone);
  const solo = forecast(target);
  units.push({ ...hero, id: 'copy', x: 2, y: 1, isClone: true });
  const assisted = forecast(target);
  assert(assisted.supportDamage > 0 && assisted.supportDamage < solo.totalDamage);
  assert.equal(assisted.totalDamage, solo.totalDamage + assisted.supportDamage);
  units.push({ ...hero, id: 'another', x: 0, y: 1, isClone: true });
  assert.equal(forecast(target).totalDamage, assisted.totalDamage);
  assert.equal(rollAttack(assisted, () => .999).damage, 0);
  for (const mode of ['free', 'practice']) {
    battle.stage = { ...stage, [mode]: true };
    const unchanged = forecast(target);
    battle.stage = {};
    assert.deepEqual(unchanged, forecast(target));
  }
});

test('手机实战普攻预览与扣血相符，命中回查，未命中和满查不增加，地图曲不断', async () => {
  await withRound4Page({ width: 390, height: 844 }, async (page, url) => {
    await page.route('**/src/main.js*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.goto(url);
    await page.touchscreen.tap(8, 8);
    await page.evaluate(async () => {
      const { renderBattleScreen } = await import('/src/screens/battleScreen.js');
      const { createBattleUnits } = await import('/src/screens/battleDeployment.js');
      const { createInitialPartyMember } = await import('/src/data/actors.js');
      const { STAGES } = await import('/src/data/stages.js');
      const { audio } = await import('/src/core/audio.js');
      const stage = STAGES[19];
      const mapData = await (await fetch('/src/data/originalMaps/' + stage.mapId + '.json')).json();
      const canvas = document.getElementById('game-canvas');
      const probe = window.pace = { audio };
      probe.mount = ({ miss, full }) => {
        probe.close?.();
        const gameState = { party: [createInitialPartyMember(1, 6, [])], flags: {} };
        const units = createBattleUnits(stage, gameState);
        const hero = units[0];
        hero.facing = 0;
        if (!full) hero.chakra--;
        Object.assign(units[1], { x: 5, y: 4, facing: 2 });
        probe.close = renderBattleScreen({
          uiLayer: document.getElementById('ui-layer'), canvas, stage, mapData, gameState,
          resume: { round: 1, mode: 'browse', units, fieldEffects: [], roundEventsShown: [], crisisTriggered: [] },
          getSpeed: () => 2, setSpeed: () => {}, random: () => miss ? .999 : .5,
          registerDebug: debug => { probe.debug = debug; },
        });
      };
      probe.pos = y => {
        const c = probe.debug.inspect().camera;
        const r = canvas.getBoundingClientRect();
        return [r.left + (5.5 * c.tileWidth - c.x) * r.width / c.width,
          r.top + ((y + .5) * c.tileHeight - c.y) * r.height / c.height];
      };
    });
    const cell = async y => page.touchscreen.tap(...await page.evaluate(y => window.pace.pos(y), y));
    const inspect = () => page.evaluate(() => window.pace.debug.inspect().units);
    for (const options of [{}, { miss: true }, { full: true }]) {
      await page.evaluate(opts => window.pace.mount(opts), options);
      await page.waitForFunction(() => window.pace.debug.inspect().mapReady && window.pace.audio.bgm.currentTime > 0);
      const before = await inspect();
      await page.evaluate(() => {
        const p = window.pace;
        p.pauses = 0;
        p.audio.bgm.addEventListener('pause', () => p.pauses++, { once: true });
      });
      await cell(5);
      await page.locator('#act-skills').tap();
      const combo = page.locator('[data-use-skill="combo"]');
      assert.equal((await combo.innerText()).includes('命中回1查'), !options.full);
      await combo.tap();
      await cell(4);
      const expected = Number(await page.locator('#battle-unit-status b.txt-red').innerText());
      assert(expected > 1);
      await cell(4);
      await page.locator('#face-confirm').waitFor();
      const after = await inspect();
      assert.equal(before[1].hp - after[1].hp, options.miss ? 0 : expected);
      assert.equal(after[0].chakra - before[0].chakra, options.miss || options.full ? 0 : 1);
      assert.equal(await page.evaluate(() => window.pace.pauses), 0);
    }
    await page.evaluate(() => window.pace.close());
  });
});
