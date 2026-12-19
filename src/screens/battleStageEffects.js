import { drawStrip } from './battleAssets.js';
import { drawWiredSenbon } from './kinEffects.js';
import { drawSoundEnemyEffect } from './soundEnemyEffects.js';
import {drawTechniqueBody,drawTechniqueContact} from './skillMotionEffects.js';
import {drawTechniqueAccent} from './techniqueAccents.js';
import {paintGroundShadow} from './stageSprite.js';
import { CASTER_X, FLOOR, TAU, clamp01, ease, segment } from './battleMotion.js';

function rect(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
}

// Scanline fill keeps rotating silhouettes and diagonals on the 240×160 pixel grid.
function poly(ctx, color, points) {
  const top = Math.ceil(Math.min(...points.map(point => point[1])));
  const bottom = Math.floor(Math.max(...points.map(point => point[1])));
  ctx.fillStyle = color;
  for (let y = top; y <= bottom; y++) {
    const row = y + .5;
    const intersections = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay <= row && row < by) || (by <= row && row < ay)) intersections.push(ax + (row - ay) * (bx - ax) / (by - ay));
    }
    intersections.sort((a, b) => a - b);
    for (let i = 0; i < intersections.length; i += 2) {
      const x = Math.floor(intersections[i] + .5);
      const end = Math.floor(intersections[i + 1] + .5);
      if (end > x) ctx.fillRect(x, y, end - x, 1);
    }
  }
}

function cloud(ctx, x, y, p, size, colors) {
  if (p < 0 || p >= 1) return;
  ctx.save();
  ctx.globalAlpha *= 1 - p * .88;
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.399;
    const drift = size * (.18 + p * (.6 + i % 5 * .09));
    const spread = Math.round(size * (1 - p * .63) * (.16 + i % 4 * .04));
    const px = x + Math.cos(angle) * drift;
    const py = y + Math.sin(angle) * drift * .55 - p * size * .36;
    rect(ctx, colors[i % colors.length], px - spread, py - spread + 2, spread * 2, spread);
    rect(ctx, colors[i % colors.length], px - spread + 2, py - spread, spread * 2 - 4, spread * 1.6);
  }
  ctx.restore();
}

function dust(ctx, x, y, p, size = 11) {
  cloud(ctx, x, y, p, size, ['#66593c', '#a78f59', '#d9c68a', '#f5ddb0']);
}

const blueLightning=['#187ac3','#70e8ff','#efffff'];
const curseLightning=['#aa80c1','#443051','#150f23'];
function electricLine(ctx, points, alpha,colors=blueLightning) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const length = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let point = 0; point <= length; point++) {
      const x = ax + (bx - ax) * point / length;
      const y = ay + (by - ay) * point / length;
      rect(ctx, colors[0], x - 1, y - 1, 3, 3);
      rect(ctx, colors[1], x, y, 2, 2);
      if (point % 2 === 0) rect(ctx, colors[2], x, y, 1, 1);
    }
  }
  ctx.restore();
}

function electricRush(ctx, hand, p, clock,colors) {
  if (p < .04 || p > .57) return;
  const beat = Math.floor(clock / 23);
  const strength = Math.min(1, segment(p, .04, .15) * 1.8, 1 - segment(p, .44, .57));
  for (let strand = 0; strand < 6; strand++) {
    const lean = strand < 2 ? 1 : -1;
    const points = Array.from({ length: 6 }, (_, i) => [
      hand.x + i * (3 + strand) * lean,
      hand.y + (i ? (strand - 2) * 4 + Math.sin(i * 2.6 + beat + strand * 3) * (3 + i * .6) : 0),
    ]);
    electricLine(ctx, points, strength * (.66 + strand % 3 * .13),colors);
  }
}

function electricImpact(ctx, x, y, age,colors) {
  if (age >= 285) return;
  const t = clamp01(age / 285);
  if (colors!==curseLightning) drawStrip(ctx, 'lightning', t, x, y - 5, 1.05);
  const beat = Math.floor(age / 22);
  const reach = 11 + 37 * Math.sqrt(t);
  const ring = Array.from({ length: 13 }, (_, i) => {
    const angle = i * TAU / 12 + .23;
    const radius = reach + Math.sin((i % 12) * 3 + beat) * (4 + 8 * t);
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * .78];
  });
  electricLine(ctx, ring, (1 - t) * .92,colors);
  for (let i = 0; i < 6; i++) {
    const [rx, ry] = ring[i * 2];
    electricLine(ctx, [[x, y], [(x + rx) / 2 + i % 3 * 4 - 4, (y + ry) / 2 - 6], [rx, ry]], (1 - t) ** 2,colors);
  }
  spark(ctx, x, y, t, colors===curseLightning?curseLightning:['#eaffff', '#8eecff', '#478edc'], 1.6);
}

export function drawMotionGround(ctx, motion, p, poses, impact) {
  if (motion.skillId==='heaven_kick' && impact && impact.age<340) {
    const t=clamp01(impact.age/340),root=poses.caster.anchors.heel??poses.caster.anchors.foot;
    const spread=6+42*Math.min(1,t*5);
    ctx.save();ctx.globalAlpha*=1-t;
    for(const direction of [-1,1]){
      const x=root.x,y=FLOOR;
      poly(ctx,'#3b2d24',[[x,y-1],[x+direction*spread*.45,y+1],[x+direction*spread*.68,y-2],[x+direction*spread,y+1],
        [x+direction*spread*.69,y],[x+direction*spread*.45,y+4],[x,y+2]]);
      for(let j=1;j<4;j++)rect(ctx,'#e0c08f',x+direction*(spread*j/4),y+2-j%2,4,1);
      for(let i=0;i<5;i++){
        const phase=clamp01(t*1.3),dx=direction*(6+5*i)*phase,dy=Math.sin(phase*Math.PI)*(10+(i*11)%15);
        poly(ctx,i%2?'#e7c794':'#82674b',[[x+dx-3,y-dy],[x+dx+1,y-dy-4],[x+dx+5,y-dy+1]]);
      }
    }
    ctx.restore();
  }
  if (motion.lightning && p > .11 && p < .44) {
    const flicker = Math.floor(motion.clock / 19);
    const x = poses.caster.x - 6;
    electricLine(ctx, [[x - 34, FLOOR], [x - 24, FLOOR - (flicker % 3 + 1) * 3],
      [x - 19, FLOOR + 1], [x - 8, FLOOR - 5], [x + 5, FLOOR]], .69,motion.skillId==='dark_chidori'?curseLightning:blueLightning);
  }
  if (motion.melee || (motion.effect === 'evade' && !motion.thrown && !motion.motionKind)) {
    const t = (p - .07) / .35;
    dust(ctx, CASTER_X - 8, FLOOR - 1, t, 13);
    dust(ctx, poses.caster.x - 7, FLOOR - 1, (p - .18) / .21, 9);
    dust(ctx, CASTER_X, FLOOR, (p - .91) / .12, 10);
  }
  if (impact && !['evade', 'fire', 'grand', 'phoenix'].includes(impact.contact.style)) {
    dust(ctx, poses.target.x, FLOOR - 2, impact.age / 250, impact.contact.slam ? 28 : 15);
  }
  if (motion.barrage) {
    cloud(ctx, 210, 87, (p - .24) / .25, 18, ['#9caeb8', '#dce8ee', '#fbffff']);
  }
}

function blade(ctx, x, y, radius, angle, giant) {
  const outline = [[0, -1], [.18, -.77], [.38, -.23], [.22, .1], [-.24, .16], [-.24, -.26], [-.10, -.72]];
  const steel = [[0, -.90], [.08, -.70], [.28, -.24], [.16, .01], [-.13, .01], [-.12, -.29]];
  for (let arm = 0; arm < 4; arm++) {
    const a = angle + arm * Math.PI / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const rotate = points => points.map(([dx, dy]) => [x + radius * (dx * cos - dy * sin), y + radius * (dx * sin + dy * cos)]);
    poly(ctx, '#19212c', rotate(outline));
    poly(ctx, giant ? '#a8dfe4' : '#9caec3', rotate(steel));
    poly(ctx, giant ? '#ecffff' : '#f8fdff', rotate([[0, -.87], [.08, -.67], [.19, -.30], [.025, -.17]]));
  }
  rect(ctx, '#152233', x - 2, y - 2, 5, 5);
  rect(ctx, giant ? '#d0faff' : '#eff8fd', x - 1, y - 1, 3, 3);
  rect(ctx, '#354457', x, y, 1, 1);
}

function kunai(ctx, x, y) {
  poly(ctx, '#151e2d', [[x - 7, y], [x - 4, y - 4], [x + 1, y - 4], [x + 11, y], [x + 1, y + 4], [x - 4, y + 4]]);
  poly(ctx, '#8a9eb2', [[x - 5, y], [x, y - 3], [x + 9, y], [x, y + 3]]);
  poly(ctx, '#edf9ff', [[x - 4, y], [x, y - 3], [x + 9, y], [x + 1, y + 1]]);
  rect(ctx, '#354459', x - 11, y - 1, 7, 3);
  rect(ctx, '#202933', x - 14, y - 3, 5, 6);
  rect(ctx, '#e5e8e1', x - 13, y - 2, 3, 4);
  rect(ctx, '#253445', x - 12, y - 1, 2, 2);
}

function needles(ctx, x, y, time) {
  for (let i = 0; i < 5; i++) {
    const py = y + (i - 2) * 4 + Math.sin(time * 12 + i) * 2;
    const px = x - i % 3 * 9;
    poly(ctx, '#425874', [[px - 14, py + 4], [px + 7, py - 2], [px + 11, py - 2], [px + 2, py + 1], [px - 12, py + 5]]);
    poly(ctx, '#e8fcff', [[px - 13, py + 4], [px + 9, py - 2], [px + 3, py + 1], [px - 12, py + 5]]);
    rect(ctx, '#f1fcff', px + 7, py - 2, 4, 1);
  }
}

function speedTrails(ctx, x, y, time, strong) {
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const length = (strong ? 25 : 14) + i % 3 * 5;
    const px = x - 9 - i * 6 - (time * 63 + i * 7) % 12;
    ctx.globalAlpha = .48 - i * .056;
    rect(ctx, strong ? '#acf8fa' : '#f4fbff', px - length, y - 9 + i * 4, length, i % 3 === 0 ? 2 : 1);
  }
  ctx.restore();
}

function flameOrb(ctx, x, y, size, time) {
  const layers = [
    ['#8f221a', 1, 0], ['#db3b17', .88, .08], ['#ff6917', .69, .14],
    ['#ffad2e', .51, .23], ['#ffe67b', .37, .29], ['#fffbdc', .22, .35],
  ];
  for (const [color, scale, offset] of layers) {
    const h = Math.max(2, Math.round(size * scale * .84));
    for (let row = -h; row <= h; row++) {
      const curve = Math.sqrt(Math.max(0, 1 - (row / (h + 1)) ** 2));
      const jitter = .83 + .17 * Math.sin(row * 1.37 + time * 38);
      const left = size * scale * (1.55 * curve * jitter + .40 * Math.sin(curve * 2));
      const right = size * scale * .91 * curve;
      rect(ctx, color, x + size * offset - left, y + row, left + right, 1);
    }
  }
  const emberColors = ['#a62612', '#ee4e17', '#ff9430', '#ffc455', '#ffed93'];
  for (let i = 0; i < 14; i++) {
    const drift = (i / 14 + time * 2.8) % 1;
    const px = x - size * (1 + 2.8 * drift);
    const py = y + Math.sin(i * 2.2 + time * 15) * size * (.2 + .85 * drift);
    rect(ctx, emberColors[i % emberColors.length], px, py, Math.max(1, size * (1 - drift) * .43), i % 3 + 1);
  }
}

function flameColumn(ctx, x, y, p, height, width) {
  if (p >= 1) return;
  const surge = Math.min(1, .35 + p * 4.5);
  const fade = 1 - ease(segment(p, .45, 1));
  const layers = [['#a32013', 1, 1], ['#e24013', .86, .96], ['#ff761c', .70, .86],
    ['#ffb735', .49, .72], ['#fff294', .30, .54], ['#fff9cb', .16, .32]];
  ctx.save();
  ctx.globalAlpha *= fade;
  for (const [color, spread, reach] of layers) {
    const tall = Math.round(height * reach * surge);
    for (let row = 0; row < tall; row++) {
      const t = row / tall;
      const flicker = Math.sin(row * .24 - p * 32) * .18 + Math.sin(row * 1.76 + p * 20) * .12;
      const radius = Math.max(1, width * spread * ((1 - t) ** .64 + flicker));
      const roll = Math.sin(t * 8 + p * 23) * t * width * .32;
      rect(ctx, color, x + roll - radius, y - row, radius * 2, 1);
    }
  }
  for (let i = 0; i < 22; i++) {
    const dx = (i % 2 ? 1 : -1) * (i % 11 + 3) * (.55 + p * 3);
    const lift = (i % 7 + 3) * (2 + p * 9);
    const color = ['#b93418', '#ff641e', '#ff9f38', '#ffed7c'][i % 4];
    rect(ctx, color, x + dx, y - lift, i % 4 + 1, i % 3 + 2);
  }
  ctx.restore();
}

function drawProjectiles(ctx, motion, p, poses) {
  const style = motion.projectileStyle;
  for (const shot of motion.shots) {
    const {from,at,index}=shot;
    const pass = !motion.hit && motion.effect !== 'evade' ? .10 : 0;
    if (p < from || p >= at + pass) continue;
    const flight = (p - from) / (at - from);
    const c=poses.caster.anchors;
    const launch=motion.effect==='fire'||motion.motionKind==='mouthShot'?(c.mouth??c.face):
      motion.motionKind==='fan'||motion.motionKind==='bow'?(c.tip??c.hand):c.hand;
    const origin=shot.origin??={...(motion.projectileOrigin??launch)};
    const aim=poses.target.anchors.torso;
    const x = Math.round(origin.x + (aim.x-origin.x)*flight);
    const arc = motion.phoenix ? Math.sin(TAU * flight) * (10 + index * 2) * (index % 2 ? 1 : -1)
      : motion.windmill ? Math.sin(Math.PI * flight) * (index % 2 ? -6 : 6) : 0;
    const py = Math.round(origin.y+(aim.y-origin.y+(pass?14:0))*flight+arc);
    if (['earth','sand','mist','web','shadow','snake','arrow','bone'].includes(style)) {
      if (style==='mist') cloud(ctx,x,py,flight*.8,19,['#775187','#996faa','#d3abe4']);
      if (style==='sand' || style==='earth') {
        const big=style==='earth';
        for(let i=0;i<(big?5:16);i++){
          const size=big?7-i:2+i%2;
          rect(ctx,['#8e6644','#c49359','#ead09d'][i%3],x-Math.floor(i*.8),py+Math.sin(i+flight*7)*(big?3:6),size,size);
        }
      }
      if (style==='bone' || style==='arrow'){
        poly(ctx,style==='bone'?'#e9dfc1':'#e5ac48',[[x-17,py+2],[x+4,py-2],[x+9,py],[x-14,py+4]]);
      }
      if (style==='web') {
        ctx.strokeStyle='#e1e1cd';ctx.beginPath();
        for(let i=0;i<8;i++){const angle=i*Math.PI/4;ctx.moveTo(x,py);ctx.lineTo(x+Math.cos(angle)*14,py+Math.sin(angle)*10);}
        ctx.ellipse(x,py,9,6,0,0,TAU);ctx.stroke();
      }
      if (style==='snake' || style==='shadow') {
        for(let i=0;i<Math.abs(x-origin.x);i+=2){
          const t=i/Math.max(1,Math.abs(x-origin.x));
          rect(ctx,style==='snake'?'#877695':'#302c44',origin.x+(x-origin.x)*t,origin.y+(py-origin.y)*t+Math.sin(i/7-flight*9)*4,4,3);
        }
      }
      continue;
    }
    if (style === 'fire' || style === 'phoenix') {
      if (!drawStrip(ctx, 'fire', flight, x, py, motion.grand ? 1.15 : motion.phoenix ? .55 : .85, { first: 0, last: 2 })) {
        flameOrb(ctx, x, py, motion.grand ? 16 : motion.phoenix ? 7 : 11, flight + index * .53);
      }
      continue;
    }
    if (style === 'wiredSenbon') {
      drawWiredSenbon(ctx,origin.x,origin.y,aim.x,aim.y+(pass?14:0),flight);
      continue;
    }
    if (style === 'water') {
      if (!drawStrip(ctx, 'water', clamp01(flight), x, py, .78, { first: 0, last: 3 })) {
        poly(ctx, '#287bc4', [[x - 23, py + 3], [x - 9, py - 7], [x + 9, py - 4], [x + 17, py], [x + 4, py + 6]]);
        poly(ctx, '#d4faff', [[x - 16, py + 1], [x - 5, py - 5], [x + 13, py], [x - 4, py + 2]]);
      }
      continue;
    }
    if (style === 'wind') {
      slash(ctx, x, py, clamp01(flight) * .88, false);
      continue;
    }
    if (style === 'insects') {
      for (let i = 0; i < 16; i++) {
        const angle = i * 2.39 + flight * 9;
        const radius = 3 + i % 6 * 2;
        rect(ctx, i % 3 ? '#342741' : '#79588a', x + Math.cos(angle) * radius, py + Math.sin(angle) * radius * .52, 2, 2);
      }
      continue;
    }
    if (style === 'sound') {
      ctx.save();
      ctx.strokeStyle = '#ddadff';
      for (const radius of [6, 12, 18]) {
        ctx.beginPath();
        ctx.ellipse(x - radius / 2, py, radius / 2, radius, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    if (style === 'fuma') {
      speedTrails(ctx, x, py, flight, true);
      ctx.save();
      ctx.globalAlpha *= .28;
      blade(ctx, x - 15, py + 1, 12, flight * 19 - .5, true);
      ctx.restore();
      blade(ctx, x, py, 13, flight * 19, true);
    } else {
      speedTrails(ctx, x, py, flight, false);
      if (style === 'kunai') kunai(ctx, x, py);
      else if (style === 'senbon') needles(ctx, x, py, flight);
      else blade(ctx, x, py, 7, flight * 25, false);
    }
  }
}

function spark(ctx, x, y, p, palette, strength = 1) {
  if (p < 0 || p >= 1) return;
  if (drawStrip(ctx, 'hit', p, x, y, .72 * strength)) return;
  ctx.save();
  ctx.globalAlpha *= 1 - p;
  for (let i = 0; i < 12; i++) {
    const angle = i * TAU / 12 + .27;
    const distance = (3 + p * (18 + i % 3 * 5)) * strength;
    const reach = (5 + i % 4 * 2) * strength * (1 - p * .84);
    for (let j = 0; j < reach; j++) {
      const dx = Math.cos(angle) * (distance + j);
      const dy = Math.sin(angle) * (distance + j);
      rect(ctx, palette[i % palette.length], x + dx, y + dy, i % 3 ? 1 : 2, i % 3 ? 2 : 1);
    }
  }
  const burst = 13 * strength * (1 - p) + 2;
  poly(ctx, palette[0], [[x - burst, y], [x - 3, y - 2], [x, y - burst], [x + 2, y - 3],
    [x + burst, y], [x + 3, y + 2], [x, y + burst], [x - 2, y + 3]]);
  rect(ctx, '#fffbe9', x - 2, y - 2, 5, 5);
  ctx.restore();
}

function slash(ctx, x, y, p, ice) {
  if (p >= 1) return;
  if (drawStrip(ctx, 'slash', p, x, y, 1.14)) return;
  ctx.save();
  ctx.globalAlpha *= (1 - p) ** 2;
  poly(ctx, ice ? '#97dfff' : '#afc8de', [[x - 38, y + 4], [x + 34, y - 7], [x + 18, y - 1], [x - 30, y + 5]]);
  poly(ctx, '#f3fdff', [[x - 25, y + 2], [x + 29, y - 6], [x + 17, y - 2]]);
  ctx.restore();
}

function substitution(ctx, age, anchor) {
  const p = clamp01(age / 490);
  if (p < .84 && !drawStrip(ctx, 'smoke', p * 1.2, anchor.x, anchor.y, 2.25)) {
    cloud(ctx, anchor.x, anchor.y, p * 1.2, 32, ['#7d9299', '#b8cbd0', '#e1efee', '#fdffff']);
  }
  const firstBounce = segment(p, 0, .50);
  const secondBounce = segment(p, .50, .78);
  const y = FLOOR - 10 - Math.sin(firstBounce * Math.PI) * 28 - Math.sin(secondBounce * Math.PI) * 9;
  const x = anchor.x + p * 14;
  paintGroundShadow(ctx,x,y+10,FLOOR,11);
  dust(ctx, x, FLOOR - 1, (p - .46) / .46, 15);
  if (drawStrip(ctx, 'log', p, x, y - 3, 1.06)) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate((1 - p) * (Math.sin(p * 12) * .63 - .46));
  poly(ctx, '#281e18', [[-16,-11],[-12,-16],[9,-14],[16,-8],[16,5],[10,10],[-12,7],[-17,1]]);
  poly(ctx, '#775332', [[-15,-10],[-10,-14],[10,-12],[10,7],[-12,5],[-15,1]]);
  poly(ctx, '#b08150', [[-13,-8],[7,-7],[8,-2],[-12,-3]]);
  poly(ctx, '#503824', [[-14,2],[8,1],[9,5],[-12,4]]);
  poly(ctx, '#e7b578', [[7,-12],[13,-11],[16,-6],[16,3],[12,7],[8,7],[6,2],[6,-7]]);
  poly(ctx, '#b87e44', [[9,-9],[13,-8],[14,-3],[13,3],[10,5],[9,1],[9,-5]]);
  rect(ctx, '#f1c385', 11, -5, 2, 6);
  rect(ctx, '#4b602b', -12, -16, 4, 7);
  poly(ctx, '#416d2c', [[-10,-15],[-18,-18],[-20,-25],[-13,-23],[-9,-17]]);
  poly(ctx, '#82b44c', [[-10,-16],[-9,-23],[-3,-27],[-2,-21],[-5,-17]]);
  rect(ctx, '#adc965', -9, -21, 4, 2);
  ctx.restore();
}

export function drawTagExplosion(ctx, x, y, p) {
  if (p < 0 || p >= 1) return;
  if (drawStrip(ctx, 'explosion', p, x, y, 2.55)) return;
  const rise = segment(p, .03, .87);
  cloud(ctx, x, y, rise, 29, ['#372f33', '#64514b', '#ab795e', '#dcc095']);
  if (p < .62) {
    const colors = ['#b83116', '#f66e22', '#ffd36a', '#fff5ce'];
    const shell = Math.sin(Math.PI * Math.min(.88, p * 1.28)) * 24 + 4;
    for (let i = 0; i < colors.length; i++) {
      const radius = shell * (1 - i * .2);
      const vertices = Array.from({ length: 16 }, (_, j) => {
        const a = j * TAU / 16;
        const reach = radius * ((j + i) % 2 ? .68 : 1);
        return [x + Math.cos(a) * reach, y + Math.sin(a) * reach * .78];
      });
      ctx.save();
      ctx.globalAlpha *= 1 - segment(p, .32, .62);
      poly(ctx, colors[i], vertices);
      ctx.restore();
    }
  }
  spark(ctx, x, y, p, ['#fff3cb', '#ffb735', '#eb5b1e'], 1.5);
}

export function drawRecovery(ctx, anchors, p, crisis = false, dispel = false) {
  const {x,y}=anchors.torso;
  if (drawStrip(ctx, dispel ? 'dispel' : 'heal', p, x, y)) return;
  const strength = Math.sin(Math.PI * clamp01(p)) ** .72;
  if (!strength) return;
  const base = anchors.foot.y;
  const tint = crisis ? '#ffe986' : '#75f3b7';
  const bright = crisis ? '#d9fff1' : '#efffdc';
  ctx.save();
  ctx.globalAlpha *= strength * .32;
  for (let y = 0; y < 59; y++) {
    const width = 7 + Math.sin(y * .23 - p * 15) * 5 + 16 * (1 - y / 59);
    rect(ctx, tint, x - width, base - y, width * 2, 1);
  }
  ctx.globalAlpha = strength * .82;
  for (let strand = 0; strand < 2; strand++) {
    for (let step = 0; step < 75; step++) {
      const t = step / 75;
      const wave = t * 16 - p * 18 + strand * Math.PI;
      const radius = 23 - 8 * t;
      const px = x + Math.cos(wave) * radius;
      const py = base - 62 * t + Math.sin(wave) * 4;
      ctx.globalAlpha = strength * (Math.sin(wave) > 0 ? .98 : .49);
      rect(ctx, strand ? bright : tint, px, py, strand ? 2 : 3, 1);
    }
  }
  for (let i = 0; i < 13; i++) {
    const lift = (p * 1.75 + i * .153) % 1;
    const px = x + Math.cos(i * 2.8 + p * 9) * (13 + i % 3 * 5);
    const py = base - 5 - lift * 68;
    ctx.globalAlpha = strength * Math.sin(lift * Math.PI);
    rect(ctx, tint, px - 2, py, 5, 1);
    rect(ctx, bright, px, py - 2, 1, 5);
    rect(ctx, '#ffffff', px, py, 1, 1);
  }
  ctx.restore();
}

function drawChakraStrike(ctx,motion,p,hand,target,body) {
  const contact=motion.contacts[0]?.at??.44;
  const toTarget=segment(p,contact-.12,contact)*(1-segment(p,contact+.05,contact+.22));
  const tx=target.x+(motion.hit?0:7),ty=target.y-(motion.hit?0:12);
  if(motion.rasengan) {
    const strength=segment(p,.025,.19)*(1-segment(p,contact+.025,contact+.22));
    if(!strength)return;
    const red=motion.skillId==='vermilion_rasengan';
    const x=hand.x+4+(tx-hand.x-4)*toTarget,y=hand.y+(ty-hand.y)*toTarget;
    const r=(red?8:7)*strength,spin=(motion.clock??0)*.019;
    ctx.save();ctx.fillStyle=red?'#b72f51':'#2773bc';
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
    ctx.lineWidth=1.5;
    for(let i=0;i<4;i++){
      ctx.strokeStyle=i%2?'#fff9e3':red?'#ff9888':'#93eaff';
      ctx.beginPath();ctx.ellipse(x,y,r*.88,Math.max(.6,r*.34),spin+i*.91,0,TAU*.82);ctx.stroke();
    }
    rect(ctx,red?'#fff1b9':'#dfffff',x-1,y-1,3,3);ctx.restore();
  } else if(motion.arm && p>.12 && p<contact+.27){
    hand=body.wrist??hand;
    const extension=segment(p,.12,contact)*(1-segment(p,contact+.09,contact+.27));
    const x=hand.x+(tx-hand.x)*extension,y=hand.y+(ty-hand.y)*extension;
    const dx=tx-hand.x,dy=ty-hand.y,len=Math.max(1,Math.hypot(dx,dy)),ux=dx/len,uy=dy/len;
    const at=(u,v)=>[x+ux*u-uy*v,y+uy*u+ux*v];
    const bendX=hand.x+(x-hand.x)*.47,bendY=hand.y+(y-hand.y)*.47+3*Math.sin(extension*Math.PI);
    const bulk=.25+.75*extension;
    ctx.save();ctx.globalAlpha*=.94;
    for(const [w,color] of [[7,'#9e293c'],[5,'#e64b3d'],[2,'#ff8958']]){
      poly(ctx,color,[[hand.x-uy*w*.49,hand.y+ux*w*.49],[bendX-uy*w*bulk,bendY+ux*w*bulk],at(-4,w*bulk),
        at(-4,-w*bulk),[bendX+uy*w*bulk,bendY-ux*w*bulk],[hand.x+uy*w*.49,hand.y-ux*w*.49]]);
    }
    poly(ctx,'#a22b41',[at(-8,-5*bulk),at(-1,-10*bulk),at(5,-8*bulk),at(8,2*bulk),at(4,9*bulk),at(-7,7*bulk)]);
    poly(ctx,'#f36249',[at(-8,-4*bulk),at(0,-8*bulk),at(5,-6*bulk),at(6,2*bulk),at(3,7*bulk),at(-6,6*bulk)]);
    const grip=segment(p,contact-.065,contact+.035);
    for(let i=-2;i<=2;i++){
      const base=i*3.8*bulk,spread=i*(2.2-grip)*bulk,tip=10+(2-Math.abs(i))*2;
      poly(ctx,'#a5303b',[at(0,base-2),at(7,base+spread-2),at(tip,base+spread+Math.sign(i)*2),
        at(tip+1,base+spread-Math.sign(i)*3*grip),at(7,base+spread+1.5),at(1,base+2)]);
      poly(ctx,'#ff9b62',[at(1,base-1),at(7,base+spread-1),at(tip,base+spread),at(7,base+spread+1)]);
    }
    ctx.restore();
  } else if(motion.skillId==='curse_wing' && p>.15 && p<contact+.18) {
    const sweep=segment(p,.15,contact)*(1-segment(p,contact+.03,contact+.18));
    const root=body.torso,x=root.x+(tx-root.x)*sweep,y=root.y+(ty-root.y)*sweep;
    for(let i=0;i<3;i++)poly(ctx,i?'#8e82a3':'#655977',[[root.x-2,root.y-2],[x-6,y-9+i*3],[x+2,y-7+i*4],[x-6,y-4+i*3]]);
  }
}

export function drawAwakening(ctx,anchors,p,fox) {
  if(p<.08 || p>.95)return;
  const power=Math.sin(Math.PI*segment(p,.08,.95)),root=anchors.foot,face=anchors.face;
  const height=Math.max(20,root.y-face.y+5);
  ctx.save();ctx.globalAlpha*=.25+power*.6;
  for(let i=0;i<9;i++){
    const t=(p*2.2+i/9)%1,x=root.x+(i%2?-1:1)*(10+(i*7)%12)*power;
    const y=root.y-t*(height+9),s=3+3*power;
    poly(ctx,i%3===0?(fox?'#ffe2a2':'#c3a9ea'):(fox?'#f06d3e':'#776087'),[[x-s,y],[x+Math.sin(i+p*9)*3,y-6-s*power],[x+s,y-2],[x,y+3]]);
  }
  ctx.restore();
}

export function drawButterflyWings(ctx,anchors,p) {
  const {x,y}=anchors.torso;
  const spread=1+.08*Math.sin(p*18);
  ctx.save();ctx.globalAlpha*=.85;
  for(const side of [-1,1]){
    const wing=(color,points)=>poly(ctx,color,points.map(([a,b])=>[x+side*a*spread,y+b]));
    wing('#2188bc',[[3,1],[13,-17],[32,-27],[27,-8],[15,2],[28,5],[24,15],[17,20],[6,9]]);
    wing('#72dce4',[[5,1],[15,-15],[28,-23],[23,-9],[15,-4]]);
    wing('#9cf5e7',[[8,6],[19,6],[23,7],[17,15]]);
  }
  ctx.restore();
}

export function drawMotionAction(ctx, motion, p, poses) {
  let aimed=poses;
  if(!motion.hit && motion.effect!=='evade') {
    const anchors=Object.fromEntries(Object.entries(poses.target.anchors).map(([key,pt])=>[key,{x:pt.x+9,y:pt.y-14}]));
    aimed={...poses,target:{...poses.target,anchors}};
  }
  const accent=drawTechniqueAccent(ctx,motion,p,aimed);
  const specialEffect=!accent && drawSoundEnemyEffect(ctx,motion,p,aimed);
  const ownsProjectile=drawTechniqueBody(ctx,motion,p,aimed);
  if (!accent && !specialEffect && !ownsProjectile) drawProjectiles(ctx, motion, p, poses);
  const electricity=motion.skillId==='dark_chidori'?curseLightning:blueLightning;
  const hand=poses.caster.anchors.hand,torso=poses.target.anchors.torso;
  if (motion.lightning) electricRush(ctx, hand, p, motion.clock ?? 0,electricity);
  if(motion.skillId==='chakra_scalpel' && p>.05 && p<.7) {
    const length=4+11*segment(p,.05,.17)*(1-segment(p,.57,.7));
    poly(ctx,'#56bbd7',[[hand.x-3,hand.y+2],[hand.x+length*.5,hand.y-6],[hand.x+length,hand.y-3],[hand.x+3,hand.y+3]]);
    poly(ctx,'#cfffff',[[hand.x-1,hand.y],[hand.x+length*.6,hand.y-4],[hand.x+length,hand.y-3],[hand.x+4,hand.y]]);
  }
  if (motion.rasengan || motion.arm || motion.skillId==='curse_wing') drawChakraStrike(ctx,motion,p,hand,torso,poses.caster.anchors);
  if (motion.effect === 'explosion' && p < .35) {
    const fall = segment(p, .08, .35);
    const y = FLOOR - 3 - (1 - fall) * 48;
    poly(ctx, '#eee6c4', [[171, y - 4], [186, y - 7], [189, y + 3], [174, y + 7]]);
    rect(ctx, '#b92d31', 177, y - 3, 4, 7);
    rect(ctx, '#fff1a7', 179 + Math.sin(p * 120) * 3, y - 9, 3, 2);
  }
  for (const contact of motion.contacts) {
    if (contact.at > p) continue;
    const age = contact.clock == null ? 0 : motion.clock - contact.clock;
    const x = torso.x;
    const y = contact.slam ? poses.target.anchors.foot.y-4 : torso.y;
    if (contact.style === 'evade') {
      if (motion.evadeKind === 'sharingan') {
        spark(ctx, x, y, age / 250, ['#fff2d3', '#ff4239', '#912237'], 1.45);
      } else if (motion.evadeKind === 'smoke') {
        const p = age / 490;
        if (!drawStrip(ctx, 'smoke', p, x, y, 2.25)) {
          cloud(ctx, x, y, p, 32, ['#7d9299', '#b8cbd0', '#e1efee', '#fdffff']);
        }
      } else if(motion.evadeKind==='puppet'){
        cloud(ctx,180,FLOOR-16,age/280,12,['#715743','#a58966','#e5d5b4']);
      } else substitution(ctx, age, contact.anchor??={...torso});
      continue;
    }
    if (contact.style === 'explosion') {
      drawTagExplosion(ctx, x, y, age / 490);
      continue;
    }
    if (contact.style === 'lightning') {
      electricImpact(ctx, x, y, age,electricity);
      continue;
    }
    if(motion.skillId==='chakra_scalpel') {
      const f=clamp01(age/210);
      if(f<1)for(let i=0;i<4;i++){
        const a=(i-1.5)*.48;
        rect(ctx,i%2?'#9cf1ff':'#4bcadb',x+Math.cos(a)*(4+12*f),y+Math.sin(a)*(4+15*f),3,1);
      }
      continue;
    }
    if(drawTechniqueContact(ctx,motion,contact,age,poses.target.anchors))continue;
    if(motion.rasengan || motion.arm || motion.skillId==='curse_wing') {
      const colors=motion.skillId==='curse_wing'?['#eee8f7','#b4a2c3','#695779']:
        motion.skillId==='naruto_rasengan'||motion.skillId==='rasengan'?['#edffff','#9be9ff','#528fe0']:['#fff1bc','#ff9b70','#be3b58'];
      spark(ctx,x,y,age/290,colors,motion.rasengan?1.55:1.15);
      continue;
    }
    if (['fire', 'grand', 'phoenix'].includes(contact.style)) {
      const high = contact.style === 'grand';
      const small = contact.style === 'phoenix';
      const burst = age / (high ? 480 : small ? 270 : 345);
      if (burst < 1 && !drawStrip(ctx, 'fire', burst, x + 5, y, high ? 2.05 : small ? 1.22 : 1.55)) {
        flameColumn(ctx, x, y + (small ? 16 : 30), burst,
          high ? 93 : small ? 48 : 69, high ? 25 : small ? 11 : 18);
      }
      spark(ctx, x, y, age / 170, ['#fff8c5', '#ffe76b', '#ff7d20'], high ? 1.6 : 1);
      continue;
    }
    const metal = ['kunai', 'fuma', 'senbon', 'shuriken'].includes(contact.style);
    const heavy = contact.slam || contact.style === 'fuma' || contact.style === 'heavy';
    const special = motion.impactArt === 'water' && age < 255 && drawStrip(ctx, 'water', age / 255, x, y, 1.08)
      || motion.impactArt === 'thrust' && age < 180 && drawStrip(ctx, 'thrust', age / 180, x - 13, y);
    if (!special && !specialEffect && motion.skillId!=='heaven_kick' && (motion.impactArt === 'slash' || ['kunai', 'senbon', 'heavy'].includes(contact.style))) {
      slash(ctx, x, y, age / 140, contact.style === 'senbon');
    }
    spark(ctx, x, y, age / (heavy ? 265 : 205),
      metal ? ['#f1fdff', '#aadbf0', '#d6eaf5'] : ['#fff3af', '#ffba55', '#ffe4b2'], heavy ? 1.5 : 1);
  }
}

export function drawImpactFlash(ctx, impact) {
  if (!impact) return;
  const { contact, age } = impact;
  if (contact.critical && age < 145) {
    ctx.fillStyle = age < 34 ? 'rgba(255,255,230,.77)' : 'rgba(255,147,36,' + (.49 * (1 - age / 145)) + ')';
    ctx.fillRect(0, 0, 240, 160);
  } else if (contact.slam && age < 123) {
    ctx.fillStyle = age < 21 ? 'rgba(255,255,245,.66)' : 'rgba(211,30,22,' + (.37 * (1 - age / 123)) + ')';
    ctx.fillRect(0, 0, 240, 160);
  } else if (contact.style === 'grand' && age < 130) {
    ctx.fillStyle = 'rgba(255,63,16,' + (.47 * (1 - age / 130)) + ')';
    ctx.fillRect(0, 0, 240, 160);
  } else if (contact.style === 'lightning' && age < 100) {
    if (contact.skillId==='dark_chidori') ctx.fillStyle='rgba(41,20,60,'+(.62*(1-age/100))+')';
    else ctx.fillStyle = age < 25 ? 'rgba(227,253,255,.66)' : 'rgba(33,176,255,' + (.44 * (1 - age / 100)) + ')';
    ctx.fillRect(0, 0, 240, 160);
  } else if (['explosion', 'senbon', 'fuma'].includes(contact.style) && age < 65) {
    ctx.fillStyle = (contact.style === 'explosion' ? 'rgba(255,230,144,' : 'rgba(195,247,255,') +
      (.26 * (1 - age / 65)) + ')';
    ctx.fillRect(0, 0, 240, 123);
  }
}

export function drawPoison(ctx, x, y, age) {
  cloud(ctx, x, y, age, 18, ['#682880', '#9944b9', '#c975e7', '#f0b1fb']);
}
