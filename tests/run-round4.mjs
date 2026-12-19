import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { withRound4Page } from './browser-runtime.mjs';
import { checkSpriteInk } from './regression-model-ink.mjs';
import { checkSignatureArtwork } from './regression-signatures.mjs';
import { checkPartOneCombat } from './regression-part-one-combat.mjs';
import { checkStoryComics } from './regression-story-cg.mjs';
import { checkSandRescue } from './browser-sand-rescue.mjs';
import { runAudioScenarios } from './regression-audio.mjs';
import { checkLegacyCampaignMenu } from './regression-campaign-migration.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const desktop = {width:1024,height:768};
const began = Date.now();

async function runNode(...args) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {cwd:root,stdio:'inherit'});
    child.on('error', reject);
    child.on('exit', (code, signal) => code === 0 ? resolve() :
      reject(new Error(args.join(' ') + ' exited with ' + (signal ?? code))));
  });
}

const nodeTests = [];
for (const name of (await readdir(new URL('./', import.meta.url))).sort()) {
  if (!name.endsWith('.mjs')) continue;
  const body = await readFile(new URL(name, import.meta.url), 'utf8');
  if (/from\s+['"]node:test['"]/.test(body)) nodeTests.push('tests/' + name);
}
await runNode('tests/regression.mjs', '--static');
await runNode('--test', '--test-reporter=spec', ...nodeTests);
for (const attackProof of [false,true]) {
  await withRound4Page(desktop, async(page,url)=>{
    await checkSandRescue(page,url,undefined,{attackProof});
    console.log('PASS ID61 解除砂缚后'+(attackProof?'普攻击中':'移动治疗、南撤获胜'));
  });
}
for (const name of ['browser-round4-campaign','regression-round4-combat','browser-round4-roster']) {
  await runNode('tests/' + name + '.mjs');
}

for (const [label,check] of [
  ['模型描边',checkSpriteInk], ['特写实绘',checkSignatureArtwork],
  ['第一部实战',checkPartOneCombat], ['剧情漫画',checkStoryComics], ['旧档迁移',checkLegacyCampaignMenu],
]) {
  await withRound4Page(desktop, async (page,url) => {
    await page.goto(url);
    console.log('PASS', label, await check(page,url));
  });
}
await withRound4Page(desktop, async (page,url) => {
  await page.goto(url+'/?trial=75');
  await page.locator('#btn-sound').click();
  await page.locator('#btn-sound').click();
  await runAudioScenarios(page, async (name, check) => {
    await check();
    console.log('PASS', name);
  });
});
console.log('Round 4 PASS ·', nodeTests.length, '个 node:test 文件 ·',
  Math.round((Date.now()-began)/1000), '秒 · 浏览器 console.error / pageerror / HTTP 错误均为 0');
