import assert from 'node:assert/strict';
import test from 'node:test';
import { chestRewardClaimed, settleStageRewards } from '../src/core/campaignRewards.js';
import { restoreCampaignTraining } from '../src/core/campaignTraining.js';
import { createInitialPartyMember } from '../src/data/actors.js';
import { NINJA_CARD_PROFILES } from '../src/data/customPlay.js';
import { CAMPAIGN_SEQUENCE, EXAM_STORY_STAGES, STAGES, examStoryLocation } from '../src/data/stages.js';

const sequence = [40, 41, ...CAMPAIGN_SEQUENCE];
const checkpoint = sequence.slice(0, sequence.indexOf(28) + 1);
const settle = (state, stage, chests = stage.chests) =>
  settleStageRewards(state, stage, { openedChests: chests.map(({x,y}) => ({x,y})) });

test('普通、新自由与旧自由档各补打两遍，实际入库 21/21 卡且第二遍没有掉落', () => {
  for (const mode of ['normal', 'free', 'legacy']) {
    const state = {
      flags: mode === 'legacy' ? {freeMode: true} : {claimedStageRewards: {}, claimedChests: []},
      inventory: {}, clearedStages: mode === 'normal' ? [] : [...checkpoint],
    };
    if (mode === 'legacy') state.inventory['忍识卡・志治美'] = 1;
    for (const id of sequence) settle(state, STAGES[id]);
    assert.deepEqual(Object.keys(state.inventory).filter(id => NINJA_CARD_PROFILES[id]).sort(),
      Object.keys(NINJA_CARD_PROFILES).sort(), mode);
    for (const id of Object.keys(NINJA_CARD_PROFILES)) assert.equal(state.inventory[id], 1, mode + ' ' + id);
    const first = structuredClone(state);
    for (const id of sequence) assert.deepEqual(settle(state, STAGES[id]), [], mode + ' ' + id);
    assert.deepEqual(state, first);
  }
});

test('旧自由档同关只补缺卡，新自由档首次补战领取首通固定补给', () => {
  const stage = STAGES[13];
  const have = '忍识卡・伊鲁卡', missing = '忍识卡・第三代火影';
  const old = {flags: {freeMode:true}, inventory: {[have]:2, dart:8}, clearedStages: [...checkpoint]};
  assert.deepEqual(settle(old, stage, []), [missing]);
  assert.deepEqual(old.inventory, {[have]:2, dart:8, [missing]:1});
  const fresh = {flags:{claimedStageRewards:{}}, inventory:{}, clearedStages:[...checkpoint]};
  assert.deepEqual(settle(fresh, stage, []), stage.fixedSupplies);
  assert.deepEqual(settle(fresh, stage, []), []);
});

test('普通旧档和正常通关后解锁自由模式的旧档都保留已领卡数量，不补发用掉的固定忍具', () => {
  for (const afterFinale of [false,true]) {
    const state = {
      flags:afterFinale?{freeMode:true}:{},
      storyCleared:afterFinale,
      clearedStages:afterFinale?[...sequence]:sequence.slice(0,sequence.indexOf(9)+1),
      inventory:{'忍识卡・志治美':1},
    };
    assert.deepEqual(settle(state, STAGES[9], []), []);
    assert.deepEqual(state.inventory, {'忍识卡・志治美':1});
    assert.deepEqual(settle(state, STAGES[9], []), []);
  }
});

test('主线按关卡和坐标记宝箱，补开、重复目标箱、恢复旧中断与重复结算', () => {
  const state = {flags:{claimedStageRewards:{}}, inventory:{}, clearedStages:[]};
  const stage = STAGES[9], [a,b] = stage.chests;
  assert.deepEqual(settle(state, stage, [a]), [...a.rewards, ...stage.fixedSupplies]);
  assert(chestRewardClaimed(state, stage, a));
  assert(!chestRewardClaimed(state, stage, b));
  const loaded = JSON.parse(JSON.stringify(state));
  assert.deepEqual(settle(loaded, stage, [a,b,b]), b.rewards);
  assert.deepEqual(settle(loaded, stage, [a,b]), []);
  const other = {...stage, id:1000, chests:[a], fixedSupplies:[]};
  assert.deepEqual(settle(loaded, other, [a]), a.rewards);
  const card = '忍识卡・旗木卡卡西';
  const old = {flags:{}, clearedStages:[44], inventory:{[card]:1}};
  assert.deepEqual(settle(old, STAGES[44]), []);
  assert.deepEqual(old.inventory, {[card]:1});
  assert.deepEqual(old.flags.claimedChests, ['44:4,3']);
  const unopened = {flags:{}, clearedStages:[44], inventory:{}};
  assert.deepEqual(settle(unopened, STAGES[44]), STAGES[44].chests[0].rewards);
});

test('旧结算器仅传物品数组也按箱记账，结构化旧卡数量同样识别', () => {
  const stage = STAGES[9];
  const state = {flags:{}, inventory:{'忍识卡・志治美':{count:'1', kind:'card'}}, clearedStages:[9]};
  const result = {obtainedLoot:[...stage.chests[1].rewards, ...stage.chests[0].rewards]};
  assert.deepEqual(settleStageRewards(state,stage,result).sort(), [...result.obtainedLoot].sort());
  assert.deepEqual(settleStageRewards(state,stage,result), []);
  assert.deepEqual(state.inventory, {'忍识卡・志治美':{count:'1', kind:'card'}, shuriken:1, iron_wing:1});
  const card = '忍识卡・旗木卡卡西';
  const old = {flags:{}, clearedStages:[44], inventory:{[card]:{count:1}}};
  assert.deepEqual(settleStageRewards(old, STAGES[44], {obtainedLoot:STAGES[44].chests[0].rewards}), []);
  assert.deepEqual(old.inventory, {[card]:{count:1}});
});

test('剧情地点与普通据点区域相同，章节序列包含 47 及两段加关', () => {
  assert.equal(EXAM_STORY_STAGES[0], 47);
  for (const id of EXAM_STORY_STAGES) assert.equal(STAGES[id].region, examStoryLocation(id).region, String(id));
  let id = 61;
  for (const expected of [161,62,162,63]) {
    id = STAGES[id].nextStageId;
    assert.equal(id, expected);
  }
  assert.equal(STAGES[107].region, 'wave');
  assert.equal(STAGES[CAMPAIGN_SEQUENCE[CAMPAIGN_SEQUENCE.indexOf(107)+1]].region, 'konoha');
});

test('自由检查点恢复佐助龙火，重复恢复后技能无变化', () => {
  const state = {party:[1,2,3].map(id => createInitialPartyMember(id,35)), clearedStages:[...checkpoint]};
  restoreCampaignTraining(state);
  assert(state.party[1].learnedSkills.includes('dragon_fire'));
  const saved = structuredClone(state);
  assert.deepEqual(restoreCampaignTraining(saved), []);
  assert.deepEqual(saved, state);
});
