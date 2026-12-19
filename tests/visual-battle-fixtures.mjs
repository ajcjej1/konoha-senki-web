// Browser-side fixtures use battle deployment, stage forms and the ordinary skills menu.
// The two fighters are placed next to each other so differences in scale remain visible.
import { STAGES } from '../src/data/stages.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { renderBattleScreen } from '../src/screens/battleScreen.js';
import { createExamState } from '../src/core/examEncounter.js';
import { initTacticalBattle } from '../src/core/tacticalEncounter.js';
import { continuationMaps } from '../src/data/retrievalCampaign.js';
import { preliminaryMap } from '../src/data/preliminaryDuel.js';
import { finalsMap } from '../src/data/examCampaign.js';
import { ACTORS } from '../src/data/actors.js';
import { MODEL_SHEETS } from '../src/data/directionalModels.js';
import { loadBattleImage } from '../src/screens/battleAssets.js';

let dispose,board;
const maps=[...continuationMaps,preliminaryMap,finalsMap,...(await(await fetch('/data/original-maps-actors.json')).json()).maps];

export function closeGalleryBattle() {
  dispose?.();
  dispose=null;
  board=null;
}

export function galleryInspect() {return board?.inspect();}

export function tile(p) {
  const canvas=document.querySelector('#game-canvas'),rect=canvas.getBoundingClientRect(),c=board.inspect().camera;
  canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.left+((p.x+.5)*c.tileWidth-c.x)*rect.width/c.width,
    clientY:rect.top+((p.y+.5)*c.tileHeight-c.y)*rect.height/c.height}));
}

export async function mountGalleryBattle({stageId,actors,skill,caster,forms,menu=false}) {
  closeGalleryBattle();
  const origin=STAGES[stageId],map=maps.find(m=>m.mapId===origin.mapId);
  const paths=new Set([origin.mapImage,...actors.flatMap(id=>[ACTORS[id].portrait,ACTORS[id].sprite,ACTORS[id].sideSprite,MODEL_SHEETS[id]]),
    ...(forms??[]).map(key=>MODEL_SHEETS[key])].filter(Boolean));
  await Promise.all([...paths].map(path=>loadBattleImage(path).decode()));
  const gameState={party:[],flags:{}};
  const stage={...origin,hotseatPvp:true,playerUnits:[{...origin.playerUnits[0],actorId:actors[0]}],
    enemies:[{level:35,skills:['combo'],...origin.enemies[0],actorId:actors[1]}]};
  // These two-actor art comparisons can omit the chapter's protected units and summons.
  // Use exhibition rules for them, retaining the original map, assets and selected techniques.
  if(origin.tactical?.round3) {
    stage.id=-1;
    stage.fixedDeployment=true;
    stage.tactical={roles:{},phases:[],objective:()=>false};
  }
  if(origin.exam) stage.exam={...origin.exam,props:(origin.exam.props??[]).filter(([label])=>!actors.some(id=>ACTORS[id].shortName===label))};
  const units=createBattleUnits(stage,gameState);
  // Pick an adjacent pair of ordinary floor squares near the original map centre.
  const pairs=[];
  for(let y=3;y<map.height-1;y++)for(let x=1;x<map.width-2;x++) {
    if(map.terrainRows[y][x]===0 && map.terrainRows[y][x+1]===0)
      pairs.push({x,y,score:Math.abs(x+.5-map.width/2)+Math.abs(y-map.height*.55)});
  }
  const at=pairs.sort((a,b)=>a.score-b.score)[0];
  const state={stage,map,units,cloneSerial:0,round:3,phase:'player'};
  createExamState(state);
  if(stage.tactical)initTacticalBattle(state,units);
  for(const [i,u] of units.entries()) {
    Object.assign(u,{x:at.x+i,y:at.y,facing:i?3:1});
    const form=forms?.[i];
    if(form)u.battleForm=form;
    if(form?.startsWith('curse-') && i===1 && form!=='curse-two') {
      state.exam.form='curse-seal-two';
      if(state.tactical)Object.assign(state.tactical,{form:'curse-seal-two',phase:1});
    }
    if(u.actorId===caster && skill && !u.skills.includes(skill))u.skills.push(skill);
    if(u.actorId===caster && ['valley_one_tail_awaken','valley_curse_awaken'].includes(skill))
      u.hp=Math.floor(u.maxHp*.6);
  }
  if(state.tactical && stageId===77) state.tactical.awakeningVersion=1;
  const actor=units.find(u=>u.actorId===caster)??units[0];
  const resume={...state,inspectId:actor.id,activeId:menu?actor.id:null,mode:menu?'menu':'browse',
    cursor:{x:actor.x,y:actor.y},fieldEffects:[],roundEventsShown:[],crisisTriggered:[]};
  dispose=renderBattleScreen({stage,mapData:map,gameState,resume,canvas:document.querySelector('#game-canvas'),
    uiLayer:document.querySelector('#ui-layer'),registerDebug:debug=>board=debug,random:()=>.51,getSpeed:()=>1,
    setSpeed:()=>{},onVictory:()=>{},onDefeat:()=>{},onRetreat:()=>{},onRestart:()=>{}});
  return {caster:actor.id,target:units.find(u=>u.id!==actor.id).id,positions:units.map(u=>[u.x,u.y])};
}

export function castGallerySkill(id,focus) {
  const button=document.querySelector('#act-skills');
  if(!button) throw Error('未打开参战者的行动菜单 '+id+' '+document.querySelector('#ui-layer').innerText);
  button.click();
  const row=document.querySelector('[data-use-skill="'+id+'"]');
  if(!row || row.disabled) throw Error('无法选择 '+id+' '+document.querySelector('#ui-layer').innerText);
  row.click();
  document.querySelector('#chain-skip')?.click();
  if(board.inspect().mode==='target') {
    const other=board.inspect().units.find(u=>u.id===focus);
    if (!board.inspect().cells.some(p=>p.x===other.x && p.y===other.y)) throw Error('未能瞄准 '+id);
    tile(other);tile(other);
  }
}
