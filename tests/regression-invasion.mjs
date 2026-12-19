import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import { invasionMaps, invasionStages, roofRidges, roofRubble } from '../src/data/invasionChapters.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { battleOutcome } from '../src/core/tacticalEncounter.js';
import { SKILLS } from '../src/data/skills.js';
import { tacticalAttackCells } from '../src/core/tacticalAI.js';
import { computeMoveRange, predictAttack } from '../src/core/combatRules.js';
import { restoreRoofTerrain, canBuildObstacle, buildEarthWall, expireEarthWalls, damageRoofTree,
  reconcileSeals, sealTarget, shareGuardDamage, runInvasionTechnique } from '../src/core/invasionBattle.js';

export async function checkInvasionRules() {
  const [roof,river]=invasionMaps;
  const battle={stage:invasionStages[0],map:roof,round:1,tactical:{},fieldEffects:[]};
  battle.units=createBattleUnits(battle.stage,{party:[]});
  restoreRoofTerrain(battle);
  assert.deepEqual([roof.width,roof.height],[15,17]);
  assert.equal(roof.terrainRows.flat().filter(n=>n===15).length,60+6);
  for (const p of roofRidges) assert.equal(roof.terrainRows[p.y][p.x],0);
  for (const p of roofRubble) assert.equal(roof.terrainRows[p.y][p.x],15);
  assert.equal(roofRidges.length,14);
  for (const unit of battle.units) assert.equal(roof.terrainRows[unit.y][unit.x],0);
  const [hiruzen,enma,snake,first,second]=battle.units;
  const missile={...SKILLS.shuriken_shadow,skillId:'shuriken_shadow'};
  const ridge=roofRidges[0],clear={x:ridge.x,y:ridge.y-1};
  const projected=(cell,action)=>predictAttack({...battle,units:[]},{...hiruzen,x:cell.x,y:cell.y+3},
      {...snake,...cell,facing:2},action).totalDamage;
  assert.equal(projected(ridge,missile),Math.ceil(projected(clear,missile)*.85));
  const flame={...SKILLS.fire_dragon_flame,skillId:'fire_dragon_flame'};
  assert.equal(projected(ridge,flame),projected(clear,flame));
  const oldSave={...battle,cameraX:0,cameraY:0,cursor:{x:5,y:9},units:[{...hiruzen,x:5,y:9,hp:311,facing:3}],
    tactical:{obstacles:[{x:5,y:6,hp:40,kind:'tree'}],roots:[{x:4,y:5}]},fieldEffects:[]};
  restoreRoofTerrain(oldSave,true);restoreRoofTerrain(oldSave,true);
  assert.deepEqual(oldSave.cursor,{x:7,y:11});
  assert.deepEqual(oldSave.tactical.roots,[{x:6,y:7}]);
  assert.deepEqual(oldSave.tactical.obstacles,[{x:7,y:8,hp:40,kind:'tree'}]);
  assert.deepEqual([oldSave.units[0].x,oldSave.units[0].y,oldSave.units[0].hp,oldSave.units[0].facing],[7,11,311,3]);
  assert.equal(oldSave.map.terrainRows[8][7],15);
  const fan=tacticalAttackCells({...battle,units:[hiruzen]},hiruzen,SKILLS.shuriken_shadow);
  assert(fan.some(p=>p.x===hiruzen.x-1 && p.y===hiruzen.y-3),'扇形第三排在侧翼没有被岩石遮挡');
  const io={skill:(_u,id)=>SKILLS[id],scene:async()=>{},vfx:async()=>{}};
  assert(await runInvasionTechnique(battle,first,io));
  assert.equal(battle.tactical.roots.length,4);
  battle.round++;
  assert(await runInvasionTechnique(battle,first,io));
  assert.equal(battle.tactical.obstacles.length,4);
  for(const x of [1,roof.width-2]){
    for(let y=1;y<roof.height-1;y++) assert.equal(battle.map.terrainRows[y][x],0,'东西两翼保留纵向通道');
    assert(!canBuildObstacle(battle,{x,y:6}));
  }
  const tree=battle.tactical.obstacles[0], index=battle.tactical.obstacles.indexOf(tree);
  assert.equal(battle.map.terrainRows[tree.y][tree.x],15);
  assert.equal(roof.terrainRows[tree.y][tree.x],0,'修改地形不得污染另一场战斗');
  const near={...hiruzen,x:tree.x,y:tree.y+1};
  for(const cells of [computeMoveRange(battle,near),tacticalAttackCells(battle,near,{range:3,lineOnly:true})])
    assert(!cells.some(p=>p.x===tree.x && p.y===tree.y));
  assert(tacticalAttackCells(battle,near,SKILLS.fire_dragon_flame).some(p=>p.x===tree.x && p.y===tree.y));
  const snapshot=structuredClone(battle.tactical);
  assert(damageRoofTree(battle,tree,40));
  assert.equal(tree.hp,40);
  assert(damageRoofTree(battle,tree,40));
  assert.equal(battle.map.terrainRows[tree.y][tree.x],0);
  battle.tactical=snapshot;
  restoreRoofTerrain(battle);
  assert.equal(battle.tactical.obstacles[index].hp,80);
  assert.equal(battle.map.terrainRows[tree.y][tree.x],15);
  assert(!canBuildObstacle(battle,hiruzen) && !canBuildObstacle(battle,{x:1,y:4}));
  const tile={x:hiruzen.x+1,y:hiruzen.y};assert(buildEarthWall(battle,tile));
  assert.equal(battle.map.terrainRows[tile.y][tile.x],15);battle.round+=2;expireEarthWalls(battle);
  assert.equal(battle.map.terrainRows[tile.y][tile.x],0);
  enma.guardUntil=battle.round+1;
  assert.equal(shareGuardDamage(battle,hiruzen,100),60);assert.equal(enma.maxHp-enma.hp,40);
  assert.equal(shareGuardDamage(battle,hiruzen,100),100,'护主一次');
  const shot={...SKILLS.water_dragon,skillId:'water_dragon'};
  const accuracy=predictAttack(battle,hiruzen,snake,shot).accuracy;
  hiruzen.darknessUntil=battle.round;
  assert(predictAttack(battle,hiruzen,snake,shot).accuracy<accuracy);
  assert(tacticalAttackCells(battle,hiruzen,shot).every(p=>Math.abs(p.x-hiruzen.x)+Math.abs(p.y-hiruzen.y)<=2));
  snake.hp=0;second.hp=0;reconcileSeals(battle);
  assert.equal(battleOutcome(battle),null);
  first.hp=Math.ceil(first.maxHp*.35)+1;assert(!sealTarget(battle,hiruzen,first));
  first.hp=Math.floor(first.maxHp*.35);assert(sealTarget(battle,hiruzen,first));
  first.hp=0;reconcileSeals(battle);assert.equal(battleOutcome(battle),'victory');
  hiruzen.hp=0;delete battle.tactical.armsSealed;assert.equal(battleOutcome(battle),'defeat');
  battle.stage=invasionStages[1];battle.map=river;battle.units=createBattleUnits(battle.stage,{party:[]});
  assert.deepEqual([river.width,river.height],[13,15]);
  for(const y of [4,7,11])assert(river.terrainRows[y].slice(5,8).every(code=>code===0));
  assert(river.terrainRows[6].slice(5,8).every(code=>code===1));
  const guyArrival=battle.stage.tactical.finale.story.find(line=>line.speaker==='凯');
  battle.round=7;assert(!guyArrival.when(battle));assert.equal(battleOutcome(battle),null);
  const kisame=battle.units.at(-1);kisame.hp=Math.floor(kisame.maxHp*.35);assert.equal(battleOutcome(battle),'victory');
  kisame.hp=kisame.maxHp;battle.round=8;assert(guyArrival.when(battle));assert.equal(battleOutcome(battle),'victory');
  for(const u of battle.units.filter(u=>u.side==='player'))u.hp=0;
  assert.equal(battleOutcome(battle),'defeat');
  return '15×17屋顶、60格结界、14格瓦脊、6堆碎瓦、4棵实体木、两翼贯通、破木及存档、土壁期限、护主、黑暗、逆序封印和援军胜负';
}

// Capture the live campaign board before the player or AI moves anyone.
export async function captureInvasionBoards(context,url,folder) {
  await mkdir(folder,{recursive:true});
  const boards=[],errors=[];
  for(const id of [161,162]){
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    try{
      await page.goto(url+'/?trial='+id+'&debug=1');
      await page.locator('#briefing-root').click();
      await page.locator('#bf-start').click();
      await page.waitForFunction(()=>{
        document.querySelector('#story-skip')?.click();
        const b=window.konohaDebug.inspect().battle;
        return b?.phase==='player'&&b.mode==='browse'&&!document.querySelector('#battle-announcement');
      });
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      const shot=await page.evaluate(()=>{
        const b=window.konohaDebug.inspect().battle,canvas=document.querySelector('#game-canvas'),r=canvas.getBoundingClientRect();
        return {units:b.units.map(({id,actorId,x,y,facing})=>({id,actorId,x,y,facing})),camera:b.camera,
          rect:{x:r.x,y:r.y,width:r.width,height:r.height}};
      });
      assert.equal(shot.units.length,5);
      if(id===162)assert.deepEqual(shot.units.map(u=>u.facing),[1,1,1,3,3]);
      await page.locator('#stage-viewport').screenshot({path:join(folder,id+'-screen.png')});
      const {rect:r,camera:c}=shot;
      const clip=(left,top,right,bottom)=>({x:r.x+(left-c.x)*r.width/c.width,y:r.y+(top-c.y)*r.height/c.height,
        width:(right-left)*r.width/c.width,height:(bottom-top)*r.height/c.height});
      if(id===161)await page.screenshot({path:join(folder,'161-roof.png'),clip:clip(0,0,480,272)});
      const coords=shot.units;
      const left=Math.min(...coords.map(u=>u.x*32)),right=Math.max(...coords.map(u=>(u.x+1)*32));
      const top=Math.max(0,Math.min(...coords.map(u=>(u.y+1)*16))-66),bottom=Math.max(...coords.map(u=>(u.y+1)*16))+8;
      await page.screenshot({path:join(folder,id+'-five.png'),clip:clip(left-8,top,right+8,bottom)});
      boards.push({id,units:coords});
    }finally{await page.close();}
  }
  assert.deepEqual(errors,[]);
  await writeFile(join(folder,'boards.json'),JSON.stringify({boards,errors},null,2));
  const figures=[['161-roof','四紫炎阵屋顶 · 15×17 全图'],['161-five','日斩、猿魔与三名对手'],
    ['162-five','木叶水道 · 桥头五人开场朝向'],['161-screen','屋顶实际游戏窗口'],['162-screen','水道实际游戏窗口']];
  await writeFile(join(folder,'index.html'),'<!doctype html><html lang="zh"><meta charset="utf-8"><title>屋顶与水道实拍</title><style>body{margin:2em auto;padding:0 1em;max-width:1050px;background:#f7f5e9;color:#293728;font:16px system-ui}figure{margin:1.4em 0}img{display:block;max-width:100%;image-rendering:pixelated}figcaption{margin:.35em 0}</style><h1>屋顶与水道实拍</h1>'+
    figures.map(([file,title])=>'<figure><figcaption>'+title+'</figcaption><a href="'+file+'.png"><img src="'+file+'.png" alt="'+title+'"></a></figure>').join('')+
    '<p><a href="boards.json">开场单位、朝向与浏览器错误检查</a></p></html>');
  return boards;
}

export async function playInvasionChapter(page,url,id,hold,fromBriefing=false) {
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed','getSpeed: () => 300')});
  });
  if(!fromBriefing)await page.goto(url+'/?trial='+id+'&debug=1');
  await page.waitForSelector('#briefing-root');
  return page.evaluate(async ({id,hold})=>{
    const {SKILLS}=await import('/src/data/skills.js');
    const {STAGES}=await import('/src/data/stages.js');
    const {invasionMaps}=await import('/src/data/invasionChapters.js');
    const {tacticalAttackCells}=await import('/src/core/tacticalAI.js');
    const stage=STAGES[id],baseMap=invasionMaps.find(map=>map.mapId===stage.mapId);
    if(document.querySelector('#briefing-root .briefing-heading')?.textContent.trim()!==stage.title)
      throw Error('新章简报没有自动衔接到 '+id);
    const $=s=>document.querySelector(s), board=()=>window.konohaDebug.inspect().battle;
    const result=()=>$('#res-victory') || $('#res-defeat');
    const click=s=>{const el=$(s);if(!el || el.disabled) throw Error('无法操作 '+s);el.click();};
    const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    const cell=p=>{
      const canvas=$('#game-canvas'),rect=canvas.getBoundingClientRect(),c=board().camera;
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,
        clientX:rect.left+((p.x+.5)*c.tileWidth-c.x)*rect.width/c.width,
        clientY:rect.top+((p.y+.5)*c.tileHeight-c.y)*rect.height/c.height}));
    };
    const comics=new Set(),actions=[],actors=new Set(),seenStates=new Set();
    const original=CanvasRenderingContext2D.prototype.drawImage;
    const paintedDialogs=new WeakSet();
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args) {
      if(img?.src?.includes('/story-cg/')) {
        comics.add(img.src.split('/').at(-1));
        const dialog=(this.canvas.closest('.round-story')??document).querySelector('#story-box');
        if(dialog)paintedDialogs.add(dialog);
      }
      return original.call(this,img,...args);
    };
    const wait=async(fn,label)=>{
      const deadline=performance.now()+22000;
      for (;;) {
        $('.skill-stage')?.click();
        const skip=$('#story-skip');
        if(skip) {
          const dialog=(skip.closest('.round-story')??document).querySelector('#story-box');
          if(dialog && (!dialog.classList.contains('story-comic-dialog') || paintedDialogs.has(dialog))) skip.click();
        } else if(fn()) return;
        if(performance.now()>deadline) throw Error(id+' '+label+' '+JSON.stringify(actions.slice(-3))+' '+document.body.innerText.slice(-450));
        await new Promise(r=>setTimeout(r,12));
      }
    };
    Math.random=()=>.50; // Ordinary hits and misses, no criticals.
    click('#briefing-root');click('#bf-start');
    let started,suspended=false;
    try {
      for (let i=0;i<85;i++) {
        await wait(()=>result() || board()?.phase==='player' && board().mode==='browse' && !$('#battle-announcement'),'我方行动');
        if(result())break;
        const b=board();
        started??=b.units.map(u=>[u.actorId,u.side,u.hp]);
        if(b.tactical.roots)seenStates.add('树根预告');
        if(b.tactical.obstacles?.some(o=>o.kind==='tree'))seenStates.add('实体巨木');
        if(b.tactical.first)seenStates.add('封初代');
        if(b.tactical.second)seenStates.add('封二代');
        if(b.tactical.openedWood && !suspended) {
          click('#btn-tactics');click('#tactics-suspend');click('#title-cover');click('#title-resume-battle');
          await wait(()=>board()?.mode==='browse','屋顶中断恢复');
          const restored=board();
          if(JSON.stringify(b.tactical)!==JSON.stringify(restored.tactical) || JSON.stringify(b.units)!==JSON.stringify(restored.units))
            throw Error('屋顶读档丢失地形、生命或行动');
          suspended=true;
        }
        const hero=b.units.find(u=>u.side==='player' && u.hp && !u.ended);
        if(!hero) {click('#btn-end-turn');continue;}
        const foes=b.units.filter(u=>u.side==='enemy' && u.hp);
        const order=id===161?['e_1','e_2','e_0']:['e_0','e_1'];
        const target=order.map(k=>foes.find(u=>u.id===k)).find(Boolean);
        const map={...baseMap,terrainRows:baseMap.terrainRows.map(row=>[...row])};
        for(const p of b.tactical.obstacles??[])map.terrainRows[p.y][p.x]=15;
        const ctx={...b,map,stage,fieldEffects:[]};
        cell(hero);
        let moves=[hero],moving=false;
        if(!hold && !hero.bound && $('#act-move') && !$('#act-move').disabled) {
          click('#act-move');moves=board().cells;moving=true;
        }
        const options=[];
        for(const p of moves) {
          const pos={...hero,x:p.x,y:p.y};
          const d=distance(p,target);
          const base=-d*5-distance(p,hero)*.05;
          options.push({p,score:base});
          if(hold || hero.bound)continue;
          for(const [rank,sid] of hero.skills.entries()) {
            const skill=SKILLS[sid];
            if(sid==='chidori' && hero.actorId===7 && !hero.sharinganTurns)continue;
            if(skill.chakraCost>hero.chakra || !skill.power || ['heal','self_buff','chain_prep','disguise'].includes(skill.category))continue;
            if(sid==='adamant_staff' && hero.actorId===88 && !b.units.some(u=>u.actorId===91 && u.hp && distance(pos,u)===1))continue;
            const cells=tacticalAttackCells(ctx,pos,skill);
            const tree=hero.actorId===91 && !b.tactical.openedWood && sid==='adamant_staff' &&
              b.tactical.obstacles.find(o=>o.kind==='tree' && cells.some(c=>!distance(c,o)));
            if(tree)options.push({p,sid,aim:tree,score:500+base,tree:true});
            for (const enemy of foes) {
              if(!cells.some(c=>!distance(c,enemy)))continue;
              if(sid==='reaper_seal' && (distance(pos,enemy)!==1 ||
                enemy.id==='e_0' && !b.tactical.second || enemy.hp>enemy.maxHp*(enemy.id==='e_0'?.25:.35)))continue;
              options.push({p,sid,aim:enemy,score:120+base+(enemy===target?80:0)+
                (sid==='reaper_seal'?110:skill.power*(skill.hits??1)*.55)-rank*.01});
            }
          }
        }
        const a=options.sort((x,y)=>y.score-x.score)[0];
        if(moving) {
          if(!distance(a.p,hero)) $('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
          else cell(a.p);
          await wait(()=>board().mode==='menu','选择合法落点');
        }
        if(a.sid) {
          click('#act-skills');
          click('[data-use-skill="'+a.sid+'"]');
          if($('#chain-skip'))click('#chain-skip');
          if(!board().cells.some(c=>!distance(c,a.aim))) throw Error('预览与实战格不同 '+JSON.stringify(a));
          cell(a.aim); if(!a.tree)cell(a.aim);
        } else if(!hero.bound && hero.hp<hero.maxHp && $('#act-rest'))click('#act-rest');
        else click('#act-end');
        actors.add(hero.actorId);
        actions.push([b.round,hero.actorId,a.sid??'待机/休息',a.aim?.id??(a.tree?'巨木':null)]);
        await wait(()=>result() || $('#face-confirm') || board()?.mode==='browse' || board()?.phase==='enemy','招式结算');
        $('#face-confirm')?.click();
      }
      if(!$('#res-victory'))throw Error('未胜利 '+JSON.stringify(actions));
      const award=$('#res-victory').innerText;
      click('#res-victory');
      const report=$('#res-exp').innerText;
      const rounds=Number(/回合分\s*\((\d+)\//.exec(report)?.[1]);
      if (!rounds) throw Error('缺少实际通关回合 '+report);
      click('#res-exp-continue');while($('#res-lv')) click('#res-lv-continue');if($('#res-loot')) click('#res-loot-continue');
      await wait(()=>$('#briefing-root'),'新关战后接续');
      const successor=id===161?62:63;
      const heading=$('#briefing-root .briefing-heading')?.textContent.trim();
      if (heading!==STAGES[successor].title || window.konohaDebug.inspect().state.flags.examStoryStage!==successor)
        throw Error('战后未进入预期简报 '+successor+' '+heading);
      if(!window.konohaDebug.inspect().state.clearedStages.includes(id))throw Error('未登记清关');
      return {rounds,report,successor,heading,comics:[...comics],actors:[...actors],started,states:[...seenStates],actions,suspended,award};
    } finally {CanvasRenderingContext2D.prototype.drawImage=original;}
  },{id,hold});
}

export async function checkInvasionChapters(context,url) {
  const notes=[];
  for(const [id,hold] of [[161,false],[162,false],[162,true]]) {
    const page=await context.newPage();
    try {
      const r=await playInvasionChapter(page,url,id,hold);
      assert.deepEqual(r.actors,id===161?[88,91]:[7,92,93]);
      assert.equal(r.started.length,5);
      if(id===161) {
        assert(r.rounds<=12);
        assert.match(r.report,/回合分[^\n]*\/12[^\n]*\n\s*60/);
        assert.deepEqual(r.started.map(u=>u[2]),[760,490,880,680,680]);
        for(const state of ['树根预告','实体巨木','封初代','封二代'])assert(r.states.includes(state),state);
        assert(r.suspended,'屋顶地形读档');
        for(const cg of ['hiruzen-four-flames','hiruzen-enma','hiruzen-reaper-seal'])assert(r.comics.includes(cg+'.png'),cg);
      } else {
        assert.deepEqual(r.started.slice(3).map(u=>u[2]),[880,840]);
        assert(hold ? r.rounds===8 : r.rounds<8,'水道战胜利路径 '+r.rounds);
        assert(r.comics.includes('kakashi-itachi-waterway.png'),'对峙CG');
        if(hold)assert(r.comics.includes('itachi-tsukuyomi.png'),'月读CG');
      }
      notes.push(id+' '+(hold?'坚守':'突破')+' '+r.rounds+'回合 '+r.comics.join('、')+' → '+r.successor+' '+r.heading);
      console.log(notes.at(-1));
    } finally {await page.close();}
  }
  return notes.join('；');
}
