import assert from 'node:assert/strict';
import {playExamCampaign} from './regression-exam-campaign.mjs';

async function trainedValleySave(page,url) {
  await page.goto(url+'/?trial=77&debug=1');
  await page.waitForFunction(()=>window.konohaDebug && document.querySelector('#briefing-root'));
  return page.evaluate(()=>{
    const {state}=window.konohaDebug.inspect();
    const naruto=state.party.find(member=>member.actorId===1);
    naruto.level=50;
    naruto.attrRanks={...naruto.attrRanks,attack:3};
    naruto.skillRanks={...naruto.skillRanks,combo:3};
    return {slot:1,sceneType:'briefing',stageId:77,chapterTitle:'终末之谷',state};
  });
}

// Inject the test's RNG at the dice boundary. Particle effects and AI never consume this stream.
async function seedHitRolls(page,seed) {
  await page.route('**/src/core/combatRules.js',async route=>{
    const response=await route.fetch(),source=await response.text();
    const declaration='export function rollAttack(';
    assert(source.includes(declaration),'缺少战斗掷骰入口');
    const wrapper=`
      let hitSeed=${seed};
      function nextHitRoll() {
        hitSeed=(Math.imul(hitSeed,1664525)+1013904223)>>>0;
        return hitSeed/4294967296;
      }
      export function rollAttack(prediction) {
        const result=rollWithoutCriticals({...prediction,criticalChance:0},nextHitRoll);
        if(!result.hit) (window.seededBattleMisses??=[]).push({name:prediction.skillName,accuracy:prediction.accuracy});
        return result;
      }
      function rollWithoutCriticals(`;
    await route.fulfill({response,body:source.replace(declaration,wrapper)});
  });
}

// Separate pages and per-stage trial saves keep the four campaigns independent.
export async function checkTacticalCampaign(context,url,ids=[52,59,71,77]) {
  const results=new Map();
  const batches=['left','right','stand','hold','legacy'].map(profile=>
    ids.map(id=>({id,profile,trained:id===77 && profile==='right',key:id+'-'+profile})));
  if(ids.includes(77)) batches.push([
    {id:77,profile:'left',trained:true,key:'77-trained-left'},
    {id:77,profile:'right',trained:false,key:'77-fresh-right'},
    {id:77,profile:'left',seed:250,key:'77-missed-opener'},
  ]);
  for(const batch of batches) {
    const reports=await Promise.allSettled(batch.map(async ({id,profile,trained,key,seed})=>{
      const page=await context.newPage();
      const faults=[];
      page.on('pageerror',error=>faults.push(error.stack??error.message));
      page.on('console',entry=>{
        if(entry.type()==='error' && !entry.location().url?.endsWith('/favicon.ico')) faults.push(entry.text());
      });
      page.on('response',response=>{
        if(response.status()>=400 && !new URL(response.url()).pathname.endsWith('/favicon.ico')) faults.push(response.status()+' '+response.url());
      });
      try {
        // Load a trained campaign slot at the title for the second Valley approach.
        const legacySlot=trained ? await trainedValleySave(page,url) : null;
        if(seed!=null) await seedHitRolls(page,seed);
        const [game]=await playExamCampaign(page,url,{start:id,end:id,profile,checkpoints:key===id+'-left',legacySlot});
        if(seed!=null) {
          const misses=await page.evaluate(()=>window.seededBattleMisses??[]);
          assert(misses.some(roll=>roll.name==='螺旋丸' && roll.accuracy<100),'未覆盖真未命中');
          console.log('无会心随机实战',seed,game.round,JSON.stringify(misses));
        }
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        assert.deepEqual(faults,[],id+' '+profile+' 浏览器/资源异常');
        results.set(key,game);
      } finally {await page.close();}
    }));
    for(const report of reports) if(report.status==='rejected') throw report.reason;
  }
  return ids.map(id=>{
    const [left,right,stand,hold,legacy]=['left','right','stand','hold','legacy'].map(p=>results.get(id+'-'+p));
    assert(left.trace[0][2]<right.trace[0][2],id+' 左右翼应从不同落点接战');
    const reaction=game=>game.tacticalReport.history.slice(1,4).map(r=>r.foes);
    assert.notDeepEqual(reaction(left),reaction(right),id+' 换翼后敌方应变更站位或朝向');
    assert(left.tacticalReport.saved && legacy.tacticalReport.saved,id+' 缺少新旧中断档恢复');
    assert(!stand.won && stand.tacticalReport.history.at(-1).hp<stand.tacticalReport.history[0].hp,id+' 原地待机需承受实际伤害');
    assert(!hold.won && hold.trace.every(t=>t[2]===hold.trace[0][2] && t[3]===hold.trace[0][3]),id+' 原地硬扛');
    for(const game of [left,right]) {
      assert(game.round>=6 && game.round<=10,id+' 通关回合数 '+game.round);
      assert.match(game.award,/回合分[^\n]*\n\s*100/,id+' 应取得十回合奖励');
    }
    if(id===71 || id===77) assert(left.tacticalReport.phases.includes(1),id+' 尚未实测阶段转换');
    if(id===71) assert(left.tacticalReport.toolsUsed.some(tool=>tool.id==='shuriken'),'宁次未实际使用关卡发放的手里剑');
    if(id===77) {
      for(const [key,level,opener] of [['77-left',35,'naruto_rasengan'],['77-fresh-right',35,'combo'],
        ['77-trained-left',50,'naruto_rasengan'],['77-right',50,'combo']]) {
        const game=results.get(key),report=game.tacticalReport,first=report.history[0];
        const strike=report.attacks.find(a=>a.skill===opener && !a.enemyForm && !a.heroForm);
        assert.equal(first.level,level);
        assert.equal(first.enemyHp,first.enemyMaxHp);
        assert(strike && strike.damage>=first.enemyMaxHp*.12 && strike.damage<=first.enemyMaxHp*.28, key+' 常态实伤 '+JSON.stringify(strike));
        assert.deepEqual(report.awakenings.map(a=>a.form).sort(),['curse-two','one-tail']);
        const awakened=Math.max(...report.awakenings.map(a=>a.round));
        assert(awakened>=2 && awakened<=3,key+' 双觉醒回合 '+awakened);
        assert(game.round-awakened>=4 && game.round-awakened<=6,key+' 二阶段回合 '+(game.round-awakened));
        for(const skill of ['vermilion_rasengan','fox_arm','curse_wing','dark_chidori']) assert(report.scenes.includes(skill),key+' 未施放 '+skill);
        console.log('终末之谷实战',key,JSON.stringify({level,opener,damage:strike.damage,awakenings:report.awakenings,finish:game.round}));
      }
      assert.deepEqual([...left.tacticalReport.clashColors].sort(),['#443261','#ff6a38','#fff3cf']);
      assert(left.tacticalReport.dialogue.some(line=>line.includes('护额')),'终章收束对白');
    }
    const hits=[left,right].flatMap(g=>g.tacticalReport.attacks.map(a=>a.damage)).filter(d=>d>0);
    return id+' 左/右 '+left.round+'/'+right.round+' 回合，实际单次扣血 '+Math.min(...hits)+'–'+Math.max(...hits)
      +'，原地待机/还手第 '+stand.round+'/'+hold.round+' 回合败北';
  }).join('；');
}
