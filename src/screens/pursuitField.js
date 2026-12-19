export function drawEarthDome(ctx,battle){
  const state=battle.tactical;
  ctx.save();
  for(const wall of state.earthWalls??[]){
    if(wall.hp===0)continue;
    const x=wall.x*32,y=wall.y*16;
    ctx.fillStyle='#4d4035';ctx.fillRect(x,y-2,32,17);
    ctx.fillStyle=wall.panel>=0?'#b99968':'#927b59';ctx.fillRect(x+1,y-4,30,5);
    ctx.fillStyle='#76624a';ctx.fillRect(x+2,y+2,13,5);ctx.fillRect(x+17,y+4,13,5);
    if(wall.panel<0)continue;
    ctx.fillStyle='#302820';ctx.fillRect(x+4,y+11,24,3);
    ctx.fillStyle=wall.weak && state.wallRevealed?'#9be9d2':'#f1c37a';
    ctx.fillRect(x+5,y+12,Math.ceil(22*wall.hp/wall.maxHp),1);
    if(wall.weak && state.wallRevealed){
      ctx.strokeStyle='#bbffeb';ctx.beginPath();ctx.moveTo(x+19,y-3);
      ctx.lineTo(x+12,y+2);ctx.lineTo(x+16,y+5);ctx.lineTo(x+10,y+9);ctx.stroke();
    }
  }
  ctx.restore();
}
