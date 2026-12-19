import { audio } from '../core/audio.js';
import { loadBattleImage } from '../core/imageCache.js';
import { readStoryChoice, recordStoryChoice } from '../core/storyChoices.js';
import { SPEAKER_PORTRAITS, STORY_EXPRESSIONS, STORY_PANORAMAS } from '../data/uiAssetManifest.js';
import { SCENE_TRACKS } from '../data/soundtrackManifest.js';

const scenes = [
  ['hokage_office', /火影(?:办公室|室)|hokage[_-]office/iu],
  ['naruto_room', /鸣人(?:的)?房间|naruto[_-]room/iu],
  ['academy_class', /忍者学校(?:的)?教室|academy[_-](?:arrival|team7|class)/iu],
  ['chunin_hall', /(?:中忍)?笔试考场|chunin[_-]hall/iu],
  ['ichiraku_ramen', /一乐拉面|ichiraku[_-]ramen/iu],
];

function panoramaFor(line) {
  if (Object.hasOwn(STORY_PANORAMAS, line.panorama)) return STORY_PANORAMAS[line.panorama];
  const scene = scenes.find(([, pattern]) => pattern.test(`${line.scene ?? ''} ${line.bg ?? ''} ${line.bg ? '' : line.text ?? ''}`));
  return STORY_PANORAMAS[scene?.[0]];
}

function portraitFor(line) {
  const speaker = line.speaker?.trim().replace(/[（(].*$/, '');
  const name = speaker === '猿飞阿斯玛' ? '阿斯玛' : speaker;
  if (Object.hasOwn(SPEAKER_PORTRAITS, name)) {
    return STORY_EXPRESSIONS[name]?.[line.expression] ?? SPEAKER_PORTRAITS[name];
  }
}

export function renderStoryScreen({
  uiLayer, canvas, lines, fallbackBg, bgm = SCENE_TRACKS.story, embedded = false,
  gameState, choiceScope = 'story', choicePhase = 'line', combinationRewards = [],
  getSpeed, setSpeed, onFinish,
}) {
  const ctx = canvas.getContext('2d');
  const queue = lines.map((line, index) => ({
    line, id: line.id ?? `${choicePhase}:${index}`,
  }));
  const playedChoices = new Set();
  let index = 0;
  let autoPlay = false;
  let timer;
  let typingTimer;
  let disposed = false;
  let finishing = false;
  let rewardCue;
  let comicLayout;
  let detachPortrait;
  audio.playBgm(bgm);

  function clearTimers() {
    clearTimeout(timer);
    clearInterval(typingTimer);
  }

  function finish() {
    if (finishing) return;
    finishing = true;
    clearTimers();
    queueMicrotask(() => { if (!disposed) onFinish(); });
  }

  function hasChoice({ line, id }) {
    return Boolean(line.choices?.length) && !playedChoices.has(id)
      && (line.once === false || readStoryChoice(gameState, choiceScope, id) === undefined);
  }

  function showNext() {
    if (index + 1 < queue.length) audio.playSfx('dialogNext');
    index++;
    renderLine();
  }

  function replyEntries(reply, prompt, id) {
    const replies = Array.isArray(reply) ? reply : reply == null ? [] : [reply];
    const context = { speaker: prompt.speaker, bg: prompt.bg, panorama: prompt.panorama, scene: prompt.scene };
    return replies.map((part, index) => ({
      line: typeof part === 'string' ? { ...context, text: part }
        : { ...context, ...part, panorama: part.bg ? part.panorama : part.panorama ?? context.panorama },
      id: part?.id ?? `${id}:reply:${index}`,
    }));
  }

  function renderLine() {
    clearTimers();
    comicLayout?.disconnect();
    detachPortrait?.();
    detachPortrait = null;
    while (index < queue.length && queue[index].line.choices?.length && !hasChoice(queue[index])) index++;
    if (index >= queue.length) return finish();

    const entry = queue[index];
    const { line, id } = entry;
    const comic = Boolean(line.bg?.includes('/story-cg/'));
    const choosing = hasChoice(entry);
    const speed = getSpeed();
    const fullText = line.text ?? '';
    let charPos = 0;
    let choiceIndex = 0;
    let comicExpanded = false;
    let redrawComic;

    const panorama = comic ? null : panoramaFor(line);
    const fallback = line.bg || (embedded ? null : fallbackBg || './assets/art/village-konoha.png');
    const bgSrc = panorama ?? fallback;
    canvas.hidden = embedded && !bgSrc;
    ctx.fillStyle = '#182412';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    function drawBackground(src, onError) {
      const img = new Image();
      img.onload = () => {
        if (disposed || queue[index] !== entry || canvas.hidden) return;
        ctx.save();
        if (src === panorama || comic) ctx.imageSmoothingEnabled = false;
        if (comic) {
          const controls = uiLayer.querySelector('.story-controls');
          const dialog = uiLayer.querySelector('#story-box');
          const toggle = uiLayer.querySelector('.story-comic-toggle');
          // Keep both ends of a multi-panel comic visible as dialogue wraps on a small screen.
          const drawComic = () => {
            if (disposed || queue[index] !== entry) return;
            const rect = canvas.getBoundingClientRect();
            if (!rect.height) return;
            const top = 2;
            const available = comicExpanded ? rect.height : dialog.getBoundingClientRect().top - rect.top;
            toggle.style.height = Math.max(0, available) + 'px';
            const bottom = Math.floor((available - (comicExpanded ? toggle.firstElementChild.offsetHeight + 2 : 0)) * canvas.height / rect.height) - 2;
            const height = Math.max(1, bottom - top);
            const pixelX = rect.width / canvas.width, pixelY = rect.height / canvas.height;
            const scale = Math.min(rect.width / img.naturalWidth, height * pixelY / img.naturalHeight);
            const width = img.naturalWidth * scale / pixelX, imageHeight = img.naturalHeight * scale / pixelY;
            ctx.save();
            ctx.fillStyle = '#182412';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, (canvas.width - width) / 2, top + (height - imageHeight) / 2, width, imageHeight);
            ctx.restore();
          };
          redrawComic = drawComic;
          drawComic();
          comicLayout = new ResizeObserver(drawComic);
          for (const element of [canvas, controls, dialog]) comicLayout.observe(element);
        } else ctx.drawImage(img, 0, 0, canvas.width, canvas.height * .72);
        ctx.restore();
      };
      img.onerror = onError;
      img.src = src;
    }
    if (bgSrc) drawBackground(bgSrc, panorama && fallback && fallback !== panorama ? () => {
      if (!disposed && queue[index] === entry) drawBackground(fallback, null);
    } : null);

    uiLayer.innerHTML = `
      ${comic ? '<button type="button" class="story-comic-toggle" aria-label="放大漫画" aria-expanded="false"><span>放大 ⤢</span></button>' : ''}
      <div class="story-controls">
        <button type="button" id="story-auto" ${choosing ? 'disabled' : ''} class="${autoPlay ? 'on' : ''}">自动播放：${autoPlay ? '开' : '关'}</button>
        <button type="button" id="story-speed" class="${speed > 1 ? 'on' : ''}">倍速：${speed}x</button>
        <button type="button" id="story-skip" ${choosing ? 'disabled' : ''}>跳过剧情 ▶▶</button>
      </div>
      <div class="scroll-dialog" id="story-box">
        <div class="story-copy">
          <div class="scroll-speaker"></div>
          <div class="scroll-text" id="story-text"></div>
          ${choosing ? '<div class="gba-menu story-choice-menu" aria-label="剧情选项"></div>'
            : `<div style="text-align:right;font-size:0.8em;color:#556b38;">点击继续 (${index + 1}/${queue.length}) ▼</div>`}
        </div>
      </div>
    `;
    const dialog = uiLayer.querySelector('#story-box');
    if (comic) {
      const footer = document.createElement('div');
      footer.className = 'story-comic-footer';
      footer.append(uiLayer.querySelector('.story-controls'));
      const advance = dialog.querySelector('.scroll-text')?.nextElementSibling;
      if (!choosing && advance) footer.append(advance);
      dialog.append(footer);
      dialog.classList.add('story-comic-dialog');
      const toggle = uiLayer.querySelector('.story-comic-toggle');
      toggle.onclick = () => {
        comicExpanded = !comicExpanded;
        dialog.hidden = comicExpanded;
        toggle.setAttribute('aria-expanded', String(comicExpanded));
        toggle.setAttribute('aria-label', comicExpanded ? '返回对白' : '放大漫画');
        toggle.firstElementChild.textContent = comicExpanded ? '返回对白 ↩' : '放大 ⤢';
        clearTimeout(timer);
        if (!comicExpanded && !choosing && autoPlay && charPos >= fullText.length) {
          timer = setTimeout(showNext, Math.max(400, Math.floor(1800 / speed)));
        }
        redrawComic?.();
      };
    }
    dialog.querySelector('.scroll-speaker').textContent = line.speaker ?? '';
    const image = loadBattleImage(portraitFor(line), 'high');
    if (image) {
      const showPortrait = () => {
        if (disposed || queue[index] !== entry || !dialog.isConnected) return;
        image.className = 'story-portrait';
        image.alt = '';
        dialog.prepend(image);
        dialog.classList.add('has-portrait');
      };
      if (image.complete && image.naturalWidth) showPortrait();
      else image.addEventListener('load', showPortrait, { once: true });
      detachPortrait = () => {
        image.removeEventListener('load', showPortrait);
        if (image.parentElement === dialog) image.remove();
      };
    }
    if (!navigator.connection?.saveData) {
      for (const upcoming of queue.slice(index + 1, index + 3)) {
        loadBattleImage(portraitFor(upcoming.line), 'low');
      }
    }
    const textEl = uiLayer.querySelector('#story-text');
    const buttons = [];

    function choose(choice) {
      if (disposed || queue[index] !== entry || playedChoices.has(id)) return;
      playedChoices.add(id);
      let gotItem = false;
      const replies = recordStoryChoice(gameState, choiceScope, id, choice, combinationRewards, () => { gotItem = true; });
      if (gotItem) rewardCue = audio.playSceneCue(SCENE_TRACKS.reward);
      const followup = [choice.reply, ...replies].flatMap((reply, order) =>
        replyEntries(reply, line, `${id}:${order}`));
      queue.splice(index + 1, 0, ...followup);
      showNext();
    }

    if (choosing) {
      textEl.textContent = fullText;
      const menu = uiLayer.querySelector('.story-choice-menu');
      line.choices.forEach((choice, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'gba-menu-item';
        button.dataset.storyChoice = String(choice.id);
        button.textContent = choice.label;
        button.addEventListener('focus', () => {
          choiceIndex = i;
          buttons.forEach((control, j) => control.classList.toggle('active', j === i));
        });
        button.onclick = event => { event.stopPropagation(); choose(choice); };
        buttons.push(button);
        menu.append(button);
      });
      buttons[0]?.focus();
    } else {
      typingTimer = setInterval(() => {
        if (comicExpanded) return;
        textEl.textContent = fullText.slice(0, ++charPos);
        if (charPos >= fullText.length) {
          clearInterval(typingTimer);
          if (autoPlay) timer = setTimeout(showNext, Math.max(400, Math.floor(1800 / speed)));
        }
      }, Math.max(8, Math.floor(32 / speed)));
    }

    uiLayer.onkeydown = event => {
      if (comicExpanded && ['Escape','KeyX','KeyK'].includes(event.code)) {
        uiLayer.querySelector('.story-comic-toggle').click();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (comicExpanded || !choosing || event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'].includes(event.code) ? -1
        : ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'].includes(event.code) ? 1 : 0;
      if (direction) {
        buttons[(choiceIndex + direction + buttons.length) % buttons.length].focus();
        if (!event.repeat) audio.playSfx('cursor');
      } else if (['KeyZ', 'Enter', 'KeyJ'].includes(event.code)) {
        if (!event.repeat && event.target.matches('[data-story-choice]')) buttons[choiceIndex].click();
      } else return;
      event.preventDefault();
      event.stopPropagation();
    };

    dialog.onclick = event => {
      if (event.target.closest('.story-controls')) return;
      if (choosing) return;
      if (charPos < fullText.length) {
        clearInterval(typingTimer);
        charPos = fullText.length;
        textEl.textContent = fullText;
        if (autoPlay) timer = setTimeout(showNext, Math.max(400, Math.floor(1800 / speed)));
        return;
      }
      showNext();
    };
    uiLayer.querySelector('#story-auto').onclick = () => { autoPlay = !autoPlay; renderLine(); };
    uiLayer.querySelector('#story-speed').onclick = () => { setSpeed(speed >= 4 ? 1 : speed + 1); renderLine(); };
    uiLayer.querySelector('#story-skip').onclick = () => {
      if (choosing) return;
      const nextChoice = queue.findIndex((candidate, i) => i >= index && hasChoice(candidate));
      if (nextChoice < 0) return finish();
      index = nextChoice;
      renderLine();
    };
  }

  renderLine();
  return () => {
    disposed = true;
    comicLayout?.disconnect();
    detachPortrait?.();
    if (rewardCue) audio.stopSceneCue(rewardCue);
    clearTimers();
    uiLayer.onkeydown = null;
  };
}
