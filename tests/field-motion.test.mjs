import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {withRound4Page} from './browser-runtime.mjs';

// Five copies on an actual battle canvas: four fresh facings plus one spent unit.
// The comparison rectangle excludes cursor/UI. The spent actor is our negative control.
test('新增模型的四面地图待机、行动结束定格及战斗舞台呼吸',async()=>{
  await withRound4Page({width:1024,height:768},async(page,url)=>{
    await page.route('**/field-motion-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><body></body>'}));
    await page.goto(url+'/field-motion-fixture');
    const rows=await page.evaluate(async()=>{
      const {ACTORS}=await import('/src/data/actors.js');
      const {MODEL_SHEETS,FIELD_BREATH_SHEET,fieldModelFrame,drawFieldPose}=await import('/src/data/directionalModels.js');
      const {stageFrame}=await import('/src/screens/stageSprite.js');
      const {toStageUnit}=await import('/src/screens/battleStage.js');
      const {loadBattleImage}=await import('/src/screens/battleAssets.js');
      const {renderBattleScreen}=await import('/src/screens/battleScreen.js');
      const {createBattleUnits}=await import('/src/screens/battleDeployment.js');
      const formActors={'one-tail':1,'curse-two':2,'half-gaara':14,shukaku:14,fox:1,'double-wolf':8,'four-legs':8};
      const formNames={'one-tail':'鸣人 · 一尾外衣','curse-two':'佐助 · 咒印二','half-gaara':'我爱罗 · 半守鹤',shukaku:'守鹤',fox:'九尾','double-wolf':'牙与赤丸 · 双头狼','four-legs':'牙 · 四脚之术'};
      document.body.innerHTML='<canvas id="game-canvas" width="640" height="320"></canvas><div id="ui-layer"></div><div id="modal-layer" hidden></div>';
      const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
      const drawn=new Set(),draw=ctx.drawImage;
      ctx.drawImage=function(image,...args){
        if(image.src) drawn.add(new URL(image.src,location.href).pathname);
        return draw.call(this,image,...args);
      };
      const tick=()=>new Promise(requestAnimationFrame);
      const seen=new Set(),report=[];
      const sources=Object.entries(MODEL_SHEETS);
      const clock=performance.now.bind(performance);
      let instant=0;Object.defineProperty(performance,'now',{configurable:true,value:()=>instant});
      try{
        for(const [alias,src] of sources){
          if(seen.has(src))continue;
          seen.add(src);
          const key=new URL(src,location.href).pathname.split('/').pop().replace('.png','');
          const actorId=Number(alias)||formActors[alias]||Number(alias.split('-')[1]);
          const form=Number(alias)?null:alias;
          const field=loadBattleImage(src);await field.decode();
          const stage={id:1,free:true,mapId:1,mapImage:'./assets/art/map-1.webp',
            playerUnits:[2,6,10,14,18].map((x,slot)=>({actorId,slot,x,y:9,level:20,skills:['combo']})),
            enemies:[{actorId:1,x:1,y:18,level:20,skills:['combo']}]};
          const gameState={party:[],flags:{}},units=createBattleUnits(stage,gameState);
          units.slice(0,5).forEach((u,i)=>Object.assign(u,{facing:i%4,ended:i===4,battleForm:form}));
          const resume={units,mode:'browse',cursor:{x:1,y:17},storyEnemyStatsVersion:2};
          instant=0;
          const stop=renderBattleScreen({uiLayer:document.querySelector('#ui-layer'),canvas,gameState,stage,
            mapData:{width:20,height:20,terrainRows:Array.from({length:20},()=>Array(20).fill(0))},
            resume,getSpeed:()=>1,setSpeed(){},onVictory(){},onDefeat(){},onRestart(){},onRetreat(){}});
          try{
            const arena=loadBattleImage(stage.mapImage);await arena.decode();
            // Trigger the shared side-inhale atlas load before the first time sample.
            fieldModelFrame(field,1,1,false,true);
            await loadBattleImage(FIELD_BREATH_SHEET).decode();
            const capture=async(t)=>{
              instant=t;drawn.clear();await tick();await tick();
              if(!drawn.has(new URL(src,location.href).pathname))throw Error(key+' 棋盘没有绘制其真实模型 '+[...drawn]);
              const region=document.createElement('canvas');region.width=640;region.height=82;
              region.getContext('2d').drawImage(canvas,0,82,640,82,0,0,640,82);
              return {image:region.toDataURL(),pixels:ctx.getImageData(0,82,640,82).data};
            };
            const a=await capture(40),b=await capture(470);
            const proof=document.createElement('canvas');proof.width=160;proof.height=82;
            const proofCtx=proof.getContext('2d',{willReadFrequently:true});
            const gait=[];
            for(let facing=0;facing<4;facing++){
              const frames=[0,1,2].map(step=>{
                proofCtx.clearRect(0,0,160,82);
                drawFieldPose(proofCtx,fieldModelFrame(field,facing,step),80,80);
                return new Uint32Array(proofCtx.getImageData(0,0,160,82).data.buffer);
              });
              gait.push(Math.min(...frames.map((pixels,j)=>pixels.reduce((n,p,k)=>n+Number(p!==frames[(j+1)%3][k]),0))));
            }
            const diffs=[2,6,10,14,18].map(x=>{
              const center=x*32+16;let diff=0;
              for(let y=0;y<82;y++)for(let x=center-52;x<center+52;x++){
                const i=(y*640+x)*4;
                if([0,1,2].some(k=>a.pixels[i+k]!==b.pixels[i+k]))diff++;
              }return diff;
            });
            const view=toStageUnit(units[0],loadBattleImage,form);
            const idle=stageFrame(view,{action:'idle',breathStep:0}),inhale=stageFrame(view,{action:'idle',breathStep:1});
            if(!idle||!inhale||(!view.combat && idle.image===inhale.image))throw Error(key+' 舞台待机没有切帧');
            const strike=stageFrame(view,{action:'strike1'}),ready=stageFrame(view,{action:'windup'});
            if(!ready||!strike||strike.image===idle.image && strike.sx===idle.sx)throw Error(key+' 近景出手未换帧');
            const name=form?(formNames[form]??ACTORS[actorId].name+' · 咒印二'):ACTORS[actorId].name;
            report.push({key,name,diffs,gait,a:a.image,b:b.image});
          }finally{stop();}
        }
      }finally{Object.defineProperty(performance,'now',{configurable:true,value:clock});}
      return report;
    });
    const folder=process.env.KONOHA_FIELD_PROOF;
    if(folder){
      await mkdir(folder,{recursive:true});
      const clips=[];
      for(let i=0;i<rows.length;i+=5){
        await page.setContent('<link rel="icon" href="data:,"><style>*{box-sizing:border-box}body{margin:18px;background:#162128;color:#eee;font:16px sans-serif}h2{font-size:19px}figure{margin:10px 0}img{display:block;width:640px;image-rendering:pixelated}figcaption{padding:4px}</style><h2>四向待机对照　北 · 东 · 南 · 西 · 已行动</h2>'+rows.slice(i,i+5).map(r=>'<figure><figcaption>'+r.name+'　40 ms / 470 ms</figcaption><img src="'+r.a+'"><img src="'+r.b+'"></figure>').join(''));
        const sheet='待机-'+String(1+i/5).padStart(2,'0')+'.png';
        const bounds=await page.evaluate(async()=>{
          await Promise.all([...document.images].map(img=>img.decode()));
          const body=document.body.getBoundingClientRect();
          return [...document.images].map(img=>{
            const box=img.getBoundingClientRect();
            return [Math.round(box.x-body.x),Math.round(box.y-body.y),box.width,box.height];
          });
        });
        rows.slice(i,i+5).forEach((r,j)=>clips.push({name:r.name,sheet,a:bounds[2*j],b:bounds[2*j+1]}));
        await page.locator('body').screenshot({path:join(folder,sheet)});
      }
      await writeFile(join(folder,'四向像素差.json'),JSON.stringify(rows.map(({key,name,diffs,gait})=>({key,name,diffs,gait})),null,2));
      await writeFile(join(folder,'index.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><link rel="icon" href="data:,"><meta name="viewport" content="width=device-width,initial-scale=1"><title>地图待机同屏实拍</title>
        <style>body{margin:2rem auto;max-width:960px;padding:0 1rem;background:#18252b;color:#f3efd9;font:16px system-ui}select,button{font:inherit;padding:.5rem;margin:0 .4rem .5rem 0}button[aria-pressed=true]{background:#ecdb93}figure{margin:1rem 0}img{width:100%;image-rendering:pixelated}figcaption{padding:.5rem 0}a{color:#aadde3}</style>
        <h1>地图待机同屏实拍</h1><label>角色 <select id="actors"></select></label>
        <div><button data-view="auto">播放</button><button data-view="a">40 毫秒</button><button data-view="b">470 毫秒</button></div>
        <figure><canvas id="frame" width="640" height="82" style="width:100%;image-rendering:pixelated" aria-label="角色依次面向北、东、南、西，第五个已结束行动"></canvas><figcaption>从左到右为北、东、南、西和已结束行动。同一棋盘、相隔 430 毫秒的两次 Chrome 取样。</figcaption></figure>
        <a href="四向像素差.json">查看逐个方向的像素差</a><script>
        const rows=${JSON.stringify(clips)};
        const selector=document.querySelector('select'),ctx=document.querySelector('canvas').getContext('2d'),buttons=[...document.querySelectorAll('button')],images={};
        rows.forEach((r,i)=>selector.add(new Option(r.name,i)));
        let mode=matchMedia('(prefers-reduced-motion: reduce)').matches?'a':'auto',phase='a';
        function show(){const r=rows[selector.selectedIndex];let image=images[r.sheet];
          if(!image){image=images[r.sheet]=new Image();image.onload=show;image.src=r.sheet}
          if(image.naturalWidth)ctx.drawImage(image,...r[mode==='auto'?phase:mode],0,0,640,82);
          buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)))}
        selector.onchange=show;buttons.forEach(b=>b.onclick=()=>{mode=b.dataset.view;show()});
        setInterval(()=>{if(mode==='auto'){phase=phase==='a'?'b':'a';show()}},420);show();</script></html>`);
    }
    for(const {key,diffs,gait} of rows){
      assert(diffs.slice(0,4).every(n=>n>=12),key+' 四向变化像素 '+diffs);
      assert.equal(diffs[4],0,key+' 已行动后仍在变化');
      assert(gait.every(n=>n>=12),key+' 三步行走应有三个独立姿态 '+gait);
    }
  });
});
