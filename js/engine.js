// Creek Crisis 3D engine: one renderer shared by every level.
// Levels build into E.root; E.clear() disposes everything between levels.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };

export function createEngine({ canvas, view, labelLayer, quality = 'high' }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(36, 16 / 10, 0.02, 600);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.rotateSpeed = 0.6; controls.zoomSpeed = 0.8;

  const root = new THREE.Group(); scene.add(root);
  const E = { THREE, renderer, scene, camera, controls, root, q: quality, env: envTex };
  const frames = new Set(), handlers = { down: new Set(), move: new Set(), up: new Set() };
  const labels = new Set();
  let fly = null;

  /* ---------- quality ---------- */
  E.setQuality = q => {
    E.q = q;
    renderer.setPixelRatio(q === 'high' ? Math.min(devicePixelRatio || 1, 2) : 1);
    renderer.shadowMap.enabled = q === 'high';
    resize();
    root.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { if (m.userData.glass) applyGlass(m); m.needsUpdate = true; }); });
  };

  /* ---------- resize ---------- */
  function resize() {
    const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(view);

  /* ---------- camera helpers ---------- */
  // E.view([x,y,z],[tx,ty,tz],{min,max,minPolar,maxPolar,minAz,maxAz,rotate,zoom})
  E.view = (pos, target, o = {}) => {
    fly = null;
    camera.position.set(...pos); controls.target.set(...target);
    controls.minDistance = o.min ?? 0.1; controls.maxDistance = o.max ?? 100;
    controls.minPolarAngle = o.minPolar ?? 0.1; controls.maxPolarAngle = o.maxPolar ?? Math.PI * 0.49;
    controls.minAzimuthAngle = o.minAz ?? -Infinity; controls.maxAzimuthAngle = o.maxAz ?? Infinity;
    controls.enableRotate = o.rotate ?? true; controls.enableZoom = o.zoom ?? true;
    camera.fov = o.fov ?? 36; camera.updateProjectionMatrix(); controls.update();
  };
  // smooth camera move
  E.flyTo = (pos, target, secs = 1.2) => {
    fly = { t: 0, d: secs, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...target) };
  };

  /* ---------- lighting rigs ---------- */
  // E.lights({sky,ground,hemi,sun:[x,y,z],sunColor,sun:intensity,shadow:size, bg})
  E.lights = (o = {}) => {
    const hemi = new THREE.HemisphereLight(o.sky ?? 0xdff3ff, o.ground ?? 0x5a4630, o.hemi ?? 0.6); root.add(hemi);
    const sun = new THREE.DirectionalLight(o.sunColor ?? 0xfff2dd, o.sunI ?? 2.2);
    sun.position.set(...(o.sun ?? [4, 8, 5])); sun.castShadow = true;
    const s = o.shadow ?? 4; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: 60 });
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
    root.add(sun); root.add(sun.target); if (o.target) sun.target.position.set(...o.target);
    if (o.fill !== false) { const f = new THREE.DirectionalLight(o.fillColor ?? 0xbfe3ff, o.fillI ?? 0.5); f.position.set(-5, 3, -4); root.add(f); }
    return { hemi, sun };
  };
  // vertical gradient background (canvas texture)
  E.skyGradient = (top, bottom, mid) => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); if (mid) gr.addColorStop(0.55, mid); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; return t;
  };

  /* ---------- materials ---------- */
  function applyGlass(m) {
    const hq = E.q === 'high';
    m.transmission = hq ? 1 : 0; m.opacity = hq ? 1 : 0.22; m.transparent = !hq; m.depthWrite = hq;
  }
  const M = E.M = {
    // physically based lab glass (falls back to transparent on low quality)
    glass(o = {}) {
      const m = new THREE.MeshPhysicalMaterial({ color: o.tint ?? 0xffffff, metalness: 0, roughness: o.rough ?? 0.04, ior: 1.5, thickness: o.thick ?? 0.08, envMapIntensity: 1.3, clearcoat: 1, clearcoatRoughness: 0.03, side: o.side ?? THREE.FrontSide, specularIntensity: 1, attenuationColor: new THREE.Color(o.att ?? 0xe8fff8), attenuationDistance: 2.5 });
      m.userData.glass = true; applyGlass(m); return m;
    },
    // liquids. clear:true = see-through water; otherwise opaque-ish suspension
    // liquids stay in the opaque pass so they show through transmissive glass. clear:true = glossy, lighter water
    liquid(color, o = {}) {
      const c = new THREE.Color(color);
      return new THREE.MeshPhysicalMaterial({ color: c, roughness: o.clear ? 0.04 : (o.rough ?? 0.2), clearcoat: 1, clearcoatRoughness: o.clear ? 0.02 : 0.12, sheen: o.clear ? 0.4 : 0, sheenColor: new THREE.Color(0xffffff), envMapIntensity: o.clear ? 1.6 : 1, side: THREE.DoubleSide });
    },
    metal: (color = 0x9aa3ad, rough = 0.32) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough }),
    plastic: (color, rough = 0.45) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.3 }),
    matte: (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough }),
    rubber: (color = 0x2b2f33) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }),
    wood(o = {}) { const t = woodTex(o.base ?? '#b9824f', o.dark ?? '#8a5a32', o.rings ?? 26); const m = new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? 0.55 }); return m; },
    tex: (w, h, draw, repeat) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; }
  };
  function woodTex(base, dark, rings) {
    return M.tex(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < rings * 6; i++) { const y = Math.random() * h, a = 0.05 + Math.random() * 0.12; g.strokeStyle = dark; g.globalAlpha = a; g.lineWidth = 0.6 + Math.random() * 2.4; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 60 + i) * 4 + Math.sin(x / 13 + i * 3) * 1.2); g.stroke(); }
      g.globalAlpha = 1;
    }, [2, 2]);
  }

  /* ---------- geometry: lathe glassware ---------- */
  // profile = outer silhouette [[r,y],...] bottom-centre to rim. Returns { mesh, inner, profile }.
  E.vessel = (profile, o = {}) => {
    const t = o.thick ?? 0.006, seg = o.seg ?? 64;
    const outer = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const inner = profile.map(([r, y], i) => [Math.max(0, r - t), i === 0 ? y + t : y]).reverse();
    // glass: single outer shell (stacked transmissive walls erase whatever is inside); opaque materials get the full thick wall
    const solid = !!o.mat && !o.mat.userData.glass;
    const pts = solid ? outer.concat(inner.map(([r, y]) => new THREE.Vector2(r, y))) : outer;
    const geo = new THREE.LatheGeometry(pts, seg); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, o.mat ?? M.glass()); mesh.castShadow = E.q === 'high'; mesh.renderOrder = 2;
    const g = new THREE.Group(); g.add(mesh);
    // rim bead
    const top = profile[profile.length - 1];
    if (o.rim !== false) { const rim = new THREE.Mesh(new THREE.TorusGeometry(top[0] - t / 2, t * 0.9, 10, seg), mesh.material); rim.rotation.x = Math.PI / 2; rim.position.y = top[1]; g.add(rim); }
    return { group: g, mesh, inner: inner.slice().reverse(), profile, seg };
  };
  // radius of an inner profile at height y (linear interpolation)
  const rAt = (inner, y) => { for (let i = 1; i < inner.length; i++) { const [r0, y0] = inner[i - 1], [r1, y1] = inner[i]; if (y >= Math.min(y0, y1) && y <= Math.max(y0, y1) && y1 !== y0) return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return inner[inner.length - 1][0]; };
  E.rAt = rAt;
  // stacked liquid layers inside a vessel. layers: [{h: height top (vessel units), mat}] bottom to top.
  E.fill = (vessel, o = {}) => {
    const grp = new THREE.Group(); vessel.group.add(grp);
    const inner = vessel.inner, y0 = inner[0][1], seg = vessel.seg;
    let key = '';
    function build(layers) {
      const k = layers.map(l => l.h.toFixed(4) + l.mat.uuid).join('|'); if (k === key) return; key = k;
      grp.children.forEach(c => c.geometry.dispose()); grp.clear();
      let lo = y0;
      for (const L of layers) {
        const hi = Math.max(lo, L.h); if (hi - lo < 0.0005) continue;
        const pts = [new THREE.Vector2(0, lo)];
        const steps = 14;
        for (let s = 0; s <= steps; s++) { const y = lo + (hi - lo) * s / steps; pts.push(new THREE.Vector2(Math.max(0.0005, rAt(inner, y) - 0.0008), y)); }
        pts.push(new THREE.Vector2(0, hi));
        const geo = new THREE.LatheGeometry(pts, seg); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, L.mat); m.renderOrder = 1; grp.add(m); lo = hi;
      }
    }
    return { group: grp, set: build };
  };
  // printed graduations (white enamel lines) on a cylindrical/conical vessel
  E.marks = (vessel, o = {}) => {
    const { y1 = 0.02, y2 = 0.08, n = 5, label = '' } = o; const ys = [];
    const tex = M.tex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.92)'; for (let i = 0; i <= n; i++) { const y = h - 8 - (h - 30) * i / n; g.fillRect(150, y, i % 2 ? 40 : 70, 3); if (i % 2 === 0 && i) { g.font = 'bold 20px sans-serif'; g.fillText(String(i * (o.step || 50)), 160, y - 6); } } if (label) { g.font = 'bold 22px sans-serif'; g.fillText(label, 150, 22); } });
    const rOut = rAt(vessel.profile, (y1 + y2) / 2) + 0.0006;
    const geo = new THREE.CylinderGeometry(rOut, rOut, y2 - y1, 48, 1, true, -0.6, 1.2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.position.y = (y1 + y2) / 2; m.renderOrder = 3; vessel.group.add(m); return m;
  };
  // common glassware profiles (metres)
  E.P = {
    beaker: (r = 0.035, h = 0.09) => [[0, 0], [r - 0.004, 0], [r, 0.004], [r, h], [r + 0.004, h + 0.003]],
    flask: (r = 0.045, h = 0.12, nr = 0.013) => [[0, 0], [r - 0.006, 0], [r, 0.006], [nr + 0.002, h * 0.78], [nr, h * 0.82], [nr, h], [nr + 0.003, h + 0.002]],
    basin: (r = 0.06, d = 0.03) => { const p = [[0, 0]]; for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push([Math.sin(a) * r, (1 - Math.cos(a)) * d]); } return p; },
    filterFunnel: (r = 0.05, h = 0.055, sr = 0.005, sl = 0.07) => [[sr, -sl], [sr, 0], [r, h], [r + 0.003, h + 0.002]],
    sepFunnel: (r = 0.045, sl = 0.05) => { const p = [[0.004, -sl], [0.004, 0]]; for (let i = 0; i <= 16; i++) { const a = i / 16; const y = a * 0.16; const rr = a < 0.55 ? 0.004 + (r - 0.004) * Math.sin(a / 0.55 * Math.PI / 2) : r * Math.cos((a - 0.55) / 0.45 * Math.PI / 2) * 0.9 + 0.01; p.push([Math.max(0.004, rr), y]); } p.push([0.011, 0.175]); p.push([0.011, 0.195]); return p; },
    testTube: (r = 0.009, h = 0.13) => { const p = [[0, 0]]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([Math.sin(a) * r, r - Math.cos(a) * r]); } p.push([r, h]); return p; }
  };

  /* ---------- grains: instanced particles ---------- */
  // E.grains(max, geometry, material) -> { mesh, count, set(i,x,y,z,s,rx,ry,rz), color(i,hex), commit() }
  E.grains = (max, geo, mat) => {
    const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.castShadow = E.q === 'high'; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const d = new THREE.Object3D(), c = new THREE.Color();
    const G = { mesh, set(i, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.setScalar(s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); },
      color(i, hex) { mesh.setColorAt(i, c.set(hex)); }, commit() { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }, set count(n) { mesh.count = n; }, get count() { return mesh.count; } };
    return G;
  };

  /* ---------- labels (DOM, projected each frame) ---------- */
  // E.label(html, target(Object3D|Vector3|[x,y,z]), {cls, off:[x,y,z], onClick}) -> {el, set, show, remove}
  const v3 = new THREE.Vector3();
  E.label = (html, target, o = {}) => {
    const el = document.createElement('div'); el.className = 'lbl ' + (o.cls || '') + (o.onClick ? ' click' : ''); el.innerHTML = html; labelLayer.append(el);
    if (o.onClick) { el.addEventListener('click', o.onClick); el.tabIndex = 0; el.setAttribute('role', 'button'); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onClick(); } }); }
    const L = { el, target, off: o.off || [0, 0, 0], vis: true, set(h) { el.innerHTML = h; }, show(b) { L.vis = b; el.style.display = b ? '' : 'none'; }, remove() { el.remove(); labels.delete(L); } };
    labels.add(L); return L;
  };
  function placeLabels() {
    const w = view.clientWidth, h = view.clientHeight;
    for (const L of labels) {
      if (!L.vis) continue;
      if (L.target.isObject3D) { L.target.getWorldPosition(v3); } else v3.set(...(Array.isArray(L.target) ? L.target : [L.target.x, L.target.y, L.target.z]));
      v3.x += L.off[0]; v3.y += L.off[1]; v3.z += L.off[2]; v3.project(camera);
      const behind = v3.z > 1; L.el.style.opacity = behind ? 0 : 1;
      L.el.style.left = ((v3.x + 1) / 2 * w) + 'px'; L.el.style.top = ((1 - v3.y) / 2 * h) + 'px';
    }
  }

  /* ---------- pointer & picking ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let pid = null;
  function evt(e) { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return { ndc: ndc.clone(), px: e.clientX - r.left, py: e.clientY - r.top, w: r.width, h: r.height, ray: ray.ray.clone(), hit: (objs, rec = true) => (ray.setFromCamera(ndc, camera), ray.intersectObjects([].concat(objs), rec)[0] || null), raw: e }; }
  E.on = (type, fn) => { handlers[type].add(fn); return () => handlers[type].delete(fn); };
  E.block = 0;
  canvas.addEventListener('pointerdown', e => { if (performance.now() < E.block || (pid !== null && e.pointerId !== pid)) return; pid = e.pointerId; try { canvas.setPointerCapture(pid); } catch (_) {} const ev = evt(e); E.down = true; handlers.down.forEach(f => f(ev)); });
  canvas.addEventListener('pointermove', e => { if (pid !== null && e.pointerId !== pid) return; const ev = evt(e); E.lastMove = ev; handlers.move.forEach(f => f(ev)); });
  const up = e => { if (pid !== null && e.pointerId !== pid) return; pid = null; E.down = false; const ev = evt(e); handlers.up.forEach(f => f(ev)); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { pid = null; E.down = false; handlers.up.forEach(f => f(null)); });
  // project a pointer ray onto a horizontal plane at height y
  E.onPlane = (ev, y = 0) => { const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), out = new THREE.Vector3(); return ev.ray.intersectPlane(p, out) ? out : null; };

  /* ---------- per-level lifecycle ---------- */
  E.onFrame = fn => { frames.add(fn); return () => frames.delete(fn); };
  E.clear = () => {
    frames.clear(); Object.values(handlers).forEach(s => s.clear());
    for (const L of [...labels]) L.remove();
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture && m[k] !== envTex) m[k].dispose(); m.dispose(); }); });
    root.clear(); scene.background = null; scene.fog = null; renderer.toneMappingExposure = 1; scene.environment = envTex;
    controls.enabled = true; fly = null; E.down = false;
  };

  /* ---------- loop ---------- */
  let last = performance.now(); E.paused = false;
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000) || 0.016; last = t;
    if (fly) { fly.t += dt; const k = Math.min(1, fly.t / fly.d), s = k * k * (3 - 2 * k); camera.position.lerpVectors(fly.p0, fly.p1, s); controls.target.lerpVectors(fly.t0, fly.t1, s); if (k >= 1) fly = null; }
    controls.update();
    if (!E.paused) for (const f of frames) { try { f(dt, t / 1000); } catch (err) { console.error(err); } }
    renderer.render(scene, camera); placeLabels();
  }
  E.setQuality(quality); requestAnimationFrame(loop);
  return E;
}
