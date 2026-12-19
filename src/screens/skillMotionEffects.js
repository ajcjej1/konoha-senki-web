import { clamp01, segment, TAU } from './battleMotion.js';

const point=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function line(ctx,points,color,width=1) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));
  ctx.stroke();
}
function loop(ctx,x,y,rx,ry,color,width=1) {
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);ctx.stroke();
}
function flecks(ctx,x,y,t,colors,radius=15) {
  for(let i=0;i<10;i++) {
    const a=i*2.4, distance=radius*(.2+t)*(i%2?.68:1);
    ctx.fillStyle=colors[i%colors.length];ctx.fillRect(Math.round(x+Math.cos(a)*distance),Math.round(y+Math.sin(a)*distance),2,2);
  }
}

function sand(ctx,m,p,c,t) {
  const id=m.skillId,self=['sand_armor','sand_shield','shukaku_shield'].includes(id);
  const falling=id==='sand_shower',wave=['sand_tsunami','giant_sand_burial'].includes(id);
  const destination=self?c.foot:t.foot;
  const amount=segment(p,.07,.40)*(1-segment(p,.68,.92));
  if(id==='sand_arm'){
    const tip=point(c.hand,t.torso,segment(p,.10,.38)*(1-segment(p,.56,.81)));
    line(ctx,[[c.hand.x,c.hand.y],[tip.x,tip.y]],'#a07549',7);
    for(let i=-1;i<=1;i++)line(ctx,[[tip.x-3,tip.y],[tip.x+2,tip.y+i*3],[tip.x+6,tip.y+i*4]],'#d4af72',2);
    return;
  }
  if(id==='sand_shuriken'){
    for(let i=0;i<2;i++){
      const at=m.contacts[i]?.at??(.34+i*.13),flight=segment(p,at-.22,at);
      if(flight===0||flight===1)continue;
      const v=point(c.hand,t.torso,flight);
      for(let n=0;n<3;n++){
        const a=p*43+n*TAU/3;
        line(ctx,[[v.x,v.y],[v.x+Math.cos(a)*7,v.y+Math.sin(a)*7]],'#ceab70',3);
      }
    }
    return;
  }
  if(id==='sand_spikes'){
    for(let i=-2;i<=2;i++){
      const tip=point(c.hand,t.torso,amount);
      line(ctx,[[c.hand.x,c.hand.y+i*2],[tip.x,tip.y+i*3]],i%2?'#bd965f':'#d7ba88',3);
    }
    return;
  }
  for(let i=0;i<(wave?78:48);i++){
    const n=i*2.399,cycle=(p*1.8+i*.113)%1;
    let x,y;
    if(falling){
      x=t.torso.x+Math.sin(n)*26;y=29+cycle*(destination.y-29);
    }else if(wave){
      const pos=point(c.foot,destination,clamp01(cycle+.15));
      x=pos.x+Math.sin(n)*8;y=pos.y-(5+18*Math.sin(cycle*Math.PI))*Math.abs(Math.sin(n))*amount;
    }else {
      const height=self?c.foot.y-c.head.y:t.foot.y-t.head.y;
      x=destination.x+Math.cos(n+p*7)*(self?15:19)*(1-.3*cycle);
      y=destination.y-amount*cycle*height;
    }
    ctx.fillStyle=['#8a623d','#c19557','#e6c68a'][i%3];
    if(amount>.02)ctx.fillRect(Math.round(x),Math.round(y),wave?4:3,2);
  }
}

function groundLine(ctx,m,p,c,t) {
  const from=c.foot,to=t.foot,reach=segment(p,.07,.40);
  const tip=point(from,to,reach),shadow=m.motionKind==='shadow';
  const points=[];
  for(let i=0;i<=15;i++){
    const v=point(from,tip,i/15);
    points.push([v.x,v.y-2+Math.sin(i*.64)*Math.sin(Math.PI*i/15)*3]);
  }
  line(ctx,points,shadow?'#282331':'#dbc7aa',shadow?4:2);
  if(shadow){
    if(p>.38)loop(ctx,to.x,to.y-2,10,3,'#282331',2);
    if(m.skillId==='shadow_strangle'&&p>.39){
      const lift=point(to,t.face,segment(p,.39,.56));
      line(ctx,[[to.x,to.y],[to.x-5,t.torso.y],[lift.x,lift.y]],'#342838',3);
    }
  } else {
    const pulse=point(from,to,(p*2.2)%1);
    loop(ctx,pulse.x,pulse.y-2,4,2,'#91f2ed',2);
  }
}

function puppets(ctx,m,p,c,t) {
  if(m.casterActor!==15)return;
  const close=['black_ant','puppet_jutsu'].includes(m.skillId),reach=segment(p,.08,.37);
  const body=point(c.hand,t.torso,reach*(close?.80:.44));
  const x=body.x,y=body.y-3+Math.sin(p*19)*2;
  ctx.fillStyle='#4c392e';ctx.fillRect(x-4,y-9,9,14);
  ctx.fillStyle='#997552';ctx.fillRect(x-3,y-11,6,5);
  for(const side of [-1,1]) {
    const hand={x:x+side*9,y:y+Math.sin(p*20+side)*5};
    line(ctx,[[x,y-5],[x+side*5,y+1],[hand.x,hand.y]],'#5f4939',3);
    line(ctx,[[c.hand.x,c.hand.y+side*2],[(c.hand.x+hand.x)/2,(c.hand.y+hand.y)/2+side*4],[hand.x,hand.y]],'#8dd2ce');
    line(ctx,[[x,y+4],[x+side*3,y+7],[x+side*6,y+7]],'#654f3d',2);
  }
  m.projectileOrigin={x:x+5,y:y-4};
  if(m.skillId==='black_ant' && p>.28 && p<.7) {
    const shut=segment(p,.28,.43)*(1-segment(p,.56,.70));
    for(const side of [-1,1]){
      const at=t.torso.x+side*(18-10*shut);
      line(ctx,[[at,t.torso.y-12],[at+side*4,t.torso.y],[at,t.torso.y+12]],'#665040',4);
    }
  }
}
function gaze(ctx,p,c,pale=false) {
  const s=Math.sin(Math.PI*segment(p,.05,.45));
  if(s>.03){loop(ctx,c.face.x,c.face.y,2+s*2,1+s,pale?'#d5d3f3':'#d77983');ctx.fillStyle=pale?'#faf4ff':'#ffadad';ctx.fillRect(c.face.x,c.face.y,2,1);}
}
function summoning(ctx,p,c,t) {
  const spread=segment(p,.04,.4),x=t.foot.x,y=t.foot.y-1;
  loop(ctx,x,y,28*spread,5*spread,'#39312d',1);
  loop(ctx,x,y,20*spread,3*spread,'#585043',1);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,cx=x+Math.cos(a)*23*spread,cy=y+Math.sin(a)*5*spread;
    line(ctx,[[cx,cy],[cx+Math.cos(a)*3,cy+2],[cx+Math.cos(a)*6,cy+1]],'#403430');
  }
  if(p<.45)flecks(ctx,c.hand.x,c.hand.y,p,['#e3d1ba','#8e7967'],7);
}
function pulses(ctx,p,c,t,origin,color,kind) {
  const a=c[origin],end=t.torso,tick=segment(p,.08,.45);
  for(let i=0;i<3;i++){
    const f=clamp01(tick-i*.13),loc=point(a,end,f);
    if(f>0)loop(ctx,loc.x,loc.y,2+f*4,(kind==='gaze'?3:7)+f*6,color);
  }
}

function trap(ctx,m,p,c,t) {
  if(m.skillId==='water_prison'){
    const power=segment(p,.07,.39);
    for(let i=0;i<3;i++)loop(ctx,t.torso.x,t.torso.y,16*power+i,20*power-i,'#80d8ee',1);
  } else if(m.skillId==='haku_mirrors'){
    for(let i=0;i<5;i++){
      const a=i*TAU/5,x=t.foot.x+Math.cos(a)*28,y=t.foot.y+Math.sin(a)*5;
      const rise=segment(p,.06+i*.025,.37+i*.025)*39;
      line(ctx,[[x-5,y],[x-6,y-rise+5],[x,y-rise],[x+5,y-rise+4],[x+5,y],[x-5,y]],'#b7e9fa',2);
    }
  } else {
    const mid=point(c.face,t.torso,segment(p,.08,.38));
    loop(ctx,mid.x,mid.y,6,9,'#a396b4');loop(ctx,t.torso.x,t.torso.y,13,3,'#b7a4c3');
  }
}

// Returns true when this technique has drawn its projectile or area in full.
export function drawTechniqueBody(ctx,m,p,poses) {
  const k=m.motionKind,c=poses.caster.anchors,t=poses.target.anchors;
  if(!k || p<.035 || p>.96)return false;
  let owns=false;
  ctx.save();
  ctx.globalAlpha*=segment(p,.035,.11)*(1-segment(p,.78,.96));
  switch(k) {
    case 'gaze': case 'crows':
      gaze(ctx,p,c,m.skillId==='byakugan');owns=true;break;
    case 'flute':
      pulses(ctx,p,c,t,c.fluteMouth?'fluteMouth':'face','#bf95ce','sound');owns=true;break;
    case 'sand':
      sand(ctx,m,p,c,t);owns=true;break;
    case 'shadow': case 'threadPalm':
      groundLine(ctx,m,p,c,t);owns=true;break;
    case 'puppet':
      puppets(ctx,m,p,c,t);break;
    case 'bladeStrike':
      if(m.skillId==='shark_skin' && p>.33 && p<.74) {
        const h=c.tip??c.hand;
        for(let i=0;i<7;i++){
          const f=(p*2.8+i*.14)%1,v=point(t.torso,h,f);
          ctx.fillStyle=i%2?'#a9d8ce':'#649eac';ctx.fillRect(v.x,v.y+Math.sin(f*8+i)*4,2,2);
        }
      }
      break;
    case 'summon':
      if(m.skillId!=='twin_rashomon')summoning(ctx,p,c,t);
      owns=true;break;
    case 'liftRock': {
      const flight=segment(p,.22,.45);
      const start={x:c.hand.x,y:c.head.y-7},loc=point(start,t.torso,flight);
      const x=loc.x,y=loc.y-Math.sin(Math.PI*flight)*13,sz=4+12*segment(p,.06,.23);
      if(p<.48){ctx.fillStyle='#70523e';ctx.beginPath();ctx.ellipse(x,y,sz*1.2,sz,0,0,TAU);ctx.fill();
        line(ctx,[[x-sz,y],[x-sz*.5,y-sz*.7],[x,y-sz*.84],[x+sz*.7,y-sz*.35]],'#b99a73',3);}
      owns=true;break;
    }
    case 'channel':
      if(m.skillId==='hidden_mist'){
        for(let i=0;i<15;i++){ctx.fillStyle='rgba(193,218,220,.24)';const x=(i*31+p*28)%240,y=47+(i%5)*12;ctx.fillRect(x-25,y,57,3);}
      }else if(m.skillId==='mind_transfer'){
        line(ctx,[[c.face.x,c.face.y],[(c.face.x+t.face.x)/2,c.face.y-9],[t.face.x,t.face.y]],'#d2acd9');
      }else loop(ctx,c.torso.x,c.torso.y,8+(p*19)%12,4+(p*13)%7,'#8ad4d8');
      break;
    case 'transform':
      if(m.skillId==='harem_jutsu'||m.skillId==='sexy_jutsu'){
        const count=m.skillId==='harem_jutsu'?3:1;
        for(let i=0;i<count;i++){
          const angle=i*TAU/count+p*3,center={x:t.torso.x+Math.cos(angle)*22,y:t.torso.y+Math.sin(angle)*7};
          for(let j=0;j<5;j++){
            const a=j*TAU/5+p*3;
            ctx.fillStyle=j%2?'rgba(242,217,231,.70)':'rgba(237,243,242,.80)';
            ctx.beginPath();ctx.arc(center.x+Math.cos(a)*6,center.y-4+Math.sin(a)*6,4,0,TAU);ctx.fill();
          }
        }
      }
      break;
    case 'trap':
      trap(ctx,m,p,c,t);owns=true;break;
    case 'guard':
      if(m.skillId==='rotation')for(let i=0;i<3;i++)loop(ctx,c.torso.x,c.torso.y+i*4,22+Math.cos(p*13+i)*3,9,'#afd8e6');
      break;
    case 'palmWave':
      if(!m.projectileStyle || ['sound','shuriken'].includes(m.projectileStyle)){
        pulses(ctx,p,c,t,'hand','#bfdaea','sound');owns=true;
      }
      break;
    case 'sleeve':case 'boneWhip':
      if(m.skillId==='demon_chain'){
        const reach=segment(p,.08,.41);
        for(let i=0;i<24*reach;i++){const v=point(c.hand,t.torso,i/23);loop(ctx,v.x,v.y+Math.sin(i*.7+p*5)*2,3,1.5,'#acb7c1');}
        owns=true;
      }
      break;
    case 'cloakArm':
      if(m.skillId!=='fox_arm'){
        const from=c.hand,to=point(from,t.torso,segment(p,.10,.37)*(1-segment(p,.55,.78)));
        line(ctx,[[from.x,from.y],[to.x,to.y]],'#786354',m.skillId==='partial_expansion'?11:6);
        line(ctx,[[from.x,from.y],[to.x,to.y]],'#d0ac8c',m.skillId==='partial_expansion'?8:4);
        loop(ctx,to.x,to.y,m.skillId==='partial_expansion'?7:4,4,'#bd9676',4);
        owns=true;
      }
      break;
  }
  ctx.restore();return owns;
}

export function drawTechniqueContact(ctx,m,contact,age,anchors) {
  if(age<0)return false;
  const k=m.motionKind,{x,y}=anchors.torso,f=clamp01(age/225);
  const hues={
    gaze:['#56223f','#d46b81'],crows:['#211e2c','#777584'],flute:['#be9cca','#795981'],
    shadow:['#302939','#75667f'],threadPalm:['#7cddd8','#d6ffff'],puppet:['#82c5b8','#bfd8c0'],
    sand:['#a77a4e','#e6c387'],ground:['#987654','#cfb18c'],liftRock:['#997b5c','#d0b491'],
    groundForest:['#f1e6c5','#998a77'],boneBurst:['#e6dcc6','#a19280'],boneWhip:['#efe3c6','#a0927b'],
    fingerShot:['#f4ecd9','#a29d92'],bow:['#e7c370','#fff0a8'],sleeve:['#977b9c','#c2a8c2'],
    palmStrike:['#9ce7df','#d9fffa'],wingDive:['#796581','#b29fb7'],grapple:['#997a65','#c8b6a4'],
  };
  const hue=m.skillId==='shark_skin'?['#d4c8b7','#88cdd6']:
    ['ogre_club','rock_strike','rising_palm'].includes(m.skillId)?['#cbaa84','#78614e']:hues[k];
  if(contact.style==='assist'||m.impactArt==='thrust'||!hue)return false;
  ctx.save();ctx.globalAlpha*=1-f;
  if(f<1){
    const center=['ground','groundForest','liftRock'].includes(k)?anchors.foot:{x,y};
    flecks(ctx,center.x,center.y,f,hue,k==='gaze'?6:12);
    if(['gaze','threadPalm','flute','palmStrike'].includes(k))loop(ctx,x,y,2+9*f,2+7*f,hue[1]);
  }
  ctx.restore();return true;
}
