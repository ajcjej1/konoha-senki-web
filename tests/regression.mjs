import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { loadPlaywright, installedBrowser, openServer } from './browser-runtime.mjs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAssets, checkBattleAssetManifest, checkData, checkUIAssets } from './regression-data.mjs';
import { playExamCampaign } from './regression-exam-campaign.mjs';
import { checkBatchObjectives } from './regression-batch-a.mjs';
import { checkRound3Campaign } from './regression-round3.mjs';
import { checkHotelRules } from './regression-round3-hotel.mjs';
import { checkPursuitRules } from './regression-round3-pursuit.mjs';
import { checkRound3Finale } from './regression-round3-finale.mjs';
import { checkSummonCombat } from './regression-summons.mjs';
import { runPreliminary } from './regression-preliminary.mjs';
import { runScenarios } from './regression-browser.mjs';
import { checkCombatRuleData } from './regression-battle-rules.mjs';
import { checkCampaignDamage } from './regression-campaign-damage.mjs';
import { checkAwakeningHealth } from './regression-awakening-health.mjs';
import { checkStoryDamage, checkLateCombatMenus } from './regression-story-damage.mjs';
import { checkKibaTechniques } from './regression-kiba-techniques.mjs';
import { checkKibaMelee } from './regression-kiba-duel.mjs';
import { checkTacticalCampaign } from './regression-tactical.mjs';
import { checkInvasionChapters, checkInvasionRules } from './regression-invasion.mjs';
import {captureBattleGallery,writeBattleGalleryIndex} from './regression-visual-gallery.mjs';
import {checkValleyClones} from './regression-valley-clones.mjs';
import {captureAllSkills} from './regression-skill-gallery.mjs';
import {captureModelGallery} from './regression-model-gallery.mjs';
import { checkBattleAudioFiles } from './regression-audio.mjs';
import { checkEnemyAiData } from './regression-enemy-ai.mjs';
import { checkSignatureData } from './regression-signatures.mjs';
import { checkFinaleData } from './regression-finale.mjs';
import { checkChoreography } from './regression-choreography.mjs';
import { checkBasicActions } from './regression-basic-actions.mjs';
import { checkStoryComics } from './regression-story-cg.mjs';
import { checkBeastInsect } from './regression-beast-insect.mjs';
import { checkPartOneCombat } from './regression-part-one-combat.mjs';
import { checkOnlineAndPolishData, runOnlineAndPolish } from './regression-online-and-polish.mjs';
import { checkMigrationRules, checkLegacyCampaignMenu } from './regression-campaign-migration.mjs';
import { checkPractice19, runPractice19 } from './regression-practice19.mjs';
import { checkStory20, runStory20 } from './regression-story20.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const argv = process.argv.slice(2);
const portArg = argv.find(arg => arg.startsWith('--port='));
const port = Number(portArg?.slice(7) ?? 0);
const staticOnly = argv.includes('--static');
const galleryPath = argv.find(arg=>arg.startsWith('--visual-gallery='))?.slice('--visual-gallery='.length);
const skillGalleryPath=argv.find(arg=>arg.startsWith('--skill-gallery='))?.slice('--skill-gallery='.length);
const modelGalleryPath=argv.find(arg=>arg.startsWith('--model-gallery='))?.slice('--model-gallery='.length);
const started = performance.now();
const results = [];

async function check(name, test) {
  const start = performance.now();
  try {
    const notes = await test();
    results.push(true);
    console.log('PASS  ' + name + ' [' + elapsed(start) + ']' + (notes ? '  ' + notes : ''));
    return true;
  } catch (error) {
    results.push(false);
    console.error('FAIL  ' + name + ' [' + elapsed(start) + ']\n' + (error.stack ?? error));
    return false;
  }
}

function elapsed(time) {
  return ((performance.now() - time) / 1000).toFixed(2) + ' s';
}

async function checkVisualGallery(context,url,folder) {
  const page=await context.newPage();
  let clones;
  try {
    const records=await captureBattleGallery(page,url,folder);
    await page.clock.resume();
    await page.close();
    clones=await context.newPage();
    records.push(await checkValleyClones(clones,url,folder));
    await writeBattleGalleryIndex(folder,records);
    return records.length+' 组，'+records.reduce((total,r)=>total+Object.keys(r.files).length,0)+' 张实际画面';
  } finally {if(!page.isClosed())await page.close();await clones?.close();}
}

async function checkSkillGallery(context,url,folder){
  const page=await context.newPage();
  try{
    const records=await captureAllSkills(page,url,folder);
    const highlights=records.reduce((n,r)=>n+Object.keys(r.keyFrames).length,0);
    return new Set(records.map(r=>r.id)).size+' 招，'+records.length+' 组施术者，'+records.length*2+' 张施术与发动，'+highlights+' 张重点关键帧';
  } finally{await page.close();}
}

async function checkModelGallery(context,url,folder){
  const page=await context.newPage();
  try{return (await captureModelGallery(page,url,folder)).length+' 个模型姿态与原版鸣人同场，含逐帧脚影、墨边和近战层序';}
  finally{await page.close();}
}
if (argv.some(arg => arg !== '--static' && !arg.startsWith('--port=') && !arg.startsWith('--visual-gallery=') && !arg.startsWith('--skill-gallery=') && !arg.startsWith('--model-gallery=')) || !Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('用法：node tests/regression.mjs [--static] [--port=端口] [--visual-gallery=截图目录] [--skill-gallery=全技能截图目录] [--model-gallery=全模型截图目录]');
  process.exitCode = 2;
} else if(galleryPath||skillGalleryPath||modelGalleryPath) {
  const ok=await check(modelGalleryPath?'全模型及姿态与原版鸣人同场':skillGalleryPath?'全技能真实施术与发动截图':'战斗舞台、棋盘与觉醒分身的实际截图',async()=>{
    const web=await openServer(port),{chromium}=loadPlaywright();
    let browser;
    try {
      browser=await chromium.launch({executablePath:installedBrowser(chromium),headless:true,args:['--mute-audio']});
      const context=await browser.newContext({viewport:{width:950,height:720},deviceScaleFactor:1});
      if(modelGalleryPath)return await checkModelGallery(context,web.url,resolve(modelGalleryPath));
      return skillGalleryPath?await checkSkillGallery(context,web.url,resolve(skillGalleryPath)):await checkVisualGallery(context,web.url,resolve(galleryPath));
    } finally {await browser?.close();web.server?.close();}
  });
  if(!ok)process.exitCode=1;
} else {
  await check('Round 2B 胜负、旧接力、治疗与主线迁移', checkMigrationRules);
  await check('旅馆视线、水球修行、螺旋丸护卫与三忍胜负',checkHotelRules);
  await check('夺还小队土墙、药丸、分体与援军',checkPursuitRules);
  await check('屋顶、村口、骨林与终末初战的攻防判定',checkRound3Finale);
  await check('四紫炎阵地形封印及水道撤退线',checkInvasionRules);
  await check('静态资源引用', () => checkAssets(root));
  await check('战斗图集清单、尺寸及 9 种地形映射', () => checkBattleAssetManifest(root));
  await check('第 9 包 UI 图集清单及尺寸', () => checkUIAssets(root));
  await check('68 关及扩展数据完整性', () => checkData(root));
  await check('全量扩展技能的特写与战斗动作绑定', checkChoreography);
  await check('同模型支援、四向朝向及十字范围规则', checkCombatRuleData);
  await check('第 36–66 关同级正面攻击与通灵兽伤害', checkCampaignDamage);
  await check('九场中忍考试战棋的机制胜利与高血量首领', checkBatchObjectives);
  await check('终末之谷等级与伤害、咒印二阶血线和旧战术中断档', checkAwakeningHealth);
  await check('OST 与原版音效文件、技能音效路由和 68 关双曲映射', () => checkBattleAudioFiles(root));
  await check('第 14 包固定敌人、分身、逃跑、开关与主动技能配置', checkEnemyAiData);
  await check('第 15 包全角色专属技能、解锁与奥义映射', checkSignatureData);
  await check('第 17 包本地贴图、经验、回复、印差和毒烟弹规则', () => checkFinaleData(root));
  await check('第 18 包自由等级、忍识卡、连携、修炼与邀请码编解码', checkOnlineAndPolishData);

  await check('第 19 包 17 种素材、忍具效果、21 张卡与 5 关坐标', () => checkPractice19(root));
  await check('第 20 包专属说明、死亡森林剧情、本地素材与小李招式', () => checkStory20(root));

  if (!staticOnly) {
    let web;
    let context;
    let launchOnline;
    let profile;
    let phase = '启动';
    const errors = { console: [], page: [], http: [] };
    try {
      const ready = await check('启动临时服务与无头浏览器', async () => {
        web = await openServer(port);
        const index = await fetch(web.url, { signal: AbortSignal.timeout(3000) });
        assert(index.ok && (await index.text()).includes('id="game-canvas"'), '临时静态服务未返回游戏入口');
        const { chromium } = loadPlaywright();
        const browser = installedBrowser(chromium);
        assert(browser, '找不到本机 Chrome、Edge 或 Playwright Chromium，可用 CHROME_BIN 指定路径');
        profile = mkdtempSync(join(tmpdir(), 'konoha-regression-'));
        const offlineBrowserOptions = {
          executablePath: browser, headless: true, viewport: { width: 1000, height: 800 },
          args: ['--disable-background-networking', '--no-first-run', '--mute-audio', '--no-proxy-server',
            '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
            '--autoplay-policy=no-user-gesture-required'],
        };
        context = await chromium.launchPersistentContext(profile, offlineBrowserOptions);
        const { viewport, ...browserOptions } = offlineBrowserOptions;
        launchOnline = () => chromium.launch(browserOptions);
        await context.route('**/*', route => new URL(route.request().url()).origin === web.url
          ? route.continue() : route.abort());
        return web.url;
      });
      if (ready) {
        const page = context.pages()[0] ?? await context.newPage();
        page.setDefaultTimeout(3000);
        const watchPage = tab => tab.on('pageerror', error => errors.page.push(phase + ' → ' + (error.stack || error.message)));
        function watchContext(observed) {
          observed.pages().forEach(watchPage);
          observed.on('page', watchPage);
          observed.on('console', message => {
            if (message.type() !== 'error') return;
            errors.console.push(phase + ' → ' + message.text() + ' (' + message.location().url + ')');
          });
          observed.on('response', response => {
            if (response.status() < 400) return;
            errors.http.push(phase + ' → ' + response.status() + ' ' + response.url());
          });
          return observed;
        }
        watchContext(context);
        const scenario = (name, test) => {
          phase = name;
          return check(name, test);
        };
        await scenario('屋顶双封印、五人实战与水道单双路线',()=>checkInvasionChapters(context,web.url));
        await scenario('旧据点与旧简报穿过两处插章',async()=>{
          const saves=await context.newPage();
          try {return await checkLegacyCampaignMenu(saves,web.url);} finally {await saves.close();}
        });
        await scenario('全员普攻、道具及被动不播奥义，四位下忍从棋盘出拳',async()=>{
          // Playwright's paused clock applies to every page in its browser context.
          const browser=await launchOnline();
          try {
            const isolated=watchContext(await browser.newContext({viewport:{width:1000,height:800}}));
            return await checkBasicActions(await isolated.newPage(),web.url);
          } finally {await browser.close();}
        });
        await scenario('剧情漫画在桌面及手机逐句切换，三名砂忍分场救援',async()=>{
          const story=await context.newPage();
          try{return await checkStoryComics(story,web.url);}finally{await story.close();}
        });
        await scenario('牙与赤丸合体、虫分身反咬及按章节部署技能',async()=>{
          const fight=await context.newPage();
          try{return await checkBeastInsect(fight,web.url);}finally{await fight.close();}
        });
        await scenario('第一部角色的连携前置、药丸蝶化、卸重开门与防反',async()=>{
          const fight=await context.newPage();
          try{return await checkPartOneCombat(fight,web.url);}finally{await fight.close();}
        });
        await scenario('六招三阶段、十位敌友同框、分身觉醒与读档',async()=>{
          const folder=mkdtempSync(join(tmpdir(),'konoha-art-regression-'));
          const galleryBrowser=await launchOnline();
          try {return await checkVisualGallery(watchContext(await galleryBrowser.newContext({viewport:{width:950,height:720}})),web.url,folder);}
          finally {await galleryBrowser.close();rmSync(folder,{recursive:true,force:true});}
        });
        await scenario('剧情、自由对战、预览和派生技能逐招实绘',async()=>{
          const folder=mkdtempSync(join(tmpdir(),'konoha-skill-regression-')),browser=await launchOnline();
          try{return await checkSkillGallery(watchContext(await browser.newContext({viewport:{width:950,height:720}})),web.url,folder);}
          finally{await browser.close();rmSync(folder,{recursive:true,force:true});}
        });
        await scenario('全部角色逐帧身高、脚影、GBA描边与近战层序',async()=>{
          const folder=mkdtempSync(join(tmpdir(),'konoha-model-regression-')),browser=await launchOnline();
          try{return await checkModelGallery(watchContext(await browser.newContext({viewport:{width:950,height:720}})),web.url,folder);}
          finally{await browser.close();rmSync(folder,{recursive:true,force:true});}
        });
        await runScenarios(page, web.url, scenario);
        await runPractice19(page, web.url, scenario);
        await runStory20(page, web.url, scenario);
        await runPreliminary(page, web.url, scenario);
        await scenario('通灵兽独立行动、存档与敌我技能特写',async()=>{
          const summonPage=await context.newPage();
          try { await checkSummonCombat(summonPage,web.url); } finally { await summonPage.close(); }
        });
        await scenario('中忍考试 48～62 连续战斗、接力、存读档及十回合奖励', async () => {
          const stages = await playExamCampaign(page, web.url, {checkpoints: true});
          const [rear]=await playExamCampaign(page,web.url,{start:58,end:58,profile:'legacyRear'});
          const [squad]=await playExamCampaign(page,web.url,{start:58,end:58,profile:'rear'});
          assert.equal(squad.round,8,'新编四人小队可选择坚守岔口');
          assert.equal(rear.round,8,'旧接力档应由鹿丸守到第8回合');
          return stages.map(s => s.id + '/' + s.round).join(' ')+'；旧断后档 '+rear.round+' 回合';
        });
        await scenario('四场战术关无暴击、左右绕行、待机惩罚及旧档恢复',()=>checkTacticalCampaign(context,web.url));
        await scenario('Round 3A 十三关无暴击实战、原地待机败北与水球修行跳过',()=>checkRound3Campaign(context,web.url));
        await scenario('鸣人对牙 · 四脚之术、兽人分身与牙通牙', async () => {
          const fight = await context.newPage();
          try { await checkKibaTechniques(fight, web.url); } finally { await fight.close(); }
        });
        await scenario('鸣人对牙 · 三人同形的选敌、误击与解除', async () => {
          const fight = await context.newPage();
          try { await checkKibaMelee(fight, web.url); } finally { await fight.close(); }
        });
        await scenario('多段预警、剧情封穴与后期普通技能的实际扣血', async () => {
          const damagePage = await context.newPage();
          try {
            await playExamCampaign(damagePage, web.url, {start:55, end:55, profile:'stand'});
            await checkStoryDamage(damagePage, web.url, 70);
            await checkLateCombatMenus(damagePage, web.url);
          } finally { await damagePage.close(); }
        });
        await check('浏览器错误与 HTTP 状态', async () => {
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          assert.equal(errors.console.length + errors.page.length + errors.http.length, 0,
            [...errors.console, ...errors.page, ...errors.http].join('\n'));
          return 'console.error=0，pageerror=0，HTTP 404=0，其他 HTTP 错误=0';
        });
        // The two online clients use their own browser. Release the long-lived
        // campaign renderer and decoded art before starting both clients.
        await context.close();
        context = null;
        const onlineBrowser = await launchOnline();
        try {
          await runOnlineAndPolish({ browser: onlineBrowser, root, staticUrl: web.url, check });
        } finally { await onlineBrowser.close(); }
      }
    } finally {
      try {
        await context?.close();
      } finally {
        if (web?.server) await new Promise(resolve => {
          web.server.close(resolve);
          web.server.closeAllConnections();
        });
        if (profile) rmSync(profile, { recursive: true, maxRetries: 4, retryDelay: 100 });
      }
    }
  }
  const failed = results.filter(ok => !ok).length;
  console.log('\n总计 ' + results.length + ' 项，' + (results.length - failed) + ' PASS，' + failed + ' FAIL，耗时 ' + elapsed(started));
  if (failed) process.exitCode = 1;
}
