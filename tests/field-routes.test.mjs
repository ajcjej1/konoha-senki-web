import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES, CAMPAIGN_SEQUENCE, storyStageLabel } from '../src/data/stages.js';
import { createInitialPartyMember } from '../src/data/actors.js';
import { continuationMaps } from '../src/data/retrievalCampaign.js';
import { invasionMaps } from '../src/data/invasionChapters.js';
import { finalsMap } from '../src/data/examCampaign.js';
import { preliminaryMap } from '../src/data/preliminaryDuel.js';
import { SKILLS, getEffectiveSkillStats } from '../src/data/skills.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { createExamState } from '../src/core/examEncounter.js';
import { linkShadows, wallFinishCells } from '../src/core/shadowDuel.js';
import { initTacticalBattle } from '../src/core/tacticalEncounter.js';
import { computeMoveRange, findMovePath, occupies } from '../src/core/combatRules.js';
import { battleAttackCells, tacticalAttackCells, tacticalRay, runTacticalEnemy } from '../src/core/tacticalAI.js';
import { storyHint } from '../src/core/storyHint.js';
import { batchObjective } from '../src/core/batchATactics.js';
import { prepareField, routeSnapshot, obstacleAt, obstacleCells, damageObstacle, canCrater, makeCrater, fieldOptions, useField, routeLabel, movementRecovery, drawFromSeal } from '../src/core/fieldRoutes.js';
import { activeTechniques, suggestTechnique, impactLandings } from '../src/core/techniqueChoice.js';

const builtIn=[...continuationMaps,...invasionMaps,finalsMap,preliminaryMap];
const original=stage=>builtIn.find(m=>m.mapId===stage.mapId) ??
  JSON.parse(readFileSync(new URL('../src/data/originalMaps/'+stage.mapId+'.json',import.meta.url)));
function board(id,level=20) {
  const stage=STAGES[id], map=prepareField(stage,original(stage));
  const units=createBattleUnits(stage,{party:[1,2,3].map(n=>createInitialPartyMember(n,level))});
  const b={stage,map,units,round:1,phase:'player',fieldEffects:[],cloneSerial:0};
  if(stage.exam) createExamState(b);
  if(stage.tactical) initTacticalBattle(b,units);
  return b;
}
const on=(list,p)=>list.some(q=>q.x===p.x && q.y===p.y);
const area=m=>m.terrainRows.flat().filter(tile=>tile===0).length;
const point=p=>({x:p.x,y:p.y});

test('主线进度沿用关卡胜法，断后须在岔口连守两轮，护送也可提前过关',()=>{
  const b=board(58), get=id=>b.units.find(u=>u.id===id);
  const rear=get('p_5');
  Object.assign(rear,{x:6,y:9});
  b.round=7;
  b.tactical.holdRounds=2;
  assert.match(storyHint(b),/守岔口 2\/2.*第 8 回合/);
  assert.equal(batchObjective(b),false);
  b.round++;
  b.tactical.holdRounds=1;
  assert.match(storyHint(b),/守岔口 1\/2/);
  assert.equal(batchObjective(b),false);
  b.tactical.holdRounds++;
  assert.equal(batchObjective(b),true);
  rear.y=13;
  assert.equal(batchObjective(b),false);
  b.round=5;
  get('p_1').y=4;
  assert.match(storyHint(b),/1\/2.*帕克/);
  get('p_83').y=4;
  assert.equal(batchObjective(b),true);
});

test('封掌、最后交锋、坑边上勾拳、唤醒和螺旋丸的快捷招式遵守局面与招式限制',()=>{
  const options={read:getEffectiveSkillStats,canUse:(u,s,spent=0)=>u.chakra>=s.chakraCost+spent,open:()=>true};
  const near=(id)=>{
    const b=board(id,35),u=b.units[0],e=b.units.find(u=>u.id==='e_0');
    Object.assign(u,{x:4,y:8,chakra:6});
    Object.assign(e,{x:5,y:8,facing:2});
    b.round=3;
    return {b,u,e,cast:()=>suggestTechnique(b,u,options)};
  };
  const palm=near(48);
  assert.match(storyHint(palm.b),/右掌/);
  assert.equal(palm.cast().id,'insect_plug');
  palm.b.tactical.sealedPalms=['右'];
  assert.match(storyHint(palm.b),/另一侧/);
  const ino=near(49);
  ino.b.exam.index=3;
  assert.notEqual(ino.cast()?.id,'combo');
  ino.e.hp--;
  assert.equal(ino.cast().id,'combo');
  const duel=near(55);
  assert.equal(duel.cast().id,'uzumaki_barrage');
  assert.equal(duel.cast().chakraCost,5);
  duel.u.chakra=4;
  assert.notEqual(duel.cast()?.id,'uzumaki_barrage');
  duel.u.chakra=6;
  duel.u.skills=duel.u.skills.filter(s=>s!=='multi_clone');
  assert.notEqual(duel.cast()?.id,'uzumaki_barrage');
  duel.b.tactical.tunnelRound=duel.b.round;
  assert.match(storyHint(duel.b),/坑边破绽/);
  assert.equal(duel.cast().id,'combo');
  duel.e.rotationTurns=1;
  assert.notEqual(duel.cast()?.id,'combo');
  const wake=near(62);
  wake.b.tactical.grappleUntil=4;
  assert.match(storyHint(wake.b),/可唤醒/);
  assert.equal(wake.cast().id,'combo');
  const hit=near(65);
  assert.match(storyHint(hit.b),/召影分身/);
  hit.b.units.push({...hit.u,id:'clone',ownerId:hit.u.id,cloneKind:'shadow',isClone:true,x:3});
  assert.match(storyHint(hit.b),/螺旋丸/);
  assert.equal(hit.cast().id,'naruto_rasengan');
});

test('勘九郎近战后能用傀儡术，封术、断线、乌鸦受制或退场时不能借术行动',async()=>{
  for (const state of ['linked','first','cut','sealed','crowBound','crowSealed','dead']) {
    const b=board(59),[u,e,crow]=b.units;
    Object.assign(u,{x:4,y:8});
    Object.assign(e,{x:5,y:8,facing:2});
    Object.assign(crow,{x:5,y:9});
    b.round=3;
    if (state!=='first') b.tactical.units.e_0={lastSkill:'combo'};
    if (state==='cut') b.tactical.puppetDisabledUntil=b.round;
    if (state==='sealed') e.insectSeal=1;
    if (state==='crowBound') crow.bound={turns:1};
    if (state==='crowSealed') crow.insectSeal=1;
    if (state==='dead') crow.hp=0;
    if (!['linked','first'].includes(state)) assert.deepEqual(tacticalAttackCells(b,e,SKILLS.puppet_jutsu),[],state);
    const acts=[];
    await runTacticalEnemy(b,e,[u],{
      move:(v,x,y)=>Object.assign(v,{x,y}),canUse:()=>true,attack:(v,t,s)=>acts.push(s.id),
    });
    assert.deepEqual(acts,[state==='linked'?'puppet_jutsu':'combo'],state);
  }
  assert(STAGES[67].tactical.roles.e_0.skills.includes('dragon_fire'));
  assert(!STAGES[76].tactical.roles.e_0.skills.includes('dragon_fire'));
});

test('土壁、分身、骨林和透支千鸟提示反映实时状态，查看不会改写战斗',()=>{
  const wall=board(69);
  wall.tactical.wallRevealed=true;
  wall.tactical.earthWalls.find(p=>p.weak).hp=24;
  assert.match(storyHint(wall),/薄壁剩 24/);
  const forest=board(75),lee=forest.units.find(u=>u.id==='p_12');
  forest.tactical.areaWarning={cells:[point(lee)]};
  assert.match(storyHint(forest),/小李移出/);
  lee.y--;
  assert.match(storyHint(forest),/已避开/);
  const sand=board(60);
  sand.exam.chidoriUses=2;
  assert(storyHint(sand).includes(String(Math.ceil(sand.units[0].maxHp*.16))));
  for (let id=47;id<=77;id++) {
    const b=board(id), prior=JSON.stringify(b);
    assert.doesNotMatch(storyHint(b),/undefined|NaN|夺阵|警戒|夹击|推演/,String(id));
    assert.equal(JSON.stringify(b),prior);
    assert.equal(storyHint({...b,stage:{...b.stage,squadMatch:true}}),'');
  }
});

test('按显示关号从 36 开始扩图，原图无污染，平地和机关可达且与部署不重叠',()=>{
  let changed=0, sealsPlaced=0;
  for(const id of [40,41,...CAMPAIGN_SEQUENCE]) {
    const stage=STAGES[id], label=storyStageLabel(id);
    const src=original(stage), pristine=structuredClone(src);
    const map=prepareField(stage,src);
    const untouched=label<=35 || [43,53,'50A','51A'].includes(label);
    assert.deepEqual(src,pristine, String(label));
    if (untouched) {
      assert.equal(map,src, String(label));
      assert.equal(map.route,undefined);
      continue;
    }
    changed++;
    assert(map.width>src.width && map.height>src.height && area(map)>area(src));
    assert.equal(map.terrainRows.length,map.height);
    assert(map.terrainRows.every(row=>row.length===map.width));
    assert.notEqual(map.route,prepareField(stage,src).route);
    assert.deepEqual(map,prepareField(stage,src));
    const cells=[map.route.seals[0]];
    for (const p of cells) for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const q={x:p.x+dx,y:p.y+dy};
      if(map.terrainRows[q.y]?.[q.x]===0 && !on(cells,q)) cells.push(q);
    }
    assert.equal(cells.length,area(map), '孤立平地 '+label);
    const b=board(id), {obstacles,seals}=b.map.route;
    const props=[...obstacles.flatMap(obstacleCells),...seals];
    assert(obstacles.length>=2 && seals.length>=2);
    sealsPlaced+=seals.length;
    assert.equal(new Set(props.map(p=>p.x+','+p.y)).size,props.length);
    for (const p of props) {
      assert(!b.units.some(u=>u.hp>0 && occupies(u,p.x,p.y)), '部署重叠 '+label);
      assert(!on(stage.chests??[],p));
      assert(routeLabel(b.map,p));
      const o=obstacleAt(b.map,p);
      if (!o) {
        assert(on(seals,p));
        assert.equal(b.map.terrainRows[p.y][p.x],0);
        assert(on(cells,p));
      } else {
        assert([1,2,3].includes(o.max));
        assert.equal(o.remaining,o.max);
        assert([7,15].includes(b.map.terrainRows[p.y][p.x]));
        assert.match(routeLabel(b.map,p),/耐久/);
      }
    }
    assert.equal(b.map.route.pads,undefined);
    assert.equal(b.map.route.gates,undefined);
    if (id===69) assert(b.tactical.earthWalls.every(p=>!obstacleAt(b.map,p)));
    for(const key of ['free','practice','hotseatPvp','online']) {
      const copy={...stage,[key]:true};
      assert.equal(prepareField(copy,src),src);
      assert(!activeTechniques(copy));
    }
  }
  assert.deepEqual([changed,sealsPlaced],[29,66]);
});

test('第 39 关保留南墙与北墙的同步收尾坐标，第 58 关不能跳过土牢',()=>{
  const b=board(50), [hero,kin]=b.units;
  Object.assign(hero,{x:5,y:9});Object.assign(kin,{x:7,y:6});
  linkShadows(b,hero,kin);
  assert(on(wallFinishCells(b),{x:5,y:12}));
  assert.match(routeLabel(b.map,{x:5,y:14}),/南墙/);
  assert.deepEqual(fieldOptions(b,hero),[]);
  const prison=board(69);
  for (const u of prison.units.filter(t=>t.side==='player')) {
    assert(!fieldOptions(prison,u).some(o=>o.type.startsWith('jump')));
    assert(computeMoveRange(prison,u).every(p=>p.y>12 && p.y<16 && p.x>3 && p.x<8));
  }
});

test('连续塌陷不会切断平地或吞掉阵法，全部战场中断读档保持原状',()=>{
  for (const id of CAMPAIGN_SEQUENCE) {
    const stage=STAGES[id],map=prepareField(stage,original(stage));
    if (!map.route) continue;
    const allowed=[];
    for (let y=0;y<map.height;y++) for (let x=0;x<map.width;x++) {
      const p={x,y};
      if (canCrater(stage,map,p)) {
        assert.equal(map.terrainRows[y][x],0);
        assert(!obstacleAt(map,p,true));
        assert(!on(map.route.seals,p));
        allowed.push(p);
      }
    }
    const rank=p=>(p.y*47+p.x*57)%173;
    for (const p of allowed.sort((a,b)=>rank(a)-rank(b))) {
      if (!makeCrater(stage,map,p)) continue;
      assert.equal(map.terrainRows[p.y][p.x],3);
      assert.match(routeLabel(map,p),/凹地/);
      assert(!makeCrater(stage,map,p));
    }
    assert.equal(map.route.craters.length===0,id===50);
    const cells=[map.route.seals[0]];
    for (const p of cells) for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const q={x:p.x+dx,y:p.y+dy};
      if (map.terrainRows[q.y]?.[q.x]===0 && !on(cells,q)) cells.push(q);
    }
    assert.equal(cells.length,area(map),'反复塌陷切断平地 '+id);
    const save=JSON.parse(JSON.stringify(routeSnapshot(map)));
    const restored=prepareField(stage,original(stage),save);
    assert.deepEqual(restored,map);
  }
});

test('先标出合法的追伤站位，包含移动回查，不能替玩家提前吸收阵法或扣费',()=>{
  const b=board(47),hero=b.units[0];
  hero.chakra=2;
  hero.skills=['combo','dragon_fire'];
  const options={read:getEffectiveSkillStats,canUse:(u,s)=>u.chakra>=s.chakraCost,open:()=>false};
  const cells=computeMoveRange(b,hero);
  const before=structuredClone({units:b.units,route:b.map.route});
  const spots=impactLandings(b,hero,cells,options);
  assert(spots.some(p=>p.x===5 && p.y===6 && p.id==='dragon_fire' && p.broken && p.extra>0));
  assert(!on(spots,{x:5,y:8}));
  assert.deepEqual({units:b.units,route:b.map.route},before);
  hero.chakra=1;
  assert.deepEqual(impactLandings(b,hero,cells,options),[]);
});

test('木柱挡住寻路、直线和火遁，倒塌后开放，读档与另一场共用底图的战斗互不影响',()=>{
  const b=board(47),[hero,enemy]=b.units, post=obstacleAt(b.map,{x:8,y:7});
  Object.assign(hero,{x:post.x,y:post.y+1});Object.assign(enemy,{x:post.x,y:post.y-1});
  const shoot=()=>on(battleAttackCells(b,hero,SKILLS.fireball),enemy);
  assert.equal(shoot(),false);
  assert.deepEqual(tacticalRay(b,hero,0,2),[]);
  assert.deepEqual(findMovePath(b,hero,post.x,post.y),[]);
  assert(!useField(b,hero,'gate8,7'));
  assert(!useField(b,hero,'jump1'));
  assert(!damageObstacle(b.map,post));
  assert.equal(post.remaining,1);
  assert(!shoot());
  const partial=prepareField(b.stage,preliminaryMap,JSON.parse(JSON.stringify(routeSnapshot(b.map))));
  assert.deepEqual(partial,b.map);
  assert(damageObstacle(b.map,post));
  assert(!damageObstacle(b.map,post));
  assert(shoot());
  assert.equal(tacticalRay(b,hero,0,2).length,2);
  assert.equal(findMovePath(b,hero,post.x,post.y).length,1);
  const restored=prepareField(b.stage,preliminaryMap,JSON.parse(JSON.stringify(routeSnapshot(b.map))));
  assert.deepEqual(restored,b.map);
  assert.equal(board(47).map.terrainRows[post.y][post.x],15);
  assert.equal(preliminaryMap.terrainRows[post.y][post.x],0);
  const legacy=prepareField(b.stage,preliminaryMap,null,[{...hero,moveOrigin:post}]);
  assert.equal(legacy.terrainRows[post.y][post.x],0);
  const oldOccupied=prepareField(b.stage,preliminaryMap,null,[{...hero,...point(post)}]);
  assert.equal(oldOccupied.terrainRows[post.y][post.x],0);
  const oldGate=prepareField(b.stage,preliminaryMap,{open:['8,7'],ready:{'3,9':5}});
  assert.equal(obstacleAt(oldGate,post),undefined);
  assert.equal(oldGate.route.seals[0].ready,5);
});

test('水塔、旅馆木柱和原有高岩整块坍塌，旧地形未被修改，攀岩读档不会压碎岩石',()=>{
  for (const id of [59,63,65,67,70]) {
    const b=board(id), o=b.map.route.obstacles.find(o=>o.h===2);
    assert(o);
    for(const p of obstacleCells(o)) {
      assert.equal(obstacleAt(b.map,p),o);
      if(b.map.terrainRows[p.y][p.x]===7) {
        const saved=prepareField(b.stage,original(b.stage),routeSnapshot(b.map),[{...p,hp:10,skills:['tree_walk']}]);
        assert.equal(obstacleAt(saved,p).remaining,o.max);
      }
    }
    assert(damageObstacle(b.map,o,3));
    const saved=prepareField(b.stage,original(b.stage),routeSnapshot(b.map));
    for (const p of obstacleCells(o)) {
      assert.equal(obstacleAt(saved,p),undefined);
      assert.equal(obstacleAt(saved,p,true).remaining,0);
      assert.match(routeLabel(saved,p),/可通行/);
      assert.equal(saved.terrainRows[p.y][p.x],0);
      assert.notEqual(board(id).map.terrainRows[p.y][p.x],0);
    }
  }
});

test('双方移动回查有间隔，悔步恢复原值，阵有共享冷却和存档，封穴时不可利用',()=>{
  const duel=board(47);
  const [target,foe]=duel.units;
  target.chakra=0;
  foe.grabCells=[point(target)];
  assert.equal(movementRecovery(duel,target,{x:1,y:1}),0);
  delete foe.grabCells;
  assert.equal(movementRecovery(duel,target,{x:1,y:1}),1);
  const b=board(77),[hero,enemy]=b.units;
  hero.chakra=0;
  const water={x:5,y:10};
  assert.equal(b.map.terrainRows[water.y][water.x],1);
  assert.equal(movementRecovery(b,hero,water),0);
  assert.equal(movementRecovery(b,{...hero,...water},point(hero)),0);
  const from=hero.moveOrigin=point(hero);
  hero.x++;
  assert.equal(movementRecovery(b,hero,from),0);
  hero.x++;
  assert.equal(movementRecovery(b,hero,from),1);
  Object.assign(hero,from,{moveOrigin:null});
  assert.equal(hero.chakra,0);
  hero.x+=2;
  assert.equal(movementRecovery(b,hero,from),1);
  b.round=2;
  assert.equal(movementRecovery(b,hero,from),0);
  b.round=3;
  assert.equal(movementRecovery(b,hero,from),1);
  const tile=b.map.route.seals[0];
  Object.assign(hero,point(tile));
  assert(useField(b,hero,'seal'));
  assert.equal(hero.chakra,4);
  assert(!useField(b,hero,'seal'));
  b.map=prepareField(b.stage,original(b.stage),JSON.parse(JSON.stringify(routeSnapshot(b.map))));
  assert.match(routeLabel(b.map,tile,3),/3 回合/);
  Object.assign(enemy,point(tile),{chakra:enemy.maxChakra-1});
  b.round=5;
  assert.equal(drawFromSeal(b,enemy),0);
  b.round=6;
  for(const key of ['bound','isClone','tenketsuTurns','sealedTurns','insectSeal']) {
    const locked={...enemy,[key]:1};
    assert.equal(drawFromSeal(b,locked),0);
    assert.equal(movementRecovery(b,locked,{x:0,y:0}),0);
  }
  assert.equal(drawFromSeal(b,enemy),1);
  assert.equal(enemy.chakra,enemy.maxChakra);
  assert.equal(drawFromSeal(b,enemy),0);
});

test('蛛丝连接时可推荐循丝反击，断线、施术者退场或查克拉不足时不推荐',()=>{
  const b=board(71),[hero,enemy]=b.units;
  const io={read:getEffectiveSkillStats,canUse:(u,s)=>s.chakraCost<=u.chakra,open:()=>false};
  hero.bound={turns:1};
  assert.equal(suggestTechnique(b,hero,io),null);
  b.tactical.web={caster:enemy.id,target:hero.id};
  assert.equal(suggestTechnique(b,hero,io)?.id,'thread_gentle_fist');
  assert.equal(suggestTechnique(b,{...hero,chakra:1},io),null);
  enemy.hp=0;
  assert.equal(suggestTechnique(b,hero,io),null);
});

test('医院屋顶豪火球后改用龙火，佐助会拉开距离再瞄准',async()=>{
  for (const level of [20,35]) {
    const b=board(67,level),[naruto,sasuke]=b.units;
    b.round=2;
    b.tactical.units.e_0={lastSkill:'fireball'};
    Object.assign(naruto,{x:5,y:8,facing:1});
    Object.assign(sasuke,{x:6,y:8,facing:2,hp:608,chakra:9});
    const acts=[];
    await runTacticalEnemy(b,sasuke,[naruto],{
      move:(u,x,y)=>Object.assign(u,{x,y}),canUse:()=>true,
      attack:(u,t,s)=>{
        assert(u.x===t.x || u.y===t.y);
        assert(Math.abs(u.x-t.x)+Math.abs(u.y-t.y)>=2);
        acts.push(s.id);
      },
    });
    assert.deepEqual(acts,['dragon_fire']);
  }
});

test('推荐使用合法目标且不代替玩家扣查，屋顶敌人会择位使用忍术且不能绕过限制',async()=>{
  const b=board(67),[hero,enemy]=b.units;
  const io={read:getEffectiveSkillStats,canUse:(u,s)=>s.chakraCost<=u.chakra,open:()=>false};
  const near={...hero,x:enemy.x,y:enemy.y+1,skills:['combo','naruto_rasengan']};
  const saved=structuredClone(near);
  assert.equal(suggestTechnique(b,near,io)?.id,'naruto_rasengan');
  assert.deepEqual(near,saved);
  assert.equal(suggestTechnique(b,{...near,chakra:0},io),null);
  assert.equal(suggestTechnique(b,near,{...io,canUse:()=>false}),null);
  assert.equal(suggestTechnique(b,{...near,isClone:true},io),null);
  const actions=[];
  const turn=async(b,usable)=>runTacticalEnemy(b,b.units[1],[b.units[0]],{
    move:(u,x,y)=>Object.assign(u,{x,y}),canUse:usable,
    attack:(u,t,skill)=>actions.push(skill.id),
  });
  const distant=board(67);
  await turn(distant,()=>true);
  assert.deepEqual(actions,[]);
  assert.equal(distant.units[1].y,9);
  hero.y=10; // A legal three-tile approach brings both attacks into reach.
  await turn(b,()=>true);
  assert.deepEqual(actions,['fireball']);
  const locked=board(67);
  locked.units[0].y=10;
  await turn(locked,(u,sk)=>!sk.chakraCost);
  assert.deepEqual(actions,['fireball','combo']);
});
