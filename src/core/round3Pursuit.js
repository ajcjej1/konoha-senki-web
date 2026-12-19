import { canPassTerrain, barrierBlocks, computeMoveRange, faceDeploymentOpponent, facingToward, manhattan, occupies } from './combatRules.js';
import { tacticalAttackCells } from './tacticalAI.js';

const member=(b,id)=>b.units.find(u=>u.id===id);
const inside=({x,y})=>x>3 && x<8 && y>12 && y<16;
export const domeBlocksLanding=(b,u,p)=>Boolean(b.tactical?.earthWalls && !b.tactical.breached && inside(u)!==inside(p));
const panels=[[4,12],[6,12],[8,13],[8,14]];
function createWalls(map) {
  const walls=[];
  for(let y=12;y<=16;y++)for(let x=3;x<=8;x++){
    if(inside({x,y}))continue;
    const panel=panels.findIndex(([px,py])=>px===x && py===y);
    const weak=panel===1, maxHp=panel<0?null:weak?90:160;
    walls.push({x,y,panel,weak,hp:maxHp,maxHp,base:map.terrainRows[y][x]});
  }
  return walls;
}
export function initPursuit(b,resume,fresh) {
  const id=b.stage.id, old=resume && !resume.tactical && resume.exam;
  if(old && [69,72,73].includes(id)){
    const lead=fresh.find(u=>u.side==='player' && !u.isClone);
    if(lead && !member(b,lead.id))b.units.push(lead);
  }
  if(id===69){
    b.map={...b.map,terrainRows:b.map.terrainRows.map(row=>[...row])};
    const walls=b.tactical.earthWalls??=createWalls(b.map);
    if(old?.index>=2)b.tactical.wallRevealed=true;
    for(const wall of walls)b.map.terrainRows[wall.y][wall.x]=wall.hp===0?wall.base:15;
    if(old){
      // EXM actors could save on what is now a solid wall. Use their real deployment inside the dome.
      for(const u of b.units.filter(u=>u.side==='player' && !u.isClone && u.hp>0)){
        const spawn=fresh.find(v=>v.id===u.id);
        if(spawn)Object.assign(u,{x:spawn.x,y:spawn.y,moveOrigin:null});
      }
    }
  }
  if(id===70 && old){
    const choji=member(b,'p_6');
    if(choji) {
      choji.pillStage=Math.max(choji.pillStage??0,Math.min(3,old.index??0));
      if(choji.pillStage>=3)choji.butterfly=true;
    }
  }
  if(id===72){
    const kiba=member(b,'p_8');
    if(old && kiba?.mergedDog){
      // The wolf's suspended companion lives in the owner object until they separate.
      b.units=b.units.filter(u=>u.id!=='p_87');
      Object.assign(kiba.mergedDog,{id:'p_87',ownerId:kiba.id,isClone:false,cloneKind:undefined});
    }
    const dog=member(b,'p_87');
    if(dog)dog.ownerId='p_8';
  }
  if([70,72,73].includes(id) && old?.form==='curse-seal-two'){
    const phase=b.stage.tactical.phases[0],boss=member(b,'e_0');
    b.tactical.phase=1;b.tactical.form=b.exam.form=phase.form;
    if(boss)boss.skills=[...new Set([...boss.skills,...phase.skills])];
    if(id===72)splitTwins(b);
  }
}
export function reachablePanels(b,u) {
  if(!b.tactical?.earthWalls || !u || u.bound || u.side!=='player')return [];
  return b.tactical.earthWalls.filter(p=>p.panel>=0 && p.hp>0 && manhattan(p,u)===1);
}
export function hitEarthPanel(b,u,index,roll=false) {
  const wall=reachablePanels(b,u).find(p=>p.panel===index);
  if(!wall || roll && (u.actorId!==6 || u.chakra<1 || !u.skills.includes('human_boulder')))return false;
  const amount=roll?66:33;
  if(roll)u.chakra--;
  wall.hp=Math.max(0,wall.hp-amount);
  wall.tested=true;
  if(!wall.hp){
    b.map.terrainRows[wall.y][wall.x]=wall.base;
    b.tactical.breached=true;
  }
  return true;
}
export function revealEarthWall(b) {
  if(b.stage.id===69)b.tactical.wallRevealed=true;
}
function drainDome(b) {
  const state=b.tactical;
  if(!state.earthWalls || state.breached || state.drainRound===b.round)return;
  const boss=member(b,'e_0');
  if(!boss?.hp || boss.bound)return;
  state.drainRound=b.round;
  for(const wall of state.earthWalls.filter(p=>p.hp>0 && p.hp<p.maxHp)){
    wall.repair=wall.weak || boss.hp<=boss.maxHp*.65?5:25;
    wall.hp=Math.min(wall.maxHp,wall.hp+wall.repair);
  }
  if(state.earthWalls.filter(p=>p.repair).length>=2)state.wallRevealed=true;
  for(const u of b.units.filter(u=>u.side==='player' && u.hp>0 && inside(u))){
    if(u.chakra>0)u.chakra--;
    else u.hp=Math.max(0,u.hp-Math.ceil(u.maxHp*.22));
  }
}
function landing(b,u,origin,radius){
  let front=[{x:origin.x,y:origin.y}];
  const visited=new Set();
  for(let depth=0;depth<=radius;depth++){
    const next=[];
    for(const p of front.sort((a,c)=>a.y-c.y || a.x-c.x)){
      const key=p.x+','+p.y;
      if(visited.has(key))continue;
      visited.add(key);
      if(!canPassTerrain(b.map.terrainRows[p.y]?.[p.x],u) || barrierBlocks(b,u,p.x,p.y))continue;
      const occupant=b.units.find(other=>other.hp>0 && occupies(other,p.x,p.y));
      if(!occupant)return p;
      if(depth>0 && occupant.side!==u.side)continue;
      for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]])next.push({x:p.x+dx,y:p.y+dy});
    }
    front=next;
  }
  return null;
}
// Both bodies share the vitality that remained after the whole incoming action.
export function splitTwins(b) {
  if(b.stage.id!==72 || !b.tactical.phase || member(b,'e_ukon'))return false;
  const sakon=member(b,'e_0');
  if(!sakon?.hp)return false;
  const cell=landing(b,sakon,sakon,2);
  if(!cell)return false;
  const hp=Math.floor(sakon.hp*.4),maxHp=Math.floor(sakon.maxHp*.4);
  const ukon={...structuredClone(sakon),...cell,id:'e_ukon',name:'右近',shortName:'右近',hp,maxHp,
    skills:[...b.stage.tactical.roles.e_ukon.skills],gear:[],ended:true,moved:true,
    stats:{...sakon.stats,hp:maxHp},isTarget:false};
  sakon.hp-=hp;sakon.maxHp-=maxHp;sakon.stats={...sakon.stats,hp:sakon.maxHp};
  b.units.push(faceDeploymentOpponent(ukon,b.units));
  (b.tactical.units[ukon.id]??={}).actedRound=b.round;
  return true;
}
export function pursuitDogFallen(b) {
  if(b.stage.id!==72)return false;
  const dog=member(b,'p_8')?.mergedDog??member(b,'p_87');
  return !(dog?.hp>0);
}
export function pursuitObjective(b) {
  const boss=member(b,'e_0');
  if(!boss)return false;
  switch(b.stage.id) {
    case 69:return !boss.hp || b.tactical.breached && b.units.filter(u=>u.side==='player' && !u.isClone && u.hp>0 && u.y<=6).length>=2;
    case 70:return boss.hp===0;
    case 72:return !boss.hp && !member(b,'e_ukon')?.hp;
    case 73:return !boss.hp || Boolean(b.tactical.windOpening && boss.bound?.skill==='shadow_possession'
      && b.tactical.fluteBoundRound>=b.tactical.windOpening && b.round>b.tactical.fluteBoundRound);
    default:return false;
  }
}
export function pursuitHint(b) {
  const s=b.tactical;
  if(b.stage.id===69){
    if(s.breached)return '土壁已破。北侧林缘（纵坐标≤6）已有 '+b.units.filter(u=>u.side==='player' && !u.isClone && u.hp>0 && u.y<=6).length+'/2 名队员，或击倒施术者。';
    return s.wallRevealed?'东北侧土脉修复最慢（6,12）。丁次贴近后可用肉弹破壁。':'敲击壁面后可看到修复量；宁次发动白眼，也能看见薄弱的土脉。';
  }
  if(b.stage.id===70)return ['菠菜丸 → 咖喱丸 → 辣椒丸。最后一丸需要两成体力。','已服菠菜丸。咖喱丸可开放超倍化。','已服咖喱丸。留足体力进入蝶化，再出蝶弹。','蝶化中。蝶弹爆击需三点查克拉、二十点体力。'][member(b,'p_6')?.pillStage??0];
  if(b.stage.id===72)return (member(b,'e_ukon')?'双体已经分离。':'左近≤65%体力将与右近分离。')+
    (s.sandArrived?'黑蚁收牢后，乌鸦可对同一人发动机机一发。':'保护赤丸；第五回合或牙半血时勘九郎到场。');
  if(b.stage.id===73)return s.windOpening?'风刃已经清开防线。击倒多由也，或将她困到下一轮。':
    '尚有 '+b.units.filter(u=>u.actorId===86 && u.hp>0).length+' 只怒鬼。'+(s.sandArrived?'手鞠可以斩斩舞开路。':'以拟影术牵制；第五回合或鹿丸半血时手鞠到场。');
  return '';
}
export function pursuitHit(b,source,target,action,damage) {
  if(b.stage.id!==73)return;
  const skill=action.skillId??action.id;
  if(source.id==='p_16' && skill==='beheading_dance' && damage>0 && (target.id==='e_0' || !target.hp)){
    b.tactical.windOpening??=b.round;
  }
  if(source.id==='p_5' && target.id==='e_0' && skill==='shadow_possession' && target.bound && b.tactical.windOpening){
    b.tactical.fluteBoundRound=b.round;
  }
}
export async function pursuitTechnique(b,u,targets,io) {
  if(b.stage.id===69 && !b.tactical.breached){
    drainDome(b);
    if(io.scene)await io.scene(u,{...io.skill(u,'earth_dome'),skillId:'earth_dome',skillName:'土牢堂无 · 吸收'},
      {target:targets.find(t=>t.id==='p_5'),jutsu:true,effect:'barrier'});
    return true;
  }
  if(b.stage.id===73 && u.actorId===86 && member(b,'e_0')?.bound)return true;
  const skillId={70:'rising_palm',73:'dream_flute'}[b.stage.id];
  if(u.id==='e_0' && b.tactical.phase && skillId && !b.tactical.curseAttack && io?.skill){
    const skill=io.skill(u,skillId);
    if(!skill || !io.canUse(u,skill))return false;
    const moves=[u,...computeMoveRange(b,u)].sort((a,c)=>manhattan(a,u)-manhattan(c,u));
    for(const cell of moves){
      const cells=tacticalAttackCells(b,{...u,x:cell.x,y:cell.y},skill);
      const target=targets.find(t=>t.hp>0 && !t.bound && cells.some(p=>p.x===t.x && p.y===t.y));
      if(!target)continue;
      if(manhattan(u,cell)){await io.move(u,cell.x,cell.y);u.moved=true;}
      if(b.destroyed || b.ending || !u.hp)return true;
      if(!tacticalAttackCells(b,u,skill).some(p=>p.x===target.x && p.y===target.y))return true;
      u.facing=facingToward(u,target);
      b.tactical.curseAttack={skillId,round:b.round};
      await io.attack(u,target,{...skill,skillId,skillName:skill.name});
      return true;
    }
  }
  return false;
}
export async function pursuitPhase(b,phase,{deploy,story}) {
  const spec=b.stage.tactical;
  if(phase!=='player' || !spec.reinforcements || pursuitObjective(b) || pursuitDogFallen(b))return;
  const leader=member(b,b.stage.id===72?'p_8':'p_5');
  if(!leader?.hp || b.round<5 && leader.hp>leader.maxHp*.5)return;
  for(const preset of spec.reinforcements){
    const id=preset.id??'p_'+preset.actorId;
    if(member(b,id))continue;
    const u=deploy(preset),cell=landing(b,u,preset,2);
    if(!cell || preset.owner && !member(b,preset.owner)?.hp)continue;
    Object.assign(u,cell,{id,ended:true,moved:true});
    if(preset.name)u.name=u.shortName=preset.name;
    if(preset.owner)Object.assign(u,{ownerId:preset.owner,isClone:true,cloneKind:'beast'});
    b.units.push(faceDeploymentOpponent(u,b.units));
    if(preset===spec.reinforcements[0] && !b.tactical.sandArrived){
      b.tactical.sandArrived=true;
      await story(spec.events.sand,'sand-arrival');
    }
  }
}
