// The sand binds Sakura's torso and knees; her face and headband stay clear.
export function sandKnots(battle) {
  if(battle.stage.id!==61 || !battle.stage.tactical || battle.stage.free)return 0;
  return Math.max(0,Math.min(2,2-(battle.tactical?.knotsCut??0)));
}

export function boundSakura(battle) {
  return sandKnots(battle)>0 && battle.units.find(u=>u.id==='p_3' && u.hp>0 && u.fixed);
}

export function canFreeSakura(battle,unit) {
  const captive=boundSakura(battle);
  return Boolean(captive && unit?.id==='p_1' && unit.hp>0 && !unit.ended && !unit.bound &&
    Math.abs(unit.x-captive.x)+Math.abs(unit.y-captive.y)===1);
}

export function cutSandKnot(battle,unit) {
  if(!canFreeSakura(battle,unit))return false;
  const captive=boundSakura(battle);
  battle.tactical.knotsCut=(battle.tactical.knotsCut??0)+1;
  if(sandKnots(battle)===0){
    captive.fixed=false;captive.moved=false;captive.ended=false;captive.moveOrigin=null;
    if(captive.bound?.skill==='sand_coffin')delete captive.bound;
  }
  return true;
}

export function sandRescueHint(battle) {
  return '小樱被砂缚定身（剩余 '+sandKnots(battle)+'/2 处结点），请操作鸣人贴近小樱使用【斩开砂缚】解救。';
}

const spritePixels=new WeakMap();
export function rescueSpriteAt(figures,point) {
  for(let i=figures.length-1;i>=0;i--){
    const {unit,x,y,view}=figures[i],{image,sx,w,h,flip}=view;
    const col=Math.floor(point.x-x),row=Math.floor(point.y-y);
    if(col<0 || row<0 || col>=w || row>=h)continue;
    let pixels=spritePixels.get(image);
    if(!pixels){
      const canvas=document.createElement('canvas');
      canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
      if(!canvas.width || !canvas.height)continue;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      pixels=ctx.getImageData(0,0,canvas.width,canvas.height);spritePixels.set(image,pixels);
    }
    if(pixels.data[(row*pixels.width+sx+(flip?w-1-col:col))*4+3]>32)return unit;
  }
}

const grains=['#755237','#a77742','#c69a61','#e5c78b','#f5dfab'];
const bandRows=[[0,0,1,2,0],[0,1,3,4,2],[1,2,4,3,1],[1,3,4,2,1],[1,3,2,2,0],[0,1,2,1,0]];
export function drawSandBinding(ctx,x,y,knots,clock,rear=false) {
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  const tick=Math.floor(clock/120);
  for(const n of knots===2?[0,1]:[1]){
    const h=n?46:36,tilt=n?1:-1;
    if(rear){
      for(let i=0;i<24;i++){
        const cy=h-4+Math.round(Math.sin(i/23*Math.PI)*-4)+Math.round(i/9)*tilt;
        ctx.fillStyle=grains[1];ctx.fillRect(4+i,cy,1,3);
        ctx.fillStyle=grains[(i+tick)%7===0?4:2];ctx.fillRect(4+i,cy,1,1);
      }
      continue;
    }
    for(let i=0;i<23;i++){
      const arc=Math.sin(i/22*Math.PI),cy=h+Math.round(arc*3+(i-11)*.24*tilt);
      const depth=i<2 || i>20?2:3;
      for(let j=0;j<depth;j++){
        ctx.fillStyle=grains[j===depth-1?0:j===0?3:(i+tick)%6===0?4:2];ctx.fillRect(5+i,cy+j,1,1);
      }
    }
    const kx=n?7:23,ky=h+2;
    for(let r=0;r<bandRows.length;r++)for(let c=0;c<5;c++){
      const color=bandRows[r][c];if(color){ctx.fillStyle=grains[color];ctx.fillRect(kx+c-2,ky+r-1,1,1);}
    }
    for(let j=0;j<7;j++){
      const phase=(j*7+tick)%19,side=j%2?1:-1;
      ctx.fillStyle=grains[j%3+1];
      ctx.fillRect(16+side*(9+(j%3))+Math.round(Math.sin(phase*.34)),h+Math.floor(phase*.51)-1,1,1);
    }
  }
  ctx.restore();
}
