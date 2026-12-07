// Field Lab kit: procedural textures, liquids (tilting + lathe), pour streams and particle effects.
// Used by lab.js / lab-models.js. Everything is built in code (no bitmaps).
import * as THREE from 'three';

export function makeKit(E) {
  const M = E.M, HQ = E.q === 'high';
  const K = { HQ, THREE };
  const TAU = Math.PI * 2;

  /* ---------------- small utils ---------------- */
  K.shadow = (o, cast = true, recv = true) => { o.traverse(c => { if (c.isMesh) { c.castShadow = cast && HQ; c.receiveShadow = recv; } }); return o; };
  K.smooth = k => k * k * (3 - 2 * k);
  K.lerp = (a, b, k) => a + (b - a) * k;
  K.damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const rnd = (a, b) => a + Math.random() * (b - a);
  K.rnd = rnd;

  /* ---------------- canvas textures ---------------- */
  const tex = (w, h, fn, rep) => M.tex(w, h, fn, rep);
  K.tex = tex;
  function speckle(g, w, h, n, cols, size = 1.4, amax = 0.3) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${cols[i % cols.length]},${Math.random() * amax})`; const s = size * (0.5 + Math.random()); g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
  function blobs(g, w, h, n, col, a, rmin, rmax) { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = rnd(rmin, rmax); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }

  // black epoxy (phenolic) bench top, 1 texture = 1 m
  K.epoxyTex = () => tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#2a2d30'; g.fillRect(0, 0, w, h);
    blobs(g, w, h, 70, '255,255,255', 0.03, 60, 220); blobs(g, w, h, 50, '0,0,0', 0.06, 60, 200);
    speckle(g, w, h, 14000, ['190,196,200', '8,8,8', '120,126,130'], 1.3, 0.28);
    g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
    for (let i = 0; i < 120; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = rnd(20, 140); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }, [1, 1]);
  // roughness variation for the bench (wiped areas shinier)
  K.epoxyRough = () => tex(512, 512, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); blobs(g, w, h, 40, '40,40,40', 0.25, 40, 140); blobs(g, w, h, 40, '255,255,255', 0.15, 30, 120); }, [1, 1]);

  // white subway tiles 150x75 mm. texture covers 0.6 x 0.3 m
  K.tileTex = () => tex(1024, 512, (g, w, h) => {
    g.fillStyle = '#b9b5aa'; g.fillRect(0, 0, w, h);
    const tw = 256, th = 128, gr = 5;
    for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) {
      const x = c * tw + (r % 2 ? tw / 2 : 0), y = r * th; const l = 238 + Math.floor(Math.random() * 10);
      const grd = g.createLinearGradient(x, y, x + tw * 0.3, y + th); grd.addColorStop(0, `rgb(${l},${l - 2},${l - 6})`); grd.addColorStop(1, `rgb(${l - 8},${l - 10},${l - 14})`);
      g.fillStyle = grd; g.beginPath(); g.roundRect(x + gr, y + gr, tw - 2 * gr, th - 2 * gr, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + gr + 4, y + gr + 3, tw - 2 * gr - 8, 3);
    }
    speckle(g, w, h, 1500, ['120,110,100'], 1, 0.12);
  }, [1, 1]);

  K.paintTex = (col = '#d8dccf') => tex(512, 512, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blobs(g, w, h, 40, '255,255,255', 0.05, 40, 160); blobs(g, w, h, 30, '0,0,0', 0.03, 40, 160); speckle(g, w, h, 6000, ['255,255,255', '0,0,0'], 1, 0.05); }, [3, 3]);

  // view through the window: soft sky, cloud, distant gum trees
  K.windowView = () => tex(1024, 768, (g, w, h) => {
    const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#7fb6e6'); sk.addColorStop(0.55, '#cfe6f3'); sk.addColorStop(1, '#eef5ee'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
    g.filter = 'blur(10px)'; blobs(g, w, h * 0.5, 16, '255,255,255', 0.75, 40, 120); g.filter = 'none';
    g.filter = 'blur(3px)';
    g.fillStyle = '#9db7b1'; g.beginPath(); g.moveTo(0, h * 0.68); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.66 - Math.sin(x / 170) * 26 - Math.sin(x / 53) * 6); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#7d9a83'; g.beginPath(); g.moveTo(0, h * 0.78); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.76 - Math.sin(x / 120 + 1) * 14); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // gum trees: pale trunks, olive clumped crowns
    const tree = (x, s) => {
      g.strokeStyle = '#e8e1d3'; g.lineWidth = 9 * s; g.beginPath(); g.moveTo(x, h); g.bezierCurveTo(x + 10 * s, h * 0.8, x - 14 * s, h * 0.6, x + 6 * s, h * 0.42); g.stroke();
      g.lineWidth = 4 * s; g.beginPath(); g.moveTo(x + 2 * s, h * 0.55); g.quadraticCurveTo(x + 50 * s, h * 0.48, x + 70 * s, h * 0.36); g.stroke();
      for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = Math.random() * 110 * s; g.fillStyle = `rgba(${70 + Math.random() * 40},${100 + Math.random() * 30},${70 + Math.random() * 20},0.85)`; g.beginPath(); g.ellipse(x + 20 * s + Math.cos(a) * d, h * 0.36 + Math.sin(a) * d * 0.45, 46 * s, 26 * s, 0, 0, 6.28); g.fill(); }
    };
    tree(w * 0.18, 1.1); tree(w * 0.62, 0.8); tree(w * 0.9, 1.25);
    g.filter = 'none';
    g.fillStyle = '#6f8f61'; g.fillRect(0, h * 0.93, w, h * 0.07);
  });

  K.paperTex = (tint = '#fbfaf6') => tex(256, 256, (g, w, h) => {
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,150,130,0.10)'; g.lineWidth = 0.7;
    for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = rnd(4, 18); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-4, 4), y + rnd(-4, 4), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    speckle(g, w, h, 1200, ['150,140,120'], 1, 0.07);
  }, [2, 2]);

  // woven wire mesh (alpha). cells per texture: 8x8
  K.meshTex = (rep = [24, 12], col = '214,219,224') => { const t = tex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const p = i * 16 + 8; g.fillStyle = `rgba(${col},1)`; g.fillRect(p - 1.4, 0, 2.8, h); g.fillRect(0, p - 1.4, w, 2.8); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(p - 0.4, 0, 0.8, h); } }, rep); return t; };

  K.gauzeTex = () => tex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,150,145,1)'; g.lineWidth = 1.6;
    for (let p = 10; p < w; p += 11) { g.beginPath(); g.moveTo(p, 6); g.lineTo(p, h - 6); g.stroke(); g.beginPath(); g.moveTo(6, p); g.lineTo(w - 6, p); g.stroke(); }
    g.lineWidth = 8; g.strokeStyle = '#8b8d8c'; g.strokeRect(6, 6, w - 12, h - 12);
    const r = 160, gr = g.createRadialGradient(w / 2, h / 2, r * 0.2, w / 2, h / 2, r);
    gr.addColorStop(0, '#d8d4ca'); gr.addColorStop(0.85, '#ccc7bb'); gr.addColorStop(1, 'rgba(200,195,185,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 6.28); g.fill();
    speckle(g, w, h, 2500, ['120,115,105', '255,255,255'], 1.2, 0.25);
  });

  K.matTex = () => tex(512, 512, (g, w, h) => {
    g.fillStyle = '#d6d2c8'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['150,145,135', '250,250,245'], 1.4, 0.35);
    g.strokeStyle = '#b2453a'; g.lineWidth = 6; g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#b2453a'; g.font = '800 30px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('HEAT PROOF MAT', w / 2, h - 34);
  });

  // printed card label (canvas). lines: [[text, font, colour], ...]
  K.cardTex = (w, h, draw) => tex(w, h, draw);
  K.jarLabelTex = (title, sub, col) => tex(512, 256, (g, w, h) => {
    g.fillStyle = '#f6f0df'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, ['150,130,90'], 1, 0.08);
    g.fillStyle = col; g.fillRect(0, 0, w, 46); g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#fff'; g.font = '800 30px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('GUMTREE CREEK', w / 2, 33);
    g.fillStyle = '#1d2b2e'; g.font = '800 54px Nunito, sans-serif'; g.fillText(title, w / 2, 125);
    g.font = '700 28px Nunito, sans-serif'; g.fillStyle = '#5b6b6e'; g.fillText(sub, w / 2, 172);
    g.strokeStyle = '#c9bfa5'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 205); g.lineTo(w - 60, 205); g.stroke();
  });

  K.grainTex = (base, cols, n = 5000) => tex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, n, cols, 2.2, 0.8); }, [3, 3]);

  /* ---------------- glass & liquids ---------------- */
  K.glass = (o = {}) => M.glass(Object.assign({ thick: 0.015, rough: 0.035 }, o));
  const liqCache = {};
  K.liq = (hex, o = {}) => { const m = M.liquid(hex, o); if (o.rough != null) m.roughness = o.rough; return m; };
  K.LIQ = {
    mud: () => K.liq(0x6b4f2a, { rough: 0.3 }),
    sed: () => { const m = K.liq(0x4a3420, { rough: 0.75 }); m.map = K.grainTex('#4a3420', ['90,70,45', '30,25,20', '120,95,60'], 6000); m.clearcoat = 0.3; return m; },
    oil: () => { const m = K.liq(0xd99a1a, { rough: 0.08 }); m.clearcoat = 1; m.sheen = 0.5; m.sheenColor = new THREE.Color(0xfff0a0); return m; },
    water: () => K.liq(0x4aa8dd, { clear: true }),
    salty: () => K.liq(0x5ab2dd, { clear: true })
  };

  // volume table for an inner profile [[r,y],...] (bottom -> top). Volumes in mL.
  K.volTable = (inner, gap = 0.0006) => {
    const y0 = inner[0][1], y1 = inner[inner.length - 1][1], N = 240, hs = [y0], vs = [0]; let v = 0;
    for (let i = 1; i <= N; i++) { const ya = y0 + (y1 - y0) * (i - 1) / N, yb = y0 + (y1 - y0) * i / N, r = Math.max(0, E.rAt(inner, (ya + yb) / 2) - gap); v += Math.PI * r * r * (yb - ya) * 1e6; hs.push(yb); vs.push(v); }
    const interp = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[ys.length - 1]; };
    return { y0, y1, max: v, h: ml => interp(vs, hs, ml), v: y => interp(hs, vs, y) };
  };

  // upright liquid in any lathe vessel, stacked layers [{ml, mat}], concave meniscus on the top layer
  K.LatheLiquid = (inner, o = {}) => {
    const seg = o.seg ?? 48, gap = o.gap ?? 0.0006, tab = K.volTable(inner, gap), grp = new THREE.Group(); let key = '';
    const rA = y => Math.max(0.0004, E.rAt(inner, y) - gap);
    const L = { group: grp, tab, tops: [], set(layers) {
      let acc = 0; const hs = layers.map(l => { acc += Math.max(0, l.ml); return tab.h(Math.min(acc, tab.max)); });
      let last = -1; layers.forEach((l, i) => { if (l.ml > 0.05) last = i; });
      const k = hs.map(h => h.toFixed(4)).join() + layers.map(l => l.mat.uuid).join() + last;
      L.tops = hs; if (k === key) return; key = k;
      grp.children.forEach(c => c.geometry.dispose()); grp.clear();
      let lo = tab.y0;
      layers.forEach((l, i) => {
        const hi = hs[i]; if (hi - lo < 0.00025) return;
        const pts = [new THREE.Vector2(0, lo)], st = Math.max(3, Math.ceil((hi - lo) / 0.004));
        for (let s = 0; s <= st; s++) { const y = lo + (hi - lo) * s / st; pts.push(new THREE.Vector2(rA(y), y)); }
        if (i === last && o.meniscus !== false) { const r = rA(hi), d = Math.min(0.0016, (hi - lo) * 0.4); pts.push(new THREE.Vector2(r * 0.9, hi - d * 0.6)); pts.push(new THREE.Vector2(r * 0.6, hi - d)); pts.push(new THREE.Vector2(0, hi - d)); }
        else pts.push(new THREE.Vector2(0, hi));
        const geo = new THREE.LatheGeometry(pts, seg); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, l.mat); m.renderOrder = 1; m.receiveShadow = false; grp.add(m); lo = hi;
      });
    } };
    return L;
  };

  // cylindrical liquid that stays level while its vessel tilts about z. Layers [{ml, mat}] bottom->top.
  // tan: slope of the surface along local +x (tan of the tilt angle; + when tipping toward +x).
  K.TiltLiquid = (rIn, y0, yMax, o = {}) => {
    const seg = o.seg ?? 40, grp = new THREE.Group(), meshes = [];
    const area = Math.PI * rIn * rIn * 1e6; // mL per metre of height
    const cos = [], sin = [];
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU; cos.push(Math.cos(a)); sin.push(Math.sin(a)); }
    function makeMesh() {
      const nW = (seg + 1) * 2, nC = (seg + 1) * 2 + 1, pos = new Float32Array((nW + nC) * 3), nor = new Float32Array((nW + nC) * 3), idx = [];
      for (let k = 0; k < seg; k++) { const a = k * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
      const c0 = nW, ring1 = nW + 1, ring2 = nW + 1 + seg + 1;
      for (let k = 0; k < seg; k++) { idx.push(c0, ring1 + k + 1, ring1 + k); idx.push(ring1 + k, ring1 + k + 1, ring2 + k); idx.push(ring1 + k + 1, ring2 + k + 1, ring2 + k); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, null); m.renderOrder = 1; m.frustumCulled = false; grp.add(m); return m;
    }
    const T = { group: grp, area, rIn, y0, yMax, tan: 0, vol: 0, set(layers, tan = 0) {
      tan = Math.max(-40, Math.min(40, tan)); T.tan = tan;
      let acc = 0, li = 0; const nonEmpty = layers.filter(l => l.ml > 0.02);
      while (meshes.length < layers.length) meshes.push(makeMesh());
      meshes.forEach(m => m.visible = false);
      const clampY = y => Math.max(y0, Math.min(yMax, y));
      const nUp = new THREE.Vector3(-tan, 1, 0).normalize();
      layers.forEach((l, i) => {
        if (l.ml <= 0.02) return;
        const m = meshes[i], hLo = y0 + acc / area; acc += l.ml; const hHi = y0 + acc / area;
        const top = l === nonEmpty[nonEmpty.length - 1];
        m.material = l.mat; m.visible = true;
        const p = m.geometry.attributes.position.array, n = m.geometry.attributes.normal.array;
        let j = 0;
        for (let k = 0; k <= seg; k++) {
          const x = rIn * cos[k], z = rIn * sin[k];
          p[j] = x; p[j + 1] = clampY(hLo + tan * x); p[j + 2] = z; n[j] = cos[k]; n[j + 1] = 0; n[j + 2] = sin[k]; j += 3;
          p[j] = x; p[j + 1] = clampY(hHi + tan * x); p[j + 2] = z; n[j] = cos[k]; n[j + 1] = 0; n[j + 2] = sin[k]; j += 3;
        }
        const dm = top ? Math.min(0.0014, (hHi - hLo) * 0.3) : 0;
        p[j] = 0; p[j + 1] = clampY(hHi) - dm; p[j + 2] = 0; n[j] = nUp.x; n[j + 1] = nUp.y; n[j + 2] = 0; j += 3;
        for (const [f, dd] of [[0.62, dm], [0.92, dm * 0.55]]) for (let k = 0; k <= seg; k++) { const x = rIn * f * cos[k], z = rIn * f * sin[k]; p[j] = x; p[j + 1] = clampY(hHi + tan * x) - dd; p[j + 2] = z; n[j] = nUp.x; n[j + 1] = nUp.y; n[j + 2] = 0; j += 3; }
        // the 0.92 ring must meet the wall: reuse wall top by snapping ring2 radius slightly in
        m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.needsUpdate = true;
        li++;
      });
      T.vol = acc;
    },
    // height of the surface (local) at the lip x=rIn
    surfAt: x => y0 + T.vol / area + T.tan * x
    };
    return T;
  };

  /* ---------------- pour stream (ballistic tube, rebuilt in place) ---------------- */
  K.Stream = (mat, o = {}) => {
    const R = o.rings ?? 20, S = o.sides ?? 8, pos = new Float32Array(R * S * 3), idx = [];
    for (let i = 0; i < R - 1; i++) for (let s = 0; s < S; s++) { const a = i * S + s, b = i * S + (s + 1) % S, c = a + S, d = b + S; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1;
    const c = new THREE.Vector3(), tg = new THREE.Vector3(), nx = new THREE.Vector3(), ny = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), end = new THREE.Vector3();
    const St = { mesh, end, on: false,
      // p0 start (world), dir unit horizontal, v speed (m/s), rad radius at start, yEnd floor height, t time for wobble
      update(p0, dir, v, rad, yEnd, t = 0, vy0 = 0) {
        const gr = 9.8, dy = p0.y - yEnd; if (dy <= 0.002 || rad <= 0.0002) { mesh.visible = false; St.on = false; return null; }
        const T = (vy0 + Math.sqrt(vy0 * vy0 + 2 * gr * dy)) / gr; mesh.visible = true; St.on = true; let j = 0;
        for (let i = 0; i < R; i++) {
          const k = i / (R - 1), tt = T * k; c.copy(p0).addScaledVector(dir, v * tt); c.y = p0.y + vy0 * tt - 0.5 * gr * tt * tt;
          tg.copy(dir).multiplyScalar(v); tg.y = vy0 - gr * tt; const sp = tg.length(); tg.normalize();
          nx.crossVectors(tg, up); if (nx.lengthSq() < 1e-6) nx.set(1, 0, 0); nx.normalize(); ny.crossVectors(nx, tg).normalize();
          const r = rad * Math.sqrt(Math.max(0.05, v) / Math.max(sp, 0.05)) * (1 + 0.12 * Math.sin(t * 40 + i * 1.7)) * (i === R - 1 ? 0.6 : 1);
          for (let s = 0; s < S; s++) { const a = s / S * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r; pos[j++] = c.x + nx.x * ca + ny.x * sa; pos[j++] = c.y + nx.y * ca + ny.y * sa; pos[j++] = c.z + nx.z * ca + ny.z * sa; }
        }
        end.copy(c); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); return end;
      },
      // straight vertical stream (tap / stem)
      vertical(p0, yEnd, rad, t = 0) { return St.update(p0, new THREE.Vector3(1, 0, 0), 0.0001, rad, yEnd, t, -0.25); },
      hide() { mesh.visible = false; St.on = false; } };
    return St;
  };

  /* ---------------- instanced particles with simple ballistic physics ---------------- */
  // Particles(max, geo, mat) -> spawn({p,v,s,rot,col,life,land(y),onLand}), step(dt)
  K.Particles = (max, geo, mat, o = {}) => {
    const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const P = [], d = new THREE.Object3D(), col = new THREE.Color();
    if (o.color) { mesh.setColorAt(0, col.set(0xffffff)); }
    const api = { mesh, list: P,
      spawn(q) { if (P.length >= max) P.shift(); const p = { p: q.p.clone(), v: q.v ? q.v.clone() : new THREE.Vector3(), s: q.s ?? 1, sx: q.sx ?? 1, sy: q.sy ?? 1, sz: q.sz ?? 1, r: q.r ? q.r.clone() : new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), w: q.w ?? rnd(-6, 6), life: q.life ?? 3, land: q.land, onLand: q.onLand, col: q.col, g: q.g ?? 9.8, drag: q.drag ?? 0, age: 0, data: q.data }; P.push(p); return p; },
      step(dt) {
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i]; p.age += dt; p.life -= dt;
          if (!p.stuck) { p.v.y -= p.g * dt; if (p.drag) p.v.multiplyScalar(Math.max(0, 1 - p.drag * dt)); p.p.addScaledVector(p.v, dt); p.r.x += p.w * dt; p.r.z += p.w * 0.7 * dt; }
          if (p.land) { const ly = p.land(p); if (ly != null && p.p.y <= ly && !p.stuck) { p.p.y = ly; if (p.onLand) { const keep = p.onLand(p); if (!keep) { P.splice(i, 1); continue; } } else { p.stuck = true; } } }
          if (p.life <= 0) P.splice(i, 1);
        }
        mesh.count = P.length;
        P.forEach((p, i) => { d.position.copy(p.p); d.rotation.copy(p.r); const f = p.fade ? Math.min(1, p.life / p.fade) : 1; d.scale.set(p.s * p.sx * f, p.s * p.sy * f, p.s * p.sz * f); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); if (o.color) mesh.setColorAt(i, col.set(p.col ?? 0xffffff)); });
        mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
      clear() { P.length = 0; mesh.count = 0; } };
    return api;
  };

  // static instanced set with non-uniform scale and colour
  K.Inst = (max, geo, mat, o = {}) => {
    const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.frustumCulled = false; mesh.castShadow = !!o.cast && HQ; mesh.receiveShadow = o.recv ?? true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const d = new THREE.Object3D(), c = new THREE.Color();
    return { mesh, set(i, p, r, s) { d.position.copy(p); if (r.isQuaternion) d.quaternion.copy(r); else d.rotation.copy(r); if (typeof s === 'number') d.scale.setScalar(s); else d.scale.copy(s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); },
      color(i, hex) { mesh.setColorAt(i, c.set(hex)); }, commit() { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; },
      set count(n) { mesh.count = n; }, get count() { return mesh.count; } };
  };

  /* ---------------- soft puffs (steam, smoke, fire) as shader points ---------------- */
  const puffTex = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  K.Puffs = (max, o = {}) => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(max * 3), sz = new Float32Array(max), al = new Float32Array(max), cl = new Float32Array(max * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); geo.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1)); geo.setAttribute('aCol', new THREE.BufferAttribute(cl, 3));
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: puffTex }, uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float aSize; attribute float aAlpha; attribute vec3 aCol; uniform float uScale; varying float vA; varying vec3 vC; void main(){ vA=aAlpha; vC=aCol; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*uScale/max(0.01,-mv.z); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying float vA; varying vec3 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC, t.a*vA); }' });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; geo.setDrawRange(0, 0);
    const L = [];
    const api = { points: pts, list: L,
      spawn(q) { if (L.length >= max) L.shift(); L.push({ p: q.p.clone(), v: q.v ? q.v.clone() : new THREE.Vector3(0, 0.05, 0), s0: q.s0 ?? 0.01, s1: q.s1 ?? 0.04, a: q.a ?? 0.35, life: q.life ?? 2, t: 0, col: new THREE.Color(q.col ?? 0xffffff), col2: q.col2 != null ? new THREE.Color(q.col2) : null, rise: q.rise ?? 0 }); },
      step(dt) {
        const cam = E.camera, h = E.renderer.domElement.height; mat.uniforms.uScale.value = h / (2 * Math.tan(cam.fov * Math.PI / 360));
        for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt; if (p.t >= p.life) { L.splice(i, 1); continue; } p.v.y += p.rise * dt; p.p.addScaledVector(p.v, dt); }
        L.forEach((p, i) => { const k = p.t / p.life; pos[i * 3] = p.p.x; pos[i * 3 + 1] = p.p.y; pos[i * 3 + 2] = p.p.z; sz[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); al[i] = p.a * Math.min(1, k * 6) * (1 - k); const c = p.col2 ? p.col.clone().lerp(p.col2, k) : p.col; cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b; });
        geo.setDrawRange(0, L.length); ['position', 'aSize', 'aAlpha', 'aCol'].forEach(n => geo.attributes[n].needsUpdate = true);
      } };
    return api;
  };

  /* ---------------- Bunsen flame (additive shader cones) ---------------- */
  K.Flame = () => {
    const mk = (col, inten, pow) => new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(col) }, uI: { value: inten }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform vec3 uCol; uniform float uI; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float f=1.0-abs(dot(vN,vV)); float h=vUv.y; float a=pow(f,${pow.toFixed(1)})*smoothstep(0.0,0.12,h)*(1.0-smoothstep(0.55,1.0,h)*0.85); a*=0.85+0.15*sin(uT*31.0+h*12.0); gl_FragColor=vec4(uCol*uI, a*uI); }` });
    const g = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.07, 24, 1, true), mk(0x6f78ff, 0.9, 1.2)); outer.position.y = 0.035;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.024, 24, 1, true), mk(0x55d8ff, 1.6, 0.8)); inner.position.y = 0.012;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.0034, 0.016, 16, 1, true), mk(0xc8f4ff, 1.2, 0.6)); core.position.y = 0.008;
    // cones are built point-up: flip uv so bottom = 0
    [outer, inner, core].forEach(m => { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); m.renderOrder = 6; });
    g.add(outer, inner, core);
    const light = new THREE.PointLight(0x6f9bff, 0, 0.5, 2); light.position.y = 0.03; g.add(light);
    let lvl = 0;
    return { group: g, light, set(level, t) {
      lvl = level; g.visible = level > 0.01;
      const s = 0.35 + level * 0.9, fl = 1 + Math.sin(t * 23) * 0.04 + Math.sin(t * 37 + 1) * 0.03;
      outer.scale.set(0.8 + level * 0.35, s * fl, 0.8 + level * 0.35); outer.position.y = 0.035 * s * fl;
      inner.scale.set(0.9 + level * 0.2, 0.6 + level * 0.6, 0.9 + level * 0.2); inner.position.y = 0.012 * (0.6 + level * 0.6);
      core.scale.setScalar(0.8 + level * 0.3); core.position.y = 0.008 * (0.8 + level * 0.3);
      [outer, inner, core].forEach(m => m.material.uniforms.uT.value = t);
      outer.rotation.z = Math.sin(t * 3.1) * 0.03; light.intensity = HQ ? level * 0.35 : 0;
    }, get level() { return lvl; } };
  };

  /* ---------------- hover highlight ---------------- */
  K.highlight = (obj, on, col = 0x3a2a08) => {
    obj.traverse(m => {
      if (!m.isMesh || !m.material || m.material.isShaderMaterial || m.userData.noHL) return;
      if (!m.userData.hlMat) { m.userData.baseMat = m.material; m.userData.hlMat = m.material.clone(); if (m.userData.hlMat.emissive) m.userData.hlMat.emissive.set(col); if (m.material.userData.glass) m.userData.hlMat.userData.glass = true; }
      m.material = on ? m.userData.hlMat : m.userData.baseMat;
    });
  };

  /* ---------------- soft contact shadow blob ---------------- */
  const blobTex = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  K.blob = (rx, rz = rx, op = HQ ? 0.45 : 0.75) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: op })); m.rotation.x = -Math.PI / 2; m.position.y = 0.0008; m.renderOrder = 0; m.userData.noHL = true; return m; };

  /* ---------------- printed graduations on glass (exact calibration) ---------------- */
  // marks: [{y, text, major}] in vessel-local metres. r(y): outer radius
  K.grads = (group, rOut, yA, yB, marks, o = {}) => {
    const H = 512, W = 256, span = yB - yA;
    const t = tex(W, H, (g) => {
      g.clearRect(0, 0, W, H); g.fillStyle = o.col || 'rgba(255,255,255,0.95)';
      for (const mk of marks) { const py = H - (mk.y - yA) / span * H; g.fillRect(96, py - 1.5, mk.major ? 64 : 36, 3); if (mk.text) { g.font = '800 24px Nunito, sans-serif'; g.fillText(mk.text, 166, py + 8); } }
      if (o.title) { g.font = '800 22px Nunito, sans-serif'; g.fillText(o.title, 96, 26); }
    });
    t.anisotropy = 8;
    const geo = new THREE.CylinderGeometry(rOut, rOut, span, 40, 1, true, (o.phi ?? 0) - 0.55, 1.1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.FrontSide }));
    m.position.y = (yA + yB) / 2; m.renderOrder = 3; m.userData.noHL = true; group.add(m); return m;
  };

  return K;
}
