import { OST_TRACKS } from '../data/soundtrackManifest.js';
import { SFX_CUE_MAP } from '../data/sfxManifest.js';

const soundtrack = new Map(Object.values(OST_TRACKS).map(track => [track.file, track]));
const trackUrl = filename => `./assets/audio/${filename}`;

function unload(media) {
  media.pause();
  media.removeAttribute('src');
  media.load();
}

function repeatSoundtrack(media, filename) {
  if (!media.loop || media.paused || media.seeking) return;
  const track = soundtrack.get(filename);
  if (!track?.loopPeriod) return;
  const end = track.loopStart + track.loopPeriod;
  if (media.currentTime >= end && end < media.duration) {
    media.currentTime = track.loopStart + (media.currentTime - end) % track.loopPeriod;
  }
}

/**
 * 音频与音量控制管理器（彻底防止 BGM 重叠 + 音量持久化）
 */
class AudioManager {
  constructor() {
    this.bgm = this._makeBgm();
    this.previousBgm = null;
    this.tracks = new Map();
    this.pendingBattleMusic = null;
    this.retryTimer = null;
    this.retryCount = 0;
    this.sceneCue = new Audio();
    this.sceneCue.preload = 'auto';
    this.preparedScene = null;
    this.activeSceneCue = null;
    this.currentBgmName = null;
    this.activeSfx = new Set();
    this.sfxLastPlayed = new Map();
    this.muted = false;
    this.volume = 0.75;
    try {
      const value = localStorage.getItem('konoha_web_volume');
      const saved = value === null ? NaN : Number(value);
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 1) {
        this.volume = saved;
      }
      this.muted = localStorage.getItem('konoha_web_muted') === '1';
    } catch {}
    this.bgm.volume = this.effectiveVolume;
    this.sceneCue.volume = this.effectiveVolume;
    this.sceneCue.addEventListener('timeupdate', () => repeatSoundtrack(this.sceneCue, this.activeSceneCue?.filename));
    this.sceneCue.addEventListener('ended', () => {
      if (this.activeSceneCue && this.sceneCue.ended
          && this.sceneCue.getAttribute('src') === this.activeSceneCue.src) {
        this.stopSceneCue();
      }
    });
    this.sceneCue.addEventListener('error', () => {
      if (this.activeSceneCue && this.sceneCue.error
          && this.sceneCue.getAttribute('src') === this.activeSceneCue.src) {
        this.stopSceneCue();
      }
    });
    this.sceneCue.addEventListener('waiting', () => {
      if (this.activeSceneCue?.started && this.currentBgmName && !this.sceneCue.seeking &&
          this.sceneCue.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) this.stopSceneCue();
    });
    const resume = () => this._resumeBgm();
    // A touch pointerdown is not an activation in all mobile browsers.
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      window.addEventListener(event, resume, { capture: true, passive: true });
    }
    window.addEventListener('pageshow', resume);
    window.addEventListener('online', () => this._recoverBgm());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this._recoverBgm();
    });
  }

  get effectiveVolume() {
    return this.muted ? 0 : this.volume;
  }

  setVolume(val01) {
    this.volume = Math.max(0, Math.min(1, val01));
    if (this.volume > 0 && this.muted) this.muted = false;
    if (this.volume === 0) this.muted = true;
    this._sync();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted && this.volume === 0) this.volume = 0.5;
    this._sync();
    return this.muted;
  }

  _sync() {
    for (const media of [this.bgm, this.previousBgm, this.sceneCue, ...this.activeSfx]) {
      if (!media) continue;
      media.volume = this.effectiveVolume;
      media.muted = this.muted || (media === this.bgm && Boolean(this.previousBgm)) ||
        (media === this.sceneCue && this.currentBgmName && !this.activeSceneCue?.started);
    }
    try {
      localStorage.setItem('konoha_web_volume', String(this.volume));
      localStorage.setItem('konoha_web_muted', this.muted ? '1' : '0');
    } catch {}
    this._resumeBgm();
  }

  _makeBgm() {
    const media = new Audio();
    media.preload = 'auto';
    media.loop = true;
    media.addEventListener('timeupdate', () => repeatSoundtrack(media, media.dataset.track));
    media.addEventListener('playing', () => {
      if (media !== this.bgm || media.paused || !this.currentBgmName) return;
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.retryCount = 0;
      // The previous song covers network and decode time, never the new song itself.
      this.previousBgm?.pause();
      this.previousBgm = null;
      media.muted = this.muted;
      this._warmBattleMusic();
    });
    for (const event of ['error', 'waiting', 'stalled']) {
      media.addEventListener(event, () => this._scheduleRecovery(media));
    }
    return media;
  }

  _scheduleRecovery(media) {
    if (media !== this.bgm || !this.currentBgmName || this.activeSceneCue?.started || !this.effectiveVolume ||
        navigator.onLine === false || this.retryCount >= 4) return;
    if (media.error) clearTimeout(this.retryTimer);
    else if (this.retryTimer) return;
    const position = media.currentTime;
    const delay = Math.min(30000, (media.error ? 500 : 6000) * 2 ** this.retryCount);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (media !== this.bgm || document.hidden) return;
      // Buffered samples can still advance the clock after a network error.
      // Only a temporary wait can be cleared by that progress alone.
      if (!media.error && media.currentTime > position) return;
      this._recoverBgm();
    }, delay);
  }

  _recoverBgm() {
    if (!this.effectiveVolume || navigator.onLine === false) return;
    if (this.activeSceneCue?.started) return this._resumeBgm();
    if (!this.currentBgmName) return;
    const media = this.bgm;
    if (media.error || (!media.paused && media.readyState < HTMLMediaElement.HAVE_FUTURE_DATA)) {
      const position = media.currentTime;
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.retryCount++;
      media.load();
      if (position > 0) media.currentTime = position;
    }
    this._resumeBgm();
  }

  _resumeBgm() {
    if (!this.effectiveVolume) return;
    const cue = this.activeSceneCue;
    if (cue?.started) {
      if (this.sceneCue.paused && !this.sceneCue.ended) {
        this.sceneCue.play().catch(() => this.stopSceneCue(cue));
      }
      return;
    }
    const media = this.bgm;
    // A cut-in can finish before the next field song has buffered.
    if (this.previousBgm?.paused) this.previousBgm.play().catch(() => {});
    if (!this.currentBgmName) return;
    if (media.error) {
      if (!this.retryTimer) this._scheduleRecovery(media);
      return;
    }
    if (!media.paused) return;
    media.play().catch(error => {
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') this._scheduleRecovery(media);
    });
  }

  // Let the current music start before competing for bandwidth with the next scene.
  prepareBattleMusic(field, cue) {
    if (navigator.connection?.saveData) return;
    this.pendingBattleMusic = { field, cue };
    this._warmBattleMusic();
  }

  _warmBattleMusic() {
    if (!this.pendingBattleMusic || !this.effectiveVolume || this.previousBgm ||
        this.bgm.paused || this.bgm.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return;
    const { field, cue } = this.pendingBattleMusic;
    this.pendingBattleMusic = null;
    if (field && field !== this.currentBgmName) this._track(field);
    this.prepareSceneCue(cue);
  }

  // Reuse the last few native players, including the exact one warmed in the briefing.
  _track(filename) {
    let media = this.tracks.get(filename);
    if (!media) {
      media = this.bgm.hasAttribute('src') ? this._makeBgm() : this.bgm;
      media.dataset.track = filename;
      media.preload = this.effectiveVolume ? 'auto' : 'none';
      media.src = trackUrl(filename);
    }
    this.tracks.delete(filename);
    this.tracks.set(filename, media);
    if (this.tracks.size > 4) {
      for (const [name, old] of this.tracks) {
        if (old === this.bgm || old === this.previousBgm || old === media) continue;
        this.tracks.delete(name);
        unload(old);
        break;
      }
    }
    return media;
  }

  playBgm(filename) {
    if (!filename) return;
    this.leavingBattle = false;
    this.pendingBattleMusic = null;
    this.stopSceneCue(undefined, { resumeBgm: false });
    if (this.currentBgmName !== filename) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.retryCount = 0;
      const current = this.bgm;
      const next = this._track(filename);
      if (next !== current) {
        if (!current.paused && !current.muted && current.readyState >= 2) this.previousBgm = current;
        else if (current.readyState < HTMLMediaElement.HAVE_CURRENT_DATA && current.dataset.track === this.currentBgmName) {
          // A skipped title or dialogue has no buffered audio worth keeping.
          this.tracks.delete(this.currentBgmName);
          unload(current);
        } else current.pause();
      }
      if (next === this.previousBgm) this.previousBgm = null;
      this.currentBgmName = filename;
      this.bgm = next;
      next.volume = this.effectiveVolume;
      next.muted = this.muted || Boolean(this.previousBgm);
      if (next.error) next.load();
    }
    this._resumeBgm();
  }

  _stopField() {
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.currentBgmName = null;
    this.pendingBattleMusic = null;
    this.previousBgm?.pause();
    this.previousBgm = null;
    this.tracks.delete(this.bgm.dataset.track);
    unload(this.bgm);
  }

  stopBgm() {
    this.stopSceneCue(undefined, { resumeBgm: false });
    this._stopField();
    this.preparedScene = null;
    if (this.sceneCue.hasAttribute('src')) unload(this.sceneCue);
  }

  leaveBattle() {
    this.preparedScene = null;
    this.pendingBattleMusic = null;
    this.stopSceneCue();
    if (this.sceneCue.hasAttribute('src')) unload(this.sceneCue);
    // The next screen is mounted synchronously. Give it the current music
    // for a handoff, but leave no player running after a standalone teardown.
    this.leavingBattle = true;
    queueMicrotask(() => { if (this.leavingBattle) this.stopBgm(); });
  }

  prepareSceneCue(filename) {
    if (!filename || !this.effectiveVolume || this.activeSceneCue || navigator.connection?.saveData) return;
    const src = trackUrl(filename);
    this.preparedScene = src;
    if (this.sceneCue.getAttribute('src') !== src) this.sceneCue.src = src;
    else if (this.sceneCue.error) this.sceneCue.load();
  }

  playSceneCue(filename, { loop = false, maxWait = 5000, endField = false } = {}) {
    if (!filename) return null;
    this.stopSceneCue();
    if (endField) {
      this.preparedScene = null;
      this.pendingBattleMusic = null;
    }

    let finish;
    const finished = new Promise(resolve => { finish = resolve; });
    const src = trackUrl(filename);
    const cue = { filename, src, started: false, finished, finish };
    this.activeSceneCue = cue;
    const media = this.sceneCue;
    media.loop = loop;
    media.volume = this.effectiveVolume;
    media.muted = this.muted || Boolean(this.currentBgmName);
    if (media.getAttribute('src') !== src) media.src = src;
    else if (media.error) media.load();

    cue.start = () => {
      if (this.activeSceneCue !== cue || cue.started || media.paused) return;
      clearTimeout(cue.timeout);
      cue.started = true;
      if (endField) this._stopField();
      else {
        this.bgm.pause();
        this.previousBgm?.pause();
      }
      media.muted = this.muted;
    };
    // Some mobile browsers only fetch data after play(). Hand over on actual
    // playback so a blocked, slow or skipped cut-in never silences the field.
    media.addEventListener('playing', cue.start, { once: true });
    // The results screen owns its stall timer, starting when its controls appear.
    if (this.currentBgmName && !endField) cue.timeout = setTimeout(() => this.stopSceneCue(cue), maxWait);
    media.play().catch(() => this.stopSceneCue(cue));
    return cue;
  }

  stopSceneCue(cue = this.activeSceneCue, { resumeBgm = true } = {}) {
    if (!cue || cue !== this.activeSceneCue) return;
    this.activeSceneCue = null;
    clearTimeout(cue.timeout);
    this.sceneCue.removeEventListener('playing', cue.start);
    this.sceneCue.pause();
    this.sceneCue.loop = false;
    if (this.preparedScene !== cue.src || this.sceneCue.error) unload(this.sceneCue);
    if (resumeBgm) this._resumeBgm();
    cue.finish();
  }

  stopSfx() {
    for (const sfx of this.activeSfx) this._releaseSfx(sfx);
    this.sfxLastPlayed.clear();
  }

  stopAll() {
    this.stopBgm();
    for (const media of this.tracks.values()) unload(media);
    this.tracks.clear();
    this.stopSfx();
  }

  _releaseSfx(sfx) {
    if (!this.activeSfx.delete(sfx)) return;
    unload(sfx);
  }

  playSfx(fileOrKey) {
    if (!fileOrKey || this.effectiveVolume <= 0) return;
    const filename = Object.hasOwn(SFX_CUE_MAP, fileOrKey) ? SFX_CUE_MAP[fileOrKey] : fileOrKey;
    if (!/^[\w/-]+\.mp3$/i.test(filename) || filename.startsWith('/')) return;
    const now = performance.now();
    for (const [name, started] of this.sfxLastPlayed) {
      if (now - started >= 40) this.sfxLastPlayed.delete(name);
    }
    if (this.sfxLastPlayed.has(filename)) return;
    this.sfxLastPlayed.set(filename, now);
    const sfx = new Audio(trackUrl(filename));
    sfx.volume = this.effectiveVolume;
    this.activeSfx.add(sfx);
    const cleanup = () => this._releaseSfx(sfx);
    sfx.addEventListener('ended', cleanup, { once: true });
    sfx.addEventListener('error', cleanup, { once: true });
    sfx.play().catch(cleanup);
    return sfx;
  }

  playSynthSfx(kind = 'smoke') {
    return this.playSfx(kind === 'heal' ? 'heal' : 'smoke');
  }
}

export const audio = new AudioManager();
