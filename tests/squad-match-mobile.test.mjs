import test from 'node:test';
import assert from 'node:assert/strict';
import { withRound4Page } from './browser-runtime.mjs';

const phone={width:390,height:844};
const inspect=p=>p.evaluate(()=>window.konohaDebug.inspect().battle);
const tap=(p,selector)=>p.locator(selector).tap();
const waitMode=(p,mode,round=0)=>p.waitForFunction(([mode,round])=>{
  const b=window.konohaDebug?.inspect().battle;
  return b?.mode===mode && b.phase==='player' && b.round>=round && !document.querySelector('#battle-announcement');
},[mode,round],{timeout:18000});

async function open(p,url,fromBriefing=false) {
  await p.addInitScript(()=>{Math.random=()=>.5;});
  await p.goto(url+'/?trial=47&debug=1'+(fromBriefing?'':'&mode=control'));
  await tap(p,'.speed-btn[data-speed="4"]');
  if(fromBriefing)await tap(p,'#briefing-root');
  await p.waitForFunction(()=>window.konohaDebug?.inspect().state);
}

async function cell(p,x,y) {
  const c=(await inspect(p)).camera;
  const box=await p.locator('#game-canvas').boundingBox();
  const fx=((x+.5)*c.tileWidth-c.x)/c.width,fy=((y+.5)*c.tileHeight-c.y)/c.height;
  assert(fx>0 && fx<1 && fy>0 && fy<1);
  await p.touchscreen.tap(box.x+fx*box.width,box.y+fy*box.height);
}

async function campaign(p) {
  return p.evaluate(()=>{
    const {party,flags,inventory,clearedStages}=window.konohaDebug.inspect().state;
    return {party,flags,inventory,clearedStages,saves:Object.fromEntries(Object.entries(localStorage))};
  });
}

test('从主界面附加内容进夺阵，切图、换位、重开和撤退不改主线，退出回菜单',async()=>{
  await withRound4Page(phone,async(p,url)=>{
    await p.goto(url+'/?debug=1');
    await tap(p,'#title-cover');
    await tap(p,'.speed-btn[data-speed="4"]');
    await p.waitForFunction(()=>window.konohaDebug?.inspect().state);
    assert.match(await p.locator('#title-control').textContent(),/附加内容\s*三对三 · 夺阵/);
    const before=await campaign(p);
    await tap(p,'#title-control');
    await tap(p,'[data-arena="roof"]');
    await tap(p,'[data-recruit="2"]');
    await tap(p,'[data-lane="2"]');
    await tap(p,'[data-recruit="12"]');
    await tap(p,'#squad-start');
    await waitMode(p,'browse');
    const b=await inspect(p);
    assert.equal(b.stageId,903);
    assert.deepEqual(b.units.slice(0,3).map(u=>u.actorId),[2,1,12]);
    assert(!b.units.some(u=>u.gear.length));
    await tap(p,'#btn-tactics');
    assert.equal(await p.locator('#tactics-suspend').count(),0);
    await tap(p,'#tactics-restart');
    await tap(p,'#tactics-confirm');
    await waitMode(p,'browse');
    assert.deepEqual((await inspect(p)).units,b.units);
    await tap(p,'#btn-tactics');
    await tap(p,'#tactics-retreat');
    await tap(p,'#tactics-confirm');
    await p.locator('#squad-setup').waitFor();
    assert.match(await p.locator('[data-lane="2"]').innerText(),/小李/);
    await tap(p,'#squad-back');
    await p.locator('#title-control').waitFor();
    assert.equal(await p.evaluate(()=>document.activeElement.id),'title-control');
    assert.equal(await p.locator('#briefing-root').count(),0);
    assert.deepEqual(await campaign(p),before);
  });
});

test('推演改落点不扣查，取消警戒保留移动，确定后只拦截一次，按实际位置结算',async()=>{
  await withRound4Page(phone,async(p,url)=>{
    await open(p,url);
    await tap(p,'#squad-start');
    await waitMode(p,'browse');
    const original=await inspect(p);
    await tap(p,'#field-plan');
    await cell(p,3,14);
    await tap(p,'#act-move');
    await cell(p,3,12);
    assert.equal((await inspect(p)).orders.step.y,12);
    await cell(p,3,11);
    const trial=await inspect(p);
    assert.equal(trial.orders.step.order,'西阵归我方');
    assert.deepEqual(trial.units,original.units);
    assert.deepEqual(trial.tactical.control,original.tactical.control);
    assert.match(await p.locator('#squad-score').innerText(),/试走/);
    await tap(p,'#plan-go');
    await waitMode(p,'menu');
    await tap(p,'#act-watch');
    await tap(p,'[data-watch-face="1"]');
    assert.equal((await inspect(p)).orders.watchFace,1);
    await tap(p,'#watch-cancel');
    const after=await inspect(p);
    assert.equal(after.units[0].y,11);
    assert.equal(after.units[0].chakra,original.units[0].chakra);
    await tap(p,'#act-watch');
    await tap(p,'[data-watch-face="0"]');
    await tap(p,'#watch-confirm');
    const scored=await inspect(p);
    assert.equal(scored.units[0].chakra,original.units[0].chakra-1);
    assert.equal(scored.orders.posts[0].side,'player');
    assert.deepEqual(scored.orders.guards,[original.units[0].id]);
    await tap(p,'#btn-end-turn');
    await waitMode(p,'browse',2);
    const next=await inspect(p);
    assert.equal(next.units[3].hp,original.units[3].hp-21);
    assert.equal(next.tactical.control.history.length,1);
    assert.equal(next.tactical.control.history[0].owners[0],null);
    assert.deepEqual(next.orders.guards,[]);
    await cell(p,3,11);
    assert(await p.locator('#act-watch').isDisabled());
    await p.keyboard.press('KeyV');
    assert(!(await inspect(p)).orders.planning);
  });
});

test('三轮空过由敌方夺阵获胜，战报可重开并清除比分与历史',async()=>{
  await withRound4Page(phone,async(p,url)=>{
    await open(p,url);
    const before=await campaign(p);
    await tap(p,'#squad-start');
    for(let r=1;r<=3;r++) {
      await waitMode(p,'browse',r);
      await tap(p,'#btn-end-turn');
    }
    await p.locator('#squad-results').waitFor({timeout:18000});
    const result=await p.locator('#squad-results').innerText();
    assert.match(result,/敌方获胜/);
    assert.match(result,/我 0 ∶ 8 敌/);
    assert.equal(await p.locator('#squad-results tbody tr').count(),3);
    await tap(p,'#squad-again');
    await waitMode(p,'browse');
    assert.deepEqual((await inspect(p)).tactical.control,{player:0,enemy:0,history:[]});
    assert.deepEqual(before,await campaign(p));
  });
});

test('第 36 关不出现夺阵入口和指令，V 无效，点一次即移动，保留撞岩预览与悔步',async()=>{
  await withRound4Page(phone,async(p,url)=>{
    await open(p,url,true);
    assert.equal(await p.locator('#bf-control,#title-control').count(),0);
    await tap(p,'#bf-start');
    await tap(p,'#story-skip');
    await waitMode(p,'browse');
    const before=await inspect(p);
    assert.equal(before.orders,undefined);
    assert.equal(await p.locator('#field-plan,#squad-score').count(),0);
    await p.keyboard.press('KeyV');
    await cell(p,5,9);
    assert.equal(await p.locator('#act-watch,#field-report').count(),0);
    await tap(p,'#act-move');
    const spot=(await inspect(p)).impactSpots.find(p=>p.x===5 && p.y===6);
    assert.equal(spot.id,'dragon_fire');
    assert(spot.extra>0);
    await cell(p,5,6);
    await waitMode(p,'menu');
    await tap(p,'[data-quick-skill="dragon_fire"]');
    await cell(p,5,4);
    const forecast=await inspect(p);
    assert(forecast.impact.total>spot.extra);
    assert.equal(forecast.impact.extra,spot.extra);
    await p.keyboard.press('KeyX');
    await waitMode(p,'menu');
    const back=await inspect(p);
    assert.deepEqual(back.units,before.units);
    assert.deepEqual(back.route,before.route);
  });
});

// The same opening with one square of difference either lures the enemy
// between allies, or leaves them on the central square of the west post.
async function walk(p,id,x,y) {
  const u=(await inspect(p)).units.find(v=>v.id===id);
  await cell(p,u.x,u.y);
  await tap(p,'#act-move');
  await cell(p,x,y);
  await waitMode(p,'menu');
}

async function waitInPlace(p) {
  await tap(p,'#act-end');
  await tap(p,'#face-confirm');
}

async function approach(p,url,y) {
  await open(p,url);
  await tap(p,'[data-lane="1"]');
  await tap(p,'[data-recruit="5"]');
  await tap(p,'#squad-start');
  await waitMode(p,'browse');
  for (const [round,dy] of [[1,14],[2,y]]) {
    await walk(p,'p_5',4,dy);
    await waitInPlace(p);
    await tap(p,'#btn-end-turn');
    await waitMode(p,'browse',round+1);
  }
}

test('诱敌后两人从相对方向夹击，预报增伤和实扣体力一致',async()=>{
  await withRound4Page(phone,async(p,url)=>{
    await approach(p,url,12);
    const enemy=(await inspect(p)).units[3];
    assert.deepEqual([enemy.x,enemy.y],[3,12]);
    await walk(p,'p_5',3,11);
    await waitInPlace(p);
    await walk(p,'p_1',3,13);
    await tap(p,'[data-quick-skill="naruto_rasengan"]');
    await cell(p,3,12);
    const before=await inspect(p);
    assert.equal(before.orders.pincer.id,'p_5');
    assert.equal(before.orders.pincer.damage,19);
    assert.match(await p.locator('#battle-unit-status').innerText(),/夹击 \+19/);
    const predicted=Number(await p.locator('#battle-unit-status b.txt-red').innerText());
    await cell(p,3,12);
    await waitMode(p,'facing');
    assert.equal(enemy.hp-(await inspect(p)).units[3].hp,predicted);
  });
});

test('击退夺回西阵，队友定身阻止回防，实战战报按最后站位结算',async()=>{
  await withRound4Page(phone,async(p,url)=>{
    await approach(p,url,13);
    const before=await inspect(p);
    assert.equal(before.orders.posts[0].side,'enemy');
    await walk(p,'p_1',3,11);
    await tap(p,'[data-quick-skill="naruto_rasengan"]');
    await cell(p,3,10);
    assert.match(await p.locator('.field-post-preview').innerText(),/西阵归我方/);
    assert.equal((await inspect(p)).orders.posts[0].side,'enemy');
    await cell(p,3,10);
    await waitMode(p,'facing');
    await tap(p,'#face-confirm');
    const after=await inspect(p);
    assert.equal(after.orders.posts[0].side,'player');
    assert.equal(after.units[3].y,8);
    assert.deepEqual(after.tactical.control,before.tactical.control);
    await walk(p,'p_5',4,10);
    await tap(p,'[data-quick-skill="shadow_possession"]');
    await cell(p,3,8);
    await cell(p,3,8);
    await waitMode(p,'facing');
    assert.equal((await inspect(p)).units[3].bound.skill,'shadow_possession');
    await tap(p,'#face-confirm');
    await tap(p,'#btn-end-turn');
    await p.locator('#squad-results').waitFor({timeout:18000});
    assert.equal(await p.locator('#squad-results tbody tr:last-child td').first().innerText(),'我');
    assert.match(await p.locator('#squad-results tfoot').innerText(),/1 ∶ 7/);
  });
});
