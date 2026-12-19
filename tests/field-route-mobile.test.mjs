import test from 'node:test';
import assert from 'node:assert/strict';
import { withRound4Page } from './browser-runtime.mjs';

const inspect=page=>page.evaluate(()=>window.konohaDebug.inspect().battle);
const waitMode=(page,mode)=>page.waitForFunction(m=>
  window.konohaDebug?.inspect().battle?.mode===m && !document.querySelector('#battle-announcement'), mode);
const point=({x,y})=>[x,y];

async function open(page,url,id,preview=false) {
  page.setDefaultTimeout(15000);
  await page.addInitScript(()=>{ Math.random=()=>.50; });
  await page.goto(url+'/?trial='+id+'&debug=1');
  await page.locator('.speed-btn[data-speed="4"]').tap();
  await page.locator('#briefing-root').tap();
  if (preview) {
    await page.locator('#bf-map').tap();
    const canvas=page.locator('#briefing-map-canvas');
    assert.deepEqual(await canvas.evaluate(c=>[c.width,c.height]),[480,320]);
    const box=await canvas.boundingBox();
    assert(box.width>page.viewportSize().width*.78);
    for(const [x,y,hint] of [[8,7,'木柱'],[10,9,'耐久 3/3'],[3,9,'查克拉阵']]) {
      await page.touchscreen.tap(box.x+(x+.5)*box.width/15,box.y+(y+.5)*box.height/20);
      assert((await page.locator('#briefing-map-info span').innerText()).includes(hint));
    }
    await page.locator('#mp-back').tap();
  }
  await page.locator('#bf-start').tap();
  await page.locator('#story-skip').tap();
  await waitMode(page,'browse');
  return inspect(page);
}

async function tapCell(page,{x,y}) {
  const c=(await inspect(page)).camera;
  const box=await page.locator('#game-canvas').boundingBox();
  const fx=((x+.5)*c.tileWidth-c.x)/c.width, fy=((y+.5)*c.tileHeight-c.y)/c.height;
  assert(fx>0 && fx<1 && fy>0 && fy<1,'格子应在镜头内');
  await page.touchscreen.tap(box.x+fx*box.width,box.y+fy*box.height);
}

async function move(page,to,marker) {
  const b=await inspect(page);
  if (b.mode==='browse') await tapCell(page,b.units[0]);
  await page.locator('#act-move').tap();
  const walk=await inspect(page);
  assert(walk.cells.some(p=>p.x===to.x && p.y===to.y));
  if (marker) {
    assert(walk.impactSpots.some(p=>p.x===to.x && p.y===to.y && p.id===marker));
    assert.deepEqual(walk.route,b.route);
    assert.deepEqual(walk.units,b.units);
  }
  await tapCell(page,to);
  await waitMode(page,'menu');
  const u=(await inspect(page)).units[0];
  assert.deepEqual(point(u),point(to));
  return u;
}

test('第 44 关连弹快捷键与手动连携扣费、伤害和击退相同，选敌时尚未结算',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    const tap=s=>page.locator(s).tap();
    const results=[];
    for (const quick of [true,false]) {
      await open(page,url,55);
      await move(page,{x:5,y:9});
      await tap('#act-end');
      await tap('#face-confirm');
      await page.waitForFunction(()=>window.konohaDebug.inspect().battle?.round===2);
      await waitMode(page,'browse');
      await move(page,{x:4,y:8});
      const before=await inspect(page);
      const foe=before.units.find(v=>v.id==='e_0');
      if (quick) await tap('[data-quick-skill="uzumaki_barrage"]');
      else {
        await tap('#act-skills');
        await tap('[data-use-skill="multi_clone"]');
        await tap('[data-chain-skill="combo"]');
      }
      await waitMode(page,'target');
      await tapCell(page,foe);
      const aim=await inspect(page);
      assert.deepEqual(aim.units,before.units);
      assert.deepEqual(aim.route,before.route);
      const predicted=Number(await page.locator('#battle-unit-status b.txt-red').innerText());
      await tapCell(page,foe);
      await waitMode(page,'facing');
      const after=await inspect(page),hit=after.units.find(v=>v.id===foe.id);
      assert.equal(foe.hp-hit.hp,predicted);
      assert.deepEqual(point(hit),[foe.x+1,foe.y]);
      assert.equal(before.units[0].chakra-after.units[0].chakra,5);
      assert.equal(after.orders,undefined);
      results.push([predicted,after.units,after.route]);
    }
    assert.deepEqual(results[0],results[1]);
  });
});

test('第 44 关坑道出洞后从侧面接上勾拳，无需耗尽对手体力',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    const tap=selector=>page.locator(selector).tap();
    const hint=page.locator('.exam-hint');
    await open(page,url,55);
    await hint.tap();
    const detail=await page.locator('.battle-hint').innerText();
    assert.equal(detail.split('从坑边绕后上勾拳').length,2);
    assert.match(detail,/分身.*回天/);
    await hint.tap();
    await move(page,{x:4,y:10});
    assert.match(await hint.innerText(),/潜入坑道/);
    await tap('#act-tunnel');
    assert.match(await hint.innerText(),/空格/);
    await tapCell(page,{x:5,y:9});
    await tap('#face-confirm');
    await page.waitForFunction(()=>window.konohaDebug.inspect().battle?.round===2);
    await waitMode(page,'browse');
    assert.match(await hint.innerText(),/出洞.*侧后/);
    await move(page,{x:4,y:8});
    assert.match(await hint.innerText(),/坑边破绽/);
    await tap('[data-quick-skill="combo"]');
    const foe=(await inspect(page)).units.find(u=>u.id==='e_0');
    await tapCell(page,foe);
    assert.match(await hint.innerText(),/上勾拳.*命中可决胜/);
    assert(Number(await page.locator('#battle-unit-status b.txt-red').innerText())<foe.hp);
    await tapCell(page,foe);
    await page.locator('#res-victory').waitFor();
  });
});

async function suspendAndResume(page,startLow=false) {
  const before=await inspect(page);
  await page.locator('#btn-tactics').tap();
  await page.locator('#tactics-suspend').tap();
  await page.locator('#title-cover').waitFor();
  // Seed a low-chakra fixture in this temporary browser's trial slot.
  if (startLow) await page.evaluate(()=>{
    const key='konoha_web_battle_suspend_trial47';
    const data=JSON.parse(localStorage.getItem(key));
    data.battle.units[0].chakra=0;
    localStorage.setItem(key,JSON.stringify(data));
  });
  await page.locator('#title-cover').tap();
  await page.locator('#title-resume-battle').tap();
  await page.waitForFunction(()=>window.konohaDebug?.inspect().battle?.units?.length>0 &&
    !document.querySelector('#battle-announcement'));
  const after=await inspect(page);
  assert.deepEqual(after.route,before.route);
  assert.equal(after.camera.width,before.camera.width);
  if (!startLow) assert.deepEqual(after.units,before.units);
  return after;
}

// Only the disposable trial slot is used. Seed a specific combat angle, then
// use the real menus, touch coordinates, damage resolver and save migration.
async function positionTrial(page,id,settings) {
  await page.locator('#btn-tactics').tap();
  await page.locator('#tactics-suspend').tap();
  await page.locator('#title-cover').waitFor();
  await page.evaluate(({id,settings})=>{
    const key='konoha_web_battle_suspend_trial'+id;
    const data=JSON.parse(localStorage.getItem(key));
    const b=data.battle;
    for (const [index,values] of Object.entries(settings.units)) Object.assign(b.units[index],values);
    if (settings.remaining) Object.assign(b.route.remaining,settings.remaining);
    b.cursor={x:b.units[0].x,y:b.units[0].y};
    localStorage.setItem(key,JSON.stringify(data));
  },{id,settings});
  await page.locator('#title-cover').tap();
  await page.locator('#title-resume-battle').tap();
  await waitMode(page,'browse');
  return inspect(page);
}

async function aim(page,id,enemy) {
  const quick=page.locator('[data-quick-skill="'+id+'"]');
  if (await quick.count()) await quick.tap();
  else {
    await page.locator('#act-skills').tap();
    await page.locator('[data-use-skill="'+id+'"]').tap();
    const single=page.locator('#chain-skip');
    if (await single.count()) await single.tap();
  }
  await waitMode(page,'target');
  await tapCell(page,enemy);
  const preview=await inspect(page);
  const damage=Number(await page.locator('#battle-unit-status b.txt-red').innerText());
  assert(damage>0);
  return {preview,damage};
}

test('第 36 关触屏实走三格，龙火烧断木柱，确认前不扣查、不改变地形',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    const b=await open(page,url,47,true);
    await page.locator('#field-help').tap();
    const guide=await page.locator('.field-guide').innerText();
    assert.match(guide,/查克拉阵/);
    assert.match(guide,/耐久/);
    assert.doesNotMatch(guide,/木栅|跳板/);
    await page.locator('.field-guide button').tap();
    await page.locator('#field-zoom').tap();
    assert.equal((await inspect(page)).camera.width,320);
    const u=await move(page,{x:5,y:6},'dragon_fire');
    assert(await page.locator('[data-quick-skill="dragon_fire"] .field-marker').isVisible());
    const enemy=b.units[1];
    const {preview,damage}=await aim(page,'dragon_fire',enemy);
    assert.deepEqual(preview.route,b.route);
    assert.equal(preview.units[0].chakra,u.chakra);
    assert.equal(preview.impact.kind,'burn');
    assert(preview.impact.broken && preview.impact.extra>preview.impact.collision);
    assert.match(await page.locator('.field-impact-preview').innerText(),/灼烧木柱.*断裂/);
    await tapCell(page,enemy);
    await page.locator('#face-confirm').waitFor();
    const done=await inspect(page);
    assert.equal(done.units[0].chakra,u.chakra-3);
    assert.equal(done.units[1].hp,enemy.hp-damage);
    assert.equal(done.route.obstacles.find(p=>p.x===4 && p.y===4).remaining,0);
    assert.equal(done.lastImpact.extra,preview.impact.extra);
  });
});

for (const remaining of [2,1]) test('第 56 关螺旋丸击退一格撞水塔，剩 '+remaining+' 耐久时预览与实伤相同',async()=>{
  await withRound4Page({width:360,height:780},async(page,url)=>{
    await open(page,url,67);
    const b=await positionTrial(page,67,{units:[{x:7,y:8},{x:6,y:8}],remaining:{'3,7':remaining}});
    const [hero,enemy]=b.units;
    await tapCell(page,hero);
    const {preview,damage}=await aim(page,'naruto_rasengan',enemy);
    assert.equal(preview.impact.distance,1);
    assert.deepEqual(point(preview.impact.contact),[4,8]);
    assert.deepEqual(point(preview.impact.to),[5,8]);
    assert.equal(preview.impact.broken,remaining===1);
    assert.equal(preview.impact.extra,preview.impact.collision+preview.impact.collapse);
    assert.deepEqual(preview.route,b.route);
    assert.equal(preview.units[0].chakra,hero.chakra);
    const hint=page.locator('.field-impact-preview');
    assert.match(await hint.innerText(),remaining===1?/击退←1格.*水塔.*爆裂/:/击退←1格.*水塔.*2→1/);
    assert(await hint.evaluate(el=>el.scrollWidth<=el.clientWidth && el.parentElement.scrollHeight<=el.parentElement.clientHeight+1));
    await tapCell(page,enemy);
    await page.locator('#face-confirm').waitFor();
    const done=await inspect(page);
    assert.deepEqual(point(done.units[1]),[5,8]);
    assert.equal(done.units[0].chakra,hero.chakra-3);
    assert.equal(done.units[1].hp,enemy.hp-damage);
    assert.equal(done.route.obstacles.find(o=>o.x===3 && o.y===7).remaining,remaining-1);
    assert.equal(done.route.obstacles.find(o=>o.x===8 && o.y===7).remaining,2);
  });
});

for (const guard of [false,true]) test(guard?'替身成功不撞击、不塌陷':'手机螺旋丸击退出坑，凹地保留到下一回合和读档后',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    await open(page,url,67);
    const b=await positionTrial(page,67,{units:[{x:6,y:11},{x:6,y:10,preparedDefense:guard?'substitute':null}]});
    const [hero,enemy]=b.units;
    await tapCell(page,hero);
    const {preview}=await aim(page,'naruto_rasengan',enemy);
    assert.equal(preview.impact.craterChance,12);
    assert.match(await page.locator('.field-impact-preview').innerText(),/击退↑2格.*原格塌陷 12%/);
    assert.deepEqual(preview.route.craters,[]);
    // A reproducible hit and a successful terrain roll in this browser only.
    await page.evaluate(()=>{Math.random=()=>.01;});
    await tapCell(page,enemy);
    await page.locator('#face-confirm').waitFor();
    await page.evaluate(()=>{Math.random=()=>.50;});
    const done=await inspect(page);
    if (guard) {
      assert.deepEqual(done.route,b.route);
      assert.equal(done.units[1].hp,enemy.hp);
      assert.equal(done.lastImpact,undefined);
      return;
    }
    assert.deepEqual(point(done.units[1]),[6,8]);
    assert.deepEqual(done.route.craters,[{x:6,y:10}]);
    assert.equal(done.lastImpact.crater,true);
    assert.equal(done.lastImpact.extra,0);
    assert.equal(done.units[1].hp,enemy.hp-done.lastImpact.total);
    await page.locator('#face-confirm').tap();
    await page.waitForFunction(()=>{
      const b=window.konohaDebug.inspect().battle;
      return b?.round===2 && b.phase==='player' && b.mode==='browse' && !document.querySelector('#battle-announcement');
    });
    const resumed=await suspendAndResume(page);
    assert.deepEqual(resumed.route.craters,[{x:6,y:10}]);
    await tapCell(page,{x:6,y:10});
    assert.match(await page.locator('#terrain-hud').innerText(),/塌陷凹地.*跳远/);
  });
});

test('第 66 关切换镜头后读档保留不同礁石的裂损和坍塌',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    await open(page,url,77);
    const b=await positionTrial(page,77,{units:[],remaining:{'1,7':1,'2,7':0}});
    assert.equal(b.route.obstacles.find(o=>o.x===1 && o.y===7).remaining,1);
    assert.equal(b.route.obstacles.find(o=>o.x===2 && o.y===7).remaining,0);
    await page.locator('#field-zoom').tap();
    await suspendAndResume(page);
    assert.equal(await page.locator('#field-zoom').getAttribute('aria-pressed'),'true');
  });
});

test('手机移动回查可撤销，吸收后不能悔步或重复取用，冷却可读档',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    await open(page,url,47);
    const b=await suspendAndResume(page,true);
    assert.equal(b.units[0].chakra,0);
    const tile=b.route.seals[0];
    assert.equal((await move(page,tile)).chakra,1);
    await page.keyboard.press('x');
    const undo=await inspect(page);
    assert.deepEqual(point(undo.units[0]),point(b.units[0]));
    assert.equal(undo.units[0].chakra,0);
    assert.equal((await move(page,tile)).chakra,1);
    const seal=page.locator('[data-field-use="seal"]');
    await seal.tap();
    await waitMode(page,'menu');
    assert.equal(await seal.count(),0);
    const used=await inspect(page);
    assert.equal(used.units[0].chakra,3);
    assert.equal(used.route.seals[0].ready,used.round+3);
    await page.keyboard.press('x');
    await waitMode(page,'browse');
    const resumed=await suspendAndResume(page);
    assert.deepEqual(point(resumed.units[0]),point(tile));
    await tapCell(page,tile);
    assert(await page.locator('#act-move').isDisabled());
    assert.equal(await seal.count(),0);
  });
});

test('第 62 关触屏预览拟影术显示定身回合数，确认后目标受控',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    await open(page,url,73);
    const b=await positionTrial(page,73,{units:[{x:5,y:7}]});
    await tapCell(page,b.units[0]);
    await page.locator('[data-quick-skill="shadow_possession"]').tap();
    const target=b.units.find(u=>u.id==='e_0');
    await tapCell(page,target);
    assert.match(await page.locator('#battle-unit-status').innerText(),/定身\s*2 回合/);
    await tapCell(page,target);
    await page.locator('#face-confirm').waitFor();
    assert.equal((await inspect(page)).units.find(u=>u.id===target.id).bound?.turns,2);
  });
});

test('第 60 关接上蛛丝后可从定身菜单直接选循丝反击',async()=>{
  await withRound4Page({width:390,height:844},async(page,url)=>{
    await open(page,url,71);
    for (const x of [5,7]) {
      const round=(await inspect(page)).round;
      await move(page,{x,y:13});
      if (round===1) await page.locator('#act-end').tap();
      else {
        const [hero,enemy]=(await inspect(page)).units;
        await page.locator('#act-skills').tap();
        await page.locator('[data-use-tool="'+hero.gear.indexOf('shuriken')+'"]').tap();
        await tapCell(page,enemy);
        await tapCell(page,enemy);
      }
      await page.locator('[data-face="0"]').tap();
      await page.waitForFunction(last=>{
        const b=window.konohaDebug.inspect().battle;
        return b?.round>last && b.mode==='browse' && b.phase==='player' && !document.querySelector('#battle-announcement');
      },round);
    }
    const b=await inspect(page),[hero,enemy]=b.units;
    assert.equal(b.tactical.web?.target,hero.id);
    await tapCell(page,hero);
    await page.locator('[data-quick-skill="thread_gentle_fist"]').tap();
    const chosen=await inspect(page);
    assert.deepEqual(chosen.cells.map(point),[point(enemy)]);
    await tapCell(page,enemy);
    assert(Number(await page.locator('#battle-unit-status b.txt-red').innerText())>0);
    assert.equal((await inspect(page)).units[0].chakra,hero.chakra);
    await tapCell(page,enemy);
    await page.waitForFunction(hp=>window.konohaDebug.inspect().battle.units[1].hp<hp,enemy.hp);
  });
});
