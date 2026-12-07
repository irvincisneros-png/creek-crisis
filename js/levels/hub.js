// Creek Crisis hub: a tabletop diorama of the Gumtree Creek valley (world map).
// Terrain, creek, ocean, vegetation and five clickable landmarks, all procedural.
import * as THREE from 'three';
import { makeKit, vegGeos, buildSchool, buildFieldLab, buildCamp, buildDesal, buildStation, car, house, mulberry, blob, paint } from './hub-models.js';

/* ---------- world shape ---------- */
const A = 12, B = 9, NPW = 5, BOT = -2.6;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let k = 0; k < o; k++) { s += a * (vn(x * f + k * 17.3, y * f - k * 9.1) * 2 - 1); f *= 2.03; a *= 0.5; } return s; }
// map the square [-1,1]^2 onto a rounded "squircle" tile
function sq(u, v) { const s = Math.max(Math.abs(u), Math.abs(v)); if (s < 1e-9) return [0, 0]; const th = Math.atan2(v, u), c = Math.cos(th), sn = Math.sin(th); const r = Math.pow(Math.pow(Math.abs(c) / A, NPW) + Math.pow(Math.abs(sn) / B, NPW), -1 / NPW); return [s * r * c, s * r * sn]; }
const inside = (x, z, m = 0) => Math.pow(Math.abs(x) / (A - m), NPW) + Math.pow(Math.abs(z) / (B - m), NPW) < 1;
const seaD = (x, z) => 0.6 * x + 0.8 * z + fbm(x * 0.12 + 3, z * 0.12) * 1.4; // distance "towards the sea"
const FARM = [[3.2, 5.5, '#c9b465'], [5.75, 8.1, 'plough'], [8.3, 10.7, '#7f9a45']];
const farmMask = (x, z) => sstep(2.4, 3.4, x) * sstep(-2.6, -3.6, z);
function nat(x, z) {
  const d = seaD(x, z), inl = sstep(6.5, -13, d);
  let land = 0.42 + 3.0 * Math.pow(inl, 1.45) + fbm(x * 0.16, z * 0.16, 5) * (0.22 + 1.1 * inl) + 0.6 * Math.max(0, fbm(x * 0.08 + 7, z * 0.08 - 2, 3)) * inl;
  land = mix(land, 0.95 + 0.12 * fbm(x * 0.3, z * 0.3, 2), farmMask(x, z) * 0.8);
  const w = sstep(5.0, 6.6, d);
  const beach = 0.40 - 0.43 * sstep(6.3, 7.9, d) - 0.85 * sstep(7.9, 11, d) + 0.012 * Math.sin(x * 3 + z * 2);
  return mix(land, beach, w);
}

/* ---------- creek centreline ---------- */
const CK = [[-10.3, -6.9], [-8.8, -5.5], [-7.6, -3.6], [-6.0, -2.0], [-3.6, -1.5], [-1.8, -0.4], [-0.7, 1.5], [1.1, 2.5], [2.9, 2.8], [4.5, 3.7], [5.8, 5.1], [6.9, 6.5], [8.0, 7.8]];
const NC = 300;
const LV = [
  { k: 'sort', learn: 'Look inside substances at the particle level and sort them into <b>pure substances</b> and <b>mixtures</b>.' },
  { k: 'lab', learn: 'Drain water from beneath an oil layer, filter muddy salt water, then recover salt by <b>evaporation</b>.' },
  { k: 'yandy', learn: 'Investigate how <b>yandying</b> separates seed from grit. Compare the grains moving through a shallow wooden dish.' },
  { k: 'desal', learn: 'Find out how a plant turns seawater into drinking water using <b>reverse osmosis</b>, separation on a huge scale.' },
  { k: 'creek', learn: 'Use everything you have learned to model the polluted creek and plan the <b>clean-up</b>.' }
];

const LOFF = [[0, 0, 0], [0.9, 0.2, 0], [-1.1, 0, 0], [0, 0, 0], [0, 0, 0]]; // nudge labels apart (world units)
let S = null; // per-visit state

export default {
  async enter(ctx) {
    const { E, C, go, hud } = ctx;
    const prm = new URLSearchParams(location.search);
    const clean = (!!C.G.stars.creek && C.G.creekClean !== false) || prm.get('state') === 'clean';
    const hq = E.q === 'high';
    const U = { t: { value: 0 } };
    const K = makeKit(E, U);
    S = { E, C, go, U, K, lms: [], hover: -1, lblHover: -1, opening: false, idle: 0, theta0: null, cleanups: [] };
    const R = mulberry(1234);
    const root = E.root;

    /* ---- scene, light, camera ---- */
    E.skyGradient('#9ccbe2', '#f3e7cf', '#d9ecef');
    const { sun } = E.lights({ sky: 0xd8ecff, ground: 0x7a6748, hemi: 0.95, sun: [-11, 19, 8], sunI: 2.7, sunColor: 0xffe5c0, shadow: 15.5, fillI: 0.35, fillColor: 0xbcd8ff });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 5; if (hq) sun.shadow.mapSize.set(3072, 3072);
    E.renderer.toneMappingExposure = 1.05;

    /* ---- creek path, widths, water levels ---- */
    const curve = new THREE.CatmullRomCurve3(CK.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const cps = curve.getSpacedPoints(NC);
    const CX = new Float32Array(NC + 1), CZ = new Float32Array(NC + 1), W = new Float32Array(NC + 1), WL = new Float32Array(NC + 1);
    let run = 99;
    for (let i = 0; i <= NC; i++) { const t = i / NC; CX[i] = cps[i].x; CZ[i] = cps[i].z; W[i] = (0.26 + 0.44 * Math.pow(t, 0.8)) * sstep(0, 0.03, t + 0.006); run = Math.min(run, nat(CX[i], CZ[i]) - 0.38); WL[i] = Math.max(0.025, run); }
    const near = (x, z) => { let bd = 1e9, bi = 0; for (let i = 0; i <= NC; i += 2) { const dx = x - CX[i], dz = z - CZ[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } } for (let i = Math.max(0, bi - 2); i <= Math.min(NC, bi + 2); i++) { const dx = x - CX[i], dz = z - CZ[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } } return { d: Math.sqrt(bd), i: bi }; };
    const tang = i => { const a = Math.max(0, i - 2), b = Math.min(NC, i + 2); const x = CX[b] - CX[a], z = CZ[b] - CZ[a], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

    /* ---- landmark sites ---- */
    const iSt = Math.round(NC * 0.6), iCp = Math.round(NC * 0.535);
    const nrm = i => { const [tx, tz] = tang(i); return [tz, -tx]; }; // points to the left of flow; pick sign below
    const north = i => { const [nx, nz] = nrm(i); return nz < 0 ? [nx, nz] : [-nx, -nz]; };
    const [sNx, sNz] = north(iSt), stD = W[iSt] + 0.95;
    const stPos = [CX[iSt] + sNx * stD, CZ[iSt] + sNz * stD];
    const [cNx, cNz] = north(iCp), cpD = W[iCp] + 1.55;
    const cpPos = [CX[iCp] - cNx * cpD, CZ[iCp] - cNz * cpD];
    const SITES = [
      { k: 'sort', x: -5.4, z: 2.7, r: 2.3, ry: 0.12, build: () => buildSchool(K) },
      { k: 'lab', x: -3.9, z: -4.1, r: 1.7, ry: 0.18, build: () => buildFieldLab(K) },
      { k: 'yandy', x: -9.3, z: -2.6, r: 1.8, ry: 0.35, build: () => buildCamp(K, canopyMat) },
      { k: 'desal', x: 8.2, z: -0.7, r: 2.4, ry: -0.42, build: () => buildDesal(K) },
      { k: 'creek', x: stPos[0], z: stPos[1], r: 1.0, ry: Math.atan2(-sNx, -sNz), h: WL[iSt] + 0.32, build: () => buildStation(K, { deckY: 0.07, len: stD - 0.15, waterY: WL[iSt] - (WL[iSt] + 0.32) }) }
    ];
    const PADS = SITES.map(s => ({ x: s.x, z: s.z, r: s.r, h: s.h ?? nat(s.x, s.z) }));
    const cpPad = { x: cpPos[0], z: cpPos[1], r: 1.15, h: nat(cpPos[0], cpPos[1]) }; PADS.push(cpPad);
    const HOUSES = [[-9.0, 6.3, 0.1], [-7.4, 6.6, -0.05], [-10.4, 3.2, 0.4], [-2.7, 7.0, 0.1], [-1.0, 7.4, -0.2], [-6.4, 7.4, 0.05], [5.9, -4.6, -0.3]];
    for (const [x, z] of HOUSES) PADS.push({ x, z, r: 0.75, h: nat(x, z) });
    const padify = (x, z, h) => { for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.3) h = mix(p.h, h, sstep(p.r * 0.8, p.r * 1.3, d)); } return h; };
    const carve = (x, z, h) => {
      const n = near(x, z), w = W[n.i], wl = WL[n.i], t = n.i / NC;
      const bed = wl - 0.17 - 0.08 * t, vw = 0.9 + 1.7 * (1 - t);
      let ch; if (n.d < w) { const k = n.d / w; ch = bed + (wl + 0.04 - bed) * k * k; } else ch = wl + 0.04 + (n.d - w) * 0.4;
      return mix(Math.min(ch, h), h, sstep(w, w + vw, n.d));
    };
    const H = (x, z) => carve(x, z, padify(x, z, nat(x, z)));

    /* ---- road (with a bridge over the creek) ---- */
    const roadPts = [[-12.3, 4.3], [-8.5, 4.75], [-5.4, 4.75], [-2.6, 5.0], [cpPos[0] - 0.6, cpPos[1] + 1.5], [cpPos[0] + 1.9, cpPos[1] + 1.0], [3.45, 4.0], [4.5, 2.4], [6.2, 1.2], [7.6, 1.4], [8.9, 0.9]];
    const roadC = new THREE.CatmullRomCurve3(roadPts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const RN = 260, rps = roadC.getSpacedPoints(RN);
    const roadNear = (x, z) => { let bd = 1e9; for (let i = 0; i <= RN; i += 2) { const d = (x - rps[i].x) ** 2 + (z - rps[i].z) ** 2; if (d < bd) bd = d; } return Math.sqrt(bd); };

    /* ---- terrain mesh (vertex coloured) ---- */
    const N = hq ? 150 : 104, NV = (N + 1) * (N + 1);
    const X = new Float32Array(NV), Z = new Float32Array(NV), HH = new Float32Array(NV), CD = new Float32Array(NV), CI = new Uint16Array(NV);
    const pos = new Float32Array(NV * 3);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const k = j * (N + 1) + i, [x, z] = sq(-1 + 2 * i / N, -1 + 2 * j / N);
      const h = H(x, z), n = near(x, z);
      X[k] = x; Z[k] = z; HH[k] = h; CD[k] = n.d; CI[k] = n.i; pos.set([x, h, z], k * 3);
    }
    const idx = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ((i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
    const nrmA = tg.attributes.normal, colA = new Float32Array(NV * 3);
    const P = h => new THREE.Color(h);
    const cG1 = P('#6d8b3b'), cG2 = P('#9a9a4e'), cG3 = P('#4f7230'), cFor = P('#5a6a34'), cSoil = P('#8b6b45'), cRock = P('#b39a74'), cSand = P('#e6d3a3'), cWet = P('#c2a878'), cSea = P('#a88f62'), cBed = P(clean ? '#9c8156' : '#6a5236'), cPlough = P('#7d5e3e'), cRow = P('#6f8a3a');
    const tmp = new THREE.Color(), tmp2 = new THREE.Color();
    for (let k = 0; k < NV; k++) {
      const x = X[k], z = Z[k], h = HH[k], ny = nrmA.getY(k), d = seaD(x, z), inl = sstep(6.5, -13, d);
      const w = W[CI[k]], cd = CD[k];
      tmp.copy(cG1).lerp(cG2, sstep(0.42, 0.72, vn(x * 0.33 + 5, z * 0.33)) * 0.85);
      tmp.lerp(cFor, inl * 0.55);
      tmp.lerp(cG3, sstep(2.4, 0.5, cd - w) * 0.8);
      // farm paddocks
      const fm = farmMask(x, z);
      if (fm > 0.01) for (const [x0, x1, c] of FARM) { const e = sstep(x0, x0 + 0.15, x) * sstep(x1, x1 - 0.15, x) * sstep(-3.6, -3.8, z) * sstep(-8.8, -8.5, z); if (e <= 0) continue; if (c === 'plough') { tmp2.copy(cPlough).lerp(cRow, Math.sin(z * 9) > 0.35 ? 0.85 : 0); } else { tmp2.set(c); tmp2.multiplyScalar(0.94 + 0.08 * Math.sin(z * 14 + x * 0.5)); } tmp.lerp(tmp2, e * fm); }
      const slope = 1 - ny; tmp.lerp(cSoil, sstep(0.16, 0.36, slope) * 0.75); tmp.lerp(cRock, sstep(0.34, 0.6, slope));
      const sandK = sstep(0.62, 0.34, h) * sstep(4.8, 6.0, d); tmp.lerp(cSand, sandK);
      if (d > 5.5) { tmp.lerp(cWet, sstep(0.12, 0.0, h)); tmp.lerp(cSea, sstep(-0.05, -0.5, h)); }
      if (cd < w * 1.05 && CI[k] < NC - 4) tmp.lerp(cBed, sstep(w * 1.05, w * 0.7, cd));
      else tmp.lerp(cSoil, sstep(w + 0.25, w + 0.05, cd) * 0.6);
      const rn = roadNear(x, z); if (rn < 0.42) tmp.lerp(cSoil, sstep(0.42, 0.25, rn) * 0.5);
      tmp.multiplyScalar(0.9 + 0.2 * vn(x * 2.6, z * 2.6));
      colA.set([tmp.r, tmp.g, tmp.b], k * 3);
    }
    tg.setAttribute('color', new THREE.BufferAttribute(colA, 3));
    const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); terrain.receiveShadow = true; terrain.castShadow = true; root.add(terrain);

    /* ---- diorama sides: topsoil lip + earth strata + resin water section + plinth ---- */
    const ring = [];
    for (let i = 0; i < N; i++) ring.push(i); for (let j = 0; j < N; j++) ring.push(j * (N + 1) + N);
    for (let i = N; i > 0; i--) ring.push(N * (N + 1) + i); for (let j = N; j > 0; j--) ring.push(j * (N + 1));
    ring.push(ring[0]);
    const strata = K.tex(64, 1024, (g, w, h) => {
      const bands = [[0, '#3f2d1f'], [0.04, '#5a4029'], [0.1, '#a2663a'], [0.2, '#c98f55'], [0.28, '#d8b27a'], [0.42, '#c9a06a'], [0.5, '#e0c08b'], [0.6, '#8e8a80'], [0.66, '#26221e'], [0.685, '#77726a'], [0.8, '#5e5850'], [1, '#4a453f']];
      for (let b = 0; b < bands.length - 1; b++) { const y0 = bands[b][0] * h, y1 = bands[b + 1][0] * h; const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, bands[b][1]); gr.addColorStop(1, bands[b + 1][1]); g.fillStyle = gr; g.fillRect(0, y0, w, y1 - y0 + 1); }
      for (let i = 0; i < 900; i++) { const y = Math.random() * h; g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,220' : '30,20,10'},${0.05 + Math.random() * 0.12})`; g.fillRect(Math.random() * w, y, 1 + Math.random() * 5, 1 + Math.random() * 2.5); }
      g.strokeStyle = 'rgba(90,60,30,.25)'; for (let i = 0; i < 14; i++) { const y = h * (0.28 + Math.random() * 0.3); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - 0.5) * 8); g.stroke(); }
    });
    strata.wrapS = THREE.RepeatWrapping; strata.flipY = false; strata.needsUpdate = true;
    const TOPV = 7.6;
    {
      const sp = [], su = [], si = [], lp = [], lc = [], li = []; let acc = 0;
      const dark = P('#3d2c1e');
      for (let r = 0; r < ring.length; r++) {
        const k = ring[r], x = X[k], z = Z[k], h = HH[k];
        if (r) acc += Math.hypot(x - X[ring[r - 1]], z - Z[ring[r - 1]]);
        const yTop = h - 0.2;
        sp.push(x, yTop, z, x, BOT, z); su.push(acc / 4, (5 - yTop) / TOPV, acc / 4, (5 - BOT) / TOPV);
        lp.push(x, h, z, x, h - 0.07, z, x, yTop, z);
        tmp.setRGB(colA[k * 3], colA[k * 3 + 1], colA[k * 3 + 2]); lc.push(tmp.r, tmp.g, tmp.b); tmp.lerp(dark, 0.6); lc.push(tmp.r, tmp.g, tmp.b); lc.push(dark.r, dark.g, dark.b);
        if (r) { const a = (r - 1) * 2, b = r * 2; si.push(a, a + 1, b, b, a + 1, b + 1); const c = (r - 1) * 3, d = r * 3; li.push(c, c + 1, d, d, c + 1, d + 1, c + 1, c + 2, d + 1, d + 1, c + 2, d + 2); }
      }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setIndex(si); sg.computeVertexNormals();
      const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: strata, roughness: 0.95, side: THREE.DoubleSide })); sm.receiveShadow = true; root.add(sm);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3)); lg.setIndex(li); lg.computeVertexNormals();
      root.add(new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
      // translucent "resin" cross-section where the sea meets the tile edge
      const wp = [], wi = []; let n = 0;
      for (let r = 1; r < ring.length; r++) { const a = ring[r - 1], b = ring[r]; if (HH[a] >= 0 && HH[b] >= 0) continue; wp.push(X[a], Math.min(HH[a], 0) - 0.2, Z[a], X[a], 0, Z[a], X[b], Math.min(HH[b], 0) - 0.2, Z[b], X[b], 0, Z[b]); wi.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); n += 4; }
      if (n) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals(); const wm = new THREE.Mesh(wg, new THREE.MeshPhysicalMaterial({ color: clean ? 0x2f97b8 : 0x3d8ba0, roughness: 0.08, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 })); wm.renderOrder = 3; root.add(wm); }
      // bottom cap + walnut plinth + brass plaque
      const shp = new THREE.Shape(); for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), rr = Math.pow(Math.pow(Math.abs(c) / A, NPW) + Math.pow(Math.abs(s) / B, NPW), -1 / NPW) * 1.03; if (i) shp.lineTo(rr * c, rr * s); else shp.moveTo(rr * c, rr * s); }
      const pg = new THREE.ExtrudeGeometry(shp, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 3, curveSegments: 64 }); pg.rotateX(-Math.PI / 2); pg.translate(0, BOT - 0.47, 0);
      const woodT = E.M.wood({ base: '#5c3a22', dark: '#2e1c10', rings: 40 }).map; woodT.repeat.set(0.15, 0.15);
      const plinth = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({ map: woodT, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 })); plinth.receiveShadow = true; plinth.castShadow = true; root.add(plinth);
      const plaqueT = K.tex(1024, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#b8893a'); gr.addColorStop(0.5, '#f0d38a'); gr.addColorStop(1, '#a87b30'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#6e4e1c'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#3c2a10'; g.textAlign = 'center'; g.font = '800 40px "Baloo 2", Nunito, serif'; g.fillText('GUMTREE CREEK CATCHMENT', w / 2, 50); g.font = '700 22px Nunito, sans-serif'; g.fillText('Dharawal Country  ·  NSW South Coast  ·  scale model', w / 2, 80); });
      const brass = K.std(0xc49a48, 0.35, 0.85), plq = new THREE.Mesh(K.rb(4.2, 0.4, 0.04, 0.012, 1), [brass, brass, brass, brass, K.std(0xffffff, 0.3, 0.75, { map: plaqueT }), brass]);
      plq.position.set(-1.5, BOT - 0.25, B * 1.03 + 0.075); plq.rotation.x = -0.02; root.add(plq);
      const shT = K.tex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(30,40,50,.55)'); gr.addColorStop(0.6, 'rgba(30,40,50,.25)'); gr.addColorStop(1, 'rgba(30,40,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false })); fl.rotation.x = -Math.PI / 2; fl.position.y = BOT - 1.9; root.add(fl);
    }

    /* ---- water: shared animated normal map ---- */
    const wN = waterNormalTex();
    const waterify = (mat, amp, ocean) => {
      mat.onBeforeCompile = sh => {
        sh.uniforms.uT = U.t;
        sh.vertexShader = 'uniform float uT;\nattribute float aW;\nattribute float aD;\nvarying float vD;\nvarying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float wv = sin(position.x*1.9 + uT*1.3)*0.5 + sin(position.z*2.6 - uT*1.05 + position.x*0.7)*0.35 + sin((position.x+position.z)*4.1 + uT*2.2)*0.15;
          transformed.y += aW * wv * ${amp.toFixed(3)}; vD = aD; vWp = position;`);
        sh.fragmentShader = 'uniform float uT;\nvarying float vD;\nvarying vec3 vWp;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          ${ocean ? `float sw = sin(uT*1.4 + vWp.x*0.9 + vWp.z*0.6);
          float f = smoothstep(0.1, 0.0, vD - 0.035 - 0.03*sw);
          float f2 = smoothstep(0.035, 0.0, abs(vD - 0.22 - 0.07*sin(uT*0.8 + vWp.x*1.3 - vWp.z*0.4))) * 0.45;
          diffuseColor.a = mix(0.55, 0.93, smoothstep(0.0, 0.7, vD));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97,0.98,0.96), clamp(f + f2, 0.0, 1.0) * 0.9);
          diffuseColor.a = max(diffuseColor.a, f*0.95);` : `diffuseColor.rgb *= 0.92 + 0.12*sin(vWp.x*5.0 + vWp.z*3.0 + uT*0.6);`}`);
      };
      mat.customProgramCacheKey = () => 'hubwater' + (ocean ? 'o' : 'c') + amp;
      return mat;
    };

    /* ---- ocean: built from grid cells that sit below sea level ---- */
    {
      const used = new Int32Array(NV).fill(-1), op = [], oa = [], od = [], oc = [], ou = [], oi = []; let n = 0;
      const deep = P('#1b6a96'), mid = P('#2794b4'), shal = P('#62cfc4'), plume = P('#8a6a3e'), mouth = [CX[NC], CZ[NC]];
      const isEdge = k => { const i = k % (N + 1), j = (k / (N + 1)) | 0; return i === 0 || j === 0 || i === N || j === N; };
      const vid = k => { if (used[k] >= 0) return used[k]; const x = X[k], z = Z[k], dep = Math.max(0, -HH[k]); op.push(x, 0, z); ou.push(x * 0.12, z * 0.12); od.push(dep); oa.push(isEdge(k) ? 0 : sstep(0.0, 0.25, dep));
        tmp.copy(shal).lerp(mid, sstep(0.05, 0.4, dep)).lerp(deep, sstep(0.4, 0.95, dep));
        if (!clean) tmp.lerp(plume, 0.75 * sstep(3.6, 0.6, Math.hypot(x - mouth[0], z - mouth[1]) + fbm(x * 0.8, z * 0.8) * 0.8));
        oc.push(tmp.r, tmp.g, tmp.b); return used[k] = n++; };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if (Math.min(HH[a], HH[b], HH[c], HH[d]) > 0.06) continue; oi.push(vid(a), vid(c), vid(b), vid(b), vid(c), vid(d)); }
      const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); og.setAttribute('uv', new THREE.Float32BufferAttribute(ou, 2)); og.setAttribute('aW', new THREE.Float32BufferAttribute(oa, 1)); og.setAttribute('aD', new THREE.Float32BufferAttribute(od, 1)); og.setAttribute('color', new THREE.Float32BufferAttribute(oc, 3)); og.setIndex(oi); og.computeVertexNormals();
      const ot = wN.clone(); ot.needsUpdate = true; ot.repeat.set(1, 1);
      const om = waterify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.05, transparent: true, normalMap: ot, normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 1.2 }), 0.05, true);
      const ocean = new THREE.Mesh(og, om); ocean.receiveShadow = true; ocean.renderOrder = 2; root.add(ocean);
      S.oceanTex = ot;
    }

    /* ---- creek water ribbon ---- */
    let iEnd = NC; for (let i = NC; i > 0; i--) { if (H(CX[i], CZ[i]) > -0.06) { iEnd = i; break; } }
    {
      const cols = 6, rp = [], ru = [], ra = [], rd = [], ri = []; let acc = 0;
      for (let i = 0; i <= iEnd; i++) {
        const [tx, tz] = tang(i), nx = tz, nz = -tx, w = W[i] * 1.18 + 0.02; if (i) acc += Math.hypot(CX[i] - CX[i - 1], CZ[i] - CZ[i - 1]);
        for (let c = 0; c <= cols; c++) { const v = c / cols; rp.push(CX[i] + nx * (v - 0.5) * 2 * w, WL[i], CZ[i] + nz * (v - 0.5) * 2 * w); ru.push(acc * 0.5, v * 0.6); ra.push(Math.sin(v * Math.PI) * 0.6); rd.push(1); }
        if (i) for (let c = 0; c < cols; c++) { const a = (i - 1) * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1; ri.push(a, d, b, b, d, e); }
      }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.setAttribute('aW', new THREE.Float32BufferAttribute(ra, 1)); rg.setAttribute('aD', new THREE.Float32BufferAttribute(rd, 1)); rg.setIndex(ri); rg.computeVertexNormals();
      const ct = wN.clone(); ct.needsUpdate = true;
      const cm = waterify(clean
        ? new THREE.MeshStandardMaterial({ color: 0x3a9cc4, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.72, normalMap: ct, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 1.4 })
        : new THREE.MeshStandardMaterial({ color: 0x6e5432, roughness: 0.32, metalness: 0.0, normalMap: ct, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.9 }), 0.025, false);
      const creek = new THREE.Mesh(rg, cm); creek.receiveShadow = true; creek.renderOrder = 2; root.add(creek);
      S.creekTex = ct;
    }
    const along = (f, off = 0) => { const i0 = Math.max(0, Math.min(iEnd - 1, Math.floor(f))), k = f - i0, [tx, tz] = tang(i0); return [mix(CX[i0], CX[i0 + 1], k) + tz * off, mix(WL[i0], WL[i0 + 1], k), mix(CZ[i0], CZ[i0 + 1], k) - tx * off, tx, tz]; };

    /* ---- pollution (or recovery) on the creek ---- */
    if (!clean) {
      const cols = [0xd63a2f, 0xf2f2ee, 0x2f6fd0, 0xf0c419, 0x3aa05a, 0xe8e2d0];
      const nL = hq ? 46 : 26, lit = new THREE.InstancedMesh(K.rb(0.09, 0.035, 0.055, 0.012, 1), K.std(0xffffff, 0.5), nL);
      const L = []; for (let i = 0; i < nL; i++) { L.push({ f: 20 + R() * (iEnd - 30), o: (R() - 0.5) * 1.2, s: 0.7 + R() * 0.8, r: R() * 6 }); lit.setColorAt(i, new THREE.Color(cols[i % cols.length])); }
      root.add(lit); const o3 = new THREE.Object3D();
      S.anim = S.anim || []; S.anim.push((dt, t) => { for (let i = 0; i < nL; i++) { const l = L[i]; l.f += dt * 1.6; if (l.f > iEnd - 6) l.f = 20; const [x, y, z] = along(l.f, l.o * W[Math.floor(l.f)]); o3.position.set(x, y + 0.012 + Math.sin(t * 2 + i) * 0.006, z); o3.rotation.set(Math.sin(t + i) * 0.2, l.r + t * 0.3, 0); o3.scale.setScalar(l.s); o3.updateMatrix(); lit.setMatrixAt(i, o3.matrix); } lit.instanceMatrix.needsUpdate = true; });
      // rainbow oil sheen spreading from the carpark drain
      const sheenT = K.tex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 14; i++) { const r = 30 + i * 7; g.strokeStyle = `hsla(${(i * 37) % 360},85%,62%,${0.5 - i * 0.025})`; g.lineWidth = 7; g.beginPath(); for (let a = 0; a <= 64; a++) { const th = a / 64 * Math.PI * 2, rr = r * (1 + 0.18 * Math.sin(th * 3 + i) + 0.1 * Math.sin(th * 5 - i)); g.lineTo(w / 2 + Math.cos(th) * rr, h / 2 + Math.sin(th) * rr * 0.8); } g.stroke(); } const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(25,20,30,.55)'); gr.addColorStop(1, 'rgba(25,20,30,0)'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      const [ox, oy, oz] = along(iCp + 6, -0.25);
      const sheen = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshStandardMaterial({ map: sheenT, transparent: true, roughness: 0.05, metalness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      sheen.rotation.x = -Math.PI / 2; sheen.scale.set(1.5, 0.75, 1); sheen.position.set(ox, oy + 0.03, oz); sheen.renderOrder = 4; root.add(sheen);
      const [tx, tz] = tang(iCp + 6); sheen.rotation.z = Math.atan2(tz, tx);
      S.anim.push((dt, t) => { sheen.material.map.rotation = Math.sin(t * 0.2) * 0.3; sheen.material.map.center.set(0.5, 0.5); });
      // brown sediment plume + foam scum near the mouth handled in ocean colours
    } else {
      // jumping fish + splash rings
      const fishG = new THREE.SphereGeometry(0.05, 12, 8); fishG.scale(2.3, 0.85, 0.7);
      const tail = new THREE.ConeGeometry(0.04, 0.07, 4); tail.rotateZ(Math.PI / 2); tail.scale(1, 1, 0.3);
      const fm = K.std(0x9fb8c8, 0.3, 0.6), ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
      const fish = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); K.put(g, fishG, fm); K.put(g, tail, fm, -0.13, 0, 0); g.visible = false; root.add(g); const rg = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.11, 24), ringM.clone()); rg.rotation.x = -Math.PI / 2; rg.visible = false; root.add(rg); fish.push({ g, rg, t: -R() * 4, f: 0, dur: 0.9 }); }
      S.anim = S.anim || []; S.anim.push((dt) => { for (const F of fish) { F.t += dt; if (F.t < 0) { F.g.visible = false; } else if (F.t < F.dur) { if (!F.g.visible) { F.f = 30 + R() * (iEnd - 60); F.g.visible = true; F.p = along(F.f, (R() - 0.5) * 0.6); F.dir = R() < 0.5 ? 1 : -1; F.rt = 0; } const k = F.t / F.dur, [x, y, z, tx, tz] = F.p, L = 0.55 * F.dir; F.g.position.set(x + tx * (k - 0.5) * L, y + Math.sin(k * Math.PI) * 0.38, z + tz * (k - 0.5) * L); F.g.rotation.set(0, -Math.atan2(tz * F.dir, tx * F.dir), Math.cos(k * Math.PI) * 1.1); } else { if (F.g.visible) { F.g.visible = false; F.rt = 0.001; F.rg.position.set(F.g.position.x, F.p[1] + 0.02, F.g.position.z); } if (F.t > F.dur + 2 + R() * 3) F.t = -R() * 2; } if (F.rt > 0) { F.rt += dt; F.rg.visible = F.rt < 1.2; F.rg.scale.setScalar(1 + F.rt * 4); F.rg.material.opacity = 0.6 * (1 - F.rt / 1.2); } } });
      // egrets circling over the clean creek
      const birdM = K.std(0xfafaf6, 0.7), wingG = new THREE.BoxGeometry(0.22, 0.008, 0.07); wingG.translate(0.11, 0, 0);
      const birds = []; for (let i = 0; i < 6; i++) { const g = new THREE.Group(); K.put(g, new THREE.SphereGeometry(0.035, 10, 8).scale(2.4, 0.9, 0.9), birdM); const wl = K.put(g, wingG, birdM), wr = K.put(g, wingG, birdM); wr.rotation.y = Math.PI; root.add(g); birds.push({ g, wl, wr, a: i / 6 * Math.PI * 2, r: 2.2 + R() * 2, y: 3.2 + R() * 1.5, s: 0.18 + R() * 0.1, cx: -2 + R() * 3, cz: R() * 2 }); }
      S.anim.push((dt, t) => { for (const b of birds) { b.a += dt * b.s; const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r * 0.7; b.g.position.set(x, b.y + Math.sin(t * 0.7 + b.r) * 0.2, z); b.g.rotation.y = -b.a - Math.PI / 2 + Math.PI; const fl = Math.sin(t * 7 + b.r * 3) * 0.6; b.wl.rotation.x = 0; b.wl.rotation.z = fl; b.wr.rotation.z = -fl; } });
      // lily pads
      const padM = K.std(0x4f8a3a, 0.6); for (let i = 0; i < 18; i++) { const [x, y, z] = along(10 + R() * (iEnd * 0.7), (R() < 0.5 ? -1 : 1) * (0.55 + R() * 0.35) * 0.9); const p = new THREE.Mesh(new THREE.CircleGeometry(0.06 + R() * 0.04, 12, 0.3, Math.PI * 2 - 0.3), padM); p.rotation.set(-Math.PI / 2, 0, R() * 6); p.position.set(x, y + 0.012, z); root.add(p); }
    }

    /* ---- vegetation (instanced) ---- */
    const VG = vegGeos(7);
    const canopyMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), U, 0.045);
    const trunkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const nearPad = (x, z, m) => PADS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + m);
    const okSpot = (x, z, m = 0.25) => { if (!inside(x, z, 0.35)) return false; const n = near(x, z); if (n.d < W[n.i] + 0.18) return false; if (nearPad(x, z, m)) return false; if (roadNear(x, z) < 0.45) return false; return true; };
    const inPaddock = (x, z) => farmMask(x, z) > 0.2 && x > 3.0 && x < 10.9 && z < -3.4 && z > -8.9;
    const trees = [];
    const nT = hq ? 300 : 170;
    for (let tries = 0; trees.length < nT && tries < 20000; tries++) {
      const x = (R() * 2 - 1) * A, z = (R() * 2 - 1) * B; if (!okSpot(x, z, 0.35)) continue;
      const h = H(x, z), d = seaD(x, z); if (d > 5.4 || h < 0.3) continue;
      const n = near(x, z), rip = sstep(2.6, 0.3, n.d - W[n.i]), inl = sstep(4, -12, d);
      let dens = 0.06 + 0.75 * inl + 0.7 * rip; if (inPaddock(x, z)) dens = 0; if (sstep(0.4, 0.7, vn(x * 0.25, z * 0.25 + 9)) > 0.5 && rip < 0.3) dens *= 0.25; // clearings
      if (R() > dens) continue; trees.push([x, h, z]);
    }
    for (let x = 3.4; x < 10.6; x += 0.55) { const z = -3.25 + Math.sin(x * 3) * 0.06; if (okSpot(x, z) && R() < 0.8) trees.push([x, H(x, z), z]); } // windbreak along paddocks
    const nVar = VG.canopy.length, tByV = [...Array(nVar)].map(() => []); trees.forEach((t, i) => tByV[i % nVar].push(t));
    const cCan = ['#6f7d43', '#5f7340', '#7c8a4c', '#66795a', '#738047'].map(P), cTr = ['#efe7d8', '#ddd2bf', '#d2c8b8', '#c9bba4'].map(P);
    const o3 = new THREE.Object3D();
    tByV.forEach((list, v) => {
      const cm = new THREE.InstancedMesh(VG.canopy[v], canopyMat, list.length), tm = new THREE.InstancedMesh(VG.trunk, trunkMat, list.length);
      list.forEach(([x, h, z], i) => { const s = 0.85 + R() * 0.75; o3.position.set(x, h - 0.03, z); o3.rotation.set((R() - 0.5) * 0.1, R() * 6.3, (R() - 0.5) * 0.1); o3.scale.set(s, s * (0.9 + R() * 0.45), s); o3.updateMatrix(); cm.setMatrixAt(i, o3.matrix); tm.setMatrixAt(i, o3.matrix); cm.setColorAt(i, tmp.copy(cCan[(R() * cCan.length) | 0]).multiplyScalar(0.9 + R() * 0.2)); tm.setColorAt(i, cTr[(R() * cTr.length) | 0]); });
      cm.castShadow = tm.castShadow = true; cm.receiveShadow = true; root.add(cm, tm);
    });
    const scatter = (geo, mat, n, cols, fn, scl) => { const im = new THREE.InstancedMesh(geo, mat, n); let c = 0; for (let tries = 0; c < n && tries < n * 30; tries++) { const x = (R() * 2 - 1) * A, z = (R() * 2 - 1) * B; if (!okSpot(x, z, 0.15)) continue; const h = H(x, z); const w = fn(x, z, h); if (R() > w) continue; const s = scl[0] + R() * (scl[1] - scl[0]); o3.position.set(x, h - 0.02, z); o3.rotation.set(0, R() * 6.3, 0); o3.scale.set(s, s * (0.8 + R() * 0.4), s); o3.updateMatrix(); im.setMatrixAt(c, o3.matrix); im.setColorAt(c, tmp.set(cols[(R() * cols.length) | 0]).multiplyScalar(0.9 + R() * 0.2)); c++; } im.count = c; im.castShadow = hq; im.receiveShadow = true; root.add(im); return im; };
    const vegW = (x, z, h) => { const d = seaD(x, z); if (h < 0.25 || inPaddock(x, z)) return 0; const n = near(x, z); return 0.25 + 0.6 * sstep(2.2, 0.2, n.d - W[n.i]) + 0.4 * sstep(4, -10, d); };
    scatter(VG.shrub, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), hq ? 340 : 170, ['#5d6e38', '#6f7a40', '#4f6334', '#7d8146'], vegW, [0.7, 1.4]);
    scatter(VG.rock, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), hq ? 120 : 60, ['#b9a27c', '#a89070', '#9a9184', '#c4ae86'], (x, z, h) => { const n = near(x, z); return 0.1 + 0.8 * sstep(1.4, 0.2, n.d - W[n.i]) + 0.4 * sstep(2, 3.5, h); }, [0.5, 1.5]);
    scatter(VG.tuft, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), hq ? 900 : 300, ['#a3a452', '#b8ac5e', '#869a44', '#c2b46a'], (x, z, h) => (h < 0.2 ? 0 : (seaD(x, z) > 5.3 ? 0.9 : 0.5)), [0.8, 1.5]);
    // reeds along the creek banks
    { const n = hq ? 220 : 110, im = new THREE.InstancedMesh(VG.tuft, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), n); for (let i = 0; i < n; i++) { const f = 4 + R() * (iEnd - 8), side = R() < 0.5 ? -1 : 1, [x, , z] = along(f, side * W[Math.floor(f)] * (1.0 + R() * 0.35)); if (nearPad(x, z, 0.1)) { o3.scale.setScalar(0.0001); } else { o3.position.set(x, H(x, z) - 0.02, z); o3.rotation.set(0, R() * 6, 0); const s = 1.2 + R() * 0.8; o3.scale.set(s * 0.8, s * 1.4, s * 0.8); } o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); im.setColorAt(i, tmp.set(clean ? '#6e8f3a' : '#8a8a4a')); } root.add(im); }

    /* ---- road + bridge ---- */
    {
      let cross = -1, best = 9; for (let i = 0; i <= RN; i++) { const n = near(rps[i].x, rps[i].z); if (n.d < best) { best = n.d; cross = i; } }
      const cn = near(rps[cross].x, rps[cross].z), deckY = WL[cn.i] + 0.34, segL = roadC.getLength() / RN;
      const rp = [], ru = [], ri = [], rw = 0.44;
      for (let i = 0; i <= RN; i++) {
        const p = rps[i], q = rps[Math.min(RN, i + 1)], o = rps[Math.max(0, i - 1)]; let tx = q.x - o.x, tz = q.z - o.z; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
        const s = Math.abs(i - cross) * segL, yb = deckY - 0.3 * Math.max(0, s - 0.85);
        for (const sd of [-1, 1]) { const x = p.x - tz * sd * rw / 2, z = p.z + tx * sd * rw / 2; rp.push(x, Math.max(H(x, z) + 0.03, yb + 0.01), z); ru.push(sd < 0 ? 0 : 1, i * segL / 1.2); }
        if (i) { const a = (i - 1) * 2; ri.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const rt = K.tex(64, 256, (g, w, h) => { g.fillStyle = '#56585a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.08)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#e9e4d2'; g.fillRect(3, 0, 3, h); g.fillRect(w - 6, 0, 3, h); g.fillStyle = '#f2c94c'; g.fillRect(w / 2 - 2, 0, 4, h * 0.55); });
      rt.wrapT = THREE.RepeatWrapping;
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.setIndex(ri); rg.computeVertexNormals();
      const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide })); road.receiveShadow = true; root.add(road);
      // bridge
      const p = rps[cross], q = rps[cross + 2], ang = Math.atan2(q.z - p.z, q.x - p.x);
      const br = new THREE.Group(); br.position.set(p.x, deckY, p.z); br.rotation.y = -ang; root.add(br);
      const concM = K.std(0xc8c2b4, 0.85), railM = K.std(0x8c949a, 0.35, 0.8), bl = 2.0;
      K.box(br, bl, 0.1, rw + 0.18, concM, 0, -0.1, 0, 0.02);
      for (const sd of [-1, 1]) { K.box(br, bl, 0.03, 0.03, railM, 0, 0.17, sd * (rw / 2 + 0.06), 0.008); for (let x = -bl / 2 + 0.05; x <= bl / 2; x += 0.22) K.box(br, 0.025, 0.18, 0.025, railM, x, 0, sd * (rw / 2 + 0.06), 0.005); }
      for (const x of [-0.45, 0.45]) K.cyl(br, 0.06, 0.07, 0.75, concM, x, -0.8, 0, 10);
    }

    /* ---- town, carpark, farm ---- */
    const cpG = new THREE.Group(); cpG.position.set(cpPad.x, cpPad.h, cpPad.z); cpG.rotation.y = Math.atan2(-cNx, -cNz) + Math.PI; root.add(cpG);
    {
      const at = K.tex(256, 256, (g, w, h) => { g.fillStyle = '#4e5154'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.07)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#eeeae0'; for (let i = 0; i < 6; i++) { g.fillRect(20 + i * 38, 12, 4, 90); g.fillRect(20 + i * 38, h - 102, 4, 90); } g.fillStyle = 'rgba(15,12,20,.55)'; for (const [x, y, r] of [[80, 60, 22], [160, 190, 26], [118, 128, 30]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0.4, 0, 7); g.fill(); } });
      K.put(cpG, K.rb(2.05, 0.05, 1.6, 0.02, 1), [K.std(0x777a7c, 0.9), K.std(0x777a7c, 0.9), K.std(0xffffff, 0.8, 0, { map: at }), K.std(0x777a7c, 0.9), K.std(0x777a7c, 0.9), K.std(0x777a7c, 0.9)], 0, 0.02, 0);
      const cc = [0xc23b2a, 0xf1f1ec, 0x2f5f9a, 0x404448, 0xd8b23a];
      [[-0.73, -0.45], [-0.36, -0.42], [0.39, -0.48], [-0.55, 0.47], [0.2, 0.45], [0.75, 0.42]].forEach(([x, z], i) => { if (i === 2 && clean) return; const c = car(K, cc[i % cc.length]); c.position.set(x, 0.045, z); c.rotation.y = Math.PI / 2 + (R() - 0.5) * 0.1; cpG.add(c); });
      K.cyl(cpG, 0.015, 0.02, 0.95, K.std(0x8a9095, 0.35, 0.7), 0.95, 0.04, -0.7, 8); K.box(cpG, 0.18, 0.04, 0.07, K.std(0x8a9095, 0.35, 0.7), 0.88, 0.98, -0.7, 0.01);
      // stormwater drain at the creek side of the carpark
      K.box(cpG, 0.3, 0.03, 0.12, K.std(0x2b2d2f, 0.5, 0.6), 0, 0.03, -0.82, 0.005);
      if (!clean) { const stain = K.tex(128, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(20,16,24,.85)'); gr.addColorStop(1, 'rgba(20,16,24,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(w * 0.35, 0); g.bezierCurveTo(w * 0.1, h * 0.4, w * 0.7, h * 0.6, w * 0.45, h); g.lineTo(w * 0.62, h); g.bezierCurveTo(w * 0.9, h * 0.6, w * 0.35, h * 0.4, w * 0.65, 0); g.fill(); }); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.1), new THREE.MeshStandardMaterial({ map: stain, transparent: true, roughness: 0.1, metalness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); s.rotation.x = -Math.PI / 2; s.position.set(0, -0.1, -1.3); s.rotation.z = Math.PI; cpG.add(s); }
    }
    const wallC = ['#e9e1cf', '#cfe0e4', '#f0d9b5', '#dfe6d2', '#f2eee6', '#d9c7a8'], roofC = [0x7d3b2c, 0x4f5a62, 0x2f4a3a, 0x8a8f93, 0x5d4a3c];
    HOUSES.forEach(([x, z, ry], i) => { const hg = house(K, R, wallC[i % wallC.length], roofC[i % roofC.length]); hg.position.set(x, H(x, z), z); hg.rotation.y = ry; root.add(hg); });
    // farm: hay bales + shed
    { const hayM = K.std(0xd8b25a, 0.95), bale = new THREE.CylinderGeometry(0.12, 0.12, 0.16, 14); bale.rotateZ(Math.PI / 2); for (let i = 0; i < 9; i++) { const x = 3.6 + R() * 1.7, z = -4.2 - R() * 3.8; if (!inside(x, z, 0.5)) continue; K.put(root, bale, hayM, x, H(x, z) + 0.11, z, 0, R() * 3, 0); } const fs = new THREE.Group(); const fx = 9.2, fz = -3.9; fs.position.set(fx, H(fx, fz), fz); fs.rotation.y = 0.2; root.add(fs); K.box(fs, 0.9, 0.45, 0.6, K.std(0xffffff, 0.6, 0.3, { map: K.corr('#9a3b2e', true, [2, 1]) }), 0, 0, 0, 0.01); K.roof(fs, 0.9, 0.6, 0.45, 0.2, K.std(0xffffff, 0.4, 0.7, { map: K.corr('#b9c0c2', true, [3, 1]) }), 0.06, 0.025); K.gable(fs, 0.9, 0.6, 0.45, 0.2, K.std(0x9a3b2e, 0.6)); }

    /* ---- clouds (slow drift, soft shadows) ---- */
    const clouds = [];
    { const cmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 }); for (let i = 0; i < 3; i++) { const parts = []; for (let k = 0; k < 6; k++) { const b = blob(0.55 + R() * 0.4, 1, 0.12, 4, k + i * 9); b.translate((k - 2.5) * 0.55 + R() * 0.2, R() * 0.25, (R() - 0.5) * 0.6); parts.push(b); } const g = new THREE.Mesh(blob(0.01), cmat); g.geometry.dispose(); g.geometry = mergeBlobs(parts); g.scale.set(1.2, 0.55, 0.9); g.position.set(-9 + i * 8, 8.5 + R(), -8 + i * 2.2); g.castShadow = hq; root.add(g); clouds.push(g); } }

    /* ---- landmarks ---- */
    const hl = new THREE.Color(0xff9a3c);
    SITES.forEach((s, i) => {
      const pad = PADS[i], built = s.build();
      const lift = new THREE.Group(); lift.position.set(s.x, pad.h, s.z); root.add(lift);
      const grp = built.group; grp.rotation.y = s.ry; lift.add(grp);
      // per-landmark material copies so hover tint only affects this one
      const map = new Map(), mats = [];
      grp.traverse(o => { if (!o.isMesh || !o.material) return; const one = m => { if (!m.emissive) return m; if (!map.has(m)) { const c = m.clone(); c.userData.e0 = m.emissive.clone(); c.userData.i0 = m.emissiveIntensity; map.set(m, c); mats.push(c); } return map.get(m); }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.95, s.r * 0.95, built.top + 0.4, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.position.y = (built.top + 0.4) / 2 - 0.2; hit.userData.i = i; lift.add(hit);
      const anchor = new THREE.Object3D(); anchor.position.y = built.top + 0.15; lift.add(anchor);
      const L = C.LEVELS[i], st = C.G.stars[L.k] || 0;
      const label = E.label(labelHtml(i, L, st), anchor, { cls: 'big click', off: LOFF[i], onClick: () => open(i) });
      label.el.addEventListener('mouseenter', () => S.lblHover = i); label.el.addEventListener('mouseleave', () => { if (S.lblHover === i) S.lblHover = -1; });
      label.el.classList.add('map-pin'); label.el.setAttribute('aria-label', `${i + 1} ${L.n}, ${L.dp}, ${st} of 3 stars`); label.el.style.textAlign = 'center'; label.el.style.lineHeight = '1.15'; label.el.style.padding = '4px 10px 3px'; label.el.style.transform = 'translate(-50%,-100%)';
      S.lms.push({ i, k: L.k, lift, base: pad.h, mats, hit, anchor, label, top: built.top, kk: 0, x: s.x, z: s.z });
    });
    S.hits = S.lms.map(l => l.hit);
    S.next = C.LEVELS.findIndex(l => !C.G.stars[l.k]);
    if (S.next >= 0) { const l = S.lms[S.next]; l.label.el.style.boxShadow = '0 0 0 3px #ffd23f, 0 6px 18px #0008'; S.beacon = beacon(K, l, R); }

    // the desal intake pipe runs from the plant down the beach and out to an offshore intake head
    {
      const d = S.lms[3], wp = new THREE.Vector3(1.9, 0.25, 1.05).applyAxisAngle(new THREE.Vector3(0, 1, 0), SITES[3].ry).add(new THREE.Vector3(d.x, d.base, d.z));
      const pts = [wp]; const dir = new THREE.Vector2(0.62, 0.78).normalize();
      for (let k = 1; k <= 12; k++) { const x = wp.x + dir.x * k * 0.55, z = wp.z + dir.y * k * 0.55; if (!inside(x, z, 0.6)) break; pts.push(new THREE.Vector3(x, Math.max(H(x, z) + 0.04, -0.45 + 0.0), z)); }
      const end = pts[pts.length - 1];
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.06, 10), K.std(0x2d5f8a, 0.45, 0.3)); pipe.castShadow = pipe.receiveShadow = true; root.add(pipe);
      const head = new THREE.Group(); head.position.copy(end); root.add(head);
      K.cyl(head, 0.12, 0.14, 0.5 - end.y + 0.05, K.std(0x5a6a72, 0.5, 0.5), 0, end.y < 0 ? 0 : 0, 0, 14);
      K.cyl(head, 0.2, 0.2, 0.05, K.std(0xffb51a, 0.5), 0, 0.5 - end.y + 0.05, 0, 16);
      head.children.forEach(c => c.position.y += -0.0);
    }

    /* ---- camera ---- */
    const T = [0.4, -0.1, 0.9];
    const sph = (r, ph, th) => [T[0] + r * Math.sin(ph) * Math.sin(th), T[1] + r * Math.cos(ph), T[2] + r * Math.sin(ph) * Math.cos(th)];
    const top = prm.get('cam') === 'top';
    E.view(top ? [0, 40, 0.01] : sph(40, 0.95, -0.4), top ? [0, 0, 0] : T, { min: 18, max: 40, minPolar: top ? 0 : 0.61, maxPolar: 1.134, minAz: -0.61, maxAz: 0.61, fov: 34 });
    if (!top) E.flyTo(sph(30.5, 0.9, 0.08), T, 2.4);
    S.T = new THREE.Vector3(...T);
    S.onWheel = () => { S.idle = 0; S.theta0 = null; }; E.renderer.domElement.addEventListener('wheel', S.onWheel, { passive: true });

    /* ---- interaction ---- */
    let downAt = null;
    E.on('move', ev => { if (E.down) return; const h = ev.hit(S.hits, false); S.hover = h ? h.object.userData.i : -1; E.renderer.domElement.style.cursor = S.hover >= 0 ? 'pointer' : 'grab'; });
    E.on('down', ev => { S.idle = 0; S.theta0 = null; const h = ev.hit(S.hits, false); downAt = { x: ev.px, y: ev.py, i: h ? h.object.userData.i : -1 }; });
    E.on('up', ev => { if (!ev || !downAt) return; const moved = Math.hypot(ev.px - downAt.x, ev.py - downAt.y); const h = ev.hit(S.hits, false); if (moved < 7 && h && h.object.userData.i === downAt.i) open(downAt.i); downAt = null; });
    function open(i) {
      if (S.opening) return; S.opening = true; const l = S.lms[i]; C.sfx('click');
      E.flyTo([l.x + 0.4, l.base + 5.5, l.z + 7.5], [l.x, l.base + 0.6, l.z], 0.75);
      C.later(() => go(l.k), 720);
    }
    S.open = open;

    /* ---- per-frame ---- */
    const sph2 = new THREE.Spherical(), off = new THREE.Vector3(), cE = new THREE.Color();
    E.onFrame((dt, t) => {
      U.t.value = t;
      S.oceanTex.offset.set(t * 0.012, t * 0.008); S.creekTex.offset.x = -t * 0.16;
      for (const f of K.anim) f(dt, t); if (S.anim) for (const f of S.anim) f(dt, t);
      for (const c of clouds) { c.position.x += dt * 0.12; if (c.position.x > 14) c.position.x = -14; }
      const hv = S.hover >= 0 ? S.hover : S.lblHover;
      for (const l of S.lms) {
        const tgt = l.i === hv ? 1 : 0; if (Math.abs(l.kk - tgt) < 0.002 && l.kk === tgt) continue;
        l.kk += (tgt - l.kk) * Math.min(1, dt * 10); if (Math.abs(l.kk - tgt) < 0.003) l.kk = tgt;
        l.lift.position.y = l.base + l.kk * 0.14;
        for (const m of l.mats) { cE.copy(m.userData.e0).multiplyScalar(m.userData.i0); m.emissive.copy(cE).lerp(hl, l.kk * 0.32); m.emissiveIntensity = 1; }
        l.label.el.style.transform = `translate(-50%,-100%) scale(${1 + l.kk * 0.08})`; l.label.el.style.transformOrigin = '50% 100%'; l.label.el.style.zIndex = l.kk > 0.01 ? 5 : '';
      }
      if (S.beacon) S.beacon(dt, t);
      // slow idle drift of the camera
      S.idle = E.down ? 0 : S.idle + dt;
      if (S.idle > 4 && !S.opening && !top) {
        off.copy(E.camera.position).sub(E.controls.target); sph2.setFromVector3(off);
        if (S.theta0 == null) { S.theta0 = sph2.theta; S.dt0 = S.idle; }
        const k = Math.min(1, (S.idle - 4) / 6), want = S.theta0 + Math.sin((S.idle - S.dt0) * 0.09) * 0.16 * k;
        sph2.theta += (THREE.MathUtils.clamp(want, -0.6, 0.6) - sph2.theta) * Math.min(1, dt * 0.8);
        off.setFromSpherical(sph2); E.camera.position.copy(E.controls.target).add(off);
      }
    });

    /* ---- UI: info bar, controls, notebook, greeting ---- */
    const tot = Object.values(C.G.stars).reduce((a, b) => a + b, 0), done = C.LEVELS.filter(l => C.G.stars[l.k]).length;
    C.info(`<b>Click a location</b> on the map (or press <b>1</b>–<b>5</b>) to visit it. <b>Drag</b> to look around, <b>scroll</b> to zoom. ${S.next >= 0 ? `The <b>glowing beacon</b> marks your next stop.` : 'All locations done: copy your report!'}`);
    C.controls([...(S.next >= 0 ? [{ t: `Go to ${S.next + 1} ${C.LEVELS[S.next].n} ▶`, cls: 'go', fn: () => open(S.next) }] : []), { t: 'My report', fn: () => C.report() }]);
    C.notebook(notebookHtml(C, clean, tot, done));
    for (const button of document.querySelectorAll("[data-location]")) button.onclick = () => open(Number(button.dataset.location));

  },
  exit() { if (S && S.onWheel) S.E.renderer.domElement.removeEventListener('wheel', S.onWheel); if (S) S.E.renderer.domElement.style.cursor = ''; S = null; },
  key(k, down) { if (!down || !S || !S.open) return; if (/^[1-5]$/.test(k)) S.open(+k - 1); }
};

/* ---------- helpers ---------- */
function labelHtml(i, L, st) {
  const stars = [0, 1, 2].map(k => `<i style="font-style:normal;color:${k < st ? '#ffc93c' : '#ffffff45'}">\u2605</i>`).join('');
  return `<span style="display:block;font:800 14px 'Baloo 2',sans-serif;line-height:1.1"><span style="display:inline-block;min-width:17px;height:17px;line-height:17px;border-radius:9px;background:#ff8a2a;color:#2a1300;font-size:11px;margin-right:5px;vertical-align:1px">${i + 1}</span>${L.n} <span style="font-size:12px;letter-spacing:1px;margin-left:3px" aria-label="${st} of 3 stars">${stars}</span></span>`
    + `<span style="display:block;font:600 10.5px Nunito,sans-serif;opacity:.82;margin-top:1px">${L.dp}</span>`;
}
function notebookHtml(C, clean, tot, done) {
  const rows = C.LEVELS.map((l, i) => { const st = C.G.stars[l.k] || 0; return `<p><button class="map-stop" data-location="${i}"><span class="tag">${i + 1}</span>${l.n}</button> ${st ? `<span style="color:#d99a00">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>` : '<span class="src">not visited</span>'}<br><span style="font-size:13.5px">${LV[i].learn}</span> <span class="src">${l.dp.replace(/^.*\(/, '(')}</span></p>`; }).join('');
  return `<h3>Field notebook</h3>
  <p><span class="tag">MISSION</span> Last week a big storm washed pollution into <b>Gumtree Creek</b>: litter, motor oil from the carpark, mud from a building site, scrap metal and dissolved fertiliser from farms. You are the council's new <b>water scientist</b>. Your job: learn how mixtures are separated, then plan how to clean the creek.</p>
  <div class="live">${clean ? '<b>Creek status:</b> clean and clear. Fish and birds are back!' : `<b>Creek status:</b> polluted (brown water, litter, oil sheen).`}<br><b>Progress:</b> ${done} of 5 locations, ${tot} / 15 stars.</div>
  <h4>Your 5 locations</h4>${rows}
  <h4>How to play</h4>
  <p>Read this notebook in every level: it explains what is happening and why. If you are stuck, the answer is usually in the notebook, so you can work it out instead of guessing.</p>
  <p>Visit the locations in order (1 to 5). Each one gives up to 3 stars for careful work and correct explanations.</p>
  <h4>Tips</h4>
  <p class="src">Sound can be turned on or off at the top. If the game feels slow, click <b>Graphics</b> to switch to Fast. Your progress saves on this computer. When you finish, click <b>My report</b>, copy it and hand it in.</p>`;
}
function waterNormalTex() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), img = g.createImageData(s, s);
  const waves = []; for (let k = 0; k < 9; k++) waves.push([((k * 7) % 5) + 1, ((k * 3) % 4) - 1 || 2, Math.random() * 6.3, 1 / (1 + k * 0.4)]);
  const hgt = (x, y) => { let v = 0; for (const [fx, fy, p, a] of waves) v += a * Math.sin(2 * Math.PI * (fx * x + fy * y) / s + p); return v; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1); const nx = -dx * 2.2, ny = -dy * 2.2, nz = 1, l = Math.hypot(nx, ny, nz); const i = (y * s + x) * 4; img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}
function sway(mat, U, amp) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = U.t;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7;
      #else
      float ph = 0.0;
      #endif
      float sw = max(position.y - 0.7, 0.0);
      transformed.x += sin(uT * 1.25 + ph) * ${amp.toFixed(3)} * sw; transformed.z += cos(uT * 0.9 + ph * 1.3) * ${(amp * 0.6).toFixed(3)} * sw;`);
  };
  mat.customProgramCacheKey = () => 'hubsway' + amp;
  return mat;
}
function mergeBlobs(parts) { const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), nr = new Float32Array(n * 3); let o = 0; for (const g of parts) { p.set(g.attributes.position.array, o * 3); nr.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); return g; }
// pulsing ground ring + light beam + bobbing chevron over the recommended next location
function beacon(K, l, R) {
  const g = new THREE.Group(); l.lift.add(g);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const r1 = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 48), ringM); r1.rotation.x = -Math.PI / 2; r1.position.y = 0.06; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.98, 48), ringM.clone()); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.06; g.add(r2);
  const bt = K.tex(4, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,200,120,0)'); gr.addColorStop(1, 'rgba(255,190,100,.55)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 4.5, 32, 1, true), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.position.y = 2.25; g.add(beam);
  const chev = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a2a, emissiveIntensity: 0.8, roughness: 0.4 })); chev.rotation.x = Math.PI; g.add(chev);
  return (dt, t) => {
    const k = (t * 0.6) % 1; r2.scale.setScalar(1 + k * 1.6); r2.material.opacity = 0.75 * (1 - k);
    r1.material.opacity = 0.55 + 0.3 * Math.sin(t * 3); beam.material.opacity = 0.65 + 0.25 * Math.sin(t * 2);
    chev.position.y = l.top - 0.25 + Math.sin(t * 3) * 0.08; chev.rotation.y = t * 1.5;
  };
}
