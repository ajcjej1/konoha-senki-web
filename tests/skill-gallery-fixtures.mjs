import {STAGES} from '../src/data/stages.js';
import {invasionSkills} from '../src/data/invasionSkills.js';
import {campaignSkills,fighterSkills} from '../src/data/campaignSkills.js';
import {lateFreeSkills,soundFinalForms} from '../src/data/partOneSkills.js';
import {extraSkills,customFreeBattle,customPreviewSkills} from '../src/data/customPlay.js';
import {skillChoreography} from '../src/data/skillChoreography.js';
import {ACTORS} from '../src/data/actors.js';
import {CHAIN_COMBOS,SKILLS} from '../src/data/skills.js';
import {healingAmount} from '../src/data/tools.js';
import {MODEL_SHEETS,skillPoseFrame} from '../src/data/directionalModels.js';
import {SKILL_RECORD_MAP} from '../src/data/battleAssetManifest.js';
import {examFormArt} from '../src/screens/examField.js';
import {loadBattleImage} from '../src/screens/battleAssets.js';
import {getStagePresentation,playBattleStage,toStageUnit} from '../src/screens/battleStage.js';
import {battleSkillPose,createBattleMotion} from '../src/screens/battleMotion.js';
import {stageFrame} from '../src/screens/stageSprite.js';

// These skills come from encounter scripts, temporary forms and combination actions.
// Other assignments come straight from the roster, actor deployment and campaign learning tables.
const scripted={
  two_headed_wolf:8,release_wolf:8,wolf_bite:8,wolf_fang:8,
  valley_one_tail_awaken:1,valley_curse_awaken:2,heart_guard:10,thread_gentle_fist:11,sand_arm:14,sand_shuriken:14,
  air_bullet:14,butterfly_bomb:6,drunken_fist:12,rising_palm:74,spider_bow:75,parasitic_demon:77,dream_flute:76,
  clematis:79,clematis_vine:79,bracken:79,fox_arm:1,vermilion_rasengan:1,curse_wing:2,dark_chidori:2,
  bear_palm:36,tiger_fang:37,bee_sting:55,uzumaki_barrage:1,harem_jutsu:1,haku_recovery:21,beheading_dance:16,
};
const formBySkill={
  release_wolf:'double-wolf',wolf_bite:'double-wolf',wolf_fang:'double-wolf',
  sand_arm:'half-gaara',sand_shuriken:'half-gaara',air_bullet:'shukaku',rising_palm:'curse-74',
  spider_bow:'curse-75',dream_flute:'curse-76',parasitic_demon:'curse-77',clematis:'curse-79',
  clematis_vine:'curse-79',bracken:'curse-79',fox_arm:'one-tail',vermilion_rasengan:'one-tail',curse_wing:'curse-two',dark_chidori:'curse-two',
};
const skills={...invasionSkills,...extraSkills,...campaignSkills,naruto_rasengan:SKILLS.naruto_rasengan,sasuke_chidori:SKILLS.sasuke_chidori,
  uzumaki_barrage:CHAIN_COMBOS['multi_clone+combo'],harem_jutsu:CHAIN_COMBOS['multi_clone+sexy_jutsu'],...customPreviewSkills};
export function skillGalleryCases(){
  const cases=[];
  for(const [id,base] of Object.entries(skills)){
    const owners=new Set();
    for(const [actor,chapters] of Object.entries(fighterSkills))if(chapters.some(([, ...ids])=>ids.includes(id)))owners.add(+actor);
    for(const table of [lateFreeSkills,soundFinalForms]){
      for(const [actor,ids] of Object.entries(table))if(ids.includes(id))owners.add(+actor);
    }
    for(const {actorId,skills} of customFreeBattle.roster)if(skills.includes(id))owners.add(actorId);
    for(const actor of Object.values(ACTORS))if(actor.initialSkills?.includes(id))owners.add(actor.actorId);
    for(const stage of Object.values(STAGES).filter(s=>s.tactical)) {
      for(const member of [...(stage.playerUnits??[]),...stage.enemies])
        if(member.skills?.includes(id))owners.add(member.actorId);
      if(stage.tactical.kit?.skills?.includes(id))owners.add(stage.playerUnits[0].actorId);
    }
    if(scripted[id])owners.add(scripted[id]);
    if(!owners.size)throw Error('没有施术者 '+id);
    if(!skillChoreography[id])throw Error('没有动作设计 '+id);
    for(const actorId of owners){
      const form=formBySkill[id]??null;
      const profile=battleSkillPose(id,actorId);
      cases.push({key:actorId+'-'+id,id,actorId,actor:ACTORS[actorId].name,name:id==='vermilion_rasengan'?'朱红螺旋丸':base.name,basicAction:Boolean(base.basicAction),form,...profile});
    }
  }
  return cases.sort((a,b)=>a.actorId-b.actorId||a.id.localeCompare(b.id));
}
function fighter(actorId,form){
  const actor=ACTORS[actorId];
  const person=toStageUnit({actorId,name:actor.name,hp:235,maxHp:280,chakra:8,maxChakra:12},loadBattleImage);
  if(form)Object.assign(person,{form,modelImage:loadBattleImage(MODEL_SHEETS[form]),image:loadBattleImage(examFormArt[form]),
    sideImage:null,combat:null,isSheet:false,facesLeft:['half-gaara','shukaku','curse-two'].includes(form)});
  return person;
}
let playback;
export function expectedActionFrames(entry){
  const unit=fighter(entry.actorId,entry.form);
  const key=p=>p?new URL(p.image.currentSrc||p.image.src).pathname+'@'+[p.sx,p.sy,p.w,p.h].join(','):null;
  const existing=p=>{const frame=stageFrame(unit,{action:'strike1',skillPose:p});return frame?key({...frame,sy:frame.sy??0}):null;};
  return {cast:key(skillPoseFrame(unit,entry.castPose)),resolve:key(skillPoseFrame(unit,entry.resolvePose)),
    nativeCast:existing(entry.castPose),nativeResolve:existing(entry.resolvePose),
    originalCutin:!campaignSkills[entry.id]&&!entry.form&&SKILL_RECORD_MAP[entry.actorId]?.[entry.id]!=null};
}
export async function startCatalogueSkill(entry){
  if(playback)await playback;
  const skill={...skills[entry.id],...SKILLS[entry.id],id:entry.id,name:entry.name};
  const caster=fighter(entry.actorId,entry.form);
  const target=fighter(entry.actorId===1?2:1,null);
  const presented=getStagePresentation(entry.actorId,skill);
  const awakening=skill.awakening,heal=skill.category==='heal'||Boolean(skill.selfHeal),summon=skill.category?.startsWith('summon_');
  const self=Boolean(awakening||summon||skill.selfTarget||skill.selfHeal||skill.category==='self_buff'||skill.range===0||entry.id==='haku_recovery');
  const after=awakening?fighter(entry.actorId,entry.actorId===1?'one-tail':'curse-two'):null;
  const beforeCaster={...caster},beforeTarget={...target};
  const damage=heal?0:Math.max(0,skill.power??0);
  caster.chakra=Math.max(0,caster.chakra-(skill.chakraCost??0));
  if(!self)target.hp=Math.max(1,target.hp-damage);
  const recipient=self?caster:target;
  const resource=skill.restoreChakra && !skill.healHp && !skill.healRatio && !skill.power?'chakra':'hp';
  const beforeHeal=recipient[resource];
  if(heal)recipient.hp=Math.min(recipient.maxHp,recipient.hp+healingAmount({...skill,healHp:skill.healHp??skill.power??0},recipient.maxHp));
  if(heal && skill.restoreChakra)recipient.chakra=Math.min(recipient.maxChakra,recipient.chakra+skill.restoreChakra);
  const options={...presented,modal:document.getElementById('modal-layer'),caster,target:self?null:target,beforeCaster,beforeTarget:self?null:beforeTarget,
    sheet:loadBattleImage(presented.spec.sheet),arena:'forest',getSpeed:()=>1,alive:()=>true,
    hits:skill.hits??1,damage,cost:skill.chakraCost??0,hpCost:skill.hpCost??0,
    bindTurns:skill.bindTurns??0,chakraDrain:skill.chakraDrain??0,poisoned:Boolean(skill.poison),
    isControl:!self&&!skill.power&&Boolean(skill.bindTurns),recoveryTarget:self?'caster':'target',
    gains:heal?['+'+(recipient[resource]-beforeHeal)+(resource==='hp'?' HP':' 查克拉')]:[]};
  if(awakening)Object.assign(options,{effect:'awaken',disguiseAppearance:after});
  if(skill.category==='summon_clone')options.effect='clone';
  if(entry.id==='haku_recovery')options.effect='heal';
  await Promise.all([caster,target,after,options.disguiseAppearance].filter(Boolean).flatMap(u=>
    [u.modelImage,u.image,u.sideImage,u.combatImage].filter(img=>img?.src).map(img=>img.decode())));
  playback=playBattleStage(options);
  const motion=createBattleMotion({...options,...entry,skillId:entry.id,hit:true});
  return {jutsu:Boolean(options.jutsu),effect:options.effect,damage:options.damage,duration:motion.duration,
    hitCount:motion.contacts.length,beast:skill.beast??null,recovery:heal?{recipient:options.recoveryTarget,resource,amount:recipient[resource]-beforeHeal}:null};
}
