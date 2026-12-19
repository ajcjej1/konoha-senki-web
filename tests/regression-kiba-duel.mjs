import assert from 'node:assert/strict';

// Branch from one unmodified, player-created suspend slot so both legal targets start in the same position.
export async function checkKibaMelee(page, url) {
  await page.route('**/src/main.js', async route => {
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed',
      'getSpeed: () => document.querySelector(\'.skill-stage[data-skill="transformation"]\') ? 2 : 80')});
  });
  await page.goto(url+'/?trial=51&debug=1');
  await page.locator('#briefing-root').click(); await page.locator('#bf-start').click();
  await page.locator('#story-skip').click();
  const report=await page.evaluate(async()=>{
    const $=selector=>document.querySelector(selector);
    const board=()=>window.konohaDebug.inspect().battle;
    const hero=()=>board().units.find(u=>u.actorId===1 && !u.isClone);
    const dog=()=>board().units.find(u=>u.id==='exam-akamaru');
    const kiba=()=>board().units.find(u=>u.actorId===8 && u.id!=='exam-akamaru');
    const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    const hp=()=>[hero(),kiba(),dog()].map(u=>u.hp);
    const check=(ok,why)=>{if(!ok)throw Error(why+' '+JSON.stringify({round:board()?.round,exam:board()?.exam,hp:board()?hp():null}));};
    const click=sel=>{const element=$(sel);if(!element || element.disabled)throw Error('操作不可用 '+sel);element.click();};
    const wait=async(fn,reason)=>{
      const start=performance.now();
      while(!fn()){
        $('.round-story #story-skip')?.click();
        if(performance.now()-start>12000) throw Error(reason+' '+document.body.innerText.slice(-450));
        await new Promise(r=>setTimeout(r,14));
      }
    };
    const player=()=>board()?.phase==='player' && board().mode==='browse' && !$('#battle-announcement');
    const cell=p=>{
      const c=board().camera, canvas=$('#game-canvas'),rect=canvas.getBoundingClientRect();
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.left+((p.x+.5)*c.tileWidth-c.x)*rect.width/c.width,
        clientY:rect.top+((p.y+.5)*c.tileHeight-c.y)*rect.height/c.height}));
    };
    async function approach(goals) {
      cell(hero()); click('#act-move');
      const distance=p=>Math.min(...goals.map(q=>dist(p,q)));
      const safe=p=>!board().exam.warning.cells.some(q=>dist(q,p)===0);
      const dest=[...board().cells].sort((a,b)=>distance(a)-distance(b) || Number(safe(b))-Number(safe(a)))[0];
      cell(dest); await wait(()=>board().mode==='menu','移动落点');
      return distance(dest);
    }
    async function nextRound(){
      const n=board().round;await wait(()=>board().mode==='facing','确认朝向');click('#face-confirm');
      await wait(()=>player() && board().round>n,'下一回合');
    }
    // Observe actual sprite draw calls, including the ordinary attack cutscene. Do not change rendering.
    const art=CanvasRenderingContext2D.prototype.drawImage,frames=[],sceneImages=new Set();
    const transformationFrames=[];
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(this.canvas.id==='game-canvas' && /\/(?:actor-8|combat-8|four-legs)\.png$/.test(image.src) && args.length===8) {
        const [, , , , x,y,w,h]=args,m=this.getTransform();
        frames.push({crouch:image.src.endsWith('/four-legs.png'),time:performance.now(),px:m.a*(x+w/2)+m.c*(y+h)+m.e,py:m.b*(x+w/2)+m.d*(y+h)+m.f});
        if(frames.length>72)frames.shift();
      }
      if(this.canvas.id==='cutscene-canvas' && image.src) {
        const path=new URL(image.src).pathname;
        sceneImages.add(path);
        const scene=this.canvas.closest('.skill-stage');
        if(scene?.dataset.skill==='transformation' && ['cast','resolve'].includes(scene.dataset.phase)) {
          transformationFrames.push({path,x:this.getTransform().e,sx:args[0],phase:scene.dataset.phase,effect:scene.dataset.effect});
        }
      }
      return art.call(this,image,...args);
    };
    const {COMBAT_SHEETS,POSE_COLUMNS}=await import('/src/data/battleAssetManifest.js');
    const spritePaths=id=>['/actor-'+id+'.png',new URL(COMBAT_SHEETS[id].src,location.href).pathname,...(id===8?['/four-legs.png']:[])];
    async function fieldAppearances(){
      frames.length=0;
      await wait(()=>{
        const b=board(), c=b.camera, scale=$('#game-canvas').width/c.width;
        return [hero(),kiba(),dog()].every(u=>frames.some(f=>f.crouch===(kiba().fourLegTurns>0) &&
          Math.abs(f.px/scale+c.x-(u.x+.5)*c.tileWidth)<2 && Math.abs(f.py/scale+c.y-(u.y+1)*c.tileHeight)<=3));
      },'棋盘未在三个角色各自的站位画出牙模型').catch(error=>{
        throw Error(error.message+' '+JSON.stringify({drawn:frames.slice(-6),positions:[hero(),kiba(),dog()].map(u=>[u.x,u.y]),camera:board().camera,width:$('#game-canvas').width}));
      });
    }
    const slotKey='konoha_web_battle_suspend_trial51';
    Math.random=()=>.35;
    await wait(player,'开战');
    while(board().exam.index<2) {
      check(board().round<=7,'未到达变化术金格');
      const index=board().exam.index;
      await approach(board().exam.positions);
      click('#act-skills');
      const btn=$('[data-exam-skill]');
      if (btn) {
        check(btn.dataset.useSkill===(index===0?'shadow_clone':'transformation'),'剧情忍术菜单错误');
        btn.click();
      } else {click('#sk-close');click('#act-end');}
      await nextRound();
    }
    const {MODEL_ACTIONS}=await import('/src/data/modelPoseMetrics.js');
    const castPoses=transformationFrames.filter(f=>f.phase==='cast' && (f.path===spritePaths(1)[1] || f.path.endsWith('/actions-naruto.png')));
    check(castPoses.length && castPoses.every(f=>f.sx===(f.path.endsWith('/actions-naruto.png')?
      MODEL_ACTIONS.naruto.seal[0]:COMBAT_SHEETS[1].frameWidth*POSE_COLUMNS.seal)),'变身特写应使用结印姿势');
    check(castPoses.some(f=>f.path===spritePaths(1)[1]),'第40关常态鸣人应使用原版结印图');
    const bodies=transformationFrames.filter(f=>f.phase==='resolve' && [1,8].some(id=>spritePaths(id).some(s=>f.path.endsWith(s))));
    check(bodies.length && spritePaths(1).some(s=>bodies[0].path.endsWith(s)) &&
      spritePaths(8).some(s=>bodies.at(-1).path.endsWith(s)) &&
      bodies.every(f=>f.effect==='disguise' && Math.abs(f.x-bodies[0].x)<=2),'变身必须在同一位置从鸣人切为牙');
    check(transformationFrames.some(f=>f.path.includes('smoke')),'变化术缺少烟雾');
    // The dog may finish its own transformation after Naruto's cast.
    while(!board().exam.beastClone && hero().disguiseTurns>1){
      cell(hero());click('#act-end');await nextRound();
    }
    check(hero().visualActorId===8 && hero().disguiseTurns>0 && board().exam.beastClone && dog().visualActorId===8,'未进入三牙混战');
    await fieldAppearances();
    const beforeSave=[hero().actorId,hero().visualActorId,hero().disguiseTurns,board().round,...hp()];
    click('#btn-tactics');click('#tactics-suspend');
    const slot=localStorage.getItem(slotKey);
    if(!slot)throw Error('没有实际中断存档');
    async function restore(){
      localStorage.setItem(slotKey,slot);click('#title-cover');click('#title-resume-battle');await wait(player,'中断恢复');
      check(JSON.stringify(beforeSave)===JSON.stringify([hero().actorId,hero().visualActorId,hero().disguiseTurns,board().round,...hp()]),'读档改变了战斗或变身回合');
      check(dog().visualActorId===8 && board().exam.beastClone,'读档丢失兽人分身');
      await fieldAppearances();
    }
    const damage=[];
    for(const targetId of ['kiba','dog']){
      await restore();
      const target=targetId==='kiba'?kiba():dog(), nearest=[{x:target.x-1,y:target.y},{x:target.x+1,y:target.y},{x:target.x,y:target.y-1},{x:target.x,y:target.y+1}];
      check(await approach(nearest)===0,'目标无法接近 '+targetId);
      const prior=hp(), turns=hero().disguiseTurns;
      click('#act-skills');click('[data-use-skill="combo"]');
      check(board().cells.some(p=>dist(p,target)===0),'缺少可攻击目标 '+targetId);
      cell(target); check(document.body.innerText.includes('成功率'),'未显示普通拳命中预测');
      sceneImages.clear();cell(target);await wait(()=>board().mode==='facing','组合拳特写');
      const after=hp(),index=targetId==='kiba'?1:2;
      check(after[index]<prior[index] && after.every((n,i)=>i===index || n===prior[i]),'普通拳伤害落到了错误角色');
      check(hero().visualActorId===8 && hero().disguiseTurns===turns,'主动出拳提前解除了变化术');
      const artWasDrawn=id=>[...sceneImages].some(src=>spritePaths(id).some(tail=>src.endsWith(tail)));
      check(artWasDrawn(8) && !artWasDrawn(1),'特写未以牙的外形出拳 '+[...sceneImages]);
      damage.push(prior[index]-after[index]);
      await nextRound();click('#btn-tactics');click('#tactics-suspend');
    }
    await restore();
    const beforeIdle=hp();
    while(hero().disguiseTurns>0){
      check(board().round<beforeSave[3]+6,'变化术持续时间异常');
      cell(hero());click('#act-end');await nextRound();
    }
    check(hero().visualActorId===1,'变化术到期没有恢复鸣人');
    const afterExpiry=hp();
    check(afterExpiry[1]<beforeIdle[1] || afterExpiry[2]<beforeIdle[2],'三人混战期间鸣人待机却未观察到敌方误伤');
    for(let turn=0;turn<2;turn++){cell(hero());click('#act-end');await nextRound();}
    check(kiba().hp===afterExpiry[1] && dog().hp===afterExpiry[2],'变化术结束后队友仍被误伤');
    click('#btn-tactics');click('#tactics-suspend');await restore();
    while(board().exam.index<4){
      check(board().round<beforeSave[3]+7,'未能在金格引开赤丸');
      const atGoal=await approach(board().exam.positions)===0;
      const dogBefore=dog(), index=board().exam.index;
      if(atGoal && $('#act-exam') && !$('#act-exam').disabled) {
        click('#act-exam');await wait(()=>board().mode==='facing','扰乱嗅觉或引开赤丸');
        if(index===3){
          check(!board().exam.beastClone && dog().visualActorId===87 && dog().hp===dogBefore.hp && dist(dog(),dogBefore)===0,
            '引开赤丸未在原格恢复忍犬形态，或误减体力');
        }
      } else click('#act-end');
      await nextRound();
    }
    const afterBeastClone=hp();
    cell(hero());click('#act-end');await nextRound();
    check(kiba().hp===afterBeastClone[1] && dog().hp===afterBeastClone[2], '兽人分身解除后队友仍被误伤');
    CanvasRenderingContext2D.prototype.drawImage=art;
    return {round:beforeSave[3],remaining:beforeSave[2],damage,friendlyFire:[beforeIdle[1]-afterExpiry[1],beforeIdle[2]-afterExpiry[2]]};
  });
  assert(report.damage.every(n=>n>0));
  return report;
}
