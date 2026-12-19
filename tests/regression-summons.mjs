import assert from 'node:assert/strict';

// Exercises the same selection, placement, suspend, movement and casting controls as a player.
export async function checkSummonCombat(page,url) {
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed','getSpeed: () => 80')});
  });
  await page.goto(url+'/?trial=65&debug=1');
  await page.locator('#briefing-root').click();
  await page.locator('#bf-start').click();
  await page.locator('#story-skip').click();
  const result=await page.evaluate(async()=>{
    Math.random=()=>.35;
    const board=()=>window.konohaDebug.inspect().battle;
    const wait=async(fn,label)=>{
      const until=performance.now()+12000;
      while(!fn()) {
        if(performance.now()>until) throw Error(label+' '+document.body.innerText.slice(-350));
        await new Promise(resolve=>setTimeout(resolve,12));
      }
    };
    const click=s=>{const e=document.querySelector(s);if(!e || e.disabled)throw Error(s);e.click();};
    const phases={};
    const observer=new MutationObserver(()=>{
      const scene=document.querySelector('.skill-stage');
      if(scene?.dataset.skill) (phases[scene.dataset.skill]??=new Set()).add(scene.dataset.phase);
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase']});
    function tile(p) {
      const canvas=document.querySelector('#game-canvas'),r=canvas.getBoundingClientRect(),c=board().camera;
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+((p.x+.5)*c.tileWidth-c.x)*r.width/c.width,
        clientY:r.top+((p.y+.5)*c.tileHeight-c.y)*r.height/c.height}));
    }
    const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    const player=()=>board()?.phase==='player' && board().mode==='browse' && !document.querySelector('#battle-announcement');
    await wait(player,'开局');
    const owner=board().units.find(u=>u.id==='p_1'),foe=board().units.find(u=>u.id==='e_0');
    tile(owner);click('#act-skills');click('[data-use-skill="toad_pact"]');
    if(board().cells.some(p=>dist(p,owner)===0))throw Error('允许占用施术者格子');
    tile([...board().cells].sort((a,b)=>dist(a,foe)-dist(b,foe))[0]);
    await wait(()=>document.querySelector('#face-confirm'),'通灵结算');
    click('#face-confirm');
    await wait(()=>player() && board().round===2,'换回合');
    const animal=()=>board().units.find(u=>u.actorId===80);
    const before=animal(),target=board().units.find(u=>u.id===foe.id),hp=target.hp;
    if(!before || before.ownerId!==owner.id || before.maxHp<2 || before.ended) throw Error('通灵兽未作为独立单位行动');
    click('#btn-tactics');click('#tactics-suspend');click('#title-cover');click('#title-resume-battle');
    await wait(player,'恢复通灵兽');
    if(JSON.stringify(before)!==JSON.stringify(animal()))throw Error('通灵兽读档不一致');
    tile(owner);click('#act-skills');
    if(!document.querySelector('[data-use-skill="toad_pact"]').disabled) throw Error('重复召唤');
    document.querySelector('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));
    document.querySelector('#game-canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));
    tile(animal());click('#act-move');
    const {STAGES}=await import('/src/data/stages.js'),{SKILLS}=await import('/src/data/skills.js');
    const {tacticalAttackCells}=await import('/src/core/tacticalAI.js');
    const map=(await(await fetch('/data/original-maps-actors.json')).json()).maps.find(m=>m.mapId===14);
    const snapshot={...board(),stage:STAGES[65],map};
    const dest=board().cells.filter(p=>dist(p,before)>0 && tacticalAttackCells(snapshot,{...before,...p},SKILLS.water_bullet)
      .some(c=>!dist(c,target))).sort((a,b)=>dist(a,target)-dist(b,target))[0];
    if(!dest)throw Error('文太没有铁炮玉射角 '+JSON.stringify([before.x,before.y,target.x,target.y]));
    tile(dest);await wait(()=>board().mode==='menu','通灵兽移动');
    click('#act-skills');click('[data-use-skill="water_bullet"]');tile(target);tile(target);
    await wait(()=>document.querySelector('#face-confirm'),'铁炮玉结算');
    const moved=dist(before,animal())>0,spent=before.chakra-animal().chakra;
    const damage=hp-board().units.find(u=>u.id===foe.id).hp;
    click('#face-confirm');
    for(let i=0;i<4 && !phases.chakra_scalpel?.has('resolve');i++) {
      await wait(()=>player() || phases.chakra_scalpel?.has('resolve'),'兜接近护卫队');
      if(!phases.chakra_scalpel?.has('resolve')) click('#btn-end-turn');
    }
    observer.disconnect();
    return {phases:Object.fromEntries(Object.entries(phases).map(([id,p])=>[id,[...p]])),moved,spent,damage};
  });
  assert(result.moved && result.spent===2 && result.damage>0,JSON.stringify(result));
  for(const id of ['toad_pact','water_bullet','chakra_scalpel']) for(const phase of ['eye','flash','cast','resolve'])
    assert(result.phases[id]?.includes(phase),JSON.stringify(result));
  return {...result,otherBeasts:await checkOtherBeasts(page,url)};
}

// These small encounters use the normal deployment, grid, combat controls, and autonomous enemy phase.
export async function checkOtherBeasts(page,url) {
  await page.goto(url);
  const results=[];
  for (const [actorId,beastId,pact,skill,enemyContract] of [
    [73,81,'slug_pact','slug_heal',false],
    [73,81,'slug_pact','slug_heal',true],
    [16,84,'weasel_pact','beheading_dance',false],
    [7,83,'hound_pact','tracking_fang',false],
    [29,82,'snake_pact','serpent_fang',true],
  ]) {
    const result=await page.evaluate(async config=>{
      const {actorId,beastId,pact,skill,enemyContract}=config;
      const {renderBattleScreen}=await import('/src/screens/battleScreen.js');
      const {preliminaryMap}=await import('/src/data/preliminaryDuel.js');
      const {STAGES}=await import('/src/data/stages.js');
      const canvas=document.querySelector('#game-canvas');
      const uiLayer=document.querySelector('#ui-layer');
      const stats={hp:450,chakra:10,attack:38,defense:20,agility:20,move:3};
      const unit=(id,x,y)=>({actorId:id,x,y,level:35,skills:['combo'],gear:[],params:stats});
      const enemyHealer=enemyContract&&skill==='slug_heal';
      const players=enemyContract ? [unit(6,enemyHealer?7:5,enemyHealer?7:9)] : [unit(actorId,5,9),unit(6,6,8)];
      const enemies=enemyContract ? [unit(actorId,7,6)] : [unit(27,7,8)];
      for(const foe of enemies) foe.fixed=true;
      const stage={...STAGES[47],id:-1,free:true,soloActorId:null,goal:'defeat',isBossBattle:false,
        playerUnits:players.map((p,slot)=>({...p,slot})),enemies,guests:[],chests:[]};
      let controller;
      const cleanup=renderBattleScreen({canvas,uiLayer,stage,mapData:preliminaryMap,gameState:{party:[],flags:{}},
        getSpeed:()=>150,setSpeed:()=>{},random:()=>.35,onRetreat:()=>{},onRestart:()=>{},onDefeat:()=>{},onVictory:()=>{},
        registerDebug:value=>{controller=value;}});
      const phases=new Map();
      const labels=[];
      const context=CanvasRenderingContext2D.prototype,fillText=context.fillText;
      context.fillText=function(value,x,...args) {
        const scene=this.canvas.closest('.skill-stage');
        if(scene?.dataset.skill==='slug_heal'&&scene.dataset.phase==='resolve'&&/^\+\d+ HP$/.test(value))labels.push({value,x});
        return fillText.call(this,value,x,...args);
      };
      const watch=new MutationObserver(()=>{
        const scene=document.querySelector('.skill-stage');
        if(scene?.dataset.skill) {
          if(!phases.has(scene.dataset.skill)) phases.set(scene.dataset.skill,new Set());
          phases.get(scene.dataset.skill).add(scene.dataset.phase);
        }
      });
      watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-phase']});
      const board=()=>controller.inspect();
      const find=(id,side)=>board().units.find(u=>u.actorId===id && (!side || u.side===side));
      const wait=async(fn,label)=>{
        const until=performance.now()+12000;
        while(!fn()) {
          if(performance.now()>until) throw Error(pact+' '+label+' '+uiLayer.innerText.slice(-450));
          await new Promise(resolve=>setTimeout(resolve,15));
        }
      };
      const ready=round=>wait(()=>board().round===round && board().phase==='player' && board().mode==='browse' && !document.querySelector('#battle-announcement'),'我方回合 '+round);
      const click=selector=>{
        const button=document.querySelector(selector);
        if(!button || button.disabled) throw Error(pact+' 按钮不可用 '+selector+' '+uiLayer.innerText.slice(-450));
        button.click();
      };
      const tile=({x,y})=>{
        const c=board().camera,r=canvas.getBoundingClientRect();
        canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+((x+.5)*c.tileWidth-c.x)*r.width/c.width,
          clientY:r.top+((y+.5)*c.tileHeight-c.y)*r.height/c.height}));
      };
      const getSkill=id=>{click('#act-skills');click('[data-use-skill="'+id+'"]');};
      const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
      try {
        await ready(1);
        if(!enemyContract) {
          tile(find(actorId,'player'));getSkill(pact);tile({x:5,y:8});
          await wait(()=>document.querySelector('#face-confirm'),'召唤落地');
          click('#face-confirm');
        }
        if(enemyHealer){
          const hurt=find(actorId,'enemy');
          tile(find(6,'player'));getSkill('combo');tile(hurt);tile(hurt);
          await wait(()=>document.querySelector('#face-confirm'),'攻击敌方施术者');
          click('#face-confirm');
        }else click('#btn-end-turn');
        await ready(2);
        const beast=find(beastId),summoner=find(actorId,enemyContract?'enemy':'player');
        if(!beast || beast.side!==summoner.side || beast.ownerId!==summoner.id || !beast.skills.includes(skill)) throw Error('通灵兽归属或技能异常 '+JSON.stringify(beast));
        let delta,target,bound;
        if(enemyHealer){
          if(summoner.hp>=summoner.maxHp)throw Error('目标不满血时才能验证敌方治疗');
          click('#btn-end-turn');await ready(3);
          delta=find(actorId,'enemy').hp-summoner.hp;
        } else if(enemyContract) {
          const before=find(6,'player').hp;
          click('#btn-end-turn');await ready(3);
          delta=before-find(6,'player').hp;
        } else {
          target=skill==='slug_heal'?find(6,'player'):find(27,'enemy');
          if(skill==='slug_heal' && target.hp>=target.maxHp) throw Error('队友没有先受到敌人的真实伤害');
          tile(beast);click('#act-move');
          const dest=board().cells.filter(p=>distance(p,beast)>0).sort((a,b)=>distance(a,target)-distance(b,target))[0];
          tile(dest);await wait(()=>board().mode==='menu','移动落脚');
          getSkill(skill);tile(target);
          if(skill!=='slug_heal')tile(target);
          await wait(()=>document.querySelector('#face-confirm'),'技能结算');
          const after=find(target.actorId,target.side);
          delta=skill==='slug_heal'?after.hp-target.hp:target.hp-after.hp;
          bound=after.bound?.turns;
        }
        const used=enemyContract&&!enemyHealer?['serpent_fang','serpent_coil'].find(id=>phases.has(id)):skill;
        return {actorId,beastId,pact,used,delta,bound,enemyHealer,moved:distance(find(beastId),beast)>0,
          recoveryAtTarget:labels.some(l=>l.x>120&&l.value==='+'+delta+' HP'),
          casts:[pact,used].map(id=>[id,[...(phases.get(id)??[])]])};
      } finally {watch.disconnect();context.fillText=fillText;cleanup();}
    },{actorId,beastId,pact,skill,enemyContract});
    assert((result.enemyHealer||result.moved) && result.delta>0,JSON.stringify(result));
    if(skill==='slug_heal')assert(result.recoveryAtTarget,JSON.stringify(result));
    if(skill==='tracking_fang') assert(result.bound>0,JSON.stringify(result));
    for(const [,phases] of result.casts) for(const phase of ['eye','flash','cast','resolve']) assert(phases.includes(phase),JSON.stringify(result));
    results.push(result);
  }
  return results;
}
