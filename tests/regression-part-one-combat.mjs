import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Preset adjacent combatants use normal late-campaign deployment and battle controls.
// Local two-player mode allows us to choose the opponent's move into a trap or counter.
async function install(page,url){
  await page.goto(url+'/?trial=75&debug=1');
  await page.evaluate(async()=>{
    const {renderBattleScreen}=await import('/src/screens/battleScreen.js');
    const {preliminaryMap}=await import('/src/data/preliminaryDuel.js');
    const {STAGES}=await import('/src/data/stages.js');
    const canvas=document.querySelector('#game-canvas'),uiLayer=document.querySelector('#ui-layer');
    let controller,cleanup,roll=.40;
    const state=()=>controller.inspect();
    const $=s=>document.querySelector(s);
    const describe=()=>[state().phase,state().mode,uiLayer.innerText.slice(-210)].join(' ');
    const wait=async(fn,label)=>{
      const until=performance.now()+8000;
      while(!fn()){
        if(performance.now()>until)throw Error(label+' '+describe());
        await new Promise(done=>setTimeout(done,12));
      }
    };
    const button=s=>{
      const node=$(s);
      if(!node||node.disabled)throw Error('按钮不可用 '+s+' '+describe());
      node.click();
    };
    const tile=({x,y})=>{
      const rect=canvas.getBoundingClientRect(),c=state().camera;
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.left+((x+.5)*c.tileWidth-c.x)*rect.width/c.width,
        clientY:rect.top+((y+.5)*c.tileHeight-c.y)*rect.height/c.height}));
    };
    const unit=side=>state().units.find(u=>u.side===side&&!u.isClone);
    const ready=side=>wait(()=>state().phase===side&&state().mode==='browse'&&!$('#battle-announcement'),'回合 '+side);
    const mount=async([actorId,foeId,gap=1,initialRoll=.4])=>{
      cleanup?.();roll=initialRoll;$('#modal-layer').replaceChildren();$('#modal-layer').hidden=true;
      const fighter=(id,x)=>({actorId:id,x,y:9,slot:0,level:35,params:{hp:650,chakra:24,move:4},gear:[]});
      const stage={...STAGES[47],id:-7,exam:null,free:true,hotseatPvp:true,isBossBattle:false,soloActorId:null,goal:'defeat',chests:[],
        playerUnits:[fighter(actorId,5)],enemies:[fighter(foeId,5+gap)],guests:[]};
      cleanup=renderBattleScreen({stage,mapData:preliminaryMap,gameState:{party:[],flags:{}},canvas,uiLayer,random:()=>roll,getSpeed:()=>75,
        setSpeed:()=>{},onRetreat:()=>{},onRestart:()=>{},onVictory:()=>{},onDefeat:()=>{},registerDebug:d=>controller=d});
      await ready('player');return state();
    };
    const menu=async(side='player')=>{
      if(state().mode==='skillList')return;
      if(!['menu','skillList'].includes(state().mode)){await ready(side);tile(unit(side));}
      button('#act-skills');
    };
    const rows=()=>Object.fromEntries([...uiLayer.querySelectorAll('[data-use-skill]')].map(b=>[b.dataset.useSkill,{disabled:b.disabled,text:b.innerText}]));
    const cast=async([id,where,side='player'])=>{
      await menu(side);button('[data-use-skill="'+id+'"]');
      $('#chain-skip')?.click();
      if(state().mode==='target'){
        const point=where&&typeof where==='object'?where:unit(where??(side==='player'?'enemy':'player'));
        tile(point);if(state().mode==='target'||state().mode==='forecast')tile(point);
      }
      await wait(()=>$('#face-confirm'),'结算 '+id);
      return state();
    };
    const finish=async(next='player')=>{
      button('#face-confirm');
      for(let attempt=0;attempt<3;attempt++){
        await wait(()=>state().mode==='browse'&&!$('#battle-announcement'),'切换行动方');
        const side=state().phase;
        if(side===next&&!unit(side).ended)return state();
        button('#btn-end-turn');
        await wait(()=>state().phase!==side,'结束 '+side);
      }
      await ready(next);return state();
    };
    const moves=async(side='player')=>{
      if(state().mode==='skillList')button('#sk-close');
      if(state().mode==='browse'){await ready(side);tile(unit(side));}
      button('#act-move');return state().cells;
    };
    const cancel=()=>canvas.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));
    const enemyInto=async(point)=>{
      await moves('enemy');tile(point);await wait(()=>state().mode==='menu','敌方落脚');
      const s=state();button('#act-end');if($('#face-confirm'))button('#face-confirm');
      await wait(()=>state().mode==='browse'&&!$('#battle-announcement'),'敌方待机');
      if(state().phase==='enemy')button('#btn-end-turn');await ready('player');return s;
    };
    window.partOneUI={mount,cast,finish,rows:async side=>{await menu(side);return rows();},moves,cancel,state,enemyInto,dispose:()=>cleanup?.()};
  });
}

export async function checkPartOneCombat(page,url,folder) {
  const notes=[],frames=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  if(folder)await mkdir(folder,{recursive:true});
  await install(page,url);
  const run=(method,arg)=>page.evaluate(([m,a])=>window.partOneUI[m](a),[method,arg]);
  const cast=(id,where,side)=>run('cast',[id,where,side]);
  const target=(s,side='player')=>s.units.find(u=>u.side===side&&!u.isClone);
  const done=(side='player')=>run('finish',side);
  const mark=async(label)=>{
    if(!folder)return;
    const file=String(frames.length+1).padStart(2,'0')+'.png';
    await page.locator('#stage-viewport').screenshot({path:join(folder,file)});frames.push({label,file});
  };
  const note=s=>{notes.push(s);console.log('第一部战术实测',s);};
  try {
    await run('mount',[6,27]);
    let menu=await run('rows');
    assert(!menu.spinach_pill.disabled&&menu.curry_pill.disabled&&menu.chili_pill.disabled);
    await mark('丁次 · 药丸顺序');
    let s=await cast('spinach_pill');assert(target(s).attackBuff?.pct>0);await done();
    menu=await run('rows');assert(menu.spinach_pill.disabled&&!menu.curry_pill.disabled);
    await cast('curry_pill');await done();menu=await run('rows');assert(!menu.super_expansion.disabled&&!menu.chili_pill.disabled);
    const before=target(await run('state'));s=await cast('chili_pill');
    assert.equal(before.hp-target(s).hp,Math.ceil(before.maxHp*.2));await mark('丁次 · 蝶翼显形');await done();
    menu=await run('rows');assert(!menu.butterfly_bomb.disabled);const hp=target(await run('state'),'enemy').hp;
    s=await cast('butterfly_bomb');assert(target(s,'enemy').hp<hp);note('三色药丸依序服用、蝶化扣血与蝶弹爆击命中');

    for(const [first,last] of [['sand_coffin','sand_burial'],['sand_tsunami','giant_sand_burial'],['shadow_possession','shadow_strangle'],['clematis_vine','clematis']]){
      const actor=first.startsWith('sand')?14:first.startsWith('shadow')?5:79;
      await run('mount',[actor,27]);menu=await run('rows');
      if(actor===79&&!menu[first]){await cast('sound_seal_two');await done();menu=await run('rows');}
      assert(menu[last]?.disabled,last+' 控制前必须置灰');await mark(menu[last].text+' · 前置检查');
      s=await cast(first);assert.equal(target(s,'enemy').bound?.skill,first,first+' 真实约束来源');
      await done();menu=await run('rows');assert.equal(menu[last]?.disabled,false,last+' 控制后可用');
      const injured=target(await run('state'),'enemy').hp;s=await cast(last);assert(target(s,'enemy').hp<injured);
      note(first+' → '+last+' 前置、命中及实际扣血');
    }
    await run('mount',[11,27]);await cast('rotation');await done('enemy');
    const guarding=await run('state');s=await cast('combo','player','enemy');
    const mitigated=target(guarding).hp-target(s).hp,reflected=target(guarding,'enemy').hp-target(s,'enemy').hp;
    assert(mitigated>0&&reflected>0);await mark('宁次 · 回天反伤');
    await run('mount',[11,27]);
    await page.locator('#btn-end-turn').click();s=await cast('combo','player','enemy');
    const regular=target(guarding).maxHp-target(s).hp;
    assert(regular>mitigated);note('回天：同一普攻 '+regular+' → '+mitigated+'，反伤 '+reflected);

    await run('mount',[12,27]);const range=(await run('moves')).length;await run('cancel');
    menu=await run('rows');assert(menu.front_lotus.disabled&&menu.hidden_lotus.disabled);
    await cast('remove_weights');await done();const expanded=(await run('moves')).length;assert(expanded>range);await run('cancel');
    await cast('eight_gates');await done();menu=await run('rows');
    assert(!menu.front_lotus.disabled&&menu.hidden_lotus.disabled);await mark('小李 · 开门解锁表莲华');
    await cast('eight_gates');await done();await cast('eight_gates');await done();menu=await run('rows');
    assert(!menu.hidden_lotus.disabled);const lg=target(await run('state'),'enemy').hp;
    s=await cast('hidden_lotus');assert(target(s,'enemy').hp<lg);note('卸重扩大移动范围，开门开放表莲华、生门开放里莲华');

    await run('mount',[4,27,2,.999]);await cast('hair_snare',{x:6,y:9});await done('enemy');
    s=await run('enemyInto',{x:6,y:9});assert.equal(target(s,'enemy').bound?.skill,'hair_snare');
    s=await cast('mind_transfer');assert.equal(target(s,'enemy').bound?.skill,'mind_transfer');
    await mark('井野 · 踩中发束后心转身命中');note('布下空格发束、敌人走入、最高随机检定下心转身命中');

    await run('mount',[7,27]);menu=await run('rows');assert(menu.chidori.disabled);
    await cast('sharingan');await done();menu=await run('rows');assert(!menu.chidori.disabled);
    s=await cast('chidori');assert(target(s,'enemy').hp<target(s,'enemy').maxHp);note('卡卡西开启写轮眼后雷切实战可用');
    await run('mount',[73,27]);s=await cast('nervous_shock');assert(target(s,'enemy').statDown?.turns>0);
    await mark('纲手 · 乱身冲');note('乱身冲使受击者实际进入能力下降状态');
  } finally {await run('dispose');}
  assert.deepEqual(errors,[]);
  if(folder){
    await writeFile(join(folder,'records.json'),JSON.stringify({notes,frames},null,2));
    await writeFile(join(folder,'index.html'),'<!doctype html><meta charset="utf-8"><title>第一部技能实战</title><style>body{background:#f3f3e1;font:16px system-ui;color:#24362a;margin:2em}main{display:flex;flex-wrap:wrap;gap:1em}figure{margin:0;width:min(480px,100%)}img{width:100%;image-rendering:pixelated}</style><h1>第一部技能实战</h1><ul>'+notes.map(n=>'<li>'+n+'</li>').join('')+'</ul><main>'+frames.map(f=>'<figure><a href="'+f.file+'"><img src="'+f.file+'"></a><figcaption>'+f.label+'</figcaption></figure>').join('')+'</main>');
  }
  return notes.join('；');
}
