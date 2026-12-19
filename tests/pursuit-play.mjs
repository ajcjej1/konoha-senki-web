import { SKILLS } from '../src/data/skills.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { canPassTerrain, manhattan, facingToward } from '../src/core/combatRules.js';

const $=q=>document.querySelector(q);
const same=(p,q)=>p.x===q.x && p.y===q.y;
const won=()=>$('#res-victory') || $('#res-defeat');
function domePlan(board,u,cells) {
  const s=board.tactical;
  if(s.breached){
    const panel=s.earthWalls.find(p=>p.hp===0);
    const goal=u.y>=13?panel:{x:u.x<=6?5:7,y:5};
    const score=p=>manhattan(p,goal)*8+p.y;
    return {p:cells.toSorted((a,b)=>score(a)-score(b))[0]};
  }
  if(u.id==='p_11' && !s.wallRevealed)return {p:u,skill:'byakugan'};
  if(s.wallRevealed && u.id!=='p_6'){
    const free=cells.filter(p=>p.x!==6 || p.y!==13);
    return {p:free.toSorted((a,b)=>manhattan(u,a)-manhattan(u,b))[0]??u};
  }
  const preferred=u.id==='p_6' || s.wallRevealed?1:u.id==='p_1'?3:0;
  const wall=s.earthWalls.find(p=>p.panel===preferred);
  const p=cells.toSorted((a,b)=>manhattan(a,wall)-manhattan(b,wall))[0];
  return {p,panel:manhattan(p,wall)===1?preferred:null,roll:u.id==='p_6' && u.chakra>0};
}
function meleeApproach(map,b,u,boss){
  const distance=new Map(),queue=[];
  const legal=p=>canPassTerrain(map.terrainRows[p.y]?.[p.x],u)
    && !b.tactical.earthWalls.some(w=>w.hp!==0 && same(w,p))
    && !b.units.some(v=>v.hp>0 && same(v,p) && (v.side==='enemy' || v.id!==u.id && manhattan(p,boss)===1));
  const neighbors=p=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}));
  const add=(p,n)=>{
    const k=p.x+','+p.y;
    if(!distance.has(k) && legal(p)){distance.set(k,n);queue.push([p,n]);}
  };
  for(const p of neighbors(boss)){
    if(!b.units.some(v=>v.id!==u.id && v.hp>0 && same(v,p)))add(p,0);
  }
  for(let i=0;i<queue.length;i++)for(const p of neighbors(queue[i][0]))add(p,queue[i][1]+1);
  return p=>distance.get(p.x+','+p.y)??manhattan(p,boss);
}
function plan(stage,map,b,u,cells,trace,profile) {
  const domeKo=profile==='domeKo', fluteBind=profile==='fluteBind';
  if(stage.id===69 && (!domeKo || !b.tactical.breached))return domePlan(b,u,cells);
  if(domeKo && b.units.some(v=>v.id!==u.id && v.side==='player' && v.hp>0 && v.y<=6))cells=cells.filter(p=>p.y>6);
  const id=stage.id, boss=b.units.find(v=>v.id==='e_0');
  const approach=domeKo && meleeApproach(map,b,u,boss);
  const foes=b.units.filter(v=>v.side==='enemy' && v.hp>0);
  if(id===72 && u.id==='p_87' && u.hp<u.maxHp*.65){
    const safety=p=>Math.min(...foes.map(t=>manhattan(t,p)));
    return {p:cells.toSorted((a,b)=>safety(b)-safety(a))[0]};
  }
  const prior=trace.filter(row=>row[6]===u.id).map(row=>row[5]);
  const pref=id===70?['spinach_pill','curry_pill','super_expansion','chili_pill','butterfly_bomb']
    :id===72 && u.id==='p_8'?['four_legs','beast_clone','fang_over_fang','dynamic_mark','two_headed_wolf','wolf_fang']
    :id===73 && u.id==='p_5'?['shadow_possession','shadow_strangle']: [];
  let next=pref.find(key=>!prior.includes(key));
  if(next==='chili_pill' && boss.hp>boss.maxHp*.68 && u.hp>u.maxHp*.5)next=null;
  const spells=domeKo?['naruto_rasengan','kancho','human_boulder','tunneling_fang','byakugan_strike','sixty_four','shadow_possession','combo']:
    id===70?['butterfly_bomb','super_expansion','human_boulder','combo']
    :id===72?['wolf_fang','wolf_bite','fang_over_fang','tunneling_fang','puppet_needles','black_ant','black_ant_trap','combo']
    :['beheading_dance','great_wind_scythe','sickle_slash','shadow_strangle','shadow_possession','combo'];
  let best={score:-Infinity};
  const consider=(score,p,skill,target)=>{if(score>best.score)best={p,skill,target,score};};
  for(const p of cells){
    const toBoss=manhattan(p,boss), dist=Math.min(...foes.map(t=>manhattan(p,t)));
    const retreat=id===73 && u.id==='p_5' && b.round<=5;
    let position=retreat?Math.min(5,dist)*13:-dist*5;
    if(domeKo)position=-approach(p)*9;
    if(id===72 && u.id==='p_87' && u.hp<u.maxHp*.65)position=Math.min(4,dist)*16;
    if(id===73 && b.round>=6)position=-toBoss*5;
    position-=manhattan(u,p)*.4;
    consider(position,p);
    if(u.bound)continue;
    const source={...u,x:p.x,y:p.y},board={...b,stage,map,fieldEffects:[]};
    for(const key of new Set([next,...spells].filter(Boolean))){
      if(!u.skills.includes(key))continue;
      if(fluteBind && u.id==='p_5' && key!=='combo' && !(key==='shadow_possession' && b.tactical.windOpening))continue;
      const skill={...SKILLS[key],...stage.tactical.skillMods?.[key]};
      if(u.chakra<(skill.chakraCost??0) || u.hp<=(skill.hpCost??0))continue;
      if(id===70 && key==='butterfly_bomb' && !prior.includes('chili_pill'))continue;
      if(id===70 && key==='super_expansion' && !prior.includes('curry_pill'))continue;
      if(id===72 && key==='fang_over_fang' && !prior.includes('beast_clone'))continue;
      if(skill.category==='self_buff'){
        if(key===next)consider(260+position,p,key);
        continue;
      }
      for(const t of foes){
        if(fluteBind && t===boss && b.tactical.windOpening && key!=='shadow_possession')continue;
        if(skill.requiresBind && t.bound?.skill!==skill.requiresBind)continue;
        if(key==='shadow_possession' && t.bound || key==='black_ant_trap' && t.bound)continue;
        if(!tacticalAttackCells(board,source,skill).some(q=>same(q,t)))continue;
        let merit=55+position+(skill.power??0)*(skill.hits??1)*.5+Number(facingToward(t,p)!==t.facing)*3;
        if(key===next)merit+=80;
        if(domeKo && key==='shadow_possession' && !boss.bound)merit+=75;
        if(id===72 && u.id==='p_15' && key==='black_ant_trap' && !prior.includes('black_ant_trap'))merit+=25;
        if(key==='black_ant' || key==='beheading_dance')merit+=60;
        if(id===73 && t===boss && b.round>=5)merit+=55;
        if(id===73 && key==='shadow_possession' && t===boss && b.tactical.windOpening)merit+=130;
        if(id===73 && retreat && t!==boss && key==='shadow_possession')merit+=20;
        consider(merit,p,key,t);
      }
    }
  }
  return best;
}
export async function playPursuitTurns({stage,map,profile,checkpoints,board,cell,click,wait,trace,captureStory}){
  const history=[],played=new Set();let saved=false;
  const alternate=['domeKo','fluteBind'].includes(profile)?{maxAtExit:0}:null;
  function observeRoute(){
    if(!alternate)return;
    const b=board();
    if(!b?.units)return;
    alternate.maxAtExit=Math.max(alternate.maxAtExit,b.units.filter(u=>u.side==='player' && u.hp>0 && !u.isClone && u.y<=6).length);
    const boss=b.units.find(u=>u.id==='e_0');
    alternate.lastHp=boss?.hp;
    if(b.tactical?.windOpening)alternate.windRound=b.tactical.windOpening;
    if(b.tactical?.fluteBoundRound && boss.bound?.skill==='shadow_possession'){
      alternate.bindRound=b.tactical.fluteBoundRound;alternate.boundHp=boss.hp;
    }
  }
  const seenSkills=new Set();
  const observeScene=()=>{
    const scene=$('.skill-stage[data-skill]');
    if(scene)seenSkills.add(scene.dataset.skill);
  };
  const observer=new MutationObserver(observeScene);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-skill']});
  const phaseWait=async(predicate,label)=>{
    const start=performance.now();
    while(!predicate()){
      if(performance.now()-start>45000)throw Error(label+' '+JSON.stringify(trace.slice(-4))+' '+document.body.innerText.slice(-400));
      await new Promise(resolve=>setTimeout(resolve,15));
    }
  };
  for(let n=0;n<155;n++){
    await phaseWait(()=>{captureStory();return won() || board()?.phase==='player' && board().mode==='browse' && !$('#battle-announcement');},'追击队回合');
    if(won())break;
    observeRoute();
    const b=board(),available=b.units.filter(v=>v.side==='player' && v.hp>0 && !v.ended && !v.fixed);
    const u=(profile==='domeKo' && b.round===2 && available.find(v=>v.id==='p_6')) ||
      (profile==='domeKo' && b.tactical.breached && available.find(v=>v.id==='p_11')) ||
      (profile==='fluteBind' && !b.tactical.windOpening && available.find(v=>v.id==='p_16')) || available[0];
    if(!history.some(row=>row.round===b.round))history.push({round:b.round,units:b.units.map(v=>[v.id,v.x,v.y,v.hp]),phase:b.tactical.phase,curse:b.tactical.curseAttack});
    if(!u)throw Error('没有可行动的追击队员 '+JSON.stringify(b.units));
    if(profile==='stand'){
      trace.push([b.round,b.tactical.phase,u.x,u.y,u.hp,'全队待机',u.id]);
      click('#btn-end-turn');
      await phaseWait(()=>{captureStory();return won() || board()?.round>b.round;},'全队待机');
      continue;
    }
    if(checkpoints && b.round>=3 && !saved){
      click('#btn-tactics');click('#tactics-suspend');click('#title-cover');click('#title-resume-battle');
      await wait(()=>board()?.mode==='browse','恢复追击队');
      const resumed=board();
      if(JSON.stringify(b.units)!==JSON.stringify(resumed.units) || JSON.stringify(b.tactical)!==JSON.stringify(resumed.tactical))throw Error('中断恢复改变了追击队状态');
      saved=true;
    }
    cell(u);
    let positions=[u],moving=false;
    if(profile!=='stand' && $('#act-move') && !$('#act-move').disabled){
      click('#act-move');positions=[u,...board().cells];moving=true;
    }
    const choice=plan(stage,map,b,u,positions,trace,profile);
    if(moving){
      if(same(choice.p,u))$('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      else cell(choice.p);
      await wait(()=>won() || board().mode==='menu','追击队移动');
      if(won())break;
    }
    let key=choice.skill;
    if(choice.panel!=null){
      click('[data-wall-panel="'+choice.panel+'"][data-roll="'+Number(choice.roll)+'"]');
      key=choice.roll?'肉弹破壁':'敲击土壁';
    }else if(key){
      click('#act-skills');
      const row=$('[data-use-skill="'+key+'"]');
      if(!row || row.disabled){
        $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));key=null;
      }else{
        row.click();if($('#chain-skip'))click('#chain-skip');
        if(choice.target){cell(choice.target);cell(choice.target);}
      }
    }
    if(!key){
      if(profile!=='stand' && $('#act-rest') && !$('#act-rest').disabled && u.hp<u.maxHp*.65)click('#act-rest');
      else click('#act-end');
    }
    trace.push([b.round,b.tactical.phase,choice.p.x,choice.p.y,u.hp,key??'待机',u.id]);
    played.add(u.id);
    await wait(()=>{observeRoute();captureStory();return won() || $('#face-confirm') || board()?.mode==='browse';},'追击队出招 '+JSON.stringify(trace.slice(-2)));
    if($('#face-confirm')){
      const foe=b.units.find(v=>v.side==='enemy' && v.hp>0);
      const face=foe && $('[data-face="'+facingToward(choice.p,foe)+'"]');
      if(face)face.click();else click('#face-confirm');
    }
  }
  observer.disconnect();
  if(!won())throw Error('追击战超时 '+JSON.stringify(trace.slice(-20)));
  if(profile==='domeKo' && (alternate.maxAtExit>=2 || alternate.lastHp!==0))throw Error('土牢击破证据不足 '+JSON.stringify(alternate));
  if(profile==='fluteBind' && !(alternate.windRound && alternate.bindRound>=alternate.windRound && alternate.lastHp>0 && $('#res-victory')))
    throw Error('整轮拟影证据不足 '+JSON.stringify(alternate));
  if(profile==='expert' && $('#res-victory')){
    const milestones={
      69:['byakugan','肉弹破壁'],
      70:['spinach_pill','curry_pill','super_expansion','chili_pill','butterfly_bomb'],
      72:['four_legs','beast_clone','fang_over_fang','dynamic_mark','two_headed_wolf','wolf_fang','black_ant_trap','black_ant'],
      73:['shadow_possession','beheading_dance','sickle_slash'],
    }[stage.id];
    const actions=trace.map(row=>row[5]);
    for(const skill of milestones)if(!actions.includes(skill))throw Error(stage.id+' 实测路线缺少 '+skill);
    const curse={70:'rising_palm',73:'dream_flute'}[stage.id];
    if(curse && !seenSkills.has(curse))throw Error(stage.id+' 二阶绝技未实际释放 '+curse);
    if(stage.id===72 && !history.some(row=>row.units.some(u=>u[0]==='e_ukon')))throw Error('未见右近独立出场');
  }
  return {history,saved,played:[...played],scenes:[...seenSkills],...(alternate && {alternate})};
}
