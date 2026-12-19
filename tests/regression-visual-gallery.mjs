import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const gallery=[
  ['valley-awaken-naruto',77,[1,2],1,'valley_one_tail_awaken','鸣人 · 九尾查克拉觉醒'],
  ['valley-awaken-sasuke',77,[1,2],2,'valley_curse_awaken','佐助 · 咒印二阶觉醒'],
  ['valley-naruto',77,[1,2],1,'vermilion_rasengan','鸣人 · 朱红螺旋丸',['one-tail','curse-two']],
  ['valley-arm',77,[1,2],1,'fox_arm','鸣人 · 妖狐之腕',['one-tail','curse-two']],
  ['valley-wing',77,[1,2],2,'curse_wing','佐助 · 咒印翼击',['one-tail','curse-two']],
  ['valley-chidori',77,[1,2],2,'dark_chidori','佐助 · 黑色千鸟',['one-tail','curse-two']],
  ['jirobo',70,[6,74],74,'rising_palm','次郎坊 · 罗汉拳升击掌',[null,'curse-74']],
  ['kidomaru',71,[11,75],75,'spider_bow','鬼童丸 · 蜘蛛战弓',[null,'curse-75']],
  ['tayuya',73,[5,76],76,'dream_flute','多由也 · 梦幻音锁',[null,'curse-76']],
  ['sakon',72,[8,77],77,'parasitic_demon','左近与右近 · 寄生鬼坏之术',[null,'curse-77']],
  ['kimimaro',75,[14,79],79,'bracken','君麻吕 · 早蕨之舞',[null,'curse-79']],
  ['itachi',63,[2,70],70,'tsukuyomi','宇智波鼬 · 月读'],
  ['kisame',63,[7,71],71,'shark_skin','干柿鬼鲛 · 鲛肌'],
  ['kabuto',65,[1,72],72,'chakra_scalpel','药师兜 · 查克拉手术刀'],
  ['tsunade',66,[73,29],73,'heaven_kick','纲手 · 痛天脚'],
  ['jiraiya',64,[1,78],78,'naruto_rasengan','自来也 · 螺旋丸'],
];
const titles={board:'棋盘近景',eye:'眼部',cast:'施术',resolve:'命中 / 显形',before:'常态影分身',old:'已有分身随本体觉醒',fresh:'觉醒后新召分身',resume:'中断并恢复'};

export async function openFixture(page,url) {
  await page.route('**/tests/visual-battle-fixtures.mjs',route=>route.fulfill({contentType:'text/javascript',
    path:fileURLToPath(new URL('./visual-battle-fixtures.mjs',import.meta.url))}));
  // A trial briefing has no attract-mode timer that can replace the battle while many slow-motion
  // frames are inspected on the same page.
  await page.goto(url+'/?trial=77&debug=1');
  await page.locator('#briefing-root').waitFor({state:'attached'});
  await page.evaluate(async()=>{
    window.gallery=await import('/tests/visual-battle-fixtures.mjs');
    const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
    proto.drawImage=function(source,...args){
      const phase=this.canvas.id==='game-canvas'?'board':this.canvas.id==='cutscene-canvas'?this.canvas.closest('.skill-stage')?.dataset.phase:null;
      if(phase && source.currentSrc){
        const path=new URL(source.currentSrc).pathname;
        (window.galleryPainted[phase]??=new Set()).add(path);
        if(args.length===8 && window.galleryActions)
          (window.galleryActions[phase]??=new Set()).add(path+'@'+args.slice(0,4).join(','));
      }
      return draw.call(this,source,...args);
    };
    window.galleryPainted={};
  });
  await page.clock.install({time:new Date('2025-01-01T09:00:00Z')});
  await page.clock.pauseAt(new Date('2025-01-01T09:00:01Z'));
}
async function mounted(page,options) {
  await page.evaluate(()=>{window.galleryPainted={};});
  const members=await page.evaluate(o=>window.gallery.mountGalleryBattle(o),options);
  await page.clock.runFor(100);
  // Let actual network decodes settle while keeping the phase frozen.
  await page.evaluate(async()=>{await Promise.all(performance.getEntriesByType('resource').map(r=>r.name).filter(src=>/\.(png|webp)($|\?)/.test(src)).map(src=>{
    const img=new Image();img.src=src;return img.decode().catch(()=>{});
  }));});
  await page.clock.runFor(70);
  return members;
}
export async function grab(page,folder,name,selector,region) {
  const box=await page.locator(selector).boundingBox();assert(box,name);
  const clip=region??box;
  const path=join(folder,name+'.png');
  await page.screenshot({path,clip,scale:'css'});
  return name+'.png';
}
async function boardShot(page,folder,name) {
  assert.equal(await page.locator('.skill-stage,#demo-overlay').count(),0,name+' 棋盘被特写或待机演出覆盖');
  const region=await page.evaluate(()=>{
    const b=window.gallery.galleryInspect(),c=b.camera,r=document.querySelector('#game-canvas').getBoundingClientRect();
    const mid=b.units.slice(0,2).reduce((sum,u)=>sum+u.x,0)/2;
    const y=b.units[0].y,scaleX=r.width/c.width,scaleY=r.height/c.height;
    const xCenter=r.left+((mid+.5)*c.tileWidth-c.x)*scaleX;
    const feet=r.top+((y+1)*c.tileHeight-c.y)*scaleY;
    const width=Math.min(r.width,Math.round(155*scaleX)),height=Math.min(r.height,Math.round(105*scaleY));
    return {x:Math.max(0,Math.min(innerWidth-width,Math.round(xCenter-width/2))),y:Math.max(0,Math.min(innerHeight-height,Math.round(feet-height*.72))),width,height};
  });
  return grab(page,folder,name+'-board','#game-canvas',region);
}
async function scenePhases(page,folder,base,skill,desired=['eye','cast','resolve']) {
  const captured={};
  for(const phase of desired){
    let reached=false;
    for(let frame=0;frame<210;frame++) {
      const s=await page.evaluate(()=>{const v=document.querySelector('.skill-stage');return v?{...v.dataset}:null;});
      const newForm={valley_one_tail_awaken:'one-tail',valley_curse_awaken:'curse-two'}[skill];
      const ready=phase!=='resolve' || (newForm ? s?.casterForm===newForm : s?.impact);
      if(s?.skill===skill && s.phase===phase && ready) {reached=true;break;}
      await page.clock.runFor(35);
    }
    assert(reached,skill+' 未到 '+phase+' '+await page.locator('#ui-layer').innerText());
    await page.clock.runFor(phase==='eye'?300:phase==='cast'?365:45);
    captured[phase]=await grab(page,folder,base+'-'+phase,'#cutscene-canvas');
  }
  return captured;
}

export async function captureBattleGallery(page,url,folder,{filter}={}) {
  const errors=[],records=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error' && !e.location().url?.endsWith('favicon.ico'))errors.push(e.text());});
  page.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
  await mkdir(folder,{recursive:true});
  await openFixture(page,url);
  for(const [key,stageId,actors,caster,skill,name,forms] of gallery) {
    if(filter && !filter.includes(key))continue;
    const options={stageId,actors,caster,skill,forms};
    const files={},images={};
    if(!key.startsWith('valley-') || ['valley-naruto','valley-awaken-naruto'].includes(key)) {
      await mounted(page,options);
      files.board=await boardShot(page,folder,key);
      images.board=await page.evaluate(()=>[...(window.galleryPainted.board??[])]);
    }
    const {target}=await mounted(page,{...options,menu:true});
    await page.evaluate(({skill,target})=>window.gallery.castGallerySkill(skill,target),{skill,target});
    Object.assign(files,await scenePhases(page,folder,key,skill));
    Object.assign(images,await page.evaluate(()=>Object.fromEntries(['eye','cast','resolve'].map(p=>[p,[...(window.galleryPainted[p]??[])]]))));
    const face={'one-tail':'one-tail','curse-two':'curse-two','curse-74':'jirobo-curse','curse-75':'kidomaru-curse',
      'curse-76':'tayuya-curse','curse-77':'sakon-curse','curse-79':'kimimaro-curse'}[forms?.[actors.indexOf(caster)]];
    if(face)assert(images.eye.some(s=>s.endsWith('/'+face+'-face.png')),name+' 的眼部没有使用该形态的头像');
    for(const phase of Object.keys(files))assert(images[phase].length>0,name+' '+phase+' 未实绘贴图');
    records.push({name,key,skill,files,images});
    console.log('实际演出',name,Object.keys(files).join('/'));
    for(let tick=0;tick<50 && await page.locator('.skill-stage').count();tick++)await page.clock.runFor(100);
    assert.equal(await page.locator('.skill-stage').count(),0,name+' 的演出尚未落幕');
  }
  assert.deepEqual(errors,[]);
  await page.evaluate(()=>window.gallery.closeGalleryBattle());
  return records;
}

export async function writeBattleGalleryIndex(folder,records) {
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const items=records.map(({name,files})=>'<section><h2>'+escape(name)+'</h2><div>'+Object.entries(files).map(([kind,file])=>
    '<figure><a href="'+escape(file)+'"><img loading="lazy" src="'+escape(file)+'" alt="'+escape(name+' '+titles[kind])+'"></a><figcaption>'+titles[kind]+'</figcaption></figure>').join('')+'</div></section>').join('\n');
  await writeFile(join(folder,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>木叶战记 · 战斗演出核对</title><style>body{font:16px system-ui,sans-serif;background:#f4f4e5;color:#25332b;margin:3vw}h2{font-size:1.22rem}section{margin-block:2rem}section div{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:min(280px,95vw)}img{width:100%;image-rendering:pixelated}figcaption{margin-top:4px}</style><h1>木叶战记 · 战斗演出核对</h1><p>点击图片可查看原尺寸。棋盘对照使用相邻站位，技能图片取自本地浏览器的实际战斗舞台。</p>'+items+'</html>','utf8');
  await writeFile(join(folder,'frames.json'),JSON.stringify(records,null,2)+'\n');
}
