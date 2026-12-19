import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { battleCueForStage, resolveBattleAudioCue, resolveBattleSfx } from '../src/screens/battleAudio.js';
import { OST_TRACKS, SCENE_TRACKS, STAGE_SOUNDTRACK } from '../src/data/soundtrackManifest.js';
import { SFX_CUE_MAP, SFX_TRACKS } from '../src/data/sfxManifest.js';
import { HUB_REGIONS, STAGES } from '../src/data/stages.js';
import { customFreeBattle } from '../src/data/customPlay.js';

const ost = Object.values(OST_TRACKS);
const sfx = Object.values(SFX_TRACKS);
const audioFiles = [...ost, ...sfx].map(track => track.file);

export function checkBattleAudioFiles(root) {
  assert.deepEqual(ost.map(t => t.id), [...Array.from({ length: 18 }, (_, i) => i + 1), 51, 52, 53, 54]);
  assert.equal(new Set(ost.map(t => t.file)).size, 22);
  assert.deepEqual(sfx.map(t => t.id), Array.from({ length: 58 }, (_, i) => i + 101));
  assert.equal(new Set(audioFiles).size, 80);
  assert.equal(Object.keys(SFX_CUE_MAP).length, 54);
  for (const file of Object.values(SFX_CUE_MAP)) assert(sfx.some(track => track.file === file));
  for (const track of sfx) {
    assert.equal(track.file, `sfx/${track.id}-effect.mp3`);
    assert.equal(track.src, './assets/audio/' + track.file);
    assert(track.label.length && track.duration > 0);
  }
  for (const track of ost) {
    assert.equal(track.src, './assets/audio/' + track.file);
    assert.equal(track.loop, track.id <= 18);
  }
  for (const file of audioFiles) {
    const info = statSync(join(root, 'assets/audio', file));
    assert(info.isFile() && info.size > 0, file);
  }
  assert.equal(Object.keys(STAGES).length, 68);
  assert.deepEqual(Object.keys(STAGES), Object.keys(STAGE_SOUNDTRACK));
  for (const [id, stage] of Object.entries(STAGES)) {
    const sound = STAGE_SOUNDTRACK[id];
    assert.equal(stage.bgm, OST_TRACKS[sound.fieldSongId].file);
    assert.equal(stage.bgm, sound.fieldFile);
    assert.equal(battleCueForStage(id), OST_TRACKS[sound.battleCueId].file);
    assert.equal(battleCueForStage(id), sound.battleCueFile);
    assert.deepEqual(resolveBattleAudioCue({ jutsu: true, effect: 'fire', stageBattleCue: battleCueForStage(id) }),
      { file: sound.battleCueFile, loop: true });
    for (const effect of ['strike', 'projectile', 'support']) {
      assert.equal(resolveBattleAudioCue({ jutsu: false, effect, stageBattleCue: battleCueForStage(id) }), null);
    }
  }
  for (const [id, field, cue] of [[45, 10, 15], [21, 10, 15], [7, 12, 15], [8, 6, 17],
    [107, 11, 18], [28, 11, 17], [46, 6, 17], [9, 14, 10], [20, 14, 10]]) {
    assert.deepEqual([STAGE_SOUNDTRACK[id].fieldSongId, STAGE_SOUNDTRACK[id].battleCueId], [field, cue]);
  }
  assert.deepEqual(Object.values(HUB_REGIONS).map(hub => hub.bgm), Array(3).fill(SCENE_TRACKS.hubKonoha));
  assert.deepEqual(customFreeBattle.maps.map(map => map.bgm), [6, 6, 10, 10, 12, 14, 14].map(id => OST_TRACKS[id].file));
  assert.equal(battleCueForStage(undefined), OST_TRACKS[15].file);
  for (const skillId of ['heal', 'pill', 'dispel', 'blink', 'transformation']) {
    assert.equal(resolveBattleAudioCue({ effect: skillId === 'heal' ? 'heal' : 'support', skillId, jutsu: skillId !== 'pill' }), null);
  }
  const removed = /haku-pill\.mp3|haku-rest\.mp3|warehouse-chest-open\.mp3|back-alley-ninja-blink\.mp3|town-naruto-transformation\.mp3/;
  for (const screen of ['battleAudio', 'battleScreen', 'battleStage']) {
    assert.doesNotMatch(readFileSync(join(root, `src/screens/${screen}.js`), 'utf8'), removed);
  }
  assert.doesNotMatch(readFileSync(join(root, 'src/core/audio.js'), 'utf8'), /AudioContext|createOscillator|createBufferSource/);
  for (const [options, field, cue] of [
    [{ skillId: 'grand_fireball', projectileStyle: 'fire' }, 'launch', 'fireGrand'],
    [{ skillId: 'haku_water', projectileStyle: 'senbon' }, 'launch', 'waterSplash'],
    [{ projectileStyle: 'fuma', shots: 2 }, 'launch', 'throwMulti'],
    [{ skillId: 'melody_arm', projectileStyle: 'sound' }, 'launch', 'soundPierce'],
    [{ skillId: 'water_prison', projectileStyle: 'water' }, 'impact', 'waterSplash'],
    [{ evadeKind: 'sharingan' }, 'opening', 'sharingan'],
    [{ effect: 'crisis' }, 'opening', 'crisis'],
    [{ effect: 'support', bindTurns: 1 }, 'cast', 'bind'],
    [{ evadeKind: 'substitute' }, 'defense', ['smoke', 'logBounce']],
  ]) assert.deepEqual(resolveBattleSfx(options)[field], cue);
  return '22 首 OST、58 条 SFX、54 个语义键与 68 关双曲配置';
}

export async function runAudioScenarios(page, check) {
  const click = selector => page.locator(selector).click();
  const show = selector => page.locator(selector).waitFor({ state: 'visible', timeout: 5500 });
  const state = () => page.evaluate(() => window.audioProbe.state());
  const board = () => page.evaluate(() => window.audioBattle.debug.inspect());
  const waitBgm = filename => page.waitForFunction(filename => {
    const { bgm, scene } = window.audioProbe.state();
    return bgm.file === filename && bgm.playing && !bgm.muted && bgm.ready &&
      !scene.playing && !window.audioProbe.audio.activeSceneCue;
  }, filename);
  const waitCue = filename => page.waitForFunction(filename => {
    const { bgm, scene } = window.audioProbe.state();
    return scene.file === filename && scene.playing && scene.ready && !scene.muted && !bgm.playing;
  }, filename);
  const playedCue = filename => page.waitForFunction(filename =>
    window.audioProbe.events.some(event => event.type === 'playing' && event.scene.file === filename && event.scene.playing), filename);
  const playedSfx = key => page.waitForFunction(file =>
    window.audioProbe.sounds.some(event => event.file === file), SFX_CUE_MAP[key] ?? key);
  const stopMatch = () => page.evaluate(() => window.audioBattle?.close());

  await check('逐个通过本地 HTTP HEAD 校验 22 首 OST 与 58 条原版音效', async () => {
    const files = await page.evaluate(async names => Promise.all(names.map(async name => {
      const response = await fetch('./assets/audio/' + name, { method: 'HEAD' });
      return [name, response.status, response.headers.get('content-type'), Number(response.headers.get('content-length'))];
    })), audioFiles);
    for (const [name, status, type, length] of files) {
      assert.equal(status, 200, name);
      assert.equal(type, 'audio/mpeg', name);
      assert(length > 0, name);
    }
    return files.length + ' 个音频经本地 HTTP 返回 200';
  });

  await page.evaluate(async () => {
    const { audio } = await import('/src/core/audio.js');
    const flags = { muted: audio.muted, volume: audio.volume };
    const originalPlay = HTMLMediaElement.prototype.play;
    const events = [];
    const overlaps = [];
    const sounds = [];
    const snapshot = media => ({
      file: media.getAttribute('src')?.replace('./assets/audio/', '') ?? null,
      time: media.currentTime,
      playing: !media.paused && !media.ended,
      muted: media.muted,
      ready: media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA,
      volume: media.volume,
      loop: media.loop,
    });
    const state = () => ({
      bgm: snapshot(audio.bgm), scene: snapshot(audio.sceneCue), muted: audio.muted,
      sfx: [...audio.activeSfx].map(snapshot),
    });
    function record(type) {
      const now = { type, ...state() };
      events.push(now);
      const audible = [...watched].filter(media =>
        !media.paused && !media.ended && !media.muted && media.volume > 0 && media.readyState >= 2);
      if (audible.length > 1) overlaps.push({ ...now, audible: audible.map(snapshot) });
    }
    const listen = event => record(event.type);
    const watched = new Set();
    function watch(media) {
      if (!media || watched.has(media)) return;
      watched.add(media);
      for (const name of ['playing', 'pause', 'ended', 'volumechange']) media.addEventListener(name, listen);
    }
    [audio.bgm, audio.previousBgm, audio.sceneCue].forEach(watch);
    HTMLMediaElement.prototype.play = function (...args) {
      if (this === audio.bgm || this === audio.sceneCue) watch(this);
      const pending = originalPlay.apply(this, args);
      if (watched.has(this)) record('play');
      else if (audio.activeSfx.has(this)) {
        const { file } = snapshot(this);
        this.addEventListener('playing', () => sounds.push({ file, ...state() }), { once: true });
      }
      return pending;
    };
    window.audioProbe = {
      audio, state, events, overlaps, sounds,
      close() {
        HTMLMediaElement.prototype.play = originalPlay;
        for (const media of watched) {
          for (const name of ['playing', 'pause', 'ended', 'volumechange']) media.removeEventListener(name, listen);
        }
        audio.stopAll();
        audio.setVolume(flags.volume);
        if (audio.muted !== flags.muted) audio.toggleMute();
        delete window.audioProbe;
      },
    };
  });

  try {
    await check('实播音轨的独占、断点续播、静音和过期清理', async () => {
      await page.evaluate(() => {
        const { audio } = window.audioProbe;
        audio.stopAll();
        audio.setVolume(.68);
        audio.playBgm('ost/006-forest-and-bridge.mp3');
      });
      await waitBgm('ost/006-forest-and-bridge.mp3');
      await page.evaluate(() => { window.audioProbe.audio.bgm.currentTime = 2; });
      await page.waitForFunction(() => window.audioProbe.audio.bgm.currentTime >= 2 && !window.audioProbe.audio.bgm.seeking);

      const requestedAt = await page.evaluate(() => {
        const { audio } = window.audioProbe;
        window.audioProbe.cue = audio.playSceneCue('ost/015-battle-scene-a.mp3', { loop: true });
        return audio.bgm.currentTime;
      });
      await waitCue(OST_TRACKS[15].file);
      // The field continues during download. Bookmark the actual handoff.
      const bookmark = (await state()).bgm.time;
      assert(bookmark >= requestedAt - .08);
      await page.locator('#volume-slider').evaluate(slider => {
        slider.value = '37';
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const volume = await state();
      assert.deepEqual([volume.bgm.volume, volume.scene.volume], [.37, .37]);
      try {
        await click('#btn-sound');
        const muted = await state();
        assert.deepEqual([muted.bgm.volume, muted.scene.volume, muted.muted], [0, 0, true]);
        assert(!muted.bgm.playing);
        assert(Math.abs(muted.bgm.time - bookmark) < .08, '静音按钮的用户手势不能唤醒暂停的地图曲');
        await page.evaluate(() => {
          const { audio, cue } = window.audioProbe;
          audio.stopSceneCue(cue);
        });
        const stopped = await state();
        assert.equal(stopped.scene.file, null);
        assert(!stopped.bgm.playing);
        assert(Math.abs(stopped.bgm.time - bookmark) < .08);
      } finally {
        if ((await state()).muted) await click('#btn-sound');
      }
      await waitBgm('ost/006-forest-and-bridge.mp3');
      assert((await state()).bgm.time >= bookmark - .08);

      await page.evaluate(file => {
        const { audio } = window.audioProbe;
        window.audioProbe.events.length = 0;
        audio.playSceneCue(file);
      }, SCENE_TRACKS.reward);
      await playedCue(SCENE_TRACKS.reward);
      await waitBgm('ost/006-forest-and-bridge.mp3');
      await page.evaluate(() => {
        const { audio } = window.audioProbe;
        window.audioProbe.first = audio.playSceneCue('ost/016-battle-scene-b.mp3', { loop: true });
        window.audioProbe.second = audio.playSceneCue('ost/017-battle-scene-c.mp3', { loop: true });
        audio.stopSceneCue(window.audioProbe.first);
      });
      await waitCue(OST_TRACKS[17].file);
      await page.evaluate(() => window.audioProbe.audio.playBgm('ost/005-briefing.mp3'));
      await waitBgm('ost/005-briefing.mp3');
      await page.evaluate(() => {
        const { audio, second } = window.audioProbe;
        audio.stopSceneCue(second);
        audio.playSceneCue('ost/016-battle-scene-b.mp3', { loop: true });
        audio.stopBgm();
      });
      await page.keyboard.press('Shift');
      assert.deepEqual([(await state()).bgm.file, (await state()).scene.file], [null, null]);
      await page.evaluate(() => {
        const { audio } = window.audioProbe;
        audio.playBgm('ost/006-forest-and-bridge.mp3');
        audio.playSceneCue('ost/017-battle-scene-c.mp3', { loop: true });
        audio.stopAll();
      });
      assert.deepEqual([(await state()).bgm.file, (await state()).scene.file], [null, null]);
      return '原段续播、静音期间不唤醒、自然结束及同通道替换均通过';
    });

    await check('原版音效并行播放、同路径节流、静音和资源释放', async () => {
      await page.evaluate(() => {
        const { audio, sounds } = window.audioProbe;
        sounds.length = 0;
        audio.playBgm('ost/006-forest-and-bridge.mp3');
      });
      await waitBgm(OST_TRACKS[6].file);
      const started = await page.evaluate(() => {
        const { audio } = window.audioProbe;
        const original = audio.playSfx('fireGrand');
        const duplicate = audio.playSfx('sfx/136-effect.mp3');
        audio.setVolume(.32);
        return [Boolean(original), Boolean(duplicate), original.volume, audio.bgm.paused];
      });
      assert.deepEqual(started, [true, false, .32, false]);
      await playedSfx('fireGrand');
      await click('#btn-sound');
      const muted = await state();
      assert(muted.muted && muted.sfx.length > 0 && muted.sfx.every(media => media.volume === 0));
      assert(await page.evaluate(() => !window.audioProbe.audio.playSfx('cancel')));
      assert(!(await page.evaluate(() => window.audioProbe.sounds)).some(event => event.file === SFX_CUE_MAP.cancel));
      await click('#btn-sound');
      assert((await state()).sfx.every(media => media.volume === .32));
      await page.evaluate(() => {
        const { audio } = window.audioProbe;
        audio.stopSfx();
        audio.playSynthSfx('heal');
      });
      await playedSfx('heal');
      await page.waitForFunction(() => window.audioProbe.audio.activeSfx.size === 0);
      await waitBgm(OST_TRACKS[6].file);
      assert(await page.evaluate(() => {
        const { audio } = window.audioProbe;
        const sample = audio.playSfx('smoke');
        audio.stopAll();
        return sample.paused && !sample.hasAttribute('src') && audio.activeSfx.size === 0;
      }));
    });

    async function mount({ defenderHp = 350, dangerous = false, speed = 1, stageId = 8, practice } = {}) {
      await page.evaluate(async ({ defenderHp, dangerous, speed, stageId, practice }) => {
        const { renderBattleScreen } = await import('/src/screens/battleScreen.js');
        const { STAGE_SOUNDTRACK } = await import('/src/data/soundtrackManifest.js');
        const player = (slot, actorId, x, y, skills, gear = []) => ({
          slot, actorId, x, y, facing: 1, level: 20, skills, gear,
          params: { hp: dangerous ? 3 : 320, chakra: 8, attack: 30, defense: 24, move: 3 },
        });
        const stage = {
          id: stageId, free: true, bgm: STAGE_SOUNDTRACK[stageId].fieldFile, mapId: 1, mapImage: './assets/art/map-1.webp',
          playerUnits: practice === 'defense' ? [player(0, 7, 5, 6, ['substitute'])]
            : practice === 'utility' ? [player(0, 3, 4, 5, ['heal']), player(1, 3, 5, 5, ['dispel']), player(2, 1, 3, 5, ['combo'], ['pill'])]
              : dangerous ? [player(0, 3, 5, 6, ['combo'])] : [
            player(0, 1, 3, 5, ['shadow_clone']), player(1, 2, 4, 6, ['fireball']), player(2, 7, 6, 7, ['sharingan','chidori']),
          ],
          enemies: [{
            actorId: dangerous ? 36 : 30, x: 6, y: 6, level: 20, aiType: dangerous || practice === 'defense' ? 'chase' : 'flee',
            params: { hp: defenderHp, chakra: 0, attack: dangerous ? 70 : 30, move: 0 },
          }],
          chests: [{ x: 3, y: 6, rewards: ['pill'] }],
        };
        const match = window.audioBattle = {};
        const random = Math.random;
        Math.random = () => 0;
        const cleanup = renderBattleScreen({
          uiLayer: document.getElementById('ui-layer'), canvas: document.getElementById('game-canvas'),
          stage, gameState: { party: [], flags: {} },
          mapData: { width: 10, height: 13, terrainRows: Array.from({ length: 13 }, () => Array(10).fill(0)) },
          getSpeed: () => speed, setSpeed: () => {},
          onRestart: () => {}, onRetreat: () => {},
          onVictory: result => { match.outcome = 'victory'; match.outcomeCue = result.outcomeCue; },
          onDefeat: cue => { match.outcome = 'defeat'; match.outcomeCue = cue; },
          registerDebug: debug => { match.debug = debug; },
        });
        match.close = () => {
          cleanup();
          if (match.outcomeCue) window.audioProbe.audio.stopSceneCue(match.outcomeCue);
          Math.random = random;
          delete window.audioBattle;
        };
      }, { defenderHp, dangerous, speed, stageId, practice });
      await page.waitForFunction(() => window.audioBattle.debug.inspect().mode === 'browse');
      await waitBgm(STAGE_SOUNDTRACK[stageId].fieldFile);
    }

    async function cell(x, y) {
      const { camera } = await board();
      const rect = await page.locator('#game-canvas').boundingBox();
      const px = rect.x + ((x + .5) * camera.tileWidth - camera.x) / camera.width * rect.width;
      const py = rect.y + ((y + .5) * camera.tileHeight - camera.y) / camera.height * rect.height;
      await page.mouse.click(px, py);
    }

    async function skill(x, y, name, tx, ty, confirm = true) {
      await cell(x, y);
      await click('#act-skills');
      await click('[data-use-skill="' + name + '"]');
      if (name === 'fireball') await click('#chain-skip');
      await cell(tx, ty);
      if (name === 'shadow_clone') await click('[data-clone-choice="no"]');
      if (confirm) await cell(tx, ty);
    }

    await check('实战开眼独占音轨，正常结束、Z 跳过和撤离清理', async () => {
      try {
        await mount();
        await skill(3, 5, 'shadow_clone', 3, 4, false);
        await show('#modal-layer [data-phase="eye"]');
        await waitCue(OST_TRACKS[17].file);
        assert((await state()).scene.loop);
        const paused = (await state()).bgm.time;
        await show('#face-confirm');
        await waitBgm('ost/006-forest-and-bridge.mp3');
        await playedSfx('smoke');
        await playedSfx('battleBanner');
        assert((await state()).bgm.time >= paused - .08);
        await click('#face-confirm');

        await skill(4, 6, 'fireball', 6, 6);
        await show('#modal-layer [data-phase="eye"]');
        await waitCue('ost/017-battle-scene-c.mp3');
        const skippedAt = (await state()).bgm.time;
        await page.keyboard.press('z');
        await waitBgm('ost/006-forest-and-bridge.mp3');
        assert((await state()).bgm.time >= skippedAt - .08);
        await show('#modal-layer [data-phase="resolve"]');
        await show('#face-confirm');
        await playedSfx('fire');
        await click('#face-confirm');

        await cell(6, 7);
        await click('#act-skills');
        assert(await page.locator('[data-use-skill="chidori"]').isDisabled());
        await click('[data-use-skill="sharingan"]');
        await click('[data-chain-skill="chidori"]');
        await cell(6, 6);
        await cell(6, 6);
        await show('#modal-layer [data-phase="eye"]');
        await waitCue('ost/017-battle-scene-c.mp3');
        await playedSfx('lightning');
        assert(await page.evaluate(file => window.audioProbe.sounds.some(event =>
          event.file === file && event.scene.playing && !event.bgm.playing), SFX_CUE_MAP.lightning));
        await page.evaluate(() => {
          window.audioBattle.close();
          window.audioProbe.audio.playBgm('ost/002-hub.mp3');
        });
        await waitBgm('ost/002-hub.mp3');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const after = await state();
        assert.equal(after.bgm.file, 'ost/002-hub.mp3');
        assert.equal(after.scene.file, null);
      } finally {
        await stopMatch();
      }
      return '影分身、火遁、雷切实际播放；跳过在后续打击动画结束前恢复地图曲';
    });

    await check('不同关卡原声切入并在循环点回跳', async () => {
      for (const stageId of [45, 1]) {
        try {
          await mount({ stageId });
          await skill(3, 5, 'shadow_clone', 3, 4, false);
          const { battleCueId, battleCueFile, fieldFile } = STAGE_SOUNDTRACK[stageId];
          await waitCue(battleCueFile);
          assert((await state()).scene.loop);
          if (battleCueId === 16) {
            const track = OST_TRACKS[battleCueId];
            await page.evaluate(({ loopStart, loopPeriod }) => {
              window.audioProbe.audio.sceneCue.currentTime = loopStart + loopPeriod + .05;
            }, track);
            await page.waitForFunction(() => {
              const { scene } = window.audioProbe.state();
              return scene.playing && scene.time < .75;
            });
          }
          await page.keyboard.press('z');
          await waitBgm(fieldFile);
        } finally {
          await stopMatch();
        }
      }
    });

    await check('踩开宝箱及休息播放原声，胜负结束清理', async () => {
      try {
        await mount({ speed: 4 });
        await page.evaluate(() => { window.audioProbe.events.length = 0; });
        await cell(3, 5);
        await click('#act-move');
        await cell(3, 6);
        await playedSfx('chest');
        await show('#act-rest');
        assert((await board()).chests[0].opened);
        await waitBgm('ost/006-forest-and-bridge.mp3');
        await click('#act-rest');
        await playedSfx('rest');
        const uninterrupted = await page.evaluate(() => window.audioProbe.events.every(event => !event.scene.playing && event.type !== 'pause'));
        assert(uninterrupted, '开箱与休息不能暂停当前地图曲或启动场景音轨');
        await page.evaluate(() => window.audioBattle.debug.victory());
        await page.waitForFunction(() => window.audioBattle.outcome === 'victory');
        await waitCue(SCENE_TRACKS.victory);
        assert.deepEqual([(await state()).bgm.file, (await state()).scene.loop], [null, false]);
      } finally {
        await stopMatch();
      }
      try {
        await mount({ dangerous: true, speed: 4, stageId: 107 });
        await page.evaluate(() => { window.audioProbe.events.length = 0; });
        await click('#btn-end-turn');
        await page.waitForFunction(() => window.audioBattle.outcome === 'defeat');
        assert(!await page.evaluate(file => window.audioProbe.events.some(event =>
          event.scene.playing && event.scene.file === file), OST_TRACKS[18].file), '短普攻应延续地图曲');
        await waitCue(SCENE_TRACKS.gameOver);
        assert.deepEqual([(await state()).bgm.file, (await state()).scene.loop], [null, false]);
      } finally {
        await stopMatch();
      }
      return '开箱、休息和短普攻维持地图曲，胜利及 GAME OVER 短乐只播放一次';
    });

    await check('替身木桩、医疗、解术与兵粮丸实播原版音效', async () => {
      try {
        await mount({ speed: 4, practice: 'defense' });
        await page.evaluate(() => { window.audioProbe.sounds.length = 0; });
        await cell(5, 6);
        await click('#act-end');
        await page.locator('[name="face-defense"][value="substitute"]').check();
        assert(!(await page.evaluate(() => window.audioProbe.sounds)).some(item => item.file.endsWith('131-effect.mp3')));
        await click('#face-confirm');
        await playedSfx('logBounce');
        await playedSfx('smoke');
        await page.waitForFunction(() => window.audioBattle.debug.inspect().mode === 'substitutePlace');
        await cell(5, 5);
        await page.waitForFunction(() => window.audioBattle.debug.inspect().round === 2);
      } finally {
        await stopMatch();
      }
      try {
        await mount({ speed: 4, practice: 'utility' });
        await page.evaluate(() => { window.audioProbe.sounds.length = 0; window.audioProbe.events.length = 0; });
        await skill(4, 5, 'heal', 3, 5, false);
        await playedSfx('heal');
        await click('#face-confirm');
        await page.evaluate(() => { window.audioProbe.sounds.length = 0; });
        await skill(5, 5, 'dispel', 5, 5, false);
        await playedSfx('dispel');
        await click('#face-confirm');
        await cell(3, 5);
        await click('#act-skills');
        await click('[data-use-tool="0"]');
        await cell(3, 5);
        await playedSfx('pill');
        assert(await page.evaluate(() => window.audioProbe.events.every(event => !event.scene.playing && event.type !== 'pause')));
      } finally {
        await stopMatch();
      }
      return '木桩与烟雾在受击时出现，医疗、解与兵粮丸均维持地图曲播放';
    });

    await check('音乐鉴赏 58 条逐一实播，菜单确认取消反馈与 OST 并行', async () => {
      await page.evaluate(async () => {
        const { openMusicScreen } = await import('/src/screens/musicScreen.js');
        openMusicScreen({ uiLayer: document.getElementById('ui-layer'), onBack: () => {} });
        window.audioProbe.sounds.length = 0;
      });
      await click('[data-song-id="1"]');
      await waitBgm(OST_TRACKS[1].file);
      await playedSfx('confirm');
      await click('[data-music-tab="sfx"]');
      assert.equal(await page.locator('[data-sfx-id]').count(), 58);
      for (const track of sfx) {
        const button = page.locator(`[data-sfx-id="${track.id}"]`);
        assert.equal(await button.innerText(), `${track.id} · ${track.label}`);
        await button.click();
        await playedSfx(track.file);
      }
      const samples = await page.evaluate(() => window.audioProbe.sounds.filter(item => item.bgm.playing && !item.scene.file).map(item => item.file));
      assert(sfx.every(track => samples.includes(track.file)), '所有音效均应与同一 OST 并行');
      await click('[data-music-tab="ost"]');
      assert.equal(await page.locator('[data-song-id="1"]').getAttribute('aria-pressed'), 'true');
      await page.evaluate(() => { window.audioProbe.sounds.length = 0; });
      await click('#music-back');
      await playedSfx('cancel');
    });

    await check('地图 BGM 与战斗演出音轨全程独占', async () => {
      const { overlaps, events } = await page.evaluate(() => {
        const { overlaps, events } = window.audioProbe;
        return { overlaps, events };
      });
      assert.deepEqual(overlaps, []);
      assert(events.every(({ bgm, scene }) => ![bgm.file, scene.file].includes('title-idle-demo.mp3')));
      return '原生媒体 play / playing 及暂停事件均无双轨同时播放';
    });
  } finally {
    await stopMatch();
    await page.evaluate(() => window.audioProbe.close());
  }
}
