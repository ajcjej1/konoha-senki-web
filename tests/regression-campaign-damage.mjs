import assert from 'node:assert/strict';
import { STAGES, CAMPAIGN_SEQUENCE, storyStageNumber } from '../src/data/stages.js';
import { createInitialPartyMember } from '../src/data/actors.js';
import { applyEncounterSkills } from '../src/data/campaignSkills.js';
import { SKILLS } from '../src/data/skills.js';
import { TOOLS } from '../src/data/tools.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { placeBeast } from '../src/core/battleSummons.js';
import { predictAttack } from '../src/core/combatRules.js';

// Isolate ordinary frontal damage from assistance, critical hits and scripted warnings.
export function checkCampaignDamage() {
  const cases = new Set();
  const chapters = CAMPAIGN_SEQUENCE.filter(id => storyStageNumber(id) >= 36 && storyStageNumber(id) <= 66);
  assert.equal(chapters.length, 33);
  for (const level of [30, 35, 40]) {
    const party = [['shuriken', 'pill'], ['eight_shuriken', 'dart'], ['pill']]
      .map((gear, index) => createInitialPartyMember(index + 1, level, gear));
    for (const id of chapters) {
      const stage = STAGES[id], steps = stage.exam?.steps ?? [];
      if (id===64) {
        assert.equal(stage.enemies.length,0,'纯修行没有敌方伤害');
        continue;
      }
      let preset = stage.playerUnits?.[0], form = stage.exam?.initialForm;
      const scriptedBeasts = new Set(stage.exam?.enemySummons);
      for (const [index, step] of [null, ...steps].entries()) {
        preset = step?.relay ?? preset;
        form = step?.form ?? form;
        for (const beast of step?.enemySummons ?? []) scriptedBeasts.add(beast);
        const units = createBattleUnits(preset ? {...stage, playerUnits: [preset]} : stage, {party});
        const [hero, foe] = units;
        const battle = {stage, units, phase: 'player', exam: {index, form}, cloneSerial: 0};
        if (stage.exam) applyEncounterSkills(battle);
        for (const owner of [hero, foe]) {
          const beasts = new Set(owner === foe ? scriptedBeasts : []);
          for (const skill of owner.skills) if (SKILLS[skill]?.beast) beasts.add(SKILLS[skill].beast);
          for (const beast of beasts) placeBeast(battle, owner, beast, {x: 0, y: 0});
        }
        for (const unit of units) {
          const attacker = {...unit, x: 1, y: 2};
          const target = {...(unit.side === 'player' ? foe : hero), x: 1, y: 1, facing: 2};
          for (const key of [...unit.skills, ...unit.gear]) {
            const action = SKILLS[key] ?? TOOLS[key];
            if (!action?.power || !['taijutsu', 'ninjutsu', 'projectile'].includes(action.category)) continue;
            const label = [storyStageNumber(id), level, unit.side, unit.actorId, target.actorId, key].join('/');
            const hit = predictAttack({...battle, units: [attacker, target]}, attacker, target, {...action, skillId: key});
            assert(hit.perHit > 1, label + ' 同级正面攻击被压到了每击 1 点或更低');
            cases.add(label);
          }
        }
      }
    }
  }
  return cases.size + ' 个等级、关卡、攻守角色与招式组合';
}
