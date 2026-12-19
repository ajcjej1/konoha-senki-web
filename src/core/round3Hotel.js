import { faceDeploymentOpponent, manhattan } from './combatRules.js';

export const hotelPillars = [{x:4,y:7},{x:6,y:7},{x:4,y:8},{x:6,y:8}];
const find = (battle,id) => battle.units.find(u=>u.id===id);
export const cloneBeside = (battle,unit) => battle.units.some(u=>u.ownerId===unit.id &&
  u.hp>0 && u.cloneKind==='shadow' && manhattan(u,unit)===1);
const trainingStages = ['观察水纹','打乱旋转','影分身托球维持'];

export function prepareHotelBattle(battle,legacy) {
  switch(battle.stage.id) {
    case 63:
      if (battle.map.route) break; // The campaign map owns both breakable pillars.
      battle.map={...battle.map,terrainRows:battle.map.terrainRows.map(row=>[...row])};
      for (const {x,y} of hotelPillars) battle.map.terrainRows[y][x]=15;
      break;
    case 64:
      if(legacy) {
        battle.units=battle.units.filter(u=>u.side!=='enemy');
        battle.tactical.practice=Math.min(4,Math.max(0,legacy.index??0));
      }
      break;
    case 66:
      for (const [id,owner] of [['p_81','p_73'],['p_80','p_78'],['e_2','e_1']]) {
        const beast=find(battle,id);
        if(beast) beast.ownerId=owner;
      }
      if(find(battle,'e_2')) find(battle,'e_2').size=2;
      break;
  }
}

export function hotelObjective(battle) {
  const boss=find(battle,'e_0');
  switch(battle.stage.id) {
    case 63:return battle.tactical.toadMouth || battle.units.some(u=>u.side==='enemy' && u.hp<=u.maxHp*.35);
    case 64:return battle.tactical.practice>=6;
    case 65:return boss?.hp===0 || battle.tactical.rasenganBreak===true;
    case 66:return find(battle,'e_2')?.hp===0 || boss?.hp<=boss?.maxHp*.35;
    default:return false;
  }
}

export async function bindHotelCorridor(battle,phase,io) {
  if(phase!=='player' || battle.round<8 || battle.tactical.toadMouth)return;
  const mentor=io.deploy(battle.stage.tactical.mentor);
  const landings=[];
  for(let y=10;y<=13;y++) for(let x=1;x<battle.map.width-1;x++){
    const cell={x,y};
    if(io.openGround(mentor,cell))landings.push(cell);
  }
  landings.sort((a,b)=>manhattan(a,mentor)-manhattan(b,mentor) || a.y-b.y || a.x-b.x);
  if(!landings.length)return;
  battle.units.push(faceDeploymentOpponent(Object.assign(mentor,landings[0],{ended:true}),battle.units));
  mentor.chakra-=3;
  for(const enemy of battle.units.filter(u=>u.side==='enemy' && u.hp>0))
    enemy.bound={skill:'toad_mouth',turns:2,ownerId:mentor.id};
  battle.tactical.toadMouth=true;
  await io.story([{speaker:'自来也',text:'蛤蟆口束缚术！鸣人、佐助，离开墙边。'},
    {speaker:'鬼鲛',text:'连走廊都变成了肉壁……鼬，得开一条路！'}],'hotel-toad-mouth');
}

export function recordRasengan(battle,attacker,target,skill,damage) {
  if(attacker.id==='p_1' && target.id==='e_0' && (skill.skillId??skill.id)==='naruto_rasengan' &&
      damage>0 && target.hp<=target.maxHp*.60) battle.tactical.rasenganBreak=true;
}

export function waterBallAction(battle,unit) {
  if(battle.stage.id!==64 || unit.id!=='p_1') return null;
  const count=battle.tactical.practice??0;
  const name=trainingStages[Math.floor(count/2)];
  if(!name) return null;
  const nearWater = [[0,0],[0,1],[0,-1],[1,0],[-1,0]]
    .some(([dx,dy])=>battle.map.terrainRows[unit.y+dy]?.[unit.x+dx]===1);
  const last=battle.tactical.ballPosition;
  let reason='';
  if(count<2 && !nearWater) reason='靠近任一浅水岸边';
  else if(count>=2 && count<4 && last && manhattan(last,unit)<1) reason='移动换一个角度拨水';
  else if(count>=4 && !cloneBeside(battle,unit)) reason='召出影分身，与本体相邻';
  else if(count===5 && last && manhattan(last,unit)<1) reason='让分身跟上，换手后移步';
  return {name,reason,count};
}

export function practiceWaterBall(battle,unit) {
  const action=waterBallAction(battle,unit);
  if(!action || action.reason || unit.ended || battle.tactical.practiceRound===battle.round) return false;
  battle.tactical.practiceRound=battle.round;
  battle.tactical.practice=action.count+1;
  battle.tactical.ballPosition={x:unit.x,y:unit.y};
  return true;
}

export function waterBallHint(battle) {
  const action=waterBallAction(battle,find(battle,'p_1'));
  return action && `水球修行 · ${action.name}（${action.count%2}/2）　${action.reason || '选择鸣人的修行指令'}`;
}

export function hotelLimit(battle,unit,skill) {
  const id=skill.id??skill.skillId;
  if(battle.stage.id===64 && !['shadow_clone','water_walk','tree_walk','long_jump'].includes(id)) return '水球修行中';
  if(battle.stage.id===65 && id==='naruto_rasengan' && (unit.id!=='p_1' || !cloneBeside(battle,unit)))
    return '须让自己的影分身在邻格塑形';
  if(battle.stage.id===66 && skill.beast && [80,81,82].includes(skill.beast)) return '本场通灵兽已出阵';
  return '';
}
