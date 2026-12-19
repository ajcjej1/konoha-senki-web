// Runs in the browser against the regular board, skills menu, target confirmation and suspend slot.
import {SKILLS} from '../src/data/skills.js';
import {TOOLS} from '../src/data/tools.js';
import {manhattan,facingToward} from '../src/core/combatRules.js';
import {tacticalAttackCells} from '../src/core/tacticalAI.js';
import {prepareField,routeSnapshot} from '../src/core/fieldRoutes.js';

const same=(a,b)=>a.x===b.x&&a.y===b.y;
const alive=u=>u.hp>0;
const $=selector=>document.querySelector(selector);

function chooseAction(stage,map,b,hero,boss,squares,profile) {
  const left=stage.id===71 ? profile==='left' : profile!=='right';
  if(b.round===1 && (['left','right'].includes(profile) || stage.id===71)) {
    const flank=squares.filter(p=>left?(stage.id===71?p.x<=hero.x:p.x<hero.x):p.x>hero.x);
    if(flank.length) squares=flank;
  }
  const charged=Object.values(b.tactical.charges??{}).flatMap(c=>c.cells??[]);
  // A live battlefield can contain raised rocks, broken cover and craters.
  // Aim against the same terrain as the player's menu, not the base art.
  if(b.route)map=prepareField(stage,map,routeSnapshot(b),b.units);
  const board={stage,map,units:b.units,fieldEffects:[],tactical:b.tactical,round:b.round};
  const choices=[];
  for(const p of squares) {
    const pos={...hero,...p};
    const inSights=charged.some(c=>same(c,p));
    // An arrow leaves a thread. Neji can exchange one hit for a counter when the archer is out of reach.
    const acceptArrow=stage.id===71 && hero.hp>hero.maxHp*.33 && hero.chakra>=2;
    const danger=inSights && !acceptArrow;
    const distance=manhattan(p,boss);
    const flank=left?-p.x:p.x;
    const placement=-distance*8-danger*100+flank*.9+(acceptArrow && inSights ? 45 : 0);
    choices.push({p,skill:null,target:null,score:placement});
    if(hero.awakeningReady && !hero.battleForm && hero.skills.includes('valley_one_tail_awaken')) {
      choices.push({p,skill:'valley_one_tail_awaken',score:235+placement});
    }
    for(const [index,id] of hero.gear.entries()) {
      const item=TOOLS[id];
      if(hero.bound || item.category!=='projectile' || item.delay!=null) continue;
      if(tacticalAttackCells(board,pos,item).some(t=>same(t,boss))) {
        choices.push({p,tool:index,target:boss,score:102+item.power*.5-danger*110+flank*.9-distance*1.5});
      }
    }
    for(const id of hero.skills) {
      const sk={...SKILLS[id],...stage.tactical.skillMods?.[id]};
      const effect=stage.tactical.effects?.[id],connected=b.tactical.web?.target===hero.id;
      if (!sk.power || sk.power<=0 || sk.category==='heal' || sk.chakraCost>hero.chakra) continue;
      if(hero.bound && !sk.canUseWhileBound && !(connected&&(effect?.cutWeb||effect?.requiresWeb))) continue;
      if(effect?.requiresWeb && !connected) continue;
      const targets=effect?.requiresWeb ? b.units.filter(u=>u.id===b.tactical.web.caster && u.hp>0) : tacticalAttackCells(board,pos,sk);
      if (!targets.some(t=>same(t,boss))) continue;
      let score=105+(sk.power*(sk.hits??1))*.7+(id==='vermilion_rasengan'?8:0)-danger*110+flank*.9-distance*1.5;
      if(stage.tactical.roles[boss.id]?.stationaryFrontPower!=null && facingToward(boss,p)!==boss.facing) score+=24;
      if(id==='parasitic_insects') score+=6;
      if(stage.id===59 && left) {
        if(id==='insect_plug' && !boss.insectSeal) score+=28;
        if(id==='insect_sphere' && boss.insectSeal) score+=32;
      }
      if(stage.id===77) {
        // Open with both familiar melee attacks. Once transformed, pull Sasuke off his firing square.
        const opener=profile==='right'?['combo','naruto_rasengan']:['naruto_rasengan','combo'];
        if(!hero.battleForm && id===opener[(b.tactical.hits??0)%2]) score+=80;
        if(hero.battleForm && (id==='fox_arm' || id==='vermilion_rasengan')) score+=50;
        if(id==='fox_arm' && b.tactical.charges?.[boss.id]) score+=35;
      }
      choices.push({p,skill:id,target:boss,score});
    }
  }
  return choices.sort((a,b)=>b.score-a.score)[0];
}

export async function playTacticalTurns({stage,map,profile,checkpoints,board,cell,click,trace,captureStory}) {
  const wait=async (predicate,label)=>{
    const deadline=performance.now()+45000;
    while(!predicate()) {
      if(performance.now()>deadline) throw Error(stage.id+' '+label+' '+document.body.innerText.slice(-460));
      await new Promise(resolve=>setTimeout(resolve,15));
    }
  };
  const history=[],scenes=[],toolsUsed=[],attacks=[],awakenings=[],phases=new Set();
  const observeForms=current=>{
    if(!stage.tactical.awakenings || !current) return;
    for(const unit of current.units) {
      if(unit.battleForm && !unit.isClone && !awakenings.some(event=>event.id===unit.id))
        awakenings.push({round:current.round,id:unit.id,form:unit.battleForm,hp:unit.hp,chakra:unit.chakra});
    }
  };
  const clashColors=new Set(),dialogue=new Set();
  const proto=CanvasRenderingContext2D.prototype,stroke=proto.stroke,fillText=proto.fillText;
  let criticals=0;
  proto.fillText=function(text,...args) {
    if(text==='会心一击！' && this.canvas.closest('.skill-stage')) criticals++;
    return fillText.call(this,text,...args);
  };
  if(stage.tactical.finale?.clash) proto.stroke=function(...args) {
    if(this.canvas.id==='game-canvas' && ['#ff6a38','#443261','#fff3cf'].includes(this.strokeStyle)) clashColors.add(this.strokeStyle);
    return stroke.apply(this,args);
  };
  let saved=false;
  const observer=new MutationObserver(()=>{
    const scene=$('.skill-stage[data-skill]');
    if (scene && scene!==scenes.at(-1)?.node) scenes.push({node:scene,id:scene.dataset.skill});
    const text=$('.round-story #story-text')?.textContent;
    if(text) dialogue.add(text);
  });
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-skill']});
  const result=()=>$('#res-victory')||$('#res-defeat');
  try {
    for(let i=0;i<36;i++){
      await wait(()=>{captureStory();return result()||board()?.phase==='player'&&board().mode==='browse'&&!$('#battle-announcement');},'等待战术回合');
      if(result()) break;
      const b=board(),hero=b.units.find(u=>u.side==='player'&&!u.isClone&&alive(u));
      const boss=b.units.find(u=>u.side==='enemy'&&u.isTarget)??b.units.find(u=>u.id==='e_0')??b.units.find(u=>u.side==='enemy');
      if(stage.tactical.finale?.clash && boss.hp<boss.maxHp*.4) window.tacticalClashPreview=true;
      if(!b.tactical || b.exam?.positions?.length) throw Error('战术关出现旧金格 '+stage.id);
      phases.add(b.tactical.phase);
      history.push({round:b.round,phase:b.tactical.phase,hp:hero.hp,maxHp:hero.maxHp,level:hero.level,chakra:hero.chakra,enemyHp:boss.hp,enemyMaxHp:boss.maxHp,hero:[hero.x,hero.y],enemy:[boss.x,boss.y],
        foes:b.units.filter(u=>u.side==='enemy').map(u=>[u.id,u.x,u.y,u.facing]),charges:Object.values(b.tactical.charges??{}).map(c=>c.skillId)});
      const checkpointReady=profile==='legacy' ? b.round>=2 :
        (stage.tactical.phases?.length ? b.tactical.phase>=1 : b.round>=2);
      if((checkpoints || profile==='legacy') && checkpointReady && !saved) {
        click('#btn-tactics');click('#tactics-suspend');
        const legacy=profile==='legacy';
        if(legacy) {
          const {readBattleSuspend,writeBattleSuspend}=await import('/src/core/storage.js');
          const slot=readBattleSuspend();
          if(slot?.stageId!==stage.id) throw Error('没有当前战术关的实战中断档 '+stage.id);
          const old=slot.battle;
          delete old.tactical;
          old.exam={index:2,hits:1,evades:2,marks:[],warning:{name:'旧版预告',cells:[{x:2,y:6}]}};
          // The old duel had only one initial enemy and used normal level-scaled boss HP.
          old.units=old.units.filter(u=>u.id!=='e_1');
          const former=old.units.find(u=>u.id===boss.id);
          former.hp=Math.max(1,Math.round(560*former.hp/former.maxHp));
          former.maxHp=560;former.fixed=true;former.aiType='examOpponent';
          writeBattleSuspend(stage.id,slot.state,old);
        }
        click('#title-cover');click('#title-resume-battle');
        await wait(()=>board()?.phase==='player'&&board().mode==='browse','战术中断恢复');
        const restored=board();
        if(legacy) {
          const player=restored.units.find(u=>u.id===hero.id),foe=restored.units.find(u=>u.id===boss.id);
          if(restored.tactical.version!==1 || restored.exam.positions.length || restored.round!==b.round ||
            foe.fixed || foe.aiType!=='tactical' || Math.abs(boss.hp-foe.hp)>1 || player.hp!==hero.hp ||
            player.chakra!==hero.chakra || JSON.stringify(player.gear)!==JSON.stringify(hero.gear) ||
            stage.id===59 && !restored.units.some(u=>u.id==='e_1')) throw Error('旧中断档迁移错误 '+JSON.stringify(restored));
        } else if(JSON.stringify(b.tactical)!==JSON.stringify(restored.tactical)||JSON.stringify(b.units)!==JSON.stringify(restored.units)) throw Error('战术中断恢复不同 '+JSON.stringify([b.tactical,restored.tactical,b.units,restored.units]));
        saved=true;
        if(legacy) continue;
      }
      cell(hero);
      if($('#act-exam')||$('[data-exam-skill]')) throw Error('战术关出现旧剧情指令 '+stage.id);
      let action={p:hero};
      if(profile==='hold') {
        action=chooseAction(stage,map,b,hero,boss,[hero],profile);
        if(!action.skill && action.tool==null) {
          const backup=b.units.filter(u=>u.side==='enemy' && u.id!==boss.id && alive(u))
            .map(foe=>chooseAction(stage,map,b,hero,foe,[hero],profile))
            .find(choice=>choice.skill || choice.tool!=null);
          if(backup) action=backup;
        }
      } else if(profile!=='stand') {
        let squares=[hero];
        if($('#act-move')&&!$('#act-move').disabled) {
          click('#act-move'); squares=board().cells;
          action=chooseAction(stage,map,b,hero,boss,squares,profile);
          if(same(action.p,hero)) $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
          else cell(action.p);
          await wait(()=>board().mode==='menu','选择战术落点');
        } else action=chooseAction(stage,map,b,hero,boss,squares,profile);
      }
      let strike;
      if(action.skill || action.tool!=null){
        if(action.tool!=null) toolsUsed.push({round:b.round,id:hero.gear[action.tool],before:hero.gear.length});
        click('#act-skills');
        click(action.tool!=null?'[data-use-tool="'+action.tool+'"]':'[data-use-skill="'+action.skill+'"]');
        if($('#chain-skip')) click('#chain-skip');
        if(action.target) {
          if(board().mode!=='target'||!board().cells.some(p=>same(p,action.target))) throw Error('选敌错误 '+stage.id+' '+action.skill);
          cell(action.target);
          const label=[...document.querySelectorAll('span')].find(s=>s.firstChild?.textContent.trim()==='损伤');
          const predicted=Number(label?.querySelector('b')?.textContent);
          if(!Number.isFinite(predicted)) throw Error('缺少战斗预测 '+stage.id+' '+action.skill);
          strike={round:b.round,skill:action.skill??hero.gear[action.tool],predicted,damage:0,
            before:action.target.hp,enemyForm:boss.battleForm??null,heroForm:hero.battleForm??null};
          attacks.push(strike);
          cell(action.target);
        }
      } else if(profile!=='stand'&&hero.chakra<2 && $('#act-chakra')&&!$('#act-chakra').disabled) {
        click('#act-chakra'); while(!$('#ch-inc').disabled) click('#ch-inc');click('#ch-ok');action.skill='凝聚';
      } else click('#act-end');
      trace.push([b.round,b.tactical.phase,action.p.x,action.p.y,hero.hp,action.skill??hero.gear[action.tool]??'待机']);
      await wait(()=>{
        const current=board();
        const target=strike && current?.units.find(u=>u.id===action.target.id);
        if(target) strike.damage=Math.max(strike.damage,strike.before-target.hp);
        observeForms(current);captureStory();
        return result()||$('#face-confirm')||current?.round!==b.round;
      },'战术行动 '+JSON.stringify(history.at(-1)));
      if(action.tool!=null) {
        const current=board()?.units.find(u=>u.id===hero.id);
        if(current && current.gear.length!==hero.gear.length-1) throw Error('投射忍具未消耗 '+stage.id);
      }
      if(result()) break;
      if(board().round!==b.round) continue; // Bound fighters can end immediately without a facing selector.
      const direction=facingToward(action.p,boss);
      const face=$('[data-face="'+direction+'"]');
      if(face) face.click();else click('#face-confirm');
      await wait(()=>{
        const current=board();
        observeForms(current);captureStory();
        return result()||current?.round!==b.round;
      },'战术敌方行动 '+JSON.stringify(trace.at(-1)));
    }
    if(!result()) throw Error('战术交战超时 '+JSON.stringify({trace,history}));
    if(criticals) throw Error('出现非预期会心 '+stage.id);
    return {history,phases:[...phases],scenes:scenes.map(s=>s.id),toolsUsed,attacks,awakenings,dialogue:[...dialogue],clashColors:[...clashColors],saved};
  } finally {
    observer.disconnect();
    proto.stroke=stroke;proto.fillText=fillText;
    delete window.tacticalClashPreview;
  }
}
