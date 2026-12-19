import test from 'node:test';
import assert from 'node:assert/strict';
import { createReadStream, statSync } from 'node:fs';
import { installedBrowser, loadPlaywright, openServer } from './browser-runtime.mjs';

async function onPhone(exercise) {
  const { chromium } = loadPlaywright();
  const { server, url } = await openServer();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: installedBrowser(chromium),
      args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.goto(url + '/?debug=1');
    await page.locator('#title-cover').tap();
    await page.evaluate(async () => {
      const { audio } = await import('/src/core/audio.js');
      const { OST_TRACKS } = await import('/src/data/soundtrackManifest.js');
      window.music = audio;
      window.song = id => OST_TRACKS[id].file;
      window.audible = media => !!media && !media.paused && !media.ended &&
        media.readyState >= 2 && media.volume > 0 && !media.muted;
    });
    await page.waitForFunction(() => audible(music.bgm) && music.bgm.currentTime > 0);
    await exercise(page, server);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function hold(page, pattern) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const started = page.waitForRequest(pattern);
  await page.route(pattern, async route => {
    await gate;
    await route.continue();
  });
  return { release, started };
}

const waitForSong = (page, id) => page.waitForFunction(id => music.currentBgmName === song(id) &&
  audible(music.bgm) && music.bgm.currentTime > .05 && !music.previousBgm && !audible(music.sceneCue), id);

test('慢速切曲、跳过与迟到的战斗曲不会打断地图，已缓冲曲目续播', async () => {
  await onPhone(async page => {
    const field = await hold(page, '**/ost/010-*.mp3');
    const scene = await hold(page, '**/ost/015-*.mp3');
    await page.evaluate(() => {
      window.title = music.bgm;
      window.bookmark = title.currentTime;
      music.playBgm(song(10));
      music.prepareSceneCue(song(15));
    });
    await Promise.all([field.started, scene.started]);
    await page.evaluate(async () => {
      window.slow = music.playSceneCue(song(15), { loop: true, maxWait: 150 });
      await slow.finished;
    });
    assert(await page.evaluate(() => !slow.started && audible(title) && title.currentTime > bookmark &&
      !audible(music.bgm) && !music.activeSceneCue && music.sceneCue.paused));
    scene.release();
    await page.waitForFunction(() => music.sceneCue.readyState >= 3);
    assert(await page.evaluate(() => music.sceneCue.paused && audible(title)));
    await page.evaluate(() => { window.cut = music.playSceneCue(song(15), { loop: true }); });
    await page.waitForFunction(() => audible(music.sceneCue) && music.sceneCue.currentTime > .18);
    assert(await page.evaluate(() => title.paused && music.bgm.paused));
    await page.evaluate(() => {
      window.position = music.sceneCue.currentTime;
      music.stopSceneCue(cut);
    });
    await page.waitForFunction(() => audible(title) && music.sceneCue.paused);
    field.release();
    await waitForSong(page, 10);
    assert(await page.evaluate(() => title.paused));
    await page.evaluate(() => {
      window.nextCut = music.playSceneCue(song(15), { loop: true });
      music.stopSceneCue(cut);
    });
    await page.waitForFunction(() => audible(music.sceneCue) && nextCut.started);
    assert(await page.evaluate(() => music.sceneCue.currentTime >= position - .05 && music.bgm.paused));
    await page.evaluate(() => music.stopSceneCue(nextCut));
    await waitForSong(page, 10);
    await page.evaluate(() => {
      window.quick = music.playSceneCue(song(15), { loop: true });
      music.stopSceneCue(quick);
    });
    await waitForSong(page, 10);
    assert(await page.evaluate(() => !quick.started && !music.activeSceneCue && music.sceneCue.paused));
  });
});

test('首个请求失败、断网重连与回到前台均可恢复，尊重静音和停止', async () => {
  await onPhone(async page => {
    let requests = 0;
    await page.route('**/ost/006-*.mp3', route => ++requests === 1 ? route.abort('failed') : route.continue());
    await page.evaluate(() => music.playBgm(song(6)));
    await waitForSong(page, 6);
    assert(requests >= 2);
    await page.context().setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await page.evaluate(() => music.playBgm(song(12)));
    await page.waitForFunction(() => !!music.bgm.error);
    assert(await page.evaluate(() => audible(music.previousBgm)));
    await page.context().setOffline(false);
    await waitForSong(page, 12);
    await page.evaluate(() => {
      music.bgm.pause();
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitForSong(page, 12);
    await page.evaluate(() => {
      music.toggleMute();
      music.bgm.pause();
      window.dispatchEvent(new Event('pageshow'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert(await page.evaluate(() => music.bgm.paused && music.muted));
    await page.evaluate(() => music.toggleMute());
    await waitForSong(page, 12);
    await page.evaluate(() => {
      for (const id of [7, 8, 9, 10, 6, 7, 12]) music.playBgm(song(id));
    });
    await waitForSong(page, 12);
    assert(await page.evaluate(() => music.tracks.size <= 4 && [...music.tracks.values()].filter(audible).length === 1));
    await page.evaluate(() => {
      music.stopAll();
      window.dispatchEvent(new Event('online'));
    });
    await page.touchscreen.tap(1, 1);
    assert(await page.evaluate(() => !music.currentBgmName && !music.tracks.size &&
      !music.sceneCue.hasAttribute('src') && !music.bgm.hasAttribute('src')));
  });
});

test('地图曲播到一半断流，续传暂时失败后从原位置恢复', async () => {
  await onPhone(async (page, server) => {
    const path = '/assets/audio/ost/010-standard-battle.mp3';
    const file = new URL('..' + path, import.meta.url);
    const size = statSync(file).size;
    const [serve] = server.listeners('request');
    let initial, requests = 0;
    server.off('request', serve);
    server.on('request', (req, res) => {
      if (req.url !== path) return serve(req, res);
      if (++requests === 1) {
        initial = res;
        res.writeHead(206, { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes',
          'Content-Length': size, 'Content-Range': 'bytes 0-' + (size - 1) + '/' + size });
        // Four seconds of music, then the socket closes before the promised end.
        createReadStream(file, { end: 96000 }).pipe(res, { end: false });
      } else if (requests <= 3) res.writeHead(503).end();
      else serve(req, res);
    });
    await page.evaluate(async () => {
      await window.konohaDebug.jump(45);
      window.restarts = [];
      music.bgm.addEventListener('playing', () => restarts.push(music.bgm.currentTime));
    });
    await page.waitForFunction(() => audible(music.bgm) && music.bgm.currentTime > 1);
    const position = await page.evaluate(() => {
      restarts.length = 0;
      return music.bgm.currentTime;
    });
    initial.destroy();
    await page.waitForFunction(() => audible(music.bgm) && !music.bgm.error &&
      music.bgm.currentTime > 5, null, { timeout: 15000 });
    assert(requests >= 4);
    assert(await page.evaluate(t => restarts.length > 0 && restarts.every(p => p >= t - .08), position));
  });
});

test('四名出场角色与地图同时请求，图片解码失败后重试，开战复用已加载的对象', async () => {
  await onPhone(async page => {
    const sprites = ['haku-naruto-field', 'actor-2', 'actor-3', 'actor-7'].map(name => './assets/art/' + name + '.png');
    const map = await hold(page, '**/originalMaps/45.json');
    let attempts = 0;
    await page.route('**/art/actor-7.png', route => ++attempts === 1 ?
      route.fulfill({ contentType: 'image/png', body: 'undecodable' }) : route.continue());
    const opening = page.evaluate(() => window.konohaDebug.jump(45, 'briefing'));
    await map.started;
    await page.waitForFunction(paths => paths.every(path =>
      performance.getEntriesByName(new URL(path, location.href).href).length), sprites);
    map.release();
    await opening;
    await page.locator('#briefing-root').waitFor();
    await page.evaluate(async paths => {
      const { loadBattleImage } = await import('/src/core/imageCache.js');
      window.roster = paths.map(path => loadBattleImage(path));
    }, sprites);
    await page.waitForFunction(() => roster.every(img => img.naturalWidth && img.complete));
    assert.equal(attempts, 2);
    await page.evaluate(() => {
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      window.firstDraw = new Set();
      CanvasRenderingContext2D.prototype.drawImage = function(img, ...args) {
        if (this.canvas.id === 'game-canvas' && roster.includes(img)) firstDraw.add(img);
        return draw.call(this, img, ...args);
      };
      return window.konohaDebug.jump(45);
    });
    await page.waitForFunction(() => firstDraw.size === 4);
    assert.equal(attempts, 2);
  });
});

test('剧情预读下一句表情，迟到的上一句头像不会覆盖当前说话人', async () => {
  await onPhone(async page => {
    const first = await hold(page, '**/models/asuma-face.png');
    await page.evaluate(async () => {
      const { renderStoryScreen } = await import('/src/screens/storyScreen.js');
      const { STORY_EXPRESSIONS, SPEAKER_PORTRAITS } = await import('/src/data/uiAssetManifest.js');
      window.nextFace = STORY_EXPRESSIONS['小樱']['笑'];
      window.endStory = renderStoryScreen({
        uiLayer: document.querySelector('#ui-layer'), canvas: document.querySelector('#game-canvas'),
        lines: [{ speaker: '猿飞阿斯玛', text: '第一句' }, { speaker: '小樱（队友）', expression: '笑', text: '下一句' },
          { speaker: '阿斯玛', text: '返回' }],
        getSpeed: () => 4, setSpeed: () => {}, onFinish: () => {}, bgm: null,
      });
      window.firstFace = SPEAKER_PORTRAITS['阿斯玛'];
    });
    await first.started;
    await page.waitForFunction(() => document.querySelector('#story-text').textContent === '第一句' &&
      performance.getEntriesByName(new URL(nextFace, location.href).href).length > 0);
    assert.equal(await page.locator('.story-portrait').count(), 0);
    await page.locator('#story-box').tap();
    assert(await page.evaluate(() => document.querySelector('.story-portrait')?.getAttribute('src') === nextFace));
    first.release();
    await page.waitForFunction(() => document.querySelector('#story-text').textContent === '下一句' &&
      performance.getEntriesByName(new URL(firstFace, location.href).href).length > 0);
    assert.equal(await page.locator('.story-portrait').count(), 1);
    assert(await page.evaluate(() => document.querySelector('.story-portrait').getAttribute('src') === nextFace));
    await page.locator('#story-box').tap();
    assert(await page.evaluate(() => document.querySelector('.story-portrait')?.getAttribute('src') === firstFace));
    await page.evaluate(() => endStory());
    assert.equal(await page.locator('.story-portrait').count(), 0);
  });
});
