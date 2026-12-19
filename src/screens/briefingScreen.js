import { ACTORS } from '../data/actors.js';
import { MODEL_SHEETS, drawFieldPose, fieldModelFrame } from '../data/directionalModels.js';
import { examSprite } from './examField.js';
import { COMBAT_SHEETS } from '../data/battleAssetManifest.js';
import { SKILLS } from '../data/skills.js';
import { battlefieldArt, loadBattleImage, preloadRoster } from './battleAssets.js';
import { BATTLE_TILE_HEIGHT as TILE_H, BATTLE_TILE_WIDTH as TILE_W, createBattleUnits } from './battleDeployment.js';
import { initTacticalBattle } from '../core/tacticalEncounter.js';
import { openSaveModal } from './saveModal.js';
import { openPartyOverlay } from './partyOverlay.js';
import { audio } from '../core/audio.js';
import { SCENE_TRACKS } from '../data/soundtrackManifest.js';
import { battleCueForStage } from './battleAudio.js';
import { prepareField, routeLabel } from '../core/fieldRoutes.js';
import { drawBattleFloor, drawFieldObjects } from './fieldRoutes.js';

/**
 * 战前准备界面（1:1 复刻 GBA 原版双绿框大字排版）：
 * - 顶部横幅：居中蓝色大字关卡标题
 * - 主框：任务说明（红/蓝重点高亮） + 空行后显示胜利条件 + 底部高亮回合奖励提示
 * - 点击确认弹出中央绿框菜单：队伍·装备 / 查看地图 / 开始任务 / 保存
 */
export function renderBriefingScreen({ uiLayer, canvas, gameState, stage, mapData, onStartBattle, onBackHub, onNotify }) {
  mapData = prepareField(stage,mapData);
  const ctx = canvas.getContext('2d');
  audio.playBgm(SCENE_TRACKS.briefing);

  // Only warm the deployed roster. A squad change can add more actors on re-entry.
  function prepareRoster() {
    preloadRoster(createBattleUnits(stage, gameState));
  }
  prepareRoster();
  audio.prepareBattleMusic(stage.bgm, stage.battleCue ?? battleCueForStage(stage.id));

  let showMenu = false;

  const drawBg = () => {
    ctx.fillStyle = '#5c8439';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const renderPage = () => {
    drawBg();
    const linesHtml = stage.briefingLines.map(item => {
      let html = item.text;
      if (item.highlight) {
        const cls = item.color === 'blue' ? 'txt-blue' : item.color === 'red' ? 'txt-red' : '';
        html = html.replace(item.highlight, `<span class="${cls}">${item.highlight}</span>`);
      }
      return `<div>${html}</div>`;
    }).join('');

    const victoryHtml = stage.victoryConditions.map((v, i) => `
      <div class="${i === 0 ? 'txt-blue' : ''}">${v}</div>
    `).join('');

    const centerMenuHtml = showMenu ? `
      <div style="position:absolute;inset:0;background:rgba(16,24,12,0.35);display:grid;place-items:center;z-index:10;">
        <div class="gba-panel gba-menu" style="min-width:11em;">
          <button type="button" class="gba-menu-item active" id="bf-squad">队伍 · 装备</button>
          <button type="button" class="gba-menu-item" id="bf-map">查看地图</button>
          <button type="button" class="gba-menu-item" id="bf-start">开始任务</button>
          <button type="button" class="gba-menu-item" id="bf-save">保存</button>
          <button type="button" class="gba-menu-item" id="bf-back">${stage.isTutorial ? '返回木叶之里' : '返回据点'}</button>
        </div>
      </div>
    ` : '';

    uiLayer.innerHTML = `
      <div id="briefing-root" style="position:absolute;inset:0;background:#689443;padding:6px;display:flex;flex-direction:column;gap:6px;cursor:${showMenu ? 'default' : 'pointer'};">
        <!-- 顶部任务标题栏 -->
        <div class="gba-panel briefing-heading">
          <span class="txt-blue">${stage.title}</span>
        </div>

        <!-- 主任务说明大框 -->
        <div class="gba-panel briefing-copy">
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${linesHtml}
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;margin-top:8px;">
            ${victoryHtml}
          </div>

          <div class="txt-red" style="font-size:0.88em;margin-top:6px;">
            ${stage.turnBonus.tipText}
          </div>
        </div>
        ${centerMenuHtml}
      </div>
    `;

    if (!showMenu) {
      uiLayer.querySelector('#briefing-root').onclick = () => {
        showMenu = true;
        renderPage();
      };
      return;
    }

    uiLayer.querySelector('#bf-squad').onclick = () => {
      openPartyOverlay({
        uiLayer,
        gameState,
        allowSquadToggle: true,
        onNotify,
        onClose: () => { prepareRoster(); renderPage(); },
      });
    };
    uiLayer.querySelector('#bf-map').onclick = () => openMapPreview();
    uiLayer.querySelector('#bf-start').onclick = () => onStartBattle();
    uiLayer.querySelector('#bf-save').onclick = () => {
      openSaveModal({
        mode: 'save',
        gameState,
        sceneType: 'briefing',
        stageId: stage.id,
        chapterTitle: stage.chapterTitle,
        onSaved: () => onNotify('战前进度已保存（存档列表显示为红色字样）。'),
      });
    };
    uiLayer.querySelector('#bf-back').onclick = onBackHub;
  };

  function openMapPreview() {
    const units = createBattleUnits(stage, gameState);
    const preview={stage,units,map:mapData,exam:{form:stage.exam?.initialForm}};
    if (stage.tactical) initTacticalBattle(preview,units);
    units.sort((a,b)=>a.y-b.y);
    const chests = stage.chests ?? [];
    const width = mapData.width * TILE_W;
    const height = mapData.height * TILE_H;
    uiLayer.innerHTML = `
      <section class="briefing-map${mapData.route ? ' has-route' : ''}">
        <header class="gba-panel gba-panel-title">
          <span>布阵预览 · ${stage.chapterTitle}</span>
          <button type="button" id="mp-back">返回</button>
        </header>
        <div class="gba-panel briefing-map-board">
          <canvas id="briefing-map-canvas" width="${width}" height="${height}" style="--map-ratio:${width / height}"
            tabindex="0" aria-label="布阵地图，使用方向键查看格子" aria-describedby="briefing-map-info"></canvas>
        </div>
        <div class="gba-panel briefing-map-info" id="briefing-map-info" aria-live="polite">
          <strong></strong><span></span>
        </div>
      </section>`;
    const board = uiLayer.querySelector('#briefing-map-canvas');
    const info = uiLayer.querySelector('#briefing-map-info');
    const mapCtx = board.getContext('2d');
    const art = battlefieldArt(stage);
    const floor = loadBattleImage(art.map);
    const treasure = loadBattleImage(art.chest);
    const sprites = new Map(units.map(unit => [unit.actorId, loadBattleImage(ACTORS[unit.actorId].sprite)]));
    const models = new Map();
    for (const unit of units) {
      const form = stage.exam && examSprite(preview,unit);
      const src = MODEL_SHEETS[form || unit.actorId];
      if (src) models.set(unit.actorId, loadBattleImage(src));
    }
    const teams = { player: ['#72b9ff', '我方'], enemy: ['#ff7778', '敌方'], guest: ['#8ae392', '护送友军'] };
    let selected = units.find(unit => unit.side === 'player') ?? { x: 0, y: 0 };

    function renderPreview() {
      mapCtx.imageSmoothingEnabled = false;
      mapCtx.fillStyle = '#172317';
      mapCtx.fillRect(0, 0, width, height);
      if (floor.naturalWidth) drawBattleFloor(mapCtx,mapData,floor);
      drawFieldObjects(mapCtx,mapData,1,0,selected);

      for (const chest of chests) {
        const x = chest.x * TILE_W;
        const y = chest.y * TILE_H;
        if (treasure.naturalWidth) mapCtx.drawImage(treasure, x + 3, y - 10, 26, 26);
        mapCtx.strokeStyle = '#ffd275';
        mapCtx.strokeRect(x + 1.5, y + 1.5, TILE_W - 3, TILE_H - 3);
        if (chest.isPuppetSwitch) {
          mapCtx.fillStyle = '#26301e';
          mapCtx.fillRect(x + 20, y - 5, 10, 10);
          mapCtx.fillStyle = '#f9dd6b';
          mapCtx.fillRect(x + 23, y - 3, 4, 6);
        }
      }

      for (const unit of units) {
        const x = unit.x * TILE_W;
        const y = unit.y * TILE_H;
        const color = teams[unit.side][0];
        const tpl = ACTORS[unit.actorId];
        const frame = fieldModelFrame(models.get(unit.actorId), unit.facing);
        const image = frame?.image ?? sprites.get(unit.actorId);
        mapCtx.fillStyle = '#18282099';
        mapCtx.fillRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
        mapCtx.strokeStyle = color;
        mapCtx.strokeRect(x + 1.5, y + 1.5, TILE_W - 3, TILE_H - 3);
        if (image.naturalWidth) {
          const sheet = tpl.mapCombatSheet ? COMBAT_SHEETS[unit.actorId] : null;
          const sw = frame?.w ?? sheet?.frameWidth ?? image.naturalWidth / (tpl.isSheet ? 9 : 1);
          const sh = frame?.h ?? sheet?.frameHeight ?? image.naturalHeight;
          const scale = Math.min(25 / sw, 28 / sh);
          const w = Math.round(sw * scale);
          const h = Math.round(sh * scale);
          mapCtx.save();
          mapCtx.translate(x + TILE_W / 2,y + TILE_H - 1);
          if (frame) drawFieldPose(mapCtx,frame,0,0,28/64);
          else mapCtx.drawImage(image,0,0,sw,sh,-Math.floor(w/2),-h,w,h);
          mapCtx.restore();
        }
      }
      mapCtx.strokeStyle = '#fff9df';
      mapCtx.strokeRect(selected.x * TILE_W + .5, selected.y * TILE_H + .5, TILE_W - 1, TILE_H - 1);
    }

    function select(x, y) {
      selected = { x: Math.max(0, Math.min(mapData.width - 1, x)), y: Math.max(0, Math.min(mapData.height - 1, y)) };
      const unit = units.find(item => item.x === selected.x && item.y === selected.y);
      const chest = chests.find(item => item.x === selected.x && item.y === selected.y);
      const heading = info.querySelector('strong');
      const description = info.querySelector('span');
      if (unit) {
        const identity = unit.isClone ? units.find(candidate => !candidate.isClone && candidate.id === unit.ownerId) ?? unit : unit;
        const hp = unit.maskedMaxHp ?? unit.maxHp;
        heading.textContent = `${teams[unit.side][1]} · ${identity.name} · LV ${identity.level} · 体力 ${hp} / ${hp} · 查克拉 ${identity.maxChakra}`;
        description.textContent = identity.skills.map(id => SKILLS[id]?.name).filter(Boolean).join('、') || '无已知技能';
      } else if (chest) {
        heading.textContent = chest.isPuppetSwitch ? '宝箱 · 傀儡停止开关' : chest.isGoalChest ? '目标宝箱' : chest.isCrop ? '作物' : '宝箱';
        description.textContent = chest.isPuppetSwitch ? '开启后所有傀儡人偶停止行动。' : '将我方本体移动到该格即可调查。';
      } else {
        heading.textContent = `格子 (${selected.x}, ${selected.y})`;
        description.textContent = routeLabel(mapData,selected) || (mapData.route
          ? '蓝阵回查。把对手击退到障碍物上，耐久耗尽时坍塌追伤。点选地形查看耐久。'
          : '蓝框为我方，红框为敌方，绿框为护送友军，金框为宝箱。');
      }
      renderPreview();
    }

    board.onclick = event => {
      const box = board.getBoundingClientRect();
      select(Math.floor((event.clientX - box.left) * mapData.width / box.width),
        Math.floor((event.clientY - box.top) * mapData.height / box.height));
    };
    board.onkeydown = event => {
      const direction = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[event.code];
      if (!direction) return;
      event.preventDefault();
      select(selected.x + direction[0], selected.y + direction[1]);
      audio.playSfx('cursor');
    };
    uiLayer.querySelector('#mp-back').onclick = renderPage;
    select(selected.x, selected.y);
    board.focus();
    const images = new Set([floor, treasure, ...sprites.values(), ...models.values()]);
    let redrawPending = false;
    const queueRedraw = () => {
      if (redrawPending || !board.isConnected) return;
      redrawPending = true;
      requestAnimationFrame(() => {
        redrawPending = false;
        if (board.isConnected) renderPreview();
      });
    };
    for (const image of images) {
      if (image && !image.complete) image.addEventListener('load', queueRedraw, { once: true });
    }
  }

  renderPage();
}
