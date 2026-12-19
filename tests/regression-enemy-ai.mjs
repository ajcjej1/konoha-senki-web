import assert from 'node:assert/strict';
import { SKILLS } from '../src/data/skills.js';
import { STAGES } from '../src/data/stages.js';
import { TECHNIQUE_LAYERS } from '../src/data/battleAssetManifest.js';

const enemyOf = (stage, actorId) => STAGES[stage].enemies.find(unit => unit.actorId === actorId && !unit.isClone);
const switches = [22, 23];
const coords = unit => [unit.x, unit.y];
const ally = (actorId, x, y, skills = ['combo']) => ({ actorId, x, y, skills });
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function checkEnemyAiData() {
  const guard = enemyOf(3, 20);
  assert.deepEqual([guard.x, guard.y, guard.facing, guard.fixed, guard.aiType, guard.isTarget], [4, 4, 3, true, 'water_prison_caster', true]);
  assert(guard.skills.includes('water_clone'));
  const waterCopy = STAGES[3].enemies.find(unit => unit.isClone);
  assert.deepEqual([waterCopy.x, waterCopy.y, waterCopy.cloneKind, waterCopy.ownerId], [4, 13, 'shadow', guard.id]);
  assert.equal(SKILLS.water_clone.chakraCost, 3);
  const cats = STAGES[9].enemies.filter(unit => unit.actorId === 41);
  assert.equal(cats.length, 5);
  assert(cats.every(unit => unit.aiType === 'flee'));
  for (const [actor, x, y] of [[39, 5, 5], [40, 3, 8], [29, 4, 4]]) {
    const unit = enemyOf(28, actor);
    assert.deepEqual([unit.x, unit.y, unit.fixed], [x, y, true]);
  }
  assert(enemyOf(28, 39).isTarget);
  const rain = STAGES[30].enemies;
  assert.equal(rain.filter(unit => unit.isTarget && !unit.isClone).length, 3);
  assert.deepEqual(rain.filter(unit => !unit.isTarget).map(u => [u.actorId, u.isClone, u.cloneKind]),
    [[22, true, 'shadow'], [23, true, 'shadow'], [24, true, 'shadow']]);
  for (const id of switches) {
    assert.equal(STAGES[id].chests.filter(chest => chest.isPuppetSwitch).length, 1);
    assert(!STAGES[id].chests.find(chest => chest.isPuppetSwitch).isGoalChest);
  }
  for (const [id, actor, skills] of [
    [7, 21, ['haku_water', 'haku_senbon', 'haku_mirrors', 'blink']],
    [8, 20, ['zabuza_cleaver', 'zabuza_dragon', 'water_clone']],
    [10, 1, ['shadow_clone', 'blink']],
    [11, 34, ['dispel', 'shadow_clone', 'blink']],
    [46, 29, ['dispel', 'shadow_clone', 'blink']],
  ]) {
    assert(skills.every(skill => enemyOf(id, actor).skills.includes(skill) && SKILLS[skill].chakraCost > 0), `第 ${id} 关技能`);
  }
  return '固定敌人、隐蔽分身、5 只逃跑猫、两处停机开关与主动忍术';
}

export async function runEnemyAiScenarios(page, check) {
  const click = selector => page.locator(selector).click();
  const show = selector => page.locator(selector).waitFor({ state: 'visible', timeout: 5500 });
  const board = () => page.evaluate(() => window.aiBattle.debug.inspect());
  const castIds = () => page.evaluate(() => window.aiBattle.casts);
  const stop = () => page.evaluate(() => window.aiBattle?.close());
  const side = (state, team) => state.units.filter(unit => unit.side === team);
  const enemies = state => side(state, 'enemy');
  const player = (state, slot) => state.units.find(unit => unit.id === `p_slot_${slot}`);

  async function settle(round) {
    for (;;) {
      const state = await page.waitForFunction(round => {
        const match = window.aiBattle;
        const field = match.debug.inspect();
        if (match.outcome) return match.outcome;
        if (field.mode === 'browse' && field.phase === 'player' && field.round === round) return 'ready';
        if (document.querySelector('.round-story #story-skip:enabled')) return 'dialog';
        if (document.querySelector('.round-story [data-story-choice]')) return 'choice';
        return false;
      }, round, { timeout: 12000 });
      const status = await state.jsonValue();
      if (status === 'dialog') await click('.round-story #story-skip');
      else if (status === 'choice') await page.locator('.round-story [data-story-choice]').first().click();
      else {
        assert.equal(status, 'ready', `第 ${round} 回合仍应继续战斗`);
        return;
      }
    }
  }

  async function mount(id, spawns, soloEnemy = null, options = {}) {
    await stop();
    await page.evaluate(async ({ id, spawns, soloEnemy, options }) => {
      const [{ STAGES }, { renderBattleScreen }, { audio }, { customFreeBattle }] = await Promise.all([
        import('/src/data/stages.js'), import('/src/screens/battleScreen.js'), import('/src/core/audio.js'),
        import('/src/data/customPlay.js'),
      ]);
      const base = STAGES[id];
      const map = (await (await fetch('/data/original-maps-actors.json')).json()).maps.find(m => m.mapId === base.mapId);
      const stage = {
        ...base, free: !options.story,
        playerUnits: (spawns ?? base.playerSpawns.map((spawn, i) => ({ ...spawn, actorId: i + 1, skills: ['combo'] }))).map((spawn, slot) => {
          const roster = customFreeBattle.roster.find(unit => unit.actorId === spawn.actorId);
          return {
            slot, level: 20, facing: 3, ...spawn,
            skills: spawn.skills ?? roster?.skills ?? ['combo'],
            params: { hp: 420, chakra: 12, attack: 56, defense: 32, move: 6, agility: 30, ...spawn.params },
          };
        }),
        enemies: options.enemies ?? base.enemies.filter(unit => soloEnemy == null || unit.actorId === soloEnemy),
        physicalOnly: options.physicalOnly ?? base.physicalOnly,
      };
      const modal = document.getElementById('modal-layer');
      const match = window.aiBattle = { casts: [], projectiles: [], art: {}, labels: [] };
      const watch = new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node.dataset?.skill) match.casts.push(node.dataset.skill);
          if (node.dataset?.projectile) match.projectiles.push([node.dataset.skill, node.dataset.projectile]);
        }
      });
      watch.observe(modal, { childList: true });
      const canvasMethods = CanvasRenderingContext2D.prototype;
      const drawImage = canvasMethods.drawImage;
      const fillText = canvasMethods.fillText;
      if (options.traceArtwork) {
        canvasMethods.drawImage = function (image, ...args) {
          const scene = this.canvas.closest('.skill-stage');
          if (scene?.dataset.skill && image.src) {
            const art = match.art[scene.dataset.skill] ??= { record: scene.dataset.cutinRecord, files: [] };
            const file = new URL(image.src).pathname.split('/').at(-1);
            if (!art.files.includes(file)) art.files.push(file);
          }
          return drawImage.call(this, image, ...args);
        };
        canvasMethods.fillText = function (label, ...args) {
          if (String(label).includes('查克拉') && !match.labels.includes(label)) match.labels.push(label);
          return fillText.call(this, label, ...args);
        };
      }
      const cleanup = renderBattleScreen({
        uiLayer: document.getElementById('ui-layer'), canvas: document.getElementById('game-canvas'),
        stage, mapData: map, gameState: { party: [], flags: {} }, getSpeed: () => 4, setSpeed: () => {}, random: () => options.rng ?? .4,
        onRestart: () => {}, onRetreat: () => {}, onVictory: () => { match.outcome = 'victory'; },
        onDefeat: () => { match.outcome = 'defeat'; }, registerDebug: debug => { match.debug = debug; },
      });
      match.close = () => {
        canvasMethods.drawImage = drawImage;
        canvasMethods.fillText = fillText;
        watch.disconnect(); cleanup(); audio.stopAll(); delete window.aiBattle;
      };
    }, { id, spawns, soloEnemy, options });
    await settle(1);
  }

  async function cell(x, y) {
    const { camera } = await board();
    const canvas = page.locator('#game-canvas');
    const rect = await canvas.boundingBox();
    const clientX = rect.x + ((x + .5) * camera.tileWidth - camera.x) / camera.width * rect.width;
    const clientY = rect.y + ((y + .5) * camera.tileHeight - camera.y) / camera.height * rect.height;
    await canvas.dispatchEvent('click', { clientX, clientY });
  }

  async function skill(slot, id, target, damage = false) {
    await cell(...coords(player(await board(), slot)));
    await click('#act-skills');
    await click(`[data-use-skill="${id}"]`);
    await cell(...coords(target));
    if (damage) await cell(...coords(target));
  }

  async function masked(copy, original) {
    assert(copy.isClone && copy.hp === 1 && copy.maxHp === 1);
    await cell(...coords(copy));
    const hud = await page.locator('#battle-unit-status').innerText();
    assert.match(hud, /本体/);
    assert.match(hud, new RegExp(`${original.maxHp}\\s*/\\s*${original.maxHp}`));
    assert.doesNotMatch(hud, /水分身|影分身|胧分身/);
  }

  async function nextRound(number) {
    await click('#btn-end-turn');
    await settle(number);
  }

  function scenario(name, run) {
    return check(name, async () => { try { return await run(); } finally { await stop(); } });
  }

  await scenario('第 3 关再不斩守水牢、隐蔽分身补位与本体胜利条件', async () => {
    await mount(3, [ally(1, 4, 12), ally(3, 4, 7, ['combo', 'dispel', 'water_walk'])]);
    const original = state => enemies(state).find(unit => unit.isTarget);
    const guard = original(await board());
    const first = enemies(await board()).find(unit => unit.isClone);
    await masked(first, guard);
    await skill(0, 'combo', first, true);
    await click('#face-confirm');
    assert.equal(enemies(await board()).find(unit => unit.id === first.id).hp, 0);
    assert.equal(await page.evaluate(() => window.aiBattle.outcome), undefined);

    await nextRound(2);
    const summoned = await board();
    const replacement = enemies(summoned).find(unit => unit.isClone && unit.hp > 0);
    assert.deepEqual([replacement.x, replacement.y, replacement.ownerId, replacement.moved, replacement.ended], [4, 6, guard.id, true, true]);
    assert.deepEqual([original(summoned).x, original(summoned).y, original(summoned).facing, original(summoned).chakra], [4, 4, 3, guard.chakra - 3]);
    assert.equal(player(summoned, 1).hp, 420, '新分身不能在召唤当回合攻击');
    await masked(replacement, guard);
    await nextRound(3);
    assert(player(await board(), 1).hp < 420, '新分身在下一次敌方回合可攻击');
    assert.deepEqual(coords(original(await board())), [4, 4]);
    assert.equal((await castIds()).filter(id => id === 'water_clone').length, 1);

    await skill(1, 'dispel', replacement);
    await click('#face-confirm');
    assert.equal(enemies(await board()).find(unit => unit.id === replacement.id).hp, 0);
    assert.equal(await page.evaluate(() => window.aiBattle.outcome), undefined);
    await nextRound(4);
    await cell(...coords(player(await board(), 1)));
    await click('#act-move');
    await cell(5, 4);
    await show('#act-skills');
    await click('#act-end');
    await click('#face-confirm');
    const before = player(await board(), 1).hp;
    await nextRound(5);
    assert(player(await board(), 1).hp < before, '玩家贴近时本体原地还击');
    assert.deepEqual(coords(original(await board())), [4, 4]);
    await page.evaluate(() => window.aiBattle.debug.weaken());
    await skill(1, 'combo', guard, true);
    await page.waitForFunction(() => window.aiBattle.outcome === 'victory');
  });

  await scenario('第 9 关五只猫远离玩家，第 28 关巨蛇与大蛇丸固守', async () => {
    await mount(9);
    const before = await board();
    const players = side(before, 'player');
    const clearance = unit => Math.min(...players.map(other => distance(unit, other)));
    await nextRound(2);
    const after = await board();
    assert.equal(enemies(after).length, 5);
    const gains = enemies(after).map((unit, i) => clearance(unit) - clearance(enemies(before)[i]));
    assert(gains.some(value => value > 0) && gains.every(value => value >= 0));
    assert.deepEqual(side(after, 'player').map(unit => unit.hp), players.map(unit => unit.hp));
    assert.deepEqual(await castIds(), []);

    await mount(28, [ally(1, 5, 6), ally(3, 6, 5)], null, {story:true});
    for (const round of [2, 3]) {
      await nextRound(round);
      assert.deepEqual(enemies(await board()).map(unit => [unit.actorId, unit.x, unit.y, unit.fixed]),
        [[29, 4, 4, true], [39, 5, 5, true], [40, 3, 8, true]]);
    }
    assert((await castIds()).includes('combo'), '相邻的巨蛇头仍能原地攻击');
  });

  await scenario('第 30 关三个隐蔽雨忍分身分别消失，只累计真身胜利', async () => {
    await mount(30, [ally(1, 2, 9), ally(3, 7, 14, ['dispel']), ally(2, 10, 9), ally(7, 2, 11), ally(4, 5, 14), ally(8, 10, 13)]);
    const start = enemies(await board());
    const copies = start.filter(unit => unit.isClone);
    const originals = start.filter(unit => unit.isTarget);
    for (const [slot, copy] of copies.entries()) {
      await masked(copy, originals.find(unit => unit.actorId === copy.actorId));
      await skill(slot, slot === 1 ? 'dispel' : 'combo', copy, slot !== 1);
      await click('#face-confirm');
      assert.equal(enemies(await board()).find(unit => unit.id === copy.id).hp, 0);
      assert.equal(await page.evaluate(() => window.aiBattle.outcome), undefined);
    }
    assert(enemies(await board()).filter(unit => unit.isTarget).every(unit => unit.hp > 0));
    await page.evaluate(() => window.aiBattle.debug.weaken());
    for (const [index, original] of originals.entries()) {
      await skill(index + 3, 'combo', original, true);
      if (index < 2) {
        await click('#face-confirm');
        assert.equal(await page.evaluate(() => window.aiBattle.outcome), undefined);
      }
    }
    await page.waitForFunction(() => window.aiBattle.outcome === 'victory');
  });

  await scenario('第 22、23 关停机宝箱提示和傀儡后续回合原地待机', async () => {
    for (const [id, roster] of [
      [22, [ally(1, 11, 8), ally(3, 10, 8)]],
      [23, [ally(1, 2, 9), ally(3, 4, 10)]],
    ]) {
      await mount(id, roster);
      const start = await board();
      const chest = start.chests.find(item => item.isPuppetSwitch);
      await cell(...coords(chest));
      assert.match(await page.locator('#terrain-hud').innerText(), /宝箱 · 傀儡停止开关/);
      await cell(...coords(player(start, 0)));
      await click('#act-move');
      await cell(...coords(chest));
      assert.match(await page.locator('#puppet-switch-notice').innerText(), /启动了傀儡停止开关，所有傀儡人偶已停机！/);
      await show('#act-end');
      assert.match(await page.locator('#terrain-hud').innerText(), /傀儡停止开关（已启动）/);
      await click('#act-end');
      await click('#face-confirm');
      for (const round of [2, 3]) {
        await nextRound(round);
        const field = await board();
        assert(field.puppetsDisabled && field.chests.find(item => item.isPuppetSwitch).opened);
        assert.deepEqual(enemies(field).map(unit => [unit.x, unit.y, unit.gear]), enemies(start).map(unit => [unit.x, unit.y, unit.gear]));
        assert.deepEqual(side(field, 'player').map(unit => unit.hp), side(start, 'player').map(unit => unit.hp));
      }
      assert.deepEqual(await castIds(), []);
    }
  });

  await scenario('第 8 关再不斩召水分身后用水龙弹，近身用斩首大刀', async () => {
    await mount(8, [ally(7, 4, 5), ally(3, 11, 8)]);
    await nextRound(2);
    const field = enemies(await board());
    assert.equal(field.find(unit => unit.isTarget).chakra, 4);
    const clone = field.find(unit => unit.isClone);
    assert(clone?.moved && clone.ended && clone.ownerId === field.find(unit => unit.isTarget).id);
    await nextRound(3);
    assert.equal(enemies(await board()).find(unit => unit.isTarget).chakra, 0);
    assert.equal((await castIds()).filter(id => id === 'water_clone').length, 1);
    assert((await castIds()).includes('zabuza_dragon'));
    assert((await page.evaluate(() => window.aiBattle.projectiles))
      .some(([skill, style]) => skill === 'zabuza_dragon' && style === 'water'));
    await mount(8, [ally(7, 5, 8)]);
    await nextRound(2);
    assert.equal(enemies(await board())[0].chakra, 5);
    assert((await castIds()).includes('zabuza_cleaver'));
  });

  await scenario('第 7 关白千杀水翔、第 25 关井野心转身与敌方解术', async () => {
    await mount(7, [ally(1, 8, 5), ally(2, 10, 8)]);
    await nextRound(2);
    assert.deepEqual((await castIds()).slice(0, 2), ['blink', 'haku_water']);
    assert.equal(enemies(await board())[0].chakra, 3);
    assert.notDeepEqual(coords(enemies(await board())[0]), [7, 5]);

    await mount(25, [ally(1, 4, 5)], 4);
    await nextRound(2);
    const controlled = await board();
    assert.equal(enemies(controlled)[0].chakra, 2);
    assert.deepEqual((await castIds()).filter(id => id === 'mind_transfer'), ['mind_transfer']);
    assert.deepEqual([player(controlled, 0).hp, player(controlled, 0).bound?.turns], [420, 1]);
    await cell(...coords(player(controlled, 0)));
    await show('#act-end');
    assert.equal(await page.locator('#act-move, #act-skills').count(), 0);
    assert.match(await page.locator('#battle-unit-status').innerText(), /定身\(1\)/);
    await click('#act-end');
    await settle(3);
    assert(!player(await board(), 0).bound, '心转身限制完整的下一次己方行动后到期');

    await mount(11, [ally(1, 7, 11, ['shadow_clone']), ally(3, 7, 9)], 34);
    await skill(0, 'shadow_clone', { x: 7, y: 12 });
    await click('[data-clone-choice="no"]');
    await click('#face-confirm');
    await nextRound(2);
    const field = await board();
    assert.deepEqual([enemies(field)[0].chakra, ...coords(enemies(field)[0])], [4, 7, 14]);
    assert.equal(side(field, 'player').find(unit => unit.isClone).hp, 0);
    assert.deepEqual(await castIds(), ['shadow_clone', 'dispel']);
  });

  const fighter = (actorId, x, y, params) => ({ actorId, x, y, params });
  const dummy = (actorId, x, y, skills = [], chakra = 2) => ({
    actorId, x, y, facing: 3, level: 20, skills, gear: [], fixed: true, aiType: skills.length ? 'chase' : 'flee',
    params: { hp: 900, chakra, attack: 40, defense: 30, move: 0, agility: 30 },
  });

  async function assertDrawn(id, recordId, strip) {
    const art = await page.evaluate(id => window.aiBattle.art[id], id);
    assert.equal(Number(art?.record), recordId, id);
    const record = TECHNIQUE_LAYERS[recordId];
    for (const path of [record.eye, record.bg, record.main, record.extra, record.titleArt].filter(Boolean)) {
      assert(art.files.includes(path.split('/').at(-1)), `${id} 缺少实绘图层 ${path}`);
    }
    if (strip) assert(art.files.includes(`vfx-${strip}.png`), `${id} 缺少 ${strip} 特效条`);
  }

  await scenario('第 15 包拟影术、金缚术的行动锁定、到期与小樱解术', async () => {
    for (const [actorId, technique] of [[5, 'shadow_possession'], [29, 'paralysis_bind']]) {
      await mount(5, [fighter(1, 5, 7), ally(3, 5, 8, ['dispel'])], null, {
        enemies: [dummy(actorId, 5, 6, [technique])], rng: .2,
      });
      await nextRound(2);
      assert.deepEqual(await castIds(), [technique]);
      const target = player(await board(), 0);
      assert.deepEqual([target.hp, target.bound?.turns], [420, 2]);
      await cell(...coords(target));
      await show('#act-end');
      assert.equal(await page.locator('#act-move, #act-skills, #act-tools').count(), 0);
      await click('#act-end');
      if (actorId === 5) {
        // 清除同一状态，但保留已结束的首次行动。
        await skill(1, 'dispel', target);
        await click('#face-confirm');
        assert(!player(await board(), 0).bound);
      } else {
        await nextRound(3);
        assert.equal(player(await board(), 0).bound?.turns, 1);
        await nextRound(4);
        assert(!player(await board(), 0).bound);
      }
    }
  });

  await scenario('第 15 包白眼与寄坏虫实战削减查克拉，最低为零', async () => {
    await mount(5, [fighter(11, 5, 7), fighter(9, 6, 7)], null, {
      enemies: [dummy(27, 5, 6, [], 2)], rng: .2, traceArtwork: true,
    });
    const target = enemies(await board())[0];
    await skill(0, 'byakugan_strike', target, true);
    await click('#face-confirm');
    assert.equal(enemies(await board())[0].chakra, 1);
    await skill(1, 'parasitic_insects', target, true);
    await click('#face-confirm');
    assert.equal(enemies(await board())[0].chakra, 0);
    assert((await page.evaluate(() => window.aiBattle.labels)).includes('-1 查克拉'));
    await assertDrawn('byakugan_strike', 31);
    await assertDrawn('parasitic_insects', 29);
  });

  await scenario('第 15 包第 31 关表莲华与第 5 关两格居合均不消耗查克拉', async () => {
    await mount(31, [fighter(2, 5, 6)], 12, { story:true, rng: .2, traceArtwork: true });
    const start = await board();
    await nextRound(2);
    const opened = enemies(await board())[0];
    assert.deepEqual([opened.hp, opened.chakra, opened.gateStage], [510 - SKILLS.eight_gates.hpCost, 0, 1]);
    assert.equal(side(await board(),'player')[0].hp, side(start,'player')[0].hp);
    await nextRound(3);
    const struck = await board();
    assert.equal(enemies(struck)[0].hp, opened.hp - SKILLS.front_lotus.hpCost);
    assert.equal(enemies(struck)[0].chakra, 0);
    assert(side(struck,'player')[0].hp < side(start,'player')[0].hp);
    assert.deepEqual(await castIds(), ['eight_gates','front_lotus']);
    await assertDrawn('front_lotus', 41);

    await mount(31, [fighter(12, 5, 6, { hp: 8, chakra: 0 })], 12, { physicalOnly: true });
    await cell(...coords(player(await board(), 0)));
    await click('#act-skills');
    assert(await page.locator('[data-use-skill="leaf_whirlwind"]').isDisabled());

    await mount(5, [fighter(1, 5, 8)], 27, { rng: .2, traceArtwork: true });
    await nextRound(2);
    assert.deepEqual([...coords(enemies(await board())[0]), enemies(await board())[0].chakra], [5, 6, 0]);
    assert(player(await board(), 0).hp < 420);
    await assertDrawn('iaido', 72, 'slash');
  });

  await scenario('第 15 包自由阵容三名砂忍、狮子连弹与樱的内心实战特写', async () => {
    await mount(5, [fighter(14, 4, 6), fighter(16, 5, 8), fighter(15, 7, 6), fighter(2, 6, 5), fighter(3, 7, 7)],
      null, { enemies: [dummy(27, 5, 6, ['combo']), dummy(28, 5, 5), dummy(27, 6, 6)], rng: .2, traceArtwork: true });
    const [center, top, right] = enemies(await board());
    await skill(0, 'sand_coffin', center, true);
    await click('#face-confirm');
    const beforeWind = enemies(await board());
    assert.equal(beforeWind[0].bound?.turns, 1);
    await skill(1, 'wind_scythe', center, true);
    await click('#face-confirm');
    assert(enemies(await board()).every((unit, i) => unit.hp < beforeWind[i].hp));
    await skill(2, 'puppet_jutsu', right, true);
    await click('#face-confirm');
    assert.equal(enemies(await board())[2].poison?.turns, 3);
    const beforeKick = enemies(await board())[1].hp;
    await skill(3, 'lions_barrage', top, true);
    await click('#face-confirm');
    assert(enemies(await board())[1].hp < beforeKick);
    await cell(...coords(player(await board(), 4)));
    await click('#act-skills');
    await click('[data-use-skill="inner_sakura"]');
    await show('#face-confirm');
    assert.equal(player(await board(), 4).attackBuff?.turns, 3);
    await click('#face-confirm');
    await settle(2);
    assert(!((await castIds()).includes('combo')), '砂缚柩使相邻敌人跳过整轮攻击');
    for (const [id, record, strip] of [['sand_coffin', 48], ['wind_scythe', 50, 'slash'], ['puppet_jutsu', 49],
      ['lions_barrage', 13], ['inner_sakura', 17]]) await assertDrawn(id, record, strip);
  });
}
