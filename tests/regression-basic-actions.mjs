import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {openFixture,grab} from './regression-visual-gallery.mjs';

export async function checkBasicActions(page,url,folder) {
  if(folder)await mkdir(folder,{recursive:true});
  await openFixture(page,url);
  const summary=await page.evaluate(async()=>{
    const [{ACTORS},{SKILLS,CHAIN_COMBOS},{TOOLS},{getStagePresentation},{resolveCutinRecord}] = await Promise.all([
      import('/src/data/actors.js'),import('/src/data/skills.js'),import('/src/data/tools.js'),
      import('/src/screens/battleStage.js'),import('/src/screens/battleAssets.js')]);
    const ordinary=[SKILLS.combo,...Object.values(SKILLS).filter(s=>s.basicAction||s.category?.startsWith('passive')),
      ...Object.values(TOOLS).filter(t=>t.kind==='gear')];
    for(const actor of Object.values(ACTORS)){
      for(const action of ordinary){
        const actual=getStagePresentation(actor.actorId,action);
        if(actual.jutsu!==false||Object.keys(actual.spec).length||resolveCutinRecord(actor.actorId,action.id)!=null)
          throw Error(actor.name+' · '+action.name+' 匹配到奥义特写');
      }
    }
    for(const [actorId,action] of [[20,SKILLS.zabuza_cleaver],[10,SKILLS.byakugan],[1,SKILLS.valley_one_tail_awaken],
      [1,CHAIN_COMBOS['multi_clone+combo']],[2,{...CHAIN_COMBOS['fireball+shuriken'],skillId:'phoenix_flower',toolId:'shuriken',source:{skillId:'fireball'}}]]){
      if(!getStagePresentation(actorId,action).jutsu)throw Error('专属招式缺少特写 '+(action.id??action.skillId));
    }
    return {actors:Object.keys(ACTORS).length,actions:ordinary.length};
  });
  await page.evaluate(()=>{
    const native=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(str,...args){
      if(this.canvas.id==='cutscene-canvas')window.basicTrace.text.add(str);
      return native.call(this,str,...args);
    };
  });
  for(const actor of [8,9,10,11]){
    const {target}=await page.evaluate(async actor=>{
      window.basicTrace={text:new Set()};
      window.galleryPainted={};
      return window.gallery.mountGalleryBattle({stageId:63,actors:[actor,1],caster:actor,skill:'combo',menu:true});
    },actor);
    await page.clock.runFor(130);
    await page.evaluate(target=>window.gallery.castGallerySkill('combo',target),target);
    let hit=false;
    for(let frame=0;frame<220;frame++){
      const state=await page.evaluate(()=>{const el=document.querySelector('.skill-stage');return el?{...el.dataset}:null;});
      if(state){
        assert(!['eye','flash','cast'].includes(state.phase),actor+' 普攻进入 '+state.phase);
        assert(!state.cutinRecord);
        if(!hit&&state.phase==='resolve'&&Number(state.impact)>0){
          hit=true;
          if(folder)await grab(page,folder,'combo-'+actor,'#cutscene-canvas');
        }
      }else if(hit)break;
      await page.clock.runFor(32);
    }
    assert(hit,'角色 '+actor+' 未出现实际命中');
    const trace=await page.evaluate(()=>({phases:Object.keys(window.galleryPainted),text:[...window.basicTrace.text]}));
    assert(!trace.phases.some(p=>['eye','flash','cast'].includes(p)));
    assert(!trace.text.some(label=>/集中查克拉/.test(label)));
    assert(trace.text.some(label=>/^-\d+$/.test(label)),actor+' 普攻命中需扣血');
  }
  return summary.actors+' 名角色 × '+summary.actions+' 种普通行动，四人实战普攻命中';
}
