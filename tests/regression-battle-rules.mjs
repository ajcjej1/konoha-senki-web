import assert from 'node:assert/strict';
import { applyDefenseDown, effectiveDefense, facingToward, findSupporters, getCross5Cells, predictAttack, rollAttack } from '../src/core/combatRules.js';
import { SKILLS } from '../src/data/skills.js';
import { runGearAndKeyboard19 } from './regression-practice19.mjs';
import { runLee20 } from './regression-story20.mjs';

export function checkCombatRuleData() {
  const stats = { attack: 35, defense: 20, agility: 18 };
  const unit = (id, x, y, traits = {}) => ({
    id, x, y, stats, facing: 2, hp: 30, side: 'player', actorId: 1, visualActorId: 1, ...traits,
  });
  const attacker = unit('main', 2, 3);
  const target = unit('enemy', 3, 3, { side: 'enemy', facing: 3 });
  const sasuke = { ...attacker, actorId: 2 };
  const yoroi = { ...target, hp: 485, aiType: 'yoroi', openRound: 6, grabKind: 'sweep', counteredStraight: true };
  const preliminary = { units: [sasuke, yoroi], round: 6, phase: 'player' };
  const lion = { ...SKILLS.lions_barrage, skillId: 'lions_barrage' };
  const finisher = predictAttack(preliminary, sasuke, yoroi, lion);
  assert.deepEqual(rollAttack(finisher, () => 0.999999), { hit: true, critical: false, damage: yoroi.hp });
  const punch = {...SKILLS.combo,skillId:'combo'};
  assert.equal(predictAttack(preliminary, {...sasuke,skills:['combo']}, yoroi, punch).totalDamage, yoroi.hp);
  assert(predictAttack(preliminary, {...sasuke,skills:['combo','lions_barrage']}, yoroi, punch).totalDamage < yoroi.hp);
  assert(predictAttack(preliminary, {...sasuke,skills:['combo']}, {...yoroi,counteredStraight:false}, punch).totalDamage < yoroi.hp);
  assert(predictAttack(preliminary, sasuke, { ...yoroi, grabKind: 'straight' }, lion).totalDamage < yoroi.hp);
  assert(predictAttack({ ...preliminary, round: 7 }, sasuke, yoroi, lion).accuracy < 100);
  const illusion = unit('illusion', 3, 2, { isClone: true, cloneKind: 'illusion' });
  const shadow = unit('shadow', 4, 3, { isClone: true, cloneKind: 'shadow' });
  const disguise = unit('disguise', 3, 4, { actorId: 2, disguiseTurns: 1 });
  const board = { units: [attacker, target, illusion, shadow, disguise], map: { width: 7, height: 7 } };
  assert.deepEqual(findSupporters(board, attacker, target), [shadow, disguise]);
  assert(predictAttack(board, attacker, target, SKILLS.combo).supportDamage > 0);
  assert.equal(predictAttack({ ...board, units: [attacker, target, illusion] }, attacker, target, SKILLS.combo).supportDamage, 0);
  for (const [x, y, expected] of [[2, 0, 0], [3, 3, 1], [2, 5, 2], [0, 4, 3], [2, 3, 2]]) {
    assert.equal(facingToward(attacker, { x, y }), expected);
  }
  assert.deepEqual(getCross5Cells(board, 3, 3), [
    { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 3 }, { x: 3, y: 4 }, { x: 2, y: 3 },
  ]);
  assert.equal(getCross5Cells(board, 0, 0).length, 3);
  const duel = { ...board, units: [attacker, target] };
  const front = predictAttack(duel, attacker, target, SKILLS.kancho);
  assert.equal(front.criticalChance, 5);
  assert.equal(predictAttack(duel, attacker, { ...target, facing: 2 }, SKILLS.kancho).criticalChance, 10);
  assert.equal(predictAttack(duel, attacker, { ...target, facing: 1 }, SKILLS.kancho).criticalChance, 15);
  assert.equal(predictAttack(duel, { ...attacker, stats: { ...stats, agility: 24 } }, target, SKILLS.kancho).criticalChance, 8);
  assert.deepEqual(rollAttack(front, () => 0), { hit: true, critical: true, damage: Math.floor(front.totalDamage * 1.5) });
  assert.deepEqual(rollAttack(front, () => .5), { hit: true, critical: false, damage: front.totalDamage });
  assert.deepEqual(rollAttack(front, () => .9999), { hit: false, critical: false, damage: 0 });
  applyDefenseDown(target, SKILLS.kancho);
  assert.deepEqual(target.defenseDown, { pct: .2, turns: 3 });
  assert.equal(effectiveDefense(target), 16);
  assert.equal(predictAttack(duel, attacker, target, SKILLS.kancho).totalDamage, front.totalDamage + 4);
  return '同模型支援、四向朝向、十字范围、千年杀破防与会心伤害通过';
}

const ally = (actorId, x, y, skills = ['combo'], gear = [], extra = {}) =>
  ({ actorId, x, y, skills, gear, ...extra });
const foe = (actorId, x, y, extra = {}) => ({ actorId, x, y, ...extra });

export async function runBattleRuleScenarios(page, check) {
  const click = selector => page.locator(selector).click();
  const show = selector => page.locator(selector).waitFor({ state: 'visible' });
  const hud = () => page.locator('#battle-unit-status').innerText();
  const board = () => page.evaluate(() => window.ruleBattle.debug.inspect());
  const unit = async id => (await board()).units.find(item => item.id === id);
  const trace = () => page.evaluate(() => window.ruleBattle.trace);

  async function mount(players, enemies, chests = [], options = {}) {
    await page.evaluate(async ({ players, enemies, chests, options }) => {
      const [{ renderBattleScreen }, { audio }, { SKILLS }, { createBattleUnits }] = await Promise.all([
        import('/src/screens/battleScreen.js'), import('/src/core/audio.js'), import('/src/data/skills.js'),
        import('/src/screens/battleDeployment.js'),
      ]);
      const canvas = document.getElementById('game-canvas');
      const ctx = canvas.getContext('2d');
      const methods = CanvasRenderingContext2D.prototype;
      const { drawImage, fillText } = methods;
      const originalSound = audio.playSfx;
      let rolls = [];
      const originalFireball = { ...SKILLS.fireball };
      const trace = { labels: [], effects: [], sprites: [], sounds: [], floats: [], stageEffects: [], combatText: [], defenses: [], cutinLayers: {} };
      const keep = (list, value) => { if (!list.includes(value)) list.push(value); };
      const defenseStages = new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node.dataset?.defense) keep(trace.defenses, node.dataset.defense);
        }
      });
      defenseStages.observe(document.getElementById('modal-layer'), { childList: true });
      methods.drawImage = function (image, ...args) {
        drawImage.call(this, image, ...args);
        const name = image.src?.split('/').at(-1);
        if (!name) return;
        if (this.canvas.id === 'cutscene-canvas' && ['vfx-log.png', 'eye-7.png'].includes(name)) keep(trace.stageEffects, name);
        const record = this.canvas.closest('[data-cutin-record]')?.dataset.cutinRecord;
        if (record) keep(trace.cutinLayers[record] ??= [], new URL(image.src).pathname);
        if (this.canvas !== canvas) return;
        if (name.startsWith('vfx-')) {
          const { a, d, e, f } = this.getTransform();
          keep(trace.effects, name + ':' + Math.round(e / a) + ',' + Math.round(f / d));
        } else if (/actor-|haku-naruto-field/.test(name)) {
          keep(trace.sprites, name + ':' + this.globalAlpha);
        }
      };
      methods.fillText = function (value, ...args) {
        fillText.call(this, value, ...args);
        if (this.canvas.id === 'cutscene-canvas') keep(trace.combatText, value);
        if (this.canvas !== canvas) return;
        if (['分身', '影分身', '变化'].includes(value)) keep(trace.labels, value);
        if (/^-\d+$/.test(value)) keep(trace.floats, value + ':' + args[0]);
      };
      audio.playSfx = sound => { if (sound) trace.sounds.push(sound); };
      const { startingUnits, ...stageOptions } = options;
      const stage = {
        free: true, bgm: null, mapId: 1, mapImage: './assets/art/map-1.webp', chests, ...stageOptions,
        playerUnits: players.map(({ params, ...spawn }, slot) => ({
          slot, level: 20, ...spawn, params: { hp: 320, chakra: 8, attack: 30, defense: 24, move: 3, ...params },
        })),
        enemies: enemies.map(({ params, ...spawn }) => ({
          level: 20, aiType: 'flee', ...spawn, params: { hp: 360, chakra: 0, attack: 28, defense: 24, move: 0, ...params },
        })),
      };
      const match = window.ruleBattle = { trace };
      const gameState = { party: [], flags: {} };
      const resume = startingUnits && {
        round: 1, mode: 'browse', roundEventsShown: [], crisisTriggered: [], fieldEffects: [],
        units: createBattleUnits(stage, gameState).map(unit => ({ ...unit, ...startingUnits[unit.id] })),
      };
      const cleanup = renderBattleScreen({
        uiLayer: document.getElementById('ui-layer'), canvas, stage, gameState, resume,
        mapData: { width: 10, height: 13, terrainRows: Array.from({ length: 13 }, () => Array(10).fill(0)) },
        getSpeed: () => 4, setSpeed: () => {},
        onRestart: () => {}, onRetreat: () => {},
        onVictory: result => { match.result = result; }, onDefeat: () => {},
        random: () => rolls.shift() ?? .5,
        registerDebug: debug => { match.debug = debug; },
      });
      match.roll = values => { rolls = values; };
      match.addPoisonToFireball = () => Object.assign(SKILLS.fireball, { poison: true, poisonTurns: 3, poisonRate: .1 });
      match.cleanup = () => {
        defenseStages.disconnect();
        cleanup();
        audio.stopAll();
        methods.drawImage = drawImage;
        methods.fillText = fillText;
        audio.playSfx = originalSound;
        for (const key of ['poison', 'poisonTurns', 'poisonRate']) {
          if (Object.hasOwn(originalFireball, key)) SKILLS.fireball[key] = originalFireball[key];
          else delete SKILLS.fireball[key];
        }
        delete window.ruleBattle;
      };
    }, { players, enemies, chests, options });
    await browse(1);
  }

  function browse(round) {
    return page.waitForFunction(round => {
      const state = window.ruleBattle?.debug.inspect();
      return state?.mode === 'browse' && state.round === round && state.phase === 'player';
    }, round);
  }

  async function cell(x, y) {
    const { camera } = await board();
    const rect = await page.locator('#game-canvas').boundingBox();
    const px = rect.x + ((x + .5) * camera.tileWidth - camera.x) / camera.width * rect.width;
    const py = rect.y + ((y + .5) * camera.tileHeight - camera.y) / camera.height * rect.height;
    assert(px > rect.x && px < rect.x + rect.width && py > rect.y && py < rect.y + rect.height,
      '格子应在画面内：' + x + ',' + y);
    await page.mouse.click(px, py);
  }

  async function openSkill(id, action) {
    const actor = await unit(id);
    await cell(actor.x, actor.y);
    await click('#act-skills');
    await click(action);
  }

  const skill = (id, skillId) => openSkill(id, '[data-use-skill="' + skillId + '"]');
  const tool = (id, index) => openSkill(id, '[data-use-tool="' + index + '"]');
  const finish = () => click('#face-confirm');

  async function attack(x, y) {
    await cell(x, y);
    await cell(x, y);
  }

  async function endRound(round) {
    await click('#btn-end-turn');
    await browse(round);
  }

  function scenario(name, run) {
    return check(name, async () => {
      try {
        return await run();
      } finally {
        await page.evaluate(() => window.ruleBattle?.cleanup());
      }
    });
  }

  await scenario('影分身、普通分身的回合锁定与多重影分身起手', async () => {
    await mount([
      ally(1, 2, 5, ['combo', 'blink', 'shadow_clone', 'multi_clone', 'sexy_jutsu']),
      ally(3, 6, 5, ['combo', 'clone']),
      ally(7, 9, 7),
    ], [foe(30, 8, 3)], [{ x: 3, y: 6, rewards: ['pill'] }, { x: 7, y: 6, rewards: ['pill'] }]);
    for (const [id, spell, x, y, name] of [
      ['p_slot_0', 'shadow_clone', 3, 5, '影分身'], ['p_slot_1', 'clone', 7, 5, '分身'],
    ]) {
      await skill(id, spell);
      const before = await unit(id);
      await cell(x, y);
      assert.match(await page.locator('#clone-swap').innerText(), /交换本体和分身的位置？/);
      await page.keyboard.press('x');
      assert.equal((await board()).mode, 'target');
      await cell(x, y);
      await page.locator('#clone-swap').dispatchEvent('contextmenu');
      assert.equal((await board()).mode, 'target');
      await cell(x, y);
      await page.keyboard.press('z');
      await show('#face-confirm');
      const clone = (await board()).units.find(item => item.isClone && item.x === x && item.y === y);
      assert(clone?.moved && clone.ended);
      assert.equal(clone.ownerId, id);
      const caster = await unit(id);
      assert.deepEqual([caster.x, caster.y, caster.facing], [before.x, before.y, clone.facing]);
      await finish();
      await cell(x, y);
      assert.equal((await board()).activeUnitId, null);
      assert.equal(await page.locator('#act-move, #act-end').count(), 0);
      assert((await hud()).split(/\s+/).includes(name));
    }
    const art = await trace();
    assert(art.labels.includes('影分身') && art.labels.includes('分身'));
    assert(art.sprites.some(sprite => sprite.endsWith(':0.85')), '我方仍使用半透明精灵');
    await endRound(2);

    for (const [id, spell, hint] of [['p_slot_0', 'shadow_clone', /已有影分身/], ['p_slot_1', 'clone', /已有分身/]]) {
      const actor = await unit(id);
      await cell(actor.x, actor.y);
      await click('#act-skills');
      const button = page.locator('[data-use-skill="' + spell + '"]');
      assert(await button.isDisabled());
      assert.match(await button.innerText(), hint);
      await page.keyboard.press('x');
      await page.keyboard.press('x');
    }

    await cell(3, 5);
    assert(await page.locator('#act-move').isEnabled());
    assert(await page.locator('#act-rest').isDisabled());
    assert(await page.locator('#act-chakra').isDisabled());
    await click('#act-skills');
    assert.equal(await page.locator('[data-use-skill="shadow_clone"]').count(), 0);
    assert(await page.locator('[data-use-skill="combo"]').isEnabled());
    await click('#sk-close');
    await click('#act-move');
    await cell(3, 6);
    await show('#act-end');
    assert.equal((await board()).chests[0].opened, false);
    await page.locator('#game-canvas').dispatchEvent('contextmenu');
    await click('#act-skills');
    await click('[data-use-skill="blink"]');
    await cell(3, 6);
    await show('#face-confirm');
    assert.equal((await board()).chests[0].opened, false, '瞬身落进宝箱格也不能开启');
    await finish();

    await cell(7, 5);
    assert.equal(await page.locator('.illusion-note').innerText(), '分身只能移动与待机');
    assert.equal(await page.locator('#act-skills').count(), 0);
    assert(await page.locator('#act-rest').isDisabled());
    assert(await page.locator('#act-chakra').isDisabled());
    await click('#act-move');
    await cell(7, 6);
    await show('#act-end');
    assert.equal((await board()).chests[1].opened, false);
    await click('#act-end');
    await finish();

    await skill('p_slot_0', 'multi_clone');
    assert.equal((await unit('p_slot_0')).chakra, 5);
    assert.deepEqual(await page.locator('[data-chain-skill]').evaluateAll(buttons => buttons.map(b => b.dataset.chainSkill)), ['combo']);
    assert.equal(await page.locator('#chain-skip').count(), 0);
    await click('#chain-back');
    assert.equal((await board()).mode, 'skillList');
    assert.equal((await board()).units.filter(item => item.isClone).length, 2);
    return '单体各召唤 1 个，键盘和右键返回保留选格，已有影分身时仍可起手连携';
  });

  await scenario('分身换位开箱，鸣人派生连弹与后宫术并连携投掷忍具', async () => {
    await mount([ally(3, 4, 6, ['clone'])], [foe(30, 8, 6)], [{ x: 5, y: 6, isGoalChest: true, rewards: ['pill'] }]);
    await skill('p_slot_0', 'clone');
    await cell(5, 6);
    await click('[data-clone-choice="back"]');
    assert.equal((await board()).mode, 'target');
    await cell(5, 6);
    await click('[data-clone-choice="yes"]');
    await page.waitForFunction(() => window.ruleBattle.result);
    assert((await board()).chests[0].opened);
    assert((await trace()).sounds.includes('chest'));
    assert.deepEqual(await page.evaluate(() => window.ruleBattle.result.obtainedLoot), ['pill']);
    const owner = await unit('p_slot_0');
    const clone = await unit('clone_1');
    assert.deepEqual([owner.x, owner.y, clone.x, clone.y, clone.ownerId, clone.cloneKind], [5, 6, 4, 6, owner.id, 'illusion']);
    assert(clone.ended && clone.moved && clone.facing === owner.facing);
    await page.evaluate(() => window.ruleBattle.cleanup());

    const skills = ['combo', 'multi_clone', 'sexy_jutsu'];
    await mount([
      ally(1, 2, 5, skills, [], { params: { chakra: 5, seal: 10 } }),
      ally(1, 6, 6, [...skills, 'harem_jutsu'], [], { params: { chakra: 6, seal: 10 }, skillRanks: { multi_clone: 2 } }),
      ally(1, 2, 9, skills, ['shuriken'], { params: { chakra: 5, seal: 10 } }),
    ], [
      foe(30, 3, 5, { facing: 3, params: { seal: 10 } }),
      foe(31, 7, 6, { facing: 3, params: { seal: 10 } }),
      foe(30, 7, 7),
      foe(31, 3, 9, { facing: 3, params: { seal: 10 } }),
    ]);
    const haremLink = '[data-chain-skill="sexy_jutsu"]';
    const barrageLink = '[data-chain-skill="combo"]';
    await skill('p_slot_0', 'multi_clone');
    assert.match(await page.locator(barrageLink).innerText(), /漩涡鸣人连弹.*5 查克拉/);
    assert.equal(await page.locator(haremLink).count(), 0);
    await click(barrageLink);
    const barrageHp = (await unit('e_0')).hp;
    await attack(3, 5);
    await show('#face-confirm');
    assert.equal((await unit('p_slot_0')).chakra, 0);
    assert.equal((await unit('e_0')).hp, barrageHp - 40);
    assert((await trace()).cutinLayers[5]?.length > 0);
    await finish();

    await skill('p_slot_1', 'multi_clone');
    assert.match(await page.locator(haremLink).innerText(), /后宫术.*6 查克拉/);
    await click(haremLink);
    await page.keyboard.press('x');
    assert.equal((await board()).mode, 'chainPrompt');
    assert.equal((await unit('p_slot_1')).chakra, 6);
    await click('#chain-back');
    assert.equal(await page.locator('[data-use-skill="harem_jutsu"]').count(), 0);
    await click('[data-use-skill="multi_clone"]');
    await click(haremLink);
    const haremHp = (await unit('e_1')).hp;
    const nearbyBefore = await unit('e_2');
    await attack(7, 6);
    await show('#face-confirm');
    const haremTarget = await unit('e_1');
    assert.equal((await unit('p_slot_1')).chakra, 0);
    assert.equal(haremTarget.hp, haremHp - 35, '威力 7，五段基础加两段修炼');
    assert.equal(haremTarget.bound.turns, 1);
    assert.deepEqual(haremTarget.defenseDown, { pct: .2, turns: 3 });
    assert.deepEqual(await unit('e_2'), nearbyBefore, '后宫术只结算选中的单体目标');
    assert((await trace()).cutinLayers[4]?.length > 0);
    await finish();

    await skill('p_slot_2', 'multi_clone');
    const projectile = '[data-chain-tool="0"]';
    await show(projectile);
    await click(projectile);
    await attack(3, 9);
    await show('#face-confirm');
    assert.equal((await unit('p_slot_2')).chakra, 0);
    assert.deepEqual((await unit('p_slot_2')).gear, []);
    assert.equal((await board()).units.filter(item => item.isClone).length, 0);
    return '5 查连弹五段，6 查后宫术五段加两段修炼并附加定身和降防，投掷消耗一枚忍具';
  });

  await scenario('双方静默准备替身术，触发时木桩与瞬移，未触发则到期', async () => {
    await mount([ally(1, 4, 6, ['combo', 'substitute']), ally(3, 3, 7)], [
      foe(30, 5, 6, { skills: ['substitute'], params: { chakra: 3 } }),
      foe(31, 7, 7, { skills: ['substitute'], params: { chakra: 3 } }),
    ]);
    const initial = await unit('p_slot_0');
    await cell(4, 6);
    await click('#act-end');
    await page.locator('[name="face-defense"][value="substitute"]').check();
    await finish();
    assert.equal((await unit('p_slot_0')).chakra, initial.chakra - 3);
    assert((await unit('p_slot_0')).substituteReady);
    assert.match(await hud(), /替身/);
    await endRound(2);
    assert.equal((await unit('p_slot_0')).substituteReady, false);
    for (const id of ['e_0', 'e_1']) {
      const enemy = await unit(id);
      assert(enemy.substituteReady && enemy.chakra === 0);
      await cell(enemy.x, enemy.y);
      assert.match(await hud(), /待机|结束/);
      assert.doesNotMatch(await hud(), /替身/);
    }
    assert.deepEqual((await trace()).effects, [], '准备替身的双方都未绘制地图烟雾');
    assert(!(await trace()).sounds.includes('smoke'), '准备替身的双方都未播放烟雾音效');
    await page.evaluate(() => window.ruleBattle.roll([0, 0]));
    await skill('p_slot_0', 'combo');
    await attack(5, 6);
    await show('#modal-layer [data-effect="evade"]');
    await show('#face-confirm');
    const escaped = await unit('e_0');
    assert.equal(escaped.hp, 360);
    assert.equal(escaped.substituteReady, false);
    assert.notDeepEqual([escaped.x, escaped.y], [5, 6]);
    const revealed = await trace();
    assert(revealed.stageEffects.includes('vfx-log.png'), '命中后才实际绘制替身木桩');
    assert(revealed.effects.some(effect => effect.startsWith('vfx-log.png:')), '地图原格绘制木桩');
    assert(revealed.effects.filter(effect => effect.startsWith('vfx-smoke.png:')).length >= 2);
    await finish();
    assert((await unit('e_1')).substituteReady);
    await endRound(3);
    assert.equal((await unit('e_1')).substituteReady, false);
    return '有效期跨到对手行动，回到本方时清除未触发预备';
  });

  await scenario('防御单选、烟玉按需消耗、替身瞬移与写轮眼原地无伤', async () => {
    const roster = [ally(7, 4, 6, ['combo', 'substitute'], ['smoke']), ally(3, 8, 5)];
    const enemies = [foe(30, 5, 6, { aiType: 'chase' })];
    const radio = value => page.locator(`[name="face-defense"][value="${value}"]`);
    const defend = async value => {
      const actor = await unit('p_slot_0');
      await cell(actor.x, actor.y);
      await click('#act-end');
      assert(await radio('none').isChecked());
      if (value !== 'none') await radio(value).check();
      await page.keyboard.press('z');
    };
    const waitForEscape = async kind => {
      await page.waitForFunction(() => window.ruleBattle.debug.inspect().mode === 'substitutePlace');
      assert((await trace()).defenses.includes(kind), `第 ${kind} 种防御需播放回避演出`);
    };
    await mount(roster, enemies);
    await defend('none');
    await endRound(2);
    const damaged = await unit('p_slot_0');
    assert(damaged.hp < 320);
    assert.deepEqual(damaged.gear, ['smoke']);
    await defend('smoke');
    assert.equal((await unit('p_slot_0')).preparedDefense, 'smoke');
    assert.deepEqual((await unit('p_slot_0')).gear, ['smoke']);
    assert.deepEqual((await trace()).effects, []);
    await click('#btn-end-turn');
    await waitForEscape('smoke');
    await cell(5, 5);
    await browse(3);
    const escaped = await unit('p_slot_0');
    assert.deepEqual([escaped.x, escaped.y, escaped.hp, escaped.gear, escaped.preparedDefense], [5, 5, damaged.hp, [], null]);

    await defend('substitute');
    assert.equal((await unit('p_slot_0')).chakra, damaged.chakra - 3);
    await click('#btn-end-turn');
    await waitForEscape('substitute');
    await cell(4, 6);
    await browse(4);
    assert.deepEqual([(await unit('p_slot_0')).x, (await unit('p_slot_0')).y], [4, 6]);

    await defend('sharingan');
    assert.equal((await unit('p_slot_0')).chakra, damaged.chakra - 5);
    await click('#btn-end-turn');
    await browse(5);
    assert((await trace()).defenses.includes('sharingan'));
    const blocked = await unit('p_slot_0');
    assert.deepEqual([blocked.x, blocked.y, blocked.hp, blocked.preparedDefense], [4, 6, damaged.hp, null]);
    assert((await trace()).stageEffects.includes('eye-7.png'));
    assert((await trace()).combatText.includes('写轮眼 · 格挡'));
    await page.evaluate(() => window.ruleBattle.cleanup());

    await mount(roster, [foe(30, 8, 6)]);
    await defend('smoke');
    await endRound(2);
    assert.deepEqual([(await unit('p_slot_0')).preparedDefense, (await unit('p_slot_0')).gear], [null, ['smoke']]);
    await defend('sharingan');
    await endRound(3);
    assert.equal((await unit('p_slot_0')).preparedDefense, null);
    await page.evaluate(() => window.ruleBattle.cleanup());

    await mount(roster, enemies, [], { physicalOnly: true });
    await cell(4, 6);
    await click('#act-end');
    assert.equal(await page.locator('[name="face-defense"]').count(), 1);
    assert(await radio('none').isChecked());
    return '保留未预备烟玉，三种预备正确触发；写轮眼留原位，未触发预备到期，体术关只显示不防御';
  });

  await scenario('敌方分身全不透明、详情伪装本体并在命中或解术后消失', async () => {
    await mount([ally(1, 4, 5), ally(3, 6, 7, ['dispel'])], [
      foe(20, 5, 5, { isDecoy: true, params: { hp: 1 } }),
      foe(20, 6, 5, { isClone: true, cloneKind: 'illusion', params: { hp: 1 } }),
      foe(20, 8, 5),
    ]);
    for (const [index, x] of [5, 6].entries()) {
      const decoy = await unit('e_' + index);
      assert(decoy.isClone && decoy.hp === 1 && decoy.maxHp === 1);
      await cell(x, 5);
      const status = await hud();
      assert.match(status, /本体/);
      assert.match(status, /360\s*\/\s*360/);
      assert.doesNotMatch(status, /影分身|分身|1\s*\/\s*1/);
      await click('#btn-inspect');
      const details = await page.locator('#modal-layer').innerText();
      assert.match(details, /本体/);
      assert.match(details, /体力：360\s*\/\s*360/);
      assert.doesNotMatch(details, /影分身|分身/);
      await click('#insp-close');
    }
    const mapTrace = await trace();
    assert.deepEqual(mapTrace.sprites.filter(sprite => sprite.startsWith('actor-20.png:')), ['actor-20.png:1']);
    assert.deepEqual(mapTrace.labels, []);
    await page.evaluate(() => window.ruleBattle.roll([0]));
    await skill('p_slot_0', 'combo');
    await attack(5, 5);
    await show('#modal-layer [data-phase="resolve"]');
    assert.equal((await unit('p_slot_0')).facing, 1);
    await show('#face-confirm');
    assert.equal((await unit('e_0')).hp, 0);
    assert.equal((await unit('e_2')).hp, 360);
    assert((await trace()).effects.some(effect => effect.startsWith('vfx-smoke.png:')));
    await finish();
    await skill('p_slot_1', 'dispel');
    await cell(6, 5);
    await show('#modal-layer [data-effect="support"]');
    assert.equal((await unit('p_slot_1')).facing, 0);
    await show('#face-confirm');
    assert.equal((await unit('e_1')).hp, 0);
    assert.equal((await unit('e_2')).hp, 360);
    assert((await trace()).effects.some(effect => effect.startsWith('vfx-dispel.png:')));
    return '本体与分身均显示 360 / 360，只有命中和解术后分身消失';
  });

  await scenario('凤仙火按十字范围独立结算伤害、中毒、替身和未命中', async () => {
    await mount([
      ally(2, 3, 6, ['fireball'], ['eight_shuriken']), ally(3, 4, 6),
    ], [
      foe(30, 5, 6), foe(31, 5, 5),
      foe(32, 6, 6, { skills: ['substitute'], params: { chakra: 3 } }),
      foe(33, 5, 7), foe(34, 6, 7),
    ]);
    await endRound(2);
    assert((await unit('e_2')).substituteReady);
    await page.evaluate(() => {
      window.ruleBattle.addPoisonToFireball();
      window.ruleBattle.roll([0, .8, 0, .8, 0, .8, 0, .9999]);
    });
    const before = await unit('p_slot_0');
    await skill('p_slot_0', 'fireball');
    await click('[data-chain-tool="0"]');
    await attack(5, 6);
    await show('#modal-layer [data-effect="fire"]');
    assert.equal((await unit('p_slot_0')).facing, 1, '播放攻击前转向中心格');
    await show('#face-confirm');
    const units = (await board()).units;
    const byId = id => units.find(item => item.id === id);
    for (const id of ['e_0', 'e_1']) {
      assert(byId(id).hp < 360);
      assert.deepEqual(byId(id).poison, { turns: 3, rate: .1 });
    }
    for (const id of ['e_2', 'e_3', 'e_4']) {
      assert.equal(byId(id).hp, 360, id);
      assert.equal(byId(id).poison, undefined);
    }
    assert(!byId('e_2').substituteReady);
    assert.notDeepEqual([byId('e_2').x, byId('e_2').y], [6, 6]);
    assert.equal(byId('p_slot_1').hp, 320, '范围内的友方不受伤');
    assert.equal(byId('p_slot_0').chakra, before.chakra - SKILLS.fireball.chakraCost);
    assert.deepEqual(byId('p_slot_0').gear, []);
    const visual = await trace();
    assert(visual.stageEffects.includes('vfx-log.png'));
    assert(visual.effects.includes('vfx-fire.png:176,78'), '副目标的地图火焰画在相邻格');
    assert(visual.floats.includes('-' + (360 - byId('e_1').hp) + ':176'), '副目标的地图扣血数字与实际损伤一致');
    return '中心和相邻目标结算成功，副目标可独立替身或未命中，查克拉和忍具只消耗一次';
  });

  await scenario('变化术还原本体，治疗、投掷和地面忍具在出手前转向', async () => {
    await mount([
      ally(1, 4, 6, ['transformation'], ['paper_tag']),
      ally(3, 6, 6, ['heal'], ['mini_scroll']),
      ally(2, 5, 8, ['combo'], ['dart']),
    ], [foe(20, 4, 4), foe(30, 7, 8)]);

    await skill('p_slot_0', 'transformation');
    await cell(4, 4);
    await show('#modal-layer [data-skill="transformation"][data-effect="disguise"]');
    assert.equal((await unit('p_slot_0')).facing, 0);
    await show('#face-confirm');
    assert.deepEqual([(await unit('p_slot_0')).visualActorId, (await unit('p_slot_0')).disguiseTurns], [20, 3]);
    await finish();
    await endRound(2);
    assert.deepEqual([(await unit('p_slot_0')).visualActorId, (await unit('p_slot_0')).disguiseTurns], [20, 2]);
    await endRound(3);
    assert.equal((await unit('p_slot_0')).disguiseTurns, 1);
    await endRound(4);
    assert.deepEqual([(await unit('p_slot_0')).visualActorId, (await unit('p_slot_0')).disguiseTurns], [1, 0]);

    await skill('p_slot_1', 'heal');
    await cell(4, 6);
    await show('#modal-layer [data-effect="heal"]');
    assert.equal((await unit('p_slot_1')).facing, 3);
    await show('#face-confirm');
    await finish();
    await page.evaluate(() => window.ruleBattle.roll([0]));
    await tool('p_slot_2', 0);
    await attack(7, 8);
    await show('#modal-layer [data-effect="projectile"]');
    assert.equal((await unit('p_slot_2')).facing, 1);
    await show('#face-confirm');
    await finish();
    await tool('p_slot_0', 0);
    await cell(3, 6);
    await show('#face-confirm');
    assert.equal((await unit('p_slot_0')).facing, 3);
    assert((await board()).fieldEffects.some(effect => effect.kind === 'trap' && effect.x === 3 && effect.y === 6));
    await finish();
    await browse(5);
    await tool('p_slot_1', 0);
    await cell(6, 5);
    await show('#face-confirm');
    assert.equal((await unit('p_slot_1')).facing, 0);
    assert((await board()).fieldEffects.some(effect => effect.kind === 'barrier' && effect.x === 6 && effect.y === 5));
    await finish();

    await skill('p_slot_0', 'transformation');
    await cell(6, 6);
    await show('#face-confirm');
    assert.deepEqual([(await unit('p_slot_0')).visualActorId, (await unit('p_slot_0')).disguiseTurns], [3, 3]);
    await finish();
    await endRound(6);
    await endRound(7);
    await endRound(8);
    assert.deepEqual([(await unit('p_slot_0')).visualActorId, (await unit('p_slot_0')).disguiseTurns], [1, 0]);
    return '变化为敌我角色均恢复原模型，攻击、医疗、解、投掷、引爆符及结界的朝向均经实战验证';
  });

  await scenario('攻击时敌方伪装立刻解除，队友伪装保留', async () => {
    await mount([ally(1, 4, 6, ['combo', 'transformation'], ['dart']), ally(3, 4, 7)], [foe(20, 5, 6)]);
    await skill('p_slot_0', 'transformation');
    await cell(5, 6);
    await show('#face-confirm');
    assert((await unit('p_slot_0')).disguisedAsEnemy);
    await finish();
    await endRound(2);
    await tool('p_slot_0', 0);
    await cell(5, 6);
    assert.equal((await unit('p_slot_0')).visualActorId, 20, '选中目标预览时仍保留伪装');
    await cell(5, 6);
    await show('#modal-layer [data-effect="projectile"]');
    const revealed = await unit('p_slot_0');
    assert.deepEqual([revealed.visualActorId, revealed.disguiseTurns, revealed.disguisedAsEnemy], [1, 0, false]);
    await finish();
    await endRound(3);
    await skill('p_slot_0', 'transformation');
    await cell(4, 7);
    await finish();
    await endRound(4);
    await skill('p_slot_0', 'combo');
    await attack(5, 6);
    await show('#modal-layer .skill-stage');
    const allyDisguise = await unit('p_slot_0');
    assert.deepEqual([allyDisguise.visualActorId, allyDisguise.disguiseTurns, allyDisguise.disguisedAsEnemy], [3, 2, false]);
  });

  await scenario('千年杀破防、会心演出、有效防御与解术或到期清除', async () => {
    await mount([ally(7, 4, 6, ['combo', 'kancho'], [], { params: { attack: 39, agility: 18 } }), ally(3, 5, 7, ['dispel'])],
      [foe(30, 5, 6, { facing: 3, params: { defense: 40, agility: 18 } })]);
    const target = page.locator('#battle-unit-status');
    await page.evaluate(() => window.ruleBattle.roll([0, 0]));
    await skill('p_slot_0', 'kancho');
    await attack(5, 6);
    await show('#face-confirm');
    const hit = await unit('e_0');
    assert.equal(hit.hp, 360 - Math.floor((28 + 39 - 40 - 8) * 1.5));
    assert.deepEqual(hit.defenseDown, { pct: .2, turns: 3 });
    assert((await trace()).combatText.includes('会心一击！'));
    await finish();
    await cell(5, 6);
    assert.match(await target.innerText(), /防↓ 3/);
    await click('#btn-inspect');
    assert.match(await page.locator('#modal-layer').innerText(), /防御力：32 · 防↓ 3 回合/);
    await click('#insp-close');
    await skill('p_slot_1', 'dispel');
    await cell(5, 6);
    await show('#face-confirm');
    assert.equal((await unit('e_0')).defenseDown, undefined);
    await finish();
    await browse(2);

    await skill('p_slot_0', 'kancho');
    await attack(5, 6);
    await finish();
    for (const [round, turns] of [[3, 2], [4, 1], [5, undefined]]) {
      await endRound(round);
      assert.equal((await unit('e_0')).defenseDown?.turns, turns);
    }
    return '会心伤害向下取整，20% 防御降低实显，解可清除，持续 3 回合';
  });
  await runGearAndKeyboard19({ page, scenario, mount, tool, skill, cell, board, unit, show, click, finish, browse, attack, endRound, trace });
  await runLee20({ page, scenario, mount, skill, cell, unit, show, click, finish, endRound, trace });
}
