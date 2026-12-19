import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function checkBeastInsect(page,url,output) {
  const issues=[];
  page.on('console',entry=>{if(entry.type()==='error')issues.push(entry.text());});
  page.on('pageerror',error=>issues.push(error.message));
  page.on('response',response=>{if(response.status()===404)issues.push(response.url());});
  if (output) await mkdir(output,{recursive:true});
  const photo=async name=>{if(output)await page.screenshot({path:join(output,name+'.png')});};
  await page.addInitScript(()=>{Math.random=()=>.35;});
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed','getSpeed: () => 150')});
  });
  const chapters={},storyHits={};
  for (const id of [48,59,72]) {
    await page.goto(url+'/?trial='+id+'&debug=1');
    await page.locator('#briefing-root').click();await page.locator('#bf-start').click();await page.locator('#story-skip').click();
    await page.waitForFunction(()=>window.konohaDebug?.inspect().battle?.mode==='browse' && !document.querySelector('#battle-announcement'));
    chapters[id]=await page.evaluate(()=>{
      const b=window.konohaDebug.inspect().battle,p=b.units[0],c=b.camera,canvas=document.querySelector('#game-canvas'),r=canvas.getBoundingClientRect();
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+((p.x+.5)*c.tileWidth-c.x)*r.width/c.width,clientY:r.top+((p.y+.5)*c.tileHeight-c.y)*r.height/c.height}));
      document.querySelector('#act-skills').click();
      return [...document.querySelectorAll('[data-use-skill]')].map(button=>button.dataset.useSkill);
    });
    await photo('Ch'+(id-11)+'-技能栏');
    if (id!==72) {
      storyHits[id]=await page.evaluate(async id=>{
        const inspect=()=>window.konohaDebug.inspect().battle;
        const wait=async fn=>{
          const deadline=performance.now()+12000;
          while(!fn()){
            if(performance.now()>deadline)throw Error('虫术实战 '+id+' '+inspect().mode);
            await new Promise(r=>setTimeout(r,12));
          }
        };
        const button=selector=>{
          const el=document.querySelector(selector);
          if(!el || el.disabled)throw Error('技能不可用 '+selector);
          el.click();
        };
        const tile=({x,y})=>{
          const c=inspect().camera,canvas=document.querySelector('#game-canvas'),r=canvas.getBoundingClientRect();
          canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+((x+.5)*c.tileWidth-c.x)*r.width/c.width,clientY:r.top+((y+.5)*c.tileHeight-c.y)*r.height/c.height}));
        };
        const tracking=id===59;
        const target=inspect().units.find(u=>u.actorId===(tracking?35:17));
        button('#sk-close');button('#act-move');tile(tracking?{x:3,y:12}:{x:5,y:8});
        await wait(()=>inspect().mode==='menu');
        button('#act-skills');button('[data-use-skill="'+(tracking?'female_insect_trace':'insect_plug')+'"]');
        tile(target);tile(target);await wait(()=>document.querySelector('#face-confirm'));
        const after=inspect(),hit=after.units.find(u=>u.id===target.id),master=after.units.find(u=>u.actorId===15);
        return {hp:hit.maxHp,masterHp:master?.maxHp,damage:target.hp-hit.hp,seal:Boolean(hit.insectSeal),
          tracked:Boolean(hit.insectTrace && master?.insectTrace && after.tactical?.threadRevealed)};
      },id);
    }
  }
  assert(storyHits[48].seal && storyHits[48].damage>0,JSON.stringify(storyHits[48]));
  assert(storyHits[59].tracked && storyHits[59].hp>=380 && storyHits[59].masterHp>=640,JSON.stringify(storyHits[59]));
  const hive=['parasitic_insects','insect_double','female_insect_trace','insect_plug','insect_sphere'];
  for(const id of [48,59])for(const skill of hive)assert(chapters[id].includes(skill),[id,skill]);
  assert(chapters[72].includes('two_headed_wolf')&&!chapters[72].includes('wolf_fang'));
  await page.goto(url+'/?debug=1');
  await page.evaluate(async()=>{
    const {renderBattleScreen}=await import('/src/screens/battleScreen.js');
    const {preliminaryMap}=await import('/src/data/preliminaryDuel.js');
    const {STAGES}=await import('/src/data/stages.js');
    const {ACTORS}=await import('/src/data/actors.js');
    const {computeStatsAtLevel}=await import('/src/core/growth.js');
    const {computeMoveRange,effectiveAttack}=await import('/src/core/combatRules.js');
    const canvas=document.querySelector('#game-canvas'),uiLayer=document.querySelector('#ui-layer');
    const captures={},paths=new Set(),drawing=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args) {
      const result=drawing.call(this,image,...args);
      const scene=this.canvas.closest('.skill-stage'),id=scene?.dataset.skill;
      if (this.canvas.id==='cutscene-canvas' && scene?.dataset.phase==='resolve') {
        if (image.src) paths.add(id+' '+new URL(image.src).pathname);
        if (id==='two_headed_wolf' && image.src?.endsWith('/double-wolf.png') ||
           id==='four_legs' && image.src?.endsWith('/four-legs.png') ||
           ['fang_over_fang','insect_sphere','wolf_fang'].includes(id) && scene.dataset.impact==='1' && !captures[id]) {
          const art=this.canvas;
          requestAnimationFrame(()=>{captures[id]=art.toDataURL('image/png').split(',')[1];});
        }
      }
      return result;
    };
    const stats={hp:900,chakra:20,attack:43,defense:23,agility:20,move:3};
    const body=(actorId,x,y,slot)=>({actorId,x,y,slot,level:35,skills:['combo'],gear:[],params:stats});
    const gameState={party:[],flags:{}};
    let controller,cleanup,stage,saved;
    const b=()=>controller.inspect();
    const unit=(id,side)=>b().units.find(u=>u.actorId===id && (!side || u.side===side) && u.hp>0);
    const el=s=>document.querySelector(s);
    const wait=async(fn,context)=>{
      const until=performance.now()+13000;
      while(!fn()) {
        if(performance.now()>until)throw Error(context+' '+b().mode+' '+uiLayer.innerText.slice(-420));
        await new Promise(r=>setTimeout(r,10));
      }
    };
    const click=s=>{const n=el(s);if(!n||n.disabled)throw Error(s+' unavailable '+uiLayer.innerText.slice(-450));n.click();};
    const ready=()=>wait(()=>b().mode==='browse' && !el('#battle-announcement'),'turn');
    const tile=({x,y})=>{const c=b().camera,r=canvas.getBoundingClientRect();canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,
      clientX:r.left+((x+.5)*c.tileWidth-c.x)*r.width/c.width,clientY:r.top+((y+.5)*c.tileHeight-c.y)*r.height/c.height}));};
    const mount=async(player,resume=false)=>{
      cleanup?.();
      if (!resume) {
        const players=player===8?[body(8,5,9,0),body(6,4,10,1)]:[body(9,5,9,0),body(6,4,10,1)];
        players[0].params=computeStatsAtLevel(ACTORS[player],35);
        const opponent=body(player===8?17:8,7,9,0);
        if (player===9) opponent.params={...opponent.params,chakra:12};
        stage={...STAGES[47],id:-1,free:true,hotseatPvp:true,soloActorId:null,goal:'defeat',isBossBattle:false,
          playerUnits:players,enemies:[opponent,body(27,8,9,1)],guests:[],chests:[]};
      }
      cleanup=renderBattleScreen({canvas,uiLayer,stage,mapData:preliminaryMap,gameState,resume:resume?saved:null,
        getSpeed:()=>document.querySelector('.skill-stage[data-phase="resolve"]')?2:100,setSpeed:()=>{},random:()=>.35,onSuspend:s=>{saved=JSON.parse(JSON.stringify(s));},onRetreat:()=>{},onRestart:()=>{},onDefeat:()=>{},onVictory:()=>{},
        registerDebug:v=>{controller=v;}});
      await ready();
    };
    const open=(actor,side)=>{tile(unit(actor,side));click('#act-skills');};
    const move=async(actor,destination)=>{
      tile(unit(actor));click('#act-move');tile(destination);
      await wait(()=>b().mode==='menu','move');click('#act-skills');
    };
    const cast=async(id,target)=>{
      click('[data-use-skill="'+id+'"]');
      if(target){tile(target);if(id==='insect_double')click('[data-clone-choice="no"]');else tile(target);}
      await wait(()=>el('#face-confirm'),'resolve '+id);click('#face-confirm');
      await wait(()=>b().mode==='browse','return '+id);
    };
    const next=async(side='player')=>{
      do {
        const before=b().phase;
        click('#btn-end-turn');
        await wait(()=>b().phase!==before && b().mode==='browse' && !el('#battle-announcement'),'phase');
      }while(b().phase!==side);
    };
    const save=()=>{click('#btn-tactics');click('#tactics-suspend');return saved;};
    const refill=async actor=>{
      tile(unit(actor));click('#act-chakra');
      while(!el('#ch-inc').disabled)click('#ch-inc');
      click('#ch-ok');click('#face-confirm');await ready();
    };
    const stance=snapshot=>{
      const kiba=snapshot.units.find(u=>u.actorId===8),board={...snapshot,stage,map:preliminaryMap,fieldEffects:[]};
      const normal={...kiba,fourLegTurns:0};
      return [normal,kiba].map(u=>({attack:effectiveAttack(u),reach:Math.max(...computeMoveRange(board,u).map(c=>Math.abs(c.x-u.x)+Math.abs(c.y-u.y)))}));
    };
    window.bugDogTest={b,unit,mount,open,move,cast,next,save,refill,stance,click,tile,ready,captures,paths};
  });
  const result=await page.evaluate(async()=>{
    const t=window.bugDogTest;await t.mount(8);t.open(8);
    const button=document.querySelector('[data-use-skill="fang_over_fang"]');
    const reason=button.disabled && button.innerText.includes('需赤丸处于兽人分身状态');
    await t.cast('four_legs');const four=t.unit(8),stance=t.stance(t.save());await t.mount(8,true);await t.next();
    t.open(8);await t.cast('beast_clone');const dog=t.unit(87);await t.next();
    t.open(8);const target=t.unit(17);await t.cast('fang_over_fang',target);
    return {reason,four:four.fourLegTurns,stance,dog,dmg:target.hp-t.unit(17).hp,chakra:t.unit(8).chakra};
  });
  assert(result.reason && result.four===3 && result.dog.visualActorId===8 && result.dmg>0,JSON.stringify(result));
  assert.deepEqual(result.stance,[{attack:44,reach:3},{attack:55,reach:4}]);
  assert.equal(result.chakra,0);
  await photo('兽人分身-牙通牙');
  const fusion=await page.evaluate(async()=>{
    const t=window.bugDogTest;await t.next();await t.refill(8);await t.next();
    t.open(8);await t.cast('dynamic_mark',t.unit(17));const mark=structuredClone(t.unit(17).scentMark);
    await t.next();await t.refill(8);
    await t.next();t.open(8);await t.cast('two_headed_wolf');const form=t.unit(8),absent=!t.unit(87);
    const save=t.save();await t.mount(8,true);const after=t.unit(8);return {mark,form,absent,resumed:after.mergedDogId,saved:save.units.find(u=>u.actorId===8)?.mergedDog?.id};
  });
  assert(fusion.mark && fusion.absent && fusion.form.skills.includes('wolf_bite') && !fusion.form.skills.includes('combo') && fusion.form.mergedDogId===fusion.saved && fusion.resumed===fusion.saved,JSON.stringify(fusion));
  assert.equal(fusion.form.chakra,4);
  await photo('双头狼-中断恢复');
  const pierce=await page.evaluate(async()=>{
    const t=window.bugDogTest;await t.next();t.open(8);const a=t.unit(17),b=t.unit(27);
    await t.cast('wolf_fang',a);const d=[a.hp-t.unit(17).hp,b.hp-t.unit(27).hp];
    return {d,dog:t.unit(87),kiba:t.unit(8)};
  });
  assert(pierce.d[0]>pierce.d[1]&&pierce.d[1]>0&&pierce.dog.id===result.dog.id&&pierce.dog.hp===result.dog.hp&&pierce.dog.visualActorId===87&&pierce.kiba.skills.includes('tunneling_fang')&&!pierce.kiba.skills.includes('wolf_fang'),JSON.stringify(pierce));
  const bite=await page.evaluate(async()=>{
    const t=window.bugDogTest;await t.mount(8,true);await t.next();
    const before=t.unit(17);await t.move(8,{x:6,y:9});await t.cast('wolf_bite',before);
    const damage=before.hp-t.unit(17).hp;
    await t.next();t.open(8);await t.cast('release_wolf');const manual=t.unit(87);
    await t.mount(8,true);await t.next();await t.next();await t.next();
    return {damage,manual,returned:t.unit(87),kiba:t.unit(8)};
  });
  assert(bite.damage>0 && [bite.returned,bite.manual].every(dog=>dog.id===result.dog.id && dog.visualActorId===87) && !bite.kiba.mergedDogId,JSON.stringify(bite));
  const bugs=await page.evaluate(async()=>{
    const t=window.bugDogTest;await t.mount(9);t.open(9);
    const menu=[...document.querySelectorAll('[data-use-skill]')].map(button=>button.dataset.useSkill);
    await t.cast('insect_double',{x:6,y:9});
    const lure=t.b().units.find(u=>u.insectLure);await t.next('enemy');const kiba=t.unit(8),owner=t.unit(9);
    t.open(8);await t.cast('combo',lure);const retaliation={hp:kiba.hp-t.unit(8).hp,chakra:kiba.chakra-t.unit(8).chakra,returned:t.unit(9).chakra-owner.chakra};
    await t.next();t.open(9);await t.cast('female_insect_trace',t.unit(8));const trace=structuredClone(t.unit(8).insectTrace);
    await t.next();t.open(9);const before=[t.unit(8),t.unit(27)];await t.cast('insect_sphere',before[0]);
    const damage=before.map(u=>u.hp-t.unit(u.actorId).hp),drain=before.map(u=>u.chakra-t.unit(u.actorId).chakra),down=before.map(u=>t.unit(u.actorId).defenseDown?.pct);
    await t.next();t.open(9);await t.cast('insect_plug',t.unit(8));await t.next('enemy');t.open(8);
    const buttons=[...document.querySelectorAll('[data-use-skill]')];const sealed=buttons.filter(el=>el.innerText.includes('虫塞封住查克拉通道')).map(el=>[el.dataset.useSkill,el.disabled]);
    const initial=t.unit(8);await t.cast('tunneling_fang',t.unit(9));const paid=initial.chakra-t.unit(8).chakra;
    await t.next();t.open(9);await t.cast('insect_plug',t.unit(8));await t.next('enemy');t.open(8);
    const last=t.unit(8);await t.cast('tunneling_fang',t.unit(9));const backlash=last.hp-t.unit(8).hp;
    await t.next();t.open(9);const host=t.unit(8);await t.cast('parasitic_insects',host);
    return {menu,lure:lure.id,retaliation,trace,damage,drain,down,sealed,paid,backlash,parasitic:host.hp-t.unit(8).hp};
  });
  assert(hive.every(id=>bugs.menu.includes(id)) && bugs.retaliation.hp>0&&bugs.retaliation.chakra===2&&bugs.retaliation.returned===2&&bugs.trace&&bugs.damage.every(d=>d>0)&&bugs.drain[0]===3&&bugs.drain[1]===2&&bugs.down.every(v=>v===.25),JSON.stringify(bugs));
  assert(bugs.paid===3 && bugs.backlash===8 && bugs.parasitic>0,JSON.stringify(bugs));
  assert(bugs.sealed.length>0 && bugs.sealed.every(([,disabled])=>disabled),'虫塞必须实际禁用技能');
  await photo('虫塞-封住忍术');
  const {captures,paths}=await page.evaluate(()=>({captures:window.bugDogTest.captures,paths:[...window.bugDogTest.paths]}));
  assert(['fang_over_fang','four_legs','two_headed_wolf','insect_sphere','wolf_fang'].every(id=>captures[id]),'须捕获合体、双人旋转和虫术实伤帧');
  assert(paths.some(p=>p.startsWith('two_headed_wolf ') && p.endsWith('/double-wolf.png')) && paths.some(p=>p.startsWith('four_legs ') && p.endsWith('/four-legs.png')),JSON.stringify(paths));
  for (const [id,image] of Object.entries(captures)) if(output) await writeFile(join(output,id+'-战斗特写.png'),Buffer.from(image,'base64'));
  assert.deepEqual(issues,[]);
  return {chapters,storyHits,kiba:result,wolf:fusion,pierce:pierce.d,bite:bite.damage,shino:bugs};
}
