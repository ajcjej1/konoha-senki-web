import assert from 'node:assert/strict';

export async function runPreliminary(page, url, check) {
  const click = selector => page.locator(selector).click();
  const board = () => page.evaluate(() => window.konohaDebug.inspect().battle);
  const ready = round => page.waitForFunction(n => {
    const b = window.konohaDebug?.inspect().battle;
    return b?.phase === 'player' && b.round === n && b.mode === 'browse' && !document.querySelector('#battle-announcement');
  }, round);
  async function cell(point) {
    const { camera } = await board();
    const box = await page.locator('#game-canvas').boundingBox();
    await page.locator('#game-canvas').dispatchEvent('click', {
      clientX: box.x + ((point.x + .5) * camera.tileWidth - camera.x) * box.width / camera.width,
      clientY: box.y + ((point.y + .5) * camera.tileHeight - camera.y) * box.height / camera.height,
    });
  }
  async function start() {
    await click('#briefing-root');
    await click('#bf-start');
    await click('#story-skip');
    await ready(1);
  }
  async function positionForAttack(b) {
    const [sasuke, yoroi] = b.units;
    const dx = sasuke.x - yoroi.x, dy = sasuke.y - yoroi.y;
    const danger = cell => b.duel.grabCells.some(mark => mark.x === cell.x && mark.y === cell.y);
    await cell(sasuke);
    if (!danger(sasuke) && Math.abs(dx) + Math.abs(dy) === 1) return true;
    await click('#act-move');
    const { cells } = await board();
    if (danger(sasuke) && b.duel.grabKind === 'sweep') {
      assert.equal(Math.abs(dx) + Math.abs(dy), 1);
      const retreat = cells.find(c => c.x === sasuke.x + dx && c.y === sasuke.y + dy);
      assert(retreat && !danger(retreat), '横扫正面后撤一格应当安全');
      await cell(retreat);
      await click('#act-end');
      await click('#face-confirm');
      return false;
    }
    const flank = cells.find(c => Math.abs(c.x-yoroi.x) + Math.abs(c.y-yoroi.y) === 1 && !danger(c));
    assert(flank, '应当能移到近身位置反击');
    await cell(flank);
    return true;
  }
  async function result() {
    await click('#res-victory');
    const rows = await page.locator('#res-exp').innerText();
    await click('#res-exp-continue');
    while (await page.locator('#res-lv').count()) await click('#res-lv-continue');
    if (await page.locator('#res-loot').count()) await click('#res-loot-continue');
    await page.locator('#story-box').waitFor();
    await click('#story-skip');
    await page.locator('#hub-map').waitFor();
    return rows;
  }

  await check('第47关试玩 · 真实移动反击、独立存档、狮子连弹终结与结算', async () => {
    await page.goto(url + '/?trial=47&debug=1');
    const saves = await page.evaluate(() => [localStorage.getItem('konoha_senki_web_saves_v1'), localStorage.getItem('konoha_web_battle_suspend')]);
    await page.evaluate(() => { Math.random = () => .42; });
    await click('.speed-btn[data-speed="4"]');
    await start();
    const initial = await board();
    assert.deepEqual(initial.units.map(u => [u.actorId, u.level, u.maxHp]), [[2,35,563],[56,35,560]]);
    await click('#btn-end-turn');
    await ready(2);
    const armed = await board();
    assert.deepEqual(armed.duel.grabCells, [{x:5,y:8},{x:5,y:9}]);
    assert(armed.units[0].hp < initial.units[0].hp);
    assert.equal(armed.units[0].chakra, initial.units[0].chakra - 1);
    await click('#btn-tactics');
    await click('#tactics-suspend');
    await click('#title-cover');
    await click('#title-resume-battle');
    await ready(2);
    const resumed = await board();
    assert.deepEqual(resumed.duel, armed.duel);
    assert.deepEqual(resumed.units, armed.units);

    let sawFlashback = false;
    let sawCounter = false;
    let sweepRound, vitalsBeforeSweep, counteredSweep = false;
    let regularDamage, counterDamage;
    for (let round = 2; round <= 60; round++) {
      await ready(round);
      const b = await board(), [sasuke, yoroi] = b.units;
      if (b.duel.grabKind === 'sweep' && b.duel.grabCells.length) {
        sweepRound = round;
        vitalsBeforeSweep = [sasuke.hp, sasuke.chakra];
        const dx = sasuke.x - yoroi.x, dy = sasuke.y - yoroi.y;
        assert.deepEqual(b.duel.grabCells, [sasuke, { x: yoroi.x-dy, y: yoroi.y+dx },
          { x: yoroi.x+dy, y: yoroi.y-dx }].map(({x,y}) => ({x,y})));
        await click('#btn-tactics');
        await click('#tactics-suspend');
        await click('#title-cover');
        await click('#title-resume-battle');
        await ready(round);
        assert.deepEqual((await board()).duel, b.duel);
      }
      if (round === sweepRound + 1) {
        assert.equal(b.duel.openRound, round);
        assert.deepEqual([sasuke.hp, sasuke.chakra], vitalsBeforeSweep);
      }
      if (!await positionForAttack(b)) continue;
      // Once the basic counter is verified, use the normal recovery actions to sustain the finisher.
      if (counteredSweep && (sasuke.hp < 170 || sasuke.chakra < 3)) {
        if (sasuke.hp < 170) {
          await click('#act-rest');
        } else {
          await click('#act-chakra');
          for (let n = sasuke.chakra; n < sasuke.maxChakra; n++) await click('#ch-inc');
          await click('#ch-ok');
        }
        await click('#face-confirm');
        continue;
      }
      await click('#act-skills');
      assert(await page.locator('[data-use-skill="sharingan"]').isDisabled());
      assert.equal(await page.locator('[data-use-skill="lions_barrage"]').isEnabled(), sasuke.chakra >= 3);
      await click('[data-use-skill="' + (counteredSweep ? 'lions_barrage' : 'combo') + '"]');
      await cell(yoroi);
      await cell(yoroi);
      await page.locator('.round-story #story-skip, #face-confirm').first().waitFor();
      if (await page.locator('.round-story #story-skip').count()) {
        sawFlashback = true;
        await click('.round-story #story-skip');
        break;
      }
      await page.locator('#face-confirm').waitFor();
      const after = await board();
      if (round === 2) regularDamage = yoroi.hp - after.units[1].hp;
      if (round === 3) counterDamage = yoroi.hp - after.units[1].hp;
      sawCounter ||= after.duel.countered;
      if (round === sweepRound + 1 && after.duel.openRound == null && after.units[1].hp < yoroi.hp) counteredSweep = true;
      await click('#face-confirm');
    }
    assert(sawFlashback && sawCounter && counteredSweep);
    assert.equal(counterDamage, Math.floor(regularDamage * 1.25));
    const scores = await result();
    assert.match(scores, /破绽反击奖励\s+80/);
    assert.match(scores, /回合分 \(9\/10\)\s+100/);
    const state = await page.evaluate(() => window.konohaDebug.inspect().state);
    assert(state.clearedStages.includes(47) && !state.storyCleared);
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('konoha_senki_web_saves_v1'), localStorage.getItem('konoha_web_battle_suspend')]), saves);
  });

  await check('第47关横扫 · 侧格命中、持续吸取与移动挣脱', async () => {
    await page.goto(url + '/?trial=47&debug=1');
    await page.evaluate(() => { Math.random = () => .42; });
    await click('.speed-btn[data-speed="4"]');
    await start();
    await click('#btn-end-turn');
    await ready(2);
    const straight = await board();
    assert(await positionForAttack(straight));
    await click('#act-skills'); await click('[data-use-skill="combo"]');
    await cell(straight.units[1]); await cell(straight.units[1]);
    await click('#face-confirm');
    await ready(3);
    const dodged = await board();
    assert.equal(dodged.duel.openRound, 3);
    assert.equal(dodged.units[0].hp, straight.units[0].hp);
    assert.equal(dodged.units[0].chakra, straight.units[0].chakra);
    await click('#btn-end-turn');
    await ready(4);
    const beforeSweep = (await board()).units[0];
    await click('#btn-end-turn');
    await ready(5);
    const armed = await board(), [sasuke, enemy] = armed.units;
    const sweepFirstDamage = beforeSweep.hp - sasuke.hp;
    assert(sweepFirstDamage > 0);
    assert.equal(sasuke.chakra, beforeSweep.chakra - 1);
    assert.equal(armed.duel.grabKind, 'sweep');
    await cell(sasuke); await click('#act-move');
    const lateral = armed.duel.grabCells[1];
    assert((await board()).cells.some(c => c.x === lateral.x && c.y === lateral.y));
    await cell(lateral);
    await click('#act-end'); await click('#face-confirm');
    await ready(6);
    const hit = await board();
    assert(sasuke.hp - hit.units[0].hp > sweepFirstDamage);
    assert.equal(hit.units[0].chakra, Math.max(0, sasuke.chakra - 3));
    assert.equal(hit.units[1].facing, enemy.facing);
    assert.notEqual(hit.duel.openRound, 6);
    await click('#btn-end-turn'); await ready(7);
    const captive = (await board()).units[0];
    assert(hit.units[0].hp - captive.hp >= Math.ceil(captive.maxHp / 3));
    await cell(captive);
    assert.match(await page.locator('#act-move').innerText(), /挣脱/);
    assert.equal(await page.locator('#act-skills, #act-rest, #act-chakra').count(), 0);
    await click('#act-move');
    const escape = (await board()).cells.find(c => c.x !== captive.x || c.y !== captive.y);
    await cell(escape);
    await click('#face-confirm'); await ready(8);
    await cell((await board()).units[0]);
    assert.equal(await page.locator('#act-skills').count(), 1);
  });

  await check('第47关结算 · 第十回合含边界，反击经验独立结算', async () => {
    const awards = await page.evaluate(async () => {
      const { preliminaryDuel: stage } = await import('/src/data/preliminaryDuel.js');
      const { createInitialPartyMember } = await import('/src/data/actors.js');
      const { renderResultsScreen } = await import('/src/screens/resultsScreen.js');
      return [[10, false], [10, true], [11, false], [11, true]].map(([round, counteredGrab]) => {
        const sasuke = createInitialPartyMember(2, 30);
        const uiLayer = document.createElement('div');
        renderResultsScreen({ uiLayer, stage, gameState: { party: [sasuke], clearedStages: [], inventory: {} },
          battleResult: { round, killsByActorId: {}, counteredGrab }, onDone: () => {} });
        return sasuke.exp;
      });
    });
    assert.deepEqual(awards, [280, 360, 180, 260]);
  });

  await check('第47关剧情入口 · 第46关旧存档、抓取扣查克拉、败北重试与普通拳通关', async () => {
    await page.goto(url + '/?debug=1');
    await page.waitForFunction(() => window.konohaDebug);
    // Use a single isolated test slot with serialized pre-expansion party data.
    const snapshot = await page.evaluate(async () => {
      const { CAMPAIGN_SEQUENCE } = await import('/src/data/stages.js');
      const key = 'konoha_senki_web_saves_v1', original = localStorage.getItem(key);
      const s = window.konohaDebug.inspect().state;
      s.currentRegion='forest'; s.flags.customExamPassed=true; s.storyCleared=true;
      s.clearedStages=[40,41,...CAMPAIGN_SEQUENCE.slice(0, CAMPAIGN_SEQUENCE.indexOf(47))];
      localStorage.setItem(key,JSON.stringify([{slot:1,state:s,sceneType:'hub',chapterTitle:'中央塔',savedAt:'2026-01-01',playTimeSec:0}]));
      Math.random=()=>.42;
      return original;
    });
    try {
      await click('#title-cover');
      await click('#title-load');
      await click('[data-slot="0"]');
      await click('[data-node="stage_47"]');
      await click('.speed-btn[data-speed="4"]');
      await start();
      const original = (await board()).units[0];
      assert(!original.skills.includes('lions_barrage'));
      await click('#btn-end-turn'); await ready(2);
      const firstHit = (await board()).units[0];
      assert(firstHit.hp < original.hp);
      assert.equal(firstHit.chakra, original.chakra - 1);
      await click('#btn-end-turn'); await ready(3);
      const grabbed = (await board()).units[0];
      assert.equal(grabbed.chakra, Math.max(0, firstHit.chakra - 3));
      assert(firstHit.hp - grabbed.hp > original.hp - firstHit.hp);
      for (let r=3; r<14; r++) {
        await click('#btn-end-turn');
        await page.waitForFunction(n => document.querySelector('#res-defeat-back') || (window.konohaDebug.inspect().battle?.round===n && document.querySelector('#btn-end-turn')), r+1);
        if (await page.locator('#res-defeat-back').count()) break;
      }
      await click('#res-defeat-back');
      assert(!(await page.evaluate(() => window.konohaDebug.inspect().state.clearedStages)).includes(47));
      await click('[data-node="stage_47"]');
      await start();
      for (let r=1; r<=18; r++) {
        await ready(r);
        const b=await board(), e=b.units[1];
        if (r===1) { await click('#btn-end-turn'); continue; }
        if (!await positionForAttack(b)) continue;
        await click('#act-skills'); await click('[data-use-skill="combo"]');
        await cell(e); await cell(e);
        await page.waitForFunction(()=>document.querySelector('#res-victory,#face-confirm'));
        if (await page.locator('#res-victory').count()) break;
        await click('#face-confirm');
      }
      assert.match(await result(),/破绽反击奖励\s+80/);
    } finally {
      await page.evaluate(value => {
        if(value===null) localStorage.removeItem('konoha_senki_web_saves_v1');
        else localStorage.setItem('konoha_senki_web_saves_v1',value);
      },snapshot);
    }
  });
}
