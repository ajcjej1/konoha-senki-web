import assert from 'node:assert/strict';
import { withRound4Page } from './browser-runtime.mjs';
import { CAMPAIGN_SEQUENCE, HUB_REGIONS, STAGES, examStoryLocation } from '../src/data/stages.js';
import { NINJA_CARD_PROFILES } from '../src/data/customPlay.js';

const saveKey = 'konoha_senki_web_saves_v1';
const sequence = [40, 41, ...CAMPAIGN_SEQUENCE];
const click = (page, selector) => page.locator(selector).click();
const state = page => page.evaluate(() => window.konohaDebug.inspect().state);

async function loadSlot(page, slot = 0) {
  await page.reload();
  await click(page, '#title-cover');
  await click(page, '#title-load');
  await click(page, '[data-slot="' + slot + '"]');
}

async function seedHub(page, progress) {
  await page.evaluate(async ({progress, saveKey}) => {
    const { createInitialPartyMember } = await import('/src/data/actors.js');
    const state = {
      currentRegion:'konoha', flags:{}, inventory:{}, playTimeSec:120, visitedRegions:['forest','konoha','wave'],
      party:[1,2,3].map(id => createInitialPartyMember(id,35)), ...progress,
    };
    localStorage.setItem(saveKey, JSON.stringify([{slot:1, sceneType:'hub', state, chapterTitle:'回归', savedAt:'07:00:00'}]));
  }, {progress, saveKey});
  await loadSlot(page);
  await page.locator('#hub-map').waitFor();
}

async function saveAndReload(page, slot) {
  await click(page, '[data-action="save"]');
  await click(page, '[data-slot="' + slot + '"]');
  await click(page, '#save-modal-close');
  await loadSlot(page, slot);
}

async function skipTo(page, destination) {
  await page.waitForFunction(destination => {
    if (document.querySelector(destination)) return true;
    const next = document.querySelector('[data-story-choice]:enabled') ??
      document.querySelector('#story-skip:enabled');
    next?.click();
    return false;
  }, destination);
}

async function startBattle(page, id) {
  await click(page, '#briefing-root');
  await click(page, '#bf-start');
  await page.waitForFunction(id => {
    const next = document.querySelector('[data-story-choice]:enabled') ?? document.querySelector('#story-skip:enabled');
    next?.click();
    const battle = window.konohaDebug.inspect().battle;
    return battle?.stageId === id && ['browse','menu'].includes(battle.mode);
  }, id);
}

async function win(page, destination) {
  await click(page, '#debug-entry');
  await click(page, '[data-battle-action="victory"]');
  await click(page, '#res-victory');
  await page.waitForFunction(destination => {
    if (document.querySelector(destination)) return true;
    const next = document.querySelector('#res-exp-continue, #res-lv-continue, #res-loot-continue') ??
      document.querySelector('#res-exp, #res-lv, #res-loot, [data-story-choice]:enabled, #story-skip:enabled');
    next?.click();
    return false;
  }, destination);
}

async function resumeFixture(page, id, preset) {
  await page.evaluate(async ({id,preset}) => {
    const { STAGES } = await import('/src/data/stages.js');
    const { createBattleUnits } = await import('/src/screens/battleDeployment.js');
    const { writeBattleSuspend } = await import('/src/core/storage.js');
    const gameState = window.konohaDebug.inspect().state;
    const stage = STAGES[id], units = createBattleUnits(stage, gameState);
    const hero = units.find(u=>u.side==='player');
    const chest = stage.chests[preset.chest ?? 0];
    if (preset.defeat) {
      delete gameState.flags.pendingTutorialStage; // A pre-Round-4 interrupted battle.
      for (const u of units.filter(u=>u.side==='player')) u.hp = 0;
    } else {
      Object.assign(hero, {x:chest.x+(preset.fromLeft?-1:1), y:chest.y});
    }
    writeBattleSuspend(id, gameState, {
      round:1, phase:'player', mode:preset.defeat?'browse':'menu',
      activeId:preset.defeat?null:hero.id, inspectId:hero.id, units,
      cursor:{x:hero.x,y:hero.y}, chests:stage.chests.map(c=>({...c,opened:false})),
      fieldEffects:[], crisisTriggered:[], roundEventsShown:[], storyEnemyStatsVersion:2,
    });
  }, {id,preset});
  await page.reload();
  await click(page, '#title-cover');
  await click(page, '#title-resume-battle');
  await page.waitForFunction(id=>window.konohaDebug.inspect().battle?.stageId===id, id);
  await page.keyboard.press('4');
}

async function walkIntoChest(page, direction = 'ArrowLeft') {
  await click(page, '#act-move');
  await page.keyboard.press(direction);
  await page.keyboard.press('z');
}

async function boxesAndDefeat(page, url) {
  await page.goto(url + '/?debug=1');
  for (const id of [40,41]) {
    await seedHub(page, {clearedStages:id===40?[]:[40]});
    await resumeFixture(page, id, {defeat:true});
    await click(page, '#btn-end-turn');
    await click(page, '#res-defeat-back');
    assert.equal((await state(page)).flags.pendingTutorialStage, id);
    assert.match(await page.locator('[data-node="academy"]').innerText(), new RegExp(STAGES[id].title));
  }
  await seedHub(page, {clearedStages:[40,41], flags:{claimedStageRewards:{}, claimedChests:[]}});
  for (let pass = 0; pass < 2; pass++) {
    await resumeFixture(page, 44, {chest:0});
    await walkIntoChest(page);
    await page.locator('#res-victory').waitFor();
    const after = await state(page);
    assert.deepEqual(after.inventory, {shuriken:2, dart:2, pill:1, '忍识卡・旗木卡卡西':1});
    assert.deepEqual(after.flags.claimedChests, ['44:4,3']);
  }
  for (const index of [0,1,0]) {
    await resumeFixture(page, 9, {chest:index});
    await walkIntoChest(page);
    await page.waitForFunction(index=>window.konohaDebug.inspect().battle.chests[index].opened, index);
    const before = await state(page);
    await click(page, '#btn-tactics');
    await click(page, '#tactics-suspend');
    await click(page, '#title-cover');
    await click(page, '#title-resume-battle');
    await page.waitForFunction(index=>window.konohaDebug.inspect().battle?.chests[index].opened, index);
    await win(page, '#hub-map');
    const after = await state(page);
    assert.equal(after.flags.claimedChests.filter(key=>key === ['9:1,16','9:14,20'][index]).length, 1);
    if (before.flags.claimedChests.includes('9:1,16') && index === 0) assert.deepEqual(before.inventory, after.inventory);
  }
  const final = await state(page);
  assert.deepEqual(final.flags.claimedChests, ['44:4,3','9:1,16','9:14,20']);
  assert.equal(final.inventory.shuriken, 4);
  assert.equal(final.inventory.iron_wing, 1);
  for (let pass = 0; pass < 2; pass++) {
    await resumeFixture(page, 22, {chest:4, fromLeft:true});
    await walkIntoChest(page, 'ArrowRight');
    await page.waitForFunction(() => {
      const battle = window.konohaDebug.inspect().battle;
      return battle.puppetsDisabled && battle.mode === 'menu';
    });
    await win(page, '#hub-map');
  }
  assert.deepEqual((await state(page)).flags.claimedChests, final.flags.claimedChests);
  console.log('PASS 1024px 40/41 旧中断战败回教学；44 目标箱实走两遍只奖一次；9 两箱实走与中断续档只奖一次；22 重打傀儡开关两次均生效');
}

async function tutorial(page, url) {
  await page.goto(url + '/?debug=1');
  await click(page, '#title-cover');
  await click(page, '#title-new');
  await skipTo(page, '#briefing-root');
  for (const id of [40,41]) {
    assert.equal((await state(page)).flags.pendingTutorialStage, id);
    await click(page, '#briefing-root');
    await click(page, '#bf-back');
    const pin = page.locator('[data-node="academy"]');
    assert.match(await pin.innerText(), new RegExp(STAGES[id].title));
    await pin.click();
    await startBattle(page, id);
    // Save from the actual battlefield, resume from the title, then retreat.
    await click(page, '#btn-tactics');
    await click(page, '#tactics-suspend');
    await click(page, '#title-cover');
    await click(page, '#title-resume-battle');
    await click(page, '#btn-tactics');
    await click(page, '#tactics-retreat');
    await click(page, '#tactics-confirm');
    assert.equal((await state(page)).flags.pendingTutorialStage, id);
    await saveAndReload(page, id - 40);
    assert.match(await pin.innerText(), new RegExp(STAGES[id].title));
    await pin.click();
    await startBattle(page, id);
    await win(page, id === 40 ? '#briefing-root' : '#hub-map');
  }
  assert.match(await page.locator('[data-node="academy"]').innerText(), /第3关/);
  assert.deepEqual((await state(page)).clearedStages, [40,41]);
  assert.equal((await state(page)).flags.pendingTutorialStage, undefined);
  console.log('PASS 320px 教学 40/41 简报、战中中断续档、撤退、据点存读档、胜利及第3关');
}

async function freeRewards(page, url) {
  await page.goto(url + '/?debug=1');
  await click(page, '#title-cover');
  await click(page, '#title-free');
  await click(page, '#title-free-confirm');
  const fresh = await state(page);
  assert(fresh.party[1].learnedSkills.includes('dragon_fire'));
  const deploy = async () => {
    await click(page, '[data-node="stage_28"]');
    await startBattle(page, 28);
    const skills = await page.evaluate(() => window.konohaDebug.inspect().battle.units
      .filter(unit=>unit.side==='player').map(({actorId,skills})=>[actorId,skills]));
    await click(page, '#btn-tactics');
    await click(page, '#tactics-retreat');
    await click(page, '#tactics-confirm');
    return skills;
  };
  const immediate = await deploy();
  assert(immediate.find(([actorId])=>actorId===2)[1].includes('dragon_fire'));
  await saveAndReload(page, 0);
  assert.deepEqual((await state(page)).party.map(m=>m.learnedSkills), fresh.party.map(m=>m.learnedSkills));
  assert.deepEqual(await deploy(), immediate);
  for (const stage of Object.values(STAGES)) {
    const items = [...stage.fixedSupplies, ...stage.chests.flatMap(chest=>chest.rewards)];
    if (!items.some(id=>NINJA_CARD_PROFILES[id])) continue;
    await click(page, '[data-region="' + stage.region + '"]');
    const pin = HUB_REGIONS[stage.region].nodes.find(node=>node.stageId===stage.id);
    await click(page, '[data-node="' + pin.id + '"]');
    assert.equal(await page.locator('.briefing-heading').innerText(), stage.title);
    await click(page, '#briefing-root');
    await click(page, '#bf-back');
  }
  const data = await page.evaluate(async () => {
    const { renderResultsScreen } = await import('/src/screens/resultsScreen.js');
    const { openCollectionScreen } = await import('/src/screens/collectionScreen.js');
    const { CAMPAIGN_SEQUENCE, STAGES } = await import('/src/data/stages.js');
    const { NINJA_CARD_PROFILES } = await import('/src/data/customPlay.js');
    const gameState = window.konohaDebug.inspect().state;
    const root = document.createElement('div');
    document.getElementById('ui-layer').replaceChildren(root);
    let label;
    for (let pass = 1; pass <= 2; pass++) {
      for (const id of [40,41,...CAMPAIGN_SEQUENCE]) {
        const stage = STAGES[id];
        const clean = renderResultsScreen({ uiLayer:root, gameState, stage, onDone(){},
          battleResult:{ round:1, killsByActorId:{}, openedChests:stage.chests.filter(c=>!c.isCrop) } });
        if (id === 9 && pass === 1) {
          root.querySelector('#res-victory').click();
          (root.querySelector('#res-exp-continue') ?? root.querySelector('#res-exp')).click();
          while (root.querySelector('#res-lv')) (root.querySelector('#res-lv-continue') ?? root.querySelector('#res-lv')).click();
          label = [...root.querySelectorAll('#res-loot .txt-blue')].find(node =>
            node.parentNode.textContent.includes('忍识卡・志治美'))?.textContent;
        }
        clean();
      }
    }
    openCollectionScreen({uiLayer:root, inventories:[gameState.inventory], onBack(){}});
    return {label, cards:Object.keys(NINJA_CARD_PROFILES).map(id=>gameState.inventory[id]),
      order:[...root.querySelectorAll('.collection-card strong')].map(node=>Number(node.textContent.slice(0,2)))};
  });
  assert.equal(data.label, '忍识卡');
  assert.deepEqual(data.cards, Array(21).fill(1));
  assert.deepEqual(data.order, Array.from({length:21},(_,i)=>i+1));
  console.log('PASS 390px 自由开局实存读档技能一致，68 个正式结算重复两遍，21/21 张各一，卡签与编号 01–21');
}

async function replay(page, url) {
  await page.goto(url + '/?debug=1');
  await seedHub(page, {clearedStages:sequence, storyCleared:true, flags:{freeMode:true}});
  await click(page, '[data-action="exam-story"]');
  assert.match(await page.locator('.briefing-heading').innerText(), new RegExp(STAGES[47].title));
  await startBattle(page, 47);
  await win(page, '#briefing-root');
  assert.equal((await state(page)).flags.examStoryStage, 48);
  await seedHub(page, {clearedStages:sequence, storyCleared:true, flags:{freeMode:true,examStoryStage:61}});
  await click(page, '[data-action="exam-story"]');
  for (const id of [61,161,62,162]) {
    assert.equal((await state(page)).flags.examStoryStage, id);
    await startBattle(page, id);
    await win(page, '#briefing-root');
  }
  assert.equal((await state(page)).flags.examStoryStage, 63);
  await startBattle(page, 63);
  console.log('PASS 1024px 连续重温 61→161→62→162→63');
  // Legacy completed save has traversed 50A/51A but never actually played them.
  await seedHub(page, {clearedStages:sequence.filter(id=>id!==161&&id!==162),
    currentRegion:'forest',storyCleared:true,flags:{freeMode:true,examStoryStage:70}});
  for (const id of [161,63]) {
    await click(page, '[data-action="exam"]');
    assert.equal(await page.locator('[data-exam-stage="47"]').count(), 1);
    await click(page, '[data-exam-stage="' + id + '"]');
    assert.equal((await state(page)).flags.singleStageReplay.stageId, id);
    if (id===161) {
      await click(page, '#briefing-root');
      await click(page, '#bf-save');
      await click(page, '[data-slot="1"]');
      await click(page, '#save-modal-close');
      await loadSlot(page, 1);
      assert.equal((await state(page)).flags.singleStageReplay.stageId, id);
    }
    await startBattle(page, id);
    await win(page, '#hub-map');
    const progress = await state(page);
    assert.equal(progress.flags.examStoryStage, 70);
    assert.equal(progress.currentRegion, 'forest');
    assert(progress.clearedStages.includes(id));
    assert.equal(progress.flags.singleStageReplay, undefined);
  }
  await seedHub(page, {clearedStages:sequence.slice(0,sequence.indexOf(61)), flags:{freeMode:true}});
  await click(page, '[data-action="exam"]');
  await click(page, '[data-exam-stage="61"]');
  await startBattle(page, 61);
  await win(page, '#briefing-root');
  assert.equal((await state(page)).flags.examStoryStage, 161);
  for (const [last, from, next] of [[107,'wave',21],[53,'forest',54],[161,'konoha',62]]) {
    await seedHub(page, {clearedStages:sequence.slice(0,sequence.indexOf(last)+1), currentRegion:from});
    const pin = page.locator('[data-node="stage_' + next + '"]');
    assert(await pin.isVisible());
    assert.equal((await state(page)).currentRegion, STAGES[next].region);
    const place = examStoryLocation(next);
    if (place) assert.deepEqual(await pin.evaluate(el=>[Number(el.dataset.x),Number(el.dataset.y)]), [place.x,place.y]);
  }
  console.log('PASS 1024px 旧档单补 50A、52 回原据点并保留游标 70；总选关 47；波之国返村、中央塔到村外、屋顶到林间坐标');
}

const checks = {tutorial:[320,568,tutorial], rewards:[390,844,freeRewards], replay:[1024,768,replay],
  boxes:[1024,768,boxesAndDefeat]};
for (const [name,[width,height,exercise]] of Object.entries(checks)) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
  await withRound4Page({width,height}, exercise);
}
