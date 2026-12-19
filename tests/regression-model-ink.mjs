import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';

export async function checkSpriteInk(page) {
  const directory = new URL('../assets/art/models/', import.meta.url);
  const names = (await readdir(directory)).filter(name => name.endsWith('.png'));
  const audit = await page.evaluate(async files => {
    const { MODEL_ACTIONS, MODEL_POSES } = await import('/src/data/modelPoseMetrics.js');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    const failures = [];
    let frames = 0;
    for (const file of files) {
      const img = new Image();
      img.src = '/assets/art/models/' + file;
      await img.decode();
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img,0,0);
      const {data} = ctx.getImageData(0,0,canvas.width,canvas.height);
      const key = file.slice(0,-4);
      let cuts;
      if (key.startsWith('actions-')) {
        const seen = new Set();
        cuts = Object.values(MODEL_ACTIONS[key.slice(8)]).filter(([x]) => {
          if (seen.has(x)) return false;
          seen.add(x);
          return true;
        });
      } else {
        const count = MODEL_POSES[key]?.length ?? 1;
        const w = canvas.width/count;
        cuts = Array.from({length:count},(_,i) => [i*w,w,canvas.height]);
      }
      let partial = 0, lightEdge = 0;
      for (const [left,width,height] of cuts) {
        frames++;
        const right = left+width;
        for (let y=0; y<height; y++) for (let x=left; x<right; x++) {
          const i = 4*(y*canvas.width+x);
          if (!data[i+3]) continue;
          if (data[i+3] !== 255) partial++;
          const stride = 4*canvas.width;
          const edge = x===left || y===0 || x===right-1 || y===height-1 ||
            !data[i-4+3] || !data[i+4+3] || !data[i-stride+3] || !data[i+stride+3];
          if (edge) {
            const [r,g,b]=data.subarray(i,i+3);
            const legacy=[8,32].includes(r) && r===g && g===b;
            const costumeInk=/^(?:actions-)?(?:hiruzen|enma|hashirama|tobirama|asuma|kurenai)$/.test(key) &&
              Math.min(r,g,b)>=12 && Math.max(r,g,b)<=34 && Math.max(r,g,b)-Math.min(r,g,b)<=14;
            if (!legacy && !costumeInk) lightEdge++;
          }
        }
      }
      if (partial || lightEdge) failures.push({file,partial,lightEdge});
    }
    return {frames,failures};
  }, names);
  assert.deepEqual(audit.failures, [], '实图中出现半透明或偏离原版两档描边色的像素');
  return {files:names.length,frames:audit.frames};
}
