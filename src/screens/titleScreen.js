import { ACTORS } from '../data/actors.js';
import { MENU_CHARACTER_ART, TITLE_ASSETS } from '../data/uiAssetManifest.js';
import { OST_TRACKS, SCENE_TRACKS } from '../data/soundtrackManifest.js';
import { hasAnySave, loadAllSaves, readBattleSuspend } from '../core/storage.js';
import { openSaveModal } from './saveModal.js';
import { audio } from '../core/audio.js';
import { openCollectionScreen } from './collectionScreen.js';
import { openMusicScreen } from './musicScreen.js';
import { profileArt, profilePortrait } from './actorArt.js';
import { loadCutinRecord } from './battleAssets.js';
import { animateAtSpeed, CUTIN_PHASES, drawCutin } from './battleStage.js';

const IDLE_DEMOS = [
  [1, '鸣人 · 影分身术'], [5, '漩涡鸣人连弹'], [6, '鸣人 · 九尾的查克拉'],
  [11, '佐助 · 火遁·豪火球'], [12, '佐助 · 火遁·凤仙火'], [9, '佐助 · 写轮眼'],
  [17, '小樱 · 内樱爆发'], [25, '卡卡西 · 雷切'], [24, '卡卡西 · 千年杀'],
  [34, '小李 · 木叶烈风'], [42, '小李 · 里莲华'], [46, '我爱罗 · 砂盾'],
  [58, '再不斩 · 水遁·水龙弹'], [62, '白 · 魔镜冰晶'], [61, '白 · 千杀水翔'],
  [74, '大蛇丸 · 软体改造'],
];
const TITLE_ART = Object.values(MENU_CHARACTER_ART);

export function renderTitleScreen({ uiLayer, canvas, gameState, onNewGame, onLoadGame, onResumeBattle, freeModeStartLevel, onStartFreeMode, onSquadMatch, returnToExtras }) {
  const ctx = canvas.getContext('2d');
  let idleTimer;
  let artTimer;
  let generation = 0;
  let stage = 'cover';
  let demoIndex = 0;
  let artIndex = 0;

  const stopTimers = () => {
    clearTimeout(idleTimer);
    clearInterval(artTimer);
    generation++;
  };

  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    if (stage === 'cover' || stage === 'menu') {
      idleTimer = setTimeout(() => {
        if (document.getElementById('modal-layer').hidden) startIdleDemo();
        else resetIdleTimer();
      }, 9000);
    }
  };

  const titleArtwork = () => `
    <img class="title-logo" src="${TITLE_ASSETS.logo}" alt="火影忍者">
    <span class="title-character-gallery" aria-hidden="true">
      ${TITLE_ART.map((src, index) => `<img class="title-character" src="${src}" alt="" data-current="${index === artIndex}">`).join('')}
    </span>
    <img class="title-footer" src="${TITLE_ASSETS.footer}" alt="版权信息">
  `;

  const startTitleArtwork = () => {
    const portraits = uiLayer.querySelectorAll('.title-character');
    artTimer = setInterval(() => {
      portraits[artIndex].dataset.current = 'false';
      artIndex = (artIndex + 1) % TITLE_ART.length;
      portraits[artIndex].dataset.current = 'true';
    }, 2800);
    loadCutinRecord(IDLE_DEMOS[demoIndex][0]);
    resetIdleTimer();
  };

  const renderCover = () => {
    audio.playBgm(SCENE_TRACKS.title);
    stage = 'cover';
    stopTimers();

    uiLayer.innerHTML = `
      <button type="button" id="title-cover" class="title-screen title-cover" aria-label="进入游戏菜单">
        ${titleArtwork()}
        <span class="title-prompt">
          <strong>点击开始</strong>
          <span>Enter / Z · 9 秒无操作播放奥义</span>
        </span>
      </button>
    `;

    uiLayer.querySelector('#title-cover').onclick = () => renderMenu();
    startTitleArtwork();
  };

  const renderMenu = () => {
    audio.playBgm(SCENE_TRACKS.title);
    stage = 'menu';
    stopTimers();
    const canContinue = hasAnySave();

    uiLayer.innerHTML = `
      <div class="title-screen title-screen--menu">
        ${titleArtwork()}
        <div class="gba-panel gba-menu title-menu">
          <button type="button" class="gba-menu-item active" id="title-new">开始新游戏</button>
          <button type="button" class="gba-menu-item" id="title-free">从自由模式开始</button>
          <button type="button" class="gba-menu-item" id="title-load" ${canContinue ? '' : 'disabled'}>继续游戏</button>
          ${onResumeBattle && readBattleSuspend() ? '<button type="button" class="gba-menu-item" id="title-resume-battle">继续中断战斗</button>' : ''}
          <button type="button" class="gba-menu-item" id="title-dex">人物图鉴</button>
          <button type="button" class="gba-menu-item" id="title-music">音乐鉴赏</button>
          <button type="button" class="gba-menu-item" id="title-back-cover">返回封面</button>
        </div>
        ${onSquadMatch ? `<button type="button" class="title-extra" id="title-control">
          <small>附加内容</small><strong>三对三 · 夺阵</strong>
        </button>` : ''}
      </div>
    `;

    uiLayer.querySelector('#title-new').onclick = () => {
      cleanup();
      onNewGame();
    };
    const freeButton = uiLayer.querySelector('#title-free');
    freeButton.onclick = () => {
      const modal = document.getElementById('modal-layer');
      modal.innerHTML = `
        <section class="gba-panel title-start-dialog" role="dialog" aria-modal="true" aria-labelledby="title-free-heading" aria-describedby="title-free-note">
          <div class="gba-panel-title" id="title-free-heading">从自由模式开始</div>
          <p id="title-free-note">初始队员为 ${freeModeStartLevel} 级。剧情从死之森击败大蛇丸后接续，下一关是「音忍来袭」。</p>
          <div class="gba-menu">
            <button type="button" class="gba-menu-item" id="title-free-close">取消</button>
            <button type="button" class="gba-menu-item" id="title-free-confirm">进入自由模式</button>
          </div>
        </section>`;
      modal.hidden = false;
      const close = () => {
        modal.hidden = true;
        modal.replaceChildren();
        freeButton.focus();
      };
      const cancel = modal.querySelector('#title-free-close');
      cancel.onclick = close;
      cancel.focus();
      modal.querySelector('#title-free-confirm').onclick = () => {
        close();
        onStartFreeMode();
      };
    };
    uiLayer.querySelector('#title-load').onclick = () => {
      openSaveModal({
        mode: 'load',
        gameState,
        onLoadGame: (loaded, slot) => {
          cleanup();
          onLoadGame(loaded, slot);
        },
      });
    };
    const resume = uiLayer.querySelector('#title-resume-battle');
    if (resume) resume.onclick = () => onResumeBattle(readBattleSuspend());
    uiLayer.querySelector('#title-dex').onclick = openEncyclopedia;
    uiLayer.querySelector('#title-music').onclick = () => {
      stage = 'music';
      stopTimers();
      openMusicScreen({ uiLayer, onBack: renderMenu });
    };
    uiLayer.querySelector('#title-back-cover').onclick = renderCover;
    const extra = uiLayer.querySelector('#title-control');
    if (extra) extra.onclick = onSquadMatch;
    startTitleArtwork();
  };

  const startIdleDemo = async () => {
    stage = 'demo';
    stopTimers();
    const playback = generation;
    const alive = () => stage === 'demo' && generation === playback;
    audio.stopSfx?.();
    audio.playBgm(OST_TRACKS[15].file);
    ctx.fillStyle = '#090e16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const overlay = document.createElement('button');
    overlay.type = 'button';
    overlay.id = 'demo-overlay';
    overlay.className = 'title-demo';
    overlay.innerHTML = '<span>点击或按键返回</span>';
    overlay.onclick = renderCover;
    uiLayer.replaceChildren(overlay);

    while (alive()) {
      const [recordId, title] = IDLE_DEMOS[demoIndex];
      const layers = loadCutinRecord(recordId);
      demoIndex = (demoIndex + 1) % IDLE_DEMOS.length;
      loadCutinRecord(IDLE_DEMOS[demoIndex][0]);
      await Promise.allSettled([...new Set(Object.values(layers).filter(Boolean))].map(image => image.decode()));
      if (!alive()) return;
      overlay.dataset.record = recordId;
      overlay.setAttribute('aria-label', title + ' · 返回封面');
      for (const [phase, duration] of CUTIN_PHASES) {
        overlay.dataset.phase = phase;
        if (!await animateAtSpeed(phase === 'cast' ? duration + 640 : duration, () => 1, alive, p => {
          ctx.save();
          ctx.setTransform(canvas.width / 240, 0, 0, canvas.height / 160, 0, 0);
          ctx.imageSmoothingEnabled = false;
          drawCutin(ctx, { phase, p, title, layers, showShoutBox: false });
          ctx.restore();
        })) return;
      }
    }
  };

  const openEncyclopedia = () => {
    stage = 'dex';
    stopTimers();
    const list = Object.values(ACTORS);
    let selectedId = list[0].actorId;

    const renderDex = () => {
      const buttons = list.map(a => `
        <button type="button" class="gba-menu-item" data-id="${a.actorId}">
          ${a.name}
        </button>
      `).join('');

      uiLayer.innerHTML = `
        <div class="dex-screen">
          <div class="gba-panel gba-panel-title">
            <div class="catalog-tabs">
              <button type="button" aria-pressed="true" class="catalog-active">角色图鉴</button>
              <button type="button" id="dex-collection">忍识卡收藏</button>
            </div>
            <button type="button" id="dex-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
          </div>
          <div class="dex-body">
            <div class="gba-panel gba-menu" id="dex-list">${buttons}</div>
            <div class="gba-panel character-profile dex-profile"></div>
          </div>
        </div>
      `;
      const roster = uiLayer.querySelector('#dex-list');
      const detail = uiLayer.querySelector('.dex-profile');
      function selectActor(button) {
        if (button.getAttribute('aria-current') === 'true') return;
        const previous = roster.querySelector('[aria-current="true"]');
        previous?.removeAttribute('aria-current');
        previous?.classList.remove('active');
        button.setAttribute('aria-current', 'true');
        button.classList.add('active');
        selectedId = Number(button.dataset.id);
        const actor = ACTORS[selectedId];
        detail.innerHTML = `
              <div class="dex-profile-data">
                <div class="dex-profile-heading">
                  ${profilePortrait(actor)}
                  <div>
                    <div style="font-size:1.15em;" class="txt-blue">${actor.name}</div>
                    <div style="font-size:0.85em;">${actor.title}</div>
                  </div>
                </div>
                <div style="font-size:0.9em;">${actor.bio}</div>
                <div style="font-size:0.85em;border-top:2px dashed #b2c590;padding-top:6px;">
                  初始能力：体力 ${actor.baseParams.hp} · 查克拉 ${actor.baseParams.chakra} · 攻 ${actor.baseParams.attack} · 防 ${actor.baseParams.defense} · 敏 ${actor.baseParams.agility} · 移 ${actor.baseParams.move}
                </div>
              </div>
              ${profileArt(actor)}
        `;
        detail.scrollTop = 0;
      }
      selectActor(roster.querySelector(`[data-id="${selectedId}"]`));
      const selectFromList = event => {
        const button = event.target.closest('[data-id]');
        if (!button) return;
        selectActor(button);
        if (event.type === 'click') button.focus({preventScroll: true});
      };
      roster.addEventListener('focusin', selectFromList);
      roster.addEventListener('click', selectFromList);
      uiLayer.querySelector('#dex-back').onclick = renderMenu;
      uiLayer.querySelector('#dex-collection').onclick = () => openCollectionScreen({
        uiLayer, inventories: loadAllSaves().map(slot => slot?.state?.inventory),
        combined: true, onBack: renderMenu, onCharacters: renderDex,
      });
    };
    renderDex();
  };

  const onKeyDown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (stage === 'demo') {
      e.preventDefault();
      e.stopImmediatePropagation();
      renderCover();
      return;
    }
    if (stage === 'cover' && (e.code === 'Enter' || e.code === 'KeyZ' || e.code === 'KeyJ')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      renderMenu();
      return;
    }
    resetIdleTimer();
  };

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('pointerdown', resetIdleTimer);
  window.addEventListener('pointermove', resetIdleTimer);

  const cleanup = () => {
    stage = 'closed';
    stopTimers();
    audio.stopSfx?.();
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('pointerdown', resetIdleTimer);
    window.removeEventListener('pointermove', resetIdleTimer);
  };

  if (returnToExtras) {
    renderMenu();
    uiLayer.querySelector('#title-control')?.focus({preventScroll:true});
  } else renderCover();
  return cleanup;
}
