// Obstacle footprints use the same tile coordinates for movement, sight and artwork.
const valleyRocks = [[1,7],[2,7],[10,7],[11,7],[1,10],[11,10],[1,13],[11,13],[2,14],[10,14]];
const deepChannels = [9,10,11,13].flatMap(y => [[5,y],[7,y]]);
const shoals = [[6,9],[6,10],[6,11],[6,12],[6,13],[5,8],[6,8],[7,8],[5,12],[7,12]];
const towers = [[3,7],[4,7],[3,8],[4,8],[8,7],[9,7],[8,8],[9,8]];
const valley = {rocks:valleyRocks, deep:deepChannels, shallow:shoals};
export const arenaFeatures = {
  55: {pillars:[[3,7],[9,7],[2,12],[10,12]], pits:[[4,9],[6,9]]},
  78: valley, 178: valley,
  79: {towers},
};
const codes = {rocks:15, pillars:15, towers:15, deep:1, shallow:0, pits:3};
const labels = {rocks:'礁石 · 阻挡射线', pillars:'石柱 · 阻挡射线', towers:'水塔脚座 · 阻挡射线',
  deep:'深水 · 需水上行走', shallow:'浅滩 · 可涉水', pits:'地坑 · 需跳远'};
export function arenaTerrain(mapId, top=5, bottom=15) {
  const width=13, height=17;
  const terrainRows=Array.from({length:height}, (_,y)=>Array.from({length:width}, (_,x)=>
    y<top || y>bottom || x<1 || x>11 ? 15 : 0));
  for (const [type,cells] of Object.entries(arenaFeatures[mapId]))
    for (const [x,y] of cells) terrainRows[y][x]=codes[type];
  return {mapId,width,height,terrainRows};
}
export function arenaFeatureLabel(mapId,x,y) {
  const entry=Object.entries(arenaFeatures[mapId]??{}).find(([,cells])=>cells.some(([cx,cy])=>cx===x&&cy===y));
  return entry && labels[entry[0]];
}
