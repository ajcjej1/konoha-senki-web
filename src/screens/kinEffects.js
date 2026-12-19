// A silent needle leads. A second needle carries a small brass bell on a wire.
export function drawWiredSenbon(ctx, sx, sy, tx, ty, progress) {
  const angle=Math.atan2(ty-sy,tx-sx);
  ctx.save();
  for(let i=0;i<2;i++) {
    const t=Math.max(0,Math.min(1,(progress-i*.16)*1.2));
    const x=sx+(tx-sx)*t, y=sy+(ty-sy)*t+(i?3:-2);
    if (!t) continue;
    ctx.save();
    if (i) {
      ctx.strokeStyle='rgba(212,219,208,.72)';
      ctx.lineWidth=.65;
      ctx.beginPath();ctx.moveTo(sx,sy);
      ctx.quadraticCurveTo((sx+x)/2,(sy+y)/2+4,x,y);ctx.stroke();
    }
    ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle='#344353';ctx.fillRect(-10,0,13,2);
    ctx.fillStyle='#e5f6ff';ctx.fillRect(-9,0,14,1);
    if(i) {
      ctx.fillStyle='#77532b';ctx.fillRect(-9,1,5,5);
      ctx.fillStyle='#f5d375';ctx.fillRect(-8,1,3,3);
      if(t>.7){ctx.strokeStyle='#ecce82';ctx.lineWidth=1;ctx.beginPath();ctx.arc(-7,3,5+t*3,-1,.85);ctx.stroke();}
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawLinkedShadows(ctx,battle) {
  const link=battle.exam.shadowLink;
  const kin=battle.units.find(u=>u.side==='enemy');
  const pin=battle.exam.marks.find(m=>m.label==='线');
  if (!pin && !link) return;
  const foot=u=>[((u.renderX??u.x)+.5)*32,((u.renderY??u.y)+1)*16-2];
  const end=foot(kin);
  ctx.save();
  if (pin) {
    const [px,py]=foot(pin);
    ctx.strokeStyle='#cdc5a7';ctx.lineWidth=.85;
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(...(link?.wireEnd ? foot(link.wireEnd) : end));ctx.stroke();
    ctx.fillStyle='#d5b459';ctx.fillRect(px-2,py-2,4,4);
  }
  if (link) {
    const start=foot(battle.units.find(u=>u.id===link.owner));
    const path=battle.shadowReach!=null && pin ? [start,foot(pin),end] : [start,end];
    const fraction=battle.shadowReach??1;
    ctx.lineCap='round';ctx.lineWidth=3;ctx.strokeStyle='#292635';ctx.beginPath();ctx.moveTo(...start);
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],t=Math.min(1,Math.max(0,fraction*(path.length-1)-i+1));
      ctx.lineTo(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
      if (t<1) break;
    }
    ctx.stroke();
    if (battle.shadowBow>.35) {
      const [x,y]=end, t=battle.shadowBow-.35;
      ctx.fillStyle='#e1c88f';
      for(let i=0;i<8;i++)ctx.fillRect(x+(i-3.5)*t*9,y-30+Math.abs(i-3)*t*8-5*Math.sin(t*5),2,2);
    }
  }
  ctx.restore();
}
