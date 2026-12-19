import {ACTORS} from '../src/data/actors.js';
import {MODEL_SHEETS,loadSkillPoseSheet} from '../src/data/directionalModels.js';
import {ACTION_SHEETS,MODEL_ACTIONS,ORIGINAL_STAND_ANATOMY} from '../src/data/modelPoseMetrics.js';
import {loadBattleImage,loadArena} from '../src/screens/battleAssets.js';
import {drawArena,statusCard,toStageUnit} from '../src/screens/battleStage.js';
import {examFormArt} from '../src/screens/examField.js';
import {stageFrame,stagePlacement,paintStageCombatants} from '../src/screens/stageSprite.js';

const forms={'four-legs':[8,'四脚之术'],'double-wolf':[8,'双头狼'],'one-tail':[1,'一尾外衣'],'curse-two':[2,'咒印二阶'],'half-gaara':[14,'半守鹤'],shukaku:[14,'守鹤'],fox:[1,'九尾'],
  'curse-74':[74,'咒印二阶'],'curse-75':[75,'咒印二阶'],'curse-76':[76,'咒印二阶'],'curse-77':[77,'咒印二阶'],'curse-79':[79,'咒印二阶']};
const bodies=new Map();
const field=loadArena('forest');
const modelName=src=>new URL(src,location.href).pathname.split('/').at(-1).replace(/^actions-/,'').replace(/\.png$/,'');
function make(actorId,form){
  const actor=ACTORS[actorId];
  const unit=toStageUnit({actorId,name:actor.name,hp:235,maxHp:280,chakra:8,maxChakra:12},loadBattleImage);
  if(form)Object.assign(unit,{form,image:loadBattleImage(examFormArt[form]),modelImage:loadBattleImage(MODEL_SHEETS[form]),
    combat:null,sideImage:null,isSheet:false,facesLeft:['half-gaara','shukaku','curse-two'].includes(form)});
  return unit;
}
export async function modelCases(){
  const rows=[],actionBodies=new Set(),actors=[...Object.values(ACTORS).map(a=>[a.actorId,null]),...Object.entries(forms).map(([form,[id]])=>[id,form])];
  for(const [actorId,form] of actors){
    const actor=ACTORS[actorId],unit=make(actorId,form),bodyId=form??String(actorId);
    const action=loadSkillPoseSheet(unit);
    await Promise.all([action,field,unit.image,unit.sideImage,unit.modelImage,unit.combatImage].filter(i=>i?.src).map(i=>i.decode()));
    bodies.set(bodyId,unit);
    const base={actorId,form,bodyId,actor:actor.name+(form?' · '+forms[form][1]:'')};
    rows.push({...base,pose:null,key:bodyId+'-stand'});
    if(!action)continue;
    const body=modelName(action.src);
    if(actionBodies.has(body))continue;
    actionBodies.add(body);
    const cuts=Object.entries(MODEL_ACTIONS[body]??{}),seen=new Set();
    for(const [pose,[sx,w,h]] of cuts){
      const key=[sx,w,h].join('/');
      // Alias labels point to the same tightly packed source frame.
      if(seen.has(key))continue;
      seen.add(key);rows.push({...base,body,pose,sx,w,h,key:body+'-'+pose});
    }
  }
  const missing=Object.keys(ACTION_SHEETS).filter(k=>!actionBodies.has(k));
  if(missing.length)throw Error('图集未配对实际角色 '+missing.join(', '));
  return rows;
}
function shadowArea(before,after,min,max){
  let left=240,right=-1,top=160,bottom=-1,n=0;
  for(let y=91;y<123;y++)for(let x=min;x<=max;x++){
    const i=(y*240+x)*4;
    if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>3){
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);n++;
    }
  }
  return {x:left,y:top,w:right-left+1,h:bottom-top+1,count:n};
}
function extent(place){
  const {frame}=place,{x,y,w,h}=frame.bounds;
  const l=x-frame.anchors.foot.x,t=y-frame.anchors.foot.y;
  const points=[[l,t],[l+w,t],[l,t+h],[l+w,t+h]].map(([x,y])=>[place.x+place.a*x+place.c*y,place.y+place.b*x+place.d*y]);
  const [xs,ys]=[0,1].map(k=>points.map(p=>p[k]));
  const left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys);
  const scale=Math.hypot(place.a,place.b);
  const audit=document.createElement('canvas');audit.width=frame.w;audit.height=frame.h;
  const ctx=audit.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(frame.image,frame.sx,frame.sy??0,frame.w,frame.h,0,0,frame.w,frame.h);
  const rgba=ctx.getImageData(0,0,frame.w,frame.h).data,colors=new Set();
  let partial=0,dark8=0,dark32=0,otherEdge=0;
  for(let py=0;py<frame.h;py++)for(let px=0;px<frame.w;px++){
    const i=(py*frame.w+px)*4,a=rgba[i+3];if(!a)continue;
    if(a!==255)partial++;
    const color=(rgba[i]<<16)|(rgba[i+1]<<8)|rgba[i+2];colors.add(color);
    const edge=!px||!py||px+1===frame.w||py+1===frame.h||!rgba[i-1]||!rgba[i+7]||!rgba[i-4*frame.w+3]||!rgba[i+4*frame.w+3];
    if(edge){if(color===0x080808)dark8++;else if(color===0x202020)dark32++;else otherEdge++;}
  }
  return {left,top,right,bottom,width:right-left,height:bottom-top,sourceWidth:w,sourceHeight:h,scale,foot:place.anchors.foot,
    anatomy:frame.anatomy??null,colors:{distinct:colors.size,partial,dark8,dark32,otherEdge},
    source:frame.image.currentSrc,sheetWidth:frame.image.naturalWidth,sheetHeight:frame.image.naturalHeight,sx:frame.sx,sy:frame.sy??0,w:frame.w,h:frame.h};
}
export function renderModelCase(entry){
  const modal=document.querySelector('#modal-layer');modal.hidden=false;
  let canvas=modal.querySelector('#cutscene-canvas');
  if(!canvas){
    modal.innerHTML='<section class="skill-stage"><canvas id="cutscene-canvas" width="240" height="160"></canvas></section>';
    canvas=modal.querySelector('canvas');
  }
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
  const tested=bodies.get(entry.bodyId),naruto=bodies.get('1');
  const pose=stageFrame(tested,{action:'idle',skillPose:entry.pose}),idle=stageFrame(naruto,{action:'idle'});
  let caster=stagePlacement(pose,{x:68,y:114}),target=stagePlacement(idle,{x:178,y:114},1.2,true);
  if(!caster||!target)throw Error(entry.key+' 未取得舞台精灵');
  const original=extent(caster);
  if(original.left<2)caster=stagePlacement(pose,{x:68+Math.ceil(2-original.left),y:114});
  const required=extent(caster).right+4-extent(target).left;
  if(required>0)target=stagePlacement(idle,{x:178+Math.ceil(required),y:114},1.2,true);
  drawArena(ctx,field,true);
  const before=ctx.getImageData(0,0,240,160).data;
  let shadows;
  const order=paintStageCombatants(ctx,{caster:{key:'caster',placement:caster},target:{key:'target',placement:target},
    groundEffects:()=>{shadows=ctx.getImageData(0,0,240,160).data;}});
  statusCard(ctx,2,tested,'#ad433b');statusCard(ctx,122,naruto,'#315ca1');
  const bounds=extent(caster),reference=extent(target);
  function nativeMeasurements(box,actorId){
    const original=ORIGINAL_STAND_ANATOMY[actorId];
    if(original && box.source.endsWith(original.src.replace(/^\.\//,'/')) && box.sx===original.rect[0]&&
      box.w===original.rect[2] && box.h===original.rect[3])box.anatomy=original.anatomy;
  }
  if(!bounds.anatomy&&!entry.form&&!entry.pose)nativeMeasurements(bounds,entry.actorId);
  nativeMeasurements(reference,1);
  const split=Math.floor((caster.x+target.x)/2);
  return {order,bounds,reference,positions:[caster.x,target.x],shadow:shadowArea(before,shadows,0,split),referenceShadow:shadowArea(before,shadows,split+1,239),
    relativeHeight:bounds.height/reference.height,relativeWidth:bounds.width/reference.width};
}
