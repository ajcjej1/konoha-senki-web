import { checkArenaFootprints } from './regression-arena-terrain.mjs';
import assert from 'node:assert/strict';
import { preliminaryMap } from '../src/data/preliminaryDuel.js';
import { campaignSkills, fighterSkills, applyEncounterSkills } from '../src/data/campaignSkills.js';
import { restoreCampaignTraining } from '../src/core/campaignTraining.js';
import { armExamAttack, createExamState } from '../src/core/examEncounter.js';
import { initTacticalBattle, awakenUnit } from '../src/core/tacticalEncounter.js';
import { akamaruUnit, completeKibaTechnique, initKibaDuel, kibaTurn } from '../src/core/kibaDuel.js';
import { inoDestination, initInoDuel } from '../src/core/inoDuel.js';
import { computeAttackCells, computeMoveRange, predictAttack } from '../src/core/combatRules.js';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ACTORS, createInitialPartyMember } from '../src/data/actors.js';
import { createBattleUnits } from '../src/screens/battleDeployment.js';
import { ARENA_BACKGROUNDS, BATTLE_BANNERS, COMBAT_SHEETS, CUTIN_EYES, POSE_COLUMNS, SKILL_RECORD_MAP, TECHNIQUE_LAYERS, VFX_STRIPS } from '../src/data/battleAssetManifest.js';
import { continuationMaps, continuationStages } from '../src/data/retrievalCampaign.js';
import { examStages, finalsMap } from '../src/data/examCampaign.js';
import { invasionMaps, invasionStages } from '../src/data/invasionChapters.js';
import { STAGES, CAMPAIGN_SEQUENCE, HUB_REGIONS } from '../src/data/stages.js';
import { CHAIN_COMBOS, SKILLS } from '../src/data/skills.js';
import { ACTOR_PORTRAITS, EXTRA_ARENA_BACKDROPS, MENU_CHARACTER_ART, SPEAKER_PORTRAITS, STORY_EXPRESSIONS, STORY_PANORAMAS, TITLE_ASSETS, WORLD_MAPS } from '../src/data/uiAssetManifest.js';
import { CONTACT_STOP_MS, createBattleMotion, motionPoses } from '../src/screens/battleMotion.js';
import { BATTLE_ARENAS, battleArena } from '../src/screens/battleAssets.js';
import { CRAFT_RECIPES, TOOLS } from '../src/data/tools.js';
import {
  customExam, customFreeBattle, customPreviewSkills, customRoundEvents, customSkillCutins,
  customStageChoices, customStories, extraRecipes, customCrisisPassives,
} from '../src/data/customPlay.js';

const own = (table, id) => Object.hasOwn(table, id);
const card = id => typeof id === 'string' && /^忍识卡[・·].+/.test(id);
const chainSkills = Object.fromEntries(Object.values(CHAIN_COMBOS).map(action => [action.id, action]));
const cutinSkills = { ...TOOLS, ...SKILLS, ...chainSkills, ...customPreviewSkills };

const layerPaths = ({ eye, bg, main, extra, titleArt }) => [eye, bg, main, extra, titleArt].filter(Boolean);

export const battleAssetPaths = [...new Set([
  ...Object.values(CUTIN_EYES),
  ...Object.values(TECHNIQUE_LAYERS).flatMap(layerPaths),
  ...Object.values({ ...BATTLE_BANNERS, ...COMBAT_SHEETS, ...VFX_STRIPS }).map(asset => asset.src),
  ...Object.values(ARENA_BACKGROUNDS),
])];

export const uiAssetPaths = [...new Set([
  WORLD_MAPS, ACTOR_PORTRAITS, SPEAKER_PORTRAITS, ...Object.values(STORY_EXPRESSIONS), MENU_CHARACTER_ART, TITLE_ASSETS, STORY_PANORAMAS, EXTRA_ARENA_BACKDROPS,
].flatMap(assets => Object.values(assets)))];

export function checkUIAssets(root) {
  for (const path of uiAssetPaths) {
    const bytes = readFileSync(join(root, path));
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG', path);
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    assert(width > 0 && height > 0, path);
    if (Object.values(WORLD_MAPS).includes(path)) assert.deepEqual([width, height], [240, 160], path);
    if (Object.values(EXTRA_ARENA_BACKDROPS).includes(path)) assert.deepEqual([width, height], [256, 80], path);
  }
  assert.deepEqual(Object.keys(WORLD_MAPS), ['konoha', 'wave', 'forest']);
  for (const [region, map] of Object.entries(WORLD_MAPS)) assert.equal(HUB_REGIONS[region].mapImage, map);
  for (const stage of [...examStages,...continuationStages,...invasionStages]) {
    const scenes = [stage.preBattleStory, stage.postBattleStory, ...stage.exam.steps.flatMap(step => step.reveal ? [step.reveal] : []),
      ...Object.values(stage.tactical?.events??{}), ...(stage.tactical?.phases??[]).flatMap(phase=>phase.story?[phase.story]:[]),
      ...(stage.tactical?.finale?.story?[stage.tactical.finale.story]:[])];
    for (const lines of scenes) {
      assert(Array.isArray(lines) && lines.length, '缺少剧情，第 ' + stage.id + ' 关');
      for (const line of lines) {
        assert(line.text?.trim(), '空台词，第 ' + stage.id + ' 关');
        if (line.speaker) assert(SPEAKER_PORTRAITS[line.speaker], '缺少头像：' + line.speaker);
        if (line.expression) assert(STORY_EXPRESSIONS[line.speaker]?.[line.expression], '缺少表情：' + line.speaker + line.expression);
        if (line.bg) assert(statSync(join(root, line.bg)).isFile(), line.bg);
      }
    }
  }
  assert.equal(Object.keys(ACTOR_PORTRAITS).length, 43);
  for (const [actorId, portrait] of Object.entries(ACTOR_PORTRAITS)) assert.equal(ACTORS[actorId]?.portrait, portrait);
  assert.deepEqual(Object.keys(MENU_CHARACTER_ART).map(Number), [1, 2, 3, 7, 11, 12, 14, 20, 29]);
  assert.deepEqual(Object.keys(TITLE_ASSETS), ['logo', 'footer']);
  assert.deepEqual(Object.keys(STORY_PANORAMAS), ['hokage_office', 'naruto_room', 'academy_class', 'chunin_hall', 'ichiraku_ramen']);
  return uiAssetPaths.length + ' 张 UI 图片，3 张地图、' + Object.keys(ACTOR_PORTRAITS).length + ' 份角色头像、9 张立绘、5 张剧情全景';
}

export function checkBattleAssetManifest(root) {
  const dims = new Map();
  for (const path of battleAssetPaths) {
    const bytes = readFileSync(join(root, path));
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG', path);
    dims.set(path, [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]);
    assert(dims.get(path).every(value => value > 0), path);
  }
  const actors = Array.from({ length: 29 }, (_, index) => String(index + 1));
  for (const table of [CUTIN_EYES, COMBAT_SHEETS, SKILL_RECORD_MAP]) assert.deepEqual(Object.keys(table), actors);
  assert.deepEqual(customFreeBattle.roster.filter(unit=>unit.actorId<=29).map(unit=>unit.actorId).sort((a,b)=>a-b),actors.map(Number));
  assert.deepEqual(Object.keys(POSE_COLUMNS), ['idle', 'run1', 'run2', 'jump', 'seal', 'windup', 'strike1', 'strike2', 'throw', 'hurt', 'down']);
  assert.deepEqual(Object.values(POSE_COLUMNS), Array.from({ length: 11 }, (_, index) => index));
  assert.equal(Object.keys(TECHNIQUE_LAYERS).length, 75);
  for (const [id, record] of Object.entries(TECHNIQUE_LAYERS)) {
    assert.equal(record.recordId, Number(id));
    assert(record.eye && record.bg && record.main);
    assert.deepEqual(dims.get(record.bg), [256, 112], record.bg);
  }
  for (const actor of actors) {
    assert(own(ACTORS, actor));
    assert.deepEqual(dims.get(CUTIN_EYES[actor]), [240, 112]);
    assert.equal(COMBAT_SHEETS[actor].frames, 11);
    assert.equal(COMBAT_SHEETS[actor].facesLeft, false);
    for (const id of Object.values(SKILL_RECORD_MAP[actor])) assert.equal(TECHNIQUE_LAYERS[id]?.actorId, Number(actor));
  }
  assert.deepEqual(Object.keys(VFX_STRIPS), ['smoke', 'explosion', 'hit', 'heal', 'dispel', 'log', 'thrust', 'lightning', 'slash', 'fire', 'water', 'ground_tag']);
  for (const { src, frames, frameWidth, frameHeight } of [...Object.values(COMBAT_SHEETS), ...Object.values(VFX_STRIPS)]) {
    assert(frames > 1, src);
    assert.deepEqual(dims.get(src), [frames * frameWidth, frameHeight], src);
  }
  assert.deepEqual(Object.keys(BATTLE_BANNERS), ['start', 'victory', 'defeat']);
  for (const { src, width, height } of Object.values(BATTLE_BANNERS)) assert.deepEqual(dims.get(src), [width, height], src);
  const arenas = Object.keys(BATTLE_ARENAS);
  assert.deepEqual(arenas, ['forest', 'alley', 'ice', 'town', 'warehouse', 'bridge', 'academy', 'corridor', 'death_forest']);
  for (const [stageId, expected] of [
    [1, 'forest'], [6, 'bridge'], [7, 'ice'], [8, 'bridge'], [107, 'bridge'], [11, 'alley'], [12, 'town'], [21, 'warehouse'],
    ...[24, 25, 26, 27, 28, 29, 30, 46].map(id => [id, 'death_forest']),
    [31, 'corridor'], [40, 'academy'], [41, 'academy'], [44, 'academy'], [45, 'academy'],
  ]) {
    assert.equal(battleArena(STAGES[stageId], {}), expected);
  }
  for (const [mapId, expected] of [[32, 'forest'], [34, 'warehouse'], [35, 'town'], [36, 'death_forest']]) {
    assert.equal(battleArena(customFreeBattle.maps.find(map => map.mapId === mapId), {}), expected);
  }
  return battleAssetPaths.length + ' 张独立图片，29 名角色、75 条特写、12 条特效、9 种舞台';
}

export function checkAssets(root) {
  const missing = [];
  const references = new Set();
  const check = (path, source) => {
    if (references.has(path)) return;
    references.add(path);
    const file=join(root,path.split(/[?#]/,1)[0]);
    if (!statSync(file,{throwIfNoEntry:false})?.isFile()) missing.push(source + ' → ' + path);
    else if (path.includes('?v=')) {
      const digest=createHash('sha256').update(readFileSync(file)).digest('hex').slice(0,12);
      assert.equal(new URL(path,'http://localhost').searchParams.get('v'),digest,source+' 美术文件更新时需同步缓存版本 '+path);
    }
  };
  const src = join(root, 'src');
  for (const file of readdirSync(src, { recursive: true }).filter(file => /\.(?:js|mjs|css|html)$/.test(file))) {
    const code = readFileSync(join(src, file), 'utf8').replace(/^[ \t]*\/\/[^\r\n]*/gm, '');
    for (const [path] of code.matchAll(/\.\/assets\/[^'"\x60\s<>)]+/g)) {
      if (path === './assets/audio/${filename}') continue; // audio.js fills this with the MP3 names below.
      assert(!path.includes('${'), '无法静态解析资源模板，需补充校验：' + file + ' → ' + path);
      check(path, file);
    }
    for (const [, name] of code.matchAll(/['"]([\w-]+\.mp3)['"]/g)) check('./assets/audio/' + name, file);
  }
  assert(references.size > 100, '静态扫描没有读到预期的资源引用');
  assert.equal(missing.length, 0, missing.join('\n'));
  return references.size + ' 个资源路径，missing=0';
}

export function checkData(root) {
  checkArenaFootprints();
  for (const [actor,grants] of Object.entries(fighterSkills)) {
    assert(ACTORS[actor]);
    for(const [chapter,...ids] of grants) for(const id of ids) assert(chapter>=1 && chapter<=66 && SKILLS[id],actor+'/'+id);
  }
  for(const skill of Object.values(campaignSkills)) if(skill.beast) {
    const beast=ACTORS[skill.beast];
    assert(beast?.initialSkills.length && beast.initialSkills.every(id=>SKILLS[id]));
    assert(statSync(join(root,beast.sprite.split(/[?#]/,1)[0])).isFile());
  }
  const legacy={party:[createInitialPartyMember(1,35),createInitialPartyMember(2,35)],clearedStages:[53]};
  // Upper stage ID, HP bounds, DEF bounds. Named duelists and summons have their own band.
  const opponentBands = [
    [54,560,680,40,48], [61,680,880,45,54], [62,900,999,45,54],
    [67,760,920,50,58], [68,720,720,50,58], [72,780,960,52,62],
    [73,740,740,52,62], [75,780,960,52,62], [76,840,880,54,62], [77,920,980,54,62],
  ];
  for (const level of [35, 50, 68]) {
    const party = [1,2].map(id => createInitialPartyMember(id, level));
    for (let id = 47; id <= 77; id++) {
      const stage = STAGES[id];
      const foe = createBattleUnits(stage, {party}).find(u => u.side === 'enemy');
      if (id===64) { assert.equal(foe,undefined,'水球修行没有攻击者'); continue; }
      const [,minHp,maxHp,minDef,maxDef] = opponentBands.find(([last]) => id <= last);
      assert(foe.hp >= minHp && foe.hp <= maxHp, stage.title + ' HP ' + foe.hp);
      assert(foe.stats.defense >= minDef && foe.stats.defense <= maxDef, stage.title + ' DEF ' + foe.stats.defense);
    }
  }
  restoreCampaignTraining(legacy);
  assert(!legacy.party[0].learnedSkills.includes('toad_pact'));
  legacy.clearedStages.push(54);
  restoreCampaignTraining(legacy);
  assert(legacy.party[0].learnedSkills.includes('toad_pact') && legacy.party[1].learnedSkills.includes('sasuke_chidori'));
  assert.equal(restoreCampaignTraining(legacy).length,0);
  for(const id of [76,77]) {
    const battle={stage:STAGES[id],exam:{form:STAGES[id].exam.initialForm},units:createBattleUnits(STAGES[id],legacy)};
    applyEncounterSkills(battle);
    if(id===77) initTacticalBattle(battle,battle.units);
    assert(!battle.units[0].skills.includes('vermilion_rasengan'));
    assert(!battle.units[1].skills.includes('dark_chidori'));
    if(id===77) {
      const [hero,boss]=battle.units;
      assert(!awakenUnit(battle,hero) && !awakenUnit(battle,boss),'满血常态不能发动觉醒');
      hero.hp=Math.floor(hero.maxHp*.65);
      assert(awakenUnit(battle,hero) && hero.skills.includes('vermilion_rasengan'));
      assert(awakenUnit(battle,boss) && boss.skills.includes('dark_chidori'));
      assert(!awakenUnit(battle,hero) && !awakenUnit(battle,boss),'两人每战各限觉醒一次');
    }
  }
  const data=JSON.parse(readFileSync(join(root,'data/original-maps-actors.json'),'utf8'));
  const fluteStage=STAGES[73];
  const map=data.maps.find(m=>m.mapId===fluteStage.mapId);
  const fresh=createBattleUnits(fluteStage,legacy);
  const saved=structuredClone(fresh);
  Object.assign(saved[1],{maxHp:560,hp:280,chakra:1,poison:{turns:2},ended:true});
  // Old summoned ogres used serial IDs. Migrate them in order, including a fallen ogre.
  saved.slice(2).forEach((ogre,i)=>Object.assign(ogre,{
    id:'beast_'+(i+1),maxHp:252,hp:126*i,ownerId:'e_0',isClone:true,cloneKind:'beast',
  }));
  const battle={stage:fluteStage,map,round:4,units:structuredClone(saved)};
  initTacticalBattle(battle,fresh,{units:saved,exam:{index:2}});
  const [boss,...ogres]=battle.units.filter(u=>u.side==='enemy');
  assert.deepEqual([boss.hp,boss.maxHp,boss.chakra,boss.poison.turns,boss.ended],[370,740,1,2,true]);
  assert.equal(ogres.length,3);
  assert.deepEqual(ogres.map(u=>u.hp/u.maxHp),[0,.5,1]);
  assert(ogres.every(u=>!u.isClone && fluteStage.tactical.roles[u.id]));
  const sandIds = [14,15,16];
  const sandStorySlots = Object.values(STAGES).flatMap(stage =>
    [...(stage.playerUnits ?? []), ...(stage.tactical?.reinforcements ?? [])]
      .filter(unit=>sandIds.includes(unit.actorId)).map(unit=>[stage.id,unit.actorId]));
  assert.deepEqual(sandStorySlots,[[72,15],[73,16],[75,14]],'砂隐三人应在各自的救援战中出场');
  const roster = {party:[1,...sandIds].map(id=>createInitialPartyMember(id,35))};
  const setup = {playerSpawns:[{x:1,y:1},{x:2,y:1},{x:3,y:1},{x:4,y:1}],enemies:[]};
  assert.deepEqual(createBattleUnits(setup,roster).map(u=>u.actorId),[1]);
  assert.deepEqual(createBattleUnits({...setup,free:true},roster).map(u=>u.actorId),[1,...sandIds]);
  const stage=STAGES[51];
  const inoStage=STAGES[49];
  const duel={stage:inoStage,map:preliminaryMap,round:1,exam:{duelVersion:1,index:3},units:createBattleUnits(inoStage,roster)};
  const [sakura,ino]=duel.units;
  ino.gear=['shuriken'];
  initInoDuel(duel);
  assert.deepEqual(ino.gear,['feather_dart'],'旧中断档只替换剩余忍具');
  assert.equal(duel.exam.index,3);
  ino.gear.pop();
  initInoDuel(duel);
  assert.deepEqual(ino.gear,[]);
  ino.gear=['feather_dart'];
  const dart=TOOLS.feather_dart;
  const safe=computeMoveRange(duel,sakura).find(cell=>{
    const moved={...sakura,...cell};
    const board={...duel,units:[moved,ino]};
    const dest=inoDestination(board,ino,moved);
    return Math.abs(dest.x-cell.x)+Math.abs(dest.y-cell.y)>1 &&
      !computeAttackCells(board,dest,dart.range,dart).some(p=>p.x===cell.x && p.y===cell.y);
  });
  assert(safe,'小樱可在井野移动后仍处于近战与投掷范围之外');
  for (const level of [30,35,40]) {
    const board={stage:inoStage,units:createBattleUnits(inoStage,{party:[createInitialPartyMember(3,level)]})};
    const [target,attacker]=board.units;
    const damage=(action,facing)=>predictAttack(board,attacker,{...target,facing},action).totalDamage;
    const frontDamage={30:30,35:25,40:20}[level];
    assert.deepEqual([0,1,2].map(face=>damage(dart,face)),[frontDamage,frontDamage+2,frontDamage+4]);
    const evenMatch = {...attacker,stats:{...attacker.stats,attack:target.stats.defense+1}};
    assert(predictAttack(board,evenMatch,target,TOOLS.shuriken).totalDamage>TOOLS.shuriken.hits,'同级基础手里剑不应每枚都只打 1');
    assert.equal(damage(SKILLS.mind_transfer,0),0);
    assert.equal(damage({...dart,minHitDamage:5,maxHitDamage:5},0),5);
    assert.equal(predictAttack({...board,stage:{free:true}},evenMatch,target,TOOLS.shuriken).totalDamage,3);
  }
  const kibaBattle={stage,map:preliminaryMap,round:1,units:createBattleUnits(stage,roster)};
  const [naruto,kiba]=kibaBattle.units;
  createExamState(kibaBattle);
  const chase=kibaTurn(kibaBattle,naruto,kiba);
  assert.notDeepEqual(chase.to,{x:kiba.x,y:kiba.y},'牙应追向鸣人');
  assert.equal(chase.canHit,false,'首回合距离过远，普通攻击不能命中');
  Object.assign(naruto,{x:kiba.x,y:kiba.y+2});
  assert(kibaTurn(kibaBattle,naruto,kiba).canHit,'追至相邻格可以近战');
  assert.equal(kibaBattle.exam.warning.skill,'four_legs');
  completeKibaTechnique(kibaBattle,'four_legs');
  armExamAttack(kibaBattle,naruto,kiba,2);
  assert.equal(kibaBattle.exam.warning.skill,'beast_clone');
  completeKibaTechnique(kibaBattle,'beast_clone');
  armExamAttack(kibaBattle,naruto,kiba,3);
  assert.equal(kibaBattle.exam.warning.skill,'fang_over_fang');
  assert(kibaTurn(kibaBattle,naruto,kiba).fang,'留在突进线上可以被合击');
  Object.assign(naruto,{x:kiba.x-2,y:kiba.y});
  assert.equal(kibaTurn(kibaBattle,naruto,kiba).fang,false,'横移离开亮出的路线可以避开牙通牙');
  akamaruUnit(kibaBattle).hp=0;
  armExamAttack(kibaBattle,naruto,kiba,4);
  assert.equal(kibaBattle.exam.warning.skill,'combo','赤丸退场不能发动合击');
  const oldKibaSave={stage,map:preliminaryMap,round:4,units:createBattleUnits(stage,roster),exam:{index:2,dog:{x:5,y:11}}};
  const restoredDog=initKibaDuel(oldKibaSave);
  assert.equal(restoredDog.visualActorId,8,'旧档在三牙阶段恢复赤丸变身');
  assert.notDeepEqual([restoredDog.x,restoredDog.y],[oldKibaSave.units[0].x,oldKibaSave.units[0].y],'旧档原装饰物不得和鸣人重叠');
  restoredDog.hp-=21;
  assert.equal(initKibaDuel(oldKibaSave).hp,restoredDog.maxHp-21,'重复读档保留赤丸实血');
  const maps = new Map(data.maps.map(map => [map.mapId, map]));
  for (const map of [...continuationMaps,...invasionMaps]) maps.set(map.mapId,map);
  maps.set(finalsMap.mapId, finalsMap);
  maps.set(preliminaryMap.mapId, preliminaryMap);
  const validReward = (item, location) => {
    const id = typeof item === 'string' ? item : item?.id;
    assert(id && (own(TOOLS, id) || card(id)), location + ' 的道具 ID 无效：' + id);
    if (typeof item === 'object' && item.count != null) assert(Number.isInteger(item.count) && item.count > 0, location);
  };
  function checkActor(unit, location) {
    assert(own(ACTORS, unit.actorId), location + ' 的角色 ID 无效：' + unit.actorId);
    assert(Number.isInteger(unit.level) && unit.level > 0, location + ' 的等级无效');
    for (const id of unit.skills ?? []) assert(own(SKILLS, id), location + ' 的技能 ID 无效：' + id);
    for (const id of unit.gear ?? []) assert(TOOLS[id]?.kind === 'gear', location + ' 的忍具 ID 无效：' + id);
  }
  function checkSpawns(stage, location) {
    const map = maps.get(stage.mapId);
    assert(map, location + ' 的地图 ID 无效：' + stage.mapId);
    assert.equal(map.terrainRows.length, map.height, location + ' 的地形高度');
    assert(map.terrainRows.every(row => row.length === map.width), location + ' 的地形宽度');
    for (const field of ['playerSpawns', 'enemySpawns', 'playerUnits', 'enemies', 'guests', 'chests']) {
      for (const [i, spawn] of (stage[field] ?? []).entries()) {
        const label = location + '.' + field + '[' + i + ']';
        assert(Number.isInteger(spawn.x) && spawn.x >= 0 && spawn.x < map.width &&
          Number.isInteger(spawn.y) && spawn.y >= 0 && spawn.y < map.height, label + ' 越界');
        if (spawn.facing != null) assert([0, 1, 2, 3].includes(spawn.facing), label + ' 朝向无效');
        if (['playerUnits', 'enemies', 'guests'].includes(field)) checkActor(spawn, label);
        for (const item of spawn.rewards ?? []) validReward(item, label);
      }
    }
  }

  assert.equal(Object.keys(STAGES).length, 68);
  assert.deepEqual(new Set([40, 41, ...CAMPAIGN_SEQUENCE]), new Set(Object.values(STAGES).map(stage => stage.id)));
  for (const [id, stage] of Object.entries(STAGES)) {
    const location = 'STAGES[' + id + ']';
    assert.equal(stage.id, Number(id), location);
    assert(stage.title && stage.chapterTitle && stage.mapImage && stage.bgm, location + ' 缺关卡元数据');
    if (stage.region != null) assert(own(HUB_REGIONS, stage.region), location + ' 的区域无效');
    if (stage.nextStageId != null) assert(own(STAGES, stage.nextStageId), location + ' 的下一关无效');
    if (stage.soloActorId != null) assert(own(ACTORS, stage.soloActorId), location + ' 的单人出战角色无效');
    if (stage.protectActorId != null) assert(stage.guests.some(guest => guest.actorId === stage.protectActorId), location + ' 的保护目标无效');
    for (const actor of Object.keys(stage.scoreRule.enemyScores)) assert(own(ACTORS, actor), location + ' 的计分角色无效');
    for (const item of stage.fixedSupplies) validReward(item, location);
    assert((stage.playerUnits ?? stage.playerSpawns).length > 0, location + ' 无我方出生点');
    checkSpawns(stage, location);
  }
  for (const region of Object.values(HUB_REGIONS)) {
    for (const node of region.nodes.filter(node => node.stageId != null)) {
      assert.equal(STAGES[node.stageId]?.region, region.id, '据点入口：' + node.id);
    }
  }

  for (const [id, actor] of Object.entries(ACTORS)) {
    assert.equal(actor.actorId, Number(id));
    for (const skill of [...actor.initialSkills, ...actor.unlockSkillsByLevel.map(rule => rule.skillId)]) {
      assert(own(SKILLS, skill), 'ACTORS[' + id + '] 技能无效：' + skill);
    }
  }
  for (const [pair, skill] of Object.entries(CHAIN_COMBOS)) {
    const [first, second] = pair.split('+');
    assert(SKILLS[first] && (SKILLS[second] || TOOLS[second]?.kind === 'gear'), '连携：' + skill.id);
  }
  for (const [skill, rule] of Object.entries(SKILLS)) {
    if (rule.requiresTool) assert(TOOLS[rule.requiresTool]?.kind === 'gear', '技能需求忍具：' + skill);
  }

  function checkLines(lines, location, choiceNodes = new Map()) {
    assert(Array.isArray(lines), location + ' 应为对白列表');
    for (const line of lines) {
      assert.equal(typeof line.text, 'string', location + ' 缺少对白文本');
      if (line.actorId != null) assert(own(ACTORS, line.actorId), location + ' 无效角色');
      if (!line.choices) continue;
      assert(typeof line.id === 'string' && line.id && !choiceNodes.has(line.id), location + ' 分支节点 ID 无效或重复');
      assert(Array.isArray(line.choices) && line.choices.length >= 2, location + ' 分支缺少选项');
      const choiceIds = new Set();
      for (const choice of line.choices) {
        assert(typeof choice.id === 'string' && choice.id && !choiceIds.has(choice.id) && choice.label, location + ' 选项 ID 无效或重复');
        choiceIds.add(choice.id);
        if (choice.rewardItem != null) validReward(choice.rewardItem, location);
        if (Array.isArray(choice.reply)) checkLines(choice.reply, location + '.' + choice.id);
        else if (choice.reply != null) assert.equal(typeof choice.reply, 'string', location);
      }
      choiceNodes.set(line.id, choiceIds);
    }
  }
  for (const [id, entry] of Object.entries(customStories)) {
    assert(own(STAGES, id), 'customStories 关卡：' + id);
    assert(entry.before || entry.after, 'customStories 缺少对白：' + id);
    for (const phase of ['before', 'after']) if (entry[phase]) checkLines(entry[phase], 'customStories.' + id + '.' + phase);
  }
  for (const [id, entries] of Object.entries(customRoundEvents)) {
    assert(own(STAGES, id) && Array.isArray(entries), 'customRoundEvents 关卡：' + id);
    for (const event of entries) {
      assert(Number.isInteger(event.round) && event.round > 0 && ['player', 'enemy'].includes(event.phase), '回合事件：' + id);
      assert(event.lines.length > 0, '回合事件缺少对白：' + id);
      checkLines(event.lines, 'customRoundEvents.' + id);
    }
  }
  for (const [id, entry] of Object.entries(customStageChoices)) {
    assert(own(STAGES, id), 'customStageChoices 关卡：' + id);
    const nodes = new Map();
    for (const phase of ['before', 'after']) {
      const lines = customStories[id]?.[phase] ?? STAGES[id][phase === 'before' ? 'preBattleStory' : 'postBattleStory'];
      checkLines([...(lines ?? []), ...(entry[phase] ?? [])], 'customStageChoices.' + id + '.' + phase, nodes);
    }
    const rewardIds = new Set();
    for (const reward of entry.rewards ?? []) {
      assert(reward.id && !rewardIds.has(reward.id), '重复组合奖励：' + id + '.' + reward.id);
      rewardIds.add(reward.id);
      assert(Object.keys(reward.requires ?? {}).length > 0, '组合奖励缺少条件：' + id);
      for (const [node, choice] of Object.entries(reward.requires)) {
        assert(nodes.get(node)?.has(choice), '组合奖励条件无效：' + node + '.' + choice);
      }
      if (reward.rewardItem != null) validReward(reward.rewardItem, '组合奖励 ' + reward.id);
      if (Array.isArray(reward.reply)) checkLines(reward.reply, '组合奖励 ' + reward.id);
    }
  }

  assert(own(STAGES, customExam.afterStage) && own(STAGES, customExam.nextStage));
  assert.equal(STAGES[customExam.afterStage].nextStageId, customExam.nextStage);
  assert.equal(customExam.passScore, 16);
  assert(customExam.passScore <= customExam.questions.length);
  for (const { choices, answer, prompt } of customExam.questions) {
    assert(prompt && Array.isArray(choices) && choices.length > 1 && Number.isInteger(answer) &&
      answer >= 0 && answer < choices.length, '笔试题目或答案无效');
  }
  assert(customFreeBattle.maps.length > 0 && customFreeBattle.roster.length > 0);
  for (const map of customFreeBattle.maps) {
    assert(map.playerSpawns.length && map.enemySpawns.length, '自由战斗缺少出生点：' + map.mapId);
    checkSpawns(map, '自由战斗.' + map.mapId);
  }
  for (const fighter of customFreeBattle.roster) checkActor(fighter, '自由战斗名单.' + fighter.actorId);
  assert(extraRecipes.length > 0);
  const recipes = new Set();
  for (const { base, material, result } of CRAFT_RECIPES) {
    const key = base + '+' + material;
    assert(!recipes.has(key) && TOOLS[base]?.kind === 'gear' &&
      TOOLS[material]?.kind === 'material' && TOOLS[result]?.kind === 'gear', '强化配方无效或重复：' + key);
    recipes.add(key);
  }

  const usedPreviewIds = new Set();
  for (const [actorId, presets] of Object.entries(customSkillCutins)) {
    assert(own(ACTORS, actorId), 'customSkillCutins 角色：' + actorId);
    for (const [id, fields] of Object.entries(presets)) {
      const location = 'customSkillCutins.' + actorId + '.' + id;
      assert(id === '*' || own(cutinSkills, id), location + ' 的技能 ID 无效');
      if (own(customPreviewSkills, id)) usedPreviewIds.add(id);
      const spec = { ...presets['*'], ...fields };
      assert(spec.sheet && spec.cropY >= 0 && spec.cropH > 0 && spec.cropY + spec.cropH <= 160, location + ' 的裁剪无效');
      const columns = spec.atlasColumns ?? 5;
      const rows = spec.atlasRows ?? 5;
      const png = readFileSync(join(root, spec.sheet));
      assert(Number.isInteger(columns) && columns > 0 && Number.isInteger(rows) && rows > 0 &&
        png.readUInt32BE(16) >= columns * 240 && png.readUInt32BE(20) >= rows * 160, location + ' 的拼图尺寸无效');
      assert([spec.eyeFrame, ...spec.castFrames].every(frame => Number.isInteger(frame) && frame >= 0 && frame < columns * rows),
        location + ' 的拼图帧无效');
    }
  }
  for (const [id, skill] of Object.entries(customPreviewSkills)) {
    assert.equal(skill.id, id);
    assert(!own(SKILLS, id) && !own(chainSkills, id) && usedPreviewIds.has(id), '预览招式 ID 无效：' + id);
    if (skill.actorId != null) assert(customSkillCutins[skill.actorId]?.[id], '专属预览角色与拼图不匹配：' + id);
  }
  for (const [actor, passive] of Object.entries(customCrisisPassives)) {
    assert(own(ACTORS, actor) && own(STAGES, passive.unlockAfterStage), '濒死被动 ID 无效：' + actor);
  }
  assert.equal(CONTACT_STOP_MS, 60);
  const pngSize = path => {
    const data = readFileSync(join(root, path));
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
  };
  for (const id of [36, 37, 38]) {
    assert.equal(ACTORS[id].isSheet, true);
    assert.deepEqual(pngSize(ACTORS[id].sideSprite), [192, 64], '宽幅侧面图 ' + id);
  }
  assert.deepEqual(pngSize(ACTORS[39].sprite), [64, 64]);
  assert.deepEqual(pngSize(ACTORS[40].sprite), [32, 64]);
  assert.deepEqual([ACTORS[35].sprite, ACTORS[35].sideSprite],
    ['./assets/art/dummy-front.png', './assets/art/dummy.png']);
  assert.equal(STAGES[3].guests.find(guest => guest.actorId === 42)?.fixed, true);
  for (const fighters of [STAGES[8].playerUnits, customFreeBattle.roster]) {
    const kakashi = fighters.find(unit => unit.actorId === 7);
    for (const move of ['chidori', 'kancho']) assert(kakashi.skills.includes(move) && SKILLS[move], move);
  }
  assert.equal(customSkillCutins[7].chidori.effect, 'lightning');
  assert.equal(customSkillCutins[7].kancho.effect, 'heavy');
  const attack = { hits: 1, damage: 20, supportDamage: 0, hit: true, target: {} };
  const lightning = createBattleMotion({ ...attack, effect: 'lightning', skillId: 'chidori' });
  assert.equal(lightning.contacts.length, 1);
  assert.equal(lightning.contacts[0].style, 'lightning');
  assert(motionPoses(lightning, .29).caster.x >= 148, '雷切应更快贴身');
  const kancho = createBattleMotion({ ...attack, effect: 'heavy', skillId: 'kancho' });
  const contact = kancho.contacts[0];
  const before = motionPoses(kancho, contact.at, { contact, age: 30 }, 100).target;
  const launched = motionPoses(kancho, .58, { contact, age: 210 }, 100).target;
  assert(launched.y < before.y - 30 && launched.x > before.x, '千年杀需要挑飞与击退');

  const combo = createBattleMotion({
    effect: 'heavy', skillId: 'uzumaki_barrage', hits: 3, damage: 65, supportDamage: 11,
    hit: true, support: {}, target: {},
  });
  assert.equal(combo.contacts.length, 4, '连弹三段与独立支援补刀');
  assert.equal(combo.contacts.reduce((sum, cue) => sum + cue.amount, 0), 65, '伤害跳字总和');
  for (const id of ['kin_senbon','sixty_four','finger_bullets','rotation','parasitic_demon','thread_gentle_fist','vermilion_rasengan']) {
    const skill = SKILLS[id];
    const options = { ...attack, ...skill, skillId:id, effect:skill.effect ?? 'projectile', damage:17 };
    const landed = createBattleMotion(options);
    assert.equal(landed.contacts.length,skill.hits ?? 1,id + '命中段数');
    assert.equal(landed.contacts.reduce((sum,c) => sum+c.amount,0),17,id + '多段合计实际扣血');
    const missed = createBattleMotion({...options,damage:0,hit:false});
    assert(missed.exchange && !missed.contacts.length,id + '闪避只有未命中表现');
    assert.equal(missed.shots.length,landed.shots.length,id + '躲开后仍发出全部投射物');
  }
  assert.equal(createBattleMotion({...attack,target:null,damage:0,effect:'support',skillId:'rotation'}).contacts.length,0,'自用回天不应受击');
  assert.equal(combo.contacts.filter(cue => cue.slam).length, 1);
  assert(motionPoses(combo, .32).caster.x >= 148, '近战突进必须跨过中线');
  assert(motionPoses(combo, .55).target.y < motionPoses(combo, .3).target.y, '连弹需挑飞目标');
  assert.equal(motionPoses(combo, 1).caster.x, 58, '近战收势归位');
  return Object.keys(STAGES).length + ' 关、' + customFreeBattle.maps.length + ' 张自由地图、' + extraRecipes.length + ' 条扩展配方，出生点越界 0';
}
