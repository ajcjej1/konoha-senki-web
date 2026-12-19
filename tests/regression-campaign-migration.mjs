import assert from 'node:assert/strict';
import {CAMPAIGN_SEQUENCE, campaignPassed, migrateCampaign, storyStageNumber, STAGES} from '../src/data/stages.js';
import {battleOutcome, initTacticalBattle} from '../src/core/tacticalEncounter.js';
import {runTacticalEnemy, tacticalThreatCells} from '../src/core/tacticalAI.js';
import {createBattleUnits} from '../src/screens/battleDeployment.js';
import {createInitialPartyMember} from '../src/data/actors.js';
import {predictAttack} from '../src/core/combatRules.js';
import {healingAmount, TOOLS} from '../src/data/tools.js';
import {SKILLS} from '../src/data/skills.js';

export async function checkMigrationRules() {
  const original=CAMPAIGN_SEQUENCE.filter(id=>id!==161 && id!==162);
  const next=state=>CAMPAIGN_SEQUENCE.find(id=>!campaignPassed(state,id));
  for(const [last,active,expected,passed] of [
    [107,null,21,[]],[61,null,161,[]],[62,null,162,[161]],[63,null,64,[161,162]],
    [61,62,62,[161]],[62,63,63,[161,162]],[77,null,undefined,[161,162]],
  ]) {
    const clearedStages=original.slice(0,original.indexOf(last)+1);
    const state={clearedStages:[...clearedStages],storyCleared:last===77};
    migrateCampaign(state,active);
    assert.deepEqual(state.flags.legacyPassed,passed);
    assert.equal(next(state),expected);
    assert.deepEqual(state.clearedStages,clearedStages);
    const snapshot=structuredClone(state);
    assert.deepEqual(migrateCampaign(state,77),snapshot);
  }
  assert.deepEqual([61,161,62,162,63,77].map(storyStageNumber),[50,50,51,51,52,66]);

  const map={width:8,height:8,terrainRows:Array.from({length:8},()=>Array(8).fill(0))};
  const party=[1,2,3].map(id=>createInitialPartyMember(id,35));
  const [hero,,,snake]=createBattleUnits(STAGES[46],{party});
  const hit=predictAttack({stage:STAGES[46],units:[hero,snake]}, {...hero,x:2,y:3},
    {...snake,x:2,y:2,facing:2}, {...SKILLS.combo,soloAttack:true});
  assert(hit.perHit>1);
  const meds=snake.gear.map(id=>TOOLS[id]).filter(tool=>tool.category==='heal');
  assert.equal(meds.length,1);
  assert.equal(healingAmount(meds[0],snake.maxHp),Math.round(snake.maxHp*.12));

  const protectedUnit={...hero,id:'p_3',actorId:3,x:3,y:3};
  const clone={...protectedUnit,id:'clone_1',isClone:true,hp:0};
  const guard={...snake,id:'e_0',x:6,y:3,hp:0};
  const board={stage:{protectActorId:3,tactical:{roles:{},objective:b=>b.tactical.evacuated}},round:10,
    units:[protectedUnit,clone,guard],tactical:{evacuated:false},map};
  assert.equal(battleOutcome(board),null);
  board.tactical.evacuated=true;
  assert.equal(battleOutcome(board),'victory');
  protectedUnit.hp=0;
  assert.equal(battleOutcome(board),'defeat');

  const [medic,ally]=[{...guard,id:'e_0',x:2,y:2},{...guard,id:'e_1',x:2,y:3}];
  Object.assign(medic,{hp:100,maxHp:100,skills:['slug_heal'],chakra:8,fixed:true});
  Object.assign(ally,{hp:20,maxHp:100});
  Object.assign(hero,{x:4,y:2,hp:1});
  const role={archetype:'duelist',skills:['slug_heal']};
  const battle={round:1,units:[hero,medic,ally],map,stage:{tactical:{roles:{e_0:role}}}};
  const actions=[];
  const io={attack:(u,t,s)=>actions.push(['attack',t.id,s.id]),heal:(u,t,s)=>actions.push(['heal',t.id,s.id]),
    move:()=>{},self:()=>{},scene:()=>{}};
  assert(!tacticalThreatCells(battle,medic,[]).some(p=>p.x===hero.x && p.y===hero.y));
  await runTacticalEnemy(battle,medic,[hero],io);
  assert.deepEqual(actions,[['heal','e_1','slug_heal']]);
  ally.hp=100;
  battle.round++;
  await runTacticalEnemy(battle,medic,[hero],io);
  assert.equal(actions.length,1);

  const stage=STAGES[58],fresh=createBattleUnits(stage,{party});
  const shikamaru={...fresh.find(u=>u.id==='p_5'),x:5,y:7,chakra:1,gear:[],ended:true};
  const oldEnemy={...fresh.find(u=>u.id==='e_0'),x:6,y:5};
  const familiar={...oldEnemy,id:'beast_6',actorId:81,ownerId:'e_0',isClone:true,cloneKind:'beast',hp:0};
  const resume={exam:{index:4},units:[shikamaru,oldEnemy,familiar]};
  const rearGuard={stage,units:structuredClone(resume.units),map,round:5};
  initTacticalBattle(rearGuard,fresh,resume);
  assert(!rearGuard.units.some(u=>['p_1','p_3','p_83'].includes(u.id)));
  assert.deepEqual(rearGuard.units.find(u=>u.id==='beast_6'),familiar);
  const restored=rearGuard.units.find(u=>u.id==='p_5');
  assert.deepEqual([restored.chakra,restored.ended,restored.x,restored.y],[1,true,5,7]);
  assert.equal(battleOutcome(rearGuard),null);
  return '7 种旧进度、复合目标、治疗选敌、分身、旧接力与塔前正面单击 '+hit.perHit+' 点';
}

export async function checkLegacyCampaignMenu(page,url) {
  for(const [last,scene,expected,passed] of [[61,'hub',161,[]],[62,'hub',162,[161]],[62,'briefing',63,[161,162]]]) {
    await page.goto(url+'/?debug=1');
    await page.evaluate(async ({last,scene})=>{
      const {CAMPAIGN_SEQUENCE}=await import('/src/data/stages.js');
      const {createInitialPartyMember}=await import('/src/data/actors.js');
      const old=CAMPAIGN_SEQUENCE.filter(id=>id!==161 && id!==162);
      const state={party:[1,2,3].map(id=>createInitialPartyMember(id,35)),inventory:{pill:2},playTimeSec:185,
        flags:{freeMode:true,customExamPassed:true},clearedStages:[40,41,...old.slice(0,old.indexOf(last)+1)],currentRegion:'konoha'};
      localStorage.setItem('konoha_senki_web_saves_v1',JSON.stringify([{state,stageId:scene==='briefing'?63:null,
        sceneType:scene,chapterTitle:'中忍考试',slot:1,savedAt:'2026-11-28 20:00:00'}]));
    },{last,scene});
    await page.reload();
    await page.locator('#title-cover').click();
    await page.locator('#title-load').click();
    await page.locator('[data-slot="0"]').click();
    if(scene==='hub') await page.locator('[data-action="exam-story"]').click();
    await page.locator('#briefing-root').waitFor();
    await page.locator('#briefing-root').click();
    await page.locator('#bf-start').click();
    await page.locator('#story-skip').click();
    await page.waitForFunction(id=>window.konohaDebug?.inspect().battle?.stageId===id,expected);
    const {state,battle}=await page.evaluate(()=>window.konohaDebug.inspect());
    assert.deepEqual(state.flags.legacyPassed,passed);
    assert.equal(state.inventory.pill,2);
    assert(!state.clearedStages.includes(expected));
    assert.equal(battle.round,1);
  }
  for (const id of [61,62,63]) await resumeOriginalExamBattle(page,url,id);
  return '旧据点 61→161、62→162，63 简报与 61/62/63 战斗中断经标题恢复。62 的文太、选中项与场效归属保留';
}

async function resumeOriginalExamBattle(page,url,id) {
  await page.goto(url+'/?debug=1');
  await page.evaluate(async id=>{
    const {CAMPAIGN_SEQUENCE,STAGES}=await import('/src/data/stages.js');
    const {createInitialPartyMember}=await import('/src/data/actors.js');
    const {createBattleUnits}=await import('/src/screens/battleDeployment.js');
    const {placeBeast}=await import('/src/core/battleSummons.js');
    const old=CAMPAIGN_SEQUENCE.filter(n=>n!==161 && n!==162);
    const state={party:[1,2,3].map(n=>createInitialPartyMember(n,35)),inventory:{pill:2},playTimeSec:185,
      flags:{freeMode:true,customExamPassed:true},clearedStages:[40,41,...old.slice(0,old.indexOf(id))],currentRegion:'konoha'};
    const roster=createBattleUnits(STAGES[id],state);
    const lead=roster[0],enemy=roster.find(u=>u.side==='enemy');
    enemy.fixed=true;enemy.aiType='examOpponent';enemy.isTarget=false;
    const battle={units:[lead,enemy],phase:'player',mode:'menu',round:4,chests:[],fieldEffects:[],roundEventsShown:[],
      crisisTriggered:[],cloneSerial:0,exam:{index:2,hits:1,marks:[],evades:1,warning:null}};
    let selected=lead;
    if(id===62) {
      selected=placeBeast(battle,lead,80,{x:5,y:12});
      Object.assign(selected,{ended:false,chakra:2,hp:Math.ceil(selected.maxHp*.64)});
      battle.exam.form='summons';
      battle.fieldEffects.push({kind:'barrier',side:'player',ownerId:selected.id,x:4,y:12,expires:6});
    } else {
      lead.chakra=1;
      if(id===61)battle.exam.treeHits=1;
    }
    battle.activeId=battle.inspectId=selected.id;
    battle.cursor={x:selected.x,y:selected.y};
    localStorage.setItem('konoha_web_battle_suspend',JSON.stringify({version:1,stageId:id,state,battle}));
  },id);
  await page.reload();
  await page.locator('#title-cover').click();
  await page.locator('#title-resume-battle').click();
  await page.waitForFunction(id=>{
    document.querySelector('.round-story #story-skip')?.click();
    const b=window.konohaDebug?.inspect()?.battle;
    return b?.stageId===id && b.mode==='menu';
  },id);
  const {battle,state}=await page.evaluate(()=>window.konohaDebug.inspect());
  assert.equal(battle.round,4);
  assert.deepEqual(state.flags.legacyPassed,id===61?[]:id===62?[161]:[161,162]);
  if(id===62) {
    const toads=battle.units.filter(u=>u.actorId===80);
    assert.equal(toads.length,1);
    const [toad]=toads;
    assert.equal(toad.isClone,false);
    assert.deepEqual([toad.id,toad.x,toad.y,toad.chakra,toad.moved,toad.ended],['p_80',5,12,2,true,false]);
    assert.equal(battle.activeUnitId,toad.id);
    assert.equal(battle.fieldEffects.length,1);
    await page.locator('#btn-tactics').click();await page.locator('#tactics-suspend').click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('konoha_web_battle_suspend')).battle);
    assert.deepEqual([saved.activeId,saved.inspectId,saved.fieldEffects[0].ownerId],['p_80','p_80','p_80']);
  } else {
    assert.equal(battle.units.find(u=>u.id===battle.activeUnitId).chakra,1);
    if(id===61)assert.equal(battle.units.find(u=>u.id==='p_3').hp,175);
    else {
      assert.equal(battle.exam.positions.length,0);
      assert.equal(battle.units.length,4,'旅馆旧档补齐鸣人与鬼鲛');
    }
  }
}
