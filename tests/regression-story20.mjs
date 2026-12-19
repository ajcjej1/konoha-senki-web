import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SKILL_RECORD_MAP, TECHNIQUE_LAYERS } from '../src/data/battleAssetManifest.js';
import { customRoundEvents, customStories, LEE_GATE_NAMES } from '../src/data/customPlay.js';
import { SKILLS } from '../src/data/skills.js';
import { SCENE_TRACKS } from '../src/data/soundtrackManifest.js';
import { STAGES } from '../src/data/stages.js';
import { SPEAKER_PORTRAITS } from '../src/data/uiAssetManifest.js';
import { resolveCutinRecord } from '../src/screens/battleAssets.js';

const chapter = [24, 25, 26, 27, 28, 29, 30, 46];
const storyIds = [...chapter, 31];
const roundIds = [13, 20, ...chapter];
const briefingIds = [2, 5, 6, 7, 8, 10, 11, 12, 13, ...Array.from({ length: 15 }, (_, i) => i + 17), 46, 107];
const dialogueLines = () => [
  ...storyIds.flatMap(id => [...customStories[id].before, ...customStories[id].after]),
  ...roundIds.flatMap(id => customRoundEvents[id].flatMap(event => event.lines)),
];

export function checkStory20(root) {
  for (const stage of Object.values(STAGES)) {
    for (const line of stage.briefingLines) assert(!line.text.includes('全员注意阵型与查克拉分配'), String(stage.id));
  }
  assert.equal(new Set(briefingIds.map(id => STAGES[id].briefingLines[0].text)).size, briefingIds.length);
  for (const id of briefingIds) {
    const { text, highlight, color } = STAGES[id].briefingLines[0];
    assert(text.includes(highlight) && highlight.length > 0 && ['red', 'blue'].includes(color), String(id));
  }
  for (const id of storyIds) {
    for (const phase of ['before', 'after']) assert(customStories[id][phase].length >= 2, id + '/' + phase);
  }
  for (const id of roundIds) {
    assert.deepEqual(customRoundEvents[id].map(({ round, phase }) => [round, phase]), id === 46 ? [[2, 'player'], [4, 'player']] : [[2, 'player']]);
  }
  assert(customStories[46].after.some(line => line.speaker === '卡卡西'));
  assert(customStories[46].after.some(line => line.speaker === '火影'));
  for (const { speaker, text, bg } of dialogueLines()) {
    assert(text.trim().length >= 4 && bg.startsWith('./assets/art/') && existsSync(join(root, bg)), bg);
    assert(SPEAKER_PORTRAITS[speaker] || (speaker === '火影' && bg.endsWith('/village-story-66.png')), speaker);
  }
  for (const id of ['eight_gates', 'lee_promise']) {
    assert.equal(SKILLS[id].category, 'taijutsu');
    assert.equal(SKILLS[id].chakraCost, 0);
  }
  assert.equal(SKILLS.eight_gates.hpCost, 18);
  assert.deepEqual(LEE_GATE_NAMES.map((_, i) => resolveCutinRecord(12, 'eight_gates', i + 1)), [36, 37, 38, 39, 40]);
  assert.equal(SKILL_RECORD_MAP[12].lee_promise, 77);
  assert.equal(STAGES[31].enemies.find(enemy => enemy.actorId === 12).skills[0], 'front_lotus');
  return '25 处套话归零，第 12 关提示完善，9 关战前战后对白与 11 段战中对白';
}

export async function runLee20({ page, scenario, mount, skill, cell, unit, show, click, finish, endRound, trace }) {
  const lee = { actorId: 12, x: 2, y: 5, skills: ['combo', 'eight_gates', 'lee_promise'],
    params: { attack: 100, agility: 100, chakra: 0 } };
  const ally = { actorId: 7, x: 4, y: 6, skills: ['combo'] };
  const enemies = [{ actorId: 30, x: 8, y: 7, fixed: true }];
  const terrain = { physicalOnly: true };

  async function checkArt(id, title) {
    const scene = page.locator('.skill-stage[data-cutin-record="' + id + '"]');
    assert.equal(await scene.locator('canvas').getAttribute('aria-label'), title);
    await show('#face-confirm');
    const { eye, bg, main, extra, titleArt } = TECHNIQUE_LAYERS[id];
    const drawn = (await trace()).cutinLayers[id];
    for (const path of [eye, bg, main, extra, titleArt].filter(Boolean)) {
      assert(drawn.includes(path.slice(1)), path);
    }
  }

  async function checkStats(expected, gate) {
    if (gate) assert.match(await page.locator('#battle-unit-status').innerText(), new RegExp('八门\\(第' + gate + '门\\)'));
    await click('#btn-inspect');
    const info = await page.locator('#modal-layer').innerText();
    assert(info.includes('攻击力：' + expected));
    assert(info.includes('敏捷度：' + expected));
    await click('#insp-close');
  }

  await scenario('第 20 包小李在体术关开启八门 1–5，逐门实绘并结算攻敏与体力', async () => {
    await mount([lee, ally], enemies, [], terrain);
    for (let gate = 1; gate <= 5; gate++) {
      await skill('p_slot_0', 'eight_gates');
      await checkArt(35 + gate, LEE_GATE_NAMES[gate - 1]);
      const actor = await unit('p_slot_0');
      assert.deepEqual([actor.hp, actor.chakra, actor.gateStage, actor.gateTurns], [320 - 18 * gate, 0, gate, 4]);
      await finish();
      await checkStats(100 + gate * 15, gate);
      await endRound(gate + 1);
      assert.equal((await unit('p_slot_0')).gateTurns, 3);
    }
    assert.equal((await trace()).sounds.filter(sound => sound === 'crisis').length, 5);
    await cell(2, 5);
    await click('#act-skills');
    const gateSkill = page.locator('[data-use-skill="eight_gates"]');
    assert(await gateSkill.isDisabled());
    assert.match(await gateSkill.innerText(), /已开至第五门/);
    for (const round of [7, 8, 9]) {
      if (round === 7) { await page.keyboard.press('x'); await page.keyboard.press('x'); }
      await endRound(round);
    }
    const actor = await unit('p_slot_0');
    assert.deepEqual([actor.gateStage, actor.gateTurns], [5, 0]);
    await cell(2, 5);
    await checkStats(100);
    await click('#act-skills');
    assert(await gateSkill.isDisabled());
  });

  await scenario('第 20 包「我同意」实绘第 77 条、净化定身、回复 25% 且单场限用', async () => {
    await mount([lee, ally], enemies, [], { ...terrain, startingUnits: {
      p_slot_0: { hp: 80, poison: { turns: 2, rate: .1 }, bound: { turns: 2 }, statDown: { pct: .15, turns: 2 },
        defenseDown: { pct: .2, turns: 2 } },
    } });
    await skill('p_slot_0', 'lee_promise');
    await checkArt(77, '我同意！！！！');
    const actor = await unit('p_slot_0');
    assert.deepEqual([actor.hp, actor.chakra, actor.leePromiseUsed], [160, 0, true]);
    for (const status of ['poison', 'bound', 'statDown', 'defenseDown']) assert.equal(actor[status], undefined, status);
    assert((await trace()).sounds.includes('heal'));
    await finish();
    await endRound(2);
    await cell(2, 5);
    await click('#act-skills');
    const promise = page.locator('[data-use-skill="lee_promise"]');
    assert(await promise.isDisabled());
    assert.match(await promise.innerText(), /本场已使用/);
  });
}

export async function runStory20(page, url, check) {
  const click = selector => page.locator(selector).click();
  const show = selector => page.locator(selector).waitFor({ state: 'visible' });
  const jump = (id, destination) => page.evaluate(({ id, destination }) => window.konohaDebug.jump(id, destination), { id, destination });
  const board = () => page.evaluate(() => window.konohaDebug.inspect().battle);
  const browse = round => page.waitForFunction(n => {
    const state = window.konohaDebug.inspect().battle;
    return state?.mode === 'browse' && state.phase === 'player' && state.round === n;
  }, round);
  const waitBgm = file => page.waitForFunction(async file => (await import('/src/core/audio.js')).audio.currentBgmName === file, file);

  async function checkpoint() {
    await page.goto(url + '/?debug=1');
    await click('#debug-entry');
    await click('[data-checkpoint="clear"]');
    await show('#hub-map');
    await click('[data-speed="4"]');
  }

  async function assertLine(line, scope = '') {
    await page.waitForFunction(({ text, scope }) =>
      document.querySelector(scope + '#story-text')?.textContent === text, { text: line.text, scope });
    const dialog = page.locator(scope + '#story-box');
    assert.equal(await dialog.locator('.scroll-speaker').textContent(), line.speaker);
    if (SPEAKER_PORTRAITS[line.speaker]) await dialog.locator('img').waitFor({ state: 'visible' });
  }

  await check('第 20 包九关战前战后剧情可推进，全部场景本地解码与高塔结局曲', async () => {
    await checkpoint();
    const paths = [...new Set(dialogueLines().map(line => line.bg))];
    const loaded = await page.evaluate(async paths => Promise.all(paths.map(async path => {
      const head = await fetch(path, { method: 'HEAD' });
      const image = new Image();
      image.src = path;
      await image.decode();
      return [head.status, image.naturalWidth];
    })), paths);
    assert(loaded.every(([code, width]) => code === 200 && width > 0));
    for (const id of storyIds) {
      await jump(id, 'briefing');
      await click('#briefing-root');
      await click('#bf-start');
      await assertLine(customStories[id].before[0]);
      await click('#story-skip');
      await browse(1);
      await click('#debug-entry');
      await click('[data-battle-action="victory"]');
      await click('#res-victory');
      await click('#res-exp-continue');
      while (await page.locator('#res-lv').count()) await click('#res-lv-continue');
      if (await page.locator('#res-loot').count()) await click('#res-loot-continue');
      const after = customStories[id].after;
      if (id === 46) {
        await waitBgm(SCENE_TRACKS.story);
        for (const line of after) {
          await assertLine(line);
          await click('#story-box');
        }
        await show('#hub-map');
        await waitBgm(SCENE_TRACKS.hubKonoha);
        assert(await page.evaluate(() => window.konohaDebug.inspect().state.flags.freeMode));
      } else {
        await assertLine(after[0]);
        await click('#story-skip');
        await show('#hub-map');
      }
    }
    return paths.length + ' 张剧情图本地 200 且解码成功，高塔结局逐句推进并返回据点';
  });

  await check('第 20 包小虎、红薯、死亡森林入口与高塔第 2／4 回合对白实战', async () => {
    await checkpoint();
    for (const id of [13, 20, 24, 46]) {
      await jump(id);
      await browse(1);
      const last = id === 46 ? 4 : 2;
      for (let round = 2; round <= last; round++) {
        await click('#btn-end-turn');
        const event = customRoundEvents[id].find(entry => entry.round === round);
        if (event) {
          try {
            await page.locator('.round-story #story-box').waitFor({ state: 'visible', timeout: 12000 });
          } catch (error) {
            const state = await board();
            throw new Error('关卡 ' + id + ' 第 ' + round + ' 回合未显示对白 ' + JSON.stringify(state && [state.round, state.phase, state.mode]), { cause: error });
          }
          assert.equal((await board()).round, round);
          await assertLine(event.lines[0], '.round-story ');
          await click('.round-story #story-skip');
        }
        await browse(round);
      }
      assert.equal((await board()).roundEvents.length, customRoundEvents[id].length);
    }
  });
}
