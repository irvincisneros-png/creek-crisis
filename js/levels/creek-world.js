// Gumtree Creek: procedural 3D catchment (escarpment → bushland → building site → carpark → scrapyard → farm → town → estuary).
// Everything is generated in code. W.setLoads() drives every visible pollution effect so the creek can recover.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SITES, SOURCES } from './creek-data.js';

/* ---------- deterministic noise ---------- */
function hash(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s / 0.94; }
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let seed = 7; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const R = (a, b) => a + rr() * (b - a);

export function buildWorld(E, THREE) {
  const hq = E.q === 'high';
  const G = new THREE.Group(); G.name = 'world';
  const col = new THREE.Color(), v3 = new THREE.Vector3();
  const W = { group: G, frames: [] };
  const U = { time: { value: 0 } };

  /* ---------- the creek path ---------- */
  const CP = [[-125, -18], [-106, -7], [-88, 3], [-70, -4], [-52, 5], [-36, 2], [-20, -8], [-4, -5], [12, 5], [28, 8], [44, -1], [60, -6], [76, -1], [90, 3], [104, 2], [118, 0]];
  const curve = new THREE.CatmullRomCurve3(CP.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const N = 420, PX = new Float32Array(N + 1), PZ = new Float32Array(N + 1), TX = new Float32Array(N + 1), TZ = new Float32Array(N + 1), LEN = new Float32Array(N + 1);
  const sp = curve.getSpacedPoints(N);
  for (let i = 0; i <= N; i++) { PX[i] = sp[i].x; PZ[i] = sp[i].z; }
  for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1); let tx = PX[b] - PX[a], tz = PZ[b] - PZ[a]; const l = Math.hypot(tx, tz); TX[i] = tx / l; TZ[i] = tz / l; LEN[i] = i ? LEN[i - 1] + Math.hypot(PX[i] - PX[i - 1], PZ[i] - PZ[i - 1]) : 0; }
  const yW = s => 12 * Math.pow(Math.max(0, 1 - s), 1.7) + 0.06;
  const halfW = s => 1.9 + 1.6 * s + Math.pow(ss(0.8, 1, s), 1.4) * 9;
  W.yW = yW; W.halfW = halfW;
  function nearest(x, z) {
    let bi = 0, bd = 1e9;
    for (let i = 0; i <= N; i += 6) { const d = (PX[i] - x) ** 2 + (PZ[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const a = Math.max(0, bi - 6), b = Math.min(N, bi + 6);
    for (let i = a; i <= b; i++) { const d = (PX[i] - x) ** 2 + (PZ[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const side = Math.sign((x - PX[bi]) * -TZ[bi] + (z - PZ[bi]) * TX[bi]) || 1;
    return { i: bi, s: bi / N, d: Math.sqrt(bd), side };
  }
  // point on creek at s, offset sideways (side +1 = south bank / +z)
  W.at = (s, off = 0, dy = 0) => { const i = Math.round(Math.max(0, Math.min(1, s)) * N); return new THREE.Vector3(PX[i] - TZ[i] * off, yW(s) + dy, PZ[i] + TX[i] * off); };
  W.tan = s => { const i = Math.round(s * N); return new THREE.Vector3(TX[i], 0, TZ[i]); };

  /* ---------- pads: flat land for the pollution sources ---------- */
  const PADS = [];
  function pad(k, s, off, rx, rz, flat = 1, lift = 1.8) {
    const c = W.at(s, off); const i = Math.round(s * N);
    const p = { k, s, x: c.x, z: c.z, rx, rz, ang: Math.atan2(TZ[i], TX[i]), y: yW(s) + lift, flat };
    PADS.push(p); return p;
  }
  const P_build = pad('build', 0.215, -17, 13, 9);
  const P_car = pad('car', 0.375, 19, 17, 11, 1, 1.6);
  const P_scrap = pad('scrap', 0.525, -16, 11, 9);
  const P_farm = pad('farm', 0.665, 26, 24, 15, 0.75, 2.2);
  function padMask(p, x, z) {
    const dx = x - p.x, dz = z - p.z, c = Math.cos(-p.ang), s = Math.sin(-p.ang);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const ex = Math.max(Math.abs(lx) - p.rx, 0), ez = Math.max(Math.abs(lz) - p.rz, 0);
    return { m: 1 - ss(0, 7, Math.hypot(ex, ez)), lx, lz, inside: ex === 0 && ez === 0 };
  }
  W.pads = { build: P_build, car: P_car, scrap: P_scrap, farm: P_farm };

  /* ---------- height field ---------- */
  function coastX(z) { return 100 + 5 * Math.sin(z / 23) + 3 * Math.sin(z / 9); }
  function height(x, z, info) {
    const n = nearest(x, z), s = n.s, d = n.d, hw = halfW(s), yw = yW(s);
    const bank = ss(hw - 1.4, hw + 1.6, d);
    let y = yw - 1.15 * (1 - bank) + 0.45 * bank;
    const v = ss(hw + 1, hw + 30, d);
    let H = 2 + 13 * fbm(x / 55 + 3, z / 55 + 7) + 2.5 * fbm(x / 14, z / 14);
    H += ss(-60, -150, x) * (26 + 16 * fbm(z / 30, 1.3));      // Illawarra escarpment to the west
    H += ss(-55, -190, z) * 30 * fbm(x / 45 + 9, z / 45);      // ranges to the north
    H *= 1 - ss(66, 104, x) * 0.93;                            // flatten to the coast
    y += v * H + (1 - v) * bank * 0.6 * fbm(x / 6, z / 6);
    let pm = 0, padk = null, plx = 0, plz = 0;
    for (const p of PADS) { const q = padMask(p, x, z); const m = q.m * ss(hw + 2, hw + 7, d) * p.flat; if (m > 0.001) { y = y + (p.y + (p.k === 'farm' ? 0.06 * (q.lx) * 0.2 : 0) - y) * m; } if (q.m > pm) { pm = q.m; padk = p.k; plx = q.lx; plz = q.lz; } }
    const cx = coastX(z), sea = ss(cx - 8, cx + 12, x);
    y = y * (1 - sea) + (-3.2) * sea;
    if (info) { info.s = s; info.d = d; info.hw = hw; info.side = n.side; info.pm = pm; info.pad = padk; info.lx = plx; info.lz = plz; info.sea = sea; info.v = v; }
    return y;
  }
  W.heightAt = (x, z) => height(x, z);

  /* ---------- terrain (detailed core + coarse surround) ---------- */
  const detail = E.M.tex(256, 256, (g, w, h) => {
    const id = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = 0.78 + 0.22 * (0.55 * vnoise(x / 3, y / 3) + 0.45 * hash(x, y)); const o = (y * w + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = n * 255; id.data[o + 3] = 255; }
    g.putImageData(id, 0, 0);
  }, [1, 1]);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.96, metalness: 0 });
  const C = {
    grass: new THREE.Color('#6f8d3c'), grass2: new THREE.Color('#8c9a4c'), dry: new THREE.Color('#a69a5e'), forest: new THREE.Color('#4c6630'),
    bed: new THREE.Color('#5e5038'), bank: new THREE.Color('#6b6a3a'), sand: new THREE.Color('#d9c89a'), wetsand: new THREE.Color('#a8956a'),
    dirt: new THREE.Color('#a06d3e'), dirt2: new THREE.Color('#7f5530'), gravel: new THREE.Color('#7c776c'), rust: new THREE.Color('#8b4a22'),
    crop: new THREE.Color('#7ed23a'), crop2: new THREE.Color('#5fae2c'), cropOk: new THREE.Color('#79a542'), asphalt: new THREE.Color('#3b3d40'), rock: new THREE.Color('#857a68')
  };
  const farmVerts = []; // [index, crop colour, normal colour]
  function terrain(x0, x1, z0, z1, nx, nz, dip) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), info = {};
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); let y = height(x, z, info);
      if (dip && dip(x, z)) y -= 3;
      pos.setY(i, y);
      // colour
      const n1 = fbm(x / 22 + 40, z / 22), n2 = vnoise(x / 4, z / 4);
      col.copy(C.grass).lerp(C.grass2, n1).lerp(C.dry, ss(0.55, 0.85, fbm(x / 40, z / 40 + 20)) * 0.7);
      col.lerp(C.forest, ss(0.45, 0.7, fbm(x / 30 + 5, z / 30 + 2)) * 0.6 * info.v + (1 - ss(info.hw + 1, info.hw + 9, info.d)) * 0.45);
      if (info.d < info.hw + 2.2) col.lerp(C.bank, 1 - ss(info.hw + 0.6, info.hw + 2.2, info.d));
      if (info.d < info.hw + 0.4) col.copy(C.bed).lerp(C.rock, n2 * 0.5);
      if (info.pad === 'build' && info.pm > 0.02) col.lerp(n2 > 0.5 ? C.dirt : C.dirt2, info.pm);
      if (info.pad === 'scrap' && info.pm > 0.02) col.lerp(n2 > 0.62 ? C.rust : C.gravel, info.pm);
      if (info.pad === 'car' && info.pm > 0.02) col.lerp(C.gravel, info.pm * 0.6);
      if (info.pad === 'farm' && info.pm > 0.02) {
        const row = (Math.sin(info.lz * 1.6) * 0.5 + 0.5);
        const crop = C.crop.clone().lerp(C.crop2, row * 0.6), plain = col.clone().lerp(C.cropOk, info.pm * 0.6);
        const cc = col.clone().lerp(crop, info.pm);
        farmVerts.push([i, cc.r, cc.g, cc.b, plain.r, plain.g, plain.b]); col.copy(cc);
      }
      const beach = ss(-0.6, 0.2, y) * (1 - ss(1.2, 2.6, y)) * ss(70, 92, x);
      col.lerp(C.sand, beach); if (y < -0.2) col.copy(C.wetsand);
      cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
    // steep slopes → rock
    const nrm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) { const k = ss(0.86, 0.7, nrm.getY(i)); if (k > 0) { col.setRGB(cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2]).lerp(C.rock, k * 0.85); cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b; } }
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 7, pos.getZ(i) / 7);
    const m = new THREE.Mesh(geo, terrMat); m.receiveShadow = true; return m;
  }
  const CORE = [-142, 128, -78, 70];
  const core = terrain(CORE[0], CORE[1], CORE[2], CORE[3], hq ? 216 : 135, hq ? 118 : 74);
  G.add(core); W.terrain = core;
  const outer = terrain(-320, 330, -330, 160, hq ? 90 : 60, hq ? 70 : 46, (x, z) => x > CORE[0] + 4 && x < CORE[1] - 4 && z > CORE[2] + 4 && z < CORE[3] - 4);
  outer.receiveShadow = false; G.add(outer);
  W.setFarmLush = k => { const a = core.geometry.attributes.color; for (const [i, r, g, b, r2, g2, b2] of farmVerts) a.setXYZ(i, r2 + (r - r2) * k, g2 + (g - g2) * k, b2 + (b - b2) * k); a.needsUpdate = true; };

  /* ---------- sky environment (so water reflects sky, not a room) ---------- */
  {
    const sc = new THREE.Scene();
    const sg = new THREE.SphereGeometry(50, 32, 16);
    const sm = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 top = vec3(0.30,0.55,0.92); vec3 hor = vec3(0.86,0.92,0.96); vec3 gr = vec3(0.32,0.36,0.26); vec3 c = h>0. ? mix(hor, top, pow(h,0.6)) : mix(hor, gr, pow(-h,0.4)); vec3 sun = normalize(vec3(0.6,0.65,0.35)); c += vec3(1.,.9,.7)*pow(max(dot(normalize(vP),sun),0.),64.)*4.; gl_FragColor = vec4(c,1.); }' });
    sc.add(new THREE.Mesh(sg, sm));
    const pm = new THREE.PMREMGenerator(E.renderer); W.env = pm.fromScene(sc, 0).texture; pm.dispose(); sg.dispose(); sm.dispose();
  }

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0xd6ebff, 0x5d5236, 1.0); G.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.7); sun.position.set(95, 120, 55); sun.target.position.set(0, 0, -5);
  sun.castShadow = hq; Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 110, bottom: -110, near: 10, far: 400 });
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  G.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xbcd8ff, 0.55); fill.position.set(-80, 50, -60); G.add(fill);
  W.sun = sun;

  /* ---------- water ---------- */
  const ripple = (() => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), id = g.createImageData(S, S);
    const hgt = new Float32Array(S * S), TAU = Math.PI * 2;
    const waves = []; for (let k = 0; k < 14; k++) waves.push([Math.round(R(1, 7)) * (rr() < 0.5 ? -1 : 1), Math.round(R(1, 9)), R(0, TAU), R(0.3, 1) / (1 + k * 0.25)]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let h = 0; for (const [a, b, p, A] of waves) h += A * Math.sin(TAU * (a * x + b * y) / S + p); hgt[y * S + x] = h; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const hx = hgt[y * S + (x + 1) % S] - hgt[y * S + (x + S - 1) % S], hy = hgt[((y + 1) % S) * S + x] - hgt[((y + S - 1) % S) * S + x];
      const nx = -hx * 1.4, ny = -hy * 1.4, nz = 1, l = Math.hypot(nx, ny, nz); const o = (y * S + x) * 4;
      id.data[o] = (nx / l * 0.5 + 0.5) * 255; id.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; id.data[o + 2] = (nz / l * 0.5 + 0.5) * 255; id.data[o + 3] = 255;
    }
    g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.07, metalness: 0.05, normalMap: ripple, normalScale: new THREE.Vector2(0.32, 0.32), envMap: W.env, envMapIntensity: 1.25, depthWrite: false, side: THREE.DoubleSide });
  const NS = hq ? 320 : 200, NA = 8;
  const wgeo = new THREE.BufferGeometry();
  const wpos = new Float32Array((NS + 1) * (NA + 1) * 3), wcol = new Float32Array((NS + 1) * (NA + 1) * 4), wuv = new Float32Array((NS + 1) * (NA + 1) * 2), widx = [];
  const wS = new Float32Array((NS + 1) * (NA + 1)), wT = new Float32Array((NS + 1) * (NA + 1)), wSide = new Float32Array((NS + 1) * (NA + 1));
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, pi = Math.round(s * N), hw = halfW(s) + 1.1;
    for (let j = 0; j <= NA; j++) {
      const t = j / NA * 2 - 1, k = i * (NA + 1) + j;
      wpos[k * 3] = PX[pi] - TZ[pi] * t * hw; wpos[k * 3 + 1] = yW(s) - 0.06; wpos[k * 3 + 2] = PZ[pi] + TX[pi] * t * hw;
      wuv[k * 2] = t * hw / 6; wuv[k * 2 + 1] = LEN[pi] / 6; wS[k] = s; wT[k] = t;
      if (i < NS && j < NA) widx.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2);
    }
  }
  wgeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3)); wgeo.setAttribute('color', new THREE.BufferAttribute(wcol, 4)); wgeo.setAttribute('uv', new THREE.BufferAttribute(wuv, 2)); wgeo.setIndex(widx); wgeo.computeVertexNormals();
  const water = new THREE.Mesh(wgeo, waterMat); water.renderOrder = 2; G.add(water); W.water = water;
  // sea
  const seaTex = ripple.clone(); seaTex.repeat.set(60, 60); seaTex.needsUpdate = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 1000), new THREE.MeshStandardMaterial({ color: 0x2a7f98, roughness: 0.1, metalness: 0.05, normalMap: seaTex, normalScale: new THREE.Vector2(0.4, 0.4), envMap: W.env, envMapIntensity: 1.2, transparent: true, opacity: 0.93 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(520, 0.02, 0); G.add(sea);
  // surf line
  const surfGeo = new THREE.PlaneGeometry(1.6, 300, 1, 120); surfGeo.rotateX(-Math.PI / 2);
  { const p = surfGeo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) - 40; p.setX(i, p.getX(i) + coastX(z) + 5.5); p.setZ(i, z); } }
  const surf = new THREE.Mesh(surfGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false })); surf.position.y = 0.06; G.add(surf);

  // pollution profile along the creek (0..1 strength) for each pollutant
  const prof = {
    sed: s => s < 0.215 ? 0 : ss(0.215, 0.235, s) * (0.25 + 0.75 * Math.exp(-(s - 0.235) / 0.36)),
    oil: s => s < 0.38 ? 0 : ss(0.38, 0.395, s) * Math.exp(-(s - 0.395) / 0.14),
    metal: s => s < 0.53 ? 0 : ss(0.53, 0.55, s) * Math.exp(-(s - 0.55) / 0.2),
    nutr: s => s < 0.675 ? 0 : ss(0.675, 0.74, s) * (1 - ss(0.86, 0.99, s) * 0.7)
  };
  W.prof = prof;
  const cClean = new THREE.Color('#2f8a90'), cDeep = new THREE.Color('#1f6470'), cMud = new THREE.Color('#9a7446'), cAlgae = new THREE.Color('#6f9a2a'), cRust = new THREE.Color('#9a5a2c'), cSea = new THREE.Color('#2a7f98');
  W.loads = { sed: 1, oil: 1, litter: 1, metal: 1, nutr: 1, algae: 1 };
  function colourWater() {
    const L = W.loads;
    for (let k = 0; k < wS.length; k++) {
      const s = wS[k], t = wT[k];
      let sed = prof.sed(s) * L.sed, nu = prof.nutr(s) * L.algae, me = prof.metal(s) * L.metal * 0.5;
      // plume hugs the bank it enters from
      const near = Math.exp(-Math.max(0, s - 0.225) / 0.025) * (s > 0.215 ? 1 : 0);
      sed *= 1 + near * (-t * 0.9);
      col.copy(cClean).lerp(cDeep, 1 - Math.abs(t)).lerp(cMud, Math.min(1, sed * 1.05)).lerp(cAlgae, Math.min(1, nu * 0.85)).lerp(cRust, Math.min(0.5, me));
      col.lerp(cSea, ss(0.9, 1, s) * 0.8);
      const a = 0.66 + 0.32 * Math.min(1, sed * 1.2 + nu * 0.6) + 0.14 * (1 - Math.abs(t));
      wcol[k * 4] = col.r; wcol[k * 4 + 1] = col.g; wcol[k * 4 + 2] = col.b; wcol[k * 4 + 3] = Math.min(0.97, a) * ss(1, 0.7, Math.abs(t)) ** 0.3;
    }
    wgeo.attributes.color.needsUpdate = true;
  }

  // oil sheen overlay (iridescent swirl)
  const oilTex = E.M.tex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = R(0, w), y = R(0, h), r = R(10, 46); const hue = R(0, 360); const gr = g.createRadialGradient(x, y, r * 0.3, x, y, r); gr.addColorStop(0, `hsla(${hue},90%,62%,0)`); gr.addColorStop(0.6, `hsla(${hue},95%,60%,.55)`); gr.addColorStop(0.8, `hsla(${(hue + 120) % 360},95%,60%,.45)`); gr.addColorStop(1, `hsla(${(hue + 200) % 360},90%,55%,0)`); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.6, R(0, 3), 0, 7); g.fill(); }
  }, [1, 3]);
  const oilGeo = new THREE.BufferGeometry(); {
    const a = Math.round(0.375 * N), b = Math.round(0.66 * N), pos = [], uv = [], idx = [], al = [];
    for (let i = a, r = 0; i <= b; i += 2, r++) { const s = i / N, hw = halfW(s) * 0.95; for (let j = 0; j <= 4; j++) { const t = j / 4 * 2 - 1; pos.push(PX[i] - TZ[i] * t * hw, yW(s) + 0.02, PZ[i] + TX[i] * t * hw); uv.push(t * hw / 8, LEN[i] / 16); al.push(prof.oil(s) * (1 - Math.abs(t) * 0.4) * (0.6 + 0.4 * Math.max(0, t))); if (i + 2 <= b && j < 4) { const k = r * 5 + j; idx.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); } } }
    oilGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); oilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const c4 = []; for (const x of al) c4.push(1, 1, 1, x); oilGeo.setAttribute('color', new THREE.Float32BufferAttribute(c4, 4)); oilGeo.setIndex(idx); oilGeo.computeVertexNormals();
  }
  const oilMat = new THREE.MeshStandardMaterial({ map: oilTex, vertexColors: true, transparent: true, opacity: 0.85, roughness: 0.02, metalness: 0.3, depthWrite: false, envMap: W.env });
  const oil = new THREE.Mesh(oilGeo, oilMat); oil.renderOrder = 3; G.add(oil);

  /* ---------- helpers ---------- */
  const M = {
    trunk: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    white: E.M.matte(0xeeeeea, 0.7), conc: E.M.matte(0xb8b4aa, 0.9), dark: E.M.matte(0x2a2c2e, 0.8), yellow: E.M.plastic(0xf2b705, 0.4),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b2c38, roughness: 0.08, metalness: 0.6, envMap: W.env }), rust: E.M.matte(0x8b4a22, 0.9), steel: E.M.metal(0x9aa3ad, 0.45), red: E.M.matte(0xa8352a, 0.75), inst: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })
  };
  const swayMats = [];
  function sway(mat, amp) {
    mat.onBeforeCompile = sh => { sh.uniforms.uTime = U.time; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x*0.31 + instanceMatrix[3].z*0.23;\n transformed.x += sin(uTime*1.4+ph)*${amp.toFixed(3)}*max(0.,position.y);\n transformed.z += cos(uTime*1.1+ph)*${(amp * 0.6).toFixed(3)}*max(0.,position.y);\n#endif`); };
    swayMats.push(mat); return mat;
  }
  sway(M.leaf, 0.05);
  const add = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; if (o.s) m.scale.set(...[].concat(o.s.length ? o.s : [o.s, o.s, o.s])); m.castShadow = hq && o.cast !== false; m.receiveShadow = true; (o.to || G).add(m); return m; };
  const rbox = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
  function groupAt(p, ry = 0, y) { const g = new THREE.Group(); g.position.set(p.x, y ?? height(p.x, p.z), p.z); g.rotation.y = ry; G.add(g); return g; }
  const padRot = p => -p.ang;
  function sign(text, w, h, bg, fg, font) { return E.M.tex(w, h, (g, W2, H2) => { g.fillStyle = bg; g.fillRect(0, 0, W2, H2); g.fillStyle = fg; g.font = font || `800 ${H2 * 0.5}px Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W2 / 2, H2 / 2 + 2); }); }

  /* ---------- trees (instanced eucalypts) ---------- */
  function canopyGeo() {
    const parts = []; const cols = ['#5d7a3a', '#6e8a46', '#7a8e55', '#58723a', '#859a5c'];
    const blobs = [[0, 0.78, 0, 0.36], [0.22, 0.86, 0.1, 0.28], [-0.2, 0.9, -0.12, 0.27], [0.05, 1.0, -0.05, 0.25], [-0.08, 0.7, 0.22, 0.24]];
    blobs.forEach(([x, y, z, r], i) => { const g = new THREE.IcosahedronGeometry(1, 0); g.scale(r * 1.15, r * 0.72, r * 1.15); g.translate(x, y, z); const c = new THREE.Color(cols[i]); const a = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < a.length; k += 3) { const v = 0.85 + 0.3 * hash(k, i); a[k] = c.r * v; a[k + 1] = c.g * v; a[k + 2] = c.b * v; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); });
    return mergeGeometries(parts);
  }
  const trunkGeo = (() => { const a = new THREE.CylinderGeometry(0.012, 0.03, 0.8, 6); a.translate(0, 0.4, 0); const b = new THREE.CylinderGeometry(0.006, 0.012, 0.28, 5); b.rotateZ(0.6); b.translate(0.09, 0.72, 0); const c = new THREE.CylinderGeometry(0.006, 0.012, 0.25, 5); c.rotateZ(-0.7); c.translate(-0.08, 0.7, 0.02); [a, b, c].forEach(g => g.deleteAttribute('uv')); return mergeGeometries([a, b, c]); })();
  const cGeo = canopyGeo();
  const trees = [];
  function canTree(x, z, info) {
    if (info.d < info.hw + 2.2 || info.sea > 0.05) return false;
    if (info.pm > 0.05) return false;
    return true;
  }
  const info = {};
  const MAXT = hq ? 900 : 380;
  // riparian band (missing beside the building site and farm: cleared land)
  const cleared = s => (s > 0.2 && s < 0.26) || (s > 0.64 && s < 0.71) || (s > 0.37 && s < 0.4);
  for (let tries = 0; tries < 6000 && trees.length < MAXT * 0.45; tries++) {
    const s = R(0.0, 0.93), side = rr() < 0.5 ? -1 : 1, off = halfW(s) + R(2.4, 11);
    if (cleared(s) && ((s < 0.3 && side < 0) || (s > 0.6 && side > 0) || (s > 0.36 && s < 0.41))) continue;
    const p = W.at(s, side * off); const y = height(p.x, p.z, info); if (!canTree(p.x, p.z, info) || y < 0.6) continue;
    trees.push([p.x, y, p.z, R(9, 15), R(0.8, 1.2)]);
  }
  for (let tries = 0; tries < 12000 && trees.length < MAXT; tries++) {
    const x = R(-230, 120), z = R(-230, 75); const f = fbm(x / 30 + 5, z / 30 + 2) + ss(-60, -140, x) * 0.4 + ss(-40, -150, z) * 0.3;
    if (f < 0.55 || rr() > f) continue;
    const inCore = x > CORE[0] && x < CORE[1] && z > CORE[2] && z < CORE[3];
    if (!inCore && (Math.abs(x) > 260)) continue;
    const y = height(x, z, info); if (!canTree(x, z, info) || y < 1.2) continue;
    if (info.s > 0.8 && info.d < 45 && info.s < 0.95) continue; // town
    trees.push([x, y, z, R(10, 17) * (inCore ? 1 : 1.3), R(0.8, 1.25)]);
  }
  const NT = trees.length;
  const trunkIM = new THREE.InstancedMesh(trunkGeo, M.trunk, NT), leafIM = new THREE.InstancedMesh(cGeo, M.leaf, NT);
  const dm = new THREE.Object3D();
  trees.forEach(([x, y, z, h, w], i) => {
    dm.position.set(x, y - 0.3, z); dm.rotation.set(R(-0.05, 0.05), R(0, 6.28), R(-0.05, 0.05)); dm.scale.set(h * w * 0.75, h, h * w * 0.75); dm.updateMatrix();
    trunkIM.setMatrixAt(i, dm.matrix); leafIM.setMatrixAt(i, dm.matrix);
    trunkIM.setColorAt(i, col.set('#d9d0bf').lerp(new THREE.Color('#9b9284'), rr() * 0.6)); leafIM.setColorAt(i, col.setRGB(0.85 + rr() * 0.3, 0.85 + rr() * 0.25, 0.8 + rr() * 0.3));
  });
  [trunkIM, leafIM].forEach(m => { m.castShadow = hq; m.receiveShadow = true; G.add(m); });
  // hide trees that block the camera's view of a target (sampling site / source)
  const treeMats = trees.map((_, i) => { const m = new THREE.Matrix4(); trunkIM.getMatrixAt(i, m); return m; }), zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  W.clearView = (pos, target) => {
    const ax = pos[0], az = pos[2], bx = target[0], bz = target[2], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    trees.forEach(([x, , z], i) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t;
      const near = Math.hypot(x - bx, z - bz) < 16 || Math.hypot(x - px, z - pz) < 9;
      const m = near ? zeroM : treeMats[i]; trunkIM.setMatrixAt(i, m); leafIM.setMatrixAt(i, m);
    });
    trunkIM.instanceMatrix.needsUpdate = true; leafIM.instanceMatrix.needsUpdate = true;
  };

  // riparian planting (grows during recovery): young trees beside the farm & building site
  const young = [];
  for (let k = 0; k < 70; k++) { const farm = k < 46; const s = farm ? R(0.64, 0.72) : R(0.2, 0.265), side = farm ? 1 : -1, off = halfW(s) + R(2.4, 9); const p = W.at(s, side * off); const y = height(p.x, p.z, info); if (info.d < info.hw + 2 || info.pm > 0.6) continue; young.push([p.x, y, p.z, R(5, 9), R(0.8, 1.2), farm ? 'riparian' : 'fence']); }
  const yTrunk = new THREE.InstancedMesh(trunkGeo, M.trunk, young.length), yLeaf = new THREE.InstancedMesh(cGeo, M.leaf.clone(), young.length);
  sway(yLeaf.material, 0.05);
  [yTrunk, yLeaf].forEach(m => { m.castShadow = hq; m.count = 0; G.add(m); });
  young.forEach((t, i) => { yTrunk.setColorAt(i, col.set('#cfc5b0')); yLeaf.setColorAt(i, col.setRGB(1, 1.05, 0.95)); });
  W.growPlanting = (kFarm, kBuild) => {
    let n = 0;
    young.forEach(([x, y, z, h, w, k], i) => { const g = k === 'riparian' ? kFarm : kBuild; if (g <= 0.01) return; dm.position.set(x, y - 0.2, z); dm.rotation.set(0, i * 2.4, 0); const s = g; dm.scale.set(h * w * 0.75 * s, h * s, h * w * 0.75 * s); dm.updateMatrix(); yTrunk.setMatrixAt(n, dm.matrix); yLeaf.setMatrixAt(n, dm.matrix); n++; });
    yTrunk.count = yLeaf.count = n; yTrunk.instanceMatrix.needsUpdate = yLeaf.instanceMatrix.needsUpdate = true;
  };

  /* ---------- reeds & rocks ---------- */
  {
    const rg = new THREE.ConeGeometry(0.07, 1.8, 4, 1); rg.translate(0, 0.9, 0);
    const rm = sway(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 0.09);
    const list = [];
    for (let k = 0; k < (hq ? 2200 : 900); k++) { const s = R(0.02, 0.97); if (cleared(s) && rr() < 0.8) continue; const side = rr() < 0.5 ? -1 : 1; const off = halfW(s) + R(-0.4, 1.4); const p = W.at(s, side * off); p.x += R(-0.4, 0.4); p.z += R(-0.4, 0.4); const y = height(p.x, p.z); if (y < yW(s) - 0.5) continue; list.push([p.x, y, p.z]); }
    const im = new THREE.InstancedMesh(rg, rm, list.length);
    list.forEach(([x, y, z], i) => { dm.position.set(x, y - 0.1, z); dm.rotation.set(R(-0.25, 0.25), R(0, 6), R(-0.25, 0.25)); dm.scale.set(1, R(0.6, 1.4), 1); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, col.set(rr() < 0.3 ? '#a8a35a' : '#5f7d36').multiplyScalar(R(0.8, 1.15))); });
    im.receiveShadow = true; G.add(im);
    const kg = new THREE.DodecahedronGeometry(1, 0); const km = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    const rl = [];
    for (let k = 0; k < (hq ? 420 : 200); k++) { const s = R(0.0, 0.9), side = rr() < 0.5 ? -1 : 1, off = R(0, halfW(s) + 2); const p = W.at(s, side * off); const y = height(p.x, p.z); rl.push([p.x, y, p.z, R(0.25, 0.8) * (s < 0.2 ? 1.5 : 1), s]); }
    const ki = new THREE.InstancedMesh(kg, km, rl.length);
    rl.forEach(([x, y, z, r, s], i) => { dm.position.set(x, y, z); dm.rotation.set(R(0, 3), R(0, 3), 0); dm.scale.set(r * 1.3, r * 0.7, r); dm.updateMatrix(); ki.setMatrixAt(i, dm.matrix); const rust = s > 0.53 && s < 0.62; ki.setColorAt(i, col.set(rust ? '#a4592a' : (s < 0.2 ? '#6f7a58' : '#8c8578')).multiplyScalar(R(0.75, 1.1))); });
    ki.castShadow = hq; ki.receiveShadow = true; G.add(ki);
  }

  /* ---------- BUILDING SITE ---------- */
  {
    const p = P_build, g = groupAt(p, padRot(p), p.y);
    // excavator
    const ex = new THREE.Group(); ex.position.set(-2, 0, -1); ex.rotation.y = 0.5; g.add(ex);
    const trk = M.dark; add(rbox(4.6, 0.9, 0.9, 0.35), trk, 0, 0.45, 1.25, { to: ex }); add(rbox(4.6, 0.9, 0.9, 0.35), trk, 0, 0.45, -1.25, { to: ex });
    add(new THREE.CylinderGeometry(0.9, 1, 0.4, 16), M.dark, 0, 1.05, 0, { to: ex });
    const up = new THREE.Group(); up.position.y = 1.25; up.rotation.y = -0.9; ex.add(up);
    add(rbox(3.4, 1.2, 2.5, 0.2), M.yellow, -0.4, 0.6, 0, { to: up });
    add(rbox(1.4, 1.6, 1.15, 0.12), M.yellow, 0.75, 1.9, -0.6, { to: up }); add(rbox(1.3, 1.1, 1.18, 0.08), M.glass, 0.8, 2.0, -0.6, { to: up });
    add(rbox(0.9, 0.9, 2.3, 0.2), M.dark, -2.05, 0.75, 0, { to: up });
    const boom = new THREE.Group(); boom.position.set(0.9, 1.0, 0.45); boom.rotation.z = 0.75; up.add(boom);
    add(rbox(4.2, 0.55, 0.5, 0.12), M.yellow, 2.1, 0, 0, { to: boom });
    const arm = new THREE.Group(); arm.position.set(4.1, 0, 0); arm.rotation.z = -2.0; boom.add(arm);
    add(rbox(3.2, 0.4, 0.4, 0.1), M.yellow, 1.6, 0, 0, { to: arm });
    const bk = add(new THREE.CylinderGeometry(0.7, 0.7, 1.0, 12, 1, true, 0, Math.PI), M.dark, 3.3, -0.2, 0, { to: arm, rx: Math.PI / 2 }); bk.material = M.dark;
    W.excavator = { boom, arm, up };
    // dirt mounds
    const mg = new THREE.IcosahedronGeometry(1, 2); { const a = mg.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setY(i, Math.max(0, y)); a.setX(i, a.getX(i) * (1 + 0.15 * hash(i, 1))); } mg.computeVertexNormals(); }
    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x9c6a3c, roughness: 1, flatShading: true });
    [[6, 3, 4.5, 2.6], [8.5, -3.5, 3.2, 1.8], [-8, 5, 3.6, 2], [3, -6, 2.4, 1.3]].forEach(([x, z, r, h]) => add(mg, dirtMat, x, -0.1, z, { s: [r, h, r * 0.8], ry: x }));
    // site office + pipes + fence
    const off = add(rbox(5, 2.6, 2.4, 0.1), M.white, -8, 1.3, -5, { to: g });
    add(new THREE.BoxGeometry(5.02, 0.35, 2.42), E.M.matte(0x1f5fa8), -8, 1.9, -5, { to: g });
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.3, 0.3, 5, 12), M.white, 9 + (i % 3) * 0.62, 0.3 + Math.floor(i / 3) * 0.55, -7 + (i % 2) * 0.1, { to: g, rx: Math.PI / 2, ry: 0.1 });
    const fenceTex = E.M.tex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(200,205,210,.9)'; c.lineWidth = 2; for (let i = 0; i <= w; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, [4, 1]);
    const fm = new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
    for (let i = -3; i <= 3; i++) { add(new THREE.PlaneGeometry(3.4, 1.9), fm, i * 3.5, 0.95, -p.rz + 0.5, { to: g, cast: false }); add(new THREE.CylinderGeometry(0.05, 0.05, 2, 5), M.steel, i * 3.5 - 1.7, 1, -p.rz + 0.5, { to: g }); }
    // muddy gully from site to creek
    const gully = []; const s0 = p.s + 0.008; for (let k = 0; k <= 12; k++) { const t = k / 12; const pt = W.at(s0 + t * 0.006, -(halfW(s0) + 9 * (1 - t))); pt.y = height(pt.x, pt.z) + 0.12; gully.push(pt); }
    const gc = new THREE.CatmullRomCurve3(gully); const gg = new THREE.TubeGeometry(gc, 24, 0.55, 6, false); gg.scale(1, 0.25, 1);
    const gm = add(gg, E.M.liquid(0x8a6236), 0, 0, 0, { cast: false }); gm.position.y = 0; gm.geometry.translate(0, gully[6].y * 0.75, 0);
    W.gullies = [gm];
    // silt fence (fix) + sediment basin (fix)
    const sf = new THREE.Group(); g.add(sf); sf.visible = false;
    const sfm = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.9, side: THREE.DoubleSide });
    add(new THREE.PlaneGeometry(2 * p.rx + 2, 0.9), sfm, 0, 0.45, p.rz + 0.6, { to: sf });
    for (let i = -6; i <= 6; i++) add(new THREE.BoxGeometry(0.1, 1.2, 0.1), E.M.wood(), i * (p.rx + 1) / 6, 0.6, p.rz + 0.65, { to: sf });
    const bs = new THREE.Group(); g.add(bs); bs.visible = false; bs.position.set(p.rx - 3, 0, p.rz - 3.5);
    add(new THREE.TorusGeometry(3.2, 0.5, 6, 24), dirtMat, 0, 0.05, 0, { to: bs, rx: Math.PI / 2, s: [1, 1, 0.6] });
    add(new THREE.CircleGeometry(3.1, 24), E.M.liquid(0x8a6a3e), 0, 0.08, 0, { to: bs, rx: -Math.PI / 2, cast: false });
    const hose = new THREE.Group(); g.add(hose); hose.visible = false;
    add(new THREE.TorusGeometry(0.6, 0.18, 8, 16), E.M.plastic(0x2f9a3a), 4, 0.8, p.rz - 1, { to: hose });
    W.props = { fence: sf, basin: bs, hose };
    const lb = new THREE.Object3D(); lb.position.set(0, 8, 0); g.add(lb); W.srcAnchor = [lb];
  }

  /* ---------- CARPARK + SHOPPING CENTRE ---------- */
  {
    const p = P_car, g = groupAt(p, padRot(p), p.y);
    const asp = E.M.tex(512, 512, (c, w, h) => {
      c.fillStyle = '#3a3c3f'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${R(80, 120)},${R(80, 120)},${R(80, 120)},.35)`; c.fillRect(R(0, w), R(0, h), 2, 2); }
      c.strokeStyle = 'rgba(240,240,235,.85)'; c.lineWidth = 4;
      for (const row of [0.18, 0.62]) for (let i = 0; i <= 14; i++) { const x = 30 + i * 32; c.beginPath(); c.moveTo(x, row * h); c.lineTo(x, row * h + 90); c.stroke(); }
      c.fillStyle = 'rgba(30,30,30,.5)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(R(40, 470), R(60, 470), R(8, 26), R(5, 14), R(0, 3), 0, 7); c.fill(); }
    });
    add(new THREE.PlaneGeometry(2 * p.rx, 2 * p.rz), new THREE.MeshStandardMaterial({ map: asp, roughness: 0.85 }), 0, 0.05, 0, { to: g, rx: -Math.PI / 2, cast: false });
    // shopping centre (behind the carpark, away from creek)
    const wall = E.M.matte(0xe4d6bd, 0.85);
    add(rbox(2 * p.rx + 6, 7.5, 12, 0.2), wall, 0, 3.75, p.rz + 7, { to: g });
    add(new THREE.BoxGeometry(2 * p.rx - 4, 2.6, 0.3), M.glass, 0, 1.4, p.rz + 0.9, { to: g });
    add(new THREE.BoxGeometry(2 * p.rx + 7, 0.6, 1.6), E.M.matte(0x7a2b22), 0, 3.3, p.rz + 0.6, { to: g });
    const st = sign('GUMTREE PLAZA', 512, 96, '#b8322a', '#fff');
    add(new THREE.PlaneGeometry(11, 2.1), new THREE.MeshStandardMaterial({ map: st, roughness: 0.5, emissive: 0x401010 }), 0, 5.6, p.rz + 0.95, { to: g, ry: Math.PI });
    add(new THREE.BoxGeometry(6, 1.2, 4), E.M.matte(0x9a9a96), -8, 8.1, p.rz + 8, { to: g });
    // cars
    const cg = mergeGeometries([new RoundedBoxGeometry(4.2, 1.0, 1.85, 2, 0.3).translate(0, 0.65, 0), new RoundedBoxGeometry(2.3, 0.75, 1.65, 2, 0.28).translate(-0.2, 1.4, 0)]);
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4, envMap: W.env });
    const cars = []; for (const row of [-0.55, 0.15]) for (let i = 0; i < 12; i++) if (rr() < 0.72) cars.push([-p.rx + 2.2 + i * 2.6 * (2 * p.rx - 4) / 31, row * p.rz * 1.3]);
    const ci = new THREE.InstancedMesh(cg, cm, cars.length); const palette = ['#c8ccd0', '#1f2a44', '#b02a2a', '#f2f2f0', '#2c2c2e', '#4a6f8a', '#d9b44a', '#7a7f86'];
    cars.forEach(([x, z], i) => { dm.position.set(x, 0, z); dm.rotation.set(0, Math.PI / 2 + R(-0.06, 0.06), 0); dm.scale.setScalar(0.85); dm.updateMatrix(); ci.setMatrixAt(i, dm.matrix); ci.setColorAt(i, col.set(palette[i % palette.length])); });
    ci.castShadow = hq; g.add(ci);
    for (let i = -2; i <= 2; i++) { add(new THREE.CylinderGeometry(0.1, 0.14, 6, 6), M.steel, i * 7, 3, -0.2 * p.rz, { to: g }); add(rbox(1.2, 0.2, 0.4, 0.05), M.steel, i * 7 + 0.5, 6, -0.2 * p.rz, { to: g }); }
    // stormwater drain: headwall + pipe at creek bank
    const bankPt = W.at(p.s + 0.012, halfW(p.s) + 2.3), by = height(bankPt.x, bankPt.z);
    const hw = new THREE.Group(); hw.position.set(bankPt.x, by, bankPt.z); hw.rotation.y = -Math.atan2(TZ[Math.round((p.s + 0.012) * N)], TX[Math.round((p.s + 0.012) * N)]); G.add(hw);
    add(rbox(4.2, 2.4, 0.8, 0.06), M.conc, 0, 0.6, 0.6, { to: hw });
    const pipe = add(new THREE.CylinderGeometry(0.75, 0.75, 2.4, 20, 1, true), M.conc, 0, 0.2, -0.2, { to: hw, rx: Math.PI / 2 }); pipe.material = M.conc.clone(); pipe.material.side = THREE.DoubleSide;
    add(new THREE.CircleGeometry(0.7, 20), E.M.matte(0x0b0c0d), 0, 0.2, 0.6, { to: hw, cast: false });
    // dark oily discharge
    const dg = new THREE.PlaneGeometry(1.4, 3.2); dg.rotateX(-Math.PI / 2); add(dg, new THREE.MeshStandardMaterial({ color: 0x1d1a14, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.75, envMap: W.env }), 0, -0.85, -1.9, { to: hw, cast: false });
    // fixes: gross pollutant trap, oil-water separator, bigger pipe
    const gpt = new THREE.Group(); gpt.visible = false; hw.add(gpt); gpt.position.set(-3.6, 0.4, 3.2);
    add(rbox(3, 1.4, 2.4, 0.1), M.conc, 0, 0.3, 0, { to: gpt });
    const grate = E.M.tex(64, 64, (c, w, h) => { c.fillStyle = '#2a2c2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a8f94'; for (let i = 0; i < w; i += 8) c.fillRect(i, 0, 4, h); });
    add(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshStandardMaterial({ map: grate, metalness: 0.6, roughness: 0.4 }), 0, 1.02, 0, { to: gpt, rx: -Math.PI / 2, cast: false });
    const ows = new THREE.Group(); ows.visible = false; hw.add(ows); ows.position.set(3.6, 0.9, 3.4);
    add(new THREE.CapsuleGeometry(1.0, 2.6, 6, 16), E.M.plastic(0x2f7a46), 0, 0.2, 0, { to: ows, rz: Math.PI / 2 });
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 12), E.M.plastic(0x2f7a46), 0, 1.3, 0, { to: ows });
    const big = new THREE.Group(); big.visible = false; hw.add(big);
    add(new THREE.CylinderGeometry(1.2, 1.2, 2.6, 20, 1, true), M.conc, 0, 0.4, -0.3, { to: big, rx: Math.PI / 2 });
    Object.assign(W.props, { gpt, ows, pipe: big });
    W.drain = hw;
    const lb = new THREE.Object3D(); lb.position.set(0, 10, 2); g.add(lb); W.srcAnchor.push(lb);
  }

  /* ---------- SCRAPYARD ---------- */
  {
    const p = P_scrap, g = groupAt(p, padRot(p), p.y);
    const sg = new THREE.BoxGeometry(1, 1, 1);
    const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.5 });
    const piles = [[-4, -2, 4.5, 2.8], [4, 1, 3.6, 2.4], [-1, 4.5, 3, 1.8]]; const pieces = [];
    for (const [px, pz, r, h] of piles) for (let i = 0; i < 70; i++) { const a = R(0, 6.28), d = Math.sqrt(rr()) * r; const y = (1 - d / r) * h * R(0.6, 1.1); pieces.push([px + Math.cos(a) * d, y, pz + Math.sin(a) * d]); }
    const si = new THREE.InstancedMesh(sg, sm, pieces.length); const pc = ['#8b4a22', '#6d5a4e', '#9a3c1e', '#556070', '#7a6a58', '#a5592b', '#3e4650'];
    pieces.forEach(([x, y, z], i) => { dm.position.set(x, y, z); dm.rotation.set(R(0, 3), R(0, 3), R(0, 3)); dm.scale.set(R(0.3, 1.6), R(0.1, 0.5), R(0.3, 1.2)); dm.updateMatrix(); si.setMatrixAt(i, dm.matrix); si.setColorAt(i, col.set(pc[i % pc.length]).multiplyScalar(R(0.7, 1.1))); });
    si.castShadow = hq; si.receiveShadow = true; g.add(si);
    const carC = ['#6a7a8a', '#8a4030', '#c4b48a', '#4f5a3f'];
    for (let i = 0; i < 4; i++) add(rbox(4, 0.7, 1.8, 0.2), new THREE.MeshStandardMaterial({ color: carC[i], roughness: 0.6, metalness: 0.5 }), 6.5, 0.35 + i * 0.72, -4.5, { to: g, ry: R(-0.2, 0.2) });
    // corrugated iron fence on 3 sides
    const corr = E.M.tex(128, 64, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 60 * Math.sin(x / w * Math.PI * 16); c.fillStyle = `rgb(${v * 0.85},${v * 0.82},${v * 0.78})`; c.fillRect(x, 0, 1, h); } c.fillStyle = 'rgba(140,70,30,.35)'; for (let i = 0; i < 30; i++) c.fillRect(R(0, w), R(h * 0.5, h), R(2, 10), R(3, 20)); }, [6, 1]);
    const cm = new THREE.MeshStandardMaterial({ map: corr, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide });
    add(new THREE.PlaneGeometry(2 * p.rx, 2.2), cm, 0, 1.1, -p.rz, { to: g, cast: false });
    add(new THREE.PlaneGeometry(2 * p.rz, 2.2), cm, -p.rx, 1.1, 0, { to: g, ry: Math.PI / 2, cast: false });
    add(new THREE.PlaneGeometry(2 * p.rz, 2.2), cm, p.rx, 1.1, 0, { to: g, ry: Math.PI / 2, cast: false });
    // crane
    add(new THREE.BoxGeometry(0.5, 9, 0.5), M.yellow, -7.5, 4.5, 5, { to: g }); add(new THREE.BoxGeometry(7, 0.4, 0.4), M.yellow, -4.5, 9, 5, { to: g, rz: -0.08 });
    // rust-stained runoff to the creek
    const rs = E.M.tex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createRadialGradient(w / 2, h * 0.1, 4, w / 2, h * 0.2, h * 0.8); gr.addColorStop(0, 'rgba(170,80,25,.9)'); gr.addColorStop(1, 'rgba(170,80,25,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const rp = W.at(p.s + 0.01, -(halfW(p.s) + 3)); const ry = height(rp.x, rp.z);
    const stain = add(new THREE.PlaneGeometry(6, 8), new THREE.MeshStandardMaterial({ map: rs, transparent: true, depthWrite: false, roughness: 0.9 }), rp.x, ry + 0.15, rp.z, { rx: -Math.PI / 2, cast: false });
    stain.rotation.z = Math.atan2(TX[Math.round(p.s * N)], TZ[Math.round(p.s * N)]); W.stain = stain;
    // fix: bund wall + roof
    const bund = new THREE.Group(); bund.visible = false; g.add(bund);
    add(new THREE.BoxGeometry(2 * p.rx + 1, 0.8, 0.5), M.conc, 0, 0.4, p.rz + 0.3, { to: bund });
    const roof = E.M.tex(128, 64, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 170 + 50 * Math.sin(x / w * Math.PI * 20); c.fillStyle = `rgb(${v * 0.55},${v * 0.7},${v * 0.75})`; c.fillRect(x, 0, 1, h); } }, [3, 1]);
    add(new THREE.BoxGeometry(2 * p.rx - 2, 0.2, 2 * p.rz - 2), new THREE.MeshStandardMaterial({ map: roof, metalness: 0.5, roughness: 0.4 }), 0, 5, 0, { to: bund, rz: 0.04 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.BoxGeometry(0.3, 5, 0.3), M.steel, x * (p.rx - 1.5), 2.5, z * (p.rz - 1.5), { to: bund });
    const dredge = new THREE.Group(); dredge.visible = false; G.add(dredge); { const q = W.at(p.s + 0.04, 0, -0.1); dredge.position.copy(q); add(rbox(5, 0.9, 2.6, 0.2), M.yellow, 0, 0.3, 0, { to: dredge }); add(new THREE.BoxGeometry(0.4, 4, 0.4), M.dark, 1.5, 2, 0, { to: dredge, rz: 0.5 }); }
    Object.assign(W.props, { bund, dredge });
    const lb = new THREE.Object3D(); lb.position.set(0, 9, 0); g.add(lb); W.srcAnchor.push(lb);
  }

  /* ---------- FARM ---------- */
  {
    const p = P_farm, g = groupAt(p, padRot(p), height(p.x, p.z));
    const prism = new THREE.CylinderGeometry(1, 1, 1, 3); prism.rotateZ(Math.PI / 2); prism.rotateX(Math.PI / 2);
    const shed = new THREE.Group(); shed.position.set(p.rx + 7, 0, p.rz + 2); g.add(shed);
    add(rbox(9, 4, 6, 0.08), M.red, 0, 2, 0, { to: shed }); add(prism, E.M.metal(0x9aa0a6, 0.5), 0, 4.75, 0, { to: shed, s: [9.4, 1.6, 3.6] });
    add(new THREE.CylinderGeometry(1.6, 1.6, 7, 18), E.M.metal(0xc8ccd0, 0.35), 6.5, 3.5, 1, { to: shed }); add(new THREE.ConeGeometry(1.7, 1.4, 18), E.M.metal(0xc8ccd0, 0.35), 6.5, 7.7, 1, { to: shed });
    const house = new THREE.Group(); house.position.set(p.rx + 6, 0, -4); g.add(house);
    add(rbox(7, 3, 5, 0.06), E.M.matte(0xf1eadc), 0, 1.5, 0, { to: house }); add(prism, E.M.matte(0x5a6f7e), 0, 3.6, 0, { to: house, s: [7.6, 1.3, 3] });
    for (let i = 0; i < 6; i++) add(rbox(0.9, 0.5, 0.6, 0.05), M.white, -p.rx + 4 + (i % 3) * 1, 0.3 + Math.floor(i / 3) * 0.5, p.rz - 2, { to: g });
    // cows (some trampling the bank)
    const cowG = mergeGeometries([new RoundedBoxGeometry(1.8, 0.95, 0.8, 2, 0.25).translate(0, 1.05, 0), new RoundedBoxGeometry(0.55, 0.5, 0.45, 2, 0.15).translate(1.05, 1.35, 0), ...[[-0.6, -0.25], [-0.6, 0.25], [0.6, -0.25], [0.6, 0.25]].map(([x, z]) => new THREE.CylinderGeometry(0.1, 0.09, 0.65, 5).translate(x, 0.32, z))].map(g2 => { if (g2.index) g2 = g2.toNonIndexed(); g2.deleteAttribute('uv'); return g2; }));
    const cows = []; for (let i = 0; i < 12; i++) { const bank = i < 4; const pt = bank ? W.at(p.s + R(-0.02, 0.03), halfW(p.s) + R(0.5, 3)) : W.at(p.s + R(-0.03, 0.03), R(10, 30)); cows.push([pt.x, height(pt.x, pt.z), pt.z]); }
    const cowI = new THREE.InstancedMesh(cowG, M.inst, cows.length);
    cows.forEach(([x, y, z], i) => { dm.position.set(x, y - 0.05, z); dm.rotation.set(0, R(0, 6.28), 0); dm.scale.setScalar(1); dm.updateMatrix(); cowI.setMatrixAt(i, dm.matrix); cowI.setColorAt(i, col.set(['#1c1c1c', '#f2f0ea', '#6b4226', '#2a2a2a'][i % 4])); });
    cowI.castShadow = hq; G.add(cowI); W.cows = cowI;
    // green nutrient-rich drain from paddock to creek
    const drain = []; for (let k = 0; k <= 12; k++) { const t = k / 12; const pt = W.at(p.s + 0.012 + t * 0.004, halfW(p.s) + 14 * (1 - t)); pt.y = height(pt.x, pt.z) + 0.1; drain.push(pt); }
    const dgeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drain), 24, 0.5, 6, false); dgeo.scale(1, 1, 1);
    const dmh = add(dgeo, E.M.liquid(0x6f9a32), 0, 0, 0, { cast: false }); W.gullies.push(dmh);
    // fixes: riparian fence + sign
    const rf = new THREE.Group(); rf.visible = false; G.add(rf);
    for (let k = 0; k <= 22; k++) { const s = p.s - 0.04 + k * 0.0045; const pt = W.at(s, halfW(s) + 10); add(new THREE.BoxGeometry(0.12, 1.3, 0.12), E.M.wood(), pt.x, height(pt.x, pt.z) + 0.6, pt.z, { to: rf }); }
    const fsign = new THREE.Group(); fsign.visible = false; g.add(fsign); fsign.position.set(-p.rx + 2, 0, -p.rz + 2);
    add(new THREE.BoxGeometry(0.15, 2, 0.15), E.M.wood(), 0, 1, 0, { to: fsign }); add(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: sign('Nutrient plan', 256, 128, '#2f6b3a', '#fff', '800 34px Nunito,sans-serif'), side: THREE.DoubleSide }), 0, 2.2, 0.1, { to: fsign });
    const spray = new THREE.Group(); spray.visible = false; G.add(spray); { const q = W.at(p.s + 0.08, 0); spray.position.copy(q); add(rbox(3, 0.6, 1.4, 0.2), E.M.plastic(0xdddddd), 0, 0.2, 0, { to: spray }); add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12), E.M.plastic(0xd04020), 0.6, 0.9, 0, { to: spray }); }
    Object.assign(W.props, { riparian: rf, fert: fsign, algaecide: spray });
    const lb = new THREE.Object3D(); lb.position.set(0, 9, 0); g.add(lb); W.srcAnchor.push(lb);
  }

  /* ---------- TOWN, ROAD & BRIDGE ---------- */
  {
    const prism = new THREE.CylinderGeometry(1, 1, 1, 3); prism.rotateZ(Math.PI / 2); prism.rotateX(Math.PI / 2); prism.translate(0, 0.25, 0);
    const body = new THREE.BoxGeometry(1, 1, 1); body.translate(0, 0.5, 0);
    const houses = [];
    for (let t = 0; t < 400 && houses.length < (hq ? 46 : 28); t++) { const s = R(0.8, 0.93), side = rr() < 0.5 ? -1 : 1, off = halfW(s) + R(9, 38); const pt = W.at(s, side * off); const y = height(pt.x, pt.z, info); if (y < 1.4 || info.sea > 0.02) continue; if (houses.some(h => Math.hypot(h[0] - pt.x, h[2] - pt.z) < 7)) continue; houses.push([pt.x, y, pt.z, R(0, 6.28), R(6, 9), R(5, 7)]); }
    const bi = new THREE.InstancedMesh(body, M.inst, houses.length), ri = new THREE.InstancedMesh(prism, M.inst, houses.length);
    const wc = ['#efe6d6', '#d8c3a0', '#c9d3d6', '#e8d9c4', '#b9a58a', '#f4efe6'], rc = ['#7a3b2e', '#4e5d6c', '#8a8f94', '#a0522d', '#3d4a52'];
    houses.forEach(([x, y, z, a, w, d], i) => { dm.position.set(x, y - 0.2, z); dm.rotation.set(0, a, 0); dm.scale.set(w, 3.2, d); dm.updateMatrix(); bi.setMatrixAt(i, dm.matrix); bi.setColorAt(i, col.set(wc[i % wc.length])); dm.position.y = y + 3.0; dm.scale.set(w * 1.06, 1.8, d * 0.62); dm.updateMatrix(); ri.setMatrixAt(i, dm.matrix); ri.setColorAt(i, col.set(rc[i % rc.length])); });
    bi.castShadow = ri.castShadow = hq; bi.receiveShadow = true; G.add(bi, ri);
    // road crossing the creek at s = 0.865
    const bs = 0.865, bp = W.at(bs, 0), bt = W.tan(bs), bn = new THREE.Vector3(-bt.z, 0, bt.x);
    const roadPts = []; for (let k = -40; k <= 40; k += 2) { const x = bp.x + bn.x * k, z = bp.z + bn.z * k; roadPts.push([x, z, k]); }
    const rpos = [], ridx = []; roadPts.forEach(([x, z, k], i) => { const y = Math.abs(k) < halfW(bs) + 4 ? yW(bs) + 2.4 : Math.max(height(x, z) + 0.15, yW(bs) + 2.4 - (Math.abs(k) - halfW(bs) - 4) * 0.1); for (const e of [-1, 1]) rpos.push(x + bt.x * e * 3, y, z + bt.z * e * 3); if (i) { const a = (i - 1) * 2; ridx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3)); rg.setIndex(ridx); rg.computeVertexNormals();
    const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0x3c3e42, roughness: 0.9, side: THREE.DoubleSide })); road.receiveShadow = true; G.add(road);
    const ang = Math.atan2(bn.x, bn.z);
    const br = new THREE.Group(); br.position.set(bp.x, yW(bs) + 2.1, bp.z); br.rotation.y = ang; G.add(br);
    add(rbox(6.6, 0.5, 2 * halfW(bs) + 9, 0.1), M.conc, 0, 0, 0, { to: br });
    for (const e of [-1, 1]) add(new THREE.BoxGeometry(0.15, 0.9, 2 * halfW(bs) + 9), M.steel, e * 3.2, 0.6, 0, { to: br });
    for (const e of [-1, 1]) add(new THREE.CylinderGeometry(0.4, 0.5, 3.4, 10), M.conc, 0, -1.8, e * (halfW(bs) * 0.5), { to: br });
  }

  /* ---------- estuary: sand bars & mangroves ---------- */
  {
    const mg = new THREE.IcosahedronGeometry(1, 0); const mm = new THREE.MeshStandardMaterial({ color: 0x3f5a2e, roughness: 0.9, flatShading: true });
    const ml = []; for (let k = 0; k < 90; k++) { const s = R(0.88, 0.99), side = rr() < 0.5 ? -1 : 1; const pt = W.at(s, side * (halfW(s) + R(-0.5, 2.5))); const y = height(pt.x, pt.z); if (y < -0.6) continue; ml.push([pt.x, Math.max(y, 0), pt.z]); }
    const mi = new THREE.InstancedMesh(mg, mm, ml.length); ml.forEach(([x, y, z], i) => { dm.position.set(x, y + 0.6, z); dm.rotation.set(0, R(0, 6), 0); dm.scale.set(R(1.2, 2.2), R(0.8, 1.4), R(1.2, 2.2)); dm.updateMatrix(); mi.setMatrixAt(i, dm.matrix); }); mi.castShadow = hq; G.add(mi);
  }

  /* ---------- clouds ---------- */
  {
    const cg = new THREE.IcosahedronGeometry(1, 2); const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8a96a8, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
    const parts = []; for (let c = 0; c < 9; c++) { const cx = R(-260, 260), cz = R(-320, -120), cy = R(70, 110); for (let k = 0; k < 7; k++) parts.push([cx + R(-18, 18), cy + R(-2, 5), cz + R(-6, 6), R(6, 13)]); }
    const ci = new THREE.InstancedMesh(cg, cm, parts.length); parts.forEach(([x, y, z, r], i) => { dm.position.set(x, y, z); dm.rotation.set(0, 0, 0); dm.scale.set(r * 1.4, r * 0.7, r); dm.updateMatrix(); ci.setMatrixAt(i, dm.matrix); }); G.add(ci); W.clouds = ci;
  }

  /* ---------- litter (floating, drifting) ---------- */
  const LIT = 70;
  const lgeo = mergeGeometries([new THREE.BoxGeometry(0.5, 0.12, 0.35)]);
  const litI = new THREE.InstancedMesh(lgeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), LIT);
  const lit = []; const lc = ['#f2f2f2', '#e03a2e', '#2a6fd6', '#f2c230', '#62c46a', '#d0d0d0'];
  for (let i = 0; i < LIT; i++) { lit.push({ s: R(0.39, 0.62), t: R(-0.85, 0.85), r: R(0, 6), snag: rr() < 0.4, sc: R(0.7, 1.6) }); litI.setColorAt(i, col.set(lc[i % lc.length])); }
  G.add(litI);
  // algae mats
  const ALG = hq ? 140 : 80;
  const ag = new THREE.CircleGeometry(1, 9); ag.rotateX(-Math.PI / 2);
  const algI = new THREE.InstancedMesh(ag, new THREE.MeshStandardMaterial({ color: 0x86b832, roughness: 0.7, transparent: true, opacity: 0.9, depthWrite: false }), ALG); algI.renderOrder = 3;
  const alg = []; for (let i = 0; i < ALG; i++) { const s = R(0.69, 0.9); alg.push({ s, t: R(-0.9, 0.9), r: R(0.5, 1.6), a: R(0, 6), w: R(0.6, 1) }); }
  G.add(algI);
  // fish
  const FISH = 36;
  const fishG = (() => { const b = new THREE.SphereGeometry(0.5, 10, 6); b.scale(1, 0.32, 0.18); const t = new THREE.ConeGeometry(0.22, 0.4, 4); t.rotateZ(Math.PI / 2); t.scale(1, 1, 0.3); t.translate(-0.6, 0, 0); b.deleteAttribute('uv'); t.deleteAttribute('uv'); return mergeGeometries([b.toNonIndexed(), t.toNonIndexed()]); })();
  const fishI = new THREE.InstancedMesh(fishG, new THREE.MeshStandardMaterial({ color: 0x9fb0a8, roughness: 0.3, metalness: 0.5, envMap: W.env }), FISH);
  const fish = []; for (let i = 0; i < FISH; i++) fish.push({ s: R(0.02, 0.97), t: R(-0.6, 0.6), v: R(0.0006, 0.0014), ph: R(0, 6), sc: R(0.8, 1.5), jump: -1 });
  G.add(fishI);
  // birds (flying flock + egrets wading)
  const birdG = (() => { const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.3, -1.2, 0.1, 0, 0, 0, 0.3, 0, 0, -0.3, 1.2, 0.1, 0, -0.1, 0, 0.3, -0.1, 0, -0.3, 0.6, 0, 0], 3)); a.computeVertexNormals(); return a; })();
  const BIRDS = 14;
  const birdI = new THREE.InstancedMesh(birdG, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, side: THREE.DoubleSide, roughness: 0.8 }), BIRDS);
  const birds = []; for (let i = 0; i < BIRDS; i++) birds.push({ c: W.at(R(0.05, 0.9), 0), r: R(10, 22), h: R(10, 20), w: R(0.25, 0.5) * (rr() < 0.5 ? -1 : 1), ph: R(0, 6) });
  G.add(birdI);
  const egG = (() => { const b = new THREE.SphereGeometry(0.35, 8, 6); b.scale(1.4, 0.8, 0.8); b.translate(0, 1.1, 0); const n = new THREE.CylinderGeometry(0.05, 0.06, 0.8, 5); n.rotateZ(-0.4); n.translate(0.5, 1.5, 0); const h = new THREE.SphereGeometry(0.1, 6, 4); h.translate(0.68, 1.85, 0); const bk = new THREE.ConeGeometry(0.04, 0.35, 4); bk.rotateZ(-Math.PI / 2); bk.translate(0.9, 1.85, 0); const l1 = new THREE.CylinderGeometry(0.025, 0.025, 1, 4); l1.translate(-0.05, 0.5, 0.08); const l2 = l1.clone(); l2.translate(0, 0, -0.16); return mergeGeometries([b, n, h, bk, l1, l2].map(g2 => { g2 = g2.index ? g2.toNonIndexed() : g2; g2.deleteAttribute('uv'); return g2; })); })();
  const EGR = 10; const egI = new THREE.InstancedMesh(egG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), EGR); egI.castShadow = hq;
  const egr = []; for (let i = 0; i < EGR; i++) { const s = i < 2 ? R(0.03, 0.18) : R(0.2, 0.92); const side = rr() < 0.5 ? -1 : 1; const pt = W.at(s, side * (halfW(s) - 0.4)); egr.push({ s, x: pt.x, y: yW(s) - 0.35, z: pt.z, a: R(0, 6) }); }
  G.add(egI);

  /* ---------- sampling-site buoys ---------- */
  W.sites = SITES.map((S, i) => {
    const off = i === 5 ? -4 : 0;
    const p = W.at(S.s, off); const g = new THREE.Group(); g.position.copy(p); G.add(g);
    const buoy = add(new THREE.SphereGeometry(0.55, 16, 10), E.M.plastic(0xff7a1a, 0.35), 0, 0.1, 0, { to: g });
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), M.steel, 0, 1.3, 0, { to: g });
    const ft = sign(String(i + 1), 64, 64, '#ff8a2a', '#fff', '900 44px Nunito,sans-serif');
    const flag = add(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: 0.6 }), 0.58, 2.1, 0, { to: g });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    buoy.userData.site = i; flag.userData.site = i;
    return { g, p, buoy, flag, ring, hot: 0 };
  });
  W.sitePick = W.sites.flatMap(s => [s.buoy, s.flag]);
  // camera views: look from the south-east side at each site, framing the source just upstream
  W.siteView = i => {
    const S = SITES[i], src = SOURCES.find(x => x.site === i);
    const tgt = W.at(S.s, 0, 0.5); if (src) tgt.lerp(W.at(src.s, src.side * 10, 1), 0.45);
    const t = W.tan(S.s), n = new THREE.Vector3(-t.z, 0, t.x);
    const away = src ? -src.side : 1;
    const pos = tgt.clone().addScaledVector(n, away * 34).addScaledVector(t, 14); pos.y = tgt.y + 22;
    if (i === 5) { pos.copy(tgt).add(new THREE.Vector3(-22, 26, 36)); }
    return { pos: pos.toArray(), target: tgt.toArray() };
  };
  W.srcView = k => {
    const src = SOURCES[k], tgt = W.at(src.s + 0.01, src.side * 9, 1.5), t = W.tan(src.s), n = new THREE.Vector3(-t.z, 0, t.x);
    const pos = tgt.clone().addScaledVector(n, -src.side * 30).addScaledVector(t, 16); pos.y = tgt.y + 20;
    return { pos: pos.toArray(), target: tgt.toArray() };
  };

  /* ---------- the sampling drone ---------- */
  const drone = new THREE.Group(); G.add(drone);
  {
    const bodyM = E.M.plastic(0xf3f3f0, 0.35), accM = E.M.plastic(0xff8a2a, 0.4);
    add(rbox(0.9, 0.3, 0.9, 0.12), bodyM, 0, 0, 0, { to: drone }); add(rbox(0.5, 0.18, 0.55, 0.08), accM, 0, 0.2, 0, { to: drone });
    add(new THREE.SphereGeometry(0.12, 12, 8), M.glass, 0.45, -0.05, 0, { to: drone });
    W.rotors = [];
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      add(new THREE.BoxGeometry(0.9, 0.07, 0.1), M.dark, x * 0.42, 0.05, z * 0.42, { to: drone, ry: Math.atan2(-z, x) });
      add(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), M.dark, x * 0.75, 0.12, z * 0.75, { to: drone });
      const r = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(x * 0.75, 0.22, z * 0.75); drone.add(r);
      const bl = add(new THREE.BoxGeometry(0.8, 0.02, 0.07), M.dark, x * 0.75, 0.23, z * 0.75, { to: drone }); W.rotors.push(bl);
    }
    for (const z of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.8, 0.04, 0.04), M.dark, 0, -0.32, z, { to: drone });
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), M.dark); line.geometry.translate(0, -0.5, 0); line.position.y = -0.15; drone.add(line);
    const probe = new THREE.Group(); drone.add(probe);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.45, 10), accM, 0, -0.2, 0, { to: probe }); add(new THREE.CylinderGeometry(0.05, 0.03, 0.2, 8), M.steel, 0, -0.5, 0, { to: probe });
    W.dline = line; W.probe = probe;
  }
  drone.scale.setScalar(1.6);
  const D = { pos: W.at(SITES[0].s, 3, 6), from: null, to: null, t: 0, dur: 1, dip: 0, dipT: 0, cb: null, dipCb: null };
  drone.position.copy(D.pos);
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); splash.rotation.x = -Math.PI / 2; G.add(splash);
  W.droneTo = (i, cb) => {
    const p = W.sites[i].p.clone(); p.y += 5.2; p.add(new THREE.Vector3(0.0, 0, 0));
    D.from = drone.position.clone(); D.to = p; D.t = 0; D.dur = Math.max(1.4, Math.min(3.2, D.from.distanceTo(p) / 30)); D.cb = cb;
  };
  W.droneDip = (cb) => { D.dipT = 0.0001; D.dipCb = cb; };
  W.droneBusy = () => !!D.to || D.dipT > 0;

  /* ---------- per-frame ---------- */
  let flap = 0;
  W.setLoads = L => { Object.assign(W.loads, L); colourWater(); oilMat.opacity = 0.9 * Math.min(1, W.loads.oil); oil.visible = W.loads.oil > 0.02; W.gullies[0].material.color.set(0x8a6236).lerp(new THREE.Color(0x4f7d6a), 1 - Math.min(1, W.loads.sed)); W.gullies[1].material.color.set(0x6f9a32).lerp(new THREE.Color(0x4f7d6a), 1 - Math.min(1, W.loads.nutr)); W.stain.material.opacity = Math.min(1, W.loads.metal); };
  W.health = 0; // 0 polluted .. 1 recovered (fish, birds, egrets)
  W.update = (dt, t) => {
    U.time.value = t;
    ripple.offset.y -= dt * 0.22; ripple.offset.x = Math.sin(t * 0.3) * 0.02; seaTex.offset.x -= dt * 0.006; oilTex.offset.y -= dt * 0.05;
    surf.material.opacity = 0.35 + 0.25 * Math.sin(t * 1.3);
    // litter drifts downstream, snagged bits bob
    const nL = Math.round(LIT * Math.min(1, W.loads.litter));
    for (let i = 0; i < LIT; i++) { const L = lit[i]; if (!L.snag) { L.s += dt * 0.0035; if (L.s > 0.64) L.s = 0.39; } const s = L.s, hw = halfW(s) * (L.snag ? 0.96 : 0.8); const pi = Math.round(s * N); dm.position.set(PX[pi] - TZ[pi] * L.t * hw, yW(s) + 0.03 + Math.sin(t * 2 + i) * 0.03, PZ[pi] + TX[pi] * L.t * hw); dm.rotation.set(Math.sin(t + i) * 0.2, L.r + t * 0.1 * (L.snag ? 0 : 1), 0); dm.scale.setScalar(i < nL ? L.sc : 0.0001); dm.updateMatrix(); litI.setMatrixAt(i, dm.matrix); }
    litI.instanceMatrix.needsUpdate = true;
    const aK = Math.min(1, W.loads.algae);
    for (let i = 0; i < ALG; i++) { const A = alg[i]; const s = A.s, pi = Math.round(s * N), hw = halfW(s); const vis = A.w < aK * 1.05 ? 1 : 0; dm.position.set(PX[pi] - TZ[pi] * A.t * hw + Math.sin(t * 0.2 + i) * 0.3, yW(s) + 0.015, PZ[pi] + TX[pi] * A.t * hw); dm.rotation.set(0, A.a, 0); const sc = vis * A.r * (0.6 + 0.4 * aK) * prof.nutr(s); dm.scale.set(sc * 1.4 + 0.0001, 1, sc + 0.0001); dm.updateMatrix(); algI.setMatrixAt(i, dm.matrix); }
    algI.instanceMatrix.needsUpdate = true;
    // fish: only where the water is healthy enough
    const H = W.health;
    for (let i = 0; i < FISH; i++) {
      const F = fish[i]; F.s -= F.v * dt * 8; if (F.s < 0.01) F.s = 0.97;
      const s = F.s, pi = Math.round(s * N), hw = halfW(s) * 0.6, bad = (prof.sed(s) * W.loads.sed + prof.nutr(s) * W.loads.algae * 1.2 + prof.oil(s) * W.loads.oil + prof.metal(s) * W.loads.metal);
      const ok = (i / FISH) < 0.18 + H * 0.82 && bad < 0.35;
      let y = yW(s) - 0.45 + Math.sin(t * 1.5 + F.ph) * 0.06, rx = 0;
      if (ok && F.jump < 0 && Math.random() < dt * 0.04 * H) F.jump = 0;
      if (F.jump >= 0) { F.jump += dt * 1.6; const j = F.jump; y = yW(s) - 0.2 + Math.sin(Math.min(1, j) * Math.PI) * 1.6; rx = (0.5 - Math.min(1, j)) * 1.6; if (j > 1) F.jump = -1; }
      dm.position.set(PX[pi] - TZ[pi] * F.t * hw, y, PZ[pi] + TX[pi] * F.t * hw);
      dm.rotation.set(0, Math.atan2(TZ[pi], -TX[pi]) + Math.sin(t * 3 + F.ph) * 0.15, rx); dm.scale.setScalar(ok ? F.sc * 1.1 : 0.0001); dm.updateMatrix(); fishI.setMatrixAt(i, dm.matrix);
    }
    fishI.instanceMatrix.needsUpdate = true;
    flap += dt * 9;
    const nb = Math.round(3 + H * (BIRDS - 3));
    for (let i = 0; i < BIRDS; i++) { const B = birds[i]; const a = t * B.w + B.ph; dm.position.set(B.c.x + Math.cos(a) * B.r, B.c.y + B.h + Math.sin(t * 0.7 + i) * 1.2, B.c.z + Math.sin(a) * B.r * 0.7); dm.rotation.set(0, -a + (B.w > 0 ? 0 : Math.PI), Math.sin(flap + i) * 0.5); dm.scale.setScalar(i < nb ? 0.9 : 0.0001); dm.updateMatrix(); birdI.setMatrixAt(i, dm.matrix); }
    birdI.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < EGR; i++) { const e = egr[i]; const bad = prof.sed(e.s) * W.loads.sed + prof.nutr(e.s) * W.loads.algae + prof.oil(e.s) * W.loads.oil; const show = i < 2 || (bad < 0.3 && i / EGR < H + 0.1); dm.position.set(e.x, e.y, e.z); dm.rotation.set(0, e.a + Math.sin(t * 0.3 + i) * 0.4, 0); dm.scale.setScalar(show ? 1.3 : 0.0001); dm.updateMatrix(); egI.setMatrixAt(i, dm.matrix); }
    egI.instanceMatrix.needsUpdate = true;
    // drone flight
    for (const r of W.rotors) r.rotation.y += dt * 40;
    if (D.to) {
      D.t += dt / D.dur; const k = Math.min(1, D.t), e = k * k * (3 - 2 * k);
      drone.position.lerpVectors(D.from, D.to, e); drone.position.y += Math.sin(k * Math.PI) * 9;
      const dir = v3.subVectors(D.to, D.from); drone.rotation.y = Math.atan2(-dir.z, dir.x); drone.rotation.z = -Math.sin(k * Math.PI) * 0.25;
      if (k >= 1) { const cb = D.cb; D.to = null; D.cb = null; drone.rotation.z = 0; cb && cb(); }
    } else { drone.position.y += Math.sin(t * 2.2) * 0.003; }
    // probe dip
    let len = 0.6;
    if (D.dipT > 0) {
      D.dipT += dt / 1.1; const k = D.dipT; const reach = drone.position.y - (yW(nearest(drone.position.x, drone.position.z).s) + 0.1);
      const down = Math.sin(Math.min(1, k) * Math.PI); len = 0.6 + (reach / 1.6 - 0.6) * down;
      if (k > 0.45 && k < 0.55) { splash.position.set(drone.position.x, yW(nearest(drone.position.x, drone.position.z).s) + 0.05, drone.position.z); splash.material.opacity = 0.9; splash.scale.setScalar(1); }
      if (k >= 1) { D.dipT = 0; const cb = D.dipCb; D.dipCb = null; cb && cb(); }
    }
    W.dline.scale.y = len; W.probe.position.y = -0.15 - len;
    if (splash.material.opacity > 0) { splash.material.opacity = Math.max(0, splash.material.opacity - dt * 0.9); splash.scale.multiplyScalar(1 + dt * 2.2); }
    // site rings pulse
    for (const s of W.sites) { s.ring.material.opacity = s.hot * (0.5 + 0.4 * Math.sin(t * 4)); s.ring.scale.setScalar(1 + 0.15 * Math.sin(t * 4)); s.g.children[0].position.y = 0.1 + Math.sin(t * 1.6 + s.p.x) * 0.06; }
    // excavator digging
    if (W.excavator) { const e = W.excavator; e.up.rotation.y = -0.9 + Math.sin(t * 0.35) * 0.5; e.boom.rotation.z = 0.75 + Math.sin(t * 0.7) * 0.12; e.arm.rotation.z = -2.0 + Math.sin(t * 0.7 + 1) * 0.25; }
  };
  W.drone = drone;
  W.setLoads({});
  return W;
}
