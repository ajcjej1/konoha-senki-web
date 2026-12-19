import { ACTORS } from '../data/actors.js';
import { profileArt, profilePortrait } from './actorArt.js';
import { openCollectionScreen } from './collectionScreen.js';
import { SKILLS, getEffectiveSkillStats } from '../data/skills.js';
import { TOOLS } from '../data/tools.js';
import { ATTRIBUTE_TRAINING, computeStatsAtLevel, expNeededForNextLevel } from '../core/growth.js';

function renderSkillTags(tags = []) {
  return tags.map(t => `<span class="tag-pill tag-${t.cls}">${t.label}</span>`).join('');
}

function renderPortraitThumb(tpl, size = 56) {
  if (tpl.isSheet) {
    const w = Math.round(size * 0.56);
    const h = Math.round(w * 2);
    return `<div class="party-standing-sprite" style="width:${w}px;height:${h}px;background-image:url('${tpl.sprite}');background-size:900% 100%;background-position:0 0;background-repeat:no-repeat;image-rendering:pixelated;position:relative;"></div>`;
  }
  return `<img src="${tpl.portrait}" style="width:${size}px;height:${size}px;object-fit:contain;image-rendering:pixelated;position:relative;" />`;
}

export function getAvailableToolCount(gameState, toolId) {
  const total = gameState.inventory[toolId] || 0;
  let equipped = 0;
  for (const m of gameState.party) {
    for (const eq of m.equippedTools) {
      if (eq === toolId) equipped += 1;
    }
  }
  return Math.max(0, total - equipped);
}

/**
 * 共享队伍整备面板（供据点「人物信息」与战前「队伍·装备」共同调用）
 * 支持：出战开关（战前模式下）、人物信息、术列表、独占装备、修炼（含洗点重置）
 */
export function openPartyOverlay({ uiLayer, gameState, allowSquadToggle = false, onNotify, onClose }) {
  let selectedActorId = gameState.party[0].actorId;
  let rosterScroll = 0;

  const renderRoster = () => {
    const cardsHtml = gameState.party.map(m => {
      const tpl = ACTORS[m.actorId];
      const stats = computeStatsAtLevel(tpl, m.level, m.attrRanks);
      const isSel = m.actorId === selectedActorId;
      return `
        <div class="gba-panel party-card" data-actor="${m.actorId}"
          style="padding:8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;
                 border-color:${isSel ? '#d98a1c' : 'var(--gba-border)'};background:${isSel ? '#f2f7dc' : 'var(--gba-bg)'};">
          <div style="position:relative;width:64px;height:68px;display:grid;place-items:center;">
            ${m.inSquad ? '<div style="position:absolute;inset:2px;border:3px solid #d12a2a;border-radius:50%;"></div>' : ''}
            ${renderPortraitThumb(tpl, 52)}
          </div>
          <div style="font-size:1.05em;">${tpl.shortName}</div>
          <div style="font-size:0.8em;text-align:left;width:100%;">
            LV ${m.level}<br>体力 ${stats.hp} · 忍具 ${m.equippedTools.length}/${stats.tools}
          </div>
          ${allowSquadToggle ? `
            <label style="font-size:0.8em;display:flex;align-items:center;gap:4px;cursor:pointer;" onclick="event.stopPropagation()">
              <input type="checkbox" class="sq-toggle" data-id="${m.actorId}" ${m.inSquad ? 'checked' : ''}> 出战
            </label>
          ` : ''}
        </div>
      `;
    }).join('');

    uiLayer.innerHTML = `
      <div class="party-overlay">
        <div class="gba-panel gba-panel-title">
          <span>${allowSquadToggle ? '队伍 · 装备整备（红圈代表出战）' : '人物信息（红圈代表当前出战小队）'}</span>
          <button type="button" id="party-collection">收藏 / 忍识卡</button>
          <button type="button" id="party-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
        </div>
        <div class="party-roster">
          ${cardsHtml}
        </div>
        <div class="gba-panel party-actions">
          <span>选中：<b>${ACTORS[selectedActorId].name}</b></span>
          <div>
            <button type="button" id="sub-info">人物信息</button>
            <button type="button" id="sub-skills">术列表</button>
            <button type="button" id="sub-equip">装备忍具</button>
            <button type="button" id="sub-train">修炼</button>
          </div>
        </div>
      </div>
    `;

    const roster = uiLayer.querySelector('.party-roster');
    roster.scrollTop = rosterScroll;
    roster.onscroll = () => { rosterScroll = roster.scrollTop; };
    uiLayer.querySelector('#party-back').onclick = onClose;
    uiLayer.querySelector('#party-collection').onclick = () => openCollectionScreen({
      uiLayer, inventories: [gameState.inventory], onBack: renderRoster,
    });
    uiLayer.querySelectorAll('.party-card').forEach(c => {
      c.onclick = () => { selectedActorId = Number(c.dataset.actor); renderRoster(); };
    });
    uiLayer.querySelectorAll('.sq-toggle').forEach(chk => {
      chk.onchange = () => {
        const m = gameState.party.find(x => x.actorId === Number(chk.dataset.id));
        if (m) m.inSquad = chk.checked;
        if (!gameState.party.some(x => x.inSquad)) {
          m.inSquad = true;
          chk.checked = true;
          onNotify?.('至少需要 1 名出战队员！');
        } else {
          renderRoster();
        }
      };
    });
    uiLayer.querySelector('#sub-info').onclick = () => openActorDetail(selectedActorId);
    uiLayer.querySelector('#sub-skills').onclick = () => openActorSkills(selectedActorId);
    uiLayer.querySelector('#sub-equip').onclick = () => openActorEquip(selectedActorId);
    uiLayer.querySelector('#sub-train').onclick = () => openActorTrain(selectedActorId);
  };

  const openActorDetail = (actorId) => {
    const m = gameState.party.find(x => x.actorId === actorId);
    const tpl = ACTORS[actorId];
    const s = computeStatsAtLevel(tpl, m.level, m.attrRanks);
    uiLayer.innerHTML = `
      <div class="party-overlay">
        <div class="gba-panel gba-panel-title">
          <span>人物信息 · ${tpl.name} (LV ${m.level})</span>
          <button type="button" id="det-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
        </div>
        <div class="gba-panel character-profile party-profile">
          <div class="party-profile-data">
            ${profilePortrait(tpl)}
            <div class="party-profile-stats">
              <div>经验值：${m.exp} / ${expNeededForNextLevel(m.level, actorId)}</div>
              <div>剩余修炼点：<b class="txt-red">${m.trainingPoints}</b></div>
              <div>体力：${s.hp}</div>
              <div>查克拉：${s.chakra}</div>
              <div>攻击力：${s.attack}</div>
              <div>防御力：${s.defense}</div>
              <div>敏捷度：${s.agility}</div>
              <div>移动力：${s.move}</div>
              <div>忍具数：${m.equippedTools.length} / ${s.tools}</div>
              <div>印：${s.seal}</div>
            </div>
          </div>
          ${profileArt(tpl)}
        </div>
      </div>
    `;
    uiLayer.querySelector('#det-back').onclick = renderRoster;
  };

  const openActorSkills = (actorId) => {
    const m = gameState.party.find(x => x.actorId === actorId);
    const tpl = ACTORS[actorId];
    let selSkill = m.learnedSkills[0];
    const renderList = () => {
      const eff = getEffectiveSkillStats(selSkill, m.skillRanks[selSkill] || 0);
      const rows = m.learnedSkills.map(id => {
        const sk = SKILLS[id];
        return `
          <button type="button" class="gba-menu-item ${id === selSkill ? 'active' : ''}" data-sk="${id}" style="justify-content:space-between;width:100%;">
            <span>${sk.name}</span>
            <span>${renderSkillTags(sk.tags)}</span>
          </button>
        `;
      }).join('');
      uiLayer.innerHTML = `
        <div class="party-overlay party-skill-page">
          <div class="gba-panel gba-panel-title">
            <span>术列表 · ${tpl.name}</span>
            <button type="button" id="sk-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
          </div>
          <div class="gba-panel gba-menu" style="flex:1;overflow-y:auto;">${rows}</div>
          <div class="gba-panel" style="padding:10px 14px;">
            <div class="txt-blue">${eff.name} ${renderSkillTags(eff.tags)}</div>
            <div style="font-size:0.9em;margin-top:4px;">${eff.desc}</div>
            <div style="font-size:0.85em;margin-top:4px;">
              消耗查克拉：${eff.chakraCost ?? 0} · 距离：${eff.range ?? '-'} · 攻击力：${eff.power ?? '-'} · 成功率：${eff.accuracy ?? 100}%
            </div>
          </div>
        </div>
      `;
      uiLayer.querySelector('#sk-back').onclick = renderRoster;
      uiLayer.querySelectorAll('[data-sk]').forEach(b => {
        b.onclick = () => { selSkill = b.dataset.sk; renderList(); };
      });
    };
    renderList();
  };

  const openActorEquip = (actorId) => {
    const m = gameState.party.find(x => x.actorId === actorId);
    const tpl = ACTORS[actorId];
    const maxSlots = computeStatsAtLevel(tpl, m.level, m.attrRanks).tools;

    const renderEquip = () => {
      const equippedHtml = m.equippedTools.map((tid, idx) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;border-bottom:1px dashed #b2c590;">
          <span>${TOOLS[tid]?.name || tid}</span>
          <button type="button" data-unequip="${idx}" style="padding:2px 8px;border:1px solid var(--gba-border);background:#f9dfdf;cursor:pointer;">卸下</button>
        </div>
      `).join('') || '<div class="txt-gray" style="padding:8px;">尚未装备任何忍具</div>';

      const stockRows = Object.keys(TOOLS)
        .filter(tid => TOOLS[tid].kind === 'gear' && (gameState.inventory[tid] || 0) > 0)
        .map(tid => {
          const avail = getAvailableToolCount(gameState, tid);
          const total = gameState.inventory[tid] || 0;
          const disabled = avail <= 0 || m.equippedTools.length >= maxSlots;
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;border-bottom:1px dashed #b2c590;">
              <span>${TOOLS[tid].name} <small class="txt-blue">(可用 ${avail}/${total})</small></span>
              <button type="button" data-equip="${tid}" ${disabled ? 'disabled' : ''} style="padding:2px 8px;border:1px solid var(--gba-border);background:#eef6dc;cursor:pointer;">装备</button>
            </div>
          `;
        }).join('');

      uiLayer.innerHTML = `
        <div class="party-overlay">
          <div class="gba-panel gba-panel-title">
            <span>忍具装备 · ${tpl.name} (${m.equippedTools.length}/${maxSlots})</span>
            <button type="button" id="eq-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
          </div>
          <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:10px;min-height:0;">
            <div class="gba-panel" style="padding:8px;overflow-y:auto;">
              <div class="txt-blue" style="margin-bottom:4px;">已携带忍具（一次性消耗）</div>
              ${equippedHtml}
            </div>
            <div class="gba-panel" style="padding:8px;overflow-y:auto;">
              <div class="txt-blue" style="margin-bottom:4px;">仓库可用忍具（独占不可重复）</div>
              ${stockRows || '<div class="txt-gray" style="padding:8px;">仓库暂无可装备忍具</div>'}
            </div>
          </div>
        </div>
      `;
      uiLayer.querySelector('#eq-back').onclick = renderRoster;
      uiLayer.querySelectorAll('[data-unequip]').forEach(b => {
        b.onclick = () => { m.equippedTools.splice(Number(b.dataset.unequip), 1); renderEquip(); };
      });
      uiLayer.querySelectorAll('[data-equip]').forEach(b => {
        b.onclick = () => {
          if (getAvailableToolCount(gameState, b.dataset.equip) > 0 && m.equippedTools.length < maxSlots) {
            m.equippedTools.push(b.dataset.equip);
            renderEquip();
          }
        };
      });
    };
    renderEquip();
  };

  const openActorTrain = (actorId) => {
    const m = gameState.party.find(x => x.actorId === actorId);
    const tpl = ACTORS[actorId];
    m.attrRanks ??= {};
    const attributes = Object.fromEntries(Object.entries(ATTRIBUTE_TRAINING).map(([id, [name,label,step]]) =>
      [id, {name, trainable:true, desc:label+'每级 +'+step, upgradeHint:label}]));
    let selSkill = m.learnedSkills.find(id => SKILLS[id].trainable) || m.learnedSkills[0];

    const renderTrain = () => {
      const listHtml = [...Object.keys(attributes), ...m.learnedSkills].map(id => {
        const sk = attributes[id] || SKILLS[id];
        const rank = (attributes[id] ? m.attrRanks[id] : m.skillRanks[id]) || 0;
        const orbs = sk.trainable
          ? Array.from({ length: sk.maxTrainingRanks ?? 3 }, (_, i) => `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;border:1.5px solid #222;margin-left:3px;background:${i < rank ? '#e65127' : '#73442a'};"></span>`).join('')
          : '<span class="txt-gray" style="font-size:0.8em;">不可修炼</span>';
        return `
          <button type="button" class="gba-menu-item ${id === selSkill ? 'active' : ''}" data-tr="${id}"
            style="justify-content:space-between;width:100%;color:${sk.trainable ? 'var(--gba-ink)' : 'var(--gba-gray)'};">
            <span>${sk.name} ${renderSkillTags(sk.tags)}</span>
            <span>${orbs}</span>
          </button>
        `;
      }).join('');

      const attr = attributes[selSkill];
      const sk = attr || SKILLS[selSkill];
      const ranks = attr ? m.attrRanks : m.skillRanks;
      const rank = ranks[selSkill] || 0;
      const maxRank = sk.maxTrainingRanks ?? 3;
      const eff = attr || getEffectiveSkillStats(selSkill, rank);
      const stats = computeStatsAtLevel(tpl, m.level, m.attrRanks);
      const preview = attr && computeStatsAtLevel(tpl, m.level, {...m.attrRanks,[selSkill]:Math.min(3,rank+1)});
      const canTrain = sk.trainable && rank < maxRank && m.trainingPoints > 0;
      const arrowFor = (field) => (sk.trainable && rank < maxRank && sk.upgradeField === field)
        ? '<span class="txt-red" style="margin-left:4px;">▲</span>' : '';

      uiLayer.innerHTML = `
        <div class="party-overlay party-skill-page">
          <div class="gba-panel gba-panel-title">
            <span>修炼 · ${tpl.name}</span>
            <span>剩余修炼点：<b class="txt-red">${m.trainingPoints}</b></span>
            <div style="display:flex;gap:6px;">
              <button type="button" id="tr-reset" style="padding:2px 8px;border:2px solid #9b2626;background:#fbe4e4;color:#7a1818;cursor:pointer;">重置加点(洗点)</button>
              <button type="button" id="tr-back" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">返回</button>
            </div>
          </div>
          <div class="gba-panel gba-menu" style="flex:1;overflow-y:auto;">${listHtml}</div>
          <div class="gba-panel" style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div class="txt-red">${sk.name}（已修炼 ${rank}/${maxRank}）</div>
              <div style="font-size:0.88em;">${sk.desc}</div>
              <div style="font-size:0.85em;margin-top:4px;">
                ${attr ? attr.upgradeHint+'：'+stats[selSkill]+' → '+preview[selSkill]
                  : eff.category === 'chain_prep' ? `连携攻击次数：+${eff.chainBonusHits}${arrowFor('chainBonusHits')} · 消耗查克拉：${eff.chakraCost}`
                  : `攻击力：${eff.power ?? '-'}${arrowFor('power')} ·
                消耗查克拉：${eff.chakraCost ?? 0}${arrowFor('chakraCost')} ·
                距离：${eff.range ?? '-'}${arrowFor('range')} ·
                ${eff.duration ? `持续：${eff.duration} 回合${arrowFor('duration')} · ` : ''}
                ${eff.escapeRange ? `脱身：${eff.escapeRange} 格${arrowFor('escapeRange')} · ` : ''}
                提升项：<b>${sk.trainable ? sk.upgradeHint : '无'}</b>`}
              </div>
            </div>
            <button type="button" id="tr-do" ${canTrain ? '' : 'disabled'} style="padding:8px 16px;border:2px solid var(--gba-border);background:#f4d87d;font-weight:800;cursor:pointer;white-space:nowrap;">
              ${rank >= maxRank ? '已满级' : '确认修炼 (-1点)'}
            </button>
          </div>
        </div>
      `;

      uiLayer.querySelector('#tr-back').onclick = renderRoster;
      uiLayer.querySelectorAll('[data-tr]').forEach(b => {
        b.onclick = () => { selSkill = b.dataset.tr; renderTrain(); };
      });
      uiLayer.querySelector('#tr-do').onclick = () => {
        if (!canTrain) return;
        m.trainingPoints -= 1;
        ranks[selSkill] = rank + 1;
        renderTrain();
      };
      uiLayer.querySelector('#tr-reset').onclick = () => {
        const refunded = [...Object.values(m.skillRanks), ...Object.values(m.attrRanks)].reduce((a,b)=>a+b,0);
        m.attrRanks = {};
        m.equippedTools.splice(computeStatsAtLevel(tpl, m.level).tools);
        m.skillRanks = {};
        m.trainingPoints += refunded;
        renderTrain();
      };
    };
    renderTrain();
  };

  renderRoster();
}
