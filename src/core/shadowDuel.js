const directions=[[0,-1],[1,0],[0,1],[-1,0]];
export const reflectedCell = (link,p) => ({x:link.sumX-p.x,y:link.sumY-p.y});
export function linkShadows(battle,hero,kin) {
  battle.exam.shadowLink={owner:hero.id, captive:kin.id, sumX:hero.x+kin.x, sumY:hero.y+kin.y,wireEnd:{x:kin.x,y:kin.y}};
  battle.exam.warning={name:'拟影术 · 已控制',cells:[]};
  hero.facing=0;
  kin.facing=2;
  delete kin.preparedDefense;
}

export function shadowWalk(battle,hero,canPass) {
  const link=battle.exam.shadowLink;
  const kin=battle.units.find(u=>u.id===link.captive);
  const occupied=battle.units.filter(u=>u.hp>0 && u.id!==hero.id && u.id!==kin.id);
  const key=p=>p.x+','+p.y;
  const cells=[{x:hero.x,y:hero.y}], parents=new Map([[key(hero),null]]);
  const open=(u,p)=>canPass(battle.map.terrainRows[p.y]?.[p.x],u) &&
    !occupied.some(other=>other.x===p.x && other.y===p.y);
  for(let i=0;i<cells.length;i++){
    const at=cells[i];
    if (hero.bound || (at.depth??0)>=hero.stats.move) continue;
    for(const [dx,dy] of directions){
      const p={x:at.x+dx,y:at.y+dy,depth:(at.depth??0)+1};
      const q=reflectedCell(link,p);
      if(parents.has(key(p)) || key(p)===key(q) || key(at)===key(q) ||
        !open(hero,p) || !open(kin,q)) continue;
      parents.set(key(p),at);
      cells.push(p);
    }
  }
  return {cells, pathTo(x,y) {
    const path=[];
    let p={x,y};
    while(parents.get(key(p))){path.unshift(p);p=parents.get(key(p));}
    return path;
  }};
}

export function wallFinishCells(battle) {
  const cells=[], rows=battle.map.terrainRows;
  const link=battle.exam.shadowLink;
  if (!link) return cells;
  for(let y=1;y<rows.length-1;y++) for(let x=0;x<rows[y].length;x++) {
    const kin=reflectedCell(link,{x,y});
    // Kin faces south, Shikamaru north. Only he has room to lean back.
    if(rows[kin.y]?.[kin.x]===0 && rows[kin.y-1]?.[kin.x]===15 &&
       rows[y]?.[x]===0 && rows[y+1]?.[x]===0 && rows[y+2]?.[x]===15 && kin.y<y) cells.push({x,y});
  }
  return cells;
}
