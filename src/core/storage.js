/**
 * 存档系统：
 * - 扩充至 12 个存档槽位
 * - 区分场景颜色：据点（木叶之里/波之国等）为蓝色，战前准备为红色
 * - 记录：章节名称、游戏时长、现实存档时间（精确到秒 YYYY-MM-DD HH:MM:SS）
 * - 覆盖已有存档时需二次确认
 */
const requestedTrial = Number(new URLSearchParams(globalThis.location?.search).get('trial'));
export const trialStage = Number.isInteger(requestedTrial) && ((requestedTrial >= 47 && requestedTrial <= 77) || [161,162].includes(requestedTrial)) ? requestedTrial : null;
const trialSuffix = trialStage ? '_trial' + trialStage : '';
const STORAGE_KEY = 'konoha_senki_web_saves_v1' + trialSuffix;
export const SAVE_SLOT_COUNT = 12;

export function formatRealTimeToSecond(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
         `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatDuration(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = n => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function loadAllSaves() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return Array(SAVE_SLOT_COUNT).fill(null);
    const parsed = JSON.parse(raw);
    const slots = Array(SAVE_SLOT_COUNT).fill(null);
    for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
      if (parsed[i]) slots[i] = parsed[i];
    }
    return slots;
  } catch {
    return Array(SAVE_SLOT_COUNT).fill(null);
  }
}

export function hasAnySave() {
  return loadAllSaves().some(Boolean);
}

export function writeSaveSlot(slotIndex, gameState, { sceneType, chapterTitle, stageId }) {
  const slots = loadAllSaves();
  const snapshot = structuredClone(gameState);
  slots[slotIndex] = {
    slot: slotIndex + 1,
    sceneType, // 'hub' (蓝字) | 'briefing' (红字)
    chapterTitle,
    stageId,
    playTimeSec: snapshot.playTimeSec || 0,
    savedAt: formatRealTimeToSecond(new Date()),
    state: snapshot,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
  return slots[slotIndex];
}

export function readSaveSlot(slotIndex) {
  const slots = loadAllSaves();
  return slots[slotIndex] || null;
}

const BATTLE_SUSPEND_KEY = 'konoha_web_battle_suspend' + trialSuffix;

export function writeBattleSuspend(stageId, state, battle) {
  localStorage.setItem(BATTLE_SUSPEND_KEY, JSON.stringify({ version: 1, stageId, state, battle }));
}

export function readBattleSuspend() {
  try {
    const save = JSON.parse(localStorage.getItem(BATTLE_SUSPEND_KEY));
    if (save?.version === 1 && Number.isInteger(save.stageId) && Array.isArray(save.state?.party)
        && Number.isInteger(save.battle?.round) && save.battle.round > 0
        && Array.isArray(save.battle.units) && save.battle.units.length > 0 && Array.isArray(save.battle.chests)
        && Array.isArray(save.battle.fieldEffects) && Array.isArray(save.battle.roundEventsShown)
        && Array.isArray(save.battle.crisisTriggered)) return save;
  } catch {}
  return null;
}

export function clearBattleSuspend(stageId) {
  try { if (readBattleSuspend()?.stageId === stageId) localStorage.removeItem(BATTLE_SUSPEND_KEY); } catch {}
}
