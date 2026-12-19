import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { hotelPillars, waterBallAction } from '../src/core/round3Hotel.js';
import { manhattan, facingToward } from '../src/core/combatRules.js';
import { SKILLS } from '../src/data/skills.js';

const $=s=>document.querySelector(s);
const same=(a,b)=>a.x===b.x && a.y===b.y;
const result=()=>$('#res-victory') || $('#res-defeat');
async function playerPhase(board,captureStory) {
  const deadline=performance.now()+60000;
  while(!result()) {
    captureStory();
    const current=board();
    if(current?.phase==='player' && current.mode==='browse' && !$('#battle-announcement'))return;
    if(performance.now()>deadline)throw Error('等待本轮全体敌人行动完成 '+JSON.stringify(current?.units.map(u=>[u.id,u.hp,u.ended])));
    await new Promise(resolve=>setTimeout(resolve,20));
  }
}
const keys={
  1:['naruto_rasengan','combo'],2:['sasuke_chidori','fireball','combo'],
  73:['nervous_shock','heaven_kick','combo'],78:['underworld_swamp','toad_oil_flame','naruto_rasengan','combo'],
  80:['toad_blade','water_bullet','toad_leap'],81:['slug_acid','combo'],
};

function choose(battle,unit,cells,profile) {
  const {stage}=battle,id=stage.id;
  const foes=battle.units.filter(u=>u.side==='enemy' && u.hp>0);
  const boss=foes.find(u=>u.id===(id===66 && profile!=='orochimaru'?'e_2':id===63?'e_1':'e_0'));
  const hero=battle.units.find(u=>u.id==='p_1');
  const clone=battle.units.find(u=>u.ownerId==='p_1' && u.cloneKind==='shadow' && u.hp>0);
  let best;
  const consider=(p,score,key,target)=>{if(!best || score>best.score)best={p,score,key,target};};
  for(const p of cells){
    const source={...unit,...p};
    if(id===64) {
      const step=battle.tactical.practice??0;
      const desired=unit.isClone?hero:{x:7,y:11};
      const practice=waterBallAction(battle,source);
      const canShape=step>=4 && !clone && !unit.isClone;
      consider(p,-manhattan(p,desired)*3-manhattan(unit,p),canShape?'shadow_clone':null);
      if(practice && !practice.reason)consider(p,100-manhattan(unit,p),'drill');
      continue;
    }
    const distance=manhattan(boss,p), enemyDistance=Math.min(...foes.map(e=>manhattan(p,e)));
    const behind=facingToward(boss,p)!==boss.facing;
    let position=-distance*3+Number(behind)*2;
    if(id===63 && profile!=='assault') {
      position=enemyDistance*12-Object.values(battle.tactical.charges).filter(c=>c.cells.some(v=>same(v,p))).length*100;
      consider(p,position);
      continue;
    }
    if(id===63 && unit.id==='p_2' && battle.round===1)position-=manhattan(p,{x:7,y:10})*20;
    if(id===63 && unit.id==='p_1' && unit.hp<unit.maxHp*.34) {
      consider(p,200+enemyDistance*6);
      continue;
    }
    if(id===65 && unit.isClone)position-=Math.abs(manhattan(hero,p)-1)*25;
    consider(p,position);
    if(id===66 && unit.id==='p_81' && unit.chakra>=2 && !unit.bound) {
      for(const ally of battle.units.filter(u=>['p_73','p_78'].includes(u.id)))
        if(ally.hp<ally.maxHp*.64 && manhattan(ally,p)<=3)consider(p,position+155,'slug_heal',ally);
    }
    if(id===65 && !clone && !unit.isClone && unit.chakra>=3 && (battle.round===1 || boss.hp<boss.maxHp*.72))
      consider(p,position+115,'shadow_clone');
    for(const key of keys[unit.actorId]??[]) {
      const skill={...SKILLS[key],...stage.tactical.skillMods?.[key]};
      if(!unit.skills.includes(key) || unit.chakra<skill.chakraCost || unit.bound)continue;
      if(id===65 && key==='naruto_rasengan' && (unit.isClone || !clone || manhattan(clone,p)!==1))continue;
      if(!tacticalAttackCells(battle,source,skill).some(c=>same(c,boss)))continue;
      let score=position+80+skill.power*(skill.hits??1)*.35;
      if(key==='slug_acid' && !boss.defenseDown)score+=12;
      if(id===65 && key==='naruto_rasengan' && boss.hp<boss.maxHp*.76)score+=55;
      consider(p,score,key,boss);
    }
  }
  return best;
}

export async function playHotelTurns({stage,map,profile,checkpoints,board,cell,wait,click,trace,captureStory}) {
  if(stage.id===63) {
    map={...map,terrainRows:map.terrainRows.map(row=>[...row])};
    for(const p of hotelPillars)map.terrainRows[p.y][p.x]=15;
  }
  const history=[];
  let saved=false;
  for(let i=0;i<165;i++) {
    await playerPhase(board,captureStory);
    if(result())break;
    const b=board(),unit=b.units.find(u=>u.side==='player' && u.hp>0 && !u.ended && !u.fixed);
    if(!unit || b.exam.positions.length)throw Error('实体队伍或地图异常 '+stage.id);
    if(!history.some(r=>r.round===b.round))history.push({round:b.round,phase:b.tactical.phase,units:b.units.map(u=>[u.id,u.x,u.y,u.hp])});
    if(profile==='stand' && stage.id!==64){
      trace.push([b.round,b.tactical.phase,unit.x,unit.y,unit.hp,'全队待机',unit.id]);
      click('#btn-end-turn');
      continue;
    }
    if(checkpoints && b.round===2 && !saved) {
      click('#btn-tactics');click('#tactics-suspend');click('#title-cover');click('#title-resume-battle');
      await wait(()=>board()?.mode==='browse','恢复本关');
      if(JSON.stringify(board().units)!==JSON.stringify(b.units) || JSON.stringify(board().tactical)!==JSON.stringify(b.tactical))throw Error('恢复时产生额外行动或资源变化');
      saved=true;continue;
    }
    cell(unit);
    if($('#act-exam'))throw Error('仍有旧剧情金格');
    if(profile==='skip' && stage.id===64) { trace.push([b.round]);click('#exam-skip-training');continue; }
    let action={p:unit};
    if(profile!=='stand') {
      const move=$('#act-move');
      const moving=move && !move.disabled && !unit.bound;
      if(moving)move.click();
      action=choose({...b,stage,map},unit,moving?[unit,...board().cells]:[unit],profile);
      if(moving) {
        if(same(unit,action.p))$('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
        else cell(action.p);
        await wait(()=>board()?.mode==='menu','移步');
      }
    }
    let {key}=action;
    if(key==='drill')click('#act-water-ball');
    else if(key && $('#act-skills')) {
      click('#act-skills');
      const row=$('[data-use-skill="'+key+'"]');
      if(row && !row.disabled){
        row.click();if($('#chain-skip'))click('#chain-skip');
        if(key==='shadow_clone') {
          const legal=board().cells.filter(p=>manhattan(action.p,p)===1);
          const enemy=b.units.find(u=>u.id==='e_0');
          if(enemy)legal.sort((a,z)=>manhattan(z,enemy)-manhattan(a,enemy));
          if(!legal.length)throw Error('没有邻格可以塑形');
          cell(legal[0]);click('[data-clone-choice="no"]');
        }else {
          if(!board().cells.some(p=>same(p,action.target)))throw Error('技能射程不一致 '+key);
          cell(action.target);
          if(key!=='slug_heal')cell(action.target);
        }
      }else{
        $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));key=null;
      }
    }else key=null;
    if(!key) {
      const heal=$('#act-rest');
      if(profile!=='stand' && heal && !heal.disabled && unit.hp<unit.maxHp*.85)heal.click();
      else click('#act-end');
    }
    trace.push([b.round,b.tactical.phase,action.p.x,action.p.y,unit.hp,key??'待机',unit.id]);
    await wait(()=>{captureStory();return result() || $('#face-confirm') || board()?.mode==='browse' || board()?.round!==b.round;},'行动结算 '+JSON.stringify(trace.slice(-2)));
    if($('#face-confirm'))click('#face-confirm');
  }
  if(!result())throw Error('战斗未结束 '+JSON.stringify(trace.slice(-10)));
  return {history,saved};
}
