import { combatModelFrame, skillPoseFrame } from '../data/directionalModels.js';
import { POSE_COLUMNS } from '../data/battleAssetManifest.js';

const measured=new WeakMap();

// The original palette also uses #202020 for clothing and diagonal sandal shadows.
// Only separate a flat, exposed ground footprint; character shading belongs to the sprite.
function separateLegacyShadow(rgba,w,h,bounds) {
  const {left,right,top,bottom}=bounds;
  const first=Math.max(top,bottom-Math.round((bottom-top+1)*.22));
  const seen=new Uint8Array(w*h),shadow=new Uint8Array(w*h);
  const gray=i=>rgba[i*4]===32&&rgba[i*4+1]===32&&rgba[i*4+2]===32&&rgba[i*4+3]>0;
  let count=0,shadowLeft=w,shadowRight=-1,shadowTop=h,shadowBottom=-1;
  for(let y=first;y<=bottom;y++)for(let x=left;x<=right;x++){
    const start=y*w+x;
    if(seen[start]||!gray(start))continue;
    const pixels=[start];seen[start]=1;
    let minX=x,maxX=x,minY=y,maxY=y,exposed=0;
    for(let n=0;n<pixels.length;n++){
      const i=pixels[n],px=i%w,py=Math.floor(i/w);
      minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
      if(py===h-1 || !rgba[((py+1)*w+px)*4+3])exposed++;
      for(const [nx,ny] of [[px-1,py],[px+1,py],[px,py-1],[px,py+1]]){
        if(nx<left||nx>right||ny<first||ny>bottom)continue;
        const next=ny*w+nx;
        if(!seen[next]&&gray(next)){seen[next]=1;pixels.push(next);}
      }
    }
    const width=maxX-minX+1,height=maxY-minY+1;
    if(width<9 || height>4 || width<height*3 || maxY<bottom-1 ||
        exposed<width*.55 || pixels.length<width*height*.65)continue;
    shadowLeft=Math.min(shadowLeft,minX);shadowRight=Math.max(shadowRight,maxX);
    shadowTop=Math.min(shadowTop,minY);shadowBottom=Math.max(shadowBottom,maxY);
    for(const i of pixels)shadow[i]=1;
    count+=pixels.length;
  }
  if(!count)return null;
  const image=document.createElement('canvas');image.width=w;image.height=h;
  const ctx=image.getContext('2d'),data=ctx.createImageData(w,h);
  const bodyClip=new Path2D();bodyClip.rect(0,0,w,h);
  for(let y=first;y<=bottom;y++)for(let x=left;x<=right;x++){
    const i=y*w+x;
    if(!shadow[i])continue;
    data.data.set(rgba.subarray(i*4,i*4+4),i*4);
    rgba[i*4+3]=0;bodyClip.rect(x,y,1,1);
  }
  ctx.putImageData(data,0,0);
  return {image,bodyClip,centerX:(shadowLeft+shadowRight+1)/2,centerY:(shadowTop+shadowBottom+1)/2};
}

export function sideSpriteFrame(image,step) {
  const wide=image.naturalWidth>=192;
  return {sx:wide?step*64:0,w:wide?64:image.naturalWidth,h:image.naturalHeight};
}

function measure(frame) {
  const {image,sx,sy=0,w,h}=frame;
  let frames=measured.get(image);
  if (!frames) {frames=new Map();measured.set(image,frames);}
  const key=[sx,sy,w,h,Boolean(frame.legacy)].join(',');
  if (frames.has(key)) return frames.get(key);
  const mask=document.createElement('canvas');
  mask.width=w;mask.height=h;
  const ctx=mask.getContext('2d');
  ctx.drawImage(image,sx,sy,w,h,0,0,w,h);
  const imageData=ctx.getImageData(0,0,w,h),rgba=imageData.data;
  let left=w,top=h,right=-1,bottom=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(rgba[(y*w+x)*4+3]>20) {
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(right<left){left=0;top=0;right=w-1;bottom=h-1;}
  const baked=frame.legacy && separateLegacyShadow(rgba,w,h,{left,top,right,bottom});
  if(baked)ctx.putImageData(imageData,0,0);
  const bounds={x:left,y:top,w:right-left+1,h:bottom-top+1};
  const center=left+bounds.w/2;
  // Legacy combat sheets have transparent margins and no authored registration points.
  const band=(y1,y2)=>{
    let low=w,high=-1;
    for(let y=Math.max(top,Math.floor(y1));y<=Math.min(bottom,Math.ceil(y2));y++)
      for(let x=left;x<=right;x++) if(rgba[(y*w+x)*4+3]>20){low=Math.min(low,x);high=Math.max(high,x);}
    return high<low ? {left:center,right:center,center} : {left:low,right:high,center:(low+high+1)/2};
  };
  const headBand=band(top+bounds.h*.06,top+bounds.h*.32);
  const chest=band(top+bounds.h*.34,top+bounds.h*.54);
  const fist=band(top+bounds.h*.35,top+bounds.h*.69);
  const feet=band(bottom-2,bottom);
  const face={x:headBand.center,y:top+bounds.h*.23};
  const headBounds={x:headBand.left,y:top,w:Math.max(5,headBand.right-headBand.left+1),h:Math.max(5,bounds.h*.4)};
  const entry={bounds,baked,foot:{x:feet.center,y:bottom+1},head:{x:headBand.center,y:top+bounds.h*.15},
    face,headBounds,torso:{x:chest.center,y:top+bounds.h*.5},
    handLeft:{x:fist.left,y:top+bounds.h*.53},handRight:{x:fist.right,y:top+bounds.h*.53},mask};
  ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  frames.set(key,entry);
  return entry;
}

export function stageFrame(unit,pose={},sidePose=true) {
  if(!unit) return null;
  const requested=pose.skillPose??pose.action??'idle';
  const action=Object.hasOwn(POSE_COLUMNS,requested)?requested:'idle';
  const {combat,combatImage}=unit, col=POSE_COLUMNS[action];
  const hasCombat=sidePose && combat && combatImage?.naturalWidth>=combat.frameWidth*combat.frames
    && combatImage.naturalHeight>=combat.frameHeight && col<combat.frames;
  const special=sidePose && pose.skillPose && skillPoseFrame(unit,pose.skillPose);
  const useCombat=hasCombat&&!special;
  const model=special || (!useCombat && combatModelFrame(unit.modelImage,action,pose.breathStep));
  const side=sidePose && unit.sideImage?.naturalWidth>0;
  const image=useCombat?combatImage:model?model.image:side?unit.sideImage:unit.image;
  if(!image?.naturalWidth) return null;
  const walk=pose.walkFrame??7,mainW=unit.isSheet?image.naturalWidth/9:image.naturalWidth;
  const frame=useCombat?{sx:col*combat.frameWidth,w:combat.frameWidth,h:combat.frameHeight}
    :model || (side?sideSpriteFrame(image,pose.walkFrame==null?0:Math.max(0,Math.min(2,walk-6)))
      :{sx:sidePose&&unit.isSheet?walk*mainW:0,w:mainW,h:image.naturalHeight});
  const naturalLeft=useCombat?combat.facesLeft:model?Boolean(frame.flip):side||Boolean(unit.facesLeft);
  const base={...frame,image,naturalLeft,scale:model?(frame.scale??1):64/frame.h,legacy:!model};
  const info=measure(base);
  return {...base,baked:info.baked,mask:info.mask,bounds:info.bounds,anchors:{...info,hand:naturalLeft?info.handLeft:info.handRight,...frame.anchors}};
}

export function stagePlacement(frame,pose,scale=1.2,mirrored=false) {
  if(!frame)return null;
  const size=scale*frame.scale, sign=mirrored!==Boolean(frame.naturalLeft)?-1:1;
  const {foot}=frame.anchors;
  const angle=pose.angle??0,lean=(pose.lean??0)+(frame.legacy && pose.breathStep && pose.action==='idle' ? .016 : 0),co=Math.cos(angle),si=Math.sin(angle);
  const a=co*size*sign,b=si*size*sign,c=(co*lean-si)*size,d=(si*lean+co)*size;
  const x=Math.round(pose.x),y=Math.round(pose.y);
  const project=p=>({x:x+a*(p.x-foot.x)+c*(p.y-foot.y),y:y+b*(p.x-foot.x)+d*(p.y-foot.y)});
  return {frame,a,b,c,d,x,y,anchors:Object.fromEntries(['foot','face','head','hand','torso','heel','tip','mouth','elbow','wrist','bowHand','stringHand','fluteMouth'].filter(k=>frame.anchors[k]).map(k=>[k,project(frame.anchors[k])]))};
}

export function paintStageSprite(ctx,placement,opacity=1,white=false) {
  if(!placement)return;
  const {frame,a,b,c,d,x,y}=placement,{foot}=frame.anchors;
  ctx.save();ctx.globalAlpha*=opacity;ctx.transform(a,b,c,d,x,y);
  if(frame.baked){ctx.translate(-foot.x,-foot.y);ctx.clip(frame.baked.bodyClip,'evenodd');ctx.translate(foot.x,foot.y);}
  if(white)ctx.drawImage(frame.mask,-foot.x,-foot.y);
  else ctx.drawImage(frame.image,frame.sx,frame.sy??0,frame.w,frame.h,-foot.x,-foot.y,frame.w,frame.h);
  ctx.restore();
}

// Scanline ellipse on the ground plane. The foot can leave this plane during a jump.
export function paintGroundShadow(ctx,x,footY,floorY,radius,opacity=1) {
  const height=Math.max(0,floorY-footY),lift=Math.min(1,height/46);
  const rx=Math.max(3,Math.round(radius*(1-.45*lift))),ry=rx>=16?3:2;
  const cx=Math.round(x),cy=Math.round(floorY);
  ctx.save();ctx.fillStyle='#202020';
  const alpha=ctx.globalAlpha*opacity;
  ctx.globalAlpha=alpha*(.65-.40*lift);
  ctx.beginPath();
  for(let dy=-ry;dy<=ry;dy++){
    const half=Math.max(1,Math.round(rx*Math.sqrt(1-(dy/(ry+.3))**2)));
    ctx.rect(cx-half,cy+dy,half*2,1);
  }
  ctx.fill();
  ctx.globalAlpha=alpha*(1-.61*lift);
  ctx.beginPath();ctx.rect(cx-rx+1,cy-1,rx*2-2,2);ctx.fill();ctx.restore();
}

export function paintStageCombatants(ctx,{caster,target,extras=[],front,floorY=114,groundEffects}) {
  const figures=[...extras,caster,target].filter(f=>f?.placement && (f.opacity??1)>0);
  figures.sort((a,b)=>Number(a.key===front)-Number(b.key===front) || (a.floorY??floorY)-(b.floorY??floorY));
  for(const {placement,opacity,floorY:ground} of figures) {
    const {frame,anchors,a,b}=placement;
    const scale=Math.hypot(a,b),bodyHeight=Math.abs(frame.anchors.foot.y-frame.anchors.head.y)*scale;
    const radius=Math.max(4,Math.min(26,bodyHeight*.20+frame.bounds.w*scale*.085));
    const groundY=ground??floorY;
    if(frame.baked && groundY-anchors.foot.y<1) {
      const direction=placement.a*placement.d-placement.b*placement.c<0?-1:1;
      ctx.save();ctx.globalAlpha*=opacity??1;ctx.translate(anchors.foot.x,groundY);
      ctx.scale(direction*scale,scale);
      ctx.drawImage(frame.baked.image,-frame.baked.centerX,-frame.baked.centerY);
      ctx.restore();
    } else paintGroundShadow(ctx,anchors.foot.x,anchors.foot.y,groundY,radius,opacity);
  }
  groundEffects?.();
  for(const f of figures)paintStageSprite(ctx,f.placement,f.opacity??1,f.white);
  return figures.map(f=>f.key);
}

export function drawModelCutin(ctx,unit,eye,slot,action='idle',skillPose) {
  const frame=stageFrame(unit,{action:eye?'idle':action,skillPose:eye?undefined:skillPose});
  if(!frame)return false;
  const {bounds,anchors}=frame;
  let center={x:bounds.x+bounds.w/2,y:bounds.y+bounds.h/2};
  let zoom=Math.min((slot.w-8)/bounds.w,(slot.h-6)/bounds.h);
  if(eye){
    const head=anchors.headBounds;
    center=anchors.face;
    zoom=Math.min((slot.w-16)/Math.max(4,head.w),slot.h/Math.max(4,head.h*.79));
  }
  ctx.save();ctx.beginPath();ctx.rect(slot.x,slot.y,slot.w,slot.h);ctx.clip();
  ctx.translate(Math.round(slot.x+slot.w/2),Math.round(slot.y+slot.h/2));
  ctx.scale(frame.naturalLeft?-zoom:zoom,zoom);
  if(frame.baked){ctx.translate(-center.x,-center.y);ctx.clip(frame.baked.bodyClip,'evenodd');ctx.translate(center.x,center.y);}
  ctx.drawImage(frame.image,frame.sx,frame.sy??0,frame.w,frame.h,-center.x,-center.y,frame.w,frame.h);
  ctx.restore();
  return true;
}
