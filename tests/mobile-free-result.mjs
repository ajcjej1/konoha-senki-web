import assert from 'node:assert/strict';
import { installedBrowser, loadPlaywright, openServer } from './browser-runtime.mjs';

const { chromium } = loadPlaywright();
const { server, url } = await openServer();
let browser;
try {
  browser = await chromium.launch({ executablePath: installedBrowser(chromium),
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  for (const test of ['tap', 'stall', 'ended']) {
    const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
    let release, held = false;
    const gate = new Promise(resolve => { release = resolve; });
    if (test !== 'ended') await page.route('**/051-victory.mp3', async route => {
      held = true;
      await gate;
      await route.continue().catch(() => {});
    });
    try {
      await page.goto(url + '/?debug=1');
      await page.waitForFunction(() => window.konohaDebug);
      await page.keyboard.press('F9');
      await page.locator('#debug-free').tap();
      await page.getByRole('button', { name: '出战', exact: true }).tap();
      await page.waitForFunction(() => window.konohaDebug.inspect().battle?.mode === 'browse'
        && !document.querySelector('#battle-announcement') && document.querySelector('#modal-layer').hidden);
      await page.evaluate(async () => {
        const { audio } = await import('/src/core/audio.js');
        window.endedCount = 0;
        audio.sceneCue.addEventListener('ended', () => window.endedCount++);
      });
      // This shortcut calls the real free battle's finishVictory/finishResult.
      await page.keyboard.press('F9');
      await page.locator('[data-battle-action="victory"]').tap();
      const back = page.locator('#res-free-back');
      await back.waitFor({timeout:3500}).catch(async err => {
        console.log(held, await page.evaluate(() => [document.querySelector('#ui-layer').innerText, document.querySelector('#modal-layer').innerText,
          document.querySelector('#debug-status')?.innerText, window.konohaDebug.inspect().battle?.mode]));
        throw err;
      });
      const start = Date.now();
      if (test !== 'ended') {
        assert(held);
        assert(await page.evaluate(async () => {
          const { audio } = await import('/src/core/audio.js');
          return !audio.bgm.paused && !audio.bgm.muted && audio.bgm.currentTime > 0 && audio.sceneCue.muted;
        }), '胜利曲网络阻塞时应继续播放地图曲');
      }
      if (test === 'tap') await back.tap();
      await page.locator('#hub-map').waitFor({ timeout: 7500 });
      const elapsed = Date.now() - start;
      assert.equal(await page.evaluate(() => window.endedCount), Number(test === 'ended'));
      if (test === 'stall') assert(elapsed >= 4600);
      if (test === 'tap') {
        await page.getByRole('button', { name: '返回标题', exact: true }).tap();
        await page.locator('#hub-title-confirm').tap();
        release();
        // An old audio callback or stall timer must not reopen the hub.
        await page.waitForTimeout(5200);
        assert(await page.locator('#title-cover').isVisible());
      }
      assert.deepEqual(errors, []);
      console.log('PASS free victory · ' + test + ' · hub after ' + elapsed + ' ms');
    } finally {
      release();
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
