import assert from 'node:assert/strict';
import { playExamCampaign } from './regression-exam-campaign.mjs';
import { STAGES } from '../src/data/stages.js';

const chapters=[63,64,65,66,67,68,69,70,72,73,74,75,76];

export async function checkRound3Campaign(context,url) {
  const summaries=[];
  async function checkChapter(id) {
    assert(STAGES[id].tactical?.round3);
    assert.equal(STAGES[id].exam.steps.length,0);
    assert.equal(STAGES[id].exam.attacks.length,0);
    const run=async profile=>{
      const page=await context.newPage();
      try {
        const [report]=await playExamCampaign(page,url,{start:id,end:id,profile});
        return report;
      } finally {await page.close();}
    };
    const win=await run('expert');
    assert(win.round>=6 && win.round<=10,'策略路线回合 '+id+'/'+win.round);
    const comparison=await run(id===64?'skip':'stand');
    if(id===64) assert.equal(comparison.round,1);
    else assert.equal(comparison.won,false);
    return id+' '+win.round+' / '+(id===64?'跳过':'败北')+comparison.round;
  }
  for(let i=0;i<chapters.length;i+=2) {
    const pair=await Promise.allSettled(chapters.slice(i,i+2).map(checkChapter));
    for(const result of pair) {
      if(result.status==='rejected') throw result.reason;
      summaries.push(result.value);
    }
  }
  return summaries.join('，');
}
