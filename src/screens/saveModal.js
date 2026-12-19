import { formatDuration, loadAllSaves, readSaveSlot, writeSaveSlot } from '../core/storage.js';
import { audio } from '../core/audio.js';


/**
 * 打开读档或存档弹窗（12 个槽位，木叶之里蓝字 / 战前保存红字，含精确到秒的现实时间与覆盖确认）
 */
export function openSaveModal({ mode, gameState, sceneType, chapterTitle, stageId, onLoadGame, onSaved }) {
  const modalLayer = document.getElementById('modal-layer');
  const opener = document.activeElement;
  modalLayer.hidden = false;

  const renderList = (focusedSlot) => {
    const slots = loadAllSaves();
    const rowsHtml = slots.map((entry, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      if (!entry) {
        return `
          <button type="button" class="gba-menu-item save-row" data-slot="${idx}" style="justify-content:space-between;width:100%;border-bottom:1px dashed #b2c590;padding:6px 8px;">
            <span>档 ${num} · <span class="txt-gray">—— 空存档位 ——</span></span>
            <span class="txt-gray" style="font-size:0.85em;">${mode === 'save' ? '点击保存' : '无数据'}</span>
          </button>`;
      }
      const cls = entry.sceneType === 'briefing' ? 'txt-red' : 'txt-blue';
      const sceneTag = entry.sceneType === 'briefing' ? '战前' : '据点';
      return `
        <button type="button" class="gba-menu-item save-row" data-slot="${idx}" style="justify-content:space-between;width:100%;border-bottom:1px dashed #b2c590;padding:6px 8px;gap:8px;">
          <span class="${cls}" style="text-align:left;">
            档 ${num} [${sceneTag}] ${entry.chapterTitle}
          </span>
          <span style="font-size:0.8em;text-align:right;white-space:nowrap;">
            时长 ${formatDuration(entry.playTimeSec)} · ${entry.savedAt}
          </span>
        </button>`;
    }).join('');

    modalLayer.innerHTML = `
      <div class="gba-panel" role="dialog" aria-modal="true" aria-labelledby="save-modal-title" style="width:min(92%, 720px);max-height:86%;display:flex;flex-direction:column;">
        <div class="gba-panel-title">
          <span id="save-modal-title">${mode === 'save' ? '保存进度（木叶/据点蓝字 · 战前红字）' : '读取进度'}</span>
          <button type="button" id="save-modal-close" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;color:var(--gba-ink);cursor:pointer;">返回 (X)</button>
        </div>
        <div style="overflow-y:auto;padding:6px;flex:1;">
          ${rowsHtml}
        </div>
        <div id="save-confirm-bar" hidden style="padding:8px 12px;border-top:2px solid var(--gba-border);background:#d7e6b7;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
          <span id="save-confirm-msg" class="txt-red"></span>
          <div style="display:flex;gap:8px;">
            <button type="button" id="save-confirm-yes" aria-describedby="save-confirm-msg" style="padding:3px 12px;border:2px solid #9b2626;background:#f8d9d9;color:#751414;cursor:pointer;font-weight:800;">确认覆盖</button>
            <button type="button" id="save-confirm-no" aria-describedby="save-confirm-msg" style="padding:3px 12px;border:2px solid var(--gba-border);background:#eef6dc;color:var(--gba-ink);cursor:pointer;">取消</button>
          </div>
        </div>
        <div id="save-error" class="txt-red" role="alert" hidden style="padding:6px 12px;">保存失败，请检查浏览器的存储设置或可用空间，再重试。</div>
      </div>
    `;

    const close = () => {
      modalLayer.hidden = true;
      modalLayer.replaceChildren();
      if (opener?.isConnected) opener.focus();
    };

    const closeButton = modalLayer.querySelector('#save-modal-close');
    const bar = modalLayer.querySelector('#save-confirm-bar');
    const confirmMessage = modalLayer.querySelector('#save-confirm-msg');
    const confirmButton = modalLayer.querySelector('#save-confirm-yes');
    const cancelButton = modalLayer.querySelector('#save-confirm-no');
    const errorMessage = modalLayer.querySelector('#save-error');
    closeButton.addEventListener('click', close);

    modalLayer.querySelectorAll('.save-row').forEach(btn => {
      btn.addEventListener('click', () => {
        const slotIdx = Number(btn.dataset.slot);
        if (mode === 'load') {
          const data = readSaveSlot(slotIdx);
          if (!data) return;

          close();
          onLoadGame(data.state, data);
          return;
        }

        errorMessage.hidden = true;
        const save = () => {
          try {
            writeSaveSlot(slotIdx, gameState, { sceneType, chapterTitle, stageId });
          } catch {
            errorMessage.hidden = false;
            return;
          }
          audio.playSfx('ok');
          renderList(slotIdx);
          onSaved?.(slotIdx);
        };
        const existing = readSaveSlot(slotIdx);
        if (!existing) {
          bar.hidden = true;
          save();
          return;
        }

        confirmMessage.textContent = `确认覆盖「档 ${String(slotIdx + 1).padStart(2, '0')} (${existing.chapterTitle} · ${existing.savedAt})」吗？`;
        confirmButton.onclick = save;
        cancelButton.onclick = () => {
          bar.hidden = true;
          errorMessage.hidden = true;
          btn.focus();
        };
        bar.hidden = false;
        cancelButton.focus();
      });
    });

    const focusTarget = focusedSlot === undefined ? closeButton : modalLayer.querySelector(`[data-slot="${focusedSlot}"]`);
    focusTarget.focus();
  };

  renderList();
}
