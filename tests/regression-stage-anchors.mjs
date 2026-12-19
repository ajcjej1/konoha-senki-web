import assert from 'node:assert/strict';
import test from 'node:test';
import { stagePlacement,paintStageCombatants,paintGroundShadow } from '../src/screens/stageSprite.js';
import { battleSkillPose,createBattleMotion,motionPoses } from '../src/screens/battleMotion.js';

const anchors={foot:{x:19,y:45},face:{x:27,y:18},head:{x:25,y:15},hand:{x:39,y:30},torso:{x:24,y:31}};
test('同一落脚点的两种朝向使手和脸同时镜像',()=>{
  const frame={anchors,scale:1,naturalLeft:false},pose={x:75,y:114};
  const right=stagePlacement(frame,pose),left=stagePlacement(frame,pose,1.2,true);
  for(const key of ['foot','hand','head','face','torso']) {
    assert.equal(right.anchors[key].x+left.anchors[key].x,2*pose.x);
    assert.equal(right.anchors[key].y,left.anchors[key].y);
  }
  assert.deepEqual(left.anchors.foot,pose);
  assert.deepEqual(stagePlacement({...frame,naturalLeft:true},pose).anchors,left.anchors);
  assert.deepEqual(stagePlacement(frame,{...pose,angle:.7,lean:-.3}).anchors.foot,pose);
});

test('普通与朱红螺旋丸突进，妖狐腕从施术者原位伸出',()=>{
  const cases=[['naruto_rasengan','heavy',true],['vermilion_rasengan','crisis',true],['fox_arm','heavy',false]];
  for(const [skillId,effect,rush] of cases){
    const motion=createBattleMotion({skillId,effect,target:{},hit:true,hits:1,damage:37,supportDamage:0});
    assert.equal(motion.contacts.length,1);
    assert.equal(motion.contacts[0].amount,37);
    const start=motionPoses(motion,0,null,300,400),contact=motionPoses(motion,motion.contacts[0].at,null,300,400);
    assert.equal(contact.caster.x>start.caster.x+50,rush,skillId);
  }
});

test('瞳术带支援和遭替身时仍从原位施放，来招千鸟保留贴身突刺',()=>{
  for(const variant of [{effect:'projectile',support:{}},{effect:'evade',incomingEffect:'projectile'}]){
    const m=createBattleMotion({skillId:'amaterasu',...battleSkillPose('amaterasu',70),hit:true,hits:1,damage:25,supportDamage:5,target:{},...variant});
    assert.equal(m.shots.length,0);
    assert.equal(motionPoses(m,.43,null,120,200).caster.x,58);
    assert.equal(m.contacts.at(-1).style,variant.support?'assist':'evade');
  }
  const m=createBattleMotion({skillId:'dark_chidori',...battleSkillPose('dark_chidori',2),effect:'evade',incomingEffect:'lightning',hit:true,target:{},hits:1,damage:0,supportDamage:0});
  assert(motionPoses(m,.35,null,120,200).caster.x>130);
  assert.equal(m.contacts[0].style,'evade');
});

test('同一舞台先画地影再画角色，近战主动人最后绘制，跳起时地影留原地并收小',()=>{
  const images=[],rows=[];
  const ctx={save(){},restore(){},beginPath(){},rect(x,y,w){rows.push([x,y,w]);},fill(){},transform(){},drawImage(im){images.push(im);},globalAlpha:1};
  const fighter=key=>({key,placement:stagePlacement({image:key,sx:0,w:64,h:64,scale:1,anchors,bounds:{w:30,h:45}},{x:80,y:114})});
  const order=paintStageCombatants(ctx,{caster:fighter('caster'),target:fighter('target'),extras:[fighter('assist')],front:'caster'});
  assert.deepEqual(images,order);assert.equal(images.at(-1),'caster');assert(rows.length>10);
  rows.length=0;paintGroundShadow(ctx,80,114,114,14);
  const width=Math.max(...rows.map(r=>r[2]));rows.length=0;
  paintGroundShadow(ctx,80,80,114,14);
  assert(Math.max(...rows.map(r=>r[2]))<width);
  assert(rows.every(([,y])=>y>=111&&y<=117));
});
