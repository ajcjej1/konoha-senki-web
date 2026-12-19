import { ACTORS } from '../data/actors.js';
import { MODEL_SHEETS, fieldModelFrame } from '../data/directionalModels.js';
import { COMBAT_SHEETS, POSE_COLUMNS } from '../data/battleAssetManifest.js';
import { loadBattleImage } from './battleAssets.js';
import { SKILLS } from '../data/skills.js';
import { TOOLS } from '../data/tools.js';
import { NINJA_CARD_PROFILES } from '../data/customPlay.js';
import { settleStageRewards } from '../core/campaignRewards.js';
import { applyExpAndGetLevelUps, experienceParticipants } from '../core/growth.js';
import { audio } from '../core/audio.js';
import { SCENE_TRACKS } from '../data/soundtrackManifest.js';

export function renderHotseatResults({ uiLayer, winner, outcomeCue, onBack }) {
  uiLayer.innerHTML = `
    <section class="catalog-screen" id="res-hotseat">
      <header class="gba-panel gba-panel-title"><span>双人同屏</span></header>
      <div class="gba-panel" style="text-align:center;padding:1em;">
        <h2 class="${winner === 1 ? 'txt-blue' : 'txt-red'}">${winner ? `${winner}P 胜利` : '平局'}</h2>
        <button type="button" id="res-hotseat-back">返回据点</button>
      </div>
    </section>`;
  uiLayer.querySelector('#res-hotseat-back').onclick = onBack;
  return () => audio.stopSceneCue(outcomeCue, { resumeBgm: false });
}

export function renderDefeatScreen({ uiLayer, outcomeCue, onBack }) {
  uiLayer.innerHTML = `
    <section class="catalog-screen" id="res-defeat">
      <header class="gba-panel gba-panel-title"><span>GAME OVER · 战斗失败</span></header>
      <div class="gba-panel gba-menu"><button type="button" id="res-defeat-back" class="gba-menu-item active">返回据点</button></div>
    </section>`;
  uiLayer.querySelector('#res-defeat-back').onclick = onBack;
  return () => { if (outcomeCue) audio.stopSceneCue(outcomeCue, { resumeBgm: false }); };
}

export function renderFreeVictory({ uiLayer, outcomeCue, onBack }) {
  uiLayer.innerHTML = `
    <section class="catalog-screen" id="res-free-victory">
      <header class="gba-panel gba-panel-title"><span>自由战斗获胜</span></header>
      <div class="gba-panel gba-menu"><button type="button" id="res-free-back" class="gba-menu-item active">返回木叶之里</button></div>
    </section>`;
  let active = true;
  function leave() {
    if (!active) return;
    active = false;
    onBack();
  }
  const button = uiLayer.querySelector('#res-free-back');
  button.onclick = leave;
  const track = audio.sceneCue;
  let position = track.currentTime;
  const stallTimer = setInterval(() => {
    if (track.currentTime <= position) return leave();
    position = track.currentTime;
  }, 5000);
  Promise.resolve(outcomeCue?.finished).then(leave);
  return () => {
    active = false;
    clearInterval(stallTimer);
    if (outcomeCue) audio.stopSceneCue(outcomeCue, { resumeBgm: false });
  };
}

/**
 * 四段式战后结算流程：
 * 1) 过关毛笔「胜利」动画
 * 2) 集体经验值结算（过关分 / 角色分 / 回合分 / 合计 + LEVEL UP!）
 * 3) 单独人物升级结算（7 项属性成长明细 + 新可修炼技能提示）
 * 4) 道具/忍具获得结算（固定配置补给 + 宝箱物品）
 */
import { restoreCampaignTraining } from '../core/campaignTraining.js';

export function renderResultsScreen({ uiLayer, gameState, stage, battleResult, onDone }) {
  const { round, killsByActorId } = battleResult;
  let cue = battleResult.outcomeCue;
  const participants = experienceParticipants(stage, gameState.party, battleResult.participantActorIds);

  const sasuke = gameState.party.find(m => m.actorId === 2);
  if (stage.id === 54 && sasuke && !sasuke.learnedSkills.includes('sasuke_chidori')) sasuke.learnedSkills.push('sasuke_chidori');
  const rewardSkill = stage.exam?.rewardSkill;
  const learner = rewardSkill && gameState.party.find(m => m.actorId === stage.playerUnits[0].actorId);
  if (learner && !learner.learnedSkills.includes(rewardSkill)) learner.learnedSkills.push(rewardSkill);
  const techniqueScore = battleResult.examTechnique ? 80 : 0;
  const clearScore = battleResult.trainingSkipped ? 0 : stage.scoreRule.clearExp;
  const earnedBonus = round <= stage.turnBonus.cutoff;
  const counterScore = battleResult.counteredGrab ? (stage.counterBonus ?? 0) : 0;
  const turnScore = earnedBonus ? stage.turnBonus.bonusExp : 0;

  // 计算每名参战队员的结算分与升级结果
  const memberSettlements = participants.map(m => {
    const unitScore = killsByActorId[m.actorId] || 0;
    const harvestScore = stage.goal === 'crops' ? (battleResult.harvests?.[m.actorId] ?? 0) * (stage.cropScore ?? 25) : 0;
    const total = clearScore + unitScore + turnScore + counterScore + harvestScore + techniqueScore;
    const tpl = ACTORS[m.actorId];
    const levelResult = m.guest ? {leveledUp:false} : applyExpAndGetLevelUps(m, tpl, total);
    return { member: m, tpl, clearScore, harvestScore, unitScore, turnScore, total, levelResult };
  });

  // 合并固定关卡补给 + 宝箱掉落并入库
  const allLoot = settleStageRewards(gameState, stage, battleResult);
  const newTraining=stage.practice ? [] : restoreCampaignTraining(gameState);

  // ===== 第 1 段：胜利大字动画 =====
  const showVictoryBanner = () => {
    uiLayer.innerHTML = `
      <div id="res-victory" style="position:absolute;inset:0;background:rgba(15,24,10,0.45);display:grid;place-items:center;cursor:pointer;">
        <div style="font-size:clamp(44px,11cqw,92px);font-weight:900;letter-spacing:0.35em;color:#141a10;
                    text-shadow:-3px -3px 0 #f4f7ea, 3px -3px 0 #f4f7ea, -3px 3px 0 #f4f7ea, 3px 3px 0 #f4f7ea, 0 6px 14px rgba(0,0,0,0.6);">
          ${stage.exam?.outcome ?? (battleResult.contestLost ? '落败' : '胜利')}
        </div>
      </div>
    `;
    const next = () => showGroupExp();
    uiLayer.querySelector('#res-victory').onclick = next;
  };

  const renderStandingSprite = tpl => {
    if (tpl.isSheet || tpl.mapCombatSheet || MODEL_SHEETS[tpl.actorId]) {
      return `<canvas class="result-figure" data-result-actor="${tpl.actorId}" aria-label="${tpl.name}"></canvas>`;
    }
    return `<img class="result-figure" src="${tpl.sprite}" alt="">`;
  };

  // ===== 第 2 段：集体经验值结算（1:1 对齐原版三段式紧凑布局） =====
  const showGroupExp = () => {
    const slots = Array.from({length:Math.max(3,memberSettlements.length)}, (_,i) => memberSettlements[i] || null);
    const topHeaders = slots.map(s => `
      <div class="gba-panel">
        ${s ? s.tpl.shortName + (s.member.guest ? '<small>助战</small>' : '') : '&nbsp;'}
      </div>
    `).join('');

    const stageUnits = slots.map(s => s ? `
      <div class="result-unit">
        <div class="result-level-label">${s.levelResult.leveledUp ? 'LEVEL UP!' : ''}</div>
        ${renderStandingSprite(s.tpl)}
      </div>
    ` : '<div></div>').join('');

    const row = (label, vals, cls = '') => `
      <div class="result-score-row">
        <span class="${cls}">${label}</span>
        ${vals.map(v => `<span class="${cls}" style="text-align:right;font-variant-numeric:tabular-nums;">${v !== null ? v : ''}</span>`).join('')}
      </div>
    `;

    uiLayer.innerHTML = `
      <div id="res-exp" class="result-group" style="--result-members:${slots.length}">
        <div class="result-members">
          <div class="gba-panel">经验值</div>
          ${topHeaders}
        </div>

        <!-- 中间灰渐变舞台 -->
        <div class="result-stage">
          <div></div>
          ${stageUnits}
        </div>

        <!-- 底部积分面板 -->
        <div class="gba-panel result-scores" tabindex="0" aria-label="经验明细">
          ${row('过关分', slots.map(s => s ? s.clearScore : null))}
          ${stage.goal === 'crops' ? row('采收分', slots.map(s => s?.harvestScore ?? null)) : ''}
          ${row('角色分', slots.map(s => s ? s.unitScore : null))}
          ${row(`回合分 (${round}/${stage.turnBonus.cutoff})`, slots.map(s => s ? s.turnScore : null))}
          ${learner ? '<div>' + ACTORS[learner.actorId].shortName + '习得了' + SKILLS[rewardSkill].name + '</div>' : ''}
          ${newTraining.map(({actorId,skill})=>'<div>'+ACTORS[actorId].shortName+'习得了'+SKILLS[skill].name+'</div>').join('')}
          ${stage.exam?.training ? '<div>佐助习得了千鸟</div>' : stage.exam ? row('决胜技巧', slots.map(s => s ? techniqueScore : null)) : ''}
          ${stage.counterBonus ? row('破绽反击奖励', slots.map(s => s ? counterScore : null)) : ''}
          <div style="margin-top:2px;">
            ${row('合计', slots.map(s => s ? s.total : null), 'txt-red')}
          </div>
        </div>
        <button type="button" class="result-continue" id="res-exp-continue">继续 ▶</button>
      </div>
    `;
    for (const canvas of uiLayer.querySelectorAll('[data-result-actor]')) {
      const actor = ACTORS[canvas.dataset.resultActor];
      const model = MODEL_SHEETS[actor.actorId];
      const combat = actor.mapCombatSheet && COMBAT_SHEETS[actor.actorId];
      const image = loadBattleImage(model || actor.sprite);
      const paint = () => {
        const frame = model ? fieldModelFrame(image, 2)
          : combat ? { sx:POSE_COLUMNS.idle * combat.frameWidth, w:combat.frameWidth, h:combat.frameHeight }
          : { sx:0, w:image.naturalWidth / 9, h:image.naturalHeight };
        if (!frame || !frame.w || !canvas.isConnected) return;
        canvas.width = frame.w;
        canvas.height = frame.h;
        canvas.getContext('2d').drawImage(image, frame.sx, 0, frame.w, frame.h, 0, 0, frame.w, frame.h);
      };
      if (image.complete) paint();
      else image.addEventListener('load', paint, {once:true});
    }
    const leveledList = memberSettlements.filter(s => s.levelResult.leveledUp);
    uiLayer.querySelector('#res-exp-continue').onclick = () => {
      if (leveledList.length > 0) showIndividualLevelUp(leveledList, 0);
      else showLootScreen();
    };
  };

  // ===== 第 3 段：单独人物升级结算界面 =====
  const showIndividualLevelUp = (leveledList, idx) => {
    if (idx >= leveledList.length) {
      showLootScreen();
      return;
    }
    cue = audio.playSceneCue(SCENE_TRACKS.levelUp);
    const { tpl, levelResult } = leveledList[idx];
    const d = levelResult.diff;
    const fmt = v => (v > 0 ? `+${v}` : '± 0');
    const unlockText = levelResult.unlockedSkills.length > 0
      ? `${levelResult.unlockedSkills.map(id => SKILLS[id]?.name || id).join('、')} 现在可以修炼了！`
      : `${tpl.name} 的 LV 升级到 ${levelResult.afterLevel} 级了！`;

    uiLayer.innerHTML = `
      <div id="res-lv" class="result-page">
        <div class="gba-panel gba-panel-title">
          <span class="txt-blue">${unlockText}</span>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#386b9a" d="M3 1h9v2h2v2h1v6h-2v3H5v-1H2v-2H1V6h2V4h7v2h2v4H8V8h2V6H5v2H3v3h3v1h6v-2h1V5h-1V3H3z"/></svg>
        </div>
        <div class="gba-panel result-level-body">
          <div style="display:grid;place-items:center;">
            ${tpl.portrait === tpl.sprite && tpl.isSheet
              ? `<div style="width:56px;height:112px;border:3px solid var(--gba-border);background:#25301c;background-image:url('${tpl.sprite}');background-size:900% 100%;background-position:0 0;image-rendering:pixelated;"></div>`
              : `<img src="${tpl.portrait}" style="width:110px;height:110px;object-fit:contain;image-rendering:pixelated;border:3px solid var(--gba-border);background:#25301c;" />`}
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;font-size:1.05em;">
            <div style="display:flex;justify-content:space-between;"><span>体力</span><span class="txt-red">${fmt(d.hp)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>查克拉</span><span>${fmt(d.chakra)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>攻击力</span><span>${fmt(d.attack)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>防御力</span><span>${fmt(d.defense)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>敏捷度</span><span>${fmt(d.agility)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>移动力</span><span>${fmt(d.move)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>忍具数</span><span>${fmt(d.tools)}</span></div>
          </div>
        </div>
        <button type="button" class="result-continue" id="res-lv-continue">继续 ▶</button>
      </div>
    `;
    uiLayer.querySelector('#res-lv-continue').onclick = () => showIndividualLevelUp(leveledList, idx + 1);
  };

  // ===== 第 4 段：战后道具/忍具结算界面 =====
  const showLootScreen = () => {
    if (allLoot.length === 0) {
      onDone();
      return;
    }
    cue = audio.playSceneCue(SCENE_TRACKS.reward);
    const latestName = TOOLS[allLoot[0]]?.name || allLoot[0];
    const itemsHtml = allLoot.map(id => {
      const t = TOOLS[id];
      const tag = NINJA_CARD_PROFILES[id] ? '忍识卡' : t?.kind === 'material' ? '素材' : '忍具';
      return `<div><span class="txt-blue">${tag}</span> &nbsp; ${t?.name || id}</div>`;
    }).join('');

    uiLayer.innerHTML = `
      <div id="res-loot" class="result-page">
        <div class="gba-panel" style="padding:8px 14px;">
          <div class="txt-blue">任务所得</div>
          <div><span class="txt-blue">${latestName}</span> 获得（共 ${allLoot.length} 件）</div>
        </div>
        <div class="gba-panel" style="flex:1;padding:12px 16px;display:grid;grid-template-columns:1fr 1fr;gap:8px;align-content:start;overflow-y:auto;">
          ${itemsHtml}
        </div>
        <button type="button" class="result-continue" id="res-loot-continue">继续 ▶</button>
      </div>
    `;
    uiLayer.querySelector('#res-loot-continue').onclick = () => onDone();
  };

  showVictoryBanner();
  return () => { if (cue) audio.stopSceneCue(cue, { resumeBgm: false }); };
}
