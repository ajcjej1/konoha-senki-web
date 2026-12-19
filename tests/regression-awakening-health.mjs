import assert from 'node:assert/strict';
import {createInitialPartyMember} from '../src/data/actors.js';
import {STAGES} from '../src/data/stages.js';
import {getEffectiveSkillStats} from '../src/data/skills.js';
import {createBattleUnits} from '../src/screens/battleDeployment.js';
import {predictAttack, rollAttack, tickPoison} from '../src/core/combatRules.js';
import {hpAfterDamage} from '../src/core/tacticalHealth.js';
import {initTacticalBattle, advanceTacticalPhases, awakenUnit, tacticalObjectiveMet} from '../src/core/tacticalEncounter.js';

function deploy(id, level, trained=false) {
  const stage=STAGES[id];
  const member=createInitialPartyMember(stage.playerUnits[0].actorId,level);
  if (trained) member.attrRanks={attack:40,defense:30};
  const units=createBattleUnits(stage,{party:[member]});
  const battle={stage,units,round:1};
  initTacticalBattle(battle,units);
  return battle;
}

export function checkAwakeningHealth() {
  const ranges=[];
  for (const [level,trained] of [[35,false],[50,false],[65,true]]) {
    const battle=deploy(77,level,trained);
    const [hero,boss]=battle.units;
    const damage=[];
    for (const id of ['combo','naruto_rasengan']) {
      const skill=getEffectiveSkillStats(id,trained ? 3 : 0);
      for (const facing of [0,1,2,3]) {
        const pred=predictAttack(battle,hero,{...boss,facing},{...skill,skillId:id});
        assert(pred.totalDamage>=boss.maxHp*.12 && pred.totalDamage<=boss.maxHp*.28);
        damage.push(pred.totalDamage);
      }
    }
    ranges.push('Lv.'+level+' '+Math.min(...damage)+'–'+Math.max(...damage));
  }
  for (const [id,at] of [[71,.6],[77,.65]]) {
    const battle=deploy(id,65,true);
    const [hero,boss]=battle.units;
    const phaseHp=Math.floor(boss.maxHp*at);
    const clone={...hero,id:'clone_test',isClone:true,ownerId:hero.id,x:boss.x+1,y:boss.y};
    battle.units.push(clone);
    hero.x=boss.x; hero.y=boss.y+1; boss.facing=0;
    // An intentionally excessive multi-hit critical, from behind, with support.
    const prediction=predictAttack(battle,hero,boss,{power:100,hits:15,accuracy:100,skillId:'combo'});
    const hit=rollAttack(prediction,()=>0);
    assert(hit.critical && prediction.supporters.includes(clone) && hit.damage>boss.maxHp);
    boss.hp=hpAfterDamage(battle,boss,hit.damage);
    assert.equal(boss.hp,phaseHp);
    boss.poison={turns:1,rate:.15};
    tickPoison(boss,battle);
    assert.equal(hpAfterDamage(battle,boss,hit.damage),phaseHp);
    assert.equal(tacticalObjectiveMet(battle),false);
    if (id===77) assert(awakenUnit(battle,boss));
    assert.equal(advanceTacticalPhases(battle).length,1);
    assert.equal(advanceTacticalPhases(battle).length,0);
    boss.hp=hpAfterDamage(battle,boss,hit.damage);
    assert.equal(boss.hp,0);
    assert(tacticalObjectiveMet(battle));
  }
  const battle=deploy(77,35);
  const fresh=structuredClone(battle.units);
  const boss=battle.units[1];
  Object.assign(boss,{hp:66,maxHp:165,chakra:1,battleForm:'curse-two'});
  const resume={tactical:{version:1,phase:1,awakeningVersion:1,units:{},charges:{}}};
  initTacticalBattle(battle,fresh,resume);
  assert.deepEqual([boss.hp,boss.maxHp,boss.stats.attack,boss.stats.defense,boss.chakra],
    [384,960,fresh[1].stats.attack+3,fresh[1].stats.defense,1]);
  const snapshot=structuredClone(battle.units);
  initTacticalBattle(battle,fresh,{tactical:battle.tactical});
  assert.deepEqual(battle.units,snapshot);
  return ranges.join('，')+'；鬼童丸与佐助的超额会心、追击、毒伤及旧档比例恢复通过';
}
