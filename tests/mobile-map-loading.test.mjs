import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { withRound4Page } from './browser-runtime.mjs';

const mapDirectory = new URL('../src/data/originalMaps/', import.meta.url);
const archive = new URL('../data/original-maps-actors.json', import.meta.url);

test('原版地图分片逐项保留档案中的地形、演习部署及所有变体', () => {
  const { maps } = JSON.parse(readFileSync(archive, 'utf8'));
  assert.deepEqual(readdirSync(mapDirectory).sort(), maps.map(map => map.mapId + '.json').sort());
  for (const map of maps) {
    assert.deepEqual(JSON.parse(readFileSync(new URL(map.mapId + '.json', mapDirectory), 'utf8')), map);
  }
});

test('移动端按需读取单张地图、并发合并、慢载反馈、失败重试与离场清理', async () => {
  await withRound4Page({width:390, height:844}, async (page, url) => {
    const requests = [];
    page.on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto(url + '/?debug=1');
    await page.waitForFunction(() => !!window.konohaDebug);
    await page.waitForLoadState('networkidle');
    requests.length = 0;
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    await page.route('**/originalMaps/40.json', async route => {
      await paused;
      await route.fulfill({ contentType: 'application/json', body: '{' });
    }, { times: 1 });
    const enter = (id, destination) => page.evaluate(([id, destination]) => window.konohaDebug.jump(id, destination), [id, destination]);
    const first = enter(40, 'briefing');
    await page.locator('.map-load-status').waitFor();
    assert.equal(await page.locator('.map-load-status').textContent(), '正在载入地图…');
    const second = enter(40, 'battle');
    await page.locator('.map-load-status').waitFor();
    release();
    await Promise.all([first, second]);
    await page.getByRole('button', {name:'重新载入'}).click();
    await page.waitForFunction(() => window.konohaDebug.inspect().battle?.stageId === 40);
    await enter(40, 'battle');
    assert.equal(requests.filter(path => path.endsWith('/originalMaps/40.json')).length, 2);
    assert.equal(await page.locator('.map-load-status').count(), 0);
    assert(!requests.some(path => path.endsWith('original-maps-actors.json')));
    assert(!requests.some(path => path.includes('/cutins/')));

    let finish;
    const older = new Promise(resolve => { finish = resolve; });
    await page.route('**/originalMaps/41.json', async route => { await older; await route.continue(); });
    const stale = enter(41, 'briefing');
    await page.locator('.map-load-status').waitFor();
    await enter(40, 'battle');
    assert.equal(await page.locator('.map-load-status').count(), 0);
    finish();
    await stale;
    assert.equal(await page.evaluate(() => window.konohaDebug.inspect().battle?.stageId), 40);
  });
});

test('地图服务器无响应时 15 秒后可重新载入，离开的关卡超时也不会弹出旧提示', async () => {
  await withRound4Page({width:390, height:844}, async (page, url) => {
    await page.goto(url + '/?debug=1');
    await page.waitForFunction(() => !!window.konohaDebug);
    await page.clock.install();
    const open = id => page.evaluate(id => window.konohaDebug.jump(id), id);
    const stallFirstRequest = async id => {
      const pattern = '**/originalMaps/' + id + '.json';
      await page.route(pattern, () => {}, { times: 1 });
      const started = page.waitForRequest(pattern);
      const navigation = open(id);
      await started;
      return { navigation };
    };

    const first = await stallFirstRequest(40);
    await page.clock.fastForward(14_000);
    assert.equal(await page.locator('.map-load-status').textContent(), '正在载入地图…');
    await page.clock.fastForward(1_001);
    await first.navigation;
    await page.getByRole('button', {name:'重新载入'}).click();
    await page.waitForFunction(() => window.konohaDebug.inspect().battle?.stageId === 40);
    const stale = await stallFirstRequest(41);
    await page.clock.fastForward(400);
    await page.locator('.map-load-status').waitFor();
    await open(40);
    await page.clock.fastForward(15_001);
    await stale.navigation;
    assert.equal(await page.locator('.map-load-status').count(), 0);
    assert.equal(await page.evaluate(() => window.konohaDebug.inspect().battle?.stageId), 40);
  });
});

test('据点切图时旧区域的迟到图片不会覆盖当前地图，回访可立即重画', async () => {
  await withRound4Page({width:390, height:844}, async (page, url) => {
    await page.addInitScript(() => {
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      window.drawnRegions = [];
      CanvasRenderingContext2D.prototype.drawImage = function(image, ...geometry) {
        const region = image.src?.match(/world-(konoha|forest|wave)\.png$/)?.[1];
        if (region && this.canvas.id === 'game-canvas') window.drawnRegions.push(region);
        return drawImage.call(this, image, ...geometry);
      };
    });
    const worlds = [];
    page.on('request', request => {
      if (request.url().includes('/worlds/')) worlds.push(request.url());
    });
    await page.goto(url + '/?debug=1');
    await page.locator('#debug-entry').click();
    await page.locator('[data-checkpoint="clear"]').click();
    await page.waitForFunction(() => window.drawnRegions.at(-1) === 'konoha');
    let resume;
    const delayed = new Promise(resolve => { resume = resolve; });
    await page.route('**/world-wave.png', async route => { await delayed; await route.continue(); });
    const waveRequested = page.waitForRequest('**/world-wave.png');
    await page.locator('[data-region="wave"]').click();
    await waveRequested;
    await page.locator('[data-region="forest"]').click();
    await page.waitForFunction(() => window.drawnRegions.at(-1) === 'forest');
    resume();
    await page.evaluate(async () => {
      const {loadBattleImage} = await import('/src/screens/battleAssets.js');
      await loadBattleImage('./assets/art/worlds/world-wave.png').decode();
    });
    assert.equal(await page.evaluate(() => window.drawnRegions.at(-1)), 'forest');
    const atClick = await page.evaluate(() => {
      document.querySelector('[data-region="konoha"]').click();
      return window.drawnRegions.at(-1);
    });
    assert.equal(atClick, 'konoha');
    assert.equal(worlds.filter(path => path.endsWith('world-konoha.png')).length, 1);
  });
});
