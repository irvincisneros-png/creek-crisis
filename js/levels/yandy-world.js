// Coolamon Camp scenery: red-earth mulga country at late afternoon, all procedural.
// Exports buildWorld(E, THREE) -> handles used by yandy.js, and makeDish() for the wooden dishes.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../engine.js';

/* ---------- small maths ---------- */
export function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); }
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; f *= 2.03; a *= 0.5; } return s / n; }

const creekZ = x => -15 + Math.sin(x * 0.06) * 3.5 + Math.sin(x * 0.17 + 1) * 1.2;
export function terrainH(x, z) {
  const r = Math.hypot(x, z);
  let h = smooth(0.5, 1.6, r) * (fbm(x * 3, z * 3, 3) - 0.5) * 0.035;
  h += smooth(2.2, 22, r) * ((fbm(x * 0.045 + 3, z * 0.045, 4) - 0.5) * 7 + (fbm(x * 0.22, z * 0.22, 3) - 0.5) * 1.1);
  const dc = Math.abs(z - creekZ(x)); h -= 0.75 * (1 - smooth(0.5, 4.5, dc)) * smooth(4, 9, r);
  h += smooth(50, 200, r) * (fbm(x * 0.012, z * 0.012, 3)) * 9;
  return h;
}

/* ---------- canvas textures ---------- */
function canvasTex(THREE, w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t;
}
// ground detail (near-white so terrain vertex colours set the hue): dust speckle, gibber pebbles, hairline cracks
function groundTex(THREE, bump) {
  const R = mulberry(bump ? 7 : 7);
  return canvasTex(THREE, 512, 512, (g, w, h) => {
    g.fillStyle = bump ? '#808080' : '#e6d9cc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const x = R() * w, y = R() * h, l = R(); g.fillStyle = bump ? `rgba(${l > 0.5 ? 255 : 0},${l > 0.5 ? 255 : 0},${l > 0.5 ? 255 : 0},0.12)` : (l > 0.55 ? 'rgba(255,240,225,.35)' : `rgba(${110 + l * 60 | 0},${60 + l * 40 | 0},${40 + l * 30 | 0},.25)`); g.fillRect(x, y, 1 + R() * 2, 1 + R() * 2); }
    // cracks
    g.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) { let x = R() * w, y = R() * h, a = R() * 6.3; g.strokeStyle = bump ? 'rgba(0,0,0,.5)' : 'rgba(90,40,20,.28)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
    // pebbles (ironstone gibbers + pale quartz chips), tiled-safe
    for (let i = 0; i < 260; i++) {
      const x = R() * w, y = R() * h, r = 1.5 + R() ** 3 * 9, a = R() * 3;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        if (x + ox < -20 || x + ox > w + 20 || y + oy < -20 || y + oy > h + 20) continue;
        g.save(); g.translate(x + ox, y + oy); g.rotate(a);
        if (bump) { const gr = g.createRadialGradient(-r * .2, -r * .2, 0, 0, 0, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#7a7a7a'); g.fillStyle = gr; }
        else { const q = R() < 0.16; const gr = g.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r); gr.addColorStop(0, q ? '#fff6ea' : '#9a5a3c'); gr.addColorStop(1, q ? '#c8b6a2' : '#3e1f14'); g.fillStyle = gr; g.shadowColor = 'rgba(60,20,5,.35)'; g.shadowBlur = 2; g.shadowOffsetX = 1.5; g.shadowOffsetY = 1.5; }
        g.beginPath(); g.ellipse(0, 0, r, r * (0.6 + R() * 0.3), 0, 0, 7); g.fill(); g.restore();
      }
    }
  }, { repeat: true, srgb: !bump });
}
// adze-worked wood: warm red heartwood, grain along the length, rows of shallow gouge facets
function adzeTex(THREE, bump, o = {}) {
  const R = mulberry(o.seed ?? 31);
  const base = o.base ?? ['#9a4425', '#b45a2f', '#8a3a1f'];
  return canvasTex(THREE, 1024, 512, (g, w, h) => {
    if (bump) { g.fillStyle = '#909090'; g.fillRect(0, 0, w, h); }
    else { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, base[0]); gr.addColorStop(0.5, base[1]); gr.addColorStop(1, base[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    // grain
    for (let i = 0; i < 220; i++) { const y = R() * h; g.strokeStyle = bump ? 'rgba(0,0,0,.12)' : (R() < 0.5 ? 'rgba(70,20,8,.16)' : 'rgba(255,190,140,.08)'); g.lineWidth = 0.6 + R() * 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 24) g.lineTo(x, y + Math.sin(x / 90 + i) * 5 + Math.sin(x / 23 + i * 2) * 1.4); g.stroke(); }
    // adze facets: staggered rows of long shallow scoops running along the dish
    const fw = 46, fh = 15;
    for (let row = 0; row * fh * 0.82 < h + fh; row++) for (let col = -1; col * fw * 0.9 < w + fw; col++) {
      const x = col * fw * 0.9 + (row % 2) * fw * 0.45 + (R() - 0.5) * 10, y = row * fh * 0.82 + (R() - 0.5) * 4, ang = (R() - 0.5) * 0.25;
      g.save(); g.translate(x, y); g.rotate(ang);
      const gr = g.createLinearGradient(0, -fh / 2, 0, fh / 2);
      if (bump) { gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(40,40,40,.5)'); gr.addColorStop(1, 'rgba(255,255,255,.5)'); }
      else { gr.addColorStop(0, 'rgba(255,200,150,.13)'); gr.addColorStop(0.55, 'rgba(60,15,5,.14)'); gr.addColorStop(1, 'rgba(255,210,160,.1)'); }
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, fw * (0.5 + R() * 0.12), fh * 0.55, 0, 0, 7); g.fill(); g.restore();
    }
    if (!bump) { // darker handling patina + a few checks (small drying cracks)
      for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(40,10,4,.35)'; g.lineWidth = 1; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + R() * 40, y + (R() - 0.5) * 4); g.stroke(); }
    }
  });
}

/* ---------- the dish (yandi / coolamon) ---------- */
// dims {a,b,D,p,lift,t}: inner surface y = -D(1-r^p) + lift(x/a)^2, elliptical rim, rounded lip, flattened base.
export function dishSurf(d, x, z) { const r = Math.sqrt((x / d.a) ** 2 + (z / d.b) ** 2); return -d.D * (1 - Math.pow(Math.min(r, 1.25), d.p)) + d.lift * (x / d.a) ** 2; }
export function makeDish(THREE, d, o = {}) {
  const SEG = o.seg ?? 112, NI = 26, NL = 8, NO = 18;
  const pos = [], uv = [], col = [];
  const rowsP = []; // per row: [rho, kind]
  for (let i = 0; i <= NI; i++) rowsP.push(['in', Math.pow(i / NI, 0.8)]);
  for (let i = 1; i < NL; i++) rowsP.push(['lip', i / NL]);
  for (let i = 0; i <= NO; i++) rowsP.push(['out', 1 - Math.pow(i / NO, 1.25)]);
  const baseY = -d.D - d.t + 0.009;
  for (const [kind, s] of rowsP) for (let j = 0; j < SEG; j++) {
    const th = j / SEG * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
    let nx = c / d.a, nz = sn / d.b; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
    let x, y, z, shade = 1;
    if (kind === 'in') { x = d.a * s * c; z = d.b * s * sn; y = dishSurf(d, x, z); shade = 1 - 0.1 * (1 - s); }
    else {
      const rho = kind === 'lip' ? 1 : s;
      const x0 = d.a * rho * c, z0 = d.b * rho * sn, y0 = dishSurf(d, x0, z0);
      if (kind === 'lip') { const ph = s * Math.PI; x = x0 + nx * d.t * 0.5 * (1 - Math.cos(ph)); z = z0 + nz * d.t * 0.5 * (1 - Math.cos(ph)); y = y0 + d.t * 0.42 * Math.sin(ph); shade = 1.12; }
      else { const k = Math.pow(rho, 0.35); x = x0 + nx * d.t * k; z = z0 + nz * d.t * k; y = Math.max(y0 - d.t * (0.6 + 0.4 * (1 - rho)), baseY); shade = 0.72 + 0.12 * rho; }
    }
    pos.push(x, y, z); uv.push(x / (2 * d.a) + 0.5, z / (2 * d.b) + 0.5); col.push(shade, shade * 0.97, shade * 0.95);
  }
  const idx = [], R = rowsP.length;
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + (j + 1) % SEG, c2 = (i + 1) * SEG + j, e = (i + 1) * SEG + (j + 1) % SEG;
    idx.push(a, c2, b, b, c2, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const map = adzeTex(THREE, false, o), bmp = adzeTex(THREE, true, o);
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bmp, bumpScale: o.bump ?? 2.2, vertexColors: true, roughness: 0.58, clearcoat: 0.25, clearcoatRoughness: 0.45, sheen: 0.3, sheenColor: new THREE.Color(0xffb07a), sheenRoughness: 0.6 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  return { mesh, dims: d };
}

/* ---------- foliage helpers ---------- */
function setCol(geo, fn) { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i), i); c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; } geo.setAttribute('color', new THREE_.Float32BufferAttribute(c, 3)); return geo; }
let THREE_;
const hex = h => { const c = new THREE_.Color(h); return [c.r, c.g, c.b]; };
function limb(p0, p1, r0, r1, sides = 7) {
  const THREE = THREE_, d = new THREE.Vector3().subVectors(p1, p0), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1, true); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(p0.x, p0.y, p0.z);
  return g.toNonIndexed();
}
function puff(THREE, c, r, R, sx = 1, sy = 1, sz = 1, det = 1) {
  const g = new THREE.IcosahedronGeometry(r, det); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.75 + 0.5 * vnoise(x * 3 / r + c.x, y * 3 / r + z * 2 / r); p.setXYZ(i, x * n * sx + c.x, y * n * sy + c.y, z * n * sz + c.z); }
  g.computeVertexNormals(); return g;
}
function leafTex(THREE, cols, seed, long = true) {
  const R = mulberry(seed);
  return canvasTex(THREE, 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 950; i++) {
      const x = R() * w, y = R() * h, a = long ? -Math.PI / 2 + (R() - 0.5) * 1.3 : R() * 6.3, L = long ? 10 + R() * 16 : 7 + R() * 9;
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = cols[(R() * cols.length) | 0]; g.beginPath(); g.ellipse(0, 0, L, long ? 1.6 : 3.4, 0, 0, 7); g.fill(); g.restore();
    }
  }, { srgb: true });
}

/* ---------- the world ---------- */
export function buildWorld(E, THREE) {
  THREE_ = THREE;
  const HQ = E.q === 'high', root = new THREE.Group(); E.root.add(root);
  const R = mulberry(1234), U = { time: { value: 0 } };
  const frameFns = [];

  /* sky dome (gradient + low sun glow) */
  const sunDir = new THREE.Vector3(-3, 1.25, 1.1).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sunDir }, zen: { value: new THREE.Color(0x2f62a6) }, mid: { value: new THREE.Color(0x8fb3d4) }, hor: { value: new THREE.Color(0xf6c08a) }, sun: { value: new THREE.Color(0xffb46a) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; }',
    fragmentShader: `uniform vec3 sunDir, zen, mid, hor, sun; varying vec3 vD;
      void main(){ float h = vD.y; float s = max(dot(normalize(vD), sunDir), 0.);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, zen, smoothstep(0.18, 0.75, h));
        c += sun * (pow(s, 900.)*5. + pow(s, 24.)*0.45 + pow(s, 4.)*0.22) * (1. - smoothstep(0.3, 0.9, h));
        c = mix(c, hor*0.92, smoothstep(0.0, -0.08, h));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10; root.add(sky);
  E.scene.fog = new THREE.Fog(0xeeb98c, 28, 330);
  E.scene.background = new THREE.Color(0xeeb98c);
  E.renderer.toneMappingExposure = 1.02;

  /* lights: low warm west sun, blue sky fill, red bounce from the ground */
  const L = E.lights({ sky: 0x9cc0e8, ground: 0xa0502a, hemi: 0.75, sun: [sunDir.x * 4, sunDir.y * 4, sunDir.z * 4], sunI: 3.1, sunColor: 0xffc28a, shadow: 1.25, target: [0, 0, 0], fillColor: 0x9fc4ff, fillI: 0.35 });
  L.sun.shadow.camera.far = 20; L.sun.shadow.camera.updateProjectionMatrix(); L.sun.shadow.bias = -0.0002; L.sun.shadow.normalBias = 0.01;
  const camLight = L;

  /* terrain: polar mesh, dense near the camp */
  const rings = HQ ? 120 : 74, segs = HQ ? 168 : 100, g0 = 0.06, gr = Math.pow(330 / g0, 1 / rings);
  const tp = [], tu = [], tc = [], ti = [];
  const cBase = new THREE.Color(0xb4532a), cDark = new THREE.Color(0x8f3d1e), cSand = new THREE.Color(0xd59a64), cCreek = new THREE.Color(0xe2b98a), cCamp = new THREE.Color(0xc0673a), tmp = new THREE.Color();
  tp.push(0, terrainH(0, 0), 0); tu.push(0, 0); tc.push(cCamp.r, cCamp.g, cCamp.b);
  for (let i = 1; i <= rings; i++) {
    const r = g0 * Math.pow(gr, i) - g0 * 0.9;
    for (let j = 0; j < segs; j++) {
      const a = j / segs * Math.PI * 2 + i * 0.013, x = Math.cos(a) * r, z = Math.sin(a) * r, y = terrainH(x, z);
      tp.push(x, y, z); tu.push(x / 1.3, z / 1.3);
      const n1 = fbm(x * 0.08, z * 0.08, 3), n2 = fbm(x * 0.9 + 5, z * 0.9, 2), dc = Math.abs(z - creekZ(x));
      tmp.copy(cBase).lerp(cDark, smooth(0.35, 0.7, n1) * 0.8).lerp(cSand, smooth(0.55, 0.8, n2) * 0.45);
      tmp.lerp(cCreek, (1 - smooth(1, 4.5, dc)) * smooth(4, 9, r) * 0.9).lerp(cCamp, 1 - smooth(0.8, 2.6, r));
      tc.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j = 0; j < segs; j++) ti.push(0, 1 + j, 1 + (j + 1) % segs);
  for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) { const a = 1 + (i - 1) * segs + j, b = 1 + (i - 1) * segs + (j + 1) % segs, c = a + segs, d = b + segs; ti.push(a, c, b, b, c, d); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  const gmap = groundTex(THREE, false), gbump = groundTex(THREE, true);
  const ground = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: gmap, bumpMap: gbump, bumpScale: 1.6, vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true; root.add(ground);

  /* scattered pebbles near camp (instanced) */
  {
    const n = HQ ? 260 : 120, geo = new THREE.DodecahedronGeometry(1, 0), m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), n);
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let x, z; do { const a = R() * 6.28, r = 0.45 + R() ** 1.6 * 5; x = Math.cos(a) * r; z = Math.sin(a) * r; } while (Math.abs(x - 0.47) < 0.22 && Math.abs(z - 0.27) < 0.15);
      const s = 0.003 + R() ** 3 * 0.011; o.position.set(x, terrainH(x, z) + s * 0.25, z); o.rotation.set(R() * 3, R() * 3, R() * 3); o.scale.set(s * (1 + R() * 0.5), s * 0.6, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(R() < 0.18 ? 0xcfc0ae : R() < 0.5 ? 0x5a2c1c : 0x7a3d25));
    }
    m.castShadow = HQ; m.receiveShadow = true; root.add(m);
  }

  /* spinifex hummocks: instanced clumps of arching needle-leaves + seed stalks, swaying */
  const swayMat = (mat, amt) => { mat.onBeforeCompile = sh => { sh.uniforms.uT = U.time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
      vec2 ip = vec2(0.);
      #endif
      float hh = max(position.y, 0.);
      float w = sin(uT*1.7 + ip.x*0.37 + ip.y*0.29)*0.6 + sin(uT*3.1 + ip.x*1.3)*0.25;
      transformed.x += w*hh*hh*${amt.toFixed(3)}; transformed.z += w*hh*hh*${(amt * 0.55).toFixed(3)};`); }; return mat; };
  {
    const blades = [], NB = HQ ? 78 : 52;
    const cA = hex(0x4c4a26), cB = hex(0x9a9248), cC = hex(0xdccb86);
    for (let i = 0; i < NB; i++) {
      const az = R() * 6.283, el = 0.35 + R() * 0.95, L = 0.26 + R() * 0.22, bx = Math.cos(az) * R() * 0.1, bz = Math.sin(az) * R() * 0.1;
      const dx = Math.cos(az) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(az) * Math.cos(el), wx = -Math.sin(az) * 0.0045, wz = Math.cos(az) * 0.0045;
      const P = [], C = [];
      const pt = t => [bx + dx * L * t, dy * L * t - 0.16 * L * t * t, bz + dz * L * t];
      const ts = [0, 0.5, 1];
      for (let k = 0; k < 2; k++) {
        const [x0, y0, z0] = pt(ts[k]), [x1, y1, z1] = pt(ts[k + 1]), w0 = 1 - ts[k] * 0.9, w1 = 1 - ts[k + 1] * 0.95;
        const q = [[x0 - wx * w0, y0, z0 - wz * w0], [x0 + wx * w0, y0, z0 + wz * w0], [x1 - wx * w1, y1, z1 - wz * w1], [x1 + wx * w1, y1, z1 + wz * w1]];
        P.push(...q[0], ...q[2], ...q[1], ...q[1], ...q[2], ...q[3]);
        const ca = k ? cB : cA, cb = k ? cC : cB, tint = 0.85 + R() * 0.3;
        for (const c of [ca, cb, ca, ca, cb, cb]) C.push(c[0] * tint, c[1] * tint, c[2] * tint);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); blades.push(g);
    }
    for (let i = 0; i < (HQ ? 7 : 4); i++) { // straw seed stalks
      const x = (R() - 0.5) * 0.12, z = (R() - 0.5) * 0.12, h = 0.45 + R() * 0.25, lx = (R() - 0.5) * 0.08, lz = (R() - 0.5) * 0.08;
      const P = [x - 0.002, 0, z, x + lx - 0.001, h, z + lz, x + 0.002, 0, z, x + 0.002, 0, z, x + lx - 0.001, h, z + lz, x + lx + 0.004, h, z + lz];
      const c = hex(0xe8d49a); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([...c, ...c, ...c, ...c, ...c, ...c], 3)); blades.push(g);
    }
    const geo = mergeGeometries(blades); geo.computeVertexNormals();
    const mat = swayMat(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), 0.16);
    const spots = [];
    // a few close clumps frame the camp, more out on the plain
    const near = [[-1.25, -0.95, 1.1], [1.35, -1.15, 1.3], [-1.9, 0.4, 1.4], [2.1, 0.1, 1.2], [0.4, -2.2, 1.5], [-0.6, -2.6, 1.2], [1.6, 1.4, 1.1], [-1.7, 1.6, 1.3]];
    for (const [x, z, s] of near) spots.push([x, z, s]);
    const nFar = HQ ? 260 : 110;
    for (let i = 0; i < nFar; i++) { const a = R() * 6.28, r = 3 + R() ** 1.4 * 70, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z - creekZ(x)) < 2.2) continue; spots.push([x, z, 0.8 + R() * 1.1]); }
    const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
    spots.forEach(([x, z, s], i) => { o.position.set(x, terrainH(x, z) - 0.02, z); o.rotation.set(0, R() * 6.28, 0); o.scale.set(s * (0.9 + R() * 0.3), s * (0.75 + R() * 0.35), s * (0.9 + R() * 0.3)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = HQ; m.receiveShadow = true; root.add(m);
  }

  /* trees: mulga (multi-stemmed, vase-shaped, grey-green) and river red gums along the dry creek */
  const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  function mulgaGeo(seed) {
    const r = mulberry(seed), wood = [], leaf = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
    const n = 4 + (r() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const az = i / n * 6.28 + r() * 0.6, tilt = 0.18 + r() * 0.28, L = 2.0 + r() * 1.4;
      const p0 = V(Math.cos(az) * 0.08, 0, Math.sin(az) * 0.08), p1 = p0.clone().add(V(Math.cos(az) * Math.sin(tilt) * L, Math.cos(tilt) * L, Math.sin(az) * Math.sin(tilt) * L));
      wood.push(limb(p0, p1, 0.075, 0.04));
      for (let k = 0; k < 2; k++) {
        const a2 = az + (k - 0.5) * 0.9, L2 = 0.8 + r() * 0.9, p2 = p1.clone().add(V(Math.cos(a2) * 0.35 * L2, L2, Math.sin(a2) * 0.35 * L2));
        wood.push(limb(p1, p2, 0.04, 0.018, 5));
        leaf.push(puff(THREE, p2.clone().add(V(0, 0.15, 0)), 0.55 + r() * 0.35, r, 1, 1.35, 1, HQ ? 2 : 1));
      }
      leaf.push(puff(THREE, p1.clone().add(V(Math.cos(az) * 0.2, 0.2, Math.sin(az) * 0.2)), 0.45 + r() * 0.3, r, 1, 1.2, 1, 1));
    }
    const bark = hex(0x3a2c24), bark2 = hex(0x5a4536);
    const w = mergeGeometries(wood.map(g => setCol(g, (x, y) => (vnoise(y * 6, x * 9) > 0.5 ? bark : bark2))));
    const lv = hex(0x7d8a62), lv2 = hex(0x5f6e4a), lv3 = hex(0x9aa47a);
    const l = mergeGeometries(leaf.map(g => setCol(g, (x, y, z) => { const k = vnoise(x * 2 + z, y * 2); return k < 0.33 ? lv2 : k < 0.7 ? lv : lv3; })));
    return [w, l];
  }
  const leafMatM = swayMat(new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTex(THREE, ['#e0e6d2', '#c9d2b4', '#f3f6ea', '#b4bf9c'], 5, true), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }), 0.008);
  const mulgaSpots = [[-4.2, -4.8], [3.8, -5.6], [-7.5, -2.5], [6.8, -3.2], [-2.5, -9.5], [9.5, -8.5], [-12, -6], [13, -4], [-5.5, 5.5], [6.5, 6.2]];
  for (let i = 0; i < (HQ ? 26 : 14); i++) { const a = R() * 6.28, rr = 14 + R() * 55; mulgaSpots.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  {
    const vars = [mulgaGeo(11), mulgaGeo(23), mulgaGeo(37)], o = new THREE.Object3D();
    vars.forEach(([w, l], vi) => {
      const mine = mulgaSpots.filter((_, i) => i % 3 === vi).filter(([x, z]) => Math.abs(z - creekZ(x)) > 3);
      const mw = new THREE.InstancedMesh(w, barkMat, mine.length), ml = new THREE.InstancedMesh(l, leafMatM, mine.length);
      mine.forEach(([x, z], i) => { const s = 0.8 + R() * 0.5; o.position.set(x, terrainH(x, z) - 0.05, z); o.rotation.set(0, R() * 6.28, 0); o.scale.set(s, s * (0.9 + R() * 0.25), s); o.updateMatrix(); mw.setMatrixAt(i, o.matrix); ml.setMatrixAt(i, o.matrix); });
      mw.castShadow = ml.castShadow = HQ; root.add(mw, ml);
    });
  }
  function redGum(x, z, seed, s) {
    const r = mulberry(seed), wood = [], leaf = [], V = (a, b, c) => new THREE.Vector3(a, b, c);
    function branch(p, dir, len, rad, depth) {
      const segs = 3; let a = p.clone(), d = dir.clone();
      for (let k = 0; k < segs; k++) { d.add(V((r() - 0.5) * 0.5, (r() - 0.5) * 0.25 - (depth > 1 ? 0.08 : 0), (r() - 0.5) * 0.5)).normalize(); const b = a.clone().addScaledVector(d, len / segs); const r0 = rad * (1 - k / segs * 0.35), r1 = rad * (1 - (k + 1) / segs * 0.35); wood.push(limb(a, b, r0, r1, depth ? 7 : 10)); a = b; }
      if (depth >= 3 || rad < 0.05) { for (let q = 0; q < 2; q++) leaf.push(puff(THREE, a.clone().add(V((r() - 0.5) * 1.2, -0.25 + r() * 0.4, (r() - 0.5) * 1.2)), 1.0 + r() * 0.7, r, 1.2, 0.55, 1.2, HQ ? 2 : 1)); return; }
      const nb = depth === 0 ? 3 : 2;
      for (let q = 0; q < nb; q++) { const az = r() * 6.28 + q * 2.1, nd = d.clone().add(V(Math.cos(az) * 0.9, depth === 0 ? 0.25 : 0.05, Math.sin(az) * 0.9)).normalize(); branch(a, nd, len * (0.68 + r() * 0.15), rad * 0.62, depth + 1); }
    }
    branch(V(0, -0.3, 0), V(0.15, 1, 0.05).normalize(), 4.2, 0.55, 0);
    const pale = hex(0xe3dccd), grey = hex(0xb7ad9c), pink = hex(0xc99a7a);
    const w = mergeGeometries(wood.map(g => setCol(g, (px, py, pz) => { const k = vnoise(px * 2.3 + pz * 1.7, py * 0.9); return k < 0.28 ? pink : k < 0.62 ? pale : grey; })));
    const lv = hex(0x6c7843), lv2 = hex(0x4e5a30), lv3 = hex(0x8a9258);
    const l = mergeGeometries(leaf.map(g => setCol(g, (px, py, pz) => { const k = vnoise(px + pz * 1.3, py * 1.5); return k < 0.35 ? lv2 : k < 0.7 ? lv : lv3; })));
    const mw = new THREE.Mesh(w, barkMat), ml = new THREE.Mesh(l, new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTex(THREE, ['#e8eedb', '#cfd8b8', '#f6f8ee', '#b9c4a0'], seed, false), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }));
    swayMat(ml.material, 0.002);
    const g = new THREE.Group(); g.add(mw, ml); g.position.set(x, terrainH(x, z) - 0.1, z); g.scale.setScalar(s); g.rotation.y = r() * 6; mw.castShadow = ml.castShadow = HQ; root.add(g); return g;
  }
  redGum(-8.5, creekZ(-8.5) + 1.8, 501, 1.35); redGum(7, creekZ(7) + 2.4, 777, 1.15); if (HQ) { redGum(-24, creekZ(-24) + 1, 313, 1.3); redGum(22, creekZ(22) - 1.5, 911, 1.4); }

  /* distant flat-topped ranges (mesas), hazy purple-red */
  {
    const N = HQ ? 360 : 200, P = [], C = [], I = [];
    const rows = [[0, 145, -4], [1, 150, 0], [2, 156, 0], [3, 160, 0]];
    const base = new THREE.Color(0x8a4a3a), top = new THREE.Color(0xa86a58), shade = new THREE.Color(0x6e3f4e);
    for (let j = 0; j <= N; j++) {
      const a = j / N * Math.PI * 2, n = vnoise(a * 7, 3.1), n2 = vnoise(a * 23, 7.7);
      const H = (smooth(0.42, 0.52, n) * 26 + smooth(0.55, 0.62, n2) * 9 + 4) * (0.8 + 0.4 * vnoise(a * 3, 1));
      const lit = 0.5 + 0.5 * Math.cos(a - Math.atan2(sunDir.z, sunDir.x));
      const ys = [-6, H * 0.92, H, H];
      rows.forEach(([k, r], ri) => { const rr = r + (ri === 1 ? 4 : 0) + vnoise(a * 11, ri) * 3; P.push(Math.cos(a) * rr, ys[ri], Math.sin(a) * rr); const c = (ri === 0 ? base : top).clone().lerp(shade, 1 - lit); C.push(c.r, c.g, c.b); });
    }
    for (let j = 0; j < N; j++) for (let k = 0; k < 3; k++) { const a = j * 4 + k, b = a + 4; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); root.add(m);
  }

  /* fire pit (used for roasting): stone ring, ash bed, coals, smoke */
  const fire = new THREE.Group(); fire.position.set(-0.98, 0, -0.62); root.add(fire);
  const firePos = fire.position;
  {
    const stoneGeo = new THREE.DodecahedronGeometry(1, 1); { const p = stoneGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * vnoise(p.getX(i) * 3 + 5, p.getY(i) * 3 + p.getZ(i) * 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } stoneGeo.computeVertexNormals(); }
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a6a58, roughness: 0.9 });
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + R() * 0.2, s = 0.05 + R() * 0.025, st = new THREE.Mesh(stoneGeo, stoneMat); st.position.set(Math.cos(a) * 0.3, s * 0.35, Math.sin(a) * 0.3 * 0.9); st.scale.set(s * 1.2, s * 0.75, s); st.rotation.set(R(), R() * 6, R()); st.castShadow = true; st.receiveShadow = true; fire.add(st); }
    const ashTex = canvasTex(THREE, 256, 256, (g, w, h) => { g.fillStyle = '#7d7670'; g.fillRect(0, 0, w, h); const rr = mulberry(9); for (let i = 0; i < 2600; i++) { const v = rr(); g.fillStyle = v < 0.3 ? 'rgba(40,34,30,.5)' : v < 0.6 ? 'rgba(210,205,198,.45)' : 'rgba(150,140,130,.4)'; g.fillRect(rr() * w, rr() * h, 1 + rr() * 3, 1 + rr() * 3); } });
    const ash = new THREE.Mesh(new THREE.SphereGeometry(0.29, 32, 8, 0, 6.283, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: ashTex, roughness: 1 })); ash.scale.set(1, 0.12, 0.9); ash.receiveShadow = true; fire.add(ash);
    // hot sand roasting bed beside the coals
    const sandTex = canvasTex(THREE, 256, 256, (g, w, h) => { g.fillStyle = '#c4743e'; g.fillRect(0, 0, w, h); const rr = mulberry(19); for (let i = 0; i < 3000; i++) { const v = rr(); g.fillStyle = v < 0.25 ? 'rgba(120,50,20,.45)' : v < 0.5 ? 'rgba(240,170,110,.4)' : v < 0.56 ? 'rgba(80,76,72,.6)' : 'rgba(200,110,60,.35)'; g.fillRect(rr() * w, rr() * h, 1 + rr() * 2.5, 1 + rr() * 2.5); } });
    const bed = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 8, 0, 6.283, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, emissive: 0x3a0a00, emissiveIntensity: 0.6 })); bed.scale.set(1.1, 0.16, 0.85); bed.position.set(0.38, 0, 0.18); bed.receiveShadow = true; fire.add(bed);
    fire.userData.bed = bed;
    // coals
    const coalGeo = new THREE.DodecahedronGeometry(0.022, 0);
    const glow = new THREE.MeshStandardMaterial({ color: 0x2a140c, emissive: 0xff4a12, emissiveIntensity: 1.6, roughness: 0.9 });
    const dead = new THREE.MeshStandardMaterial({ color: 0x1d1512, roughness: 0.95 });
    for (let i = 0; i < 34; i++) { const a = R() * 6.28, r = R() ** 0.7 * 0.17, m = new THREE.Mesh(coalGeo, R() < 0.55 ? glow : dead); m.position.set(Math.cos(a) * r, 0.03 + R() * 0.02, Math.sin(a) * r * 0.85); m.rotation.set(R() * 3, R() * 3, R() * 3); m.scale.set(1 + R(), 0.6 + R() * 0.5, 1 + R() * 0.6); fire.add(m); }
    // a couple of half-burnt sticks
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.42, 7), new THREE.MeshStandardMaterial({ color: i ? 0x4a3426 : 0x2b211b, roughness: 0.9, emissive: 0xff3a0a, emissiveIntensity: 0.0 })); st.rotation.set(Math.PI / 2 - 0.12, i * 2.1 + 0.4, 0); st.position.set(Math.cos(i * 2.1) * 0.12, 0.045, Math.sin(i * 2.1) * 0.1); st.castShadow = true; fire.add(st); }
    const pl = new THREE.PointLight(0xff7a2a, 1.2, 2.4, 1.6); pl.position.set(0, 0.18, 0); fire.add(pl);
    // smoke
    const smokeTex = canvasTex(THREE, 64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const puffs = [];
    for (let i = 0; i < 14; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xb8ada4, transparent: true, depthWrite: false, opacity: 0 })); sp.userData.t = i / 14; fire.add(sp); puffs.push(sp); }
    fire.userData.extraSmoke = 0;
    frameFns.push((dt, t) => {
      const f = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3 + 1) + 0.05 * Math.sin(t * 31);
      glow.emissiveIntensity = 1.4 * f; pl.intensity = 1.1 * f + fire.userData.extraSmoke * 0.4;
      for (const sp of puffs) { sp.userData.t = (sp.userData.t + dt * (0.12 + fire.userData.extraSmoke * 0.1)) % 1; const k = sp.userData.t; sp.position.set(Math.sin(k * 5 + t * 0.6) * 0.06 + k * -0.25, 0.08 + k * 1.3, k * -0.35); sp.scale.setScalar(0.08 + k * 0.5); sp.material.opacity = Math.sin(k * Math.PI) * (0.22 + fire.userData.extraSmoke * 0.2); }
    });
  }

  /* grinding stones nearby (for the flour, later) */
  {
    const sTex = canvasTex(THREE, 256, 256, (g, w, h) => { g.fillStyle = '#c49a72'; g.fillRect(0, 0, w, h); const rr = mulberry(77); for (let i = 0; i < 4000; i++) { const v = rr(); g.fillStyle = v < 0.3 ? 'rgba(120,80,50,.35)' : v < 0.6 ? 'rgba(240,220,190,.3)' : 'rgba(160,110,80,.3)'; g.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1 + rr() * 2); } const gr = g.createRadialGradient(128, 128, 10, 128, 128, 100); gr.addColorStop(0, 'rgba(255,240,215,.45)'); gr.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(128, 128, 110, 60, 0, 0, 7); g.fill(); });
    const lower = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.07, 0.28, 3, 0.03), new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.92 })); lower.position.set(0.86, 0.03, -0.52); lower.rotation.y = 0.5; lower.castShadow = lower.receiveShadow = true; root.add(lower);
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.065, 20, 12), new THREE.MeshStandardMaterial({ color: 0xa98262, roughness: 0.85 })); upper.scale.set(1.25, 0.55, 1); upper.position.set(0.9, 0.088, -0.5); upper.castShadow = true; root.add(upper);
  }

  /* a heap of unopened mulga pods beside the camp (the source of today's seeds) */
  {
    const pg = new THREE.PlaneGeometry(0.05, 0.011, 6, 1); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, -x * x * 6 + Math.sin(x * 120) * 0.0007); } pg.computeVertexNormals(); }
    const n = 46, m = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }), n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() ** 0.6 * 0.09; o.position.set(-0.52 + Math.cos(a) * r, 0.006 + (1 - r / 0.09) * 0.025 * R(), 0.36 + Math.sin(a) * r * 0.7); o.rotation.set(-Math.PI / 2 + (R() - 0.5) * 0.6, (R() - 0.5) * 0.4, R() * 6.28); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(R() < 0.5 ? 0xa8834f : 0x8c6a3e)); }
    m.castShadow = true; m.receiveShadow = true; root.add(m);
  }

  /* drifting dust motes catching the low sun */
  {
    const n = HQ ? 420 : 160, P = new Float32Array(n * 3), seeds = [];
    for (let i = 0; i < n; i++) { P[i * 3] = (R() - 0.5) * 5; P[i * 3 + 1] = R() * 1.6; P[i * 3 + 2] = (R() - 0.5) * 4 - 0.5; seeds.push(R() * 6.28); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const dotTex = canvasTex(THREE, 32, 32, (c, w, h) => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.012, map: dotTex, color: 0xffd9a8, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    pts.frustumCulled = false; root.add(pts);
    frameFns.push((dt, t) => { for (let i = 0; i < n; i++) { let x = P[i * 3] - dt * 0.12, y = P[i * 3 + 1] + Math.sin(t * 0.7 + seeds[i]) * dt * 0.05, z = P[i * 3 + 2] - dt * 0.05 + Math.cos(t * 0.5 + seeds[i]) * dt * 0.03; if (x < -2.5) x += 5; if (z < -2.5) z += 4; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; } g.attributes.position.needsUpdate = true; });
  }

  return { root, fire, firePos, sunDir, light: camLight, update(dt, t) { U.time.value = t; sky.position.copy(E.camera.position); for (const f of frameFns) f(dt, t); } };
}
