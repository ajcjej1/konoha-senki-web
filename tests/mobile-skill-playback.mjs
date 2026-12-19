import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { installedBrowser, loadPlaywright, openServer } from './browser-runtime.mjs';

const { chromium } = loadPlaywright();
const { server, url } = await openServer();
let browser;
try {
  browser = await chromium.launch({ executablePath: installedBrowser(chromium), args: ['--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  const stageWarnings = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning' && message.text().startsWith('战斗演出已结束')) stageWarnings.push(message.text());
  });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
  await page.route('**/tests/visual-battle-fixtures.mjs', route => route.fulfill({
    path: fileURLToPath(new URL('./visual-battle-fixtures.mjs', import.meta.url)), contentType: 'text/javascript',
  }));
  let releaseImage;
  const gate = new Promise(resolve => { releaseImage = resolve; });
  let held = false;
  await page.route('**/actions-one-tail.png*', async route => {
    held = true;
    await gate;
    await route.continue().catch(() => {});
  });
  try {
    await page.goto(url + '/?trial=77&debug=1');
    await page.locator('#briefing-root').waitFor();
    await page.evaluate(async () => { window.gallery = await import('/tests/visual-battle-fixtures.mjs'); });
    const skill = 'vermilion_rasengan';
    const vitals = () => page.evaluate(() => {
      const [naruto, sasuke] = window.gallery.galleryInspect().units;
      return { chakra: naruto.chakra, hp: sasuke.hp };
    });
    async function cast() {
      const { target } = await page.evaluate(skill => window.gallery.mountGalleryBattle({
        stageId: 77, actors: [1, 2], caster: 1, forms: ['one-tail', 'curse-two'], menu: true, skill,
      }), skill);
      const before = await vitals();
      await page.evaluate(({ skill, target }) => window.gallery.castGallerySkill(skill, target), { skill, target });
      return before;
    }
    // Sasuke can cross the valley's dialogue threshold on this hit.
    const returnToField = () => page.waitForFunction(() => {
      document.querySelector('.round-story #story-skip')?.click();
      return Boolean(document.querySelector('#face-confirm'));
    }, null, {timeout: 5000});
    const before = await cast();
    const stage = page.locator('.skill-stage');
    await stage.waitFor({ timeout: 2500 });
    await page.locator('.skill-stage[data-phase="cast"]').waitFor();
    await page.locator('.skill-stage[data-impact]').waitFor();
    await returnToField();
    assert(held, 'the cold action image request must still be pending');
    const full = await vitals();
    assert(full.hp < before.hp && full.chakra < before.chakra);
    assert.equal(await stage.count(), 0);

    assert.deepEqual(await cast(), before);
    await page.locator('.skill-stage[data-phase="eye"]').waitFor();
    await stage.tap({ position: { x: 40, y: 40 } });
    const skip = page.getByRole('button', { name: '跳过演出' });
    await skip.tap();
    await returnToField();
    assert.deepEqual(await vitals(), full, 'skips must charge and damage exactly as full playback');
    await page.locator('#face-confirm').tap();
    await page.waitForFunction(() => window.gallery.galleryInspect().phase === 'enemy');
    console.log('PASS 390×844 touch · full and skipped cast while image held · HP ' +
      before.hp + ' → ' + full.hp + ' · chakra ' + before.chakra + ' → ' + full.chakra + ' · next turn accessible');

    // Throw on an asynchronous paint after a successful first frame.
    // A callback that throws outside its owning promise used to trap the turn here.
    assert.deepEqual(stageWarnings, []);
    assert.deepEqual(await cast(), before);
    await page.locator('.skill-stage[data-phase="eye"]').waitFor();
    await page.locator('#cutscene-canvas').evaluate(canvas => {
      canvas.getContext('2d').fillRect = () => { throw new Error('interrupted canvas paint'); };
    });
    await returnToField();
    assert.deepEqual(await vitals(), full);
    assert.equal(stageWarnings.length, 1);
    assert.match(stageWarnings[0], /interrupted canvas paint/);
    console.log('PASS interrupted canvas paint · overlay released · one damage and chakra settlement');
    assert.deepEqual(errors, []);
  } finally {
    releaseImage();
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
