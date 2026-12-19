import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPartyMember } from '../src/data/actors.js';
import { STAGES, storyStageLabel } from '../src/data/stages.js';
import { restoreCampaignTraining } from '../src/core/campaignTraining.js';
import { withRound4Page } from './browser-runtime.mjs';
import { playExamCampaign } from './regression-exam-campaign.mjs';

test('手机点选目标能区分正面受阻与绕侧，预测扣血一致，封穴时普攻不回查', async () => {
  await withRound4Page({ width: 390, height: 844 }, async (page, url) => {
    await page.route('**/src/main.js*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.goto(url);
    await page.touchscreen.tap(8, 8);
    await page.evaluate(async () => {
      const { renderBattleScreen } = await import('/src/screens/battleScreen.js');
      const { createBattleUnits } = await import('/src/screens/battleDeployment.js');
      const { initTacticalBattle } = await import('/src/core/tacticalEncounter.js');
      const { createInitialPartyMember } = await import('/src/data/actors.js');
      const { preliminaryMap } = await import('/src/data/preliminaryDuel.js');
      const { STAGES } = await import('/src/data/stages.js');
      const stage = STAGES[52], canvas = document.getElementById('game-canvas');
      const probe = window.latePace = {};
      probe.open = flank => {
        probe.close?.();
        const gameState = { party: [createInitialPartyMember(1, 20)], flags: {} };
        const units = createBattleUnits(stage, gameState);
        const mapData = structuredClone(preliminaryMap);
        const b = { stage, units, map: mapData, round: 1 };
        initTacticalBattle(b, units);
        const [hero, foe] = units;
        Object.assign(hero, { x: 5, y: 9, facing: 0, chakra: 1, tenketsuTurns: flank ? 1 : 0 });
        Object.assign(foe, { x: 5, y: 8, facing: flank ? 1 : 2 });
        probe.close = renderBattleScreen({
          uiLayer: document.getElementById('ui-layer'), canvas, stage, mapData, gameState,
          resume: { units, round: 1, mode: 'browse', tactical: b.tactical, exam: b.exam,
            fieldEffects: [], roundEventsShown: [], crisisTriggered: [] },
          getSpeed: () => 6, setSpeed: () => {}, random: () => .5,
          registerDebug: debug => { probe.debug = debug; },
        });
      };
      probe.point = y => {
        const c = probe.debug.inspect().camera, r = canvas.getBoundingClientRect();
        return [r.left + (5.5 * c.tileWidth - c.x) * r.width / c.width,
          r.top + ((y + .5) * c.tileHeight - c.y) * r.height / c.height];
      };
    });
    const cell = async y => page.touchscreen.tap(...await page.evaluate(n => window.latePace.point(n), y));
    const inspect = () => page.evaluate(() => window.latePace.debug.inspect().units);
    const damage = [];
    for (const flank of [false, true]) {
      await page.evaluate(value => window.latePace.open(value), flank);
      await page.waitForFunction(() => window.latePace.debug.inspect().mapReady);
      const before = await inspect();
      await cell(9);
      await page.locator('#act-skills').tap();
      const punch = page.locator('[data-use-skill="combo"]');
      assert.equal((await punch.innerText()).includes('命中回1查'), !flank);
      await punch.tap();
      await cell(8);
      const hint = page.locator('#battle-unit-status .exam-hint');
      assert.equal((await hint.innerText()).includes('原地正攻受阻'), !flank);
      if (!flank) assert(await hint.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      const predicted = Number(await page.locator('#battle-unit-status b.txt-red').innerText());
      await cell(8);
      await page.locator('#face-confirm').waitFor();
      const after = await inspect();
      assert.equal(before[1].hp - after[1].hp, predicted);
      assert.equal(after[0].chakra - before[0].chakra, flank ? 0 : 1);
      damage.push(predicted);
    }
    assert(damage[1] > damage[0] * 1.7);
    await page.evaluate(() => window.latePace.close());
  });
});

// Load an untrained campaign slot via the title screen. The usual trial starts
// at level 35 and cannot detect early exhaustion on a low-experience route.
for (const id of [54, 68, 76, 77]) {
  test('20 级存档从标题进入第 ' + storyStageLabel(id) + ' 关并完成战斗', async () => {
    await withRound4Page({ width: 1000, height: 800 }, async (page, url) => {
      // Leave the test driver's normal 300x speed in effect through the last
      // clash. A single frame now spans the entire nominal animation.
      if (id === 77) await page.addInitScript(() => {
        Object.defineProperty(window, 'tacticalClashPreview', { configurable: true, get: () => false, set() {} });
      });
      await page.goto(url + '/?trial=' + id + '&debug=1');
      await page.waitForFunction(() => window.konohaDebug && document.querySelector('#briefing-root'));
      const state = await page.evaluate(() => window.konohaDebug.inspect().state);
      state.party = [1, 2, 3].map(actorId => createInitialPartyMember(actorId, 20));
      restoreCampaignTraining(state);
      const legacySlot = { slot: 1, sceneType: 'briefing', stageId: id, chapterTitle: STAGES[id].title, state };
      const [game] = await playExamCampaign(page, url, {
        start: id, end: id, profile: id === 77 ? 'left' : 'expert', legacySlot,
      });
      assert(game.won && game.cleared && game.round <= 10);
      if (id === 54) {
        assert.deepEqual(game.trace.slice(-2).map(row => row[5]), ['写轮眼', 'sasuke_chidori']);
        return;
      }
      assert(game.round >= 6, '应有机会观察对手的第二阶段');
      if (id !== 77) return;
      const { attacks, history, awakenings, clashColors } = game.tacticalReport;
      assert.equal(history[0].level, 20);
      assert.deepEqual(awakenings.map(a => a.form).sort(), ['curse-two', 'one-tail']);
      assert.deepEqual([...clashColors].sort(), ['#443261', '#ff6a38', '#fff3cf']);
      assert(game.credits, '应当完成终战');
      const rasengan = attacks.find(a => a.skill === 'naruto_rasengan');
      const punch = attacks.find(a => a.skill === 'combo');
      assert(rasengan.damage > punch.damage * 1.25);
      assert.equal(rasengan.predicted, rasengan.damage);
      assert.equal(punch.predicted, punch.damage);
      const before = history.find(r => r.round === punch.round);
      const after = history.find(r => r.round === punch.round + 1);
      assert.equal(after.chakra, before.chakra + 1, '普攻实中应回一点查克拉');
      assert(attacks.some(a => a.round > punch.round && a.skill === 'fox_arm'), '能再次发动觉醒技');
    });
  });
}
