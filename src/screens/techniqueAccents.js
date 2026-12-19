import { clamp01, segment, TAU } from './battleMotion.js';

function stroke(ctx, points, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x,y], index) => index ? ctx.lineTo(Math.round(x),Math.round(y)) : ctx.moveTo(Math.round(x),Math.round(y)));
  ctx.stroke();
}

function fill(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x,y], index) => index ? ctx.lineTo(Math.round(x),Math.round(y)) : ctx.moveTo(Math.round(x),Math.round(y)));
  ctx.closePath();
  ctx.fill();
}

const liquids = ['#2d6085','#478db4','#87c8d9','#d8f0e4'];

function droplet(ctx,x,y,size,colors) {
  fill(ctx,[[x-size,y-1],[x-size/3,y-size/2],[x+size/2,y-size/2],[x+size,y],[x+size/2,y+size/2],[x-size/2,y+size/3]],colors[1]);
  stroke(ctx,[[x-size*.7,y-1],[x+1,y-size*.35],[x+size*.65,y-1]],colors[3]);
}

function launched(ctx,motion,p,caster,target) {
  const id = motion.skillId;
  for (const shot of motion.shots) {
    if (p<shot.from || p>=shot.at+.09) continue;
    const u = segment(p,shot.from,shot.at);
    const mouth = id==='slug_acid' || id==='spider_gold' || id==='water_bullet';
    const start = mouth ? caster.mouth ?? caster.face : caster.hand;
    const x = start.x+(target.torso.x-start.x)*u;
    const lane = (shot.index%3-1)*3;
    const y = start.y+(target.torso.y+lane-start.y)*u;
    if (p>=shot.at) {
      if (!motion.hit || motion.effect==='evade') continue;
      const f=segment(p,shot.at,shot.at+.09);
      const palette=id==='slug_acid'?['#8ea351','#e7efab']:id==='spider_gold'?['#dba34d','#fbe6a1']:['#8fb8bc','#eaf3db'];
      ctx.fillStyle=palette[0];
      for(let i=0;i<6;i++){
        const a=i*TAU/6+shot.index;
        ctx.fillRect(Math.round(x+Math.cos(a)*(3+9*f)),Math.round(y+Math.sin(a)*(2+7*f)),2,2);
      }
      continue;
    }
    if(id==='slug_acid' || id==='water_bullet'){
      const colors=id==='slug_acid'?['#5f733e','#93ad60','#bfcc77','#e3e99c']:liquids;
      droplet(ctx,x,y,id==='slug_acid'?8:12,colors);
      droplet(ctx,x-10,y+2,4,colors);
    } else if(id==='spider_gold'){
      fill(ctx,[[x-10,y+2],[x-4,y-2],[x+5,y],[x-4,y+3]],'#d29b40');
      stroke(ctx,[[x-6,y],[x+3,y]],'#ffdf83');
    } else {
      // Three visible levels separate finger phalanges from a single thrown kunai.
      for(let i=-1;i<=1;i++){
        const dy=i*(1+u*2);
        stroke(ctx,[[x-5,y+dy],[x+2,y+dy]],'#827b71',2);
        stroke(ctx,[[x-5,y+dy-1],[x+2,y+dy-1]],'#f3ebd5');
      }
    }
  }
}

function waterTechnique(ctx,m,p,c,t) {
  const at=m.contacts[0]?.at ?? m.shots[0]?.at ?? .34;
  const progress=segment(p,.06,at);
  const fade=1-segment(p,at+.07,at+.32);
  if(!progress || !fade) return;
  ctx.globalAlpha*=fade;
  if(m.skillId==='haku_water'){
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      const travel=clamp01(progress*1.25-(i%3)*.1);
      const dx=Math.cos(a),dy=Math.sin(a);
      const x=t.torso.x+dx*(34-29*travel);
      const y=t.torso.y+dy*(27-22*travel);
      stroke(ctx,[[x+dx*7,y+dy*7],[x,y]],liquids[1],2);
      stroke(ctx,[[x+dx*5,y+dy*5],[x,y]],liquids[3]);
    }
    return;
  }
  const endX=c.hand.x+(t.torso.x-c.hand.x)*progress;
  if(m.skillId==='zabuza_waterfall'){
    const y=t.foot.y-2;
    const wave=[];
    for(let x=c.foot.x;x<=endX;x+=3){
      const crest=(x-c.foot.x)/Math.max(1,endX-c.foot.x);
      wave.push([x,y-4-progress*19*crest-Math.sin(x*.18-p*22)*3]);
    }
    if(wave.length>1){
      fill(ctx,[[c.foot.x,y],...wave,[endX,y]],liquids[1]);
      stroke(ctx,wave,liquids[3],2);
      for(let i=0;i<8;i++)droplet(ctx,endX-(i%3)*3,y-progress*18-(i%4)*4,2,liquids);
    }
    return;
  }
  const spine=[];
  for(let i=0;i<=18;i++){
    const u=i/18, x=c.hand.x+(endX-c.hand.x)*u;
    spine.push([x,c.foot.y-7+(t.torso.y-c.foot.y+7)*u*progress-Math.sin(u*TAU+p*12)*7*u]);
  }
  stroke(ctx,spine,liquids[0],8);
  stroke(ctx,spine,liquids[1],6);
  stroke(ctx,spine,liquids[2],2);
  const [x,y]=spine.at(-1);
  fill(ctx,[[x-7,y-3],[x-11,y-10],[x-2,y-6],[x+4,y-5],[x+13,y-1],[x+7,y+1],[x+11,y+4],[x,y+5]],liquids[1]);
  stroke(ctx,[[x-6,y-4],[x-1,y-6],[x+5,y-3]],liquids[3]);
  ctx.fillStyle='#f1e6aa';ctx.fillRect(Math.round(x+2),Math.round(y-3),2,2);
}

function scrolls(ctx,p,c) {
  const spread=Math.sin(Math.PI*segment(p,.03,.75));
  for(const side of [-1,1]){
    const endX=c.hand.x+side*(6+13*spread),endY=c.hand.y-6-13*spread;
    stroke(ctx,[[c.hand.x,c.hand.y],[endX-side*6,endY+11],[endX+side*2,endY+5],[endX,endY]],'#765842',5);
    stroke(ctx,[[c.hand.x,c.hand.y],[endX-side*6,endY+11],[endX+side*2,endY+5],[endX,endY]],'#eadab0',3);
    ctx.fillStyle='#984d3e';ctx.fillRect(Math.round(endX)-3,Math.round(endY)-2,6,3);
  }
}

function drill(ctx,p,c,id) {
  const r=c.torso;
  for(let i=0;i<4;i++){
    const x=r.x+(i-2)*6, height=4+i*2;
    const curve=[];
    for(let j=0;j<=8;j++){
      const a=j*Math.PI/8+p*36;
      curve.push([x+Math.cos(a)*4,r.y+Math.sin(a)*height]);
    }
    stroke(ctx,curve,id==='spiked_boulder'?'#958e76':'#b6c4ca',2);
    if(id==='spiked_boulder'){
      const [ex,ey]=curve[0];fill(ctx,[[ex,ey],[ex-4,ey-1],[ex-6,ey-6]],'#e6dfc3');
    }
  }
}

function waterShark(ctx,p,c,t) {
  const travel=segment(p,.09,.40),fade=1-segment(p,.44,.65);
  if (!travel || !fade) return;
  ctx.globalAlpha*=fade;
  const x=c.hand.x+(t.torso.x-c.hand.x)*travel,y=c.hand.y+(t.torso.y-c.hand.y)*travel;
  ctx.translate(Math.round(x),Math.round(y));
  const tail=Math.round(4*Math.sin(p*38));
  fill(ctx,[[-24,tail-8],[-18,tail-2],[-8,-4],[-5,-13],[2,-5],[10,-4],[19,1],[10,3],[13,5],[2,6],[-2,10],[-5,5],[-16,3],[-24,tail+8],[-22,tail]],liquids[0]);
  fill(ctx,[[-19,tail],[-5,-4],[-4,-9],[0,-3],[8,-2],[16,1],[7,3],[-4,3]],liquids[1]);
  stroke(ctx,[[-16,tail],[-3,1],[6,0],[12,1]],liquids[2],2);
  ctx.fillStyle='#f6f2c2';ctx.fillRect(8,-2,2,1);
}

function mire(ctx,p,t) {
  const radius=Math.round(33*segment(p,.04,.41)*(1-segment(p,.75,.98)));
  if(radius<1)return;
  const {x,y}=t.foot;
  for(const [fraction,color] of [[1,'#59483b'],[.78,'#967b55'],[.58,'#68543f']]){
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y-1,radius*fraction,Math.max(1,radius*.16*fraction),0,0,TAU);ctx.fill();
  }
  for(let i=0;i<5;i++){
    const dx=(i-2)*radius*.27,bubble=(i*.21+p*1.6)%1;
    stroke(ctx,[[x+dx-2,y-1],[x+dx,y-2-Math.sin(bubble*Math.PI)*5],[x+dx+2,y-1]],'#b1966a');
  }
}

function sleepFeathers(ctx,p,t) {
  for(let i=0;i<22;i++){
    const drift=(p*.9+i*.107)%1;
    const x=Math.round(t.torso.x-45+(i*17)%87+Math.sin(drift*8+i)*5);
    const y=Math.round(t.head.y-30+drift*76);
    fill(ctx,[[x-3,y+2],[x-2,y-1],[x+2,y-4],[x+4,y-4],[x+3,y],[x,y+2]],'#f1eddb');
    stroke(ctx,[[x-4,y+4],[x+2,y-2]],'#a9a0ad');
  }
}

function oilFlame(ctx,p,c,t,oilMouth) {
  const reach=segment(p,.08,.36),fade=1-segment(p,.55,.8);
  if(!reach||!fade)return;
  ctx.globalAlpha*=fade;
  const mouth=oilMouth??c.face;
  if(oilMouth && p>.12 && p<.49){
    stroke(ctx,[[c.face.x,c.face.y+3],[(c.face.x+mouth.x)/2,c.face.y+1],[mouth.x+5,mouth.y]],'#ee7838',3);
  }
  for(let i=1;i<=19;i++){
    const u=i/19, f=u*reach;
    const x=mouth.x+(t.torso.x-mouth.x)*f,y=mouth.y+(t.torso.y-mouth.y)*f;
    const size=(2+u*10)*(.75+.25*Math.sin(i+p*37));
    const lit=p>.21+u*.07;
    fill(ctx,[[x-size-4,y+1],[x-6,y-size-3],[x,y-size*.55],[x+size,y],[x+1,y+size*.82]],
      lit?'#dc572c':'#866637');
    if(lit)fill(ctx,[[x-size,y],[x-2,y-size*.6],[x+size*.6,y],[x-2,y+size*.46]],'#ffc954');
  }
}

function dropWeights(ctx,p,c) {
  for(const side of [-1,1]){
    const u=segment(p,side<0?.14:.20,side<0?.52:.59),x=c.foot.x+side*(6+u*17),y=c.foot.y-19+Math.round(17*u*u);
    ctx.fillStyle='#332c2b';ctx.fillRect(Math.round(x)-4,y-3,9,5);
    for(let n=0;n<3;n++){ctx.fillStyle='#9b8f73';ctx.fillRect(Math.round(x)-3+n*3,y-2,2,3);}
    if(u===1){const dx=side*segment(p,.56,.8)*14;stroke(ctx,[[x,y+2],[x+dx*.45,y],[x+dx,y+3]],'#695737');}
  }
}

function waterFangs(ctx,p,t) {
  const u=segment(p,.14,.46),fade=1-segment(p,.52,.76);
  if(!u||!fade)return;
  ctx.globalAlpha*=fade;
  for(let i=0;i<6;i++){
    const angle=i*TAU/6, start=t.foot;
    const x=start.x+Math.cos(angle)*23,y=start.y+Math.sin(angle)*5;
    const tipX=x+(t.torso.x-x)*u,tipY=y+(t.torso.y-8-y)*u;
    fill(ctx,[[x-3,y],[x-6,y-6*u],[tipX,tipY],[x+6,y-9*u],[x+4,y]],liquids[1]);
    stroke(ctx,[[x-2,y],[x-3,y-6*u],[tipX,tipY]],liquids[3]);
  }
}

function sealMarks(ctx,p,t,release) {
  const v=segment(p,.18,.48)*(1-segment(p,.65,.87));
  if(v<=0)return;
  for(let i=0;i<5;i++){
    const a=i*TAU/5-Math.PI/2,extent=release?4+10*v:12-6*v;
    const x=t.torso.x+extent*Math.cos(a),y=t.torso.y+extent*Math.sin(a);
    stroke(ctx,[[x-2,y+1],[x-3,y-2],[x,y-3],[x+2,y],[x,y+1]],release?'#f4c763':'#57395b',2);
  }
}

export function drawTechniqueAccent(ctx,m,p,poses) {
  const id=m.skillId,c=poses.caster.anchors,t=poses.target.anchors;
  let ownsProjectile=true;
  ctx.save();
  if(id==='water_shark')waterShark(ctx,p,c,t);
  else if(id==='water_fang_bullet')waterFangs(ctx,p,t);
  else if(id==='underworld_swamp')mire(ctx,p,t);
  else if(id==='temple_sleep')sleepFeathers(ctx,p,t);
  else if(id==='toad_oil_flame')oilFlame(ctx,p,c,t,m.oilMouth);
  else if(id==='dragon_fire')oilFlame(ctx,p,c,t);
  else if(['water_bullet','slug_acid','finger_bullets','spider_gold'].includes(id)) launched(ctx,m,p,c,t);
  else if(['zabuza_waterfall','zabuza_dragon','haku_water'].includes(id)) waterTechnique(ctx,m,p,c,t);
  else {
    ownsProjectile=false;
    if(id==='kancho' && m.casterActor===1 && p>.06 && p<.72){
      const {x,y}=c.hand;
      fill(ctx,[[x-1,y+1],[x+7,y-5],[x+19,y-8],[x+11,y-1],[x+7,y]],'#293341');
      stroke(ctx,[[x+7,y-3],[x+16,y-7]],'#c6d3d5');
      fill(ctx,[[x-3,y],[x,y-1],[x+3,y+6],[x,y+8]],'#ecdbb2');
    }
    if(id==='remove_weights' && p>.05&&p<.9)dropWeights(ctx,p,c);
    if(id==='five_element_seal'||id==='five_element_release')sealMarks(ctx,p,t,id==='five_element_release');
    if(id==='nervous_shock' && p>.32 && p<.78){
      const {x,y}=t.torso;
      for(let i=0;i<4;i++){
        const dx=i%2?9:-9,dy=i<2?-14:15;
        stroke(ctx,[[x,y],[x+dx*.4,y+dy*.4],[x+dx*.4+Math.sin(37*p+i)*4,y+dy*.66],[x+dx,y+dy]],'#88e2c7');
      }
    }
    if(id==='needle_jizo' && p>.06 && p<.82){
      const growth=segment(p,.06,.45)*(1-segment(p,.67,.82));
      for(let i=0;i<18;i++){
        const a=(.68+i/17*1.65)*Math.PI, endX=c.head.x+Math.cos(a)*31*growth,endY=c.head.y+14+Math.sin(a)*29*growth;
        fill(ctx,[[c.head.x-4,c.head.y],[endX,endY],[c.head.x+5,c.head.y+6]],i%2?'#e4ddd4':'#ada4a5');
      }
    }
    const pill={spinach_pill:'#8bb251',curry_pill:'#e8be4d',chili_pill:'#e76d4c'}[id];
    if(pill && p>.06 && p<.53){
      const v=segment(p,.08,.36),x=Math.round(c.hand.x+(c.face.x-c.hand.x)*v),y=Math.round(c.hand.y+(c.face.y+2-c.hand.y)*v);
      ctx.fillStyle='#383028';ctx.fillRect(x-3,y-2,6,5);ctx.fillStyle=pill;ctx.fillRect(x-2,y-1,4,3);
    }
    if(id==='twin_dragons' && p>.03 && p<.73)scrolls(ctx,p,c);
    if(m.motionKind==='drill' && p>.14 && p<.68)drill(ctx,p,c,id);
    if(id==='eat_snack' && p>.1 && p<.65){
      const raised=segment(p,.1,.36);
      const x=c.hand.x+(c.face.x-c.hand.x)*raised,y=c.hand.y+(c.face.y+2-c.hand.y)*raised;
      fill(ctx,[[x-3,y+3],[x-3,y],[x,y-4],[x+3,y],[x+3,y+3]],'#e5d7b0');
      ctx.fillStyle='#484739';ctx.fillRect(Math.round(x)-1,Math.round(y)+1,2,3);
    }
  }
  ctx.restore();
  return ownsProjectile;
}
