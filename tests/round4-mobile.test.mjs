import assert from 'node:assert/strict';
import test from 'node:test';
import { withRound4Page } from './browser-runtime.mjs';

const viewports = [{ width:320, height:568 }, { width:390, height:844 }, { width:1024, height:800 }];

// Inspect the actual hit target before delivering a physical pointer/touch event.
async function pressCenter(page, target, { scroll = false } = {}) {
  const node = typeof target === 'string' ? page.locator(target) : target;
  await node.waitFor({ state:'visible' });
  if (scroll) await node.scrollIntoViewIfNeeded();
  const hit = await node.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const actual = document.elementFromPoint(x, y);
    return { x, y, ok:el.contains(actual), blocked:actual?.outerHTML.slice(0,180), label:el.innerText };
  });
  assert(hit.ok, '中心未命中 ' + JSON.stringify(hit));
  if (page.viewportSize().width <= 460) await page.touchscreen.tap(hit.x, hit.y);
  else await page.mouse.click(hit.x, hit.y);
}

async function openBattle(page, id) {
  await page.evaluate(id => window.konohaDebug.jump(id), id);
  await page.waitForFunction(id => {
    document.querySelector('#story-skip')?.click();
    const b = window.konohaDebug.inspect().battle;
    return b?.stageId === id && b.mode === 'browse' && !document.querySelector('#battle-announcement');
  }, id);
  await page.keyboard.press('z');
  await page.locator('#act-skills').waitFor();
}

async function prepareRoofSeal(page) {
  await pressCenter(page, '#btn-tactics');
  await page.locator('#tactics-suspend').click();
  // A legal mid-battle save with the first Hokage in sealing range.
  await page.evaluate(async () => {
    const { readBattleSuspend, writeBattleSuspend } = await import('/src/core/storage.js');
    const { stageId, state, battle } = readBattleSuspend();
    const hiruzen = battle.units.find(u => u.id === 'p_88');
    const first = battle.units.find(u => u.id === 'e_1');
    Object.assign(first, { x:hiruzen.x, y:hiruzen.y - 1, hp:Math.floor(first.maxHp * .3) });
    hiruzen.chakra -= 2;
    hiruzen.attackBuff = { pct:.1, turns:2 };
    writeBattleSuspend(stageId, state, battle);
  });
  await pressCenter(page, '#title-cover');
  await page.locator('#title-resume-battle').click();
  await page.locator('#act-skills').waitFor();
}

async function readVitals(page) {
  return page.locator('.battle-unit-status [role=meter]').evaluateAll(meters => meters.map(el => ({
    value:Number(el.getAttribute('aria-valuenow')), max:Number(el.getAttribute('aria-valuemax')),
    text:el.nextElementSibling.innerText.trim(), available:el.clientWidth,
    fill:el.firstElementChild.getBoundingClientRect().width,
  })));
}

function assertVitals(bars, expected) {
  for (const [i, bar] of bars.entries()) {
    assert.equal(bar.value, expected[i]);
    assert.equal(parseInt(bar.text,10), expected[i]);
    assert(bar.available > 1 && Math.abs(bar.fill - bar.available * bar.value / bar.max) < 1, JSON.stringify(bar));
  }
}

async function testBattleMenus(page, width) {
  for (const id of [69,66,161,162]) {
    await openBattle(page, id);
    if (id === 161) await prepareRoofSeal(page);
    const bounds = await page.evaluate(() => {
      const box = sel => document.querySelector(sel).getBoundingClientRect();
      return [box('[data-battle-menu]').bottom, box('#terrain-hud').top, box('#terrain-hud').bottom,
        box('#battle-unit-status').top, box('#battle-unit-status').bottom, box('#stage-viewport').bottom];
    });
    assert(bounds.every((v,i) => !i || v >= bounds[i-1]-.1), id+' 各区域相交 '+bounds);
    assert((await page.locator('#terrain-hud').innerText()).length > 0);
    if (id === 161) {
      assert.match(await page.locator('#battle-unit-status').innerText(), /攻↑ 2/);
      const hint = page.locator('.battle-hint summary');
      await pressCenter(page, hint, {scroll:true});
      assert(await page.locator('.battle-hint').evaluate(el => el.open));
      assert.match(await hint.innerText(), /近身分魂线/);
      await pressCenter(page, hint, {scroll:true});
    }
    await pressCenter(page, '#act-end');
    await page.locator('#face-confirm').waitFor();
    await page.keyboard.press('Escape');
    await pressCenter(page, '#act-skills');
    const list = page.locator('.battle-skills-panel .gba-menu');
    const last = list.locator('[data-use-skill]').last();
    const skill = await last.getAttribute('data-use-skill');
    if (id === 161) assert.equal(skill, 'reaper_seal');
    assert.equal(await last.isEnabled(), true, id+' '+skill);
    const pageScroll = await page.evaluate(() => window.scrollY);
    await last.scrollIntoViewIfNeeded();
    if (width < 400 && id === 161) {
      assert(await list.evaluate(el => el.scrollHeight > el.clientHeight && el.scrollTop > 0), '屋顶技能列表须可独立滚到底');
      assert.equal(await page.evaluate(() => window.scrollY),pageScroll,'列表滚动不能偏移战场');
    }
    await pressCenter(page, last);
    await page.waitForFunction(() => window.konohaDebug.inspect().battle.mode !== 'skillList');
    if (id === 161) {
      const target = await page.evaluate(() => {
        const b = window.konohaDebug.inspect().battle;
        const first = b.units.find(u => u.id === 'e_1');
        return b.cells.some(p => p.x === first.x && p.y === first.y);
      });
      assert(target, width+'px 尸鬼封尽须实际进入封印选格');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('z');
      await page.keyboard.press('z');
      await page.waitForFunction(() => {
        document.querySelector('.skill-stage')?.click();
        document.querySelector('#story-skip')?.click();
        const b = window.konohaDebug.inspect().battle;
        return b.tactical.first && b.units.find(u => u.id === 'e_1').hp === 0 && b.mode === 'facing';
      });
      await openBattle(page,161);
      await prepareRoofSeal(page);
      await pressCenter(page, '#act-chakra');
      const initial = (await readVitals(page)).map(b => b.value);
      await pressCenter(page, '#ch-inc');
      const projected = [initial[0]-15, initial[1]+1];
      assertVitals(await readVitals(page), projected);
      await pressCenter(page, '#ch-cancel');
      assertVitals(await readVitals(page), initial);
      await pressCenter(page, '#act-chakra');
      await pressCenter(page, '#ch-inc');
      await pressCenter(page, '#ch-ok', {scroll:true});
      const hiruzen = await page.evaluate(() => window.konohaDebug.inspect().battle.units.find(u => u.id === 'p_88'));
      assert.deepEqual([hiruzen.hp, hiruzen.chakra], projected);
    }
  }
}

async function testParty(page) {
  await page.evaluate(() => window.konohaDebug.jump(161, 'briefing'));
  await pressCenter(page, '#briefing-root');
  await pressCenter(page, '#bf-squad');
  for (const [action,back] of [['info','det'],['skills','sk'],['equip','eq'],['train','tr']]) {
    await page.locator('.party-roster').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await pressCenter(page, '#sub-'+action);
    await pressCenter(page, '#'+back+'-back');
  }
  await pressCenter(page, '#party-back');
  await page.locator('#bf-start').waitFor();
}

async function openSettlement(page, id) {
  await openBattle(page,id);
  await page.keyboard.press('F9');
  await page.locator('[data-battle-action=victory]').click();
  await page.waitForFunction(() => {
    document.querySelector('#story-skip')?.click();
    return document.querySelector('#res-victory');
  });
  await pressCenter(page, '#res-victory');
}

async function testSettlement(page) {
  await openSettlement(page,69);
  assert.equal(await page.locator('.result-figure').count(),5);
  const art = await page.locator('.result-stage').evaluate(el => {
    const stage = el.getBoundingClientRect();
    return [...el.querySelectorAll('.result-figure')].every(img => {
      const r = img.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && r.top >= stage.top && r.bottom <= stage.bottom;
    });
  });
  assert(art, '五名队员均应完整缩放在立绘区');
  const scores = page.locator('.result-scores');
  const teachings = scores.locator(':scope > div').filter({hasText:'习得了'});
  assert(await teachings.count() > 0, '结算应含章节修行提示');
  for (const label of [...await teachings.all(), scores.getByText('合计',{exact:true})]) {
    await pressCenter(page,label,{scroll:true});
    assert(await page.locator('#res-exp-continue').isVisible(), '点明细不能翻页');
  }
  await pressCenter(page, '#res-exp-continue');
  assert.equal(await page.locator('#res-exp').count(),0);
  while (await page.locator('#res-lv').count()) await pressCenter(page, '#res-lv-continue');
  if (await page.locator('#res-loot').count()) await pressCenter(page, '#res-loot-continue');

  await openSettlement(page,161);
  for (const id of [88,91]) {
    const result = await page.locator(`[data-result-actor="${id}"]`).evaluate(async (actual,id) => {
      const { MODEL_SHEETS } = await import('/src/data/directionalModels.js');
      const { MODEL_POSES } = await import('/src/data/modelPoseMetrics.js');
      const sheet = new Image();
      sheet.src = MODEL_SHEETS[id];
      await sheet.decode();
      const count = MODEL_POSES[new URL(sheet.src).pathname.split('/').at(-1).replace('.png','')].length;
      const frame = document.createElement('canvas');
      frame.width = sheet.naturalWidth / count;
      frame.height = sheet.naturalHeight;
      frame.getContext('2d').drawImage(sheet,0,0,frame.width,frame.height,0,0,frame.width,frame.height);
      return {count, identical:actual.toDataURL() === frame.toDataURL()};
    },id);
    assert.deepEqual(result,{count:12,identical:true},'单个正面模型 '+id);
  }
}

async function testComic(page, url) {
  await page.goto(url);
  for (const key of ['kiba-naruto-fang','shikamaru-temari-hole']) {
    const dialogue = await page.evaluate(async key => {
      const { renderStoryScreen } = await import('/src/screens/storyScreen.js');
      const { STAGES } = await import('/src/data/stages.js');
      const { customStories } = await import('/src/data/customPlay.js');
      const candidates = Object.values(STAGES).flatMap(stage => [
        ...(customStories[stage.id]?.before ?? stage.preBattleStory ?? []),
        ...(customStories[stage.id]?.after ?? stage.postBattleStory ?? []),
        ...Object.values(stage.tactical?.events ?? {}).flat(), ...(stage.tactical?.phases ?? []).flatMap(p => p.story ?? []),
        ...(stage.tactical?.finale?.story ?? []), ...(stage.exam?.steps ?? []).flatMap(s => s.reveal ?? []),
      ]);
      const line = candidates.find(l => l.bg?.endsWith('/'+key+'.png'));
      if (!line) throw Error('未找到漫画原对白 '+key);
      window.round4ComicCleanup?.();
      const canvas = document.querySelector('#game-canvas'), ctx = canvas.getContext('2d');
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      window.round4ComicRect = null;
      ctx.drawImage = function(img,...args) {
        if (img.src?.endsWith('/'+key+'.png')) window.round4ComicRect = args;
        return draw.call(this,img,...args);
      };
      window.round4ComicCleanup = renderStoryScreen({ uiLayer:document.querySelector('#ui-layer'),canvas,
        lines:[line,{text:'下一句'}],getSpeed:()=>4,setSpeed:()=>{},onFinish:()=>{} });
      return line.text;
    },key);
    // If the artwork arrives last, a tap on the completed text skips the comic.
    await page.waitForFunction(text => window.round4ComicRect &&
      document.querySelector('#story-text')?.textContent === text, dialogue);
    const before = await page.evaluate(() => window.round4ComicRect);
    await pressCenter(page, '.story-comic-toggle');
    assert(await page.locator('#story-box').isHidden());
    const enlarged = await page.evaluate(() => {
      const canvas = document.querySelector('#game-canvas');
      return { rect:window.round4ComicRect,w:canvas.width,h:canvas.height };
    });
    const [x,y,w,h] = enlarged.rect;
    assert(w >= before[2] && h >= before[3]);
    if (page.viewportSize().width === 320) assert(w > before[2]*1.5, '320px 分镜放大应显著提高可读尺寸');
    assert(x >= -.01 && y >= 0 && x+w <= enlarged.w+.01 && y+h <= enlarged.h);
    await pressCenter(page, '.story-comic-toggle');
    assert.equal(await page.locator('#story-text').innerText(), dialogue);
    assert(await page.locator('#story-box').isVisible());
  }
}

for (const viewport of viewports) test('Round 4 '+viewport.width+'px 四关菜单、整备、五人结算、查克拉与漫画', async () => {
  await withRound4Page(viewport, async (page,url) => {
    await page.goto(url+'/?debug=1');
    await page.waitForFunction(() => window.konohaDebug);
    await page.keyboard.press('4');
    await testBattleMenus(page,viewport.width);
    await testParty(page);
    await testSettlement(page);
    await testComic(page,url);
  });
});

test('高竖屏菜单在棋盘下独立滚动，切换时方向键保持原位', async () => {
  await withRound4Page({width:390,height:844}, async (page,url) => {
    await page.goto(url+'/?debug=1');
    await page.waitForFunction(() => window.konohaDebug);
    for (const viewport of [{width:390,height:844},{width:430,height:932}]) {
      await page.setViewportSize(viewport);
      await openBattle(page,161);
      const bounds = selector => page.locator(selector).boundingBox();
      const board = await bounds('#game-canvas');
      const actions = await bounds('.battle-action-menu');
      const pad = await bounds('.touch-directions');
      assert(actions.y >= board.y+board.height);
      await pressCenter(page, '#act-skills');
      const panel = await bounds('.battle-skills-panel');
      const status = await bounds('#battle-unit-status');
      assert(panel.y >= board.y+board.height && status.y >= panel.y+panel.height);
      assert(status.y+status.height < pad.y && pad.y+pad.height <= viewport.height);
      assert.deepEqual(await bounds('.touch-directions'), pad);
      const list = page.locator('.battle-skills-panel .gba-menu');
      const last = list.locator('[data-use-skill]').last();
      await last.scrollIntoViewIfNeeded();
      assert(await list.evaluate(el => el.scrollTop > 0));
      assert((await last.boundingBox()).height >= 44);
      assert.equal(await page.evaluate(() => window.scrollY),0);
      await pressCenter(page, '.battle-skills-panel .gba-panel-title button');
      await pressCenter(page, '[data-game-key=KeyX]');
      await page.waitForFunction(() => window.konohaDebug.inspect().battle.mode === 'browse');
      assert.deepEqual(await bounds('.touch-directions'), pad);
    }
  });
});

test('手机方向键点按、长按、触摸中断与横屏菜单', async () => {
  await withRound4Page({ width:390, height:844 }, async (page,url) => {
    await page.goto(url+'/?debug=1');
    await page.waitForFunction(() => window.konohaDebug);
    await openBattle(page,161);
    const finger = await page.context().newCDPSession(page);
    const move = async code => {
      const box = await page.locator('[data-game-key="'+code+'"]').boundingBox();
      await finger.send('Input.dispatchTouchEvent', { type:'touchStart',
        touchPoints:[{ x:box.x + box.width/2, y:box.y + box.height/2 }] });
    };
    const cursorX = () => page.evaluate(() => window.konohaDebug.inspect().battle.cursor.x);
    await page.locator('[data-game-key=KeyX]').tap();
    const initial = await cursorX();
    await page.locator('[data-game-key=ArrowRight]').tap();
    assert.equal(await cursorX(), initial+1, '点按一格');
    await page.locator('[data-game-key=ArrowLeft]').tap();
    assert.equal(await cursorX(), initial);
    await move('ArrowRight');
    await page.waitForFunction(x => window.konohaDebug.inspect().battle.cursor.x >= x+2, initial);
    await finger.send('Input.dispatchTouchEvent', { type:'touchCancel', touchPoints:[] });
    const stopped = await cursorX();
    await page.waitForTimeout(400);
    assert.equal(await cursorX(), stopped, '触控中断后立即停止连走');
    await move('ArrowLeft');
    await page.waitForFunction(x => window.konohaDebug.inspect().battle.cursor.x <= x-2, stopped);
    await finger.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    const released = await cursorX();
    await page.waitForTimeout(400);
    assert.equal(await cursorX(), released, '松手后立即停止连走');

    // A touch device keeps its input type when rotated mid-battle.
    await page.setViewportSize({ width:844, height:390 });
    await openBattle(page,161);
    await page.locator('#act-skills').tap();
    const cancel = page.locator('.battle-skills-panel button').first();
    await cancel.tap();
    await page.locator('#act-skills').waitFor();
    assert(await page.locator('#btn-tactics').isVisible());
    await finger.detach();
  });
});

test('在窄屏点佐助只选中角色，第二次主动点休息才结束行动', async () => {
  await withRound4Page({width:320, height:568}, async (page, url) => {
    const device = await page.context().newCDPSession(page);
    await device.send('Emulation.setDeviceMetricsOverride', {
      mobile:true, width:320, height:568, screenWidth:320, screenHeight:568, deviceScaleFactor:2,
    });
    await page.goto(url + '/?debug=1');
    await page.waitForFunction(() => window.konohaDebug);
    await page.evaluate(() => window.konohaDebug.jump(1));
    await page.waitForFunction(() => {
      document.querySelector('#story-skip')?.click();
      return window.konohaDebug.inspect().battle?.mode === 'browse' && !document.querySelector('#battle-announcement');
    });
    const point = await page.evaluate(() => {
      const {camera, units} = window.konohaDebug.inspect().battle;
      const hero = units.find(unit => unit.id === 'p_2');
      const rect = document.querySelector('#game-canvas').getBoundingClientRect();
      return {
        x:rect.left + ((hero.x + .5) * camera.tileWidth - camera.x) * rect.width / camera.width,
        y:rect.top + ((hero.y + .5) * camera.tileHeight - camera.y) * rect.height / camera.height,
      };
    });
    await page.touchscreen.tap(point.x, point.y);
    await page.locator('#act-rest').waitFor();
    assert.equal(await page.evaluate(() => window.konohaDebug.inspect().battle.mode), 'menu');
    await page.locator('#act-rest').tap();
    await page.locator('#face-confirm').waitFor();
    await device.detach();
  });
});
