export function drawRoofObstacles(ctx,state) {
  ctx.save();
  for (const p of state.roots??[]) {
    const x=p.x*32,y=p.y*16;
    ctx.fillStyle='#964d36aa';ctx.fillRect(x+1,y+1,30,14);
    ctx.strokeStyle='#fac27d';ctx.beginPath();ctx.moveTo(x+3,y+13);
    ctx.lineTo(x+11,y+7);ctx.lineTo(x+18,y+9);ctx.lineTo(x+27,y+3);ctx.stroke();
  }
  for (const p of state.obstacles) drawInvasionObstacle(ctx,p.kind,p.x*32,p.y*16,p.hp);
  ctx.restore();
}

export function drawInvasionObstacle(ctx,kind,x,y,hp) {
  if (kind==='tree') {
    ctx.fillStyle='#312f20';ctx.fillRect(x+4,y+10,25,5);
    ctx.fillStyle='#6e452a';ctx.fillRect(x+10,y-4,12,17);
    ctx.fillStyle='#b3824b';ctx.fillRect(x+12,y-2,3,15);
    ctx.fillStyle='#57613a';ctx.fillRect(x+2,y-7,26,6);
    ctx.fillStyle='#718950';ctx.fillRect(x+5,y-10,16,4);
  } else {
    ctx.fillStyle='#514437';ctx.fillRect(x+1,y-3,29,16);
    ctx.fillStyle='#a78e66';ctx.fillRect(x+3,y-6,24,5);
    ctx.fillStyle='#78654e';ctx.fillRect(x+4,y+1,11,4);
    ctx.fillRect(x+18,y+6,10,4);
  }
  if (hp==null) return;
  ctx.fillStyle='#2c2620';ctx.fillRect(x+5,y+12,22,3);
  ctx.fillStyle='#e5b967';ctx.fillRect(x+6,y+13,Math.ceil(20*hp/(kind==='tree'?80:70)),1);
}
