import { SKILLS } from '../src/data/skills.js';
import { facingToward, manhattan } from '../src/core/combatRules.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';

const el=selector=>document.querySelector(selector);
const same=(a,b)=>a.x===b.x && a.y===b.y;
const result=()=>el('#res-victory') || el('#res-defeat');
const normalSkills={1:['naruto_rasengan','combo'],2:['lions_barrage','fireball','combo'],
  12:['drunken_fist','leaf_whirlwind','combo'],14:['sand_tsunami','giant_sand_burial','sand_shuriken','combo']};

function plan(battle,unit,foe,cells,profile,trace) {
  const id=battle.stage.id,gaara=battle.units.find(u=>u.id==='p_14');
  const lee=battle.units.find(u=>u.id==='p_12');
  const spent=key=>trace.some(row=>row[5]===key && row[6]===unit.id);
  const warnings=[...(battle.tactical.areaWarning?.cells??[]),...Object.values(battle.tactical.charges).flatMap(c=>c.cells)];
  let best;
  function pick(p,score,key,target) { if(!best || score>best.score) best={p,score,key,target}; }
  for (const p of cells) {
    const source={...unit,...p},dist=manhattan(source,foe),face=facingToward(foe,source);
    const struck=battle.tactical.lastImpact;
    let position=-dist*4+Number(face!==foe.facing)*3;
    if(struck?.id===unit.id && same(struck,p) && struck.round>=battle.round-1) position-=60;
    if(warnings.some(c=>same(c,p)) && !(profile==='assault' && id===75 && foe.hp<75))position-=180;
    if(id===74 && unit.id==='p_1')position-=profile==='assault'?Math.max(0,12-p.y)*36:Math.max(0,p.y-10)*18;
    if(id===75 && unit.id==='p_12') {
      position+=Math.min(5,dist)*17-3*manhattan(gaara,p);
      if(profile==='assault')position-=dist*20;
    }
    pick(p,position);
    if(unit.bound)continue;
    if(id===75 && profile==='assault' && unit.id==='p_14' && unit.chakra<3 && unit.hp>160)pick(p,position+200,'chakra');
    if(profile==='survive' && id!==75) {
      pick(p,position+dist*22+25); continue;
    }
    if(profile==='assault' && unit.id==='p_1' && battle.round===1 && unit.skills.includes('shadow_clone'))
      pick(p,position+110,'shadow_clone');
    if(id===74 && unit.id==='p_12' && profile!=='assault' && !spent('remove_weights'))pick(p,position+180,'remove_weights');
    if(id===75 && profile!=='assault' && unit.id==='p_14' && manhattan(p,lee)<=2 && !spent('shukaku_shield'))pick(p,position+170,'shukaku_shield');
    let keys=normalSkills[unit.actorId];
    if(profile==='assault' && unit.actorId===2)keys=['dragon_fire','sasuke_chidori',...keys];
    if(profile==='assault' && unit.actorId===14)keys=['sand_coffin','sand_shuriken','combo'];
    for (const key of keys) {
      if(!unit.skills.includes(key))continue;
      const sk={...SKILLS[key],...battle.stage.tactical.skillMods?.[key]};
      if(unit.chakra<sk.chakraCost || unit.hp<=(sk.hpCost??0) || sk.requiresBind && foe.bound?.skill!==sk.requiresBind)continue;
      if(key==='sand_tsunami' && spent(key))continue;
      if(profile==='assault' && key==='sand_shuriken' && unit.chakra>0)continue;
      if(!tacticalAttackCells(battle,source,sk).some(pos=>same(pos,foe)))continue;
      let priority=82+sk.power*(sk.hits??1)*.4;
      if(id===75 && unit.id==='p_12' && profile!=='assault') priority=6;
      if (key==='drunken_fist' && !spent(key) || key==='leaf_whirlwind' && spent('drunken_fist') && !spent(key))priority+=35;
      if (['sand_tsunami','giant_sand_burial'].includes(key))priority+=40;
      if (key==='sand_coffin')priority+=75;
      if(id===68 || id===76)priority+=Number(face!==battle.tactical.readFace)*5;
      pick(p,priority+position,key,foe);
    }
  }
  return best;
}

export async function playFinaleTurns({stage,map,profile,checkpoints,board,cell,wait,click,trace,captureStory}) {
  const history=[];
  let saved=false,lowestBossHp=Infinity,sawBoneForest=false;
  const observe=()=>{
    const b=board();
    const foe=b?.units.find(u=>u.id==='e_0');
    if(foe)lowestBossHp=Math.min(lowestBossHp,foe.hp);
    if(b?.tactical?.areaWarning)sawBoneForest=true;
    captureStory();
  };
  for(let i=0;i<80;i++) {
    await wait(()=>{observe();return result() || board()?.phase==='player' && board().mode==='browse' && !el('#battle-announcement');},'等待我方行动');
    if(result())break;
    const b=board(),unit=b.units.find(u=>u.side==='player' && u.hp>0 && !u.ended && !u.fixed);
    const foe=b.units.find(u=>u.id==='e_0');
    if(!unit || b.exam.positions.length)throw Error('无可操控队员或出现旧金格 '+stage.id);
    if(!history.some(r=>r.round===b.round))history.push({round:b.round,phase:b.tactical.phase,units:b.units.map(u=>[u.id,u.x,u.y,u.hp]),bracken:Boolean(b.tactical.areaWarning)});
    if(checkpoints && !saved && (stage.id===74?b.round===4:b.round===2)) {
      click('#btn-tactics');click('#tactics-suspend');click('#title-cover');click('#title-resume-battle');
      await wait(()=>board()?.mode==='browse','中断恢复');
      if(JSON.stringify(board().units)!==JSON.stringify(b.units) || JSON.stringify(board().tactical)!==JSON.stringify(b.tactical))throw Error('中断恢复改变场上状态');
      saved=true;continue;
    }
    cell(unit);
    let action={p:unit};
    if(profile!=='stand') {
      const moving=profile!=='hold' && el('#act-move') && !el('#act-move').disabled;
      if(moving)click('#act-move');
      action=plan({...b,map,stage},unit,foe,moving?[unit,...board().cells]:[unit],profile,trace);
      if(moving) {
        if(same(unit,action.p))el('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
        else cell(action.p);
        await wait(()=>board()?.mode==='menu','移动落脚');
      }
    }
    let key=action.key;
    if(key==='chakra') {
      click('#act-chakra');while(!el('#ch-inc').disabled)click('#ch-inc');click('#ch-ok');
    } else if(key) {
      click('#act-skills');
      const button=el('[data-use-skill="'+key+'"]');
      if(!button || button.disabled) {
        el('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
        key=null;
      } else {
        button.click();if(el('#chain-skip'))click('#chain-skip');
        if(key==='shadow_clone') {
          const closest=board().cells.sort((a,b)=>manhattan(a,foe)-manhattan(b,foe))[0];
          if(!closest)throw Error('分身无可用落脚格');
          cell(closest);click('[data-clone-choice="no"]');
        } else if(action.target) {
          if(!board().cells.some(c=>same(c,action.target)))throw Error('菜单未提供合法目标 '+key);
          cell(action.target);cell(action.target);
        }
      }
    }
    if(!key) {
      const rest=el('#act-rest');
      if(profile!=='stand' && rest && !rest.disabled && unit.hp<unit.maxHp*.85)rest.click();
      else click('#act-end');
    }
    trace.push([b.round,b.tactical.phase,action.p.x,action.p.y,unit.hp,key??'待机',unit.id]);
    await wait(()=>{observe();return result() || el('#face-confirm') || board()?.mode==='browse' || board()?.round!==b.round;},'行动结算 '+JSON.stringify(trace.slice(-2)));
    if(el('#face-confirm')) {
      const direction=el('[data-face="'+facingToward(action.p,foe)+'"]');
      if(direction)direction.click();else click('#face-confirm');
    }
  }
  if(!result())throw Error('战斗未在时限内结束 '+JSON.stringify(trace));
  if(profile==='expert' && stage.id===74 && (!history.some(r=>!r.units.some(([id])=>id==='p_1')) ||
      !['remove_weights','drunken_fist','leaf_whirlwind'].every(id=>trace.some(row=>row[5]===id))))throw Error('未完成真实小李交棒和醉拳反击');
  if(profile==='expert' && stage.id===75 && !sawBoneForest)throw Error('未在骨林预警后脱险');
  if(profile==='assault' && stage.id===75 && lowestBossHp!==0)throw Error('未击倒君麻吕');
  return {history,saved,lowestBossHp,sawBoneForest};
}
