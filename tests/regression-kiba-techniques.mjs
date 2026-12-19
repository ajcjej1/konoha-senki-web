import assert from 'node:assert/strict';

// Stand within pursuit range and let all three enemy phases play through normal map commands.
export async function checkKibaTechniques(page,url) {
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replaceAll('getSpeed: () => gameSpeed','getSpeed: () => 100')});
  });
  await page.goto(url+'/?trial=51&debug=1');
  await page.locator('#briefing-root').click();
  await page.locator('#bf-start').click();
  await page.locator('#story-skip').click();
  await page.waitForFunction(()=>window.konohaDebug.inspect().battle?.mode==='browse' && !document.querySelector('#battle-announcement'));
  const result=await page.evaluate(async()=>{
    Math.random=()=>.35;
    const board=()=>window.konohaDebug.inspect().battle;
    const button=id=>document.getElementById(id).click();
    const wait=async predicate=>{
      const deadline=performance.now()+18000;
      while (!predicate()) {
        if (performance.now()>deadline) throw Error('牙回合超时 '+document.body.innerText.slice(-350));
        await new Promise(resolve=>setTimeout(resolve,12));
      }
    };
    const tile=p=>{
      const canvas=document.querySelector('#game-canvas'), box=canvas.getBoundingClientRect(), c=board().camera;
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:box.left+((p.x+.5)*c.tileWidth-c.x)*box.width/c.width,
        clientY:box.top+((p.y+.5)*c.tileHeight-c.y)*box.height/c.height}));
    };
    const scenes=[];
    const observer=new MutationObserver(()=>{
      const id=document.querySelector('.skill-stage[data-skill]')?.dataset.skill;
      if (id && id!==scenes.at(-1)) scenes.push(id);
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-skill']});
    const phases=[];
    try {
      for(let round=1;round<=3;round++) {
        const before=board(),hero=before.units[0],foe=before.units[1];
        tile(hero);
        if(round===1) {
          button('act-move');
          const best=[...board().cells].sort((a,b)=>Math.abs(a.y-foe.y)+Math.abs(a.x-foe.x)-Math.abs(b.y-foe.y)-Math.abs(b.x-foe.x))[0];
          tile(best);
          await wait(()=>board().mode==='menu');
        }
        button('act-end');
        await wait(()=>document.getElementById('face-confirm'));
        button('face-confirm');
        await wait(()=>board().round===round+1 && board().phase==='player' && board().mode==='browse' && !document.getElementById('battle-announcement'));
        const after=board(),dog=after.units.find(u=>u.id==='exam-akamaru');
        phases.push({skill:before.exam.warning.skill,damage:hero.hp-after.units[0].hp,fourLegs:after.exam.fourLegs,
          clone:after.exam.beastClone,dogVisual:dog.visualActorId,dogHp:dog.hp,dogCount:after.units.filter(u=>u.id===dog.id).length});
      }
    } finally { observer.disconnect(); }
    return {phases,scenes};
  });
  const {phases,scenes}=result;
  assert.deepEqual(phases.map(p=>p.skill),['four_legs','beast_clone','fang_over_fang']);
  assert.deepEqual(phases.map(p=>p.dogVisual),[87,8,8]);
  assert(phases.every(p=>p.fourLegs && p.dogCount===1 && p.dogHp===phases[0].dogHp));
  assert(phases[0].damage>1 && phases[1].damage>1 && phases[2].damage>phases[0].damage,JSON.stringify(phases));
  assert.deepEqual(scenes,['four_legs','combo','beast_clone','combo','fang_over_fang']);
  return result;
}
