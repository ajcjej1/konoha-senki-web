import { ACTORS } from '../data/actors.js';
import { BATTLE_BANNERS, POSE_COLUMNS, SKILL_RECORD_MAP, TECHNIQUE_LAYERS, VFX_STRIPS } from '../data/battleAssetManifest.js';
import { CAMPAIGN_SEQUENCE, HUB_REGIONS, STAGES } from '../data/stages.js';
import { CHAIN_COMBOS, SKILLS } from '../data/skills.js';
import { healingAmount, TOOLS } from '../data/tools.js';
import { customCrisisPassives, customExam, customPreviewSkills, NINJA_CARD_PROFILES } from '../data/customPlay.js';
import { previewCaster, previewAppearance } from '../data/previewFighters.js';
import { computeStatsAtLevel, MAX_LEVEL } from '../core/growth.js';
import { BATTLE_ARENAS, drawBattleBanner, drawStrip, loadArena, loadBattleImage, loadCutinLayers, loadCutinRecord, preloadBattleEffects } from './battleAssets.js';
import { drawFieldModel } from './battleFieldModels.js';
import { animateAtSpeed, drawPosePreview, getStagePresentation, playBattleStage, toStageUnit } from './battleStage.js';

const TUTORIALS = [40, 41];
const STAGE_ORDER = [...new Set([...TUTORIALS, ...CAMPAIGN_SEQUENCE, ...Object.keys(STAGES).map(Number)])];
const CHECKPOINTS = [
  { id: 'konoha', name: '木叶委托起点', through: 45, level: 4, region: 'konoha' },
  { id: 'wave', name: '波之国起点', through: 18, level: 16, region: 'wave', materials: 10 },
  { id: 'exam', name: '中忍考试起点', through: customExam.afterStage, level: 25, region: 'forest', materials: 10, fuma: 5 },
  { id: 'clear', name: '全通关自由模式', through: 77, level: 30, region: 'konoha', materials: 10, fuma: 5, cleared: true },
];

function setPartyLevel(state, level) {
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) throw new Error('请输入 1–' + MAX_LEVEL + ' 的整数等级');
  for (const member of state.party) {
    const actor = ACTORS[member.actorId];
    if (member.level !== level) member.exp = 0;
    member.level = level;
    member.attrRanks ??= {};
    member.skillRanks ??= {};
    const levelSkills = new Map(actor.unlockSkillsByLevel.map(({ skillId, level }) => [skillId, level]));
    const unlockedAtLevel = id => !levelSkills.has(id) || levelSkills.get(id) <= level;
    member.learnedSkills = [...new Set([
      ...actor.initialSkills,
      ...(member.learnedSkills ?? []).filter(unlockedAtLevel),
      ...[...levelSkills.keys()].filter(unlockedAtLevel),
    ])];
    for (const id of Object.keys(member.skillRanks)) {
      if (!member.learnedSkills.includes(id)) {
        member.trainingPoints = (member.trainingPoints ?? 0) + member.skillRanks[id];
        delete member.skillRanks[id];
      }
    }
    const spent = [...Object.values(member.attrRanks), ...Object.values(member.skillRanks)].reduce((sum, count) => sum + count, 0);
    member.trainingPoints = Math.max(member.trainingPoints ?? 0, level - spent, 6);
  }
}

function grantStock(state, items, count) {
  for (const id of items) state.inventory[id] = (Number(state.inventory[id]) || 0) + count;
}

function grantCards(state) {
  const samples = new Set(Object.values(TOOLS).filter(tool => tool.kind === 'card' || tool.name.startsWith('忍识卡')).map(tool => tool.id));
  for (const stage of Object.values(STAGES)) {
    for (const id of [...stage.fixedSupplies, ...(stage.chests ?? []).flatMap(chest => chest.rewards)]) {
      if (id.startsWith('忍识卡')) samples.add(id);
    }
  }
  for (const id of Object.keys(NINJA_CARD_PROFILES)) samples.add(id);
  for (const id of samples) state.inventory[id] = Math.max(1, Number(state.inventory[id]) || 0);
  return samples.size;
}

function applyCheckpoint(state, checkpoint) {
  const { through, level, region, materials, fuma, cleared } = checkpoint;
  state.clearedStages = cleared
    ? [...STAGE_ORDER]
    : [...TUTORIALS, ...CAMPAIGN_SEQUENCE.slice(0, CAMPAIGN_SEQUENCE.indexOf(through) + 1)];
  state.storyCleared = Boolean(cleared);
  state.currentRegion = region;
  state.visitedRegions = [...new Set(['konoha', ...state.clearedStages.map(id => STAGES[id].region).filter(Boolean), region])];
  if (cleared) {
    state.visitedRegions = Object.keys(HUB_REGIONS);
    state.flags.customExamPassed = true;
    state.flags.customExamScore = customExam.questions.length;
  }
  if (materials) grantStock(state, Object.values(TOOLS).filter(tool => tool.kind === 'material').map(tool => tool.id), materials);
  if (materials) grantStock(state, ['shuriken', 'dart', 'eight_shuriken', 'pill', 'smoke'], materials);
  if (fuma) grantStock(state, ['fuma_shuriken', 'paper_tag', 'mini_scroll'], fuma);
  setPartyLevel(state, level);
}

const chainPreviewIds = {
  'fireball+strong_eight_shuriken': 'phoenix_flower_strong',
  'fireball+super_eight_shuriken': 'phoenix_flower_super',
};
const chainPreviews = Object.entries(CHAIN_COMBOS).map(([pair, combo]) => ({
  ...combo,
  id: chainPreviewIds[pair] ?? combo.id,
  skillId: combo.id,
  ...(pair.startsWith('multi_clone+') && { actorId: 1 }),
  category: 'ninjutsu',
  chakraCost: pair.split('+').reduce((cost, id) => cost + (SKILLS[id]?.chakraCost ?? 0), 0),
}));
const previewSkills = [
  ...Object.values(SKILLS),
  ...chainPreviews,
  ...Object.values(customPreviewSkills),
];
const toolList = Object.values(TOOLS).filter(tool => tool.kind === 'gear');
const previewPresets = [
  { ...SKILLS.combo, id: 'assist', skillId: 'combo', name: '双人合击', assist: true },
  { id: 'crisis_hp', skillId: 'crisis', name: '危机觉醒 · 回复体力', actorId: 2, effect: 'crisis', healHp: 60 },
  { id: 'crisis_chakra', skillId: 'crisis', name: '绝境回气 · 查克拉全满', actorId: 1, effect: 'crisis', restoreChakra: true },
  { id: 'layered_cutin', name: '多层特写', effect: 'support', category: 'ninjutsu' },
];
const recordTitles = new Map();
for (const [actorId, mapping] of Object.entries(SKILL_RECORD_MAP)) {
  for (const [skillId, recordId] of Object.entries(mapping)) {
    const label = skillId === 'crisis' ? customCrisisPassives[actorId]?.name : previewSkills.find(skill => skill.id === skillId)?.name;
    if (label && !recordTitles.has(recordId)) recordTitles.set(recordId, label);
  }
}
const previewRecords = Object.values(TECHNIQUE_LAYERS).map(({ recordId, actorId }) => ({
  id: recordId, recordId, actorId, effect: 'support',
  name: `${ACTORS[actorId].shortName} · ${recordTitles.get(recordId) ?? (actorId === 12 ? '八门遁甲特写' : '奥义特写')}`,
}));
const arenaNames = { forest: '森林', alley: '街巷', ice: '冰面', town: '城镇', warehouse: '仓库',
  bridge: '波之国大桥', academy: '忍者学校', corridor: '木墙走廊', death_forest: '死亡森林' };
const poseNames = ['待机', '奔跑 1', '奔跑 2', '腾空', '结印', '蓄力', '打击 1', '打击 2', '投掷', '受击', '倒地'];
const effectNames = { smoke: '烟雾', explosion: '爆炸', hit: '打击', heal: '回复', dispel: '解术', log: '替身木桩',
  thrust: '突刺', lightning: '雷光', slash: '刀光', fire: '火遁', water: '水遁', ground_tag: '地面引爆符' };

function createPreview(getSpeed) {
  const images = new Map();
  let previewModal;
  function loadImage(src) {
    if (!src) return null;
    if (!images.has(src)) {
      const image = new Image();
      image.src = src;
      images.set(src, image);
    }
    return images.get(src);
  }

  function unit(actorId, side, form, visualActorId) {
    const actor = ACTORS[actorId];
    const stats = computeStatsAtLevel(actor, 20);
    return toStageUnit({
      actorId, side, visualActorId, name: actor.name, shortName: actor.shortName,
      hp: stats.hp, maxHp: stats.hp, chakra: stats.chakra, maxChakra: stats.chakra,
    }, loadImage, form);
  }

  async function showPreview(draw) {
    const modal = document.createElement('div');
    modal.id = 'debug-preview';
    modal.className = 'modal-layer';
    modal.style.zIndex = '60';
    modal.hidden = true;
    previewModal = modal;
    document.getElementById('stage-viewport').append(modal);
    try {
      await draw(modal, () => previewModal === modal);
    } finally {
      modal.remove();
      if (previewModal === modal) previewModal = null;
    }
  }

  function decode(images) {
    return Promise.allSettled([...new Set(images.filter(Boolean))].map(image => image.decode()));
  }

  async function play(casterId, targetId, action, arena) {
    if (action.id === 'layered_cutin') {
      const skills = SKILL_RECORD_MAP[casterId] ?? {};
      action = { ...action, recordId: Object.values(skills)[0] };
    }
    casterId = previewCaster(action, casterId);
    const look = previewAppearance(action.id, casterId);
    const caster = unit(look.actorId ?? casterId, 'player', look.form);
    const target = unit(targetId, 'enemy');
    const assist = look.partner ? unit(look.partner, 'player', undefined, look.partnerModel)
      : action.assist ? unit(caster.actorId, 'player') : null;
    const scene = getStagePresentation(caster.actorId, action, Boolean(assist));
    const disguiseAppearance = look.effect ? unit(look.nextActor ?? casterId, 'player', look.nextForm) : null;
    if (look.effect) Object.assign(scene, {effect: look.effect, jutsu: true});
    const { spec, effect } = scene;
    const selfHeal = action.selfHeal || effect === 'crisis' || (effect === 'heal' && action.category === 'heal' && (action.healHp != null || action.healRatio));
    const recoveryUnit = selfHeal ? caster : target;
    if (effect === 'heal') recoveryUnit.side = 'player';
    const recoveryTarget = selfHeal ? 'caster' : 'target';
    if (effect === 'heal' || effect === 'crisis') recoveryUnit.hp = Math.max(1, Math.floor(recoveryUnit.maxHp * .24));
    if (action.restoreChakra) recoveryUnit.chakra = 0;
    const beforeCaster = { ...caster };
    const beforeTarget = { ...target };
    const sheet = loadImage(spec.sheet);
    const cost = action.chakraCost ?? 0;
    const attack = ['fire', 'heavy', 'lightning', 'strike', 'projectile', 'explosion'].includes(effect)
      || Boolean(assist) || (effect === 'support' && action.bindTurns > 0 && action.power > 0);
    const supportDamage = assist && !disguiseAppearance ? 22 : 0;
    const damage = attack && !disguiseAppearance ? (action.power ?? 12) * (action.hits ?? 1) + supportDamage : 0;
    caster.chakra = Math.max(0, caster.chakra - cost);
    caster.hp = Math.max(1, caster.hp - (action.hpCost ?? 0));
    target.hp = Math.max(0, target.hp - damage);
    const gains = [];
    if (action.attackUpPct) gains.push(`攻击 +${Math.round(action.attackUpPct * 100)}%`);
    if (action.defenseUpPct) gains.push(`防御 +${Math.round(action.defenseUpPct * 100)}%`);
    if (action.restoreChakra===true) {
      caster.chakra = caster.maxChakra;
      gains.push('查克拉全满');
    } else if (effect === 'heal' || effect === 'crisis') {
      const before = recoveryUnit.hp;
      const amount = healingAmount(action, recoveryUnit.maxHp) || action.power || 0;
      recoveryUnit.hp = Math.min(recoveryUnit.maxHp, before + amount);
      if(amount)gains.push('+' + (recoveryUnit.hp - before) + ' HP');
      if(action.restoreChakra){
        const previous=recoveryUnit.chakra;
        recoveryUnit.chakra=Math.min(recoveryUnit.maxChakra,previous+action.restoreChakra);
        gains.push('+'+(recoveryUnit.chakra-previous)+' 查克拉');
      }
    }
    return showPreview(async (modal, alive) => {
      preloadBattleEffects();
      const layers = scene.jutsu ? Object.values(action.recordId == null
        ? loadCutinLayers(caster.actorId, scene.skillId) : loadCutinRecord(action.recordId, caster.actorId)) : [];
      await decode([caster.image, caster.sideImage, caster.combatImage, target.image, target.sideImage,
        target.combatImage, loadArena(arena), sheet, ...layers]);
      if (!alive()) return;
      await playBattleStage({
        ...scene, recordId: action.recordId, modal, caster,
        target: selfHeal || action.category === 'self_buff' || ['clone', 'teleport'].includes(effect) ? null : target,
        support: assist, disguiseAppearance, arena, sheet, cost, hpCost: action.hpCost, beforeCaster, beforeTarget, damage, supportDamage,
        hits: action.hits ?? 1, poisoned: Boolean(action.poison), gains, recoveryTarget,
        isControl: action.power === 0 && action.bindTurns > 0,
        boundInflicted: action.bindTurns > 0, chakraDrained: action.chakraDrain,
        getSpeed, alive,
      });
    });
  }

  function playAsset(casterId, arena, pose, effect) {
    const actor = pose ? unit(casterId, 'player') : null;
    const banner = BATTLE_BANNERS[effect];
    const label = pose ? poseNames[POSE_COLUMNS[pose]] : effectNames[effect] ?? { start: '开始', victory: '胜利', defeat: '失败' }[effect];
    return showPreview(async (modal, alive) => {
      await decode(actor ? [actor.image, actor.sideImage, actor.combatImage, loadArena(arena)]
        : [loadBattleImage(banner?.src ?? VFX_STRIPS[effect]?.src)]);
      if (!alive()) return;
      const stage = document.createElement('section');
      stage.className = 'skill-stage';
      stage.dataset.arena = arena;
      const art = document.createElement('canvas');
      art.width = 240;
      art.height = 160;
      art.setAttribute('aria-label', label);
      const cue = document.createElement('div');
      cue.className = 'skill-stage-cue';
      cue.textContent = label + ' · 点击关闭';
      stage.append(art, cue);
      stage.onclick = () => modal.remove();
      modal.replaceChildren(stage);
      modal.hidden = false;
      const ctx = art.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      await animateAtSpeed(3800, getSpeed, () => alive() && modal.isConnected, p => {
        if (actor) {
          drawPosePreview(ctx, actor, arena, pose);
          return;
        }
        ctx.fillStyle = '#162329';
        ctx.fillRect(0, 0, art.width, art.height);
        if (banner) drawBattleBanner(ctx, effect, 120, 80, 160);
        else if (effect === 'ground_tag') {
          ctx.save();
          ctx.translate(92, 80);
          ctx.scale(2, 2);
          drawFieldModel(ctx, 'trap', 0, 0, 2, 'player', p * 2200, 0);
          ctx.restore();
        } else drawStrip(ctx, effect, (p * 3) % 1, 120, 80, 1.65);
      });
    });
  }

  return {
    play,
    playAsset,
    get active() { return Boolean(previewModal); },
    cancel() {
      previewModal?.remove();
      previewModal = null;
    },
    skip: () => previewModal?.querySelector('.skill-stage')?.click(),
  };
}

export function mountDebugPanel({ showEntry, getState, getBattle, getSpeed, resetState, jump, hub, exam, free }) {
  const panel = document.createElement('aside');
  panel.id = 'debug-panel';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'debug-title');
  panel.innerHTML = `
    <header><strong id="debug-title">开发者调试台</strong><button type="button" id="debug-close">关闭 (F9)</button></header>
    <div class="debug-grid">
      <fieldset>
        <legend>关卡跳转</legend>
        <label for="debug-stage">关卡</label>
        <select id="debug-stage"></select>
        <div><button type="button" id="debug-briefing">进简报</button><button type="button" id="debug-battle">直达战场</button></div>
      </fieldset>
      <fieldset>
        <legend>进度检查点</legend>
        <div id="debug-checkpoints"></div>
        <div><button type="button" id="debug-exam">直达中忍笔试</button><button type="button" id="debug-free">直达自由战斗</button><button type="button" id="debug-hub">返回据点</button></div>
      </fieldset>
      <fieldset>
        <legend>队伍与仓库</legend>
        <label for="debug-level">全队等级</label>
        <input type="number" id="debug-level" min="1" max="${MAX_LEVEL}" value="5" step="1" required>
        <button type="button" id="debug-set-level">设置等级</button>
        <div id="debug-levels"></div>
        <div><button type="button" id="debug-stock">忍具 / 素材各 +10</button><button type="button" id="debug-cards">解锁忍识卡样例</button></div>
      </fieldset>
      <fieldset>
        <legend>战中调试</legend>
        <div>
          <button type="button" data-battle-action="victory">一键本关胜利</button>
          <button type="button" data-battle-action="refill">我方满血满查克拉</button>
          <button type="button" data-battle-action="lowHp">我方降血至 5%</button>
          <button type="button" data-battle-action="weaken">敌人全体残血（HP=1）</button>
        </div>
      </fieldset>
      <fieldset class="debug-viewer">
        <legend>技能与演出预览</legend>
        <div>
          <label>施法角色<select id="debug-caster"></select></label>
          <label>目标角色<select id="debug-target"></select></label>
          <label>舞台<select id="debug-arena"></select></label>
          <label>技能 / 忍具<select id="debug-action"></select></label>
          <button type="button" id="debug-play">播放演出</button>
        </div>
        <div>
          <label>角色姿态<select id="debug-pose"></select></label>
          <button type="button" id="debug-show-pose">预览姿态</button>
          <label>特效 / 横幅<select id="debug-vfx"></select></label>
          <button type="button" id="debug-show-vfx">预览特效</button>
        </div>
      </fieldset>
    </div>
    <output id="debug-status" role="status" aria-live="polite"></output>`;
  const style = document.createElement('style');
  style.textContent = `
    #debug-panel { position:fixed; z-index:1000; inset:54px 12px auto auto; width:min(630px,calc(100vw - 24px)); max-height:calc(100dvh - 66px); overflow:auto; box-sizing:border-box; padding:12px; background:#182128; color:#eef4f5; border:1px solid #52636a; border-radius:8px; box-shadow:0 8px 30px #0008; color-scheme:dark; font:14px/1.4 system-ui,sans-serif; }
    #debug-panel[hidden], #debug-preview[hidden] { display:none; }
    #debug-panel header { display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; }
    #debug-panel .debug-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr)); gap:8px; }
    #debug-panel fieldset { min-width:0; padding:6px 8px; border:1px solid #52636a; border-radius:5px; }
    #debug-panel :is(button,select,input) { box-sizing:border-box; max-width:100%; margin:2px; padding:4px 6px; border:1px solid #617680; border-radius:4px; color:inherit; background:#263740; font:inherit; }
    #debug-panel button { cursor:pointer; }
    #debug-panel button:disabled { opacity:.45; cursor:default; }
    #debug-panel input { width:4.5em; }
    #debug-panel .debug-viewer { grid-column:1/-1; }
    #debug-panel output { display:block; min-height:1.4em; padding:4px 2px 0; color:#b9d8be; }
    #debug-panel output[data-error] { color:#ffb3aa; }`;
  document.head.append(style);
  document.body.append(panel);

  const byId = id => panel.querySelector('#debug-' + id);
  const close = byId('close');
  const stageSelect = byId('stage');
  const caster = byId('caster');
  const target = byId('target');
  const actionMenu = byId('action');
  const arena = byId('arena');
  const pose = byId('pose');
  const vfx = byId('vfx');
  const levelInput = byId('level');
  const status = byId('status');
  const battleButtons = [...panel.querySelectorAll('[data-battle-action]')];
  const preview = createPreview(getSpeed);
  let previousFocus;
  let entry;
  if (showEntry) {
    entry = document.createElement('button');
    entry.type = 'button';
    entry.id = 'debug-entry';
    entry.textContent = 'DEBUG';
    entry.setAttribute('aria-controls', panel.id);
    entry.setAttribute('aria-expanded', 'false');
    entry.onclick = toggle;
    const playback = document.querySelector('.toolbar-playback') ?? document.querySelector('.toolbar');
    playback.append(entry);
  }

  function setStatus(message, error = false) {
    status.value = message;
    status.toggleAttribute('data-error', error);
  }
  function hide() {
    if (panel.hidden) return;
    panel.hidden = true;
    entry?.setAttribute('aria-expanded', 'false');
    if (previousFocus?.isConnected && previousFocus !== document.body) previousFocus.focus();
    else document.activeElement?.blur();
  }
  function refresh() {
    const battle = getBattle();
    for (const button of battleButtons) button.disabled = !battle;
  }
  function toggle() {
    preview.cancel();
    if (!panel.hidden) return hide();
    previousFocus = document.activeElement;
    refresh();
    panel.hidden = false;
    entry?.setAttribute('aria-expanded', 'true');
    close.focus();
  }
  function run(action) {
    return async () => {
      try {
        const message = await action();
        setStatus(typeof message === 'string' ? message : '');
      } catch (error) {
        setStatus(error.message || String(error), true);
        if (panel.hidden) toggle();
        console.error(error);
      }
    };
  }
  function navigate(action) {
    hide();
    return action();
  }

  for (const id of STAGE_ORDER) {
    const stage = STAGES[id];
    const title = stage.chapterTitle.includes(stage.title) ? stage.chapterTitle : stage.chapterTitle + ' · ' + stage.title;
    stageSelect.add(new Option('#' + id + ' · ' + title, id));
  }
  for (const actor of Object.values(ACTORS)) {
    caster.add(new Option(actor.name, actor.actorId));
    target.add(new Option(actor.name, actor.actorId));
  }
  target.value = '30';
  for (const key of Object.keys(BATTLE_ARENAS)) arena.add(new Option(arenaNames[key], key));
  for (const [key, column] of Object.entries(POSE_COLUMNS)) pose.add(new Option(poseNames[column], key));
  for (const [key, name] of Object.entries({ ...effectNames, start: '开战横幅', victory: '胜利横幅', defeat: '失败横幅' })) {
    vfx.add(new Option(name, key));
  }
  const shots = new Map();
  for (const [label, list, prefix] of [
    ['技能与连携', previewSkills, 'skill'], ['忍具', toolList, 'tool'], ['双人合击与觉醒', previewPresets, 'preset'],
    ['原版特写 · 75 条', previewRecords, 'record'],
  ]) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const action of list) {
      const key = prefix + ':' + action.id;
      group.append(new Option(action.name + ' (' + action.id + ')', key));
      shots.set(key, action);
    }
    actionMenu.append(group);
  }
  actionMenu.onchange = () => {
    caster.value = previewCaster(shots.get(actionMenu.value), Number(caster.value));
  };

  byId('briefing').onclick = run(() => jump(stageSelect.value, 'briefing'));
  byId('battle').onclick = run(() => jump(stageSelect.value, 'battle'));
  byId('exam').onclick = run(() => navigate(exam));
  byId('free').onclick = run(() => navigate(free));
  byId('hub').onclick = run(() => navigate(hub));
  close.onclick = hide;
  for (const checkpoint of CHECKPOINTS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.checkpoint = checkpoint.id;
    button.textContent = checkpoint.name;
    button.onclick = run(() => navigate(() => {
      applyCheckpoint(resetState(), checkpoint);
      hub();
      return '已切换至' + checkpoint.name;
    }));
    byId('checkpoints').append(button);
  }

  function updateLevel(level) {
    const battle = getBattle();
    if (battle && !battle.ready()) return '请在战斗演出或对手行动结束后重试';
    setPartyLevel(getState(), level);
    battle?.setPartyLevel();
    return '全队已设为 LV ' + level;
  }
  byId('set-level').onclick = run(() => levelInput.reportValidity() && updateLevel(levelInput.valueAsNumber));
  for (const level of [5, 10, 20, 35, 50]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.level = level;
    button.textContent = 'LV ' + level;
    button.onclick = run(() => {
      levelInput.value = level;
      return updateLevel(level);
    });
    byId('levels').append(button);
  }
  byId('stock').onclick = run(() => {
    grantStock(getState(), Object.keys(TOOLS), 10);
    return '已发放全套忍具与强化素材';
  });
  byId('cards').onclick = run(() => '已发放 ' + grantCards(getState()) + ' 种忍识卡样例');
  for (const button of battleButtons) {
    button.onclick = run(() => {
      const battle = getBattle();
      if (!battle?.ready()) return '请在战斗演出或对手行动结束后重试';
      const action = button.dataset.battleAction;
      if (action === 'victory' || action === 'lowHp') hide();
      return battle[action]();
    });
  }
  byId('play').onclick = run(() => navigate(() =>
    preview.play(Number(caster.value), Number(target.value), shots.get(actionMenu.value), arena.value)));
  byId('show-pose').onclick = run(() => navigate(() => preview.playAsset(Number(caster.value), arena.value, pose.value)));
  byId('show-vfx').onclick = run(() => navigate(() => preview.playAsset(Number(caster.value), arena.value, null, vfx.value)));
  refresh();
  return {
    hide, toggle, refresh,
    cancelPreview: () => preview.cancel(),
    handleKey(event) {
      if (preview.active) {
        if (!event.repeat && ['Enter', 'KeyZ', 'KeyJ', 'Space'].includes(event.code)) preview.skip();
        if (event.code === 'Escape') preview.cancel();
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (!panel.hidden && panel.contains(event.target)) {
        if (event.code === 'Escape') {
          hide();
          event.preventDefault();
        }
        event.stopImmediatePropagation();
      }
    },
  };
}
