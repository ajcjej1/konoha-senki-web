import { openSummonCells, placeBeast } from './battleSummons.js';

const idOf = skill => skill?.skillId ?? skill?.id;
const selfForms = new Set(['four_legs','beast_clone','two_headed_wolf','release_wolf']);
const fangSkills = new Set(['fang_over_fang','wolf_fang']);
const insectAttacks = new Set(['insect_sphere','insect_plug','parasitic_insects']);
const wolfSkills = ['wolf_bite','wolf_fang','release_wolf'];
const sameSide = (a,b) => (a.side === 'enemy') === (b.side === 'enemy');

function ownedAkamaru(battle,owner) {
  const dogs=battle.units.filter(dog=>dog.actorId===87 && sameSide(dog,owner)
    && (dog.ownerId===owner.id || dog.id==='exam-akamaru' && owner.aiType==='examOpponent'));
  return dogs.find(dog=>dog.hp>0) ?? dogs[0];
}
export function companionOf(battle,owner) {
  const dog=ownedAkamaru(battle,owner);
  return dog?.hp>0 ? dog : null;
}
export function ensureAkamaru(battle,owner) {
  const dog=ownedAkamaru(battle,owner);
  if (owner.mergedDog || dog) return dog?.hp>0 ? dog : null;
  const cell=openSummonCells(battle,owner,1)[0];
  return cell && placeBeast(battle,owner,87,cell);
}
export function beastAppearance(battle,unit) {
  if (unit.visualActorId===8 && unit.actorId!==8) {
    // Animal and Transformation copies follow the living model while its timed stance changes.
    const owner=battle.units.find(u=>u.actorId===8 && !u.isClone &&
      (u.id===unit.ownerId || u.id===unit.disguiseSourceId || battle.stage.exam?.kibaDuel && u.side==='enemy'));
    return owner?.fourLegTurns>0 ? 'four-legs' : null;
  }
  if (unit.disguiseTurns>0 || unit.actorId!==8 || unit.isClone) return null;
  return unit.mergedDog ? 'double-wolf' : unit.fourLegTurns>0 ? 'four-legs' : null;
}
const physicalPreparations = new Set(['release_wolf','remove_weights','eight_gates','lee_promise','spinach_pill','curry_pill','chili_pill','eat_snack','heart_guard','rotation']);
export function insectSealBlocks(skill) {
  if (!skill || skill.toolId || physicalPreparations.has(idOf(skill))) return false;
  return ['ninjutsu','summon_clone','summon_beast','teleport','disguise','chain_prep','genjutsu','heal'].includes(skill.category)
    || skill.category==='self_buff' && skill.tags?.some(tag=>tag.label==='忍' || tag.label==='幻');
}
export function insectSealSurcharge(unit,skill) {
  if (!unit.insectSeal || skill.toolId || !(skill.chakraCost>0) || insectSealBlocks(skill)) return null;
  return unit.chakra>skill.chakraCost ? {chakra:1,hp:0} : {chakra:0,hp:8};
}
export function beastSkillLimit(battle,unit,skill) {
  const id=idOf(skill);
  if (unit.insectSeal && insectSealBlocks(skill)) return '虫塞封住查克拉通道';
  if ((selfForms.has(id) || fangSkills.has(id) || id==='wolf_bite' || id==='dynamic_mark') && (unit.actorId!==8 || unit.isClone)) return '须由牙本体发动';
  if (unit.actorId!==8 || unit.isClone) return '';
  const dog=companionOf(battle,unit);
  const transformed=dog && (dog.beastClone ?? (dog.visualActorId===8 && !dog.disguiseTurns));
  if (id==='fang_over_fang' && !transformed) return '需赤丸处于兽人分身状态';
  if (['wolf_fang','release_wolf','wolf_bite'].includes(id) && !unit.mergedDog) return '需处于双头狼形态';
  if (id==='beast_clone' && transformed) return '赤丸已变身';
  if (['beast_clone','two_headed_wolf','dynamic_mark'].includes(id) && !unit.mergedDog && !dog) {
    if (ownedAkamaru(battle,unit)) return '赤丸已倒下';
    if (!openSummonCells(battle,unit,1).length) return '赤丸身边需要一个空格';
  }
  if (id==='two_headed_wolf' && (unit.mergedDog || unit.chakra<=(skill.chakraCost??0))) return unit.mergedDog?'已合体':'需保留至少一点查克拉';
  if (id==='four_legs' && unit.fourLegTurns>0) return '四脚之术生效中';
  return '';
}

export function updateWolfSkills(unit) {
  if (unit.actorId!==8 || unit.isClone) return;
  if (unit.mergedDog) unit.skills=[...wolfSkills];
  else unit.skills=unit.skills.filter(id=>!wolfSkills.includes(id));
}
export function splitWolf(battle,unit) {
  if (!unit.mergedDog) return false;
  const distance=cell=>Math.abs(cell.x-unit.x)+Math.abs(cell.y-unit.y);
  const cell=openSummonCells(battle,unit,1)[0] ?? openSummonCells(battle,unit,battle.map.width+battle.map.height)
    .sort((a,b)=>distance(a)-distance(b))[0];
  if (!cell) return false;
  const dog=unit.mergedDog;
  Object.assign(dog,cell,{ended:true,moved:true,beastClone:false,visualActorId:87});
  battle.units.push(dog);
  delete unit.mergedDog;
  delete unit.wolfTurns;
  unit.skills=unit.beforeWolfSkills;
  delete unit.beforeWolfSkills;
  return true;
}
export function applyBeastForm(battle,unit,id) {
  if (!selfForms.has(id)) return false;
  if (id==='four_legs') unit.fourLegTurns=3;
  else if (id==='release_wolf') return splitWolf(battle,unit);
  else {
    const dog=ensureAkamaru(battle,unit);
    if (!dog) return false;
    if (id==='beast_clone') Object.assign(dog,{visualActorId:8,beastClone:true});
    else {
      unit.beforeWolfSkills=[...unit.skills];
      unit.mergedDog=dog;
      unit.wolfTurns=3;
      delete unit.fourLegTurns;
      battle.units.splice(battle.units.indexOf(dog),1);
      updateWolfSkills(unit);
    }
  }
  return true;
}
export function beginBeastTurn(battle,unit) {
  if (unit.fourLegTurns>0) --unit.fourLegTurns;
  if (unit.mergedDog && ((unit.wolfTurns=Math.max(0,unit.wolfTurns-1))===0 || unit.chakra<=0)) splitWolf(battle,unit);
  if (unit.insectSeal && unit.insectSeal.active) delete unit.insectSeal;
  else if (unit.insectSeal) unit.insectSeal.active=true;
  for (const key of ['scentMark','insectTrace']) {
    const mark=unit[key];
    if (!mark) continue;
    if (mark.fresh) delete mark.fresh;
    else if (--mark.turns<=0) delete unit[key];
  }
}
export function markBonus(attacker,target,id) {
  const scent=Boolean(target.scentMark && target.scentMark.side===attacker.side);
  const trace=Boolean(target.insectTrace && target.insectTrace.side===attacker.side);
  return {tracked:scent || trace, fang:scent && fangSkills.has(id), insects:trace && insectAttacks.has(id)};
}
export function resolveBeastInsectHit(battle,attacker,target,skill) {
  const id=idOf(skill);
  if (id==='insect_plug') target.insectSeal={active:false};
  if (id==='dynamic_mark' || id==='female_insect_trace') {
    const key=id==='dynamic_mark'?'scentMark':'insectTrace';
    const related = target.ownerId && target.isClone && target.cloneKind!=='beast' ? target.ownerId : target.id;
    for (const member of battle.units.filter(u=>u===target || u.id===related || u.ownerId===related && u.isClone && u.cloneKind!=='beast')) {
      member[key]={side:attacker.side,turns:3,fresh:true};
      if (member.defenseBuff?.source==='hidden_mist') delete member.defenseBuff;
      if (member.disguiseTurns>0) {
        member.visualActorId=member.actorId; member.disguiseTurns=0;
        delete member.disguiseForm; delete member.disguiseSourceId; delete member.disguisedAsEnemy;
      }
    }
    if (id==='female_insect_trace' && battle.stage.tactical?.roles) {
      const role=battle.stage.tactical.roles[target.id];
      const master=role?.controllerId && battle.units.find(u=>u.id===role.controllerId);
      if (master) master.insectTrace={side:attacker.side,turns:3,fresh:true};
    }
  }
  if (target.hp===0 && target.insectLure && attacker.hp>0) {
    const owner=battle.units.find(u=>u.id===target.ownerId && u.hp>0);
    const drained=Math.min(2,attacker.chakra);
    attacker.chakra-=drained;
    if(owner) owner.chakra=Math.min(owner.maxChakra,owner.chakra+drained);
    return {owner:owner??target,damage:Math.max(6,Math.ceil((target.stats.attack??10)*.4))};
  }
  return null;
}
