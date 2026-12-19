import { SKILLS } from '../data/skills.js';

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

// One cell of impassable border on each side preserves map 14's camera footprint.
// The playable grid is the original stone ridge map 24 at its original pixel scale.
export const trainingRockRows=[
  'fffffffffffffff',
  'fffffffffffffff',
  'fffffffffffffff',
  'fffffffffffffff',
  'fff000000000fff',
  'ff00000000000ff',
  'ff00073337000ff',
  'ff00770007700ff',
  'ff00700700700ff',
  'ff00000700000ff',
  'ff00700000700ff',
  'ff00770007700ff',
  'ff00073337000ff',
  'ff00000000000ff',
  'fff000000000fff',
  'fffffffffffffff',
  'fffffffffffffff',
  'fffffffffffffff',
  'fffffffffffffff',
].map(row=>[...row].map(char=>parseInt(char,16)));

// Repeat the artwork's outer tiles in the added, impassable ring without stretching them.
export function drawTrainingRocks(ctx,image,w,h){
  const iw=image.naturalWidth,ih=image.naturalHeight;
  for(const [sx,dx,sw] of [[0,0,w],[0,w,iw],[iw-w,iw+w,w]]){
    for(const [sy,dy,sh] of [[0,0,h],[0,h,ih],[ih-h,ih+h,h]]){
      ctx.drawImage(image,sx,sy,sw,sh,dx,dy,sw,sh);
    }
  }
}

export const monthTraining={
  roles:{e_0:{archetype:'duelist'}},
  phases:[],onHit:trainingHit,kit:{skills:['combo','shadow_clone','toad_pact','water_walk']},
  skillMods:{toad_pact:{chakraCost:3},sasuke_chidori:{range:3,lineOnly:true,requiresLineOfSight:true}},
  hint:'溪岸演练：凝聚查克拉，召出文太。鸣人或文太命中自来也后，转入岩壁实战。',
  statusHint:b=>b.tactical.lesson==='chidori'?
    (b.tactical.eyeUntil>=b.round ? '写轮眼已看清反击 · 从两至三格外直刺，或沿直线助跑后近刺。' :
      '岩壁演练 · 开写轮眼再找直线。迎面贴身会被反击，也可击败卡卡西。'):
    b.tactical.contract && b.tactical.practiceHit?'通灵合格 · 下一回合换佐助上场':
    b.tactical.contract?'文太已到 · 用鸣人或文太命中自来也':
    '溪岸演练 · 用查克拉菜单凝聚气力，在空格结契召出文太',
  objective:b=>b.tactical.lesson==='chidori' && (b.tactical.chidoriHit || b.units.find(u=>u.id==='e_0')?.hp===0),
  relayPlayer:{actorId:2,level:35,x:5,y:8,facing:1,skills:['combo','sharingan','sasuke_chidori','fireball'],gear:[]},
  relayEnemy:{actorId:7,id:'e_0',level:35,x:10,y:6,facing:3,matchSoloLevel:true,aiType:'tactical',isTarget:true,
    skills:['combo','kancho'],gear:[],params:{hp:680,attack:57,defense:48,move:3,chakra:7}},
  relayStory:[
    {speaker:'自来也',text:'站稳了，小鬼！文太肯应你的召唤，就要学会把背后交给他。'},
    {speaker:'卡卡西',text:'佐助，听见鸟鸣了吗？我会移动。先用写轮眼看我的反击，再找岩壁间的空当直线切入。'},
    {speaker:'佐助',text:'盯住他的肩。等他转身的时候……就是那条线。'},
  ],
};
export function trainingHit(battle,attacker,target,skill,damage){
  if(battle.stage.id!==54 || !(damage>0) || target.id!=='e_0' || attacker.side!=='player')return;
  const state=battle.tactical;
  if(state.lesson==='pact' && (attacker.id==='p_1' || attacker.ownerId==='p_1'))state.practiceHit=true;
  if(state.lesson==='chidori' && attacker.id==='p_2' && skill.skillId==='sasuke_chidori'
      && (skill.sharinganChain || state.eyeUntil>=battle.round)){
    const origin=attacker.moveOrigin;
    const runup=origin && (origin.x===target.x && origin.x===attacker.x || origin.y===target.y && origin.y===attacker.y)
      && distance(origin,target)>distance(attacker,target);
    if(distance(attacker,target)>=2 || runup)state.chidoriHit=true;
  }
}

// The lesson asks for Sharingan followed by Chidori with no recharge turn.
// Only lend missing capacity for the lesson. Keep spent points on resume.
export function prepareChidoriLesson(hero) {
  const cost = SKILLS.sharingan.chakraCost + SKILLS.sasuke_chidori.chakraCost;
  if (!hero || hero.maxChakra >= cost) return;
  hero.chakra += cost - hero.maxChakra;
  hero.stats.chakra = hero.maxChakra = cost;
}

export function deployTrainingPair(battle,createUnits,restoredHero){
  const {stage,tactical}=battle;
  const spec=stage.tactical;
  const units=createUnits({...stage,playerUnits:[spec.relayPlayer],enemies:[spec.relayEnemy],guests:[]});
  const [hero,boss]=units;
  boss.skills=[...spec.relayEnemy.skills];
  hero.skills=[...new Set([...hero.skills,'sharingan','sasuke_chidori'])];
  if(restoredHero)Object.assign(hero,{hp:Math.min(hero.maxHp,restoredHero.hp),chakra:Math.min(hero.maxChakra,restoredHero.chakra),gear:[...restoredHero.gear]});
  prepareChidoriLesson(hero);
  battle.map={...battle.map,terrainRows:trainingRockRows};
  battle.units=units; battle.activeUnit=null;battle.selectedInspectUnit=hero;battle.cursor={x:hero.x,y:hero.y};
  tactical.lesson='chidori';tactical.units={};tactical.charges={};tactical.phase=0;
  return {hero,boss};
}

// The pre-control duel stays on the northern side of the arena. Kin can sidestep a line of attack
// without moving the north wall that the player's eventual mirror manoeuvre relies on.
export function kinReposition(kin,hero,reachable,round){
  const options=reachable.filter(p=>p.y===kin.y && Math.abs(p.x-kin.x)<=2 &&
    distance(p,hero)>=2 && (p.x!==kin.x || reachable.length===1));
  const flank=round%2?1:-1;
  return options.sort((a,b)=>Math.abs(distance(a,hero)-4)-Math.abs(distance(b,hero)-4) || flank*(b.x-a.x))[0];
}
