import assert from 'node:assert/strict';
import { ACTORS } from '../src/data/actors.js';
import { customFreeBattle, NINJA_CARD_PROFILES } from '../src/data/customPlay.js';
import { computeStatsAtLevel } from '../src/core/growth.js';
import { getEffectiveSkillStats, SKILLS } from '../src/data/skills.js';
import { resolveChainCombo } from '../src/core/combatRules.js';
import { decodeInvite, encodeInvite, seededRandom } from '../src/core/multiplayer.js';
import { STAGES } from '../src/data/stages.js';
import { multiplayerServer } from '../tools/multiplayer-server.mjs';

export function checkOnlineAndPolishData() {
  const expectedIds=[...Array.from({length:29},(_,i)=>i+1),56,...Array.from({length:10},(_,i)=>i+70),88,89,90,91,92,93];
  assert.deepEqual(customFreeBattle.roster.map(actor=>actor.actorId).sort((a,b)=>a-b),expectedIds);
  for (const member of customFreeBattle.roster) {
    assert.equal(member.level, 35);
    assert.deepEqual(member.params, computeStatsAtLevel(ACTORS[member.actorId], 35));
  }
  for (const [tool, power] of [['strong_eight_shuriken', 13], ['super_eight_shuriken', 16]]) {
    const combo = resolveChainCombo('fireball', tool);
    assert.deepEqual([combo.id, combo.power, combo.hits, combo.aoeShape], ['phoenix_flower', power, 4, 'cross5']);
  }
  assert(SKILLS.sharingan.chainable);
  assert(SKILLS.blink.trainable && SKILLS.transformation.trainable);
  for (let rank = 0; rank <= 3; rank++) {
    assert.equal(getEffectiveSkillStats('blink', rank).range, 3 + rank);
    assert.equal(getEffectiveSkillStats('transformation', rank).duration, 3 + rank);
    assert.equal(getEffectiveSkillStats('transformation', rank).range, 3);
  }
  const cards = new Set(Object.values(STAGES).flatMap(stage => [...stage.fixedSupplies, ...stage.chests.flatMap(chest => chest.rewards)])
    .filter(id => id.startsWith('忍识卡')));
  assert.equal(cards.size, 21);
  for (const id of cards) assert(NINJA_CARD_PROFILES[id]?.bio.length > 8 && NINJA_CARD_PROFILES[id].number > 0, id);
  const rng = seededRandom(8);
  assert.deepEqual(Array.from({ length: 10 }, rng), Array.from({ length: 10 }, seededRandom(8)));
  for (const type of ['offer', 'answer']) {
    const descriptor = { type, sdp: 'v=0\r\ns=-\r\n' };
    assert.deepEqual(decodeInvite(encodeInvite(descriptor), type), descriptor);
    assert.throws(() => decodeInvite(encodeInvite(descriptor), type === 'offer' ? 'answer' : 'offer'));
  }
  return customFreeBattle.roster.length+' 人 LV 35、两种强化凤仙火、修炼和 21 张编号卡片';
}

const click = (page, selector) => page.locator(selector).click();
const board = page => page.evaluate(() => window.konohaDebug.inspect().battle);
const browse = (page, phase = 'player', round = 1) => page.waitForFunction(({ phase, round }) => {
  const battle = window.konohaDebug.inspect().battle;
  return battle?.mode === 'browse' && battle.phase === phase && battle.round === round;
}, { phase, round });

async function checkpoint(page, url) {
  page.setDefaultTimeout(6500);
  await page.goto(`${url}/?debug=1`);
  await click(page, '#debug-entry');
  await click(page, '[data-checkpoint="clear"]');
  await page.waitForSelector('#hub-map');
  await click(page, '[data-speed="4"]');
}

async function cell(page, x, y) {
  const { camera } = await board(page);
  const canvas = page.locator('#game-canvas');
  const rect = await canvas.boundingBox();
  await canvas.dispatchEvent('click', {
    clientX: rect.x + ((x + .5) * camera.tileWidth - camera.x) / camera.width * rect.width,
    clientY: rect.y + ((y + .5) * camera.tileHeight - camera.y) / camera.height * rect.height,
  });
}

async function move(page, from, to) {
  await cell(page, ...from);
  await click(page, '#act-move');
  await cell(page, ...to);
  await page.waitForSelector('#act-skills');
}

async function fireball(page, from, to) {
  await cell(page, ...from);
  await click(page, '#act-skills');
  await click(page, '[data-use-skill="fireball"]');
  await click(page, '#chain-skip');
  await cell(page, ...to);
  await cell(page, ...to);
}

export async function runOnlineAndPolish({ browser, root, staticUrl, check }) {
  const server = multiplayerServer(root);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const url = `http://127.0.0.1:${server.address().port}`;
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  const errors = [];
  async function newPage(context) {
    await context.route('**/*', route => [url, staticUrl].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.stack ?? error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    return page;
  }
  try {
    const [a, b] = await Promise.all(contexts.map(newPage));
    const sameState = async () => {
      const states = await Promise.all([board(a), board(b)]);
      const comparable = ({ units, round, phase, chests, fieldEffects }) => ({ units, round, phase, chests, fieldEffects });
      assert.deepEqual(comparable(states[0]), comparable(states[1]));
      return states[0];
    };
    await check('房号联机实测双页面开战、轮流操作、替身落点、血量同步与认输', async () => {
      assert.deepEqual(await (await fetch(`${url}/api/rooms/health`)).json(), { ok: true });
      await a.addInitScript(() => {
        const original = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = array => array instanceof Uint32Array && array.length === 1 ? (array[0] = 8, array) : original(array);
      });
      await Promise.all([checkpoint(a, url), checkpoint(b, url)]);
      await Promise.all([click(a, '[data-action="pvp"]'), click(b, '[data-action="pvp"]')]);
      await click(a, '#mp-create');
      await a.waitForFunction(() => /^\d{4}$/.test(document.querySelector('#mp-room-code')?.textContent));
      const code = await a.locator('#mp-room-code').textContent();
      await b.locator('#mp-room-input').fill(code);
      await click(b, '#mp-join');
      await Promise.all([a.waitForSelector('#mp-ready'), b.waitForSelector('#mp-ready')]);
      await a.locator('#mp-map').selectOption('38');
      await b.waitForFunction(() => document.querySelector('#mp-map').value === '38');
      for (const page of [a, b]) {
        assert.match(await page.locator('#mp-level').innerText(), /LV 35/);
        await page.locator('#mp-team select').first().selectOption('2');
      }
      await click(a, '#mp-ready');
      await click(b, '#mp-ready');
      await Promise.all([browse(a), browse(b)]);
      let state = await sameState();
      assert(state.units.every(unit => unit.level === 35));
      assert.equal(await b.locator('#btn-end-turn').count(), 0);
      await move(a, [5, 3], [7, 3]);
      await b.waitForFunction(() => window.konohaDebug.inspect().battle.units[0].x === 7);
      await fireball(a, [7, 3], [9, 3]);
      await a.locator('[name="face-defense"][value="substitute"]').check();
      await click(a, '#face-confirm');
      await click(a, '#btn-end-turn');
      await Promise.all([browse(a, 'enemy'), browse(b, 'enemy')]);
      state = await sameState();
      assert(state.units[3].hp < state.units[3].maxHp);
      assert.equal(state.units[0].preparedDefense, 'substitute');
      const blueHp = state.units[0].hp;
      const redHp = state.units[3].hp;
      assert.equal(await a.locator('#btn-end-turn').count(), 0);
      await cell(b, 7, 3);
      assert.doesNotMatch(await b.locator('#battle-unit-status').innerText(), /替身术/);
      for (const key of ['Tab', 'z', 'z', 'ArrowLeft', 'Enter']) await b.keyboard.press(key);
      await b.waitForSelector('#act-skills');
      assert.deepEqual((await board(b)).cursor, { x: 8, y: 3 });
      await fireball(b, [8, 3], [7, 3]);
      await Promise.all([a, b].map(page => page.waitForFunction(() => window.konohaDebug.inspect().battle.mode === 'substitutePlace')));
      assert.match(await a.locator('#ui-layer').innerText(), /选择橙色落点/);
      assert.doesNotMatch(await b.locator('#ui-layer').innerText(), /选择橙色落点/);
      const destination = (await board(a)).cells.find(({ x, y }) => x === 6 && y === 3) ?? (await board(a)).cells[0];
      const origin = (await board(a)).cursor;
      const step = async (distance, negative, positive) => {
        for (let i = 0; i < Math.abs(distance); i++) await a.keyboard.press(distance < 0 ? negative : positive);
      };
      await step(destination.x - origin.x, 'ArrowLeft', 'ArrowRight');
      await step(destination.y - origin.y, 'ArrowUp', 'ArrowDown');
      await a.keyboard.press('z');
      await click(b, '#face-confirm');
      await click(b, '#btn-end-turn');
      await Promise.all([browse(a, 'player', 2), browse(b, 'player', 2)]);
      state = await sameState();
      assert.deepEqual([state.units[0].x, state.units[0].y, state.units[0].hp, state.units[3].hp],
        [destination.x, destination.y, blueHp, redHp]);
      await click(a, '#btn-end-turn');
      await Promise.all([browse(a, 'enemy', 2), browse(b, 'enemy', 2)]);
      await fireball(b, [8, 3], [destination.x, destination.y]);
      await click(b, '#face-confirm');
      await Promise.all([browse(a, 'enemy', 2), browse(b, 'enemy', 2)]);
      assert((await sameState()).units[0].hp < blueHp);
      await click(b, '#btn-tactics');
      await click(b, '#tactics-surrender');
      await click(b, '#tactics-confirm');
      for (const page of [a, b]) {
        await page.waitForSelector('#res-hotseat');
        assert.match(await page.locator('#res-hotseat').innerText(), /1P 胜利/);
      }
      return '两个独立浏览器上下文的单位、血量、查克拉、落点和回合一致';
    });

    await check('静态托管降级与浏览器原生 WebRTC Offer/Answer', async () => {
      for (const page of [a, b]) await page.addInitScript(() => {
        window.rtcProbes = [];
        const NativeConnection = window.RTCPeerConnection;
        window.RTCPeerConnection = class extends NativeConnection {
          constructor(...args) { super(...args); window.rtcProbes.push(this); }
        };
      });
      await Promise.all([checkpoint(a, staticUrl), checkpoint(b, staticUrl)]);
      await Promise.all([click(a, '[data-action="pvp"]'), click(b, '[data-action="pvp"]')]);
      await a.waitForFunction(() => document.querySelector('#mp-status').textContent.includes('房间服务未启动'));
      await Promise.all([click(a, '[data-mp-tab="rtc"]'), click(b, '[data-mp-tab="rtc"]')]);
      await click(a, '#mp-offer');
      await a.waitForFunction(() => document.querySelector('#mp-rtc-out').value.length > 100);
      const offer = await a.locator('#mp-rtc-out').inputValue();
      assert.match(decodeInvite(offer, 'offer').sdp, /m=application/);
      await b.locator('#mp-rtc-in').fill(offer);
      await click(b, '#mp-answer');
      await b.waitForFunction(() => document.querySelector('#mp-rtc-out').value.length > 100);
      const answer = await b.locator('#mp-rtc-out').inputValue();
      assert.match(decodeInvite(answer, 'answer').sdp, /m=application/);
      await a.locator('#mp-rtc-in').fill(answer);
      await click(a, '#mp-accept');
      await Promise.all([a, b].map(page => page.waitForFunction(() => {
        const peer = window.rtcProbes[0];
        return peer?.signalingState === 'stable' && peer.localDescription && peer.remoteDescription;
      })));
      const hasCandidates = [offer, answer].every((code, index) => /^a=candidate:/m.test(decodeInvite(code, index ? 'answer' : 'offer').sdp));
      if (!hasCandidates) {
        await a.waitForFunction(() => document.querySelector('#mp-status').textContent.includes('未取得可用直连地址'));
        return '已实测浏览器生成与接收邀请码、应答码，离线环境无 ICE 候选地址时显示房号联机入口提示';
      }
      await Promise.all([a.waitForSelector('#mp-ready'), b.waitForSelector('#mp-ready')]);
      await click(a, '#mp-ready');
      await click(b, '#mp-ready');
      await Promise.all([browse(a), browse(b)]);
      await click(a, '#btn-end-turn');
      await Promise.all([browse(a, 'enemy'), browse(b, 'enemy')]);
      await sameState();
      await click(a, '#btn-tactics');
      await click(a, '#tactics-surrender');
      await click(a, '#tactics-confirm');
      await Promise.all([a.waitForSelector('#res-hotseat'), b.waitForSelector('#res-hotseat')]);
      return 'WebRTC 数据通道完成开战及换边同步';
    });

    await check('主线中断后重新载入精确恢复棋盘，撤退清理独立中断档', async () => {
      await checkpoint(a, staticUrl);
      const old = await a.evaluate(() => localStorage.getItem('konoha_senki_web_saves_v1'));
      await a.evaluate(() => window.konohaDebug.jump(21));
      await browse(a);
      await move(a, [2, 12], [2, 9]);
      await click(a, '#act-end');
      await click(a, '#face-confirm');
      await click(a, '#btn-end-turn');
      await browse(a, 'player', 2);
      await cell(a, 2, 9);
      await click(a, '#act-move');
      await cell(a, 2, 7);
      await click(a, '.round-story #story-skip');
      await click(a, '#act-end');
      await a.locator('[name="face-defense"][value="substitute"]').check();
      await click(a, '#face-confirm');
      await click(a, '#debug-entry');
      await click(a, '[data-battle-action="lowHp"]');
      await browse(a, 'player', 2);
      const before = await board(a);
      assert(before.chests[0].opened && before.units.some(unit => unit.ended && unit.moved));
      assert(before.units.some(unit => unit.hp < unit.maxHp && unit.preparedDefense === 'substitute'));
      await click(a, '#btn-tactics');
      await click(a, '#tactics-suspend');
      await a.waitForSelector('#title-cover');
      await a.reload();
      await click(a, '#title-cover');
      await click(a, '#title-resume-battle');
      await browse(a, 'player', 2);
      const { mapReady: beforeMap, ...expected } = before;
      const { mapReady: afterMap, ...restored } = await board(a);
      assert.deepEqual(restored, expected);
      await click(a, '#btn-tactics');
      await click(a, '#tactics-retreat');
      await click(a, '#tactics-confirm');
      await a.waitForSelector('#hub-map');
      assert.deepEqual(await a.evaluate(() => [localStorage.getItem('konoha_web_battle_suspend'), localStorage.getItem('konoha_senki_web_saves_v1')]), [null, old]);
    });

    await check('联机与中断额外页面错误归零', () => { assert.deepEqual(errors, []); });
  } finally {
    await Promise.all(contexts.map(context => context.close()));
    await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  }
}
