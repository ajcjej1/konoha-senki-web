import { NINJA_CARD_PROFILES } from '../data/customPlay.js';
import { STAGES } from '../data/stages.js';

const chestKey = (stageId, chest) => `${stageId}:${chest.x},${chest.y}`;
const inventoryCount = (inventory, id) => Number(inventory[id]?.count ?? inventory[id]) || 0;

export function chestRewardClaimed(state, stage, chest) {
  if (stage.practice || stage.free) return false;
  if (state.flags?.claimedChests?.includes(chestKey(stage.id, chest))) return true;
  // Older saves have no coordinates. An exclusive card proves this box was collected.
  return !state.flags?.claimedChests && state.clearedStages?.includes(stage.id) &&
    chest.rewards.some(id => NINJA_CARD_PROFILES[id] && inventoryCount(state.inventory, id) > 0);
}

function migrateRewardLedger(state) {
  if (state.flags.claimedStageRewards) return;
  // Old saves recorded both genuine clears and the free-start checkpoint as clears.
  // Only missing cards can be recovered with certainty. Never reissue old supplies.
  state.flags.claimedStageRewards = Object.fromEntries(state.clearedStages.map(id => {
    const owesCards = STAGES[id]?.fixedSupplies.some(item => NINJA_CARD_PROFILES[item] && !inventoryCount(state.inventory, item));
    return [id, owesCards ? 'missingCards' : true];
  }));
}

function openedCampaignChests(stage, result) {
  const boxes = (stage.chests ?? []).filter(chest => chest.rewards.length);
  if (result.openedChests) return boxes.filter(chest =>
    result.openedChests.some(cell => cell.x === chest.x && cell.y === chest.y));
  // Before coordinates were attached, the result concatenated each opened box's contents in order.
  const loot = [...(result.obtainedLoot ?? [])];
  return boxes.filter(chest => {
    const start = loot.findIndex((_, i) => chest.rewards.every((item, j) => loot[i+j] === item));
    if (start < 0) return false;
    loot.splice(start, chest.rewards.length);
    return true;
  });
}

export function settleStageRewards(state, stage, result) {
  state.flags ??= {};
  const rewards = [];
  if (stage.practice) {
    const cleared = state.flags.clearedPracticeStages ??= [];
    rewards.push(...(result.obtainedLoot ?? []));
    if (!cleared.includes(stage.id)) {
      cleared.push(stage.id);
      rewards.push(...(stage.fixedSupplies ?? []));
    }
  } else {
    migrateRewardLedger(state);
    if (!state.flags.claimedChests) {
      // Preserve provable claims before creating the per-cell ledger.
      state.flags.claimedChests = state.clearedStages.flatMap(id =>
        (STAGES[id]?.chests ?? []).filter(chest => chestRewardClaimed(state, STAGES[id], chest))
          .map(chest => chestKey(id, chest)));
    }
    for (const chest of openedCampaignChests(stage, result)) {
      if (chestRewardClaimed(state, stage, chest)) continue;
      state.flags.claimedChests.push(chestKey(stage.id, chest));
      rewards.push(...chest.rewards);
    }
    const prior = state.flags.claimedStageRewards[stage.id];
    if (prior !== true) {
      rewards.push(...(stage.fixedSupplies ?? []).filter(id => prior !== 'missingCards' ||
        (NINJA_CARD_PROFILES[id] && !inventoryCount(state.inventory, id))));
      state.flags.claimedStageRewards[stage.id] = true;
    }
    if (!state.clearedStages.includes(stage.id)) state.clearedStages.push(stage.id);
  }
  for (const id of rewards) {
    const old = state.inventory[id], count = inventoryCount(state.inventory, id) + 1;
    state.inventory[id] = old && typeof old === 'object' ? {...old, count} : count;
  }
  return rewards;
}
