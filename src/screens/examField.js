import { ACTORS } from '../data/actors.js';
import { drawLinkedShadows, drawWiredSenbon } from './kinEffects.js';
import { MODEL_SHEETS, drawFieldPose, fieldModelFrame } from '../data/directionalModels.js';
import { facingToward } from '../core/combatRules.js';
import { loadBattleImage } from './battleAssets.js';
import { paintGroundShadow } from './stageSprite.js';
import { currentExamStep, examPositions, visibleExamWarning } from '../core/examEncounter.js';

const W = 32, H = 16;
export function drawHairSnare(ctx,x,y){
  const left=x*W,top=y*H;
  ctx.fillStyle='rgba(232,195,109,.28)';ctx.fillRect(left,top,W,H);
  for(let i=0;i<4;i++){
    ctx.strokeStyle=i%2?'#ffea9e':'#896431';ctx.beginPath();
    ctx.moveTo(left+2,top+4+i);ctx.bezierCurveTo(left+10,top+13+i,left+17,top+1+i,left+30,top+8+i);ctx.stroke();
  }
}
const propModels = {
  '鬼鲛': {actor:71}, '赤丸': {model:'akamaru', art: './assets/art/exam-akamaru.png'}, '帕克': {model:'pakkun', art: './assets/art/exam-pakkun.png'},
  '小樱': {actor: 3}, '佐助': {actor: 2}, '乌鸦': {actor: 35},
};

export function examScenery(stage) {
  return (stage.exam?.props ?? []).filter(([label]) => propModels[label]).map(([label,x,y]) => ({label,x,y}));
}
export function drawExamProp(ctx, prop, battle, nowMs) {
  const {art,actor,model} = propModels[prop.label];
  const tpl = ACTORS[actor];
  const hero = battle.units.find(unit => unit.side === 'player' && !unit.isClone && unit.hp > 0);
  const sheet = MODEL_SHEETS[model ?? actor];
  const facing=prop.isMoving?prop.facing:hero?facingToward(prop,hero):2;
  const step = prop.ended ? 0 : prop.isMoving ? Math.floor(nowMs/85)%3 : Math.floor(nowMs/420)%2;
  const frame = sheet && fieldModelFrame(loadBattleImage(sheet),facing,step,false,!prop.isMoving);
  const img = frame?.image || loadBattleImage(art ?? tpl.sprite);
  if (!img?.naturalWidth) return;
  const width = frame?.w ?? (tpl?.isSheet ? Math.floor(img.naturalWidth / 9) : img.naturalWidth);
  const height = img.naturalHeight;
  const x=((prop.renderX??prop.x)+.5)*W, y=((prop.renderY??prop.y)+1)*H;
  ctx.save();
  if (frame) {
    paintGroundShadow(ctx,x,y,y,Math.min(17,Math.max(7,frame.anchors.headBounds.w*.55)));
    drawFieldPose(ctx,frame,x,y);
  }
  else ctx.drawImage(img,0,0,width,height,x-Math.round(width/2),y-height,width,height);
  ctx.restore();
  ctx.save();
  placard(ctx,prop.label,x,y-height-1,'#47522f');
  ctx.restore();
}
function placard(ctx, label, x, y, color) {
  ctx.font = 'bold 9px sans-serif';
  const w = Math.ceil(ctx.measureText(label).width) + 4;
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, y - 9, w, 11);
  ctx.fillStyle = '#fff5ce';
  ctx.fillText(label, x - w / 2 + 2, y);
}

export function drawExamField(ctx,battle) {
  if (battle.fangRush) {
    ctx.save();ctx.strokeStyle='#eef5ef';ctx.lineWidth=2;
    for(const u of [battle.units.find(unit=>unit.side==='enemy'),battle.dogRunner]) {
      if (!u?.isMoving) continue;
      const x=((u.renderX??u.x)+.5)*W,y=((u.renderY??u.y)+.5)*H;
      for(let i=0;i<3;i++) {
        const a=performance.now()/48+i;
        ctx.beginPath();ctx.ellipse(x,y-4-i*5,12-i*2,3,.24,a,a+4.4);ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (battle.stage.exam.shadowDuel) drawLinkedShadows(ctx,battle);
  if (!currentExamStep(battle) && !battle.tactical) return;
  ctx.save();
  for (const {x,y,overlap} of visibleExamWarning(battle)?.cells ?? []) {
    const left = x * W, top = y * H;
    ctx.fillStyle = overlap ? 'rgba(195,42,12,.62)' : 'rgba(163,42,24,.32)';
    ctx.fillRect(left,top,W,H);
    ctx.strokeStyle = 'rgba(255,176,121,.8)';
    ctx.beginPath();
    for(let i=0;i<W;i+=8) {ctx.moveTo(left+i,top+H-2);ctx.lineTo(left+i+6,top+H-8);}
    ctx.stroke();
  }
  for (const {x,y} of battle.exam.hair ?? [])drawHairSnare(ctx,x,y);
  if (battle.examImpact) {
    const {origin,aim,progress} = battle.examImpact;
    const sx=(origin.x+.5)*W, sy=(origin.y+.5)*H;
    const dx=(aim.x-origin.x)*W, dy=(aim.y-origin.y)*H;
    // A short travelling streak shows where a missed strike actually landed.
    if (battle.stage.exam.shadowDuel) {
      drawWiredSenbon(ctx,sx,sy-12,sx+dx,sy+dy,progress);
    } else if (battle.stage.id===48) {
      ctx.save();
      ctx.translate(sx,sy-9);
      ctx.rotate(Math.atan2(dy,dx));
      const length=Math.hypot(dx,dy);
      const double= battle.exam.warning.skill==='extreme_sound_wave';
      ctx.strokeStyle='#c9f2ef';
      ctx.lineWidth=2;
      for(const offset of double?[-5,5]:[0]) for(let i=0;i<3;i++){
        const t=Math.max(0,progress-i*.11);
        ctx.beginPath();
        ctx.ellipse(length*t,offset,3+t*3,4+t*8,0,-Math.PI*.48,Math.PI*.48);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.lineWidth=3;
      ctx.strokeStyle='#f4d995';
      ctx.beginPath();
      ctx.moveTo(sx+dx*Math.max(0,progress-.3),sy+dy*Math.max(0,progress-.3));
      ctx.lineTo(sx+dx*progress,sy+dy*progress);
      ctx.stroke();
    }
  }
  const labels = [...(battle.stage.exam.props ?? []).filter(([label]) => !propModels[label]).map(([label,x,y])=>({label,x,y})),...battle.exam.marks];
  for(const {label,x,y} of labels) {
    const px=(x+.5)*W, py=(y+.5)*H;
    if (label === '坑') {
      ctx.fillStyle='#604a31';ctx.fillRect(px-8,py-3,16,6);
      ctx.fillStyle='#2e2a23';ctx.fillRect(px-6,py-2,12,4);
    } else if (label === '虫') {
      ctx.fillStyle='#2d291e';
      for(const [dx,dy] of [[-5,0],[-1,2],[4,-2],[6,1],[0,-2]]) ctx.fillRect(px+dx,py+dy,2,2);
    } else placard(ctx,label,px,py,'#485338');
  }
  for(const {x,y} of examPositions(battle)) {
    const cx=(x+.5)*W,cy=(y+.5)*H;
    ctx.beginPath();ctx.moveTo(cx,cy-6);ctx.lineTo(cx+12,cy);ctx.lineTo(cx,cy+6);ctx.lineTo(cx-12,cy);ctx.closePath();
    ctx.fillStyle='rgba(255,215,90,.55)';ctx.fill();ctx.strokeStyle='#fff4a6';ctx.lineWidth=1.5;ctx.stroke();
  }
  ctx.restore();
}

export function drawMindTransfer(ctx,{target,progress,release}) {
  const x=(target.x+.5)*W, foot=(target.y+1)*H;
  ctx.save();
  ctx.globalAlpha=Math.sin(progress*Math.PI);
  ctx.lineWidth=1.5;
  const spread=release ? 6+progress*18 : 20-progress*13;
  for (let i=0;i<3;i++) {
    ctx.strokeStyle=i===1?'#f5dc88':'#ccb1ef';
    ctx.beginPath();
    ctx.ellipse(x,foot-3-i*13,spread+i,3+i,0,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawValleyClash(ctx, {hero, enemy, progress}) {
  const centerX = (hero.x + enemy.x + 1) * W / 2;
  const centerY = (hero.y + enemy.y + 1) * H / 2 - 17;
  const approach = Math.min(1, progress / .62);
  ctx.save();
  for (const [unit, color] of [[hero, '#ff6a38'], [enemy, '#443261']]) {
    const x = Math.round(centerX + ((unit.x + .5) * W - centerX) * (1 - approach));
    const y = Math.round(centerY + ((unit.y + .5) * H - 17 - centerY) * (1 - approach));
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 5 + 2 * approach, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const angle = progress * 15 + i * Math.PI * 2 / 5;
      ctx.beginPath();
      if (unit === hero) ctx.arc(x, y, 8 + i % 2, angle, angle + .75);
      else {
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle + .4) * 7, y + Math.sin(angle + .4) * 7);
        ctx.lineTo(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15);
      }
      ctx.stroke();
    }
  }
  if (progress > .62) {
    const burst = (progress - .62) / .38;
    ctx.globalAlpha = 1 - burst;
    ctx.strokeStyle = '#fff3cf';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 4 + 36 * burst, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export const examFormArt = {
  'one-tail':'./assets/art/retrieval/one-tail.png', 'curse-two':'./assets/art/retrieval/curse-two.png',
  manda:'./assets/art/retrieval/manda.png', katsuyu:'./assets/art/retrieval/katsuyu.png',
  'half-gaara': './assets/art/exam-half-gaara.png', gamabunta: './assets/art/exam-gamabunta.png',
  shukaku: './assets/art/exam-shukaku.png', fox: './assets/art/exam-fox.png',
};
export function examSprite(battle,unit) {
  if (unit.cloneKind==='beast') return null;
  if (unit.disguiseTurns>0) return unit.disguiseForm ?? null;
  if (unit.isClone) {
    const owner=battle.units.find(u=>u.id===unit.ownerId && !u.isClone);
    return owner ? examSprite(battle,owner.disguiseTurns>0 ? {...owner,disguiseTurns:0} : owner) : unit.battleForm ?? null;
  }
  const awakening=battle.stage.tactical?.awakenings?.[unit.id];
  if (awakening) return battle.valleyClash ? awakening.form : unit.battleForm ?? null;
  if (battle.exam.form === 'curse-seal-two' && unit.side === 'enemy' && MODEL_SHEETS['curse-'+unit.actorId]) return 'curse-' + unit.actorId;
  if (battle.exam.form === 'sannin') return null;
  if (battle.stage.id === 60 || battle.stage.id === 61) return unit.actorId === 14 ? 'half-gaara' : null;
  if (battle.stage.id !== 62 || battle.exam.form === 'human') return null;
  if (unit.actorId === 14) return 'shukaku';
  if (unit.actorId === 1 && !battle.stage.tactical && battle.exam.form) return battle.exam.form === 'grapple' ? 'fox' :
    battle.units.some(u=>u.actorId===80 && u.ownerId===unit.id) ? null : 'gamabunta';
  return null;
}
