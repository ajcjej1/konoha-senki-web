export function facingToward(origin,target) {
  const dx=target.x-origin.x,dy=target.y-origin.y;
  if (dx===0 && dy===0) return origin.facing;
  if (Math.abs(dx)>=Math.abs(dy)) return dx>0?1:3;
  return dy>0?2:0;
}

function faceClosest(unit,opponents) {
  let nearest,distance=Infinity;
  for (const candidate of opponents) {
    if (candidate.hp<=0) continue;
    const d=Math.abs(unit.x-candidate.x)+Math.abs(unit.y-candidate.y);
    if (d>0 && d<distance) {nearest=candidate;distance=d;}
  }
  if (nearest) unit.facing=facingToward(unit,nearest);
  return unit;
}

// Briefing data uses the full starting formation. The board repeats the choice
// with the deployed party, or from an arriving fighter's actual landing square.
export function orientStageDeployment(stage) {
  const enemies=stage.enemies??[],guests=stage.guests??[];
  const allies=[...(stage.playerUnits??stage.playerSpawns??[]),...guests];
  for (const u of new Set([...allies,...(stage.playerSpawns??[])])) faceClosest(u,enemies);
  for (const u of enemies) faceClosest(u,allies);
  const support=stage.tactical;
  for(const preset of [support?.mentor,support?.reinforcement,...(support?.reinforcements??[]),
    ...(stage.exam?.steps??[]).map(step=>step.relay)].filter(Boolean)) faceClosest(preset,enemies);
}

export function faceDeploymentOpponent(unit,units) {
  const opponents=units.filter(candidate=>(unit.side==='enemy')!==(candidate.side==='enemy'));
  return faceClosest(unit,opponents);
}
