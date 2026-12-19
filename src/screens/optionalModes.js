import { STORY_PANORAMAS } from '../data/uiAssetManifest.js';
import { ACTORS } from '../data/actors.js';
import { COMBAT_SHEETS } from '../data/battleAssetManifest.js';
import { MODEL_SHEETS, modelSheetKey } from '../data/directionalModels.js';
import { MODEL_POSES } from '../data/modelPoseMetrics.js';
import { loadBattleImage } from './battleAssets.js';
import { computeStatsAtLevel, MAX_LEVEL } from '../core/growth.js';
import { FREE_BATTLE_LEVEL } from '../data/customPlay.js';

export function runExam(ui, exam, onPass) {
  let index = 0;
  let score = 0;
  function render() {
    const question = exam.questions[index];
    const passed = score >= exam.passScore;
    const panel = createPanel(ui, question ? `第 ${index+1} / ${exam.questions.length} 题` : passed ? '合格' : '未通过');
    const panorama = STORY_PANORAMAS[exam.panorama];
    if (panorama) {
      const image = new Image();
      image.className = 'exam-panorama';
      image.alt = '';
      image.onerror = () => image.remove();
      image.src = panorama;
      panel.append(image);
    }
    if (question) {
      const prompt = document.createElement('p');
      prompt.textContent = question.prompt;
      panel.append(prompt);
      question.choices.forEach((choice, i) => button(panel, choice, () => {
        if (i === question.answer) score++;
        index++;
        render();
      }));
    } else {
      panel.append(`答对 ${score} 题，合格线 ${exam.passScore} 题。`);
      button(panel, passed ? '继续' : '重试', () => {
        if (passed) return onPass(score);
        index = 0;
        score = 0;
        render();
      });
    }
    panel.querySelector('button').focus();
  }
  render();
}

export function fighterPreview(actorId) {
  const combat = COMBAT_SHEETS[actorId];
  if (combat) return { ...combat, column: 0 };
  const src = MODEL_SHEETS[actorId];
  if (src) {
    const key = modelSheetKey(src);
    return { src, frames: MODEL_POSES[key].length, column: 2, facesLeft: false };
  }
  const actor = ACTORS[actorId];
  return { src: actor.sprite, frames: actor.isSheet ? 9 : 1, column: actor.isSheet ? 6 : 0, facesLeft: !actor.isSheet };
}

export function runFreeSetup(ui, config, onStart, onBack, { hotseatPvp = false } = {}) {
  const panel = createPanel(ui, hotseatPvp ? '双人同屏对战' : '自由战斗', 'match-setup');
  const header = document.createElement('header');
  header.className = 'match-header';
  header.append(panel.querySelector('h2'));
  const mapSelect = select('地图', config.maps);
  const mapLabel = document.createElement('label');
  mapLabel.append('地图 ', mapSelect);
  header.append(mapLabel);
  const level = addLevelControl(header);
  const teams = document.createElement('div');
  teams.className = 'match-teams';
  const footer = document.createElement('footer');
  footer.className = 'match-actions';
  button(footer, '返回', onBack);
  const start = button(footer, '出战');
  start.classList.add('match-start');
  panel.append(header, teams, footer);
  const fighters = config.roster;
  const teamNames = hotseatPvp ? ['1P 蓝方', '2P 红方'] : ['我方', '对手'];

  function populate() {
    const map = config.maps[Number(mapSelect.value)];
    teams.replaceChildren();
    const spawns = [...map.playerSpawns, ...map.enemySpawns];
    const count = map.playerSpawns.length;
    const fields = teamNames.map((name, i) => {
      const group = document.createElement('fieldset');
      group.dataset.team = String(i + 1);
      group.className = 'match-team';
      const legend = document.createElement('legend');
      legend.textContent = name;
      group.append(legend);
      teams.append(group);
      return group;
    });
    const slots = spawns.map((_, index) => {
      const side = Number(index >= count);
      const slot = side ? index - count + 1 : index + 1;
      const picker = select(`${teamNames[side]}队员 ${slot}`, fighters, index % fighters.length);
      const frame = document.createElement('span');
      frame.className = 'match-fighter-slot';
      const model = document.createElement('span');
      model.className = 'match-fighter-model';
      model.setAttribute('aria-hidden', 'true');
      const row = document.createElement('label');
      row.className = 'match-fighter';
      frame.append(model);
      row.append(frame, picker);
      fields[side].append(row);

      const updateModel = () => {
        const { actorId } = fighters[Number(picker.value)];
        const sheet = fighterPreview(actorId);
        model.style.backgroundImage = `url('${sheet.src}')`;
        model.style.backgroundSize = `${sheet.frames * 100}% 100%`;
        model.style.backgroundPosition = `${sheet.column * 100 / Math.max(1, sheet.frames - 1)}% center`;
        model.classList.toggle('match-fighter-mirrored', sheet.facesLeft !== Boolean(side));
        const image = loadBattleImage(sheet.src);
        const fit = () => {
          if (fighters[Number(picker.value)].actorId !== actorId || !image.naturalWidth) return;
          const ratio = image.naturalWidth / sheet.frames / image.naturalHeight;
          model.style.width = Math.min(1, ratio) * 100 + '%';
          model.style.height = Math.min(1, 1 / ratio) * 100 + '%';
        };
        if (image.complete) fit();
        else image.addEventListener('load', fit, { once: true });
      };
      picker.addEventListener('change', updateModel);
      updateModel();
      return picker;
    });
    start.onclick = () => {
      const all = slots.map((slot, index) => {
        const fighter = fighters[Number(slot.value)];
        return { ...spawns[index], ...fighter, slot: index, level: Number(level.value),
          params: computeStatsAtLevel(ACTORS[fighter.actorId], Number(level.value)) };
      });
      onStart({ ...map, free: true, hotseatPvp, playerUnits: all.slice(0, count), enemies: all.slice(count), scoreRule: { enemyScores: {} } });
    };
  }
  mapSelect.onchange = populate;
  populate();
}

export function addLevelControl(panel) {
  const label = document.createElement('label');
  const input = document.createElement('select');
  input.className = 'match-level';
  input.setAttribute('aria-label', '双方等级');
  for (let level = 1; level <= MAX_LEVEL; level++) input.add(new Option(`LV ${level}`, level));
  input.value = FREE_BATTLE_LEVEL;
  label.append('双方等级 ', input);
  panel.append(label);
  return input;
}

function createPanel(ui, title, className = 'optional-panel') {
  const panel = document.createElement('section');
  panel.className = `gba-panel ${className}`;
  const heading = document.createElement('h2');
  heading.textContent = title;
  panel.append(heading);
  ui.replaceChildren(panel);
  return panel;
}

function button(panel, label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'gba-menu-item';
  element.textContent = label;
  element.onclick = action;
  panel.append(element);
  return element;
}

function select(label, entries, index = 0) {
  const input = document.createElement('select');
  input.setAttribute('aria-label', label);
  entries.forEach((entry, i) => input.add(new Option(entry.name ?? entry.title, i)));
  input.selectedIndex = index;
  return input;
}
