import assert from 'node:assert/strict';
import { withRound4Page } from './browser-runtime.mjs';
import { SFX_CUE_MAP } from '../src/data/sfxManifest.js';

async function prepare(page,url) {
  await page.route('**/src/main.js*',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto(url);
  await page.mouse.click(8,8);
  await page.evaluate(async()=>{
    const {audio}=await import('/src/core/audio.js');
    const {renderBattleScreen}=await import('/src/screens/battleScreen.js');
    const {createBattleUnits}=await import('/src/screens/battleDeployment.js');
    const {ACTORS}=await import('/src/data/actors.js');
    const {invasionMaps,invasionStages}=await import('/src/data/invasionChapters.js');
    const {OST_TRACKS}=await import('/src/data/soundtrackManifest.js');
    const {battleCueForStage}=await import('/src/screens/battleAudio.js');
    const canvas=document.querySelector('#game-canvas');
    const original=audio.playSfx.bind(audio);
    const state=window.combatTest={};
    for (const [media,channel] of [[audio.bgm,'map'],[audio.sceneCue,'scene']]) {
      media.addEventListener('playing',()=>state.music.push([channel,media.getAttribute('src')]));
    }
    audio.playSfx=key=>{
      const media=original(key);
      if (media) {
        const call={key,src:media.getAttribute('src'),played:false};
        state.sounds.push(call);
        media.addEventListener('playing',()=>{call.played=true;},{once:true});
      }
      return media;
    };
    state.mount=({players=[],enemies=[],rock,tree,roof=false,hotseat=false,saved={},tactical={}})=>{
      state.close?.();
      audio.stopSfx();
      state.sounds=[];state.music=[];
      const spawn=([actorId,x,y],slot)=>({actorId,x,y,slot,level:35,skills:ACTORS[actorId].initialSkills,params:{hp:850,chakra:20,move:4}});
      const stage=roof?invasionStages[0]:{free:true,hotseatPvp:hotseat,mapId:1,mapImage:'./assets/art/map-1.webp',
        bgm:OST_TRACKS[6].file,playerUnits:players.map(spawn),enemies:enemies.map(spawn),chests:[]};
      state.mapTrack='./assets/audio/'+stage.bgm;
      state.sceneTrack='./assets/audio/'+battleCueForStage(stage.id);
      const map=roof?invasionMaps[0]:{width:6,height:4,terrainRows:Array.from({length:4},()=>Array(6).fill(0))};
      if (rock) map.terrainRows[rock[1]][rock[0]]=7;
      const gameState={party:[],flags:{}};
      const units=createBattleUnits(stage,gameState).map(unit=>({...unit,...saved[unit.id]}));
      const resume={round:1,mode:'browse',units,fieldEffects:[],roundEventsShown:[],crisisTriggered:[]};
      if (roof) resume.tactical={roofLayout:2,phase:0,hits:0,charges:{},units:{},openedWood:true,
        obstacles:tree?[{x:tree[0],y:tree[1],kind:'tree',hp:80}]:[],...tactical};
      state.close=renderBattleScreen({uiLayer:document.querySelector('#ui-layer'),canvas,mapData:map,gameState,stage,resume,
        getSpeed:()=>2,setSpeed:()=>{},onVictory:()=>{},onDefeat:()=>{},onRestart:()=>{},onRetreat:()=>{},
        random:()=>.5,registerDebug:debug=>{state.debug=debug;}});
    };
    state.clickCell=(x,y)=>{
      const c=state.debug.inspect().camera,r=canvas.getBoundingClientRect();
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,
        clientX:r.left+((x+.5)*c.tileWidth-c.x)*r.width/c.width,
        clientY:r.top+((y+.5)*c.tileHeight-c.y)*r.height/c.height}));
    };
    state.audio=audio;
  });
}

async function exercise(page,url) {
  await prepare(page,url);
  const mount=async options=>{
    await page.evaluate(options=>window.combatTest.mount(options),options);
    await page.waitForFunction(()=>window.combatTest.debug.inspect().mapReady && !window.combatTest.audio.bgm.paused);
  };
  const inspect=()=>page.evaluate(()=>window.combatTest.debug.inspect());
  const cell=(x,y)=>page.evaluate(([x,y])=>window.combatTest.clickCell(x,y),[x,y]);
  const press=selector=>page.locator(selector).evaluate(b=>{if(b.disabled)throw Error('禁用 '+b.textContent);b.click();});
  const menu=async(x,y)=>{await cell(x,y);await press('#act-skills');};
  const skill=async(x,y,id)=>{
    await menu(x,y);
    await press('[data-use-skill="'+id+'"]');
    if(await page.locator('#chain-skip').count())await press('#chain-skip');
  };
  const restored=async()=>{
    await page.waitForFunction(()=>document.querySelector('#face-confirm') &&
      !window.combatTest.audio.activeSceneCue && !window.combatTest.audio.bgm.paused && window.combatTest.audio.sceneCue.paused &&
      window.combatTest.music.some(([channel,src])=>channel==='scene' && src===window.combatTest.sceneTrack) &&
      window.combatTest.music.at(-1)?.[0]==='map' && window.combatTest.music.at(-1)[1]===window.combatTest.mapTrack);
  };
  const sounds=async(expected)=>{
    await page.waitForFunction(expected=>{
      const played=window.combatTest.sounds.filter(e=>e.played).map(e=>e.key);
      return expected.every((key,i)=>played.filter(v=>v===key).length>=expected.slice(0,i+1).filter(v=>v===key).length);
    },expected);
    const played=await page.evaluate(()=>window.combatTest.sounds.filter(e=>e.played && e.key!=='confirm'));
    assert.deepEqual(played.map(e=>e.key),expected);
    assert.deepEqual(played.map(e=>e.src),expected.map(key=>'./assets/audio/'+SFX_CUE_MAP[key]));
  };
  const canAim=(state,x,y)=>state.cells.some(p=>p.x===x && p.y===y);

  for (const [actor,id] of [[90,'water_dragon'],[93,'tree_bind']]) {
    for (const rock of [[2,1],null]) {
      await mount({players:[[actor,1,1]],enemies:[[29,4,1]],rock});
      await skill(1,1,id);
      assert.equal(canAim(await inspect(),4,1),!rock,id);
      if(rock) {
        await cell(4,1);await cell(4,1);
        assert.equal((await inspect()).mode,'target');
      }
    }
  }
  console.log('PASS 自由战实际选格：扉间、红在岩块后无法出手，空旷时均可对准目标');

  for (const [enma,saved,foe,available] of [
    [null,{},[91,1,0],false],[[91,3,2],{},[29,5,1],false],[[91,1,2],{p_slot_1:{hp:0}},[29,5,1],false],
    [[91,1,2],{},[29,5,1],true]]) {
    await mount({players:[[88,1,1],...(enma?[enma]:[])],enemies:[foe],saved});
    await menu(1,1);
    assert.equal(await page.locator('[data-use-skill="adamant_staff"]').isEnabled(),available);
  }
  console.log('PASS 日斩菜单：敌侧、远离、阵亡均禁用，如意棒仅在同侧存活猿魔邻接时启用');

  await mount({players:[[88,2,2],[90,1,1]],enemies:[[93,4,1]],hotseat:true});
  await skill(2,2,'earth_wall');await cell(2,1);
  await restored();await sounds(['earth']);await press('#face-confirm');
  const next=async(side,round)=>{
    await press('#btn-end-turn');
    await page.waitForFunction(([side,round])=>{
      const b=window.combatTest.debug.inspect();
      return b.phase===side && b.mode==='browse' && b.round===round;
    },[side,round]);
  };
  for (const [x,id,target,side] of [[1,'water_dragon',4,'player'],[4,'tree_bind',1,'enemy']]) {
    await cell(x,1);await press('#act-move');
    assert(!canAim(await inspect(),2,1),'双方移动均不能停在土墙');
    await page.keyboard.press('x');await press('#act-skills');await press('[data-use-skill="'+id+'"]');
    assert(!canAim(await inspect(),target,1),side+'不能隔墙施术');
    await page.keyboard.press('x');
    for (let i=0;i<3 && (await inspect()).mode!=='browse';i++) await page.keyboard.press('x');
    assert.equal((await inspect()).mode,'browse');
    await next(side==='player'?'enemy':'player',side==='player'?1:2);
  }
  assert.equal((await inspect()).fieldEffects[0].remaining,1);
  await next('enemy',2);await next('player',3);
  assert.equal((await inspect()).fieldEffects.length,0);
  await skill(1,1,'water_dragon');assert(canAim(await inspect(),4,1));
  console.log('PASS 双人同屏施放土流壁：双方移动与视线受阻，两回合后恢复，破土音和地图 BGM 均实播');

  for (const [id,hitTree,expected] of [
    ['fire_dragon_flame',true,['fire','logBounce']],['adamant_staff',true,['transform','heavyHit']],
    ['fire_dragon_flame',false,['fire','fire']],['adamant_staff',false,['transform','heavyHit']]]) {
    await mount({roof:true,tree:hitTree?[7,10]:null,saved:hitTree?{}:{e_1:{x:7,y:10}}});
    await skill(7,11,id);await cell(7,10);
    if(!hitTree)await cell(7,10);
    await restored();await sounds(expected);
    const state=await inspect();
    if(hitTree) assert.equal(state.tactical.obstacles[0]?.hp??0,id==='adamant_staff'?0:40);
    else assert(state.units.find(u=>u.id==='e_1').hp<680);
  }
  console.log('PASS 屋顶 161 火焰、如意棒各击巨木与人物，四种场景检查实际音频播放、耐久或血量、地图曲恢复');

  for(const [actor,id,expected,status] of [
    [90,'water_wall',['waterSplash'],'waterWallUntil'],[91,'enma_guard',['transform'],'guardUntil']]) {
    await mount({players:[[actor,1,1]],enemies:[[29,4,1]]});
    await skill(1,1,id);await restored();await sounds(expected);
    assert.equal((await inspect()).units[0][status],2);
  }
  console.log('PASS 水阵壁、护主各实播一次，状态生效且演出结束后地图曲续播');

  for(const [actor,id,expected] of [
    [88,'reaper_seal',['bind','barrier']],[92,'chakra_blades',['blade','blade']],
    [9,'insect_plug',['insects','insects']],[9,'insect_sphere',['insects','insects']],
    [90,'darkness',['bind']],[75,'spider_bow',['throwSingle','pierce']],
    [79,'finger_bullets',['senbon','senbon','pierce','senbon','pierce','pierce']]]) {
    const saved=id==='spider_bow'?{p_slot_0:{skills:['spider_bow'],battleForm:'curse-75'}}:{};
    await mount({players:[[actor,1,1]],enemies:[[29,2,1]],saved});
    await skill(1,1,id);await cell(2,1);await cell(2,1);
    await restored();await sounds(expected);
  }
  // A seal on returning to the field (the end of a regular defensive buff) has a real cue too.
  await mount({players:[[11,1,1]],enemies:[[29,4,1]]});
  await skill(1,1,'byakugan');await restored();
  assert((await page.evaluate(()=>window.combatTest.sounds)).some(c=>c.key==='bind' && c.played));
  console.log('PASS 尸鬼封尽、飞燕双刀、虫塞、虫玉、黑暗行、蜘蛛战弓与十指穿弹实际音效；回图结印音已播放');
}

for (const viewport of [{width:320,height:568},{width:390,height:844},{width:1024,height:768}]) {
  await withRound4Page(viewport,exercise);
  console.log('PASS',viewport.width+'×'+viewport.height,'console.error=0 pageerror=0 HTTP错误=0');
}
