import assert from 'node:assert/strict';
import {mkdir,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

import {STORY_COMICS} from '../src/data/storyComics.js';

// Stable campaign IDs keep both appearances of 月读 independently testable.
const expected = {
  'shino-zaku-arms':[48],'sakura-ino-hair':[49],'kiba-naruto-fang':[51],'shikamaru-temari-hole':[56],
  'shukaku-gamabunta':[62],'sakura-forest-resolve':[29],'lee-drunken-kimimaro':[74],
  'sasuke-leaving-village':[68],'haku-blocks-raikiri':[107],'zabuza-snow-farewell':[107],
  'blood-oath':[52],'lee-weights':[53],'lee-standing':[53],'naruto-uppercut':[55],'chidori-sand':[57],
  'naruto-gaara-headbutt':[62],'first-rasengan':[65],'rooftop-tanks':[67],'choji-farewell':[70],'neji-sky':[71],
  'sand-kankuro':[72],'sand-temari':[73],'sand-gaara':[75],'valley-scratch':[77],
  'hiruzen-four-flames':[161],'hiruzen-enma':[161],'hiruzen-reaper-seal':[161],
  'kakashi-itachi-waterway':[162],'itachi-tsukuyomi':[63,162],'shino-kankuro-bugs':[59],
  'sannin-deadlock':[66],'kiba-two-headed-wolf':[72],
};

export async function checkStoryComics(page,url,folder) {
  const disk=new Set((await readdir(new URL('../assets/art/story-cg/',import.meta.url))).filter(name=>name.endsWith('.png')));
  assert.equal(disk.size,32);
  assert.deepEqual(Object.keys(STORY_COMICS).sort(),Object.keys(expected).sort());
  for(const [key,src] of Object.entries(STORY_COMICS)) {
    assert.equal(src,'./assets/art/story-cg/'+key+'.png');
    assert(disk.has(key+'.png'),'已注册分镜缺少源图 '+key);
  }
  const errors=[],shots=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  if(folder)await mkdir(folder,{recursive:true});
  await page.goto(url+'/?trial=75&debug=1');
  const cases=await page.evaluate(async()=>{
    const {STAGES,storyStageNumber}=await import('/src/data/stages.js');
    const {customStories,customRoundEvents}=await import('/src/data/customPlay.js');
    const {renderStoryScreen}=await import('/src/screens/storyScreen.js');
    const stories=[];
    const groups={};
    for(const [id,stage] of Object.entries(STAGES)) {
      const sequences=[['战前',customStories[id]?.before ?? stage.preBattleStory],['战后',customStories[id]?.after ?? stage.postBattleStory],
        ...(customRoundEvents[id]??[]).map(e=>['战中 · 第'+e.round+'回合',e.lines]),
        ...(stage.exam?.steps??[]).map(s=>['战中 · '+s.action,s.reveal]),
        ...Object.entries(stage.tactical?.events??{}).map(([key,lines])=>['战中 · '+key,lines]),
        ...(stage.tactical?.phases??[]).map(p=>['战中 · 阶段',p.story]),['战中 · 终局',stage.tactical?.finale?.story]];
      for(const [phase,lines] of sequences)for(const [i,line] of (lines??[]).entries()){
        if(!line.bg?.includes('/story-cg/'))continue;
        const key=line.bg.split('/').at(-1).replace('.png','');
        const entryId=id+'-'+key+'-'+stories.length;
        const item={key,entryId,id:Number(id),chapter:storyStageNumber(Number(id)),phase,speaker:line.speaker,text:line.text,i,src:line.bg};
        stories.push(item);groups[entryId]={lines,stage,item};
      }
    }
    const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
    window.comicDraws=new Map();
    proto.drawImage=function(image,...args){
      if(image.currentSrc?.includes('/story-cg/')){
        const key=new URL(image.currentSrc).pathname.split('/').at(-1).replace('.png','');
        window.comicDraws.set(key,{args,source:[image.naturalWidth,image.naturalHeight],canvas:this.canvas});
      }
      return draw.call(this,image,...args);
    };
    window.renderComicLine=entryId=>{
      window.stopComic?.();
      const {lines,stage,item}=groups[entryId],key=item.key,embedded=item.phase.startsWith('战中');
      const modal=document.querySelector('#modal-layer');
      modal.replaceChildren();modal.hidden=!embedded;
      let ui=document.querySelector('#ui-layer'),canvas=document.querySelector('#game-canvas');
      ui.replaceChildren();
      if(embedded){
        const frame=document.createElement('div');
        frame.className='round-story';
        const art=document.createElement('canvas');
        art.width=canvas.width;art.height=canvas.height;
        ui=document.createElement('div');frame.append(art,ui);modal.append(frame);canvas=art;
      }
      window.comicDraws.delete(key);
      window.stopComic=renderStoryScreen({uiLayer:ui,canvas,lines,fallbackBg:stage.mapImage,bgm:null,embedded,
        gameState:{flags:{}},getSpeed:()=>4,setSpeed:()=>{},onFinish:()=>{}});
      for(let i=0;i<item.i;i++){ui.querySelector('#story-box').click();ui.querySelector('#story-box').click();}
      ui.querySelector('#story-box').click();
    };
    return stories;
  });
  const chapters={};
  for(const c of cases)(chapters[c.key]??=[]).push(c.id);
  for(const ids of Object.values(chapters))ids.sort((a,b)=>a-b);
  for(const [key,ids] of Object.entries(expected))assert.deepEqual(chapters[key],ids,key+' 剧情触发位置');
  assert.deepEqual(Object.keys(chapters).sort(),Object.keys(STORY_COMICS).sort(),'每张已注册分镜都应有剧情入口');
  // Check the normal campaign entry as well as each canonical battle, pre- and post-battle queue.
  await page.locator('#briefing-root').click();
  await page.locator('#bf-start').click();
  await page.waitForFunction(()=>window.comicDraws.has('sand-gaara'));
  await page.locator('#story-box').click();
  assert.match(await page.locator('#story-text').innerText(),/砂停在我面前/);
  for(const [layout,width,height] of [['宽屏',1024,800],['窄屏',390,744]]){
    await page.setViewportSize({width,height});
    for(const c of cases){
      await page.evaluate(id=>window.renderComicLine(id),c.entryId);
      await page.waitForFunction(id=>window.comicDraws.has(id),c.key);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      });
      const view=await page.evaluate(key=>{
        const {args,source,canvas}=window.comicDraws.get(key);
        const r=canvas.getBoundingClientRect(),ui=(canvas.closest('.round-story')??document);
        const box=ui.querySelector('#story-box').getBoundingClientRect(),control=ui.querySelector('.story-controls').getBoundingClientRect();
        return {args,source,canvas:[canvas.width,canvas.height],text:ui.querySelector('#story-text').textContent,
          cssPixelRatio:(r.width/canvas.width)/(r.height/canvas.height),pixelHeight:r.height/canvas.height,
          safeTop:0,safeBottom:Math.min(box.top,control.top)-r.top};
      },c.key);
      const [x,y,w,h]=view.args,[sw,sh]=view.source;
      assert.equal(view.args.length,4,c.key+' 须完整绘出源图');
      assert(Math.abs(w/h*view.cssPixelRatio-sw/sh)<.001,c.key+' 图像在屏幕上被拉伸');
      assert(w>0&&h>0&&x>=-.01&&x+w<=view.canvas[0]+.01&&y>=view.safeTop-.01&&(y+h)*view.pixelHeight<=view.safeBottom+.01,
        c.key+' 画面超出舞台或被控件遮挡 '+JSON.stringify(view));
      assert.equal(view.text,c.text);
      const file=layout+'-'+c.entryId+'.png';
      if(folder)await page.locator('#stage-viewport').screenshot({path:join(folder,file),animations:'disabled'});
      shots.push({...c,layout,file,source:view.source,draw:view.args});
    }
  }
  assert.deepEqual(errors,[]);
  if(folder){
    const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
    const cards=cases.map(c=>'<section><h2>第 '+c.chapter+' 关 · '+c.phase+'</h2><p>'+escape((c.speaker?c.speaker+'　':'')+c.text)+'</p><div>'+
      shots.filter(s=>s.entryId===c.entryId).map(s=>'<figure><a href="'+s.file+'"><img loading="lazy" src="'+s.file+'" alt="'+s.layout+'游戏实拍"></a><figcaption>'+s.layout+'</figcaption></figure>').join('')+'</div></section>').join('');
    await writeFile(join(folder,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>木叶战记 · 剧情分镜</title><style>body{font:16px system-ui;background:#f1f1df;color:#223422;max-width:1050px;margin:auto;padding:20px}section{margin:2em 0}h2{font-size:18px}section div{display:flex;align-items:flex-end;gap:8px}figure{margin:0;max-width:57%}figure+figure{max-width:39%}img{width:100%;image-rendering:pixelated}</style><h1>剧情漫画分镜</h1>'+cards+'</html>');
    await writeFile(join(folder,'frames.json'),JSON.stringify(shots,null,2)+'\n');
  }
  return cases.length+' 场分镜，'+shots.length+' 次宽窄屏实际画面，画幅、对白和界面边界通过';
}
