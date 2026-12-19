import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ACTORS } from '../src/data/actors.js';
import { STAGES } from '../src/data/stages.js';
import { customFreeBattle, customRoundEvents } from '../src/data/customPlay.js';
import { CRAFT_RECIPES, healingAmount, TOOLS } from '../src/data/tools.js';
import { advanceUnitEffects, applyStatDown, cleanseAilments, effectiveAgility, effectiveAttack, effectiveDefense, predictAttack } from '../src/core/combatRules.js';
import { applyExpAndGetLevelUps, expNeededForNextLevel } from '../src/core/growth.js';

const layouts = {
  'haku-ice-floor': [480, 256], 'haku-ice-layer': [480, 256], 'haku-chest': [32, 32],
  'zabuza-mist-floor': [480, 256], 'zabuza-mist-layer': [480, 256],
  'dummy-front-inactive': [32, 64], 'dummy-inactive': [32, 64], cursor: [32, 22],
};

export function checkFinaleData(root) {
  for (const [name, size] of Object.entries(layouts)) {
    const file = readFileSync(join(root, `assets/art/${name}.png`));
    assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], size, name);
  }
  for (const path of readdirSync(join(root, 'src'), { recursive: true }).filter(path => /\.(js|html|css)$/.test(path))) {
    assert.doesNotMatch(readFileSync(join(root, 'src', path), 'utf8'), /第 2～3 期|📍|🗡|🌀/, path);
  }
  assert.equal(STAGES[44].enemies[0].defensiveOnly, true);
  assert.deepEqual(['pill', 'strong_pill', 'super_pill'].map(id => healingAmount(TOOLS[id], 400)), [160, 280, 400]);
  assert.deepEqual(['pill', 'strong_pill', 'super_pill'].map(id => healingAmount(TOOLS[id], 100)), [60, 140, 100]);
  for (const [actorId, base] of [[1, 250], [2, 180], [3, 150]]) {
    assert.equal(expNeededForNextLevel(2, actorId), base + 15);
    const member = { level: 1, exp: 0, learnedSkills: [] };
    assert.equal(applyExpAndGetLevelUps(member, ACTORS[actorId], base + 1).afterLevel, 2);
    assert.equal(member.exp, 1);
  }
  assert.equal(expNeededForNextLevel(1), 250);
  assert(CRAFT_RECIPES.some(entry => entry.base === 'smoke' && entry.material === 'poison_herb' && entry.result === 'poison_smoke'));
  const stats = { attack: 50, defense: 50, agility: 50 };
  const a = { id: 'a', side: 'player', x: 0, y: 0, stats: { ...stats, seal: 40 } };
  const b = { id: 'b', side: 'enemy', x: 1, y: 0, facing: 3, stats: { ...stats, seal: 10 } };
  const board = { units: [a, b] };
  const action = { power: 20, accuracy: 80, category: 'ninjutsu' };
  const raw = predictAttack(board, a, b, { ...action, category: 'taijutsu' });
  const plus = predictAttack(board, a, b, action);
  const minus = predictAttack(board, { ...a, stats: { ...a.stats, seal: 1 } }, { ...b, stats: { ...b.stats, seal: 45 } }, action);
  assert.deepEqual([plus.perHit - raw.perHit, plus.accuracy - raw.accuracy, minus.perHit - raw.perHit, minus.accuracy - raw.accuracy], [3, 6, -2, -6]);
  applyStatDown(b, TOOLS.poison_smoke);
  assert.deepEqual([effectiveAttack(b), effectiveDefense(b), effectiveAgility(b)], [45, 45, 45]);
  assert.deepEqual(predictAttack(board, a, b, TOOLS.poison_smoke).accuracy, 100);
  advanceUnitEffects(b);
  assert.equal(b.statDown.turns, 2);
  advanceUnitEffects(b);
  assert.equal(b.statDown.turns, 1);
  advanceUnitEffects(b);
  assert(!b.statDown);
  applyStatDown(b, TOOLS.poison_smoke);
  cleanseAilments(b);
  assert(!b.statDown);
  return '8 张原版贴图、三种回复比例、三条经验曲线、印差与全属性下降';
}

export async function runFinaleScenarios(page, check) {
  const click = selector => page.locator(selector).click();
  async function debugClick(selector) {
    if (!(await page.locator('#debug-panel').isVisible())) await click('#debug-entry');
    await click(selector);
  }
  const ui = () => page.evaluate(() => window.konohaDebug.inspect());
  const stop = () => page.evaluate(() => window.finaleBattle?.close());
  const board = () => page.evaluate(() => window.finaleBattle.debug.inspect());
  const pieces = state => state.units.filter(unit => unit.side === 'enemy');
  const party = state => state.units.filter(unit => unit.side === 'player');
  const coord = unit => [unit.x, unit.y];
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const ally = (x, y, actorId = 1, skills = ['combo'], gear = []) => ({ x, y, actorId, skills, gear });
  const dummy = (x, y, gear = []) => ({ x, y, actorId: 27, level: 20, facing: 3, aiType: gear.length ? 'chase' : 'flee', fixed: true,
    params: { hp: 400, chakra: 0, attack: 50, defense: 50, agility: 50, move: 0 }, gear });

  async function settle(round = 1) {
    // The click can complete during the next turn. Bound the entire transition
    // including the dialogue by one deadline, even for multi-page events.
    const deadline = performance.now() + 12000;
    const remaining = () => Math.max(1, Math.ceil(deadline - performance.now()));
    while (true) {
      const ready = await page.waitForFunction(round => {
        const state = window.finaleBattle.debug.inspect();
        if (state.mode === 'browse' && state.phase === 'player' && state.round === round) return 'ready';
        if (document.querySelector('.round-story #story-skip:enabled')) return 'dialog';
        return false;
      }, round, { timeout: remaining() });
      if (await ready.jsonValue() === 'ready') return;
      await page.locator('.round-story #story-skip').click({ timeout: remaining() });
    }
  }

  async function mount(id, spawns, options = {}) {
    await stop();
    await page.evaluate(async ({ id, spawns, options }) => {
      const [{ STAGES }, { renderBattleScreen }, { audio }] = await Promise.all([
        import('/src/data/stages.js'), import('/src/screens/battleScreen.js'), import('/src/core/audio.js'),
      ]);
      const stage = { ...STAGES[id], free: true };
      const maps = (await (await fetch('/data/original-maps-actors.json')).json()).maps;
      const mapData = maps.find(map => map.mapId === stage.mapId);
      stage.playerUnits = (spawns ?? stage.playerSpawns.map((spawn, i) => ({ ...spawn, actorId: i + 1, skills: ['combo'] })))
        .map((unit, slot) => ({ slot, level: 20, params: { hp: 400, chakra: 12, attack: 60, defense: 40, agility: 40, move: 4 }, ...unit }));
      if (options.enemies) stage.enemies = options.enemies;
      if (options.inactiveSide) stage.enemies = stage.enemies.map((unit, i) => ({ ...unit, facing: i === 0 ? 1 : 2 }));
      if (options.hotseatPvp) stage.hotseatPvp = true;
      const canvas = document.getElementById('game-canvas');
      const context = canvas.getContext('2d');
      const drawDescriptor = Object.getOwnPropertyDescriptor(context, 'drawImage');
      const original = context.drawImage;
      const trace = window.finaleBattle = { pixels: {}, calls: {} };
      if (options.track) context.drawImage = function (image, ...args) {
        const file = image.src?.split('/').at(-1);
        if (!file || !options.track.includes(file)) return original.call(this, image, ...args);
        trace.calls[file] = (trace.calls[file] || 0) + 1;
        if (trace.pixels[file] > 0) return original.call(this, image, ...args);
        const before = new Uint32Array(this.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        const transform = this.getTransform();
        original.call(this, image, ...args);
        const after = new Uint32Array(this.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        trace.pixels[file] = after.reduce((count, pixel, i) => count + Number(pixel !== before[i]), 0);
        if (file === 'dummy-inactive.png') trace.mirrored = transform.a < 0;
      };
      const close = renderBattleScreen({ uiLayer: document.getElementById('ui-layer'), canvas, stage, mapData,
        gameState: { party: [], flags: {} }, getSpeed: () => 4, setSpeed: () => {}, random: () => .2,
        onRestart: () => {}, onRetreat: () => {}, onVictory: result => { trace.result = result.winner ?? 'victory'; },
        onDefeat: () => { trace.result = 'defeat'; }, registerDebug: controller => { trace.debug = controller; },
      });
      trace.close = () => {
        if (options.track) {
          if (drawDescriptor) Object.defineProperty(context, 'drawImage', drawDescriptor);
          else delete context.drawImage;
        }
        close();
        audio.stopAll();
        delete window.finaleBattle;
      };
    }, { id, spawns, options });
    await settle();
  }

  async function cell(x, y, current = board) {
    const { camera } = await current();
    const rect = await page.locator('#game-canvas').boundingBox();
    const clientX = rect.x + ((x + .5) * camera.tileWidth - camera.x) / camera.width * rect.width;
    const clientY = rect.y + ((y + .5) * camera.tileHeight - camera.y) / camera.height * rect.height;
    await page.locator('#game-canvas').dispatchEvent('click', { clientX, clientY });
  }

  async function move(from, to) {
    await cell(...from);
    await click('#act-move');
    await cell(...to);
  }

  async function dialogue(lines) {
    for (const { text } of lines) {
      await page.waitForFunction(text => document.querySelector('.round-story #story-text')?.textContent === text, text, { timeout: 12000 });
      await click('.round-story #story-box');
    }
    await page.locator('.round-story').waitFor({ state: 'hidden' });
  }

  const traced = names => page.waitForFunction(names => names.every(file => window.finaleBattle.pixels[file] > 8), names);
  const scenario = (name, run) => check(name, async () => { try { return await run(); } finally { await stop(); } });

  await scenario('第 7、107 关冰镜、宝箱、选框与第 8 关雾层实际改动画布像素', async () => {
    const ice = ['haku-ice-floor.png', 'haku-ice-layer.png', 'haku-chest.png', 'cursor.png'];
    for (const id of [7, 107]) {
      await mount(id, [ally(7, 12)], { track: ice });
      await traced(ice);
    }
    const mist = ['zabuza-mist-floor.png', 'zabuza-mist-layer.png'];
    await mount(8, [ally(5, 8)], { track: mist });
    await traced(mist);
    await page.evaluate(() => window.finaleBattle.debug.weaken());
    await cell(5, 8);
    await click('#act-skills');
    await click('[data-use-skill="combo"]');
    await cell(4, 8);
    await cell(4, 8);
    await page.waitForFunction(() => window.finaleBattle.debug.inspect().units.find(unit => unit.actorId === 20).hp === 0);
    const saved = await page.evaluate(() => ({ ...window.finaleBattle.calls }));
    await page.waitForFunction(count => window.finaleBattle.calls['zabuza-mist-floor.png'] > count, saved['zabuza-mist-floor.png']);
    assert.equal(await page.evaluate(() => window.finaleBattle.calls['zabuza-mist-layer.png']), saved['zabuza-mist-layer.png']);
  });

  await scenario('仓库停机傀儡前后与侧面实绘，非目标空箱卷轴对白', async () => {
    const sprites = ['dummy-front-inactive.png', 'dummy-inactive.png'];
    for (const [id, from, target] of [[22, [11, 8], [11, 7]], [23, [2, 9], [3, 9]]]) {
      await mount(id, [ally(...from)], { track: sprites, inactiveSide: true });
      assert.deepEqual(await page.evaluate(() => window.finaleBattle.calls), {});
      await move(from, target);
      await traced(sprites);
      assert(await page.evaluate(() => window.finaleBattle.mirrored && window.finaleBattle.debug.inspect().puppetsDisabled));
    }
    for (const [id, from, target, lines] of [
      [21, [2, 8], [2, 7], ['……里面什么都没有啊！', '什么？这宝箱里什么都没有啊！！']],
      [23, [1, 4], [1, 5], ['……什么都没有啊！', '搞什么啊？这宝箱是空的啊！！', '看来是弄错了……']],
    ]) {
      await mount(id, [ally(...from)]);
      await move(from, target);
      await dialogue(lines.map(text => ({ text })));
      assert((await board()).chests.find(chest => distance(chest, { x: target[0], y: target[1] }) === 0).opened);
    }
  });

  await scenario('卡卡西两回合迎击备防且不主动伤人，真假鸣人对白在第 2 回合触发', async () => {
    await mount(44,undefined,{enemies:STAGES[44].enemies.map(u=>({...u,saved:true}))});
    const start = pieces(await board())[0];
    let prevY = start.y;
    for (const round of [2, 3]) {
      await click('#btn-end-turn');
      await settle(round);
      const guard = pieces(await board())[0];
      assert(guard.y > prevY, '卡卡西每回合应向前移动迎击');
      prevY = guard.y;
      assert(guard.defensiveOnly);
      assert.deepEqual([guard.chakra, guard.substituteReady], [start.chakra - 3, round === 2]);
      assert(party(await board()).every(unit => unit.hp === 400));
    }
    await mount(10, undefined, { enemies: STAGES[10].enemies.map(unit => ({ ...unit, fixed: true, aiType: 'flee' })) });
    await click('#btn-end-turn');
    await dialogue(customRoundEvents[10][0].lines);
    await settle(2);
    assert.equal((await board()).roundEvents.length, 1);
  });

  await scenario('四处护送 NPC 开局走一格避敌，水牢卡卡西原地', async () => {
    for (const id of [1, 3, 14, 15]) {
      const stationary = STAGES[id].enemies.map(unit => ({ ...unit, aiType: 'flee', fixed: true }));
      await mount(id, undefined, { enemies: stationary });
      const before = await board();
      const guest = before.units.find(unit => unit.side === 'guest' && unit.actorId !== 42);
      await click('#btn-end-turn');
      await settle(2);
      const after = await board();
      const moved = after.units.find(unit => unit.id === guest.id);
      assert.equal(distance(guest, moved), 1, `第 ${id} 关开局移动一格`);
      assert(stationary.every(enemy => distance(moved, enemy) >= distance(guest, enemy)));
      if (id === 3) assert.deepEqual(coord(after.units.find(unit => unit.actorId === 42)), [3, 4]);
    }
  });

  await scenario('兵粮丸双方实战按最大体力回复，毒烟弹与解实际改变状态', async () => {
    const supplies = ['pill', 'strong_pill', 'super_pill'];
    await mount(5, supplies.map((id, i) => ally(3 + i, 8, 4 + i, ['combo'], [id])), { enemies: [dummy(8, 7, ['strong_pill'])] });
    await page.evaluate(async () => { await window.finaleBattle.debug.lowHp(); window.finaleBattle.debug.weaken(); });
    for (const [i, hp] of [180, 300, 400].entries()) {
      await cell(3 + i, 8);
      await click('#act-skills');
      assert.match(await page.locator('[data-use-tool="0"]').innerText(), new RegExp(`${[40, 70, 100][i]}%`));
      await click('[data-use-tool="0"]');
      await cell(3 + i, 8);
      await click('#face-confirm');
      assert.equal(party(await board())[i].hp, hp);
    }
    await settle(2);
    assert.equal(pieces(await board())[0].hp, 281);

    await mount(5, [ally(4, 7, 1, ['combo'], ['poison_smoke']), ally(5, 8, 3, ['dispel'])], { enemies: [dummy(5, 7)] });
    await cell(4, 7);
    await click('#act-skills');
    await click('[data-use-tool="0"]');
    await cell(5, 7);
    await cell(5, 7);
    await click('#face-confirm');
    assert.deepEqual([pieces(await board())[0].hp, pieces(await board())[0].statDown?.pct], [400, .1]);
    await cell(5, 7);
    assert.match(await page.locator('#battle-unit-status').innerText(), /攻防敏↓10%/);
    await cell(5, 8);
    await click('#act-skills');
    await click('[data-use-skill="dispel"]');
    await cell(5, 7);
    await click('#face-confirm');
    assert(!pieces(await board())[0].statDown);
  });

  await scenario('通关据点真实合成毒烟弹，双人阵容与红方移动、施术和结算', async () => {
    await debugClick('[data-checkpoint="clear"]');
    await debugClick('#debug-hub');
    await debugClick('#debug-stock');
    if (await page.locator('#debug-panel').isVisible()) await click('#debug-close');
    await click('[data-action="tools"]');
    const recipe = CRAFT_RECIPES.findIndex(entry => entry.result === 'poison_smoke');
    await click(`[data-rec="${recipe}"]`);
    const original = (await ui()).state.inventory.poison_smoke ?? 0;
    await click('#craft-do');
    assert.equal((await ui()).state.inventory.poison_smoke, original + 1);
    await click('#craft-back');
    await click('[data-action="pvp"]');
    await click('[data-mp-tab="local"]');
    await click('#mp-local');
    assert.equal(await page.locator('#ui-layer select').first().locator('option').count(), 7);
    for (const side of [1, 2]) {
      const selects = page.locator(`[data-team="${side}"] select`);
      assert.equal(await selects.count(), 3);
      for (const select of await selects.all()) assert.equal(await select.locator('option').count(), customFreeBattle.roster.length);
    }
    await page.locator('#ui-layer select').first().selectOption(String(customFreeBattle.maps.findIndex(map => map.mapId === 38)));
    await page.locator('[data-team="2"] select').first().selectOption(String(customFreeBattle.roster.findIndex(unit => unit.actorId === 2)));
    await click('[data-speed="4"]');
    await page.evaluate(() => { window.finaleRandom = Math.random; Math.random = () => .2; });
    try {
      await page.getByRole('button', { name: '出战', exact: true }).click();
      const field = async () => (await ui()).battle;
      await page.waitForFunction(() => window.konohaDebug.inspect().battle?.mode === 'browse');
      assert((await field()).hotseatPvp);
      assert.match(await page.locator('#ui-layer').innerText(), /1P 行动/);
      const red = pieces(await field())[0];
      await click('#btn-end-turn');
      await page.waitForFunction(() => {
        const battle = window.konohaDebug.inspect().battle;
        return battle.phase === 'enemy' && battle.mode === 'browse';
      });
      assert.match(await page.locator('#ui-layer').innerText(), /2P 行动/);
      assert.deepEqual(coord(pieces(await field())[0]), coord(red));
      await cell(...coord(red), field);
      await click('#act-move');
      await cell(7, 3, field);
      await click('#act-skills');
      await click('[data-use-skill="fireball"]');
      await click('#chain-skip');
      const blue = party(await field())[0];
      await cell(...coord(blue), field);
      await cell(...coord(blue), field);
      await click('#face-confirm');
      assert(party(await field())[0].hp < blue.hp);
      assert.deepEqual(coord(pieces(await field())[0]), [7, 3]);
      await debugClick('[data-battle-action="victory"]');
      await page.waitForSelector('#res-hotseat');
      assert.match(await page.locator('#res-hotseat').innerText(), /2P 胜利/);
      await click('#res-hotseat-back');
      await page.waitForSelector('#hub-map');
    } finally {
      await page.evaluate(() => { Math.random = window.finaleRandom; delete window.finaleRandom; });
    }
  });

  await scenario('同屏红方最后一击真实触发全灭胜利条件', async () => {
    await mount(5, [{ ...ally(5, 7), params: { hp: 1 } }], {
      hotseatPvp: true, enemies: [{ ...dummy(5, 6), fixed: false, skills: ['combo'] }],
    });
    await click('#btn-end-turn');
    await page.waitForFunction(() => window.finaleBattle.debug.inspect().phase === 'enemy' && window.finaleBattle.debug.inspect().mode === 'browse');
    await cell(5, 6);
    await click('#act-skills');
    await click('[data-use-skill="combo"]');
    await cell(5, 7);
    await cell(5, 7);
    await page.waitForFunction(() => window.finaleBattle.result === 2);
  });
}
