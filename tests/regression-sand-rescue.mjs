import assert from 'node:assert/strict';
import test from 'node:test';
import {boundSakura,canFreeSakura,cutSandKnot,sandKnots,sandRescueHint} from '../src/screens/sandRescue.js';
import {batchObjective} from '../src/core/batchATactics.js';

function fixture(){
  const naruto={id:'p_1',x:5,y:11,hp:500};
  const sakura={id:'p_3',x:5,y:10,hp:300,fixed:true};
  const sasuke={id:'p_2',x:6,y:10,hp:200};
  const boss={id:'e_0',x:5,y:7,hp:750,maxHp:820};
  return {stage:{id:61,tactical:{finishAt:.4}},units:[naruto,sakura,sasuke,boss],tactical:{},round:1};
}
test('仅相邻可行动的鸣人可以切断砂结',()=>{
  const b=fixture(),[naruto,sakura,sasuke]=b.units;
  assert.equal(boundSakura(b),sakura);
  assert(!canFreeSakura(b,sasuke));
  for(const props of [{x:7},{y:10},{ended:true},{bound:{turns:1}},{hp:0}])
    assert(!canFreeSakura(b,{...naruto,...props}));
  assert(cutSandKnot(b,naruto));
  assert.equal(sandKnots(b),1);assert(sakura.fixed);
  assert.match(sandRescueHint(b),/剩余 1\/2 处结点/);
  assert(!boundSakura({...b,stage:{id:60,tactical:{}}}));
  assert(!boundSakura({...b,stage:{...b.stage,free:true}}));
});
test('中断恢复后斩断第二节，一并解除敌人补上的砂缚，可行动并南撤通关',()=>{
  const start=fixture();cutSandKnot(start,start.units[0]);
  const b=JSON.parse(JSON.stringify(start)),[naruto,sakura]=b.units;
  Object.assign(sakura,{ended:true,moved:true,bound:{skill:'sand_coffin',turns:1}});
  assert(cutSandKnot(b,naruto));assert(!cutSandKnot(b,naruto));
  assert.equal(sandKnots(b),0);assert(!boundSakura(b));
  assert(!sakura.fixed && !sakura.ended && !sakura.moved && !sakura.bound);
  assert(!batchObjective(b));sakura.y=13;assert(batchObjective(b));
});
