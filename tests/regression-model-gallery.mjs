import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {openFixture,grab} from './regression-visual-gallery.mjs';
import {checkSpriteInk} from './regression-model-ink.mjs';
import {COMBAT_SHEETS,POSE_COLUMNS} from '../src/data/battleAssetManifest.js';
import {ACTION_SHEETS} from '../src/data/modelPoseMetrics.js';

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const structure=(title,body)=>'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>'+title+'</title><style>body{font:16px system-ui,sans-serif;color:#26332c;background:#f4f3e4;margin:18px}h1{font-size:22px}main{display:grid;grid-template-columns:repeat(3,300px);gap:12px}figure{margin:0}figure img{display:block;width:100%;image-rendering:pixelated}figcaption{font-size:14px}nav{line-height:1.8}</style><h1>'+title+'</h1>'+body+'</html>';
const stage=()=>{const v=document.querySelector('.skill-stage');return v?{...v.dataset}:null;};

async function checkMeleeDepth(page,folder){
  await page.evaluate(async()=>{
    document.querySelector('#modal-layer').replaceChildren();
    window.sg=await import('/tests/skill-gallery-fixtures.mjs');
    const {loadArena}=await import('/src/screens/battleAssets.js');
    const bg=loadArena('forest').src,proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
    window.depthFrames=[];
    proto.drawImage=function(image,...args){
      const canvas=this.canvas,scene=canvas.closest('.skill-stage');
      if(canvas.id==='cutscene-canvas'&&scene?.dataset.phase==='resolve'){
        const path=image.src??'';
        if(path===bg)window.depthFrames.push({impact:Number(scene.dataset.impact??0),actors:[]});
        const frame=window.depthFrames.at(-1),sx=this.getTransform().e;
        const caster=path.includes('kabuto'),target=path.endsWith('combat-1.png')||path.endsWith('naruto.png')||path.includes('actions-naruto');
        if(frame&&(caster||target||image instanceof HTMLCanvasElement && args.length===2))frame.actors.push({who:caster?'caster':'target',x:sx});
      }
      return draw.call(this,image,...args);
    };
  });
  await page.evaluate(()=>window.sg.startCatalogueSkill(window.sg.skillGalleryCases().find(s=>s.key==='72-chakra_scalpel')));
  for(let i=0;i<165 && (await page.evaluate(stage))?.phase!=='resolve';i++)await page.clock.runFor(35);
  assert.equal((await page.evaluate(stage))?.phase,'resolve');
  const frames={},orders={};
  async function sample(label){
    const actual=await page.evaluate(()=>window.depthFrames.filter(f=>f.actors.some(a=>a.who==='caster')&&f.actors.some(a=>a.who==='target')).at(-1));
    assert(actual,label+' 缺少两人实际绘图');
    assert.equal(actual.actors.at(-1).who,'caster',label+' 主动攻击者应在目标前方');
    orders[label]=actual;
    frames[label]='frames/melee-'+label+'.png';await grab(page,folder,frames[label].slice(0,-4),'#cutscene-canvas');
  }
  // Select actual moving frames. A fixed timeout can land in hit-stop or on a
  // different sprite anchor while the caster changes from a run into a palm strike.
  const position=()=>page.evaluate(()=>window.depthFrames.at(-1)?.actors?.findLast(a=>a.who==='caster')?.x);
  for(let i=0;i<70;i++){await page.clock.runFor(12);if(await position()>76)break;}
  await sample('approach');
  for(let i=0;i<80 && !Number((await page.evaluate(stage))?.impact);i++)await page.clock.runFor(15);
  await page.clock.runFor(25);await sample('contact');
  for(let i=0;i<110;i++){await page.clock.runFor(12);if(await position()<98)break;}
  await sample('retreat');
  const x=k=>orders[k].actors.findLast(a=>a.who==='caster').x;
  assert(x('contact')>x('approach')&&x('contact')>x('retreat'),'兜的进身、接触和退回应有实际横移 '+JSON.stringify(orders));
  const sampled=await page.evaluate(()=>window.depthFrames.filter(f=>f.actors.some(a=>a.who==='target')&&f.actors.some(a=>a.who==='caster')));
  assert(sampled.length>=4&&sampled.every(f=>f.actors.at(-1).who==='caster'),'近战过程中的前景角色发生了变化');
  return {frames,orders,framesChecked:sampled.length};
}

export async function captureModelGallery(page,url,folder,{audit=true}={}){
  await mkdir(join(folder,'frames'),{recursive:true});await mkdir(join(folder,'sheets'),{recursive:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.url());});
  page.on('console',message=>{if(message.type()==='error'&&!message.location().url?.endsWith('favicon.ico'))errors.push(message.text());});
  for(const file of ['model-gallery-fixtures.mjs','skill-gallery-fixtures.mjs'])await page.route('**/tests/'+file,r=>r.fulfill({
    contentType:'text/javascript',path:fileURLToPath(new URL('./'+file,import.meta.url))}));
  await openFixture(page,url);
  const cases=await page.evaluate(async()=>{window.models=await import('/tests/model-gallery-fixtures.mjs');return window.models.modelCases();});
  const rows=[],problems=[];
  for(const row of cases){
    const data=await page.evaluate(r=>window.models.renderModelCase(r),row);
    const file='frames/'+row.key+'.png';
    await grab(page,folder,file.slice(0,-4),'#cutscene-canvas');
    const bad=message=>problems.push(row.key+' '+message);
    const {bounds:b,shadow:s,referenceShadow:t}=data;
    if(!(data.reference.source.endsWith('/combat/combat-1.png')&&data.reference.sx===POSE_COLUMNS.idle*COMBAT_SHEETS[1].frameWidth&&
      data.reference.w===COMBAT_SHEETS[1].frameWidth&&data.reference.h===COMBAT_SHEETS[1].frameHeight))
      bad('右侧对照未实际绘制原版鸣人站姿源裁框');
    if(!row.pose&&b.source.includes('/actions-'))bad('常态站姿错误使用动作帧');
    if(!b.width||!b.height||data.reference.height<=0)bad('空白精灵');
    if(b.sx<0||b.sy<0||b.sx+b.w>b.sheetWidth||b.sy+b.h>b.sheetHeight||!b.colors.distinct)bad('动作裁框超出源 PNG 或没有可见颜色');
    if(row.pose&&!(b.sx===row.sx&&b.w===row.w&&b.h===row.h&&b.source.endsWith(ACTION_SHEETS[row.body].slice(1))))bad('实际绘制裁框或图集错误');
    if(b.left<0||b.right>240||b.top<0||data.reference.right>240)bad('双人比较图裁掉了角色');
    for(const [shadow,cx] of [[s,data.positions[0]],[t,data.positions[1]]]){
      if(!shadow.count||Math.abs(shadow.x+shadow.w/2-cx)>1 || Math.abs(shadow.y+(shadow.h-1)/2-114)>1)bad('地面阴影偏离双脚 '+JSON.stringify(shadow));
    }
    if(Math.abs(b.foot.y-114)>.01||Math.abs(b.foot.x-data.positions[0])>.01)bad('脚底未附着地面');
    rows.push({...row,file,...data});
  }
  const melee=await checkMeleeDepth(page,folder);
  const ink=audit?await checkSpriteInk(page):null;
  const adult=new Set([7,20,25,26,27,28,29,56,70,71,72,73,78,88,89,90,91,92,93]);
  for(const r of rows){
    const box=r.bounds,a=box.anatomy,baseline=rows.find(u=>!u.pose&&u.bodyId===r.bodyId);
    if(!a){if(r.pose||box.source.includes('/art/models/'))problems.push(r.key+' 缺少实测解剖部位');continue;}
    const [category,crown,chin,left,right,foot]=a,headHeight=chin-crown,bodyHeight=foot-crown,torsoWidth=right-left;
    const scale=box.scale;
    r.measurements={category,headHeight,bodyHeight,torsoWidth,stageHeadHeight:headHeight*scale,stageBodyHeight:bodyHeight*scale,
      stageTorsoWidth:torsoWidth*scale};
    if(!box.source.includes('/art/models/') || ['child','animal'].includes(category))continue;
    const band=adult.has(r.actorId)?[54,57]:[50,55];
    if((category==='stand'||r.key==='tsunade-kick')&&(bodyHeight<band[0]||bodyHeight>band[1]))problems.push(r.key+' 站姿身高 '+bodyHeight+'，应为 '+band.join('–'));
    // Compare the drawn crouch to the 34–42 pixel model band at native stage zoom.
    // The gallery uses the same 1.2× scene zoom for every sample.
    const crouchHeight=Number((bodyHeight*scale/1.2).toFixed(3));
    if((category==='crouch'||['one-tail-claw','one-tail-clawReach'].includes(r.key))&&(crouchHeight<34||crouchHeight>42))problems.push(r.key+' 蹲姿绘制身高 '+crouchHeight);
    const base=baseline?.bounds.anatomy;
    const [minHead,maxHead]=[13,18];
    if(category==='stand'&&(headHeight<minHead||headHeight>maxHead))problems.push(r.key+' 站姿头高 '+headHeight);
    if(base&&r.pose&&Math.abs(headHeight-(base[2]-base[1]))>2)problems.push(r.key+' 与本人站姿头高相差 '+Math.abs(headHeight-base[2]+base[1]));
  }
  const thumb=(r,src)=>'<figure><figcaption>'+escape(r.actor+' · '+(r.pose??'站立'))+'</figcaption><img src="'+src+'"></figure>';
  const sheets=[];
  for(let i=0;i<rows.length;i+=9){
    const group=rows.slice(i,i+9),n=String(sheets.length+1).padStart(2,'0'),file='sheets/'+n+'.png';
    const images=await Promise.all(group.map(async r=>thumb(r,'data:image/png;base64,'+(await readFile(join(folder,r.file))).toString('base64'))));
    await page.setContent(structure('同框比例与落地阴影 · '+n,'<main>'+images.join('')+'</main>'));
    await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));});
    await page.setViewportSize({width:980,height:790});
    await page.screenshot({path:join(folder,file),fullPage:true});
    sheets.push(file);
  }
  const shortcuts=sheets.map((file,i)=>'<a href="'+file+'">拼图 '+(i+1)+'</a>').join(' · ');
  const depth=Object.entries(melee.frames).map(([phase,path])=>'<a href="'+path+'">'+({approach:'进身',contact:'命中',retreat:'退回'}[phase])+'</a>').join(' · ');
  const columns=['角色','姿势','原始可见宽','原始可见高','原始解剖身高','原始头高','原始躯干宽','舞台身高','舞台头高','舞台躯干宽','阴影宽','阴影高','颜色数','#080808外描边像素','#202020外描边像素','其它外描边像素','半透明像素','源文件','源裁框X','源裁框宽','源裁框高','截图'];
  const csv=[columns,...rows.map(r=>{const b=r.bounds,m=r.measurements??{},c=b.colors;return [r.actor,r.pose??'站立',b.sourceWidth,b.sourceHeight,m.bodyHeight,m.headHeight,m.torsoWidth,m.stageBodyHeight,m.stageHeadHeight,m.stageTorsoWidth,r.shadow.w,r.shadow.h,c.distinct,c.dark8,c.dark32,c.otherEdge,c.partial,new URL(b.source).pathname,b.sx,b.w,b.h,r.file];})];
  await writeFile(join(folder,'measurements.csv'),'\ufeff'+csv.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n'));
  await writeFile(join(folder,'index.html'),structure('角色与原版鸣人同场比例',
    '<p>每个动作使用战斗舞台的实际源帧。右边固定为原版鸣人，同场对照脚位、体型和阴影。</p><nav>'+shortcuts+
    '</nav><p>近战层序 '+depth+'</p><p>'+(ink?'透明度与外描边实测通过，'+ink.files+' 张源图、'+ink.frames+' 个源帧。':'')+
    '<a href="measurements.csv">尺寸、阴影与描边色阶表</a> · <a href="models.json">逐帧测量数据</a></p><main>'+rows.map(r=>'<a href="'+r.file+'">'+thumb(r,r.file)+'</a>').join('')+'</main>'),'utf8');
  await writeFile(join(folder,'models.json'),JSON.stringify({rows,sheets,melee,ink,problems},null,2)+'\n');
  assert.deepEqual(errors,[]);
  if(audit)assert.deepEqual(problems,[]);
  return rows;
}
