const $=s=>document.querySelector(s);
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export async function playMonthTraining({stage,map,profile,checkpoints,board,cell,wait,click,trace,captureStory}) {
  const {trainingRockRows}=await import('/src/core/monthTraining.js');
  const original=(await (await fetch('/data/original-maps-actors.json')).json()).maps.find(m=>m.mapId===24);
  if(original.terrainRows.some((row,y)=>row.some((value,x)=>trainingRockRows[y+1][x+1]!==value)))
    throw Error('石阵碰撞与原版地图像素未对齐');
  const states=[],moves=new Map();
  let saved=false;
  const migrated=[];
  async function checkHistoricalStage(b,index) {
    const {readBattleSuspend,writeBattleSuspend}=await import('/src/core/storage.js');
    click('#btn-tactics');click('#tactics-suspend');
    const original=readBattleSuspend();
    if(original?.stageId!==stage.id) throw Error('没有修行关的实战中断档');
    const old=structuredClone(original.battle);
    delete old.tactical;old.exam={index,marks:[],hits:0,evades:0,form:null,warning:null};
    const oldTeacher=old.units.find(u=>u.id==='e_0');
    Object.assign(oldTeacher,{actorId:7,visualActorId:7,fixed:true,aiType:'examOpponent',skills:['combo']});
    const lead=old.units.find(u=>u.side==='player' && !u.isClone);
    lead.skills=['combo'];oldTeacher.x=8;oldTeacher.y=5;
    writeBattleSuspend(stage.id,original.state,old);
    try {
      click('#title-cover');click('#title-resume-battle');
      await wait(()=>board()?.mode==='browse','旧修行进度迁移');
      const loaded=board(),hero=loaded.units.find(u=>u.side==='player' && !u.isClone),teacher=loaded.units.find(u=>u.side==='enemy');
      if(hero.hp!==lead.hp || teacher.fixed || loaded.units.filter(u=>u.side==='enemy').length!==1 ||
         (index===1 ? !(hero.actorId===1 && hero.skills.includes('toad_pact') && hero.chakra>=3 && teacher.actorId===78)
           : !(hero.actorId===2 && hero.skills.includes('sasuke_chidori') && teacher.actorId===7 && loaded.tactical.eyeUntil>=b.round)))
        throw Error('旧修行中断未正确迁移 '+JSON.stringify({index,hero,teacher}));
      migrated.push(index);
      click('#btn-tactics');click('#tactics-suspend');
    } finally {
      writeBattleSuspend(stage.id,original.state,original.battle);
    }
    click('#title-cover');click('#title-resume-battle');await wait(()=>board()?.mode==='browse','恢复实战原档');
  }
  async function capture(id){if(window.trainingCapture)await window.trainingCapture(id);}
  const done=()=>$('#res-victory') || $('#res-defeat');
  const end=async()=>{await wait(()=>$('#face-confirm')||done(),'结算招式');if($('#face-confirm'))click('#face-confirm');};
  const maxActions=profile==='stand'?60:38;
  for(let actions=0;actions<maxActions;actions++){
    await wait(()=>{captureStory();return done() || board()?.phase==='player' && board().mode==='browse' && !$('#battle-announcement');},'修行回合');
    if(done())break;
    const b=board(),boss=b.units.find(u=>u.id==='e_0'),hero=b.units.find(u=>u.side==='player' && !u.isClone);
    if(b.exam.positions?.length || boss.fixed)throw Error('修行不应出现金格或固定老师');
    const previous=moves.get(boss.actorId)??[];
    if(!previous.some(p=>distance(p,boss)===0))previous.push({x:boss.x,y:boss.y});
    moves.set(boss.actorId,previous);
    const lesson=b.tactical.lesson;
    if(lesson==='chidori')map={...map,terrainRows:trainingRockRows};
    if(!states.length)await capture('01-溪岸师徒初始站位');
    if(lesson==='chidori' && !states.some(s=>s.lesson==='chidori'))await capture('04-卡卡西岩壁起点');
    if(lesson==='chidori' && (moves.get(7)?.length??0)>1)await capture('05-卡卡西切位后');
    if(!states.some(s=>s.lesson===lesson && s.round===b.round))states.push({lesson,round:b.round,hp:hero.hp,bossHp:boss.hp,teacher:[boss.x,boss.y]});
    if(checkpoints && lesson==='pact' && !migrated.includes(1)){
      await checkHistoricalStage(b,1);continue;
    }
    if(checkpoints && !saved && lesson==='chidori'){
      await checkHistoricalStage(b,3);
      click('#btn-tactics');click('#tactics-suspend');click('#title-cover');click('#title-resume-battle');
      await wait(()=>board()?.mode==='browse','岩壁修行读档');
      if(JSON.stringify(b.units)!==JSON.stringify(board().units)||board().tactical.lesson!=='chidori')throw Error('读档改变了岩壁对阵 '+JSON.stringify(b.units.map((u,i)=>Object.fromEntries(Object.keys(u).filter(k=>JSON.stringify(u[k])!==JSON.stringify(board().units[i]?.[k])).map(k=>[k,[u[k],board().units[i]?.[k]]])))));
      saved=true;continue;
    }
    if(profile==='stand'){trace.push([b.round,0,hero.x,hero.y,hero.hp,'待机']);click('#btn-end-turn');continue;}
    const toad=b.units.find(u=>u.actorId===80 && u.hp>0 && !u.ended);
    const actor=lesson==='pact' && b.tactical.contract && !b.tactical.practiceHit && toad ? toad : hero;
    if(actor.ended){click('#btn-end-turn');continue;}
    cell(actor);
    if(profile==='skip'){trace.push([b.round]);click('#exam-skip-training');continue;}
    if($('#act-exam'))throw Error('仍有踩格子指令');
    if(lesson==='pact' && b.tactical.contract && b.tactical.practiceHit){click('#act-end');await end();continue;}
    const distanceToBoss=p=>distance(p,boss);
    if(lesson==='pact' && !b.tactical.contract && actor.chakra<3){
      click('#act-chakra');for(let n=0;n<3 && !$('#ch-inc').disabled;n++)click('#ch-inc');
      click('#ch-ok');await end();trace.push([b.round,0,actor.x,actor.y,actor.hp,'凝聚查克拉']);continue;
    }
    if(actor.actorId===1 && b.tactical.contract && !toad && !b.tactical.practiceHit){
      // Let the contracted toad make its first field attack through its own menu.
      click('#act-end');await end();continue;
    }
    click('#act-move');
    const options=[actor,...board().cells];
    const score=p=>{
      const d=distanceToBoss(p);
      if(lesson==='chidori'){
        const aligned=p.x===boss.x || p.y===boss.y;
        const ray=aligned && Array.from({length:Math.max(0,d-1)},(_,i)=>map.terrainRows[p.y+Math.sign(boss.y-p.y)*(i+1)]?.[p.x+Math.sign(boss.x-p.x)*(i+1)]).every(t=>t!==15 && t!==7);
        return (aligned && ray && d>=2 && d<=3 ? 0:25)+Math.abs(d-2);
      }
      return actor.actorId===1 ? Math.abs(d-3) : Math.abs(d-2);
    };
    const at=options.sort((a,b)=>score(a)-score(b) || distance(a,actor)-distance(b,actor))[0];
    if(distance(actor,at)){cell(at);await wait(()=>board().mode==='menu','完成移动');}
    else $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    if(lesson==='chidori' && !(b.tactical.eyeUntil>=b.round)){
      click('#act-skills');click('[data-use-skill="sharingan"]');if($('#chain-skip'))click('#chain-skip');await end();
      trace.push([b.round,1,at.x,at.y,actor.hp,'写轮眼']);continue;
    }
    if(lesson==='chidori' && score(at)>=25){
      click('#act-end');await end();trace.push([b.round,1,at.x,at.y,actor.hp,'绕石阵']);continue;
    }
    click('#act-skills');
    const skill=actor.actorId===1?'toad_pact':actor.actorId===80?'water_bullet':'sasuke_chidori';
    click('[data-use-skill="'+skill+'"]');
    if(actor.actorId===1){
      const pos=board().cells.sort((a,b)=>distanceToBoss(a)-distanceToBoss(b))[0];cell(pos);await end();
      await capture('02-文太落地');trace.push([b.round,0,pos.x,pos.y,actor.hp,'结契通灵']);continue;
    }
    if(!board().cells.some(p=>distance(p,boss)===0))throw Error('进攻线路没有抵达老师 '+JSON.stringify({skill,at,boss,cells:board().cells}));
    cell(boss);
    if(actor.actorId===2)await capture('06-写轮眼千鸟直线命中预览');
    if(actor.actorId===2 && window.trainingCapture)window.tacticalClashPreview=true;
    cell(boss);
    if(actor.actorId===2 && window.trainingCapture){
      await wait(()=>$('.skill-stage[data-skill="sasuke_chidori"][data-phase="resolve"][data-impact]'),'真实千鸟命中');
      await capture('07-千鸟击中卡卡西');
      window.tacticalClashPreview=false;
    }
    await end();
    if(actor.actorId===80)await capture('03-文太与自来也对练');
    trace.push([b.round,lesson==='pact'?0:1,at.x,at.y,actor.hp,skill]);
  }
  if(!done())throw Error('训练未结束 '+JSON.stringify(states));
  if(profile!=='skip' && profile!=='stand'){
    if(!trace.some(s=>s[5]==='water_bullet') || !trace.some(s=>s[5]==='sasuke_chidori') || ![78,7].every(id=>moves.get(id)?.length>=2))
      throw Error('没有实打通过两位移动导师 '+JSON.stringify({states,trace}));
  }
  return {saved,migrated,states,teacherPositions:Object.fromEntries(moves)};
}
