import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// Play through the same briefing, map clicks, command buttons, results and hub as the player.
// Only presentation speed is accelerated in the browser test. Battle state is observed read-only.
export async function playExamCampaign(page, url, {start = 48, end = 62, profile = 'expert', random = .999999, checkpoints = false, legacySlot = null} = {}) {
  for(const name of ['exam-route-search.mjs','month-training-play.mjs','tactical-play.mjs','batch-a-play.mjs','round3-hotel-play.mjs','pursuit-play.mjs','round3-finale-play.mjs']) {
    await page.route('**/tests/'+name,route=>route.fulfill({
      contentType:'text/javascript',path:fileURLToPath(new URL('./'+name,import.meta.url)),
    }));
  }
  let acceleratedMain = false;
  await page.route(url => url.pathname.endsWith('/src/main.js'), async route => {
    // A reused loopback connection may reset when the previous battle page
    // closes. Retry that GET only. HTTP responses and game assertions stand.
    const response = await route.fetch({maxRetries:2});
    const source = await response.text();
    const body = source.replaceAll('getSpeed: () => gameSpeed', 'getSpeed: () => window.tacticalClashPreview ? 4 : 300');
    acceleratedMain = body !== source;
    await route.fulfill({response, body});
  });
  if (legacySlot) {
    await page.goto(url + '/?debug=1');
    await page.evaluate(slot => localStorage.setItem('konoha_senki_web_saves_v1', JSON.stringify([slot])), legacySlot);
    await page.reload();
    await page.locator('#title-cover').click();
    await page.locator('#title-load').click();
    await page.locator('[data-slot="0"]').click();
    if(legacySlot.sceneType!=='briefing')
      await page.locator(start >= 63 ? '[data-action="exam-story"]' : '[data-node="stage_' + start + '"]').click();
  } else await page.goto(url + '/?trial=' + start + '&debug=1');
  await page.waitForFunction(() => window.konohaDebug && document.querySelector('#briefing-root'));
  assert(acceleratedMain, '战役测试未加载加速后的主脚本');
  const results = [];
  for (let id = start; id <= end; id++) {
    await page.evaluate(n=>{Math.random=()=>n;},id===49 || id===54 && random===.999999 ? .35 : random);
    const outcome = await page.evaluate(async ({id, profile, checkpoints}) => {
      const $ = selector => document.querySelector(selector);
      const state = () => window.konohaDebug.inspect();
      const b = () => state().battle;
      const dist = (a,p) => Math.abs(a.x-p.x) + Math.abs(a.y-p.y);
      const click = s => {const e=$(s); if (!e || e.disabled) throw Error('无法执行 ' + s); e.click();};
      const wait = async (fn, label) => {
        const before = performance.now();
        while (!fn()) {
          if (performance.now()-before>12000) throw Error(id + ' ' + label + ' ' + document.body.innerText.slice(-550));
          await new Promise(r => setTimeout(r, 10));
        }
      };
      async function story() { await wait(() => $('#story-skip'), '剧情'); click('#story-skip'); }
      const cell = p => {
        const canvas = $('#game-canvas'), rect = canvas.getBoundingClientRect(), c = b().camera;
        canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,
          clientX:rect.left + ((p.x+.5)*c.tileWidth-c.x)*rect.width/c.width,
          clientY:rect.top + ((p.y+.5)*c.tileHeight-c.y)*rect.height/c.height}));
      };
      click('#briefing-root'); click('#bf-start'); await story();
      const {findExamRoute} = await import('/tests/exam-route-search.mjs');
      const {STAGES} = await import('/src/data/stages.js');
      const {preliminaryMap} = await import('/src/data/preliminaryDuel.js');
      const {finalsMap} = await import('/src/data/examCampaign.js');
      const stage=STAGES[id];
      const {continuationMaps}=await import('/src/data/retrievalCampaign.js');
      const maps=[...continuationMaps,preliminaryMap,finalsMap,...(await (await fetch('/data/original-maps-actors.json')).json()).maps];
      const map=maps.find(m=>m.mapId===stage.mapId);
      if(stage.tactical) Math.random=()=>.50; // Hit when accuracy > 50%, never crit (chance capped at 50%).
      let plan;
      const trace = [];
      const checkpointsTaken = [];
      const enemyTrail=[];
      let failureReason = '';
      let hpBeforePossession;
      let inoMissHp;
      let firstFinalPunchHp;
      let checkedShadow=false;
      let baitOrigin;
      const captureStory = () => {
        if ($('.round-story #story-skip')) {
          const dialog = $('.round-story #story-text');
          const before = dialog?.textContent ?? '';
          $('.round-story #story-box')?.click();
          failureReason = dialog?.textContent || before || failureReason;
          $('.round-story #story-skip')?.click();
        }
      };
      let play;
      if (stage.tactical) {
        if (id===54) play=(await import('/tests/month-training-play.mjs')).playMonthTraining;
        else if (id>=63 && id<=66) play=(await import('/tests/round3-hotel-play.mjs')).playHotelTurns;
        else if ([69,70,72,73].includes(id)) play=(await import('/tests/pursuit-play.mjs')).playPursuitTurns;
        else if ([67,68,74,75,76].includes(id)) play=(await import('/tests/round3-finale-play.mjs')).playFinaleTurns;
        else if (stage.tactical.batchA) play=(await import('/tests/batch-a-play.mjs')).playBatchTurns;
        else play=(await import('/tests/tactical-play.mjs')).playTacticalTurns;
      }
      const tacticalReport=stage.tactical && await play({
        stage,map,profile,checkpoints,board:b,cell,wait,click,trace,captureStory,
      });
      while (!stage.tactical) {
        await wait(() => $('#res-defeat') || $('#res-victory') || b()?.phase==='player' && b().mode==='browse' && !$('#battle-announcement'), '等待我方');
        if ($('#res-defeat') || $('#res-victory')) break;
        const board = b(), hero=board.units.find(u=>u.side==='player'&&!u.isClone);
        if ([49,50,51].includes(id) && profile==='expert') {
          const enemy=board.units.find(u=>u.side==='enemy' && !u.isClone);
          enemyTrail.push({round:board.round,x:enemy.x,y:enemy.y,controlled:Boolean(board.exam.shadowLink)});
          if(window.trainingCapture && board.round<=2)await window.trainingCapture('ID'+id+'-第'+board.round+'回合站位');
        }
        if (id===49 && profile==='legacy' && (board.round===2 || board.exam.index>=1)) {
          // Use a separate trial save to exercise both historical formats through the title's resume button.
          click('#btn-tactics'); click('#tactics-suspend');
          const {readBattleSuspend,writeBattleSuspend}=await import('/src/core/storage.js');
          const slot=readBattleSuspend();
          if(slot?.stageId!==id) throw Error('没有井野对决的实战中断档');
          const storedIno=slot.battle.units.find(u=>u.side==='enemy');
          if (board.round===2) {
            slot.battle.exam.duelVersion=1;
            storedIno.gear=['shuriken']; // Already spent the other projectile.
          } else {
            const old=slot.battle.exam;
            delete old.duelVersion;delete old.hair;delete old.trapRound;
            old.index=old.deadline?3:board.exam.index===3?5:2;
            old.marks=[{x:3,y:8,label:'发'},{x:4,y:8,label:'发'}];
            storedIno.fixed=true;storedIno.gear=[];
          }
          writeBattleSuspend(id,slot.state,slot.battle);
          click('#title-cover');click('#title-resume-battle');await wait(()=>b()?.phase==='player' && b().mode==='browse','井野旧档恢复');
          const restored=b(),enemy=restored.units.find(u=>u.side==='enemy');
          if(restored.round!==board.round || restored.exam.duelVersion!==2 || restored.exam.index!==board.exam.index ||
              restored.exam.deadline!==board.exam.deadline || enemy.fixed || enemy.gear.length!==(board.round===2?1:2) ||
              enemy.gear.some(id=>id!=='feather_dart') || board.exam.index===1 && !restored.exam.hair?.length ||
              board.exam.index===3 && !restored.exam.finalExchangeReady ||
              restored.units.some((u,i)=>u.hp!==board.units[i].hp || u.chakra!==board.units[i].chakra || dist(u,board.units[i])!==0))
            throw Error('井野旧档恢复未保留进度、站位、存量或生命值');
        }
        if (board.round > (id===49 && profile==='stand' ? 160 : 22)) throw Error('走位停滞 '+ JSON.stringify(trace));
        const curseStep = stage.exam.steps.findIndex(step => step.form === 'curse-seal-two');
        if (curseStep >= 0 && (board.exam.form === 'curse-seal-two') !== (board.exam.index > curseStep)) throw Error('咒印二阶触发时机错误');
        if(id===51 && board.round===2 && ['expert','right'].includes(profile)) {
          const kiba=board.units.find(u=>u.side==='enemy');
          const dog=board.exam.dog;
          if(kiba.fixed || dist(kiba,stage.enemies[0])===0 || !dog || dist(dog,{x:7,y:5})===0)
            throw Error('牙与赤丸未追击 '+JSON.stringify({kiba,dog}));
        }
        if (baitOrigin) {
          const bait=board.exam.marks.find(m=>m.label==='分身');
          if(!bait || dist(bait,baitOrigin)!==0 || hero.hp!==baitOrigin.hp) throw Error('分身诱敌位置或受击错误');
          baitOrigin=null;
        }
        if(id===66 && board.exam.form==='sannin') {
          const serpent=board.units.find(u=>u.actorId===82 && u.side==='enemy');
          const slug=board.units.find(u=>u.actorId===81 && u.side==='player');
          if(!serpent || !slug || serpent.ownerId===slug.ownerId || serpent.aiType!=='examSummon') throw Error('三忍通灵兽未独立出场');
          if(board.exam.warning.skill==='serpent_coil' && board.exam.warning.casterId!==serpent.id) throw Error('蛇尾预告应由万蛇释放');
        }
        if ((id===71 || id===73) && board.exam.index>=1) {
          const group=board.units.filter(u=>u.aiType==='examSummon');
          if(group.length!==(id===71?1:3) || group.some(u=>u.actorId!==(id===71?85:86))) throw Error('音忍通灵兽数量不符');
          if(board.exam.warning.casterActor && !group.some(u=>u.id===board.exam.warning.casterId)) throw Error('预告与通灵兽施术者不符');
        }
        const checkpointSteps = {48:[1,4],49:[1,2],50:[3],51:[2],54:[2],58:[1,4],62:[1,5,7],65:[2],66:[3],71:[2],74:[2],77:[2,5]};
        if (checkpoints && checkpointSteps[id]?.includes(board.exam.index) && !checkpointsTaken.includes(board.exam.index)) {
          click('#btn-tactics'); click('#tactics-suspend'); click('#title-cover'); click('#title-resume-battle');
          await wait(()=>b()?.phase === 'player' && b().mode==='browse','恢复');
          if (JSON.stringify(board.exam)!==JSON.stringify(b().exam) || JSON.stringify(board.units)!==JSON.stringify(b().units)) throw Error('恢复不一致');
          checkpointsTaken.push(board.exam.index);
        }
        if (profile === 'skip') {
          cell(hero);click('#exam-skip-training');trace.push([board.round,0,hero.x,hero.y,hero.hp,'跳过修行']);
          await wait(()=>$('#res-victory'),'训练跳过');break;
        }
        if (id !== 49 && !['stand','tree'].includes(profile) && (!plan || stage.exam.kibaDuel)) plan = findExamRoute(stage,map,state().state,board,{
          rightWing:profile==='right', mistakeRound:profile==='mistake'?2:0, delay:profile==='late'?7:profile==='boundary11'?3:0});
        let move = profile==='tree' ? {x:5,y:board.round===1 ? 11 : 10,action:hero.hp<hero.maxHp?'rest':'end'} :
          profile==='mind' && board.exam.deadline ? {x:hero.x,y:hero.y,action:hero.hp<hero.maxHp?'rest':'end'} :
          plan?.[stage.exam.kibaDuel?0:board.round-1] ?? {x:hero.x,y:hero.y,action:'end'};
        cell(hero);
        if (board.exam.shadowLink && !checkedShadow) {
          const kin=board.units.find(u=>u.side==='enemy');
          if(!$('#act-exam')?.disabled || board.exam.warning.cells.length) throw Error('离墙时仍能撞墙或琴还在预告攻击');
          const hint=$('.exam-hint')?.textContent ?? '';
          if(!hint.includes('琴已被影子控制') || hint.includes('红纹')) throw Error('琴被控制后仍提示千本预警');
          for(const dy of [-1,1]) {
            click('#act-move');
            const near={x:hero.x,y:hero.y+dy};
            if(!b().cells.some(p=>dist(near,p)===0)) throw Error('缺少同步试步');
            cell(near);await wait(()=>b()?.mode==='menu','同步试步');
            const mirrored=b().units.find(u=>u.id===kin.id);
            if(mirrored.x!==kin.x || mirrored.y!==kin.y-dy) throw Error('琴未同步前进或后退');
            $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
            if(!b().units.some(u=>u.id===kin.id && dist(u,kin)===0)) throw Error('撤回移动后琴没有复位');
          }
          checkedShadow=true;
        }
        if (id === 49 && profile !== 'stand') {
          const ino = board.units.find(u=>u.side==='enemy');
          if (ino.fixed) throw Error('井野未解除固定');
          if (!board.exam.deadline && $('#act-exam')) throw Error('井野关不应另设近身攻击或迎拳按钮');
          if (inoMissHp != null && ino.hp !== inoMissHp) throw Error('未命中的终段组合拳造成了伤害');
          if (firstFinalPunchHp != null && ino.hp >= firstFinalPunchHp) throw Error('满血井野未受到首拳伤害');
          if (board.round===2) {
            if(profile==='dodge') {
              if(ino.gear.length!==2 || ino.x===5 || hero.hp!==hero.maxHp) throw Error('离开射程后仍被远程攻击，或井野未移动追人');
            } else if(ino.gear.length!==1 || ino.gear[0]!=='feather_dart' || ino.y===5 || hero.maxHp-hero.hp<12) {
              throw Error('首回合羽翅飞镖伤害、移动或消耗异常');
            }
          }
          if (board.exam.deadline) {
            if (profile==='right' || hero.hp!==hpBeforePossession) throw Error('心转身触发或伤害判定错误');
            move={...hero,action:profile==='mind'?'end':'technique'};
          } else if (profile==='dodge' && board.round===1) {
            move={x:2,y:10,action:'end'};
            click('#act-move');cell(move);await wait(()=>b()?.mode==='menu','脱离井野射程');
          } else if (board.round>1) {
            const hair=board.exam.hair ?? [];
            const trap=p=>hair.some(q=>dist(p,q)===0);
            let best=hero;
            if (dist(hero,ino)>1 || hair.length && trap(hero)!==(profile!=='right')) {
              click('#act-move');
              let squares=b().cells.filter(p=>dist(p,hero)>0);
              if (hair.length && profile==='right') squares=squares.filter(p=>!trap(p));
              const score=p=>dist(p,ino)-(trap(p)?20:0);
              best=squares.sort((a,b)=>score(a)-score(b))[0];
              cell(best); await wait(()=>b()?.mode==='menu','决斗走位');
            }
            const holdAttack = ['legacy','comboMiss'].includes(profile) && board.exam.index < 3;
            move={...best,action:!holdAttack && dist(best,ino)===1 ? 'combo' : 'end'};
            if (trap(best)) hpBeforePossession=hero.hp;
          }
        } else if (dist(move,hero)) {
          click('#act-move');
          if (!b().cells.some(p=>dist(p,move)===0)) throw Error('不合法的移动 '+JSON.stringify({move,trace}));
          cell(move); await wait(()=>b()?.mode==='menu','落脚');
        }
        trace.push([board.round,board.exam.index,move.x,move.y,hero.hp,move.action==='technique'?board.exam.action:move.action]);
        if (move.action==='technique') {
          if(id===51 && board.exam.index===0) baitOrigin=hero;
          if($('#act-exam')?.disabled) throw Error('招式限制 '+$('#act-exam').innerText+JSON.stringify(trace));
          if (board.exam.shadowLink) {
            const kin=b().units.find(u=>u.side==='enemy');
            if (map.terrainRows[kin.y-1]?.[kin.x]!==15 || map.terrainRows[move.y+1]?.[move.x]!==0 ||
                map.terrainRows[move.y+2]?.[move.x]!==15) throw Error('撞墙站位不成立');
          }
          const skill = stage.exam.steps[board.exam.index]?.skill;
          if (id !== 49 && skill && !stage.exam.steps[board.exam.index].jointAction && hero.skills.includes(skill)) {
            if ($('#act-exam')) throw Error('已有技能出现了重复剧情按钮 '+skill);
            click('#act-skills');
            const row=$('[data-exam-skill]');
            if (row?.dataset.useSkill!==skill) throw Error('找不到推进剧情的已学招式 '+skill);
            click('[data-exam-skill]');
          } else click('#act-exam');
        } else if (move.action==='combo') {
          const ino=b().units.find(u=>u.side==='enemy');
          click('#act-skills'); click('[data-use-skill="combo"]');
          if (b().mode!=='target' || !b().cells.some(p=>dist(p,ino)===0)) throw Error('组合拳未进入普通近战选敌');
          cell(ino);
          if (!document.body.innerText.includes('成功率')) throw Error('组合拳缺少普通命中预测');
          const forceMiss=profile==='comboMiss' && ino.hp<ino.maxHp && inoMissHp==null;
          if (forceMiss) {
            inoMissHp=ino.hp;
            Math.random=()=>.999999;
          }
          if (profile==='comboMiss' && ino.hp===ino.maxHp && board.exam.index===3) firstFinalPunchHp=ino.hp;
          cell(ino);
          if (forceMiss) {
            await wait(()=>b()?.mode==='facing' || $('#res-victory'),'终段组合拳未命中');
            if ($('#res-victory') || b().units.find(u=>u.id===ino.id).hp!==inoMissHp) throw Error('组合拳未命中仍完成互击');
            Math.random=()=>.35;
          }
        } else if (move.action==='rest') click('#act-rest');
        else click('#act-end');
        await wait(()=>{
          captureStory();
          return $('#res-victory') || $('#res-defeat') || b()?.mode==='facing';
        },'行动');
        if ($('#face-confirm')) click('#face-confirm');
        await wait(()=>{
          captureStory();
          if (b()?.mode==='browse' && b().round===board.round && b().units.some(u=>u.cloneKind==='beast' && u.side==='player' && !u.ended && u.hp>0)) {
            $('#btn-end-turn')?.click();
          }
          return $('#res-victory') || $('#res-defeat') || b()?.round !== board.round;
        },'敌方行动');
      }
      if ($('#res-defeat')) return {id,won:false,round:trace.at(-1)[0],failureReason,trace,tacticalReport};
      if (id===49 && profile==='comboMiss' && (firstFinalPunchHp==null || inoMissHp==null)) throw Error('缺少首拳击伤和终段落空的复测');
      click('#res-victory');
      const award = $('#res-exp').innerText;
      click('#res-exp-continue');
      while ($('#res-lv')) click('#res-lv-continue');
      if ($('#res-loot')) click('#res-loot-continue');
      await story(); await wait(()=>$('#briefing-root') || $('#hub-map'),'战后剧情接续');
      if(stage.tactical?.round3 && $('#briefing-root .briefing-heading')?.textContent.trim()!==STAGES[stage.nextStageId].title)
        throw Error(id+' 战后没有打开下一关简报 '+stage.nextStageId);
      if(enemyTrail.length && new Set(enemyTrail.filter(p=>!p.controlled).map(p=>p.x+','+p.y)).size<2)
        throw Error('敌人在自由行动时没有移动 '+JSON.stringify(enemyTrail));
      const progress=state().state;
      return {id,won:true,round:Number(/回合分 \((\d+)\//.exec(award)?.[1]??trace.at(-1)[0]),award,trace,tacticalReport,checkpointsTaken,enemyTrail,cleared:progress.clearedStages.includes(id),
        credits:progress.storyCleared, rasengan:progress.party.find(m=>m.actorId===1).learnedSkills.includes('naruto_rasengan'), chidori:progress.party.find(m=>m.actorId===2).learnedSkills.includes('sasuke_chidori')};
    },{id,profile,checkpoints});
    results.push(outcome);
    console.log('关卡实战', id, profile, outcome.round, outcome.won ? '达成' : '败北');
    if (['stand','hold','mind','tree'].includes(profile)) {
      assert(!outcome.won,JSON.stringify(outcome));
      if (id===55 && profile==='stand') {
        const [first,second]=outcome.trace;
        assert(second && outcome.tacticalReport.history.some(row=>row.units.find(u=>u[0]==='p_1')[3]<first[4]),'原地待机应实际受到宁次伤害');
      }
      if (profile==='mind') assert(/被控制|认……输/.test(outcome.failureReason),outcome.failureReason);
      if (profile==='tree') assert(outcome.failureReason.includes('砂缚'),outcome.failureReason);
      break;
    }
    assert(outcome.won && outcome.cleared, JSON.stringify(outcome));
    if(profile==='fluteBind')assert.equal(outcome.round,outcome.tacticalReport.alternate.bindRound+1,'须在拟影命中的下一回合结算');
    if (profile==='boundary11') assert.equal(outcome.round,11);
    if (['late','boundary11'].includes(profile)) assert(outcome.round > 10 && /回合分[^\n]*\n\s*0/.test(outcome.award));
    else assert(outcome.round <= 10, JSON.stringify(outcome));
    if (outcome.tacticalReport && id!==54) assert.match(outcome.award,/决胜技巧[^\n]*\n\s*0/);
    if (id !== 54 && outcome.round<=10 && !['late','boundary11'].includes(profile)) assert(/回合分[^\n]*\n\s*100/.test(outcome.award),outcome.award);
    assert.equal(Boolean(outcome.credits),id===77,'终章标记');
    if(id>=65) assert(outcome.rasengan,'螺旋丸习得与继承');
    if(id>=54) assert(outcome.chidori,'千鸟习得与继承');
    if (checkpoints && [48,58,62].includes(id)) assert(outcome.tacticalReport.saved);
    if (checkpoints && id===54) assert(outcome.tacticalReport.saved);
    if (checkpoints && id===74) assert(outcome.tacticalReport.saved);
    if (checkpoints && id===51) assert.deepEqual(outcome.checkpointsTaken,[2]);
    if(id===61 && id<end){
      const {playInvasionChapter}=await import('./regression-invasion.mjs');
      outcome.parallelChapter=await playInvasionChapter(page,url,161,false,true);
      assert.equal(outcome.parallelChapter.successor,62);
      console.log('连续战役 61 → 161（'+outcome.parallelChapter.rounds+' 回合）→ 62');
      continue;
    }
    if(id===62 && start<=61) {
      const {playInvasionChapter}=await import('./regression-invasion.mjs');
      outcome.parallelChapter=await playInvasionChapter(page,url,162,false,true);
      assert.equal(outcome.parallelChapter.successor,63);
      console.log('连续战役 62 → 162（'+outcome.parallelChapter.rounds+' 回合）→ 63');
      continue;
    }
    if (id<end && id<62) {
      await page.locator('[data-action="exam"]').click();
      await page.locator('[data-exam-stage="'+(id+1)+'"]').click();
      await page.locator('#briefing-root').waitFor();
    }
  }
  return results;
}
