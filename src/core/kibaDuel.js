import { computeMoveRange,faceDeploymentOpponent } from './combatRules.js';

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const cell=p=>({x:p.x,y:p.y});
export const AKAMARU_ID='exam-akamaru';

export function initKibaDuel(battle) {
  const state=battle.exam;
  const kiba=battle.units.find(u=>u.aiType==='examOpponent');
  kiba.isTarget=true;
  kiba.fixed=false;
  let dog=battle.units.find(u=>u.id===AKAMARU_ID);
  if (!dog) {
    const [,x,y]=battle.stage.exam.props.find(([name])=>name==='赤丸');
    const at=state.dog??{x,y};
    const maxHp=Math.max(1,Math.ceil(kiba.maxHp*.6));
    dog={...kiba,...at,id:AKAMARU_ID,actorId:87,name:'赤丸',shortName:'赤丸',aiType:'examAkamaru',
      isTarget:false,slot:2,skills:[],gear:[],skillRanks:{},stats:{...kiba.stats,hp:maxHp},maxHp,hp:maxHp};
    // Older suspend saves stored Akamaru as scenery, which did not reserve his tile.
    if (battle.units.some(u=>u.hp>0 && distance(u,dog)===0)) {
      const nearest=computeMoveRange(battle,dog).sort((a,b)=>distance(a,dog)-distance(b,dog))[0];
      if (nearest) Object.assign(dog,cell(nearest));
    }
    battle.units.push(faceDeploymentOpponent(dog,battle.units));
  }
  state.fourLegs??=state.index>=2;
  state.beastClone??=state.index===2 || state.index===3;
  dog.visualActorId=state.beastClone?8:87;
  state.dog=cell(dog);
  return dog;
}

export function akamaruUnit(battle) {
  return battle.units.find(u=>u.id===AKAMARU_ID);
}

function canPair(battle,kiba,dog) {
  return dog?.hp>0 && !dog.bound && !kiba.bound && battle.exam.index<3;
}

export function kibaAttack(battle,hero,kiba,round) {
  const state=battle.exam, dog=akamaruUnit(battle);
  const pair=canPair(battle,kiba,dog);
  let skill='combo';
  if (!state.fourLegs) skill='four_legs';
  else if (pair && !state.beastClone) skill='beast_clone';
  else if (pair && state.beastClone && round!==(state.lastFangRound??-2)+1
      && distance(kiba,dog)<=3 && [kiba,dog].every(u=>distance(u,hero)<=u.stats.move+1)) skill='fang_over_fang';
  return battle.stage.exam.attacks.find(a=>a.skill===skill);
}

export function kibaTurn(battle,hero,kiba) {
  const state=battle.exam, dog=akamaruUnit(battle);
  const skill=state.warning.skill;
  const rush=skill==='fang_over_fang' && state.fourLegs && state.beastClone && canPair(battle,kiba,dog);
  const target=state.decoy ?? (rush ? state.warning.aim : hero);
  const choose=(unit,score,blocked)=>[unit,...computeMoveRange(battle,unit)]
    .filter(p=>!blocked || distance(p,blocked)>0)
    .reduce((best,p)=>!best || score(p)<score(best)?p:best,null)??unit;
  const to=choose(kiba,p=>distance(p,target),dog?.hp>0?dog:null);
  const dogScore=p=>state.index<3
    ? distance(p,target)*4+Number(p.x===to.x)*2+Number(p.y===to.y)
    : Math.abs(distance(p,to)-1)*3+distance(p,dog)*.1;
  const dogTo=dog?.hp>0 && !dog.bound ? choose(dog,dogScore,to) : dog;
  const melee=distance(to,hero)===1;
  const inLine=state.warning.cells.some(p=>distance(p,hero)===0);
  const fang=rush && inLine && distance(to,hero)===1 && distance(dogTo,hero)===1;
  let prepare=null;
  if (skill==='four_legs') prepare=skill;
  if (skill==='beast_clone' && state.fourLegs && canPair(battle,kiba,dog) && distance(to,dogTo)<=3) prepare=skill;
  return {to:cell(to),dogTo:cell(dogTo),pursuit:!rush,melee,fang,canHit:melee||fang,prepare};
}

export function completeKibaTechnique(battle,skill) {
  if(skill==='four_legs') battle.exam.fourLegs=true;
  if(skill==='beast_clone') {
    battle.exam.beastClone=true;
    akamaruUnit(battle).visualActorId=8;
  }
  if(skill==='fang_over_fang') battle.exam.lastFangRound=battle.round;
}
