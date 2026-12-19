import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function checkSandRescue(page,url,outDir,{attackProof=false}={}) {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
  if(outDir)await mkdir(outDir,{recursive:true});
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed','getSpeed: () => 80')});
  });
  const shot=async name=>{if(outDir)await page.screenshot({path:join(outDir,name+'.png')});};
  const board=()=>page.evaluate(()=>window.konohaDebug.inspect().battle);
  const unit=async id=>(await board()).units.find(u=>u.id===id);
  const click=id=>page.locator(id).click({timeout:5000});
  const waitMode=mode=>page.waitForFunction(m=>window.konohaDebug.inspect().battle?.mode===m,mode,{timeout:8000});
  const cell=async(p,offset=0)=>{
    const pos=await page.evaluate(({p,offset})=>{
      const c=window.konohaDebug.inspect().battle.camera,rect=document.querySelector('#game-canvas').getBoundingClientRect();
      return {x:rect.left+((p.x+.5)*c.tileWidth-c.x)*rect.width/c.width,
        y:rect.top+((p.y+.5)*c.tileHeight-c.y+offset)*rect.height/c.height};
    },{p,offset});
    await page.mouse.click(pos.x,pos.y);
  };
  const back=()=>page.keyboard.press('Escape');
  const face=async()=>{await waitMode('facing');await click('#face-confirm');};
  const endRound=async expected=>{
    if((await board()).round<expected && await page.locator('#btn-end-turn').isVisible())await click('#btn-end-turn');
    await page.waitForFunction(n=>{document.querySelector('.round-story #story-skip')?.click();const b=window.konohaDebug.inspect().battle;return b?.round===n && b.phase==='player' && b.mode==='browse' && !document.querySelector('#battle-announcement');},expected,{timeout:15000});
  };
  const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const move=async choose=>{
    await click('#act-move');
    const dest=choose((await board()).cells);
    assert(dest,'地图提供合法落点');await cell(dest);await waitMode('menu');
    return dest;
  };
  const finish=async()=>{await click('#act-end');await face();};
  await page.goto(url+'/?trial=61&debug=1');
  await click('#briefing-root');await click('#bf-start');await click('#story-skip');
  await page.waitForFunction(()=>window.konohaDebug.inspect().battle?.mode==='browse' && !document.querySelector('#battle-announcement'));
  const captive=await unit('p_3');
  assert(captive.fixed);
  const frames=await page.evaluate(async()=>{
    const {mapSpriteFrame}=await import('/src/screens/battleScreen.js');
    const {drawSandBinding}=await import('/src/screens/sandRescue.js');
    const {ACTORS}=await import('/src/data/actors.js');
    const im=new Image();im.src=ACTORS[3].sprite;await im.decode();
    const sheet=document.createElement('canvas');sheet.width=im.naturalWidth;sheet.height=im.naturalHeight;
    const source=sheet.getContext('2d');source.drawImage(im,0,0);
    const audit=document.createElement('canvas');audit.width=32*3;audit.height=64*4;
    const ctx=audit.getContext('2d'),cols=new Set(),rows=[];
    for(const facing of [2,0,1,3])for(let step=0;step<3;step++){
      const frame=mapSpriteFrame({facing},ACTORS[3],im,null,step);
      const {sx,w,h,flip}=frame;cols.add(sx);
      const pixels=source.getImageData(sx,0,w,h).data;
      let x0=w,y0=h,x1=0,y1=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>32){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
      rows.push([facing,step,x0,y0,x1,y1,flip]);
      const x=step*32,y=[2,0,1,3].indexOf(facing)*64;
      ctx.fillStyle='#c6cda0';ctx.fillRect(x,y,32,64);drawSandBinding(ctx,x,y,2,0,true);
      ctx.save();ctx.translate(x+(flip?w:0),y);if(flip)ctx.scale(-1,1);
      ctx.drawImage(im,sx,0,w,h,0,0,w,h);ctx.restore();drawSandBinding(ctx,x,y,2,0);
    }
    return {width:im.naturalWidth,height:im.naturalHeight,columns:cols.size,rows,png:audit.toDataURL()};
  });
  assert.deepEqual([frames.width,frames.height,frames.columns],[288,64,9]);
  assert(frames.rows.every(([f,step,x0,y0,x1,y1,flip])=>x0>0 && y0>0 && x1<31 && y1<63 && flip===(f===3)));
  if(outDir)await writeFile(join(outDir,'06-小樱四向九帧裁切.png'),Buffer.from(frames.png.split(',')[1],'base64'));
  await cell(captive,-23);
  const hint=page.locator('#sand-rescue-hint');
  assert.equal(await hint.innerText({timeout:4500}),'小樱被砂缚定身（剩余 2/2 处结点），请操作鸣人贴近小樱使用【斩开砂缚】解救。');
  assert(await hint.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1));
  await shot('01-砂缚与解救提示');
  const sasuke=await unit('p_2');await cell(sasuke);
  await move(cells=>cells.find(p=>dist(p,sasuke)===1));assert.equal((await unit('p_2')).moved,true);
  await click('#act-skills');assert(await page.locator('[data-use-skill="combo"]').isEnabled());
  await back();await back();await waitMode('browse');
  await cell(await unit('p_1'));await move(cells=>cells.find(p=>dist(p,captive)===1));
  assert(await page.locator('#act-cut-sand').evaluate(e=>e.classList.contains('active')));
  await shot('02-鸣人贴近斩开砂缚');await click('#act-cut-sand');await face();await waitMode('browse');
  assert.equal((await board()).tactical.knotsCut,1);
  await cell(captive);assert((await hint.innerText()).includes('剩余 1/2'));
  await shot('03-一处结点仍被定身');
  await endRound(2);await cell(await unit('p_1'));await click('#act-cut-sand');await face();await waitMode('browse');
  assert.equal((await board()).tactical.knotsCut,2);
  assert.equal((await unit('p_3')).fixed,false);await cell(await unit('p_3'));
  assert(await page.locator('#act-move').isEnabled());await click('#act-skills');
  assert(await page.locator('[data-use-skill="combo"]').isEnabled());
  assert(await page.locator('[data-use-skill="heal"]').isEnabled());
  await shot('04-解救后小樱可治疗与攻击');await back();
  if(attackProof){
    const foe=await unit('e_0');
    await move(cells=>cells.find(p=>dist(p,foe)===1));
    await click('#act-skills');await click('[data-use-skill="combo"]');
    if(await page.locator('#chain-skip').isVisible())await click('#chain-skip');
    await page.evaluate(()=>{Math.random=()=>.5;}); // Exercise a hit rather than evasion in this attack-only replay.
    await cell(foe);await cell(foe);await face();
    assert((await unit('e_0')).hp<foe.hp,'小樱普攻击中我爱罗');
    assert.deepEqual(errors,[]);return {attack:true,errors};
  }
  const s0=await unit('p_3');
  await move(cells=>cells.find(p=>p.y===12 && p.x===s0.x)??cells.filter(p=>p.y<=12).sort((a,b)=>b.y-a.y)[0]);
  await click('#act-skills');await click('[data-use-skill="heal"]');
  const me=await unit('p_3');await cell(me);await face();await waitMode('browse');
  assert((await unit('p_3')).chakra<s0.chakra,'小樱从真实菜单施放治疗并支付查克拉');
  await cell(await unit('p_2'));await finish();await endRound(3);
  await cell(await unit('p_3'));const exit=await move(cells=>cells.find(p=>p.y>=13));await click('#act-end');
  if(await page.locator('#face-confirm').isVisible())await click('#face-confirm');
  await page.locator('#res-victory').waitFor({timeout:12000});await shot('05-南侧撤离胜利');
  assert.deepEqual(errors,[]);
  return {round:3,exit,errors};
}
