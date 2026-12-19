import { ACTORS } from '../data/actors.js';
import { SKILLS } from '../data/skills.js';
import { computeStatsAtLevel } from '../core/growth.js';

// Support characters in a story cut-in occupy a scene position, not a slot on the board.
function sceneActor(battle,hero,id,side) {
  const active=battle.units.find(unit=>unit.actorId===id && !unit.isClone);
  if (active) return {...active};
  const actor=ACTORS[id];
  const anchor=side==='enemy' ? battle.units.find(unit=>unit.side==='enemy') : hero;
  const prop=battle.stage.exam.props?.find(([label])=>label===actor.shortName);
  const stats=computeStatsAtLevel(actor,hero.level);
  return {id:'scene_'+id,actorId:id,visualActorId:id,name:actor.name,shortName:actor.shortName,
    side,level:hero.level,stats,x:prop?.[1]??anchor.x,y:prop?.[2]??anchor.y,facing:anchor.facing,
    hp:stats.hp,maxHp:stats.hp,chakra:stats.chakra,maxChakra:stats.chakra,gear:[],skills:[],skillRanks:{}};
}

export async function playEncounterCutins(step,battle,hero,playScene) {
  for (const cue of step.cutins) {
    if (battle.destroyed || battle.ending) return;
    const skill=SKILLS[cue.skill];
    const caster=sceneActor(battle,hero,cue.caster,cue.side);
    const target=cue.target ? sceneActor(battle,hero,cue.target,cue.side==='enemy'?'player':'enemy') : null;
    await playScene(caster,{...skill,skillId:skill.id,skillName:skill.name,chakraCost:0},{target,jutsu:true});
  }
}
