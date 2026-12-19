import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMPAIGN_SEQUENCE, STAGES } from '../src/data/stages.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { faceDeploymentOpponent } from '../src/core/combatRules.js';
import { leeRelay } from '../src/core/round3Finale.js';
import { bindHotelCorridor } from '../src/core/round3Hotel.js';
import { pursuitPhase } from '../src/core/round3Pursuit.js';

function assertFacing(unit,units,label) {
  const enemies=units.filter(u=>u.hp>0 && (u.side==='enemy')!==(unit.side==='enemy'));
  const distance=u=>Math.abs(unit.x-u.x)+Math.abs(unit.y-u.y);
  const nearest=Math.min(...enemies.filter(u=>distance(u)>0).map(distance));
  if(!Number.isFinite(nearest))return;
  const [fx,fy]=[[0,-1],[1,0],[0,1],[-1,0]][unit.facing];
  assert(enemies.some(u=>distance(u)===nearest &&
    fx*(u.x-unit.x)+fy*(u.y-unit.y)===Math.max(Math.abs(u.x-unit.x),Math.abs(u.y-unit.y))),
  label+' '+unit.id+' 没有面向最近对手');
}
export function checkCampaignFacing(audit=[]){
  const chapters=[40,41,...CAMPAIGN_SEQUENCE];
  assert.equal(new Set(chapters).size,68);
  let count=0;
  for(const id of chapters) {
    const stage=STAGES[id];
    const party=(stage.soloActorId?[stage.soloActorId]:[1,2,3].slice(0,stage.playerSpawns?.length||1))
      .map(actorId=>({actorId,level:35,inSquad:true,learnedSkills:['combo']}));
    const units=createBattleUnits(stage,{party});
    for(const unit of units){assertFacing(unit,units,'ID '+id);count++;}
    const entries=(stage.enemies??[]).map(u=>({...u,side:'enemy',hp:1}));
    const allies=[...(stage.playerUnits??stage.playerSpawns??[]),...(stage.guests??[])].map(u=>({...u,side:'player',hp:1}));
    const presets=[...allies,...entries];
    for(const u of presets) assertFacing(u,presets,'配置 ID '+id);
    for(const u of [...(stage.playerSpawns??[]),stage.tactical?.reinforcement,stage.tactical?.mentor,
      ...(stage.tactical?.reinforcements??[]),...(stage.exam?.steps??[]).map(s=>s.relay)].filter(Boolean)){
      assertFacing({...u,side:'player'},presets,'增援/出生点 ID '+id);
    }
    audit.push({id,title:stage.title,units:units.map(({id,side,actorId,x,y,facing})=>({id,side,actorId,x,y,facing}))});
    if(id===162)assert.deepEqual(units.map(u=>u.facing),[1,1,1,3,3]);
    if(id===58)assert.deepEqual(units.filter(u=>u.side==='enemy').map(u=>u.facing),[2,2,3]);
  }
  return chapters.length+'关、'+count+'个初始单位';
}
test('全68关：配置和实际部署的主角、访客、敌人均面向邻近的对手',()=>checkCampaignFacing());
test('援军从实际落地点面对存活对手，不改变已在场者的朝向',async()=>{
  for(const [id,fn,expected] of [[63,bindHotelCorridor,78],[74,leeRelay,12],[72,pursuitPhase,15],[73,pursuitPhase,16]]){
    const stage=STAGES[id],map={width:15,height:20,terrainRows:Array.from({length:20},()=>Array(15).fill(0))};
    const battle={stage,map,units:createBattleUnits(stage,{party:[]}),tactical:{},fieldEffects:[],round:8};
    const oldFacing=battle.units.map(u=>u.facing);
    const spec=stage.tactical.mentor??stage.tactical.reinforcement??stage.tactical.reinforcements[0];
    for(const u of battle.units.filter(u=>u.side==='enemy')){u.x=spec.x+4;u.y=spec.y;}
    const io={openGround:(_u,p)=>p.x===spec.x&&p.y===spec.y,
      deploy:p=>createBattleUnits({...stage,enemies:[],playerUnits:[p],guests:[]},{party:[]})[0],story:async()=>{}};
    await fn(battle,'player',io);
    const reinforcement=battle.units.find(u=>u.actorId===expected);
    assert(reinforcement,'ID '+id+' 援军实际入场');
    assertFacing(reinforcement,battle.units,'援军 '+id);
    assert.deepEqual(battle.units.slice(0,oldFacing.length).map(u=>u.facing),oldFacing);
  }
  const fighter={side:'player',x:6,y:5,hp:1,facing:0};
  faceDeploymentOpponent(fighter,[{side:'enemy',hp:0,x:6,y:4},{side:'guest',hp:1,x:6,y:6},{side:'enemy',hp:1,x:1,y:5}]);
  assert.equal(fighter.facing,3);
});
