import assert from 'node:assert/strict';
import { STAGES } from '../src/data/stages.js';
import { preliminaryMap } from '../src/data/preliminaryDuel.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { battleOutcome, initTacticalBattle, recordTacticalHit } from '../src/core/tacticalEncounter.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { hotelLimit, practiceWaterBall } from '../src/core/round3Hotel.js';
import { SKILLS } from '../src/data/skills.js';

export function checkHotelRules() {
  function encounter(id) {
    const stage=STAGES[id];
    const units=createBattleUnits(stage,{party:[]});
    const battle={stage,units,map:preliminaryMap,round:1,fieldEffects:[]};
    initTacticalBattle(battle,units);
    return battle;
  }
  const hotel=encounter(63);
  for(const enemy of hotel.units.filter(u=>u.side==='enemy')) {
    enemy.hp=Math.floor(enemy.maxHp*.35)+1;
    assert.equal(battleOutcome(hotel),null);
    enemy.hp--;
    assert.equal(battleOutcome(hotel),'victory');
    enemy.hp=enemy.maxHp;
  }
  const itachi=hotel.units.find(u=>u.id==='e_0');
  Object.assign(itachi,{x:4,y:6});
  const sight=tacticalAttackCells(hotel,itachi,{...SKILLS.crow_genjutsu,...hotel.stage.tactical.skillMods.crow_genjutsu});
  assert(!sight.some(p=>p.x===4 && p.y===9),'门柱遮断乌鸦幻术');
  assert(sight.some(p=>p.x===3 && p.y===6),'廊侧留有视线');
  const water=encounter(64),naruto=water.units[0];
  assert.equal(water.units.length,1,'纯修行没有攻击者');
  water.round=12;
  assert.equal(battleOutcome(water),null,'纯待机没有训练进度');
  water.tactical.practice=4;
  assert(!practiceWaterBall(water,naruto));
  water.units.push({...naruto,id:'clone_1',isClone:true,cloneKind:'shadow',ownerId:naruto.id,x:naruto.x+1,hp:1});
  assert(practiceWaterBall(water,naruto));
  water.round++;
  assert(!practiceWaterBall(water,naruto),'最后一次须改变站位');
  Object.assign(naruto,{x:naruto.x+1,y:naruto.y-1});
  assert(practiceWaterBall(water,naruto));
  assert.equal(battleOutcome(water),'victory');
  const wager=encounter(65),lead=wager.units[0],kabuto=wager.units.at(-1);
  assert(hotelLimit(wager,lead,SKILLS.naruto_rasengan));
  wager.units.push({...lead,id:'clone_1',ownerId:lead.id,isClone:true,cloneKind:'shadow',x:lead.x+1});
  assert.equal(hotelLimit(wager,lead,SKILLS.naruto_rasengan),'');
  kabuto.hp=Math.floor(kabuto.maxHp*.6);
  recordTacticalHit(wager,lead,kabuto,{skillId:'combo'},10);
  assert.equal(battleOutcome(wager),null);
  recordTacticalHit(wager,lead,kabuto,{skillId:'naruto_rasengan'},70);
  assert.equal(battleOutcome(wager),'victory');
  wager.units.find(u=>u.actorId===73).hp=0;
  assert.equal(battleOutcome(wager),'defeat','同击倒下先判伤员');
  const sannin=encounter(66),snake=sannin.units.find(u=>u.id==='e_2');
  assert.equal(snake.size,2);
  assert.equal(snake.ownerId,'e_1');
  assert.equal(sannin.units.find(u=>u.id==='p_80').ownerId,'p_78');
  sannin.units.find(u=>u.id==='e_0').hp=315;
  assert.equal(battleOutcome(sannin),'victory');
  sannin.units.find(u=>u.id==='e_0').hp=900;
  snake.hp=0;
  assert.equal(battleOutcome(sannin),'victory');
  return '双侧掩体、两名晓成员各自撤退、真实分身托球、赌约实击、伤员优先、三忍双目标';
}
