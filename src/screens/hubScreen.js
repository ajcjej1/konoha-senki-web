import { CAMPAIGN_SEQUENCE, EXAM_STORY_LOCATIONS, EXAM_STORY_STAGES, examStoryLocation, storyStageNumber, storyStageLabel, campaignPassed, HUB_REGIONS, STAGES } from '../data/stages.js';
import { CRAFT_RECIPES, recoveryLabel, TOOLS } from '../data/tools.js';
import { openSaveModal } from './saveModal.js';
import { openCollectionScreen } from './collectionScreen.js';
import { getAvailableToolCount, openPartyOverlay } from './partyOverlay.js';
import { customFreeBattle, customPracticeStages } from '../data/customPlay.js';
import { runFreeSetup } from './optionalModes.js';
import { audio } from '../core/audio.js';
import { loadBattleImage } from './battleAssets.js';

const mapPin = '<svg aria-hidden="true" width="10" height="12" viewBox="0 0 10 12" shape-rendering="crispEdges"><path fill="#8f3424" d="M2 0h6v2h2v5H8v2H6v3H4V9H2V7H0V2h2z"/><path fill="#fff0bd" d="M3 3h4v4H3z"/></svg>';
const kunai = '<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#262b37" d="M1 0h3v1h2v1h2v1h2v2h1v3h2v2h2v1h1v4h-4v-1h-1v-2H9v-1H6v-1H4V8H3V6H2V4H1z"/><path fill="#c9dce5" d="M2 1h2v1h2v1h2v1h2v4H8v2H5V8H4V6H3V4H2z"/><path fill="#877663" d="M10 9h2v2h2v2h-2v-1h-1v-1h-1z"/></svg>';

// Keep each label near its map point while reserving space for the active menus.
function layoutHubLocations(map) {
  if (!map) return;
  const layer = map.querySelector('.hub-locations');
  layer.classList.remove('hub-location-list');
  layer.removeAttribute('style');
  const pins = [...layer.children];
  const bounds = map.getBoundingClientRect();
  if (!bounds.width || !pins.length) return;
  const title = map.querySelector('.gba-panel-title').getBoundingClientRect();
  const menu = map.querySelector('[data-hub-actions], #hub-menu-back').getBoundingClientRect();
  const regions = map.querySelector('.hub-regions')?.getBoundingClientRect();
  const top = title.bottom - bounds.top + 4;
  const bottom = (regions?.top ?? bounds.bottom) - bounds.top - 4;
  const right = map.dataset.move === 'true' ? bounds.width - 4 : menu.left - bounds.left - 4;
  const occupied = [];
  for (const pin of pins) {
    const width = pin.offsetWidth, height = pin.offsetHeight;
    const targetX = bounds.width * Number(pin.dataset.x) / 240 - width / 2;
    const targetY = bounds.height * Number(pin.dataset.y) / 160 - height / 2;
    let best, distance = Infinity;
    for (let y = top; y + height <= bottom; y += 5) {
      for (let x = 4; x + width <= right; x += 5) {
        const score = (x - targetX) ** 2 + (y - targetY) ** 2;
        if (score >= distance || occupied.some(r => x < r.right + 2 && x + width + 2 > r.x &&
            y < r.bottom + 2 && y + height + 2 > r.y)) continue;
        best = {x, y, right: x + width, bottom: y + height};
        distance = score;
      }
    }
    if (!best) {
      layer.classList.add('hub-location-list');
      Object.assign(layer.style, {top: top + 'px', left: '4px', width: (right - 4) + 'px', height: (bottom - top) + 'px'});
      const active = layer.querySelector('[aria-current="true"]');
      if (active) layer.scrollTop = Math.max(0, active.offsetTop - layer.clientHeight / 2 + active.offsetHeight / 2);
      return;
    }
    occupied.push(best);
  }
  pins.forEach((pin, i) => {
    pin.style.left = occupied[i].x + 'px';
    pin.style.top = occupied[i].y + 'px';
  });
}

export function renderHubScreen({ uiLayer, canvas, gameState, returnView, onEnterStage, onEnterExamStory, onFreeBattle, onMultiplayer, onBackTitle, onNotify }) {
  const ctx = canvas.getContext('2d');
  // Early saves could lose this marker when retreating before the first regular chapter.
  if (!gameState.flags?.pendingTutorialStage && gameState.clearedStages.every(id => id === 40 || id === 41)) {
    const missing = [40, 41].find(id => !gameState.clearedStages.includes(id));
    if (missing) (gameState.flags ??= {}).pendingTutorialStage = missing;
  }
  const tutorial = STAGES[gameState.flags?.pendingTutorialStage];
  const pendingTutorial = tutorial?.isTutorial && !gameState.clearedStages.includes(tutorial.id) ? tutorial : null;
  const nextCampaignStageId = pendingTutorial?.id ?? CAMPAIGN_SEQUENCE.find(id => !campaignPassed(gameState,id)) ?? null;
  if (nextCampaignStageId === null && gameState.clearedStages.includes(77)) {
    gameState.storyCleared = true;
  }
  if ((gameState.clearedStages.includes(46) || gameState.clearedStages.includes(47)) && !gameState.clearedStages.includes(77)) {
    (gameState.flags ??= {}).freeMode = true;
    gameState.storyCleared = false;
  }
  const freeMode = gameState.storyCleared || gameState.flags?.freeMode;
  const savedStoryStage = gameState.flags?.examStoryStage;
  const nextStoryStage = EXAM_STORY_STAGES.includes(savedStoryStage) ? savedStoryStage :
    EXAM_STORY_STAGES.find(id => !campaignPassed(gameState,id));
  let showStoryPlaces = returnView?.storyPlaces ?? (freeMode && EXAM_STORY_STAGES.includes(savedStoryStage));
  const nextRegion = pendingTutorial ? 'konoha' : STAGES[nextCampaignStageId]?.region;
  const unlockedRegions = new Set([
    'konoha',
    ...gameState.clearedStages.map(id => STAGES[id]?.region),
    ...(gameState.visitedRegions ?? []),
    gameState.currentRegion,
    nextRegion,
  ]);
  const regions = Object.values(HUB_REGIONS).filter(region => freeMode || unlockedRegions.has(region.id));
  const targetRegion = returnView?.region ?? (showStoryPlaces ? examStoryLocation(nextStoryStage)?.region : nextRegion);
  let region = HUB_REGIONS[targetRegion] ?? regions.find(item => item.id === gameState.currentRegion) ?? regions[0];
  const visited = gameState.visitedRegions = [...new Set([...(gameState.visitedRegions ?? []), region.id])];
  gameState.currentRegion = region.id;
  audio.playBgm(region.bgm);

  let live = true;
  let selectedNode = null;
  let visibleNodes = [];
  let entering = false;
  let kunaiPos = { x: 110, y: 80 };
  let moveMode = false;

  let background = null;
  const paintBackground = () => {
    if (live && background?.naturalWidth) ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
  };
  const drawBackground = () => {
    const image = loadBattleImage(region.mapImage, 'high');
    if (background === image && (image.naturalWidth || !image.complete)) return;
    background?.removeEventListener('load', paintBackground);
    background = image;
    if (image.naturalWidth) paintBackground();
    else {
      ctx.fillStyle = '#1d2b14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      image.addEventListener('load', paintBackground, { once: true });
    }
  };

  const renderMainHub = () => {
    drawBackground();
    const nodes = pendingTutorial && region.id === 'konoha'
      ? region.nodes.map(node => node.id === 'academy' ? { ...node, name: pendingTutorial.title, stageId: pendingTutorial.id } : node)
      : region.nodes;
    visibleNodes = nodes.filter(node => {
      if (node.treasureHint) return freeMode;
      return gameState.storyCleared || node.stageId === nextCampaignStageId ||
        (freeMode && gameState.clearedStages.includes(node.stageId));
    });
    if (freeMode && region.id === 'konoha') {
      for (const [stageId, x, y] of [[40, 34, 43], [41, 47, 63]]) {
        if (gameState.clearedStages.includes(stageId)) {
          visibleNodes.push({id: 'stage_' + stageId, name: STAGES[stageId].title, x, y, stageId});
        }
      }
    }
    const place = examStoryLocation(nextCampaignStageId);
    if (place && place.region === region.id) {
      visibleNodes = visibleNodes.filter(node => node.stageId !== nextCampaignStageId);
      visibleNodes.push({id: 'stage_' + nextCampaignStageId, name: STAGES[nextCampaignStageId].title,
        x: place.x, y: place.y, stageId: nextCampaignStageId});
    }
    if (showStoryPlaces) {
      visibleNodes = EXAM_STORY_LOCATIONS.filter(place => place.region === region.id).map(place => {
        const current = examStoryLocation(nextStoryStage) === place;
        const playable = current || EXAM_STORY_STAGES.some(id =>
          place.first <= id && id <= place.last && campaignPassed(gameState,id));
        return { ...place, current, locked: !playable, storyPlace: true };
      });
    }
    if (!showStoryPlaces) visibleNodes.sort((a, b) => (storyStageNumber(a.stageId) ?? Infinity) - (storyStageNumber(b.stageId) ?? Infinity));
    selectedNode = visibleNodes.find(node => node.id === selectedNode?.id) ??
      visibleNodes.find(node => node.current || (nextCampaignStageId != null && node.stageId === nextCampaignStageId)) ??
      visibleNodes.find(node => !node.locked) ?? null;
    if (selectedNode) kunaiPos = selectedNode;
    const stageLabel = id => '第' + storyStageLabel(id) + '关';
    const nodeLabel = node => {
      if (!node.storyPlace) return node.stageId ? stageLabel(node.stageId) + ' · ' + node.name : node.name;
      const range = node.first === node.last ? stageLabel(node.first) :
        '第' + storyStageNumber(node.first) + '–' + storyStageNumber(node.last) + '关';
      const status = node.current ? '当前 · ' + stageLabel(nextStoryStage) : node.locked ? '未解锁' : node.first===node.last && !gameState.clearedStages.includes(node.first) ? '已越过·可补完' : '已通关';
      return range + ' · ' + node.name + '<small style="display:block">' + status + '</small>';
    };
    const nodesHtml = visibleNodes.map(n => `
      <button type="button" class="hub-node" data-node="${n.id}" data-x="${n.x}" data-y="${n.y}" ${n.locked ? 'disabled' : ''} aria-current="${n.id === selectedNode?.id}"
        style="position:absolute;left:${(n.x / 240) * 100}%;top:${(n.y / 160) * 100}%;
               padding:2px 7px;border-radius:4px;border:2px solid #3c5d27;background:rgba(230,241,203,0.92);
               color:#273720;font-weight:800;font-size:clamp(10px,1.5cqw,13px);cursor:pointer;box-shadow:0 2px 5px rgba(0,0,0,0.4);">
        ${mapPin} ${nodeLabel(n)}
      </button>
    `).join('');

    const menuItems = [
      { id: 'move', label: moveMode ? '移动中（点地图地点）' : '移动' },
      ...(freeMode ? [{ id: 'exam-story', label: !nextStoryStage ? '重温后续新剧情' :
        nextStoryStage === 47 ? '进入后续新剧情' : '继续后续新剧情' }] : []),
      { id: 'party', label: '人物信息' },
      { id: 'tools', label: '忍具' },
      ...(gameState.clearedStages.includes(47) ? [{id: 'exam', label: '剧情关卡'}] : []),
      { id: 'practice', label: '演习 / 支线' },
      ...(freeMode ? [{ id: 'free', label: '自由战斗' }, { id: 'pvp', label: '联机游戏' }] : []),
      { id: 'save', label: '保存' },
      ...(region.id === 'konoha' ? [{ id: 'title', label: '返回标题' }] : []),
    ];

    uiLayer.innerHTML = `
      <div id="hub-map" data-move="${moveMode}" style="position:absolute;inset:0;">
        <div class="gba-panel gba-panel-title" style="position:absolute;top:3%;left:2.5%;min-width:8.5em;">
          <span>${region.name}${showStoryPlaces ? ' · 剧情地点' : ''}</span>
        </div>
        ${regions.length > 1 ? `<nav class="hub-regions gba-panel" aria-label="已解锁区域">
          ${regions.map(item => `<button type="button" data-region="${item.id}" aria-pressed="${region === item}">${item.name}</button>`).join('')}
          ${freeMode ? `<button type="button" data-story-places aria-pressed="${showStoryPlaces}">剧情地点</button>` : ''}
        </nav>` : ''}

        <div class="hub-locations">${nodesHtml}</div>
        <div id="kunai-pointer" ${selectedNode ? '' : 'hidden'} title="苦无指示位置"
          style="position:absolute;left:${(kunaiPos.x / 240) * 100}%;top:${(kunaiPos.y / 160) * 100}%;
                 transform:translate(-50%,-115%);font-size:clamp(16px,2.8cqw,24px);filter:drop-shadow(0 2px 2px #000);pointer-events:none;transition:all 0.28s ease;">
          ${kunai}
        </div>

        ${moveMode ? `
          <button type="button" id="hub-menu-back" class="gba-panel" style="position:absolute;top:3%;right:2.5%;padding:4px 12px;cursor:pointer;">
            ◀ 返回菜单 (X)
          </button>
        ` : `
          <div class="gba-panel gba-menu" data-hub-actions style="position:absolute;top:3%;right:2.5%;max-height:78%;overflow:auto;">
            ${menuItems.map((m, i) => `
              <button type="button" class="gba-menu-item ${i === 0 ? 'active' : ''}" data-action="${m.id}">${m.label}</button>
            `).join('')}
          </div>
        `}

      </div>
    `;

    layoutHubLocations(uiLayer.querySelector('#hub-map'));
    uiLayer.querySelectorAll('.hub-node').forEach(button => {
      const node = visibleNodes.find(item => item.id === button.dataset.node);
      button.onfocus = () => pointAt(node);
      button.onclick = () => enterNode(node);
    });

    const placesButton = uiLayer.querySelector('[data-story-places]');
    if (placesButton) placesButton.onclick = () => {
      showStoryPlaces = !showStoryPlaces;
      if (showStoryPlaces) {
        region = HUB_REGIONS[examStoryLocation(nextStoryStage ?? 77).region];
        gameState.currentRegion = region.id;
        if (!visited.includes(region.id)) visited.push(region.id);
        audio.playBgm(region.bgm);
      }
      selectedNode = null;
      moveMode = false;
      renderMainHub();
    };

    uiLayer.querySelectorAll('[data-region]').forEach(button => {
      button.onclick = () => {
        if (entering) return;
        region = HUB_REGIONS[button.dataset.region];
        if (!EXAM_STORY_LOCATIONS.some(place => place.region === region.id)) showStoryPlaces = false;
        gameState.currentRegion = region.id;
        if (!visited.includes(region.id)) visited.push(region.id);
        selectedNode = null;
        kunaiPos = { x: 110, y: 80 };
        moveMode = false;
        audio.playBgm(region.bgm);
        renderMainHub();
      };
    });

    const menuBackBtn = uiLayer.querySelector('#hub-menu-back');
    if (menuBackBtn) menuBackBtn.onclick = () => { moveMode = false; renderMainHub(); };

    uiLayer.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.action;
        if (act === 'move') {
          moveMode = !moveMode;
          renderMainHub();
          if (moveMode) uiLayer.querySelector('.hub-node[aria-current="true"]')?.focus();
        } else if (act === 'exam-story') {
          if (!entering) { entering = true; onEnterExamStory(nextStoryStage ?? 47); }
        } else if (act === 'party') {
          openPartyOverlay({
            uiLayer,
            gameState,
            allowSquadToggle: false,
            onNotify,
            onClose: renderMainHub,
          });
        } else if (act === 'tools') {
          openToolsAndCraftScreen();
        } else if (act === 'exam') {
          openExamMenu();
        } else if (act === 'practice') {
          openPracticeMenu();
        } else if (act === 'save') {
          openSaveModal({
            mode: 'save',
            gameState,
            sceneType: 'hub',
            chapterTitle: `${region.name} · 整备中`,
            onSaved: () => onNotify('进度已保存（据点存档为蓝色字样）。'),
          });
        } else if (act === 'title') confirmReturnToTitle(btn);
        else if (act === 'free') runFreeSetup(uiLayer, customFreeBattle, onFreeBattle, renderMainHub);
        else if (act === 'pvp') onMultiplayer();
      };
    });
  };

  function confirmReturnToTitle(opener) {
    const modal = document.getElementById('modal-layer');
    modal.innerHTML = `
      <section class="gba-panel gba-menu" role="dialog" aria-modal="true" aria-labelledby="hub-title-heading" aria-describedby="hub-title-note" style="width:min(88%,24rem);">
        <div class="gba-panel-title" id="hub-title-heading">返回标题</div>
        <p id="hub-title-note">未保存的进度将丢失。确定返回游戏标题吗？</p>
        <button type="button" class="gba-menu-item" id="hub-title-close">取消</button>
        <button type="button" class="gba-menu-item" id="hub-title-confirm">确认返回</button>
      </section>`;
    modal.hidden = false;
    const close = () => {
      modal.hidden = true;
      modal.replaceChildren();
    };
    const cancel = modal.querySelector('#hub-title-close');
    cancel.onclick = () => { close(); opener.focus(); };
    cancel.focus();
    modal.querySelector('#hub-title-confirm').onclick = () => { close(); onBackTitle(); };
  }

  function openExamMenu(place) {
    const chapters = place ? EXAM_STORY_STAGES.filter(id => id >= place.first && id <= place.last) : EXAM_STORY_STAGES;
    uiLayer.innerHTML = `<section class="catalog-screen">
      <header class="gba-panel gba-panel-title"><span>${place?.name ?? '剧情关卡'}</span><button type="button" id="exam-back">返回</button></header>
      <div class="gba-panel gba-menu catalog-scroll">${chapters.map(id => {
        const cleared = gameState.clearedStages.includes(id);
        const passed = campaignPassed(gameState,id);
        const next = id === nextStoryStage;
        return `<button type="button" class="gba-menu-item" data-exam-stage="${id}" ${passed || next ? '' : 'disabled'}>${next ? '▶ ' : cleared ? '✓ ' : passed ? '已越过·可补完 ' : ''}第${storyStageLabel(id)}关 · ${STAGES[id].title}</button>`;
      }).join('')}</div></section>`;
    uiLayer.querySelector('#exam-back').onclick = renderMainHub;
    for (const btn of uiLayer.querySelectorAll('[data-exam-stage]')) btn.onclick = () =>
      enterCampaignStage(Number(btn.dataset.examStage));
    uiLayer.querySelector('[data-exam-stage="' + nextStoryStage + '"]')?.focus();
  }

  function openPracticeMenu() {
    uiLayer.innerHTML = `
      <section class="catalog-screen">
        <header class="gba-panel gba-panel-title"><span>演习 / 支线</span><button type="button" id="practice-back">返回</button></header>
        <div class="gba-panel gba-menu catalog-scroll">
          ${customPracticeStages.map(stage => `<button type="button" class="gba-menu-item" data-practice-stage="${stage.id}">${stage.title}</button>`).join('')}
        </div>
      </section>`;
    uiLayer.querySelector('#practice-back').onclick = renderMainHub;
    for (const button of uiLayer.querySelectorAll('[data-practice-stage]')) {
      button.onclick = () => {
        if (entering) return;
        entering = true;
        onEnterStage(Number(button.dataset.practiceStage));
      };
    }
    uiLayer.querySelector('[data-practice-stage]').focus();
  }

  function pointAt(node) {
    if (!node) return;
    selectedNode = kunaiPos = node;
    const pointer = uiLayer.querySelector('#kunai-pointer');
    if (!pointer) return;
    pointer.style.left = `${(node.x / 240) * 100}%`;
    pointer.style.top = `${(node.y / 160) * 100}%`;
    for (const button of uiLayer.querySelectorAll('[data-node]')) {
      button.setAttribute('aria-current', String(button.dataset.node === node.id));
    }
  }

  function enterNode(node) {
    if (!node || node.locked || entering) return;
    if (node.storyPlace) {
      if (!node.current) return openExamMenu(node);
      entering = true;
      return onEnterExamStory(nextStoryStage);
    }
    pointAt(node);
    if (node.treasureHint) {
      if (!gameState.flags.konohaSecretFound) {
        gameState.flags.konohaSecretFound = true;
        gameState.inventory.honey = (gameState.inventory.honey || 0) + 1;
        gameState.inventory.strong_pill = (gameState.inventory.strong_pill || 0) + 1;
        onNotify('找到了秘宝！');
      } else {
        onNotify('秘宝已经领取。');
      }
      return;
    }
    if (node.stageId) {
      entering = true;
      enterCampaignStage(node.stageId);
    }
  }

  function enterCampaignStage(id) {
    // First visits still advance the campaign. Cleared and legacy-passed chapters are single replays.
    const returnView = campaignPassed(gameState, id) ? { region: region.id, storyPlaces: showStoryPlaces } : undefined;
    onEnterStage(id, returnView);
  }

  function mapKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || !uiLayer.querySelector('#hub-map')
        || !document.getElementById('modal-layer').hidden || entering) return;
    const focused = document.activeElement;
    const onMap = moveMode || focused?.matches('[data-node]') || !uiLayer.contains(focused);
    if (!onMap || !selectedNode || focused?.matches('[data-region], [data-story-places], #hub-menu-back')) return;
    const direction = {
      ArrowUp: [0,-1], KeyW: [0,-1], ArrowDown: [0,1], KeyS: [0,1],
      ArrowLeft: [-1,0], KeyA: [-1,0], ArrowRight: [1,0], KeyD: [1,0],
    }[event.code];
    if (direction) {
      const [dx, dy] = direction;
      if (uiLayer.querySelector('.hub-location-list')) {
        const available = visibleNodes.filter(node => !node.locked);
        const index = available.indexOf(selectedNode) + (dx || dy);
        if (available[index]) uiLayer.querySelector('[data-node="' + available[index].id + '"]').focus();
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      const candidates = visibleNodes.filter(node => !node.locked).map(node => {
        const x = node.x - selectedNode.x;
        const y = node.y - selectedNode.y;
        const forward = x * dx + y * dy;
        const sideways = x * dy - y * dx;
        return { node, forward, weight: forward ** 2 + 4 * sideways ** 2 };
      }).filter(candidate => candidate.forward > 0).sort((a,b) => a.weight - b.weight);
      if (candidates.length) {
        pointAt(candidates[0].node);
        uiLayer.querySelector('.hub-node[aria-current="true"]')?.focus({ preventScroll: true });
      }
    } else if (['KeyZ','KeyJ','Enter'].includes(event.code) && !event.repeat) {
      enterNode(selectedNode);
    } else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  const openToolsAndCraftScreen = () => {
    let selectedRecipeIdx = 0;

    const renderCraft = () => {
      const recipe = CRAFT_RECIPES[selectedRecipeIdx];
      const baseTool = TOOLS[recipe.base];
      const matTool = TOOLS[recipe.material];
      const resTool = TOOLS[recipe.result];
      const availBase = getAvailableToolCount(gameState, recipe.base);
      const availMat = gameState.inventory[recipe.material] || 0;
      const canCraft = availBase > 0 && availMat > 0;

      const listHtml = CRAFT_RECIPES.map((r, i) => `
        <button type="button" class="gba-menu-item ${i === selectedRecipeIdx ? 'active' : ''}" data-rec="${i}">
          ${TOOLS[r.base].name} + ${TOOLS[r.material].name} → ${TOOLS[r.result].name}
        </button>
      `).join('');

      uiLayer.innerHTML = `
        <div style="position:absolute;inset:0;background:rgba(16,24,12,0.92);padding:14px;display:flex;flex-direction:column;gap:10px;">
          <div class="gba-panel gba-panel-title">
            <div class="catalog-tabs">
              <button type="button" aria-pressed="true" class="catalog-active">忍具强化</button>
              <button type="button" id="craft-collection">收藏 / 忍识卡</button>
            </div>
            <button type="button" id="craft-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
          </div>
          <div class="gba-panel gba-menu" style="max-height:36%;overflow-y:auto;">${listHtml}</div>
          <div style="flex:1;display:grid;grid-template-columns:1.2fr 1fr;gap:10px;">
            <div class="gba-panel" style="padding:12px;display:flex;flex-direction:column;justify-content:center;gap:6px;">
              <div>${baseTool.name} <small class="txt-blue">(闲置 ${availBase})</small></div>
              <div class="txt-blue">+ ${matTool.name} <small>(库存 ${availMat})</small></div>
              <div class="txt-red" style="font-size:1.1em;">= ${resTool.name}</div>
              <div style="margin-top:8px;">
                <button type="button" id="craft-do" ${canCraft ? '' : 'disabled'} style="padding:5px 14px;border:2px solid var(--gba-border);background:#f4d87d;font-weight:800;cursor:pointer;">
                  执行强化合成
                </button>
              </div>
            </div>
            <div class="gba-panel" style="padding:12px;">
              <div class="txt-blue">加强结果属性</div>
              <div style="margin-top:6px;">${resTool.category === 'heal' ? recoveryLabel(resTool) : resTool.power ? `攻击力 ${resTool.power}×${resTool.hits}` : resTool.desc}</div>
              <div>${resTool.category === 'defense' ? `脱身距离：${resTool.escapeRange ?? 2}` : `距离：${resTool.range ?? '-'} ${resTool.lineOnly ? '直' : ''}`}</div>
              ${resTool.delay != null ? `<div>延迟 ${resTool.delay} 回合 · 爆炸半径 ${resTool.radius ?? 1} 格</div>`
                : resTool.barrier ? `<div>结界持续 ${resTool.turns} 回合</div>` : `<div>范围：${resTool.aoe ?? 1}</div>`}
              <div>成功率：${resTool.accuracy}%</div>
            </div>
          </div>
          <div class="gba-panel" style="padding:8px 12px;font-size:0.9em;">${resTool.desc}</div>
        </div>
      `;

      uiLayer.querySelector('#craft-back').onclick = renderMainHub;
      uiLayer.querySelector('#craft-collection').onclick = () => openCollectionScreen({
        uiLayer, inventories: [gameState.inventory], onBack: renderCraft,
      });
      uiLayer.querySelectorAll('[data-rec]').forEach(b => {
        b.onclick = () => { selectedRecipeIdx = Number(b.dataset.rec); renderCraft(); };
      });
      uiLayer.querySelector('#craft-do').onclick = () => {
        if (!canCraft) return;
        gameState.inventory[recipe.base] -= 1;
        gameState.inventory[recipe.material] -= 1;
        gameState.inventory[recipe.result] = (gameState.inventory[recipe.result] || 0) + 1;
        renderCraft();
        onNotify(`强化成功！获得「${resTool.name}」！`);
      };
    };
    renderCraft();
  };

  renderMainHub();
  const mapResize = new ResizeObserver(() => layoutHubLocations(uiLayer.querySelector('#hub-map')));
  mapResize.observe(uiLayer);
  window.addEventListener('keydown', mapKey, true);
  return () => {
    mapResize.disconnect();
    live = false;
    background?.removeEventListener('load', paintBackground);
    window.removeEventListener('keydown', mapKey, true);
  };
}
