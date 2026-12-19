import assert from 'node:assert/strict';
import test from 'node:test';
import { STAGES } from '../src/data/stages.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { examSprite } from '../src/screens/examField.js';
import { applyEncounterSkills } from '../src/data/campaignSkills.js';
import { advanceTacticalPhases, awakeningStatus, awakenUnit, initTacticalBattle, refreshAwakenings } from '../src/core/tacticalEncounter.js';

function mount(snapshot) {
  const stage=STAGES[77], fresh=createBattleUnits(stage,{party:[]});
  const battle={stage,units:snapshot ? structuredClone(snapshot.units) : fresh,exam:{},round:1};
  initTacticalBattle(battle,fresh,snapshot);
  return battle;
}

test('常态开局、独立血线、主动觉醒与真实资源继承',()=>{
  const b=mount(),[hero,boss]=b.units;
  assert(!examSprite(b,hero) && !examSprite(b,boss));
  assert(hero.skills.includes('naruto_rasengan') && boss.skills.includes('sasuke_chidori'));
  assert(!hero.skills.includes('fox_arm') && !boss.skills.includes('dark_chidori'));
  assert(!awakenUnit(b,hero) && !awakenUnit(b,boss));
  const shadow={...hero,skills:[...hero.skills],id:'clone_1',ownerId:hero.id,isClone:true,cloneKind:'shadow',hp:1,maxHp:1,chakra:0};
  const beast={...shadow,id:'beast',cloneKind:'beast',actorId:80};
  b.units.push(shadow,beast);
  boss.hp=Math.floor(boss.maxHp*.65);
  hero.hp=Math.floor(hero.maxHp*.75);
  refreshAwakenings(b);
  assert(boss.awakeningReady && !hero.awakeningReady);
  assert.deepEqual(advanceTacticalPhases(b),[]);
  assert(awakenUnit(b,boss) && hero.awakeningReady);
  assert.equal(advanceTacticalPhases(b).length,1);
  const hp=hero.hp,attack=hero.stats.attack;
  hero.chakra=0;
  assert(awakenUnit(b,hero));
  assert.deepEqual([hero.hp,hero.chakra,hero.stats.attack],[hp,hero.maxChakra,attack+3]);
  assert.equal(examSprite(b,shadow),'one-tail');
  assert(shadow.skills.includes('fox_arm') && !shadow.skills.includes('valley_one_tail_awaken'));
  assert.deepEqual([shadow.hp,shadow.chakra,beast.battleForm],[1,0,undefined]);
  assert(!awakenUnit(b,hero) && !awakenUnit(b,shadow));
  const slot=structuredClone(b);
  slot.units.find(u=>u.id===shadow.id).skills.push('sexy_jutsu');
  const resumed=mount(slot);
  assert.deepEqual(resumed.units,b.units);
  assert.equal(resumed.tactical.phase,1);
  assert.deepEqual(advanceTacticalPhases(resumed),[]);
});

test('鸣人先觉醒可触发满血佐助的下一回合，旧双变身中断档不会二次回复',()=>{
  const b=mount(),[hero,boss]=b.units;
  hero.hp=Math.floor(hero.maxHp*.65);
  assert(awakenUnit(b,hero));
  assert(awakeningStatus(b,boss).ready && !boss.battleForm && boss.hp===boss.maxHp);
  const s=structuredClone(b);
  delete s.tactical.awakeningVersion;
  delete s.units[0].battleForm;
  s.units[0].chakra=0;
  const restored=mount(s);
  assert.deepEqual(restored.units.map(u=>u.battleForm),['one-tail','curse-two']);
  assert(restored.units[1].skills.includes('dark_chidori'));
  assert.equal(restored.units[0].chakra,0);
});

test('音忍咒印二的技能、分身外观随剧情形态恢复，通灵兽独立',()=>{
  for (const [id,skill] of [[70,'rising_palm'],[72,'parasitic_demon'],[73,'dream_flute'],[75,'clematis_vine']]) {
    const stage=STAGES[id],units=createBattleUnits(stage,{party:[]}),boss=units.find(u=>u.side==='enemy');
    const clone={...boss,isClone:true,cloneKind:'shadow',ownerId:boss.id,id:'shadow',skills:[]};
    const battle={stage,units:[...units,clone],exam:{index:0}};
    applyEncounterSkills(battle);
    assert(!boss.skills.includes(skill) && !clone.skills.includes(skill));
    battle.exam.form='curse-seal-two';
    applyEncounterSkills(battle);
    // A resumed battle reloads stage scripts and restores only the saved encounter data.
    const resumed={stage,...structuredClone({units:battle.units,exam:battle.exam})};
    applyEncounterSkills(resumed);
    for (const u of resumed.units.filter(u=>u.id===boss.id || u.id===clone.id)) {
      assert(u.skills.includes(skill));
      assert.equal(examSprite(resumed,u),'curse-'+boss.actorId);
    }
  }
});

test('鬼童丸常态没有战弓，咒印二中断档从已到达的阶段还原形态和技能',()=>{
  const stage=STAGES[71],fresh=createBattleUnits(stage,{party:[]}),b={stage,units:fresh,exam:{}};
  initTacticalBattle(b,fresh);
  const boss=fresh.find(u=>u.side==='enemy');
  assert(!boss.skills.includes('spider_armor') && !boss.skills.includes('spider_bow'));
  boss.hp=Math.floor(boss.maxHp*.6);
  assert.equal(advanceTacticalPhases(b).length,1);
  const slot=structuredClone(b);
  delete slot.tactical.form;
  const units=structuredClone(slot.units);
  units.find(u=>u.id===boss.id).skills=[];
  const loaded={stage,units,exam:{}};
  initTacticalBattle(loaded,fresh,slot);
  const restored=loaded.units.find(u=>u.id===boss.id);
  assert(restored.skills.includes('spider_bow'));
  assert.equal(examSprite(loaded,restored),'curse-75');
  assert.equal(advanceTacticalPhases(loaded).length,0);
});
