import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES, CAMPAIGN_SEQUENCE } from '../src/data/stages.js';
import { createInitialPartyMember } from '../src/data/actors.js';
import { SKILLS, getEffectiveSkillStats } from '../src/data/skills.js';
import { continuationMaps } from '../src/data/retrievalCampaign.js';
import { invasionMaps } from '../src/data/invasionChapters.js';
import { finalsMap } from '../src/data/examCampaign.js';
import { preliminaryMap } from '../src/data/preliminaryDuel.js';
import { arenas, squadRoles, squadStage, defaultSquad, squadChoices } from '../src/data/squadMatch.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { formationBadges } from '../src/screens/fieldOrders.js';
import { prepareField } from '../src/core/fieldRoutes.js';
import { campaignRoute } from '../src/data/fieldRoutes.js';
import { initTacticalBattle } from '../src/core/tacticalEncounter.js';
import { createExamState } from '../src/core/examEncounter.js';
import { predictAttack, rollAttack, computeMoveRange, canPassTerrain, occupies, barrierBlocks } from '../src/core/combatRules.js';
import { dangerMap, riskAt, planStep, exposureText } from '../src/core/fieldPlanning.js';
import { pincerPartner, watchCells, watchAvailable, watchLimit, activeWatch, startWatch, triggerWatch, clearLegacyOrders } from '../src/core/formation.js';
import { controlPosts, settlePosts, matchResult, pointChange, aimChange, pushValue } from '../src/core/squadMatch.js';
import { forecastImpact, commitImpact } from '../src/core/fieldImpact.js';
import { runTacticalEnemy } from '../src/core/tacticalAI.js';

const maps=[...continuationMaps,...invasionMaps,finalsMap,preliminaryMap];
const at=(x,y)=>({x,y});
const pos=(u,x,y)=>Object.assign(u,{x,y});
const same=(u,p)=>u.x===p.x && u.y===p.y;
const label=u=>[u.x,u.y].join(',');
function board(stage,level=35) {
  const source=maps.find(m=>m.mapId===stage.mapId) ??
    JSON.parse(readFileSync(new URL('../src/data/originalMaps/'+stage.mapId+'.json',import.meta.url)));
  const units=createBattleUnits(stage,{party:[1,2,3].map(id=>createInitialPartyMember(id,level))});
  const b={stage,units,map:prepareField(stage,source),round:1,phase:'player',fieldEffects:[],cloneSerial:0};
  if(stage.exam)createExamState(b);
  if(stage.tactical)initTacticalBattle(b,units);
  return b;
}
const match=(arena='dojo',team=defaultSquad().team)=>board(squadStage({arena,team},STAGES));
function io(b) {
  const read=(id,rank=0)=>({...getEffectiveSkillStats(id,rank),...b.stage.tactical?.skillMods?.[id]});
  return {read,skill:(u,id)=>read(id,u.skillRanks?.[id]),
    canUse:(u,s)=>!u.bound && u.hp>(s.hpCost??0) && u.chakra>=(s.chakraCost??0),
    open:(u,p)=>canPassTerrain(b.map.terrainRows[p.y]?.[p.x],u) && !barrierBlocks(b,u,p.x,p.y) &&
      !b.units.some(v=>v.hp>0 && occupies(v,p.x,p.y))};
}

test('主线地图继续使用查克拉阵和障碍物，不启用夺阵指令与结算',()=>{
  const stages=[40,41,...CAMPAIGN_SEQUENCE].map(id=>STAGES[id]);
  for(const s of stages.slice(0,35)) assert(!campaignRoute(s));
  const late=stages.filter(s=>campaignRoute(s));
  assert.equal(late.length,29);
  for (const s of late) {
    const b=board(s),u=b.units.find(u=>u.side==='player');
    assert(b.map.route.obstacles.length && b.map.route.seals.length);
    assert.equal(dangerMap(b,io(b)).size,0);
    for (const cell of computeMoveRange(b,u)) assert.equal(planStep(b,u,cell,io(b)),null);
    assert.equal(watchAvailable(b,u),false);
    assert.equal(startWatch(b,u,0),false);
    assert.deepEqual(watchCells(b,u),[]);
    assert.deepEqual(controlPosts(b),[]);
    b.phase='enemy';
    assert.equal(settlePosts(b),null);
    assert.equal(matchResult(b),null);
  }
});

test('旧中断档的警戒状态不拦截也不退还已消耗资源，主线两面贴身没有夺阵追伤',()=>{
  const b=board(STAGES[58]),[u,ally]=b.units.filter(u=>u.side==='player');
  const foe=b.units.find(u=>u.side==='enemy');
  pos(u,3,11);pos(foe,3,10);pos(ally,3,9);
  assert.equal(pincerPartner(b,u,foe),null);
  assert(!predictAttack(b,u,foe,{...SKILLS.combo,skillId:'combo'}).pincer);
  u.ended=true;u.facing=0;
  const before=structuredClone(u);
  u.watch={face:0,round:b.round,x:u.x,y:u.y};u.watchReady=b.round+2;
  foe.interceptedRound=0;
  b.tactical.control={player:3,enemy:1,history:[]};
  b.phase='enemy';
  assert(!activeWatch(b,u));
  assert.equal(triggerWatch(b,foe),null);
  clearLegacyOrders(b);
  assert.deepEqual(u,before);
  assert(!('interceptedRound' in foe));
  assert(!('control' in b.tactical));
});

test('三张夺阵地图可逐格试走，推演不会改变局面',()=>{
  for (const {key} of arenas) {
    const b=match(key),u=b.units.find(u=>u.side==='player');
    const before=JSON.stringify(b);
    const grid=dangerMap(b,io(b));
    assert(grid.size>0,key);
    for (const cell of grid.values()) {
      assert.equal(new Set(cell.foes.map(v=>v.id)).size,cell.foes.length);
      assert(exposureText(cell));
    }
    for (const p of computeMoveRange(b,u)) {
      if (same(u,p)) continue;
      const result=planStep(b,u,p,io(b));
      assert(result,key+' '+label(p));
      assert.deepEqual(result.step.path.at(-1),at(p.x,p.y));
      assert.equal(result.step.chakra,result.board.units.find(v=>v.id===u.id).chakra);
    }
    assert.equal(JSON.stringify(b),before,key);
  }
  const b=match();
  delete b.map.route;
  assert.equal(dangerMap(b,io(b)).size,0);
  assert(!watchAvailable(b,b.units[0]));
  assert.equal(planStep(b,b.units[0],at(3,12),io(b)),null);
});

test('三种地形及六人换位组合均无重叠、挡点或不合法出生点，练习属性独立',()=>{
  assert.equal(squadStage({arena:'dojo',team:[1,1,2]},STAGES),null);
  assert.equal(squadStage({arena:'bad',team:[1,2,5]},STAGES),null);
  assert.equal(squadStage({arena:'roof',team:[1,2,99]},STAGES),null);
  for(const {key,blue,red} of arenas) {
    for(const x of squadChoices)for(const y of squadChoices)for(const z of squadChoices) {
      if (new Set([x,y,z]).size!==3)continue;
      const team=[x,y,z],b=match(key,team);
      assert.equal(b.units.length,6);
      assert.deepEqual(b.units.slice(0,3).map(u=>u.actorId),team);
      assert.deepEqual(b.units.map(u=>[u.x,u.y]),[...blue,...red]);
      assert.equal(new Set([...controlPosts(b),...b.units].map(label)).size,9);
      for(const p of controlPosts(b)) {
        assert(!p.side);
        assert.equal(b.map.terrainRows[p.y][p.x],0);
      }
      for(const u of b.units) {
        assert(canPassTerrain(b.map.terrainRows[u.y][u.x],u));
        assert.equal(u.hp,squadRoles[u.actorId].params.hp);
        assert.deepEqual(u.gear,[]);
        assert(u.skills.every(id=>SKILLS[id]));
      }
    }
  }
});

test('试走标明可夺地、行走回查和可吸收的查克拉，原阵与冷却不变',()=>{
  const b=match(),[u]=b.units;
  u.chakra=3;
  pos(u,3,12);
  const before=JSON.stringify(b);
  const {step,board:next}=planStep(b,u,at(3,10),io(b));
  assert.deepEqual([step.steps,step.chakra,step.recovered,step.available,step.order],[2,4,1,2,'西阵归我方']);
  assert.equal(controlPosts(next)[0].player,2);
  assert.equal(planStep(b,u,at(3,6),io(b)),null);
  assert.equal(planStep(b,u,b.units[1],io(b)),null);
  assert.equal(JSON.stringify(b),before);
});

test('多人威胁去重，定身、警戒、蓄力和技能预警改变落点信息',()=>{
  const b=match(),[u,,,e,m,w]=b.units;
  m.bound={turns:1};w.hp=0;
  const enemyCells=()=>dangerMap(b,io(b));
  const grid=enemyCells();
  assert.equal(riskAt(grid,at(3,7)).direct,true);
  assert.equal(riskAt(grid,at(3,10)).direct,false);
  assert(!riskAt(grid,at(3,11)));
  assert([...grid.values()].every(c=>c.foes.length===1));
  pos(u,3,10);
  assert(startWatch(b,u,0));
  const guarded=enemyCells();
  assert(!riskAt(guarded,u));
  delete u.watch;
  delete m.bound;
  assert.deepEqual(riskAt(enemyCells(),u).foes.map(f=>f.id),[e.id]);
  pos(m,4,10);
  assert.deepEqual(riskAt(enemyCells(),u).foes.map(f=>f.id),[e.id,m.id]);
  b.tactical.charges[e.id]={origin:at(e.x,e.y),facing:2,range:3,skillId:'sixty_four'};
  const marked=dangerMap(b,io(b),{name:'预警',cells:[at(3,8)]});
  assert.match(riskAt(marked,at(3,8)).alerts.join(' '),/蓄力.*预警/);
});

test('警戒覆盖两排，掩体可断线，走过友军不拦停，命中一次后需要冷却',()=>{
  const b=match(),[u,v,,e,m]=b.units;
  pos(u,3,11);
  const cp=u.chakra;
  b.map.terrainRows[10][2]=15;
  assert.deepEqual(watchCells(b,u,0).map(label),['3,10','3,9','4,10','4,9']);
  assert(startWatch(b,u,0));
  assert(!startWatch(b,u,0));
  assert.equal(u.chakra,cp-1);
  assert(activeWatch(b,u));
  assert.equal(triggerWatch(b,e),null);
  b.phase='enemy';
  pos(e,3,9); pos(m,3,9);
  assert.equal(triggerWatch(b,e),null);
  pos(m,7,6);
  const stop=triggerWatch(b,e);
  assert.equal(stop.guard,u);
  assert.equal(stop.damage,21);
  assert(!activeWatch(b,u));
  assert(!triggerWatch(b,e));
  b.phase='player';
  pos(v,4,11);assert(startWatch(b,v,0));
  b.phase='enemy';
  assert(!triggerWatch(b,e));
  b.phase='player';b.round++;
  assert(!activeWatch(b,v));
  assert.match(watchLimit(b,u),/下回合/);
  b.round++;
  assert(!watchLimit(b,u));
  u.chakra=0;
  assert(!startWatch(b,u,0));
});

test('警戒不会耗尽最后一点体力，位移和束缚均能解除警戒',()=>{
  const b=match('dojo',[12,1,2]),[lee,u,v]=b.units;
  lee.hp=10;
  assert(!startWatch(b,lee,0));
  lee.hp=11;
  assert(startWatch(b,lee,0));
  assert.equal(lee.hp,1);
  assert(startWatch(b,u,0));u.y++;
  assert(!activeWatch(b,u));
  assert(startWatch(b,v,0));v.bound={turns:1};
  assert(!activeWatch(b,v));
  for(const id of [49,50,51]) {
    const early=board(STAGES[id]);
    assert(!watchAvailable(early,early.units[0]));
  }
});

test('夹击双方通用，正对才生效，未命中不追伤，连携、范围技和会心只算一次',()=>{
  for(const team of ['player','enemy']) {
    const b=match(),[a,h,,x,y]=b.units;
    const [u,partner,t]=team==='player'?[a,h,x]:[x,y,a];
    pos(u,3,11);pos(t,3,10);pos(partner,3,9);
    const pred=over=>predictAttack(b,u,t,{...SKILLS.combo,skillId:'combo',...over});
    assert.equal(pincerPartner(b,u,t),partner);
    const hit=pred({});
    const normal=pred({secondaryTarget:true});
    assert(!normal.pincer);
    assert.equal(hit.totalDamage,normal.totalDamage+Math.round(t.maxHp*.08));
    assert.equal(rollAttack(hit,()=>.9999).damage,0);
    assert.equal(rollAttack(hit,()=>0).damage,rollAttack(normal,()=>0).damage+hit.pincer.damage);
    assert(!pred({followUp:SKILLS.combo}).pincer);
    assert(!pred({power:0}).pincer);
    for(const invalid of [{isClone:true},{bound:{turns:1}},{hp:0},{fixed:true},{ownerId:'owner'},{size:2}]) {
      const old={...partner};
      Object.assign(partner,invalid);
      assert(!pincerPartner(b,u,t));
      Object.keys(invalid).forEach(k=>partner[k]=old[k]);
    }
    pos(partner,4,10);assert(!pincerPartner(b,u,t));
    pos(partner,3,9);t.hp=1;assert(!pred({}).pincer);
  }
});

test('阵心计二、邻格计一，分身不能刷分，击退预览、命中和实际结算一致',()=>{
  const b=match(),[u,h,,e]=b.units;
  pos(u,3,11);pos(h,4,11);pos(e,3,10);
  b.units.push({...u,isClone:true,id:'clone',x:4,y:10});
  const first=()=>controlPosts(b)[0];
  assert.deepEqual(first(),{name:'西',x:3,y:10,player:1,enemy:2,side:'enemy'});
  assert.equal(pointChange(b,h,h,at(2,10)),'西阵相持');
  const attack={...SKILLS.naruto_rasengan,skillId:'naruto_rasengan'};
  const pred=predictAttack(b,u,e,attack);
  pred.impact=forecastImpact(b,u,e,attack,pred.totalDamage);
  assert.equal(aimChange(b,e,pred),'西阵归我方');
  assert.equal(aimChange(b,e,{totalDamage:e.hp}),'西阵归我方');
  assert.equal(first().side,'enemy');
  assert(commitImpact(b,e,pred.impact,()=>.99));
  assert.equal(first().side,'player');
  assert.equal(settlePosts(b),null);
  b.phase='enemy';
  assert.equal(settlePosts(b).player,1);
  assert.equal(settlePosts(b),null);
  assert.equal(b.tactical.control.player,1);
});

test('同分达到目标继续，领先即胜、八轮和局、本体全灭与跨轮比分互不混淆',()=>{
  const b=match(),c=b.tactical.control;
  c.player=7;c.enemy=7;
  assert(!matchResult(b));
  c.enemy++;
  assert.equal(matchResult(b).winner,'enemy');
  c.player++;c.history=Array(8).fill({});
  assert.equal(matchResult(b).winner,'draw');
  c.player=4;c.enemy=3;
  assert.equal(matchResult(b).winner,'player');
  c.history=[];assert(!matchResult(b));
  b.units.push({...b.units[0],id:'clone',isClone:true});
  for(const u of b.units)if(u.side==='player'&&!u.isClone)u.hp=0;
  assert.equal(matchResult(b).winner,'enemy');
  for(const u of b.units)if(u.side==='enemy')u.hp=0;
  assert.equal(matchResult(b).winner,'draw');
});

test('对手会分路夺阵，冲刺分前不为回查放弃阵心，估算击退收益',async()=>{
  const b=match(),blue=b.units.slice(0,3),red=b.units.slice(3);
  b.phase='enemy';
  const ai={...io(b),move:(u,x,y)=>pos(u,x,y),attack:()=>{},recharge:()=>{}};
  for(const e of red)await runTacticalEnemy(b,e,blue,ai);
  assert.deepEqual(controlPosts(b).map(p=>p.side),['enemy',null,'enemy']);
  assert.equal(settlePosts(b).enemy,2);
  b.round++;
  b.tactical.control.enemy=6;
  const [e,,wind]=red;
  pos(e,3,10);e.chakra=0;
  pos(blue[0],3,11);
  await runTacticalEnemy(b,e,blue,ai);
  assert.equal(label(e),'3,10');
  pos(wind,11,9);pos(blue[2],11,10);
  assert(pushValue(b,wind,wind,blue[2],{distance:2,to:at(11,12)},50)>0);
  assert.equal(pushValue(b,wind,wind,blue[2],null,50),0);
});

test('拥挤棋格旁的名字不重叠，镜头边缘换侧，未识破的真假分身显示相同信息',()=>{
  const b=match(),[u,v,,foe]=b.units;
  pos(u,3,13);pos(v,3,11);pos(foe,3,12);
  const tags=()=>formationBadges(b,x=>x.id==='mask',320,false);
  const near=tags();
  assert.equal(near.length,3);
  assert.equal(new Set(near.map(t=>t.y)).size,3);
  assert(near.every(t=>t.l!==null && t.l>t.x && t.hp===1));
  for(const a of [u,v,foe])a.x=9;
  assert(tags().every(t=>t.l!==null && t.l+t.w<t.x));
  const copy={...foe,id:'mask',isClone:true,hp:1,maskedMaxHp:foe.maxHp,x:6};
  b.units.push(copy);
  const labels=formationBadges(b,x=>x===copy,480,true).filter(t=>t.word===foe.shortName);
  assert.equal(labels.length,2);
  assert(labels.every(t=>t.hp===null && t.side==='enemy'));
});
