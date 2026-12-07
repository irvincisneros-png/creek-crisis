// Desal Plant: procedural 3D cutaway model of a seawater reverse-osmosis plant on a museum plinth.
// buildScene(E, THREE) -> { stages, pick(ev), hover(id), select(id), update(dt, t, S) }
import { RoundedBoxGeometry } from '../engine.js';

export function buildScene(E, THREE) {
  const hq = E.q === 'high';
  const R = E.root, M = E.M;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const LAND = 0.10, SEA = 0.083, SHORE = -0.55, X0 = -1.34, X1 = 1.34, Z0 = -0.76, Z1 = 0.76;

  /* ---------- stage registry (for picking + highlight) ---------- */
  const stages = {};
  function stage(id, name, anchor) {
    const g = new THREE.Group(); g.userData.stage = id; R.add(g);
    stages[id] = { id, name, group: g, mats: new Set(), anchor: V(...anchor), hl: 0, target: 0 };
    return g;
  }
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = hq && shadow; m.receiveShadow = true; parent.add(m);
    let p = parent; while (p && !p.userData.stage) p = p.parent;
    if (p) [].concat(mat).forEach(mm => { if (mm.emissive) stages[p.userData.stage].mats.add(mm); });
    return m;
  }
  const tex = (w, h, f, rep) => M.tex(w, h, f, rep);
  // printed sign (canvas text on a plane)
  function sign(text, w, h, parent, x, y, z, o = {}) {
    const t = tex(256, Math.round(256 * h / w), (g, W, H) => {
      g.fillStyle = o.bg || '#f4f1e8'; g.fillRect(0, 0, W, H);
      if (o.border !== false) { g.strokeStyle = o.fg || '#1b2a30'; g.lineWidth = 6; g.strokeRect(4, 4, W - 8, H - 8); }
      g.fillStyle = o.fg || '#1b2a30'; g.font = `800 ${Math.round(H * (o.size || 0.5))}px Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, W / 2, H / 2 + 2);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; parent.add(m); return m;
  }
  // rounded pipe route through points; returns curve
  function route(pts, r = 0.03) {
    const cp = new THREE.CurvePath(); const P = pts.map(p => V(...p));
    let prev = P[0];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const d1 = b.clone().sub(a), d2 = c.clone().sub(b); const l1 = d1.length(), l2 = d2.length(); d1.normalize(); d2.normalize();
      const rr = Math.min(r, l1 / 2, l2 / 2);
      const p1 = b.clone().addScaledVector(d1, -rr), p2 = b.clone().addScaledVector(d2, rr);
      if (prev.distanceTo(p1) > 1e-5) cp.add(new THREE.LineCurve3(prev, p1));
      cp.add(new THREE.QuadraticBezierCurve3(p1, b, p2)); prev = p2;
    }
    if (prev.distanceTo(P[P.length - 1]) > 1e-5) cp.add(new THREE.LineCurve3(prev, P[P.length - 1]));
    return cp;
  }

  /* ---------- flowing pipes (scrolling emissive dashes, colour coded) ---------- */
  const FLOW = {
    sea: { col: '#1f8f86', dash: '#9ff5e6', glow: 0x55e6d0, speed: 0 },
    hp: { col: '#17707a', dash: '#b8fff4', glow: 0x6ff3e0, speed: 0 },
    product: { col: '#2d8fe0', dash: '#e6f7ff', glow: 0x9fdcff, speed: 0 },
    brine: { col: '#3c3a5e', dash: '#a89be0', glow: 0x7d6fd0, speed: 0 },
    chem: { col: '#b8902a', dash: '#fff1b0', glow: 0xffe27a, speed: 0 }
  };
  const SP = 0.06; // dash spacing in metres
  for (const k in FLOW) {
    const f = FLOW[k];
    const mk = (base) => { const t = tex(64, 8, (g, w, h) => { g.fillStyle = base ? f.col : '#000'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(14, 0, 46, 0); gr.addColorStop(0, base ? f.col : '#000'); gr.addColorStop(0.7, f.dash); gr.addColorStop(1, base ? f.col : '#000'); g.fillStyle = gr; g.fillRect(14, 0, 34, h); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    f.map = mk(true); f.em = mk(false);
    f.mat = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.em, emissive: new THREE.Color(f.glow), emissiveIntensity: 0.9, roughness: 0.32, metalness: 0.25 });
  }
  const pipeMeshes = [];
  function pipe(kind, pts, rad = 0.011, parent = R, r = 0.035) {
    const c = route(pts, r); const len = c.getLength();
    const geo = new THREE.TubeGeometry(c, Math.max(8, Math.round(len * 90)), rad, hq ? 12 : 8, false);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / SP);
    const m = new THREE.Mesh(geo, FLOW[kind].mat); m.castShadow = hq; m.receiveShadow = true; parent.add(m);
    // flanges at both ends
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.45, rad * 1.45, rad * 0.8, 16), flangeMat);
    [0, 1].forEach(u => { const p = c.getPointAt(u), tn = c.getTangentAt(u); const f = fl.clone(); f.position.copy(p); f.quaternion.setFromUnitVectors(V(0, 1, 0), tn); parent.add(f); });
    pipeMeshes.push(m); return m;
  }
  const flangeMat = M.metal(0x8d969e, 0.4);

  /* ---------- museum: floor, plinth, brass plate ---------- */
  E.skyGradient('#0e2f38', '#051216', '#123a44');
  E.scene.fog = new THREE.Fog(0x071a1f, 6, 14);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: tex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#2c3a3e'); gr.addColorStop(0.35, '#162226'); gr.addColorStop(1, '#071012'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.62; floor.receiveShadow = true; R.add(floor);
  const plinthMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1d20, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(X1 - X0 + 0.16, 0.6, Z1 - Z0 + 0.16, 4, 0.03), plinthMat);
  plinth.position.set(0, -0.302, 0); plinth.receiveShadow = true; plinth.castShadow = hq; R.add(plinth);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(X1 - X0 + 0.2, 0.025, Z1 - Z0 + 0.2, 2, 0.01), M.metal(0xb08a4a, 0.35)); trim.position.y = -0.6; R.add(trim);
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.12, 0.012, 2, 0.004), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.28, map: tex(1024, 136, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c9a35c'); gr.addColorStop(0.5, '#e8cf8e'); gr.addColorStop(1, '#b38a45'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6b4f22'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#3d2c10'; g.textAlign = 'center'; g.font = '800 44px Nunito, sans-serif'; g.fillText('SEAWATER REVERSE OSMOSIS PLANT', w / 2, 62);
    g.font = '700 26px Nunito, sans-serif'; g.fillText('Cutaway model  ·  how a coastal desalination plant separates salt from seawater', w / 2, 106);
  }) }));
  plate.position.set(0, -0.2, Z1 + 0.086); R.add(plate);

  /* ---------- land block with strata cut face ---------- */
  const strata = tex(512, 128, (g, w, h) => {
    const bands = [['#5b7a3a', 0.08], ['#7a5a36', 0.12], ['#c9a76a', 0.35], ['#b38b55', 0.2], ['#d6b98a', 0.25]];
    let y = 0; for (const [c, f] of bands) { g.fillStyle = c; g.fillRect(0, y, w, f * h + 1); y += f * h; }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,40,20' : '255,240,210'},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, 14 + Math.random() * (h - 14), 2 + Math.random() * 3, 1 + Math.random() * 2); }
    g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); const yy = 40 + i * 18; g.moveTo(0, yy); for (let x = 0; x < w; x += 20) g.lineTo(x, yy + Math.sin(x * 0.03 + i) * 3); g.stroke(); }
  }, [3, 1]);
  const grass = tex(512, 512, (g, w, h) => { g.fillStyle = '#6f8f4a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,70,25' : '170,190,110'},${Math.random() * 0.18})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, [4, 3]);
  const landW = X1 - SHORE, landMats = [M.matte(0xb99560), M.matte(0xb99560), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }), M.matte(0x5a4630), new THREE.MeshStandardMaterial({ map: strata, roughness: 0.9 }), M.matte(0xb99560)];
  const land = new THREE.Mesh(new THREE.BoxGeometry(landW, LAND, Z1 - Z0), landMats); land.position.set(SHORE + landW / 2, LAND / 2, 0); land.receiveShadow = true; R.add(land);
  // concrete pads + roads
  const conc = tex(256, 256, (g, w, h) => { g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } }, [6, 3]);
  const concMat = new THREE.MeshStandardMaterial({ map: conc, roughness: 0.85 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.006, 1.06), concMat); pad.position.set(0.24, LAND + 0.003, -0.06); pad.receiveShadow = true; R.add(pad);
  const roadMat = new THREE.MeshStandardMaterial({ map: tex(256, 32, (g, w, h) => { g.fillStyle = '#3a3d40'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8d88a'; for (let x = 0; x < w; x += 32) g.fillRect(x, h / 2 - 1, 16, 2); }, [8, 1]), roughness: 0.9 });
  const road = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.004, 0.06), roadMat); road.position.set(0.4, LAND + 0.002, 0.58); road.receiveShadow = true; R.add(road);

  /* ---------- ocean: seabed, cut faces, animated surface ---------- */
  const oceanW = SHORE - X0;
  const seabedH = x => 0.016 + 0.082 * Math.pow(THREE.MathUtils.smoothstep(x, SHORE - 0.24, SHORE + 0.005), 1.4);
  const sand = tex(256, 256, (g, w, h) => { g.fillStyle = '#d8c08e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,95,60' : '255,250,230'},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [3, 6]);
  const bedGeo = new THREE.PlaneGeometry(oceanW, Z1 - Z0, 40, 50); bedGeo.rotateX(-Math.PI / 2);
  { const p = bedGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + X0 + oceanW / 2, z = p.getZ(i); p.setY(i, seabedH(x) + 0.003 * Math.sin(x * 40 + z * 13) + 0.002 * Math.sin(z * 31 - x * 7)); } bedGeo.computeVertexNormals(); }
  const seabed = new THREE.Mesh(bedGeo, new THREE.MeshStandardMaterial({ map: sand, roughness: 0.95 })); seabed.position.x = X0 + oceanW / 2; seabed.receiveShadow = true; R.add(seabed);
  // sediment cross-section (front cut face)
  function profileShape(top, bottom) { const s = new THREE.Shape(); const n = 40; s.moveTo(X0, bottom(X0)); for (let i = 0; i <= n; i++) { const x = X0 + oceanW * i / n; s.lineTo(x, bottom(x)); } for (let i = n; i >= 0; i--) { const x = X0 + oceanW * i / n; s.lineTo(x, top(x)); } return s; }
  const sedFace = new THREE.Mesh(new THREE.ShapeGeometry(profileShape(x => seabedH(x), () => 0)), new THREE.MeshStandardMaterial({ map: strata, roughness: 0.9 }));
  { const uv = sedFace.geometry.attributes.uv, p = sedFace.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - X0) / 1.0, p.getY(i) / LAND); }
  sedFace.position.z = Z1; R.add(sedFace);
  const sedLeft = new THREE.Mesh(new THREE.PlaneGeometry(Z1 - Z0, 0.016), new THREE.MeshStandardMaterial({ map: strata, roughness: 0.9 })); sedLeft.rotation.y = -Math.PI / 2; sedLeft.position.set(X0, 0.008, 0); R.add(sedLeft);
  // water body faces (translucent so the intake + outfall are visible)
  const waterGrad = tex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fd0dc'); gr.addColorStop(0.15, '#2aa0b4'); gr.addColorStop(1, '#0d4a66'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const waterFaceMat = new THREE.MeshStandardMaterial({ map: waterGrad, transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const wf = new THREE.Mesh(new THREE.ShapeGeometry(profileShape(() => SEA, x => Math.min(SEA, seabedH(x)))), waterFaceMat);
  { const uv = wf.geometry.attributes.uv, p = wf.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, p.getY(i) / SEA); }
  wf.position.z = Z1 + 0.0005; wf.renderOrder = 5; R.add(wf);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(Z1 - Z0, SEA - 0.016), waterFaceMat); wl.rotation.y = -Math.PI / 2; wl.position.set(X0 - 0.0005, 0.016 + (SEA - 0.016) / 2, 0); wl.renderOrder = 5; R.add(wl);
  // sea surface
  const seaGeo = new THREE.PlaneGeometry(oceanW + 0.02, Z1 - Z0, hq ? 56 : 32, hq ? 70 : 40); seaGeo.rotateX(-Math.PI / 2);
  const seaBase = seaGeo.attributes.position.array.slice();
  const seaMat = new THREE.MeshPhysicalMaterial({ color: 0x1f8ea0, roughness: 0.12, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.72, depthWrite: false, envMapIntensity: 1.2 });
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.set(X0 + oceanW / 2 - 0.01, SEA, 0); sea.renderOrder = 6; R.add(sea);
  // surf foam along the beach
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(0.05, Z1 - Z0, 1, 30), foamMat); foam.rotation.x = -Math.PI / 2; foam.position.set(SHORE - 0.07, SEA + 0.002, 0); foam.renderOrder = 7; R.add(foam);
  // seagrass meadow (instanced blades) and rocks
  const blades = 320, bladeGeo = new THREE.PlaneGeometry(0.004, 0.035, 1, 3); bladeGeo.translate(0, 0.0175, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f8a3a, roughness: 0.8, side: THREE.DoubleSide });
  const seagrass = new THREE.InstancedMesh(bladeGeo, grassMat, blades); seagrass.receiveShadow = true; R.add(seagrass);
  const sgData = []; const dmy = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < blades; i++) { let x, z; do { x = THREE.MathUtils.lerp(X0 + 0.05, SHORE - 0.25, Math.random()); z = THREE.MathUtils.lerp(Z0 + 0.05, Z1 - 0.05, Math.random()); } while (Math.abs(z + 0.36) < 0.08); sgData.push([x, z, Math.random() * 6, 0.6 + Math.random() * 0.7]); seagrass.setColorAt(i, col.setHSL(0.27 + Math.random() * 0.05, 0.45, 0.32 + Math.random() * 0.1)); }
  const rockMat = M.matte(0x6f6a62, 0.9);
  for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.012 + Math.random() * 0.02, 0), rockMat); r.position.set(THREE.MathUtils.lerp(X0 + 0.05, SHORE - 0.1, Math.random()), 0.02, THREE.MathUtils.lerp(Z0 + 0.05, Z1 - 0.05, Math.random())); r.scale.y = 0.6; r.rotation.set(Math.random(), Math.random(), 0); r.castShadow = hq; R.add(r); }
  // fish
  const fishGeo = new THREE.ConeGeometry(0.006, 0.026, 6); fishGeo.rotateZ(-Math.PI / 2);
  const fishMat = M.plastic(0xffc04a, 0.4); const fish = [];
  for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(fishGeo, fishMat); const tail = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.01, 4), fishMat); tail.rotation.z = Math.PI / 2; tail.position.x = -0.016; f.add(tail); R.add(f); fish.push({ m: f, cx: THREE.MathUtils.lerp(-1.15, -0.8, Math.random()), cz: THREE.MathUtils.lerp(-0.5, 0.55, Math.random()), r: 0.05 + Math.random() * 0.08, y: 0.04 + Math.random() * 0.03, s: (0.4 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1), p: Math.random() * 6 }); }

  /* ---------- 1 OCEAN INTAKE (velocity cap + tunnel) ---------- */
  const gI = stage('intake', 'Ocean intake', [-1.05, 0.13, -0.36]);
  const concDark = M.matte(0x9b9a92, 0.8); const intakeMat = M.matte(0x8e8c84, 0.75);
  mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.04, 20), intakeMat, gI, -1.05, 0.036, -0.36);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.008, 24), intakeMat, gI, -1.05, 0.066, -0.36);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; mesh(new THREE.BoxGeometry(0.006, 0.012, 0.006), intakeMat, gI, -1.05 + Math.cos(a) * 0.045, 0.058, -0.36 + Math.sin(a) * 0.045); }
  mesh(new THREE.TorusGeometry(0.06, 0.0025, 6, 32), M.metal(0xe0b030, 0.5), gI, -1.05, 0.071, -0.36).rotation.x = Math.PI / 2;
  const tunnelMat = M.matte(0x8a8880, 0.8);
  pipe('sea', [[-1.05, 0.02, -0.36], [-0.62, 0.02, -0.36], [-0.5, 0.02, -0.36], [-0.47, 0.06, -0.36], [-0.47, 0.135, -0.36]], 0.014, gI, 0.05);
  // intake water particles drawn horizontally into the cap
  const inN = 40, inDots = E.grains(inN, new THREE.SphereGeometry(0.0025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.8 }));
  inDots.mesh.castShadow = false; R.add(inDots.mesh); const inData = Array.from({ length: inN }, () => [Math.random() * Math.PI * 2, Math.random()]);

  /* ---------- 2 DRUM SCREENS ---------- */
  const gS = stage('screens', 'Drum screens', [-0.36, 0.30, -0.38]);
  const chMat = M.matte(0xbfbdb5, 0.8);
  mesh(new RoundedBoxGeometry(0.2, 0.012, 0.2, 2, 0.004), chMat, gS, -0.36, LAND + 0.006, -0.38);
  mesh(new RoundedBoxGeometry(0.2, 0.09, 0.016, 2, 0.004), chMat, gS, -0.36, LAND + 0.045, -0.288);
  mesh(new RoundedBoxGeometry(0.2, 0.09, 0.016, 2, 0.004), chMat, gS, -0.36, LAND + 0.045, -0.472);
  mesh(new RoundedBoxGeometry(0.016, 0.09, 0.2, 2, 0.004), chMat, gS, -0.452, LAND + 0.045, -0.38);
  const chWaterMat = E.M.liquid(0x2a9fae, { clear: true }); const chWater = mesh(new THREE.PlaneGeometry(0.18, 0.17), chWaterMat, gS, -0.36, LAND + 0.05, -0.38, false); chWater.rotation.x = -Math.PI / 2;
  const meshTex = tex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#d8dee2'; g.lineWidth = 3; for (let i = 0; i <= 256; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } g.lineWidth = 8; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } }, [3, 1]);
  const drumMat = new THREE.MeshStandardMaterial({ map: meshTex, alphaTest: 0.4, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide, color: 0xbac4ca });
  const rimMat = M.metal(0x4f6f86, 0.35); const drums = [];
  for (const dx of [-0.39, -0.32]) {
    const d = new THREE.Group(); d.position.set(dx, LAND + 0.07, -0.38); gS.add(d);
    const c = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.15, 32, 1, true), drumMat, d); c.rotation.x = Math.PI / 2;
    for (const z of [-0.075, 0.075]) { const r = mesh(new THREE.TorusGeometry(0.058, 0.004, 8, 32), rimMat, d, 0, 0, z); }
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.19, 8), rimMat, d).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const s = mesh(new THREE.BoxGeometry(0.112, 0.004, 0.004), rimMat, d, 0, 0, 0.074); s.rotation.z = i * Math.PI / 4; const s2 = s.clone(); s2.position.z = -0.074; d.add(s2); }
    // seaweed clumps stuck on the mesh
    const weed = E.grains(30, new THREE.IcosahedronGeometry(0.009, 0), new THREE.MeshStandardMaterial({ color: 0x4b5f22, roughness: 0.7, flatShading: true }));
    d.add(weed.mesh); const wd = Array.from({ length: 30 }, (_, i) => [Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.13, 0.7 + Math.random() * 0.8]);
    for (let i = 0; i < 30; i++) weed.color(i, Math.random() < 0.5 ? 0x4b5f22 : 0x6b5a2a);
    drums.push({ d, weed, wd });
  }
  // spray bar + hood
  mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 8), M.metal(0x9aa3ad), gS, -0.355, LAND + 0.14, -0.38).rotation.x = Math.PI / 2;
  const hood = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.17, 24, 1, true, -Math.PI / 2, Math.PI), M.plastic(0x2f6f8f, 0.5), gS, -0.355, LAND + 0.09, -0.38); hood.rotation.x = Math.PI / 2; hood.rotation.z = Math.PI / 2; hood.scale.set(1.15, 1, 0.55); hood.material.side = THREE.DoubleSide;
  const sprayN = 60, spray = E.grains(sprayN, new THREE.SphereGeometry(0.0022, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); spray.mesh.castShadow = false; gS.add(spray.mesh);
  const sprayD = Array.from({ length: sprayN }, () => [Math.random(), (Math.random() - 0.5) * 0.15, Math.random()]);
  sign('SCREENS', 0.09, 0.022, gS, -0.36, LAND + 0.075, -0.279);

  /* ---------- 3 COAGULANT DOSING ---------- */
  const gD = stage('dosing', 'Coagulant dosing', [-0.2, 0.30, -0.6]);
  const tankMat = M.plastic(0xe8d36a, 0.5);
  const dosT = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 24), tankMat, gD, -0.2, LAND + 0.05, -0.6);
  mesh(new THREE.SphereGeometry(0.035, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), tankMat, gD, -0.2, LAND + 0.095, -0.6);
  sign('FeCl₃ COAGULANT', 0.06, 0.018, gD, -0.2, LAND + 0.05, -0.564, { bg: '#ffe680' });
  const dpMat = M.plastic(0x2f7fd0); mesh(new RoundedBoxGeometry(0.03, 0.022, 0.024, 2, 0.004), dpMat, gD, -0.14, LAND + 0.012, -0.58);
  const dosLevel = mesh(new THREE.CylinderGeometry(0.0362, 0.0362, 0.004, 24), new THREE.MeshStandardMaterial({ color: 0x8a3a12, roughness: 0.3 }), gD, -0.2, LAND + 0.07, -0.6, false);
  pipe('chem', [[-0.14, LAND + 0.02, -0.57], [-0.14, LAND + 0.05, -0.52], [-0.2, LAND + 0.05, -0.47], [-0.2, LAND + 0.12, -0.4]], 0.004, gD, 0.02);

  /* ---------- 4 DUAL-MEDIA FILTERS (cutaway) ---------- */
  const gF = stage('filters', 'Media filters', [0.06, 0.38, -0.38]);
  function cutFace(r, y0, y1, a, mat, parent) {
    const g = new THREE.BufferGeometry(); const s = Math.sin(a) * r, c = Math.cos(a) * r;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, y0, 0, s, y0, c, s, y1, c, 0, y1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    return mesh(g, mat, parent);
  }
  function cutLayer(r, y0, y1, mat, parent, a0 = Math.PI / 4, open = Math.PI / 2) {
    const g = new THREE.Group(); parent.add(g);
    const m = mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 32, 1, false, a0, Math.PI * 2 - open), mat, g, 0, (y0 + y1) / 2, 0);
    const f1 = cutFace(r, y0, y1, a0, mat, g), f2 = cutFace(r, y0, y1, a0 + Math.PI * 2 - open, mat, g);
    mat.side = THREE.DoubleSide; return g;
  }
  const filters = [];
  const gravelMat = new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { g.fillStyle = '#7d7a72'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `hsl(30,8%,${30 + Math.random() * 40}%)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 0, 7); g.fill(); } }), roughness: 0.9 });
  const sandMat = new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { g.fillStyle = '#d8bd86'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,90,50' : '255,245,220'},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }), roughness: 0.95 });
  const anthMat = new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { g.fillStyle = '#1d2024'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(200,210,230,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1.5); } }), roughness: 0.4, metalness: 0.2 });
  const shellMat = M.metal(0x5e7f93, 0.45);
  ['A', 'B', 'C', 'D'].forEach((L, i) => {
    const g = new THREE.Group(); g.position.set(-0.1 + i * 0.13, LAND, -0.38); gF.add(g);
    const r = 0.052, H = 0.17;
    // shell (cut open towards the viewer)
    const sh = mesh(new THREE.CylinderGeometry(r + 0.004, r + 0.004, H, 36, 1, true, Math.PI / 4, Math.PI * 1.5), shellMat, g, 0, H / 2 + 0.006, 0); sh.material.side = THREE.DoubleSide;
    mesh(new THREE.CylinderGeometry(r + 0.01, r + 0.01, 0.008, 36), M.matte(0x8f8d86), g, 0, 0.004, 0);
    const cap = mesh(new THREE.SphereGeometry(r + 0.004, 32, 10, Math.PI / 4, Math.PI * 1.5, 0, Math.PI / 2), shellMat, g, 0, H + 0.006, 0); cap.scale.y = 0.45;
    for (const yy of [0.04, 0.12]) mesh(new THREE.TorusGeometry(r + 0.005, 0.0018, 6, 36, Math.PI * 1.5), M.metal(0x45606f), g, 0, yy, 0).rotation.set(Math.PI / 2, 0, Math.PI / 4 + Math.PI / 2 - Math.PI / 2);
    cutLayer(r, 0.008, 0.03, gravelMat.clone(), g);
    cutLayer(r, 0.03, 0.068, sandMat.clone(), g);
    cutLayer(r, 0.068, 0.1, anthMat.clone(), g);
    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x6b5233, roughness: 0.9 });
    const dirt = new THREE.Group(); dirt.position.y = 0.1; g.add(dirt); cutLayer(r - 0.0005, 0, 1, dirtMat, dirt); dirt.scale.y = 0.002;
    const wMat = E.M.liquid(0x2d8f9a); const water = new THREE.Group(); g.add(water); cutLayer(r - 0.001, 0, 1, wMat, water); water.position.y = 0.102; water.scale.y = 0.048;
    const bub = E.grains(24, new THREE.SphereGeometry(0.003, 6, 4), new THREE.MeshStandardMaterial({ color: 0xe8fbff, roughness: 0.1 })); g.add(bub.mesh); bub.count = 0;
    sign(L, 0.022, 0.022, g, Math.sin(-Math.PI / 4 + 0.05) * 0 - 0.03, 0.135, r * 0.76 + 0.01, { size: 0.75, ry: -0.6 });
    filters.push({ g, dirt, water, wMat, dirtMat, bub, bd: Array.from({ length: 24 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()]) });
  });
  // filter header pipes (behind the tanks)
  pipe('sea', [[-0.2, LAND + 0.12, -0.4], [-0.2, LAND + 0.2, -0.47], [0.3, LAND + 0.2, -0.47]], 0.01, gF, 0.04);
  pipe('sea', [[-0.1, LAND + 0.015, -0.47], [0.36, LAND + 0.015, -0.47], [0.45, LAND + 0.015, -0.47], [0.45, LAND + 0.06, -0.47]], 0.01, gF, 0.04);
  for (let i = 0; i < 4; i++) { const x = -0.1 + i * 0.13; pipe('sea', [[x, LAND + 0.2, -0.47], [x, LAND + 0.2, -0.43], [x, LAND + 0.17, -0.41]], 0.006, gF, 0.02); }
  pipe('sea', [[-0.46, LAND + 0.06, -0.38], [-0.52, LAND + 0.06, -0.38]], 0.001, gS, 0.01).visible = false;
  pipe('sea', [[-0.27, LAND + 0.06, -0.38], [-0.2, LAND + 0.06, -0.38], [-0.2, LAND + 0.12, -0.4]], 0.011, gS, 0.03);
  pipe('sea', [[-0.47, LAND + 0.135, -0.36], [-0.47, LAND + 0.07, -0.36], [-0.45, LAND + 0.06, -0.37]], 0.012, gS, 0.02);

  /* ---------- 5 CARTRIDGE FILTERS ---------- */
  const gC = stage('cartridge', 'Cartridge filters', [0.5, 0.33, -0.44]);
  const ssMat = M.metal(0xc8ced3, 0.22);
  for (const [x, z] of [[0.49, -0.45], [0.56, -0.41]]) {
    mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.1, 24), ssMat, gC, x, LAND + 0.06, z);
    mesh(new THREE.SphereGeometry(0.024, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), ssMat, gC, x, LAND + 0.11, z);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 24), ssMat, gC, x, LAND + 0.1, z);
    for (const a of [0, 2.1, 4.2]) mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.012, 6), ssMat, gC, x + Math.cos(a) * 0.018, LAND + 0.006, z + Math.sin(a) * 0.018);
  }
  pipe('sea', [[0.45, LAND + 0.06, -0.47], [0.45, LAND + 0.09, -0.43], [0.525, LAND + 0.09, -0.43]], 0.009, gC, 0.03);
  sign('5 µm', 0.03, 0.014, gC, 0.56, LAND + 0.07, -0.385, { size: 0.6 });

  /* ---------- 6 HIGH-PRESSURE PUMPS ---------- */
  const gP = stage('pumps', 'High-pressure pumps', [0.56, 0.3, -0.18]);
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x2f62c8, roughness: 0.4, metalness: 0.3, map: tex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa5b8'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h); }, [1, 1]) });
  const pumpMat = M.metal(0x8b949c, 0.35), skidMat = M.matte(0x30363b, 0.7), guardMat = M.plastic(0xf2c230, 0.5);
  const couplings = [];
  for (const z of [-0.24, -0.12]) {
    mesh(new RoundedBoxGeometry(0.2, 0.012, 0.07, 2, 0.003), skidMat, gP, 0.55, LAND + 0.006, z);
    const mo = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.08, 24), motorMat, gP, 0.62, LAND + 0.04, z); mo.rotation.z = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.012, 20), motorMat, gP, 0.665, LAND + 0.04, z).rotation.z = Math.PI / 2;
    mesh(new RoundedBoxGeometry(0.03, 0.016, 0.02, 2, 0.003), motorMat, gP, 0.62, LAND + 0.07, z);
    const cp = new THREE.Group(); cp.position.set(0.565, LAND + 0.04, z); gP.add(cp);
    const cpl = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.024, 12), M.metal(0x444b52), cp); cpl.rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.006, 0.026, 0.006), guardMat, cp, 0, 0, 0);
    couplings.push(cp);
    const pu = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.07, 20), pumpMat, gP, 0.5, LAND + 0.04, z); pu.rotation.z = Math.PI / 2;
    for (const xx of [0.47, 0.5, 0.53]) mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.004, 20), pumpMat, gP, xx, LAND + 0.04, z).rotation.z = Math.PI / 2;
    // pressure gauge
    const gg = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 16), new THREE.MeshStandardMaterial({ map: tex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.strokeStyle = '#c33'; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 24, -0.3, 0.6); g.stroke(); g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 32); g.lineTo(52, 18); g.stroke(); }), roughness: 0.3 }), gP, 0.5, LAND + 0.075, z + 0.012);
    gg.rotation.x = Math.PI / 2;
  }
  pipe('sea', [[0.525, LAND + 0.09, -0.43], [0.525, LAND + 0.09, -0.3], [0.44, LAND + 0.04, -0.3], [0.44, LAND + 0.04, -0.12], [0.465, LAND + 0.04, -0.12]], 0.009, gP, 0.03);
  pipe('sea', [[0.44, LAND + 0.04, -0.24], [0.465, LAND + 0.04, -0.24]], 0.009, gP, 0.01);
  sign('HIGH PRESSURE', 0.08, 0.016, gP, 0.55, LAND + 0.016, -0.084, { bg: '#ffd23f', size: 0.55 });

  /* ---------- 7 RO TRAINS ---------- */
  const gR = stage('ro', 'RO membranes', [0.12, 0.42, 0.14]);
  const vesselN = 4 * 2 * 4, VL = 0.42; // 4 trains x 2 deep x 4 high
  const vesGeo = new THREE.CylinderGeometry(0.016, 0.016, VL, hq ? 20 : 12); vesGeo.rotateZ(Math.PI / 2);
  const vesMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.5 });
  const vessels = new THREE.InstancedMesh(vesGeo, vesMat, vesselN); vessels.castShadow = hq; vessels.receiveShadow = true; gR.add(vessels); stages.ro.mats.add(vesMat);
  const capGeo = new THREE.CylinderGeometry(0.0172, 0.0172, 0.014, hq ? 20 : 12); capGeo.rotateZ(Math.PI / 2);
  const capMat = M.plastic(0x2c4a73, 0.4); const caps = new THREE.InstancedMesh(capGeo, capMat, vesselN * 2); gR.add(caps); stages.ro.mats.add(capMat);
  const frameMat = M.metal(0x6c7a86, 0.4); const trainPos = [];
  const RX = 0.12;
  let vi = 0, ci = 0;
  for (let tr = 0; tr < 4; tr++) {
    const z0 = -0.07 + tr * 0.105; trainPos.push(z0);
    for (let d = 0; d < 2; d++) for (let h = 0; h < 4; h++) {
      const y = LAND + 0.03 + h * 0.036, z = z0 - 0.018 + d * 0.036;
      dmy.position.set(RX, y, z); dmy.rotation.set(0, 0, 0); dmy.scale.setScalar(1); dmy.updateMatrix(); vessels.setMatrixAt(vi++, dmy.matrix);
      for (const s of [-1, 1]) { dmy.position.set(RX + s * (VL / 2 + 0.004), y, z); dmy.updateMatrix(); caps.setMatrixAt(ci++, dmy.matrix); }
    }
    for (const x of [RX - VL / 2 + 0.02, RX, RX + VL / 2 - 0.02]) for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.006, 0.16, 0.006), frameMat, gR, x, LAND + 0.08, z0 + s * 0.04);
    mesh(new THREE.BoxGeometry(VL, 0.005, 0.086), frameMat, gR, RX, LAND + 0.004, z0);
    // headers (feed blue-green left, product blue right, brine dark)
    pipe('hp', [[RX - VL / 2 - 0.02, LAND + 0.01, z0 + 0.03], [RX - VL / 2 - 0.02, LAND + 0.15, z0 + 0.03]], 0.006, gR, 0.01);
    pipe('product', [[RX + VL / 2 + 0.02, LAND + 0.15, z0 - 0.03], [RX + VL / 2 + 0.02, LAND + 0.03, z0 - 0.03]], 0.006, gR, 0.01);
    sign('TRAIN ' + (tr + 1), 0.06, 0.016, gR, RX, LAND + 0.172, z0 + 0.045, { bg: '#eaf2f7', size: 0.6, rx: -0.5 });
  }
  vessels.instanceMatrix.needsUpdate = true; caps.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < vesselN; i++) vessels.setColorAt(i, col.set(0xffffff));
  // cutaway vessel end showing the spiral-wound membrane
  const spiral = tex(256, 256, (g, w, h) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7d8fa3'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a < Math.PI * 20; a += 0.05) { const r = 6 + a * 1.9; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.stroke(); g.fillStyle = '#5a6b7d'; g.beginPath(); g.arc(w / 2, h / 2, 10, 0, 7); g.fill(); });
  const spiralEnd = mesh(new THREE.CircleGeometry(0.0158, 24), new THREE.MeshStandardMaterial({ map: spiral, roughness: 0.6 }), gR, RX + VL / 2 + 0.0115, LAND + 0.03, 0.302 + 0.018);
  spiralEnd.rotation.y = Math.PI / 2;
  // CIP skid (small tank next to the trains)
  const cipTank = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 20), M.plastic(0xe9e9e4, 0.4), gR, -0.16, LAND + 0.04, -0.05);
  sign('CIP', 0.03, 0.014, gR, -0.16, LAND + 0.05, -0.018, { size: 0.65 });
  const trainLabels = [];

  /* ---------- 8 ENERGY RECOVERY ---------- */
  const gE = stage('erd', 'Energy recovery', [-0.16, 0.3, 0.2]);
  const pxMat = M.plastic(0x2f9bd8, 0.35);
  for (let i = 0; i < 6; i++) { const m = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.11, 16), pxMat, gE, -0.16, LAND + 0.025 + (i % 3) * 0.024, 0.18 + Math.floor(i / 3) * 0.03); m.rotation.z = Math.PI / 2; }
  mesh(new THREE.BoxGeometry(0.13, 0.008, 0.08), frameMat, gE, -0.16, LAND + 0.004, 0.195);
  for (const x of [-0.22, -0.1]) mesh(new THREE.BoxGeometry(0.006, 0.09, 0.07), M.metal(0x5d6a75), gE, x, LAND + 0.045, 0.195);
  sign('ERD', 0.04, 0.016, gE, -0.16, LAND + 0.1, 0.236, { bg: '#d9f1ff', size: 0.65 });

  /* ---------- 9 POST-TREATMENT (lime + CO2) ---------- */
  const gT = stage('post', 'Remineralisation', [0.83, 0.42, -0.3]);
  const siloMat = M.plastic(0xf0efe9, 0.45);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.13, 24), siloMat, gT, 0.78, LAND + 0.13, -0.36);
  mesh(new THREE.ConeGeometry(0.04, 0.05, 24), siloMat, gT, 0.78, LAND + 0.04, -0.36).rotation.x = Math.PI;
  mesh(new THREE.SphereGeometry(0.04, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), siloMat, gT, 0.78, LAND + 0.195, -0.36).scale.y = 0.35;
  for (const a of [0.6, 2.2, 3.8, 5.3]) mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 6), M.metal(0x7a858f), gT, 0.78 + Math.cos(a) * 0.035, LAND + 0.04, -0.36 + Math.sin(a) * 0.035);
  sign('LIME', 0.04, 0.016, gT, 0.78, LAND + 0.15, -0.318, { size: 0.65 });
  const co2 = mesh(new THREE.CapsuleGeometry(0.022, 0.09, 6, 16), siloMat, gT, 0.9, LAND + 0.035, -0.4); co2.rotation.z = Math.PI / 2;
  sign('CO₂', 0.034, 0.016, gT, 0.9, LAND + 0.035, -0.376, { size: 0.65, bg: '#dff3ff' });
  for (const x of [0.86, 0.94]) mesh(new THREE.BoxGeometry(0.008, 0.016, 0.03), M.matte(0x6b6f73), gT, x, LAND + 0.008, -0.4);
  // contact tank (open basin with treated water)
  mesh(new RoundedBoxGeometry(0.14, 0.04, 0.09, 2, 0.006), M.matte(0xb5b3ab), gT, 0.84, LAND + 0.02, -0.22);
  const ctW = mesh(new THREE.PlaneGeometry(0.125, 0.075), E.M.liquid(0x56b8ff, { clear: true }), gT, 0.84, LAND + 0.036, -0.22, false); ctW.rotation.x = -Math.PI / 2;
  pipe('chem', [[0.78, LAND + 0.02, -0.33], [0.78, LAND + 0.045, -0.26]], 0.004, gT, 0.01);
  pipe('chem', [[0.9, LAND + 0.035, -0.37], [0.9, LAND + 0.045, -0.26]], 0.004, gT, 0.01);

  /* ---------- 10 CITY RESERVOIR + SKYLINE ---------- */
  const gY = stage('city', 'City reservoir', [1.08, 0.36, 0.22]);
  const resR = 0.16, resH = 0.15, resX = 1.08, resZ = 0.22, a0 = Math.PI * 0.25;
  const resWall = mesh(new THREE.CylinderGeometry(resR + 0.006, resR + 0.006, resH, 48, 1, true, a0, Math.PI * 1.5), M.matte(0xc9c4b8, 0.8), gY, resX, LAND + resH / 2, resZ); resWall.material.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(resR + 0.012, resR + 0.012, 0.006, 48), M.matte(0xa8a49a), gY, resX, LAND + 0.003, resZ);
  const resTop = mesh(new THREE.TorusGeometry(resR + 0.006, 0.004, 6, 48, Math.PI * 1.5), M.matte(0xd9d4c8), gY, resX, LAND + resH, resZ); resTop.rotation.set(-Math.PI / 2, 0, a0 - Math.PI / 2);
  for (const a of [a0, a0 + Math.PI * 1.5]) { const w = mesh(new THREE.BoxGeometry(0.012, resH, 0.012), M.matte(0xbdb8ac), gY, resX + Math.sin(a) * (resR + 0.003), LAND + resH / 2, resZ + Math.cos(a) * (resR + 0.003)); }
  const resWaterMat = E.M.liquid(0x3f9fe0, { clear: true });
  const resWater = new THREE.Group(); resWater.position.set(resX, LAND + 0.006, resZ); gY.add(resWater);
  let resLevelKey = -1;
  function setRes(f) {
    const h = Math.max(0.002, (resH - 0.012) * f); const k = Math.round(h * 2000); if (k === resLevelKey) return; resLevelKey = k;
    resWater.children.forEach(c => c.traverse(o => o.geometry && o.geometry.dispose())); resWater.clear();
    cutLayer(resR - 0.002, 0, h, resWaterMat, resWater, a0, Math.PI / 2);
  }
  setRes(0.6);
  // skyline
  const winTex = tex(64, 64, (g, w, h) => { g.fillStyle = '#9fb4c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a5266'; for (let y = 4; y < h; y += 16) for (let x = 4; x < w; x += 16) g.fillRect(x, y, 9, 10); });
  const winEm = tex(64, 64, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 16) for (let x = 4; x < w; x += 16) { g.fillStyle = Math.random() < 0.6 ? '#ffd890' : '#000'; g.fillRect(x, y, 9, 10); } });
  winTex.wrapS = winTex.wrapT = winEm.wrapS = winEm.wrapT = THREE.RepeatWrapping;
  const bldMat = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winEm, emissive: new THREE.Color(0xffc870), emissiveIntensity: 0, roughness: 0.4, metalness: 0.2 });
  const roofMat = M.matte(0x5d6b75);
  const city = new THREE.Group(); gY.add(city);
  const blds = [[0.98, -0.62, 0.07, 0.3, 0.07], [1.08, -0.6, 0.06, 0.22, 0.06], [1.17, -0.64, 0.08, 0.36, 0.07], [1.27, -0.6, 0.06, 0.18, 0.06], [1.02, -0.5, 0.05, 0.14, 0.05], [1.13, -0.48, 0.06, 0.2, 0.05], [1.24, -0.47, 0.06, 0.12, 0.06], [0.93, -0.45, 0.05, 0.1, 0.05], [1.3, -0.38, 0.05, 0.09, 0.05], [1.19, -0.36, 0.05, 0.11, 0.05]];
  for (const [x, z, w, h, d] of blds) {
    const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const face = Math.floor(i / 4); const fw = face < 2 ? d : w; uv.setXY(i, uv.getX(i) * fw * 40, uv.getY(i) * h * 40); }
    const b = mesh(g, [bldMat, bldMat, roofMat, roofMat, bldMat, bldMat], city, x, LAND + h / 2, z);
  }
  // houses (instanced) on the city side
  const houseN = 18, houses = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.016, 0.018), M.matte(0xe8dcc6), houseN), roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.017, 0.012, 4), M.matte(0xa04a32), houseN);
  houses.castShadow = roofs.castShadow = hq; houses.receiveShadow = true; gY.add(houses); gY.add(roofs);
  for (let i = 0; i < houseN; i++) { const x = 0.9 + (i % 6) * 0.07 + Math.random() * 0.01, z = -0.25 + Math.floor(i / 6) * 0.05; if (x > 1.33) continue; dmy.position.set(x, LAND + 0.008, z - 0.03); dmy.rotation.set(0, 0, 0); dmy.updateMatrix(); houses.setMatrixAt(i, dmy.matrix); dmy.position.y = LAND + 0.022; dmy.rotation.y = Math.PI / 4; dmy.updateMatrix(); roofs.setMatrixAt(i, dmy.matrix); }
  pipe('product', [[0.84, LAND + 0.03, -0.17], [0.84, LAND + 0.03, -0.02], [0.95, LAND + 0.03, 0.08], [0.98, LAND + 0.12, 0.1]], 0.01, gY, 0.04);
  pipe('product', [[1.2, LAND + 0.02, 0.1], [1.27, LAND + 0.02, 0.0], [1.27, LAND + 0.02, -0.33]], 0.009, gY, 0.05);
  sign('CITY RESERVOIR', 0.12, 0.02, gY, resX + 0.02, LAND + resH + 0.03, resZ - resR - 0.01, { bg: '#e6f2ff', size: 0.55 });

  // product from RO trains to post-treatment
  pipe('product', [[RX + VL / 2 + 0.02, LAND + 0.03, -0.1], [0.72, LAND + 0.03, -0.1], [0.72, LAND + 0.03, -0.22], [0.77, LAND + 0.03, -0.22]], 0.01, gT, 0.04);
  for (let tr = 0; tr < 4; tr++) pipe('product', [[RX + VL / 2 + 0.02, LAND + 0.03, -0.07 + tr * 0.105 - 0.03], [RX + VL / 2 + 0.02, LAND + 0.03, -0.1]], 0.006, gR, 0.01).visible = tr > 0;
  // HP feed into trains
  pipe('hp', [[0.435, LAND + 0.04, -0.18], [0.36, LAND + 0.01, -0.18], [RX - VL / 2 - 0.02, LAND + 0.01, -0.18], [RX - VL / 2 - 0.02, LAND + 0.01, 0.35]], 0.01, gP, 0.04);
  // brine: trains -> ERD -> outfall
  pipe('brine', [[RX - VL / 2 - 0.05, LAND + 0.14, -0.04], [RX - VL / 2 - 0.05, LAND + 0.14, 0.3], [-0.16, LAND + 0.09, 0.3], [-0.16, LAND + 0.08, 0.23]], 0.008, gE, 0.04);
  for (let tr = 0; tr < 4; tr++) pipe('brine', [[RX - VL / 2 - 0.02, LAND + 0.14, -0.07 + tr * 0.105 + 0.03], [RX - VL / 2 - 0.05, LAND + 0.14, -0.07 + tr * 0.105 + 0.03]], 0.005, gR, 0.01);

  /* ---------- 11 BRINE OUTFALL + DIFFUSERS ---------- */
  const gO = stage('outfall', 'Brine outfall', [-0.9, 0.17, 0.38]);
  pipe('brine', [[-0.23, LAND + 0.02, 0.2], [-0.4, LAND + 0.02, 0.36], [-0.5, LAND + 0.02, 0.36], [-0.53, 0.04, 0.36], [-0.62, 0.02, 0.36], [-0.98, 0.02, 0.36]], 0.012, gO, 0.06);
  const diffX = [-0.7, -0.78, -0.86, -0.94]; const riserMat = M.matte(0x5e5a70, 0.6);
  for (const x of diffX) { mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.03, 10), riserMat, gO, x, 0.035, 0.36); mesh(new THREE.SphereGeometry(0.008, 12, 8), riserMat, gO, x, 0.05, 0.36); }
  const plN = hq ? 160 : 90; const plume = E.grains(plN, new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 0.75 })); plume.mesh.castShadow = false; R.add(plume.mesh);
  const plD = Array.from({ length: plN }, (_, i) => ({ age: Math.random() * 3, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, d: i % 4 }));
  // salinity "haze" over the seabed near diffusers (opacity = brine strength)
  const haze = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshBasicMaterial({ color: 0x5a4f9a, transparent: true, opacity: 0.0, depthWrite: false })); haze.rotation.x = -Math.PI / 2; haze.scale.set(1.3, 0.6, 1); haze.position.set(-0.82, 0.024, 0.38); haze.renderOrder = 4; R.add(haze);

  /* ---------- trees ---------- */
  const treeN = 26; const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.004, 0.03, 6), M.matte(0x6b4a2e), treeN), crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.022, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }), treeN);
  trunks.castShadow = crowns.castShadow = hq; R.add(trunks); R.add(crowns);
  for (let i = 0; i < treeN; i++) {
    let x, z; const side = i % 3;
    if (side === 0) { x = THREE.MathUtils.lerp(-0.5, 0.9, Math.random()); z = THREE.MathUtils.lerp(0.66, 0.73, Math.random()); }
    else if (side === 1) { x = THREE.MathUtils.lerp(-0.5, 0.75, Math.random()); z = THREE.MathUtils.lerp(-0.72, -0.66, Math.random()); }
    else { x = THREE.MathUtils.lerp(-0.5, -0.27, Math.random()); z = THREE.MathUtils.lerp(-0.1, 0.5, Math.random()); }
    const s = 0.8 + Math.random() * 0.6;
    dmy.position.set(x, LAND + 0.015 * s, z); dmy.rotation.set(0, 0, 0); dmy.scale.setScalar(s); dmy.updateMatrix(); trunks.setMatrixAt(i, dmy.matrix);
    dmy.position.y = LAND + 0.04 * s; dmy.rotation.set(Math.random(), Math.random(), 0); dmy.scale.set(s, s * 1.2, s); dmy.updateMatrix(); crowns.setMatrixAt(i, dmy.matrix);
    crowns.setColorAt(i, col.setHSL(0.24 + Math.random() * 0.08, 0.35, 0.3 + Math.random() * 0.1));
  }

  /* ---------- rain (storm) ---------- */
  const rainN = hq ? 400 : 200; const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(rainN * 6);
  const rainD = Array.from({ length: rainN }, () => [THREE.MathUtils.lerp(X0, X1, Math.random()), Math.random() * 1.2, THREE.MathUtils.lerp(Z0, Z1, Math.random())]);
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfd8e8, transparent: true, opacity: 0.0 })); rain.frustumCulled = false; R.add(rain);

  /* ---------- lights ---------- */
  const L = E.lights({ sky: 0xdcefff, ground: 0x3a3026, hemi: 0.75, sun: [1.4, 3.0, 2.2], sunI: 2.6, sunColor: 0xfff0dc, shadow: 1.7, target: [0, 0, 0], fillI: 0.55 });
  L.sun.shadow.camera.far = 8; L.sun.shadow.camera.updateProjectionMatrix();
  const spot = new THREE.PointLight(0xffe2b0, 0.0, 6); spot.position.set(0, 1.6, 0.8); R.add(spot);

  /* ---------- picking + highlight ---------- */
  const pickables = Object.values(stages).map(s => s.group);
  function pick(ev) {
    const h = ev.hit(pickables); if (!h) return null;
    let o = h.object; while (o && !o.userData.stage) o = o.parent; return o ? o.userData.stage : null;
  }
  let hoverId = null, selId = null;
  const hl = new THREE.Color();
  function applyHL(dt, t) {
    for (const s of Object.values(stages)) {
      const want = s.id === selId ? 0.5 + 0.25 * Math.sin(t * 4) : s.id === hoverId ? 0.45 : 0;
      s.hl += (want - s.hl) * Math.min(1, dt * 10);
      if (s.hl < 0.002 && !s._on) continue; s._on = s.hl >= 0.002;
      hl.setRGB(0.95, 0.55, 0.16).multiplyScalar(s.hl * 0.55);
      for (const m of s.mats) { if (m === FLOW.sea.mat) continue; m.emissive.copy(hl); }
    }
  }

  /* ---------- per-frame update from simulation state ---------- */
  const seaCol = new THREE.Color(), cA = new THREE.Color(0x1f8ea0), cStorm = new THREE.Color(0x5b7a6e), cBloom = new THREE.Color(0x7a6a3a);
  const fCol = new THREE.Color();
  let wave = 0.004, storm = 0, bloomV = 0, flowT = 0, cleanT = 0, seagrassHarm = 0;
  function update(dt, t, S) {
    const o = S.o || {}; const Ev = o.E || {};
    // time of day (sim hours)
    const hr = ((S.t % 24) + 24) % 24; const day = THREE.MathUtils.smoothstep(Math.sin((hr - 6) / 24 * Math.PI * 2), -0.35, 0.35);
    storm += ((Ev.storm ? 1 : 0) - storm) * Math.min(1, dt * 0.8);
    bloomV += ((S.algae || 0) - bloomV) * Math.min(1, dt);
    L.sun.intensity = (0.75 + 1.95 * day) * (1 - 0.35 * storm) * (Ev.heat ? 1.12 : 1);
    L.sun.color.setHSL(Ev.heat ? 0.08 : 0.09, day < 0.5 ? 0.2 : 0.5, 0.92);
    L.hemi.intensity = 0.45 + 0.35 * day;
    L.hemi.color.setHSL(0.58, 0.5, 0.6 + 0.3 * day);
    E.renderer.toneMappingExposure = 0.92 + 0.12 * day;
    bldMat.emissiveIntensity = (1 - day) * 1.6;
    // sea surface
    wave = 0.003 + 0.007 * storm;
    const p = seaGeo.attributes.position, a = p.array;
    for (let i = 0; i < p.count; i++) { const x = seaBase[i * 3], z = seaBase[i * 3 + 2]; a[i * 3 + 1] = wave * (Math.sin(x * 26 + t * 1.6) * 0.6 + Math.sin(z * 19 - t * 1.1 + x * 7) * 0.4) + wave * 0.5 * Math.sin((x + z) * 55 + t * 3) * storm; }
    p.needsUpdate = true; if (hq) seaGeo.computeVertexNormals();
    seaCol.copy(cA).lerp(cStorm, storm * 0.8).lerp(cBloom, bloomV * 0.6); seaMat.color.copy(seaCol);
    foamMat.opacity = 0.35 + 0.25 * Math.sin(t * 1.4) + 0.3 * storm; foam.position.x = SHORE - 0.07 + 0.012 * Math.sin(t * 1.4);
    // rain
    rain.material.opacity = 0.55 * storm; rain.visible = storm > 0.02;
    if (rain.visible) { for (let i = 0; i < rainN; i++) { const d = rainD[i]; d[1] -= dt * 1.6; if (d[1] < 0.02) d[1] = 1.2; rainPos.set([d[0], d[1], d[2], d[0] - 0.01, d[1] + 0.05, d[2]], i * 6); } rainGeo.attributes.position.needsUpdate = true; }
    // seagrass sway + harm from brine
    if (o.brine > 70000) seagrassHarm = Math.min(1, seagrassHarm + dt * 0.02 * (o.brine - 70000) / 10000); else seagrassHarm = Math.max(0, seagrassHarm - dt * 0.002);
    for (let i = 0; i < blades; i++) { const [x, z, ph, s] = sgData[i]; const near = Math.max(0, 1 - Math.hypot(x + 0.82, (z - 0.38) * 1.6) / 0.3); dmy.position.set(x, seabedH(x) + 0.001, z); dmy.rotation.set(0.25 * Math.sin(t * 1.3 + ph) * (1 + storm), ph, 0.15 * Math.sin(t * 0.9 + ph)); dmy.scale.set(1, s * (1 - 0.6 * near * seagrassHarm), 1); dmy.updateMatrix(); seagrass.setMatrixAt(i, dmy.matrix); }
    seagrass.instanceMatrix.needsUpdate = true;
    grassMat.color.setRGB(1, 1, 1).lerp(new THREE.Color(0xb59a5a), seagrassHarm * 0.5);
    // fish swim (they avoid the intake area)
    for (const f of fish) { f.p += dt * f.s * 0.7; const x = f.cx + Math.cos(f.p) * f.r, z = f.cz + Math.sin(f.p) * f.r * 1.6; f.m.position.set(x, f.y + 0.004 * Math.sin(t * 3 + f.p), z); f.m.rotation.y = -f.p - (f.s > 0 ? Math.PI / 2 : -Math.PI / 2); f.m.children[0].rotation.y = 0.5 * Math.sin(t * 12 + f.p); }
    // flows
    const qf = o.qf || 0, qp = o.qp || 0, qb = o.qb || 0;
    FLOW.sea.speed = qf / 600 * 0.12; FLOW.hp.speed = qf / 600 * 0.2 * (S.P / 60); FLOW.product.speed = qp / 260 * 0.12; FLOW.brine.speed = qb / 330 * 0.12; FLOW.chem.speed = S.dose > 0 && qf > 0 ? 0.05 : 0;
    for (const k in FLOW) { const f = FLOW[k]; f.map.offset.x -= f.speed * dt / SP; f.em.offset.x = f.map.offset.x; f.mat.emissiveIntensity = 0.25 + 0.75 * Math.min(1, f.speed / 0.1); }
    // intake suction particles
    for (let i = 0; i < inN; i++) { const d = inData[i]; d[1] -= dt * (0.15 + qf / 1500); if (d[1] < 0) { d[1] = 1; d[0] = Math.random() * Math.PI * 2; } const r = 0.05 + d[1] * 0.12; inDots.set(i, -1.05 + Math.cos(d[0]) * r, 0.062 + 0.004 * Math.sin(d[0] * 3), -0.36 + Math.sin(d[0]) * r, qf > 1 ? 1 : 0); }
    inDots.commit();
    // drum screens
    const blocked = S.screen || 0, cleaning = S.screenClean > 0;
    drums.forEach((dr, k) => {
      dr.d.rotation.z -= dt * (0.3 + qf / 900 + (cleaning ? 2.5 : 0));
      const n = Math.round(blocked * 30); dr.weed.count = 30;
      for (let i = 0; i < 30; i++) { const [an, z, s] = dr.wd[i]; const vis = i < n; dr.weed.set(i, Math.cos(an) * 0.06, Math.sin(an) * 0.06, z, vis ? s : 0.0001, an, an * 2, 0); }
      dr.weed.commit();
    });
    if (cleaning) cleanT += dt; spray.mesh.visible = cleaning;
    if (cleaning) { for (let i = 0; i < sprayN; i++) { const d = sprayD[i]; d[2] += dt * 2.2; if (d[2] > 1) { d[2] = 0; d[1] = (Math.random() - 0.5) * 0.15; } spray.set(i, -0.355 + (d[0] - 0.5) * 0.02 * d[2], LAND + 0.135 - d[2] * 0.07, -0.38 + d[1], 1 - d[2] * 0.5); } spray.commit(); }
    chWaterMat.color.set(0x2a9fae).lerp(new THREE.Color(0x8a7a55), Math.min(1, (S.turb || 1) / 25));
    // dosing tank level slowly falls
    dosLevel.position.y = LAND + 0.03 + 0.055 * (0.5 + 0.5 * Math.cos(S.t * 0.05));
    // filters
    S.filters && S.filters.forEach((F, i) => {
      const f = filters[i];
      const bw = F.bw > 0, dh = 0.0015 + F.clog * 0.02;
      f.dirt.scale.y = bw ? dh * 0.3 : dh; f.water.position.y = 0.1 + f.dirt.scale.y; f.water.scale.y = 0.05 - f.dirt.scale.y + (bw ? 0.012 + 0.003 * Math.sin(t * 9) : 0);
      fCol.set(0x2d8f9a).lerp(new THREE.Color(0x6b5a3a), Math.min(1, (bw ? 0.9 : 0) + (S.turb || 1) / 40));
      f.wMat.color.copy(fCol); f.dirtMat.color.set(F.clog > 0.75 ? 0x4a3420 : 0x6b5233);
      f.bub.count = bw ? 24 : 0;
      if (bw) { for (let j = 0; j < 24; j++) { const d = f.bd[j]; d[2] = (d[2] + dt * 0.8) % 1; f.bub.set(j, d[0] * 0.03, 0.02 + d[2] * 0.13, d[1] * 0.03 - 0.01, 1); } f.bub.commit(); }
    });
    // pumps spin
    couplings.forEach(c => c.rotation.x += dt * (qf > 1 ? 8 + S.P * 0.2 : 0));
    // RO trains: fouling tint, CIP state
    if (S.trains) {
      let k = 0;
      S.trains.forEach((T, tr) => {
        const c = T.cip > 0 ? fCol.set(0xffd27a) : fCol.set(0xffffff).lerp(new THREE.Color(0xa88a5a), Math.min(1, T.f * 1.1));
        for (let j = 0; j < 8; j++) vessels.setColorAt(k++, c);
      });
      vessels.instanceColor.needsUpdate = true;
    }
    // reservoir
    setRes(Math.max(0.01, o.resPct ?? 0.6));
    resWaterMat.color.set(0x3f9fe0);
    // brine plume (denser than seawater: jets up, then sinks and spreads along the seabed)
    const qbN = Math.min(1, qb / 330), strong = Math.min(1, Math.max(0, ((o.brine || 60000) - 50000) / 30000));
    plume.mesh.material.color.setRGB(0.45 + 0.4 * (o.brine > 70000 ? 1 : 0), 0.42 - 0.12 * strong, 0.75 - 0.2 * strong);
    for (let i = 0; i < plN; i++) {
      const d = plD[i]; d.age += dt;
      if (d.age > 2.6) { if (Math.random() > qbN) { plume.set(i, 0, -1, 0, 0.0001); continue; } d.age = 0; d.x = diffX[d.d]; d.y = 0.052; d.z = 0.36; const an = Math.random() * Math.PI * 2; d.vx = Math.cos(an) * 0.02; d.vz = Math.sin(an) * 0.02; d.vy = 0.045 + Math.random() * 0.02; }
      d.vy -= dt * 0.05; d.x += d.vx * dt; d.y = Math.max(0.022, d.y + d.vy * dt); d.z += d.vz * dt;
      if (d.y <= 0.022) { d.vx *= 1.01; d.vz *= 1.01; }
      plume.set(i, d.x, d.y, d.z, (0.6 + d.age * 0.5) * (1 - d.age / 2.8));
    }
    plume.commit();
    haze.material.opacity = 0.05 + 0.35 * qbN * strong;
    haze.material.color.set(o.brine > 70000 ? 0x8a3a6a : 0x5a4f9a);
    applyHL(dt, t);
  }

  // label anchors for train status
  const trainAnchor = i => V(RX, LAND + 0.2, trainPos[i]);

  return {
    stages, pick, update, trainAnchor,
    hover(id) { hoverId = id; }, select(id) { selId = id; },
    get selected() { return selId; }
  };
}
