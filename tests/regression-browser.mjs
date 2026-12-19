import assert from 'node:assert/strict';
import { ACTORS } from '../src/data/actors.js';
import { COMBAT_SHEETS, CUTIN_EYES, POSE_COLUMNS, SKILL_RECORD_MAP, TECHNIQUE_LAYERS } from '../src/data/battleAssetManifest.js';
import { ACTOR_PORTRAITS, MENU_CHARACTER_ART, SPEAKER_PORTRAITS, STORY_PANORAMAS, TITLE_ASSETS, WORLD_MAPS } from '../src/data/uiAssetManifest.js';
import { CAMPAIGN_SEQUENCE, HUB_REGIONS, OPENING_STORY, STAGES, TUTORIAL_INTRO_STORY } from '../src/data/stages.js';
import { OST_TRACKS, SCENE_TRACKS } from '../src/data/soundtrackManifest.js';
import { customExam, customFreeBattle, customStories } from '../src/data/customPlay.js';
import { ATTRIBUTE_TRAINING } from '../src/core/growth.js';
import { TOOLS } from '../src/data/tools.js';
import { BATTLE_ARENAS } from '../src/screens/battleAssets.js';
import { battleAssetPaths, uiAssetPaths } from './regression-data.mjs';
import { runBattleRuleScenarios } from './regression-battle-rules.mjs';
import { runAudioScenarios } from './regression-audio.mjs';
import { runEnemyAiScenarios } from './regression-enemy-ai.mjs';
import { checkSignatureArtwork } from './regression-signatures.mjs';
import { runFinaleScenarios } from './regression-finale.mjs';

const saveKey = 'konoha_senki_web_saves_v1';
const oldParty = [['shuriken', 'pill'], ['eight_shuriken', 'dart'], ['pill']].map((equippedTools, i) => ({
  actorId: i + 1, level: 1, exp: 0, trainingPoints: 1, equippedTools, inSquad: true,
}));
const initialSaves = JSON.stringify(Array.from({ length: 12 }, (_, i) => ({
  slot: i + 1, sceneType: 'hub', stageId: null, chapterTitle: 'QA slot ' + (i + 1),
  playTimeSec: i, savedAt: '2026-11-26 00:00', state: {
    currentRegion: 'konoha', storyCleared: false, playTimeSec: i, clearedStages: [],
    inventory: { shuriken: 2, dart: 2, eight_shuriken: 1, pill: 2, alu_can: 1, steel_stone: 1 },
    party: i === 10 ? oldParty.map(member => member.actorId === 1
      ? { ...member, level: 2, learnedSkills: ['harem_jutsu'] } : member) : oldParty,
  },
})));

export async function runScenarios(page, url, check) {
  await page.clock.install();
  await page.addInitScript(({ key, values }) => {
    if (new URLSearchParams(location.search).get('debug') === '1') localStorage.setItem(key, values);
  }, { key: saveKey, values: initialSaves });

  const show = selector => page.locator(selector).waitFor({ state: 'visible' });
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).innerText();
  const select = (selector, value) => page.locator(selector).selectOption(String(value));
  const key = code => page.keyboard.press(code);
  const snapshot = () => page.evaluate(() => window.konohaDebug.inspect());
  const battle = async () => (await snapshot()).battle;
  const state = async () => (await snapshot()).state;
  const waitSound = (file, channel = 'bgm', loop = channel === 'bgm') => page.waitForFunction(async ({ file, channel, loop }) => {
    const { audio } = await import('/src/core/audio.js');
    const media = audio[channel];
    return media.getAttribute('src') === './assets/audio/' + file && !media.paused && media.currentTime > 0 && media.loop === loop;
  }, { file, channel, loop });

  async function paintedElement(selector, source) {
    const element = page.locator(selector);
    await element.waitFor({ state: 'visible' });
    if (source) {
      assert.equal(await element.getAttribute('src'), source);
      await element.evaluate(image => image.decode());
    }
    const clip = await element.boundingBox();
    assert(clip?.width > 0 && clip.height > 0, selector);
    const painted = await page.screenshot({ clip });
    await element.evaluate(node => { node.style.visibility = 'hidden'; });
    try {
      assert(!painted.equals(await page.screenshot({ clip })), selector + ' 未改变屏幕像素');
    } finally {
      await element.evaluate(node => { node.style.visibility = ''; });
    }
  }

  async function paintedBanner(kind) {
    await page.waitForFunction(kind => {
      const canvas = document.querySelector(`[data-banner="${kind}"] canvas:not([hidden])`);
      if (!canvas || Number(canvas.parentElement.style.opacity) < .2) return false;
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      return pixels.filter((value, index) => index % 4 === 3 && value > 0).length > 100;
    }, kind);
  }

  async function withArtwork(expected, run) {
    await page.evaluate(expected => {
      const { drawImage } = CanvasRenderingContext2D.prototype;
      window.battleArtwork = new Set();
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        const paint = () => drawImage.call(this, image, ...args);
        const phase = this.canvas.id === 'game-canvas' ? 'field' : this.canvas.closest('#modal-layer .skill-stage')?.dataset.phase;
        const key = phase + ':' + image.src?.split('?')[0].split('/').at(-1);
        if (!expected.includes(key) || window.battleArtwork.has(key)) return paint();
        if (window.canvasChanges(this, paint)) window.battleArtwork.add(key);
      };
      window.stopBattleArtwork = () => {
        CanvasRenderingContext2D.prototype.drawImage = drawImage;
        delete window.battleArtwork;
        delete window.stopBattleArtwork;
      };
    }, expected);
    try {
      return await run(() => page.waitForFunction(expected => expected.every(key => window.battleArtwork.has(key)), expected));
    } finally {
      await page.evaluate(() => window.stopBattleArtwork());
    }
  }

  async function openPanel() {
    if (!(await page.locator('#debug-panel').isVisible())) await click('#debug-entry');
    await show('#debug-panel');
  }
  async function debugClick(selector) {
    await openPanel();
    await click(selector);
  }
  async function jump(id) {
    await page.evaluate(id => window.konohaDebug.jump(id), id);
  }
  async function waitMode(mode) {
    await page.waitForFunction(mode => window.konohaDebug.inspect().battle?.mode === mode, mode);
  }
  async function clickCell(x, y) {
    const { camera } = await battle();
    const rect = await page.locator('#game-canvas').boundingBox();
    const px = rect.x + (((x + .5) * camera.tileWidth - camera.x) / camera.width) * rect.width;
    const py = rect.y + (((y + .5) * camera.tileHeight - camera.y) / camera.height) * rect.height;
    assert(px > rect.x && px < rect.x + rect.width && py > rect.y && py < rect.y + rect.height,
      '格子未进入可视范围：' + x + ',' + y);
    await page.mouse.click(px, py);
  }
  async function clickTarget(exclude) {
    const { cells, chests, units } = await battle();
    for (const { x, y } of cells) {
      if (chests.some(chest => chest.x === x && chest.y === y) || (exclude && x === exclude.x && y === exclude.y)) continue;
      if (units.some(unit => unit.hp > 0 && unit.x === x && unit.y === y)) continue;
      await clickCell(x, y);
      return { x, y };
    }
    throw new Error('目标范围内没有非宝箱空格');
  }

  async function observePhases(rootId) {
    await page.evaluate(rootId => {
      window.skillPhaseObserver?.disconnect();
      const root = document.querySelector(rootId);
      const phases = window.skillPhases = [];
      window.skillPhaseObserver = new MutationObserver(() => {
        const stage = root.querySelector('.skill-stage');
        if (stage?.dataset.phase && phases.at(-1) !== stage.dataset.phase) phases.push(stage.dataset.phase);
      });
      window.skillPhaseObserver.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase'] });
    }, rootId);
  }
  const phases = () => page.evaluate(() => window.skillPhases);

  const loaded = await check('正常入口隐藏 / F9 与 DEBUG 按钮', async () => {
    await page.goto(url, { waitUntil: 'commit', timeout: 10000 });
    await page.locator('#title-cover').waitFor({ state: 'visible', timeout: 10000 });
    assert.equal(await page.locator('#debug-entry, #debug-panel').count(), 0);
    const cover = await page.locator('#title-cover').getAttribute('aria-label');
    await key('F9');
    await show('#debug-panel');
    assert.equal(await page.locator('#debug-entry').count(), 0);
    assert.equal(await page.evaluate(() => typeof window.konohaDebug), 'undefined');
    await key('F9');
    await page.locator('#debug-panel').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#title-cover').getAttribute('aria-label'), cover);

    await page.goto(url + '/?debug=1', { waitUntil: 'commit', timeout: 10000 });
    await page.locator('#debug-entry').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForFunction(() => Boolean(window.konohaDebug));
    await openPanel();
    assert.equal(await page.locator('#debug-stage option').count(), Object.keys(STAGES).length);
    assert.equal(await page.locator('#debug-caster option').count(), Object.keys(ACTORS).length);
    assert.equal(await page.locator('#debug-target option').count(), Object.keys(ACTORS).length);
    assert.equal(await page.locator('[data-battle-action]:disabled').count(), 4);
    await click('#debug-close');
    await click('.speed-btn[data-speed="4"]');
  });

  if (!loaded) return;

  await check('浏览器读取战斗及 UI 全部图集，无资源 404', async () => {
    const assets = [...new Set([...battleAssetPaths, ...uiAssetPaths])];
    const failures = await page.evaluate(async paths => {
      const images = paths.map(async path => {
        const image = new Image();
        image.src = path;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw new Error(path);
      });
      const results = await Promise.allSettled(images);
      return paths.filter((_, index) => results[index].status === 'rejected');
    }, assets);
    assert.deepEqual(failures, []);
    return assets.length + ' 张图片经本地 HTTP 加载并解码';
  });

  await page.evaluate(() => {
    window.canvasChanges = (ctx, paint) => {
      const { width, height } = ctx.canvas;
      const before = ctx.getImageData(0, 0, width, height).data;
      paint();
      const after = ctx.getImageData(0, 0, width, height).data;
      return before.some((color, index) => color !== after[index]);
    };
  });

  await check('标题封面立绘轮换与 9 秒待机多层奥义实绘', async () => {
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    try {
      const source = file => file.split('/').at(-1);
      const recordIds = [1, 5, 6, 11, 12, 9, 17, 25, 24, 34, 42, 46, 58, 62, 61, 74];
      await page.evaluate(() => {
        document.getElementById('title-cover').click();
        document.getElementById('title-back-cover').click();
        window.dispatchEvent(new PointerEvent('pointermove'));
      });
      assert.equal(await page.locator('#title-cover .title-logo').getAttribute('src'), TITLE_ASSETS.logo);
      assert.equal(await page.locator('#title-cover .title-footer').getAttribute('src'), TITLE_ASSETS.footer);
      assert.deepEqual(await page.locator('.title-character').evaluateAll(images => images.map(img => img.getAttribute('src'))),
        Object.values(MENU_CHARACTER_ART));
      const selectedArt = () => page.locator('.title-character[data-current="true"]').getAttribute('src');
      const artwork = Object.values(MENU_CHARACTER_ART);
      const firstArt = await selectedArt();
      const start = artwork.indexOf(firstArt);
      assert(start >= 0);
      const seenArt = new Set([firstArt]);
      for (let i = 1; i < Object.keys(MENU_CHARACTER_ART).length; i++) {
        await page.clock.runFor(2800);
        seenArt.add(await selectedArt());
        await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointermove')));
      }
      assert.deepEqual([...seenArt], [...artwork.slice(start), ...artwork.slice(0, start)]);

      await page.evaluate(() => {
        const ctx = document.querySelector('#game-canvas').getContext('2d');
        const { drawImage, fillRect } = ctx;
        const traces = window.titleTrace = { records: {}, order: [], legacy: 0, castIntervals: 0, refreshIntervals: 0 };
        const demo = () => document.getElementById('demo-overlay')?.dataset;
        function record(id) {
          if (!traces.records[id]) {
            traces.order.push(Number(id));
            traces.records[id] = {
              started: performance.now(), pixels: [], order: [], counters: {}, scroll: [], fire: {},
              eyeY: null, bgY: null, flash: false,
            };
          }
          return traces.records[id];
        }
        ctx.drawImage = function (image, ...args) {
          const paint = () => drawImage.call(this, image, ...args);
          const data = demo();
          if (!data?.record || !image.src) return paint();
          const name = image.src.split('/').at(-1);
          if (name.endsWith('-cut.png')) traces.legacy++;
          if (!image.src.includes('/cutins/')) return paint();
          const trace = record(data.record);
          if (name.startsWith('bg-')) {
            trace.bgY = args[1];
            if (!trace.scroll.includes(args[0])) trace.scroll.push(args[0]);
          }
          if (name.startsWith('eye-')) trace.eyeY = args[1];
          if (['11', '12'].includes(data.record) && name.startsWith('act-')) trace.fire[name] = args[0];
          const label = data.phase + ':' + name;
          if (trace.pixels.includes(label)) return paint();
          if (data.phase === 'eye' && this.getTransform().e < -300) return paint();
          const title = name.startsWith('title-');
          const pixels = () => this.getImageData(0, title ? 0 : 72, 480, title ? 66 : 152).data;
          const before = pixels();
          paint();
          if (pixels().some((value, index) => value !== before[index])) trace.pixels.push(label);
        };
        ctx.fillRect = function (x, y, w, h) {
          fillRect.call(this, x, y, w, h);
          const data = demo();
          if (!data?.record) return;
          const trace = record(data.record);
          if (x === 0 && y === 0 && w === 240 && h === 160) {
            if (!trace.order.includes(data.phase)) trace.order.push(data.phase);
            trace.counters[data.phase] = (trace.counters[data.phase] ?? 0) + 1;
            if (data.phase === 'cast') {
              const now = performance.now();
              if (trace.lastCast != null && now > trace.lastCast) {
                traces.castIntervals++;
                const interval = now - trace.lastCast;
                if (interval >= 15 && interval <= 17) traces.refreshIntervals++;
              }
              trace.lastCast = now;
            }
          }
          if (data.phase === 'flash' && y === 36 && h === 76 && this.fillStyle === '#ffffff') trace.flash = true;
        };
        window.stopTitleTrace = () => {
          delete ctx.drawImage;
          delete ctx.fillRect;
          delete window.titleTrace;
          delete window.stopTitleTrace;
        };
      });

      await page.clock.runFor(8999);
      assert.equal(await page.locator('#demo-overlay').count(), 0, '9 秒前不应开始演示');
      await page.clock.runFor(1);
      assert.equal(await page.locator('#demo-overlay').count(), 1, '到 9 秒立即进入演示');
      assert.equal(await page.evaluate(async () => (await import('/src/core/audio.js')).audio.currentBgmName), OST_TRACKS[15].file);
      for (const id of recordIds) {
        const elapsed = () => page.evaluate(id => {
          const record = window.titleTrace.records[id];
          return record ? performance.now() - record.started : null;
        }, id);
        let time = await elapsed();
        for (let attempt = 0; time == null && attempt < 100; attempt++) {
          await page.clock.runFor(32);
          time = await elapsed();
        }
        assert(time != null, '应开始播放奥义 ' + id);
        await page.clock.runFor(Math.max(0, 2130 - time));
      }
      const trace = await page.evaluate(() => window.titleTrace);
      assert.equal(trace.legacy, 0);
      assert.deepEqual(trace.order, recordIds);
      assert(trace.castIntervals > 500 && trace.refreshIntervals / trace.castIntervals > .85,
        '待机演出应跟随约 16 ms 的浏览器绘制周期');
      for (const id of recordIds) {
        const art = TECHNIQUE_LAYERS[id];
        const rendered = trace.records[id];
        assert.deepEqual(rendered.order, ['eye', 'flash', 'cast'], String(id));
        assert(rendered.flash && rendered.scroll.length >= 6 && rendered.counters.cast >= 6,
          '白闪及连续卷动：' + id + ' ' + JSON.stringify([rendered.flash, rendered.scroll.length, rendered.counters]));
        assert.equal(rendered.eyeY, 4, '眼部使用最新对齐裁切');
        assert.equal(rendered.bgY, 4, '背景使用最新对齐裁切');
        assert(rendered.pixels.includes('eye:' + source(CUTIN_EYES[art.actorId])));
        for (const path of [art.bg, art.main, art.extra, art.titleArt].filter(Boolean)) {
          assert(rendered.pixels.includes('cast:' + source(path)), id + ' → ' + path);
        }
        if (id === 11 || id === 12) {
          assert(rendered.fire[source(art.main)] <= 0 && rendered.fire[source(art.extra)] >= 78, '火遁主体向右展开');
        }
      }
      await key('Enter');
      await show('#title-cover');
      assert.equal(await page.locator('#title-new').count(), 0, '按键返回只回封面一次');
      assert.equal(await page.evaluate(async () => (await import('/src/core/audio.js')).audio.currentBgmName), SCENE_TRACKS.title);
    } finally {
      await page.clock.resume();
      await page.evaluate(() => window.stopTitleTrace?.());
      await page.locator('#demo-overlay').click({ timeout: 300 }).catch(() => {});
    }
    return '封面 9 张立绘，16 组奥义逐帧绘制眼、白闪、背景、主体、可选叠层与标题';
  });

  await check('标题页、音乐鉴赏、人物图鉴与忍识卡', async () => {
    await waitSound(SCENE_TRACKS.title);
    await click('#title-cover');
    await show('.title-screen--menu .title-logo');
    await waitSound(SCENE_TRACKS.title);
    assert.equal(await page.locator('.title-screen--menu .title-footer').getAttribute('src'), TITLE_ASSETS.footer);
    await click('#title-music');
    assert.equal(await page.locator('[data-track]').count(), 22);
    for (const { id, file, loop, name } of Object.values(OST_TRACKS)) {
      const selector = '[data-song-id="' + id + '"]';
      await click(selector);
      assert.equal(await page.locator(selector).getAttribute('aria-pressed'), 'true');
      assert((await text(selector)).includes(name));
      await waitSound(file, loop ? 'bgm' : 'sceneCue', loop);
      if (id === 52) {
        await page.waitForFunction(() => document.querySelector('#music-stop').disabled);
        assert.equal(await page.locator(selector).getAttribute('aria-pressed'), 'false');
      }
    }
    await click('#music-stop');
    assert.match(await text('#music-status'), /选择曲目/);
    await click('#music-back');
    await waitSound(SCENE_TRACKS.title);
    await click('#title-dex');
    await show('.catalog-active');
    await paintedElement('.dex-profile .profile-portrait', ACTOR_PORTRAITS[1]);
    await paintedElement('.dex-profile .profile-art', MENU_CHARACTER_ART[1]);
    await click('[data-id="7"]');
    await paintedElement('.dex-profile .profile-portrait', ACTOR_PORTRAITS[7]);
    await paintedElement('.dex-profile .profile-art', MENU_CHARACTER_ART[7]);
    await click('#dex-collection');
    await show('.collection-grid');
    assert.match(await text('.catalog-totals'), /12 槽存档汇总/);
    await click('#collection-characters');
    await show('#dex-collection');
    await click('#dex-back');
    await click('#title-load');
    assert.equal(await page.locator('[data-slot]').count(), 12, '可读取全部旧存档槽');
    await click('[data-slot="11"]');
    await show('#hub-map');
    await waitSound(SCENE_TRACKS.hubKonoha);
    const migrated = await state();
    assert(migrated.party[0].learnedSkills.includes('blink'));
    assert(!migrated.party[0].learnedSkills.includes('sexy_jutsu'));
    assert(!migrated.party[0].learnedSkills.includes('harem_jutsu'));
    assert.deepEqual(migrated.party[0].skillRanks, {});
    assert.equal(await page.evaluate(key => localStorage.getItem(key), saveKey), initialSaves);
    return '12 槽原样读取，第 12 槽旧格式可载入';
  });

  await check('卷轴剧情透明头像、缺省隐藏与全景背景实绘', async () => {
    const configured = Object.values(customStories).flatMap(story => Object.values(story).flat()).filter(line => line.panorama);
    const scenes = [
      [TUTORIAL_INTRO_STORY[0], STORY_PANORAMAS.academy_class, SPEAKER_PORTRAITS.伊鲁卡],
      [OPENING_STORY[0], STORY_PANORAMAS.naruto_room, SPEAKER_PORTRAITS.鸣人],
      [configured.find(line => line.panorama === 'hokage_office' && line.speaker === '火影'), STORY_PANORAMAS.hokage_office],
      [configured.find(line => line.panorama === 'ichiraku_ramen'), STORY_PANORAMAS.ichiraku_ramen, SPEAKER_PORTRAITS.鸣人],
      [{ speaker: '森乃伊比喜', scene: '中忍笔试考场', text: '考试开始。' }, STORY_PANORAMAS.chunin_hall, SPEAKER_PORTRAITS.森乃伊比喜],
    ];
    try {
      for (const [line, backdrop, portrait] of scenes) {
        await page.evaluate(async line => {
          window.closeStoryProbe?.();
          const { renderStoryScreen } = await import('/src/screens/storyScreen.js');
          const mount = document.createElement('section');
          mount.id = 'story-probe';
          mount.className = 'round-story';
          mount.style.zIndex = '60';
          const art = document.createElement('canvas');
          art.width = 480;
          art.height = 320;
          const ui = document.createElement('div');
          ui.className = 'ui-layer';
          mount.append(art, ui);
          document.getElementById('stage-viewport').append(mount);
          const ctx = art.getContext('2d');
          const { drawImage } = ctx;
          ctx.drawImage = function (image, ...args) {
            if (window.canvasChanges(this, () => drawImage.call(this, image, ...args))) mount.dataset.background = new URL(image.src).pathname;
          };
          const finish = renderStoryScreen({
            uiLayer: ui, canvas: art, lines: [line], bgm: null,
            getSpeed: () => 4, setSpeed: () => {}, onFinish: () => {},
          });
          window.closeStoryProbe = () => {
            finish();
            mount.remove();
            delete window.closeStoryProbe;
          };
        }, line);
        await page.waitForFunction(src => document.getElementById('story-probe')?.dataset.background === src, backdrop.slice(1));
        if (portrait) await paintedElement('#story-probe .story-portrait', portrait);
        else assert.equal(await page.locator('#story-probe .story-portrait, #story-probe .has-portrait').count(), 0);
      }
    } finally {
      await page.evaluate(() => window.closeStoryProbe?.());
    }
    return '5 张全景写入 Canvas，匹配头像有可见像素，缺少头像时使用全宽对话';
  });

  await check('68 关载入及宽幅、正面精灵实图', async () => {
    const result = await page.evaluate(async () => {
      const debug = window.konohaDebug;
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const canvas = document.querySelector('#game-canvas');
      const ctx = canvas.getContext('2d');
      const expected = {47:[56],12:[37],17:[37],19:[36],22:[35],23:[35],24:[38],28:[39,40]};
      function expectedFrame(unit) {
        const actor=unit.actorId,dir=unit.facing,side=dir%2===1;
        if(actor===35) return {actor,name:'karasu.png',width:88,frames:(side?[2]:dir===0?[1,7]:[0,5]).map(i=>i*88),
          negative:dir===3,anchored:true};
        if(actor===39||actor===40) return {actor,name:'actor-'+actor+'.png',width:actor===39?64:32,frames:[0],negative:dir===1};
        if(side && actor!==56) return {actor,name:'actor-'+actor+'-side.png',width:64,frames:[0,64],negative:dir===1};
        const base=side?6:dir===0?3:0;
        return {actor,name:actor===56?'yoroi-field-sheet.png':'actor-'+actor+'.png',width:32,frames:[base*32,(base+1)*32],negative:side&&dir===3};
      }
      const passed = [];
      const errors = [];
      const drawImage = ctx.drawImage;
      let sprites;
      let samples;
      ctx.drawImage = function (image, ...args) {
        drawImage.call(this, image, ...args);
        if (!sprites.length || !image.src || args.length !== 8) return;
        const name = new URL(image.src).pathname.split('/').at(-1);
        if (!sprites.some(sprite => sprite.name === name)) return;
        const [sx, sy, sw, sh, dx, dy, dw, dh] = args;
        const { a, c, e } = this.getTransform();
        const center = a * (dx + dw / 2) + c * (dy + dh / 2) + e;
        samples.set(name+':'+Math.round(center), { name,sx,sy,sw,sh,dw,dh,flip:a<0,center,anchor:e });
      };
      try {
        for (const id of debug.stages) {
          try {
            sprites = [];
            samples = new Map();
            await debug.jump(id);
            const limit = performance.now() + 4000;
            let field = debug.inspect().battle;
            while (!field?.mapReady && performance.now() < limit) {
              await frame();
              field = debug.inspect().battle;
            }
            if (field?.stageId !== id || !field.mapReady || !field.units.some(unit => unit.side === 'player')) {
              throw new Error('地图或出生单位未就绪');
            }
            sprites=(expected[id]??[]).map(actor=>expectedFrame(field.units.find(u=>u.actorId===actor)));
            while (sprites.some(spec=>![...samples.values()].some(s=>s.name===spec.name)) && performance.now()<limit) await frame();
            for (let i = 0; i < 2; i++) {
              await frame();
              const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
              const colors = new Set();
              for (let n = 0; n < pixels.length; n += 356) {
                if (pixels[n + 3] > 0) colors.add(pixels[n] * 65536 + pixels[n + 1] * 256 + pixels[n + 2]);
                if (colors.size >= 12) break;
              }
              if (colors.size < 12) throw new Error('战场画布像素不足，帧 #' + (i + 1));
            }
            for (const spec of sprites) {
              const sample = [...samples.values()].find(s=>s.name===spec.name && s.flip===spec.negative && spec.frames.includes(s.sx));
              const width = spec.width;
              const xFrames = spec.frames ?? (spec.walkSheet ? [0, 64] : [0]);
              const matchingUnits = field.units.filter(unit => unit.actorId === spec.actor);
              if (!sample || !xFrames.includes(sample.sx) || sample.sy !== 0 || sample.sw !== width ||
                  sample.sh !== 64 || sample.dw !== width || sample.dh !== 64 ||
                  (spec.negative != null && sample.flip !== spec.negative)) throw new Error('截帧或朝向错误：' + spec.name);
              const { camera } = field;
              const tileCenter = unit => ((unit.x + .5) * camera.tileWidth - camera.x) * canvas.width / camera.width;
              if (!matchingUnits.some(unit => Math.abs((spec.anchored?sample.anchor:sample.center) - tileCenter(unit)) < .01)) {
                throw new Error('格心对齐错误：' + spec.name);
              }
            }
            passed.push(id);
          } catch (error) { errors.push('#' + id + ' ' + error.message); }
        }
      } finally {
        delete ctx.drawImage;
      }
      return { passed, errors };
    });
    assert.deepEqual(result.errors, []);
    assert.deepEqual([...result.passed].sort((a, b) => a - b), Object.keys(STAGES).map(Number));
    return '68/68 关，136 帧，验证野熊、猛虎、蜈蚣、傀儡和巨蛇的画布截帧';
  });

  await check('第 40 关开战横幅、移动、X 悔步与瞬身术', async () => {
    await openPanel();
    await select('#debug-stage', 40);
    await click('#debug-briefing');
    assert.match(await text('#briefing-root'), /得到宝箱/);
    await waitSound(SCENE_TRACKS.briefing);
    await openPanel();
    await click('#debug-battle');
    await show('.battle-open');
    assert.match((await text('.battle-open')).replace(/\s/g, ''), /开始/);
    await paintedBanner('start');
    await waitMode('browse');
    const start = (await battle()).units[0];
    await clickCell(start.x, start.y);
    await click('#act-move');
    const destination = await clickTarget();
    await waitMode('menu');
    const moved = (await battle()).units[0];
    assert.deepEqual([moved.x, moved.y], [destination.x, destination.y]);
    await key('x');
    const undone = (await battle()).units[0];
    assert.deepEqual([undone.x, undone.y, undone.facing], [start.x, start.y, start.facing]);
    assert.equal(await page.locator('#act-move').isEnabled(), true);

    await click('#act-skills');
    await click('[data-use-skill="blink"]');
    await observePhases('#modal-layer');
    const blinkTo = await clickTarget();
    await show('#face-confirm');
    const ended = (await battle()).units[0];
    assert.deepEqual([ended.x, ended.y, ended.chakra], [blinkTo.x, blinkTo.y, start.chakra - 2]);
    assert.deepEqual(await phases(), ['iris-in', 'open', 'resolve', 'iris-out']);
    assert(!(await state()).clearedStages.includes(40));
  });

  await check('第 40 关影分身、正常结束行动与伊鲁卡第 2 回合事件', async () => {
    // Blink commits the solo character’s action. Restart so clone and wait can be checked in round one.
    await click('#btn-tactics');
    await click('#tactics-restart');
    await click('#tactics-confirm');
    await waitMode('browse');
    const start = (await battle()).units[0];
    await clickCell(start.x, start.y);
    await click('#act-skills');
    await click('[data-use-skill="shadow_clone"]');
    const target = await withArtwork(['eye:eye-1.png', 'cast:title-01.png', 'field:vfx-smoke.png'], async painted => {
      const destination = await clickTarget();
      await click('[data-clone-choice="no"]');
      await painted();
      return destination;
    });
    await show('#face-confirm');
    const clone = (await battle()).units.find(unit => unit.isClone && unit.hp === 1);
    assert.deepEqual([clone?.x, clone?.y, clone?.actorId], [target.x, target.y, 1]);
    assert(clone.ended && clone.moved && clone.cloneKind === 'shadow', '召唤当回合影分身必须锁定');
    await click('#face-confirm');
    assert.match(await text('.round-story .scroll-speaker'), /伊鲁卡/);
    const round = await battle();
    assert.equal(round.round, 2);
    assert.equal(round.phase, 'player');
    assert.deepEqual(round.roundEvents, [0]);
    assert(round.chests.every(chest => !chest.opened));
    assert(!(await state()).clearedStages.includes(40));
    assert.equal(await page.locator('#res-victory').count(), 0);
    await click('.round-story #story-skip');
    await waitMode('browse');
    const ready = (await battle()).units.find(unit => unit.id === clone.id);
    assert(!ready.ended && !ready.moved);
    await clickCell(ready.x, ready.y);
    assert(await page.locator('#act-move').isEnabled());
    await key('x');
  });

  await check('调试胜利、结算升级、战后对白与下一关', async () => {
    await debugClick('[data-battle-action="victory"]');
    await paintedBanner('victory');
    assert.match(await text('#res-victory'), /胜利/);
    await waitSound(SCENE_TRACKS.victory, 'sceneCue');
    await click('#res-victory');
    assert.match(await text('#res-exp'), /125/);
    await click('#res-exp-continue');
    await waitSound(SCENE_TRACKS.reward, 'sceneCue');
    await click('#res-loot-continue');
    assert.match(await text('#story-box .scroll-speaker'), /鸣人/);
    await waitSound(SCENE_TRACKS.story);
    await click('#story-skip');
    assert.match(await text('#briefing-root'), /木叶丸/);
    assert((await state()).clearedStages.includes(40));

    await jump(41);
    await waitMode('browse');
    await debugClick('[data-battle-action="weaken"]');
    assert((await battle()).units.filter(unit => unit.side === 'enemy').every(unit => unit.hp === 1));
    await click('[data-battle-action="lowHp"]');
    await waitMode('browse');
    assert((await battle()).units.filter(unit => unit.side === 'player').every(unit => unit.hp === Math.max(1, Math.floor(unit.maxHp * .05))));
    await debugClick('[data-battle-action="refill"]');
    assert((await battle()).units.filter(unit => unit.side === 'player').every(unit => unit.hp === unit.maxHp && unit.chakra === unit.maxChakra));
    await click('[data-battle-action="victory"]');
    await click('#res-victory');
    assert.match(await text('#res-exp'), /LEVEL UP/);
    await click('#res-exp-continue');
    assert.match(await text('#res-lv'), /色诱术\s+现在可以修炼了/);
    await waitSound(SCENE_TRACKS.levelUp, 'sceneCue');
    await click('#res-lv-continue');
    await click('#res-loot-continue');
    assert.equal((await state()).party.find(unit => unit.actorId === 1).level, 2);
    await debugClick('#debug-hub');
    await show('#hub-map');
  });

  await check('修炼六项基础属性与一键洗点', async () => {
    await debugClick('[data-level="10"]');
    const before = (await state()).party[0];
    assert.equal(before.level, 10);
    assert(before.learnedSkills.includes('multi_clone'));
    assert(before.trainingPoints >= 6);
    await click('#debug-close');
    await click('[data-action="party"]');
    await click('[data-actor="1"]');
    await click('#sub-train');
    for (const attr of Object.keys(ATTRIBUTE_TRAINING)) {
      await click('[data-tr="' + attr + '"]');
      await click('#tr-do');
    }
    let member = (await state()).party[0];
    assert.deepEqual(member.attrRanks, Object.fromEntries(Object.keys(ATTRIBUTE_TRAINING).map(attr => [attr, 1])));
    assert.equal(member.trainingPoints, before.trainingPoints - 6);
    await click('#tr-reset');
    member = (await state()).party[0];
    assert.deepEqual(member.attrRanks, {});
    assert.deepEqual(member.skillRanks, {});
    assert.equal(member.trainingPoints, before.trainingPoints);
  });

  await check('四套检查点、等级、全套忍具与忍识卡', async () => {
    for (const [id, level, last, region] of [
      ['konoha', 4, 45, 'konoha'], ['wave', 16, 18, 'wave'],
      ['exam', 25, 31, 'forest'], ['clear', 30, 77, 'konoha'],
    ]) {
      await debugClick('[data-checkpoint="' + id + '"]');
      await show('#hub-map');
      const progress = await state();
      assert.deepEqual(progress.clearedStages, [40, 41, ...CAMPAIGN_SEQUENCE.slice(0, CAMPAIGN_SEQUENCE.indexOf(last) + 1)]);
      assert.equal(progress.currentRegion, region);
      assert(progress.party.every(member => member.level === level));
      assert.equal(progress.storyCleared, id === 'clear');
      if (id === 'wave') assert(progress.inventory.iron_wing >= 10);
      if (id === 'exam') assert(progress.inventory.fuma_shuriken > 0);
    }
    assert.equal(await page.locator('[data-region]').count(), Object.keys(HUB_REGIONS).length);
    assert.equal(await page.locator('[data-action="free"]').count(), 1);
    const stock = (await state()).inventory;
    await debugClick('#debug-stock');
    await click('#debug-cards');
    const inventory = (await state()).inventory;
    for (const id of Object.keys(TOOLS)) assert.equal(inventory[id], (stock[id] ?? 0) + 10, id);
    const expectedCards = new Set(Object.values(STAGES).flatMap(stage =>
      [...stage.fixedSupplies, ...stage.chests.flatMap(chest => chest.rewards)]).filter(id => id.startsWith('忍识卡')));
    assert(expectedCards.size >= 10);
    for (const id of expectedCards) assert(inventory[id] > 0, id);
    await click('#debug-close');
    await click('[data-action="party"]');
    await click('#party-collection');
    assert.equal(await page.locator('.collection-card').count(), expectedCards.size);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), saveKey), initialSaves);
    return expectedCards.size + ' 种忍识卡，12 槽存档逐字节一致';
  });

  await check('三张据点大地图、内置印章和出战小队正面小人实绘', async () => {
    await debugClick('[data-checkpoint="clear"]');
    const current = await page.locator('[data-region][aria-pressed="true"]').getAttribute('data-region');
    const regions = Object.keys(WORLD_MAPS).filter(region => region !== current);
    for (const region of [...regions, current]) {
      const src = WORLD_MAPS[region];
      await withArtwork(['field:' + src.split('/').at(-1)], async painted => {
        await click('[data-region="' + region + '"]');
        await painted();
      });
      const result = await page.evaluate(() => {
        const hub = document.getElementById('hub-map');
        const { x, y, width, height } = hub.getBoundingClientRect();
        const stamp = { left: x + width * 197 / 240, top: y + height * 116 / 160,
          right: x + width * 232 / 240, bottom: y + height * 151 / 160 };
        const overlap = [...hub.querySelectorAll('.hub-node')].some(node => {
          const box = node.getBoundingClientRect();
          return box.left < stamp.right && box.right > stamp.left && box.top < stamp.bottom && box.bottom > stamp.top;
        });
        const overlay = document.elementFromPoint((stamp.left + stamp.right) / 2, (stamp.top + stamp.bottom) / 2) !== hub;
        const canvas = document.getElementById('game-canvas');
        const pixels = canvas.getContext('2d').getImageData(396, 236, 64, 62).data;
        let redPixels = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 165 && pixels[i + 1] < 85 && pixels[i + 2] < 85) redPixels++;
        }
        return { overlap, overlay, redPixels };
      });
      assert(result.redPixels > 50 && !result.overlap && !result.overlay, region + ' ' + JSON.stringify(result));
    }
    await click('[data-action="party"]');
    for (const actorId of [1, 2, 3]) {
      const selector = `.party-card[data-actor="${actorId}"] .party-standing-sprite`;
      const { image, size, position } = await page.locator(selector).evaluate(node => {
        const style = getComputedStyle(node);
        return { image: style.backgroundImage, size: style.backgroundSize, position: style.backgroundPosition };
      });
      assert(image.includes(ACTORS[actorId].sprite.slice(1)) && !image.includes('naruto-face.png'));
      assert.deepEqual([size, position], ['900% 100%', '0px 0px']);
      await paintedElement(selector);
    }
    await click('.party-card[data-actor="1"]');
    await click('#sub-info');
    await paintedElement('.party-profile .profile-portrait', ACTOR_PORTRAITS[1]);
    await paintedElement('.party-profile .profile-art', MENU_CHARACTER_ART[1]);
    await click('#det-back');
    await click('#party-back');
    return '3 张地图及原图朱印可见，三个红圈小人统一使用第 0 列';
  });

  await check('中忍笔试失败重考、答对 16 题通关', async () => {
    await debugClick('[data-checkpoint="exam"]');
    await debugClick('#debug-exam');
    await paintedElement('.exam-panorama', STORY_PANORAMAS.chunin_hall);
    for (const [index, question] of customExam.questions.entries()) {
      assert.match(await text('#ui-layer h2'), new RegExp('第 ' + (index + 1) + ' /'));
      await page.locator('#ui-layer button').nth((question.answer + 1) % question.choices.length).click();
    }
    assert.match(await text('#ui-layer'), /未通过.*答对 0 题/s);
    await page.getByRole('button', { name: '重试', exact: true }).click();
    assert.match(await text('#ui-layer h2'), /第 1 /);
    for (const [index, question] of customExam.questions.entries()) {
      const choice = index < customExam.passScore ? question.answer : (question.answer + 1) % question.choices.length;
      await page.locator('#ui-layer button').nth(choice).click();
    }
    assert.match(await text('#ui-layer'), /合格.*答对 16 题/s);
    await page.getByRole('button', { name: '继续', exact: true }).click();
    assert.match(await text('#briefing-root'), /死亡森林入口/);
    const flags = (await state()).flags;
    assert.equal(flags.customExamPassed, true);
    assert.equal(flags.customExamScore, 16);
  });

  await check('自由战斗选择地图与阵容并进入战场', async () => {
    await debugClick('#debug-free');
    assert.match(await text('#ui-layer h2'), /自由战斗/);
    const allies = page.locator('.match-teams [data-team="1"]');
    const opponents = page.locator('.match-teams [data-team="2"]');
    assert.equal(await allies.locator('legend').innerText(), '我方');
    assert.equal(await opponents.locator('legend').innerText(), '对手');
    assert((await allies.boundingBox()).x < (await opponents.boundingBox()).x);
    assert.equal(await page.locator('.match-fighter-model:visible').count(), 6);
    const model = allies.locator('.match-fighter-model').first();
    assert.match(await model.evaluate(el => el.style.backgroundImage), /combat-1\.png/);
    const kakashiIndex = customFreeBattle.roster.findIndex(unit => unit.actorId === 7);
    assert(kakashiIndex >= 0);
    await allies.locator('select').first().selectOption(String(kakashiIndex));
    assert.match(await model.evaluate(el => el.style.backgroundImage), /combat-7\.png/);
    await page.getByRole('button', { name: '出战', exact: true }).click();
    await show('.battle-open');
    const field = await battle();
    assert.equal(field.free, true);
    assert.equal(field.mapId, customFreeBattle.maps[0].mapId);
    assert.equal(field.arena, 'forest');
    const lead = field.units.find(unit => unit.side === 'player');
    assert.equal(lead.actorId, 7);
    assert(lead.skills.includes('chidori') && lead.skills.includes('kancho'));
    assert.equal(field.units.filter(unit => unit.side === 'enemy').length, customFreeBattle.maps[0].enemySpawns.length);
    await debugClick('#debug-hub');
    await debugClick('#debug-free');
    const mapSelect = page.locator('#ui-layer select').first();
    await mapSelect.selectOption(String(customFreeBattle.maps.findIndex(map => map.mapId === 38)));
    const temariIndex = customFreeBattle.roster.findIndex(unit => unit.actorId === 16);
    await allies.locator('select').first().selectOption(String(temariIndex));
    await page.getByRole('button', { name: '出战', exact: true }).click();
    await waitMode('browse');
    await withArtwork(['field:temari.png', 'eye:eye-16.png', 'cast:title-50.png', 'resolve:combat-16.png'], async painted => {
      await clickCell(5, 3);
      await click('#act-move');
      await clickCell(8, 3);
      await waitMode('menu');
      await click('#act-skills');
      await click('[data-use-skill="wind_scythe"]');
      await clickCell(9, 3);
      await clickCell(9, 3);
      await painted();
      await show('#face-confirm');
    });
    await debugClick('#debug-hub');
    return '自由战斗共 '+customFreeBattle.roster.length+' 人，手鞠镰鼬之术的地图精灵、眼部、标题与动作帧实绘';
  });

  async function traceMapMarks(run) {
    await page.evaluate(() => {
      const ctx = document.querySelector('#game-canvas').getContext('2d');
      const { drawImage, fillRect, fillText } = ctx;
      window.mapMarks = { colors: {}, labels: [], strips: {} };
      ctx.drawImage = function (image, ...args) {
        const name = image.src?.split('/').at(-1);
        const track = ['vfx-ground_tag.png', 'vfx-explosion.png', 'vfx-smoke.png', 'vfx-heal.png', 'vfx-dispel.png'].includes(name);
        if (!track || args.length !== 8) return drawImage.call(this, image, ...args);
        const frames = window.mapMarks.strips[name] ??= [];
        const column = args[0] / args[2];
        if (frames.includes(column)) return drawImage.call(this, image, ...args);
        if (window.canvasChanges(this, () => drawImage.call(this, image, ...args))) frames.push(column);
      };
      ctx.fillRect = function (...args) {
        fillRect.apply(this, args);
        if (['#aeefff', '#b0f8ff', '#b83116'].includes(this.fillStyle)) {
          window.mapMarks.colors[this.fillStyle] = true;
        }
      };
      ctx.fillText = function (label, ...args) {
        fillText.call(this, label, ...args);
        if (label === '爆' || label === '1' || label === '2') {
          const labels = window.mapMarks.labels;
          if (!labels.includes(label)) labels.push(label);
        }
      };
      window.stopMapMarks = () => {
        delete ctx.drawImage;
        delete ctx.fillRect;
        delete ctx.fillText;
        delete window.mapMarks;
        delete window.stopMapMarks;
      };
    });
    try {
      return await run();
    } finally {
      await page.evaluate(() => window.stopMapMarks());
    }
  }

  async function endRound(playerUnits) {
    for (const unit of playerUnits) {
      await clickCell(unit.x, unit.y);
      await click('#act-end');
      await click('#face-confirm');
    }
    await page.locator('.round-story #story-skip').waitFor({ state: 'visible', timeout: 10000 });
    await click('.round-story #story-skip');
    await waitMode('browse');
  }

  await check('第 3 关水牢实图、操作锁定与换回合坐标', () => traceMapMarks(async () => {
    await jump(3);
    await waitMode('browse');
    const opening = await battle();
    const kakashi = opening.units.find(unit => unit.actorId === 42);
    assert(kakashi.fixed && kakashi.side === 'guest');
    assert(opening.units.some(unit => unit.side === 'enemy' && Math.abs(unit.x - kakashi.x) + Math.abs(unit.y - kakashi.y) === 1),
      '测试必须覆盖相邻敌人会触发撤退的条件');
    await page.waitForFunction(() => window.mapMarks.colors['#aeefff']);
    await clickCell(kakashi.x, kakashi.y);
    assert.equal((await battle()).activeUnitId, null);
    assert.equal(await page.locator('#act-move').count(), 0);
    await endRound(opening.units.filter(unit => unit.side === 'player'));
    const round = await battle();
    const after = round.units.find(unit => unit.id === kakashi.id);
    assert.equal(round.round, 2);
    assert.equal(round.phase, 'player');
    assert.deepEqual([after.x, after.y, after.fixed], [kakashi.x, kakashi.y, true]);
    return '被困位置与 fixed 状态均保持，实际绘制浅青色水牢边缘';
  }));

  await check('第 8 关卡卡西技能、引爆符和结界卷轴地面模型', () => traceMapMarks(async () => {
    await jump(8);
    await waitMode('browse');
    const kakashi = (await battle()).units.find(unit => unit.side === 'player' && unit.actorId === 7);
    assert(kakashi.skills.includes('chidori') && kakashi.skills.includes('kancho'));
    const tagIndex = kakashi.gear.indexOf('paper_tag');
    assert(tagIndex >= 0);
    await clickCell(kakashi.x, kakashi.y);
    await click('#act-skills');
    const lightningBlade = page.locator('[data-use-skill="chidori"]');
    assert(await lightningBlade.isDisabled());
    assert.match(await lightningBlade.innerText(), /须先开启写轮眼/);
    assert(await page.locator('[data-use-skill="kancho"]').isEnabled());
    await click('[data-use-tool="' + tagIndex + '"]');
    const tag = { x: 8, y: 8 };
    await clickCell(tag.x, tag.y);
    await show('#face-confirm');
    assert.deepEqual((await battle()).fieldEffects, [{ kind: 'trap', ...tag, remaining: 1 }]);
    assert(!(await battle()).units.find(unit => unit.id === kakashi.id).gear.includes('paper_tag'));
    await page.waitForFunction(() => {
      const frames = window.mapMarks.strips['vfx-ground_tag.png'] ?? [];
      return frames.some(frame => frame <= 3) && frames.some(frame => frame >= 4) && window.mapMarks.labels.includes('1');
    });
    // Keep the test on the trap path: otherwise Zabuza can trigger the equipped smoke's manual landing prompt.
    const roll = await page.evaluateHandle(() => Math.random);
    await page.evaluate(() => { Math.random = () => .9999; });
    try {
      await click('#face-confirm');
      await page.locator('.round-story #story-skip').waitFor({ state: 'visible', timeout: 10000 });
    } finally {
      await page.evaluate(original => { Math.random = original; }, roll);
      await roll.dispose();
    }
    assert.equal((await battle()).round, 2);
    assert.deepEqual((await battle()).fieldEffects, []);
    assert(await page.evaluate(() => window.mapMarks.strips['vfx-explosion.png']?.length > 1), '地图未绘制引爆符爆炸序列帧');
    await click('.round-story #story-skip');

    await debugClick('#debug-hub');
    await click('[data-action="party"]');
    await click('[data-actor="1"]');
    await click('#sub-equip');
    await click('[data-equip="mini_scroll"]');
    await jump(40);
    await waitMode('browse');
    const naruto = (await battle()).units[0];
    const scrollIndex = naruto.gear.indexOf('mini_scroll');
    assert(scrollIndex >= 0);
    await clickCell(naruto.x, naruto.y);
    await click('#act-skills');
    await click('[data-use-tool="' + scrollIndex + '"]');
    await clickCell(4, 5);
    await show('#face-confirm');
    assert.deepEqual((await battle()).fieldEffects, [{ kind: 'barrier', x: 4, y: 5, remaining: 2 }]);
    await page.waitForFunction(() => window.mapMarks.colors['#b0f8ff'] && window.mapMarks.labels.includes('2'));
    await debugClick('#debug-hub');
    return '引爆符入场、循环和爆炸帧实绘，结界与回合徽章保留';
  }));

  await check('实战体术与全风格演出预览', async () => {
    await jump(2);
    await waitMode('browse');
    const enemy = (await battle()).units.find(unit => unit.side === 'enemy' && unit.x === 4 && unit.y === 5);
    await clickCell(4, 7);
    await click('#act-move');
    await clickCell(4, 6);
    await waitMode('menu');
    await click('#act-skills');
    await click('[data-use-skill="combo"]');
    await clickCell(enemy.x, enemy.y);
    await page.evaluate(() => { window.originalBattleRandom = Math.random; Math.random = () => 0; });
    try {
      await clickCell(enemy.x, enemy.y);
      await show('#modal-layer [data-effect="strike"][data-impact="1"]');
      assert.equal(await page.locator('#modal-layer .skill-stage').getAttribute('data-arena'), 'forest');
      await show('#face-confirm');
      assert((await battle()).units.find(unit => unit.id === enemy.id).hp < enemy.hp);
    } finally {
      await page.evaluate(() => { Math.random = window.originalBattleRandom; delete window.originalBattleRandom; });
    }
    await debugClick('#debug-hub');

    const scenes = [
      [1, 30, 'skill:combo', false, 'strike', null, 1],
      [1, 30, 'skill:shadow_clone', true, 'clone', null, 0],
      [1, 7, 'skill:multi_clone', true, 'clone', null, 0],
      [1, 2, 'skill:blink', false, 'teleport', null, 0],
      [1, 30, 'skill:uzumaki_barrage', true, 'heavy', null, 5],
      [1, 30, 'skill:harem_jutsu', true, 'support', null, 5],
      [1, 30, 'preset:assist', false, 'support', null, 2],
      [2, 1, 'skill:fireball', true, 'fire', 'fire', 1],
      [2, 3, 'skill:grand_fireball', true, 'fire', 'fire', 1],
      [2, 7, 'skill:phoenix_flower', true, 'fire', 'phoenix', 4],
      [2, 30, 'skill:windmill', true, 'projectile', 'fuma', 2],
      [3, 1, 'skill:heal', true, 'heal', null, 0],
      [3, 1, 'skill:dispel', true, 'support', null, 0],
      [1, 30, 'skill:chidori', true, 'lightning', null, 1],
      [7, 30, 'skill:kancho', true, 'heavy', null, 1],
      [36, 37, 'skill:combo', false, 'strike', null, 1],
      [38, 39, 'skill:combo', false, 'strike', null, 1],
      [36, 40, 'skill:combo', false, 'strike', null, 1],
      [30, 7, 'tool:shuriken', false, 'projectile', 'shuriken', 3],
      [30, 7, 'tool:strong_alu_shuriken', false, 'projectile', 'shuriken', 5],
      [30, 7, 'tool:dart', false, 'projectile', 'kunai', 1],
      [30, 7, 'tool:fuma_shuriken', false, 'projectile', 'fuma', 2],
      [30, 7, 'tool:poison_shuriken', false, 'projectile', 'shuriken', 3],
      [1, 30, 'skill:substitute', true, 'evade', null, 1],
      [1, 30, 'tool:smoke', false, 'evade', null, 1],
      [1, 30, 'tool:pill', false, 'heal', null, 0],
      [1, 30, 'tool:paper_tag', false, 'explosion', null, 1],
      [1, 30, 'preset:crisis_hp', true, 'crisis', null, 0],
      [2, 30, 'preset:crisis_chakra', true, 'crisis', null, 0],
      [1, 30, 'skill:zabuza_cleaver', true, 'heavy', null, 1],
      [1, 30, 'skill:haku_water', true, 'projectile', 'senbon', 4],
      [1, 30, 'skill:haku_senbon', true, 'projectile', 'senbon', 3],
      [1, 30, 'skill:haku_recovery', false, 'heal', null, 0],
      [1, 30, 'record:36', true, 'support', null, 0],
      ...Object.keys(CUTIN_EYES).map(actorId => [Number(actorId), 30, 'preset:layered_cutin', true, 'support', null, 0]),
    ];

    await page.evaluate(() => {
      const methods = CanvasRenderingContext2D.prototype;
      const { drawImage, fillText, fillRect } = methods;
      const watch = new Set(['actor-36-side.png', 'actor-37-side.png', 'actor-38-side.png', 'actor-39.png', 'actor-40.png']);
      const trace = () => window.stageDrawTrace;
      methods.drawImage = function (image, ...args) {
        const draw = () => drawImage.call(this, image, ...args);
        if (this.canvas.id !== 'cutscene-canvas' || !trace()) return draw();
        const stage = this.canvas.closest('.skill-stage');
        if (!stage) return draw();
        const path = image.src ?? '';
        const name = path.split('/').at(-1);
        const painted = trace().painted;
        const phase = stage.dataset.phase;
        const layer = path.includes('/cutins/');
        const strip = name.startsWith('vfx-') && args.length === 8;
        const poseSheet = name.startsWith('combat-') && args.length === 8;
        if (layer || strip || poseSheet) {
          const frame = strip || poseSheet ? args[0] / args[2] : null;
          const key = phase + ':' + name + (frame == null ? '' : ':' + frame);
          if (!painted.has(key) && window.canvasChanges(this, draw)) painted.add(key);
          else if (painted.has(key)) draw();
        } else draw();
        if (phase === 'cast' && name.startsWith('bg-')) {
          trace().scroll.add(args[0]);
        }
        if (phase !== 'resolve') return;
        if (stage.dataset.impact) trace().impacts = Math.max(trace().impacts, Number(stage.dataset.impact));
        if (image.src && args.length === 8) {
          const name = image.src.split('/').at(-1);
          const transform = this.getTransform();
          if (watch.has(name)) {
            const [sx, sy, sw, sh, dx, dy, dw, dh] = args;
            const rows = trace().sprites[name] ??= {};
            const frameKey=sx + ':' + (transform.a < 0);
            if (!rows[frameKey]) {
              const source=document.createElement('canvas');source.width=sw;source.height=sh;
              const probe=source.getContext('2d');drawImage.call(probe,image,sx,sy,sw,sh,0,0,sw,sh);
              const rgba=probe.getImageData(0,0,sw,sh).data;
              let bottom=sh-1,left=sw,right=-1;
              while(bottom>=0 && !rgba.slice(bottom*sw*4,(bottom+1)*sw*4).some((v,i)=>i%4===3&&v>20))bottom--;
              for(let y=Math.max(0,bottom-2);y<=bottom;y++)for(let x=0;x<sw;x++)if(rgba[(y*sw+x)*4+3]>20){
                left=Math.min(left,x);right=Math.max(right,x);
              }
              rows[frameKey]={sx,sw,sh,dx,dy,dw,dh,flip:transform.a<0,footX:(left+right+1)/2,footY:bottom+1};
            }
          }
          if (['konohamaru-left.png','konohamaru.png'].includes(name)) trace().minTargetY = Math.min(trace().minTargetY, transform.f);
        }
        if (image instanceof HTMLCanvasElement && [2,4].includes(args.length) && !trace().whiteFlashes) {
          const rgba=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
          let white=0,other=0;
          for(let i=0;i<rgba.length;i+=4) if(rgba[i+3]) {
            if(rgba[i]===255 && rgba[i+1]===255 && rgba[i+2]===255) white++;else other++;
          }
          if(white>8 && !other) trace().whiteFlashes++;
        }
        if (name === 'combat-1.png' && args.length === 8 && this.getTransform().a > 0) {
          trace().forwardX = Math.max(trace().forwardX, this.getTransform().e);
          trace().columns.add(args[0] / args[2]);
        }
      };
      methods.fillText = function (value, ...args) {
        fillText.call(this, value, ...args);
        if (this.canvas.id === 'cutscene-canvas' && trace()) trace().labels.add(value);
      };
      methods.fillRect = function (x, y, w, h) {
        fillRect.call(this, x, y, w, h);
        if (this.canvas.id !== 'cutscene-canvas' || !trace()) return;
        const stage = this.canvas.closest('.skill-stage');
        if (stage?.dataset.phase !== 'resolve' || stage.dataset.effect !== 'lightning') return;
        if (this.fillStyle === '#70e8ff') trace()[stage.dataset.impact ? 'electricBurst' : 'electricTrail'] = true;
        if (w === 240 && h === 160 && /^rgba\((227|33),\s*(253|176),\s*255,/.test(this.fillStyle)) trace().electricFlash = true;
      };
      window.undoStageDrawTrace = () => {
        methods.drawImage = drawImage;
        methods.fillText = fillText;
        methods.fillRect = fillRect;
        delete window.stageDrawTrace;
        delete window.undoStageDrawTrace;
      };
    });

    // Keep real browser input and Canvas output while advancing complete preview frame sequences quickly.
    try {
      await openPanel();
      assert.equal(await page.locator('#debug-action option[value^="record:"]').count(), 75);
      for (const [caster, target, action, cutin, effect, projectile, hits] of scenes) {
        await openPanel();
        await select('#debug-caster', caster);
        await select('#debug-target', target);
        await select('#debug-action', action);
        if (action === 'skill:chidori') {
          assert.equal(await page.locator('#debug-caster').inputValue(), '7', '专属招式应自动选中卡卡西');
        }
        await observePhases('#stage-viewport');
        await page.evaluate(() => {
          window.stageDrawTrace = {
            painted: new Set(), scroll: new Set(), labels: new Set(), columns: new Set(), sprites: {},
            impacts: 0, whiteFlashes: 0, forwardX: 0, minTargetY: 114,
          };
        });
        await click('#debug-play');
        await show('#debug-preview canvas');
        assert((await page.locator('#debug-preview canvas').getAttribute('aria-label'))?.length > 0);
        const stage = page.locator('#debug-preview .skill-stage');
        assert.equal(await stage.getAttribute('data-effect'), effect, action);
        assert.equal(await stage.getAttribute('data-projectile'), projectile, action);
        if (action === 'record:36') assert.equal(await stage.getAttribute('data-cutin-record'), '36');
        await page.clock?.runFor(1100);
        await page.waitForFunction(() => !document.getElementById('debug-preview'));
        assert.deepEqual(await phases(), [
          'iris-in', 'open', ...(cutin ? ['eye', 'flash', 'cast'] : []), 'resolve', 'iris-out',
        ], action);
        const trace = await page.evaluate(() => {
          const { labels, columns, painted, scroll, ...counts } = window.stageDrawTrace;
          return { ...counts, labels: [...labels], columns: [...columns], painted: [...painted], scroll: [...scroll] };
        });
        assert.equal(trace.impacts, hits, action + ' 命中次数');
        const art = action === 'preset:layered_cutin' ? [caster, Object.keys(SKILL_RECORD_MAP[caster])[0]] : {
          'skill:shadow_clone': [1, 'shadow_clone'], 'skill:uzumaki_barrage': [1, 'uzumaki_barrage'],
          'skill:harem_jutsu': [1, 'harem_jutsu'],
          'skill:phoenix_flower': [2, 'phoenix_flower'], 'skill:dispel': [3, 'dispel'],
          'skill:chidori': [7, 'chidori'], 'skill:kancho': [7, 'kancho'],
          'skill:zabuza_cleaver': [20, 'zabuza_cleaver'], 'skill:haku_water': [21, 'haku_water'],
          'preset:crisis_hp': [2, 'crisis'], 'preset:crisis_chakra': [1, 'crisis'],
        }[action];
        if (art) {
          const [actorId, skillId] = art;
          const record = TECHNIQUE_LAYERS[SKILL_RECORD_MAP[actorId][skillId]];
          assert(trace.painted.includes('eye:' + CUTIN_EYES[actorId].split('/').at(-1)), action + ' 眼部');
          for (const layer of [record.bg, record.main, record.extra, record.titleArt].filter(Boolean)) {
            assert(trace.painted.includes('cast:' + layer.split('/').at(-1)), action + ' 层未改变画布 ' + layer);
          }
          assert(trace.scroll.length > 2, action + ' 背景未横向滚动');
        }
        const strip = {
          'skill:shadow_clone': 'smoke', 'skill:chidori': 'lightning', 'skill:kancho': 'thrust',
          'skill:zabuza_cleaver': 'slash', 'skill:haku_water': 'water', 'skill:heal': 'heal', 'skill:dispel': 'dispel',
          'skill:fireball': 'fire', 'tool:paper_tag': 'explosion', 'skill:substitute': 'log',
        }[action];
        if (strip) assert(trace.painted.filter(key => key.startsWith('resolve:vfx-' + strip + '.png:')).length > 1,
          action + ' 特效没有绘制多个不同帧 ' + trace.painted.join(','));
        if (action === 'skill:combo' && caster === 1) {
          assert(trace.forwardX >= 143 && ['idle', 'windup', 'strike1', 'strike2', 'jump']
            .every(pose => trace.columns.includes(POSE_COLUMNS[pose])), '实战姿态帧：' + trace.columns);
          assert(['run1', 'run2'].some(pose => trace.columns.includes(POSE_COLUMNS[pose])), '突进需要奔跑帧');
          assert(trace.whiteFlashes >= 1, '受击白色剪影');
          assert(trace.painted.some(key => key.startsWith('resolve:vfx-hit.png:')), '打击火花实绘');
        }
        if (action === 'skill:chidori') {
          assert(trace.electricTrail && trace.electricBurst && trace.electricFlash, '雷切需要实际绘制电弧轨迹、命中电弧与全屏闪光');
        }
        if (action === 'skill:kancho') {
          assert(trace.labels.includes('木叶体术奥义·千年杀！'), '千年杀缺少专属台词');
          assert(trace.minTargetY < 90, '千年杀未在画布上挑飞目标');
        }
        if (caster === 36 || caster === 38) {
          const key = 'actor-' + caster + '-side.png';
          const frames = Object.values(trace.sprites[key] ?? {});
          assert(frames.length >= 3, key + ' 没有绘制全三帧');
          assert(frames.every(frame => [0, 64, 128].includes(frame.sx) && frame.sw === 64 &&
            frame.sh === 64 && frame.dw === frame.dh && frame.flip && Math.abs(frame.dx + frame.footX) <= .5 && Math.abs(frame.dy+frame.footY)<=.5),
          key + ' 宽幅角色应向右，逐帧以可见双脚落地');
          const targetKey = target === 37 ? 'actor-37-side.png' : 'actor-' + target + '.png';
          const targetFrames = Object.values(trace.sprites[targetKey] ?? {});
          assert(targetFrames.length >= 1 && targetFrames.every(frame =>
            frame.sw === (target === 40 ? 32 : 64) && frame.sh === 64 && frame.flip === (target !== 37) &&
            Math.abs(frame.dw / frame.dh - frame.sw / frame.sh) < .01),
          targetKey + ' 受击方朝左并保持宽高比例');
        }
        if (action === 'tool:poison_shuriken') assert(trace.labels.includes('中毒！'), '毒手里剑缺少中毒浮字');
        if (effect === 'heal' || action === 'preset:crisis_hp') assert(trace.labels.some(label => /^\+\d+ HP$/.test(label)), action);
        if (action === 'preset:crisis_chakra') assert(trace.labels.includes('查克拉全满'), action);
      }
    } finally {
      await page.evaluate(() => window.undoStageDrawTrace());
    }
    assert.equal(await page.evaluate(key => localStorage.getItem(key), saveKey), initialSaves);
    return '实战命中 1 例，' + scenes.length + ' 种预览验证分层、姿态、连携、觉醒和特效像素';
  });

  await check('调试台 11 种姿态、9 种舞台和失败横幅实绘', async () => {
    await page.evaluate(() => {
      const methods = CanvasRenderingContext2D.prototype;
      const { drawImage } = methods;
      window.previewPixels = new Set();
      methods.drawImage = function (image, ...args) {
        const paint = () => drawImage.call(this, image, ...args);
        if (!this.canvas.closest('#debug-preview') || !image.src) return paint();
        const name = image.src.split('/').at(-1);
        const key = name + (name.startsWith('combat-') ? ':' + args[0] / args[2] : '');
        if (window.previewPixels.has(key)) return paint();
        if (window.canvasChanges(this, paint)) window.previewPixels.add(key);
      };
      window.stopPreviewPixels = () => {
        methods.drawImage = drawImage;
        delete window.previewPixels;
        delete window.stopPreviewPixels;
        delete window.canvasChanges;
      };
    });
    async function seeAsset(button, expected, arena) {
      await click(button);
      const preview = page.locator('#debug-preview .skill-stage');
      await preview.waitFor({ state: 'visible' });
      assert.equal(await preview.getAttribute('data-arena'), arena);
      await page.waitForFunction(expected => expected.every(key => window.previewPixels.has(key)), expected);
      await key('Escape');
      await preview.waitFor({ state: 'detached' });
    }
    try {
      const arenas = Object.keys(BATTLE_ARENAS);
      assert.equal(arenas.length, 9);
      const name = COMBAT_SHEETS[2].src.split('/').at(-1);
      for (const [index, [pose, frame]] of Object.entries(POSE_COLUMNS).entries()) {
        const arena = arenas[index % arenas.length];
        await openPanel();
        await select('#debug-caster', 2);
        await select('#debug-pose', pose);
        await select('#debug-arena', arena);
        await seeAsset('#debug-show-pose', [name + ':' + frame, BATTLE_ARENAS[arena].split('/').at(-1)], arena);
      }
      await openPanel();
      await select('#debug-arena', 'forest');
      await select('#debug-vfx', 'defeat');
      await seeAsset('#debug-show-vfx', ['banner-defeat.png'], 'forest');
    } finally {
      await page.evaluate(() => window.stopPreviewPixels());
    }
    return '全部 11 列修改了画布像素，9 种舞台与失败横幅完成绘制';
  });

  await check('最终关结局播放制作人员曲并返回据点', async () => {
    await jump(77);
    await waitMode('browse');
    await debugClick('[data-battle-action="victory"]');
    await click('#res-victory');
    await click('#res-exp-continue');
    while (await page.locator('#res-lv').count()) await click('#res-lv-continue');
    if (await page.locator('#res-loot').count()) await click('#res-loot-continue');
    await show('#story-box');
    await waitSound(SCENE_TRACKS.credits);
    await click('#story-skip');
    await show('#hub-map');
    await waitSound(SCENE_TRACKS.hubKonoha);
    assert((await state()).storyCleared);
  });

  await runFinaleScenarios(page, check);
  await runBattleRuleScenarios(page, check);
  await runEnemyAiScenarios(page, check);
  await check('第 15 包 75 条奥义眼部、背景、主体、附层与标题实绘', () => checkSignatureArtwork(page));
  await runAudioScenarios(page, check);

  await check('12 槽旧存档逐字节兼容', async () => {
    const { stored, slots } = await page.evaluate(async key => {
      const { readSaveSlot, SAVE_SLOT_COUNT } = await import('/src/core/storage.js');
      return {
        stored: localStorage.getItem(key),
        slots: Array.from({ length: SAVE_SLOT_COUNT }, (_, index) => readSaveSlot(index)),
      };
    }, saveKey);
    assert.deepEqual(Buffer.from(stored, 'utf8'), Buffer.from(initialSaves, 'utf8'));
    assert.deepEqual(slots, JSON.parse(initialSaves));
    const legacy = await page.context().newPage();
    try {
      legacy.setDefaultTimeout(5000);
      await legacy.goto(url + '/?debug=1', { waitUntil: 'commit', timeout: 10000 });
      await legacy.locator('#title-cover').click();
      await legacy.locator('#title-load').click();
      await legacy.locator('[data-slot="10"]').click();
      await legacy.locator('#hub-map').waitFor({ state: 'visible' });
      const oldNaruto = await legacy.evaluate(() => window.konohaDebug.inspect().state.party[0]);
      assert.equal(oldNaruto.level, 2);
      assert(oldNaruto.learnedSkills.includes('sexy_jutsu'));
      assert(!oldNaruto.learnedSkills.includes('harem_jutsu'));
      assert.equal(await legacy.evaluate(key => localStorage.getItem(key), saveKey), stored);
    } finally {
      await legacy.close();
    }
    return '12 槽 UTF-8 字节一致，旧档鸣人补发色诱术并移除独立后宫术';
  });

  await check('窄屏存档覆盖可取消，写入失败后可重试', async () => {
    const savePage = await page.context().newPage();
    try {
      await savePage.setViewportSize({ width: 390, height: 844 });
      const device = await savePage.context().newCDPSession(savePage);
      await device.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      await savePage.goto(url + '/?debug=1');
      await savePage.waitForFunction(() => Boolean(window.konohaDebug));
      await savePage.evaluate(() => window.konohaDebug.jump(40, 'briefing'));
      await savePage.locator('#briefing-root').click();
      const opener = savePage.locator('#bf-save');
      const slot = savePage.locator('[data-slot="11"]');
      const confirm = savePage.locator('#save-confirm-yes');
      const error = savePage.getByRole('alert');
      const focused = () => savePage.locator(':focus').getAttribute('id');
      const stored = () => savePage.evaluate(key => localStorage.getItem(key), saveKey);

      await opener.click();
      await slot.click();
      assert.equal(await focused(), 'save-confirm-no');
      await savePage.keyboard.press('x');
      assert(await savePage.getByRole('dialog').isVisible());
      assert(!(await confirm.isVisible()));
      assert.equal(await savePage.locator(':focus').getAttribute('data-slot'), '11');
      assert.equal(await stored(), initialSaves);
      await slot.click();
      await savePage.locator('#touch-controls [data-game-key="KeyX"]').click();
      assert(await savePage.getByRole('dialog').isVisible());
      assert(!(await confirm.isVisible()));
      await savePage.keyboard.press('Escape');
      assert(!(await savePage.getByRole('dialog').isVisible()));
      assert.equal(await focused(), 'bf-save');

      await opener.click();
      await slot.click();
      await savePage.evaluate(key => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name !== key) return setItem.call(this, name, value);
          Storage.prototype.setItem = setItem;
          throw new DOMException('Storage quota reached', 'QuotaExceededError');
        };
      }, saveKey);
      await confirm.click();
      assert(await error.isVisible());
      assert(await confirm.isVisible());
      assert.equal(await stored(), initialSaves);
      assert.equal(await savePage.getByText('战前进度已保存', { exact: false }).count(), 0);

      await confirm.click();
      assert(!(await error.isVisible()));
      assert(!(await confirm.isVisible()));
      assert.equal(await savePage.locator(':focus').getAttribute('data-slot'), '11');
      const slots = JSON.parse(await stored());
      assert.deepEqual(slots.slice(0, 11), JSON.parse(initialSaves).slice(0, 11));
      assert.equal(slots[11].sceneType, 'briefing');
      assert.equal(slots[11].stageId, 40);
    } finally {
      try {
        await savePage.evaluate(({ key, values }) => localStorage.setItem(key, values), { key: saveKey, values: initialSaves });
      } finally {
        await savePage.close();
      }
    }
  });

  await check('两关序章可从战前返回木叶之里并重进原关', async () => {
    const tutorial = await page.context().newPage();
    try {
      await tutorial.goto(url + '/?debug=1');
      await tutorial.locator('#title-cover').click();
      await tutorial.locator('#title-new').click();
      await tutorial.locator('#story-skip').click();

      for (const [id, title] of [[40, '得到宝箱'], [41, '使劲打木叶丸']]) {
        if (id === 41) await tutorial.evaluate(() => window.konohaDebug.jump(41, 'briefing'));
        await tutorial.locator('#briefing-root').click();
        const back = tutorial.getByRole('button', { name: '返回木叶之里' });
        if (id === 40) await back.click();
        else {
          await back.waitFor();
          await tutorial.keyboard.press('x');
        }
        assert.equal(await tutorial.locator('#hub-map .gba-panel-title').innerText(), '木叶之里');
        const quest = tutorial.locator('#hub-map .hub-node[aria-current="true"]');
        assert((await quest.innerText()).includes(title));
        await quest.click();
        assert((await tutorial.locator('.briefing-heading').innerText()).includes(title));
        assert.deepEqual(await tutorial.evaluate(() => window.konohaDebug.inspect().state.clearedStages), []);
      }

      await tutorial.locator('#briefing-root').click();
      await tutorial.locator('#bf-start').click();
      await tutorial.locator('#story-skip').click();
      await tutorial.waitForFunction(() => window.konohaDebug.inspect().battle?.stageId === 41);
    } finally {
      await tutorial.close();
    }
  });

  await check('标题确认以 35 级从死之森进入自由模式', async () => {
    const free = await page.context().newPage();
    try {
      await free.goto(url + '/?debug=1');
      await free.locator('#title-cover').click();
      const entry = free.getByRole('button', { name: '从自由模式开始' });
      const notice = free.getByRole('dialog', { name: '从自由模式开始' });
      await entry.click();
      assert.match(await notice.innerText(), /35 级.*死之森击败大蛇丸.*音忍来袭/);
      await free.keyboard.press('x');
      assert(!(await notice.isVisible()));
      assert(await entry.isVisible());

      await entry.click();
      await notice.getByRole('button', { name: '进入自由模式' }).click();
      assert.equal(await free.locator('#hub-map .gba-panel-title').innerText(), '死之森');
      assert(await free.getByRole('button', { name: '自由战斗' }).isVisible());
      assert(await free.getByRole('button', { name: '联机游戏' }).isVisible());
      const progress = await free.evaluate(() => window.konohaDebug.inspect().state);
      assert.deepEqual(progress.party.map(member => member.level), [35, 35, 35]);
      assert(progress.party[0].learnedSkills.includes('multi_clone'));
      assert(progress.flags.customExamPassed);
      assert.deepEqual(progress.clearedStages, [40, 41, ...CAMPAIGN_SEQUENCE.slice(0, CAMPAIGN_SEQUENCE.indexOf(28) + 1)]);
      assert.equal(progress.storyCleared, false);
      assert.equal(await free.evaluate(key => localStorage.getItem(key), saveKey), initialSaves);
      assert(await free.getByRole('button', { name: '大蛇丸现身' }).isVisible());
      assert(!(await free.getByRole('button', { name: '争夺地之书' }).isVisible()));
      await free.locator('#hub-map [data-node="stage_29"][aria-current="true"]').click();
      assert.match(await free.locator('.briefing-heading').innerText(), /音忍来袭/);
    } finally {
      await free.close();
    }
  });

  await check('木叶之里可取消返回或确认回到标题，原存档仍可读', async () => {
    const village = await page.context().newPage();
    try {
      await village.goto(url + '/?debug=1');
      const cover = village.locator('#title-cover');
      const load = async () => {
        await cover.click();
        await village.locator('#title-load').click();
        await village.locator('[data-slot="11"]').click();
        await village.locator('#hub-map').waitFor();
      };
      await load();
      const back = village.getByRole('button', { name: '返回标题', exact: true });
      const dialog = village.getByRole('dialog', { name: '返回标题' });
      await back.click();
      assert.match(await dialog.innerText(), /未保存的进度/);
      await village.keyboard.press('x');
      assert(!(await dialog.isVisible()));
      assert(await back.isVisible());
      await back.click();
      await dialog.getByRole('button', { name: '确认返回' }).click();
      await cover.waitFor();
      await load();
      assert.equal(await village.locator('#hub-map .gba-panel-title').innerText(), '木叶之里');
      assert.equal(await village.evaluate(key => localStorage.getItem(key), saveKey), initialSaves);
    } finally {
      await village.close();
    }
  });
}
