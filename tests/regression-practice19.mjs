import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { customPracticeStages, deployPracticeStage, NINJA_CARD_PROFILES } from '../src/data/customPlay.js';
import { STAGES, CAMPAIGN_SEQUENCE } from '../src/data/stages.js';
import { TOOLS, CRAFT_RECIPES } from '../src/data/tools.js';
import { effectiveAttack, effectiveDefense, effectiveAgility, applyStatDown, getBlastCells } from '../src/core/combatRules.js';
import { resolveBattleSfx } from '../src/screens/battleAudio.js';

export function checkPractice19(root) {
  const materials = Object.values(TOOLS).filter(tool => tool.kind === 'material');
  assert.equal(materials.length, 17);
  for (const { id } of materials) assert(CRAFT_RECIPES.some(recipe => recipe.material === id), id);
  const newRecipes = [
    ['paper_tag', 'gunpowder', 'strong_paper_tag'], ['strong_paper_tag', 'toad_oil', 'super_paper_tag'],
    ['mini_scroll', 'toad_oil', 'extended_scroll'], ['fuma_shuriken', 'lead_stone', 'heavy_fuma_shuriken'],
    ['pill', 'beef_essence', 'strong_pill'], ['strong_pill', 'horse_essence', 'super_pill'],
    ['pill', 'clear_water', 'cleanse_pill'], ['poison_smoke', 'curse_water', 'curse_smoke'],
    ['smoke', 'cedar_pollen', 'pollen_smoke'], ['smoke', 'sweet_perfume', 'aroma_smoke'],
    ['dart', 'silvervine', 'charm_dart'],
  ];
  assert.deepEqual(CRAFT_RECIPES.slice(-11).map(r => [r.base, r.material, r.result]), newRecipes);
  const unit = { stats: { attack: 100, defense: 100, agility: 100 } };
  const stats = () => [effectiveAttack(unit), effectiveDefense(unit), effectiveAgility(unit)];
  applyStatDown(unit, TOOLS.pollen_smoke);
  assert.deepEqual(stats(), [85, 100, 85]);
  applyStatDown(unit, TOOLS.curse_smoke);
  assert.deepEqual(stats(), [85, 85, 85]);
  assert.deepEqual([TOOLS.extended_scroll.range, TOOLS.extended_scroll.turns], [4, 3]);
  assert.deepEqual([TOOLS.heavy_fuma_shuriken.power, TOOLS.heavy_fuma_shuriken.hits, TOOLS.heavy_fuma_shuriken.range], [24, 2, 4]);
  assert.equal(resolveBattleSfx({ skillId: 'curse_smoke' }).impact, 'smoke');
  assert.equal(getBlastCells({ map: { width: 10, height: 10 } }, { x: 5, y: 5 }, TOOLS.super_paper_tag.radius).length, 13);
  const { maps } = JSON.parse(readFileSync(join(root, 'data/original-maps-actors.json'), 'utf8'));
  assert.equal(Object.keys(STAGES).length, 68);
  assert.equal(CAMPAIGN_SEQUENCE.length, 66);
  assert.deepEqual(customPracticeStages.map(s => s.id), [42, 43, 39, 4, 16]);
  for (const [i, stage] of customPracticeStages.entries()) {
    assert(!STAGES[stage.id] && !CAMPAIGN_SEQUENCE.includes(stage.id));
    const map = maps.find(m => m.mapId === stage.mapId);
    const deployed = deployPracticeStage(stage, map);
    const points = [...deployed.playerSpawns, ...deployed.enemies, ...deployed.chests];
    assert.equal(new Set(points.map(({ x, y }) => x + ',' + y)).size, points.length);
    for (const { x, y } of points) assert.notEqual(map.terrainRows[y]?.[x], undefined);
    assert.deepEqual(deployed.enemies.map(unit => unit.actorId), [[35], [35, 35, 35], [7], [32, 32, 32, 32], [35, 35, 35]][i]);
  }
  assert.equal(Object.keys(NINJA_CARD_PROFILES).length, 21);
  assert.equal(NINJA_CARD_PROFILES['忍识卡・旗木卡卡西'].number, 21);
  assert(STAGES[44].chests[0].rewards.includes('忍识卡・旗木卡卡西'));
  return '17 种素材全部可合成，11 条新配方，5 关坐标无越界，21 张编号忍识卡';
}

export async function runGearAndKeyboard19({ page, scenario, mount, tool, skill, cell, board, unit, show, click, finish, browse, attack, endRound, trace }) {
  await scenario('第 19 包纯键盘移动、切换未行动队员、施术与命中确认', async () => {
    await mount([
      { actorId: 1, x: 2, y: 5, skills: ['combo', 'shadow_clone'] },
      { actorId: 2, x: 6, y: 5 }, { actorId: 3, x: 5, y: 9 },
    ], [{ actorId: 30, x: 4, y: 5 }]);
    const key = name => page.keyboard.press(name);
    const cursor = async (x, y) => assert.deepEqual((await board()).cursor, { x, y });
    await key('ArrowRight');
    await cursor(3, 5);
    await key('d');
    await cursor(4, 5);
    assert.match(await page.locator('#battle-unit-status').innerText(), /木叶丸/);
    await key('Tab');
    await cursor(2, 5);
    await key('e');
    await cursor(6, 5);
    await key('q');
    await cursor(2, 5);
    await key('z'); // 选鸣人
    await key('z'); // 移动菜单
    await key('ArrowRight');
    await key('Enter');
    await show('#act-skills');
    assert.equal((await unit('p_slot_0')).x, 3);
    await key('z'); // 已移动，选第一个可用菜单项
    await key('ArrowDown'); // 忍者组合拳
    await key('j');
    await key('d');
    await cursor(4, 5);
    await key('z'); // 伤害预览
    assert.match(await page.locator('#battle-unit-status').innerText(), /损伤/);
    await key('z');
    await show('#face-confirm');
    assert((await unit('e_0')).hp < 360);
    await key('z');
    await browse(1);
    await key('Tab');
    await cursor(6, 5);
    await key('ArrowLeft');
    await key('ArrowLeft');
    await key('ArrowLeft');
    await key('ArrowLeft');
    await key('ArrowLeft');
    await key('ArrowLeft');
    await key('ArrowLeft');
    await cursor(0, 5);
    assert((await trace()).sounds.includes('cursor'));
  });

  await scenario('第 19 包解毒兵粮丸、甜香烟玉与木天蓼飞镖实战', async () => {
    await mount([
      { actorId: 1, x: 2, y: 5, gear: ['cleanse_pill'] },
      { actorId: 2, x: 3, y: 5, gear: ['aroma_smoke'] },
      { actorId: 3, x: 5, y: 5, gear: ['charm_dart'] },
    ], [{ actorId: 30, x: 7, y: 5 }], [], { startingUnits: {
      p_slot_1: { hp: 30, chakra: 1, poison: { turns: 2, rate: .1 }, bound: { turns: 2 },
        statDown: { pct: .1, turns: 2 }, defenseDown: { pct: .2, turns: 2 } },
    } });
    await tool('p_slot_0', 0);
    await cell(3, 5);
    await show('#face-confirm');
    const cleansed = await unit('p_slot_1');
    assert.equal(cleansed.hp, 190);
    for (const ailment of ['poison', 'bound', 'statDown', 'defenseDown']) assert.equal(cleansed[ailment], undefined);
    await finish();
    await tool('p_slot_1', 0);
    await cell(3, 5);
    await show('#face-confirm');
    const healed = await unit('p_slot_1');
    assert.deepEqual([healed.hp, healed.chakra], [286, 4]);
    await finish();
    await tool('p_slot_2', 0);
    await attack(7, 5);
    await show('#face-confirm');
    assert.equal((await unit('e_0')).bound.turns, 1);
    assert((await trace()).sounds.includes('dispel') && (await trace()).sounds.includes('heal'));
  });

  await scenario('第 19 包超引爆符两格爆炸、结界三回合与重型风魔前置', async () => {
    await mount([
      { actorId: 1, x: 3, y: 5, gear: ['super_paper_tag'] },
      { actorId: 2, x: 2, y: 6, skills: ['combo', 'windmill'], gear: ['heavy_fuma_shuriken', 'extended_scroll'] },
      { actorId: 3, x: 2, y: 9 },
    ], [{ actorId: 30, x: 7, y: 5, fixed: true }, { actorId: 30, x: 8, y: 5, fixed: true }]);
    await tool('p_slot_0', 0);
    await cell(5, 5);
    await finish();
    await skill('p_slot_1', 'windmill');
    assert.equal((await board()).mode, 'target');
    await page.keyboard.press('x');
    await tool('p_slot_1', 1);
    await cell(2, 10);
    assert((await board()).fieldEffects.some(effect => effect.kind === 'barrier' && effect.remaining === 3));
    await finish();
    await endRound(2);
    assert.equal((await unit('e_0')).hp, 324);
    assert.equal((await unit('e_1')).hp, 360);
    assert((await trace()).sounds.includes('barrier') && (await trace()).sounds.includes('explosion'));
  });
}

export async function runPractice19(page, url, check) {
  const click = selector => page.locator(selector).click();
  const game = () => page.evaluate(() => window.konohaDebug.inspect());
  const browse = () => page.waitForFunction(() => window.konohaDebug.inspect().battle?.mode === 'browse');
  const choosePreview = async (x, y) => {
    const canvas = page.locator('#briefing-map-canvas');
    const size = await canvas.evaluate(el => ({ columns: el.width / 32, rows: el.height / 16 }));
    const rect = await canvas.boundingBox();
    assert(rect.width > 80 && rect.height > 120, JSON.stringify(rect));
    await canvas.click({ position: { x: (x + .5) * rect.width / size.columns, y: (y + .5) * rect.height / size.rows } });
  };
  async function checkpoint() {
    await page.goto(url + '/?debug=1');
    await click('#debug-entry');
    await click('[data-checkpoint="konoha"]');
    await page.waitForSelector('#hub-map');
    await click('[data-speed="4"]');
  }

  await check('第 19 包布阵预览实绘蓝红框、原版底图、宝箱和敌人详情', async () => {
    await checkpoint();
    await page.evaluate(() => {
      const canvas = CanvasRenderingContext2D.prototype;
      const draw = canvas.drawImage;
      const drawn = new Set();
      window.preview19 = drawn;
      canvas.drawImage = function (image, ...args) {
        draw.call(this, image, ...args);
        if (this.canvas.id === 'briefing-map-canvas' && image.src) drawn.add(image.src.split('/').at(-1));
      };
    });
    const artCases = [[7, 'haku-ice-floor.png', 'haku-chest.png'], [107, 'haku-ice-floor.png', 'haku-chest.png'], [8, 'zabuza-mist-floor.png', null]];
    for (const [id, art, chestArt] of artCases) {
      await page.evaluate(id => { window.preview19.clear(); return window.konohaDebug.jump(id, 'briefing'); }, id);
      await click('#briefing-root');
      await click('#bf-map');
      const { enemies, chests } = STAGES[id];
      const enemy = enemies[0];
      await page.waitForFunction(art => window.preview19.has(art) && window.preview19.size >= 3, art);
      if (chests.length && chestArt) await page.waitForFunction(art => window.preview19.has(art), chestArt);
      await choosePreview(enemy.x, enemy.y);
      assert.match(await page.locator('#briefing-map-info').innerText(), /敌方.+LV.+体力.+查克拉/);
      assert((await page.locator('#briefing-map-info').innerText()).includes(enemy.name));
      const palette = await page.locator('#briefing-map-canvas').evaluate(el => {
        const pixels = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
        const colors = new Set();
        for (let i = 0; i < pixels.length; i += 4) colors.add(pixels.slice(i, i + 3).join(','));
        return [colors.has('114,185,255'), colors.has('255,119,120'), colors.has('255,210,117')];
      });
      assert(palette[0] && palette[1]);
      if (chests.length) {
        assert(palette[2]);
        await choosePreview(chests[0].x, chests[0].y);
        assert.match(await page.locator('#briefing-map-info').innerText(), /宝箱/);
      }
      await click('#mp-back');
      assert(await page.locator('#bf-squad').isVisible());
    }
    await page.evaluate(() => window.konohaDebug.jump(22, 'briefing'));
    await click('#briefing-root');
    await click('#bf-map');
    const stop = STAGES[22].chests.find(chest => chest.isPuppetSwitch);
    await choosePreview(stop.x, stop.y);
    assert.match(await page.locator('#briefing-map-info').innerText(), /傀儡停止开关/);
  });

  await check('第 19 包五关从据点独立挑战并结算经验战利品，卡卡西忍识卡可收藏', async () => {
    await checkpoint();
    const original = (await game()).state;
    const slots = await page.evaluate(() => localStorage.getItem('konoha_senki_web_saves_v1'));
    for (const stage of customPracticeStages) {
      const before = (await game()).state;
      await click('[data-action="practice"]');
      assert.equal(await page.locator('[data-practice-stage]').count(), 5);
      await click(`[data-practice-stage="${stage.id}"]`);
      await click('#briefing-root');
      await click('#bf-map');
      await page.waitForSelector('#briefing-map-canvas');
      await click('#mp-back');
      await click('#bf-start');
      await browse();
      const { battle } = await game();
      assert.equal(battle.stageId, stage.id);
      assert.equal(battle.units.filter(unit => unit.side === 'player').length, stage.soloActorId ? 1 : 3);
      assert.equal(battle.units[0].level, before.party[0].level);
      await click('#debug-entry');
      if (stage.id === 42) {
        await click('[data-battle-action="weaken"]');
        await click('#debug-close');
        await page.evaluate(() => { window.practiceRandom = Math.random; Math.random = () => .5; });
        try {
          const keys = async (...codes) => { for (const key of codes) await page.keyboard.press(key); };
          await keys('z', 'z', 'w', 'd', 'd', 'Enter');
          await page.waitForSelector('#act-end');
          assert.deepEqual((await game()).battle.cursor, { x: 4, y: 7 });
          await click('#act-end');
          await page.keyboard.press('z');
          await page.waitForFunction(() => {
            const battle = window.konohaDebug.inspect().battle;
            return battle.round === 2 && battle.mode === 'browse';
          });
          await keys('z', 'z', 'd', 'd', 'Enter');
          await page.waitForSelector('#act-skills');
          await keys('z', 'j', 's', 'z', 'z');
          await page.waitForSelector('#res-victory');
        } finally {
          await page.evaluate(() => { Math.random = window.practiceRandom; delete window.practiceRandom; });
        }
      } else await click('[data-battle-action="victory"]');
      await click('#res-victory');
      await click('#res-exp-continue');
      while (await page.locator('#res-lv').count()) await click('#res-lv-continue');
      await click('#res-loot-continue');
      await page.waitForSelector('#hub-map');
      const after = (await game()).state;
      assert(after.party[0].exp !== before.party[0].exp || after.party[0].level > before.party[0].level);
      assert.equal(after.inventory[stage.fixedSupplies[0]], (before.inventory[stage.fixedSupplies[0]] ?? 0) + 1);
      assert.deepEqual(after.clearedStages, original.clearedStages);
    }
    assert.deepEqual((await game()).state.flags.clearedPracticeStages, [42, 43, 39, 4, 16]);
    await click('#debug-entry');
    await click('#debug-cards');
    await click('#debug-close');
    await click('[data-action="party"]');
    await click('#party-collection');
    assert.equal(await page.locator('.collection-card').count(), 21);
    const card = page.locator('.collection-card').filter({ hasText: '忍识卡・旗木卡卡西' });
    assert.match(await card.innerText(), /21 · 忍识卡・旗木卡卡西[\s\S]+雷切/);
    assert.equal(await page.evaluate(() => localStorage.getItem('konoha_senki_web_saves_v1')), slots);
  });
}
