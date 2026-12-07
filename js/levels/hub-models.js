// Creek Crisis hub: procedural models for the world-map diorama (landmarks, vegetation, props).
// Everything is built in code: rounded boxes, lathes, extrusions and canvas textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../engine.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- small helpers ---------- */
export const css = (hex, f = 1) => { const n = parseInt(hex.slice(1), 16); const c = v => Math.max(0, Math.min(255, v * f)) | 0; return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`; };
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const nz3 = (x, y, z, f) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.31 + 0.7) * Math.sin(z * f * 0.87 + 2.1) + 0.5 * Math.sin(x * f * 2.1 + z * f * 1.7 + 0.4) * Math.sin(y * f * 2.3 + 1.9);
// strip to position+normal and make non-indexed so geometries can be merged
function prep(g) { if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g.index ? g.toNonIndexed() : g; }
// smooth, lumpy blob (indexed so normals are smooth), returned non-indexed
export function blob(r, detail = 1, amt = 0.18, freq = 6, seed = 0) {
  let g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + amt * nz3(x + seed, y - seed * 0.7, z + seed * 1.3, freq / r * 0.2); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g.toNonIndexed();
}
// paint vertex colours with fn(x,y,z) -> THREE.Color
export function paint(g, fn) { const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const col = h => new THREE.Color(h);

/* ---------- kit: material + mesh helpers shared by all builders ---------- */
export function makeKit(E, U) {
  const K = { E, U, anim: [], hq: E.q === 'high' };
  K.std = (color, rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, o));
  K.put = (p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  K.rb = (w, h, d, r = 0.02, s = 1) => new RoundedBoxGeometry(w, h, d, s, Math.max(0.002, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
  K.box = (p, w, h, d, mat, x = 0, y = 0, z = 0, r = 0.02, s = 1) => K.put(p, K.rb(w, h, d, r, s), mat, x, y + h / 2, z);
  K.cyl = (p, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 14) => K.put(p, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y + h / 2, z);
  K.tex = (w, h, draw, rep) => E.M.tex(w, h, draw, rep);
  // shared soft contact-shadow decal
  const blobT = K.tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(20,16,8,0.75)'); gr.addColorStop(0.55, 'rgba(20,16,8,0.35)'); gr.addColorStop(1, 'rgba(20,16,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  K.decal = (p, w, d, op = 0.5, x = 0, y = 0.012, z = 0, t = blobT) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; p.add(m); return m; };
  // gable roof, ridge along x, over a w x d footprint whose wall tops are at y0; rise h
  K.roof = (p, w, d, y0, h, mat, over = 0.08, t = 0.035) => {
    const a = Math.atan2(h, d / 2), L = Math.hypot(d / 2, h) + over;
    for (const s of [1, -1]) {
      const m = K.put(p, K.rb(w + over * 2, t, L, 0.012, 1), mat, 0, 0, 0, s * a, 0, 0);
      const cz = (Math.hypot(d / 2, h) - over) / 2; // centre along slope measured from ridge
      m.position.set(0, y0 + h - Math.sin(a) * cz + t / 2, s * Math.cos(a) * cz);
    }
    K.box(p, w + over * 2, 0.04, 0.06, mat, 0, y0 + h - 0.005, 0, 0.015); // ridge cap
    return a;
  };
  // triangular attic fill under a gable roof
  K.gable = (p, w, d, y0, h, mat) => {
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-w / 2, y0, 0);
    return K.put(p, g, mat);
  };
  // framed window on the +z face (rotate the returned group for other faces)
  K.glass = K.std(0x2a4556, 0.12, 0.6, { emissive: 0x0c1820 });
  K.frame = K.std(0xf4f1ea, 0.6);
  K.win = (p, x, y, z, w, h, ry = 0, frame = K.frame) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
    K.put(g, K.rb(w + 0.045, h + 0.045, 0.02, 0.006, 1), frame, 0, 0, 0.004);
    K.put(g, new THREE.BoxGeometry(w, h, 0.02), K.glass, 0, 0, 0.012);
    K.put(g, new THREE.BoxGeometry(0.012, h, 0.012), frame, 0, 0, 0.022);
    K.put(g, new THREE.BoxGeometry(w + 0.08, 0.025, 0.05), frame, 0, -h / 2 - 0.03, 0.02);
    return g;
  };
  /* canvas textures */
  K.brick = (base, mortar, rep) => K.tex(256, 256, (g, w, h) => { g.fillStyle = mortar; g.fillRect(0, 0, w, h); const bh = 16, bw = 42; for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) { g.fillStyle = css(base, 0.86 + Math.random() * 0.24); g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1.5, r * bh + 1.5, bw - 3, bh - 3); } }, rep);
  K.corr = (base, vertical = true, rep = [1, 1], n = 64) => K.tex(256, 256, (g, w, h) => { for (let i = 0; i < n; i++) { const gr = vertical ? g.createLinearGradient(i * w / n, 0, (i + 1) * w / n, 0) : g.createLinearGradient(0, i * h / n, 0, (i + 1) * h / n); gr.addColorStop(0, css(base, 0.84)); gr.addColorStop(0.45, css(base, 1.12)); gr.addColorStop(1, css(base, 0.9)); g.fillStyle = gr; if (vertical) g.fillRect(i * w / n, 0, w / n + 1, h); else g.fillRect(0, i * h / n, w, h / n + 1); } g.globalAlpha = 0.06; for (let i = 0; i < 40; i++) { g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff'; g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 3 + Math.random() * 30); } }, rep);
  K.solarT = K.tex(128, 128, (g, w, h) => { g.fillStyle = '#c8ccd2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const gr = g.createLinearGradient(0, j * 21, w, j * 21 + 20); gr.addColorStop(0, '#1b2f5a'); gr.addColorStop(1, '#2b4a86'); g.fillStyle = gr; g.fillRect(3 + i * 31, 3 + j * 20.8, 29, 19); } g.strokeStyle = 'rgba(160,190,230,.35)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(3 + i * 31 + 14.5, 3); g.lineTo(3 + i * 31 + 14.5, h - 3); g.stroke(); } });
  K.solar = (p, w, d, x, y, z, rx = 0, ry = 0) => K.put(p, K.rb(w, 0.025, d, 0.008, 1), K.std(0xffffff, 0.25, 0.4, { map: K.solarT }), x, y, z, rx, ry, 0);
  K.sign = (w, h, draw) => { const t = K.tex(w, h, draw); t.anisotropy = 8; return K.std(0xffffff, 0.55, 0, { map: t }); };
  K.wood = (base = '#8a6440', dark = '#5e4128') => E.M.wood({ base, dark });
  return K;
}

/* ---------- reusable vegetation geometry ---------- */
export function vegGeos(seed = 7) {
  const R = mulberry(seed), out = {};
  // eucalypt canopy variants: clumped, slightly drooping, darker underneath
  out.canopy = [0, 1, 2].map(v => {
    const parts = [], n = 5 + v;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + R() * 0.8, rr = 0.12 + R() * 0.26;
      const b = blob(0.2 + R() * 0.12, 1, 0.22, 6, k * 3.1 + v); b.scale(1.15, 0.62, 1.15);
      b.translate(Math.cos(a) * rr, 1.02 + R() * 0.38 + (k === 0 ? 0.25 : 0), Math.sin(a) * rr); parts.push(b);
    }
    return paint(mergeGeometries(parts), (x, y, z, c) => { const k = THREE.MathUtils.clamp((y - 0.9) / 0.7, 0, 1); c.setRGB(0.42 + 0.58 * k, 0.45 + 0.55 * k, 0.4 + 0.6 * k); });
  });
  // pale gum trunk with two forks
  const tr = [prep(new THREE.CylinderGeometry(0.026, 0.05, 1.05, 6, 3).translate(0, 0.52, 0))];
  for (const s of [-1, 1]) { const b = prep(new THREE.CylinderGeometry(0.012, 0.022, 0.5, 5)); b.rotateZ(s * 0.55); b.translate(s * 0.12, 1.05, 0); tr.push(b); }
  out.trunk = paint(mergeGeometries(tr), (x, y, z, c) => { const k = THREE.MathUtils.clamp(y / 0.8, 0, 1); c.setRGB(0.55 + 0.4 * k, 0.5 + 0.4 * k, 0.45 + 0.36 * k); });
  // shrub: two squashed blobs
  out.shrub = paint(mergeGeometries([blob(0.17, 1, 0.25, 6, 1).scale(1, 0.75, 1).translate(0, 0.1, 0), blob(0.12, 1, 0.25, 6, 4).scale(1, 0.8, 1).translate(0.12, 0.08, 0.05)]), (x, y, z, c) => { const k = THREE.MathUtils.clamp(y / 0.25, 0, 1); c.setRGB(0.5 + 0.5 * k, 0.5 + 0.5 * k, 0.5 + 0.5 * k); });
  // sandstone rock (faceted)
  { let g = new THREE.IcosahedronGeometry(0.16, 0); g = g.toNonIndexed(); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.25 * nz3(x, y, z, 14); p.setXYZ(i, x * k * 1.2, Math.max(-0.03, y * k * 0.7), z * k); } g.computeVertexNormals(); g.deleteAttribute('uv'); out.rock = g; }
  // grass tuft: fan of thin blades
  { const bl = []; for (let k = 0; k < 6; k++) { const c = prep(new THREE.ConeGeometry(0.014, 0.2 + R() * 0.1, 3)); c.translate(0, 0.1, 0); c.rotateZ((R() - 0.5) * 0.9); c.rotateY(k / 6 * Math.PI * 2); bl.push(c); } out.tuft = paint(mergeGeometries(bl), (x, y, z, c) => { const k = THREE.MathUtils.clamp(y / 0.25, 0, 1); c.setRGB(0.55 + 0.45 * k, 0.55 + 0.45 * k, 0.5 + 0.5 * k); }); }
  return out;
}

/* ---------- landmark 1: school science block (Particle Lab) ---------- */
export function buildSchool(K) {
  const g = new THREE.Group(), W = 3.3, D = 1.2, H = 1.15, y0 = 0.1;
  const conc = K.std(0xcfc9bc, 0.92), trim = K.std(0xefe9dc, 0.6);
  const brick = K.std(0xffffff, 0.92, 0, { map: K.brick('#c99a6b', '#eadfca', [3.2, 1.1]) });
  const brickS = K.std(0xffffff, 0.92, 0, { map: K.brick('#c99a6b', '#eadfca', [1.2, 1.1]) });
  const roofM = K.std(0xffffff, 0.55, 0.35, { map: K.corr('#5f7480', true, [6, 1]) });
  K.box(g, 4.3, 0.1, 2.6, conc, 0, 0, 0.25, 0.03, 1);
  K.decal(g, 4.4, 2.1, 0.45, 0, 0.105, 0);
  const body = K.put(g, K.rb(W, H, D, 0.03, 2), [brickS, brickS, brick, brick, brick, brick][0], 0, y0 + H / 2, 0);
  body.material = [brickS, brickS, brick, brick, brick, brick];
  K.box(g, W + 0.05, 0.06, D + 0.05, trim, 0, y0 + 0.55, 0, 0.012);
  K.box(g, W + 0.05, 0.08, D + 0.05, trim, 0, y0 + H - 0.04, 0, 0.012);
  for (const row of [0.33, 0.86]) for (const x of [-1.42, -1.0, -0.58, 0.58, 1.0, 1.42]) K.win(g, x, y0 + row, D / 2, 0.3, 0.27);
  for (const row of [0.33, 0.86]) for (const z of [-0.25, 0.25]) { K.win(g, W / 2, y0 + row, z, 0.26, 0.26, Math.PI / 2); K.win(g, -W / 2, y0 + row, z, 0.26, 0.26, -Math.PI / 2); }
  // glazed stair core + entry doors
  const core = K.box(g, 0.62, H + 0.22, 0.2, trim, 0, y0, D / 2 + 0.04, 0.02);
  K.put(g, new THREE.BoxGeometry(0.46, 0.5, 0.02), K.glass, 0, y0 + 0.86, D / 2 + 0.15);
  K.put(g, new THREE.BoxGeometry(0.44, 0.42, 0.02), K.glass, 0, y0 + 0.24, D / 2 + 0.15);
  K.put(g, new THREE.BoxGeometry(0.015, 0.42, 0.03), trim, 0, y0 + 0.24, D / 2 + 0.16);
  K.box(g, 1.1, 0.04, 0.55, K.std(0x2f7f8f, 0.5), 0, y0 + 0.56, D / 2 + 0.4, 0.015);
  for (const x of [-0.5, 0.5]) K.cyl(g, 0.018, 0.018, 0.56, trim, x, y0, D / 2 + 0.64, 8);
  // roof with solar array, vents and satellite dish
  const a = K.roof(g, W, D, y0 + H, 0.3, roofM, 0.12);
  K.gable(g, W, D, y0 + H, 0.3, brickS);
  for (const x of [-1.2, -0.75, -0.3]) K.solar(g, 0.4, 0.42, x, y0 + H + 0.17, D / 4 - 0.02, a);
  for (const x of [0.6, 1.25]) K.cyl(g, 0.035, 0.035, 0.18, K.std(0xb8bec2, 0.35, 0.8), x, y0 + H + 0.08, -0.32, 10);
  const dish = new THREE.Group(); dish.position.set(1.05, y0 + H + 0.25, 0.12); g.add(dish);
  K.cyl(dish, 0.02, 0.03, 0.22, trim, 0, -0.12, 0, 8);
  const dg = new THREE.Group(); dg.position.y = 0.12; dg.rotation.x = -0.95; dish.add(dg);
  const pts = []; for (let i = 0; i <= 10; i++) { const r = i / 10 * 0.24; pts.push(new THREE.Vector2(r, r * r * 1.7)); }
  K.put(dg, new THREE.LatheGeometry(pts, 24), K.std(0xf4f4f0, 0.4, 0, { side: THREE.DoubleSide }));
  K.put(dg, new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5), trim, 0, 0.11, 0);
  K.put(dg, K.rb(0.04, 0.04, 0.04, 0.01), K.std(0x30363a, 0.5), 0, 0.21, 0);
  // free-standing sign with microscope icon
  const sg = new THREE.Group(); sg.position.set(-1.75, y0, 1.25); sg.rotation.y = 0.25; g.add(sg);
  for (const x of [-0.42, 0.42]) K.cyl(sg, 0.025, 0.025, 0.62, K.std(0x4a5258, 0.4, 0.6), x, 0, 0, 8);
  const sm = K.sign(512, 220, (c, w, h) => {
    c.fillStyle = '#0e5e6f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fbf7ee'; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 18); c.fill();
    c.save(); c.translate(105, 112); c.fillStyle = '#0e5e6f'; c.strokeStyle = '#0e5e6f'; c.lineCap = 'round';
    c.fillRect(-55, 60, 110, 16); c.lineWidth = 16; c.beginPath(); c.arc(-10, 10, 50, -1.2, 1.4); c.stroke();
    c.save(); c.rotate(-0.45); c.fillRect(-14, -88, 28, 78); c.fillRect(-20, -96, 40, 14); c.fillRect(-9, -10, 18, 20); c.restore();
    c.fillRect(-40, 14, 70, 10); c.beginPath(); c.arc(16, -2, 7, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#0e5e6f'; c.font = '800 30px Nunito, sans-serif'; c.fillText('GUMTREE CREEK HIGH', 200, 62);
    c.fillStyle = '#ff8a2a'; c.font = '800 66px "Baloo 2", Nunito, sans-serif'; c.fillText('SCIENCE', 196, 130);
    c.fillStyle = '#33484c'; c.font = '700 30px Nunito, sans-serif'; c.fillText('Particle Lab', 202, 176);
  });
  K.put(sg, K.rb(1.0, 0.43, 0.05, 0.02), [K.frame, K.frame, K.frame, K.frame, sm, K.frame], 0, 0.5, 0);
  // shade sail over an outdoor bench
  const sail = new THREE.Group(); sail.position.set(1.65, y0, 1.05); g.add(sail);
  const P = [[-0.55, 0.85, -0.25], [0.6, 0.7, -0.35], [0.05, 0.95, 0.55]];
  for (const [x, y, z] of P) K.cyl(sail, 0.018, 0.022, y + 0.05, K.std(0x5a6166, 0.4, 0.7), x * 1.05, 0, z * 1.05, 8);
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); sgeo.computeVertexNormals();
  K.put(sail, sgeo, K.std(0x2aa3a0, 0.8, 0, { side: THREE.DoubleSide }));
  const wd = K.wood('#a8784c', '#6e4a2c');
  K.box(sail, 0.6, 0.03, 0.18, wd, 0, 0.18, 0, 0.01); for (const x of [-0.25, 0.25]) K.box(sail, 0.03, 0.18, 0.15, K.std(0x5a6166, 0.4, 0.6), x, 0, 0);
  return { group: g, top: y0 + H + 0.55 };
}

/* ---------- landmark 2: field station shed (Field Lab) ---------- */
export function buildFieldLab(K) {
  const g = new THREE.Group(), W = 1.9, D = 1.25, H = 0.82, y0 = 0.06;
  const green = K.std(0xffffff, 0.6, 0.2, { map: K.corr('#6f8a5e', true, [3, 1]) });
  const zinc = K.std(0xffffff, 0.38, 0.75, { map: K.corr('#b9c0c2', true, [5, 1]) });
  const trim = K.std(0xe7e2d2, 0.6);
  K.box(g, 3.1, 0.06, 2.3, K.std(0xa89f8e, 0.95), 0, 0, 0.2, 0.02, 1);
  K.decal(g, 3.0, 2.0, 0.4, 0, 0.065, 0);
  K.box(g, W, H, D, green, 0, y0, 0, 0.015, 1);
  K.roof(g, W, D, y0 + H, 0.36, zinc, 0.1, 0.03);
  K.gable(g, W, D, y0 + H, 0.36, green);
  // roller door, personnel door, window, sign
  K.put(g, K.rb(0.74, 0.64, 0.03, 0.01), K.std(0xffffff, 0.5, 0.3, { map: K.corr('#d7dad6', false, [1, 1], 26) }), -0.4, y0 + 0.32, D / 2 + 0.01);
  K.box(g, 0.82, 0.07, 0.06, trim, -0.4, y0 + 0.64, D / 2 + 0.02, 0.01);
  K.box(g, 0.28, 0.56, 0.03, K.std(0xf2efe6, 0.6), 0.32, y0, D / 2 + 0.01, 0.01);
  K.put(g, new THREE.SphereGeometry(0.014, 8, 6), K.std(0xc0a060, 0.3, 0.9), 0.42, y0 + 0.28, D / 2 + 0.03);
  K.win(g, 0.72, y0 + 0.45, D / 2, 0.26, 0.22);
  K.win(g, W / 2, y0 + 0.45, -0.15, 0.32, 0.24, Math.PI / 2);
  const sm = K.sign(512, 128, (c, w, h) => { c.fillStyle = '#fbf7ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f5a3a'; c.fillRect(0, 0, 18, h); c.font = '800 54px "Baloo 2", Nunito, sans-serif'; c.fillStyle = '#23403a'; c.fillText('FIELD STATION', 40, 66); c.font = '700 28px Nunito, sans-serif'; c.fillStyle = '#5b6b6e'; c.fillText('Gumtree Creek catchment', 42, 106); });
  K.put(g, K.rb(0.7, 0.18, 0.02, 0.006), [trim, trim, trim, trim, sm, trim], 0.25, y0 + H + 0.1, D / 2 + 0.03);
  // gutter + downpipe + corrugated rainwater tank
  K.put(g, new THREE.CylinderGeometry(0.025, 0.025, W + 0.2, 8), K.std(0xb9c0c2, 0.4, 0.7), 0, y0 + H + 0.01, D / 2 + 0.11, 0, 0, Math.PI / 2);
  const tank = new THREE.Group(); tank.position.set(W / 2 + 0.48, 0.06, 0.1); g.add(tank);
  K.cyl(tank, 0.36, 0.36, 0.06, K.std(0x8c8478, 0.9), 0, 0, 0, 20);
  K.put(tank, new THREE.CylinderGeometry(0.32, 0.32, 0.82, 28, 1, false), K.std(0xffffff, 0.4, 0.6, { map: K.corr('#9fb0a8', false, [4, 1], 30) }), 0, 0.47, 0);
  K.put(tank, new THREE.ConeGeometry(0.33, 0.1, 28), K.std(0xa8b8b0, 0.4, 0.6), 0, 0.93, 0);
  K.put(tank, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), K.std(0x3a4a42, 0.5), 0, 0.99, 0);
  K.put(tank, new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), K.std(0x4d7a90, 0.4, 0.5), 0.12, 0.2, 0.3, Math.PI / 2, 0, 0);
  K.put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), K.std(0xb9c0c2, 0.4, 0.7), W / 2 + 0.1, y0 + H - 0.25, D / 2 + 0.11);
  K.put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), K.std(0xb9c0c2, 0.4, 0.7), W / 2 + 0.33, y0 + H - 0.0, D / 2 + 0.11 - 0.2, 0.0, 0, Math.PI / 2 - 0.4);
  // outdoor bench with sample bottles + microscope
  const bn = new THREE.Group(); bn.position.set(-0.95, 0.06, D / 2 + 0.6); bn.rotation.y = 0.15; g.add(bn);
  const wd = K.wood('#b08250', '#73502e'), steel = K.std(0x6a7378, 0.4, 0.7);
  K.box(bn, 0.86, 0.04, 0.36, wd, 0, 0.4, 0, 0.012, 1);
  for (const [x, z] of [[-0.38, -0.14], [0.38, -0.14], [-0.38, 0.14], [0.38, 0.14]]) K.box(bn, 0.035, 0.4, 0.035, steel, x, 0, z, 0.005);
  K.box(bn, 0.78, 0.025, 0.3, wd, 0, 0.12, 0, 0.008);
  const cap = K.std(0x1f6fb2, 0.5), bot = K.std(0xe9f2f2, 0.15, 0, { transparent: true, opacity: 0.75 }), mud = K.std(0x7a5a30, 0.6);
  for (let i = 0; i < 5; i++) { const x = -0.33 + i * 0.075; K.cyl(bn, 0.026, 0.026, 0.1, i < 3 ? mud : bot, x, 0.44, -0.06, 12); K.cyl(bn, 0.02, 0.02, 0.025, cap, x, 0.54, -0.06, 10); }
  const ms = new THREE.Group(); ms.position.set(0.22, 0.44, 0.0); bn.add(ms);
  K.box(ms, 0.12, 0.025, 0.1, K.std(0xf2f2f2, 0.4), 0, 0, 0); K.box(ms, 0.03, 0.17, 0.04, K.std(0xf2f2f2, 0.4), 0, 0.02, -0.03);
  K.put(ms, new THREE.CylinderGeometry(0.018, 0.022, 0.13, 10), K.std(0x222a30, 0.4, 0.5), 0, 0.17, 0.005, 0.35, 0, 0);
  K.box(bn, 0.16, 0.012, 0.21, K.std(0xf9f6ea, 0.8), 0.0, 0.44, 0.08, 0.004);
  // weather mast with spinning anemometer
  const wm = new THREE.Group(); wm.position.set(-1.25, 0.06, -0.45); g.add(wm);
  K.cyl(wm, 0.015, 0.022, 1.55, K.std(0xc4c9cc, 0.35, 0.8), 0, 0, 0, 8);
  K.put(wm, new THREE.CylinderGeometry(0.008, 0.008, 0.4, 6), K.std(0xc4c9cc, 0.35, 0.8), 0, 1.38, 0, 0, 0, Math.PI / 2);
  K.solar(wm, 0.2, 0.16, 0.0, 0.8, 0.08, 0.7);
  K.box(wm, 0.1, 0.13, 0.06, K.std(0xf0f0ea, 0.5), 0, 0.55, 0.04, 0.01);
  const cups = new THREE.Group(); cups.position.set(0.2, 1.47, 0); wm.add(cups);
  K.cyl(cups, 0.006, 0.006, 0.08, K.std(0x333333, 0.5), 0, -0.09, 0, 6);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; K.put(cups, new THREE.CylinderGeometry(0.004, 0.004, 0.1, 4), K.std(0x333333, 0.5), Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05, 0, -a, Math.PI / 2); K.put(cups, new THREE.SphereGeometry(0.022, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), K.std(0xf2f2f2, 0.4, 0, { side: THREE.DoubleSide }), Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1, 0, 0, Math.PI / 2); }
  const vane = new THREE.Group(); vane.position.set(-0.2, 1.42, 0); wm.add(vane);
  K.put(vane, new THREE.BoxGeometry(0.16, 0.006, 0.006), K.std(0x333333, 0.5)); K.put(vane, new THREE.BoxGeometry(0.004, 0.06, 0.05), K.std(0xff8a2a, 0.5), 0, 0, -0.07, 0, Math.PI / 2, 0);
  K.anim.push((dt, t) => { cups.rotation.y -= dt * 4.2; vane.rotation.y = 0.4 + Math.sin(t * 0.7) * 0.25; });
  return { group: g, top: 1.75 };
}

/* ---------- landmark 3: Coolamon Camp (river red gum, coolamon, grinding stones, small fire) ---------- */
export function buildCamp(K, canopyMat) {
  const g = new THREE.Group();
  const dirt = K.tex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(176,140,96,1)'); gr.addColorStop(0.7, 'rgba(160,128,86,0.85)'); gr.addColorStop(1, 'rgba(160,128,86,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${90 + Math.random() * 80},${70 + Math.random() * 60},${40 + Math.random() * 40},${Math.random() * 0.35})`; const r = Math.hypot(Math.random() - 0.5, Math.random() - 0.5); c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 3); } });
  K.decal(g, 3.4, 3.0, 0.95, 0.2, 0.02, 0.3, dirt);
  // river red gum: thick, leaning, mottled trunk
  const bark = K.tex(256, 512, (c, w, h) => { c.fillStyle = '#d8cfc2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const cs = ['#bfb4a3', '#e8e1d6', '#a89a86', '#cdb79b', '#9c8b78', '#e2d0b4']; c.fillStyle = cs[i % cs.length]; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 14 + Math.random() * 50, 0, 0, 7); c.fill(); } c.globalAlpha = 1; }, [2, 1]);
  const barkM = K.std(0xffffff, 0.85, 0, { map: bark });
  const tree = new THREE.Group(); tree.position.set(-0.55, 0, -0.55); g.add(tree);
  let tg = new THREE.CylinderGeometry(0.13, 0.27, 1.35, 12, 8); const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 3 + y * 4) + (y < -0.5 ? 0.35 * (-0.5 - y) : 0); p.setXYZ(i, x * k + y * 0.08, y, z * k); }
  tg.computeVertexNormals(); K.put(tree, tg, barkM, 0, 0.66, 0);
  const limbs = [[0.9, 0.5, 0.0], [0.8, -0.6, 2.1], [0.75, 0.6, 4.0], [0.7, 0.3, 5.3]];
  for (const [len, tilt, ay] of limbs) { const lg = new THREE.CylinderGeometry(0.05, 0.1, len, 8); lg.translate(0, len / 2, 0); const m = K.put(tree, lg, barkM, 0.05, 1.18, 0); m.rotation.set(0, ay, 0.75 + tilt * 0.2, 'YXZ'); }
  const cR = mulberry(31);
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + cR(), r = i < 2 ? 0.2 : 0.55 + cR() * 0.55; const b = blob(0.34 + cR() * 0.16, 1, 0.22, 6, i * 2.3); b.scale(1.25, 0.6, 1.25); const c = paint(b, (x, y, z, cc) => { const k = THREE.MathUtils.clamp(y / 0.25 + 0.5, 0, 1); cc.setRGB(0.5 + 0.5 * k, 0.5 + 0.5 * k, 0.45 + 0.55 * k); }); K.put(tree, c, canopyMat, Math.cos(a) * r, 1.75 + cR() * 0.4 + (i < 2 ? 0.3 : 0), Math.sin(a) * r); }
  K.decal(g, 3.0, 2.6, 0.35, -0.3, 0.025, -0.1);
  // campfire: stone ring, crossed logs, glowing coals, smoke
  const fire = new THREE.Group(); fire.position.set(0.85, 0, 0.35); g.add(fire);
  const stoneM = K.std(0x8d8578, 0.9);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const s = blob(0.055 + (i % 3) * 0.01, 0, 0.2, 9, i); K.put(fire, s, stoneM, Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.2, i, i * 2, 0); }
  K.put(fire, new THREE.CircleGeometry(0.17, 20), K.std(0x2a2420, 1), 0, 0.012, 0, -Math.PI / 2);
  const logM = K.std(0x4a3526, 0.95), charM = K.std(0x1c1714, 1);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const l = K.put(fire, new THREE.CylinderGeometry(0.025, 0.03, 0.3, 8), i % 2 ? logM : charM, Math.cos(a) * 0.07, 0.07, Math.sin(a) * 0.07); l.rotation.set(0, -a, 1.15, 'YXZ'); }
  const coalM = K.std(0x3a1a0a, 0.8, 0, { emissive: 0xff5a14, emissiveIntensity: 1.4 });
  for (let i = 0; i < 9; i++) K.put(fire, new THREE.IcosahedronGeometry(0.022 + (i % 3) * 0.006, 0), coalM, (cR() - 0.5) * 0.18, 0.025, (cR() - 0.5) * 0.18, i, i, 0);
  let light = null; if (K.hq) { light = new THREE.PointLight(0xff7a2a, 0.9, 2.2, 2); light.position.set(0, 0.22, 0); fire.add(light); }
  const puffs = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 1, transparent: true, opacity: 0, depthWrite: false })); fire.add(m); puffs.push({ m, life: i / 9 * 4.5, x: (cR() - 0.5) * 0.06 }); }
  K.anim.push((dt, t) => {
    coalM.emissiveIntensity = 1.1 + 0.5 * Math.sin(t * 9) * Math.sin(t * 5.3 + 1) + 0.2 * Math.sin(t * 23);
    if (light) light.intensity = 0.7 + 0.35 * Math.sin(t * 8.3) * Math.sin(t * 3.1);
    for (const P of puffs) { P.life += dt; if (P.life > 4.5) { P.life = 0; P.x = (cR() - 0.5) * 0.06; } const k = P.life / 4.5; P.m.position.set(P.x + k * 0.35 + Math.sin(t + P.x * 50) * 0.04, 0.12 + k * 1.1, k * 0.1); P.m.scale.setScalar(0.5 + k * 2.2); P.m.material.opacity = 0.4 * Math.sin(Math.PI * Math.min(1, k * 1.2)) * (1 - k); }
  });
  // wooden coolamon (elongated shallow dish) holding seeds
  const cw = K.wood('#8d5a34', '#5e3a20');
  const cool = K.E.vessel(K.E.P.basin(0.2, 0.075), { mat: cw, thick: 0.014, seg: 28, rim: true });
  cool.group.scale.set(1.75, 1, 0.72); cool.group.position.set(-0.05, 0.02, 1.0); cool.group.rotation.y = 0.5; g.add(cool.group);
  cool.mesh.castShadow = true;
  const seedM = K.std(0xc49a5a, 0.85); const sg = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.012, 0), seedM, 60); const o3 = new THREE.Object3D();
  for (let i = 0; i < 60; i++) { const a = cR() * Math.PI * 2, r = Math.sqrt(cR()) * 0.15; o3.position.set(Math.cos(a) * r, 0.03 + 0.012 * (1 - r / 0.15) + cR() * 0.006, Math.sin(a) * r); o3.rotation.set(cR() * 3, cR() * 3, 0); o3.updateMatrix(); sg.setMatrixAt(i, o3.matrix); }
  cool.group.add(sg);
  // grinding stones: flat lower slab with worn hollow + round top stone
  const gs = new THREE.Group(); gs.position.set(0.3, 0, 1.25); gs.rotation.y = -0.3; g.add(gs);
  const slab = blob(0.2, 2, 0.06, 7, 5); slab.scale(1.5, 0.28, 1.05); K.put(gs, slab, K.std(0xb59872, 0.95), 0, 0.045, 0);
  K.put(gs, new THREE.CircleGeometry(0.11, 18).scale(1.5, 1, 0.8), K.std(0xd8c7a6, 1), 0, 0.103, 0, -Math.PI / 2);
  const top = blob(0.06, 2, 0.05, 7, 2); top.scale(1.2, 0.75, 1); K.put(gs, top, K.std(0x8a8276, 0.8), 0.05, 0.14, 0.0);
  // fallen log seat
  const lg = K.put(g, new THREE.CylinderGeometry(0.08, 0.1, 0.9, 10), K.std(0x7a6450, 0.9, 0, { map: bark }), 1.15, 0.09, -0.35, 0, 0.5, Math.PI / 2);
  return { group: g, top: 2.55 };
}

/* ---------- landmark 4: desalination plant ---------- */
export function buildDesal(K) {
  const g = new THREE.Group();
  const conc = K.std(0xd3cfc6, 0.92), white = K.std(0xffffff, 0.55, 0, { map: K.corr('#eef0ee', false, [1, 1], 18) }), blue = K.std(0x1f6fa8, 0.45, 0.2), steel = K.std(0x7b8890, 0.35, 0.8);
  K.box(g, 4.6, 0.08, 2.8, conc, 0, 0, 0.1, 0.03, 1);
  K.decal(g, 4.6, 2.8, 0.4, 0, 0.085, 0);
  // long process building at the back
  const bd = new THREE.Group(); bd.position.set(-0.2, 0.08, -0.75); g.add(bd);
  K.box(bd, 3.6, 0.78, 0.95, white, 0, 0, 0, 0.02, 1);
  K.box(bd, 3.62, 0.12, 0.97, blue, 0, 0.6, 0, 0.01);
  K.box(bd, 3.7, 0.05, 1.05, K.std(0xbfc4c6, 0.5, 0.4), 0, 0.78, 0, 0.01);
  for (let i = 0; i < 7; i++) K.win(bd, -1.5 + i * 0.5, 0.36, 0.475, 0.28, 0.16);
  for (const x of [-1.1, 0.3, 1.2]) K.box(bd, 0.3, 0.12, 0.25, K.std(0xa9b0b4, 0.5, 0.6), x, 0.83, -0.1, 0.02);
  const sm = K.sign(512, 96, (c, w, h) => { c.fillStyle = '#1f6fa8'; c.fillRect(0, 0, w, h); c.font = '800 48px "Baloo 2", Nunito, sans-serif'; c.fillStyle = '#fff'; c.fillText('DESALINATION PLANT', 20, 64); });
  K.put(bd, new THREE.PlaneGeometry(1.4, 0.26), sm, 0.95, 0.61, 0.486);
  // reverse-osmosis hall: open steel frame with racks of white pressure tubes
  const hall = new THREE.Group(); hall.position.set(-0.45, 0.08, 0.55); g.add(hall);
  for (const x of [-1.25, 0, 1.25]) for (const z of [-0.6, 0.6]) K.box(hall, 0.05, 0.95, 0.05, steel, x, 0, z, 0.008);
  for (const x of [-1.25, 0, 1.25]) K.box(hall, 0.05, 0.05, 1.25, steel, x, 0.95, 0, 0.008);
  for (const z of [-0.6, 0.6]) K.box(hall, 2.55, 0.05, 0.05, steel, 0, 0.95, z, 0.008);
  const tubeG = new THREE.CylinderGeometry(0.042, 0.042, 1.05, 14); tubeG.rotateZ(Math.PI / 2);
  const capG = new THREE.CylinderGeometry(0.048, 0.048, 0.05, 14); capG.rotateZ(Math.PI / 2);
  const tubes = new THREE.InstancedMesh(tubeG, new THREE.MeshPhysicalMaterial({ color: 0xf6f6f2, roughness: 0.3, clearcoat: 0.6 }), 2 * 4 * 6);
  const caps = new THREE.InstancedMesh(capG, K.std(0x3c4a55, 0.4, 0.5), 2 * 4 * 6 * 2);
  const o = new THREE.Object3D(); let n = 0, m = 0;
  for (const rx of [-0.62, 0.62]) for (let tier = 0; tier < 4; tier++) for (let r = 0; r < 6; r++) {
    o.position.set(rx, 0.18 + tier * 0.17, -0.42 + r * 0.17); o.updateMatrix(); tubes.setMatrixAt(n++, o.matrix);
    for (const s of [-1, 1]) { o.position.set(rx + s * 0.54, 0.18 + tier * 0.17, -0.42 + r * 0.17); o.updateMatrix(); caps.setMatrixAt(m++, o.matrix); }
  }
  tubes.castShadow = caps.castShadow = true; tubes.receiveShadow = true; hall.add(tubes, caps);
  for (const rx of [-0.62, 0.62]) for (const s of [-1, 1]) { K.box(hall, 0.04, 0.78, 1.0, blue, rx + s * 0.6, 0.05, 0, 0.01); }
  for (const rx of [-0.62, 0.62]) K.put(hall, new THREE.CylinderGeometry(0.035, 0.035, 1.0, 10), blue, rx - 0.6, 0.86, 0, Math.PI / 2, 0, 0);
  // storage tanks
  for (const [x, z, r] of [[1.75, -0.65, 0.38], [1.75, 0.45, 0.32]]) { K.cyl(g, r, r, 0.62, K.std(0xe9ece9, 0.45, 0.1), x, 0.08, z, 28); K.put(g, new THREE.SphereGeometry(r, 28, 8, 0, Math.PI * 2, 0, 0.5), K.std(0xdfe3e2, 0.45, 0.1), x, 0.7 - Math.cos(0.5) * r, z); K.cyl(g, r + 0.01, r + 0.01, 0.06, blue, x, 0.4, z, 28); }
  // pipe linking hall to tanks
  K.put(g, new THREE.CylinderGeometry(0.035, 0.035, 1.1, 10), blue, 1.15, 0.35, 0.45, 0, 0, Math.PI / 2);
  return { group: g, top: 1.55 };
}

/* ---------- landmark 5: creek monitoring station + jetty + sampling buoy ---------- */
export function buildStation(K, o) {
  const g = new THREE.Group(), deckY = o.deckY, L = o.len, wY = o.waterY;
  const wd = K.wood('#9a7048', '#664527'), post = K.std(0x5d4632, 0.9), teal = K.std(0x1f7f8a, 0.5), whiteM = K.std(0xf3f1ea, 0.55);
  K.box(g, 1.3, 0.05, 1.0, K.std(0xb0a693, 0.95), 0, 0, -0.15, 0.02, 1);
  // hut on short stumps
  const hut = new THREE.Group(); hut.position.set(-0.15, 0.05, -0.25); g.add(hut);
  for (const [x, z] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) K.box(hut, 0.05, 0.12, 0.05, post, x, 0, z, 0.01);
  K.box(hut, 0.66, 0.5, 0.52, whiteM, 0, 0.12, 0, 0.02, 1);
  K.box(hut, 0.67, 0.07, 0.53, teal, 0, 0.5, 0, 0.01);
  K.put(hut, K.rb(0.82, 0.035, 0.68, 0.01), K.std(0x6c7c84, 0.45, 0.6), 0, 0.68, 0, -0.12, 0, 0);
  K.box(hut, 0.2, 0.36, 0.02, teal, -0.12, 0.12, 0.26, 0.01);
  K.win(hut, 0.17, 0.4, 0.26, 0.16, 0.13);
  const sm = K.sign(256, 96, (c, w, h) => { c.fillStyle = '#fbf7ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f7f8a'; c.font = '800 30px "Baloo 2", Nunito, sans-serif'; c.fillText('WATER QUALITY', 14, 42); c.fillStyle = '#33484c'; c.font = '700 24px Nunito, sans-serif'; c.fillText('monitoring station', 16, 78); });
  K.put(hut, new THREE.PlaneGeometry(0.4, 0.15), sm, 0.0, 0.6, 0.262);
  // solar pole + antenna with blinking light
  const pole = K.std(0xc4c9cc, 0.35, 0.8);
  K.cyl(g, 0.014, 0.018, 1.05, pole, 0.45, 0.05, -0.45, 8); K.solar(g, 0.32, 0.24, 0.45, 1.0, -0.4, 0.6);
  K.cyl(g, 0.008, 0.012, 1.35, pole, -0.5, 0.05, -0.45, 6);
  const blink = K.std(0x400000, 0.4, 0, { emissive: 0xff2a1a, emissiveIntensity: 1 }); K.put(g, new THREE.SphereGeometry(0.025, 10, 8), blink, -0.5, 1.42, -0.45);
  // jetty out over the creek (+z)
  const jt = new THREE.Group(); g.add(jt);
  const nP = Math.round(L / 0.075);
  const plank = new THREE.InstancedMesh(K.rb(0.5, 0.025, 0.065, 0.006, 1), wd, nP); const o3 = new THREE.Object3D();
  for (let i = 0; i < nP; i++) { o3.position.set(0, deckY, 0.3 + i * 0.075); o3.rotation.y = (Math.sin(i * 7.3) * 0.02); o3.updateMatrix(); plank.setMatrixAt(i, o3.matrix); }
  plank.castShadow = plank.receiveShadow = true; jt.add(plank);
  for (const x of [-0.2, 0.2]) K.box(jt, 0.05, 0.05, L, post, x, deckY - 0.065, 0.3 + L / 2 - 0.04, 0.01);
  for (let z = 0.35; z < 0.3 + L; z += 0.5) for (const x of [-0.23, 0.23]) { K.cyl(jt, 0.032, 0.035, deckY - wY + 0.45, post, x, wY - 0.4, z, 8); }
  for (let z = 0.35; z < 0.3 + L; z += 0.5) K.cyl(jt, 0.015, 0.015, 0.3, post, 0.23, deckY, z, 6);
  K.box(jt, 0.03, 0.03, L - 0.1, wd, 0.23, deckY + 0.3, 0.3 + L / 2 - 0.05, 0.008);
  // equipment case on jetty
  K.box(jt, 0.16, 0.1, 0.11, K.std(0xffb51a, 0.5), -0.1, deckY + 0.012, 0.3 + L - 0.25, 0.015);
  // sampling buoy
  const buoy = new THREE.Group(); buoy.position.set(0.05, wY, 0.3 + L + 0.45); g.add(buoy);
  K.put(buoy, new THREE.CylinderGeometry(0.13, 0.11, 0.1, 20), K.std(0xffb51a, 0.4), 0, 0.02, 0);
  K.put(buoy, new THREE.SphereGeometry(0.1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), K.std(0xff7a1a, 0.4), 0, 0.07, 0);
  K.cyl(buoy, 0.008, 0.008, 0.28, pole, 0, 0.12, 0, 6);
  K.box(buoy, 0.12, 0.01, 0.1, K.std(0x1b2f5a, 0.3, 0.4), 0, 0.33, 0, 0.003);
  const bl = K.std(0x403000, 0.4, 0, { emissive: 0xffe066, emissiveIntensity: 1 }); K.put(buoy, new THREE.SphereGeometry(0.02, 8, 6), bl, 0, 0.42, 0);
  // tether from jetty end to buoy
  const tp = [new THREE.Vector3(-0.15, deckY, 0.3 + L - 0.05), new THREE.Vector3(-0.05, wY + 0.02, 0.3 + L + 0.2), new THREE.Vector3(0.05, wY + 0.05, 0.3 + L + 0.38)];
  K.put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), 12, 0.006, 5), K.std(0x222222, 0.6));
  K.anim.push((dt, t) => { buoy.position.y = wY + Math.sin(t * 1.6) * 0.012; buoy.rotation.z = Math.sin(t * 1.3) * 0.06; buoy.rotation.x = Math.sin(t * 1.1 + 1) * 0.05; blink.emissiveIntensity = (t % 1.6) < 0.18 ? 3 : 0.15; bl.emissiveIntensity = (t % 2.2) < 0.25 ? 2.5 : 0.2; });
  return { group: g, top: 1.6 };
}

/* ---------- town props ---------- */
export function car(K, color) {
  const g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
  K.put(g, K.rb(0.46, 0.12, 0.22, 0.045, 1), paint, 0, 0.1, 0);
  K.put(g, K.rb(0.26, 0.1, 0.2, 0.04, 1), K.glass, -0.02, 0.2, 0);
  K.put(g, K.rb(0.22, 0.03, 0.19, 0.012, 1), paint, -0.02, 0.255, 0);
  const tyre = K.std(0x1d1f22, 0.9), wg = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12); wg.rotateX(Math.PI / 2);
  for (const [x, z] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.1], [0.14, 0.1]]) K.put(g, wg, tyre, x, 0.05, z);
  return g;
}
export function house(K, R, wallHex, roofHex) {
  const g = new THREE.Group(), w = 0.9 + R() * 0.3, d = 0.65;
  const wall = K.std(0xffffff, 0.85, 0, { map: K.corr(wallHex, false, [1, 1], 20) });
  K.box(g, w + 0.2, 0.04, d + 0.25, K.std(0xbdb6a6, 0.95), 0, 0, 0.05, 0.01);
  K.box(g, w, 0.42, d, wall, 0, 0.04, 0, 0.01);
  K.roof(g, w, d, 0.46, 0.24, K.std(roofHex, 0.55, 0.3), 0.07, 0.03); K.gable(g, w, d, 0.46, 0.24, wall);
  K.win(g, -w / 4, 0.27, d / 2, 0.18, 0.14); K.win(g, w / 4, 0.27, d / 2, 0.18, 0.14);
  K.box(g, 0.13, 0.26, 0.02, K.std(0x7a4a2a, 0.6), 0, 0.04, d / 2 + 0.005, 0.005);
  K.box(g, 0.08, 0.2, 0.08, K.brickMat || K.std(0xa86a48, 0.9), w / 2 - 0.15, 0.6, -0.12, 0.01);
  return g;
}
