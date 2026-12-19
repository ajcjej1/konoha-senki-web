import { occupies } from '../core/combatRules.js';
import { chestRewardClaimed } from '../core/campaignRewards.js';
import { deployTrainingPair, prepareChidoriLesson, kinReposition, trainingRockRows, drawTrainingRocks } from '../core/monthTraining.js';
import { isLateMission } from '../core/lateMission.js';
import { storyHint } from '../core/storyHint.js';
import { batchHint, otherPit, canGrapple, atCrossroads } from '../core/batchATactics.js';
import { reachablePanels, hitEarthPanel, revealEarthWall } from '../core/round3Pursuit.js';
import { drawEarthDome } from './pursuitField.js';
import {boundSakura,canFreeSakura,cutSandKnot,drawSandBinding,rescueSpriteAt,sandKnots,sandRescueHint} from './sandRescue.js';
import { hotelPillars, hotelLimit, waterBallAction, practiceWaterBall } from '../core/round3Hotel.js';
import { armExamAttack, commitExamStep, createExamState, currentExamStep, cutsSpiderWeb, examActionLimit, examHint, examPositions, examSkillCostLabel, restoreExamWarning, sameTile, visibleExamWarning } from '../core/examEncounter.js';
import { initInoDuel, inoCommand, inoDestination, inoHint, layInoHair } from '../core/inoDuel.js';
import { linkShadows, reflectedCell } from '../core/shadowDuel.js';
import { akamaruUnit, initKibaDuel, kibaTurn, completeKibaTechnique } from '../core/kibaDuel.js';
import { isThreeKibaMelee, runKibaConfusion } from '../core/kibaConfusion.js';
import {partOneLimit,applyPartOneSelf,springHairSnare,partOneCounter,pierceVictims,paintButterflyWings} from '../core/partOneCombat.js';
import { runTacticalEnemy, battleAttackCells, tacticalFanCells, tacticalThreatCells, approachFiringPosition } from '../core/tacticalAI.js';
import { activeTechniques, suggestedCast, impactLandings, linkedAttack } from '../core/techniqueChoice.js';
import { nearestLegalLanding, initTacticalBattle, advanceTacticalPhases, battleOutcome, tacticalObjectiveMet, recordTacticalHit, tacticalBoss, tacticalLinks, cutTacticalWeb, awakeningStatus, awakenUnit, refreshAwakenings, syncAwakeningSkills } from '../core/tacticalEncounter.js';
import {hpAfterDamage} from '../core/tacticalHealth.js';
import { restoreRoofTerrain, canBuildObstacle, buildEarthWall, expireEarthWalls, damageRoofTree, burningTreeBehind, reconcileSeals, sealTarget, invasionLimit, invasionHint, noteInvasionHit, shareGuardDamage, runInvasionTechnique } from '../core/invasionBattle.js';
import { drawRoofObstacles, drawInvasionObstacle } from './invasionField.js';
import { applyEncounterSkills, campaignSkills } from '../data/campaignSkills.js';
import { playEncounterCutins } from './encounterCutins.js';
import { applyBeastForm, beastAppearance, beastSkillLimit, beginBeastTurn, companionOf, ensureAkamaru, insectSealBlocks, insectSealSurcharge, markBonus, resolveBeastInsectHit, splitWolf, updateWolfSkills } from '../core/beastInsectBattle.js';
import { ensureStorySummons, openSummonCells, placeBeast } from '../core/battleSummons.js';
import { drawHairSnare, drawExamField, drawExamProp, drawMindTransfer, drawValleyClash, examFormArt, examScenery, examSprite } from './examField.js';
import { MODEL_SHEETS, drawFieldPose, fieldModelFrame } from '../data/directionalModels.js';
import { paintGroundShadow } from './stageSprite.js';
import { STORY_EXPRESSIONS } from '../data/uiAssetManifest.js';
import { ACTORS } from '../data/actors.js';
import { CHAIN_COMBOS, SKILLS, getEffectiveSkillStats as baseSkillStats } from '../data/skills.js';
import { healingAmount, recoveryLabel, TOOLS } from '../data/tools.js';
import { SCENE_TRACKS } from '../data/soundtrackManifest.js';
import { customCrisisPassives, customRoundEvents, LEE_GATE_NAMES } from '../data/customPlay.js';
import { battleArena, battlefieldArt, drawBattleBanner, drawStrip, loadArena, loadBattleImage,
  loadCutinRecord, preloadActor, preloadRoster, resolveCutinRecord } from './battleAssets.js';
import { BATTLE_TILE_HEIGHT as TILE_H, BATTLE_TILE_WIDTH as TILE_W, createBattleUnits, deployedSkills, restoreStoryEnemyStats } from './battleDeployment.js';
import { battleCueForStage } from './battleAudio.js';
import { animateAtSpeed, getStagePresentation, playBattleStage, sideSpriteFrame, toStageUnit } from './battleStage.js';
import { drawBattleFloor, drawFieldObjects, showFieldGuide } from './fieldRoutes.js';
import { drawOrderTiles, drawOrderFocus, watchCommand, watchPanel, planReport, matchBar } from './fieldOrders.js';
import { activeWatch, startWatch, triggerWatch, usesSquadOrders, clearLegacyOrders } from '../core/formation.js';
import { dangerMap, planStep } from '../core/fieldPlanning.js';
import { aimChange, controlPosts, matchResult, settlePosts } from '../core/squadMatch.js';
import { commitImpact, forecastImpact } from '../core/fieldImpact.js';
import { drawImpactEffect, drawImpactPreview, drawImpactLandings, impactHint, impactText } from './fieldImpact.js';
import { prepareField, routeSnapshot, routeLabel, fieldOptions, useField, canChannel, canRecoverMoving, movementRecovery, drawFromSeal } from '../core/fieldRoutes.js';
import { arenaFeatureLabel } from '../data/arenaTerrain.js';
import { drawFieldModel, drawWaterPrison } from './battleFieldModels.js';
import { drawTagExplosion } from './battleStageEffects.js';
import { renderStoryScreen } from './storyScreen.js';
import { openTacticsMenu } from './tacticsMenu.js';
import { computeStatsAtLevel } from '../core/growth.js';
import {
  advanceUnitEffects,
  applyBound,
  applyDefenseDown,
  applyPoison,
  applySkillBuffs,
  applyStatDown,
  barrierBlocks,
  canPassTerrain,
  cleanseAilments,
  computeAttackCells,
  canCounterGrab,
  computeMoveRange,
  computeSubstituteLandingCells,
  computeThreatCells,
  effectiveAgility,
  effectiveAttack,
  effectiveDefense,
  faceDeploymentOpponent,
  facingToward,
  findMovePath,
  getCross5Cells,
  getBlastCells,
  manhattan,
  predictAttack,
  resolveChainCombo,
  rollAttack,
  tickPoison,
} from '../core/combatRules.js';
import { audio } from '../core/audio.js';
import { otherSide, seededRandom } from '../core/multiplayer.js';

const loadSprite = loadBattleImage;
const isWaterPrisoner = unit => unit.actorId === 42 || (unit.actorId === 7 && unit.fixed && unit.side === 'player');
const isPinned = unit => unit.fixed || isWaterPrisoner(unit);
const isSummonSkill = category => category === 'summon_clone' || category === 'summon_beast';
const isSelfSkill = skill => skill.selfTarget || skill.selfHeal || skill.category === 'self_buff';
const defenseNames = { substitute: '替身术', puppet:'傀儡替身', smoke: '烟玉', sharingan: '写轮眼' };
const smokeSlot = unit => unit.gear.findIndex(id => TOOLS[id]?.category === 'defense');
const opposing = (a, b) => (a.side === 'enemy') !== (b.side === 'enemy');
const sharinganLinks = new Set(['combo', 'fireball', 'chidori', 'sasuke_chidori', 'lions_barrage']);
const warehouseEmptyLines = more => [
  { speaker: '小樱', text: more ? '……什么都没有啊！' : '……里面什么都没有啊！' },
  { speaker: '鸣人', text: more ? '搞什么啊？这宝箱是空的啊！！' : '什么？这宝箱里什么都没有啊！！' },
  ...(more ? [{ speaker: '佐助', text: '看来是弄错了……' }] : []),
];

function bodyCopies(battle,unit) {
  return battle.units.filter(u=>u.isClone && u.cloneKind!=='beast' && u.ownerId===unit.id && u.hp>0);
}

function disguiseAs(battle,unit,target,turns) {
  const appearance=battle.stage.exam ? examSprite(battle,target) : null;
  for (const member of [unit,...bodyCopies(battle,unit)]) {
    member.visualActorId=target.visualActorId ?? target.actorId;
    member.disguiseTurns=turns;
    member.disguisedAsEnemy=opposing(unit,target);
    member.inheritedDisguise=member!==unit;
    member.disguiseForm=appearance; member.disguiseSourceId=target.id;
  }
}

function restoreDisguise(battle,unit) {
  for (const member of [unit,...bodyCopies(battle,unit).filter(u=>u.inheritedDisguise)]) {
    member.disguiseTurns=0;
    member.visualActorId=member.actorId;
    member.disguisedAsEnemy=false;
    member.inheritedDisguise=false;
    delete member.disguiseForm; delete member.disguiseSourceId;
  }
}

function statusTags(unit) {
  return [
    unit.fourLegTurns>0 && '四脚 '+unit.fourLegTurns, unit.mergedDog && '合体 '+unit.wolfTurns,
    unit.scentMark && '气味标记',unit.insectTrace && '雌虫追踪',unit.insectSeal && '虫塞封术',
    unit.darknessUntil && '黑暗行 · 视距2',unit.waterWallUntil && '水阵壁',unit.guardUntil && '护主',
    unit.gateTurns > 0 && `八门(第${unit.gateStage}门)`,
    unit.butterfly && '蝶化', unit.unweighted && '卸下负重', unit.rotationTurns && '回天',unit.drunkenTurns && '醉拳',
    unit.poison && `毒 ${unit.poison.turns}`,
    unit.defenseDown && `防↓ ${unit.defenseDown.turns}`,
    unit.statDown && `${unit.statDown.affectsDefense === false ? '攻敏' : '攻防敏'}↓${Math.round(unit.statDown.pct * 100)}% (${unit.statDown.turns})`,
    unit.bound && `定身(${unit.bound.turns})`,
    unit.attackBuff && `攻↑ ${unit.attackBuff.turns}`,
    unit.defenseBuff && `防↑ ${unit.defenseBuff.turns}`,
  ].filter(Boolean);
}

export function mapSpriteFrame(unit, template, main, side, step) {
  const sideways = unit.facing === 1 || unit.facing === 3;
  if (side?.naturalWidth) {
    return { image: side, ...sideSpriteFrame(side, step), flip: unit.facing === 1 };
  }
  if (!main?.naturalWidth) return null;
  if (!template.isSheet) {
    return { image: main, sx: 0, w: main.naturalWidth, h: main.naturalHeight, flip: unit.facing === 1 };
  }
  const w = main.naturalWidth / 9;
  const facesLeft = template.actorId === 1;
  let column = step;
  if (unit.facing === 0) column = 3 + step;
  if (sideways) column = facesLeft ? (step === 0 ? 7 : 8) : 6 + step;
  const flip = sideways && (facesLeft ? unit.facing === 1 : unit.facing === 3);
  return { image: main, sx: column * w, w, h: main.naturalHeight, flip };
}

function renderSkillTags(tags = []) {
  return tags.map(t => `<span class="tag-pill tag-${t.cls}">${t.label}</span>`).join('');
}

export function renderBattleScreen({ uiLayer, canvas, gameState, stage, mapData, resume, getSpeed, setSpeed, onRestart, onRetreat, onVictory, onDefeat, onSuspend, registerDebug, random = () => Math.random() }) {
  const ctx = canvas.getContext('2d');
  const rescueFigures=[];
  const modal = document.getElementById('modal-layer');
  audio.playBgm(stage.bgm);
  const stageBattleCue = stage.battleCue ?? battleCueForStage(stage.id);
  audio.prepareBattleMusic(stage.bgm, stageBattleCue);
  const hotseatPvp = Boolean(stage.hotseatPvp);
  const online = stage.online;
  if (online) random = seededRandom(stage.matchSeed);
  const iceField = stage.id === 7 || stage.id === 107;
  const mistField = stage.id === 8;
  const turnLabel = side => side === 'player' ? '1P 行动' : '2P 行动';
  const manualTurn = () => hotseatPvp || battle.phase === 'player';
  const controlled = unit => unit.side === (hotseatPvp ? battle.phase : 'player');
  const techniquePlay=activeTechniques(stage);
  const canRegainChakra = unit => unit.side==='enemy' ? Boolean(techniquePlay && canChannel(unit) && !unit.defensiveOnly) :
    !stage.free && !stage.practice && !stage.physicalOnly &&
    (stage.standardMission || stage.squadMatch && canChannel(unit) || (isLateMission(stage) && stage.tactical && !stage.fixedDeployment && !stage.exam?.training &&
      !unit.sealedTurns && !unit.tenketsuTurns && !unit.insectSeal)) &&
    unit.side === 'player' && !unit.isClone && unit.chakra < unit.maxChakra;
  const visibleSide = () => online?.side ?? (hotseatPvp ? battle.phase : 'player');
  const isHiddenClone = unit => unit.isClone && unit.cloneKind !== 'beast' && unit.side !== visibleSide() && !unit.scentMark && !unit.insectTrace;
  const canActLocally = () => !online || (battle.mode === 'substitutePlace'
    ? battle.substitutePending?.side === online.side : battle.phase === online.side);
  const breaksDisguise = (unit,action) => (hotseatPvp || unit.side === 'player') && unit.disguiseTurns > 0 &&
    unit.disguisedAsEnemy && !(unit.actorId===1 && !unit.isClone && action?.skillId==='combo' && isThreeKibaMelee(battle));
  const unitIdentity = unit => {
    if (unit.mergedDog) return '双头狼';
    if (unit.actorId===87 && unit.visualActorId===8 && !stage.exam?.kibaDuel) return '赤丸 · 兽人分身';
    if (unit.cloneKind==='beast') return '通灵兽';
    const awakening=stage.tactical?.awakenings?.[unit.ownerId ?? unit.id];
    if (unit.battleForm && awakening) return awakening.label+(unit.isClone && !isHiddenClone(unit) ? '·分身' : '');
    if (!unit.isClone && unit.side === 'enemy' && battle.exam?.form === 'curse-seal-two') return '咒印二阶';
    return !unit.isClone || isHiddenClone(unit) ? '本体' : unit.cloneKind === 'illusion' ? '分身' : '影分身';
  };
  const apparentHealth = unit => isHiddenClone(unit)
    ? { hp: unit.hp > 0 ? unit.maskedMaxHp : 0, maxHp: unit.maskedMaxHp }
    : { hp: unit.hp, maxHp: unit.maxHp };
  let resultDelivered = false;

  const fieldArt = battlefieldArt(stage);
  const mapImg = loadBattleImage(fieldArt.map, 'high');
  const trainingRocks=stage.id===54 ? loadBattleImage('./assets/art/map-24.webp') : null;
  const atmosphere = iceField ? loadBattleImage('./assets/art/haku-ice-layer.png')
    : mistField ? loadBattleImage('./assets/art/zabuza-mist-layer.png') : null;
  const chestImg = loadBattleImage(fieldArt.chest);
  const cursorImg = loadBattleImage('./assets/art/cursor.png');
  const arena = battleArena(stage, mapData);

  const scenery = examScenery(stage);
  const units = createBattleUnits(stage, gameState);
  mapData = prepareField(stage,mapData,resume?.route,resume?.units);
  preloadRoster(resume?.units ?? units);
  for (const {form} of Object.values(stage.tactical?.awakenings ?? {})) {
    loadSprite(MODEL_SHEETS[form]);
    if (examFormArt[form]) loadSprite(examFormArt[form]);
  }
  const curseStep = stage.exam?.steps?.findIndex(step => step.form === 'curse-seal-two') ?? -1;
  if (curseStep >= 0) loadSprite(MODEL_SHEETS['curse-' + units.find(unit => unit.side === 'enemy').actorId]);

  const battle = {
    stage,
    map: mapData,
    units,
    chests: (stage.chests || []).map(c => ({ ...c, opened: false })),
    puppetsDisabled: false,
    round: 1,
    phase: 'player', // 'player' | 'enemy'
    killsByActorId: {},
    harvests: {},
    cropTotals: {player: 0, enemy: 0},
    obtainedLoot: [],
    mode: 'browse',
    activeUnit: null,
    selectedInspectUnit: units[0],
    cursor: { x: units[0].x, y: units[0].y },
    highlightCells: [],
    highlightColor: 'rgba(72, 255, 255, 0.52)',
    aoePreviewCells: [],
    threatCells: [],
    fieldEffects: [],
    roundEventsShown: new Set(),
    crisisTriggered: new Set(),
    announcement: null,
    ending: false,
    facingChoice: 2,
    facingCommitted: false,
    cloneSerial: 0,
    cloneDestination: null,
    pendingAction: null, // { kind, id, name, power, hits, range, accuracy, chakraCost, lineOnly, globalMap, aoeShape, chainable, toolIndex }
    chainFirstSkill: null,
    hoveredTarget: null,
    prediction: null,
    chakraDraft: 0,
    substitutePending: null, // { unit, attacker }
    vfxList: [], // 地图特效队列：{ x, y, type, startTime, duration }
    cameraX: 0,
    cameraY: 0,
    rafId: null,
    destroyed: false,
  };
  function getEffectiveSkillStats(id,rank) {
    const base=baseSkillStats(id,rank);
    return base && stage.tactical?.skillMods?.[id] ? {...base,...stage.tactical.skillMods[id]} : base;
  }
  if (stage.exam) createExamState(battle);
  if (resume) {
    for (const key of ['round', 'units', 'chests', 'puppetsDisabled', 'killsByActorId', 'harvests', 'cropTotals',
      'obtainedLoot', 'cursor', 'cloneSerial', 'exam', 'cameraX', 'cameraY']) battle[key] = structuredClone(resume[key] ?? battle[key]);
    battle.roundEventsShown = new Set(resume.roundEventsShown);
    const upgradedEnemyStats=[46,49,50,51].includes(stage.id) && resume.storyEnemyStatsVersion<2;
    if (!resume.storyEnemyStatsVersion || upgradedEnemyStats) restoreStoryEnemyStats(stage, units, battle.units);
    for (const unit of battle.units.filter(u=>!u.isClone && !u.mergedDog)) {
      const encounter = stage.enemies.find((e, i) => (e.id ?? 'e_' + i) === unit.id);
      if (!stage.fixedDeployment && !(stage.id===54 && resume.tactical)) unit.skills=deployedSkills(stage,unit.actorId,unit.skills,encounter);
    }
    if (!stage.tactical && [55,78,79,178].includes(stage.mapId)) {
      const live=battle.units.filter(unit=>unit.hp>0);
      const occupied=new Set(live.map(unit=>unit.x+','+unit.y));
      for(const unit of live) {
        if(canPassTerrain(mapData.terrainRows[unit.y]?.[unit.x],unit))continue;
        const cell=nearestLegalLanding(battle,unit,occupied);
        if(cell) {
          Object.assign(unit,cell,{moveOrigin:null});
          occupied.add(cell.x+','+cell.y);
        }
      }
    }
    if (stage.exam?.inoDuel) initInoDuel(battle);
    if (stage.exam?.shadowDuel) {
      const kin=battle.units.find(u=>u.actorId===19 && u.side==='enemy');
      if(kin)kin.fixed=false;
    }
    if (stage.exam?.kibaDuel) {
      const kiba=battle.units.find(u=>u.side==='enemy');
      const migrated=battle.exam.fourLegs==null || !akamaruUnit(battle);
      initKibaDuel(battle);
      if (migrated) {
        armExamAttack(battle,battle.units.find(u=>u.side==='player'&&!u.isClone),kiba);
      }
    }
    if (stage.exam?.kibaDuel && !battle.exam.appliedStoryDisguise && [2,3].includes(battle.exam.index)) {
      const naruto = battle.units.find(u=>u.actorId===1 && !u.isClone && u.side==='player');
      const kiba = battle.units.find(u=>u.actorId===8 && !u.isClone && u.side==='enemy');
      if (naruto && kiba && !naruto.disguiseTurns) disguiseAs(battle,naruto,kiba,4-battle.exam.index);
      battle.exam.appliedStoryDisguise = true;
    }
    if (stage.exam?.shadowDuel && battle.exam.index>=3 && !battle.exam.shadowLink) {
      const hero=battle.units.find(u=>u.side==='player' && !u.isClone);
      const kin=battle.units.find(u=>u.side==='enemy');
      Object.assign(hero,{x:5,y:9,moveOrigin:null});
      Object.assign(kin,{x:7,y:6});
      battle.exam.index=3;
      linkShadows(battle,hero,kin);
    }
    if (curseStep >= 0 && battle.exam.index > curseStep) battle.exam.form = 'curse-seal-two';
    battle.crisisTriggered = new Set(resume.crisisTriggered);
    const unit = id => battle.units.find(member => member.id === id);
    battle.selectedInspectUnit = unit(resume.inspectId) ?? battle.units[0];
    battle.activeUnit = unit(resume.activeId) ?? null;
    battle.mode = battle.activeUnit && resume.mode === 'menu' ? 'menu' : 'browse';
    battle.fieldEffects = (resume.fieldEffects ?? []).map(({ ownerId, ...effect }) => ({ ...effect, owner: unit(ownerId), placedAt: performance.now() - 500 })).filter(effect => effect.owner);
  }

  if (stage.tactical) {
    initTacticalBattle(battle,units,resume);
    if (stage.id===54) {
      const state=battle.tactical;
      state.lesson??='pact';
      const oldSasuke=battle.units.find(u=>u.id==='p_2');
      if(resume && !resume.tactical && (oldSasuke || resume.exam?.index>=2)){
        deployTrainingPair(battle,st=>createBattleUnits(st,gameState),oldSasuke);
        if(resume.exam?.index>=3)state.eyeUntil=battle.round+1;
      } else if(!resume || !resume.tactical) {
        const lead=battle.units.find(u=>u.id==='p_1');
        if(lead){
          if(!resume)lead.chakra=Math.min(lead.chakra,1);
          else {
            // In the old lesson Kakashi stood in both halves under the same enemy ID.
            const mentor=units.find(u=>u.id==='e_0');
            battle.units=battle.units.filter(u=>u.side!=='enemy');
            const reserved=new Set(battle.units.filter(u=>u.hp>0).map(u=>u.x+','+u.y));
            Object.assign(mentor,nearestLegalLanding(battle,mentor,reserved));
            battle.units.push(mentor);
            if(resume.exam?.index>=1)lead.chakra=Math.max(Math.min(3,lead.maxChakra),lead.chakra);
          }
        }
      }
      if(state.lesson==='chidori'){
        prepareChidoriLesson(battle.units.find(u=>u.id==='p_2'));
        battle.map={...battle.map,terrainRows:trainingRockRows};
      }
    }
    restoreRoofTerrain(battle,Boolean(resume?.tactical));
    mapData=battle.map;
    // Legacy saves replace the deployed units, so rebind inspector/menu references by ID.
    const restoredId=id=>battle.restoredUnitId?.(id) ?? id;
    battle.selectedInspectUnit=battle.units.find(u=>u.id===restoredId(battle.selectedInspectUnit?.id)) ?? battle.units[0];
    battle.activeUnit=battle.units.find(u=>u.id===restoredId(battle.activeUnit?.id)) ?? null;
    battle.fieldEffects=battle.fieldEffects.map(effect=>({...effect,owner:battle.units.find(u=>u.id===restoredId(effect.owner.id))})).filter(effect=>effect.owner);
    for (const u of battle.units) {
      preloadActor(ACTORS[u.visualActorId] ?? ACTORS[u.actorId]);
      const form=beastAppearance(battle,u) || (stage.exam && examSprite(battle,u)) || u.battleForm;
      if (form) loadSprite(MODEL_SHEETS[form]);
    }
  }

  const squadOrders=usesSquadOrders(battle);
  if (resume) clearLegacyOrders(battle);

  // 计算画布缩放与镜头（支持自由拖动/滚轮浏览全图）
  const mapPixelW = mapData.width * TILE_W;
  const mapPixelH = mapData.height * TILE_H;
  let closeView=Boolean(mapData.route && resume?.route?.closeView);
  let scale,viewW,viewH,maxCameraX,maxCameraY;
  function sizeCamera() {
    scale=canvas.width / (closeView ? 10*TILE_W : mapPixelW);
    viewW=canvas.width/scale;
    viewH=canvas.height/scale;
    maxCameraX=Math.max(0,mapPixelW-viewW);
    maxCameraY=Math.max(0,mapPixelH-viewH);
  }
  sizeCamera();
  const cameraPosition = (x, y) => ({
    cameraX: Math.max(0, Math.min(maxCameraX, x)), cameraY: Math.max(0, Math.min(maxCameraY, y)),
  });
  const clampCamera = () => Object.assign(battle, cameraPosition(battle.cameraX, battle.cameraY));
  let cameraGoal;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const focusCameraOn = (gx, gy, smooth = false) => {
    const next = cameraPosition((gx + .5) * TILE_W - viewW * .5, (gy + .5) * TILE_H - viewH * .45);
    if (stage.id === 62 && battle.exam.form !== 'human' && gy <= 14) {
      const guardian = battle.units.find(unit => unit.side === 'enemy' && !unit.isClone);
      if (guardian) next.cameraY = Math.min(next.cameraY, Math.max(0, (guardian.y + 1) * TILE_H - 72 - 20));
    }
    if (smooth && !reduceMotion) cameraGoal = next;
    else {
      cameraGoal = null;
      Object.assign(battle, next);
    }
  };
  for (const unit of battle.units.filter(u=>[8,9].includes(u.actorId) && !u.isClone)) {
    if (!unit.mergedDog && !stage.fixedDeployment) unit.skills=deployedSkills(stage,unit.actorId,unit.skills);
    updateWolfSkills(unit);
    if (unit.actorId===8) {
      loadSprite(MODEL_SHEETS['four-legs']); loadSprite(MODEL_SHEETS['double-wolf']);
      if (stage.id===72 && !unit.mergedDog && unit.side==='player' && !battle.units.some(u=>u.ownerId===unit.id && u.actorId===87)) ensureAkamaru(battle,unit);
    }
  }
  if (resume) clampCamera();
  else focusCameraOn(battle.cursor.x, battle.cursor.y);

  // ===== 主画布渲染循环 =====
  // Adjacent cells share an edge. Two alternating paths keep that edge double-stroked.
  const gridPaths = [new Path2D(), new Path2D()];
  for (let y = 0; y < mapData.height; y++) {
    for (let x = 0; x < mapData.width; x++) {
      gridPaths[(x + y) % 2].rect(x * TILE_W, y * TILE_H, TILE_W, TILE_H);
    }
  }
  let movePreview;
  let impactSpots=[];
  const techniqueIO={read:getEffectiveSkillStats,canUse:canUseSkill,open:isOpenGround};
  const threatIO={skill:(u,id)=>getEffectiveSkillStats(id,u.skillRanks?.[id]),canUse:canUseSkill};
  let planning=false;
  let preview=null, danger=null, watchFace=0;
  const canPlan=()=>squadOrders && battle.phase==='player' && ['browse','menu','move'].includes(battle.mode)
    && !(battle.mode==='move' && (battle.exam?.deadline || battle.exam?.shadowLink || battle.activeUnit?.heldByYoroi));
  function refreshPlan(warning) {
    if (battle.mode!=='move') preview=null;
    if (!planning || !canPlan()) { danger=null; return; }
    danger=dangerMap(preview?.board??battle,threatIO,warning);
  }
  function togglePlan() {
    if (!canPlan())return;
    planning=!planning;
    preview=null;
    battle.threatCells=[];
    audio.playSfx('cursor');
    renderOverlay();
  }
  const drawFrame = () => {
    if (battle.destroyed) return;
    const nowMs = performance.now();
    if (cameraGoal) {
      const dx = cameraGoal.cameraX - battle.cameraX;
      const dy = cameraGoal.cameraY - battle.cameraY;
      battle.cameraX += dx * .24;
      battle.cameraY += dy * .24;
      if (Math.hypot(dx, dy) < .6) {
        Object.assign(battle, cameraGoal);
        cameraGoal = null;
      }
    }
    // The opaque skill stage has its own canvas. Keep the camera up to date behind it.
    if (!modal.hidden && modal.firstElementChild?.classList.contains('skill-stage')) {
      battle.rafId = requestAnimationFrame(drawFrame);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-battle.cameraX, -battle.cameraY);

    const floor = mapImg?.complete && !mapImg.naturalWidth && fieldArt.map !== stage.mapImage
      ? loadBattleImage(stage.mapImage) : mapImg;
    if (trainingRocks?.naturalWidth && battle.tactical.lesson==='chidori') {
      drawTrainingRocks(ctx,trainingRocks,TILE_W,TILE_H);
    } else if (floor?.naturalWidth) {
      drawBattleFloor(ctx,mapData,floor);
    } else {
      ctx.fillStyle = '#385426';
      ctx.fillRect(0, 0, mapPixelW, mapPixelH);
    }

    // 网格线（对齐 GBA 原版深绿细网格，让青蓝/亮黄/橙色范围格更清晰）
    ctx.strokeStyle = 'rgba(28, 48, 22, 0.32)';
    ctx.lineWidth = 0.5;
    for (const path of gridPaths) ctx.stroke(path);

    // 高亮格（原版 GBA 配色：移动青蓝、临敌亮黄、攻击/技能/替身橙色；移动悬停绘制橙色行走路径预览）
    const aliveEnemiesForMove = battle.mode === 'move'
      ? battle.units.filter(u => opposing(battle.activeUnit, u) && u.hp > 0)
      : [];
    for (const c of battle.highlightCells) {
      const isSelfCell = battle.mode === 'move' && battle.activeUnit
        && c.x === battle.activeUnit.x && c.y === battle.activeUnit.y;
      const nearEnemy = !isSelfCell && aliveEnemiesForMove.length > 0
        && aliveEnemiesForMove.some(e => manhattan(c, e) === 1);
      const selected = battle.mode === 'target' && c.x === battle.cursor.x && c.y === battle.cursor.y;
      ctx.fillStyle = selected ? 'rgba(255, 239, 74, 0.78)'
        : nearEnemy ? 'rgba(255, 238, 68, 0.62)' : battle.highlightColor;
      ctx.fillRect(c.x * TILE_W, c.y * TILE_H, TILE_W, TILE_H);
    }

    if (battle.mode === 'move' && battle.activeUnit
        && battle.highlightCells.some(c => c.x === battle.cursor.x && c.y === battle.cursor.y)) {
      const { x, y } = battle.cursor;
      // Each move selection gets a fresh range. Reuse its preview while the cursor rests.
      if (movePreview?.range !== battle.highlightCells || movePreview.x !== x || movePreview.y !== y) {
        movePreview = { range: battle.highlightCells, x, y, path: findMovePath(battle, battle.activeUnit, x, y) };
      }
      if (movePreview.path.length > 0) {
        ctx.fillStyle = 'rgba(244, 164, 68, 0.68)';
        for (const step of movePreview.path) {
          ctx.fillRect(step.x * TILE_W + 2, step.y * TILE_H + 2, TILE_W - 4, TILE_H - 4);
        }
      }
    }

    for (const cell of danger?[]:battle.threatCells) {
      ctx.strokeStyle = 'rgba(245, 64, 58, 0.85)';
      ctx.fillStyle = 'rgba(220, 45, 38, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(cell.x * TILE_W, cell.y * TILE_H, TILE_W, TILE_H);
      ctx.strokeRect(cell.x * TILE_W + 1, cell.y * TILE_H + 1, TILE_W - 2, TILE_H - 2);
    }

    if (squadOrders) drawOrderTiles(ctx,battle,danger,watchFace);
    for (const effect of battle.fieldEffects) {
      if(effect.fieldSnare){drawHairSnare(ctx,effect.x,effect.y);continue;}
      if(effect.wallPlacement){drawInvasionObstacle(ctx,'wall',effect.x*TILE_W,effect.y*TILE_H);continue;}
      drawFieldModel(ctx, effect.kind, effect.x * TILE_W, effect.y * TILE_H,
        effect.expires - battle.round, battle.phase, nowMs, effect.placedAt);
    }

    // AOE 黄色高亮（如凤仙火 5 格，叠加亮黄框以与橙色攻击范围清晰区分）
    if (battle.aoePreviewCells.length > 0) {
      ctx.fillStyle = 'rgba(255, 239, 74, 0.66)';
      ctx.strokeStyle = 'rgba(255, 252, 200, 0.9)';
      ctx.lineWidth = 1;
      for (const c of battle.aoePreviewCells) {
        ctx.fillRect(c.x * TILE_W, c.y * TILE_H, TILE_W, TILE_H);
        ctx.strokeRect(c.x * TILE_W + 0.5, c.y * TILE_H + 0.5, TILE_W - 1, TILE_H - 1);
      }
    }

    if (stage.exam) drawExamField(ctx, battle);
    if (stage.id===161) drawRoofObstacles(ctx,battle.tactical);
    if (stage.id===69 && stage.tactical) drawEarthDome(ctx,battle);
    if(stage.id===63 && !mapData.route) {
      for(const {x,y} of hotelPillars) {
        const left=x*TILE_W,top=y*TILE_H;
        ctx.fillStyle='#493a32'; ctx.fillRect(left+2,top+2,TILE_W-4,TILE_H-4);
        ctx.fillStyle='#945f42'; ctx.fillRect(left+4,top+1,TILE_W-8,TILE_H-5);
        ctx.fillStyle='#c09266'; ctx.fillRect(left+6,top+2,3,TILE_H-7);
      }
    }
    if (stage.tactical) {
      ctx.save();
      ctx.lineWidth=2;
      const giant=battle.units.find(u=>u.size>1 && u.hp>0);
      if(giant){
        ctx.fillStyle='rgba(155,103,48,.26)';
        ctx.fillRect(giant.x*TILE_W,giant.y*TILE_H,giant.size*TILE_W,giant.size*TILE_H);
        ctx.strokeStyle='#c6a366';
        ctx.strokeRect(giant.x*TILE_W+1,giant.y*TILE_H+1,giant.size*TILE_W-2,giant.size*TILE_H-2);
      }
      for (const {from,to,color} of tacticalLinks(battle)) {
        ctx.strokeStyle=color;
        ctx.beginPath();
        ctx.moveTo(((from.renderX ?? from.x)+.5)*TILE_W,((from.renderY ?? from.y)+.5)*TILE_H);
        ctx.lineTo(((to.renderX ?? to.x)+.5)*TILE_W,((to.renderY ?? to.y)+.5)*TILE_H);
        ctx.stroke();
      }
      ctx.restore();
    }
    const duelist = battle.units.find(unit => unit.grabCells?.length);
    const sweep = duelist?.grabKind === 'sweep';
    for (const cell of duelist?.grabCells ?? []) {
      const x = cell.x * TILE_W, y = cell.y * TILE_H;
      ctx.fillStyle = sweep ? 'rgba(192,84,28,0.60)' : 'rgba(34,100,203,0.55)';
      ctx.fillRect(x, y, TILE_W, TILE_H);
      ctx.strokeStyle = sweep ? '#ffdaa0' : '#a6f5ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1, y + 1, TILE_W - 2, TILE_H - 2);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('!', x + 3, y + 11);
    }

    drawFieldObjects(ctx,mapData,battle.round,reduceMotion ? 0 : performance.now());
    for (const ch of battle.chests) {
      if (ch.opened) continue;
      if (chestImg.naturalWidth) {
        ctx.drawImage(chestImg, ch.x * TILE_W, ch.y * TILE_H - 14, 32, 32);
      } else {
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(ch.x * TILE_W + 7, ch.y * TILE_H + 3, 18, 11);
      }
    }

    // 按纵深绘制，宽幅侧面和单帧按格心及脚底对齐。
    const fieldScenery=stage.exam?.kibaDuel ? scenery.filter(prop=>prop.label!=='赤丸') : scenery;
    const sortedUnits = [...battle.units.filter(u => u.hp > 0 || battle.valleyClash?.enemy === u), ...fieldScenery].sort((a, b) => (a.renderY ?? a.y) - (b.renderY ?? b.y));
    const walkFrame = Math.floor(nowMs / 85) % 3;
    rescueFigures.length=0;
    const idleFrame = Math.floor(nowMs / 420) % 2;
    const inspectPit=mapData.route && battle.mode==='browse' &&
      mapData.route.craters.some(p=>sameTile(p,battle.cursor));
    for (const u of sortedUnits) {
      if (u.label) { drawExamProp(ctx, u, battle, nowMs); continue; }
      const tpl = ACTORS[u.visualActorId] || ACTORS[u.actorId];
      const tied=u.id==='p_3' && boundSakura(battle)===u;
      const previewFacing = tied ? 2 : battle.mode === 'facing' && battle.activeUnit?.id === u.id ? battle.facingChoice : u.facing;
      const side = (previewFacing === 1 || previewFacing === 3) ? loadSprite(tpl.sideSprite) : null;
      const step = u.ended ? 0 : u.isMoving ? walkFrame : idleFrame;
      const main = loadSprite(tpl.sprite);
      const inactive = battle.puppetsDisabled && u.actorId === 35
        ? loadSprite(side ? './assets/art/dummy-inactive.png' : './assets/art/dummy-front-inactive.png') : null;
      const view = inactive?.naturalWidth ? { image: inactive, sx: 0, w: inactive.naturalWidth, h: inactive.naturalHeight, flip: previewFacing === 1 }
        : mapSpriteFrame(previewFacing === u.facing ? u : { ...u, facing: previewFacing }, tpl, main, side, step);
      // Adjacent rows are only half a sprite apart. Offset standing figures
      // within their own tiles without changing the cursor or attack grid.
      const adjacent=mapData.route && u.renderX==null && !(u.size>1) && sortedUnits.some(v=>
        !v.label && v.renderX==null && v.x===u.x && Math.abs(v.y-u.y)===1 && !(v.size>1));
      const px = (u.renderX ?? u.x) * TILE_W + (adjacent ? (u.y%2?6:-6) : 0);
      const bounceY = u.isMoving && walkFrame !== 0 ? -1.5 : 0;
      const windingSweep = u.grabKind === 'sweep' && u.grabCells?.length;
      const py = (u.renderY ?? u.y) * TILE_H - 46 + bounceY + (windingSweep ? 2 : 0);

      ctx.save();
      if (battle.shadowBow!=null && (u.id===battle.exam?.shadowLink?.owner || u.id===battle.exam?.shadowLink?.captive)) {
        const t=Math.sin(Math.PI*battle.shadowBow), dir=u.side==='enemy'?-1:1;
        const fx=px+TILE_W/2, fy=py+64;
        ctx.translate(fx,fy+dir*t*5);
        ctx.scale(1,1-t*.30);
        ctx.rotate(dir*t*.26);
        ctx.translate(-fx,-fy);
      }
      if (u.ended && !u.grabCells?.length && u.openRound !== battle.round) ctx.filter = 'grayscale(100%) brightness(0.82)';
      if (u.isClone && u.cloneKind!=='beast' && !isHiddenClone(u)) ctx.globalAlpha = 0.85;
      if (inspectPit && u.x===battle.cursor.x && u.y>battle.cursor.y && u.y-battle.cursor.y<=2) ctx.globalAlpha*=.36;
      if(u.butterfly)paintButterflyWings(ctx,px+TILE_W/2,py+42,nowMs);
      const form = beastAppearance(battle,u) || (stage.exam && examSprite(battle, u)) || u.battleForm;
      const modelImage = loadSprite(MODEL_SHEETS[form || tpl.actorId]);
      const clash = battle.valleyClash;
      const inClash = clash && (u===clash.hero || u===clash.enemy);
      const strike = inClash || (battle.examImpact && u.side === 'enemy');
      const other = inClash && (u === clash.hero ? clash.enemy : clash.hero);
      const facing = other ? (other.x < u.x ? 3 : 1) : previewFacing;
      const model = !inactive && fieldModelFrame(modelImage, facing, step, Boolean(strike), !u.isMoving);
      const sprite = !model && form && loadSprite(examFormArt[form]);
      if(tied)drawSandBinding(ctx,px,py,sandKnots(battle),nowMs,true);
      if (model) {
        ctx.imageSmoothingEnabled = false;
        const footX = px + TILE_W / 2, footY = (u.renderY ?? u.y) * TILE_H + TILE_H;
        paintGroundShadow(ctx,footX,footY,footY,Math.min(17,Math.max(7,model.anchors.headBounds.w*.55)));
        if (u.tacticalWingRush && u.isMoving) {
          const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][previewFacing];
          ctx.save();
          ctx.globalAlpha=.3;
          drawFieldPose(ctx,model,footX-dx*8,footY-dy*5);
          ctx.restore();
        }
        drawFieldPose(ctx,model,footX,footY);
      } else if (sprite?.naturalWidth) {
        const ratio = Math.min(1, 72 / sprite.naturalHeight);
        const w = Math.round(sprite.naturalWidth * ratio), h = Math.round(sprite.naturalHeight * ratio);
        ctx.drawImage(sprite, px + (TILE_W - w) / 2, py + 64 - h, w, h);
      } else if (view) {
        const { image, sx, w, h, flip } = view;
        const drawY = py + 64 - h;
        if (stage.id===61 && stage.tactical && !stage.free && ['p_1','p_2','p_3'].includes(u.id))
          rescueFigures.push({unit:u,view,x:px+(TILE_W-w)/2,y:drawY});
        const lean = !tpl.isSheet && u.isMoving ? [0, .045, -.045][walkFrame] : 0;
        if (flip || lean) {
          ctx.translate(px + TILE_W / 2, py + 48);
          if (flip) ctx.scale(-1, 1);
          if (lean) ctx.rotate(lean);
          ctx.drawImage(image, sx, 0, w, h, -w / 2, 16 - h, w, h);
        } else {
          ctx.drawImage(image, sx, 0, w, h, px + (TILE_W - w) / 2, drawY, w, h);
        }
      } else {
        ctx.fillStyle = u.side === 'player' ? '#e8822b' : '#4a5568';
        ctx.fillRect(px + 6, py + 24, 20, 34);
      }
      ctx.restore();

      if (u.aiType === 'yoroi' && (u.grabCells?.length || u.openRound === battle.round && battle.phase === 'player')) {
        const armed = Boolean(u.grabCells?.length);
        ctx.fillStyle = windingSweep ? '#8b451a' : armed ? '#214d77' : '#873a24';
        ctx.fillRect(px + 2, py + 2, 28, 11);
        ctx.fillStyle = '#fff6ce';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(windingSweep ? '横扫' : armed ? '直抓' : '破绽', px + 7, py + 11);
        if (armed) {
          ctx.fillStyle = windingSweep ? '#ffd482' : '#8beaff';
          ctx.fillRect(px + (u.facing === 1 ? 24 : 4), py + 37, windingSweep ? 8 : 5, windingSweep ? 3 : 5);
        }
      }
      if (u.heldByYoroi) {
        ctx.fillStyle = '#873a24';
        ctx.fillRect(px + 2, py + 2, 28, 11);
        ctx.fillStyle = '#fff6ce';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('抓牢', px + 7, py + 11);
      }
      if(tied){
        const knots=sandKnots(battle);drawSandBinding(ctx,px,py,knots,nowMs);
        ctx.save();ctx.font='bold 9px sans-serif';ctx.textAlign='center';
        ctx.fillStyle='#513e2c';ctx.fillRect(px-3,py-4,38,12);
        ctx.fillStyle='#ffe9aa';ctx.fillText('砂缚 '+knots+'/2',px+16,py+5);ctx.restore();
      }
      if (isWaterPrisoner(u)) drawWaterPrison(ctx, px + TILE_W / 2, py + 36, nowMs);

      if (u.poison) {
        ctx.fillStyle = '#542267';
        ctx.fillRect(px + 19, py - 4, 12, 11);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('毒', px + 21, py + 5);
      }
      // 身份小标识（分身 / 变化）
      const namedPursuer=stage.id===72 && (u.actorId===35 || u.actorId===77) || stage.id===73 && u.actorId===86;
      const label = namedPursuer ? u.shortName : u.isClone ? (isHiddenClone(u) ? null : unitIdentity(u)) : u.disguiseTurns > 0 ? '变化' : null;
      if (label) {
        const labelWidth = label.length * 9 + 4;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(px + (TILE_W - labelWidth) / 2, py + 6, labelWidth, 10);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText(label, px + (TILE_W - labelWidth) / 2 + 2, py + 13);
      }
      if (u.bound) {
        ctx.fillStyle = '#422859';
        ctx.fillRect(px - 5, py - 15, 42, 11);
        ctx.fillStyle = '#fff3ca';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(`定身(${u.bound.turns})`, px - 2, py - 6);
      }
      if (hotseatPvp) {
        ctx.fillStyle = u.side === 'player' ? '#3280cf' : '#ce3948';
        ctx.fillRect(px + 9, py + 49, 14, 2);
      }
    }

    if (battle.valleyClash) drawValleyClash(ctx, battle.valleyClash);
    if (battle.mindTransfer) drawMindTransfer(ctx,battle.mindTransfer);
    if (atmosphere?.naturalWidth && (iceField || battle.units.some(u => u.actorId === 20 && !u.isClone && u.hp > 0))) {
      ctx.save();
      ctx.globalAlpha = iceField ? .58 : .46;
      const offset = mistField ? Math.round(Math.sin(nowMs / 1800) * 5) : 0;
      ctx.beginPath();
      ctx.rect(0, 0, mapPixelW, mapPixelH);
      ctx.clip();
      ctx.drawImage(atmosphere, offset, 0, mapPixelW, mapPixelH);
      if (offset) ctx.drawImage(atmosphere, offset - Math.sign(offset) * mapPixelW, 0, mapPixelW, mapPixelH);
      ctx.restore();
    }

    // Keep the danger markers visible when a tall field sprite covers the tile.
    for (const cell of duelist?.grabCells ?? []) {
      const x = cell.x * TILE_W, y = cell.y * TILE_H;
      for (const offset of [0, TILE_W - 4]) {
        ctx.fillStyle = sweep ? '#6c3017' : '#17395d';
        ctx.fillRect(x + offset, y + 3, 4, TILE_H - 6);
        ctx.fillStyle = sweep ? '#ffd482' : '#84edff';
        ctx.fillRect(x + offset + 1, y + 4, 2, TILE_H - 8);
      }
    }
    const cursorX = battle.cursor.x * TILE_W;
    const cursorY = battle.cursor.y * TILE_H;
    if (cursorImg.naturalWidth) ctx.drawImage(cursorImg, cursorX, cursorY - 3, TILE_W, 22);
    else for (const dx of [1, TILE_W - 1]) {
      for (const dy of [1, TILE_H - 1]) {
        ctx.beginPath();
        ctx.moveTo(cursorX + dx, cursorY + dy + (dy === 1 ? 5 : -5));
        ctx.lineTo(cursorX + dx, cursorY + dy);
        ctx.lineTo(cursorX + dx + (dx === 1 ? 7 : -7), cursorY + dy);
        ctx.strokeStyle = '#253523';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    if (battle.mode === 'facing' && battle.activeUnit) {
      for (const { x, y, facing, dx, dy } of facingMarkers()) {
        ctx.beginPath();
        ctx.moveTo(x + dx * 7, y + dy * 7);
        ctx.lineTo(x - dx * 5 - dy * 6, y - dy * 5 + dx * 6);
        ctx.lineTo(x - dx * 5 + dy * 6, y - dy * 5 - dx * 6);
        ctx.closePath();
        ctx.fillStyle = facing === battle.facingChoice ? '#ff4544' : '#377bfa';
        ctx.fill();
        ctx.strokeStyle = '#f8f4df';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 绘制地图特效（影分身烟雾、瞬身术残影烟雾、医疗/解光效 — 置于单位循环外避免受镜像矩阵影响）
    if (battle.mode==='move' && impactSpots.length) drawImpactLandings(ctx,impactSpots);
    if (battle.mode==='target' && battle.hoveredTarget) drawImpactPreview(ctx,battle.prediction?.impact);
    if (squadOrders) drawOrderFocus(ctx,battle,preview?.step,isHiddenClone,viewW,planning);
    const progressOf = v => v.progress ?? (nowMs - v.startTime) / v.duration;
    battle.vfxList = battle.vfxList.filter(v => progressOf(v) < 1);
    for (const v of battle.vfxList) {
      const p = progressOf(v);
      if (v.impact) {
        drawImpactEffect(ctx,v.impact,p,reduceMotion,{x:battle.cameraX,y:battle.cameraY,w:viewW});
        continue;
      }
      const cx = v.x * TILE_W + TILE_W / 2;
      const cy = v.y * TILE_H + TILE_H / 2 - 10;
      const blast = v.type === 'explosion';
      if (v.recovered || v.callout) {
        ctx.save();
        ctx.font='bold 12px sans-serif';
        ctx.textAlign='center';
        ctx.strokeStyle='#06314a';ctx.lineWidth=3;ctx.fillStyle='#afffff';
        ctx.globalAlpha=Math.min(1, (1-p)*4);
        const label=v.callout??('+'+v.recovered+' 查'), y=cy-17-(reduceMotion?0:12*p);
        ctx.strokeText(label,cx,y);ctx.fillText(label,cx,y);
        ctx.restore();
        continue;
      }
      if (v.damage !== undefined) {
        if (!drawStrip(ctx, v.type, p, cx, cy, 1.05)) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(.55, .55);
          drawTagExplosion(ctx, 0, 0, p);
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - p) * 3);
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#301b13';
        ctx.lineWidth = 2;
        ctx.fillStyle = '#fff1af';
        const y = cy - 9 - p * 13;
        const labels = [v.damage > 0 && `-${v.damage}`, v.chakraDrained > 0 && `-${v.chakraDrained} 查克拉`, v.boundInflicted && '定身'].filter(Boolean);
        labels.forEach((label, i) => {
          ctx.strokeText(label, cx, y - i * 12);
          ctx.fillText(label, cx, y - i * 12);
        });
        if (v.critical) {
          const labelY = y - labels.length * 12;
          ctx.strokeText('会心！', cx, labelY);
          ctx.fillText('会心！', cx, labelY);
        }
        ctx.restore();
        continue;
      }
      if (drawStrip(ctx, v.type, p, cx, blast ? cy + 9 : cy, blast ? 1.75 : 1)) continue;
      ctx.save();
      if (v.type === 'smoke') {
        const alpha = Math.max(0, 0.95 * (1 - p * 0.85));
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + p * 2.2;
          const r = 3 + p * 15;
          const rad = 8.5 * (1 - p * 0.35);
          const sx = cx + Math.cos(ang) * r;
          const sy = cy + Math.sin(ang) * r * 0.65;
          ctx.fillStyle = `rgba(248, 250, 245, ${alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(180, 195, 175, ${alpha * 0.7})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else if (v.type === 'log') {
        const y = cy + 9 - 18 * Math.sin(Math.PI * p);
        ctx.fillStyle = '#7d542f';
        ctx.fillRect(cx - 10, y - 4, 20, 8);
        ctx.fillStyle = '#d7ab67';
        ctx.fillRect(cx + 5, y - 4, 5, 8);
      } else if (v.type === 'explosion') {
        ctx.translate(cx, cy + 9);
        ctx.scale(.62, .62);
        drawTagExplosion(ctx, 0, 0, p);
      } else if (v.type === 'seal') {
        const ringAlpha = Math.max(0, 1 - p);
        ctx.strokeStyle = `rgba(80, 195, 255, ${ringAlpha})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 6 + p * 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 240, 130, ${ringAlpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 5 * (1 - p * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (v.type === 'poison') {
        ctx.fillStyle = `rgba(211, 104, 239, ${1 - p})`;
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('毒', cx - 5, cy - p * 14);
      } else if (v.type === 'heal' || v.type === 'dispel') {
        ctx.strokeStyle = v.type === 'heal' ? `rgba(90, 245, 130, ${1 - p})` : `rgba(110, 215, 255, ${1 - p})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 4 + p * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 若处于选敌确认且有同模型支援，绘制红色「支援」箭头指向目标
    if (battle.mode === 'target' && battle.hoveredTarget && battle.prediction?.supporters?.length > 0) {
      const t = battle.hoveredTarget;
      for (const sup of battle.prediction.supporters) {
        ctx.fillStyle = '#e03131';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        const sx = sup.x * TILE_W + 4;
        const sy = sup.y * TILE_H - 8;
        ctx.fillRect(sx, sy, 24, 11);
        ctx.strokeRect(sx, sy, 24, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText('支援▶', sx + 2, sy + 8);
      }
      // 目标格四向三角提示
      ctx.fillStyle = '#e03131';
      ctx.fillRect(t.x * TILE_W + 13, t.y * TILE_H - 4, 6, 4);
    }

    ctx.restore();
    battle.rafId = requestAnimationFrame(drawFrame);
  };
  battle.rafId = requestAnimationFrame(drawFrame);

  // ===== 渲染底部状态栏 & 叠加 UI =====
  const renderOverlay = (cursorOnly=false) => {
    if (battle.destroyed) return;
    const warning=stage.exam && visibleExamWarning(battle);
    if (squadOrders && (cursorOnly!==true || !danger || !canPlan())) refreshPlan(warning);
    const warningText=battle.exam?.shadowLink ? '琴已被影子控制，无法投针' : warning?.confused
      ? '三牙混战 · 牙和赤丸会扑向近处的身影'
      : warning?.name || warning?.skillId ? '红纹 · ' + (warning.name || SKILLS[warning.skillId]?.name) + (stage.exam.shadowDuel ? '（移出红纹可躲开）' : '') : '';
    const guardHint = battle.mode === 'target' && battle.prediction?.guardHint;
    const tacticalHint = stage.tactical && (guardHint || warningText || stage.tactical.statusHint?.(battle) || invasionHint(battle) ||
      (battle.tactical.web ? '蛛丝已连接 · 可切丝或循丝反击' :
      battle.tactical.threadRevealed && battle.tactical.puppetDisabledUntil>=battle.round ? '傀儡线已截断 · 乌鸦本回合无法行动' :
      battle.tactical.threadRevealed ? '虫群已显出傀儡线 · 占住线路可阻断操控' :
      battle.tactical.lastInterruption===battle.round ? '蓄力已被打断' : (stage.tactical.batchA && batchHint(battle)) || stage.exam?.goal || stage.tactical.hint));
    const captive=boundSakura(battle);
    const canCutSand=canFreeSakura(battle,battle.activeUnit);
    const awakeHero=battle.units.find(u=>stage.tactical?.awakenings?.[u.id] && u.side==='player');
    const awakeHint=awakeHero && awakeningStatus(battle,awakeHero)?.ready ? '一尾外衣可觉醒 · 术·忍具 · 0查克拉／0体力' : '';
    let statusHint = '';
    if (stage.tactical) {
      statusHint = (awakeHint ? `<strong class="txt-red">${awakeHint}</strong>　` : '') + (tacticalHint || '');
    } else if (stage.exam?.inoDuel) {
      statusHint = inoHint(battle);
    } else if (stage.exam && currentExamStep(battle)) {
      statusHint = `<strong>${battle.exam.index + 1}/${stage.exam.steps.length} · ${currentExamStep(battle).action}</strong>　${examHint(battle)}　<span>${warningText}</span>`;
    }
    // The existing hint line shows progress. Red attack warnings and the
    // exact guard explanation during aiming must stay in front of it.
    let progress='';
    if (!guardHint && !awakeHint) {
      const step=battle.mode!=='target' && (stage.id===50 || stage.id===51) && currentExamStep(battle);
      if (step) {
        const risk=battle.exam.shadowLink?'琴已被影子控制':warning?.confused?'三牙混战':warning?.name;
        progress=(battle.exam.index+1)+'/'+stage.exam.steps.length+' · '+step.action+
          (risk?' · <span>'+(battle.exam.shadowLink || warning?.confused ? '' : '红纹 ')+risk+'</span>':'');
      } else if (!warningText) progress=storyHint(battle);
      else if (stage.tactical && battle.mode!=='target' && (battle.tactical.areaWarning || Object.keys(battle.tactical.charges??{}).length)) {
        const advice=storyHint(battle);
        if (advice) progress='<span>'+advice+'</span>';
      }
    }
    const objective=stage.victoryConditions?.[0]??'';
    const detail=statusHint && objective.endsWith(statusHint) ? stage.tactical?.hint : statusHint;
    const hintHtml=progress ? `<details class="battle-hint story-hint">
      <summary class="exam-hint">${progress}</summary>
      <div>${objective}${detail && detail!==progress && !objective.endsWith(detail)?'<br>'+detail:''}</div>
    </details>` : statusHint && !stage.squadMatch ? `<details class="battle-hint"><summary class="exam-hint">${statusHint}</summary></details>` : '';
    const inspect = battle.selectedInspectUnit;
    const isEnemy = inspect?.side === 'enemy';
    const defenseWord = inspect?.side === visibleSide() ? defenseNames[inspect.preparedDefense] : null;
    const statusWord = inspect && activeWatch(battle,inspect)?'警戒中':
      captive && inspect===captive?'砂缚 '+sandKnots(battle)+'/2':defenseWord ?? (inspect?.ended ? '结束' : '待机');
    const health = inspect ? apparentHealth(inspect) : { hp: 0, maxHp: 1 };
    // 查克拉调节预览值
    let displayHp = health.hp;
    let displayCh = inspect?.chakra ?? 0;
    if (battle.mode === 'chakra' && battle.activeUnit) {
      displayHp = battle.activeUnit.hp - battle.chakraDraft * 15;
      displayCh = battle.activeUnit.chakra + battle.chakraDraft;
    }
    const hpPct = Math.max(0, Math.min(100, displayHp / health.maxHp * 100));
    const chPct = inspect?.maxChakra ? Math.max(0, Math.min(100, displayCh / inspect.maxChakra * 100)) : 0;

    const binding=techniquePlay && battle.pendingAction?.bindTurns;
    const controlOnly=binding && battle.pendingAction.power===0;
    const changed=aimChange(battle,battle.hoveredTarget,battle.prediction);
    const predictHtml = (battle.mode === 'target' && battle.prediction && battle.hoveredTarget) ? `
      <div style="border-top:2px solid #96ad72;margin-top:3px;padding-top:3px;display:flex;justify-content:space-between;font-size:0.92em;">
        ${controlOnly ? `<span>定身 <b class="txt-red">${binding} 回合</b></span>` :
          `<span>损伤 <b class="txt-red">${battle.prediction.totalDamage}</b></span>`}
        <span>成功率 <b>${battle.prediction.accuracy}%</b></span>
        ${binding ? (controlOnly ? '' : `<span>定身 <b>${binding} 回合</b></span>`) :
          `<span>会心 <b>${battle.prediction.criticalChance}%</b></span>`}
        <span>攻${effectiveAttack(battle.hoveredTarget)} 防${effectiveDefense(battle.hoveredTarget)} 快${effectiveAgility(battle.hoveredTarget)}</span>
        ${battle.prediction.supporters.length > 0 ? '<span class="txt-red">★支援合击</span>' : ''}
      </div>
      ${battle.prediction.pincer ? '<div class="field-impact-preview" role="status">'+battle.prediction.pincer.name+' 夹击 +'+battle.prediction.pincer.damage+' · 已计入损伤</div>' : ''}
      ${changed?'<div class="field-post-preview" role="status">命中后 · '+changed+'，本轮结束时计分</div>':''}
      ${battle.prediction.impact ? '<div class="field-impact-preview" role="status">'+impactText(battle.prediction.impact)+'</div>' : ''}
    ` : '';

    let floatingHtml = '';
    if (battle.mode==='watch') {
      floatingHtml=watchPanel(battle,watchFace,viewW);
    } else if (battle.mode === 'menu' && battle.activeUnit) {
      const u = battle.activeUnit;
      const duelCommand = stage.exam?.inoDuel && !u.isClone && inoCommand(battle,u);
      const skillStep = learnedExamStep(u);
      const cast = !canCutSand && !duelCommand && !(skillStep && !examActionLimit(battle,u)) &&
        suggestedCast(battle,u,techniqueIO);
      const quick=cast?.skill;
      const marker=cast?.impact?.extra?'<i class="field-marker" aria-label="可追伤">◆</i>':'';
      const quickHp=(quick?.hpCost??0)+(stage.id===60 && quick?.id==='sasuke_chidori' && battle.exam.chidoriUses>=2 ? Math.ceil(u.maxHp*.16) : 0);
      const quickButton = quick ? `<button type="button" class="gba-menu-item field-skill" data-quick-skill="${quick.id}" title="${quick.source?.chainSkill?'多重影分身连携忍者组合拳，选择目标后确认':'直接选择目标，连携请用术 · 忍具'}"><span>${marker}${quick.name}</span><small>${quick.source?.chainSkill?'连携 · ':''}${quick.chakraCost||0}查${quickHp?' · '+quickHp+'体':''}</small></button>` : '';
      const routeButtons = fieldOptions(battle,u).map(o=>`<button type="button" class="gba-menu-item field-use"
        data-field-use="${o.type}">${o.label}<small>不占行动</small></button>`).join('');
      floatingHtml = `
        <div class="gba-panel gba-menu battle-action-menu">
          <div class="battle-action-options">
          ${canCutSand ? '<button type="button" class="gba-menu-item active exam-action" id="act-cut-sand">斩开砂缚 <small>剩余 '+sandKnots(battle)+'/2 处结点</small></button>' : ''}
          ${battle.exam?.shadowLink?.owner===u.id ? `<span>拟影术 · 琴会同步走位</span>
          <button type="button" id="act-move" class="gba-menu-item active" ${u.moved?'disabled':''}>同步移动</button>
          <button type="button" id="act-exam" class="gba-menu-item" ${examActionLimit(battle,u)?'disabled':''}>后仰撞墙</button>` : duelCommand ? `<span class="txt-red">井野正在控制你的身体</span>
          <button type="button" id="act-exam" class="gba-menu-item exam-action" ${duelCommand.ready?'':'disabled'}>樱的内心<small>查克拉 −2</small></button>
          ${!duelCommand.ready ? `<button type="button" id="act-chakra" class="gba-menu-item" ${u.chakra>=u.maxChakra || u.hp<=15?'disabled':''}>集中精神 · 凝聚查克拉</button>` : ''}` : u.heldByYoroi ? `<span class="txt-red">被抓牢 · 原地将损失至少三分之一体力</span>
          <button type="button" class="gba-menu-item active" id="act-move">移动挣脱（结束行动）</button>` : u.bound ? `<span>定身(${u.bound.turns})</span>
          ${quickButton}
          ${u.skills.some(id => SKILLS[id] && canUseSkill(u, getEffectiveSkillStats(id,u.skillRanks[id])))
            ? '<button type="button" class="gba-menu-item" id="act-skills">术 · 忍具</button>' : ''}` : `
          <button type="button" class="gba-menu-item ${canCutSand?'':'active'}" id="act-move" ${u.moved || stage.id === 49 && battle.exam.deadline ? 'disabled' : ''}>移动${!u.moved && canRecoverMoving(battle,u)?'<small>移两格回1查</small>':''}</button>
          ${routeButtons}
          ${quickButton}
          ${stage.exam && !stage.exam.inoDuel && !u.isClone && !skillStep && currentExamStep(battle) ? `<button type="button" id="act-exam" class="gba-menu-item exam-action" ${examActionLimit(battle,u) ? 'disabled' : ''}>${currentExamStep(battle).action}<small>${examActionLimit(battle,u) || (currentExamStep(battle).cost ? '查克拉 −' + currentExamStep(battle).cost : '')}</small></button>` : ''}
          ${u.cloneKind === 'illusion' ? '<span class="illusion-note">分身只能移动与待机</span>' : `<button type="button" class="gba-menu-item" id="act-skills">术 · 忍具${u===awakeHero && awakeHint ? '<small class="txt-red">可觉醒</small>' : skillStep && !examActionLimit(battle,u) ? '<small>剧情 · '+SKILLS[skillStep.skill].name+'</small>' : ''}</button>`}
          ${squadOrders?watchCommand(battle,u):''}
          <button type="button" class="gba-menu-item" id="act-chakra" ${u.isClone || u.chakra >= u.maxChakra || u.hp <= 15 ? 'disabled' : ''}>查克拉</button>
          <button type="button" class="gba-menu-item" id="act-rest" ${u.isClone ? 'disabled' : ''}>休息 (+25%HP)</button>`}
          ${stage.id===55 && u.id==='p_1' && !u.bound && otherPit(battle,u) ? '<button type="button" class="gba-menu-item" id="act-tunnel">潜入坑道 · 选择出口</button>' : ''}
          ${reachablePanels(battle,u).map(p=>{
            const info='（'+p.x+','+p.y+'） '+(p.tested || battle.tactical.wallRevealed?p.hp+'/'+p.maxHp:'未探')+
              (p.repair?' · 修复+'+p.repair:'')+(p.weak && battle.tactical.wallRevealed?' · 薄壁':'');
            const button=(roll,label)=>'<button class="gba-menu-item" data-wall-panel="'+p.panel+'" data-roll="'+roll+'">'+label+info+'</button>';
            return button(0,'敲击土壁')+(u.id==='p_6' && u.chakra>=1?button(1,'肉弹破壁（1查）'):'');
          }).join('')}
          ${canGrapple(battle,u) ? '<button type="button" class="gba-menu-item" id="act-grapple">组合变身 · 钳制（2查）</button>' : ''}
          ${waterBallMenu(u)}
          ${stage.exam?.training || stage.id===64 ? '<button type="button" class="gba-menu-item" id="exam-skip-training">跳过修行演练</button>' : ''}
          </div>
          <button type="button" class="gba-menu-item" id="act-end">行动结束</button>
        </div>
      `;
    } else if (battle.mode === 'skillList' && battle.activeUnit) {
      const u = battle.activeUnit;
      const step = learnedExamStep(u);
      const readyStep = step && !examActionLimit(battle,u) ? step : null;
      const skillBtns = u.skills
        .filter(id => SKILLS[id] && !['passive_terrain', 'defense_substitute'].includes(SKILLS[id].category)
          && (!u.bound || usableWhileBound(u,SKILLS[id])) && !(u.isClone && isSummonSkill(SKILLS[id].category)))
        .map(id => {
          const sk = getEffectiveSkillStats(id, u.skillRanks[id] || 0);
          const blockedByRule = Boolean(stage.physicalOnly && sk.category !== 'taijutsu');
          const required = missingTool(u, sk);
          const limit = skillUseLimit(u, sk);
          const curseCost=stage.id===60 && u.id==='p_2' && sk.id==='sasuke_chidori' && battle.exam.chidoriUses>=2
            ? Math.ceil(u.maxHp*.16) : 0;
          const costLabel = curseCost ? sk.chakraCost+'查 + '+curseCost+'体力（咒印反噬）' : sk.awakening ? '0查／0体力' : sk.hpCost ? `${sk.hpCost}体力${sk.chakraCost ? ` + ${sk.chakraCost}查` : ''}` : `${sk.chakraCost || 0}查`;
          const surcharge = insectSealSurcharge(u,sk);
          const enough = !blockedByRule && canUseSkill(u, sk);
          const plot = readyStep?.skill === id;
          const label = id === 'combo' && canRegainChakra(u) ? '命中回1查'
            : plot ? '剧情 · ' + readyStep.action + ' · ' + examSkillCostLabel(battle,u)
            : required ? '需装备 ' + (TOOLS[required]?.name ?? required) : blockedByRule ? '体术限定' : limit || costLabel + (surcharge ? (surcharge.hp ? ' + 虫塞反噬8体力' : ' + 虫塞1查') : '');
          return `
            <button type="button" class="gba-menu-item${sk.awakening && enough ? ' txt-red active' : ''}" data-use-skill="${id}" ${plot ? 'data-exam-skill' : ''} ${enough || plot ? '' : 'disabled'} style="justify-content:space-between;width:100%;">
              <span>${sk.name} <small>(${label})</small></span>
              <span>${renderSkillTags(sk.tags)}</span>
            </button>
          `;
        }).join('');

      const toolBtns = (u.bound || stage.exam?.inoDuel && battle.exam.deadline ? [] : u.gear).map((tid, idx) => {
        const t = TOOLS[tid];
        if (!t) return '';
        return `
          <button type="button" class="gba-menu-item" data-use-tool="${idx}" ${t.category === 'defense' ? 'disabled' : ''} style="justify-content:space-between;width:100%;">
            <span>${t.name}${t.category === 'defense' ? '（行动结束时预备）' : t.healRatio ? ` <small>${Math.round(t.healRatio * 100)}%</small>` : ''}</span>
            <span>${renderSkillTags(t.tags)}</span>
          </button>
        `;
      }).join('');

      floatingHtml = `
        <div class="gba-panel battle-skills-panel">
          <div class="gba-panel-title">
            <span>术 · 忍具</span>
            <button type="button" id="sk-close" style="padding:1px 8px;border:1px solid var(--gba-border);background:#eef6dc;color:#1f3314;font-weight:800;cursor:pointer;">取消</button>
          </div>
          <div class="gba-menu" style="overflow-y:auto;">
            ${skillBtns}
            ${toolBtns ? `<div style="border-top:2px dashed #b2c590;margin:4px 0;"></div>${toolBtns}` : ''}
          </div>
        </div>
      `;
    } else if (battle.mode === 'chakra' && battle.activeUnit) {
      const u = battle.activeUnit;
      const maxGain = Math.min(u.maxChakra - u.chakra, Math.floor((u.hp - 1) / 15));
      floatingHtml = `
        <div class="gba-panel battle-chakra-menu">
          <div class="battle-chakra-cost"><span>消耗体力</span><b>${battle.chakraDraft * 15}</b></div>
          <div class="battle-chakra-target">
            <span>目标查克拉</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="ch-dec" ${battle.chakraDraft <= 0 ? 'disabled' : ''}>◀</button>
              <b>${u.chakra + battle.chakraDraft}</b>
              <button type="button" id="ch-inc" ${battle.chakraDraft >= maxGain ? 'disabled' : ''}>▶</button>
            </div>
          </div>
          <div class="battle-chakra-actions">
            <button type="button" id="ch-ok" ${battle.chakraDraft <= 0 ? 'disabled' : ''} style="padding:3px 10px;border:2px solid var(--gba-border);background:#f4d87d;cursor:pointer;">确认</button>
            <button type="button" id="ch-cancel" style="padding:3px 10px;border:2px solid var(--gba-border);background:#eef6dc;cursor:pointer;">取消</button>
          </div>
        </div>
      `;
    } else if (battle.mode === 'cloneSwap') {
      floatingHtml = `
        <section id="clone-swap" class="gba-panel clone-swap" aria-labelledby="clone-swap-title">
          <div id="clone-swap-title">交换本体和分身的位置？</div>
          <div class="clone-swap-controls">
            <button type="button" class="gba-menu-item" data-clone-choice="yes">是</button>
            <button type="button" class="gba-menu-item" data-clone-choice="no">否</button>
            <button type="button" class="gba-menu-item" data-clone-choice="back">返回</button>
          </div>
        </section>`;
    } else if (battle.mode === 'facing' && battle.activeUnit) {
      const u = battle.activeUnit;
      const smoke = TOOLS[u.gear[smokeSlot(u)]];
      const options = [
        ['none', '不防御'],
        ...(canPrepareDefense(u, 'substitute') ? [['substitute', '替身术（3 查克拉）']] : []),
        ...(canPrepareDefense(u, 'smoke') ? [['smoke', `${smoke.name}（1 枚，触发时消耗）`]] : []),
        ...(canPrepareDefense(u, 'sharingan') ? [['sharingan', '写轮眼（2 查克拉）']] : []),
      ];
      floatingHtml = `
        <div class="gba-panel facing-banner">
          <div>请决定人物面对的方向</div>
          <div class="facing-controls">
            ${['▲ 上','▶ 右','▼ 下','◀ 左'].map((label, index) =>
              `<button type="button" class="facing-arrow" data-face="${index}" aria-pressed="${index === battle.facingChoice}">${label}</button>`
            ).join('')}
          </div>
          <button type="button" id="face-confirm">确认朝向（Z）</button>
          <fieldset class="facing-defense">
            <legend>防御预备</legend>
            ${options.map(([value, label]) => `<label><input type="radio" name="face-defense" value="${value}" ${value === 'none' ? 'checked' : ''}> ${label}</label>`).join('')}
          </fieldset>
        </div>
      `;
    } else if (battle.mode === 'chainPrompt' && battle.activeUnit) {
      const u = battle.activeUnit;
      const first = getEffectiveSkillStats(battle.chainFirstSkill, u.skillRanks[battle.chainFirstSkill]);
      const chainOnly = first.category === 'chain_prep';
      const chainLabel = id => {
        if (!chainOnly) return id === 'combo' ? '普通攻击（忍者组合拳）' : SKILLS[id].name;
        const combo = resolveChainCombo(first.id, id);
        return `${SKILLS[id].name} <small>（派生「${combo.name}」 · ${first.chakraCost + SKILLS[id].chakraCost} 查克拉）</small>`;
      };
      const chainTargets = [
        `<button type="button" class="gba-menu-item" data-chain-skill="combo">${chainLabel('combo')}</button>`,
        ...u.skills
          .filter(id => {
            const skill = getEffectiveSkillStats(id, u.skillRanks[id]);
            if (id === 'combo' || !skill || !canUseSkill(u, skill, first.chakraCost)) return false;
            if (chainOnly) return Boolean(resolveChainCombo(first.id, id));
            return first.id === 'sharingan' ? sharinganLinks.has(id) : skill.category === 'ninjutsu';
          })
          .map(id => `<button type="button" class="gba-menu-item" data-chain-skill="${id}">${chainLabel(id)}</button>`),
        ...(first.id === 'sharingan' ? [] : u.gear)
          .map((tid, idx) => TOOLS[tid]?.category === 'projectile' && !TOOLS[tid].barrier && TOOLS[tid].delay == null
            ? `<button type="button" class="gba-menu-item" data-chain-tool="${idx}">忍具：${TOOLS[tid].name}</button>` : '')
          .filter(Boolean),
      ].join('');

      floatingHtml = `
        <div class="gba-panel" style="position:absolute;top:12%;left:50%;transform:translateX(-50%);padding:10px;min-width:15em;max-width:94%;max-height:82%;display:flex;flex-direction:column;">
          <div class="txt-red" style="margin-bottom:6px;">[连] ${first.name} · 选择连携第二段</div>
          <div class="gba-menu" style="overflow-y:auto;">${chainTargets}</div>
          <button type="button" id="${chainOnly ? 'chain-back' : 'chain-skip'}" style="margin-top:6px;width:100%;padding:3px;border:1px solid var(--gba-border);background:#eef6dc;cursor:pointer;">${chainOnly ? '返回技能列表' : '不连携，直接单发'}</button>
        </div>
      `;
    }

    const showRescueHint=captive && inspect===captive && battle.mode==='browse';
    const finisher=battle.pendingAction?.followUp??battle.pendingAction;
    const aimHint=mapData.route && battle.mode==='target' && impactHint(finisher?.skillId);
    const hintBanner = showRescueHint ? sandRescueHint(battle)
      : !canActLocally() ? `第 ${battle.round} 回合 · ${turnLabel(battle.phase)} · 观战`
      : battle.mode==='watch' ? '选警戒方向 · 持续到敌方回合结束'
      : battle.mode==='move' && danger ? (preview?'再点落点确认 · 可换格试走':'推演 · 点亮格试走')
      : battle.mode==='move' && impactSpots.length ? (canRecoverMoving(battle,battle.activeUnit) ? '◆ 可追伤 · 走两格回查' : '◆ 可追伤 · 黄格停步')
      : battle.mode === 'move' ? (canRecoverMoving(battle,battle.activeUnit) ? '移动两格回 1 查，黄格停步' : '选择青蓝或黄格移动（黄格临敌停步）')
      : aimHint ? (battle.hoveredTarget ? (battle.prediction?.impact?.extra ? '追伤已计入 · 再点确认' : '再次点选目标确认') : aimHint)
      : battle.mode === 'target' ? (['heal', 'dispel'].includes(battle.pendingAction?.kind) ? '在绿色范围内选择目标' : '在橙色范围内选择落点')
      : battle.mode === 'substitutePlace' ? `${battle.substitutePending.label}触发！选择橙色落点`
      : `第 ${battle.round} 回合 · ${hotseatPvp ? turnLabel(battle.phase) : battle.phase === 'player' ? '我方行动' : '敌方行动'}`;

    uiLayer.innerHTML = `
      <div class="battle-overlay${squadOrders?' field-mode-'+battle.mode:''}">
        <!-- 顶部回合与提示栏 -->
        <div class="battle-command-bar">
          <div class="gba-panel battle-command-hint" ${showRescueHint?'id="sand-rescue-hint" role="status" style="white-space:normal;line-height:1.3;min-width:0;"':''}>${hintBanner}${stage.goal === 'crops' ? `　收获：我方 ${battle.cropTotals.player} · 对手 ${battle.cropTotals.enemy}` : ''}</div>
          ${inspect && battle.mode !== 'busy' ? `<button type="button" id="btn-inspect" aria-keyshortcuts="I" title="单位详情（I）" class="gba-panel" style="padding:2px 8px;font-size:clamp(11px,1.6cqw,14px);cursor:pointer;">SELECT 详细</button>` : ''}
          ${canOpenTactics() ? '<button type="button" id="btn-tactics" class="gba-panel">战术菜单</button>' : ''}
          ${manualTurn() && canActLocally() && battle.mode === 'browse' ? `<button type="button" id="btn-end-turn" aria-keyshortcuts="T" title="结束回合（T）" class="gba-panel" style="padding:2px 8px;font-size:clamp(11px,1.6cqw,14px);background:#f4d87d;cursor:pointer;">结束回合</button>` : ''}
        </div>

        ${squadOrders?matchBar(battle,preview):''}
        <div data-battle-menu ${canActLocally() ? '' : 'hidden'}>${floatingHtml}</div>
        ${squadOrders?planReport(battle,danger,preview?.step):''}
        ${mapData.route && ['browse','menu','move','target'].includes(battle.mode) ? `
          <div class="field-toolbar">
            <div id="terrain-hud" class="gba-panel terrain-hud"></div>
            ${canPlan()?'<button class="gba-panel" type="button" id="field-plan" aria-pressed="'+planning+'" aria-keyshortcuts="V" title="敌方威胁与走位预览（V）">推演</button>':''}
            <button class="gba-panel" type="button" id="field-zoom" aria-pressed="${closeView}"
              title="切换镜头，拖动地图可查看其他位置">${closeView?'还原':'放大'}</button>
            <button class="gba-panel" type="button" id="field-help">地形说明</button>
          </div>` : '<div id="terrain-hud" class="gba-panel terrain-hud"></div>'}

        ${battle.announcement ?? ''}
        <!-- 底部状态栏 -->
        ${inspect && battle.mode !== 'facing' ? `
          <div id="battle-unit-status" class="gba-panel battle-unit-status">
            <div class="battle-status-row">
              <span class="${isEnemy ? 'txt-red' : 'txt-blue'}">${inspect.name}</span>
              <span>${[unitIdentity(inspect), ...statusTags(inspect)].join(' · ')}</span>
              <span class="${statusWord === '结束' ? 'txt-red' : 'txt-blue'}">${statusWord}</span>
              <div style="display:flex;flex-direction:column;gap:2px;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="min-width:3.2em;">体力</span>
                  <div role="meter" aria-label="体力" aria-valuenow="${displayHp}" aria-valuemin="0" aria-valuemax="${health.maxHp}" style="flex:1;height:8px;background:#3a2810;border:1px solid #222;"><div style="width:${hpPct}%;height:100%;background:#f2a627;"></div></div>
                  <span style="min-width:2.5em;text-align:right;white-space:nowrap;">${displayHp} / ${health.maxHp}</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="min-width:3.2em;">查克拉</span>
                  <div role="meter" aria-label="查克拉" aria-valuenow="${displayCh}" aria-valuemin="0" aria-valuemax="${inspect.maxChakra}" style="flex:1;height:8px;background:#10381e;border:1px solid #222;"><div style="width:${chPct}%;height:100%;background:#7bf2b0;"></div></div>
                  <span style="min-width:2.5em;text-align:right;">${displayCh}</span>
                </div>
              </div>
            </div>
            ${hintHtml}
            ${predictHtml}
          </div>
        ` : ''}
      </div>
    `;

    refreshTerrainHud();
    bindUiEvents();
  };

  // ===== 敌我详情弹窗（L / R 切换 人物信息 ↔ 装备忍具） =====
  function refreshTerrainHud() {
    const { x, y } = battle.cursor;
    const terrain = {
      0: '平地', 1: '水面（需水上行走）', 3: '凹障碍（需跳远）',
      7: '凸障碍（需树上行走）', 15: '密林墙',
    }[mapData.terrainRows[y][x]] ?? '不可通行地形';
    const obstacle=battle.tactical?.obstacles?.find(o=>o.x===x && o.y===y);
    let feature=routeLabel(mapData,battle.cursor,battle.round) || arenaFeatureLabel(stage.mapId,x,y);
    if (stage.id===161) {
      if (obstacle) feature=(obstacle.kind==='tree'?'巨木':'土流壁')+' · 耐久 '+obstacle.hp;
      else if (x===0 || x===10 || y===0 || y===12) feature='四紫炎阵 · 不可通行';
      else if (terrain==='密林墙') feature='碎石 · 遮挡射线';
      else if ([3,7,10].includes(y) && x>=4 && x<=6) feature='瓦脊 · 投具减伤15%';
      else if (battle.tactical.roots?.some(p=>p.x===x && p.y===y)) feature='根须 · 下一敌回合生树';
    }
    if (stage.id===162 && x>=5 && x<=7 && [4,7,11].includes(y)) feature=y===7?'木桥':'浅滩';
    const details = [feature ?? terrain];
    if (battle.mode==='move') {
      const spot=impactSpots.find(p=>p.x===x && p.y===y);
      if (spot) details.unshift('◆ '+spot.name+' 追伤 +'+spot.extra);
    }
    if (mapData.route && mapData.terrainRows[y][x]===1) details.push('水面起步或落脚不回查');
    if (!feature && mapData.route && battle.mode==='browse' && battle.round===1) {
      details.push('蓝阵回查 · 背靠障碍时可撞击追伤');
    }
    if (stage.exam) {
      if (examPositions(battle).some(c => c.x === x && c.y === y)) details.push(currentExamStep(battle).action);
      const warning=visibleExamWarning(battle);
      const danger = warning?.cells.find(c => c.x === x && c.y === y);
      if (danger) details.push((warning.name ?? SKILLS[warning.skillId]?.name) + (danger.overlap ? ' · 双线交点' : ''));
    }
    const threat = battle.units.find(unit => unit.grabCells?.some(cell => cell.x === x && cell.y === y));
    if (threat) {
      details.push((threat.grabKind === 'sweep' ? '横扫' : '直抓')+'第二击 · 命中吸取 3 查克拉，躲避不回查');
    }
    const chest = battle.chests.find(item => item.x === x && item.y === y);
    if (chest?.isPuppetSwitch) details.push(chest.opened ? '傀儡停止开关（已启动）' : '宝箱 · 傀儡停止开关');
    else if (chest && !chest.opened) details.push(chest.isCrop ? '作物' : '宝箱');
    for (const effect of battle.fieldEffects) {
      if (effect.x === x && effect.y === y) {
        details.push(`${effect.wallPlacement ? '土流壁' : effect.fieldSnare ? '查克拉发束' : effect.kind === 'barrier' ? '结界' : '引爆符'}（剩余 ${Math.max(0, effect.expires - battle.round)} 回合）`);
      }
    }
    const hud = uiLayer.querySelector('#terrain-hud');
    if (hud) hud.textContent = details.join(' · ');
  }

  const openInspectModal = (unit) => {
    let tab = 'info';
    const modalLayer = document.getElementById('modal-layer');
    modalLayer.hidden = false;

    const renderModal = () => {
      const tpl = ACTORS[unit.visualActorId] || ACTORS[unit.actorId];
      const formLabel=unit.battleForm && stage.tactical?.awakenings?.[unit.ownerId ?? unit.id]?.label;
      const portrait = STORY_EXPRESSIONS[tpl.shortName]?.[formLabel || unitIdentity(unit)] ?? tpl.portrait;
      const { hp, maxHp } = apparentHealth(unit);
      const gearRows = unit.gear.length > 0
        ? unit.gear.map(tid => {
            const t = TOOLS[tid];
            if (!t) return '';
            return `<div style="display:flex;justify-content:space-between;padding:4px 8px;border-bottom:1px dashed #b2c590;">
              <span>${t.name} ${renderSkillTags(t.tags)}</span>
              <span>${toolSummary(t)}</span>
            </div>`;
          }).join('')
        : '<div class="txt-gray" style="padding:10px;">未携带忍具</div>';

      const bodyHtml = tab === 'info' ? `
        <div style="display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;padding:12px;">
          ${tpl.isSheet && tpl.portrait === tpl.sprite
            ? `<div style="width:44px;height:88px;border:2px solid var(--gba-border);background:#25301c;background-image:url('${tpl.sprite}');background-size:900% 100%;background-position:0 0;image-rendering:pixelated;"></div>`
            : `<img src="${portrait}" style="width:88px;height:88px;object-fit:contain;image-rendering:pixelated;border:2px solid var(--gba-border);background:#25301c;" />`}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;">
            <div>体力：${hp} / ${maxHp}</div>
            <div>查克拉：${unit.chakra} / ${unit.maxChakra}</div>
            <div>攻击力：${effectiveAttack(unit)}</div>
            <div>防御力：${effectiveDefense(unit)}${unit.defenseDown ? ` · 防↓ ${unit.defenseDown.turns} 回合` : ''}</div>
            <div>敏捷度：${effectiveAgility(unit)}</div>
            <div>移动力：${unit.stats.move}</div>
            <div>忍具数：${unit.gear.length} / ${unit.stats.tools}</div>
            <div>印：${unit.stats.seal}</div>
            ${statusTags(unit).length ? `<div style="grid-column:1/-1;">${statusTags(unit).join(' · ')}</div>` : ''}
          </div>
        </div>
      ` : `<div style="padding:10px;max-height:220px;overflow-y:auto;">${gearRows}</div>`;

      modalLayer.innerHTML = `
        <div class="gba-panel" style="width:min(90%,600px);">
          <div class="gba-panel-title">
            <div style="display:flex;gap:8px;align-items:center;">
              <button type="button" id="insp-toggle" style="padding:2px 8px;border:2px solid var(--gba-border);background:#f4d87d;color:#1f3314;font-weight:800;cursor:pointer;">
                ◀ L/R 切换：${tab === 'info' ? '人物信息' : '装备忍具'} ▶
              </button>
              <span class="${unit.side === 'enemy' ? 'txt-red' : 'txt-blue'}">${unit.name} LV ${unit.level} · ${unitIdentity(unit)}</span>
            </div>
            <button type="button" id="insp-close" style="padding:2px 10px;border:2px solid var(--gba-border);background:#eef6dc;color:#1f3314;font-weight:800;cursor:pointer;">返回</button>
          </div>
          ${bodyHtml}
        </div>
      `;
      modalLayer.querySelector('#insp-toggle').onclick = () => { tab = tab === 'info' ? 'gear' : 'info'; renderModal(); };
      modalLayer.querySelector('#insp-close').onclick = () => { modalLayer.hidden = true; modalLayer.innerHTML = ''; };
    };
    renderModal();
  };

  // ===== 战斗特写演出弹窗（实时像素动画：普攻 / 忍术 / 投掷道具 / 双人同屏合击） =====
  const vitals = unit => ({ hp: apparentHealth(unit).hp, chakra: unit.chakra });
  const stageUnit = unit => {
    if (!unit) return null;
    const form = beastAppearance(battle,unit) || (stage.exam && examSprite(battle, unit)) || unit.battleForm;
    return toStageUnit({ ...unit, ...apparentHealth(unit), butterfly: Boolean(unit.butterfly) }, loadSprite, form);
  };

  function playScene(unit, action, options = {}) {
    const scene = getStagePresentation(unit.actorId, action, Boolean(options.support));
    return playBattleStage({
      ...scene, modal, caster: stageUnit(unit), arena, backdrop: stage.exam && [55,78,79,126,178,179,180].includes(stage.mapId) ? stage.mapImage : null, stageBattleCue, sheet: loadSprite(scene.spec.sheet),
      spec: { ...scene.spec, ...options.shouts }, cost: action.chakraCost ?? 0, hpCost: action.hpCost ?? 0,
      bindTurns: action.bindTurns, chakraDrain: action.chakraDrain, cloneSfxOnField: true,
      getSpeed, alive: () => !battle.destroyed && !battle.ending,
      ...options, target: stageUnit(options.target), support: stageUnit(options.support),
    });
  }

  function playTransformation(unit, action, beforeCaster, appearance, caster = stageUnit(unit)) {
    return playScene(unit, action, {
      caster, beforeCaster, disguiseAppearance: appearance, effect: 'disguise', jutsu: true,
      title: action.skillName ?? action.name, shouts: {castShout: action.jointAction ? '组合变身！' : '变化术！'},
    });
  }

  function applyRecovery(target, source) {
    const before = vitals(target);
    if((source.skillId??source.id)==='five_element_release')delete target.sealedTurns;
    target.hp = Math.min(target.maxHp, target.hp + healingAmount(source, target.maxHp));
    if (source.restoreChakra) target.chakra = Math.min(target.maxChakra, target.chakra + source.restoreChakra);
    if (source.cleanse) cleanseAilments(target);
    const gains = healingAmount(source,target.maxHp)>0 ? ['+' + (target.hp - before.hp) + ' HP'] : [];
    if((source.skillId??source.id)==='five_element_release')gains.push('五行解印');
    if (source.restoreChakra) gains.push('+' + (target.chakra - before.chakra) + ' 查克拉');
    if (source.cleanse) gains.push('解除异常');
    return gains;
  }

  function payForCast(unit, action, target) {
    const before = vitals(unit);
    if (techniquePlay && action.skillId) unit.lastFieldSkill=action.skillId;
    if (stage.id === 60 && unit.side === 'player' && !unit.isClone && action.skillId === 'sasuke_chidori') {
      if (battle.exam.chidoriUses >= 2) unit.hp -= Math.ceil(unit.maxHp * .16);
      battle.exam.chidoriUses++;
    }
    if (target && !action.lockFacing) unit.facing = facingToward(unit, target);
    const surcharge=insectSealSurcharge(unit,action);
    unit.chakra -= action.chakraCost ?? 0;
    unit.hp -= action.hpCost ?? 0;
    if (surcharge) {
      unit.chakra-=surcharge.chakra;
      unit.hp=hpAfterDamage(battle,unit,surcharge.hp,1);
    }
    if (action.toolIndex !== undefined) unit.gear.splice(action.toolIndex, 1);
    return before;
  }

  function creditDefeat(attacker, target) {
    if (target.side !== 'enemy' || target.isClone || attacker.side !== 'player') return;
    const score = stage.scoreRule?.enemyScores?.[target.actorId] ?? 50;
    const credited=attacker.cloneKind==='beast' ? battle.units.find(u=>u.id===attacker.ownerId) ?? attacker : attacker;
    battle.killsByActorId[credited.actorId] = (battle.killsByActorId[credited.actorId] || 0) + score;
  }

  function applyDamage(target, damage, attacker, skill) {
    damage=shareGuardDamage(battle,target,damage);
    if(stage.free && attacker?.actorId===75 && ['spider_web','spider_bow'].includes(skill?.skillId)){
      target.silkCaster=attacker.id;target.silkTurns=2;
    }
    if(skill?.skillId==='thread_gentle_fist' && attacker?.silkCaster===target.id){
      delete attacker.silkCaster;delete attacker.silkTurns;
      if(attacker.bound?.skill==='spider_web')delete attacker.bound;
    }
    if(skill?.skillId==='five_element_seal')target.sealedTurns=3;
    if(['sixty_four','hundred_twenty_eight'].includes(skill?.skillId))target.tenketsuTurns=2;
    if(damage>0 && target.preemptiveHeal){damage=Math.ceil(damage/2);delete target.preemptiveHeal;}
    if(damage>0 && target.bound?.skill==='temple_sleep'){delete target.bound;delete target.boundTurnStarted;}
    if(skill?.skillId==='shadow_leaf'){target.airborneBy=attacker.id;target.airborneTurns=2;}
    if(skill?.skillId==='front_lotus')delete target.airborneBy;
    if(skill?.skillId==='nervous_shock')target.facing=(target.facing+2)%4;
    let chakraDrained = 0;
    let boundInflicted = false;
    const priorHp=target.hp;
    const controlMark=['dynamic_mark','female_insect_trace'].includes(skill?.skillId);
    target.hp = target.isClone && target.cloneKind!=='beast' && !controlMark ? 0 : hpAfterDamage(battle,target,damage);
    if (!stage.tactical && stage.exam && !stage.exam.ko && target.side === 'enemy' && !target.isClone && !target.hp) {
      // A stagger buys a safe enemy phase in encounters that end on a story objective.
      target.hp = 1;
      if (!battle.exam.staggerUsed) battle.exam.interrupted = battle.exam.staggerUsed = true;
    }
    if (target.hp === 0) {
      if(target.explosiveClone){
        target.explosiveClone=false;
        const owner=battle.units.find(u=>u.id===target.ownerId)??target;
        for(const foe of battle.units.filter(u=>u.hp>0 && opposing(u,target) && manhattan(u,target)<=1)){
          const old=foe.hp;
          applyDamage(foe,Math.max(8,Math.ceil(owner.stats.attack*.65)),owner);
          battle.vfxList.push({x:foe.x,y:foe.y,type:'explosion',damage:old-foe.hp,startTime:performance.now(),duration:450});
        }
      }
      for (const beast of battle.units.filter(u=>u.cloneKind==='beast' && u.ownerId===target.id)) beast.hp=0;
      creditDefeat(attacker,target);
    }
    else if (skill) {
      if (skill.grabsTarget && !target.isClone) target.heldByYoroi = true;
      if (skill.poison) applyPoison(target, skill);
      applyDefenseDown(target, skill);
      applyStatDown(target, skill);
      if (skill.bindTurns > 0) {
        applyBound(target, skill.bindTurns);
        if (target.bound) target.bound.skill=skill.skillId ?? skill.id;
        boundInflicted = true;
      }
      const drain=(skill.chakraDrain??0)+Number(markBonus(attacker,target,skill.skillId).insects);
      if (drain>0) {
        chakraDrained = Math.min(target.chakra,drain);
        target.chakra -= chakraDrained;
        if (['parasitic_insects','insect_sphere','insect_plug'].includes(skill.skillId))
          attacker.chakra=Math.min(attacker.maxChakra,attacker.chakra+chakraDrained);
      }
    }
    if (stage.tactical && attacker && (damage>0 || boundInflicted || skill?.skillId==='female_insect_trace')) recordTacticalHit(battle,attacker,target,skill ?? {},priorHp-target.hp);
    if (attacker) noteInvasionHit(battle,attacker,target,skill);
    if (skill?.skillId==='fire_dragon_flame') delete target.waterWallUntil;
    const bite=attacker && resolveBeastInsectHit(battle,attacker,target,skill);
    if (bite) applyDamage(attacker,bite.damage,bite.owner);
    return { chakraDrained, boundInflicted, insectRetaliation:Boolean(bite) };
  }

  async function escapeHit(attacker, target, action, beforeCaster, secondary = false) {
    const defense = target.preparedDefense;
    if (!defense || target.isClone) return false;
    target.preparedDefense = null;

    const incomingEffect = getStagePresentation(attacker.actorId, action).effect;
    if (defense === 'sharingan') {
      await playScene(attacker, action, {
        target, beforeCaster, incomingEffect, effect: 'evade', evadeKind: defense,
        title: defenseNames.sharingan, jutsu: true, cost: 0,
      });
      return true;
    }

    const smokeIndex = defense === 'smoke' ? smokeSlot(target) : -1;
    const smoke = TOOLS[target.gear[smokeIndex]];
    const range = smoke?.escapeRange ?? getEffectiveSkillStats('substitute', target.skillRanks.substitute)?.escapeRange ?? 2;
    const landing = target.fixed ? [] : computeSubstituteLandingCells(battle, target, range);
    if (defense === 'smoke' && (!smoke || !landing.length)) return false;
    if (smoke) target.gear.splice(smokeIndex, 1);
    await playScene(attacker, action, {
      target, beforeCaster, incomingEffect, effect: 'evade', evadeKind: defense,
      ...(secondary ? { jutsu: false, cost: 0 } : {}),
    });
    if (battle.destroyed || !landing.length) return true;

    let destination;
    if (target.side === 'player' || hotseatPvp) {
      destination = await new Promise(resolve => {
        battle.substitutePending = { resolve, unitId: target.id, side: target.side, label: smoke?.name ?? '替身术' };
        battle.mode = 'substitutePlace';
        battle.selectedInspectUnit = target;
        battle.highlightCells = landing;
        battle.highlightColor = 'rgba(255, 167, 53, 0.64)';
        battle.cursor = { x: target.x, y: target.y };
        focusCameraOn(target.x, target.y);
        renderOverlay();
        acceptLanding();
      });
    } else {
      destination = landing[Math.floor(random() * landing.length)];
    }
    if (!destination || battle.destroyed) return true;
    battle.mode = 'busy';
    battle.highlightCells = [];
    renderOverlay();
    await Promise.all([
      playFieldVfx(target.x, target.y, 'smoke', 260, [], false),
      ...(defense === 'substitute' ? [playFieldVfx(target.x, target.y, 'log', 260)] : []),
    ]);
    if (battle.destroyed) return true;
    delete target.heldByYoroi;
    Object.assign(target, destination);
    await playFieldVfx(target.x, target.y, 'smoke', 260, [], false);
    return true;
  }

  async function showImpact(target,forecast) {
    const plan=commitImpact(battle,target,forecast,random);
    if (!plan) return;
    battle.lastImpact=plan;
    const {from,to,distance,obstacle}=plan;
    if (distance && target.hp>0 && !reduceMotion) {
      await animateAtSpeed(125+distance*58,getSpeed,()=>!battle.destroyed,t=>{
        const k=1-(1-t)**2;
        target.renderX=from.x+(to.x-from.x)*k;
        target.renderY=from.y+(to.y-from.y)*k-1.35*t*(1-t);
        if (closeView) focusCameraOn(target.renderX,target.renderY);
      });
      delete target.renderX;
      delete target.renderY;
      if (battle.destroyed) return;
    }
    if (plan.crater) audio.playSfx('heavyHit');
    else if (obstacle) audio.playSfx(plan.broken && obstacle.kind==='tank'?'waterSplash':plan.broken?'heavyHit':'logBounce');
    battle.vfxList.push({impact:plan,startTime:performance.now(),duration:1100});
    if (obstacle || plan.crater) await animateAtSpeed(plan.broken || plan.crater?300:165,getSpeed,()=>!battle.destroyed,()=>{});
    await tacticsPause;
  }

  async function executeAttackOnTarget(attacker, target, action, { finishTurn = true } = {}) {
    if(attacker.bound?.skill==='hair_snare')return;
    if(stage.id===60 && attacker.id==='p_2' && action.skillId==='sasuke_chidori' && !canUseSkill(attacker,action))return;
    if (action.skillId==='dynamic_mark' && !attacker.mergedDog) ensureAkamaru(battle,attacker);
    if(action.requiresBind && target.bound?.skill!==action.requiresBind)return;
    if(stage.free && action.skillId==='thread_gentle_fist' && attacker.silkCaster!==target.id)return;
    if (stage.id===161 && action.skillId==='reaper_seal' && !sealTarget(battle,attacker,target)) return;
    const victims = [target,...pierceVictims(battle,attacker,target,action)];
    const scorched=stage.id===161 && action.skillId==='fire_dragon_flame' && burningTreeBehind(battle,attacker,target,action.range);
    if (action.skillId==='wolf_fang' && attacker.mergedDog) {
      const dx=Math.sign(target.x-attacker.x),dy=Math.sign(target.y-attacker.y);
      for (let step=1;step<=action.range;step++) {
        const x=attacker.x+dx*step,y=attacker.y+dy*step;
        const other=battle.units.find(u=>u.x===x && u.y===y && u.hp>0 && u!==target && opposing(u,attacker));
        if (other) victims.push(other);
      }
    }
    if (action.aoeShape === 'cross5' || action.aoeShape==='fan') {
      const cells = action.aoeShape==='fan' ? tacticalFanCells(battle,attacker,facingToward(attacker,target),
        Math.min(action.range,attacker.darknessUntil>=battle.round ? 2 : Infinity)) : getCross5Cells(battle, target.x, target.y);
      victims.push(...battle.units.filter(unit => unit !== target && unit.hp > 0
        && opposing(unit, attacker)
        && cells.some(cell => cell.x === unit.x && cell.y === unit.y)));
    }
    if (breaksDisguise(attacker,action)) restoreDisguise(battle,attacker);
    const beforeCaster = payForCast(attacker, action, target);
    battle.mode = 'busy';
    renderOverlay();

    const splash = [];
    for (const victim of victims) {
      if (battle.destroyed) return;
      const primary = victim === target;
      const hp = victim.hp;
      const beforeTarget = vitals(victim);
      const pred = predictAttack(battle, attacker, victim, primary?action:{...action,secondaryTarget:true});
      const { hit, critical, damage } = rollAttack(pred, random);
      if (hit && !markBonus(attacker,victim,action.skillId).fang && await escapeHit(attacker, victim, action, primary ? beforeCaster : vitals(attacker), !primary)) continue;
      if (battle.destroyed) return;
      if (hit && canCounterGrab(battle, attacker, victim, action)) {
        const attackFacing = facingToward(victim, attacker);
        if (victim.grabKind !== 'sweep' && manhattan(victim, attacker) === 1 && attackFacing % 2 !== victim.facing % 2) {
          victim.sweepReady = true;
        }
        if (victim.grabKind === 'sweep') victim.counteredSweep = true;
        else victim.counteredStraight = true;
        delete victim.openRound;
        victim.counteredGrab = true;
      }
      const impact=hit && primary && (!victim.isClone || victim.cloneKind==='beast')
        ? forecastImpact(battle,attacker,victim,action,damage) : null;
      const incoming=damage+(impact?.bonus??0);
      if (hit && incoming >= victim.hp && victim.aiType === 'yoroi' && attacker.actorId === 2 && action.skillId === 'lions_barrage') {
        await showBattleStory([{ speaker: '佐助', text: '小李把我踢离地面时，就是这个角度……接下来用我自己的招！', bg: './assets/art/chunin-lee-field-3.png' }], 'lion-finish');
        if (battle.destroyed) return;
      }
      const waterCounter=hit && action.skillId==='fire_dragon_flame' && victim.waterWallUntil>=battle.round;
      const status = hit ? applyDamage(victim, incoming, attacker, action) : {};
      if(action.skillId==='drunken_fist')attacker.drunkenTurns=2;
      const mentorCounter=stage.id===54 && hit && victim.actorId===7 && victim.hp>0 && attacker.side==='player' &&
        manhattan(attacker,victim)===1 && facingToward(victim,attacker)===victim.facing && !(battle.tactical.eyeUntil>=battle.round || action.sharinganChain);
      const counter=mentorCounter ? Math.max(5,Math.floor(victim.stats.attack*.22)) : waterCounter ? Math.ceil(victim.stats.attack*.25) :
        hit||victim.drunkenTurns?partOneCounter(attacker,victim,hit?hp-victim.hp:1):0;
      if(counter){
        const prior=attacker.hp;
        applyDamage(attacker,counter,victim);
        splash.push({x:attacker.x,y:attacker.y,damage:prior-attacker.hp});
      }

      if (primary) {
        const dealt = hp - victim.hp;
        if (dealt > 0 && action.skillId === 'combo' && !action.chakraCost && canRegainChakra(attacker)) {
          attacker.chakra++;
          status.chakraGained = 1;
        }
        await playScene(attacker, action, {
          target: victim, support: action.skillId==='fang_over_fang' ? companionOf(battle,attacker) : pred.supporters[0], beforeCaster, beforeTarget, hit,
          damage: dealt, critical, hits: action.displayHits ?? action.hits ?? 1, targetCount: victims.length, isControl: action.power === 0, ...status,
          supportDamage: hit && action.skillId!=='fang_over_fang' ? Math.min(pred.supportDamage, Math.max(0, dealt - (damage - pred.supportDamage))) : 0,
          poisoned: hit && action.poison && victim.hp > 0,
        });
        if (hit && pred.pincer && !battle.destroyed) {
          battle.vfxList.push({...pred.pincer,callout:'夹击 +'+pred.pincer.damage,startTime:performance.now(),duration:850});
        }
        if (impact && !battle.destroyed) await showImpact(victim,impact);
        if (status.insectRetaliation && !battle.destroyed) await playFieldVfx(attacker.x,attacker.y,'poison',380);
        if (!battle.destroyed && stage.exam?.inoDuel && hit && action.skillId === 'combo'
            && attacker.actorId === 3 && attacker.side === 'player' && !attacker.isClone
            && victim.actorId === 4 && victim.side === 'enemy' && !victim.isClone && battle.exam.index === 3
            && (hp < victim.maxHp || battle.exam.finalExchangeReady)) {
          await playScene(victim, {skillId:'combo', skillName:'最后的还击'}, {
            target:attacker, beforeCaster:vitals(victim), beforeTarget:vitals(attacker),
          });
          if (!battle.destroyed) {
            battle.exam.index = stage.exam.steps.length;
            finishVictory();
          }
          return;
        }
        if (!battle.destroyed && hit && victim.isClone && (online || isHiddenClone(victim))) await playFieldVfx(victim.x, victim.y, 'smoke', 260);
      } else if (hit) {
        splash.push({ x: victim.x, y: victim.y, damage: hp - victim.hp, critical, ...status });
      }
    }
    if (splash.length && !battle.destroyed) {
      const effect = action.impactArt || (action.skillId === 'phoenix_flower' ? 'fire' : 'hit');
      await playFieldEffects(splash, effect, 520);
    }
    if (scorched) damageRoofTree(battle,scorched,action.treeDamage);
    if (stage.tactical?.storyOnAttack?.includes(action.skillId) && !battle.roundEventsShown.has(action.skillId)) {
      battle.roundEventsShown.add(action.skillId);
      await showBattleStory(stage.tactical.events[action.skillId],action.skillId,stage.mapImage);
    }
    if (attacker.mergedDog && attacker.chakra<=0) splitWolf(battle,attacker);
    if (action.sharinganChain) {applySkillBuffs(attacker,SKILLS.sharingan);applyPartOneSelf(attacker,SKILLS.sharingan);}
    if (stage.tactical) await showTacticalPhases();
    if (battle.destroyed || checkBattleEnd()) return;
    if (action.followUp && target.hp > 0 && attacker.hp > 0) {
      const next = action.followUp;
      const followCells = battleAttackCells(battle,attacker,next);
      const inFollowRange=followCells.some(cell => cell.x === target.x && cell.y === target.y);
      const canPayFollow = attacker.chakra >= (next.chakraCost ?? 0)
        && (next.toolIndex === undefined || attacker.gear[next.toolIndex] === next.toolId);
      if (inFollowRange && canPayFollow) {
        await executeAttackOnTarget(attacker, target, next, { finishTurn });
        return;
      }
    }
    if (finishTurn && controlled(attacker)) selectFacing(attacker, true);
  }

  function selectFacing(unit, committed = false) {
    battle.activeUnit = unit;
    if (committed) unit.moveOrigin = null;
    battle.facingChoice = unit.facing;
    battle.facingCommitted = committed;
    battle.mode = 'facing';
    battle.highlightCells = [];
    battle.aoePreviewCells = [];
    renderOverlay();
  }

  function harvestAt(unit) {
    if (stage.goal !== 'crops' || unit.isClone) return;
    const crop = battle.chests.find(c => c.isCrop && !c.opened && c.x === unit.x && c.y === unit.y);
    if (!crop) return;
    crop.opened = true;
    battle.cropTotals[unit.side]++;
    if (unit.side === 'player') battle.harvests[unit.actorId] = (battle.harvests[unit.actorId] || 0) + 1;
    return true;
  }

  async function openChestAt(unit) {
    if (unit.isClone) return false;
    const chest = battle.chests.find(item => !item.isCrop && !item.opened && item.x === unit.x && item.y === unit.y);
    if (!chest) return false;
    unit.moveOrigin = null;
    chest.opened = true;
    if (!chestRewardClaimed(gameState, stage, chest)) battle.obtainedLoot.push(...chest.rewards);
    audio.playSfx('chest');
    if (chest.isPuppetSwitch) {
      battle.puppetsDisabled = true;
      await announce('<div id="battle-announcement" class="gba-panel battle-turn"><span id="puppet-switch-notice">启动了傀儡停止开关，所有傀儡人偶已停机！</span></div>', 2100);
    } else if ([21, 22, 23].includes(stage.id) && !chest.isGoalChest && !chest.rewards.length) {
      await showBattleStory(warehouseEmptyLines(stage.id === 23), `empty:${chest.x}:${chest.y}`, stage.mapImage);
    }
    return true;
  }

  const finishUnitAction = (unit) => {
    if (unit.side === 'player') harvestAt(unit);
    unit.moveOrigin = null;
    battle.facingCommitted = false;
    unit.ended = true;
    battle.activeUnit = null;
    battle.mode = 'browse';
    battle.highlightCells = [];
    battle.aoePreviewCells = [];
    battle.hoveredTarget = null;
    battle.prediction = null;
    battle.pendingAction = null;
    battle.chainFirstSkill = null;
    renderOverlay();
    if (checkBattleEnd()) return;
    if (manualTurn() && !battle.destroyed) {
      const alivePlayers = battle.units.filter(u => controlled(u) && u.hp > 0 && !isPinned(u));
      if (alivePlayers.length > 0 && alivePlayers.every(u => u.ended)) {
        endTurn();
      }
    }
  };

  function finishResult(kind, callback) {
    if (battle.destroyed || battle.ending) return true;
    battle.ending = true;
    const outcomeCue = audio.playSceneCue(kind === 'defeat' ? SCENE_TRACKS.gameOver : SCENE_TRACKS.victory,
      { endField: true });
    battle.mode = 'busy';
    const banner = kind==='draw' ? announce('<div id="battle-announcement" class="gba-panel battle-turn">平局</div>',680)
      : kind === 'victory' && stage.exam?.outcome
      ? announce('<div id="battle-announcement" class="gba-panel battle-turn">任务完成</div>', 680)
      : announceBattleBanner(kind, 680);
    banner.then(() => {
      if (battle.destroyed) return;
      battle.destroyed = true;
      cancelAnimationFrame(battle.rafId);
      resultDelivered = true;
      callback(outcomeCue);
    });
    return true;
  }

  function finishVictory(contestLost = false) {
    return finishResult(contestLost ? 'defeat' : 'victory', outcomeCue => onVictory({
      round: Math.min(battle.round, stage.turnLimit ?? Infinity),
      harvests: battle.harvests,
      contestLost,
      trainingSkipped: Boolean(battle.exam?.trainingSkipped),
      examTechnique: Boolean(!stage.tactical && !stage.exam?.training && stage.exam?.steps?.length && battle.exam.index >= stage.exam.steps.length),
      participantActorIds: [...new Set(battle.units.filter(u => u.side === 'player' && !u.isClone).map(u => u.actorId))],
      counteredGrab: battle.units.some(unit => unit.counteredGrab),
      killsByActorId: battle.killsByActorId,
      obtainedLoot: battle.obtainedLoot,
      openedChests: battle.chests.filter(c => c.opened && !c.isCrop).map(({x, y}) => ({x, y})),
      outcomeCue,
    }));
  }

  function finishHotseat(winner) {
    return finishResult('victory', outcomeCue => onVictory({ winner, outcomeCue }));
  }

  async function showInvasionEvents() {
    while (!battle.destroyed && battle.tactical.eventsPending?.length) {
      const event=battle.tactical.eventsPending.shift();
      await showBattleStory(stage.tactical.events[event],event,stage.mapImage);
    }
  }
  async function showTacticalPhases() {
    reconcileSeals(battle);
    if (battle.tactical.eventsPending?.length) await showInvasionEvents();
    refreshAwakenings(battle);
    if (battle.destroyed || battle.ending || tacticalObjectiveMet(battle)) return;
    for (const phase of advanceTacticalPhases(battle)) {
      if (phase.form) {
        const boss=tacticalBoss(battle);
        await playFieldVfx(boss.x,boss.y,'smoke',320);
      }
      if (phase.story?.length && !battle.destroyed) await showBattleStory(phase.story,'phase-'+battle.tactical.phase,stage.mapImage);
      if (battle.destroyed) return;
    }
  }

  async function playValleyClash(hero, enemy) {
    // The board paints on its own frame loop. Cross the contact point (.62)
    // in a separate step so a slow frame can't skip straight to cleanup.
    const impact = .70, duration = 1100;
    const alive = () => !battle.destroyed;
    const clash = battle.valleyClash = { hero, enemy, progress: 0 };
    try {
      if (!await animateAtSpeed(duration * impact, getSpeed, alive,
        p => { clash.progress = p * impact; })) return;
      await animateAtSpeed(duration * (1 - impact), getSpeed, alive,
        p => { clash.progress = impact + p * (1 - impact); });
    } finally {
      battle.valleyClash = null;
    }
  }

  async function finishTacticalEncounter() {
    battle.tactical.resolving=true;
    battle.mode='busy';
    const finale=stage.tactical.finale;
    if (battle.tactical.eventsPending?.length) await showInvasionEvents();
    if (battle.tactical.armsSealed) battle.units.find(u=>u.id==='p_88').hp=0;
    if (finale?.clash) {
      const hero=battle.units.find(u=>u.side==='player' && !u.isClone), enemy=tacticalBoss(battle);
      await playValleyClash(hero, enemy);
    }
    const story = finale?.story?.filter(line => !line.when || line.when(battle));
    if (!battle.destroyed && story?.length) await showBattleStory(story,'battle-finale',stage.mapImage);
    if (!battle.destroyed) finishVictory();
  }

  const checkBattleEnd = () => {
    if (battle.ending || battle.destroyed || battle.tactical?.resolving) return true;
    if (stage.squadMatch) {
      const result=matchResult(battle);
      if (!result) return false;
      const kind={player:'victory',enemy:'defeat',draw:'draw'}[result.winner];
      return finishResult(kind,outcomeCue=>onVictory({...result,outcomeCue}));
    }
    if (hotseatPvp) {
      const alive = side => battle.units.some(unit => unit.side === side && !unit.isClone && unit.hp > 0);
      const blue = alive('player');
      const red = alive('enemy');
      if (blue && red) return false;
      const winner = blue ? 1 : red ? 2 : 0;
      return finishHotseat(winner);
    }
    reconcileSeals(battle);
    const outcome = battleOutcome(battle);
    if (outcome === 'defeat') return finishResult('defeat', onDefeat);
    if (stage.tactical) {
      if (outcome !== 'victory') return false;
      void finishTacticalEncounter();
      return true;
    }
    if (!stage.tactical && stage.exam && !stage.exam.ko) {
      const boss = battle.units.find(u => u.side === 'enemy' && !u.isClone);
      if (boss && !boss.hp) { boss.hp = 1; if (!battle.exam.staggerUsed) battle.exam.interrupted = battle.exam.staggerUsed = true; }
    }
    const targetEnemies = battle.units.filter(u => u.side === 'enemy' && !u.isClone && u.isTarget);
    const aliveEnemies = targetEnemies.length > 0
      ? targetEnemies.filter(u => u.hp > 0)
      : battle.units.filter(u => u.side === 'enemy' && !u.isClone && u.hp > 0);
    const hadEnemies = battle.units.some(u => u.side === 'enemy' && !u.isClone);
    const allEnemiesDefeated = hadEnemies && aliveEnemies.length === 0;
    const goalChestOpened = battle.chests.some(c => c.isGoalChest && c.opened);
    const survivedTurns = Boolean(stage.surviveTurns && battle.round > stage.surviveTurns);
    const turnLimitReached = Boolean(stage.turnLimit && battle.round > stage.turnLimit);
    const allCropsDone = stage.goal === 'crops' && battle.chests.every(c => !c.isCrop || c.opened);
    if (allEnemiesDefeated || goalChestOpened || survivedTurns || turnLimitReached || allCropsDone) {
      return finishVictory(stage.goal === 'crops' && !allEnemiesDefeated && battle.cropTotals.enemy > battle.cropTotals.player);
    }
    return false;
  };

  // ===== 地图忍术特效（影分身烟雾 / 瞬身术 / 医疗 / 解 / 结印光环） =====
  const playFieldVfx = (x, y, type = 'smoke', duration = 420, extraCells = [], withSound = type === 'smoke' || type === 'seal') =>
    playFieldEffects([{ x, y }, ...extraCells], type, duration, withSound);

  async function playFieldEffects(cells, type, duration, withSound = false) {
    const effects = cells.map(cell => ({ ...cell, type, progress: 0 }));
    battle.vfxList.push(...effects);
    if (withSound) audio.playSfx(type === 'seal' ? 'bind' : type);
    await animateAtSpeed(duration, getSpeed, () => !battle.destroyed, progress => {
      for (const effect of effects) effect.progress = progress;
    });
    await tacticsPause;
  }

  const animateUnitPath = async (unit, tx, ty, trackCamera = true, interceptable = false) => {
    const path = findMovePath(battle, unit, tx, ty);
    if (path.length === 0) return;
    const link=battle.exam?.shadowLink;
    const kin=link?.owner===unit.id && battle.units.find(u=>u.id===link.captive);
    if (kin) kin.isMoving=true;
    audio.playSfx(path.length > 1 ? 'run' : 'step');
    unit.isMoving = true;
    const stepMs = Math.max(85, Math.floor(210 / getSpeed()));
    for (const step of path) {
      const sx = unit.x;
      const sy = unit.y;
      const dx = step.x - sx;
      const dy = step.y - sy;
      unit.facing = kin ? 0 : facingToward(unit, step);
      if (kin) kin.facing=2;

      let start = performance.now();
      let previousFrame = start;
      await new Promise(resolve => {
        const tickMove = now => {
          if (battle.destroyed) return resolve();
          if (tacticsPause) {
            start += now - previousFrame;
            previousFrame = now;
            requestAnimationFrame(tickMove);
            return;
          }
          previousFrame = now;
          const t = Math.min(1, (now - start) / stepMs);
          unit.renderX = sx + dx * t;
          unit.renderY = sy + dy * t;
          if (kin) {
            kin.renderX=link.sumX-unit.renderX;
            kin.renderY=link.sumY-unit.renderY;
          }
          if (trackCamera) focusCameraOn(unit.renderX, unit.renderY);
          if (t < 1) requestAnimationFrame(tickMove);
          else resolve();
        };
        requestAnimationFrame(tickMove);
      });
      if (battle.destroyed) return;
      unit.x = step.x;
      unit.y = step.y;
      if (kin) {
        Object.assign(kin,reflectedCell(link,unit));
        delete kin.renderX; delete kin.renderY;
      }
      delete unit.renderX;
      delete unit.renderY;
      if(springHairSnare(battle,unit)){await playFieldVfx(unit.x,unit.y,'seal',260);break;}
      const stop=interceptable && triggerWatch(battle,unit);
      if (stop) {
        const hp=unit.hp;
        applyDamage(unit,stop.damage,stop.guard);
        battle.vfxList.push({x:unit.x,y:unit.y,callout:'警戒拦截 −'+(hp-unit.hp),startTime:performance.now(),duration:920});
        await playFieldVfx(unit.x,unit.y,'hit',390);
        if (!battle.destroyed && stage.tactical) await showTacticalPhases();
        if (!battle.destroyed) checkBattleEnd();
        break;
      }
    }
    unit.isMoving = false;
    if (kin) kin.isMoving=false;
  };

  if (stage.exam && !stage.tactical) {
    applyEncounterSkills(battle);
    const spawned=ensureStorySummons(battle);
    if (resume) {
      restoreExamWarning(battle);
      let actorId=stage.playerUnits[0].actorId;
      for(const step of stage.exam.steps.slice(0,battle.exam.index)) {
        const beast=campaignSkills[step.skill]?.beast;
        const owner=battle.units.find(u=>u.actorId===actorId && u.side==='player' && !u.isClone);
        if(beast && owner && !battle.units.some(u=>u.ownerId===owner.id && u.actorId===beast)) placeStoryCompanion(owner,beast);
        actorId=step.relay?.actorId ?? actorId;
      }
      const warning=battle.exam.warning;
      if (spawned && warning && !warning.casterId) {
        const id=warning.casterActor ?? (warning.skill==='serpent_coil' ? 82 : null);
        const caster=battle.units.find(u=>u.actorId===id && u.aiType==='examSummon' && u.hp>0);
        if(caster) warning.casterId=caster.id;
      }
    }
    if (spawned && !resume && stage.exam.enemySummons) armExamAttack(battle,battle.units[0],battle.units.find(u=>u.side==='enemy'));
  }
  let closeRoundStory;
  function showBattleStory(lines, id, fallbackBg) {
    return new Promise(resolve => {
      const frame = document.createElement('div');
      frame.className = 'round-story';
      const art = document.createElement('canvas');
      art.width = canvas.width;
      art.height = canvas.height;
      const storyUi = document.createElement('div');
      frame.append(art, storyUi);
      modal.replaceChildren(frame);
      modal.hidden = false;
      const finish = () => {
        cleanup();
        closeRoundStory = null;
        modal.hidden = true;
        modal.replaceChildren();
        resolve();
      };
      const cleanup = renderStoryScreen({
        uiLayer: storyUi, canvas: art, lines, fallbackBg,
        bgm: null, embedded: true, gameState,
        choiceScope: `battle:${stage.id}:${id}`, getSpeed, setSpeed, onFinish: finish,
      });
      closeRoundStory = finish;
    });
  }
  async function showRoundEvents() {
    const entries = customRoundEvents[stage.id] ?? [];
    for (const [id, event] of entries.entries()) {
      if (battle.destroyed) return;
      if (event.round !== battle.round || event.phase !== battle.phase || !event.lines?.length) continue;
      if (event.once !== false && battle.roundEventsShown.has(id)) continue;
      battle.roundEventsShown.add(id);
      await showBattleStory(event.lines, id);
    }
  }

  function announceBattleBanner(kind, duration) {
    if (kind === 'start' && !battle.destroyed) audio.playSfx('battleBanner');
    const label = { start: '开　始', victory: '胜　利', defeat: '失　败' }[kind];
    return announce(`<div id="battle-announcement" class="battle-open" data-banner="${kind}">
      <span>${label}</span><canvas width="128" height="64" aria-hidden="true" hidden></canvas>
    </div>`, duration, kind);
  }

  async function announce(markup, duration, artwork) {
    if (battle.destroyed) return;
    battle.announcement = markup;
    renderOverlay();
    await animateAtSpeed(duration, getSpeed, () => !battle.destroyed, progress => {
      const banner = uiLayer.querySelector('#battle-announcement');
      if (!banner) return;
      banner.style.opacity = Math.min(1, progress * 9, (1 - progress) * 7);
      if (artwork) {
        const canvas = banner.querySelector('canvas');
        if (canvas.hidden && drawBattleBanner(canvas.getContext('2d'), artwork, 64, 32, 128)) {
          canvas.hidden = false;
          banner.querySelector('span').className = 'skill-stage-only';
        }
      }
    });
    await tacticsPause;
    battle.announcement = null;
    if (!battle.destroyed) renderOverlay();
  }

  async function triggerCrisisPassives() {
    for (const unit of battle.units) {
      if (battle.destroyed) return;
      const passive = customCrisisPassives[unit.actorId];
      const triggerKey = hotseatPvp ? unit.id : unit.actorId;
      if (!passive || !controlled(unit) || unit.isClone || unit.hp <= 0
          || unit.hp / unit.maxHp > passive.threshold || battle.crisisTriggered.has(triggerKey)) continue;
      if (!stage.free && !gameState.clearedStages?.includes(passive.unlockAfterStage)) continue;

      battle.crisisTriggered.add(triggerKey);
      const beforeCaster = vitals(unit);
      const gains = [];
      if (passive.healHp > 0) {
        unit.hp = Math.min(unit.maxHp, unit.hp + passive.healHp);
        gains.push('+' + (unit.hp - beforeCaster.hp) + ' HP');
      }
      if (passive.restoreChakraFull) {
        unit.chakra = unit.maxChakra;
        gains.push('查克拉全满');
      }
      if (passive.attackBonusPct > 0) {
        unit.stats = { ...unit.stats, attack: Math.round(unit.stats.attack * (1 + passive.attackBonusPct)) };
        gains.push('攻+' + Math.round(passive.attackBonusPct * 100) + '%');
      }
      focusCameraOn(unit.x, unit.y);
      await playScene(unit, { skillId: 'crisis', skillName: passive.name }, {
        effect: 'crisis', jutsu: true, beforeCaster, gains,
        shouts: { eyeShout: passive.eyeShout, castShout: passive.castShout },
      });
    }
  }

  async function beginPhase(phase, opening = false) {
    battle.phase = phase;
    battle.mode = 'busy';
    battle.highlightCells = [];
    battle.threatCells = [];
    battle.aoePreviewCells = [];
    for (const unit of battle.units) {
      if (unit.side === phase || (phase === 'player' && unit.side === 'guest')) {
        unit.preparedDefense = null;
        if (unit.watch) delete unit.watch;
        unit.ended = false;
        unit.moved = false;
        unit.moveOrigin = null;
        beginBeastTurn(battle,unit);
        advanceUnitEffects(unit);
        if (tickPoison(unit,battle)) battle.vfxList.push({
          x: unit.x, y: unit.y, type: 'poison', startTime: performance.now(), duration: 340,
        });
      }
    }
    if (stage.tactical?.onPhase) {
      if (checkBattleEnd()) return;
      await stage.tactical.onPhase(battle,phase,{
        deploy:preset=>createBattleUnits({...stage,playerUnits:[preset],enemies:[],guests:[]},gameState)[0],
        story:(lines,key)=>showBattleStory(lines,key,stage.mapImage),
        openGround:isOpenGround,
      });
    }
    if (stage.id===58 && phase==='player' && !opening) {
      const rear=battle.units.find(u=>u.id==='p_5' && u.hp>0);
      const holding=atCrossroads(rear);
      battle.tactical.holdRounds=holding?(battle.tactical.holdRounds??0)+1:0;
      if(checkBattleEnd())return;
      const reinforcement=stage.tactical.reinforcement;
      const leader=tacticalBoss(battle);
      if(!battle.units.some(u=>u.id==='p_'+reinforcement.actorId) &&
        (battle.round>=4 || leader.hp<=leader.maxHp*.65)){
        const [support]=createBattleUnits({...stage,playerUnits:[reinforcement],enemies:[],guests:[]},gameState);
        const entry=[];
        for(let y=13;y<=16;y++)for(let x=1;x<battle.map.width-1;x++){
          if(isOpenGround(support,{x,y}))entry.push({x,y});
        }
        entry.sort((a,b)=>manhattan(a,reinforcement)-manhattan(b,reinforcement) || a.y-b.y || a.x-b.x);
        if(entry.length){
          battle.units.push(faceDeploymentOpponent(Object.assign(support,entry[0],{ended:true}),battle.units));
          preloadActor(ACTORS[support.actorId]);
          await showBattleStory([{speaker:'阿斯玛',text:'鹿丸，我来接应。小队继续追踪！'}],'rear-guard-arrival',stage.mapImage);
        }
      }
    }
    if (stage.tactical) {
      if (checkBattleEnd()) return;
      await showTacticalPhases();
    }
    if (opening) await announceBattleBanner('start', 680);
    if (battle.destroyed) return;
    const label = hotseatPvp ? turnLabel(phase) : phase === 'player' ? '玩家的行动' : '对手的行动';
    await announce(`<div id="battle-announcement" class="gba-panel battle-turn"><b>回合 ${battle.round}</b><span>${label}</span></div>`, 700);
    if (battle.destroyed) return;
    if (!stage.squadMatch && (phase === 'player' || hotseatPvp)) await triggerCrisisPassives();
    await showRoundEvents();
  }

  async function advanceFieldEffects() {
    const due = battle.fieldEffects.filter(effect => effect.expires <= battle.round);
    battle.fieldEffects = battle.fieldEffects.filter(effect => effect.expires > battle.round);
    for (const effect of due) {
      if (effect.kind !== 'trap' || effect.fieldSnare) continue;
      const cells = getBlastCells(battle, effect, effect.radius ?? 1);
      for (const unit of battle.units) {
        if (unit.hp > 0 && cells.some(cell => cell.x === unit.x && cell.y === unit.y)) {
          applyDamage(unit, Math.max(1, (effect.power ?? 24) - Math.floor(effectiveDefense(unit) / 2)), effect.owner, effect);
        }
      }
      focusCameraOn(effect.x, effect.y);
      const duration = Math.max(180, 420 / getSpeed());
      for (const cell of cells) {
        battle.vfxList.push({ x: cell.x, y: cell.y, type: 'explosion', startTime: performance.now(), duration });
      }
      audio.playSfx('explosion');
      await new Promise(resolve => setTimeout(resolve, duration));
      await tacticsPause;
      if (battle.destroyed) return;
    }
  }

  function livingOpponents(enemy) {
    return battle.units.filter(unit => unit.side !== enemy.side && unit.hp > 0 && !unit.disguisedAsEnemy)
      .sort((a, b) => manhattan(enemy, a) - manhattan(enemy, b));
  }

  function learnedEnemySkill(enemy, id) {
    if (!enemy.skills.includes(id)) return null;
    const skill = getEffectiveSkillStats(id, enemy.skillRanks[id]);
    return skill && canUseSkill(enemy, skill) ? { ...skill, skillId: id, skillName: skill.name } : null;
  }

  function targetInSkillRange(enemy, skill, targets) {
    return targetsInSkillRange(enemy, skill, targets)[0];
  }

  function targetsInSkillRange(enemy, skill, targets) {
    const cells = battleAttackCells(battle, enemy, skill);
    return targets.filter(unit => (!skill.requiresBind || unit.bound?.skill===skill.requiresBind) && cells.some(cell => cell.x === unit.x && cell.y === unit.y));
  }

  async function retreatGuests() {
    const mainParty = battle.units.filter(unit => unit.side === 'player' && unit.hp > 0 && !unit.isClone);
    const enemies = battle.units.filter(unit => unit.side === 'enemy' && unit.hp > 0);
    if (!mainParty.length || !enemies.length) return;
    const distanceFrom = (cell, units) => Math.min(...units.map(unit => manhattan(cell, unit)));
    for (const guest of battle.units) {
      if (guest.side !== 'guest' || guest.bound || isPinned(guest) || guest.hp <= 0 || guest.stats.move <= 0) continue;
      const danger = distanceFrom(guest, enemies);
      const escortActor = ({ 1: 31, 3: 31, 14: 30, 15: 30 })[stage.id];
      const opening = battle.round <= 3 && guest.actorId === escortActor && danger > 1;
      if (danger !== 1 && !opening) continue;
      const allyDistance = distanceFrom(guest, mainParty);
      const safe = computeMoveRange(battle, guest).map(cell => ({
        cell, danger: distanceFrom(cell, enemies), support: distanceFrom(cell, mainParty),
      })).filter(candidate => candidate.danger > 1 && (!opening || (
        manhattan(guest, candidate.cell) === 1 && candidate.danger > danger
        && enemies.every(enemy => manhattan(candidate.cell, enemy) >= manhattan(guest, enemy))
      )));
      safe.sort((a, b) => Number(a.support > allyDistance) - Number(b.support > allyDistance)
        || b.danger - a.danger || a.support - b.support);
      if (safe.length) await animateUnitPath(guest, safe[0].cell.x, safe[0].cell.y);
      if (battle.destroyed) return;
    }
  }

  function chooseEnemyDestination(enemy, reachable, distance) {
    if (stage.goal === 'crops' && !enemy.isClone) {
      const crops = battle.chests.filter(chest => chest.isCrop && !chest.opened);
      const reachableCrops = crops.filter(crop => reachable.some(cell => cell.x === crop.x && cell.y === crop.y));
      if (reachableCrops.length) {
        return reachableCrops.map(crop => ({
          crop, distance: findMovePath(battle, enemy, crop.x, crop.y).length,
        })).sort((a, b) => a.distance - b.distance)[0].crop;
      }
      if (crops.length) {
        const distance = cell => Math.min(...crops.map(crop => manhattan(cell, crop)));
        return reachable.reduce((best, cell) => distance(cell) < distance(best) ? cell : best, enemy);
      }
    }
    const nearest=reachable.reduce((best, cell) => distance(cell) < distance(best) ? cell : best, enemy);
    if (!mapData.route || enemy.aiType==='flee' || enemy.defensiveOnly) return nearest;
    if (nearest===enemy && distance(enemy)>1) {
      const target=livingOpponents(enemy)[0];
      if (target) return approachFiringPosition(battle,enemy,target,[enemy,...reachable],[SKILLS.combo],{}) ?? nearest;
    }
    return nearest;
  }

  async function moveOpponent(unit,x,y) {
    const from={x:unit.x,y:unit.y};
    await animateUnitPath(unit,x,y,true,squadOrders);
    if (battle.destroyed || battle.ending || !unit.hp || battle.tactical?.resolving) return;
    let gain=movementRecovery(battle,unit,from);
    if (mapData.route) gain+=drawFromSeal(battle,unit);
    showRecovery(unit,gain);
  }

  async function moveEnemy(enemy, targets) {
    const target = targets[0];
    const skirmisher = enemy.aiType === 'haku_skirmisher';
    const distance = enemy.aiType === 'flee'
      ? cell => -Math.min(...targets.map(unit => manhattan(cell, unit)))
      : skirmisher
        ? cell => Math.max(2 - manhattan(cell, target), manhattan(cell, target) - 2)
        : cell => manhattan(cell, target);
    const destination = chooseEnemyDestination(enemy, computeMoveRange(battle, enemy), distance);
    const close = manhattan(enemy, target) === 1;
    const blink = !enemy.defensiveOnly && !enemy.isClone && enemy.aiType !== 'flee' && learnedEnemySkill(enemy, 'blink');
    if (blink && (skirmisher || manhattan(enemy, target) > blink.range)) {
      const cells = computeAttackCells(battle, enemy, blink.range).filter(cell => isOpenGround(enemy, cell));
      const landing = cells.reduce((best, cell) => distance(cell) < distance(best) ? cell : best, enemy);
      if (distance(landing) < distance(enemy) && (distance(landing) < distance(destination) || skirmisher && close)) {
        await teleportUnit(enemy, blink, landing);
        return;
      }
    }
    if (destination.x !== enemy.x || destination.y !== enemy.y) {
      await moveOpponent(enemy, destination.x, destination.y);
      enemy.moved = true;
    } else {
      focusCameraOn(enemy.x, enemy.y);
      await new Promise(resolve => setTimeout(resolve, Math.max(140, 320 / getSpeed())));
      await tacticsPause;
    }
  }

  async function dispelEnemyClone(enemy, targets) {
    const skill = learnedEnemySkill(enemy, 'dispel');
    if (!skill) return false;
    const target = targetInSkillRange(enemy, skill, targets.filter(unit => unit.isClone && unit.cloneKind!=='beast' && unit.side === 'player'));
    if (!target) return false;
    await dispelUnit(enemy, target, skill);
    return true;
  }

  async function summonEnemyClone(enemy, target, skillId) {
    const skill = learnedEnemySkill(enemy, skillId);
    if (!skill) return false;
    const cells = computeAttackCells(battle, enemy, skill.range).filter(cell => isOpenGround(enemy, cell));
    const score = cell => manhattan(cell, target) * 2 + Number(mapData.terrainRows[cell.y][cell.x] !== 0);
    cells.sort((a, b) => score(a) - score(b));
    const center = cells[0];
    if (!center) return false;
    const beforeCaster = payForCast(enemy, skill, center);
    focusCameraOn(center.x, center.y);
    await playScene(enemy, skill, { beforeCaster, effect: 'clone', jutsu: true });
    if (battle.destroyed) return true;
    await playFieldVfx(center.x, center.y, 'smoke', 480);
    if (!battle.destroyed) spawnClone(enemy, center, skillId === 'clone' || skill.illusion ? 'illusion' : 'shadow',skillId);
    return true;
  }

  async function attackWithEnemySkill(enemy, targets, weaponOnly = false) {
    let first;
    let grouped;
    let groupedCount = 1;
    for (const id of enemy.skills) {
      const skill = learnedEnemySkill(enemy, id);
      if (!skill || !(skill.chakraCost > 0 || skill.hpCost > 0 || skill.enemyActive) || (weaponOnly && !skill.enemyActive)) continue;
      if (!['ninjutsu', 'taijutsu', 'projectile'].includes(skill.category)) continue;
      if (!(skill.power > 0 || skill.bindTurns > 0)) continue;
      const valid = skill.power === 0 ? targets.filter(unit => !unit.bound) : targets;
      const inRange = targetsInSkillRange(enemy, skill, valid);
      if (!inRange.length) continue;
      if (!first || techniquePlay && first.skill.skillId===enemy.lastFieldSkill &&
        skill.skillId!==enemy.lastFieldSkill && first.skill.skillId!=='zabuza_cleaver') {
        first = { skill, target: inRange[0] };
      }
      if (skill.aoeShape !== 'cross5') continue;
      for (const target of inRange) {
        const cells = getCross5Cells(battle, target.x, target.y);
        const count = valid.filter(unit => cells.some(cell => cell.x === unit.x && cell.y === unit.y)).length;
        if (count > groupedCount) {
          grouped = { skill, target };
          groupedCount = count;
        }
      }
    }
    const choice = first?.skill.skillId === 'zabuza_cleaver' ? first : grouped ?? first;
    if (!choice) return false;
    await executeAttackOnTarget(enemy, choice.target, choice.skill);
    return true;
  }

  async function castEnemyHeal(enemy,target,heal) {
    const beforeCaster=payForCast(enemy,heal,target),beforeTarget=vitals(target);
    const gains=applyRecovery(target,{...heal,healHp:heal.power});
    const self=target===enemy;
    await playScene(enemy,heal,{beforeCaster,beforeTarget,target:self?null:target,recoveryTarget:self?'caster':'target',gains});
    if (!battle.destroyed) await playFieldVfx(target.x,target.y,'heal',320);
  }

  async function healEnemy(enemy) {
    if (enemy.cloneKind === 'illusion') return false;
    if (enemy.actorId===81) {
      const heal=learnedEnemySkill(enemy,'slug_heal');
      const wounded=battle.units.filter(u=>u.side===enemy.side && u.hp>0 && u.hp<u.maxHp)
        .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
      const target=heal && targetInSkillRange(enemy,heal,wounded);
      if (target) {
        await castEnemyHeal(enemy,target,heal);
        return true;
      }
    }
    const ratio = enemy.hp / enemy.maxHp;
    if (ratio < .5) {
      const snack = learnedEnemySkill(enemy, 'eat_snack');
      if (snack) {
        await castSelfSkill(enemy, snack);
        return true;
      }
    }
    if (ratio >= .4) return false;
    const index = enemy.gear.findIndex(id => TOOLS[id]?.category === 'heal' && healingAmount(TOOLS[id], enemy.maxHp) > 0);
    if (index < 0) return false;
    const tool = TOOLS[enemy.gear[index]];
    const beforeCaster = vitals(enemy);
    enemy.gear.splice(index, 1);
    const gains = applyRecovery(enemy, tool);
    focusCameraOn(enemy.x, enemy.y);
    await playScene(enemy, tool, { beforeCaster, gains });
    if (!battle.destroyed) await playFieldVfx(enemy.x, enemy.y, 'heal');
    return true;
  }

  async function attackAsEnemy(enemy, targets) {
    if (enemy.cloneKind === 'illusion') return;
    let target = targets.find(unit => manhattan(enemy, unit) === 1);
    let action = { skillId: 'combo', skillName: '忍者组合拳', power: enemy.defensiveOnly ? 8 : 12, hits: 1, accuracy: 95, ...enemy.basicAttack };
    if (!target) {
      for (const [index, id] of enemy.gear.entries()) {
        const tool = TOOLS[id];
        if (tool?.category !== 'projectile' || tool.delay != null || tool.barrier) continue;
        target = targetInSkillRange(enemy, tool, targets);
        if (!target) continue;
        action = { ...tool, skillName: tool.name, toolIndex: index, isProjectile: true };
        break;
      }
    }
    if (!target) return;
    await executeAttackOnTarget(enemy, target, action);
  }

  async function guardWaterPrison(enemy, targets) {
    const prisoner = battle.units.find(unit => unit.hp > 0 && unit.side !== 'enemy' && isWaterPrisoner(unit));
    if (prisoner) enemy.facing = facingToward(enemy, prisoner);
    const players = targets.filter(unit => unit.side === 'player' && !isWaterPrisoner(unit));
    const adjacent = players.find(unit => manhattan(enemy, unit) === 1);
    if (adjacent) {
      await attackAsEnemy(enemy, [adjacent]);
    } else if (players.length) {
      await summonEnemyClone(enemy, players[0], 'water_clone');
      if (prisoner) enemy.facing = facingToward(enemy, prisoner);
    }
  }

  async function yoroiAct(enemy, targets) {
    const notice = text => announce('<div id="battle-announcement" class="gba-panel battle-turn"><span>' + text + '</span></div>', 1350);
    const captive = targets.find(unit => unit.heldByYoroi);
    if (captive) {
      const drain = Math.ceil(captive.maxHp / 3);
      await executeAttackOnTarget(enemy, captive, {
        skillId:'chakra_absorption',skillName: '持续吸取', power: 15, minHitDamage: drain, maxHitDamage: drain, sureHit: true, lockFacing: true,
      });
      return;
    }
    if (enemy.grabCells?.length) {
      const cells = enemy.grabCells;
      delete enemy.grabCells;
      enemy.grabReadyRound = battle.round + 2;
      const victim = cells.map(cell => battle.units.find(unit => opposing(unit, enemy) && unit.hp > 0
        && unit.x === cell.x && unit.y === cell.y)).find(Boolean);
      if (victim) {
        await executeAttackOnTarget(enemy, victim, {
          skillId:'chakra_absorption',skillName: enemy.grabKind === 'sweep' ? '横扫吸取 · 追击' : '直抓吸取 · 追击',
          power: 15, minHitDamage: 8, sureHit: true, chakraDrain: 3, lockFacing: true, grabsTarget: true,
        });
        if (victim.heldByYoroi && !battle.ending && !battle.destroyed) await notice('被抓牢了！下一回合移动挣脱，留在原地会被持续吸取体力。');
      } else {
        enemy.openRound = battle.round + 1;
        const sasuke = battle.units.find(unit => unit.side === 'player' && unit.actorId === 2 && !unit.isClone && unit.hp > 0);
        if (enemy.grabKind !== 'sweep' && sasuke) {
          const steppedAside = cells[0].x === enemy.x ? sasuke.x !== enemy.x : sasuke.y !== enemy.y;
          if (steppedAside) enemy.sweepReady = true;
        }
        const finishReady = enemy.grabKind === 'sweep' ? enemy.counteredStraight : enemy.counteredSweep;
        const finisher = sasuke?.skills.includes('lions_barrage') ? '狮子连弹' : '忍者组合拳';
        await notice(finishReady ? '破绽！现在用' + finisher + '可以直接决胜。' : '抓空了！下一回合体术必中，可近身反击。');
      }
      return;
    }
    if (!targets.length) return;
    await moveEnemy(enemy, targets);
    if (battle.destroyed || battle.ending || enemy.hp<=0) return;
    const nearby = livingOpponents(enemy);
    const aligned = nearby.find(unit => (unit.x === enemy.x || unit.y === enemy.y) && manhattan(unit, enemy) <= 2);
    if (aligned && battle.round >= (enemy.grabReadyRound ?? 1)) {
      enemy.facing = facingToward(enemy, aligned);
      const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][enemy.facing];
      const sweep = enemy.sweepReady && manhattan(enemy, aligned) === 1;
      enemy.grabKind = sweep ? 'sweep' : 'straight';
      if (sweep) enemy.sweepReady = false;
      const offsets = sweep ? [[dx, dy], [-dy, dx], [dy, -dx]] : [[dx, dy], [dx * 2, dy * 2]];
      enemy.grabCells = offsets.map(([ox, oy]) => ({ x: enemy.x + ox, y: enemy.y + oy }))
        .filter(({ x, y }) => mapData.terrainRows[y]?.[x] === 0);
      await executeAttackOnTarget(enemy, aligned, {
        skillId:'chakra_absorption',skillName: sweep ? '横扫吸取 · 起手' : '直抓吸取 · 起手',
        power: 5, maxHitDamage: 5, sureHit: true, chakraDrain: 1, lockFacing: true,
      });
      if (battle.destroyed || battle.ending) return;
      await notice(sweep ? '第二击将横扫橙格！后撤一步。' : '第二击将直抓蓝格！向侧面闪开。');
    } else {
      await attackAsEnemy(enemy, nearby);
    }
  }

  async function playMindTransfer(target, release) {
    await animateAtSpeed(700,getSpeed,()=>!battle.destroyed,progress=>{
      battle.mindTransfer={target,release,progress};
    });
    battle.mindTransfer=null;
  }

  async function runInoTurn(ino,sakura) {
    const state = battle.exam;
    if (state.deadline) {
      if (battle.round >= state.deadline) {
        await showBattleStory([{speaker:'小樱',text:'认……输……',expression:'惊'},{speaker:'月光疾风',text:'春野樱被控制，已举手认输。'}],'ino-defeat',stage.mapImage);
        if (!battle.destroyed) finishResult('defeat',onDefeat);
      }
      return;
    }
    if (ino.bound || state.interrupted) { delete state.interrupted; return; }
    if (state.index===0 && battle.round>=2) {
      layInoHair(battle,ino,sakura);
      await showBattleStory(stage.exam.steps[1].reveal,'ino-hair',stage.mapImage);
      return;
    }
    if (state.index===1) {
      if (state.hair.some(cell=>sameTile(cell,sakura))) {
        state.index=2;
        state.deadline=battle.round+3;
        state.hair=[];
        await playMindTransfer(sakura,false);
        if (!battle.destroyed) await showBattleStory(stage.exam.steps[2].reveal,'ino-control',stage.mapImage);
        return;
      }
      if (battle.round < state.trapRound+2) return;
      state.hair=[];
      state.index=3;
    }
    const target = livingOpponents(ino)[0] ?? sakura;
    const destination = inoDestination(battle,ino,target);
    if (!sameTile(destination,ino)) {
      await animateUnitPath(ino,destination.x,destination.y);
      ino.moved=true;
    }
    if (!battle.destroyed && !battle.ending) await attackAsEnemy(ino,livingOpponents(ino));
  }

  async function performInoCommand(hero) {
    if (!hero || hero.isClone || !['menu','skillList'].includes(battle.mode)) return;
    const command = inoCommand(battle,hero);
    if (!command?.ready) return;
    const state = battle.exam;
    battle.mode='busy';
    renderOverlay();
    hero.chakra-=2;
    delete state.deadline;
    state.index=3;
    state.interrupted=true;
    await playMindTransfer(hero,true);
    if (!battle.destroyed) await showBattleStory(stage.exam.steps[3].reveal,'ino-escape',stage.mapImage);
    if (!battle.destroyed) selectFacing(hero,true);
  }

  async function runKibaTurn(kiba,hero) {
    const state=battle.exam;
    if (!await runKibaConfusion(battle,kiba,hero,{move:animateUnitPath,attack:executeAttackOnTarget}) && !kiba.bound && !state.interrupted && !state.guard) {
      const target=livingOpponents(kiba)[0]??hero;
      const move=kibaTurn(battle,target,kiba);
      const dog=akamaruUnit(battle);
      battle.dogRunner=dog;
      battle.fangRush=!move.pursuit;
      await Promise.all([
        animateUnitPath(kiba,move.to.x,move.to.y),
        dog.hp>0 && animateUnitPath(dog,move.dogTo.x,move.dogTo.y,false),
      ]);
      state.dog={x:dog.x,y:dog.y};
      battle.dogRunner=null;
      battle.fangRush=false;
      if (battle.destroyed || battle.ending) return;
      if (move.prepare) {
        const cloning=move.prepare==='beast_clone';
        await playScene(kiba,{skillId:move.prepare,skillName:cloning?'兽人分身':'四脚之术'},
          {effect:cloning?'clone':'support',target:cloning?dog:null});
        if (battle.destroyed || battle.ending) return;
        completeKibaTechnique(battle,move.prepare);
        if (!cloning) kiba.fourLegTurns=3;
        if (cloning) await playFieldVfx(dog.x,dog.y,'smoke',350);
      }
      if (!move.pursuit) completeKibaTechnique(battle,'fang_over_fang');
      if (move.fang && !state.decoy) {
        const overlap=state.warning.cells.some(cell=>cell.overlap && sameTile(cell,target));
        const damage=Math.ceil(target.maxHp*(state.warning.power+(overlap ? .09 : 0)));
        await executeAttackOnTarget(kiba,target,{skillId:'fang_over_fang',skillName:state.warning.name,
          effect:'heavy',displayHits:SKILLS.fang_over_fang.hits,power:10,sureHit:true,minHitDamage:damage,maxHitDamage:damage},{finishTurn:false});
      } else if (move.melee && !state.decoy) {
        await executeAttackOnTarget(kiba,target,{skillId:'combo',skillName:'近身追击',power:12,accuracy:95},{finishTurn:false});
      }
    }
    if (battle.destroyed || battle.ending) return;
    const dog=akamaruUnit(battle);
    state.dog={x:dog.x,y:dog.y};
    delete state.decoy; delete state.interrupted; delete state.guard;
    armExamAttack(battle,livingOpponents(kiba)[0]??hero,kiba,battle.round+1);
  }

  async function runExamEnemy(enemy) {
    const hero = battle.units.find(u => u.side === 'player' && !u.isClone && u.hp > 0);
    if (!hero) return;
    if (stage.exam.inoDuel) return runInoTurn(enemy,hero);
    if (stage.exam.kibaDuel) {
      const hp=hero.hp;
      await runKibaTurn(enemy,hero);
      if (hero.hp<hp) battle.exam.hits++; else battle.exam.evades++;
      return;
    }
    if (battle.exam.shadowLink) return;
    const state = battle.exam, warning = state.warning;
    const covered = unit => warning.cells.some(c => sameTile(c, unit));
    const caster=warning.casterId ? battle.units.find(u=>u.id===warning.casterId) : enemy;
    const silenced=warning.inactive || (caster?.insectSeal && insectSealBlocks(SKILLS[warning.skill])) || !caster || caster.hp<=0 || caster.bound || state.interrupted;
    const guarded = state.guard || silenced || state.decoy;
    const hp = hero.hp;
    const presentation = {
      skillName: warning.name, skillId: warning.skill, displayHits: SKILLS[warning.skill]?.hits ?? 1,
      ...(stage.id===48 ? {effect:'projectile',projectileStyle:'sound'} : {}),
      ...(stage.exam.shadowDuel ? {effect:'projectile',projectileStyle:'wiredSenbon'} : {}),
    };
    if (!guarded && covered(hero)) {
      const overlap = warning.cells.find(c => c.overlap && sameTile(c, hero));
      const damage = Math.ceil(hero.maxHp * (warning.power + (overlap ? .09 : 0)));
      // The vine catches a target first; only a still-bound target can be drilled.
      if(warning.skill==='clematis' && hero.bound?.skill!=='clematis_vine'){
        presentation.skillId='clematis_vine';presentation.skillName=SKILLS.clematis_vine.name;
      }
      const technique=campaignSkills[presentation.skillId] ?? {};
      await executeAttackOnTarget(caster, hero, {
        ...presentation, power: 10, sureHit: true,
        minHitDamage: presentation.skillId===warning.skill?damage:Math.ceil(damage*.45),
        maxHitDamage: presentation.skillId===warning.skill?damage:Math.ceil(damage*.45), lockFacing: true,
        chakraDrain: technique.chakraDrain ?? 0,
        bindTurns:technique.bindTurns && !hero.bound && !cutsSpiderWeb(hero,warning.skill) ? 1 : 0,
        statDownPct:technique.statDownPct,statDownTurns:technique.statDownTurns,statDownAffectsDefense:technique.statDownAffectsDefense,
        defenseDownPct:technique.defenseDownPct,debuffTurns:technique.debuffTurns,
      }, {finishTurn: false});
      if (!battle.destroyed && !battle.ending && cutsSpiderWeb(hero,warning.skill)) {
        await playFieldVfx(hero.x,hero.y,'dispel',260);
        if (!state.cutSpiderWeb) {
          state.cutSpiderWeb=true;
          await announce('<div id="battle-announcement" class="gba-panel battle-turn">柔拳断丝！宁次切断了黏在身上的查克拉丝。</div>',800);
        }
      }
    } else if (!silenced) {
      const aim = state.decoy ?? warning.aim ?? hero;
      const origin = warning.origin ?? enemy;
      if (campaignSkills[warning.skill] || presentation.displayHits > 1) {
        await playScene(caster,presentation,{target:hero,hit:false,hits:presentation.displayHits,
          ...(stage.exam.shadowDuel && !guarded && !covered(hero) ? {missLabel:'躲开千本'} : {})});
      }
      await animateAtSpeed(stage.exam.shadowDuel ? 560 : 220, getSpeed, () => !battle.destroyed, progress => { battle.examImpact = {origin,aim,progress}; });
      battle.examImpact = null;
      if (!battle.destroyed && !stage.exam.shadowDuel && stage.id!==48) await playFieldVfx(aim.x, aim.y, 'smoke', 200);
    }
    if (battle.destroyed || battle.ending) return;
    if (!guarded) {
      for (const beast of battle.units.filter(u=>u.side==='player' && u.cloneKind==='beast' && u.hp>0 && covered(u))) {
        applyDamage(beast,Math.ceil(beast.maxHp*warning.power),caster,{});
        await playFieldVfx(beast.x,beast.y,beast.hp?'hit':'smoke',220);
      }
    }
    if (hero.hp < hp && stage.id === 48 && state.index === 4 && warning.shape === stage.exam.enragedAttack.shape) {
      state.index = 2;
      state.marks = state.marks.slice(0, 1);
      await announce('<div id="battle-announcement" class="gba-panel battle-turn">掌风吹散了后方虫群，重新引虫绕背！</div>', 1050);
    }
    if (hero.hp < hp) state.hits++;
    else state.evades++;
    const tree = stage.exam.protect;
    if (tree && !guarded && covered({x: tree[0], y: tree[1]})) state.treeHits++;
    if (state.treeHits >= 2 || state.deadline && battle.round >= state.deadline) {
      await showBattleStory([{speaker: hero.shortName, text: state.treeHits >= 2 ? '砂缚已经收紧……没能救下小樱。' : '来不及了……身体已经被控制。'}], 'exam-failure', stage.mapImage);
      if (!battle.destroyed) finishResult('defeat', onDefeat);
      return;
    }
    if(stage.exam.shadowDuel && !enemy.bound && !battle.exam.shadowLink) {
      const at=kinReposition(enemy,hero,computeMoveRange(battle,enemy),battle.round);
      if(at){await animateUnitPath(enemy,at.x,at.y);enemy.facing=facingToward(enemy,hero);}
      if(battle.destroyed || battle.ending)return;
    }
    armExamAttack(battle, hero, enemy, battle.round + 1);
    delete state.decoy;
    delete state.guard;
    delete state.interrupted;
  }

  async function performExamAction() {
    const hero = battle.activeUnit;
    if (stage.exam?.inoDuel) return performInoCommand(hero);
    const step = currentExamStep(battle);
    const beforeCaster = hero && vitals(hero);
    if (stage.id===72 && step?.skill==='wolf_fang' && hero && !hero.mergedDog
        && !companionOf(battle,hero) && !openSummonCells(battle,hero,1).length) return;
    const beforeJointForm = hero && step?.jointAction && step.skill === 'transformation' ? stageUnit(hero) : null;
    if (!hero || !step || !['menu', 'skillList'].includes(battle.mode) || !commitExamStep(battle, hero)) return;
    if(stage.id===53 && step.action==='卸下负重')applyPartOneSelf(hero,{id:'remove_weights'});
    if(stage.id===70){
      // Scripted medicine and menu medicine share one state; the step already pays its HP cost.
      const taken=Math.min(3,battle.exam.index);
      hero.pillStage=Math.max(hero.pillStage??0,taken);
      if(taken===1)applySkillBuffs(hero,SKILLS.spinach_pill);
      if(taken===2)applySkillBuffs(hero,SKILLS.curry_pill);
      if(taken===3){hero.butterfly=true;applySkillBuffs(hero,SKILLS.chili_pill);}
    }
    battle.mode = 'busy';
    renderOverlay();
    const enemy = battle.units.find(u => u.side === 'enemy' && !u.isClone);
    if (!step.linkWire && !step.wallFinish) await playFieldVfx(hero.x, hero.y, step.effect === 'support' ? 'heal' : 'smoke', 300);
    if (step.form === 'curse-seal-two' && !battle.destroyed) await playFieldVfx(enemy.x, enemy.y, 'smoke', 350);
    if (battle.destroyed) return;
    const last = !currentExamStep(battle);
    if (step.hit && breaksDisguise(hero)) restoreDisguise(battle,hero);
    const target = step.hitActor ? battle.units.find(u=>u.side==='enemy' && u.actorId===step.hitActor && u.hp>0) : enemy;
    if (stage.id===72 && step.skill==='dynamic_mark' && target) {
      ensureAkamaru(battle,hero);
      resolveBeastInsectHit(battle,hero,target,{skillId:'dynamic_mark'});
    }
    if (stage.id===72 && step.skill==='wolf_fang' && !hero.mergedDog) {
      const caster=stageUnit(hero),dog=ensureAkamaru(battle,hero);
      applyBeastForm(battle,hero,'two_headed_wolf');
      await playScene(hero,SKILLS.two_headed_wolf,{caster,beforeCaster,disguiseAppearance:stageUnit(hero),support:dog,effect:'disguise',jutsu:true});
      if (battle.destroyed) return;
    }
    const beforeTarget = target && vitals(target);
    const knockout = last && (step.knockout || stage.exam.ko || stage.id===62);
    const damage = !target || !step.hit || stage.exam.training ? 0 : knockout ? target.hp :
      Math.min(Math.max(0,target.hp-(stage.exam.ko?0:1)), Math.ceil(target.maxHp*.17));
    if (target && !step.wallFinish) target.hp -= damage;
    if (step.form === 'human') {
      enemy.hp = Math.min(enemy.hp, Math.ceil(enemy.maxHp * .18));
      hero.hp = Math.min(hero.hp, Math.ceil(hero.maxHp * .32));
    }
    if (step.linkWire) {
      await animateAtSpeed(800,getSpeed,()=>!battle.destroyed,t=>{battle.shadowReach=t;});
      delete battle.shadowReach;
    } else if (step.wallFinish) {
      hero.facing=0; enemy.facing=2;
      await animateAtSpeed(750,getSpeed,()=>!battle.destroyed,t=>{battle.shadowBow=t;});
      delete battle.shadowBow;
      enemy.hp -= damage;
      await playFieldEffects([{x:enemy.x,y:enemy.y,damage}],'hit',360);
    } else if (step.clash) {
      await playValleyClash(hero, enemy);
    } else if (step.disguiseAsOpponent || beforeJointForm) {
      const appearance = step.disguiseAsOpponent ? stageUnit({...hero, visualActorId: enemy.visualActorId}) : stageUnit(hero);
      await playTransformation(hero, {skillId:step.skill, skillName:step.action, chakraCost:step.cost, jointAction:step.jointAction},
        beforeCaster, appearance, beforeJointForm ? {...beforeJointForm, ...vitals(hero)} : stageUnit(hero));
    } else if ((step.skill || step.hit || last) && (!step.hitActor || target)) {
      const skill=SKILLS[step.skill] ?? Object.values(CHAIN_COMBOS).find(s=>s.id===step.skill);
      await playScene(hero, {skillId: step.skill, skillName: step.action, effect: step.skill === 'sasuke_chidori' ? 'lightning' : step.effect},
        {target, beforeCaster, beforeTarget, hit:!step.intercepted, hits:step.hit ? skill?.displayHits ?? skill?.hits ?? 1 : 1,
          damage:target ? beforeTarget.hp-target.hp : 0});
    }
    if (battle.destroyed) return;
    if (stage.exam.ko && !enemy.hp && !last) {
      creditDefeat(hero,enemy);
      finishVictory();
      return;
    }
    if (step.disguiseAsOpponent && !battle.destroyed) {
      const skill = getEffectiveSkillStats(step.skill, hero.skillRanks[step.skill]);
      disguiseAs(battle,hero,enemy,skill.duration);
      battle.exam.appliedStoryDisguise = true;
      await playFieldVfx(hero.x,hero.y,'smoke',300);
    }
    if (hero.mergedDog && hero.chakra<=0) splitWolf(battle,hero);
    if (step.cutins) await playEncounterCutins(step,battle,hero,playScene);
    if (battle.destroyed) return;
    ensureStorySummons(battle);
    if (step.skill && campaignSkills[step.skill]?.beast && !battle.destroyed) {
      const beast=campaignSkills[step.skill].beast;
      const present=battle.units.some(u=>u.ownerId===hero.id && u.cloneKind==='beast' && u.hp>0);
      if (!present) placeStoryCompanion(hero,beast);
    }
    if (battle.destroyed) return;
    if (step.reveal) await showBattleStory(step.reveal, 'exam-' + battle.exam.index, stage.mapImage);
    if (battle.destroyed) return;
    if (!currentExamStep(battle)) { finishVictory(); return; }
    let active = hero;
    if (step.relay) {
      [active] = createBattleUnits({...stage, playerUnits: [step.relay], enemies: [], guests: []}, gameState);
      battle.units = battle.units.filter(u => !(u.isClone && u.ownerId === hero.id));
      battle.units[battle.units.indexOf(hero)] = faceDeploymentOpponent(active,battle.units);
      preloadActor(ACTORS[active.actorId]);
      battle.selectedInspectUnit = active;
      battle.cursor = {x: active.x, y: active.y};
      focusCameraOn(active.x, active.y);
    }
    applyEncounterSkills(battle);
    selectFacing(active, true);
  }

  async function enemyAct(enemy, targets) {
    if (enemy.defensiveOnly) {
      if (!enemy.fixed) await moveEnemy(enemy, targets);
      if (battle.destroyed || battle.ending) return;
      const nearby = livingOpponents(enemy).find(unit => manhattan(enemy, unit) === 1);
      if (nearby) enemy.facing = facingToward(enemy, nearby);
      if (canPrepareDefense(enemy, 'substitute')) prepareDefense(enemy, 'substitute');
      else if (canPrepareDefense(enemy, 'smoke')) prepareDefense(enemy, 'smoke');
      return;
    }
    if(stage.free && !enemy.isClone && !enemy.bound){
      const awakened=awakeningStatus(battle,enemy);
      const prep=awakened?.ready ? awakened.config.skill :
        ({6:['spinach_pill','curry_pill','chili_pill'][enemy.pillStage??0],12:enemy.unweighted?null:'remove_weights',
          14:!enemy.battleForm && enemy.hp<enemy.maxHp*.6?'sand_manifest':null}[enemy.actorId] ??
           (enemy.skills.includes('sound_seal_two') && !enemy.battleForm && enemy.hp<enemy.maxHp*.65?'sound_seal_two':null));
      const skill=prep && learnedEnemySkill(enemy,prep);
      if(skill){await castSelfSkill(enemy,skill);return;}
    }
    if (stage.tactical?.roles[enemy.id]) {
      const awakening=awakeningStatus(battle,enemy);
      if (awakening?.ready) {
        await castSelfSkill(enemy,getEffectiveSkillStats(awakening.config.skill,0));
        return;
      }
      await runTacticalEnemy(battle,enemy,targets,{
        encounterTechnique:(unit,io)=>runInvasionTechnique(battle,unit,io),
        checkOutcome:checkBattleEnd,
        move:moveOpponent, attack:(u,t,a)=>executeAttackOnTarget(u,t,a,{finishTurn:false}),
        heal:castEnemyHeal, self:castSelfSkill, vfx:playFieldVfx, scene:playScene, canUse:canUseSkill,
        skill:(u,id)=>getEffectiveSkillStats(id,u.skillRanks?.[id]),
        defend:(u,kind)=>{if(canPrepareDefense(u,kind)) prepareDefense(u,kind);},
        recharge:async(u,requested)=>{
          const gain=Math.min(requested,u.maxChakra-u.chakra,Math.floor((u.hp-1)/15));
          if (gain>0) {
            u.chakra+=gain; u.hp-=15*gain;
            await playFieldVfx(u.x,u.y,'seal',300);
            await showTacticalPhases();
            checkBattleEnd();
          }
        },
      });
      return;
    }
    if (enemy.aiType==='examSummon') return; // Snake attacks resolve once, through the boss's telegraph.
    if (enemy.aiType === 'examOpponent') return runExamEnemy(enemy);
    if (enemy.actorId===8 && !enemy.isClone) {
      const dog=companionOf(battle,enemy);
      const mark=learnedEnemySkill(enemy,'dynamic_mark');
      const quarry=dog && mark && targetInSkillRange(enemy,mark,targets.filter(u=>!u.scentMark));
      if (quarry && dog.visualActorId===8 && enemy.fourLegTurns && enemy.chakra>=7) {
        await executeAttackOnTarget(enemy,quarry,mark);return;
      }
      const prep=!dog || dog.visualActorId!==8 ? 'beast_clone' : !enemy.fourLegTurns ? 'four_legs' : null;
      const fuse=enemy.skills.includes('two_headed_wolf') && dog?.visualActorId===8 && enemy.fourLegTurns && enemy.chakra>=6;
      const id = fuse ? 'two_headed_wolf' : prep;
      const skill=id && learnedEnemySkill(enemy,id);
      if (skill && !enemy.mergedDog) { await castSelfSkill(enemy,skill); return; }
    }
    const pactId=enemy.skills.find(id=>SKILLS[id]?.beast);
    const pact=pactId && learnedEnemySkill(enemy,pactId);
    if (pact && targets.length) {
      const cells=computeAttackCells(battle,enemy,pact.range).filter(cell=>isOpenGround(enemy,cell));
      cells.sort((a,b)=>manhattan(a,targets[0])-manhattan(b,targets[0]));
      if (cells.length) { await summonBeast(enemy,pact,cells[0]); return; }
    }
    if (enemy.aiType === 'yoroi') return yoroiAct(enemy, targets);
    if (enemy.aiType === 'water_prison_caster') return guardWaterPrison(enemy, targets);
    const flee = enemy.aiType === 'flee';
    if (!flee) {
      if (await dispelEnemyClone(enemy, targets) || await healEnemy(enemy)) return;
      if (enemy.aiType === 'zabuza_rematch') {
        if (manhattan(enemy, targets[0]) > 1 && await summonEnemyClone(enemy, targets[0], 'water_clone')) return;
        if (await attackWithEnemySkill(enemy, targets)) return;
      }
      if (enemy.actorId===9 && !enemy.isClone) {
        const trace=learnedEnemySkill(enemy,'female_insect_trace');
        const victim=trace && targetInSkillRange(enemy,trace,targets.filter(t=>!t.insectTrace));
        if (victim) { await executeAttackOnTarget(enemy,victim,trace); return; }
      }
      if (await attackWithEnemySkill(enemy, targets, true)) return;
      // Use an existing clear shot instead of spending the cast on a blink
      // or stepping right up to an opponent and losing line of sight.
      if (techniquePlay && !enemy.isClone && manhattan(enemy,targets[0])>1 &&
        await attackWithEnemySkill(enemy,targets)) return;
    }
    if (!enemy.fixed) await moveEnemy(enemy, targets);
    if (battle.destroyed || battle.ending || enemy.hp<=0) return;
    if (harvestAt(enemy)) {
      renderOverlay();
      checkBattleEnd();
      return;
    }
    if (flee || enemy.cloneKind === 'illusion') return;

    const nearby = livingOpponents(enemy);
    if (!enemy.isClone && !enemy.gateTurns && enemy.skills.includes('front_lotus')) {
      const lotus = SKILLS.front_lotus;
      const gate = learnedEnemySkill(enemy, 'eight_gates');
      if (gate && enemy.hp > gate.hpCost + lotus.hpCost && targetInSkillRange(enemy, lotus, nearby)) {
        await castSelfSkill(enemy, gate);
        return;
      }
    }
    if (await dispelEnemyClone(enemy, nearby) || await attackWithEnemySkill(enemy, nearby)) return;
    if (nearby.length && manhattan(enemy, nearby[0]) > 1) {
      for (const id of ['exploding_clone','mist_clone', 'sand_clone', 'water_clone', 'shadow_clone','insect_double']) {
        if (await summonEnemyClone(enemy, nearby[0], id)) return;
      }
      for (const id of enemy.skills) {
        const skill = learnedEnemySkill(enemy, id);
        if (skill?.category !== 'self_buff' || (skill.attackUpPct && enemy.attackBuff) || (skill.defenseUpPct && enemy.defenseBuff)) continue;
        await castSelfSkill(enemy, skill);
        return;
      }
    }
    if (enemy.mergedDog) {
      const bite=getEffectiveSkillStats('wolf_bite',0),victim=targetInSkillRange(enemy,bite,nearby);
      if (victim) await executeAttackOnTarget(enemy,victim,{...bite,skillId:bite.id,skillName:bite.name});
    } else await attackAsEnemy(enemy, nearby);
  }

  const runEnemyTurn = async () => {
    if (battle.phase !== 'player' || battle.destroyed || battle.ending) return;
    await beginPhase('enemy');
    if (battle.destroyed || battle.ending || battle.tactical?.resolving) return;
    await retreatGuests();
    if (battle.destroyed) return;

    for (const enemy of battle.units.filter(unit => unit.side === 'enemy' && unit.hp > 0)) {
      if (enemy.aiType==='examAkamaru') continue; // Kiba and Akamaru already acted together.
      const targets = livingOpponents(enemy);
      const confusedKiba=enemy.actorId===8 && enemy.aiType==='examOpponent' && isThreeKibaMelee(battle);
      if (enemy.hp>0 && (targets.length || stage.tactical?.roles[enemy.id] || confusedKiba || enemy.grabCells?.length) && (!enemy.bound || stage.exam) && !(battle.puppetsDisabled && enemy.actorId === 35)) {
        const availableChakra = enemy.chakra;
        await enemyAct(enemy, targets);
        if (battle.destroyed || battle.ending || battle.tactical?.resolving) return;
        if (!stage.tactical && !battle.exam?.shadowLink && enemy.chakra === availableChakra && canPrepareDefense(enemy, 'substitute')) prepareDefense(enemy, 'substitute');
      }
      enemy.ended = true;
    }

    const scored=settlePosts(battle);
    if (scored) {
      await announce('<div id="battle-announcement" class="gba-panel battle-turn">本轮夺阵　我 +'+scored.player+'　敌 +'+scored.enemy+'</div>',980);
      if (battle.destroyed || checkBattleEnd()) return;
    }
    await advanceRound();
  };

  async function advanceRound() {
    if (battle.destroyed) return;
    battle.round += 1;
    expireEarthWalls(battle);
    for (const unit of battle.units) for (const status of ['darknessUntil','waterWallUntil','guardUntil']) {
      if (unit[status]<battle.round) delete unit[status];
    }
    await advanceFieldEffects();
    if (battle.destroyed || checkBattleEnd()) return;
    for (const u of battle.units) {
      if (u.disguiseTurns > 0 && --u.disguiseTurns === 0) {
        restoreDisguise(battle,u);
      }
      if (u.defenseDown && --u.defenseDown.turns === 0) delete u.defenseDown;
    }
    await startManualPhase('player');
  }

  async function startManualPhase(side) {
    if(stage.id===54 && side==='player' && battle.tactical.lesson==='pact' && battle.tactical.contract && battle.tactical.practiceHit){
      battle.mode='busy';
      await showBattleStory(stage.tactical.relayStory,'training-relay',stage.mapImage);
      if(battle.destroyed)return;
      const {hero,boss}=deployTrainingPair(battle,st=>createBattleUnits(st,gameState));
      mapData=battle.map;
      preloadActor(ACTORS[hero.actorId]);preloadActor(ACTORS[boss.actorId]);
      focusCameraOn(hero.x,hero.y);
    }
    if (hotseatPvp) {
      const lead = battle.units.find(unit => unit.side === side && unit.hp > 0);
      if (lead) {
        battle.cursor = { x: lead.x, y: lead.y };
        battle.selectedInspectUnit = lead;
        focusCameraOn(lead.x, lead.y);
      }
    }
    await beginPhase(side);
    if (battle.destroyed || battle.ending || battle.tactical?.resolving) return;
    battle.mode = 'browse';
    renderOverlay();
  }

  function endTurn() {
    if (!manualTurn() || battle.mode !== 'browse' || battle.destroyed || battle.ending) return;
    if (!hotseatPvp) return runEnemyTurn();
    if (battle.phase === 'player') return startManualPhase('enemy');
    battle.mode = 'busy';
    renderOverlay();
    return advanceRound();
  }

  // ===== 地图拖拽、滚轮浏览 & 点击交互 =====
  let dragState = null;
  let suppressNextClick = false;
  canvas.style.cursor = 'grab';

  canvas.onpointerdown = ev => {
    if (!modal.hidden || ev.button !== 0 || !ev.isPrimary || dragState) return;
    suppressNextClick = false;
    cameraGoal = null;
    dragState = {
      id: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      camX: battle.cameraX,
      camY: battle.cameraY,
      moved: false,
    };
    canvas.setPointerCapture(ev.pointerId);
  };

  canvas.onpointermove = ev => {
    if (!dragState) {
      if (modal.hidden && manualTurn() && battle.mode === 'facing' && battle.activeUnit) {
        const position = pointerWorld(ev);
        const marker = facingMarkers().find(point => Math.hypot(position.x - point.x, position.y - point.y) <= 10);
        if (marker && marker.facing !== battle.facingChoice) {
          battle.facingChoice = marker.facing;
          uiLayer.querySelectorAll('[data-face]').forEach(button => {
            button.setAttribute('aria-pressed', String(Number(button.dataset.face) === battle.facingChoice));
          });
        }
        return;
      }
      if (modal.hidden && manualTurn() && battle.mode !== 'busy' && battle.mode !== 'facing') {
        const cell = pointerCell(ev);
        if (cell) {
          battle.cursor = cell;
          refreshTerrainHud();
        }
      }
      return;
    }
    if (ev.pointerId !== dragState.id) return;
    const dx = ev.clientX - dragState.startX;
    const dy = ev.clientY - dragState.startY;
    if (Math.hypot(dx, dy) > 5) {
      dragState.moved = true;
      canvas.style.cursor = 'grabbing';
      const rect = canvas.getBoundingClientRect();
      const mapUnitsPerPxX = (canvas.width / rect.width) / scale;
      const mapUnitsPerPxY = (canvas.height / rect.height) / scale;
      battle.cameraX = dragState.camX - dx * mapUnitsPerPxX;
      battle.cameraY = dragState.camY - dy * mapUnitsPerPxY;
      clampCamera();
    }
  };

  const endDrag = ev => {
    if (!dragState || ev.pointerId !== dragState.id) return;
    const touch = ev.pointerType === 'touch';
    const tapped = ev.type === 'pointerup' && touch && !dragState.moved;
    suppressNextClick = ev.type === 'pointerup' && (dragState.moved || touch);
    dragState = null;
    canvas.style.cursor = 'grab';
    // Some touch browsers omit the click immediately after a map drag.
    if (tapped) activateCanvasAt(ev);
  };
  canvas.onpointerup = endDrag;
  canvas.onpointercancel = endDrag;
  // A touch tap acts on pointerup. Its synthesized click can otherwise hit a
  // different element, such as a command that just opened under the finger.
  const finishCanvasTouch = event => event.preventDefault();
  canvas.addEventListener('touchend', finishCanvasTouch, { passive: false });

  canvas.onwheel = ev => {
    if (!modal.hidden) return;
    ev.preventDefault();
    cameraGoal = null;
    battle.cameraY += ev.deltaY * 0.35;
    battle.cameraX += ev.deltaX * 0.35;
    clampCamera();
  };

  canvas.onclick = ev => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    activateCanvasAt(ev);
  };

  function activateCanvasAt(ev) {
    if (!modal.hidden || !canActLocally() || (!manualTurn() && battle.mode !== 'substitutePlace') || battle.mode === 'busy') return;
    if (battle.mode === 'facing') {
      const position = pointerWorld(ev);
      const marker = facingMarkers().find(point => Math.hypot(position.x - point.x, position.y - point.y) <= 9);
      if (marker) confirmFacing(marker.facing);
      return;
    }
    const cell = pointerCell(ev);
    if(cell && battle.mode==='browse' && rescueFigures.length && !battle.units.some(u=>u.hp>0 && u.x===cell.x && u.y===cell.y)){
      const figure=rescueSpriteAt(rescueFigures,pointerWorld(ev));
      if(figure){chooseCell(figure.x,figure.y);return;}
    }
    if (cell) chooseCell(cell.x, cell.y);
  }

  function facingMarkers() {
    const unit = battle.activeUnit;
    const x = unit.x * TILE_W + TILE_W / 2;
    const y = unit.y * TILE_H - 13;
    return [[0, -24], [23, 0], [0, 23], [-23, 0]].map(([dx, dy], facing) => ({
      x: x + dx, y: y + dy, dx: Math.sign(dx), dy: Math.sign(dy), facing,
    }));
  }

  function pointerWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * viewW / rect.width + battle.cameraX,
      y: (event.clientY - rect.top) * viewH / rect.height + battle.cameraY,
    };
  }

  function pointerCell(event) {
    const position = pointerWorld(event);
    const x = Math.floor(position.x / TILE_W);
    const y = Math.floor(position.y / TILE_H);
    return x >= 0 && x < mapData.width && y >= 0 && y < mapData.height ? { x, y } : null;
  }

  function ownedClones(unit) {
    return battle.units.filter(copy => copy.isClone && copy.cloneKind!=='beast' && copy.hp > 0 && copy.ownerId === unit.id);
  }

  async function summonBeast(owner, skill, cell) {
    const beforeCaster=payForCast(owner,skill);
    await playScene(owner,{...skill,skillId:skill.id,skillName:skill.name},{beforeCaster,jutsu:true});
    if (battle.destroyed) return;
    await playFieldVfx(cell.x,cell.y,'smoke',350);
    if (battle.destroyed) return;
    placeBeast(battle,owner,skill.beast,cell);
    if(stage.id===54 && owner.id==='p_1' && skill.beast===80) battle.tactical.contract=true;
    for(let i=1;i<(skill.summonCount ?? 1);i++) {
      const next=openSummonCells(battle,owner,skill.range).sort((a,b)=>manhattan(a,cell)-manhattan(b,cell))[0];
      if(!next) break;
      placeBeast(battle,owner,skill.beast,next);
    }
  }

  function placeStoryCompanion(owner,actorId) {
    const cells=openSummonCells(battle,owner,2);
    const goals=examPositions(battle);
    const dest=cells.find(p=>!goals.some(g=>sameTile(g,p))) ?? cells[0];
    if (dest) placeBeast(battle,owner,actorId,dest);
  }


  function spawnClone(owner, cell, cloneKind, skillId) {
    const copy = {
      ...owner, ...cell, id: `clone_${++battle.cloneSerial}`, ownerId: owner.id,
      skills:owner.skills.filter(id=>!SKILLS[id]?.awakening),stats:{...owner.stats},awakeningReady:false,inheritedDisguise:owner.disguiseTurns>0,
      hp: 1, maxHp: 1, isClone: true, cloneKind, insectLure:skillId==='insect_double',explosiveClone:skillId==='exploding_clone', fixed: false, isTarget: false, isBoss: false,
      preparedDefense: null, moveOrigin: null, poison: null, defenseDown: null, bound: null, boundTurnStarted: false,
      attackBuff: null, defenseBuff: null, statDown: null, moved: true, ended: true, gear: [],
    };
    if (owner.side === 'enemy' || hotseatPvp) {
      if (!hotseatPvp) copy.aiType = 'chase';
      copy.maskedMaxHp = owner.maxHp;
      copy.skills = ['combo', ...owner.skills.filter(id => SKILLS[id]?.category === 'passive_terrain')];
    }
    battle.units.push(copy);
  }

  async function teleportUnit(unit, skill, destination) {
    const beforeCaster = payForCast(unit, skill, destination);
    await playScene(unit, skill, { beforeCaster, effect: 'teleport', jutsu: false });
    if (battle.destroyed) return;
    Object.assign(unit, destination, { moved: true });
    springHairSnare(battle,unit);
    if(skill.tunnel)battle.tactical.tunnelRound=battle.round;
    focusCameraOn(unit.x, unit.y);
    await playFieldVfx(unit.x, unit.y, 'smoke', 320, [], false);
  }

  async function dispelUnit(unit, target, skill) {
    const beforeCaster = payForCast(unit, skill, target);
    await playScene(unit, skill, {
      beforeCaster, effect: 'support', jutsu: true, target: target === unit ? null : target, recoveryTarget: 'target',
    });
    if (battle.destroyed) return;
    cleanseAilments(target);
    if (unit.side !== target.side && target.isClone && target.cloneKind!=='beast') target.hp = 0;
    await playFieldVfx(target.x, target.y, 'dispel', 420);
  }

  async function castSelfSkill(unit, skill) {
    if (['four_legs','beast_clone','two_headed_wolf','release_wolf'].includes(skill.id)) {
      if (beastSkillLimit(battle,unit,skill)) return;
      const dog=skill.id==='beast_clone' || skill.id==='two_headed_wolf' ? ensureAkamaru(battle,unit) : null;
      const changing=skill.id==='beast_clone' ? dog : unit;
      if (!changing) return;
      const caster=stageUnit(changing),beforeCaster=payForCast(unit,skill);
      if (!applyBeastForm(battle,unit,skill.id)) return;
      await playScene(changing,skill,{caster,beforeCaster,disguiseAppearance:stageUnit(changing),effect:'disguise',jutsu:true,
        support:skill.id==='two_headed_wolf' ? dog : null,title:skill.name,shouts:{castShout:skill.name+'！'}});
      if (!battle.destroyed) await playFieldVfx(changing.x,changing.y,'smoke',320);
      const event=stage.tactical?.events?.[skill.id];
      if(event && !battle.destroyed && !battle.roundEventsShown.has(skill.id)){
        battle.roundEventsShown.add(skill.id);
        await showBattleStory(event,skill.id,stage.mapImage);
      }
      return;
    }
    if (skill.awakening) {
      const caster=stageUnit(unit), beforeCaster=vitals(unit);
      if (!awakenUnit(battle,unit)) return;
      await playScene(unit,skill,{caster,beforeCaster,disguiseAppearance:stageUnit(unit),effect:'awaken',
        title:skill.name,jutsu:true,gains:['攻击 +'+awakeningStatus(battle,unit).config.attackBonus,'查克拉 +'+(unit.chakra-beforeCaster.chakra)],recoveryTarget:'caster'});
      if (!battle.destroyed) await playFieldVfx(unit.x,unit.y,unit.side==='player'?'crisis':'smoke',400);
      if (!battle.destroyed && stage.tactical) await showTacticalPhases();
      return;
    }
    const beforeCaster = payForCast(unit, skill);
    const gains = [];
    const changing=['sound_seal_two','sand_manifest','chili_pill'].includes(skill.id);
    const beforeModel=changing?stageUnit(unit):null;
    if(skill.id==='shadow_coat')unit.coatUntil=battle.round+2;
    if (skill.id==='water_wall') unit.waterWallUntil=battle.round+1;
    if (skill.id==='enma_guard') unit.guardUntil=battle.round+1;
    const outcome=applyPartOneSelf(unit,skill);
    if(skill.id==='byakugan' && unit.id==='p_11')revealEarthWall(battle);
    if(outcome)gains.push(outcome);
    if (skill.gateDuration) {
      const gateStage = (unit.gateStage ?? 0) + 1;
      unit.gateStage = gateStage;
      unit.gateTurns = skill.gateDuration;
      for (const copy of bodyCopies(battle,unit)) Object.assign(copy,{gateStage,gateTurns:unit.gateTurns});
      skill = { ...skill, gateStage, skillName: LEE_GATE_NAMES[gateStage - 1] };
      gains.push('攻击、敏捷 +' + gateStage * 15 + '%');
    }
    if (skill.id === 'lee_promise') unit.leePromiseUsed = true;
    if (skill.cleanseSelf) cleanseAilments(unit);
    if(stage.id===54 && unit.id==='p_2' && skill.id==='sharingan')battle.tactical.eyeUntil=battle.round+3;
    applySkillBuffs(unit, skill);
    if (['hidden_mist','shukaku_shield'].includes(skill.id) && unit.defenseBuff) unit.defenseBuff.source=skill.id;
    if (stage.tactical?.effects?.[skill.id]?.cutWeb) cutTacticalWeb(battle,unit);
    if (skill.attackUpPct) gains.push(`攻击 +${Math.round(skill.attackUpPct * 100)}%`);
    if (skill.defenseUpPct) gains.push(`防御 +${Math.round(skill.defenseUpPct * 100)}%`);
    if (skill.selfHeal) {
      unit.hp = Math.min(unit.maxHp, unit.hp + healingAmount(skill, unit.maxHp));
      gains.push(`+${unit.hp - beforeCaster.hp} HP`);
    }
    await playScene(unit, skill, { beforeCaster, gains, recoveryTarget: 'caster',
      ...(changing?{caster:beforeModel,disguiseAppearance:stageUnit(unit),effect:'awaken',jutsu:true}:{}) });
    if (!battle.destroyed) await playFieldVfx(unit.x, unit.y, skill.selfHeal ? 'heal' : 'seal', 320, [],
      !skill.selfHeal && !['water_wall','enma_guard'].includes(skill.id));
    const event=stage.tactical?.events?.[skill.id];
    if(Array.isArray(event) && !battle.destroyed && !battle.roundEventsShown.has(skill.id)){
      battle.roundEventsShown.add(skill.id);
      await showBattleStory(event,skill.id,stage.mapImage);
    }
  }

  function summonLimit(unit, skill) {
    if (!isSummonSkill(skill.category)) return '';
    if (skill.beast && stage.tactical?.batchA && stage.playerUnits?.some(u=>u.actorId===skill.beast)) return '本场已部署通灵兽';
    if (skill.beast) return battle.units.some(u=>u.ownerId===unit.id && u.cloneKind==='beast' && u.hp>0) ? '通灵兽已在场' : '';
    const copies = ownedClones(unit);
    if (copies.length) return copies.some(copy => copy.cloneKind === 'shadow') ? '已有影分身' : '已有分身';
    return '';
  }

  function returnToCloneTarget() {
    battle.cloneDestination = null;
    battle.mode = 'target';
    renderOverlay();
  }

  async function summonClones(swap) {
    const unit = battle.activeUnit;
    const act = battle.pendingAction;
    const center = battle.cloneDestination;
    if (!center || !isOpenGround(unit, center) || !canUseSkill(unit, act)) return returnToCloneTarget();
    sendAction('cloneSwap', { unitId: unit.id, ...act.source, ...center, swap });
    const origin = { x: unit.x, y: unit.y };
    const copy = swap ? origin : center;

    const beforeCaster = payForCast(unit, act, center);
    battle.cloneDestination = null;
    battle.mode = 'busy';
    battle.highlightCells = [];
    renderOverlay();
    await playScene(unit, act, { beforeCaster, effect: 'clone', jutsu: true });
    if (battle.destroyed) return;
    await playFieldVfx(center.x, center.y, 'smoke', 480, swap ? [copy] : []);
    if (battle.destroyed) return;
    if (swap) {
      Object.assign(unit, center, { moved: true });
      focusCameraOn(center.x, center.y);
    }
    spawnClone(unit, copy, act.skillId === 'clone' || act.illusion ? 'illusion' : 'shadow',act.skillId);
    const opened = swap && await openChestAt(unit);
    if (battle.destroyed || battle.ending || (opened && checkBattleEnd())) return;
    selectFacing(unit, true);
  }

  function chooseCell(gx, gy) {
    if (!modal.hidden || ['facing', 'cloneSwap'].includes(battle.mode)) return;
    if (gx < 0 || gx >= mapData.width || gy < 0 || gy >= mapData.height) return;

    battle.cursor = { x: gx, y: gy };
    refreshTerrainHud();
    if (battle.mode==='watch') {
      const u=battle.activeUnit;
      if (u.x!==gx || u.y!==gy) watchFace=facingToward(u,battle.cursor);
      renderOverlay();
      return;
    }

    if (battle.mode === 'substitutePlace') {
      const destination = battle.highlightCells.find(cell => cell.x === gx && cell.y === gy);
      if (destination && battle.substitutePending) {
        sendAction('substituteLanding', { unitId: battle.substitutePending.unitId, x: gx, y: gy });
        audio.playSfx('confirm');
        const { resolve } = battle.substitutePending;
        battle.substitutePending = null;
        battle.mode = 'busy';
        resolve(destination);
      }
      return;
    }

    // 2. 移动模式（平滑逐格移动动画）
    if (battle.mode === 'move' && battle.activeUnit) {
      const ok = battle.highlightCells.some(c => c.x === gx && c.y === gy);
      if (ok) {
        const mover = battle.activeUnit;
        if (mover.x === gx && mover.y === gy) return;
        if (danger && (preview?.step.x!==gx || preview?.step.y!==gy)) {
          preview=planStep(battle,mover,battle.cursor,techniqueIO);
          audio.playSfx('cursor');
          renderOverlay();
          return;
        }
        sendAction('move', { unitId: mover.id, x: gx, y: gy });
        mover.moveOrigin = { x: mover.x, y: mover.y, facing: mover.facing };
        const from = mover.moveOrigin;
        battle.mode = 'busy';
        battle.highlightCells = [];
        renderOverlay();
        animateUnitPath(mover, gx, gy).then(async () => {
          if (battle.destroyed) return;
          mover.moved = true;
          if (mover.heldByYoroi) {
            delete mover.heldByYoroi;
            selectFacing(mover, true);
            return;
          }
          const gained = movementRecovery(battle,mover,from);
          if (gained) showRecovery(mover,gained);
          const opened = await openChestAt(mover);
          if (battle.destroyed || battle.ending || (opened && checkBattleEnd())) return;
          battle.mode = 'menu';
          renderOverlay();
        });
      }
      return;
    }

    // 3. 选敌/选目标模式
    if (battle.mode === 'target' && battle.activeUnit && battle.pendingAction) {
      const inRange = battle.highlightCells.some(c => c.x === gx && c.y === gy);
      if (!inRange) return;

      const act = battle.pendingAction;
      const commit = () => sendAction(act.source?.skillId ? 'skill' : 'tool', {
        unitId: battle.activeUnit.id, ...act.source, x: gx, y: gy,
      });
      if (act.wallPlacement) {
        if (!buildEarthWall(battle,{x:gx,y:gy},battle.activeUnit)) return;
        commit();
        const unit=battle.activeUnit,beforeCaster=payForCast(unit,act,{x:gx,y:gy});
        battle.mode='busy';renderOverlay();
        playScene(unit,act,{beforeCaster,effect:'support'}).then(()=>{if (!battle.destroyed) selectFacing(unit,true);});
        return;
      }
      if (act.kind === 'trap' || act.kind === 'barrier') {
        const unit = battle.activeUnit;
        if (!isOpenGround(unit, { x: gx, y: gy })) return;
        commit();
        if (act.kind === 'trap' && breaksDisguise(unit)) restoreDisguise(battle,unit);
        const beforeCaster=payForCast(unit, act, { x: gx, y: gy });
        const life = act.kind === 'trap' ? act.delay : (act.turns ?? 2);
        battle.fieldEffects.push({
          ...act, x: gx, y: gy, owner: unit, side: unit.side, placedAt: performance.now(),
          expires: battle.round + Math.max(1, Math.floor(life)),
        });
        audio.playSfx(act.kind === 'barrier' ? 'barrier' : 'confirm');
        if(act.fieldSnare){battle.mode='busy';renderOverlay();playScene(unit,act,{beforeCaster}).then(()=>{if(!battle.destroyed)selectFacing(unit,true);});return;}
        selectFacing(unit, true);
        return;
      }
      if (act.kind === 'teleport') {
        if (battle.units.some(u => u.hp > 0 && occupies(u,gx,gy))) return;
        commit();
        const u = battle.activeUnit;
        battle.mode = 'busy';
        battle.highlightCells = [];
        renderOverlay();
        (async () => {
          await teleportUnit(u, act, { x: gx, y: gy });
          if (battle.destroyed) return;
          const opened = await openChestAt(u);
          if (battle.destroyed || battle.ending || (opened && checkBattleEnd())) return;
          selectFacing(u, true);
        })();
        return;
      }

      if (act.kind === 'summon_beast') {
        const owner=battle.activeUnit, cell={x:gx,y:gy};
        if (!isOpenGround(owner,cell) || !canUseSkill(owner,act)) return;
        commit();
        battle.mode='busy';
        renderOverlay();
        summonBeast(owner,act,cell).then(()=>{if(!battle.destroyed) selectFacing(owner,true);});
        return;
      }
      if (act.kind === 'summon_clone') {
        const unit = battle.activeUnit;
        const center = { x: gx, y: gy };
        if (!isOpenGround(unit, center) || !canUseSkill(unit, act)) return;
        battle.cloneDestination = center;
        battle.mode = 'cloneSwap';
        audio.playSfx('confirm');
        renderOverlay();
        return;
      }

      const targetUnit = battle.units.find(u => u.hp > 0 && occupies(u,gx,gy));
      if (!targetUnit) {
        const tree=battle.tactical?.obstacles?.find(o=>o.kind==='tree' && o.x===gx && o.y===gy);
        if (!act.treeDamage || !tree) return;
        if (act.pierceLine) {
          const unit=battle.activeUnit, dx=Math.sign(gx-unit.x),dy=Math.sign(gy-unit.y);
          for (let d=1;d<manhattan(unit,{x:gx,y:gy});d++) {
            const victim=battle.units.find(u=>u.hp>0 && opposing(unit,u) && sameTile(u,{x:unit.x+dx*d,y:unit.y+dy*d}));
            if (victim) {commit();void executeAttackOnTarget(unit,victim,act);return;}
          }
        }
        const damage=Math.min(tree.hp,act.treeDamage);
        if (!damageRoofTree(battle,tree,act.treeDamage)) return;
        commit();
        const unit=battle.activeUnit,beforeCaster=payForCast(unit,act,{x:gx,y:gy});
        battle.mode='busy';renderOverlay();
        (async()=>{
          await playScene(unit,act,{beforeCaster,title:act.name+' · 破木',obstacle:{kind:'tree',hp:Math.max(0,tree.hp)},damage});
          if (!battle.destroyed) await showInvasionEvents();
          if (!battle.destroyed) selectFacing(unit,true);
        })();
        return;
      }

      if (act.kind === 'heal') {
        if (targetUnit.side !== battle.activeUnit.side) return;
        commit();
        const u = battle.activeUnit;
        const beforeCaster = payForCast(u, act, targetUnit);
        const beforeTarget = vitals(targetUnit);
        const self = u === targetUnit;
        const gains = applyRecovery(targetUnit, act);
        battle.mode = 'busy';
        battle.highlightCells = [];
        renderOverlay();
        (async () => {
          await playScene(u, act, {
            beforeCaster, beforeTarget, target: self ? null : targetUnit, recoveryTarget: self ? 'caster' : 'target',
            gains,
          });
          if (battle.destroyed) return;
          await playFieldVfx(targetUnit.x, targetUnit.y, 'heal', 420);
          if (!battle.destroyed) selectFacing(u, true);
        })();
        return;
      }

      if (act.kind === 'dispel') {
        commit();
        const u = battle.activeUnit;
        battle.mode = 'busy';
        battle.highlightCells = [];
        renderOverlay();
        (async () => {
          await dispelUnit(u, targetUnit, act);
          if (battle.destroyed) return;
          if (!checkBattleEnd()) selectFacing(u, true);
        })();
        return;
      }

      if (act.kind === 'disguise') {
        commit();
        const u = battle.activeUnit;
        const beforeCaster = payForCast(u, act, targetUnit);
        battle.mode = 'busy';
        battle.highlightCells = [];
        renderOverlay();
        (async () => {
          const appearance = stageUnit({...u, visualActorId: targetUnit.visualActorId});
          await playTransformation(u, act, beforeCaster, appearance);
          if (battle.destroyed) return;
          disguiseAs(battle,u,targetUnit,act.duration ?? 3);
          await playFieldVfx(u.x, u.y, 'smoke', 420, [], false);
          if (battle.destroyed) return;
          selectFacing(u, true);
        })();
        return;
      }

      if (targetUnit===battle.activeUnit && battle.tactical?.web?.target===targetUnit.id && stage.tactical.effects?.[act.skillId]?.cutWeb) {
        commit();
        const beforeCaster=payForCast(targetUnit,act);
        battle.mode='busy'; renderOverlay();
        cutTacticalWeb(battle,targetUnit);
        playScene(targetUnit,act,{beforeCaster,effect:'support',title:'柔拳断丝'}).then(()=>{
          if (!battle.destroyed) selectFacing(targetUnit,true);
        });
        return;
      }
      if (!opposing(battle.activeUnit, targetUnit)) return;

      // 第一次点选该目标：显示底部预测面板与支持红箭头；再次点击同一目标：正式出手
      if (battle.hoveredTarget?.id !== targetUnit.id) {
        audio.playSfx('confirm');
        battle.hoveredTarget = targetUnit;
        const attacker = battle.activeUnit;
        const visibleAttacker = breaksDisguise(attacker,act) ? { ...attacker, visualActorId: attacker.actorId } : attacker;
        const basePred = predictAttack(battle, visibleAttacker, targetUnit, act);
        if (act.followUp) {
          const nextPred = predictAttack(battle, visibleAttacker, targetUnit, act.followUp);
          battle.prediction = {
            ...basePred,
            pincer:nextPred.pincer,
            guardHint: basePred.guardHint ?? nextPred.guardHint,
            totalDamage: basePred.totalDamage + nextPred.totalDamage,
            supporters: basePred.supporters.length ? basePred.supporters : nextPred.supporters,
          };
        } else {
          battle.prediction = basePred;
        }
        if (mapData.route && !act.followUp) {
          const shown={...targetUnit,...apparentHealth(targetUnit)};
          const plan=forecastImpact(battle,visibleAttacker,shown,act,basePred.totalDamage);
          if (plan) {
            battle.prediction.impact=plan;
            battle.prediction.totalDamage=plan.total;
          }
        }
        if (stage.tactical || (mapData.route && act.followUp)) {
          const shown=mapData.route ? {...targetUnit,...apparentHealth(targetUnit)} : targetUnit;
          const afterFirst=hpAfterDamage(battle,shown,basePred.totalDamage);
          let after=afterFirst;
          if (act.followUp) {
            const nextPhase=stage.tactical?.phases?.[battle.tactical.phase];
            // HP-triggered forms change between strikes. A cast-based awakening
            // stays protected through the follow-up until the boss takes its turn.
            const crosses=nextPhase?.at && afterFirst<=shown.maxHp*nextPhase.at;
            const nextBattle=crosses ? {...battle,tactical:{...battle.tactical,phase:battle.tactical.phase+1}} : battle;
            const nextTarget={...shown,hp:afterFirst,preemptiveHeal:false};
            const nextDamage=battle.prediction.totalDamage-basePred.totalDamage;
            const plan=forecastImpact(nextBattle,visibleAttacker,nextTarget,act.followUp,nextDamage);
            if (plan) battle.prediction.impact=plan;
            after=plan ? afterFirst-plan.total : hpAfterDamage(nextBattle,nextTarget,nextDamage);
          }
          battle.prediction.totalDamage=shown.hp-after;
        }
        battle.aoePreviewCells = act.aoeShape==='fan' ? tacticalFanCells(battle,attacker,facingToward(attacker,targetUnit),
          Math.min(act.range,attacker.darknessUntil>=battle.round ? 2 : Infinity)) : act.aoeShape === 'cross5' ? getCross5Cells(battle, gx, gy) : [];
        renderOverlay();
        return;
      }

      // 确认出手
      commit();
      executeAttackOnTarget(battle.activeUnit, targetUnit, act);
      return;
    }

    // 4. 自由浏览模式：点击单位选中或高亮敌人移动范围
    if (battle.mode !== 'browse') return;
    battle.threatCells = [];
    const clickedUnit = battle.units.find(u => u.hp > 0 && occupies(u,gx,gy));
    if (clickedUnit) {
      audio.playSfx('confirm');
      battle.selectedInspectUnit = clickedUnit;
      if (!controlled(clickedUnit) && clickedUnit.side !== 'guest') {
        battle.activeUnit = null;
        battle.mode = 'browse';
        battle.highlightCells = computeMoveRange(battle, clickedUnit);
        battle.threatCells = stage.tactical?.roles[clickedUnit.id]
          ? tacticalThreatCells(battle,clickedUnit,battle.highlightCells,{canUse:canUseSkill,skill:(u,id)=>getEffectiveSkillStats(id,u.skillRanks?.[id])})
          : computeThreatCells(battle, clickedUnit, battle.highlightCells);
        battle.highlightColor = 'rgba(107, 99, 242, 0.42)';
      } else if (!clickedUnit.ended && !isPinned(clickedUnit)) {
        battle.activeUnit = clickedUnit;
        battle.mode = 'menu';
        battle.highlightCells = [];
      } else {
        battle.activeUnit = null;
        battle.mode = 'browse';
        battle.highlightCells = [];
      }
      renderOverlay();
    } else {
      battle.activeUnit = null;
      battle.highlightCells = [];
      battle.mode = 'browse';
      renderOverlay();
    }
  }

  function backBattleAction() {
    if (!modal.hidden || !manualTurn() || (!canActLocally() && !replaying) || battle.mode === 'busy'
        || (battle.mode === 'facing' && battle.facingCommitted)) return false;
    audio.playSfx('cancel');
    if (battle.mode==='watch') {
      battle.mode='menu';
      battle.cursor={x:battle.activeUnit.x,y:battle.activeUnit.y};
      renderOverlay();
      return true;
    }
    if (battle.mode === 'cloneSwap') {
      returnToCloneTarget();
      return true;
    }
    const unit = battle.activeUnit;
    if (SKILLS[battle.chainFirstSkill]?.category === 'chain_prep'
        && ['chainPrompt', 'target'].includes(battle.mode)) {
      battle.mode = battle.mode === 'target' ? 'chainPrompt' : 'skillList';
    } else {
      if (unit?.moveOrigin) {
        sendAction('undoMove', { unitId: unit.id });
        Object.assign(unit, unit.moveOrigin, { moved: false, moveOrigin: null });
        const link=battle.exam?.shadowLink;
        if (link?.owner===unit.id) Object.assign(battle.units.find(u=>u.id===link.captive),reflectedCell(link,unit),{facing:2});
        battle.cursor = { x: unit.x, y: unit.y };
        focusCameraOn(unit.x, unit.y);
      } else if (battle.mode === 'menu') {
        battle.activeUnit = null;
      }
      battle.mode = battle.activeUnit ? 'menu' : 'browse';
    }
    battle.highlightCells = [];
    battle.threatCells = [];
    battle.aoePreviewCells = [];
    battle.hoveredTarget = null;
    battle.prediction = null;
    battle.pendingAction = null;
    if (battle.mode !== 'chainPrompt') battle.chainFirstSkill = null;
    renderOverlay();
    return true;
  }

  canvas.oncontextmenu = ev => {
    ev.preventDefault();
    backBattleAction();
  };

  let tacticsPause;
  let resumeTactics;
  function closeTactics() {
    resumeTactics?.();
    tacticsPause = null;
    resumeTactics = null;
  }

  function canOpenTactics() {
    return !battle.destroyed && modal.hidden;
  }

  function showTactics() {
    if (!canOpenTactics()) return;
    if (!online) tacticsPause = new Promise(resolve => { resumeTactics = resolve; });
    const suspend = onSuspend && battle.phase === 'player' && ['browse', 'menu'].includes(battle.mode);
    openTacticsMenu({ modal, stage, round: battle.round, onRestart, onRetreat, onClose: closeTactics,
      onSuspend: suspend ? () => onSuspend(suspendSnapshot()) : null,
      onSurrender: online ? async () => {
        await sendAction('surrender');
        finishHotseat(otherSide(online.side) === 'player' ? 1 : 2);
      } : null,
    });
  }

  function suspendSnapshot() {
    const snapshot = {};
    for (const key of ['round', 'units', 'chests', 'puppetsDisabled', 'killsByActorId', 'harvests', 'cropTotals',
      'obtainedLoot', 'cursor', 'cloneSerial', 'exam', 'tactical', 'cameraX', 'cameraY', 'mode']) snapshot[key] = structuredClone(battle[key]);
    return { ...snapshot, ...(mapData.route && {route:{...routeSnapshot(mapData),closeView}}), storyEnemyStatsVersion: 2, activeId: battle.activeUnit?.id, inspectId: battle.selectedInspectUnit?.id,
      roundEventsShown: [...battle.roundEventsShown], crisisTriggered: [...battle.crisisTriggered],
      fieldEffects: battle.fieldEffects.map(({ owner, placedAt, ...effect }) => ({ ...effect, ownerId: owner.id })),
    };
  }

  function missingTool(unit, skill) {
    return skill.requiresTool && !unit.gear.some(id => id === skill.requiresTool || TOOLS[id]?.substitutesForTool === skill.requiresTool) ? skill.requiresTool : null;
  }

  function learnedExamStep(unit) {
    if (!stage.exam || stage.exam.inoDuel || unit.isClone || unit.side !== 'player') return null;
    const step = currentExamStep(battle);
    return step?.skill && !step.jointAction && unit.skills.includes(step.skill) && SKILLS[step.skill] ? step : null;
  }

  function waterBallMenu(unit) {
    const action=waterBallAction(battle,unit);
    if(!action) return '';
    return `<button type="button" class="gba-menu-item" id="act-water-ball" ${action.reason?'disabled':''}>${action.name} · ${action.count%2+1}/2<small>${action.reason}</small></button>`;
  }

  function skillUseLimit(unit, skill) {
    const chapterLimit=hotelLimit(battle,unit,skill);
    if(chapterLimit)return chapterLimit;
    const extraLimit=invasionLimit(battle,unit,skill);
    if (extraLimit) return extraLimit;
    const partOneReason=partOneLimit(battle,unit,skill);
    if(partOneReason)return partOneReason;
    const blocked=beastSkillLimit(battle,unit,skill);
    if (blocked) return blocked;
    if (skill.awakening) {
      const status=awakeningStatus(battle,unit);
      if (!status) return '仅本体可用';
      if (unit.battleForm) return '已觉醒';
      if (!status.ready) return '体力≤'+Math.round(status.threshold*100)+'%解锁';
    }
    if (stage.tactical?.effects?.[skill.id]?.requiresWeb && battle.tactical.web?.target!==unit.id) return '须先接上蛛丝';
    if (battle.exam?.shadowLink?.owner===unit.id) return '维持拟影术时只能同步走位';
    if (stage.exam?.shadowDuel && unit.side==='player' && skill.id==='shadow_possession') {
      return currentExamStep(battle)?.linkWire ? examActionLimit(battle,unit) : '先找到千本丝线';
    }
    if (stage.id === 60 && unit.actorId === 2 && skill.id === 'sasuke_chidori' && battle.exam.chidoriUses >= 2 && unit.hp <= Math.ceil(unit.maxHp * .16)) return '咒印反噬 · 体力不足';
    if (stage.id === 49 && battle.exam.deadline && unit.side === 'player' && skill.id !== 'inner_sakura') return '心转身控制中';
    if (stage.id === 47 && unit.actorId === 2 && skill.id === 'sharingan') return '咒印 · 本战封印';
    if (skill.gateDuration && unit.gateStage >= LEE_GATE_NAMES.length) return '已开至第五门';
    if (skill.id === 'lee_promise' && unit.leePromiseUsed) return '本场已使用';
    return summonLimit(unit, skill);
  }

  function usableWhileBound(unit,skill) {
    const effect=stage.tactical?.effects?.[skill.id];
    if(stage.free && skill.id==='thread_gentle_fist' && unit.silkCaster)return true;
    return skill.canUseWhileBound || (battle.tactical?.web?.target===unit.id && (effect?.cutWeb || effect?.requiresWeb));
  }
  function canUseSkill(unit, skill, extraCost = 0) {
    return (!unit.bound || usableWhileBound(unit,skill)) && unit.cloneKind !== 'illusion' && !missingTool(unit, skill)
      && !(unit.isClone && isSummonSkill(skill.category))
      && !skillUseLimit(unit, skill)
      && (!stage.physicalOnly || skill.category === 'taijutsu')
      && unit.hp > (skill.hpCost ?? 0)
      && unit.chakra >= (skill.chakraCost ?? 0) + extraCost;
  }

  function toolSummary(tool) {
    if (tool.barrier) return '结界 ' + tool.turns + ' 轮';
    if (tool.delay != null) return '延爆 ' + tool.delay + ' 轮 · 半径 ' + (tool.radius ?? 1);
    if (tool.category === 'defense') return '受击脱身 · 距 ' + (tool.escapeRange ?? 2);
    if (tool.category === 'heal') return recoveryLabel(tool);
    if (tool.statDownPct) return `${tool.statDownAffectsDefense === false ? '攻敏' : '攻防敏'}↓${Math.round(tool.statDownPct * 100)}% · 距 ${tool.range}`;
    return `攻 ${tool.power}×${tool.hits ?? 1} · 距 ${tool.range}`;
  }

  async function useSkill(skillId, skill) {
    if (isSelfSkill(skill)) {
      const unit = battle.activeUnit;
      sendAction('skill', { unitId: unit.id, skillId });
      battle.mode = 'busy';
      renderOverlay();
      await castSelfSkill(unit, { ...skill, skillId });
      if (!battle.destroyed) selectFacing(unit, true);
      return;
    }
    const { category } = skill;
    const kind = skill.wallPlacement ? 'barrier' : skill.fieldSnare ? 'trap' : isSummonSkill(category) ? category
      : ['teleport', 'heal', 'dispel', 'disguise'].includes(category) ? category : 'attack';
    startTargeting({
      ...skill, kind, skillId, source: { skillId }, skillName: skill.name, power: skill.power ?? 10,
      range: skill.range || 1, healHp: skill.power || 0,
      includeSelf: kind === 'dispel' || kind==='heal',
      isProjectile: Boolean(skill.isProjectile || skill.lineOnly || skill.diagonal),
    });
  }

  function canPrepareDefense(unit, defense) {
    if (unit.bound || unit.isClone || stage.physicalOnly || unit.preparedDefense || (unit.insectSeal && defense!=='smoke')) return false;
    if (defense === 'substitute') return unit.skills.includes('substitute') && unit.chakra >= 3;
    if (defense === 'smoke') return smokeSlot(unit) >= 0;
    return defense === 'sharingan' && (unit.actorId === 7 || stage.tactical && unit.skills.includes('sharingan')) && unit.chakra >= 2;
  }

  function prepareDefense(unit, defense) {
    if (defense === 'substitute') unit.chakra -= 3;
    if (defense === 'sharingan') {unit.chakra -= 2;if(stage.id===54 && unit.id==='p_2')battle.tactical.eyeUntil=battle.round+1;}
    unit.preparedDefense = defense;
  }

  function confirmFacing(facing, requested = uiLayer.querySelector('[name="face-defense"]:checked')?.value) {
    const unit = battle.activeUnit;
    unit.facing = facing;
    const defense = canPrepareDefense(unit, requested) ? requested : null;
    sendAction(defense ? 'defensePrep' : 'endUnit', { unitId: unit.id, facing, defense });
    if (defense) prepareDefense(unit, defense);
    finishUnitAction(unit);
  }

  function showRecovery(unit,amount) {
    if (amount>0) battle.vfxList.push({x:unit.x,y:unit.y,recovered:amount,startTime:performance.now(),duration:750});
  }

  async function useScenery(type) {
    const unit=battle.activeUnit;
    if (battle.mode!=='menu' || !unit) return;
    const before=unit.chakra;
    if (!useField(battle,unit,type)) return;
    battle.mode='busy';
    battle.highlightCells=[];
    battle.threatCells=[];
    battle.cursor={x:unit.x,y:unit.y};
    renderOverlay();
    showRecovery(unit,unit.chakra-before);
    await playFieldVfx(unit.x,unit.y,'seal',280);
    if (battle.destroyed || battle.ending) return;
    battle.mode='menu';
    renderOverlay();
  }

  const bindUiEvents = () => {
    const plan=uiLayer.querySelector('#field-plan');
    if (plan) plan.onclick=togglePlan;
    const go=uiLayer.querySelector('#plan-go');
    if (go) go.onclick=()=>{if (preview) chooseCell(preview.step.x,preview.step.y);};
    const guard=uiLayer.querySelector('#act-watch');
    if (guard) guard.onclick=()=>{
      const u=battle.activeUnit;
      const near=livingOpponents(u).sort((a,b)=>manhattan(u,a)-manhattan(u,b))[0];
      watchFace=near?facingToward(u,near):u.facing;
      battle.mode='watch';
      audio.playSfx('confirm');
      renderOverlay();
    };
    for(const button of uiLayer.querySelectorAll('[data-watch-face]'))button.onclick=()=>{
      watchFace=Number(button.dataset.watchFace);
      audio.playSfx('cursor');
      renderOverlay();
    };
    const cancel=uiLayer.querySelector('#watch-cancel');
    if (cancel) cancel.onclick=backBattleAction;
    const confirmWatch=uiLayer.querySelector('#watch-confirm');
    if (confirmWatch) confirmWatch.onclick=()=>{
      const u=battle.activeUnit;
      if (!u || battle.mode!=='watch' || !startWatch(battle,u,watchFace)) return;
      battle.cursor={x:u.x,y:u.y};
      audio.playSfx('confirm');
      finishUnitAction(u);
    };
    const zoom=uiLayer.querySelector('#field-zoom');
    if (zoom) zoom.onclick=()=>{
      closeView=!closeView;
      sizeCamera();
      focusCameraOn(battle.cursor.x,battle.cursor.y);
      zoom.textContent=closeView?'还原':'放大';
      zoom.setAttribute('aria-pressed',String(closeView));
    };
    const help=uiLayer.querySelector('#field-help');
    if (help) help.onclick=()=>showFieldGuide(modal,mapData,help,
      battle.activeUnit??battle.selectedInspectUnit??battle.units.find(u=>u.hp>0 && u.side==='player'),stage);
    for (const button of uiLayer.querySelectorAll('[data-field-use]')) {
      button.onclick=()=>useScenery(button.dataset.fieldUse);
    }
    const quick=uiLayer.querySelector('[data-quick-skill]');
    if (quick) quick.onclick=()=>{
      const unit=battle.activeUnit, id=quick.dataset.quickSkill;
      if (battle.mode!=='menu' || !unit) return;
      const skill=suggestedCast(battle,unit,techniqueIO)?.skill;
      if (!skill || skill.id!==id) return;
      if (skill.source?.chainSkill) startTargeting(skill);
      else useSkill(id,skill);
    };
    const cloneSwap = uiLayer.querySelector('#clone-swap');
    if (cloneSwap) {
      cloneSwap.querySelector('[data-clone-choice="no"]').focus({ preventScroll: true });
      cloneSwap.querySelectorAll('[data-clone-choice]').forEach(button => {
        button.onclick = () => button.dataset.cloneChoice === 'back' ? returnToCloneTarget()
          : summonClones(button.dataset.cloneChoice === 'yes');
      });
      cloneSwap.oncontextmenu = event => { event.preventDefault(); returnToCloneTarget(); };
    }
    const tacticsBtn = uiLayer.querySelector('#btn-tactics');
    if (tacticsBtn) tacticsBtn.onclick = showTactics;
    const inspBtn = uiLayer.querySelector('#btn-inspect');
    if (inspBtn && battle.selectedInspectUnit) {
      inspBtn.onclick = () => openInspectModal(battle.selectedInspectUnit);
    }
    const endTurnBtn = uiLayer.querySelector('#btn-end-turn');
    if (endTurnBtn) endTurnBtn.onclick = () => { sendAction('endTurn'); endTurn(); };

    const examButton = uiLayer.querySelector('#act-exam');
    if (examButton) examButton.onclick = performExamAction;
    const skipTraining = uiLayer.querySelector('#exam-skip-training');
    const waterBall=uiLayer.querySelector('#act-water-ball');
    if(waterBall) waterBall.onclick=async()=>{
      const unit=battle.activeUnit;
      if(!practiceWaterBall(battle,unit))return;
      battle.mode='busy';
      renderOverlay();
      await playFieldVfx(unit.x,unit.y,'seal',300);
      if(!battle.destroyed && !checkBattleEnd())selectFacing(unit,true);
    };
    if (skipTraining) skipTraining.onclick = () => { battle.exam.trainingSkipped = true; finishVictory(); };
    const actMove = uiLayer.querySelector('#act-move');
    if (actMove) actMove.onclick = () => {
      preview=null;
      battle.mode = 'move';
      battle.highlightCells = computeMoveRange(battle, battle.activeUnit);
      impactSpots=impactLandings(battle,battle.activeUnit,battle.highlightCells,techniqueIO);
      battle.highlightColor = 'rgba(72, 255, 255, 0.52)';
      renderOverlay();
    };

    for(const button of uiLayer.querySelectorAll('[data-wall-panel]'))button.onclick=async()=>{
      const u=battle.activeUnit,index=Number(button.dataset.wallPanel),roll=button.dataset.roll==='1';
      if(battle.mode!=='menu' || !u || u.ended)return;
      const wall=reachablePanels(battle,u).find(p=>p.panel===index);
      const beforeCaster=vitals(u);
      if(!wall || !hitEarthPanel(battle,u,index,roll))return;
      battle.mode='busy';renderOverlay();
      if(roll)await playScene(u,{...SKILLS.human_boulder,skillId:'human_boulder',skillName:'肉弹战车 · 破壁'},
        {beforeCaster,effect:'heavy',jutsu:true});
      if(battle.destroyed)return;
      await playFieldVfx(wall.x,wall.y,wall.hp?'hit':'smoke',320);
      if(!battle.destroyed)selectFacing(u,true);
    };
    const grapple=uiLayer.querySelector('#act-grapple');
    if(grapple)grapple.onclick=async()=>{
      const toad=battle.activeUnit;
      if(!canGrapple(battle,toad))return;
      const beforeCaster=vitals(toad),boss=tacticalBoss(battle);
      battle.mode='busy';
      toad.chakra-=2;
      battle.tactical.grappleUntil=battle.round+1;
      (battle.tactical.units[boss.id]??={}).anchoredUntil=battle.round+1;
      delete battle.tactical.charges[boss.id];
      renderOverlay();
      await playScene(toad,{...SKILLS.transformation,skillId:'transformation',skillName:'组合变身 · 钳制'},{target:boss,beforeCaster});
      if(!battle.destroyed)selectFacing(toad,true);
    };
    const tunnel=uiLayer.querySelector('#act-tunnel');
    if(tunnel)tunnel.onclick=()=>startTargeting({...SKILLS.blink,skillId:'blink',skillName:'从坑道破土',kind:'teleport',
      range:4,chakraCost:0,tunnel:true,source:{skillId:'blink'}});
    const cutSand=uiLayer.querySelector('#act-cut-sand');
    if(cutSand)cutSand.onclick=async()=>{
      const cutter=battle.activeUnit,captive=battle.units.find(u=>u.id==='p_3');
      if(battle.mode!=='menu' || !cutSandKnot(battle,cutter))return;
      battle.mode='busy';
      // Release her action immediately, including a saved game taken after the first cut.
      renderOverlay();
      await playFieldVfx(captive.x,captive.y,'hit',360);
      if(!battle.destroyed)selectFacing(cutter,true);
    };
    const actSkills = uiLayer.querySelector('#act-skills');
    if (actSkills) actSkills.onclick = () => {
      if (!navigator.connection?.saveData) loadArena(arena);
      battle.mode = 'skillList';
      renderOverlay();
    };

    const actChakra = uiLayer.querySelector('#act-chakra');
    if (actChakra && !actChakra.disabled) actChakra.onclick = () => {
      battle.chakraDraft = 0;
      battle.mode = 'chakra';
      renderOverlay();
    };

    const actRest = uiLayer.querySelector('#act-rest');
    if (actRest && !actRest.disabled) actRest.onclick = () => {
      const u = battle.activeUnit;
      sendAction('rest', { unitId: u.id });
      u.hp = Math.min(u.maxHp, u.hp + Math.floor(u.maxHp * 0.25));
      audio.playSfx('rest');
      selectFacing(u, true);
    };

    const actEnd = uiLayer.querySelector('#act-end');
    if (actEnd) actEnd.onclick = () => {
      const unit = battle.activeUnit;
      if (unit.bound) { sendAction('endUnit', { unitId: unit.id, facing: unit.facing }); finishUnitAction(unit); }
      else selectFacing(unit);
    };

    // 查克拉自由调节事件
    const chDec = uiLayer.querySelector('#ch-dec');
    if (chDec) chDec.onclick = () => { battle.chakraDraft = Math.max(0, battle.chakraDraft - 1); renderOverlay(); };
    const chInc = uiLayer.querySelector('#ch-inc');
    if (chInc) chInc.onclick = () => { battle.chakraDraft += 1; renderOverlay(); };
    const chOk = uiLayer.querySelector('#ch-ok');
    if (chOk) chOk.onclick = () => {
      const u = battle.activeUnit;
      sendAction('chakra', { unitId: u.id, amount: battle.chakraDraft });
      u.hp -= battle.chakraDraft * 15;
      u.chakra += battle.chakraDraft;
      selectFacing(u, true);
    };
    const chCancel = uiLayer.querySelector('#ch-cancel');
    if (chCancel) chCancel.onclick = () => { battle.mode = 'menu'; renderOverlay(); };

    uiLayer.querySelectorAll('[data-face]').forEach(button => {
      button.onclick = () => confirmFacing(Number(button.dataset.face));
    });
    const faceConfirm = uiLayer.querySelector('#face-confirm');
    if (faceConfirm) faceConfirm.onclick = () => confirmFacing(battle.facingChoice);

    const skClose = uiLayer.querySelector('#sk-close');
    if (skClose) skClose.onclick = () => { battle.mode = 'menu'; renderOverlay(); };

    // 使用技能
    uiLayer.querySelectorAll('[data-use-skill]').forEach(b => {
      b.onclick = () => {
        const sid = b.dataset.useSkill;
        const u = battle.activeUnit;
        if (stage.exam?.inoDuel && battle.exam.deadline && sid === 'inner_sakura') return performInoCommand(u);
        if (sid === learnedExamStep(u)?.skill && !examActionLimit(battle, u)) return performExamAction();
        const sk = getEffectiveSkillStats(sid, u.skillRanks[sid] || 0);
        if (!canUseSkill(u, sk)) return;
        if (sk.chainable) {
          battle.chainFirstSkill = sid;
          battle.mode = 'chainPrompt';
          renderOverlay();
          return;
        }
        useSkill(sid, sk);
      };
    });

    // 使用忍具
    uiLayer.querySelectorAll('[data-use-tool]').forEach(b => {
      b.onclick = () => {
        const idx = Number(b.dataset.useTool);
        const tid = battle.activeUnit.gear[idx];
        const tool = TOOLS[tid];
        if (!tool || tool.category === 'defense' || battle.activeUnit.bound) return;
        const kind = tool.barrier ? 'barrier' : tool.delay != null ? 'trap'
          : tool.category === 'heal' ? 'heal' : 'attack';
        startTargeting({
          ...tool, kind, skillName: tool.name, toolId: tid, toolIndex: idx, source: { toolIndex: idx },
          includeSelf: kind === 'heal',
          isProjectile: kind === 'attack',
        });
      };
    });

    // 连携第二段选择
    uiLayer.querySelectorAll('[data-chain-skill]').forEach(b => {
      b.onclick = () => {
        const first = getEffectiveSkillStats(battle.chainFirstSkill, battle.activeUnit.skillRanks[battle.chainFirstSkill] || 0);
        const secondId = b.dataset.chainSkill;
        const second = getEffectiveSkillStats(secondId, battle.activeUnit.skillRanks[secondId]);
        if (!second || !canUseSkill(battle.activeUnit, second, first.chakraCost)) return;
        if (first.id === 'sharingan') {
          if (![2, 7].includes(battle.activeUnit.actorId) || !sharinganLinks.has(secondId)) return;
          startTargeting({ ...second, kind: 'attack', source: { skillId: first.id, chainSkill: secondId },
            skillId: secondId, skillName: `写轮眼看破 · ${second.name}`, sharinganChain: true,
            power: Math.floor(second.power * 1.35), chakraCost: first.chakraCost + (second.chakraCost ?? 0),
          });
          return;
        }
        const combo = linkedAttack(first,second);
        if (combo) {
          startTargeting(combo);
        } else if (first.power > 0) {
          startTargeting({
            ...first,
            kind: 'attack',
            source: { skillId: first.id, chainSkill: secondId },
            category: first.category,
            skillId: first.id,
            skillName: first.name,
            power: first.power,
            hits: first.hits ?? 1,
            range: Math.min(first.range || 1, second.range || 1),
            accuracy: first.accuracy ?? 95,
            lineOnly: first.lineOnly || second.lineOnly,
            diagonal: first.diagonal || second.diagonal,
            chakraCost: first.chakraCost || 0,
            isProjectile: Boolean(first.isProjectile || first.lineOnly || first.diagonal),
            followUp: {
              ...second,
              kind: 'attack',
              skillId: secondId,
              skillName: second.name,
              power: second.power ?? 12,
              hits: second.hits ?? 1,
              range: second.range || 1,
              accuracy: second.accuracy ?? 95,
              chakraCost: second.chakraCost || 0,
              isProjectile: Boolean(second.isProjectile || second.lineOnly || second.diagonal),
            },
          });
        } else {
          startTargeting({
            kind: 'attack',
            source: { skillId: first.id, chainSkill: secondId },
            category: first.category,
            skillId: battle.chainFirstSkill,
            skillName: `${first.name} → ${second.name}`,
            power: (first.power || 12) + (second.power || 10),
            hits: 1,
            range: Math.min(first.range || 1, second.range || 1),
            accuracy: 92,
            lineOnly: first.lineOnly || second.lineOnly,
            diagonal: first.diagonal || second.diagonal,
            poison: first.poison || second.poison,
            poisonTurns: second.poisonTurns ?? first.poisonTurns,
            poisonRate: second.poisonRate ?? first.poisonRate,
            chakraCost: (first.chakraCost || 0) + (second.chakraCost || 0),
          });
        }
      };
    });

    uiLayer.querySelectorAll('[data-chain-tool]').forEach(b => {
      b.onclick = () => {
        const idx = Number(b.dataset.chainTool);
        const tid = battle.activeUnit.gear[idx];
        const first = getEffectiveSkillStats(battle.chainFirstSkill, battle.activeUnit.skillRanks[battle.chainFirstSkill] || 0);
        const combo = resolveChainCombo(battle.chainFirstSkill, tid);
        const t = TOOLS[tid];
        if (first.category === 'chain_prep' && !combo) {
          startTargeting({
            ...t, kind: 'attack', source: { skillId: first.id, toolIndex: idx },
            skillName: `${first.name} → ${t.name}`, hits: (t.hits ?? 1) + first.chainBonusHits,
            chakraCost: first.chakraCost, toolId: tid, toolIndex: idx, isProjectile: true,
          });
          return;
        }
        if (!combo && first.power > 0) {
          startTargeting({
            ...first,
            kind: 'attack',
            source: { skillId: first.id, toolIndex: idx },
            category: first.category,
            skillId: first.id,
            skillName: first.name,
            power: first.power,
            hits: first.hits ?? 1,
            range: Math.min(first.range || 1, t.range || 1),
            accuracy: first.accuracy ?? 95,
            lineOnly: first.lineOnly || t.lineOnly,
            diagonal: first.diagonal || t.diagonal,
            chakraCost: first.chakraCost || 0,
            isProjectile: Boolean(first.isProjectile || first.lineOnly || first.diagonal),
            followUp: {
              ...t,
              kind: 'attack',
              skillName: t.name,
              toolId: tid,
              toolIndex: idx,
              isProjectile: true,
              chakraCost: 0,
            },
          });
          return;
        }
        startTargeting({
          ...combo,
          kind: 'attack',
          source: { skillId: first.id, toolIndex: idx },
          category: first.category,
          skillId: combo?.id ?? battle.chainFirstSkill,
          skillName: combo ? `${combo.name}（连携派生）` : `${first.name} → ${t.name}`,
          power: combo ? combo.power : (first.power || 12) + t.power,
          hits: combo ? combo.hits + (first.chainBonusHits ?? 0) : t.hits,
          range: combo ? combo.range : t.range,
          accuracy: combo ? combo.accuracy : t.accuracy,
          aoeShape: combo?.aoeShape,
          lineOnly: !combo && t.lineOnly,
          diagonal: !combo && t.diagonal,
          poison: t.poison || first.poison,
          poisonTurns: t.poisonTurns ?? first.poisonTurns,
          poisonRate: t.poisonRate ?? first.poisonRate,
          isProjectile: true,
          toolId: tid,
          ...(!combo && { statDownPct: t.statDownPct, statDownTurns: t.statDownTurns,
            statDownAffectsDefense: t.statDownAffectsDefense, bindTurns: t.bindTurns }),
          chakraCost: first.chakraCost || 0,
          toolIndex: idx,
        });
      };
    });

    const chainSkip = uiLayer.querySelector('#chain-skip');
    if (chainSkip) chainSkip.onclick = () => {
      const first = getEffectiveSkillStats(battle.chainFirstSkill, battle.activeUnit.skillRanks[battle.chainFirstSkill] || 0);
      useSkill(battle.chainFirstSkill, first);
    };
    const chainBack = uiLayer.querySelector('#chain-back');
    if (chainBack) chainBack.onclick = backBattleAction;
  };

  function isOpenGround(unit, { x, y }) {
    return canPassTerrain(battle.map.terrainRows[y][x], unit)
      && !barrierBlocks(battle, unit, x, y)
      && !battle.units.some(u => u.hp > 0 && occupies(u,x,y));
  }

  const startTargeting = (action) => {
    // Load just the selected move while its destination is being chosen.
    if (action.skillId && !navigator.connection?.saveData) {
      const actorId = battle.activeUnit.actorId;
      const scene = getStagePresentation(actorId, action);
      if (scene.jutsu) {
        loadSprite(scene.spec.sheet);
        loadCutinRecord(scene.recordId ?? resolveCutinRecord(actorId, scene.skillId, scene.gateStage), actorId);
      }
    }
    battle.pendingAction = action;
    battle.mode = 'target';
    battle.hoveredTarget = null;
    battle.prediction = null;
    let cells = action.kind==='attack' ? battleAttackCells(battle,battle.activeUnit,action)
      : computeAttackCells(battle,battle.activeUnit,action.range,action);
    if(action.tunnel){
      const exit=otherPit(battle,battle.activeUnit);
      cells=exit?cells.filter(p=>manhattan(p,exit)<=1):[];
    }
    if (action.requiresBind) cells=cells.filter(p=>battle.units.some(u=>u.hp>0 && opposing(u,battle.activeUnit) && sameTile(u,p) && u.bound?.skill===action.requiresBind));
    if(stage.free && action.skillId==='thread_gentle_fist')cells=battle.units.filter(u=>u.id===battle.activeUnit.silkCaster && u.hp>0).map(({x,y})=>({x,y}));
    if (['teleport', 'summon_clone','summon_beast', 'trap', 'barrier'].includes(action.kind)) {
      cells = cells.filter(cell => isOpenGround(battle.activeUnit, cell));
    }
    if (['trap', 'barrier'].includes(action.kind)) {
      cells = cells.filter(cell => !battle.fieldEffects.some(effect => effect.x === cell.x && effect.y === cell.y)
        && !battle.chests.some(chest => !chest.opened && chest.x === cell.x && chest.y === cell.y));
    }
    if (action.wallPlacement) cells=cells.filter(p=>canBuildObstacle(battle,p));
    if (stage.id===161 && action.skillId==='reaper_seal') cells=cells.filter(p=>battle.units.some(u=>sameTile(u,p) && sealTarget(battle,battle.activeUnit,u)));
    if (action.includeSelf) cells.push({ x: battle.activeUnit.x, y: battle.activeUnit.y });
    if (battle.tactical?.web?.target===battle.activeUnit.id) {
      const effect=stage.tactical.effects?.[action.skillId];
      if (effect?.cutWeb) cells.push({x:battle.activeUnit.x,y:battle.activeUnit.y});
      if (effect?.requiresWeb) cells=battle.units.filter(u=>u.id===battle.tactical.web.caster && u.hp>0).map(({x,y})=>({x,y}));
    }
    battle.highlightCells = cells;
    battle.highlightColor = ['heal', 'dispel'].includes(action.kind)
      ? 'rgba(72, 224, 148, 0.54)'
      : 'rgba(255, 167, 53, 0.64)';
    renderOverlay();
  };

  function focusBoardCell(x, y, fromKeyboard = false) {
    if (x === battle.cursor.x && y === battle.cursor.y) return;
    battle.cursor = { x, y };
    focusCameraOn(x, y, fromKeyboard);
    if (battle.mode !== 'substitutePlace') {
      if (battle.mode === 'target' && battle.hoveredTarget) {
        battle.hoveredTarget = null;
        battle.prediction = null;
        battle.aoePreviewCells = [];
      }
      battle.selectedInspectUnit = battle.units.find(unit => unit.hp > 0 && occupies(unit,x,y)) ?? null;
      renderOverlay(true);
    } else refreshTerrainHud();
    if (fromKeyboard) audio.playSfx('cursor');
  }

  function cycleAvailableUnit(direction) {
    const available = battle.units.filter(unit => controlled(unit) && unit.hp > 0
      && !unit.ended && !unit.bound && !isPinned(unit));
    if (!available.length) return;
    const current = available.findIndex(unit => unit.x === battle.cursor.x && unit.y === battle.cursor.y);
    const next = current < 0 ? (direction > 0 ? 0 : available.length - 1)
      : (current + direction + available.length) % available.length;
    battle.highlightCells = [];
    battle.threatCells = [];
    focusBoardCell(available[next].x, available[next].y, true);
  }

  function battlefieldKey(event) {
    if (event.code==='Enter' && event.target.closest?.('.field-toolbar,.field-report,.watch-panel')) return;
    if (event.altKey || event.ctrlKey || event.metaKey || battle.destroyed) return;
    const defenseInput = event.target.name === 'face-defense';
    if (!modal.hidden || (!defenseInput && event.target.closest?.('input, select, textarea, [contenteditable], #debug-panel'))) return;
    if (event.code !== 'Escape' && (!canActLocally() || (!manualTurn() && battle.mode !== 'substitutePlace') || battle.mode === 'busy')) return;
    const dir = {ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]}[event.code];
    const grid = ['browse','move','target','substitutePlace'].includes(battle.mode);
    const confirm = ['Enter','KeyJ','KeyZ'].includes(event.code) && !event.repeat;
    if (event.code==='KeyV' && !event.repeat && canPlan()) {
      togglePlan();
    } else if (battle.mode==='watch') {
      if(dir) {
        watchFace=dir[0]===1?1:dir[0]===-1?3:dir[1]===1?2:0;
        audio.playSfx('cursor');
        renderOverlay();
      } else if(confirm) uiLayer.querySelector('#watch-confirm')?.click();
      else if (['Escape','KeyX','KeyK'].includes(event.code))backBattleAction();
      else return;
    } else if (battle.mode === 'cloneSwap') {
      const buttons = [...uiLayer.querySelectorAll('[data-clone-choice]')];
      const index = Math.max(0, buttons.indexOf(document.activeElement));
      if (dir) buttons[(index + (dir[0] || dir[1]) + buttons.length) % buttons.length].focus();
      else if (confirm) buttons[index].click();
      else if (['Escape', 'KeyX', 'KeyK'].includes(event.code)) backBattleAction();
      else return;
    } else if (event.code === 'Escape') {
      const shouldCancel = canActLocally()
        && ['menu', 'skillList', 'chainPrompt', 'chakra', 'move', 'target', 'facing'].includes(battle.mode);
      if (!shouldCancel || !backBattleAction()) showTactics();
    } else if (battle.mode === 'facing' && dir) {
      if (defenseInput) {
        event.stopImmediatePropagation();
        return;
      }
      battle.facingChoice = dir[0] === 1 ? 1 : dir[0] === -1 ? 3 : dir[1] === 1 ? 2 : 0;
      uiLayer.querySelectorAll('[data-face]').forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.dataset.face) === battle.facingChoice));
      });
    } else if (battle.mode === 'facing' && confirm) {
      confirmFacing(battle.facingChoice);
    } else if (battle.mode === 'browse' && ['Tab', 'KeyQ', 'KeyE'].includes(event.code)) {
      if (!event.repeat) cycleAvailableUnit(event.code === 'KeyQ' || event.shiftKey ? -1 : 1);
    } else if (battle.mode === 'browse' && event.code === 'KeyT' && !event.repeat) {
      uiLayer.querySelector('#btn-end-turn')?.click();
    } else if (grid && event.code === 'KeyI' && !event.repeat) {
      uiLayer.querySelector('#btn-inspect')?.click();
    } else if (grid && dir) {
      const x = Math.max(0, Math.min(mapData.width - 1, battle.cursor.x + dir[0]));
      const y = Math.max(0, Math.min(mapData.height - 1, battle.cursor.y + dir[1]));
      focusBoardCell(x, y, true);
    } else if (grid && confirm) {
      chooseCell(battle.cursor.x, battle.cursor.y);
      if (battle.mode === 'menu') uiLayer.querySelector('[data-battle-menu] button:not(:disabled)')?.focus();
    } else if (['menu', 'skillList', 'chainPrompt', 'chakra'].includes(battle.mode) && (dir || confirm)) {
      const buttons = [...uiLayer.querySelectorAll('[data-battle-menu] button:not(:disabled)')];
      if (!buttons.length) return;
      const index = buttons.indexOf(document.activeElement);
      const preferred = buttons.find(button => button.classList.contains('gba-menu-item')) ?? buttons[0];
      if (dir) {
        const next = index < 0 ? preferred : buttons[(index + (dir[0] || dir[1]) + buttons.length) % buttons.length];
        next.focus();
        audio.playSfx('cursor');
      } else (buttons[index] ?? preferred).click();
    } else if (['KeyX','KeyK'].includes(event.code)) {
      backBattleAction();
    } else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  let replaying = false;
  const landings = [];
  const sendAction = (action, fields) => online && !replaying && !battle.destroyed
    ? online.send({ type: 'action', action, ...fields }) : undefined;

  function withReplay(run) {
    replaying = true;
    try { return run(); } finally { replaying = false; }
  }

  function acceptLanding() {
    const pending = battle.substitutePending;
    if (!online || !pending || pending.side === online.side || !landings.length) return;
    const landing = landings.shift();
    if (landing.unitId !== pending.unitId || !battle.highlightCells.some(cell => cell.x === landing.x && cell.y === landing.y)) {
      finishHotseat(online.side === 'player' ? 1 : 2);
      return;
    }
    withReplay(() => chooseCell(landing.x, landing.y));
  }

  function replayAction(command) {
    if (battle.phase !== otherSide(online.side)) return false;
    if (command.action === 'endTurn') {
      battle.activeUnit = null;
      battle.mode = 'browse';
      endTurn();
      return true;
    }
    const unit = battle.units.find(member => member.id === command.unitId);
    if (!unit || !controlled(unit) || unit.hp <= 0 || unit.ended || isPinned(unit)) return false;
    if (battle.mode === 'facing' && (battle.activeUnit !== unit || !['endUnit', 'defensePrep', 'undoMove'].includes(command.action))) return false;
    battle.activeUnit = unit;
    battle.selectedInspectUnit = unit;
    if (command.action === 'endUnit' || command.action === 'defensePrep') {
      if (!Number.isInteger(command.facing) || command.facing < 0 || command.facing > 3) return false;
      if (command.defense && (!Object.hasOwn(defenseNames, command.defense) || !canPrepareDefense(unit, command.defense))) return false;
      confirmFacing(command.facing, command.defense ?? 'none');
      return true;
    }
    if (unit.bound && !(command.action === 'skill' && SKILLS[command.skillId]?.canUseWhileBound)) return false;
    if (command.action === 'move') {
      if (unit.moved) return false;
      const cells = computeMoveRange(battle, unit);
      if (!cells.some(cell => cell.x === command.x && cell.y === command.y)) return false;
      battle.mode = 'move';
      battle.highlightCells = cells;
      chooseCell(command.x, command.y);
      return true;
    }
    if (command.action === 'undoMove') return Boolean(unit.moveOrigin && backBattleAction());
    if (unit.cloneKind === 'illusion') return false;
    if (command.action === 'rest' || command.action === 'chakra') {
      if (unit.isClone) return false;
      battle.mode = command.action === 'rest' ? 'menu' : 'chakra';
      if (command.action === 'chakra') {
        const amount = command.amount;
        if (!Number.isInteger(amount) || amount < 0 || amount > unit.maxChakra - unit.chakra || unit.hp <= 15 * amount) return false;
        battle.chakraDraft = amount;
      }
      renderOverlay();
      const control = uiLayer.querySelector(command.action === 'rest' ? '#act-rest' : '#ch-ok');
      if (!control || control.disabled) return false;
      control.click();
      return true;
    }
    if (!['skill', 'tool', 'cloneSwap'].includes(command.action)) return false;
    battle.mode = 'skillList';
    renderOverlay();
    const press = (attribute, value) => {
      const button = [...uiLayer.querySelectorAll(`[${attribute}]`)].find(item => item.getAttribute(attribute) === String(value));
      if (!button || button.disabled) return false;
      button.click();
      return true;
    };
    if (typeof command.skillId === 'string') {
      if (!press('data-use-skill', command.skillId)) return false;
      if (battle.mode === 'chainPrompt') {
        if (command.chainSkill != null) { if (!press('data-chain-skill', command.chainSkill)) return false; }
        else if (command.toolIndex != null) { if (!press('data-chain-tool', command.toolIndex)) return false; }
        else {
          const skip = uiLayer.querySelector('#chain-skip');
          if (!skip) return false;
          skip.click();
        }
      }
    } else if (!press('data-use-tool', command.toolIndex)) return false;
    if (battle.mode === 'busy') return true;
    if (battle.mode !== 'target' || !Number.isInteger(command.x) || !Number.isInteger(command.y)) return false;
    chooseCell(command.x, command.y);
    if (battle.mode === 'target' && battle.hoveredTarget) chooseCell(command.x, command.y);
    if (battle.mode === 'cloneSwap' && command.action === 'cloneSwap' && typeof command.swap === 'boolean') summonClones(command.swap);
    return ['busy', 'facing'].includes(battle.mode);
  }

  let incoming = Promise.resolve();
  function onOnlineMessage(message) {
    const win = () => finishHotseat(online.side === 'player' ? 1 : 2);
    if (battle.destroyed || battle.ending || !message) return;
    if (message.type === 'peer-left' || message.type === 'action' && message.action === 'surrender') { win(); return; }
    if (message.type !== 'action') return;
    if (message.action === 'substituteLanding') {
      landings.push(message);
      acceptLanding();
      return;
    }
    incoming = incoming.then(async () => {
      while (!battle.destroyed && !battle.ending && ['busy', 'substitutePlace'].includes(battle.mode)) {
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      if (battle.destroyed || battle.ending) return;
      if (!modal.hidden) {
        modal.hidden = true;
        modal.replaceChildren();
        closeTactics();
      }
      if (!withReplay(() => replayAction(message))) win();
    }).catch(win);
  }
  const debugReady = () => !online && !battle.destroyed && manualTurn() && battle.mode !== 'busy' && modal.hidden;
  registerDebug?.({
    ready: debugReady,
    inspect: () => ({
      stageId: stage.id ?? null, mapId: stage.mapId, free: Boolean(stage.free), hotseatPvp, localSide: online?.side, arena, round: battle.round,
      phase: battle.phase, mode: battle.mode, mapReady: mapImg.complete && mapImg.naturalWidth > 0,
      ...(mapData.route && {route:structuredClone({...mapData.route,width:mapData.width,height:mapData.height}),
        ...(squadOrders && {orders:{planning,step:structuredClone(preview?.step),watchFace,
          guards:battle.units.filter(u=>activeWatch(battle,u)).map(u=>u.id),
          pincer:structuredClone(battle.prediction?.pincer),posts:controlPosts(battle)}}),
        impact:structuredClone(battle.mode==='target' ? battle.prediction?.impact : null),
        impactSpots:battle.mode==='move'?structuredClone(impactSpots):[],
        lastImpact:structuredClone(battle.lastImpact)}),
      ...(stage.tactical ? {tactical:structuredClone(battle.tactical)} : {}),
      puppetsDisabled: battle.puppetsDisabled,
      ...(stage.exam ? {exam: {...structuredClone({...battle.exam,warning:visibleExamWarning(battle)}), positions: examPositions(battle), action: currentExamStep(battle)?.action}} : {}),
      ...(stage.id === 47 ? { duel: battle.units.filter(unit => unit.aiType === 'yoroi').map(unit => ({
        grabCells: structuredClone(unit.grabCells ?? []), grabKind: unit.grabKind ?? 'straight', openRound: unit.openRound, countered: Boolean(unit.counteredGrab),
      }))[0] } : {}),
      activeUnitId: battle.activeUnit?.id ?? null, cursor: { ...battle.cursor },
      cells: battle.highlightCells.map(({ x, y }) => ({ x, y })),
      units: battle.units.map(({ id, actorId, visualActorId, side, level, x, y, facing, hp, maxHp, chakra, maxChakra, battleForm, awakeningReady,
        darknessUntil,waterWallUntil,guardUntil,size,coatUntil,isClone, cloneKind, ownerId, disguiseTurns, disguisedAsEnemy, preparedDefense, moved, ended, fixed, aiType, isTarget,
        poison, defenseDown, statDown, bound, attackBuff, defenseBuff, defensiveOnly, gateStage, gateTurns, leePromiseUsed, skills, gear, fourLegTurns, wolfTurns, mergedDog, insectTrace, scentMark, insectSeal, insectLure }) => ({
        id, actorId, visualActorId, side, level, x, y, facing, hp, maxHp, chakra, maxChakra, battleForm, awakeningReady, isClone, cloneKind,
        fourLegTurns,wolfTurns,mergedDogId:mergedDog?.id,insectTrace,scentMark,insectSeal,insectLure,
        darknessUntil,waterWallUntil,guardUntil,size,coatUntil,ownerId, disguiseTurns, disguisedAsEnemy, preparedDefense, substituteReady: preparedDefense === 'substitute', moved, ended, fixed, aiType, isTarget,
        poison: poison && { ...poison }, defenseDown: defenseDown && { ...defenseDown }, bound: bound && { ...bound },
        statDown: statDown && { ...statDown }, defensiveOnly, gateStage, gateTurns, leePromiseUsed,
        attackBuff: attackBuff && { ...attackBuff }, defenseBuff: defenseBuff && { ...defenseBuff }, skills: [...skills], gear: [...gear],
      })),
      fieldEffects: battle.fieldEffects.map(({ kind, x, y, expires }) => ({ kind, x, y, remaining: expires - battle.round })),
      chests: battle.chests.map(({ x, y, opened, isPuppetSwitch }) => ({ x, y, opened, ...(isPuppetSwitch ? { isPuppetSwitch } : {}) })),
      roundEvents: [...battle.roundEventsShown],
      camera: { x: battle.cameraX, y: battle.cameraY, width: viewW, height: viewH, tileWidth: TILE_W, tileHeight: TILE_H },
    }),
    victory: () => hotseatPvp ? finishHotseat(battle.phase === 'player' ? 1 : 2) : finishVictory(),
    refill: () => {
      for (const unit of battle.units.filter(u => u.side === 'player' && u.hp > 0)) {
        unit.hp = unit.maxHp;
        unit.chakra = unit.maxChakra;
      }
      renderOverlay();
    },
    lowHp: async () => {
      for (const unit of battle.units.filter(u => u.side === 'player' && u.hp > 0)) {
        unit.hp = Math.max(1, Math.floor(unit.maxHp * .05));
      }
      const mode = battle.mode;
      battle.mode = 'busy';
      renderOverlay();
      try {
        await triggerCrisisPassives();
      } finally {
        if (!battle.destroyed) {
          battle.mode = mode;
          renderOverlay();
        }
      }
    },
    weaken: () => {
      for (const unit of battle.units.filter(u => u.side === 'enemy' && u.hp > 0)) unit.hp = 1;
      renderOverlay();
    },
    setPartyLevel: () => {
      for (const unit of battle.units.filter(u => u.side === 'player' && !u.isClone)) {
        const member = gameState.party.find(m => m.actorId === unit.actorId);
        if (!member || stage.free) continue;
        const stats = computeStatsAtLevel(ACTORS[unit.actorId], member.level, member.attrRanks);
        unit.level = member.level;
        unit.stats = stats;
        unit.maxHp = stats.hp;
        unit.maxChakra = stats.chakra;
        unit.hp = Math.min(unit.hp, unit.maxHp);
        unit.chakra = Math.min(unit.chakra, unit.maxChakra);
        unit.skills = deployedSkills(stage,unit.actorId,member.learnedSkills);
        if (stage.tactical?.kit) unit.skills=[...new Set([...unit.skills,...stage.tactical.kit.skills])];
        if (unit.battleForm) unit.stats.attack+=stage.tactical?.awakenings?.[unit.id]?.attackBonus ?? 0;
        syncAwakeningSkills(battle,unit);
        unit.skillRanks = { ...member.skillRanks };
      }
      if (stage.exam && !stage.tactical) applyEncounterSkills(battle);
      renderOverlay();
    },
  });
  window.addEventListener('keydown', battlefieldKey, true);
  if (resume && stage.tactical && battleOutcome(battle)) checkBattleEnd();
  else if (resume && stage.tactical && !resume.tactical) {
    const savedMode=battle.mode;
    battle.mode='busy';
    showTacticalPhases().then(()=>{
      if (!battle.destroyed && !checkBattleEnd()) { battle.mode=savedMode; renderOverlay(); }
    });
  } else if (resume) renderOverlay();
  else beginPhase('player', true).then(() => {
    if (!battle.destroyed && !battle.ending && !battle.tactical?.resolving) {
      battle.mode = 'browse';
      renderOverlay();
    }
  });
  const stopOnline = online?.listen(onOnlineMessage);
  return () => {
    stopOnline?.();
    online?.close();
    registerDebug?.(null);
    window.removeEventListener('keydown',battlefieldKey,true);
    battle.destroyed = true;
    if (!resultDelivered) audio.leaveBattle();
    closeRoundStory?.();
    closeTactics();
    battle.substitutePending?.resolve(null);
    battle.substitutePending = null;
    modal.hidden = true;
    modal.replaceChildren();
    cancelAnimationFrame(battle.rafId);
    canvas.onclick = null;
    canvas.oncontextmenu = null;
    canvas.onpointerdown = null;
    canvas.onpointermove = null;
    canvas.onpointerup = null;
    canvas.onpointercancel = null;
    canvas.removeEventListener('touchend', finishCanvasTouch);
    canvas.onwheel = null;
    canvas.style.cursor = 'default';
  };
}
