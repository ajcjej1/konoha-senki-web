import { impactHint } from './fieldImpact.js';
import { craterChance } from '../core/fieldImpact.js';
import { SKILLS } from '../data/skills.js';
import { sceneryNames } from '../data/fieldRoutes.js';
import { drawArenaTerrain } from './arenaTerrain.js';
import { BATTLE_TILE_WIDTH as W, BATTLE_TILE_HEIGHT as H } from './battleDeployment.js';

// Stitch the open floor just inside the border. Keep the original texture,
// hit boxes and foreground on the same 32×16 grid. Bake it once per battle.
const floors=new WeakMap();
function board(width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  return ctx;
}

function extendFloor(map, img) {
  const {cutX,cutY,dx,dy}=map.route;
  const width=map.width*W, height=map.height*H;
  const w=width-dx*W, h=height-dy*H;
  const floor=board(width,height);
  if ([55,78,178].includes(map.mapId)) {
    // The stadium and waterfall are continuous panoramas. Preserve both
    // landmarks, then place the interactive rocks at their exact grid cells.
    floor.drawImage(img,0,0,width,height);
    drawArenaTerrain(floor,map.mapId,img,map.route);
    return floor.canvas;
  }
  const paper=board(w,h);
  if (map.mapId===126) {
    // This 11-column board uses the 13-column forest art. Trim the two empty
    // columns at the right rather than scaling its rocks away from their cells.
    paper.drawImage(img,0,0,10*W,h,0,0,10*W,h);
    paper.drawImage(img,12*W,0,W,h,10*W,0,W,h);
  } else paper.drawImage(img,0,0,w,h);
  for (const o of map.route.obstacles) {
    if (o.kind!=='rock') continue;
    if (o.landmark && !o.remaining) {
      paper.drawImage(img,4*W,4*H,W,H*2,o.x*W,o.y*H,W,H*2);
    }
  }
  // Move the water tanks, but paint rock and pillar footprints after extending
  // the floor, so no terrain overlay is repeated at a seam.
  if (map.mapId===79) {
    drawArenaTerrain(paper,map.mapId,img,map.route);
    // Keep both tanks at the original cells. Extend only the clear right
    // parapet and the empty part of the roof below the tanks.
    const split=10*W, roof=10*H;
    for (const [x,sw,dw] of [[0,split,split],[split,w-split,width-split]]) {
      floor.drawImage(paper.canvas,x,0,sw,roof,x,0,dw,roof);
      floor.drawImage(paper.canvas,x,roof,sw,h-roof,x,roof,dw,height-roof);
    }
    return floor.canvas;
  }
  const row=board(width,h);
  const x=(cutX-(map.mapId===47?1:0))*W;
  row.drawImage(paper.canvas,0,0,x,h,0,0,x,h);
  if (dx) {
    const sample = ({14:2,30:7,126:3})[map.mapId] ?? (x/W-1);
    for (let i=0; i<dx; i++) row.drawImage(paper.canvas,sample*W,0,W,h,x+i*W,0,W,h);
    // The western trench crosses the sampled strip but ends before the wing.
    if (map.mapId===126) row.drawImage(paper.canvas,5*W,11*H,dx*W,H,x,11*H,dx*W,H);
  }
  row.drawImage(paper.canvas,x,0,w-x,h,x+dx*W,0,w-x,h);
  const y=(cutY-1)*H;
  floor.drawImage(row.canvas,0,0,width,y,0,0,width,y);
  const grassY=map.mapId===14 ? 11*H : y-H;
  for (let j=0; j<dy; j++) floor.drawImage(row.canvas,0,grassY,width,H,0,y+j*H,width,H);
  floor.drawImage(row.canvas,0,y,width,h-y,0,y+dy*H,width,h-y);
  for (const o of map.route.obstacles) {
    if (o.kind!=='rock' || o.landmark || !o.remaining) continue;
    const [sx,sy]=map.mapId===14 ? [8,3] : map.mapId===126 ? [8,6] : [3,6];
    const size=o.max===1?20:26;
    floor.drawImage(img,sx*W,sy*H,W,2*H,o.x*W+(W-size)/2,(o.y+1)*H-size,size,size);
  }
  if (map.route.southWall) {
    const {y,end}=map.route.southWall;
    for(let i=1;i<end;i++) {
      const px=i*W,py=y*H-3;
      rect(floor,'#423123',px,py,W,17);
      rect(floor,'#99704b',px+1,py+1,W-2,13);
      rect(floor,'#c6a676',px+2,py+4,W-4,9);
      rect(floor,'#f5d699',px,py+1,W,2);
      rect(floor,'#5d4432',px+3,py+7,2,2);
      rect(floor,'#5d4432',px+W-5,py+7,2,2);
    }
  }
  for (let j=0;j<map.height;j++) {
    if (map.terrainRows[j][cutX-1]!==1 || map.terrainRows[j][cutX+dx-1]!==0) continue;
    // A visible plank crossing, matching the extra dry tile in a water row.
    for (let n=0;n<4;n++) {
      const px=(cutX+dx-1)*W+2, py=j*H+n*4;
      floor.fillStyle='#513524';floor.fillRect(px-1,py,30,4);
      floor.fillStyle=n%2?'#af7942':'#bf8b49';floor.fillRect(px,py,28,3);
      floor.fillStyle='#ecd193';floor.fillRect(px,py,28,1);
      floor.fillStyle='#553a2a';floor.fillRect(px+2,py+1,2,2);floor.fillRect(px+24,py+1,2,2);
    }
  }
  return floor.canvas;
}

export function drawBattleFloor(ctx,map,floor) {
  if (!map.route) {
    ctx.drawImage(floor,0,0,map.width*W,map.height*H);
    drawArenaTerrain(ctx,map.mapId,floor);
    return;
  }
  let entry=floors.get(map);
  if (entry?.image!==floor || entry.revision!==map.route.revision) {
    entry={image:floor,revision:map.route.revision,canvas:extendFloor(map,floor)};
    floors.set(map,entry);
  }
  ctx.drawImage(entry.canvas,0,0);
}

function ellipse(ctx,color,x,y,w,h) {
  ctx.fillStyle=color;
  ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
}
function rect(ctx,color,x,y,w,h) {
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
}
// Small pixel silhouettes use the same grid and ground shadow as the field
// actors. The existing forest boulders and rooftop tanks are part of the floor.
function column(ctx,o) {
  const wood=o.kind==='post', height=o.h===2?36:22;
  const [ink,shade,base,light,top]=wood
    ? ['#381f17','#68381e','#995533','#d88c54','#f4c48b']
    : ['#42392f','#736552','#ac9272','#d5bc92','#f6dca7'];
  const w=wood?8:10;
  ellipse(ctx,'#271f2280',1,3,14,4);
  rect(ctx,ink,-w-2,0,2*w+4,5);
  rect(ctx,shade,-w-1,1,2*w+2,3);
  rect(ctx,ink,-w,-height,w*2,height+2);
  rect(ctx,base,-w+1,-height+1,w*2-2,height);
  rect(ctx,light,-w+1,-height+2,3,height-1);
  rect(ctx,shade,w-5,-height+2,4,height-1);
  if (wood) {
    rect(ctx,shade,-2,-height+4,1,height-7);
    rect(ctx,light,1,-height+9,1,6);
    for (const y of [-height+5,-4]) {
      rect(ctx,ink,-w-1,y,2*w+2,4);
      rect(ctx,'#736c59',-w,y+1,w*2-2,2);
      rect(ctx,top,-w+2,y+1,2,1);
    }
  } else {
    rect(ctx,shade,-w+3,-7,5,1);
    rect(ctx,shade,-w+1,-9,3,2);
    rect(ctx,light,-w-1,1,w+1,1);
  }
  rect(ctx,ink,-w-1,-height-1,2*w+2,5);
  rect(ctx,top,-w,-height,w*2,2);
  rect(ctx,light,-w,-height+2,w*2,1);
  rect(ctx,base,-w+4,-height,2*w-7,1);
}

function reef(ctx) {
  ellipse(ctx,'#2a484e88',1,3,15,4);
  for(const [y,x,w] of [[-12,-6,11],[-10,-9,17],[-8,-11,22],[-6,-12,25],[-3,-14,28],[1,-12,25],[3,-9,18]]) {
    rect(ctx,'#243941',x,y,w,4);
    rect(ctx,'#436064',x+1,y+1,w-2,2);
    rect(ctx,'#6b8885',x+1,y+1,Math.floor(w*.63),2);
  }
  for (const [x,y,w] of [[-5,-11,9],[-8,-9,6],[-10,-7,4],[5,-6,5],[-12,-2,4],[-6,-4,5]]) {
    rect(ctx,'#b4c6aa',x,y,w,2);
  }
  rect(ctx,'#dbedd6',-14,4,8,1);
  rect(ctx,'#e6f0dc',9,3,5,1);
}

function vent(ctx) {
  ellipse(ctx,'#4b41374e',0,3,15,4);
  rect(ctx,'#483f38',-12,-13,24,18);
  rect(ctx,'#a59b89',-11,-11,21,14);
  rect(ctx,'#736f67',7,-11,4,15);
  rect(ctx,'#534841',-13,-14,26,5);
  rect(ctx,'#ded5ba',-12,-13,24,2);
  for (const y of [-7,-4,-1]) {
    rect(ctx,'#403e39',-8,y,13,2);
    rect(ctx,'#ded1ad',-8,y,10,1);
  }
}

function ruins(ctx,o) {
  if (o.kind==='tank') {
    ellipse(ctx,'#457987ac',0,0,28,10);
    ellipse(ctx,'#8bc8cc',-3,-2,24,8);
    for (const [x,y,w] of [[-21,0,9],[-12,-6,14],[9,1,6],[21,6,9],[-29,5,5]]) rect(ctx,'#d6f7ee',x,y,w,2);
    return;
  }
  const wood=o.kind==='post',colors=wood?['#68432c','#db9659']:['#525048','#cbc095'];
  ellipse(ctx,'#2619143b',0,2,14,4);
  for (const [x,y,w] of [[-12,1,4],[-8,-3,5],[2,-1,6],[8,3,4],[-3,3,3]]) {
    rect(ctx,colors[0],x,y,w,3);
    rect(ctx,colors[1],x,y,w-2,1);
  }
}

function scenery(ctx,o) {
  if (!o.remaining) {ruins(ctx,o);return;}
  if (o.kind==='post' || o.kind==='pillar') column(ctx,o);
  if (o.kind==='reef') reef(ctx);
  if (o.kind==='vent') vent(ctx);
  if (o.remaining<o.max) {
    ctx.save();
    if (o.kind==='tank') { ctx.translate(-3,-24);ctx.scale(2,2); }
    for (const [x,y] of [[-1,-14],[-2,-12],[-3,-10],[-1,-9],[0,-7],[-1,-5],[1,-8],[3,-9]]) {
      rect(ctx,'#fce6a3',x+1,y,2,3);
      rect(ctx,'#382b25',x,y,2,3);
    }
    if (o.max-o.remaining===2) {
      rect(ctx,'#36271e',-5,-10,3,2);
      rect(ctx,'#36271e',-7,-12,2,3);
    }
    ctx.restore();
  }
  const left=1-o.max*3;
  rect(ctx,'#251d18ed',left-1,3,o.max*6+1,5);
  for (let i=0;i<o.max;i++) {
    rect(ctx,i<o.remaining ? (o.remaining===1?'#ff9954':'#ffdf84') : '#686057',left+i*6,4,5,3);
  }
}

function crater(ctx,mapId,x,y) {
  ctx.save();ctx.translate((x+.5)*W,(y+.5)*H);
  const [rim,shadow,light]=mapId===47 ? ['#a07a49','#4e2e1b','#efbe7c'] :
    [30,14,126].includes(mapId) ? ['#927f49','#3a3a1e','#d3c279'] : ['#897b68','#39312c','#d5c6a6'];
  for (const [a,b,w] of [[-15,-4,4],[10,-6,4],[11,3,5],[-12,5,4],[5,6,4],[-9,-8,3]]) {
    rect(ctx,shadow,a,b,w,2);rect(ctx,light,a,b,w-2,1);
  }
  ellipse(ctx,shadow,0,0,14,7);
  ellipse(ctx,rim,0,0,13,6);
  ellipse(ctx,light,0,1,12,5);
  ellipse(ctx,'#251e18',0,-1,12,5);
  ellipse(ctx,shadow,0,1,9,3);
  rect(ctx,rim,-5,2,6,1);rect(ctx,rim,4,1,3,1);
  for (const a of [-12,-7,6,11]) {
    rect(ctx,shadow,a,3,2,2);
    rect(ctx,light,a+1,5,2,1);
  }
  ctx.restore();
}

function seal(ctx,wait,t) {
  ellipse(ctx,'#122a3cba',0,2,15,7);
  ellipse(ctx,wait?'#939ea1':'#b4ffff',0,0,14,7);
  ellipse(ctx,wait?'#3c484d':'#006899',0,0,12,6);
  ellipse(ctx,wait?'#677676':'#20d5ea',0,0,9,4);
  ellipse(ctx,'#153648',0,0,7,3);
  if (wait) {
    for (let i=0;i<wait;i++) rect(ctx,'#ffeca6',-2*wait+i*4,-1,3,3);
  } else {
    const dy=Math.round(Math.sin(t/320));
    for (let j=-5;j<=5;j++) {
      const r=4-Math.floor(Math.abs(j)*.8);
      rect(ctx,'#083454',-r-1,j-3+dy,2*r+3,1);
      rect(ctx,j<0?'#bbffff':'#42f7ff',-r,j-3+dy,2*r+1,1);
    }
    rect(ctx,'#fff',-1,-6+dy,2,5);
    for (let i=0;i<2;i++) rect(ctx,'#eaffff',i?8:-9,-Math.floor((t/100+i*5)%10),2,2);
  }
}

export function drawFieldObjects(ctx,map,round=1,time=0) {
  const route=map.route;
  if (!route) return;
  for (const {x,y} of route.craters) crater(ctx,map.mapId,x,y);
  for (const o of route.obstacles) {
    ctx.save();
    const base=o.remaining ? o.y+o.h-.5 : o.y+o.h/2;
    ctx.translate((o.x+o.w/2)*W,base*H);
    scenery(ctx,o);
    ctx.restore();
  }
  for (const s of route.seals) {
    ctx.save();ctx.translate((s.x+.5)*W,(s.y+.5)*H);
    seal(ctx,Math.max(0,s.ready-round),time);
    ctx.restore();
  }
}

function guideFor(unit) {
  const rows=[];
  for (const id of unit?.skills??[]) {
    const hint=impactHint(id);
    const chance=craterChance(id);
    if (hint) rows.push('<div>'+SKILLS[id].name+'　'+hint+(chance?' · 塌陷 '+chance+'%':'')+'</div>');
  }
  return rows.length ? '<div class="field-skills"><b>当前角色</b>'+rows.join('')+'</div>' : '';
}

export function showFieldGuide(modal,map,button,unit,stage) {
  const items=[...new Set(map.route.obstacles.map(o=>sceneryNames[o.kind]))].join('、');
  modal.hidden=false;
  modal.innerHTML=`<section class="gba-panel field-guide" role="dialog" aria-modal="true" aria-labelledby="field-heading">
    <header><strong id="field-heading">战场地形　${map.width} × ${map.height}</strong>
      <button type="button" class="gba-panel">返回</button></header>
    ${stage?.squadMatch?'<p><b>小队夺阵</b>阵心算 2，四个邻格各算 1。上栏每阵数字为我方与敌方的当前占领值。双方都行动完才计分，每阵占优方得 1 分，同分不计。分身可以挡路，不能占阵。</p>':''}
    <p><b>◆ 追伤站位</b>走到菱形格，点带 ◆ 的招式选敌。预览的损伤已包含追伤，确认命中才结算。</p>
    ${stage?.squadMatch?`<p><b>推演（V）</b>红角是敌人原地可攻击的格子，橙角是移动后可攻击，紫角表示多人覆盖或招式预警。移动时点亮格可试走，再点确认。</p>
    <p><b>警戒</b>可用时，选方向守住前两排。第一个走进的普通敌人受伤并停步，仍能在原地出招。障碍挡住其后的格子。布防结束行动，隔一回合可再用。</p>
    <p><b>夹击</b>两名本体从上下或左右紧贴夹住对手，近身命中可多扣目标体力上限的 8%，最多 36 点。敌方也能夹击。分身、被定身者和巨型单位无法配合。</p>`:''}
    <p><b>${items}</b>亮格代表耐久。双方都能把对手撞向障碍，耐久归零时再造成一次伤害，原位可以通行。</p>
    <p><b>平地塌陷</b>部分重击命中且未撞上障碍时，有 8%、12% 或 18% 的概率在命中原格砸出凹地。只改变地形。坑内可以走出，进入需要「跳远」。</p>
    ${guideFor(unit)}
    <p><b>蓝色查克拉阵</b>站上后点「吸收」，最多回 2 点，双方共享，3 回合后恢复。吸收后可以出招，不能悔步。</p>
    <p><b>移动回查</b>双方本体移动至少两格可回 1 点，每两回合一次。封穴或被封印时无法回复。${map.terrainRows.some(row=>row.includes(1))?'水面起步或落脚不回查。':''}${map.mapId===47?'躲避吸取和拟影同步移动不会回查。':''}</p>
    <p><b>借力</b>螺旋丸击退 2 格，千鸟贯穿紧靠背后的障碍。柔拳抵墙追伤，痛天脚震裂身旁障碍，火遁对木柱削 2 点耐久。</p>
    <p><b>防守</b>正面迎敌可挡住咒印翼击的推力。替身成功可避开碰撞。地形伤害不随会心或连击次数翻倍。</p>
    <p><b>连携</b>打开「术 · 忍具」换招或连携。地形效果每招只判一次，连携取最后一招，范围技只算主目标。</p>
  </section>`;
  const close=modal.querySelector('button');
  close.onclick=()=>{modal.hidden=true;modal.replaceChildren();button.focus({preventScroll:true});};
  close.onkeydown=event=>{
    if (['Escape','KeyX','KeyK'].includes(event.code)) {event.preventDefault();event.stopPropagation();close.click();}
    if (event.code==='Tab') event.preventDefault();
  };
  close.focus({preventScroll:true});
}
