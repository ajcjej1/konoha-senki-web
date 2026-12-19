import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {multiplayerServer} from '../tools/multiplayer-server.mjs';
import {MODEL_SHEETS} from '../src/data/directionalModels.js';
import {ACTION_SHEETS} from '../src/data/modelPoseMetrics.js';
import {STAGES} from '../src/data/stages.js';
import {installedBrowser,loadPlaywright} from './browser-runtime.mjs';

test('旧图仍在 Chrome 缓存时屋顶与水道使用本版场地和招式图',async()=>{
  const src=MODEL_SHEETS[89].split('?')[0].slice(1);
  const oldImage=await readFile(new URL('../assets/art/actor-29.png',import.meta.url));
  const server=multiplayerServer();
  const [serve]=server.listeners('request');
  let seed=true,hits=0;
  server.off('request',serve);
  server.on('request',(req,res)=>{
    if(req.url==='/seed'){
      res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><link rel="icon" href="data:,">');
    }else if(seed && req.url===src){
      hits++;
      res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=3600','X-Test-Old':'1'}).end(oldImage);
    }else serve(req,res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    const {chromium}=loadPlaywright();
    browser=await chromium.launch({executablePath:installedBrowser(chromium),args:['--mute-audio']});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
    await page.goto(base+'/seed');
    const cached=()=>page.evaluate(async url=>{
      const r=await fetch(url);await r.arrayBuffer();return r.headers.get('X-Test-Old');
    },src);
    assert.equal(await cached(),'1');seed=false;
    assert.equal(await cached(),'1','确认浏览器仍命中未过期的旧图');assert.equal(hits,1);
    await page.addInitScript(()=>{
      window.boardArt=new Set();
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
        if(this.canvas.id==='game-canvas'&&image.src)window.boardArt.add(image.src);
        return draw.call(this,image,...args);
      };
    });
    for(const [id,actors] of [[161,[88,89,90,91]],[162,[92,93]]]){
      await page.goto(base+'/?trial='+id+'&debug=1');
      await page.locator('#briefing-root').click();await page.locator('#bf-start').click();
      const files=actors.map(id=>MODEL_SHEETS[id]);
      if(id===161)files.push(STAGES[161].mapImage);
      files.forEach(file=>assert.match(file,/\?v=[0-9a-f]{12}$/));
      await page.waitForFunction(files=>{
        document.querySelector('#story-skip')?.click();
        return window.konohaDebug?.inspect().battle?.mode==='browse' &&
          files.every(f=>window.boardArt.has(new URL(f,location.href).href));
      },files);
      assert(!await page.evaluate(src=>window.boardArt.has(new URL(src,location.href).href),src));
      const actions=actors.map(actor=>ACTION_SHEETS[MODEL_SHEETS[actor].split('/').pop().split('.')[0]]);
      for(const file of actions)assert.match(file,/\?v=[0-9a-f]{12}$/);
      await page.evaluate(async files=>Promise.all(files.map(async src=>{
        const image=new Image();image.src=src;await image.decode();
      })),actions);
    }
    assert.deepEqual(errors,[]);
  }finally{
    await browser?.close();
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  }
});
