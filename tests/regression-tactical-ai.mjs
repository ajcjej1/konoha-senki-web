import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceTacticalPhases, recordTacticalHit, tacticalObjectiveMet } from '../src/core/tacticalEncounter.js';
import { interruptTacticalCharge, puppetThreadCells, runTacticalEnemy, tacticalAttackCells, tacticalRay, tacticalThreatCells } from '../src/core/tacticalAI.js';

function unit(id,side,x,y) {
  return {id,actorId:side==='enemy'?2:1,side,x,y,facing:1,hp:200,maxHp:200,chakra:12,maxChakra:12,
    stats:{move:3,attack:30,defense:21,agility:12,seal:12},skills:['combo'],skillRanks:{}};
}
function board(role) {
  const enemy=unit('e_0','enemy',1,2),hero=unit('p_1','player',5,2);
  const battle={round:1,units:[enemy,hero],map:{width:8,height:6,terrainRows:Array.from({length:6},()=>Array(8).fill(0))},
    stage:{tactical:{roles:{e_0:role}}}};
  const actions=[];
  const io={
    move:(u,x,y)=>Object.assign(u,{x,y}),
    attack:(u,t,a)=>{actions.push({type:'attack',id:a.skillId,target:t.id,from:[u.x,u.y]});u.chakra-=a.chakraCost??0;},
    self:(u,s)=>{actions.push({type:'self',id:s.id});u.chakra-=s.chakraCost;},
    scene:(u,s,options)=>actions.push({type:'scene',id:s.skillId,options}),
    defend:()=>{},
  };
  const run=(actor=enemy)=>runTacticalEnemy(battle,actor,[hero],io);
  return {enemy,hero,battle,io,actions,run};
}

test('妖狐之腕从斜角沿空格拉近，双侧封住时无法隔岩发动',()=>{
  const {battle,enemy,hero}=board({archetype:'duelist'});
  Object.assign(enemy,{x:2,y:2});
  Object.assign(hero,{x:3,y:3});
  battle.tactical={charges:{e_0:{}},units:{},hits:0};
  battle.stage.tactical.effects={fox_arm:{pull:1,interrupt:true}};
  const skill={id:'fox_arm',range:2};
  battle.map.terrainRows[3][2]=7;
  battle.map.terrainRows[2][3]=7;
  const canReach=()=>tacticalAttackCells(battle,hero,skill).some(p=>p.x===enemy.x && p.y===enemy.y);
  assert.equal(canReach(),false);
  battle.map.terrainRows[2][3]=0;
  assert.equal(canReach(),true);
  recordTacticalHit(battle,hero,enemy,skill,10);
  assert.deepEqual([enemy.x,enemy.y],[3,2]);
  assert.equal(battle.tactical.charges.e_0,undefined);
});

test('刚好六成体力触发一次阶段，一成半和直接击倒都能结算',()=>{
  const {battle,enemy}=board({archetype:'duelist'});
  const phase={at:.6,skills:['dark_chidori']};
  Object.assign(battle.stage.tactical,{phases:[phase],finishAt:.15});
  battle.tactical={phase:0,hits:0};
  enemy.hp=121;
  assert.deepEqual(advanceTacticalPhases(battle),[]);
  enemy.hp=120;
  assert.deepEqual(advanceTacticalPhases(battle),[phase]);
  assert(enemy.skills.includes('dark_chidori'));
  assert.deepEqual(advanceTacticalPhases(battle),[]);
  enemy.hp=31;
  assert.equal(tacticalObjectiveMet(battle),false);
  for (const hp of [30,0]) {
    enemy.hp=hp;
    assert.equal(tacticalObjectiveMet(battle),true);
    assert.equal(enemy.hp,hp);
  }
});

test('直线止于第一个身体、岩壁和对手屏障，玩家与敌人共用受击格',()=>{
  const {battle,enemy,hero}=board({});
  assert.deepEqual(tacticalRay(battle,enemy,1,7).map(p=>p.x),[2,3,4,5]);
  battle.units.push(unit('p_2','player',3,2));
  assert(!tacticalAttackCells(battle,enemy,{range:7,lineOnly:true}).some(p=>p.x===hero.x && p.y===hero.y));
  battle.map.terrainRows[2][2]=7;
  assert.deepEqual(tacticalRay(battle,enemy,1,7),[]);
  battle.map.terrainRows[2][2]=0;
  battle.fieldEffects=[{kind:'barrier',side:'player',x:2,y:2}];
  assert.deepEqual(tacticalRay(battle,enemy,1,7),[]);
});

test('黑千鸟只预付一次，截断无补发，射线不会追踪走位',async()=>{
  const {enemy,battle,actions,run,hero}=board({archetype:'duelist',skills:['dark_chidori']});
  enemy.hp=120;
  await run();
  const charge=battle.tactical.charges.e_0;
  assert(charge && charge.round===1 && charge.cells.length>0);
  assert.equal(enemy.chakra,9);
  await run(); assert.equal(actions.length,1);
  battle.round=2;await run();
  assert.equal(actions.at(-1).id,'dark_chidori');assert.equal(actions.at(-1).type,'attack');
  assert.equal(enemy.chakra,9);
  battle.round=4;await run();assert(interruptTacticalCharge(battle,enemy));
  assert.equal(interruptTacticalCharge(battle,enemy),false);
  assert.equal(enemy.chakra,6);
  battle.round=7;await run();
  const direction=battle.tactical.charges.e_0.facing;
  if (direction%2) hero.y++;else hero.x++;
  battle.round++;await run();
  assert.equal(actions.at(-1).options.hit,false);assert.equal(enemy.chakra,3);
});

test('蓄力时从近身拉开并避开可用的妖狐之腕，僵持在窄地时仍可就地瞄准',async()=>{
  const {battle,enemy,hero,run}=board({archetype:'duelist',skills:['dark_chidori']});
  battle.stage.tactical.effects={fox_arm:{interrupt:true,pull:1}};
  battle.stage.tactical.skillMods={fox_arm:{range:2}};
  hero.skills.push('fox_arm');
  Object.assign(enemy,{x:4,y:2,hp:100}); Object.assign(hero,{x:5,y:2});
  await run();
  const c=battle.tactical.charges.e_0;
  assert(c && c.cells.some(p=>p.x===hero.x && p.y===hero.y));
  assert(Math.abs(enemy.x-hero.x)+Math.abs(enemy.y-hero.y)>2);
  assert.deepEqual(c.origin,{x:enemy.x,y:enemy.y});
  const tight=board({archetype:'duelist',skills:['dark_chidori']});
  Object.assign(tight.hero,{x:2,y:2});tight.enemy.hp=100;
  tight.battle.map.terrainRows.forEach((row,y)=>row.forEach((_,x)=>{
    if(y!==2 || x<1 || x>2) row[x]=15;
  }));
  await tight.run();
  assert.deepEqual(tight.battle.tactical.charges.e_0.origin,{x:1,y:2});
});

test('实际落脚失败时重新确定招式，守卫仅明确防守时停步',async()=>{
  const {battle,actions,io,enemy,run}=board({archetype:'warden',skills:['byakugan_strike']});
  io.move=()=>{};
  await run();assert.equal(actions.length,0);
  io.move=(u,x,y)=>Object.assign(u,{x,y});
  battle.round++;await run();
  assert.notEqual(enemy.x,1);assert.equal(actions.at(-1).type,'attack');
});

test('傀儡被切线的回合不能出手，恢复连接后两人分别选位',async()=>{
  const {battle,enemy,hero,run,actions}=board({archetype:'puppeteer_pair',skills:['combo'],puppetId:'e_1'});
  const puppet=unit('e_1','enemy',4,2);
  battle.units.push(puppet);
  battle.stage.tactical.roles.e_1={archetype:'puppeteer_pair',skills:['puppet_needles'],controllerId:'e_0'};
  hero.x=3;
  assert(puppetThreadCells(battle,enemy,puppet).some(p=>p.x===3 && p.y===2));
  await run(puppet);assert.equal(actions.length,0);
  assert.equal(battle.tactical.puppetDisabledUntil,1);
  hero.y=3;battle.round++;
  await run(puppet);
  assert.equal(actions.at(-1).type,'attack');
});

test('蓄力后可由另一单位挡线，原地受缚会丢失已经支付的蓄力',async()=>{
  const {battle,enemy,hero,actions,run}=board({archetype:'duelist',skills:['dark_chidori']});
  enemy.fixed=true;enemy.hp=100;
  await run();
  const charge=battle.tactical.charges.e_0;
  assert(charge.cells.some(p=>p.x===6 && p.y===2),'预告须包括原目标后方的射线');
  hero.y=3;
  const clone=unit('p_clone','player',6,2);
  battle.units.push(clone);
  battle.round++;await run();
  assert.equal(actions.at(-1).target,clone.id);
  hero.y=2;battle.round=4;await run();
  assert(battle.tactical.charges.e_0);
  enemy.bound={turns:1};const before=actions.length, chakra=enemy.chakra;
  battle.round++;await run();
  assert.equal(actions.length,before);
  assert(!battle.tactical.charges.e_0);
  assert.equal(enemy.chakra,chakra);
});

test('敌方凝聚消耗行动和体力，避开剧情结束线',async()=>{
  const {battle,enemy,run,actions,io}=board({archetype:'duelist',skills:['dark_chidori']});
  io.recharge=(u,amount)=>{u.hp-=15*amount;u.chakra+=amount;actions.push({type:'recharge',amount});};
  battle.stage.tactical.finishAt=.15;
  enemy.hp=100;enemy.chakra=1;
  await run();
  assert.deepEqual(actions,[{type:'recharge',amount:2}]);
  assert.equal(enemy.hp,70);assert.equal(enemy.chakra,3);
  battle.round++;await run();
  assert.equal(actions.at(-1).id,'dark_chidori');
  battle.round++;await run();
  enemy.hp=45;enemy.chakra=0;battle.round++;
  await run();
  assert.notEqual(actions.at(-1).type,'recharge');
  assert.equal(enemy.hp,45);
});

test('鬼童丸无查且无力凝聚时绕过隔墙近身，威胁区不再包含弓',async()=>{
  const {battle,enemy,hero,actions,io,run}=board({archetype:'skirmisher',skills:['combo','spider_gold','spider_bow']});
  battle.map.terrainRows[0][3]=battle.map.terrainRows[1][3]=battle.map.terrainRows[2][3]=battle.map.terrainRows[3][3]=15;
  Object.assign(enemy,{x:2,y:1,chakra:0,hp:15});Object.assign(hero,{x:4,y:1});
  enemy.stats.move=2;
  io.recharge=()=>assert.fail('不应自损到零');
  const threat=tacticalThreatCells(battle,enemy,[]);
  assert(threat.every(p=>Math.abs(p.x-enemy.x)+Math.abs(p.y-enemy.y)===1));
  await run();
  assert(enemy.y>1,'第一步应向外绕行');
  while (!actions.length && battle.round<12) {battle.round++; await run();}
  assert.equal(actions.at(-1)?.id,'combo');
});

test('翼冲通过真实落点出拳，常态不发动黑千鸟',async()=>{
  const {battle,enemy,hero,io,actions,run}=board({archetype:'duelist',skills:['curse_wing','dark_chidori']});
  const moves=[];
  io.wingMove=(unit,x,y)=>{assert(unit.tacticalWingRush);moves.push([x,y]);Object.assign(unit,{x,y});};
  await run();
  assert.equal(moves.length,1);
  assert.deepEqual(actions.at(-1).from,moves[0]);
  assert.equal(actions.at(-1).id,'curse_wing');
  assert(!enemy.tacticalWingRush && !battle.tactical.charges[enemy.id]);
  assert(Math.abs(enemy.x-hero.x)+Math.abs(enemy.y-hero.y)<=2);
});
