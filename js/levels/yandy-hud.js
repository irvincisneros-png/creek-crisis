// Coolamon Camp 2D overlays: rhythm meter, live particle cutaway, and the "other techniques" illustrations.
import { DISH, surfY, IN, FLY } from './yandy-sim.js';

export const COL = { seed: '#5a3116', seedHi: '#a0643a', husk: '#e6c98e', sand: '#e0723a', ash: '#c9c5bf' };
const TAU = Math.PI * 2;

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function arrow(g, x1, y1, x2, y2, col, w = 2.5, head = 7) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 - Math.cos(a) * head * 0.6, y2 - Math.sin(a) * head * 0.6); g.stroke();
  g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head); g.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head); g.closePath(); g.fill();
}
function txt(g, s, x, y, o = {}) { g.font = o.font || '800 11px Nunito, sans-serif'; g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'alphabetic'; if (o.halo) { g.strokeStyle = o.halo; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = o.col || '#fff'; g.fillText(s, x, y); }

/* ---------- rhythm (tempo) meter ---------- */
// st: {f (shakes per second), good, excess, agit, beat (0..1 phase of the guide beat), tilt}
export const BAND = [1.4, 2.8], FAST = 3.3, FMAX = 5;
export function drawTempo(g, w, h, st) {
  g.clearRect(0, 0, w, h);
  const x0 = 10, x1 = w - 10, y = 30, bw = x1 - x0, X = f => x0 + Math.min(1, f / FMAX) * bw;
  // zones
  rr(g, x0, y - 9, bw, 18, 9); g.fillStyle = '#ffffff1c'; g.fill();
  g.save(); rr(g, x0, y - 9, bw, 18, 9); g.clip();
  g.fillStyle = '#2fb86f'; g.fillRect(X(BAND[0]), y - 9, X(BAND[1]) - X(BAND[0]), 18);
  g.fillStyle = '#e5533f'; g.fillRect(X(FAST), y - 9, x1 - X(FAST), 18);
  g.fillStyle = '#e0b03a88'; g.fillRect(X(BAND[1]), y - 9, X(FAST) - X(BAND[1]), 18);
  g.restore();
  txt(g, 'too slow', x0 + 6, y + 4, { col: '#cfe' }); txt(g, 'steady', (X(BAND[0]) + X(BAND[1])) / 2, y + 4, { align: 'center', col: '#062' === '' ? '#fff' : '#06301c' }); txt(g, 'too fast', x1 - 6, y + 4, { align: 'right', col: '#fff' });
  // needle
  const nx = X(st.f);
  g.fillStyle = '#fff'; g.strokeStyle = '#0b2a30'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(nx, y - 12); g.lineTo(nx - 6, y - 21); g.lineTo(nx + 6, y - 21); g.closePath(); g.fill(); g.stroke();
  g.fillRect(nx - 1.5, y - 12, 3, 24);
  // scale
  for (let f = 0; f <= FMAX; f++) { g.fillStyle = '#ffffff70'; g.fillRect(X(f) - 0.5, y + 11, 1, 4); txt(g, String(f), X(f), y + 25, { align: 'center', col: '#a3c6c4', font: '700 10px Nunito' }); }
  // guide beat: a dot swinging left-right at 2 shakes per second
  const bx = w / 2 + Math.sin(st.beat * TAU) * (bw / 2 - 18), by = h - 13;
  g.strokeStyle = '#ffffff30'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 18, by); g.lineTo(x1 - 18, by); g.stroke();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(bx, by, 6, 0, TAU); g.fill();
  txt(g, 'match this beat', w / 2, by - 9, { align: 'center', col: '#ffd23faa', font: '700 10px Nunito' });
}

/* ---------- live cutaway: side view of the layers in the dish ---------- */
// drawn every few frames from the simulation state
export function drawCutaway(g, w, h, S, st, o) {
  g.clearRect(0, 0, w, h);
  const a = DISH.a, padL = 26, padR = 26, top = 34, bot = h - 30;
  const X = x => padL + (x + a) / (2 * a) * (w - padL - padR);
  // vertical: dish floor maps to bot; exaggerated so the layers read clearly
  const VY = 820, PV = o.pileV || 2.4;
  const Yd = x => bot - (surfY(x, 0) + DISH.D) * VY;
  // background panel
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#173f49'); bg.addColorStop(1, '#0d2a31'); g.fillStyle = bg; rr(g, 0, 0, w, h, 12); g.fill();
  txt(g, 'CUTAWAY: side view through the layers', 12, 17, { col: '#ffc27a', font: '800 12px "Baloo 2", Nunito' });
  txt(g, 'BACK', padL - 4, top + 14, { col: '#a3c6c4', font: '800 10px Nunito' }); txt(g, 'FRONT LIP', w - padR + 4, top + 14, { align: 'right', col: '#a3c6c4', font: '800 10px Nunito' });
  // wood
  g.beginPath(); for (let i = 0; i <= 60; i++) { const x = -a * 0.98 + i / 60 * a * 1.96; const px = X(x), py = Yd(x); i ? g.lineTo(px, py) : g.moveTo(px, py); }
  for (let i = 60; i >= 0; i--) { const x = -a * 0.98 + i / 60 * a * 1.96; g.lineTo(X(x), Yd(x) + 9 + (1 - (x / a) ** 2) * 2); }
  g.closePath(); const wg = g.createLinearGradient(0, bot - 40, 0, bot + 12); wg.addColorStop(0, '#b45a2f'); wg.addColorStop(1, '#6e2c14'); g.fillStyle = wg; g.fill();
  // tilt indicator
  if (Math.abs(o.tilt) > 0.04) txt(g, o.tilt > 0 ? `front lip tilted down ${Math.round(o.tilt * 100)}%` : `front lip tilted up`, w - 12, 17, { align: 'right', col: '#ffd9a8', font: '700 10px Nunito' });
  // scoop zone
  const zx = X(S.zoneX);
  g.save(); g.setLineDash([4, 3]); g.strokeStyle = o.zoneFlash ? '#ffd23f' : '#ffd23f99'; g.lineWidth = 1.5;
  let zTop = bot; for (let x = S.zoneX; x < a; x += 0.01) zTop = Math.min(zTop, Yd(x) - (S.h(x, 0) + 0.004) * VY * PV);
  zTop = Math.min(zTop, Yd(S.zoneX) - 14);
  const zb = Yd(S.zoneX); g.beginPath(); g.moveTo(zx, zb); g.lineTo(zx, zTop - 6); g.lineTo(X(a * 0.93), zTop - 6); g.stroke(); g.restore();
  txt(g, 'scoop zone', (zx + X(a * 0.93)) / 2, zTop - 10, { align: 'center', col: '#ffd23f', font: '800 10px Nunito' });
  // grains: section shows every grain projected onto the long axis, stacked by its depth in the layer
  const order = ['sand', 'ash', 'husk', 'seed'];
  for (const t of order) {
    for (const gr of S.grains) {
      if (gr.t !== t || (gr.s !== IN && !(gr.s === FLY && gr.land))) continue;
      const x = gr.s === IN ? gr.x : gr.fx, z = gr.s === IN ? gr.z : gr.fz;
      const px = X(x) + Math.sin(gr.j * 50) * 1.2, ph = S.h(x, z) * VY * PV;
      let py = Yd(x) - ph * (1 - gr.d) - 2 - Math.abs(z) * 9;
      if (gr.s === FLY) py -= Math.max(0, (gr.fy - surfY(x, z))) * VY * 0.6;
      if (t === 'sand') { g.fillStyle = COL.sand; g.fillRect(px - 1, py - 1, 2.2, 2.2); }
      else if (t === 'ash') { g.fillStyle = COL.ash; g.fillRect(px - 1, py - 1, 2, 1.6); }
      else if (t === 'husk') { g.strokeStyle = COL.husk; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px - 3.5, py + Math.sin(gr.rot)); g.lineTo(px + 3.5, py - Math.sin(gr.rot)); g.stroke(); }
      else { g.fillStyle = COL.seed; g.beginPath(); g.ellipse(px, py, 3.6, 2.2, Math.sin(gr.rot) * 0.4, 0, TAU); g.fill(); g.fillStyle = COL.seedHi; g.fillRect(px - 1.5, py - 1.5, 1.6, 1); }
    }
  }
  // explanation arrows
  const ph = o.t;
  if (o.excess > 0.05) {
    txt(g, 'TOO FAST: grains jump the rim and the layers stir back together', w / 2, top + 4, { align: 'center', col: '#ff8a7a', font: '800 11px Nunito', halo: '#0d2a31' });
  } else if (o.good > 0.3) {
    const k = (ph * 1.2) % 1, alpha = Math.sin(k * Math.PI);
    g.globalAlpha = 0.4 + 0.6 * alpha;
    const sx = X(st.fineX), seedx = X(st.seedX), baseS = Yd(st.fineX);
    arrow(g, sx - 34, baseS - 46 + k * 10, sx - 34, baseS - 22 + k * 10, '#ff9a5a');
    const seedLx = Math.min(w - 70, seedx + 30); txt(g, 'sand slips down through gaps', Math.max(80, Math.min(sx - 30, seedLx - 150)), baseS - 52, { align: 'center', col: '#ffb07a', font: '800 10.5px Nunito', halo: '#0d2a31' });
    arrow(g, seedx + 26, Yd(st.seedX) - 6 - k * 10, seedx + 26, Yd(st.seedX) - 30 - k * 10, '#ffe2b8');
    txt(g, 'seeds rise to the top', seedLx, Yd(st.seedX) - 38, { align: 'center', col: '#ffe2b8', font: '800 10.5px Nunito', halo: '#0d2a31' });
    if (o.good > 0.55) {
      const yb = bot + 4; arrow(g, X(0.05) + 40 * (1 - k), yb, X(-0.05) + 40 * (1 - k) - 34, yb, '#e0723a', 2, 6);
      txt(g, 'bottom layer → back', X(-0.1) - 10, yb + 3, { align: 'right', col: '#e0723a', font: '700 9.5px Nunito' });
    }
    g.globalAlpha = 1;
  } else if (o.agit < 0.1) {
    txt(g, 'Dish is still: the grains are locked in place.', w / 2, top + 4, { align: 'center', col: '#cfe3e0', font: '700 11px Nunito', halo: '#0d2a31' });
    txt(g, 'Shake with a steady rhythm so gaps open between them.', w / 2, top + 18, { align: 'center', col: '#cfe3e0', font: '700 11px Nunito', halo: '#0d2a31' });
  } else {
    txt(g, 'Uneven or slow shaking: the grains barely move past each other', w / 2, top + 4, { align: 'center', col: '#ffd9a8', font: '700 11px Nunito', halo: '#0d2a31' });
  }
  // readout
  const fineName = o.stage === 3 ? 'Sand + ash' : 'Sand';
  txt(g, `${fineName} in top layer: ${Math.round(st.fineTop * 100)}%`, 12, h - 9, { col: st.fineTop < 0.1 ? '#7ee2a8' : st.fineTop < 0.3 ? '#ffd23f' : '#ff9a7a', font: '800 11.5px Nunito' });
  // legend
  let lx = w - 12; const ly = h - 12;
  for (const [t, name] of [['sand', o.stage === 3 ? 'hot sand' : 'grit'], ...(o.stage === 3 ? [['ash', 'ash']] : [['husk', 'pod bits']]), ['seed', 'seeds']].reverse()) {
    g.font = '700 10px Nunito'; const tw = g.measureText(name).width; lx -= tw; txt(g, name, lx, ly + 3, { col: '#cfe3e0', font: '700 10px Nunito' }); lx -= 10;
    g.fillStyle = COL[t]; if (t === 'seed') { g.beginPath(); g.ellipse(lx + 3, ly, 4, 2.5, 0, 0, TAU); g.fill(); } else if (t === 'husk') { g.fillRect(lx - 1, ly - 1, 8, 2); } else g.fillRect(lx + 1, ly - 2, 4, 4);
    lx -= 10;
  }
}

/* ---------- other techniques: animated procedural illustrations ---------- */
function sky(g, w, h, y) { const gr = g.createLinearGradient(0, 0, 0, y); gr.addColorStop(0, '#6ea0cf'); gr.addColorStop(1, '#f4c99a'); g.fillStyle = gr; g.fillRect(0, 0, w, y); }
function dots(g, n, x0, y0, x1, y1, cols, seed, r = 1.4) { let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { g.fillStyle = cols[(R() * cols.length) | 0]; g.fillRect(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), r, r); } }

// 1. digging a soak in a dry creek bed (cross-section)
export function drawSoak(g, w, h, t) {
  g.clearRect(0, 0, w, h); sky(g, w, h, h * 0.3);
  const sy = h * 0.3, wt = h * 0.62, cx = w * 0.5, hw = w * 0.17, hd = h * 0.75;
  // dry sand
  g.fillStyle = '#e2b47c'; g.fillRect(0, sy, w, h - sy); dots(g, 500, 0, sy, w, h, ['#c98f58', '#f1cf9e', '#b87a48'], 3);
  // wet sand below the water table
  g.fillStyle = '#9b7457'; g.fillRect(0, wt, w, h - wt); dots(g, 380, 0, wt, w, h, ['#7d5a42', '#b48c6a', '#6a8aa0'], 5);
  // mud particles held in the sand
  dots(g, 60, 0, wt, w, h, ['#4a2f1c'], 9, 2.6);
  // the soak hole
  g.fillStyle = '#5a3a24'; g.beginPath(); g.moveTo(cx - hw - 14, sy); g.quadraticCurveTo(cx, sy + (hd - sy) * 2.05, cx + hw + 14, sy); g.fill();
  g.fillStyle = '#87b6cf'; const lvl = hd - 18 - 12 * (0.5 + 0.5 * Math.sin(t * 0.6));
  g.save(); g.beginPath(); g.moveTo(cx - hw - 10, sy); g.quadraticCurveTo(cx, sy + (hd - sy) * 2.0, cx + hw + 10, sy); g.clip();
  g.fillStyle = '#d9b088'; g.fillRect(0, sy, w, h); g.fillStyle = '#7fb6d4'; g.fillRect(0, lvl, w, h); g.fillStyle = '#b9e0f2'; g.fillRect(0, lvl, w, 2); g.restore();
  // seeping arrows
  for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i / 4) % 1, side = i % 2 ? 1 : -1, x0 = cx + side * (hw + 56), x1 = cx + side * (hw - 8); g.globalAlpha = Math.sin(k * Math.PI); arrow(g, x0 + (x1 - x0) * k * 0.4, wt + 12 + (i > 1 ? 14 : 0), x0 + (x1 - x0) * (0.4 + k * 0.6), wt + 6 + (i > 1 ? 10 : 0) - k * 8, '#2f7fb8', 2, 6); }
  g.globalAlpha = 1;
  txt(g, 'dry creek bed', 8, sy + 16, { col: '#5a3418', font: '800 11px Nunito' });
  txt(g, 'water held in the sand', 8, wt + 16, { col: '#fff', font: '800 11px Nunito', halo: '#4a3020' });
  txt(g, 'mud stays in the sand', w - 8, h - 8, { align: 'right', col: '#fff', font: '800 11px Nunito', halo: '#4a3020' });
  txt(g, 'soak', cx, sy - 6, { align: 'center', col: '#2a1408', font: '800 12px Nunito', halo: '#f4c99a' });
}

// 2. leaching black bean seeds in running water (toxins dissolve and wash away)
export function drawLeach(g, w, h, t) {
  g.clearRect(0, 0, w, h); sky(g, w, h, h * 0.22);
  const ws = h * 0.22;
  // rainforest bank
  g.fillStyle = '#3f6a3a'; g.fillRect(0, ws - 16, w, 18); for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? '#2f5a2e' : '#4b7a40'; g.beginPath(); g.arc(i * w / 17, ws - 14, 13 + (i * 7) % 9, Math.PI, 0); g.fill(); }
  const wg = g.createLinearGradient(0, ws, 0, h); wg.addColorStop(0, '#4f9cc4'); wg.addColorStop(1, '#2a6a8f'); g.fillStyle = wg; g.fillRect(0, ws, w, h - ws);
  // flow streaks
  g.strokeStyle = '#bfe6f7aa'; g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { const y = ws + 10 + (i * 37) % (h - ws - 20), x = ((t * 60 + i * 83) % (w + 80)) - 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y); g.stroke(); }
  // stones on the bed
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#6b6258' : '#857a6c'; g.beginPath(); g.ellipse(i * w / 8 + 10, h - 6, 20, 9, 0, 0, TAU); g.fill(); }
  // woven bag holding sliced seeds
  const bx = w * 0.3, by = h * 0.58;
  g.fillStyle = '#c9a46a'; g.beginPath(); g.ellipse(bx, by, 40, 30, 0, 0, TAU); g.fill();
  g.strokeStyle = '#7a5a30'; g.lineWidth = 1.2; g.save(); g.beginPath(); g.ellipse(bx, by, 40, 30, 0, 0, TAU); g.clip();
  for (let i = -8; i < 9; i++) { g.beginPath(); g.moveTo(bx + i * 9 - 40, by - 40); g.lineTo(bx + i * 9 + 40, by + 40); g.stroke(); g.beginPath(); g.moveTo(bx + i * 9 + 40, by - 40); g.lineTo(bx + i * 9 - 40, by + 40); g.stroke(); }
  for (let i = 0; i < 9; i++) { g.fillStyle = '#f2e6c8'; g.beginPath(); g.ellipse(bx - 22 + (i % 3) * 20, by - 14 + Math.floor(i / 3) * 14, 8, 5, i, 0, TAU); g.fill(); }
  g.restore(); g.strokeStyle = '#7a5a30'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 30); g.lineTo(bx - 8, ws - 10); g.stroke();
  // dissolved toxin particles drifting downstream
  for (let i = 0; i < 26; i++) { const k = (t * 0.25 + i / 26) % 1, x = bx + 30 + k * (w - bx - 10), y = by - 18 + ((i * 13) % 36) + Math.sin(k * 9 + i) * 6; g.globalAlpha = 1 - k; g.fillStyle = '#b04ad0'; g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  arrow(g, w - 92, ws + 16, w - 20, ws + 16, '#fff', 2.5, 7); txt(g, 'flowing water', w - 96, ws + 20, { align: 'right', col: '#fff', font: '800 11px Nunito', halo: '#2a6a8f' });
  txt(g, 'toxins dissolve and wash away', w - 8, h - 22, { align: 'right', col: '#f3d6ff', font: '800 11px Nunito', halo: '#2a5a7a' });
  txt(g, 'sliced seeds', bx, by + 46, { align: 'center', col: '#fff', font: '800 11px Nunito', halo: '#2a5a7a' });
}

// 3. Baiame's Ngunnhu: stone walls and pens across the Barwon River (top-down)
export function drawNgunnhu(g, w, h, t) {
  g.clearRect(0, 0, w, h);
  // banks
  g.fillStyle = '#c99a63'; g.fillRect(0, 0, w, h); dots(g, 300, 0, 0, w, h, ['#b5844f', '#ddb27c'], 11);
  const top = h * 0.16, bot = h * 0.88;
  const wg = g.createLinearGradient(0, top, 0, bot); wg.addColorStop(0, '#3f8fb5'); wg.addColorStop(0.5, '#4fa3c7'); wg.addColorStop(1, '#3a86ad'); g.fillStyle = wg; g.fillRect(0, top, w, bot - top);
  g.strokeStyle = '#d6f0fb88'; g.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) { const y = top + 8 + (i * 29) % (bot - top - 16), x = ((t * 45 + i * 71) % (w + 60)) - 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y); g.stroke(); }
  // stone pens: arcs of stones with gaps
  const pens = [[w * 0.32, h * 0.38, 34], [w * 0.55, h * 0.55, 30], [w * 0.78, h * 0.36, 32], [w * 0.36, h * 0.72, 28], [w * 0.75, h * 0.72, 26]];
  const stone = (x, y, r) => { g.fillStyle = '#7d7468'; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, TAU); g.fill(); g.fillStyle = '#a69b8c'; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.25, r * 0.45, r * 0.35, 0, 0, TAU); g.fill(); };
  for (const [cx, cy, r] of pens) { for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; if (a > 2.7 && a < 3.6) continue; stone(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 4.2); } }
  // fish: some swimming in through openings, some held in pens
  for (let i = 0; i < 9; i++) {
    const p = pens[i % pens.length], a = t * (0.8 + i * 0.07) + i, inPen = i < 6;
    const x = inPen ? p[0] + Math.cos(a) * p[2] * 0.5 : ((t * 30 + i * 90) % (w + 40)) - 20, y = inPen ? p[1] + Math.sin(a) * p[2] * 0.35 : top + 16 + i * 9;
    const dir = inPen ? a + Math.PI / 2 : 0;
    g.save(); g.translate(x, y); g.rotate(dir); g.fillStyle = '#2f3d3f'; g.beginPath(); g.ellipse(0, 0, 8, 3, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-7, 0); g.lineTo(-12, -3.5); g.lineTo(-12, 3.5); g.closePath(); g.fill(); g.restore();
  }
  arrow(g, 14, top + (bot - top) / 2, 56, top + (bot - top) / 2, '#fff', 2.5, 7);
  txt(g, 'Barwon River flow', 10, top - 6, { col: '#3a2410', font: '800 11px Nunito' });
  txt(g, 'water flows through the gaps, fish are held in the pens', w / 2, h - 5, { align: 'center', col: '#3a2410', font: '800 10.5px Nunito' });
}
