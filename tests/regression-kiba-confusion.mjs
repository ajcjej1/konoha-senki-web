import assert from 'node:assert/strict';
import test from 'node:test';
import { isThreeKibaMelee, runKibaConfusion } from '../src/core/kibaConfusion.js';
import { computeMoveRange, manhattan, predictAttack, rollAttack } from '../src/core/combatRules.js';
import { visibleExamWarning } from '../src/core/examEncounter.js';

function encounter(xNaruto,xKiba,xDog) {
  const fighter=(id,actorId,side,x)=>({id,actorId,visualActorId:8,side,x,y:1,hp:200,maxHp:200,
    facing:0,skills:['combo'],stats:{attack:34,defense:20,agility:12,move:4}});
  const naruto={...fighter('naruto',1,'player',xNaruto),disguiseTurns:2};
  const kiba=fighter('kiba',8,'enemy',xKiba), dog=fighter('exam-akamaru',87,'enemy',xDog);
  const battle={units:[kiba,naruto,dog],exam:{beastClone:true},round:4,stage:{exam:{kibaDuel:true}},
    map:{width:10,height:3,terrainRows:Array.from({length:3},()=>Array(10).fill(0))}};
  const actions=[];
  const run=()=>runKibaConfusion(battle,kiba,naruto,{
    async move(unit,x,y) {
      assert(computeMoveRange(battle,unit).some(cell=>cell.x===x && cell.y===y));
      assert(!battle.units.some(other=>other!==unit && other.hp>0 && other.x===x && other.y===y));
      Object.assign(unit,{x,y});
    },
    async attack(unit,target,action,options) {
      assert.equal(manhattan(unit,target),1);
      assert.equal(options.finishTurn,false);
      const result=rollAttack(predictAttack(battle,unit,target,action),()=>.5);
      assert(result.hit && result.damage>0);
      target.hp=Math.max(0,target.hp-result.damage);
      actions.push([unit.id,target.id]);
    },
  });
  return {battle,naruto,kiba,dog,actions,run};
}

test('三牙混战按棋盘距离选人，双方各行动一次',async()=>{
  const melee=encounter(8,2,3);
  const former={name:'交叉牙通牙',cells:[{x:4,y:1}]};
  melee.battle.exam.warning=former;
  assert.deepEqual(visibleExamWarning(melee.battle).cells,[]);
  assert(await melee.run());
  assert.deepEqual(melee.actions,[['kiba','exam-akamaru'],['exam-akamaru','kiba']]);
  assert(melee.kiba.hp<200 && melee.dog.hp<200 && melee.naruto.hp===200);
  melee.naruto.disguiseTurns=0;
  assert.equal(visibleExamWarning(melee.battle),former);
  const ambush=encounter(3,2,7);
  assert(await ambush.run());
  assert.deepEqual(ambush.actions,[['kiba','naruto'],['exam-akamaru','naruto']]);
  assert(ambush.dog.x!==7 && ambush.naruto.hp<200 && ambush.kiba.hp===200);
});

test('一方倒地立即停止混战，变身解除、缺席或非本关时不接管敌方行动',async()=>{
  const fallen=encounter(8,2,3);
  fallen.dog.hp=1;
  await fallen.run();
  assert.equal(fallen.dog.hp,0);
  assert.deepEqual(fallen.actions,[['kiba','exam-akamaru']]);
  const restore=[
    ({battle})=>{battle.stage.exam.kibaDuel=false;},
    ({battle})=>{battle.exam.beastClone=false;},
    ({naruto})=>{naruto.disguiseTurns=0;},
    ({naruto})=>{naruto.visualActorId=1;},
    ({dog})=>{dog.visualActorId=87;},
    ({kiba})=>{kiba.hp=0;},
    ({battle,dog})=>{battle.units=battle.units.filter(u=>u!==dog);},
  ];
  for (const alter of restore) {
    const duel=encounter(8,2,3);
    alter(duel);
    assert.equal(isThreeKibaMelee(duel.battle),false);
    assert.equal(await duel.run(),false);
    assert.deepEqual(duel.actions,[]);
  }
});
