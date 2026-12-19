import { ACTORS } from '../data/actors.js';
import { arenas, posts, squadChoices, squadRoles, squadStage, pointGoal, roundLimit } from '../data/squadMatch.js';
import { prepareField } from '../core/fieldRoutes.js';
import { audio } from '../core/audio.js';
import { SCENE_TRACKS } from '../data/soundtrackManifest.js';
import { loadBattleImage, preloadRoster } from './battleAssets.js';
import { battleCueForStage } from './battleAudio.js';
import { drawBattleFloor, drawFieldObjects } from './fieldRoutes.js';
import { BATTLE_TILE_WIDTH as W, BATTLE_TILE_HEIGHT as H } from './battleDeployment.js';

function drawLayout(canvas,map,floor,layout,lane) {
  if (!canvas.isConnected) return;
  const ctx=canvas.getContext('2d');
  canvas.width=map.width*W;
  canvas.height=13*H;
  ctx.imageSmoothingEnabled=false;
  ctx.translate(0,-4*H);
  ctx.fillStyle='#223423'; ctx.fillRect(0,0,canvas.width,map.height*H);
  if (floor.naturalWidth) drawBattleFloor(ctx,map,floor);
  drawFieldObjects(ctx,map,1,0);
  ctx.fillStyle='#001d20a6';
  ctx.fillRect(0,0,canvas.width,map.height*H);
  const center=([x,y])=>[(x+.5)*W,(y+.5)*H];
  const marker=(pos,color,word)=>{
    const [x,y]=center(pos),width=word.length*16+14;
    ctx.fillStyle=color;ctx.fillRect(x-width/2,y-11,width,23);
    ctx.strokeStyle='#162b29';ctx.lineWidth=2;
    ctx.strokeRect(x-width/2,y-11,width,23);
    ctx.fillStyle='#182823';ctx.font='bold 16px sans-serif';ctx.textAlign='center';
    ctx.fillText(word,x,y+6);
  };
  for (let i=0;i<3;i++) {
    const p=layout.seals[i];
    const [x,y]=center(p);
    ctx.strokeStyle=i===lane?'#fff8ca':'#c5ecff80';ctx.lineWidth=i===lane?3:2;
    ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(...center(layout.blue[i]));ctx.lineTo(x,y);
    ctx.lineTo(...center(layout.red[i]));ctx.stroke();ctx.setLineDash([]);
    marker(layout.red[i],'#ffaaa0',ACTORS[layout.rival[i]].shortName);
    marker(p,'#fed672',posts[i]+'阵');
    marker(layout.blue[i],i===lane?'#fff6b1':'#93e4ff',ACTORS[layout.team[i]].shortName);
  }
}

export function renderSquadSetup({uiLayer,initial,stages,loadMap,onStart,onBack}) {
  let arena=initial.arena,lane=0;
  const team=[...initial.team];
  audio.playBgm(SCENE_TRACKS.briefing);
  let preparedArena;
  const $=id=>uiLayer.querySelector(id);
  function paint(focus) {
    const layout=arenas.find(a=>a.key===arena);
    const stage=squadStage({arena,team},stages);
    if (!navigator.connection?.saveData) {
      preloadRoster([...stage.playerUnits,...stage.enemies],{fieldOnly:true});
      if (preparedArena!==arena) {
        audio.prepareBattleMusic(stage.bgm,stage.battleCue??battleCueForStage(stage.id));
        preparedArena=arena;
      }
    }
    const rival=layout.rival[lane];
    const duel=(id,side)=>{
      const {params,tip}=squadRoles[id];
      return `<span><b>${side} · ${ACTORS[id].shortName}</b>　移 ${params.move} 格　体 ${params.hp}　查 ${params.chakra}
        <small>${tip}</small></span>`;
    };
    const tabs=arenas.map(a=>`<button type="button" data-arena="${a.key}" aria-pressed="${a.key===arena}">${a.name}</button>`).join('');
    const slots=team.map((id,i)=>`<button type="button" data-lane="${i}" aria-pressed="${lane===i}">
      <small>${posts[i]}路</small><b>${ACTORS[id].shortName}</b></button>`).join('');
    const cards=squadChoices.map(id=>{
      const a=ACTORS[id],job=squadRoles[id],placed=team.indexOf(id);
      return `<button type="button" class="squad-card" data-recruit="${id}" data-assigned="${placed>=0}" aria-pressed="${placed===lane}">
        <img src="${a.portrait}" alt=""><span><strong>${a.shortName} <small>${job.job}</small></strong>
        <span>${job.tip}</span></span>${placed>=0?' <em>'+posts[placed]+'</em>':''}</button>`;
    }).join('');
    uiLayer.innerHTML=`<section class="squad-room" id="squad-setup" aria-label="小队夺阵布阵">
      <header><div><small>演习场　3 对 3</small><h2>小队夺阵</h2></div>
        <nav aria-label="选择战场">${tabs}</nav></header>
      <div class="squad-body">
        <div class="squad-scout">
          <div class="squad-overview"><canvas id="squad-map" aria-label="红方从上方出发，蓝方从下方出发"></canvas></div>
          <strong>${layout.note}</strong>
          <span class="squad-opponents">敌方　${layout.rival.map((id,i)=>posts[i]+'路'+ACTORS[id].shortName).join(' · ')}</span>
          <p><b>每轮末结算。</b>阵心算 2，上下左右各算 1。每阵占优方得 1 分，平手和分身不计。</p>
          <p>先拿 ${pointGoal} 分并领先，或击倒全部敌方本体获胜。${roundLimit} 轮后比总分，同分平局。</p>
          <div class="squad-duel" aria-live="polite">${duel(team[lane],posts[lane]+'路')}${duel(rival,'对手')}</div>
        </div>
        <div class="squad-roster">
          <div class="squad-slots" aria-label="选择要调整的路线">${slots}</div>
          <div class="squad-pick" aria-live="polite">选队员上${posts[lane]}路　·　点已上阵的队员换位</div>
          <div class="squad-cards">${cards}</div>
        </div>
      </div>
      <footer><button type="button" id="squad-back">返回主菜单</button><small>独立演习 · 不耗道具，不改存档</small>
        <button type="button" class="squad-primary" id="squad-start">出战 ▶</button></footer>
    </section>`;
    if(focus)$(focus)?.focus({preventScroll:true});
    const canvas=$('#squad-map'),view={...layout,team:[...team]};
    const floor=loadBattleImage(stage.mapImage,'high');
    loadMap(stage.mapId).then(source=>{
      if (!canvas.isConnected) return;
      const map=prepareField(stage,source);
      const draw=()=>drawLayout(canvas,map,floor,view,lane);
      draw();
      if (!floor.complete)floor.addEventListener('load',draw,{once:true});
    }).catch(()=>canvas.replaceWith('预览载入失败，出战时将重新载入地图。'));
    for(const button of uiLayer.querySelectorAll('[data-arena]'))button.onclick=()=>{
      arena=button.dataset.arena;paint('[data-arena="'+arena+'"]');
    };
    for(const button of uiLayer.querySelectorAll('[data-lane]'))button.onclick=()=>{
      lane=Number(button.dataset.lane);paint('[data-lane="'+lane+'"]');
    };
    for(const button of uiLayer.querySelectorAll('[data-recruit]'))button.onclick=()=>{
      const id=Number(button.dataset.recruit),index=team.indexOf(id);
      if (index>=0)team[index]=team[lane];
      team[lane]=id;
      paint('[data-recruit="'+id+'"]');
    };
    $('#squad-back').onclick=onBack;
    $('#squad-start').onclick=()=>onStart({arena,team:[...team]});
  }
  paint();
}

export function renderSquadResults({uiLayer,stage,result,onBack,onRestart}) {
  const verdict={player:'我方获胜',enemy:'敌方获胜',draw:'平局'};
  const own=side=>'<td class="post-'+(side??'tie')+'">'+(side==='player'?'我':side==='enemy'?'敌':'—')+'</td>';
  const rows=result.history.map(t=>`<tr><th>${t.round}</th>${t.owners.map(own).join('')}<td>+${t.player} ∶ +${t.enemy}</td></tr>`).join('');
  const totals=posts.map((name,i)=>{
    const count=team=>result.history.filter(t=>t.owners[i]===team).length;
    return '<td>'+count('player')+' ∶ '+count('enemy')+'</td>';
  }).join('');
  uiLayer.innerHTML=`<section class="squad-room" id="squad-results" aria-label="夺阵战报">
    <header><div><small>${stage.title}</small><h2>${verdict[result.winner]}</h2></div>
      <strong>我 ${result.player} ∶ ${result.enemy} 敌</strong></header>
    <div class="squad-review"><p>第 ${result.round} 轮　·　${result.reason}　·　${stage.squadMatch.team.map(id=>ACTORS[id].shortName).join(' / ')}</p>
    ${rows?' <table><thead><tr><th>轮次</th><th>西阵</th><th>中阵</th><th>东阵</th><th>本轮得分</th></tr></thead><tbody>'+rows+'</tbody><tfoot><tr><th>合计</th>'+totals+'<td>'+result.player+' ∶ '+result.enemy+'</td></tr></tfoot></table>':'本轮尚未结算阵地分。'}
    </div><footer><button type="button" id="squad-back">调整阵容</button>
    <button type="button" class="squad-primary" id="squad-again">再战一局 ▶</button></footer>
  </section>`;
  uiLayer.querySelector('#squad-back').onclick=onBack;
  uiLayer.querySelector('#squad-again').onclick=onRestart;
  return ()=>{if(result.outcomeCue)audio.stopSceneCue(result.outcomeCue,{resumeBgm:false});};
}
