import assert from 'node:assert/strict';
import test from 'node:test';
import { SKILLS } from '../src/data/skills.js';
import { SFX_CUE_MAP } from '../src/data/sfxManifest.js';
import { barrierBlocks, computeMoveRange, findMovePath } from '../src/core/combatRules.js';
import { buildEarthWall, invasionLimit } from '../src/core/invasionBattle.js';
import { battleAttackCells, tacticalAttackCells } from '../src/core/tacticalAI.js';
import { pierceVictims } from '../src/core/partOneCombat.js';
import { battleSkillPose, createBattleMotion } from '../src/screens/battleMotion.js';
import { resolveBattleSfx } from '../src/screens/battleAudio.js';

const actor=(id,actorId,side,x,y)=>({id,actorId,side,x,y,hp:100,skills:[],stats:{move:4}});
const contains=(cells,target)=>cells.some(p=>p.x===target.x && p.y===target.y);
function arena() {
  return {stage:{free:true},round:5,units:[actor('p_slot_2',88,'player',1,1),actor('enemy',90,'enemy',4,1)],
    fieldEffects:[],chests:[],map:{width:5,height:3,terrainRows:Array.from({length:3},()=>Array(5).fill(0))}};
}

test('水龙弹与树缚杀在自由和战术战都能打到空旷直线，岩块和实墙遮住同一目标',()=>{
  const battle=arena(),[caster,target]=battle.units;
  for (const skill of [SKILLS.water_dragon,SKILLS.tree_bind]) {
    for (const code of [0,7,15]) {
      battle.map.terrainRows[1][2]=code;
      assert.deepEqual(battleAttackCells(battle,caster,skill),tacticalAttackCells({...battle,stage:{tactical:{}}},caster,skill));
      assert.equal(contains(battleAttackCells(battle,caster,skill),target),code===0);
    }
  }
});

test('自由战土流壁占地两轮，双方移动、路径、技能和忍具均不能穿越',()=>{
  const battle=arena(),[caster,enemy]=battle.units,wall={x:2,y:1};
  battle.map.terrainRows[0].fill(15);battle.map.terrainRows[2].fill(15);
  assert(!buildEarthWall(battle,caster,caster));
  assert(buildEarthWall(battle,wall,caster));
  assert(!buildEarthWall(battle,wall,caster));
  assert.equal(battle.fieldEffects[0].expires,7);
  for (const [attacker,target] of [[caster,enemy],[enemy,caster]]) {
    assert(barrierBlocks(battle,attacker,wall.x,wall.y));
    assert(!contains(computeMoveRange(battle,attacker),wall));
    assert.deepEqual(findMovePath(battle,attacker,wall.x,wall.y),[]);
    for (const skill of [SKILLS.water_dragon,SKILLS.tree_bind,SKILLS.fire_dragon_flame,
      {...SKILLS.adamant_staff,range:4},{lineOnly:true,range:4},{isProjectile:true,range:4}]) {
      assert(!contains(battleAttackCells(battle,attacker,skill),target));
    }
  }
  const first=actor('in-front',29,'enemy',1,1);
  caster.x=0;
  battle.units.push(first);
  assert.deepEqual(pierceVictims(battle,caster,first,SKILLS.fire_dragon_flame),[],'瞄准墙前敌人也不能击中墙后敌人');
  battle.fieldEffects.length=0;
  assert.deepEqual(pierceVictims(battle,caster,first,SKILLS.fire_dragon_flame),[enemy]);
  battle.units.pop();
  assert(contains(battleAttackCells(battle,caster,SKILLS.water_dragon),enemy));
  battle.fieldEffects.push({...wall,kind:'barrier',side:'player'});
  assert(!barrierBlocks(battle,caster,wall.x,wall.y),'普通友军结界保留原移动规则');
});

test('日斩只与同侧存活且四向邻接的猿魔配合，双方角色均按实际阵营认定',()=>{
  for (const side of ['enemy','player']) {
    const hiruzen=actor('slot-7',88,side,2,1),enma=actor('slot-3',91,side,2,2);
    const battle={stage:{free:true},units:[hiruzen,enma]};
    assert.equal(invasionLimit(battle,hiruzen,SKILLS.adamant_staff),'');
    for (const change of [{hp:0},{x:4},{x:3},{side:side==='enemy'?'player':'enemy'}]) {
      battle.units[1]={...enma,...change};
      assert.match(invasionLimit(battle,hiruzen,SKILLS.adamant_staff),/猿魔/);
    }
    battle.units.pop();
    assert.match(invasionLimit(battle,hiruzen,SKILLS.adamant_staff),/猿魔/);
    assert.equal(invasionLimit(battle,enma,SKILLS.adamant_staff),'');
  }
});

test('破木、命中人物与无目标施术各有正确的发射和接触时点',()=>{
  for (const id of ['fire_dragon_flame','adamant_staff']) {
    const params={...SKILLS[id],...battleSkillPose(id,88),skillId:id,hit:true,damage:40,supportDamage:0,hits:1};
    for (const aim of [{obstacle:{kind:'tree'}},{target:{}}]) {
      const motion=createBattleMotion({...params,...aim});
      assert.equal(motion.contacts.length,1,id);
      assert.equal(motion.contacts[0].amount,40);
      assert.equal(motion.shots.length,Number(id==='fire_dragon_flame'));
      if (motion.shots.length) assert(motion.shots[0].from<motion.contacts[0].at);
    }
    assert.equal(createBattleMotion(params).contacts.length,0);
  }
});

test('破木撞击、守势、土封与双刀、虫群、箭矢和指骨音效都落到已有的音频',()=>{
  const expected={
    earth_wall:{cast:'earth'},darkness:{cast:'bind'},reaper_seal:{cast:'bind',impact:'barrier'},
    water_wall:{cast:'waterSplash'},enma_guard:{cast:'transform'},chakra_blades:{impact:'blade'},
    insect_plug:{launch:'insects',impact:'insects'},insect_sphere:{launch:'insects',impact:'insects'},
    spider_bow:{launch:'throwSingle',impact:'pierce'},finger_bullets:{launch:'senbon',impact:'pierce'},
    fire_dragon_flame:{launch:'fire',impact:'logBounce'},adamant_staff:{cast:'transform',impact:'heavyHit'},
  };
  for (const [skillId,fields] of Object.entries(expected)) {
    const sounds=resolveBattleSfx({...SKILLS[skillId],skillId,obstacle:{kind:'tree'}});
    for (const [phase,key] of Object.entries(fields)) {
      assert.equal(sounds[phase],key,skillId+' '+phase);
      assert(SFX_CUE_MAP[key],key);
    }
  }
});
