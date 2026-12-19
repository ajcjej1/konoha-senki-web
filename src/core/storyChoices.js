// Stable, save-local keys keep rewards independent across stages and events.
const keyFor = (scope, id) => JSON.stringify([scope, String(id)]);

export function readStoryChoice(state, scope, id) {
  return state?.flags?.storyChoices?.[keyFor(scope, id)];
}

export function recordStoryChoice(state, scope, id, choice, combinationRewards, onItemAward) {
  if (!state) return [];
  const flags = state.flags ??= {};
  const choices = flags.storyChoices ??= {};
  choices[keyFor(scope, id)] = String(choice.id);
  setFlag(flags, choice.flag);
  grantReward(state, scope, 'choice:' + id, choice.rewardItem, onItemAward);

  return combinationRewards.flatMap(reward => {
    if (reward.id == null || !Object.keys(reward.requires ?? {}).length) return [];
    const matched = Object.entries(reward.requires).every(([nodeId, expectedChoice]) =>
      readStoryChoice(state, scope, nodeId) === String(expectedChoice));
    if (!matched || !grantReward(state, scope, 'combination:' + reward.id, reward.rewardItem, onItemAward, true)) return [];
    setFlag(flags, reward.flag);
    return reward.reply == null ? [] : [reward.reply];
  });
}

function setFlag(flags, flag) {
  if (typeof flag !== 'string' || ['__proto__', 'constructor', 'storyChoices', 'storyRewards'].includes(flag)) return;
  flags[flag] = true;
}

function grantReward(state, scope, id, item, onItemAward, allowEmpty = false) {
  const rewardId = typeof item === 'string' ? item : item?.id;
  if (!rewardId && !allowEmpty) return false;
  const ledger = state.flags.storyRewards ??= {};
  const key = keyFor(scope, id);
  if (Object.hasOwn(ledger, key)) return false;
  ledger[key] = true;
  if (rewardId && !['__proto__', 'constructor'].includes(rewardId)) {
    const inventory = state.inventory ??= {};
    const count = Number(item?.count ?? 1);
    const quantity = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1;
    inventory[rewardId] = (Number(inventory[rewardId]) || 0) + quantity;
    onItemAward?.();
  }
  return true;
}
