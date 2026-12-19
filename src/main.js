import { trialStage } from './core/storage.js';
import { restoreCampaignTraining } from './core/campaignTraining.js';
import { continuationMaps } from './data/retrievalCampaign.js';
import { invasionMaps } from './data/invasionChapters.js';
import { finalsMap } from './data/examCampaign.js';
import { preliminaryMap } from './data/preliminaryDuel.js';
import { ACTORS, createInitialPartyMember } from './data/actors.js';
import { CAMPAIGN_SEQUENCE, migrateCampaign, campaignPassed, examStoryLocation, OPENING_STORY, STAGES, TUTORIAL_INTRO_STORY } from './data/stages.js';
import { SCENE_TRACKS } from './data/soundtrackManifest.js';
import { audio } from './core/audio.js';
import { renderTitleScreen } from './screens/titleScreen.js';
import { renderStoryScreen } from './screens/storyScreen.js';
import { renderHubScreen } from './screens/hubScreen.js';
import { renderBriefingScreen } from './screens/briefingScreen.js';
import { battlefieldArt, loadBattleImage, preloadRoster } from './screens/battleAssets.js';
import { createBattleUnits } from './screens/battleDeployment.js';
import { renderBattleScreen } from './screens/battleScreen.js';
import { defaultSquad, squadStage } from './data/squadMatch.js';
import { renderSquadResults, renderSquadSetup } from './screens/squadMatch.js';
import { renderDefeatScreen, renderFreeVictory, renderHotseatResults, renderResultsScreen } from './screens/resultsScreen.js';

import { customExam, customFreeBattle, customPracticeStages, customStageChoices, customStories, deployPracticeStage } from './data/customPlay.js';
import { runExam, runFreeSetup } from './screens/optionalModes.js';
import { openMultiplayerLobby } from './screens/multiplayerLobby.js';
import { clearBattleSuspend, writeBattleSuspend } from './core/storage.js';

const canvas = document.getElementById('game-canvas');
const uiLayer = document.getElementById('ui-layer');
const btnSound = document.getElementById('btn-sound');
const volumeSlider = document.getElementById('volume-slider');
const volumeLabel = document.getElementById('volume-label');
const speedButtons = [...document.querySelectorAll('.speed-btn')];

let gameSpeed = 1;
let currentCleanup = null;
const originalMapsCache = new Map();
let mapFeedback = null;
let mapLoadingTimer = 0;
let screenVersion = 0;
let battleDebug = null;
let debugPanel;
let debugPanelLoad;

const debugQuery = new URLSearchParams(location.search).get('debug') === '1';
const FREE_MODE_START_LEVEL = 35;
const FREE_MODE_CHECKPOINT = 28;

function createFreshState(level = 1) {
  return {
    currentRegion: 'konoha',
    storyCleared: false,
    campaignVersion: 2,
    playTimeSec: 0,
    clearedStages: [],
    flags: { claimedStageRewards: {}, claimedChests: [] },
    inventory: {
      shuriken: 2,
      dart: 2,
      eight_shuriken: 1,
      pill: 2,
      alu_can: 1,
      steel_stone: 1,
    },
    party: [
      createInitialPartyMember(1, level, ['shuriken', 'pill']),
      createInitialPartyMember(2, level, ['eight_shuriken', 'dart']),
      createInitialPartyMember(3, level, ['pill']),
    ],
  };
}

let gameState = createFreshState();

// 累计游玩时长（用于存档列表精确展示）
setInterval(() => {
  if (gameState) gameState.playTimeSec = (gameState.playTimeSec || 0) + 1;
}, 1000);

// 顶部栏音量与倍速控制
function syncAudioUi() {
  const pct = Math.round(audio.effectiveVolume * 100);
  volumeSlider.value = String(pct);
  volumeLabel.textContent = `${pct}%`;
  btnSound.setAttribute('aria-pressed', String(!audio.muted));
  btnSound.textContent = audio.muted ? '声音关' : '声音开';
}
syncAudioUi();

btnSound.onclick = () => { audio.toggleMute(); syncAudioUi(); btnSound.blur(); };
volumeSlider.oninput = () => { audio.setVolume(Number(volumeSlider.value) / 100); syncAudioUi(); };
volumeSlider.onchange = () => volumeSlider.blur();

const stageViewport = document.getElementById('stage-viewport');
const touchControls = document.getElementById('touch-controls');
function pressGameKey(code, repeat = false) {
  let target = document.activeElement;
  if (target?.matches('input, select, textarea, [contenteditable]')) {
    target.blur();
    target = null;
  }
  (stageViewport.contains(target) ? target : canvas).dispatchEvent(new KeyboardEvent('keydown', {
    code,
    key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    repeat,
    bubbles: true,
    cancelable: true,
  }));
}

let heldDirection = null;
let repeatTimer;
function releaseDirection(event) {
  if (!heldDirection || (event?.pointerId != null && event.pointerId !== heldDirection.id)) return;
  clearTimeout(repeatTimer);
  heldDirection = null;
}
function repeatDirection() {
  if (!heldDirection) return;
  pressGameKey(heldDirection.code, true);
  if (heldDirection) repeatTimer = setTimeout(repeatDirection, 115);
}
touchControls.addEventListener('pointerdown', event => {
  const button = event.target.closest('[data-game-key]');
  if (!button || !event.isPrimary || event.button !== 0) return;
  // Keep the focused game menu item while the virtual key is pressed.
  event.preventDefault();
  const code = button.dataset.gameKey;
  if (!code.startsWith('Arrow')) return;
  releaseDirection();
  heldDirection = { id:event.pointerId, code };
  button.setPointerCapture(event.pointerId);
  pressGameKey(code);
  if (heldDirection) repeatTimer = setTimeout(repeatDirection, 350);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  touchControls.addEventListener(type, releaseDirection);
}
window.addEventListener('blur', releaseDirection);
window.addEventListener('pagehide', releaseDirection);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseDirection(); });
touchControls.addEventListener('click', event => {
  const code = event.target.closest('[data-game-key]')?.dataset.gameKey;
  // Physical arrows already moved on pointerdown. Keep keyboard/AT button activation.
  if (code && (!code.startsWith('Arrow') || event.detail === 0)) pressGameKey(code);
});
stageViewport.addEventListener('click', event => {
  const button = event.target.closest('button:not(:disabled)');
  if (!button || button.matches('[data-sfx-id], #save-confirm-yes')) return;
  let sound = 'confirm';
  if (button.matches('#title-cover')) sound = 'titleShout';
  else if (button.matches('[data-music-tab]')) sound = 'cursor';
  else if (button.matches('#tr-do, #tr-reset, #craft-do, #bf-start')) sound = 'ok';
  else if (button.matches('#demo-overlay, [data-clone-choice="back"]') || /^(返回|取消|关闭|跳过)/.test(button.textContent.trim())) sound = 'cancel';
  // The button action can replace the screen and stop its audio during this click.
  setTimeout(() => audio.playSfx(sound), 0);
}, { capture: true });
stageViewport.addEventListener('change', event => {
  if (event.target.matches('select, input[type="radio"], input[type="checkbox"]')) audio.playSfx('cursor');
});

function setSpeed(val) {
  gameSpeed = val;
  speedButtons.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === val)));
}
speedButtons.forEach(b => { b.onclick = () => { setSpeed(Number(b.dataset.speed)); b.blur(); }; });

window.addEventListener('keydown', e => {
  if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    setSpeed(Number(e.code.slice(5)));
  }
});

function showToast(msg) {
  const toast = document.createElement('div');
  toast.className = 'gba-panel';
  toast.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:8px 18px;z-index:999;';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2600);
}

async function getMapData(mapId) {
  const invasion = invasionMaps.find(map => map.mapId === mapId);
  if (invasion) return invasion;
  const continuationMap = continuationMaps.find(map => map.mapId === mapId);
  if (continuationMap) return continuationMap;
  if (mapId === finalsMap.mapId) return finalsMap;
  if (mapId === preliminaryMap.mapId) return preliminaryMap;
  if (!originalMapsCache.has(mapId)) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    const request = fetch(`./src/data/originalMaps/${mapId}.json`, {
      priority: 'high',
      signal: controller.signal,
    }).then(response => {
      if (!response.ok) throw new Error(`地图数据读取失败 (${response.status})`);
      return response.json();
    }).catch(error => {
      originalMapsCache.delete(mapId);
      throw error;
    }).finally(() => clearTimeout(timeout));
    originalMapsCache.set(mapId, request);
  }
  return originalMapsCache.get(mapId);
}

function clearMapFeedback() {
  clearTimeout(mapLoadingTimer);
  mapFeedback?.remove();
  mapFeedback = null;
}

function showMapFeedback(message, retry) {
  clearMapFeedback();
  mapFeedback = document.createElement('div');
  mapFeedback.className = 'gba-panel map-load-status';
  mapFeedback.setAttribute('role', 'status');
  mapFeedback.style.cssText = 'position:absolute;left:50%;top:4%;transform:translateX(-50%);width:max-content;max-width:94%;padding:6px 10px;z-index:80;pointer-events:none';
  mapFeedback.textContent = message;
  if (retry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '重新载入';
    button.style.cssText = 'pointer-events:auto;min-height:40px;margin-left:6px';
    button.onclick = retry;
    mapFeedback.append(button);
  }
  uiLayer.parentElement.append(mapFeedback);
}

async function withStageMap(stage, enter, savedUnits) {
  const version = ++screenVersion;
  clearMapFeedback();
  mapLoadingTimer = setTimeout(() => {
    if (version === screenVersion) showMapFeedback('正在载入地图…');
  }, 350);
  loadBattleImage(battlefieldArt(stage).map, 'high');
  // Practice deployments are encoded in the map itself. Suspend saves and
  // regular missions can start fetching the exact team alongside the map.
  if (savedUnits || !stage.practice) {
    preloadRoster(savedUnits ?? createBattleUnits(stage, gameState), { fieldOnly: true });
  }
  let mapData;
  try {
    mapData = await getMapData(stage.mapId);
  } catch {
    if (version === screenVersion) showMapFeedback('地图未能载入', () => withStageMap(stage, enter, savedUnits));
    return;
  }
  if (version !== screenVersion) return;
  clearMapFeedback();
  enter(stage.practice ? deployPracticeStage(stage, mapData) : stage, mapData);
}

function goFreeBattle(stage) {
  if (!stage.online) return withStageMap(stage, goBattle);
  preloadRoster(createBattleUnits(stage, gameState), { fieldOnly: true });
  const version = ++screenVersion;
  return getMapData(stage.mapId).then(map => {
    if (version === screenVersion) goBattle(stage, map);
    else stage.online.close();
  }).catch(() => { stage.online.close(); goMultiplayer(); showToast('战场地图读取失败。'); });
}

function goMultiplayer() {
  switchScreen(() => openMultiplayerLobby({ uiLayer, gameState, onStart: goFreeBattle, onBack: goHub }));
}

function switchScreen(fn) {
  screenVersion++;
  clearMapFeedback();
  debugPanel?.cancelPreview();
  currentCleanup?.();
  currentCleanup = null;
  battleDebug = null;
  uiLayer.innerHTML = '';
  currentCleanup = fn() || null;
  debugPanel?.refresh();
}

function restoreLoadedSkills(member, skillField = 'learnedSkills') {
  const actor = ACTORS[member.actorId];
  if (!actor) return;
  member.attrRanks ??= {};
  member.skillRanks ??= {};
  const retired = member.actorId === 1 ? 'harem_jutsu' : member.actorId === 3 ? 'shadow_clone' : null;
  const skills = member[skillField] ?? [];
  member[skillField] = retired ? skills.filter(id => id !== retired) : skills;
  if (member.actorId === 1) delete member.skillRanks.harem_jutsu;
  for (const id of actor.initialSkills) {
    if (!member[skillField].includes(id)) member[skillField].push(id);
  }
  for (const { level, skillId, grantOnLoad } of actor.unlockSkillsByLevel) {
    if (grantOnLoad && level <= member.level && !member[skillField].includes(skillId)) member[skillField].push(skillId);
  }
}

function goTitle(returnToExtras = false) {
  switchScreen(() => renderTitleScreen({
    uiLayer,
    canvas,
    gameState,
    freeModeStartLevel: FREE_MODE_START_LEVEL,
    onStartFreeMode: startFreeMode,
    onSquadMatch: () => goSquadSetup(),
    returnToExtras: returnToExtras === true,
    onResumeBattle: save => {
      const stage = save && getStageDefinition(save.stageId);
      if (!stage) return showToast('中断档的关卡不可用。');
      return withStageMap(stage, (deployed, map) => {
        gameState = migrateCampaign(save.state, save.stageId);
        restoreStageEntry(stage);
        restoreCampaignTraining(gameState);
        for (const member of gameState.party) {
          if (member.actorId === 1) restoreLoadedSkills(member);
        }
        for (const unit of save.battle.units) {
          if (unit.side === 'player' && unit.actorId === 1) restoreLoadedSkills(unit, 'skills');
        }
        goBattle(deployed, map, save.battle);
      }, save.battle.units).catch(() => showToast('中断战斗读取失败。'));
    },
    onNewGame: () => {
      gameState = createFreshState();
      // 保留完整原版新手教学流程：教学引导 → 第40关宝箱 → 第41关木叶丸 → 忍者学校分班 → 木叶之里
      goStory(TUTORIAL_INTRO_STORY, () => goBriefing(40));
    },
    onLoadGame: (loadedState, save) => {
      for (const member of loadedState.party || []) restoreLoadedSkills(member);
      gameState = migrateCampaign(loadedState, save?.sceneType === 'briefing' ? save.stageId : undefined);
      restoreCampaignTraining(gameState);
      gameState.flags ??= {};
      if (save?.sceneType === 'briefing') {
        const stage = getStageDefinition(save.stageId) || Object.values(STAGES).find(s => s.chapterTitle === save.chapterTitle);
        if (stage) {
          restoreStageEntry(stage);
          return goBriefing(stage.id);
        }
      }
      goHub();
    },
  }));
}

function startFreeMode() {
  const tutorialIds = Object.values(STAGES).filter(stage => stage.isTutorial).map(stage => stage.id);
  const checkpointIndex = CAMPAIGN_SEQUENCE.indexOf(FREE_MODE_CHECKPOINT);
  gameState = createFreshState(FREE_MODE_START_LEVEL);
  gameState.currentRegion = STAGES[FREE_MODE_CHECKPOINT].region;
  gameState.clearedStages = [...tutorialIds, ...CAMPAIGN_SEQUENCE.slice(0, checkpointIndex + 1)];
  gameState.flags.customExamPassed = true;
  gameState.flags.freeMode = true;
  restoreCampaignTraining(gameState);
  goHub();
}

function goStory(lines, onFinish, fallbackBg = './assets/art/village-konoha.png', choiceOptions = {}) {
  switchScreen(() => renderStoryScreen({
    uiLayer,
    canvas,
    lines,
    fallbackBg,
    gameState,
    ...choiceOptions,
    getSpeed: () => gameSpeed,
    setSpeed,
    onFinish,
  }));
}

function goHub() {
  const returnView = gameState.flags.singleStageReplay;
  delete gameState.flags.singleStageReplay;
  switchScreen(() => renderHubScreen({
    uiLayer,
    canvas,
    gameState,
    returnView,
    onFreeBattle: goFreeBattle,
    onMultiplayer: goMultiplayer,
    onBackTitle: goTitle,
    onEnterStage: (stageId, singleStageView) => {
      if (singleStageView) gameState.flags.singleStageReplay = { stageId, ...singleStageView };
      goBriefing(stageId);
    },
    onEnterExamStory: enterExamStory,
    onNotify: showToast,
  }));
}

function enterExamStory(stageId) {
  gameState.flags.examStoryStage = stageId;
  gameState.currentRegion = examStoryLocation(stageId).region;
  goBriefing(stageId);
}

function getStageDefinition(stageId) {
  const definition = STAGES[stageId];
  if (!definition) return customPracticeStages.find(stage => stage.id === stageId);
  const story = customStories[stageId];
  const branches = customStageChoices[stageId];
  return definition && (story || branches) ? {
    ...definition,
    preBattleStory: [...(story?.before ?? definition.preBattleStory ?? []), ...(branches?.before ?? [])],
    postBattleStory: [...(story?.after ?? definition.postBattleStory ?? []), ...(branches?.after ?? [])],
  } : definition;
}

function goBriefing(stageId, { bypassExam = false } = {}) {
  if (!bypassExam && customExam?.nextStage === stageId && gameState.clearedStages.includes(customExam.afterStage) &&
      !gameState.flags.customExamPassed && !gameState.clearedStages.includes(stageId)) return goCustomExam();
  const stage = getStageDefinition(stageId);
  if (!stage) return showToast('该关卡正在制作中！');
  rememberTutorial(stage);
  return withStageMap(stage, showBriefing);
}

function rememberTutorial(stage) {
  if (stage.isTutorial && !gameState.clearedStages.includes(stage.id)) {
    gameState.flags.pendingTutorialStage = stage.id;
    gameState.currentRegion = 'konoha';
  }
}

function restoreStageEntry(stage) {
  // Older briefing/suspend saves encode continuous replays with the story cursor.
  if (!gameState.flags.singleStageReplay && campaignPassed(gameState, stage.id) &&
      gameState.flags.examStoryStage !== stage.id) {
    gameState.flags.singleStageReplay = {
      stageId: stage.id, region: gameState.currentRegion, storyPlaces: Boolean(gameState.flags.examStoryStage),
    };
  }
}

function showBriefing(stage, mapData) {
  switchScreen(() => renderBriefingScreen({
    uiLayer,
    canvas,
    gameState,
    stage,
    mapData,
    onStartBattle: () => {
      if (stage.preBattleStory?.length) {
        goStageStory(stage, 'before', () => goBattle(stage, mapData));
      } else {
        goBattle(stage, mapData);
      }
    },
    onBackHub: goHub,
    onNotify: showToast,
  }));
}

function goSquadSetup(initial=defaultSquad()) {
  switchScreen(()=>renderSquadSetup({uiLayer,initial,stages:STAGES,loadMap:getMapData,
    onBack:()=>goTitle(true),onStart:startSquadMatch}));
}

function startSquadMatch(choice) {
  const stage=squadStage(choice,STAGES);
  if (!stage) return goSquadSetup();
  const onBack=()=>goSquadSetup(choice);
  const onRestart=()=>startSquadMatch(choice);
  // A match never uses the campaign results, equipment, or suspend handlers.
  return withStageMap(stage,(stage,mapData)=>switchScreen(()=>renderBattleScreen({
    uiLayer,canvas,stage,mapData,gameState:structuredClone(gameState),
    getSpeed:()=>gameSpeed,setSpeed,registerDebug:controller=>{battleDebug=controller;},
    onRestart,onRetreat:onBack,onSuspend:null,
    onVictory:result=>switchScreen(()=>renderSquadResults({uiLayer,stage,result,onBack,onRestart})),
    onDefeat:onBack,
  })));
}

function goStageStory(stage, phase, onFinish) {
  const lines = phase === 'before' ? stage.preBattleStory : stage.postBattleStory;
  goStory(lines, onFinish, stage.mapImage, {
    bgm: phase === 'after' && stage.exam?.finale ? SCENE_TRACKS.credits : SCENE_TRACKS.story,
    choiceScope: 'stage:' + stage.id,
    choicePhase: phase,
    combinationRewards: customStageChoices[stage.id]?.rewards ?? [],
  });
}

function goCustomExam() {
  switchScreen(() => runExam(uiLayer, customExam, score => {
    gameState.flags.customExamPassed = true;
    gameState.flags.customExamScore = score;
    goBriefing(customExam.nextStage);
  }));
}

function goBattle(stage, mapData, resume) {
  rememberTutorial(stage);
  const canSuspend = !stage.free && !stage.practice;
  const clearSuspend = () => { if (canSuspend) clearBattleSuspend(stage.id); };
  switchScreen(() => renderBattleScreen({
    uiLayer,
    canvas,
    gameState,
    stage,
    mapData,
    resume,
    getSpeed: () => gameSpeed,
    setSpeed,
    registerDebug: controller => { battleDebug = controller; },
    onRestart: () => { clearSuspend(); goBattle(stage, mapData); },
    onRetreat: () => { clearSuspend(); goHub(); },
    onSuspend: canSuspend ? snapshot => { writeBattleSuspend(stage.id, gameState, snapshot); goTitle(); } : null,
    onVictory: battleResult => {
      clearSuspend();
      if (stage.hotseatPvp) {
        switchScreen(() => renderHotseatResults({ uiLayer, ...battleResult, onBack: stage.online ? goMultiplayer : goHub }));
        return;
      }
      if (stage.free) {
        switchScreen(() => renderFreeVictory({ uiLayer, outcomeCue: battleResult.outcomeCue, onBack: goHub }));
        return;
      }
      switchScreen(() => renderResultsScreen({
        uiLayer,
        gameState,
        stage,
        battleResult,
        onDone: () => {
          const next = () => {
            if (stage.practice || gameState.flags.singleStageReplay?.stageId === stage.id) return goHub();
            if (gameState.flags.pendingTutorialStage === stage.id) delete gameState.flags.pendingTutorialStage;
            if (stage.id === customExam?.afterStage && !gameState.flags.customExamPassed) return goCustomExam();
            if (stage.id === 40) return goBriefing(41);
            if (stage.id === 41) return goStory(OPENING_STORY, () => goHub());
            if (stage.id === 46) gameState.flags.freeMode = true;
            if (stage.exam?.finale) gameState.storyCleared = true;
            if (gameState.flags.examStoryStage === stage.id) {
              if (stage.nextStageId) return enterExamStory(stage.nextStageId);
              delete gameState.flags.examStoryStage;
            }
            if ([61,62,161,162].includes(stage.id) && stage.nextStageId && !campaignPassed(gameState,stage.nextStageId)) return enterExamStory(stage.nextStageId);
            if (stage.enterHubAfter === false && stage.nextStageId) return goBriefing(stage.nextStageId);
            return goHub();
          };
          if (stage.postBattleStory?.length) {
            goStageStory(stage, 'after', next);
          } else {
            next();
          }
        },
      }));
    },
    onDefeat: outcomeCue => { clearSuspend(); switchScreen(() => renderDefeatScreen({ uiLayer, outcomeCue, onBack: goHub })); },
  }));
}

window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const modal = document.getElementById('modal-layer');
  const panel = modal.hidden ? uiLayer : modal;
  const current = document.activeElement;
  if (current?.matches('select,input') && !['Escape','KeyX','KeyK'].includes(event.code)) return;
  const controls = [...panel.querySelectorAll('button:not(:disabled),select,[data-actor]')].filter(el=>el.getClientRects().length);
  const direction = ['ArrowUp','KeyW','ArrowLeft','KeyA'].includes(event.code) ? -1 :
    ['ArrowDown','KeyS','ArrowRight','KeyD'].includes(event.code) ? 1 : 0;
  if (['KeyQ','KeyE'].includes(event.code) && panel.querySelector('#insp-toggle')) {
    panel.querySelector('#insp-toggle').click();
  } else if (direction && controls.length) {
    const i = controls.indexOf(current);
    const next = controls[i<0 ? 0 : (i+direction+controls.length)%controls.length];
    if (!next.matches('button,select')) next.tabIndex = 0;
    next.focus();
  } else if (['KeyZ','KeyJ','Enter','Space'].includes(event.code)) {
    const action = panel.contains(current) && controls.includes(current) ? current :
      panel.querySelector('[data-choice],#story-box:not([hidden]),#briefing-root,#res-victory,.result-continue,#title-cover') || controls[0];
    if (!action || event.repeat) return;
    action.click();
  } else if (['KeyX','KeyK','Escape'].includes(event.code)) {
    const back = panel.querySelector('#save-confirm-bar:not([hidden]) #save-confirm-no') ??
      [...panel.querySelectorAll('[id$="-close"],[id$="-back"],#hub-menu-back,#bf-back,#title-back-cover')].find(el=>el.getClientRects().length);
    if (!back) return;
    back.click();
  } else return;
  event.preventDefault();
});
function clearGameModal() {
  const modal = document.getElementById('modal-layer');
  modal.hidden = true;
  modal.replaceChildren();
}

function debugJump(stageId, destination = 'battle') {
  const id = Number(stageId);
  if (!Object.hasOwn(STAGES, id)) throw new Error('关卡 ID 无效');
  if (!['battle', 'briefing'].includes(destination)) throw new Error('关卡入口无效');
  debugPanel?.hide();
  clearGameModal();
  if (destination === 'briefing') return goBriefing(id, { bypassExam: true });
  return withStageMap(getStageDefinition(id), goBattle);
}

function initDebugPanel() {
  debugPanelLoad ??= import('./screens/debugPanel.js').then(({ mountDebugPanel }) => {
    debugPanel = mountDebugPanel({
      showEntry: debugQuery, getState: () => gameState, getBattle: () => battleDebug,
      getSpeed: () => gameSpeed, jump: debugJump,
      resetState: () => { gameState = createFreshState(); return gameState; },
      hub: () => { clearGameModal(); goHub(); },
      exam: () => { clearGameModal(); goCustomExam(); },
      free: () => {
        clearGameModal();
        switchScreen(() => runFreeSetup(uiLayer, customFreeBattle, goFreeBattle, goHub));
      },
    });
    if (debugQuery) {
      window.konohaDebug = Object.freeze({
        stages: Object.freeze(Object.keys(STAGES).map(Number)),
        jump: debugJump,
        inspect: () => ({ state: structuredClone(gameState), battle: battleDebug?.inspect() ?? null }),
      });
    }
    return debugPanel;
  }).catch(error => {
    debugPanelLoad = null;
    showToast('调试台加载失败');
    console.error(error);
  });
  return debugPanelLoad;
}

window.addEventListener('keydown', event => {
  if (event.code === 'F9' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) initDebugPanel().then(panel => panel?.toggle());
  } else {
    debugPanel?.handleKey(event);
  }
}, true);

if (debugQuery) initDebugPanel();
// Old bookmarks with both trial and mode also open the independent extra.
if (new URLSearchParams(location.search).get('mode')==='control') {
  goSquadSetup();
} else if (trialStage) {
  gameState = createFreshState(FREE_MODE_START_LEVEL);
  gameState.currentRegion = 'forest';
  gameState.clearedStages = [40, 41, ...CAMPAIGN_SEQUENCE.slice(0, CAMPAIGN_SEQUENCE.indexOf(trialStage))];
  Object.assign(gameState.flags, { customExamPassed: true, freeMode: true });
  restoreCampaignTraining(gameState);
  goBriefing(trialStage);
} else {
  goTitle();
}

