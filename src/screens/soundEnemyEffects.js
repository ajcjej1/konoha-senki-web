import { FLOOR, clamp01 } from './battleMotion.js';

function along(start,end,t) {
  return {x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t};
}

// Geometry is authored on the same 240×160 canvas as the existing combat sprites.
function shape(ctx,color,points) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(Math.round(points[0][0]),Math.round(points[0][1]));
  for (const [x,y] of points.slice(1)) ctx.lineTo(Math.round(x),Math.round(y));
  ctx.closePath();
  ctx.fill();
}

function blackFlames(ctx,p,{target}) {
  ctx.translate(target.anchors.torso.x,target.anchors.foot.y-8-105);
  const rise=clamp01((p-.20)*5);
  for (let i=0;i<7;i++) {
    const x=(i-3)*5;
    const h=(22+Math.cos(i)*12+Math.sin(p*26+i)*5)*rise;
    const curl=Math.sin(i*3+p*17)*6;
    shape(ctx,'#956391',[[x-6,105],[x-3,105-h*.55],[x+curl,104-h],[x+5,101-h*.44],[x+6,105]]);
    shape(ctx,'#1b1126',[[x-5,105],[x-2,106-h*.49],[x+curl,108-h],[x+4,103-h*.40],[x+5,105]]);
  }
}

function genjutsuMoon(ctx,p,{target}) {
  ctx.fillStyle='rgba(89,1,16,.40)';ctx.fillRect(0,28,240,86);
  const moonX=target.anchors.head.x-11,moonY=target.anchors.head.y-12;
  ctx.fillStyle='#9e2238';ctx.beginPath();ctx.arc(moonX,moonY,20,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#251621';ctx.beginPath();ctx.arc(moonX,moonY,6,0,Math.PI*2);ctx.fill();
  for(let i=0;i<3;i++){
    const a=p*2+i*Math.PI*2/3,x=moonX+Math.cos(a)*12,y=moonY+Math.sin(a)*12;
    shape(ctx,'#211423',[[x-4,y],[x,y-3],[x+4,y],[x-2,y+5]]);
  }
  ctx.fillStyle='#2e1923';
  const {x,y}=target.anchors.torso;
  ctx.fillRect(x-1,y-10,3,36);ctx.fillRect(x-12,y,25,3);
  const opening=clamp01((p-.21)*3.4);
  ctx.strokeStyle='#561a31';
  for(let i=0;i<6;i++){
    const angle=(i+.36)*Math.PI/3;
    const dx=Math.cos(angle),dy=Math.sin(angle),extent=(19+(i%3)*7)*opening;
    ctx.beginPath();ctx.moveTo(x+dx*9,y+dy*8);
    ctx.lineTo(x+dx*(9+extent*.45)-dy*2,y+dy*(8+extent*.45)+dx*2);
    ctx.lineTo(x+dx*(10+extent*.60)+dy,y+dy*(8+extent*.60)-dx);
    ctx.lineTo(x+dx*(10+extent),y+dy*(8+extent));ctx.stroke();
  }
}

function crows(ctx,p,{caster,target}) {
  for(let i=0;i<6;i++) {
    const t=clamp01((p-i*.037)*1.55);
    const aim=along(caster.anchors.face,target.anchors.torso,t);
    const x=aim.x+Math.cos(i*2)*8, y=aim.y+Math.sin(t*6+i)*14;
    const wing=Math.sin(p*35+i)*6;
    shape(ctx,'#252333',[[x-10,y+wing],[x-6,y+wing-2],[x,y-1],[x+7,y+wing-3],[x+10,y+wing],[x+2,y+3],[x-1,y+5]]);
  }
}

function rashomon(ctx,p) {
  const height=clamp01(p*3.5)*48, x=96,y=FLOOR-height;
  ctx.fillStyle='#422d34';ctx.fillRect(x-2,y,39,height);
  ctx.fillStyle='#a2473f';ctx.fillRect(x+1,y+2,33,Math.max(0,height-2));
  shape(ctx,'#364453',[[x-9,y+1],[x-6,y-5],[x+8,y-8],[x+24,y-8],[x+39,y-5],[x+43,y+1]]);
  ctx.fillStyle='#634a40';ctx.fillRect(x+16,y+3,3,height);
  shape(ctx,'#ecd4a3',[[x+3,y+8],[x+14,y+13],[x+9,y+15]]);
  shape(ctx,'#ecd4a3',[[x+31,y+8],[x+20,y+13],[x+25,y+15]]);
  ctx.fillStyle='#3c343b';ctx.fillRect(x+7,y+22,20,5);
  for(const dx of [8,23])shape(ctx,'#dfc49b',[[x+dx,y+23],[x+dx+4,y+23],[x+dx+2,y+31]]);
}

function boneSpire(ctx,x,y,h,width) {
  shape(ctx,'#756b67',[[x-width,y],[x+2,y-h],[x+width,y]]);
  shape(ctx,'#f0e4c2',[[x-width+1,y],[x+2,y-h+2],[x+1,y]]);
}

function bracken(ctx,p) {
  for(let i=0;i<12;i++) {
    const x=73+((i*37)%150),y=91+Math.floor(i/4)*9;
    const h=(12+(i*13)%35)*clamp01((p-.12-i*.031)*5);
    boneSpire(ctx,x,y,h,3+i%3);
  }
}

function boneVine(ctx,p,{caster,target}) {
  const reach=clamp01((p-.13)*3.8);
  for (let i=0;i<26*reach;i++){
    const aim=along(caster.anchors.hand,target.anchors.torso,i/25);
    const x=aim.x,y=aim.y+10*Math.sin(i*.36-p*11)*Math.sin(i/25*Math.PI);
    shape(ctx,'#8f8278',[[x-2,y],[x,y-3],[x+4,y],[x,y+4]]);
    ctx.fillStyle='#e8dfc5';ctx.fillRect(Math.round(x),Math.round(y)-2,3,3);
  }
}

function fluteOgres(ctx,p,{caster,target}) {
  // The three summons converge at different speeds to the rhythm of the flute.
  for(let i=0;i<3;i++) {
    const stride=Math.sin(p*18+i*2)*4;
    const aim=along(caster.anchors.foot,target.anchors.foot,clamp01((p-i*.07)*1.6));
    const x=aim.x+(i-1)*9,y=aim.y-5+(i-1)*5;
    shape(ctx,'#292832',[[x-12,y-21],[x-6,y-29],[x+3,y-29],[x+8,y-24],
      [x+13,y-14],[x+9,y-10],[x+3,y-16],[x+5,y-7],[x+9+stride,y],[x+3+stride,y],
      [x-1,y-5],[x-6-stride,y],[x-12-stride,y],[x-7,y-10],[x-7,y-16],[x-12,y-10],[x-15,y-12]]);
    ctx.fillStyle='#b0a792';ctx.fillRect(Math.round(x)-5,Math.round(y)-26,8,2);
  }
}

function fluteChains(ctx,p,{caster,target}) {
  ctx.fillStyle='rgba(53,20,72,.28)';ctx.fillRect(0,28,240,86);
  ctx.strokeStyle='#bca1c3';ctx.lineWidth=2;
  for(let i=0;i<13;i++) {
    const aim=along(caster.anchors.fluteMouth??caster.anchors.face,target.anchors.torso,i/12);
    const x=aim.x,y=aim.y-7*Math.sin(i/12*Math.PI)+Math.sin(i*.72+p*10)*3;
    ctx.beginPath();ctx.ellipse(x,y,i%2?2:4,i%2?3:1.5,.5,0,Math.PI*2);ctx.stroke();
  }
}

function spiderRain(ctx,p,{target}) {
  for(let i=0;i<13;i++){
    const t=clamp01((p-.08-i*.018)*2);
    const x=target.anchors.torso.x-31+(i*23)%60+Math.sin(t*4+i)*2;
    const y=32+(target.anchors.torso.y-42+(i*11)%26)*t;
    ctx.strokeStyle='#dedfd1';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x+1,29);ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle='#343039';ctx.fillRect(Math.round(x)-2,Math.round(y),5,3);
    for(const dir of [-1,1]){
      ctx.fillRect(Math.round(x)+dir*3,Math.round(y)-1,1,1);
      ctx.fillRect(Math.round(x)+dir*3,Math.round(y)+3,1,1);
    }
    ctx.fillStyle='#cb7a3e';ctx.fillRect(Math.round(x)-1,Math.round(y),2,1);
  }
}

function ogreSpirit(ctx,p,{caster,target}) {
  const length=clamp01((p-.10)*3);
  for(let i=0;i<35*length;i++){
    const aim=along(caster.anchors.mouth??caster.anchors.face,target.anchors.torso,i/34);
    const x=aim.x,y=aim.y+Math.sin(i*.26-p*13)*(3+i*.15);
    ctx.fillStyle=i%4===0?'#bdc3a7':'#d8dbbc';
    ctx.fillRect(Math.round(x),Math.round(y),5,3+(i%3));
    if(i%5===0){
      ctx.strokeStyle='#a8b298';ctx.strokeRect(Math.round(x),Math.round(y)-2,3,7);
    }
  }
}

function earthDome(ctx,p,{target}) {
  const rise=clamp01(p*3);
  ctx.translate(target.anchors.foot.x,target.anchors.foot.y-FLOOR);
  for(let i=0;i<9;i++) {
    const x=-27+i*6, h=(14+20*Math.sin(i*Math.PI/8))*rise;
    shape(ctx,i%2?'#9e805d':'#785b45',[[x-4,FLOOR],[x-3,FLOOR-h],[x+2,FLOOR-h-4],[x+6,FLOOR]]);
  }
}

function earthSlab(ctx,p) {
  const h=49*clamp01(p*4),x=89;
  shape(ctx,'#5c4739',[[x-10,FLOOR],[x+9,FLOOR-h],[x+25,FLOOR-h+4],[x+7,FLOOR]]);
  shape(ctx,'#a88962',[[x-10,FLOOR],[x+9,FLOOR-h],[x+19,FLOOR-h+1],[x+2,FLOOR]]);
  shape(ctx,'#735941',[[x+8,FLOOR-h*.8],[x+8,FLOOR-h*.5],[x+3,FLOOR-h*.46],[x,FLOOR-h*.22],[x+5,FLOOR-h*.52]]);
}

function boneWeapon(ctx,motion,p,poses) {
  const body=poses.caster.anchors;
  const {x,y}=motion.skillId==='larch_dance'?body.torso:
    motion.skillId==='willow_dance'?(body.elbow??body.hand):body.hand;
  const extend=clamp01((p-.1)*5);
  if(poses.caster.authoredPose && motion.skillId!=='larch_dance'){
    const tip=body.tip??body.hand;
    ctx.strokeStyle='#f7ecd0';ctx.lineWidth=1;
    const glints=motion.skillId==='clematis'?4:2;
    for(let i=0;i<glints;i++){
      const t=(p*2+i/glints)%1,v=along({x,y},tip,t);
      ctx.beginPath();ctx.moveTo(v.x-3,v.y+2);ctx.lineTo(v.x+2,v.y-2);ctx.stroke();
    }
    return;
  }
  if(motion.skillId==='larch_dance'){
    // The ribs erupt from all sides of the body as it spins.
    for(let i=0;i<9;i++){
      const angle=i*Math.PI*2/9+p*9;
      shape(ctx,'#ede3c6',[[x+Math.cos(angle-.2)*7,y+Math.sin(angle-.2)*9],
        [x+Math.cos(angle)*27*extend,y+Math.sin(angle)*27*extend],[x+Math.cos(angle+.2)*7,y+Math.sin(angle+.2)*9]]);
    }
  } else if(motion.skillId==='clematis'){
    const tip=x+7+32*extend;
    shape(ctx,'#867c78',[[x+4,y-6],[tip,y-2],[x+5,y+9]]);
    shape(ctx,'#f3e9cb',[[x+3,y-7],[tip,y-2],[x+7,y+4]]);
    for(let i=0;i<4;i++)shape(ctx,'#aa9e8b',[[x+7+i*5,y-6+i],[x+11+i*5,y-4+i*.5],[x+10+i*5,y+4-i]]);
  } else {
    const angle=Math.sin(p*19)*(motion.skillId==='willow_dance'?1.1:.35);
    ctx.translate(x+7,y);ctx.rotate(angle);
    const len=motion.skillId==='willow_dance'?17:24;
    shape(ctx,'#c0b6a1',[[0,-2],[len+7,0],[1,4]]);
    shape(ctx,'#f3e9d4',[[0,-3],[len+7,0],[1,1]]);
    if(motion.skillId==='willow_dance')shape(ctx,'#e5ddc6',[[-8,8],[-19,15],[-5,12]]);
  }
}

function goldenArrow(ctx,motion,p,{caster,target}) {
  const shot=motion.shots[0]??{from:.12,at:motion.contacts[0]?.at??.36};
  if(p<shot.from || p>shot.at)return;
  const progress=clamp01((p-shot.from)/(shot.at-shot.from));
  const c=caster.anchors;
  const start=shot.origin??={...(motion.skillId==='spider_bow'?(c.bowHand??c.tip??c.hand):(c.mouth??c.face))};
  const {x,y}=along(start,target.anchors.torso,progress);
  if(motion.skillId==='spider_bow'){
    ctx.strokeStyle='#e8e4cb';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.quadraticCurveTo((start.x+x)/2,(start.y+y)/2+12*(1-progress),x,y);ctx.stroke();
  }
  const length=motion.skillId==='spider_bow'?29:12;
  shape(ctx,'#74502f',[[x-length,y+1],[x-5,y-2],[x-5,y-4],[x+7,y],[x-5,y+4],[x-5,y+2]]);
  shape(ctx,'#ebc24e',[[x-length,y],[x-4,y-2],[x+6,y],[x-2,y+1]]);
}

function toadMouth(ctx,p) {
  const depth=clamp01(p*2.5);
  for(let i=0;i<12;i++){
    const x=i*21,w=12+Math.sin(p*10+i)*4;
    const top=32+(8+i%3*4)*depth;
    shape(ctx,'#762f49',[[x-2,28],[x+23,28],[x+16,top+w],[x+5,top+5]]);
    shape(ctx,'#ca7383',[[x,28],[x+15,28],[x+12,top+w-4],[x+7,top]]);
    shape(ctx,'#93465a',[[x-3,115],[x+6,112-w*depth],[x+16,108-w*.7*depth],[x+23,115]]);
  }
}

const effects={amaterasu:blackFlames,crow_genjutsu:crows,tsukuyomi:genjutsuMoon,twin_rashomon:rashomon,
  bracken,clematis_vine:boneVine,toad_mouth:toadMouth,ogre_flute:fluteOgres,dream_flute:fluteChains,
  earth_dome:earthDome,earth_slab:earthSlab,spider_rain:spiderRain,ogre_spirit:ogreSpirit};

export function drawSoundEnemyEffect(ctx,motion,p,poses) {
  const effect=effects[motion.skillId];
  const boneBlade=['camellia_dance','willow_dance','larch_dance','clematis'].includes(motion.skillId);
  const arrow=motion.skillId==='spider_bow' || motion.skillId==='spider_gold';
  if(!effect && !boneBlade && !arrow && motion.skillId!=='spider_armor')return false;
  ctx.save();
  const fade=clamp01(p*6)*clamp01((1-p)*6);
  ctx.globalAlpha*=fade;
  if(effect)effect(ctx,p,poses);
  else if(boneBlade)boneWeapon(ctx,motion,p,poses);
  else if(arrow)goldenArrow(ctx,motion,p,poses);
  else {
    for(let i=0;i<5;i++) {
      const x=poses.caster.anchors.torso.x+Math.cos(i*2.7)*7, y=poses.caster.anchors.torso.y-4+i*3;
      shape(ctx,'#cb983d',[[x-5,y],[x,y-4],[x+6,y],[x,y+4]]);
      ctx.fillStyle='#ffe295';ctx.fillRect(Math.round(x)-2,Math.round(y)-2,4,1);
    }
  }
  ctx.restore();
  return true;
}
