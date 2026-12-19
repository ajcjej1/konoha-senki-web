import { arenaFeatures } from '../data/arenaTerrain.js';

const overlays=new Map();
const W=32,H=16;

function moveTanks(ctx, floor,missing) {
  // Mask the old skyline tanks with the adjoining skyline, fence and roof.
  ctx.drawImage(floor,12,0,108,82,120,0,88,82);
  ctx.drawImage(floor,296,0,108,82,208,0,88,82);
  // Preserve the original rivets and leg silhouettes at their new walk-grid footprints.
  for (const [src,cx] of [[124,4*W],[220,9*W]]) {
    if (missing & (cx===4*W ? 1 : 2)) continue;
    const x=cx-W, y=4*H;
    ctx.save();
    const outline=[[3,9],[9,3],[23,0],[44,0],[59,3],[65,8],[65,47],[67,53],[67,78],
      [59,78],[58,67],[45,61],[18,61],[10,68],[9,78],[2,78],[2,54],[4,48]];
    ctx.beginPath();
    for (const [i,[dx,dy]] of outline.entries())
      if(i===0)ctx.moveTo(x+dx,y+dy);else ctx.lineTo(x+dx,y+dy);
    ctx.closePath();ctx.clip();
    ctx.drawImage(floor,src,0,68,80,x,y,68,80);
    ctx.restore();
  }
}

function paintTile(ctx,type,x,y) {
  const px=(x+.5)*W,py=(y+.5)*H;
  ctx.save();ctx.translate(px,py);
  if(type==='pillars') {
    ctx.fillStyle='#69543a';ctx.fillRect(-11,-2,23,7);
    ctx.fillStyle='#ab956e';ctx.fillRect(-9,-17,18,20);
    ctx.fillStyle='#79694e';ctx.fillRect(3,-17,6,20);
    ctx.fillStyle='#c9b38a';ctx.fillRect(-10,-18,20,4);
    ctx.fillStyle='#644f38';ctx.fillRect(-6,-7,6,1);
  } else if(type==='pits') {
    ctx.fillStyle='#8c7149';ctx.beginPath();ctx.ellipse(0,1,14,6,0,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='#523d29';ctx.beginPath();ctx.ellipse(-1,0,11,4,0,0,2*Math.PI);ctx.fill();
  } else if(type==='rocks') {
    ctx.fillStyle='#42635c';ctx.beginPath();ctx.moveTo(-15,5);ctx.lineTo(-9,-3);
    ctx.lineTo(-2,-6);ctx.lineTo(11,-4);ctx.lineTo(15,3);ctx.lineTo(5,6);ctx.closePath();ctx.fill();
    ctx.fillStyle='#97a79b';ctx.fillRect(-7,-4,15,2);
    ctx.fillStyle='#d1dfc9';ctx.fillRect(-13,5,12,1);
  } else {
    ctx.fillStyle=type==='deep'?'rgba(19,77,102,.44)':'rgba(193,210,153,.36)';
    ctx.fillRect(-16,-8,32,16);
    ctx.fillStyle=type==='deep'?'#83bbc7':'#d1dcc0';
    ctx.fillRect(-10,-3,8,1);ctx.fillRect(3,3,7,1);
  }
  ctx.restore();
}

export function drawArenaTerrain(ctx,mapId,floor,route) {
  const features=arenaFeatures[mapId];
  if(!features)return;
  const missing=route?.obstacles.reduce((mask,o)=>o.kind==='tank' && !o.remaining
    ? mask | (o.x===3 ? 1 : 2) : mask,0) ?? 0;
  const key=route ? mapId+'-'+missing : mapId;
  let overlay=overlays.get(key);
  if(!overlay) {
    overlay=document.createElement('canvas');overlay.width=13*W;overlay.height=17*H;
    const paint=overlay.getContext('2d');paint.imageSmoothingEnabled=false;
    if(mapId===79)moveTanks(paint,floor,missing);
    else for(const [type,cells] of Object.entries(features)) {
      if (route && (type==='pillars' || type==='rocks')) continue;
      for(const [x,y] of cells)paintTile(paint,type,x,y);
    }
    overlays.set(key,overlay);
  }
  ctx.drawImage(overlay,0,0);
}
