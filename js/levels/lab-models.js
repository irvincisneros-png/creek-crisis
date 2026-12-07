// Field Lab models: school lab room, bench and every piece of equipment, modelled procedurally.
// All dimensions in metres; the bench top is y = 0, front edge z ≈ +0.38, back wall z = -0.42.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function makeModels(E, K) {
  const M = E.M, HQ = K.HQ, V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const Md = {};
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const rbox = (w, h, d, r, mat, segs = 3) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segs, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat);
  const cyl = (r1, r2, h, mat, seg = 24, open = false) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), mat);
  const lathe = (pts, mat, seg = 48) => { const g = new THREE.LatheGeometry(pts.map(p => V2(p[0], p[1])), seg); g.computeVertexNormals(); return new THREE.Mesh(g, mat); };
  const tube = (pts, r, mat, seg = 48, rs = 10) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rs, false), mat);

  /* ---------- shared materials ---------- */
  const mat = Md.mat = {
    chrome: M.metal(0xd9dee3, 0.16), steel: M.metal(0xb7bec6, 0.32), iron: new THREE.MeshStandardMaterial({ color: 0x34383c, metalness: 0.7, roughness: 0.55 }),
    castBlue: new THREE.MeshPhysicalMaterial({ color: 0x23466e, roughness: 0.42, metalness: 0.2, clearcoat: 0.5 }),
    brass: M.metal(0xc9a24a, 0.3), blackPl: M.plastic(0x1d1f22, 0.4), white: M.plastic(0xf2f2ee, 0.35),
    porcelain: new THREE.MeshPhysicalMaterial({ color: 0xf7f4ec, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }),
    rubber: new THREE.MeshPhysicalMaterial({ color: 0xc0582c, roughness: 0.38, clearcoat: 0.4 }),
    cork: new THREE.MeshStandardMaterial({ color: 0xb08356, roughness: 0.9 }),
    wood: M.wood({ base: '#c79a66', dark: '#8e6338', rough: 0.5 })
  };

  /* ================= ROOM ================= */
  Md.room = () => {
    const g = new THREE.Group();
    // --- bench top: black epoxy slab with a sink cut-out, bevelled edges
    const sh = new THREE.Shape(); const rr = (s, x0, y0, x1, y1, r) => { s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); };
    rr(sh, -1.4, -0.38, 1.4, 0.42, 0.01);
    const hole = new THREE.Path(); hole.moveTo(0.67, 0.13); hole.lineTo(0.67, 0.35); hole.lineTo(0.95, 0.35); hole.lineTo(0.95, 0.13); hole.lineTo(0.67, 0.13); sh.holes.push(hole);
    const tg = new THREE.ExtrudeGeometry(sh, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 6 });
    const epoxy = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: K.epoxyTex(), roughness: 0.34, roughnessMap: K.epoxyRough(), clearcoat: 0.35, clearcoatRoughness: 0.25 });
    const top = new THREE.Mesh(tg, epoxy); top.rotation.x = -Math.PI / 2; top.position.y = -0.032; top.receiveShadow = true; g.add(top);
    // --- cabinets under the bench
    const cab = new THREE.MeshStandardMaterial({ color: 0x5c7f86, roughness: 0.6 });
    const body = mesh(new THREE.BoxGeometry(2.8, 0.82, 0.74), cab, 0, -0.45, -0.02); g.add(body);
    const door = M.wood({ base: '#d2ab7a', dark: '#a3784a', rough: 0.55 });
    for (let i = -3; i <= 3; i++) { const d = rbox(0.385, 0.7, 0.02, 0.006, door); d.position.set(i * 0.4, -0.43, 0.36); g.add(d); const h = rbox(0.12, 0.012, 0.016, 0.005, mat.chrome); h.position.set(i * 0.4, -0.14, 0.378); g.add(h); }
    const kick = mesh(new THREE.BoxGeometry(2.8, 0.1, 0.7), new THREE.MeshStandardMaterial({ color: 0x1f2224, roughness: 0.8 }), 0, -0.86, -0.05); g.add(kick);
    // --- back wall with a window opening
    const ws = new THREE.Shape(); ws.moveTo(-1.6, -0.05); ws.lineTo(1.6, -0.05); ws.lineTo(1.6, 2.0); ws.lineTo(-1.6, 2.0); ws.lineTo(-1.6, -0.05);
    const wh = new THREE.Path(); wh.moveTo(-1.02, 0.5); wh.lineTo(-1.02, 1.32); wh.lineTo(-0.3, 1.32); wh.lineTo(-0.3, 0.5); wh.lineTo(-1.02, 0.5); ws.holes.push(wh);
    const wgeo = new THREE.ShapeGeometry(ws); const uv = wgeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.0, uv.getY(i) / 1.0);
    const paint = new THREE.MeshStandardMaterial({ map: K.paintTex('#d7dccd'), roughness: 0.9 });
    const wall = new THREE.Mesh(wgeo, paint); wall.position.z = -0.42; wall.receiveShadow = true; g.add(wall);
    // splashback tiles
    const tt = K.tileTex(); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(3.2 / 0.6, 0.45 / 0.3);
    const tileM = new THREE.MeshPhysicalMaterial({ map: tt, bumpMap: tt, bumpScale: 1.2, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.12 });
    const tiles = mesh(new THREE.PlaneGeometry(3.2, 0.45), tileM, 0, 0.225, -0.418); tiles.receiveShadow = true; g.add(tiles);
    const capT = rbox(3.2, 0.018, 0.012, 0.004, M.plastic(0xe9e6de, 0.3)); capT.position.set(0, 0.455, -0.412); g.add(capT);
    // window: reveal, frame, sill, view
    const fr = M.plastic(0xf4f4f0, 0.35);
    const view = mesh(new THREE.PlaneGeometry(1.2, 0.95), new THREE.MeshBasicMaterial({ map: K.windowView(), color: new THREE.Color(1.15, 1.15, 1.15) }), -0.66, 0.92, -0.62); g.add(view);
    [[-0.66, 0.5, 0.72, 0.01], [-0.66, 1.32, 0.72, 0.01]].forEach(([x, y, w]) => { const b = mesh(new THREE.BoxGeometry(w, 0.01, 0.12), paint, x, y, -0.48); g.add(b); });
    [[-1.02], [-0.3]].forEach(([x]) => { const b = mesh(new THREE.BoxGeometry(0.01, 0.82, 0.12), paint, x, 0.91, -0.48); g.add(b); });
    const frame = (x, y, w, h) => { const b = rbox(w, h, 0.035, 0.006, fr); b.position.set(x, y, -0.5); g.add(b); };
    frame(-0.66, 0.515, 0.72, 0.03); frame(-0.66, 1.305, 0.72, 0.03); frame(-1.005, 0.91, 0.03, 0.82); frame(-0.315, 0.91, 0.03, 0.82); frame(-0.66, 0.91, 0.025, 0.8); frame(-0.66, 0.98, 0.7, 0.022);
    const pane = mesh(new THREE.PlaneGeometry(0.7, 0.8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, clearcoat: 1 }), -0.66, 0.91, -0.505); g.add(pane);
    const sill = rbox(0.8, 0.022, 0.13, 0.006, M.wood({ base: '#e2c9a2', dark: '#b89366' })); sill.position.set(-0.66, 0.49, -0.43); sill.receiveShadow = true; sill.castShadow = HQ; g.add(sill);
    // a small potted plant on the sill (living colour)
    const pot = lathe([[0, 0], [0.03, 0], [0.04, 0.06], [0.043, 0.065], [0, 0.065]], M.plastic(0xc6693e, 0.6), 24); pot.position.set(-0.86, 0.501, -0.43); g.add(pot);
    const leafM = new THREE.MeshStandardMaterial({ color: 0x4f8a45, roughness: 0.6, side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) { const l = mesh(new THREE.SphereGeometry(0.018, 8, 6), leafM); l.scale.set(0.5, 1.6, 0.25); const a = i / 14 * 6.28; l.position.set(-0.86 + Math.cos(a) * 0.022, 0.585 + Math.sin(i * 2.3) * 0.02, -0.43 + Math.sin(a) * 0.022); l.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6); g.add(l); }
    // --- sink: stainless bowl under the cut-out + gooseneck tap
    const ss = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, metalness: 0.85, roughness: 0.3, side: THREE.BackSide });
    const bowl = mesh(new THREE.BoxGeometry(0.28, 0.2, 0.22), ss, 0.81, -0.1, -0.24); g.add(bowl);
    const drain = mesh(new THREE.CircleGeometry(0.02, 20), mat.steel, 0.81, -0.199, -0.24); drain.rotation.x = -Math.PI / 2; g.add(drain);
    const neck = tube([V3(0.81, 0, -0.39), V3(0.81, 0.2, -0.39), V3(0.81, 0.29, -0.35), V3(0.81, 0.29, -0.29), V3(0.81, 0.22, -0.25)], 0.009, mat.chrome, 40, 12); g.add(neck);
    const sb = cyl(0.02, 0.024, 0.03, mat.chrome, 24); sb.position.set(0.81, 0.015, -0.39); g.add(sb);
    [-1, 1].forEach(s => { const lv = rbox(0.012, 0.012, 0.07, 0.005, mat.chrome); lv.position.set(0.81 + s * 0.05, 0.05, -0.37); lv.rotation.x = 0.3; g.add(lv); const pb = cyl(0.012, 0.014, 0.04, mat.chrome); pb.position.set(0.81 + s * 0.05, 0.02, -0.39); g.add(pb); });
    // --- gas tap (yellow lever) at the back of the bench
    const gas = new THREE.Group(); gas.position.set(0.5, 0, -0.38);
    gas.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.008, 24), mat.chrome, 0, 0.004, 0));
    gas.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 16), mat.chrome, 0, 0.04, 0));
    const turret = mesh(new THREE.SphereGeometry(0.014, 20, 14), mat.chrome, 0, 0.078, 0); gas.add(turret);
    const noz = mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.045, 12), mat.brass, 0, 0.074, 0.03); noz.rotation.x = Math.PI / 2; gas.add(noz);
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.CylinderGeometry(0.0062, 0.0042, 0.006, 12), mat.brass, 0, 0.074, 0.035 + i * 0.007); b.rotation.x = Math.PI / 2; gas.add(b); }
    const lever = rbox(0.012, 0.01, 0.06, 0.004, M.plastic(0xf2c230, 0.35)); lever.position.set(0, 0.096, 0.012); gas.add(lever); Md.gasLever = lever;
    const plate = mesh(new THREE.PlaneGeometry(0.05, 0.022), new THREE.MeshBasicMaterial({ map: K.cardTex(128, 56, (c, w, h) => { c.fillStyle = '#f2c230'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1d1d'; c.font = '900 34px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('GAS', w / 2, 40); }) }), 0, 0.12, -0.035); gas.add(plate);
    g.add(gas); Md.gasTap = gas; Md.gasNozzle = V3(0.5, 0.074, -0.38 + 0.055);
    // --- power point on the splashback (Australian double GPO)
    const gpo = rbox(0.13, 0.075, 0.012, 0.006, M.plastic(0xf6f6f2, 0.3)); gpo.position.set(0.22, 0.3, -0.412); g.add(gpo);
    [-1, 1].forEach(s => { const sw = rbox(0.016, 0.026, 0.006, 0.002, M.plastic(0xffffff, 0.3)); sw.position.set(0.22 + s * 0.045, 0.3, -0.404); g.add(sw); for (const [dx, dy, rz] of [[-0.009, 0.006, 0.5], [0.009, 0.006, -0.5], [0, -0.012, 0]]) { const p = mesh(new THREE.BoxGeometry(0.0025, 0.009, 0.002), mat.blackPl, 0.22 + s * 0.018 + dx * 0.9 - s * 0.0, 0.3 + dy, -0.405); p.rotation.z = rz; g.add(p); } });
    // --- wall shelf with reagent bottles
    const shelf = rbox(0.82, 0.022, 0.15, 0.005, mat.wood); shelf.position.set(0.5, 0.68, -0.345); shelf.castShadow = HQ; shelf.receiveShadow = true; g.add(shelf);
    [0.15, 0.85].forEach(x => { const br = mesh(new THREE.BoxGeometry(0.012, 0.09, 0.1), mat.iron, x, 0.625, -0.37); g.add(br); });
    const bottles = [['Sodium chloride', 'NaCl', 0x8a4a1a, 0.18], ['Copper sulfate', 'CuSO₄', 0x1d6fd6, 0.34], ['Ethanol 95%', 'C₂H₅OH', 0x8a4a1a, 0.5], ['Distilled water', 'H₂O', 0xd8eef8, 0.66], ['Iron filings', 'Fe', 0x8a4a1a, 0.79]];
    bottles.forEach(([n, f, col, x], i) => { const b = Md.reagent(n, f, col, i === 1 || i === 3); b.position.set(x, 0.691, -0.34 + (i % 2) * 0.02); g.add(b); });
    // goggles and clipboard on the bench (front left)
    const gg = Md.goggles(); gg.position.set(-0.86, 0, 0.2); gg.rotation.y = 0.5; g.add(gg);
    const cb = Md.clipboard(); cb.position.set(-0.86, 0.004, -0.02); cb.rotation.y = 0.18; g.add(cb);
    const wb = Md.washBottle(); wb.position.set(0.62, 0, -0.05); g.add(wb);
    K.shadow(g, true, true); top.castShadow = false; wall.castShadow = false; tiles.castShadow = false; view.castShadow = false; body.castShadow = false;
    return g;
  };

  Md.reagent = (name, formula, col, clear) => {
    const g = new THREE.Group();
    const prof = [[0, 0], [0.024, 0], [0.027, 0.004], [0.027, 0.075], [0.022, 0.088], [0.011, 0.096], [0.011, 0.108], [0.0125, 0.11]];
    const gm = clear ? K.glass({ tint: 0xf4fbff }) : new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, transmission: 0, clearcoat: 1, transparent: true, opacity: 0.93 });
    const v = E.vessel(prof, { mat: gm, thick: 0.002, rim: false }); g.add(v.group);
    if (clear) { const L = K.LatheLiquid(prof.slice(0, 5).map(([r, y]) => [Math.max(0, r - 0.002), y + 0.002])); L.set([{ ml: 70, mat: K.liq(col === 0xd8eef8 ? 0x8fcbea : col, { clear: true }) }]); g.add(L.group); }
    const cap = cyl(0.0135, 0.0135, 0.018, mat.blackPl, 20); cap.position.y = 0.118; g.add(cap);
    const lt = K.cardTex(256, 160, (c, w, h) => { c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#0e5e6f'; c.fillRect(0, 0, w, 26); c.fillStyle = '#1d2b2e'; c.textAlign = 'center'; c.font = '800 46px Nunito, sans-serif'; c.fillText(formula, w / 2, 86); c.font = '700 24px Nunito, sans-serif'; c.fillText(name, w / 2, 128); });
    const lab = mesh(new THREE.CylinderGeometry(0.0275, 0.0275, 0.04, 32, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.7 }), 0, 0.04, 0); g.add(lab);
    return g;
  };
  Md.goggles = () => {
    const g = new THREE.Group();
    const lensM = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 });
    const frameM = M.plastic(0x2f8f9e, 0.5);
    const lens = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 32, 1, true, -0.85, 1.7), lensM, 0, 0.028, -0.05); g.add(lens);
    const rimT = mesh(new THREE.TorusGeometry(0.075, 0.004, 8, 32, 1.7), frameM, 0, 0.05, -0.05); rimT.rotation.set(Math.PI / 2, 0, -0.85 + Math.PI / 2 - Math.PI / 2); rimT.rotation.z = Math.PI / 2 - 0.85 - Math.PI / 2; g.add(rimT);
    const rimB = rimT.clone(); rimB.position.y = 0.006; g.add(rimB);
    const strap = mesh(new THREE.TorusGeometry(0.075, 0.006, 4, 40, Math.PI * 2 - 1.7), M.rubber(0x203238), 0, 0.012, -0.05); strap.rotation.x = Math.PI / 2; strap.rotation.z = Math.PI / 2 + 0.85; strap.scale.set(1, 1, 0.3); g.add(strap);
    return g;
  };
  Md.clipboard = () => {
    const g = new THREE.Group();
    const board = rbox(0.23, 0.006, 0.3, 0.004, M.wood({ base: '#b88d5c', dark: '#8a643c' })); board.position.y = 0.003; g.add(board);
    const pt = K.cardTex(512, 680, (c, w, h) => { c.fillStyle = '#fdfbf4'; c.fillRect(0, 0, w, h); c.fillStyle = '#0e5e6f'; c.font = '800 34px Nunito, sans-serif'; c.fillText('Gumtree Creek sample', 36, 120); c.font = '700 24px Nunito, sans-serif'; c.fillStyle = '#5b6b6e'; c.fillText('Separation plan  ·  Field Lab', 36, 156); c.strokeStyle = '#c8d6dc'; c.lineWidth = 2; for (let y = 210; y < h - 30; y += 40) { c.beginPath(); c.moveTo(36, y); c.lineTo(w - 36, y); c.stroke(); } c.fillStyle = '#334'; c.font = '600 24px Nunito, sans-serif'; ['1. ________________', '2. ________________', '3. ________________', '4. ________________', '5. ________________'].forEach((s, i) => c.fillText(s, 40, 244 + i * 80)); });
    const paper = mesh(new THREE.PlaneGeometry(0.205, 0.27), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 }), 0, 0.0065, 0.012); paper.rotation.x = -Math.PI / 2; g.add(paper);
    const clip = rbox(0.09, 0.012, 0.03, 0.004, mat.chrome); clip.position.set(0, 0.012, -0.13); g.add(clip);
    const pen = cyl(0.004, 0.004, 0.14, M.plastic(0x1f5fbf, 0.3), 12); pen.rotation.set(Math.PI / 2, 0, 1.1); pen.position.set(0.05, 0.011, 0.04); g.add(pen);
    return g;
  };
  Md.washBottle = () => {
    const g = new THREE.Group();
    const b = lathe([[0, 0], [0.03, 0], [0.033, 0.006], [0.033, 0.11], [0.026, 0.125], [0.012, 0.13], [0.012, 0.14], [0, 0.14]], new THREE.MeshPhysicalMaterial({ color: 0xf4f2ea, roughness: 0.35, transparent: true, opacity: 0.9 }), 32); g.add(b);
    const cap = cyl(0.014, 0.014, 0.016, M.plastic(0xd8342c, 0.4)); cap.position.y = 0.146; g.add(cap);
    g.add(tube([V3(0, 0.15, 0), V3(0, 0.2, 0), V3(0.02, 0.215, 0), V3(0.06, 0.2, 0)], 0.0028, M.plastic(0xf0f0ea, 0.4), 24, 8));
    const L = mesh(new THREE.CylinderGeometry(0.0335, 0.0335, 0.04, 32, 1, true, -0.8, 1.6), new THREE.MeshStandardMaterial({ map: K.cardTex(256, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f7fc4'; c.font = '800 34px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('DISTILLED', w / 2, 56); c.fillText('WATER', w / 2, 96); }), roughness: 0.6 }), 0, 0.06, 0); g.add(L);
    return g;
  };

  /* ================= GLASSWARE ================= */
  // beaker with pouring spout. returns { group (vessel), pivot (rotate .rotation.z to tilt toward +x), lip (local), liquid, r, h, rIn, y0 }
  Md.beaker = (o = {}) => {
    const r = o.r ?? 0.045, h = o.h ?? 0.122, t = 0.0022;
    const prof = [[0, 0], [r - 0.004, 0], [r, 0.0045], [r, h - 0.003], [r + 0.0012, h]];
    const v = E.vessel(prof, { mat: K.glass(), thick: t, seg: 56 });
    // pull a spout out of the rim toward +x
    const spout = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), w = Math.max(0, 1 - Math.abs(a) / 0.45); const dy = (y - (h - 0.022)) / 0.022; if (dy > 0 && w > 0) { const k = w * w * dy * dy, rr = Math.hypot(x, z), nr = rr + k * 0.0075; p.setX(i, x / rr * nr); p.setZ(i, z / rr * nr); p.setY(i, y + k * 0.0012); } } geo.computeVertexNormals(); };
    v.group.children.forEach(m => m.geometry && spout(m.geometry));
    const marks = []; const area = Math.PI * (r - t) ** 2 * 1e6, y0 = 0.003; const ml = o.ml ?? 600, step = ml >= 500 ? 50 : ml >= 200 ? 25 : 10, top = ml >= 500 ? ml - 100 : ml - step * 2;
    for (let m = step; m <= top; m += step) marks.push({ y: y0 + m / area, major: m % (step * 2) === 0, text: m % (step * 2) === 0 ? String(m) : '' });
    K.grads(v.group, r + 0.0005, 0.004, h - 0.012, marks, { phi: Math.PI / 2 + 0.25, title: (ml >= 500 ? 'mL ' : '') });
    const lt = K.cardTex(256, 96, (c, w, h2) => { c.clearRect(0, 0, w, h2); c.fillStyle = 'rgba(255,255,255,0.95)'; c.font = '800 34px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(ml + ' mL', w / 2, 40); c.font = '700 20px Nunito, sans-serif'; c.fillText('BORO 3.3', w / 2, 70); });
    const lbl = mesh(new THREE.CylinderGeometry(r + 0.0005, r + 0.0005, 0.022, 32, 1, true, Math.PI / 2 - 0.55, 0.7), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false }), 0, h * 0.86, 0); lbl.renderOrder = 3; lbl.userData.noHL = true; v.group.add(lbl);
    const liquid = K.TiltLiquid(r - t - 0.0006, y0, h - 0.002); v.group.add(liquid.group);
    const lip = V3(r + 0.0085, h + 0.0015, 0);
    const pivot = new THREE.Group(); v.group.position.copy(lip).multiplyScalar(-1); pivot.add(v.group);
    const blob = K.blob(r * 1.5); v.group.add(blob);
    K.shadow(v.group, true, false);
    return { group: v.group, pivot, lip, liquid, r, h, rIn: r - t - 0.0006, y0, area: liquid.area, vessel: v, blob, ml,
      place(x, y, z) { pivot.position.set(x + lip.x, y + lip.y, z); }, base() { return V3(pivot.position.x - lip.x, pivot.position.y - lip.y, pivot.position.z); } };
  };

  Md.conical = (o = {}) => {
    const r = o.r ?? 0.052, h = o.h ?? 0.16, nr = 0.016, t = 0.0022;
    const prof = [[0, 0], [r - 0.006, 0], [r, 0.006], [nr + 0.002, h * 0.78], [nr, h * 0.82], [nr, h], [nr + 0.0025, h + 0.002]];
    const v = E.vessel(prof, { mat: K.glass(), thick: t, seg: 56 });
    const inner = [[0, 0.003], [r - 0.006 - t, 0.003], [r - t, 0.007], [nr + 0.002 - t, h * 0.78], [nr - t, h * 0.82], [nr - t, h]];
    const liquid = K.LatheLiquid(inner); v.group.add(liquid.group);
    const marks = []; for (let m = 50; m <= 400; m += 50) marks.push({ y: liquid.tab.h(m), major: m % 100 === 0, text: m % 100 === 0 ? String(m) : '' });
    const gm = K.grads(v.group, 0, 0, 1, [], {}); v.group.remove(gm);
    // graduations on a cone: print onto a conical band
    const yA = 0.012, yB = liquid.tab.h(420), rA = E.rAt(prof, yA) + 0.0006, rB = E.rAt(prof, yB) + 0.0006;
    const H = 512, tx = K.cardTex(256, H, (c, w) => { c.clearRect(0, 0, w, H); c.fillStyle = 'rgba(255,255,255,0.95)'; for (const mk of marks) { const py = H - (mk.y - yA) / (yB - yA) * H; c.fillRect(90, py - 1.5, mk.major ? 60 : 34, 3); if (mk.text) { c.font = '800 24px Nunito, sans-serif'; c.fillText(mk.text, 158, py + 8); } } c.font = '800 26px Nunito, sans-serif'; c.fillText('500 mL', 70, 40); });
    const band = mesh(new THREE.CylinderGeometry(rB, rA, yB - yA, 40, 1, true, Math.PI / 2 - 0.6, 1.2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }), 0, (yA + yB) / 2, 0); band.renderOrder = 3; band.userData.noHL = true; v.group.add(band);
    v.group.add(K.blob(r * 1.4)); K.shadow(v.group, true, false);
    return { group: v.group, liquid, h, nr, vessel: v };
  };

  // separating funnel (500 mL) with PTFE stopcock and stopper. origin = top of stem / bottom of cone
  Md.sepFunnel = () => {
    const g = new THREE.Group(), t = 0.002;
    const prof = [[0.0035, -0.078], [0.0035, 0], [0.006, 0.004], [0.012, 0.02], [0.02, 0.042], [0.03, 0.066], [0.038, 0.085], [0.043, 0.1], [0.045, 0.11], [0.044, 0.12], [0.04, 0.13], [0.032, 0.14], [0.022, 0.147], [0.0125, 0.152], [0.012, 0.172], [0.0145, 0.176]];
    const v = E.vessel(prof, { mat: K.glass({ thick: 0.02 }), thick: t, seg: 56 }); g.add(v.group);
    const inner = [[0, 0.002], [0.0045, 0.004], [0.01, 0.02], [0.018, 0.042], [0.028, 0.066], [0.036, 0.085], [0.041, 0.1], [0.043, 0.11], [0.042, 0.12], [0.038, 0.13], [0.03, 0.14], [0.02, 0.147], [0.0105, 0.152], [0.0102, 0.172]];
    const liquid = K.LatheLiquid(inner, { seg: 48 }); g.add(liquid.group);
    // liquid inside the stem (shown while draining)
    const stemLiq = cyl(0.0022, 0.0022, 0.075, K.LIQ.mud(), 10); stemLiq.position.y = -0.0385; stemLiq.visible = false; g.add(stemLiq);
    // stopcock: glass barrel across the stem + PTFE key with a paddle handle (rotates about z)
    const barrel = cyl(0.0068, 0.0068, 0.032, K.glass(), 20); barrel.rotation.x = Math.PI / 2; barrel.position.y = -0.03; g.add(barrel);
    const key = new THREE.Group(); key.position.set(0, -0.03, 0); g.add(key);
    const plug = cyl(0.0048, 0.0042, 0.04, M.plastic(0x2f7fd0, 0.35), 18); plug.rotation.x = Math.PI / 2; key.add(plug);
    const paddle = rbox(0.0065, 0.03, 0.006, 0.0025, M.plastic(0x2f7fd0, 0.35)); paddle.position.z = 0.024; key.add(paddle);
    const nut = cyl(0.006, 0.006, 0.005, M.plastic(0x2f7fd0, 0.35), 6); nut.rotation.x = Math.PI / 2; nut.position.z = -0.022; key.add(nut);
    key.rotation.z = Math.PI / 2; // closed (paddle across the stem)
    // stopper
    const stopper = new THREE.Group(); stopper.position.y = 0.172; g.add(stopper);
    const plugS = cyl(0.0118, 0.0098, 0.022, M.plastic(0x2f7fd0, 0.35), 20); plugS.position.y = -0.006; stopper.add(plugS);
    const head = cyl(0.016, 0.016, 0.009, M.plastic(0x2f7fd0, 0.35), 6); head.position.y = 0.009; stopper.add(head);
    const marks = []; for (let m = 50; m <= 400; m += 50) marks.push({ y: liquid.tab.h(m), major: m % 100 === 0, text: m % 100 === 0 ? String(m) : '' });
    // print graduations onto a band of the bulb
    const yA = liquid.tab.h(40), yB = liquid.tab.h(410), rA = E.rAt(prof, yA) + 0.0006, rB = E.rAt(prof, yB) + 0.0006;
    const H = 512, tx = K.cardTex(256, H, (c, w) => { c.clearRect(0, 0, w, H); c.fillStyle = 'rgba(255,255,255,0.95)'; for (const mk of marks) { const py = H - (mk.y - yA) / (yB - yA) * H; c.fillRect(90, py - 1.5, mk.major ? 56 : 30, 3); if (mk.text) { c.font = '800 24px Nunito, sans-serif'; c.fillText(mk.text, 152, py + 8); } } });
    const band = mesh(new THREE.CylinderGeometry(rB, rA, yB - yA, 40, 1, true, Math.PI / 2 - 0.5, 1.0), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }), 0, (yA + yB) / 2, 0); band.renderOrder = 3; band.userData.noHL = true; g.add(band);
    K.shadow(g, true, false);
    return { group: g, liquid, key, paddle, stopper, stemLiq, tip: V3(0, -0.078, 0), prof };
  };

  // glass filter funnel + folded filter paper cone. origin = top of stem
  Md.filterFunnel = () => {
    const g = new THREE.Group(), R = 0.052, Hc = 0.078, sr = 0.0045, sl = 0.075;
    const prof = [[0.003, -sl], [sr, -sl + 0.004], [sr, 0], [R, Hc], [R + 0.0028, Hc + 0.002]];
    const v = E.vessel(prof, { mat: K.glass(), thick: 0.002, seg: 56 }); g.add(v.group);
    const pr = y => sr + (R - sr) * y / Hc;
    const yTop = Hc - 0.009, paperIn = [[0, 0.006]]; for (let i = 0; i <= 8; i++) { const y = 0.008 + (yTop - 0.008) * i / 8; paperIn.push([pr(y) - 0.0032, y]); }
    const pTex = K.paperTex(); pTex.repeat.set(3, 1);
    const paperM = new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.92, side: THREE.DoubleSide, color: 0xffffff });
    const paperPts = [[0.0008, 0.0062]]; for (let i = 0; i <= 8; i++) { const y = 0.008 + (yTop - 0.008) * i / 8; paperPts.push([pr(y) - 0.0024, y]); }
    const paper = lathe(paperPts, paperM, 48); g.add(paper);
    // folded triple-thickness side
    const fg = new THREE.LatheGeometry(paperPts.map(p => V2(p[0] - 0.0009, p[1])), 16, -0.2, Math.PI * 0.5); fg.computeVertexNormals();
    const fold = new THREE.Mesh(fg, paperM); g.add(fold);
    const crease = new THREE.LatheGeometry(paperPts.map(p => V2(p[0] - 0.0011, p[1])), 2, -0.22, 0.04); const cr = new THREE.Mesh(crease, new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 1, side: THREE.DoubleSide })); g.add(cr);
    const liquid = K.LatheLiquid(paperIn, { seg: 40, gap: 0.0002 }); g.add(liquid.group);
    const stemLiq = cyl(0.0024, 0.0024, sl - 0.004, K.LIQ.water(), 10); stemLiq.position.y = -(sl - 0.004) / 2; stemLiq.visible = false; g.add(stemLiq);
    K.shadow(g, true, false);
    return { group: g, liquid, paper, fold, paperM, tip: V3(0, -sl, 0), yTop, R, Hc, pr, paperIn };
  };

  /* ================= METALWARE ================= */
  Md.retortStand = (h = 0.6) => {
    const g = new THREE.Group();
    const base = rbox(0.16, 0.014, 0.25, 0.005, mat.castBlue); base.position.set(0, 0.007, 0); g.add(base);
    const rod = cyl(0.0055, 0.0055, h, mat.chrome, 20); rod.position.set(0, h / 2 + 0.01, -0.09); g.add(rod);
    const cap = mesh(new THREE.SphereGeometry(0.006, 12, 8), mat.chrome, 0, h + 0.01, -0.09); g.add(cap);
    const foot = cyl(0.012, 0.014, 0.014, mat.castBlue, 20); foot.position.set(0, 0.021, -0.09); g.add(foot);
    g.add(K.blob(0.12, 0.16));
    K.shadow(g);
    return { group: g, rodZ: -0.09 };
  };
  // boss head + clamp arm + ring (radius rr), placed at height y, ring centre at z = zc relative to the stand
  Md.ringClamp = (rr, y, zc, rodZ = -0.09) => {
    const g = new THREE.Group();
    const boss = rbox(0.026, 0.026, 0.026, 0.004, mat.iron); boss.position.set(0, y, rodZ); g.add(boss);
    for (const [px, pz, rx] of [[0.019, rodZ, 0], [0, rodZ - 0.019, 1]]) { const s = cyl(0.002, 0.002, 0.016, mat.steel, 8); s.rotation.set(rx ? Math.PI / 2 : 0, 0, rx ? 0 : Math.PI / 2); s.position.set(px, y, pz); g.add(s); const k = cyl(0.007, 0.007, 0.005, mat.blackPl, 14); k.rotation.copy(s.rotation); k.position.set(px * 1.5 || 0, y, rx ? rodZ - 0.03 : pz); if (!rx) k.position.x = 0.028; g.add(k); }
    const armLen = zc - rodZ - rr; const arm = cyl(0.004, 0.004, armLen, mat.chrome, 12); arm.rotation.x = Math.PI / 2; arm.position.set(0, y, rodZ + armLen / 2); g.add(arm);
    const ring = mesh(new THREE.TorusGeometry(rr, 0.0032, 10, 48), mat.chrome, 0, y, zc); ring.rotation.x = Math.PI / 2; g.add(ring);
    K.shadow(g);
    return g;
  };
  Md.tripod = (h = 0.205, r = 0.068) => {
    const g = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(r, 0.0045, 10, 48), mat.iron, 0, h - 0.0045, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5, top = V3(Math.cos(a) * r, h - 0.006, Math.sin(a) * r), bot = V3(Math.cos(a) * (r + 0.035), 0, Math.sin(a) * (r + 0.035)); const leg = tube([top, top.clone().lerp(bot, 0.5).add(V3(0, 0, 0)), bot], 0.0042, mat.iron, 8, 8); g.add(leg); const ft = cyl(0.0055, 0.0055, 0.004, mat.rubber, 10); ft.position.copy(bot).setY(0.002); g.add(ft); }
    const gauzeT = K.gauzeTex();
    const gauze = mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshStandardMaterial({ map: gauzeT, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.8, metalness: 0.2 }), 0, h + 0.001, 0); gauze.rotation.x = -Math.PI / 2; g.add(gauze);
    K.shadow(g);
    return { group: g, top: h + 0.002, gauze };
  };
  Md.heatMat = () => { const m = rbox(0.3, 0.008, 0.26, 0.003, new THREE.MeshStandardMaterial({ map: K.matTex(), roughness: 0.95 })); m.position.y = 0.004; m.receiveShadow = true; return m; };
  Md.bunsen = () => {
    const g = new THREE.Group();
    const base = lathe([[0, 0], [0.036, 0], [0.038, 0.003], [0.035, 0.011], [0.013, 0.016], [0.009, 0.02], [0, 0.02]], mat.castBlue, 40); g.add(base);
    const barrel = cyl(0.0064, 0.0064, 0.118, mat.chrome, 24); barrel.position.y = 0.079; g.add(barrel);
    const lipR = mesh(new THREE.TorusGeometry(0.0064, 0.0012, 8, 24), mat.chrome, 0, 0.138, 0); lipR.rotation.x = Math.PI / 2; g.add(lipR);
    const mouth = mesh(new THREE.CircleGeometry(0.0055, 20), new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 0.1375, 0); mouth.rotation.x = -Math.PI / 2; g.add(mouth);
    const collar = cyl(0.0085, 0.0085, 0.02, mat.brass, 24); collar.position.y = 0.04; g.add(collar);
    const hole = rbox(0.006, 0.009, 0.004, 0.0015, new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); hole.position.set(0, 0.04, 0.0082); g.add(hole);
    const inlet = cyl(0.0035, 0.0045, 0.045, mat.brass, 12); inlet.rotation.x = Math.PI / 2; inlet.position.set(0, 0.024, -0.03); g.add(inlet);
    for (let i = 0; i < 3; i++) { const b = cyl(0.0058, 0.0042, 0.005, mat.brass, 12); b.rotation.x = -Math.PI / 2; b.position.set(0, 0.024, -0.036 - i * 0.007); g.add(b); }
    const flame = K.Flame(); flame.group.position.y = 0.139; g.add(flame.group);
    g.add(K.blob(0.05));
    K.shadow(g); flame.group.traverse(o => { o.castShadow = false; });
    return { group: g, flame, inletLocal: V3(0, 0.024, -0.054) };
  };
  Md.hose = (a, b) => { const mid = a.clone().lerp(b, 0.5); const pts = [a, a.clone().add(V3(0, -0.01, 0.03)), V3(mid.x + 0.03, 0.012, mid.z), b.clone().add(V3(0, -0.006, -0.03)), b]; const t = tube(pts, 0.0058, mat.rubber, 60, 10); K.shadow(t); return t; };

  // glazed porcelain evaporating basin with a small pouring lip
  Md.basin = () => {
    const g = new THREE.Group(), R = 0.078, D = 0.046;
    const prof = [[0, 0], [0.026, 0], [0.028, 0.003]]; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; prof.push([0.028 + (R - 0.028) * Math.sin(a), 0.003 + (D - 0.003) * (1 - Math.cos(a))]); } prof.push([R + 0.003, D + 0.002]);
    const v = E.vessel(prof, { mat: mat.porcelain, thick: 0.0035, seg: 64 });
    v.group.children.forEach(m => { if (!m.geometry) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), w = Math.max(0, 1 - Math.abs(a) / 0.32); if (y > D - 0.012 && w > 0) { const k = w * w * (y - (D - 0.012)) / 0.012, rr = Math.hypot(x, z) || 1; p.setX(i, x / rr * (rr + k * 0.008)); p.setZ(i, z / rr * (rr + k * 0.008)); p.setY(i, y + k * 0.002); } } m.geometry.computeVertexNormals(); });
    g.add(v.group);
    const inner = [[0, 0.0035]]; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; inner.push([0.0245 + (R - 0.0035 - 0.0245) * Math.sin(a), 0.0035 + (D - 0.0035) * (1 - Math.cos(a))]); }
    const liquid = K.LatheLiquid(inner, { seg: 56, gap: 0.0003 }); g.add(liquid.group);
    g.add(K.blob(R * 0.9)); K.shadow(g, true, false);
    return { group: g, liquid, R, D, inner };
  };

  /* ================= OTHER EQUIPMENT ================= */
  // kitchen sieve: wire-mesh bowl, rolled rim, handle (+x) and resting ear (-x). origin = rim centre
  Md.sieve = () => {
    const g = new THREE.Group(), R = 0.066, sy = 0.72;
    const mt = K.meshTex([30, 10]);
    const meshM = new THREE.MeshStandardMaterial({ map: mt, color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: 0.75, roughness: 0.35, alphaTest: 0.02 });
    const bowl = mesh(new THREE.SphereGeometry(R, 48, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), meshM); bowl.scale.y = sy; bowl.renderOrder = 4; g.add(bowl);
    const shadeIn = mesh(new THREE.SphereGeometry(R * 0.995, 32, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8b949c, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })); shadeIn.scale.y = sy; g.add(shadeIn);
    const rim = mesh(new THREE.TorusGeometry(R, 0.0028, 10, 64), mat.steel); rim.rotation.x = Math.PI / 2; g.add(rim);
    const band = cyl(R + 0.0006, R - 0.0025, 0.009, mat.steel, 64, true); band.position.y = -0.0045; band.material = mat.steel.clone(); band.material.side = THREE.DoubleSide; g.add(band);
    const foot = mesh(new THREE.TorusGeometry(0.018, 0.0018, 8, 24), mat.steel, 0, -R * sy + 0.001, 0); foot.rotation.x = Math.PI / 2; g.add(foot);
    // handle
    const hw = [V3(R - 0.002, 0.001, 0.012), V3(R + 0.03, 0.006, 0.006), V3(R + 0.05, 0.01, 0)];
    g.add(tube(hw, 0.0022, mat.steel, 12, 6)); g.add(tube(hw.map(p => V3(p.x, p.y, -p.z)), 0.0022, mat.steel, 12, 6));
    const grip = rbox(0.11, 0.009, 0.022, 0.0042, M.plastic(0x23272b, 0.45)); grip.position.set(R + 0.105, 0.014, 0); grip.rotation.z = 0.12; g.add(grip);
    const hole = mesh(new THREE.TorusGeometry(0.0055, 0.0018, 8, 16), mat.steel, R + 0.157, 0.02, 0); hole.rotation.x = Math.PI / 2; g.add(hole);
    // resting ear
    const ear = mesh(new THREE.TorusGeometry(0.012, 0.0022, 8, 20, Math.PI), mat.steel, -R - 0.0005, 0.0, 0); ear.rotation.set(Math.PI / 2, 0, Math.PI / 2); g.add(ear);
    K.shadow(g, true, false); bowl.castShadow = false;
    // inner surface height at (x,z) (local)
    const floor = (x, z) => -sy * Math.sqrt(Math.max(0, (R * 0.96) ** 2 - x * x - z * z));
    return { group: g, R, sy, floor };
  };

  // horseshoe magnet in a zip-lock bag. origin = centre of the bag bottom (filings cling here)
  Md.magnet = () => {
    const g = new THREE.Group();
    const red = M.plastic(0xd8302c, 0.35), tipM = mat.steel;
    const mg = new THREE.Group(); g.add(mg);
    const arc = mesh(new THREE.TorusGeometry(0.017, 0.0068, 14, 28, Math.PI), red, 0, 0.062, 0); mg.add(arc);
    [-1, 1].forEach(s => { const leg = cyl(0.0068, 0.0068, 0.04, red, 18); leg.position.set(s * 0.017, 0.042, 0); mg.add(leg); const tip = cyl(0.0068, 0.0068, 0.014, tipM, 18); tip.position.set(s * 0.017, 0.015, 0); mg.add(tip); });
    const nt = (ch) => K.cardTex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 44px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(ch, w / 2, 48); });
    [['N', -1], ['S', 1]].forEach(([ch, s]) => { const p = mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ map: nt(ch), transparent: true, depthWrite: false }), s * 0.017, 0.045, 0.0069); p.userData.noHL = true; mg.add(p); });
    const bagGeo = new RoundedBoxGeometry(0.068, 0.1, 0.024, 3, 0.007); const p = bagGeo.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * (1 + Math.sin(p.getY(i) * 140) * 0.02)); p.setZ(i, p.getZ(i) * (1 + Math.sin(p.getX(i) * 180 + p.getY(i) * 90) * 0.12)); } bagGeo.computeVertexNormals();
    const bagM = new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.12, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
    const bag = mesh(bagGeo, bagM, 0, 0.049, 0); bag.renderOrder = 4; g.add(bag);
    const zip = rbox(0.07, 0.005, 0.026, 0.002, M.plastic(0x2f6fd0, 0.3)); zip.position.y = 0.094; g.add(zip);
    const zip2 = rbox(0.07, 0.002, 0.0262, 0.001, M.plastic(0xe0403a, 0.3)); zip2.position.y = 0.0885; g.add(zip2);
    K.shadow(g, true, false); bag.castShadow = false;
    return { group: g, magnet: mg, bag, poles: [V3(-0.017, 0.002, 0), V3(0.017, 0.002, 0)] };
  };

  // white enamel tray (blue rim) for the dried residue
  Md.tray = (w = 0.24, d = 0.16) => {
    const g = new THREE.Group(), en = new THREE.MeshPhysicalMaterial({ color: 0xf5f4ef, roughness: 0.2, clearcoat: 0.8 }), rimM = new THREE.MeshPhysicalMaterial({ color: 0x1f4f8f, roughness: 0.3, clearcoat: 0.8 });
    const base = rbox(w, 0.006, d, 0.003, en); base.position.y = 0.003; g.add(base);
    for (const [x, z, ww, dd] of [[0, d / 2, w, 0.008], [0, -d / 2, w, 0.008], [w / 2, 0, 0.008, d], [-w / 2, 0, 0.008, d]]) { const s = rbox(ww, 0.02, dd, 0.0035, en); s.position.set(x, 0.01, z); g.add(s); const r = rbox(ww + 0.001, 0.004, dd + 0.001, 0.0018, rimM); r.position.set(x, 0.0205, z); g.add(r); }
    g.add(K.blob(w * 0.6, d * 0.65)); K.shadow(g, true, true);
    return { group: g, w, d, floor: 0.006 };
  };

  // screw-top sample jar with printed label
  Md.jar = (title, sub, col, lidCol = 0xf4f4f0) => {
    const g = new THREE.Group(), r = 0.027, h = 0.07;
    const prof = [[0, 0], [r - 0.003, 0], [r, 0.004], [r, h - 0.008], [r - 0.004, h - 0.004], [r - 0.004, h]];
    const v = E.vessel(prof, { mat: K.glass(), thick: 0.002, seg: 40, rim: false }); g.add(v.group);
    const inner = [[0, 0.003], [r - 0.005, 0.003], [r - 0.0022, 0.006], [r - 0.0022, h - 0.009]];
    const contents = K.LatheLiquid(inner, { seg: 36, meniscus: true }); g.add(contents.group);
    const lid = lathe([[0, h + 0.0145], [0.0236, h + 0.0145], [0.0262, h + 0.012], [0.0262, h - 0.002], [0.0236, h - 0.002]], M.plastic(lidCol, 0.4), 40); g.add(lid);
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, rib = mesh(new THREE.BoxGeometry(0.0016, 0.011, 0.0012), M.plastic(lidCol, 0.4), Math.cos(a) * 0.0264, h + 0.005, Math.sin(a) * 0.0264); rib.rotation.y = -a; g.add(rib); }
    const lab = mesh(new THREE.CylinderGeometry(r + 0.0004, r + 0.0004, 0.032, 36, 1, true, -1.15, 2.3), new THREE.MeshStandardMaterial({ map: K.jarLabelTex(title, sub, col), roughness: 0.7, transparent: true }), 0, 0.03, 0); lab.renderOrder = 3; g.add(lab);
    g.add(K.blob(0.038)); K.shadow(g, true, false);
    return { group: g, contents, h, inner };
  };

  // chromatography: small beaker, glass rod, paper strip with separated dyes (the distractor)
  Md.chrom = () => {
    const g = new THREE.Group();
    const b = Md.beaker({ r: 0.032, h: 0.088, ml: 250 }); b.place(0, 0, 0); g.add(b.pivot);
    b.liquid.set([{ ml: 18, mat: K.liq(0x9ad6f2, { clear: true }) }], 0);
    const rod = cyl(0.0028, 0.0028, 0.1, K.glass(), 10); rod.rotation.z = Math.PI / 2; rod.position.set(0, 0.092, 0); g.add(rod);
    const st = K.cardTex(64, 256, (c, w, h) => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); const band = (y, col, s) => { const gr = c.createRadialGradient(w / 2, y, 1, w / 2, y, s); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, y - s, w, s * 2); }; band(170, 'rgba(240,200,40,0.9)', 18); band(130, 'rgba(220,40,140,0.85)', 16); band(92, 'rgba(40,90,220,0.85)', 15); c.fillStyle = 'rgba(80,80,80,0.6)'; c.fillRect(6, 214, w - 12, 2); });
    const strip = mesh(new THREE.PlaneGeometry(0.022, 0.085), new THREE.MeshStandardMaterial({ map: st, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.048, 0.004); g.add(strip);
    const clip = rbox(0.026, 0.008, 0.004, 0.0015, M.plastic(0x2f6fd0, 0.3)); clip.position.set(0, 0.09, 0.004); g.add(clip);
    K.shadow(g, true, false);
    return { group: g, beaker: b };
  };

  // timber equipment tray with printed number cards
  Md.equipTray = (w, d) => {
    const g = new THREE.Group();
    const wood = M.wood({ base: '#c9a06e', dark: '#93683c', rough: 0.5 });
    const base = rbox(w, 0.012, d, 0.004, wood); base.position.y = 0.006; g.add(base);
    for (const [x, z, ww, dd] of [[0, d / 2 - 0.006, w, 0.012], [0, -d / 2 + 0.006, w, 0.012], [w / 2 - 0.006, 0, 0.012, d], [-w / 2 + 0.006, 0, 0.012, d]]) { const s = rbox(ww, 0.03, dd, 0.004, wood); s.position.set(x, 0.015, z); g.add(s); }
    g.add(K.blob(w * 0.55, d * 0.7, 0.4)); K.shadow(g, true, true);
    return g;
  };
  Md.card = (num, name) => {
    const t = K.cardTex(256, 96, (c, w, h) => { c.fillStyle = '#fdfaf1'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 12); c.fill(); c.fillStyle = '#ff8a2a'; c.beginPath(); c.arc(44, h / 2, 28, 0, 6.28); c.fill(); c.fillStyle = '#2a1300'; c.font = '900 36px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(String(num), 44, h / 2 + 13); c.textAlign = 'left'; c.fillStyle = '#16323a'; c.font = '800 30px Nunito, sans-serif'; c.fillText(name, 84, h / 2 + 11); });
    const m = mesh(new THREE.PlaneGeometry(0.085, 0.032), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: true }));
    return m;
  };
  // wooden funnel rack (two holes)
  Md.funnelRack = (span = 0.2, h = 0.17) => {
    const g = new THREE.Group(), wood = M.wood({ base: '#c49766', dark: '#8b6036' });
    const top = rbox(span + 0.06, 0.012, 0.07, 0.004, wood); top.position.y = h; g.add(top);
    [-1, 1].forEach(s => { const leg = rbox(0.014, h, 0.05, 0.003, wood); leg.position.set(s * (span / 2 + 0.024), h / 2, 0); g.add(leg); });
    const foot = rbox(span + 0.07, 0.01, 0.09, 0.003, wood); foot.position.y = 0.005; g.add(foot);
    K.shadow(g, true, true);
    return g;
  };

  return Md;
}
