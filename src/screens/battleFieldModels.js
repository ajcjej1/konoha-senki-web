import { drawStrip } from './battleAssets.js';
import { VFX_STRIPS } from '../data/battleAssetManifest.js';

function pixel(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function shape(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function turnBadge(ctx, remaining, border, face, shadow) {
  pixel(ctx, shadow, 24, 7, 8, 9);
  pixel(ctx, border, 25, 7, 6, 1);
  pixel(ctx, border, 25, 15, 6, 1);
  pixel(ctx, border, 24, 8, 1, 7);
  pixel(ctx, border, 31, 8, 1, 7);
  pixel(ctx, face, 25, 8, 6, 7);
  ctx.fillStyle = '#fffce9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 7px monospace';
  ctx.fillText(String(remaining), 28, 14);
}

function paperTag(ctx, now, urgent) {
  const pulse = .5 + .5 * Math.sin(now * (urgent ? .016 : .006));
  ctx.save();
  ctx.globalAlpha *= .14 + pulse * .37;
  pixel(ctx, '#ff4033', 4, 4, 20, 11);
  pixel(ctx, '#ed6340', 2, 7, 26, 8);
  ctx.restore();

  pixel(ctx, '#603225', 5, 5, 17, 10);
  pixel(ctx, '#492723', 3, 7, 22, 7);
  pixel(ctx, '#b47343', 4, 7, 20, 6);
  pixel(ctx, '#f4dca0', 6, 6, 16, 8);
  pixel(ctx, '#fff0bd', 7, 7, 14, 6);
  pixel(ctx, '#a03535', 5, 6, 2, 8);
  pixel(ctx, '#8d2928', 21, 6, 2, 8);
  pixel(ctx, '#e08657', 5, 7, 1, 5);
  pixel(ctx, '#962c2c', 7, 6, 14, 1);
  pixel(ctx, '#9c4335', 7, 13, 13, 1);
  ctx.fillStyle = '#241613';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 8px "Microsoft YaHei", sans-serif';
  ctx.fillText('爆', 14, 13);
}

function barrierWall(ctx, now) {
  shape(ctx, [[2, 12], [17, 6], [30, 11], [15, 16]], '#137a9f52', '#b5faff');
  shape(ctx, [[3, 10], [3, -7], [16, -12], [29, -7], [29, 10], [16, 15]],
    '#24a1d261', '#6ccdea');
  shape(ctx, [[3, -7], [16, -12], [29, -7], [16, -3]], '#aaf8ff42', '#bdfdff');
  shape(ctx, [[7, 9], [7, -6], [16, -10], [25, -6], [25, 9], [16, 13]],
    '#0877be36', '#8ae5f1');
  shape(ctx, [[16, -7], [22, 1], [16, 9], [10, 1]], '#c9feff45', '#d6ffff');
  shape(ctx, [[16, -3], [19, 1], [16, 5], [13, 1]], '#e4ffff', '#75dff9');
  const scan = Math.floor(now / 85) % 13;
  pixel(ctx, '#9cf4ff8c', 4, 8 - scan, 24, 1);
  pixel(ctx, '#abf8ffd9', 3, -6, 2, 15);
  pixel(ctx, '#abf8ffd9', 27, -6, 2, 15);
}

export function drawFieldModel(ctx, kind, x, y, remaining, phase, now, placedAt = now) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'barrier') {
    barrierWall(ctx, now);
    turnBadge(ctx, remaining, '#b0f8ff', '#1a4863', '#102939');
  } else {
    const urgent = remaining <= 1 && phase === 'enemy';
    const age = Math.max(0, now - placedAt);
    const entrance = age < 240;
    const beat = (age - 240) / (urgent ? 480 : 900);
    const progress = entrance ? age / 240 : .5 - Math.cos(beat * Math.PI * 2) * .5;
    const last = VFX_STRIPS.ground_tag.frames - 1;
    const base = entrance ? { last: 3 } : { first: last };
    if (!drawStrip(ctx, 'ground_tag', progress, 14, 0, .63, base)) {
      paperTag(ctx, now, urgent);
    } else if (!entrance) {
      ctx.save();
      ctx.globalAlpha *= .22 + progress * .42;
      drawStrip(ctx, 'ground_tag', progress, 14, 0, .63, { first: 4, last: last - 1 });
      ctx.restore();
    }
    turnBadge(ctx, remaining, '#f0b76c', '#67382b', '#381f20');
  }
  ctx.restore();
}

export function drawWaterPrison(ctx, x, y, now) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  for (let row = -25; row <= 25; row++) {
    const radius = Math.round(21 * Math.sqrt(1 - (row / 26) ** 2));
    pixel(ctx, row < 0 ? '#4bbaf04f' : '#1772ad58', -radius, row, radius * 2 + 1, 1);
    pixel(ctx, row < 5 ? '#aeefff' : '#71d9f4bb', -radius, row, 1, 1);
    pixel(ctx, row < 0 ? '#74d7f4d9' : '#9ff4ffe0', radius, row, 1, 1);
    if (row >= 17) pixel(ctx, '#6cbce655', -radius + 1, row, radius * 2 - 1, 1);
  }
  for (let dx = -15; dx <= 15; dx++) {
    const wave = Math.sin(now * .004 + dx * .26);
    const lineY = -13 + Math.round(wave * 2 - (1 - (dx / 15) ** 2) * 4);
    pixel(ctx, '#c7f8ffad', dx, lineY, 1, 1);
    if (dx % 3 !== 0) pixel(ctx, '#87deff8c', dx, 16 + wave * 2, 1, 1);
  }
  for (let i = 0; i < 7; i++) {
    const rise = (now * (.012 + i % 3 * .003) + i * 7) % 36;
    const bubbleX = -13 + i * 4 + Math.sin(now * .002 + i) * 2;
    const bubbleY = 18 - rise;
    const color = rise > 28 ? '#caf6ffa6' : '#dbfaff';
    pixel(ctx, color, bubbleX, bubbleY, i % 3 === 0 ? 2 : 1, 1);
    if (i % 3 === 0) pixel(ctx, '#76d4f3aa', bubbleX - 1, bubbleY + 1, 3, 1);
  }
  ctx.restore();
}

