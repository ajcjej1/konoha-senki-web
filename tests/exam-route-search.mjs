import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { computeMoveRange } from '../src/core/combatRules.js';
import { reflectedCell } from '../src/core/shadowDuel.js';
import { akamaruUnit, completeKibaTechnique, kibaTurn } from '../src/core/kibaDuel.js';
import { campaignSkills } from '../src/data/campaignSkills.js';
import { ensureStorySummons } from '../src/core/battleSummons.js';
import { armExamAttack, commitExamStep, currentExamStep, cutsSpiderWeb, examActionLimit, examPositions, sameTile } from '../src/core/examEncounter.js';

// Explore legal moves and visible telegraphs. Plans never modify the live browser battle.
export function findExamRoute(stage, map, gameState, board, {damageScale = 1.5, delay = 0, mistakeRound = 0, rightWing = false} = {}) {
  const actors = createBattleUnits({...stage, playerUnits: [stage.playerUnits[0], ...stage.exam.steps.flatMap(s => s.relay ? [s.relay] : [])]}, gameState);
  const template = u => actors.find(a => a.side===u.side && a.actorId===(u.aiType==='examAkamaru'?8:u.actorId));
  const initial = {stage, map, round:board.round, units:board.units.filter(u=>!u.isClone || u.aiType==='examSummon').map(u=>({...template(u),...u})),
    cloneSerial:Math.max(0,...board.units.map(u=>Number(u.id.split('beast_')[1]) || 0)),exam:board.exam,path:[]};
  const distance = (p,q) => Math.abs(p.x-q.x)+Math.abs(p.y-q.y);
  const rank = state => state.exam.index*40 - Math.min(...examPositions(state).map(p=>distance(p,state.units[0]))) * 2
    + Math.min(1,state.exam.evades)*2 + state.units[0].hp/state.units[0].maxHp*8;
  let pool = [initial];
  for (let depth=0; depth<18; depth++) {
    const unique = new Map();
    for (const prior of pool) {
      const [before, foe]=prior.units;
      const mistake = prior.round === mistakeRound;
      const squares = mistake || before.bound || stage.id === 49 && prior.exam.deadline ? [before] : computeMoveRange(prior,before);
      if (rightWing) squares.sort((a,b) => b.x-a.x);
      const step = currentExamStep(prior);
      const goals = examPositions(prior);
      for (const pos of squares) {
        let hero={...before,x:pos.x,y:pos.y}, enemy={...foe};
        if (stage.exam.kibaDuel) hero.moveOrigin={x:before.x,y:before.y};
        if (prior.exam.shadowLink) Object.assign(enemy,reflectedCell(prior.exam.shadowLink,pos));
        const state={stage,map,round:prior.round,units:[hero,enemy,...prior.units.slice(2).map(u=>u.aiType==='examAkamaru'?{...u}:u)],cloneSerial:prior.cloneSerial,exam:{...prior.exam,marks:[...prior.exam.marks]}};
        const available=!mistake && !hero.bound && state.round>delay && goals.some(p=>sameTile(p,pos)) && !examActionLimit(state,hero);
        let action='end';
        if(available) {
          commitExamStep(state,hero);action='technique';
          ensureStorySummons(state);
          if (!currentExamStep(state)) return [...prior.path,{x:pos.x,y:pos.y,action}];
          if(step.relay) { hero={...actors.find(a=>a.side==='player'&&a.actorId===step.relay.actorId)}; state.units[0]=hero; }
        } else if(!mistake && !hero.bound && hero.hp<hero.maxHp) {
          action='rest'; hero.hp=Math.min(hero.maxHp,hero.hp+Math.floor(hero.maxHp*.25));
        }
        let threat=state.exam.warning.cells.find(c=>sameTile(c,hero));
        if(stage.exam.kibaDuel && !state.exam.guard && !state.exam.interrupted && !enemy.bound) {
          const move=kibaTurn(state,hero,enemy);
          Object.assign(enemy,move.to);
          Object.assign(akamaruUnit(state),move.dogTo);
          state.exam.dog=move.dogTo;
          if(move.prepare) completeKibaTechnique(state,move.prepare);
          if(!move.pursuit) completeKibaTechnique(state,'fang_over_fang');
          threat=move.canHit ? (threat ?? {}) : null;
        }
        const protectedNow=state.exam.guard || state.exam.decoy;
        if(threat && !protectedNow) {
          const power=stage.exam.kibaDuel && state.exam.warning.skill!=='fang_over_fang' ? .04 : state.exam.warning.power;
          hero.hp-=Math.floor(Math.ceil(hero.maxHp*(power+(threat.overlap ? .09 : 0)))*damageScale);
          const skill=campaignSkills[state.exam.warning.skill];
          const drain=stage.id===52 ? 1 : skill?.chakraDrain ?? 0;
          hero.chakra=Math.max(0,hero.chakra-drain);
          if(skill?.bindTurns && !before.bound && !cutsSpiderWeb(hero,state.exam.warning.skill)) hero.bound={turns:1};
          if(stage.id===59) hero.hp-=Math.ceil(hero.maxHp*.08);
          if(stage.id===48 && state.exam.index===4 && state.exam.warning.shape===stage.exam.enragedAttack.shape) { state.exam.index=2;state.exam.marks=state.exam.marks.slice(0,1); }
        } else state.exam.evades++;
        if(before.bound) delete hero.bound;
        if(hero.hp<=0 || state.exam.deadline && state.round>=state.exam.deadline) continue;
        const tree=stage.exam.protect;
        if(tree && !protectedNow && state.exam.warning.cells.some(c=>c.x===tree[0]&&c.y===tree[1])) state.exam.treeHits++;
        if(state.exam.treeHits>=2) continue;
        if (stage.exam.kibaDuel) delete state.exam.decoy;
        armExamAttack(state,hero,enemy,++state.round);
        delete state.exam.guard;delete state.exam.decoy;
        state.path=[...prior.path,{x:pos.x,y:pos.y,action}];
        const mobile=stage.exam.kibaDuel ? [enemy.x,enemy.y,state.exam.dog?.x,state.exam.dog?.y] : [];
        const key=[state.exam.index,hero.x,hero.y,Math.min(1,state.exam.evades),state.exam.lastPosition?.x,state.exam.lastPosition?.y,hero.chakra,Boolean(hero.bound),state.exam.treeHits,...mobile].join('/');
        const previous=unique.get(key);
        if(!previous || previous.units[0].hp<hero.hp) unique.set(key,state);
      }
    }
    pool=[...unique.values()].map(s=>[rank(s),s]).sort((a,b)=>b[0]-a[0]).slice(0,35).map(e=>e[1]);
    if(!pool.length) break;
  }
  throw Error('未找到合法路线 '+stage.id);
}
