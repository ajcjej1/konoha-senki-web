import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {openFixture,grab} from './regression-visual-gallery.mjs';

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const focusTitle={windup:'起势',last:'末段命中',tear:'施术眼的血痕',cracks:'幻术空间展开'};
const view=()=>{const stage=document.querySelector('.skill-stage');return stage?{...stage.dataset}:null;};
const focus=new Set(['valley_one_tail_awaken','valley_curse_awaken','dark_chidori','curse_wing','fox_arm','vermilion_rasengan',
  'uzumaki_barrage','two_thousand','heaven_kick','shadow_leaf','lions_barrage','sixty_four','chakra_scalpel','tsukuyomi','spider_bow',
  'dream_flute','clematis','bracken','kin_senbon','mind_transfer','slicing_sound_wave','shadow_possession','beheading_dance','fang_over_fang']);
async function seek(page,required,description){
  for(let i=0;i<180;i++){
    const data=await page.evaluate(view);
    if(required(data))return data;
    await page.clock.runFor(40);
  }
  throw Error(description+' '+JSON.stringify(await page.evaluate(view)));
}

export async function captureAllSkills(page,url,folder,{filter,renderSheets=true}={}){
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
  page.on('console',msg=>{if(msg.type()==='error'&&!msg.location().url?.endsWith('favicon.ico'))errors.push(msg.text());});
  await mkdir(join(folder,'frames'),{recursive:true});
  await page.route('**/tests/skill-gallery-fixtures.mjs',r=>r.fulfill({contentType:'text/javascript',
    path:fileURLToPath(new URL('./skill-gallery-fixtures.mjs',import.meta.url))}));
  await openFixture(page,url);
  const cases=await page.evaluate(async()=>{
    window.skillGallery=await import('/tests/skill-gallery-fixtures.mjs');
    const ctx=CanvasRenderingContext2D.prototype,move=ctx.moveTo,line=ctx.lineTo,stroke=ctx.stroke,fillText=ctx.fillText;
    ctx.fillText=function(value,x,...args){
      if(this.canvas.closest('.skill-stage')?.dataset.phase==='resolve'&&/^[+-]\d+( HP| 查克拉)?$/.test(value))
        window.skillNumbers.push({text:value,x});
      return fillText.call(this,value,x,...args);
    };
    ctx.moveTo=function(x,y){this.testMove=[x,y];return move.call(this,x,y);};
    ctx.lineTo=function(x,y){this.testLine=[x,y];return line.call(this,x,y);};
    ctx.stroke=function(...args){
      if(this.canvas.id==='cutscene-canvas'&&this.strokeStyle==='#561a31'&&this.testMove&&this.testLine){
        const [x,y]=this.testMove,[endX,endY]=this.testLine;
        const turn=(Math.atan2(endY-y,endX-x)+2*Math.PI)%(2*Math.PI);
        if(x>130&&Math.hypot(endX-x,endY-y)>12)window.skillCracks.add(Math.floor(turn/(Math.PI/3)));
      }
      return stroke.apply(this,args);
    };
    return window.skillGallery.skillGalleryCases();
  });
  const records=[],missingFrames=[];
  assert(cases.length>=147,'技能未覆盖扩展剧情、自由对战与派生招式');
  for(const entry of cases){
    if(filter&&!filter.includes(entry.key)&&!filter.includes(entry.id))continue;
    await page.evaluate(()=>{window.galleryPainted={};window.galleryActions={};window.skillCracks=new Set();window.skillNumbers=[];});
    const facts=await page.evaluate(item=>window.skillGallery.startCatalogueSkill(item),entry);
    const direct = entry.basicAction || entry.id === 'haku_recovery';
    assert.equal(facts.jutsu,!direct,entry.key+' 施术特写分类');
    const keyFrames={};
    if(entry.id==='amaterasu'){
      await seek(page,state=>state?.phase==='eye'&&state.skill===entry.id,entry.key+' 瞳术特写');
      await page.clock.runFor(460);
      const tear=await page.evaluate(()=>{
        const {data}=document.querySelector('#cutscene-canvas').getContext('2d').getImageData(107,75,16,36);
        const ys=[];
        for(let i=0;i<data.length;i+=4)if(data[i]===131&&data[i+1]===41&&data[i+2]===52)ys.push(Math.floor(i/4/16));
        return Math.max(...ys)-Math.min(...ys)+1;
      });
      assert(tear>=9,entry.key+' 眼下应出现连续血泪，实测高度 '+tear);
      keyFrames.tear='frames/'+entry.key+'-tear.png';
      await grab(page,folder,keyFrames.tear.slice(0,-4),'#cutscene-canvas');
    }
    const castPhase=direct?'resolve':'cast';
    await seek(page,state=>state?.phase===castPhase&&state.skill===entry.id,entry.key+' 起手');
    await page.clock.runFor(direct?55:330);
    const files={cast:'frames/'+entry.key+'-cast.png',resolve:'frames/'+entry.key+'-resolve.png'};
    await grab(page,folder,files.cast.slice(0,-4),'#cutscene-canvas');
    const at=await seek(page,state=>state?.phase==='resolve'&&state.skill===entry.id,entry.key+' 发动');
    if(focus.has(entry.id)){
      await page.clock.runFor(Math.floor(facts.duration*.15));
      keyFrames.windup='frames/'+entry.key+'-windup.png';
      await grab(page,folder,keyFrames.windup.slice(0,-4),'#cutscene-canvas');
    }
    if(facts.hitCount){
      await seek(page,state=>state?.phase==='resolve'&&Number(state.impact)>0,entry.key+' 命中');
      await page.clock.runFor(40);
    }else await page.clock.runFor(Math.floor(facts.duration*(focus.has(entry.id)?.45:.64)));
    const state=await page.evaluate(view);
    assert.equal(state?.phase,'resolve',entry.key+' 结算阶段');assert.equal(state.skill,entry.id);
    await grab(page,folder,files.resolve.slice(0,-4),'#cutscene-canvas');
    if(entry.id==='tsukuyomi'){
      for(let tick=0;tick<40&&await page.evaluate(()=>window.skillCracks.size)<6;tick++)await page.clock.runFor(25);
      assert.equal((await page.evaluate(view))?.phase,'resolve',entry.key+' 空间裂纹应在幻术发动时展开');
      assert.equal(await page.evaluate(()=>window.skillCracks.size),6,entry.key+' 目标四周六条裂纹应有可见延伸');
      keyFrames.cracks='frames/'+entry.key+'-cracks.png';
      await grab(page,folder,keyFrames.cracks.slice(0,-4),'#cutscene-canvas');
    }
    if(focus.has(entry.id)&&facts.hitCount>1){
      await seek(page,state=>state?.phase==='resolve'&&Number(state.impact)>=facts.hitCount,entry.key+' 末段命中');
      keyFrames.last='frames/'+entry.key+'-last.png';
      await grab(page,folder,keyFrames.last.slice(0,-4),'#cutscene-canvas');
    }
    const paints=await page.evaluate(cp=>({cast:[...(window.galleryPainted[cp]??[])],resolve:[...(window.galleryPainted.resolve??[])]}),castPhase);
    assert(paints.cast.length&&paints.resolve.length,entry.key+' 两张图应都包含实际贴图');
    assert.equal(at.motionKind,entry.motionKind,entry.key+' 运动轨迹');
    if(at.castPose)assert.equal(at.castPose,entry.castPose,entry.key+' 施术姿态');
    await seek(page,data=>!data,entry.key+' 退场');
    if(facts.recovery){
      const labels=await page.evaluate(()=>window.skillNumbers);
      const expected='+'+facts.recovery.amount+(facts.recovery.resource==='chakra'?' 查克拉':' HP'),right=facts.recovery.recipient==='target';
      assert(facts.recovery.amount>0&&labels.some(l=>l.text===expected&&(l.x>120)===right),entry.key+' 回复数值应出现在实际受治疗者头上');
      assert(!labels.some(l=>l.text.startsWith('-')),entry.key+' 治疗不产生伤害跳字');
    }
    const actionSamples=await page.evaluate(e=>({expected:window.skillGallery.expectedActionFrames(e),
      cast:[...(window.galleryActions.cast??[])],resolve:[...(window.galleryActions.resolve??[])],
      eyes:[...(window.galleryPainted.eye??[])]}),entry);
    if(direct)assert.deepEqual([actionSamples.cast,actionSamples.eyes],[[],[]],entry.key+' 普通行动不播特写');
    for(const phase of direct?['resolve']:['cast','resolve']){
      // The masked pursuer and mechanical puppet use ROM field art for both
      // phases. Audit their real native source rectangle in each rendered frame.
      const nativeActor=entry.actorId===34 || entry.actorId===35;
      const frame=nativeActor ? actionSamples.expected[phase==='cast'?'nativeCast':'nativeResolve'] : actionSamples.expected[phase];
      if(!frame){missingFrames.push(entry.key+' '+phase+' 缺少该角色的动作图集裁框');continue;}
      if(phase==='cast' && actionSamples.expected.originalCutin)continue;
      if(!frame||!actionSamples[phase].includes(frame))missingFrames.push(entry.key+' '+phase+' '+frame);
    }
    records.push({...entry,...facts,castPhase,files,keyFrames,paints,actionSamples});
    if(records.length%20===0)console.log('逐招实际演出',records.length,'/'+cases.length,entry.actor,entry.name);
  }
  assert.deepEqual(errors,[]);
  if(!filter)assert.equal(records.length,cases.length);
  if(renderSheets)await writeSkillIndex(page,folder,records);
  assert.deepEqual(missingFrames,[],'舞台需绘制该角色该姿态的真实源裁框：'+missingFrames.join(', '));
  return records;
}

async function writeSkillIndex(page,folder,records){
  const pairs=records.map(r=>{
    const caption=r.castPhase==='cast'?'施术':'起手（直接动作）';
    return '<article><h2>'+escape(r.actor+' · '+r.name)+'</h2><small>'+escape(r.id)+'</small><div>'+
      Object.entries(r.files).map(([kind,file])=>'<figure><a href="'+file+'"><img src="'+file+'" alt="'+escape(r.name)+'"></a><figcaption>'+(kind==='cast'?caption:'发动 / 命中')+'</figcaption></figure>').join('')+'</div></article>';
  });
  const style='body{font:16px system-ui,sans-serif;color:#26332c;background:#f4f3e4;margin:24px}h1{font-size:24px}h2{font-size:17px;margin:5px 0}article{break-inside:avoid;margin:0 0 22px}figure{margin:0;width:min(280px,44vw)}img{width:100%;image-rendering:pixelated}article>div{display:flex;gap:8px}small{font-size:12px;color:#536252}figcaption{font-size:13px}';
  const shell=(title,body)=>'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title><style>'+style+'</style><h1>'+title+'</h1>'+body+'</html>';
  await mkdir(join(folder,'sheets'),{recursive:true});
  const sheets=[];
  for(let i=0;i<pairs.length;i+=6){
    const batch=records.slice(i,i+6),number=String(sheets.length+1).padStart(2,'0'),file='sheets/'+number+'.png';
    let markup=pairs.slice(i,i+6).join('');
    for(const r of batch)for(const p of Object.values(r.files)){
      const data=await readFile(join(folder,p));markup=markup.replace('src="'+p+'"','src="data:image/png;base64,'+data.toString('base64')+'"');
    }
    const title='战斗施术逐招核对 · '+number;
    await page.setContent(shell(title,'<main style="display:grid;grid-template-columns:repeat(2,475px);gap:10px;width:960px"><style>figure{width:222px}</style>'+markup+'</main>'));
    await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));});
    await page.setViewportSize({width:1010,height:800});
    await page.screenshot({path:join(folder,file),fullPage:true});
    sheets.push({file,from:batch[0].key,to:batch.at(-1).key});
  }
  const jumps=sheets.map((s,i)=>'<a href="'+s.file+'">拼图 '+(i+1)+'</a>').join(' · ');
  const sections=pairs.map((p,i)=>p+Object.entries(records[i].keyFrames).map(([kind,src])=>
    '<a href="'+src+'">'+escape(records[i].actor+' · '+records[i].name)+' · '+focusTitle[kind]+'</a> ').join(''));
  const focusFrames=records.flatMap(r=>Object.entries(r.keyFrames).map(([kind,file])=>({label:r.actor+' · '+r.name+' · '+focusTitle[kind],file})));
  const focusSheets=[];
  for(let i=0;i<focusFrames.length;i+=8){
    const group=focusFrames.slice(i,i+8),file='sheets/focus-'+String(focusSheets.length+1).padStart(2,'0')+'.png';
    const thumbs=await Promise.all(group.map(async f=>'<figure><figcaption>'+escape(f.label)+'</figcaption><img src="data:image/png;base64,'+
      (await readFile(join(folder,f.file))).toString('base64')+'"></figure>'));
    await page.setContent(shell('重点技能 · 起势与连击',
      '<main style="display:grid;grid-template-columns:repeat(3,300px);gap:14px">'+thumbs.join('')+'</main>'));
    await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));});
    await page.screenshot({path:join(folder,file),fullPage:true});
    focusSheets.push(file);
  }
  const focusLinks=focusSheets.map((p,i)=>'<a href="'+p+'">关键帧 '+(i+1)+'</a>').join(' · ');
  await writeFile(join(folder,'index.html'),shell('木叶战记 · 全技能动作',
    '<p>'+new Set(records.map(s=>s.id)).size+' 招，'+records.length+' 组角色与技能组合。图片取自游戏的战斗舞台，使用固定对手分别重放每个招式。左图为施术，右图为发动或命中。重点招式还可查看起势及末段命中。</p><nav>'+jumps+'</nav><p>'+focusLinks+'</p>'+sections.join('')),'utf8');
  await writeFile(join(folder,'frames.json'),JSON.stringify({sheets,focusSheets,skills:records},null,2)+'\n');
}
