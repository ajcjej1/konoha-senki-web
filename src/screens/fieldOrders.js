import { activeWatch, watchCells, watchCost, watchAvailable, watchLimit } from '../core/formation.js';
import { controlPosts } from '../core/squadMatch.js';
import { pointGoal, roundLimit } from '../data/squadMatch.js';
import { exposureText, riskAt } from '../core/fieldPlanning.js';
import { BATTLE_TILE_HEIGHT as H, BATTLE_TILE_WIDTH as W } from './battleDeployment.js';
import { ACTORS } from '../data/actors.js';

const colors={player:'#39dcff',enemy:'#ff795d',neutral:'#ffdd71'};
const directions=['↑','→','↓','←'];
const ends=['上','右','下','左'];
const postColor=p=>colors[p.side??'neutral'];
function highlight(ctx,p,fill,line) {
  ctx.fillStyle=fill;
  ctx.fillRect(p.x*W+1,p.y*H+1,W-2,H-2);
  ctx.strokeStyle=line;
  ctx.lineWidth=1;
  ctx.strokeRect(p.x*W+1.5,p.y*H+1.5,W-3,H-3);
}

export function drawOrderTiles(ctx,battle,grid,watchFace) {
  ctx.save();
  if (grid) for (const row of grid.values()) {
    const shade=row.alerts.length || row.foes.length>1 ? '#cf77ff' : row.direct?'#ff4533':'#ffb329';
    const x=row.x*W, y=row.y*H;
    if (battle.mode!=='move') {
      ctx.fillStyle=shade+'45';
      ctx.fillRect(x,y,W,H);
    }
    // Corner marks preserve the walkable tile colour and the impact diamond.
    ctx.fillStyle=shade;
    ctx.strokeStyle='#412539';
    ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(x+1,y+1); ctx.lineTo(x+9,y+1); ctx.lineTo(x+1,y+9);
    ctx.closePath();ctx.fill();ctx.stroke();
    if (row.foes.length>1 || row.alerts.length) {
      ctx.fillStyle='#fff';ctx.fillRect(x+2,y+2,2,2);
    }
  }
  for(const p of controlPosts(battle)) {
    const ink=postColor(p);
    for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      highlight(ctx,{x:p.x+dx,y:p.y+dy},ink+'19',ink+'bf');
    }
    highlight(ctx,p,ink+'32',ink);
  }
  for (const unit of battle.units) {
    const preview=battle.mode==='watch' && battle.activeUnit===unit;
    if(!preview && !activeWatch(battle,unit))continue;
    const face=preview?watchFace:unit.facing;
    for(const p of watchCells(battle,unit,face)){
      highlight(ctx,p,preview?'#17edcb87':'#1cc7b144','#6dffde');
      ctx.fillStyle='#073f43';ctx.font='bold 12px sans-serif';ctx.textAlign='center';
      ctx.fillText(directions[face],(p.x+.5)*W,p.y*H+12);
    }
  }
  ctx.restore();
}

// Stacked field sprites can hide an entire front or back row. Attach small
// labels to their actual tile, keeping mask groups visually indistinguishable.
export function formationBadges(battle,isHiddenClone,viewWidth,planning) {
  const units=battle.units.filter(u=>u.hp>0 && !u.isMoving && !u.fixed && !(u.size>1) &&
    (u.side==='player'||u.side==='enemy'));
  const labels=[];
  const look=u=>u.visualActorId??u.actorId;
  const masked=new Set(units.filter(u=>isHiddenClone(u)||u.disguiseTurns>0).map(look));
  const left=battle.cameraX??0,right=left+viewWidth;
  for(const u of units) {
    const crowd=units.some(v=>v!==u && v.x===u.x && Math.abs(v.y-u.y)<=2);
    const guarding=activeWatch(battle,u);
    if (!planning && !crowd && !guarding)continue;
    const hidden=masked.has(look(u));
    const hp=hidden?null:Math.min(1,u.hp/u.maxHp);
    const x=(u.x+.5)*W,y=(u.y+.5)*H;
    const side=u.disguisedAsEnemy?(u.side==='enemy'?'player':'enemy'):u.side;
    const word=guarding?'警戒':hidden?ACTORS[look(u)]?.shortName??'忍者':
      u.isClone && u.cloneKind!=='beast'?'分身':u.shortName??ACTORS[look(u)]?.shortName??'忍者';
    const w=Math.max(26,word.length*10+6);
    const boxes=[x+14,x-14-w].map(l=>{
      const clipped=l<left || l+w>right;
      const covers=units.some(v=>v!==u && (v.x+.5)*W>l-6 && (v.x+.5)*W<l+w+6 && v.y>=u.y && v.y<=u.y+2);
      const taken=labels.some(tag=>tag.l!=null && tag.y===y && l<tag.l+tag.w && l+w>tag.l);
      return {l,cost:clipped?4:taken?3:covers?2:0};
    });
    const best=boxes[1].cost<boxes[0].cost?boxes[1]:boxes[0];
    const l=(crowd || guarding) && best.cost===0?best.l:null;
    labels.push({x,y,l,w,hp,word,side});
  }
  return labels;
}

function drawBadges(ctx,labels) {
  ctx.textAlign='center';
  ctx.font='bold 10px sans-serif';
  for (const {x,y,l,w,hp,word,side} of labels) {
    const tint=colors[side];
    if (l!=null) {
      const edge=l>x?l:l+w;
      ctx.fillStyle='#16232b';ctx.fillRect(l,y-8,w,15);
      ctx.fillRect(Math.min(x,edge),y-2,Math.abs(edge-x),4);
      ctx.fillStyle=tint;ctx.fillRect(Math.min(x,edge),y-1,Math.abs(edge-x),2);
      ctx.fillText(word,l+w/2,y+2);
    }
    if (hp==null)continue;
    const start=l==null?x-10:l+2,width=l==null?20:w-4;
    ctx.fillStyle='#10222c';ctx.fillRect(start-1,y+4,width+2,4);
    ctx.fillStyle=hp<.25?'#ffe17e':tint;
    ctx.fillRect(start,y+5,Math.max(1,Math.round(hp*width)),2);
  }
}

export function drawOrderFocus(ctx,battle,step,isHiddenClone,viewWidth,planning) {
  const pair=battle.mode==='target'?battle.prediction?.pincer:step?.strike?.pincer;
  ctx.save();
  if (step) {
    const u=battle.activeUnit;
    ctx.strokeStyle='#082844'; ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo((u.x+.5)*W,(u.y+.5)*H);
    for (const p of step.path)ctx.lineTo((p.x+.5)*W,(p.y+.5)*H);
    ctx.setLineDash([4,3]);ctx.stroke();ctx.strokeStyle='#b7ffff';ctx.lineWidth=1.5;ctx.stroke();
    ctx.setLineDash([]);
    highlight(ctx,step,'#c6ffff66','#fff');
    if (step.strike) highlight(ctx,step.strike,'#ff794b45','#ffb633');
  }
  for(const p of controlPosts(battle)) {
    const x=p.x*W,y=p.y*H;
    ctx.fillStyle='#1c2433';ctx.fillRect(x,y-1,12,13);
    ctx.fillStyle=postColor(p);ctx.font='bold 10px sans-serif';ctx.textAlign='center';
    ctx.fillText(p.name,x+6,y+9);
  }
  if(pair)highlight(ctx,pair,'#ffe9a14d','#ffe455');
  if (battle.phase==='player' && battle.mode!=='busy' && (battle.stage.squadMatch || planning || pair || battle.units.some(u=>u.watch))) {
    drawBadges(ctx,formationBadges(battle,isHiddenClone,viewWidth,planning));
  }
  ctx.restore();
}

export function watchCommand(battle,u) {
  if(!watchAvailable(battle,u))return '';
  const cost=watchCost(u),why=watchLimit(battle,u);
  return '<button type="button" class="gba-menu-item field-watch" id="act-watch" '+(why?'disabled':'')+
    '>警戒<small>'+(why || (cost.hp?cost.hp+' 体':cost.chakra+' 查'))+'</small></button>';
}
export function watchPanel(battle,face,viewWidth) {
  const u=battle.activeUnit;
  const count=watchCells(battle,u,face).length;
  const cost=watchCost(u);
  const dock=(u.x+.5)*W-battle.cameraX<=viewWidth/2?'right':'left';
  return '<div class="gba-panel watch-panel" data-dock="'+dock+'" id="watch-panel">'+
    '<strong>警戒 · 朝'+ends[face]+' · '+count+' 格</strong>'+
    '<div class="watch-compass">'+directions.map((d,i)=>'<button type="button" data-watch-face="'+i+
      '" aria-pressed="'+(face===i)+'" aria-label="朝'+ends[i]+'警戒">'+d+'</button>').join('')+'</div>'+
    '<p>拦停首个踏入的敌人，扣其 9% 体力，最多 48。敌人仍可出招。</p>'+
    '<div class="watch-actions"><button type="button" id="watch-cancel">取消</button>'+
    '<button type="button" id="watch-confirm" '+(count?'':'disabled')+'>'+
      (count?'布防 · '+(cost.hp?cost.hp+' 体':'1 查'):'此处被挡')+'</button></div></div>';
}

export function planReport(battle,grid,step) {
  if (!grid)return '';
  const at=step??battle.cursor;
  const risk=exposureText(riskAt(grid,at));
  const action=step?.strike;
  const attack=action && action.skill+' · '+action.angle+action.name+' '+action.damage+
    '（'+action.accuracy+'%）'+(action.pincer?'含夹击 +'+action.pincer.damage:'')+
    (action.bonus?'含追伤 +'+action.bonus:'');
  const options=step?[step.steps+' 步 · '+step.chakra+' 查'+(step.available?'，可取阵 +'+step.available:''),
    step.order,attack||step.option||'暂无推荐攻击'].filter(Boolean).join('　'):
    '<span class="plan-direct">◤ 原地可打</span>　<span class="plan-after">◤ 移动后</span>　<span class="plan-cross">◤ 多人或预警</span>';
  return '<div class="gba-panel field-report" id="field-report" role="status"><div><div>'+options+
    '</div><div>'+(step?'落点':'光标')+' · '+risk+'</div></div>'+
    (step?'<button type="button" id="plan-go">确认移动</button>':'')+'</div>';
}

export function matchBar(battle,preview) {
  if (!battle.stage.squadMatch)return '';
  const board=preview?.board??battle;
  const table=battle.tactical.control;
  const fields=controlPosts(board);
  const label=p=>'<span class="post-'+(p.side??'tie')+'">'+p.name+' '+p.player+'∶'+p.enemy+'</span>';
  return '<div class="squad-score" id="squad-score" role="status">'+
    '<b>我 '+table.player+' ∶ '+table.enemy+' 敌</b><small>'+battle.round+'/'+roundLimit+
    ' 轮 · '+pointGoal+' 分</small><div>'+(preview?'<em>试走</em>':'')+fields.map(label).join('')+'</div></div>';
}
