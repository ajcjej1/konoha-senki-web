import { sceneryNames } from '../data/fieldRoutes.js';
import { impactProfile } from '../core/fieldImpact.js';
import { BATTLE_TILE_WIDTH as W, BATTLE_TILE_HEIGHT as H } from './battleDeployment.js';

const arrows=['↑','→','↓','←'];
const verbs={push:'撞击',drive:'贯穿',slam:'震裂',burn:'灼烧',pin:'抵墙'};
const collapse=o=>o.kind==='tank'?'爆裂':o.kind==='post'?'断裂':'坍塌';

export function impactHint(id) {
  const p=impactProfile(id);
  if (!p) return '';
  const hint={push:'击退 '+p.steps+' 格', drive:'背后 '+p.steps+' 格内贯穿', slam:'震裂相邻障碍',
    pin:'抵墙追伤', burn:'灼烧相邻障碍'}[p.kind];
  if (id==='curse_wing') return '侧后方击退 2 格 · 正面可防';
  return hint+(p.kind==='burn'?' · 木柱削 2 点':' · 削 '+p.strength+' 耐久');
}

export function impactText(plan) {
  const pieces=[];
  const {obstacle:o,distance,extra}=plan;
  if (distance) pieces.push('击退'+arrows[plan.facing]+distance+'格');
  if (o) {
    const hit=plan.hitExtra;
    pieces.push(verbs[plan.kind]+sceneryNames[o.kind]+(hit?' +'+hit:''));
    if (plan.broken) pieces.push(collapse(o)+(extra>hit?' +'+(extra-hit):''));
    else pieces.push('耐久 '+o.remaining+'→'+(o.remaining-plan.wear));
  }
  if (plan.interrupt) pieces.push('打断蓄力');
  if (plan.distance && !o) pieces.push('落点 ('+plan.to.x+','+plan.to.y+')');
  if (plan.craterChance) pieces.push('原格塌陷 '+plan.craterChance+'%');
  return pieces.join(' · ');
}

export function drawImpactLandings(ctx,spots) {
  ctx.save();
  for (const spot of spots) {
    const x=(spot.x+1)*W-6,y=(spot.y+.5)*H;
    ctx.beginPath();
    ctx.moveTo(x,y-5);ctx.lineTo(x+5,y);ctx.lineTo(x,y+5);ctx.lineTo(x-5,y);ctx.closePath();
    ctx.fillStyle=spot.broken?'#ff6e35':'#ffb941';ctx.fill();
    ctx.strokeStyle='#492817';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#fffada';ctx.fillRect(x-1.5,y-1.5,3,3);
  }
  ctx.restore();
}

export function drawImpactPreview(ctx,plan) {
  if (!plan) return;
  const {from,to,contact,obstacle:o}=plan;
  ctx.save();
  ctx.lineJoin='round';
  if (plan.craterChance) {
    ctx.save();
    ctx.setLineDash([4,2]);ctx.lineWidth=2;ctx.strokeStyle='#ffdb82';
    ctx.beginPath();ctx.ellipse((from.x+.5)*W,(from.y+.5)*H,14,6.5,0,0,2*Math.PI);ctx.stroke();
    ctx.restore();
    if (!plan.distance) {ctx.restore();return;}
  }
  if (o) {
    ctx.strokeStyle=plan.broken?'#ff6537':'#efad3c';
    ctx.lineWidth=3;
    ctx.strokeRect(o.x*W+1,o.y*H+1,o.w*W-2,o.h*H-2);
    ctx.strokeStyle='#fff1bb';ctx.lineWidth=1;
    ctx.strokeRect(o.x*W+1,o.y*H+1,o.w*W-2,o.h*H-2);
  }
  if (plan.distance) {
    ctx.fillStyle='rgba(16,231,220,.38)';
    ctx.fillRect(to.x*W+1,to.y*H+1,W-2,H-2);
    ctx.strokeStyle='#affffd';ctx.lineWidth=1.5;
    ctx.strokeRect(to.x*W+1,to.y*H+1,W-2,H-2);
  }
  const dest=contact||to;
  const dx=Math.sign(dest.x-from.x),dy=Math.sign(dest.y-from.y);
  const x=(dest.x+.5)*W-dx*4,y=(dest.y+.5)*H-dy*2;
  ctx.beginPath();
  ctx.moveTo((from.x+.5)*W+dx*8,(from.y+.5)*H+dy*4);
  ctx.lineTo(x,y);
  ctx.moveTo(x-dx*6-dy*4,y-dy*6+dx*4);
  ctx.lineTo(x,y);ctx.lineTo(x-dx*6+dy*4,y-dy*6-dx*4);
  ctx.strokeStyle='#301d1b';ctx.lineWidth=4;ctx.stroke();
  ctx.strokeStyle=contact?'#ffdb78':'#baffff';ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
}

export function drawImpactEffect(ctx,plan,p,reduceMotion,view) {
  const o=plan.obstacle;
  const water=o?.kind==='tank' && plan.broken;
  const burning=plan.kind==='burn';
  const point=plan.crater?plan.from:plan.contact??plan.to;
  const x=(point.x+.5)*W,y=(point.y+.5)*H;
  ctx.save();
  ctx.globalAlpha=Math.min(1,(1-p)*4);
  if (!reduceMotion && p<.65) {
    const t=p/.65;
    const palette=water?['#eeffff','#80dbf7','#4d9ec1']:
      burning?['#fffb9c','#ff9230','#ef482a']:o?.kind==='post'?['#ffe19f','#b57944','#643c28']:['#f2dfb0','#978878','#483e33'];
    for (let i=0;i<(plan.broken || plan.crater?18:8);i++) {
      const dx=(i%2?1:-1)*(5+(i*13)%26)*t;
      const dy=(4+i%6)*t-(water?95:61)*(1+.08*(i%6))*t*(1-t);
      ctx.fillStyle=palette[i%3];
      ctx.fillRect(Math.round(x+dx),Math.round(y+dy),water?2:3,water?5:3);
    }
  }
  const push=plan.distance?'击退 '+plan.distance+' 格':'';
  const label=plan.crater ? [push,'地面塌陷'].filter(Boolean).join(' · ') :
    (o ? sceneryNames[o.kind]+(plan.broken?collapse(o):' −'+plan.wear+'耐久') : push)+(plan.extra?' 追加 '+plan.extra:'');
  ctx.font='bold 11px sans-serif';
  ctx.textAlign='center';ctx.strokeStyle='#241914';ctx.lineWidth=3;
  ctx.fillStyle=water?'#aaffff':plan.broken?'#ffd17a':'#fff8d8';
  const edge=ctx.measureText(label).width/2+4;
  const px=Math.max(view.x+edge,Math.min(x,view.x+view.w-edge));
  const py=Math.max(view.y+13,y-30-(reduceMotion?0:p*12));
  ctx.strokeText(label,px,py);ctx.fillText(label,px,py);
  ctx.restore();
}
