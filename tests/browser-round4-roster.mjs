import assert from 'node:assert/strict';
import { customFreeBattle } from '../src/data/customPlay.js';
import { ACTORS } from '../src/data/actors.js';
import { COMBAT_SHEETS } from '../src/data/battleAssetManifest.js';
import { MODEL_SHEETS } from '../src/data/directionalModels.js';
import { withRound4Page } from './browser-runtime.mjs';

const roster = customFreeBattle.roster;
const guests = [70,71,72,73,74,75,76,77,78,79,88,89,90,91,92,93];

async function openPicker(page, hotseat) {
  if (hotseat) {
    await page.locator('[data-action="pvp"]').click();
    await page.locator('[data-mp-tab="local"]').click();
    await page.locator('#mp-local').click();
  } else await page.locator('[data-action="free"]').click();
  await page.waitForSelector('.match-start');
}

async function freeSetup(page, url, hotseat) {
  await page.goto(url + '/?debug=1');
  for (const id of ['title-cover','title-free','title-free-confirm']) await page.locator('#' + id).click();
  await openPicker(page, hotseat);
  const teams = [1,2].map(n => page.locator(`.match-team[data-team="${n}"] .match-fighter`).first());
  for (let i = 0; i < roster.length; i++) {
    const indices = [i, roster.length - 1 - i];
    await Promise.all(teams.map((row, side) => row.locator('select').selectOption(String(indices[side]))));
    for (const [side, row] of teams.entries()) {
      const id = roster[indices[side]].actorId;
      const src = COMBAT_SHEETS[id]?.src ?? MODEL_SHEETS[id] ?? ACTORS[id].sprite;
      const actual = await row.locator('.match-fighter-model').evaluate(async model => {
        const style = getComputedStyle(model);
        const url = new URL(style.backgroundImage.slice(5,-2));
        const path = url.pathname + url.search;
        const image = new Image();
        image.src = path;
        await image.decode();
        const count = parseFloat(style.backgroundSize) / 100;
        const column = Math.round(parseFloat(style.backgroundPositionX) * (count - 1) / 100);
        const w = image.naturalWidth / count, h = image.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, column*w, 0, w, h, 0, 0, w, h);
        const ink = ctx.getImageData(0,0,w,h).data.some((v,k) => k%4 === 3 && v > 0);
        const rect = model.getBoundingClientRect();
        return { path, column, ink, flipped:style.transform !== 'none', ratio:rect.width / rect.height, nativeRatio:w/h };
      });
      assert.equal(actual.path, src.slice(1), id + ' 缩略图');
      assert.equal(actual.column, COMBAT_SHEETS[id] ? 0 : MODEL_SHEETS[id] ? 2 : 6);
      assert.equal(actual.flipped, Boolean(COMBAT_SHEETS[id]?.facesLeft) !== Boolean(side));
      assert(actual.ink && Math.abs(actual.ratio - actual.nativeRatio) < .02, id + ' 帧像素和原始宽高比');
    }
  }
  await page.locator('.match-start').click();
  await page.waitForFunction(() => window.konohaDebug?.inspect().battle?.free);
  const battle = await page.evaluate(() => window.konohaDebug.inspect().battle);
  assert.equal(battle.hotseatPvp, hotseat);
  assert.equal(battle.units.find(u => u.side === 'player').actorId, roster.at(-1).actorId);
  assert.equal(battle.units.find(u => u.side === 'enemy').actorId, roster[0].actorId);
  if (page.viewportSize().width === 1024) await checkEveryDeployment(page, hotseat);
}

async function checkEveryDeployment(page, hotseat) {
  // Fill all three slots per side to check every selected ID in live battle deployment.
  const slots = customFreeBattle.maps[0].playerSpawns.length;
  for (let start = 0; start < roster.length; start += slots) {
    await page.keyboard.press('F9');
    await page.locator('#debug-hub').click();
    await openPicker(page, hotseat);
    const expected = [[],[]];
    for (const side of [0,1]) {
      const pickers = page.locator(`.match-team[data-team="${side+1}"] select`);
      for (let slot = 0; slot < slots; slot++) {
        const index = (start + slot) % roster.length;
        const selected = side ? roster.length - 1 - index : index;
        await pickers.nth(slot).selectOption(String(selected));
        expected[side].push(roster[selected].actorId);
      }
    }
    await page.locator('.match-start').click();
    await page.waitForFunction(() => window.konohaDebug.inspect().battle?.free);
    const deployed = await page.evaluate(() => {
      const {units} = window.konohaDebug.inspect().battle;
      return ['player','enemy'].map(side => units.filter(u => u.side === side && !u.isClone).map(u => u.actorId));
    });
    assert.deepEqual(deployed, expected);
  }
}

async function encyclopedia(page, url) {
  await page.goto(url + '/?debug=1');
  await page.locator('#title-cover').click();
  await page.locator('#title-dex').click();
  const list = page.locator('#dex-list');
  for (const id of guests) {
    const button = list.locator(`[data-id="${id}"]`);
    await button.scrollIntoViewIfNeeded();
    const before = await list.evaluate(el => el.scrollTop);
    await button.click();
    assert.equal(await list.evaluate(el => el.scrollTop), before);
    const text = await page.locator('.dex-profile').innerText();
    assert(text.includes(ACTORS[id].title) && text.includes(ACTORS[id].bio));
    assert.equal(await page.locator(':focus').getAttribute('data-id'), String(id));
    const art = page.locator('.dex-profile .profile-art--signature');
    await art.locator('img').evaluate(img => img.decode());
    const bounds = await art.boundingBox();
    assert(bounds?.height > 12 && bounds.width > 12, id + ' 的详情立绘可见');
    const bio = await page.locator('.dex-profile-data > :nth-child(2)').boundingBox();
    assert(bounds.x >= bio.x + bio.width - 1 || bounds.y + bounds.height <= bio.y + 1,
      id + ' 的立绘不应遮挡人物介绍');
  }
  await page.keyboard.press('ArrowUp');
  assert.equal(await list.locator('[aria-current="true"]').getAttribute('data-id'), '92');
  assert(await list.evaluate(el => el.scrollTop) > 0);
  await list.locator('[data-id="8"]').click();
  assert.match(await page.locator('.dex-profile').innerText(), /双头狼.*牙狼牙/);
}

async function previews(page, url) {
  await page.goto(url + '/?debug=1');
  await page.keyboard.press('F9');
  for (const [id, actor, form, model] of [
    ['fire_dragon_flame',88,'base','hiruzen'], ['tree_bind',93,'base','kurenai'],
    ['insect_sphere',9,'base','shino'], ['two_headed_wolf',8,'double-wolf','akamaru'],
    ['wolf_fang',8,'double-wolf','double-wolf'], ['sound_seal_two',79,'curse-79','kimimaro-curse'],
    ['bracken',79,'curse-79','kimimaro-curse'],
  ]) {
    await page.locator('#debug-caster').selectOption('1');
    await page.locator('#debug-action').selectOption('skill:'+id);
    assert.equal(await page.locator('#debug-caster').inputValue(), String(actor), id);
    await page.evaluate(() => {
      window.previewPaints = [];
      if (window.trackingPreviewPaints) return;
      window.trackingPreviewPaints = true;
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(img, ...args) {
        if (img.src && !window.previewPaints.includes(img.src)) window.previewPaints.push(img.src);
        return draw.call(this, img, ...args);
      };
    });
    await page.locator('#debug-play').click();
    const stage = page.locator('#debug-preview .skill-stage');
    await stage.waitFor();
    await stage.click();
    await page.waitForFunction(({form,model}) =>
      document.querySelector('#debug-preview .skill-stage')?.dataset.casterForm === form &&
      window.previewPaints.some(path => path.includes(model)), {form,model}, {timeout:10000});
    await page.keyboard.press('Escape');
    await page.keyboard.press('F9');
  }
  await page.locator('#debug-caster').selectOption('93');
  await page.locator('#debug-action').selectOption('skill:combo');
  assert.equal(await page.locator('#debug-caster').inputValue(), '93');
}

for (const viewport of [{width:320,height:568},{width:390,height:844},{width:1024,height:768}]) {
  await withRound4Page(viewport, async (page,url) => {
    await freeSetup(page,url,false);
    await freeSetup(page,url,true);
    await encyclopedia(page,url);
    if (viewport.width === 1024) await previews(page,url);
  });
  console.log('PASS', viewport.width, '自由及同屏双方各 46 人、实际出战、16 人图鉴与键盘续选', viewport.width === 1024 ? '、7 场 F9' : '');
}
