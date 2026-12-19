import { audio } from '../core/audio.js';
import { OST_TRACKS } from '../data/soundtrackManifest.js';
import { SFX_TRACKS } from '../data/sfxManifest.js';

const TRACKS = Object.values(OST_TRACKS);
const category = { bgm: '背景乐', 'battle-cues': '战斗演出', jingles: '短乐' };

export function openMusicScreen({ uiLayer, onBack }) {
  audio.stopBgm();
  uiLayer.innerHTML = `
    <section class="catalog-screen">
      <header class="gba-panel gba-panel-title">
        <span>音乐鉴赏</span>
        <button type="button" id="music-back">返回</button>
      </header>
      <div class="gba-panel catalog-totals">
        <span id="music-status" role="status">选择曲目试听</span>
        <button type="button" id="music-stop" disabled>停止</button>
      </div>
      <div class="catalog-tabs" role="group" aria-label="试听分类">
        <button type="button" data-music-tab="ost" class="catalog-active" aria-pressed="true">原声音乐（22 首）</button>
        <button type="button" data-music-tab="sfx" aria-pressed="false">原版音效（58 条）</button>
      </div>
      <div class="gba-panel gba-menu catalog-scroll" id="music-ost-list">
        ${TRACKS.map(({ id, file, kind, name }) =>
          `<button type="button" class="gba-menu-item" data-track="${file}" data-song-id="${id}" aria-pressed="false">${String(id).padStart(3, '0')} · ${category[kind]} · ${name}</button>`
        ).join('')}
      </div>
      <div class="gba-panel gba-menu catalog-scroll" id="music-sfx-list" hidden>
        ${Object.values(SFX_TRACKS).map(({ id, label }) =>
          `<button type="button" class="gba-menu-item" data-sfx-id="${id}" aria-pressed="false">${id} · ${label}</button>`
        ).join('')}
      </div>
    </section>`;
  const status = uiLayer.querySelector('#music-status');
  const stop = uiLayer.querySelector('#music-stop');
  const tracks = uiLayer.querySelectorAll('[data-track]');
  const tabs = uiLayer.querySelectorAll('[data-music-tab]');
  const ostList = uiLayer.querySelector('#music-ost-list');
  const sfxList = uiLayer.querySelector('#music-sfx-list');
  let previewButton;
  let selection;

  for (const tab of tabs) {
    tab.onclick = () => {
      ostList.hidden = tab.dataset.musicTab !== 'ost';
      sfxList.hidden = tab.dataset.musicTab !== 'sfx';
      for (const button of tabs) {
        button.classList.toggle('catalog-active', button === tab);
        button.setAttribute('aria-pressed', String(button === tab));
      }
    };
  }

  function clearPreview() {
    previewButton?.classList.remove('active');
    previewButton?.setAttribute('aria-pressed', 'false');
    previewButton = null;
  }

  for (const button of sfxList.querySelectorAll('[data-sfx-id]')) {
    button.onclick = () => {
      if (previewButton === button) return;
      audio.stopSfx();
      clearPreview();
      const preview = audio.playSfx(SFX_TRACKS[button.dataset.sfxId].file);
      if (!preview) return;
      previewButton = button;
      button.classList.add('active');
      button.setAttribute('aria-pressed', 'true');
      for (const event of ['ended', 'error', 'abort']) {
        preview.addEventListener(event, () => { if (previewButton === button && !audio.activeSfx.has(preview)) clearPreview(); }, { once: true });
      }
    };
  }

  function reset() {
    selection = null;
    audio.stopBgm();
    tracks.forEach(button => { button.classList.remove('active'); button.setAttribute('aria-pressed', 'false'); });
    status.textContent = '选择曲目试听';
    stop.disabled = true;
  }
  stop.onclick = reset;
  uiLayer.querySelector('#music-back').onclick = () => {
    if (previewButton) {
      audio.stopSfx();
      clearPreview();
    }
    reset();
    onBack();
  };
  for (const track of tracks) {
    track.onclick = () => {
      const song = OST_TRACKS[track.dataset.songId];
      const request = {};
      selection = request;
      if (song.loop) audio.playBgm(song.file);
      else {
        audio.stopBgm();
        audio.playSceneCue(song.file).finished.then(() => { if (selection === request) reset(); });
      }
      tracks.forEach(button => {
        const playing = button === track;
        button.classList.toggle('active', playing);
        button.setAttribute('aria-pressed', String(playing));
      });
      status.textContent = '正在播放 · ' + track.textContent;
      stop.disabled = false;
    };
  }
}
