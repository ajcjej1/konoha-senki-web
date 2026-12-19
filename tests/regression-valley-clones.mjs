import assert from 'node:assert/strict';
import {join} from 'node:path';

export async function checkValleyClones(page,url,folder) {
  const errors=[],files={};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
  const key='konoha_web_battle_suspend_trial77';
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed','getSpeed: () => 220')});
  });
  await page.goto(url+'/?trial=77&debug=1');
  const click=async selector=>{await page.locator(selector).waitFor({state:'attached'});await page.locator(selector).evaluate(e=>e.click());};
  const inspect=()=>page.evaluate(()=>window.konohaDebug.inspect().battle);
  const hero=b=>b.units.find(u=>u.id==='p_1');
  const clone=b=>b.units.find(u=>u.isClone && u.ownerId==='p_1' && u.hp>0);
  const browse=round=>page.waitForFunction(r=>{
    document.querySelector('.round-story #story-skip')?.click();
    const b=window.konohaDebug.inspect().battle;
    return b?.phase==='player'&&b.mode==='browse'&&b.round>=r&&!document.querySelector('#battle-announcement');
  },round,{timeout:20000});
  const cell=p=>page.evaluate(p=>{
    const b=window.konohaDebug.inspect().battle,cv=document.querySelector('#game-canvas'),r=cv.getBoundingClientRect(),c=b.camera;
    cv.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+((p.x+.5)*c.tileWidth-c.x)*r.width/c.width,
      clientY:r.y+((p.y+.5)*c.tileHeight-c.y)*r.height/c.height}));
  },p);
  const suspend=async()=>{await click('#btn-tactics');await click('#tactics-suspend');return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);};
  const restore=async()=>{await click('#title-cover');await click('#title-resume-battle');await browse(1);};
  const cast=async id=>{await cell(hero(await inspect()));await click('#act-skills');await click('[data-use-skill="'+id+'"]');};
  const finish=()=>click('#face-confirm');
  async function newClone(){
    await cast('shadow_clone');
    const b=await inspect(),p=hero(b);
    const dst=[...b.cells].filter(c=>!b.units.some(u=>u.hp>0&&u.x===c.x&&u.y===c.y)).sort((a,b)=>Math.abs(a.y-p.y)-Math.abs(b.y-p.y))[0];
    assert(dst,'需要有可放置影分身的空格');
    await cell(dst);await click('[data-clone-choice="no"]');await finish();
  }
  async function snapshot(label){
    if(!folder)return;
    const b=await inspect(),p=hero(b),c=clone(b),cam=b.camera;
    const r=await page.locator('#game-canvas').boundingBox();
    const w=Math.round(r.width*.53),h=Math.round(r.height*.48);
    const mx=((p.x+c.x+1)/2*cam.tileWidth-cam.x)*r.width/cam.width;
    const my=((p.y+c.y+1)/2*cam.tileHeight-cam.y)*r.height/cam.height;
    files[label]='clone-'+label+'.png';
    await page.screenshot({path:join(folder,files[label]),clip:{x:Math.round(r.x+Math.max(0,Math.min(r.width-w,mx-w/2))),
      y:Math.round(r.y+Math.max(0,Math.min(r.height-h,my-h*.59))),width:w,height:h}});
  }
  const readForm=u=>({id:u.id,owner:u.ownerId,form:u.battleForm,skills:u.skills,hp:u.hp,chakra:u.chakra,x:u.x,y:u.y});
  const verify=u=>{assert.equal(u.battleForm,'one-tail');assert(u.skills.includes('fox_arm')&&u.skills.includes('vermilion_rasengan'));};
  await click('#briefing-root');await click('#bf-start');await click('#story-skip');await browse(1);
  const initial=await inspect();
  assert(!hero(initial).battleForm);assert(!hero(initial).skills.includes('fox_arm'));
  // A trial-only checkpoint fixes the threshold without exposing a health editor to the player.
  const prepared=await suspend();
  const player=hero(prepared.battle),sasuke=prepared.battle.units.find(u=>u.id==='e_0');
  player.hp=Math.floor(player.maxHp*.62);sasuke.x=2;sasuke.y=4;
  assert.equal(prepared.battle.tactical.awakeningVersion,1);
  const write=()=>page.evaluate(({key,slot})=>localStorage.setItem(key,JSON.stringify(slot)),{key,slot:prepared});
  await write();await restore();
  await newClone();await browse(2);
  const old=clone(await inspect());assert(old && !old.battleForm);await snapshot('before');
  await cast('valley_one_tail_awaken');await finish();await browse(2);
  const after=await inspect(),copy=clone(after);verify(hero(after));verify(copy);
  assert.equal(copy.id,old.id);assert.equal(copy.hp,old.hp);
  assert.deepEqual([copy.x,copy.y],[old.x,old.y]);assert(!copy.skills.includes('valley_one_tail_awaken'));
  await snapshot('old');
  const saved=await suspend();await restore();
  const resumed=await inspect();assert.deepEqual(readForm(clone(resumed)),readForm(copy));assert.deepEqual(readForm(hero(resumed)),readForm(hero(after)));
  assert.equal(saved.battle.tactical.awakeningVersion,1);await snapshot('resume');
  await suspend();await write();await restore();
  await cast('valley_one_tail_awaken');await finish();await browse(2);
  await newClone();
  await page.waitForFunction(()=>window.konohaDebug.inspect().battle?.units.some(u=>u.isClone && u.hp>0));
  const born=clone(await inspect());verify(born);assert(!born.skills.includes('valley_one_tail_awaken'));
  await browse(3);await snapshot('fresh');assert.deepEqual(errors,[]);
  return {key:'clones',name:'鸣人 · 影分身的觉醒与中断恢复',files};
}
