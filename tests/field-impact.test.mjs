import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, CHAIN_COMBOS } from '../src/data/skills.js';
import { impactProfile, planImpact, forecastImpact, commitImpact } from '../src/core/fieldImpact.js';
import { computeMoveRange, findMovePath } from '../src/core/combatRules.js';
import { canCrater, obstacleAt, routeSnapshot } from '../src/core/fieldRoutes.js';
import { impactHint, impactText } from '../src/screens/fieldImpact.js';
import { brackenDance } from '../src/core/round3Finale.js';

const xy=({x,y})=>[x,y];
function setup({kind='rock',x=6,y=5,max=2}={}) {
  const map={width:11,height:11,terrainRows:Array.from({length:11},()=>Array(11).fill(0)),
    route:{obstacles:[],seals:[],craters:[],revision:0}};
  const prop={x,y,w:1,h:1,kind,max,remaining:max};
  if (kind) {
    map.route.obstacles.push(prop);
    map.terrainRows[y][x]=15;
  }
  const base={y:5,hp:500,maxHp:500,chakra:2,maxChakra:8,skills:[],stats:{move:3}};
  const caster={...base,id:'p',side:'player',x:3,facing:1};
  const victim={...base,id:'e',side:'enemy',x:4,facing:3};
  const b={stage:{},map,round:2,units:[caster,victim],fieldEffects:[]};
  const aim=(id='naruto_rasengan',dmg=80)=>forecastImpact(b,caster,victim,SKILLS[id],dmg);
  return {map,b,caster,victim,prop,aim};
}

test('普通和派生招式的地形提示都有对应招式，辅助、拉近与普通攻击不带位移',()=>{
  const all=[...Object.values(SKILLS),...Object.values(CHAIN_COMBOS)];
  const applicable=new Set();
  for (const skill of all) {
    assert.equal(Boolean(impactHint(skill.id)),Boolean(impactProfile(skill.id)),skill.id);
    if (impactProfile(skill.id)) {
      assert(skill.power>0,skill.id);
      applicable.add(skill.id);
    }
  }
  assert(applicable.size>=50);
  for (const id of ['combo','heal','substitute','shadow_clone','fox_arm','shadow_possession','chakra_absorption']) {
    assert.equal(impactProfile(id),undefined);
  }
  for (const id of ['phoenix_flower','grand_fireball','uzumaki_barrage']) assert(applicable.has(id));
});

test('同一块岩石能承受 1 到 3 次撞击，破坏只结算一次，命中之前不改变棋盘',()=>{
  for (const max of [1,2,3]) {
    const {b,map,prop,victim,aim}=setup({max});
    const before=structuredClone(b);
    const first=aim();
    assert.deepEqual(first,aim());
    assert.deepEqual(b,before);
    assert.equal(first.distance,1);
    assert.deepEqual(xy(first.to),[5,5]);
    assert.deepEqual(xy(first.contact),[6,5]);
    for (let n=1;n<=max;n++) {
      const p=aim();
      assert.equal(p.broken,n===max);
      assert.equal(p.collision,25);
      assert.equal(p.collapse,n===max?35:0);
      assert.equal(p.total,80+p.bonus);
      assert.equal(p.extra,p.bonus);
      assert.equal(p.distance,n===1?1:0);
      assert(commitImpact(b,victim,p));
      assert.deepEqual(xy(victim),[5,5]);
      assert.equal(prop.remaining,max-n);
      assert.equal(routeSnapshot(map).remaining['6,5'],max-n);
      assert.equal(map.terrainRows[5][6],n===max?0:15);
      assert.equal(map.route.revision,n===max?1:0);
    }
    assert(!obstacleAt(map,prop));
    assert.equal(aim().bonus,0);
    assert.deepEqual(xy(aim().to),[7,5]);
  }
});

test('风遁、螺旋丸和千鸟推力不同，转身防翼击，双方同规则，查克拉阵不是落地奖励',()=>{
  const {b,victim,caster,map,aim}=setup({kind:null});
  assert.equal(aim('naruto_rasengan').distance,2);
  assert.equal(aim('vermilion_rasengan').distance,3);
  assert.equal(aim('great_wind_scythe').distance,3);
  assert.equal(aim('twin_kicks').distance,1);
  assert.equal(aim('sasuke_chidori').distance,0);
  assert.equal(aim('sasuke_chidori').craterChance,8);
  assert.equal(aim('curse_wing'),null);
  victim.facing=0;
  assert.equal(aim('curse_wing').distance,2);
  [victim.side,caster.side]=[caster.side,victim.side];
  map.route.seals.push({x:6,y:5,ready:1});
  victim.moveOrigin={x:5,y:7};
  b.tactical={charges:{e:{round:1},p:{round:2}}};
  const p=aim();
  assert(p.interrupt);
  assert.match(impactText(p),/击退→2格.*打断蓄力/);
  commitImpact(b,victim,p,()=>.9);
  assert.deepEqual(xy(victim),[6,5]);
  assert.equal(victim.chakra,2);
  assert.equal(victim.moveOrigin,null);
  assert.equal(map.route.seals[0].ready,1);
  assert.deepEqual(b.tactical.charges,{p:{round:2}});
  assert.equal(b.tactical.lastInterruption,2);
});

test('贯穿、震裂、抵墙与灼烧有不同的方位和材质要求，已有束缚不会被推开',()=>{
  const back=setup({x:5,max:3});
  assert.equal(back.aim('sasuke_chidori').wear,2);
  assert.equal(back.aim('dark_chidori').wear,3);
  assert.equal(back.aim('byakugan_strike').wear,1);
  assert.equal(back.aim('dragon_fire').wear,1);
  back.victim.bound={turns:1,skill:'clematis_vine'};
  assert.equal(back.aim(),null);
  assert.equal(back.aim('clematis').wear,2);
  assert.equal(back.aim('clematis').distance,0);
  const side=setup({kind:'post',x:4,y:4});
  assert.equal(side.aim('byakugan_strike'),null);
  assert.equal(side.aim('sasuke_chidori').contact,null);
  assert.equal(side.aim('sasuke_chidori').wear,0);
  assert.equal(side.aim('sasuke_chidori').craterChance,8);
  assert.equal(side.aim('dragon_fire').wear,2);
  assert.equal(side.aim('dragon_fire').broken,true);
  assert.equal(side.aim('heaven_kick').distance,0);
  assert.equal(side.aim('heaven_kick').wear,2);
  assert.deepEqual(xy(side.aim('heaven_kick').contact),[4,4]);
  assert.equal(side.aim().distance,2);
});

test('活人、结界、剧情机关、未开宝箱和不可走的水域都能截停，地图边缘不虚构撞伤',()=>{
  const {b,map,caster,victim}=setup();
  const aim=()=>planImpact(b,caster,victim,SKILLS.naruto_rasengan);
  const p={x:5,y:5};
  b.units.push({...p,id:'other',side:'enemy',hp:1});
  assert.equal(aim(),null);
  b.units.pop();
  b.fieldEffects.push({...p,kind:'barrier',side:'player'});
  assert.equal(aim(),null);
  b.fieldEffects=[];
  b.chests=[{...p,opened:false}];
  assert.equal(aim(),null);
  b.chests[0].opened=true;
  assert.equal(aim().distance,1);
  b.stage.tactical={blocksLanding:()=>true};
  assert.equal(aim(),null);
  delete b.stage.tactical;
  map.terrainRows[5][5]=1;
  assert.equal(aim(),null);
  victim.skills=['water_walk'];
  assert.equal(aim().distance,1);
  map.terrainRows[5][5]=15;
  assert.equal(aim(),null);
  victim.x=9;
  assert.equal(aim().distance,1);
  assert.equal(aim().bonus,0);
  victim.x=10;
  assert.equal(aim(),null);
});

test('剧情同步、锚定、替身残像、固定与巨型目标、连携第一段不会误触发地形',()=>{
  const {b,caster,victim,aim,map}=setup();
  for (const flag of [{fixed:true},{heldByYoroi:true},{size:2},{grabCells:[{}]},{rotationTurns:1}]) {
    assert.equal(planImpact(b,caster,{...victim,...flag},SKILLS.naruto_rasengan),null);
  }
  b.exam={shadowLink:{owner:'p'}};
  assert.equal(aim(),null);
  b.exam={};
  b.tactical={units:{e:{anchoredUntil:2}}};
  assert.equal(aim(),null);
  b.tactical.units.e.anchoredUntil=1;
  const first={...SKILLS.naruto_rasengan,followUp:SKILLS.dragon_fire};
  assert.equal(planImpact(b,caster,victim,first),null);
  assert.equal(planImpact(b,{...caster,isClone:true},victim,SKILLS.naruto_rasengan),null);
  assert.equal(aim('naruto_rasengan',0),null);
  const before=routeSnapshot(map);
  assert.equal(commitImpact(b,{...victim,isClone:true},aim()),false);
  assert.deepEqual(routeSnapshot(map),before);
  delete map.route;
  assert.equal(aim(),null);
});

test('追加伤害有上限、不会因会心翻倍，阶段锁血和预治疗显示实际可扣值',()=>{
  const {b,victim,aim}=setup({max:1});
  assert.equal(aim('naruto_rasengan',80).extra,aim('naruto_rasengan',120).extra);
  victim.hp=350;
  b.stage.tactical={bossId:victim.id,phases:[{at:.6}]};
  b.tactical={phase:0};
  const p=aim('naruto_rasengan',45);
  assert.equal(p.total,50);
  assert.equal(p.extra,5);
  assert.equal(p.hitExtra,5);
  assert(!impactText(p).includes('+35'));
  assert.equal(aim().extra,0);
  b.tactical.phase++;
  victim.preemptiveHeal=true;
  const heal=aim();
  assert.equal(heal.total,70);
  assert.equal(heal.extra,30);
  assert.equal(heal.hitExtra,13);
  delete victim.preemptiveHeal;
  victim.maxHp=victim.hp=4000;
  assert.equal(aim().extra,90);
  assert.equal(aim().hitExtra,36);
});

test('平地塌陷只在实际命中后抽一次，三个概率档的边界正确，未触发也不影响击退',()=>{
  for (const [id,chance] of [['lions_barrage',8],['naruto_rasengan',12],['heaven_kick',18]]) {
    for(const roll of [0,(chance-.01)/100,chance/100,.99]) {
      const {b,aim,map,victim}=setup({kind:null});
      const before=structuredClone(b);
      const plan=aim(id);
      assert.equal(plan.craterChance,chance);
      assert.equal(plan.extra,0);
      assert.equal(plan.total,80);
      assert.deepEqual(b,before);
      assert.match(impactText(plan),new RegExp('原格塌陷 '+chance+'%'));
      let draws=0;
      const applied=commitImpact(b,victim,plan,()=>{draws++;return roll;});
      assert.equal(draws,1);
      const expected=roll<chance/100;
      assert.equal(Boolean(applied?.crater),expected);
      assert.equal(map.terrainRows[5][4],expected?3:0);
      assert.deepEqual(map.route.craters,expected?[{x:4,y:5}]:[]);
      assert.deepEqual(xy(victim),xy(plan.to));
    }
  }
});

test('撞到障碍、已有凹地、阵法、浅滩、剧情门和狭桥不再塌陷，不重复判定',()=>{
  const {map,b,victim,aim}=setup({max:1});
  const p=aim();
  assert.equal(p.craterChance,0);
  commitImpact(b,victim,p,()=>assert.fail('撞击不能抽塌陷'));
  assert.deepEqual(map.route.craters,[]);
  const flat=setup({kind:null}), cell=flat.victim;
  const allows=()=>canCrater(flat.b.stage,flat.map,cell);
  assert(allows());
  for(const t of [1,3,7,15]){
    flat.map.terrainRows[5][4]=t;
    assert(!allows());
  }
  flat.map.terrainRows[5][4]=0;
  flat.map.route.seals.push({x:4,y:5,ready:4});
  assert(!allows());
  flat.map.route.seals=[];
  flat.b.stage.tactical={reinforcements:[{x:4,y:5}]};
  assert(!allows());
  flat.b.stage.tactical={};
  flat.map.mapId=78;
  assert(!canCrater(flat.b.stage,flat.map,{x:6,y:9}));
  flat.map.mapId=0;
  flat.map.terrainRows[4].fill(15);
  flat.map.terrainRows[4][4]=0;
  flat.map.terrainRows[6].fill(15);
  flat.map.terrainRows[6][4]=0;
  for (let x=0;x<11;x++) if (x!==4) flat.map.terrainRows[5][x]=15;
  assert(!allows());
  assert.equal(flat.aim('heaven_kick'),null);
});

test('早蕨之舞覆盖两人时各自受击，分开的特写只判定一次地形',async()=>{
  const {map,b,caster,victim}=setup({kind:null});
  caster.side='enemy';caster.id='e_0';victim.side='player';victim.id='p_1';
  const second={...victim,id:'p_2',y:6};
  b.units.push(second);
  const targets=[victim,second];
  b.tactical={phase:1,areaWarning:{cells:targets.map(({x,y})=>({x,y}))}};
  let attacks=0,draws=0;
  await brackenDance(b,caster,targets,{
    attack:async(a,t,skill)=>{
      attacks++;
      const p=forecastImpact(b,a,t,skill,80);
      commitImpact(b,t,p,()=>{draws++;return 0;});
    },
  });
  assert.equal(attacks,2);
  assert.equal(draws,1);
  assert.deepEqual(map.route.craters,[{x:4,y:5}]);
  assert(b.tactical.brackenResolved);
});

test('站在新坑里的单位能走出，再进入需要跳远，敌方同样能砸坑',()=>{
  const {map,b,victim,caster,aim}=setup({kind:null});
  caster.side='enemy';victim.side='player';
  const p=aim('heaven_kick');
  assert(commitImpact(b,victim,p,()=>0).crater);
  assert.equal(map.terrainRows[5][4],3);
  assert.equal(aim('heaven_kick'),null);
  assert.equal(findMovePath(b,victim,5,5).length,1);
  Object.assign(victim,{x:5});
  assert.equal(findMovePath(b,victim,4,5).length,0);
  assert(!computeMoveRange(b,victim).some(p=>p.x===4 && p.y===5));
  victim.skills=['long_jump'];
  assert.equal(findMovePath(b,victim,4,5).length,1);
  assert(computeMoveRange(b,victim).some(p=>p.x===4 && p.y===5));
});
