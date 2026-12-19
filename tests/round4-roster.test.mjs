import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTORS } from '../src/data/actors.js';
import { customFreeBattle } from '../src/data/customPlay.js';
import { COMBAT_SHEETS } from '../src/data/battleAssetManifest.js';
import { MODEL_SHEETS, modelSheetKey } from '../src/data/directionalModels.js';
import { ACTION_SHEETS } from '../src/data/modelPoseMetrics.js';
import { fighterPreview } from '../src/screens/optionalModes.js';
import { profileArt } from '../src/screens/actorArt.js';
import { previewCaster, previewAppearance } from '../src/data/previewFighters.js';

const added = [70,71,72,73,74,75,76,77,78,79,88,89,90,91,92,93];

test('46 位选手均有有效侧身帧，赤胴铠使用场地图第七帧', () => {
  assert.equal(customFreeBattle.roster.length, 46);
  for (const {actorId} of customFreeBattle.roster) {
    const frame = fighterPreview(actorId);
    assert.equal(frame.src, COMBAT_SHEETS[actorId]?.src ?? MODEL_SHEETS[actorId] ?? ACTORS[actorId].sprite);
    assert.equal(frame.column, added.includes(actorId) ? 2 : actorId === 56 ? 6 : 0);
    const png = readFileSync(new URL('../' + frame.src, import.meta.url));
    assert.equal(png.readUInt32BE(16) % frame.frames, 0);
    assert(png.readUInt32BE(20) > 0 && frame.column < frame.frames);
    assert.equal(typeof frame.facesLeft, 'boolean');
  }
});

test('16 位新增人物有独立介绍和与自身匹配的动作立绘，牙的说明包括赤丸和牙狼牙', () => {
  assert.equal(new Set(added.map(id => ACTORS[id].title)).size, 16);
  assert.equal(new Set(added.map(id => ACTORS[id].bio)).size, 16);
  for (const id of added) {
    const actor = ACTORS[id];
    assert.notEqual(actor.title, actor.name);
    assert(actor.bio.length > 30);
    const actionSheet = ACTION_SHEETS[modelSheetKey(MODEL_SHEETS[id])];
    assert(profileArt(actor).includes(`src="${actionSheet}"`));
  }
  for (const word of ['赤丸', '双头狼', '牙狼牙']) assert(ACTORS[8].bio.includes(word));
});

test('F9 专属技能、共享技能以及合体、解体与咒印形态匹配', () => {
  for (const [id, expected] of [
    ['fire_dragon_flame',88], ['tree_bind',93], ['insect_sphere',9], ['two_headed_wolf',8],
    ['wolf_fang',8], ['clematis',79], ['bracken',79],
  ]) assert.equal(previewCaster({id}, 1), expected);
  assert.equal(previewCaster({id:'combo'}, 93), 93);
  for (const id of [1,7]) assert.equal(previewCaster({id:'kancho'}, id), id);
  assert.equal(previewCaster({id:'chidori'}, 1), 7);
  for (const id of [74,75,76,77,79]) {
    assert.equal(previewCaster({id:'sound_seal_two'}, id), id);
    assert.equal(previewAppearance('sound_seal_two', id).nextForm, 'curse-' + id);
  }
  assert.equal(previewCaster({id:'sound_seal_two'}, 1), 79);
  assert.equal(previewAppearance('two_headed_wolf',8).partner, 87);
  assert.equal(previewAppearance('two_headed_wolf',8).nextForm, 'double-wolf');
  assert.equal(previewAppearance('wolf_fang',8).form, 'double-wolf');
  assert.equal(previewAppearance('release_wolf',8).nextActor, 8);
  assert.equal(previewAppearance('bracken',79).form, 'curse-79');
});
