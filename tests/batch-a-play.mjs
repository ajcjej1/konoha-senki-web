import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { SKILLS } from '../src/data/skills.js';
import { facingToward, manhattan } from '../src/core/combatRules.js';

const $=s=>document.querySelector(s);
const same=(a,b)=>a.x===b.x && a.y===b.y;
const result=()=>$('#res-victory') || $('#res-defeat');

function decide(stage,map,board,unit,foes,cells,stand,rearGuard) {
  const id=stage.id,first=foes[0];
  let best={score:-Infinity};
  const consider=(p,score,skill,target)=>{if(score>best.score)best={p,score,skill,target};};
  const spells=unit.skills.filter(key=>['combo','parasitic_insects','shadow_leaf','leaf_whirlwind','wind_scythe','sasuke_chidori','fireball',
    'two_thousand','toad_blade','water_bullet','toad_leap','insect_plug','shadow_possession','tracking_fang'].includes(key));
  for(const p of cells) {
    const pos={...unit,...p};
    const dist=manhattan(p,first);
    const flank=facingToward(first,p)!==first.facing;
    let placement=-dist*5+Number(flank)*3;
    if(id===58) {
      const destination=['p_1','p_83'].includes(unit.id) ? {x:unit.id==='p_1'?8:4,y:rearGuard?11:3}
        : unit.id==='p_5'?{x:6,y:10}:{x:5,y:10};
      placement=-manhattan(destination,p)*18;
    }
    if(id===61 && unit.id==='p_2')placement=-manhattan(unit,p)*10;
    consider(p,placement);
    if(stand || unit.bound || unit.cloneKind==='illusion')continue;
    if(id===61 && unit.id==='p_1' && board.round===1)consider(p,placement+250,'shadow_clone');
    if(id===53 && board.round===1)consider(p,placement+240,'remove_weights');
    if(id===56 && board.round===1)consider(p,placement+240,'shadow_coat');
    for(const key of spells) {
      const skill={...SKILLS[key],...stage.tactical.skillMods?.[key]};
      if(id===62 && key==='two_thousand' || id===48 && key==='insect_plug' && board.round<5 || id===56 && key==='shadow_possession' && board.round<5)continue;
      if(unit.chakra<(skill.chakraCost??0) || unit.hp<=(skill.hpCost??0))continue;
      for(const foe of foes) {
        if(!tacticalAttackCells({stage,map,units:board.units,round:board.round,fieldEffects:[]},pos,skill).some(c=>same(c,foe)))continue;
        let score=placement+85+skill.power*(skill.hits??1)*.3;
        if(id===58)score=placement+12+Number(key==='shadow_possession'&&!foe.bound)*20;
        if(id===61 && unit.id==='p_2')score-=95;
        // Narrow exits make the left and right parties good independent routes.
        if(id===62 && unit.id==='p_80' && key==='water_bullet')score+=18;
        if(id===48 && key==='insect_plug' && board.round>=4)score+=16;
        if(id===56 && key==='shadow_possession' && board.round>=5)score+=30;
        if(id===57 && key==='sasuke_chidori' && board.tactical.phase)score+=40;
        consider(p,score,key,foe);
      }
    }
  }
  return best;
}

// Use each real deployed player once per round. Every move comes from the live board UI.
export async function playBatchTurns({stage,map,profile,checkpoints,board,cell,wait,click,trace,captureStory}) {
  const history=[],played=new Set();
  const stand=profile==='stand';
  let saved=false;
  for(let n=0;n<120;n++) {
    await wait(()=>{captureStory();return result() || board()?.phase==='player' && board().mode==='browse' && !$('#battle-announcement');},'等待战术队伍');
    if(result())break;
    const b=board(),unit=b.units.find(u=>u.side==='player' && u.hp>0 && !u.ended && !u.fixed);
    if(!unit)throw Error('没有待行动的棋子 '+JSON.stringify(trace));
    if(!b.tactical || b.exam.positions.length)throw Error('仍有金格 '+stage.id);
    const foes=b.units.filter(u=>u.side==='enemy' && u.hp>0);
    const boss=foes.find(u=>u.id==='e_0')??foes[0];
    if(!history.some(row=>row.round===b.round))history.push({round:b.round,units:b.units.map(u=>[u.id,u.x,u.y,u.hp]),phase:b.tactical.phase});
    if((checkpoints || profile==='legacyRear') && b.round===2 && !saved) {
      click('#btn-tactics');click('#tactics-suspend');
      if(profile==='legacyRear') {
        const {readBattleSuspend,writeBattleSuspend}=await import('/src/core/storage.js');
        const slot=readBattleSuspend();
        if(slot?.stageId!==stage.id) throw Error('没有断后战的实战中断档');
        const old=slot.battle;
        old.units=old.units.filter(u=>['p_5','e_0'].includes(u.id));
        old.exam={index:4,evades:2,marks:[],warning:null};
        old.round=5;delete old.tactical;
        Object.assign(old.units[0],{x:6,y:12,hp:408,chakra:2,moved:false,ended:false});
        writeBattleSuspend(stage.id,slot.state,old);
      }
      click('#title-cover');click('#title-resume-battle');
      await wait(()=>board()?.mode==='browse','恢复行动');
      const restored=board();
      if(profile==='legacyRear') {
        const lead=restored.units.find(u=>u.id==='p_5');
        if(lead?.hp!==408 || lead.chakra!==2 || !restored.tactical.legacyEscorted ||
          restored.units.some(u=>u.side==='player' && ['p_1','p_3','p_83'].includes(u.id)))throw Error('旧断后存档中接力角色丢失或已撤出的前队重返战场');
        saved=true;continue;
      }
      if(JSON.stringify(restored.tactical)!==JSON.stringify(b.tactical) || JSON.stringify(restored.units)!==JSON.stringify(b.units))throw Error('战斗恢复时状态变化 '+stage.id);
      saved=true;
    }
    cell(unit);
    if($('#act-exam') || $('[data-exam-skill]'))throw Error('仍有剧情机关 '+stage.id);
    let cells=[unit],moving=false;
    if(!stand && !unit.fixed && !unit.bound && $('#act-move') && !$('#act-move').disabled) {
      click('#act-move');cells=[unit,...board().cells];moving=true;
    }
    const choice=foes.length?decide(stage,map,b,unit,foes,cells,stand,profile==='rear'):{p:cells.sort((a,b)=>a.y-b.y)[0]};
    if(moving) {
      if(same(choice.p,unit))$('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      else cell(choice.p);
      await wait(()=>board()?.mode==='menu','落脚');
    }
    let key=choice.skill;
    if(key) {
      click('#act-skills');
      const row=$('[data-use-skill="'+key+'"]');
      if(!row || row.disabled){
        $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
        key=null;
      }else{
        row.click();if($('#chain-skip'))click('#chain-skip');
        if(key==='shadow_clone') {
          const sakura=b.units.find(u=>u.id==='p_3');
          const score=p=>manhattan(p,boss)+.5*manhattan(p,sakura);
          const bait=board().cells.sort((a,b)=>score(a)-score(b))[0];
          if(!bait)throw Error('没有分身落点');
          cell(bait);click('[data-clone-choice="no"]');
        }
        if(choice.target) {
          if(!board().cells.some(p=>same(p,choice.target)))throw Error('预估射程与菜单不同 '+stage.id+' '+key);
          cell(choice.target);cell(choice.target);
        }
      }
    }
    if(!key) {
      const rest=$('#act-rest');
      if(!stand && rest && !rest.disabled && unit.hp<unit.maxHp*.8)click('#act-rest');
      else click('#act-end');
    }
    played.add(unit.id);
    trace.push([b.round,b.tactical.phase,choice.p.x,choice.p.y,unit.hp,key??'待机',unit.id]);
    await wait(()=>{captureStory();return result() || $('#face-confirm') || board()?.mode==='browse' || board()?.round!==b.round;},'玩家行动 '+JSON.stringify(trace.slice(-3)));
    if($('#face-confirm')) {
      const face=boss && $('[data-face="'+facingToward(choice.p,boss)+'"]');
      if(face)face.click();else click('#face-confirm');
    }
  }
  if(!result())throw Error('战斗超时 '+JSON.stringify(trace));
  if(profile==='legacyRear' && (!saved || !history.some(r=>r.units.some(([id])=>id==='p_92'))))throw Error('未见断后接应');
  const expected=stage.playerUnits.filter(u=>!u.fixed).map(u=>'p_'+u.actorId);
  if(!stand && expected.some(id=>!played.has(id)))throw Error('遗漏出战同伴 '+JSON.stringify([...played]));
  return {history,saved,played:[...played]};
}
