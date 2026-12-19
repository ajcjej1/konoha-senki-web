import assert from 'node:assert/strict';
import { playExamCampaign } from './regression-exam-campaign.mjs';
import { STAGES } from '../src/data/stages.js';
import { SKILLS, CHAIN_COMBOS } from '../src/data/skills.js';

// Observe HP across the game's actual gold-square actions, including the frames before a victory screen.
export async function checkStoryDamage(page,url,start,end=start) {
  if(start===70 && end===70) {
    const [result]=await playExamCampaign(page,url,{start,end});
    const hp=result.tacticalReport.history.map(row=>row.units.find(([id])=>id==='e_0')[3]);
    assert.equal(hp[0],780);
    assert(hp.some(value=>value>0 && value<=780*.65));
    assert(result.tacticalReport.history.some(row=>row.phase===1));
    for(const move of ['spinach_pill','curry_pill','chili_pill','butterfly_bomb'])
      assert(result.trace.some(row=>row[5]===move),move);
    return hp;
  }
  await page.addInitScript(()=>{
    const board=()=>window.konohaDebug?.inspect().battle;
    window.storyHits=[];
    const fillText=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args) {
      const row=window.storyHits.at(-1);
      const scene=this.canvas.closest('.skill-stage[data-phase="resolve"]');
      if(row && scene && /^-\d+$/.test(text)) {
        const observed=(row.numbers[scene.dataset.skill]??=[]);
        const damage=-Number(text);
        if(!observed.includes(damage)) observed.push(damage);
      }
      return fillText.call(this,text,...args);
    };
    document.addEventListener('click',event=>{
      const button=event.target.closest('#act-exam,[data-use-skill][data-exam-skill]');
      if(!button || button.disabled) return;
      const before=board();
      if(!before || before.stageId===49) return;
      const skillAction=button.getAttribute('data-use-skill');
      const health=b=>b.units.filter(u=>u.side==='enemy').map(u=>({id:u.id,actor:u.actorId,hp:u.hp,max:u.maxHp}));
      const row={stage:before.stageId,index:before.exam.index,skillAction,before:health(before),after:health(before),numbers:{}};
      window.storyHits.push(row);
      const observe=()=>{
        const b=board();
        if(!b || b.stageId!==before.stageId || b.round!==before.round || !['busy','menu','facing'].includes(b.mode)) return;
        row.after=health(b);
        if(b.mode!=='facing') requestAnimationFrame(observe);
      };
      requestAnimationFrame(observe);
    },true);
  });
  await playExamCampaign(page,url,{start,end,profile:'expert'});
  const rows=await page.evaluate(()=>window.storyHits);
  for(let id=start;id<=end;id++) {
    if(id===49 || STAGES[id].tactical) continue;
    const stage=STAGES[id];
    const completed=rows.filter(row=>row.stage===id);
    assert.equal(new Set(completed.map(row=>row.index)).size,stage.exam.steps.length,stage.title+' 剧情命中取样不足');
    for (const {index,skillAction,before,after,numbers} of completed) {
      const step=stage.exam.steps[index];
      if(skillAction && step.skill) assert.equal(skillAction,step.skill,step.action+' 由错误的技能触发');
      const main=before.find(u=>u.id===before[0].id);
      const target=step.hitActor?before.find(u=>u.actor===step.hitActor && u.hp>0):main;
      for(const orig of before) {
        const current=after.find(u=>u.id===orig.id);
        assert(current,'敌方单位失踪 '+step.action);
        let expected=orig.hp;
        if(orig.id===target?.id && step.hit && !stage.exam.training) {
          const final=index===stage.exam.steps.length-1;
          const knockout=final && (step.knockout || stage.exam.ko || id===62);
          expected=knockout ? 0 : Math.max(stage.exam.ko?0:1,orig.hp-Math.ceil(orig.max*.17));
        }
        if (step.form==='human' && orig.id===main.id) expected=Math.min(expected,Math.ceil(orig.max*.18));
        assert.equal(current.hp,expected,JSON.stringify({stage:id,step:step.action,actor:orig.actor,from:orig.hp,expected,actual:current.hp}));
        const skill=SKILLS[step.skill]??Object.values(CHAIN_COMBOS).find(s=>s.id===step.skill);
        const hits=skill?.displayHits??skill?.hits??1;
        if(orig.id===target?.id && step.hit && hits>1 && orig.hp-current.hp>=hits) {
          const amount=(orig.hp-current.hp)/hits;
          assert(numbers[step.skill]?.some(n=>n===Math.floor(amount)||n===Math.ceil(amount)),
            JSON.stringify({stage:id,step:step.action,hits,numbers}));
        }
      }
    }
  }
  return rows.filter(r=>STAGES[r.stage].exam.steps[r.index]?.hit).map(r=>[r.stage,STAGES[r.stage].exam.steps[r.index].action,
    ...r.before.flatMap(u=>{const d=u.hp-r.after.find(a=>a.id===u.id)?.hp;return d?[d]:[];})]);
}

// Restore legal battle states to check damage through the skill and tool target UI.
export async function checkLateCombatMenus(page,url) {
  await page.goto(url);
  return page.evaluate(async()=>{
    const [{STAGES},{createBattleUnits},{createInitialPartyMember},{renderBattleScreen},
      {continuationMaps},{preliminaryMap},{finalsMap}]=await Promise.all([
      import('/src/data/stages.js'),import('/src/screens/battleDeployment.js'),import('/src/data/actors.js'),
      import('/src/screens/battleScreen.js'),
      import('/src/data/retrievalCampaign.js'),import('/src/data/preliminaryDuel.js'),import('/src/data/examCampaign.js')]);
    const maps=[...continuationMaps,preliminaryMap,finalsMap,...(await(await fetch('/data/original-maps-actors.json')).json()).maps];
    const {initTacticalBattle,awakenUnit}=await import('/src/core/tacticalEncounter.js');
    const records=[];
    for(const [id,actorId,ability,hp] of [
      [66,81,'slug_acid'],[72,15,'black_ant'],[73,16,'wind_scythe'],[74,12,'drunken_fist'],
      [77,1,'fox_arm'],[77,1,'shuriken'],[70,6,'butterfly_bomb',2],[68,2,'lions_barrage'],
      [70,6,'human_boulder',2],
    ]) {
      const stage=STAGES[id],map=maps.find(m=>m.mapId===stage.mapId);
      const gameState={party:[1,2,3].map(a=>createInitialPartyMember(a,35,['shuriken','pill'])),flags:{}};
      const units=createBattleUnits(stage,gameState);
      const state={stage,map,units,cloneSerial:0,round:6,phase:'player'};
      initTacticalBattle(state,units);
      const host=units[0],foe=units.find(u=>u.id==='e_0');
      if(ability==='fox_arm') {
        host.hp=Math.floor(host.maxHp*.65);
        if(!awakenUnit(state,host)) throw Error('无法在当前血线给鸣人觉醒');
      }
      const bench=stage.tactical.reinforcements??[stage.tactical.reinforcement].filter(Boolean);
      const preset=bench.find(p=>p.actorId===actorId);
      if(preset) units.push(createBattleUnits({...stage,playerUnits:[preset],enemies:[]},gameState)[0]);
      const actor=units.find(u=>u.actorId===actorId && u.side==='player');
      Object.assign(foe,{x:5,y:7,facing:2,hp:hp??foe.hp});
      // This checkpoint exercises the finisher on an opponent already captured by Black Ant.
      if(ability==='black_ant') foe.bound={skill:'black_ant_trap',turns:1};
      Object.assign(actor,{x:5,y:8,ended:false,moved:false,chakra:actor.maxChakra});
      if(ability==='butterfly_bomb') {
        const {applyPartOneSelf}=await import('/src/core/partOneCombat.js');
        for(const pill of ['spinach_pill','curry_pill','chili_pill']) applyPartOneSelf(actor,{id:pill});
      }
      const resume={...state,inspectId:actor.id,activeId:actor.id,mode:'menu',fieldEffects:[],roundEventsShown:[],crisisTriggered:[]};
      const canvas=document.querySelector('#game-canvas'),uiLayer=document.querySelector('#ui-layer');
      let controller,won=false;
      const dispose=renderBattleScreen({canvas,uiLayer,stage,mapData:map,gameState,resume,getSpeed:()=>100,setSpeed:()=>{},
        registerDebug:dbg=>controller=dbg,random:()=>.35,onVictory:()=>{won=true;},onDefeat:()=>{},onRetreat:()=>{},onRestart:()=>{}});
      const board=()=>controller.inspect();
      const click=s=>{const e=document.querySelector(s);if(!e||e.disabled) throw Error(ability+' '+s+' '+uiLayer.innerText.slice(-460));e.click();};
      const tile=p=>{const c=board().camera,r=canvas.getBoundingClientRect();canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,
        clientX:r.left+((p.x+.5)*c.tileWidth-c.x)*r.width/c.width,clientY:r.top+((p.y+.5)*c.tileHeight-c.y)*r.height/c.height}));};
      try {
        if(document.querySelector('#act-exam')) throw Error(ability+' 出现剧情机关');
        click('#act-skills');
        const selector=ability==='shuriken'?'[data-use-tool="0"]':'[data-use-skill="'+ability+'"]';
        const button=document.querySelector(selector);
        if(!button || button.hasAttribute('data-exam-skill')) throw Error(ability+' 缺少普通技能入口');
        click(selector);
        if(document.querySelector('#chain-skip')) click('#chain-skip');
        tile(foe);tile(foe);
        const until=performance.now()+12000;
        while(board().mode==='busy' && board().units.find(u=>u.id===foe.id).hp===foe.hp) {
          if(performance.now()>until) throw Error(ability+' 超时');
          await new Promise(r=>setTimeout(r,20));
        }
        const current=board().units.find(u=>u.id===foe.id);
        const dealt=foe.hp-current.hp;
        if(hp==null?dealt<=1:current.hp!==0)throw Error(JSON.stringify({id,ability,dealt,hp:current.hp,mode:board().mode}));
        if(hp) while(!won) {
          if(performance.now()>until) throw Error(ability+' 击倒未进入胜利结算');
          await new Promise(r=>setTimeout(r,20));
        }
        records.push({id,actor:actor.actorId,ability,dealt,remaining:current.hp});
      } finally {dispose();}
    }
    return records;
  });
}
