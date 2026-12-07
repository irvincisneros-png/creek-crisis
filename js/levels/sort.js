// Particle Lab (syllabus 4.4.2): classify matter as elements and compounds (pure substances) and mixtures
// (impure substances) from 3D ball-and-stick particle models.
// Flow: briefing -> 3 guided samples -> timed round (15 correct, 3 lives) -> 2-question check -> finish.
import { RoundedBoxGeometry } from '../engine.js';
import { EL, MOL, CAT, SUBS, byId, analyse, featureText, TIP } from './sort-data.js';

let LV = null;
export default {
  enter(ctx) { LV = build(ctx); },
  exit() { if (LV) LV.exit(); LV = null; },
  key(k, down, e) { if (LV && down) LV.key(k, e); }
};

const GOAL = 15, LIVES = 3, R = 0.72; // bubble radius
const JX = [-2.35, 0, 2.35], BASE_Y = -2.15, MISS_Y = -0.15, SPAWN_Y = 4.3;
const HOVER = [0, 1.0, 1.0], EXPL = [0, 0.7, 1.5];

function build({ E, THREE, C, hud }) {
  const HQ = E.q === 'high', V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const cv = E.renderer.domElement;

  /* ---------- level styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .pl-hud{left:12px;top:12px;display:flex;gap:16px;align-items:center;padding:8px 16px;background:#081a2ce0;border-color:#8fd8ff33}
  .pl-hud .h{font-size:22px;letter-spacing:1px;color:#ff5d73;text-shadow:0 0 10px #ff5d7388;line-height:1}
  .pl-hud .h .off{color:#ffffff26;text-shadow:none}
  .pl-hud .s{line-height:1.05}.pl-hud .s b{font:800 21px "Baloo 2",sans-serif;color:#fff}.pl-hud .s span{display:block;font-size:10.5px;color:#9cc7d6;text-transform:uppercase;letter-spacing:.07em;font-weight:800}
  .pl-hud .st b{color:#ffc27a}.pl-hud .meter{width:90px;height:8px}.pl-hud .meter i{background:linear-gradient(90deg,#3fd0ff,#b27dff)}
  .pl-hud .sep{width:1px;align-self:stretch;background:#ffffff1f}
  .lbl.pl-call{background:#071a2bf0;border:1px solid #9fe8ff70;font:800 13.5px Nunito,sans-serif;padding:4px 10px;border-radius:8px}
  .lbl.pl-call.r{transform:translate(4px,-50%)}.lbl.pl-call.l{transform:translate(calc(-100% - 4px),-50%)}
  .lbl.pl-call.x{border-color:#ffd27a99}
  .lbl.pl-verdict{transform:translate(-50%,-100%);font:800 17px/1.25 "Baloo 2",sans-serif;padding:7px 16px;border-radius:12px;text-align:center;white-space:normal;width:max-content;max-width:440px;background:#0a2440f2;border:1px solid #8fd8ff66}
  .lbl.pl-verdict small{display:block;font:800 12.5px Nunito,sans-serif;color:#ffb3a8;letter-spacing:.03em}
  .lbl.pl-verdict.bad{border:2px solid #ff7a7a}
  .lbl.pl-name{transform:translate(-50%,-100%);text-align:center;font:800 14px/1.2 Nunito,sans-serif;padding:6px 12px;border-radius:11px;animation:plpop .4s cubic-bezier(.2,1.6,.5,1)}
  .lbl.pl-name em{font-style:normal;display:block;font:800 12px Nunito;color:#ffe08a}
  .lbl.pl-name.bad{background:#5a1c24ee}
  @keyframes plpop{from{transform:translate(-50%,-40%) scale(.5);opacity:0}}
  .lbl.pl-key{font:800 12px Nunito;padding:2px 8px;background:#ffffff14;border-color:#ffffff30;color:#cfe9f5}
  .nb .pl-leg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 6px;font-size:12.5px;margin:4px 0 8px}
  .nb .pl-leg span{white-space:nowrap}
  .nb .pl-leg i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:4px;vertical-align:-1px;box-shadow:inset -2px -2px 3px #0005,0 0 0 1px #0002}
  .nb .pl-defs p{margin:.2em 0 .45em}
  .nb .pl-c0{color:#1d5fa8;font-weight:800}.nb .pl-c1{color:#6434b0;font-weight:800}.nb .pl-c2{color:#b4520c;font-weight:800}
  .nb ol.pl-steps{margin:.2em 0 .5em;padding-left:20px;font-size:14px}.nb ol.pl-steps li{margin:.15em 0}
  .nb .live .pl-row{display:flex;gap:10px;flex-wrap:wrap;font-weight:800}
  .nb .live .pl-why{margin-top:6px;padding-top:6px;border-top:1px dashed #e2b98a;font-size:13.5px}
  .nb .live .pl-step{margin:.25em 0;opacity:.25;transition:opacity .4s}.nb .live .pl-step.on{opacity:1}
  .nb .live .h{color:#e0384f}`;
  document.head.append(css);

  /* ---------- scene, camera, light ---------- */
  E.renderer.toneMappingExposure = 1.08;
  E.skyGradient('#1a1452', '#020b12', '#0a3442');
  E.scene.fog = new THREE.Fog(0x061a26, 13, 30);
  E.view([0, 0.3, 10], [0, 0.2, 0], { rotate: false, zoom: false, fov: 36 });
  E.controls.enabled = false;
  E.lights({ sky: 0x8fe0ff, ground: 0x241850, hemi: 0.75, sun: [3, 7, 8], sunI: 2.1, sunColor: 0xfff1de, shadow: 5, target: [0, -1.5, 0], fillColor: 0x8c7dff, fillI: 0.9 });
  const rim = new THREE.DirectionalLight(0x7fe6ff, 1.6); rim.position.set(-2, 4, -6); E.root.add(rim);
  const rim2 = new THREE.DirectionalLight(0xc6a0ff, 1.0); rim2.position.set(4, 2, -5); E.root.add(rim2);

  const tex = (w, h, f) => E.M.tex(w, h, f);
  const dotTex = tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const bokehTex = tex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(0.75, 'rgba(255,255,255,.45)'); r.addColorStop(0.9, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); });
  const ringTex = tex(256, 256, (g, w) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.68, 'rgba(255,255,255,0)'); r.addColorStop(0.8, 'rgba(255,255,255,.22)'); r.addColorStop(0.865, 'rgba(255,255,255,1)'); r.addColorStop(0.9, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const shineTex = tex(128, 64, (g) => { const r = g.createRadialGradient(64, 32, 0, 64, 32, 60); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.setTransform(1, 0, 0, 0.5, 0, 16); g.fillStyle = r; g.beginPath(); g.arc(64, 32, 60, 0, 7); g.fill(); });
  const ADD = THREE.AdditiveBlending;

  /* ---------- background: illumination glow, light shafts, bokeh, lens vignette ---------- */
  const glowTex = tex(512, 512, (g, w) => { const r = g.createRadialGradient(256, 230, 0, 256, 256, 256); r.addColorStop(0, 'rgba(90,230,235,.75)'); r.addColorStop(0.35, 'rgba(40,150,190,.35)'); r.addColorStop(0.7, 'rgba(70,50,170,.15)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: ADD, depthWrite: false, fog: false }));
  glow.position.set(0, 1.4, -12); E.root.add(glow);
  const shaftTex = tex(64, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); const x = g.createLinearGradient(0, 0, w, 0); x.addColorStop(0, 'rgba(0,0,0,1)'); x.addColorStop(0.5, 'rgba(0,0,0,0)'); x.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = x; g.fillRect(0, 0, w, h); });
  const shafts = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + i * 0.4, 14), new THREE.MeshBasicMaterial({ map: shaftTex, color: i % 2 ? 0x7fd8ff : 0x9d8cff, transparent: true, opacity: 0.07, blending: ADD, depthWrite: false, fog: false }));
    m.position.set(-5 + i * 2.6, 3.6, -6 - i * 0.6); m.rotation.z = 0.28 - i * 0.05; m.userData.ph = i * 1.7; E.root.add(m); shafts.push(m);
  }
  const bokeh = [];
  const BCOL = [0x5ee0e6, 0x8fd8ff, 0x9a7cff, 0x3fbfa8, 0xc0a8ff].map(c => new THREE.Color(c));
  [[HQ ? 55 : 30, 1.1, -11, -6, 0.32, bokehTex], [HQ ? 70 : 36, 0.42, -5, -1.5, 0.42, bokehTex], [HQ ? 90 : 45, 0.07, -2, 3.5, 0.9, dotTex]].forEach(([n, size, z0, z1, op, map], li) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) { const z = z0 + Math.random() * (z1 - z0), sp = (10 - z) * 0.55; pos.set([C.rnd(-sp, sp), C.rnd(-4, 6), z], i * 3); const c = C.pick(BCOL); col.set([c.r, c.g, c.b], i * 3); seed.push(Math.random() * 10, C.rnd(0.03, 0.12) * (li + 1) * 0.6); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map, vertexColors: true, transparent: true, opacity: op, blending: ADD, depthWrite: false, sizeAttenuation: true, fog: false }));
    pts.frustumCulled = false; E.root.add(pts); bokeh.push({ pts, pos, seed, n, op });
  });
  // circular lens vignette, held in front of the camera
  const vigTex = tex(1024, 640, (g, w, h) => {
    g.fillStyle = 'rgb(1,5,10)'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const r = g.createRadialGradient(w / 2, h * 0.47, w * 0.36, w / 2, h * 0.47, w * 0.6); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.82)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(120,230,255,.16)'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h * 0.47, w * 0.545, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(180,150,255,.08)'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h * 0.47, w * 0.56, 0, 7); g.stroke();
  });
  const vig = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: vigTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  vig.renderOrder = 999; vig.frustumCulled = false; E.root.add(vig);
  const fwd = V3();
  function placeVig() { const d = 0.5, h = 2 * d * Math.tan(E.camera.fov * Math.PI / 360); vig.scale.set(h * E.camera.aspect, h, 1); E.camera.getWorldDirection(fwd); vig.position.copy(E.camera.position).addScaledVector(fwd, d); vig.quaternion.copy(E.camera.quaternion); }

  /* ---------- lab plinth + three glass collection vessels ---------- */
  const plinthMat = new THREE.MeshPhysicalMaterial({ color: 0x1a2631, metalness: 0.55, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(8.8, 0.8, 2.2, 4, 0.1), plinthMat);
  plinth.position.set(0, BASE_Y - 0.4, 0); plinth.receiveShadow = true; E.root.add(plinth);
  const topPlate = new THREE.Mesh(new RoundedBoxGeometry(8.4, 0.06, 1.9, 3, 0.025), new THREE.MeshPhysicalMaterial({ color: 0x2a3b48, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }));
  topPlate.position.set(0, BASE_Y + 0.0, 0); topPlate.receiveShadow = true; E.root.add(topPlate);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x55e0ff, toneMapped: false });
  const led = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.025, 0.02), ledMat); led.position.set(0, BASE_Y - 0.1, 1.105); E.root.add(led);
  const led2 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.012, 0.02), new THREE.MeshBasicMaterial({ color: 0x8a6bff, toneMapped: false })); led2.position.set(0, BASE_Y - 0.74, 1.09); E.root.add(led2);
  const boltMat = E.M.metal(0xc2ccd6, 0.3), boltG = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12);
  const bolt = (x, y, z) => { const b = new THREE.Mesh(boltG, boltMat); b.rotation.x = Math.PI / 2; b.position.set(x, y, z); E.root.add(b); };
  for (const x of [-4.15, 4.15]) { bolt(x, BASE_Y - 0.3, 1.1); bolt(x, BASE_Y - 0.6, 1.1); }

  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  // pictogram: particle diagram for each category, drawn on labels
  function picto(g, cat, cx, cy, s) {
    const ball = (x, y, r, c) => { const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, c); gr.addColorStop(1, shade(c)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const pair = (x, y, a, b) => { g.strokeStyle = '#7d8790'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x - s * 0.18, y); g.lineTo(x + s * 0.18, y); g.stroke(); ball(x - s * 0.18, y, s * 0.15, a); ball(x + s * 0.18, y, s * 0.15, b); };
    if (cat === 0) { pair(cx - s * 0.3, cy - s * 0.25, '#e3342b', '#e3342b'); pair(cx + s * 0.32, cy + s * 0.05, '#e3342b', '#e3342b'); pair(cx - s * 0.2, cy + s * 0.38, '#e3342b', '#e3342b'); }
    if (cat === 1) { pair(cx - s * 0.3, cy - s * 0.25, '#3a3e44', '#e3342b'); pair(cx + s * 0.32, cy + s * 0.05, '#3a3e44', '#e3342b'); pair(cx - s * 0.2, cy + s * 0.38, '#3a3e44', '#e3342b'); }
    if (cat === 2) { pair(cx - s * 0.3, cy - s * 0.25, '#2f63e8', '#2f63e8'); ball(cx + s * 0.35, cy - s * 0.05, s * 0.16, '#9fe9f2'); pair(cx - s * 0.15, cy + s * 0.38, '#3a3e44', '#e3342b'); }
  }
  function shade(hex) { const c = new THREE.Color(hex); c.multiplyScalar(0.45); return '#' + c.getHexString(); }

  const jarProf = [[0, 0], [0.5, 0], [0.585, 0.04], [0.62, 0.13], [0.62, 0.98], [0.6, 1.05], [0.52, 1.12], [0.47, 1.16], [0.47, 1.24], [0.5, 1.27]];
  const jars = [];
  const plaqueDraw = (j) => (g, w, h) => {
    const c = CAT[j]; g.clearRect(0, 0, w, h);
    rr(g, 4, 4, w - 8, h - 8, 22); const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0c1c28'); bg.addColorStop(1, '#050d14'); g.fillStyle = bg; g.fill();
    g.lineWidth = 3; g.strokeStyle = c.css + '99'; g.stroke();
    rr(g, 22, 26, 76, 76, 16); g.fillStyle = c.css; g.fill(); g.fillStyle = '#071422'; g.font = '800 58px "Baloo 2", Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(j + 1), 60, 68);
    g.textAlign = 'left'; g.fillStyle = '#e9f6ff'; g.font = '800 40px "Baloo 2", Nunito, sans-serif'; g.fillText(c.n, 118, 52);
    g.fillStyle = '#8fb3c4'; g.font = '800 21px Nunito, sans-serif'; g.fillText('press ' + (j + 1) + ' or drop here', 120, 92);
    g.textAlign = 'right'; g.fillStyle = c.css; g.font = '800 46px "Baloo 2", Nunito, sans-serif'; g.fillText('×' + (jars[j] ? jars[j].count : 0), w - 26, 68);
  };
  for (let j = 0; j < 3; j++) {
    const c = CAT[j], x = JX[j];
    const grp = new THREE.Group(); grp.position.set(x, BASE_Y, 0); E.root.add(grp);
    // metal collar with glowing ring
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.76, 0.16, 56), E.M.metal(0x7d8a97, 0.28)); collar.position.y = 0.06; collar.castShadow = HQ; collar.receiveShadow = true; grp.add(collar);
    const ringMat = new THREE.MeshBasicMaterial({ color: c.col, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.018, 8, 64), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.145; grp.add(ring);
    // glass vessel
    const v = E.vessel(jarProf, { thick: 0.03, seg: 64, mat: E.M.glass({ tint: 0xf4fbff, thick: 0.12 }) });
    v.group.position.y = 0.14; grp.add(v.group);
    const liq = E.M.liquid(c.col); liq.emissive = new THREE.Color(c.col).multiplyScalar(0.35);
    E.fill(v).set([{ h: 0.3, mat: liq }]);
    // neck bezel + intake glow
    const bez = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.045, 12, 56), E.M.metal(0xb7c3cf, 0.22)); bez.rotation.x = Math.PI / 2; bez.position.y = 0.14 + 1.27; grp.add(bez);
    const mouthMat = new THREE.MeshBasicMaterial({ color: c.col, transparent: true, opacity: 0.25, blending: ADD, depthWrite: false, side: THREE.DoubleSide });
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.46, 48), mouthMat); mouth.rotation.x = -Math.PI / 2; mouth.position.y = 0.14 + 1.25; grp.add(mouth);
    // printed label wrapped on the glass
    const lt = tex(512, 288, (g, w, h) => {
      g.clearRect(0, 0, w, h); rr(g, 6, 6, w - 12, h - 12, 30); g.fillStyle = '#f7f2e6'; g.fill();
      g.save(); g.clip(); g.fillStyle = c.css; g.fillRect(0, 0, w, 74); g.fillStyle = c.dk; g.fillRect(0, 70, w, 6); g.restore();
      g.lineWidth = 6; g.strokeStyle = c.dk; rr(g, 6, 6, w - 12, h - 12, 30); g.stroke();
      g.fillStyle = '#fff'; g.font = '800 30px Nunito, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(c.sub, 30, 42);
      g.textAlign = 'right'; g.fillText(String(j + 1), w - 30, 42);
      g.textAlign = 'left'; g.fillStyle = c.dk; g.font = '800 72px "Baloo 2", Nunito, sans-serif'; g.fillText(c.N, 28, 150);
      g.fillStyle = '#4a5358'; g.font = '700 23px Nunito, sans-serif';
      g.fillText(['one kind of atom only', 'identical particles,', 'two or more kinds'][j], 30, 214);
      g.fillText(['(single or joined)', 'different atoms joined', 'of particle, not joined'][j], 30, 244);
      picto(g, j, w - 88, 180, 120);
    });
    const lr = 0.627, lh = 0.4, arc = (lh * 512 / 288) / lr;
    const lab = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, lh, 40, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map: lt, transparent: true, alphaTest: 0.4, roughness: 0.45, side: THREE.FrontSide }));
    lab.position.y = 0.14 + 0.62; grp.add(lab);
    // front plaque on the plinth with key number + count
    const pt = tex(512, 128, plaqueDraw(j));
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.475), new THREE.MeshBasicMaterial({ map: pt, transparent: true, toneMapped: false }));
    plaque.position.set(x, BASE_Y - 0.43, 1.106); E.root.add(plaque);
    // inner light
    const pl = new THREE.PointLight(c.col, HQ ? 5 : 4, 3.2, 1.6); pl.position.set(0, 0.75, 0.2); grp.add(pl);
    // pick volume (invisible, generous)
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.6, 12), new THREE.MeshBasicMaterial()); hit.visible = false; hit.position.y = 1.2; hit.userData.j = j; grp.add(hit);
    jars.push({ j, x, grp, ring, ringMat, mouthMat, pl, hit, pt, count: 0, stored: [], flash: 0, flashCol: new THREE.Color(), base: new THREE.Color(c.col), hov: 0 });
  }
  const redrawPlaque = j => { const J = jars[j]; plaqueDraw(j)(J.pt.image.getContext('2d'), J.pt.image.width, J.pt.image.height); J.pt.needsUpdate = true; };
  jars.forEach(J => redrawPlaque(J.j));

  /* ---------- particle models ---------- */
  const sphG = new THREE.SphereGeometry(1, HQ ? 28 : 14, HQ ? 20 : 10);
  const cylG = new THREE.CylinderGeometry(1, 1, 1, HQ ? 12 : 6, 1, true);
  const bubG = new THREE.SphereGeometry(R, 48, 32);
  const atomMat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const metalMat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 1, envMapIntensity: 1.4 });
  const bondMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 });
  const clayG = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.18 * Math.sin(v.x * 5.1 + v.y * 2.3) * Math.cos(v.z * 4.2) + 0.08 * Math.sin(v.y * 11); v.multiplyScalar(k); v.y *= 0.72; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.95, flatShading: true });
  const bubVS = `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`;
  const bubFS = `uniform float uRim; uniform float uA; uniform vec3 uCol; uniform vec3 uCol2; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float rim = pow(f, 2.4);
      vec3 c = mix(uCol, uCol2, clamp(0.5 + 0.5*sin(vP.y*4.0 + vP.x*2.0), 0.0, 1.0));
      float a = (0.04 + rim * 0.9 * uRim) * uA; gl_FragColor = vec4(c, a); }`;
  const tq = new THREE.Quaternion(), tm = new THREE.Matrix4(), ts = V3(), Y = V3(0, 1, 0), tc = new THREE.Color();

  function scatter(list, k = 1) {
    const out = [], rmax = (R - 0.1) / k;
    // big particles first
    const order = list.map((m, i) => ({ m, i })).sort((a, b) => MOL[b.m].rad - MOL[a.m].rad);
    for (const { m } of order) {
      const r = MOL[m].rad; let best = V3(), bestD = -Infinity;
      for (let t = 0; t < 120; t++) {
        const p = V3(C.rnd(-1, 1), C.rnd(-1, 1), C.rnd(-1, 1)); if (p.length() > 1) { t--; continue; }
        p.multiplyScalar(Math.max(0, rmax - r));
        let dmin = 9; for (const o of out) dmin = Math.min(dmin, p.distanceTo(o.p) - r - MOL[o.m].rad);
        if (dmin > 0.04) { best = p; break; } if (dmin > bestD) { bestD = dmin; best = p; }
      }
      out.push({ m, p: best, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(C.rnd(0, 6.3), C.rnd(0, 6.3), C.rnd(0, 6.3))) });
    }
    return out;
  }
  function lattice(sub) {
    const out = [], sp = 0.22, q = new THREE.Quaternion();
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) out.push({ m: sub.lat(i, j, k), p: V3((i - 1) * sp, (j - 1) * sp, (k - 1) * sp), q });
    if (sub.id === 'brass' && !out.some(p => p.m === 'Zn')) out[4].m = 'Zn';
    if (sub.id === 'brass' && !out.some(p => p.m === 'Cu')) out[5].m = 'Cu';
    if (sub.extraC) { const cs = C.shuffle([[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, -1]]).slice(0, sub.extraC); for (const [a, b, c] of cs) out.push({ m: 'Cs', p: V3(a, b, c).multiplyScalar(sp / 2), q }); }
    return out;
  }

  const samples = new Set();
  function makeSample(sub) {
    // big molecules (glucose) are drawn at a smaller scale so several fit in the bubble
    const ks = sub.lat ? 1 : Math.min(1, 0.36 / Math.max(...sub.mol.map(m => MOL[m].rad)));
    const parts = sub.lat ? lattice(sub) : scatter(sub.mol, ks);
    const g = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(ks); g.add(inner);
    const atoms = [], bonds = [], anchors = [];
    for (const pt of parts) {
      const M = MOL[pt.m];
      const anc = new THREE.Object3D(); anc.position.copy(pt.p); inner.add(anc); anchors.push({ m: pt.m, o: anc });
      if (M.clay) { const cm = new THREE.Mesh(clayG, clayMat); cm.scale.setScalar(M.rad * 0.92); cm.position.copy(pt.p); cm.quaternion.copy(pt.q); inner.add(cm); continue; }
      const base = atoms.length;
      for (const [el, x, y, z] of M.a) atoms.push({ el, p: V3(x, y, z).applyQuaternion(pt.q).add(pt.p) });
      for (const [i, j, o] of M.b || []) bonds.push([base + i, base + j, o]);
    }
    const nm = atoms.filter(a => !EL[a.el][2]), mt = atoms.filter(a => EL[a.el][2]);
    const mkAtoms = (list, mat) => {
      if (!list.length) return; const im = new THREE.InstancedMesh(sphG, mat, list.length);
      list.forEach((a, i) => { ts.setScalar(EL[a.el][0]); tm.compose(a.p, tq.identity(), ts); im.setMatrixAt(i, tm); im.setColorAt(i, tc.set(EL[a.el][1])); });
      inner.add(im);
    };
    mkAtoms(nm, atomMat); mkAtoms(mt, metalMat);
    let nb = 0; for (const b of bonds) nb += b[2] * 2;
    if (nb) {
      const im = new THREE.InstancedMesh(cylG, bondMat, nb); let n = 0;
      for (const [i, j, o] of bonds) {
        const A = atoms[i].p, B = atoms[j].p, d = B.clone().sub(A), len = d.length(); d.normalize();
        const perp = V3().crossVectors(d, Math.abs(d.z) < 0.9 ? V3(0, 0, 1) : V3(1, 0, 0)).normalize();
        const rad = o === 1 ? 0.021 : 0.014, sep = 0.034;
        tq.setFromUnitVectors(Y, d);
        for (let k = 0; k < o; k++) {
          const off = perp.clone().multiplyScalar((k - (o - 1) / 2) * sep);
          for (const [P0, el, s] of [[A, atoms[i].el, 0.25], [B, atoms[j].el, 0.75]]) {
            const mid = A.clone().lerp(B, s).add(off); ts.set(rad, len / 2, rad); tm.compose(mid, tq, ts); im.setMatrixAt(n, tm);
            im.setColorAt(n, tc.set(EL[el][1]).multiplyScalar(EL[el][1] === 0xf2f2f2 ? 0.85 : 0.8)); n++;
          }
        }
      }
      inner.add(im);
    }
    const bubMat = new THREE.ShaderMaterial({ uniforms: { uRim: { value: 1 }, uA: { value: 1 }, uCol: { value: new THREE.Color(0x7fe9ff) }, uCol2: { value: new THREE.Color(0xc0a2ff) } }, vertexShader: bubVS, fragmentShader: bubFS, transparent: true, depthWrite: false, blending: ADD });
    const bubble = new THREE.Mesh(bubG, bubMat); bubble.renderOrder = 5; g.add(bubble);
    const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: shineTex, transparent: true, opacity: 0.5, blending: ADD, depthWrite: false, rotation: 0.55 }));
    shine.scale.set(0.42, 0.21, 1); shine.position.set(-0.3, 0.42, 0.45); shine.renderOrder = 6; g.add(shine);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: 0x9ff0ff, transparent: true, opacity: 0.9, blending: ADD, depthWrite: false }));
    halo.scale.setScalar(2.2); halo.position.z = -0.05; halo.renderOrder = 4; halo.visible = false; g.add(halo);
    E.root.add(g);
    const S = { sub, parts, anchors, g, inner, bubble, bubMat, shine, halo, state: 'new', x0: 0, ph: Math.random() * 6, spin: V3(C.rnd(-0.35, 0.35), C.rnd(0.2, 0.45), C.rnd(-0.2, 0.2)), hov: 0 };
    S.A = analyse(sub, parts);
    bubble.userData.S = S; samples.add(S);
    return S;
  }
  function killSample(S) { samples.delete(S); S.g.removeFromParent(); S.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); S.bubMat.dispose(); S.halo.material.dispose(); S.shine.material.dispose(); }

  /* ---------- tweens, bursts ---------- */
  const tweens = [];
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  function tween(d, fn, done, e = ease) { const T = { t: 0, d, fn, done, e }; tweens.push(T); return T; }
  const NB = 420, bPos = new Float32Array(NB * 3), bCol = new Float32Array(NB * 3), bv = [];
  for (let i = 0; i < NB; i++) { bv.push({ v: V3(), l: 0, L: 1, c: new THREE.Color() }); bPos[i * 3 + 1] = -99; }
  const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3)); bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  const burstPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: 0.13, map: dotTex, vertexColors: true, transparent: true, blending: ADD, depthWrite: false, fog: false }));
  burstPts.frustumCulled = false; burstPts.renderOrder = 7; E.root.add(burstPts);
  let bNext = 0, bAlive = 0;
  function burst(p, col, n = 70, speed = 2.2, up = 1.2) {
    const c = new THREE.Color(col);
    for (let k = 0; k < n; k++) {
      const i = bNext; bNext = (bNext + 1) % NB; const b = bv[i];
      bPos.set([p.x, p.y, p.z], i * 3); const a = Math.random() * 6.28, z = C.rnd(-1, 1), s = speed * C.rnd(0.3, 1);
      b.v.set(Math.cos(a) * Math.sqrt(1 - z * z) * s, Math.abs(z) * s * 0.6 + up * C.rnd(0.4, 1), Math.sin(a) * Math.sqrt(1 - z * z) * s * 0.5);
      b.L = b.l = C.rnd(0.6, 1.2); b.c.copy(c).lerp(new THREE.Color(0xffffff), Math.random() * 0.5);
    }
    bAlive = 1.5;
  }
  function stepBursts(dt) {
    if (bAlive <= 0) return; bAlive -= dt;
    for (let i = 0; i < NB; i++) {
      const b = bv[i]; if (b.l <= 0) continue; b.l -= dt;
      if (b.l <= 0) { bPos[i * 3 + 1] = -99; continue; }
      b.v.y -= 2.2 * dt; b.v.multiplyScalar(1 - 1.6 * dt);
      bPos[i * 3] += b.v.x * dt; bPos[i * 3 + 1] += b.v.y * dt; bPos[i * 3 + 2] += b.v.z * dt;
      const k = b.l / b.L; bCol[i * 3] = b.c.r * k; bCol[i * 3 + 1] = b.c.g * k; bCol[i * 3 + 2] = b.c.b * k;
    }
    bGeo.attributes.position.needsUpdate = true; bGeo.attributes.color.needsUpdate = true;
  }

  /* ---------- callouts: labels pinned to the actual model, with short leader lines ---------- */
  const callouts = [];
  const lineMat = new THREE.LineBasicMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.85, depthTest: false });
  const markMat = new THREE.SpriteMaterial({ map: ringTex, color: 0xfff1b8, transparent: true, depthTest: false, blending: ADD });
  const wp = V3(), cp = V3();
  function clearCallouts() { for (const c of callouts) { c.L.remove(); if (c.line) { c.line.removeFromParent(); c.line.geometry.dispose(); } if (c.mark) c.mark.removeFromParent(); } callouts.length = 0; }
  // items: [{anchor, text, slot:'ru'|'lu'|'rd'|'ld'}], verdict html
  function showCallouts(S, items, verdict, bad) {
    clearCallouts();
    for (const it of items) {
      const right = it.slot[0] === 'r';
      const L = E.label(it.text, V3(), { cls: 'pl-call ' + (right ? 'r' : 'l') + (it.x ? ' x' : '') });
      const geo = new THREE.BufferGeometry().setFromPoints([V3(), V3()]); const line = new THREE.Line(geo, lineMat); line.renderOrder = 997; line.frustumCulled = false; E.root.add(line);
      const mark = new THREE.Sprite(markMat); mark.scale.setScalar(0.32); mark.renderOrder = 998; E.root.add(mark);
      callouts.push({ S, it, L, line, mark, pt: L.target });
    }
    if (verdict) { const L = E.label(verdict, V3(), { cls: 'pl-verdict' + (bad ? ' bad' : '') }); callouts.push({ S, L, verdict: true, pt: L.target }); }
    updCallouts();
  }
  function updCallouts() {
    for (const c of callouts) {
      const g = c.S.g, s = g.scale.x, r = R * s; g.getWorldPosition(cp);
      if (c.verdict) { c.pt.set(cp.x, cp.y + r * 1.06, cp.z); continue; }
      const sl = c.it.slot, sx = sl[0] === 'r' ? 1 : -1, sy = sl[1] === 'u' ? 0.42 : -0.5;
      c.pt.set(cp.x + sx * r * 1.2, cp.y + sy * r, cp.z + r * 0.4);
      c.it.anchor.getWorldPosition(wp);
      const pos = c.line.geometry.attributes.position; pos.setXYZ(0, wp.x, wp.y, wp.z); pos.setXYZ(1, c.pt.x, c.pt.y, c.pt.z); pos.needsUpdate = true;
      c.mark.position.copy(wp);
    }
  }
  // pick representative particles of each kind, on the side of the slot they will be labelled on
  function repAnchors(S) {
    S.g.updateMatrixWorld(true); const cen = S.g.getWorldPosition(V3());
    const slots = ['ru', 'lu', 'rd', 'ld'], used = new Set(), out = [];
    S.A.kinds.slice(0, 4).forEach((k, i) => {
      const sl = slots[i], sx = sl[0] === 'r' ? 1 : -1, sy = sl[1] === 'u' ? 1 : -1;
      let best = null, bs = -1e9;
      for (const a of S.anchors) if (a.m === k.m && !used.has(a)) { a.o.getWorldPosition(wp); const sc = (wp.x - cen.x) * sx * 1.4 + (wp.y - cen.y) * sy * 0.7 + (wp.z - cen.z) * 0.6; if (sc > bs) { bs = sc; best = a; } }
      used.add(best); out.push({ k, a: best, slot: sl });
    });
    return { out, used, cen };
  }
  function anotherOf(S, m, used, slot, cen) { const sx = slot[0] === 'r' ? 1 : -1; let best = null, bs = -1e9; for (const a of S.anchors) if (a.m === m && !used.has(a)) { a.o.getWorldPosition(wp); const sc = (wp.x - cen.x) * sx + (wp.z - cen.z) * 0.5; if (sc > bs) { bs = sc; best = a; } } return best; }
  function featureCallouts(S, mode) {
    const { out, used, cen } = repAnchors(S), items = [];
    const A = S.A, sub = S.sub;
    if (A.kinds.length === 1 && !sub.lat) {
      items.push({ anchor: out[0].a.o, text: featureText(out[0].k.m), slot: 'ru' });
      const b = anotherOf(S, out[0].k.m, used, 'lu', cen); if (b) items.push({ anchor: b.o, text: `all ${A.n} particles identical`, slot: 'lu' });
    } else if (sub.id === 'nacl') {
      items.push({ anchor: out[0].a.o, text: `${MOL[out[0].k.m].n} ${MOL[out[0].k.m].f}`, slot: 'ru' });
      items.push({ anchor: out[1].a.o, text: `${MOL[out[1].k.m].n} ${MOL[out[1].k.m].f}`, slot: 'lu' });
      items.push({ anchor: out[0].a.o, text: 'joined 1 : 1 in one crystal', slot: 'rd', x: 1 });
    } else if (A.kinds.length === 1) {
      items.push({ anchor: out[0].a.o, text: `${MOL[out[0].k.m].n} (${MOL[out[0].k.m].f})`, slot: 'ru' });
      const b = anotherOf(S, out[0].k.m, used, 'lu', cen); if (b) items.push({ anchor: b.o, text: `every atom is ${EL[MOL[out[0].k.m].els[0]][3]}`, slot: 'lu' });
    } else {
      out.forEach(({ k, a, slot }) => items.push({ anchor: a.o, text: `${k.M.n} ${k.M.f}${k.count > 1 ? ' ×' + k.count : ''}`, slot }));
    }
    return items;
  }

  /* ---------- game state ---------- */
  const st = { phase: 'brief', intro: 0, correct: 0, lives: LIVES, streak: 0, best: 0, score: 0, miss: [0, 0, 0], slow: 0, wrong: [], last: '', hold: false, sel: null, hover: null, jarHover: -1, spawnT: 0, T: 0, t0: 0, deck: [], recent: [], expl: null, quiz: 0, introWrong: 0 };
  const live = []; // samples falling / hovering / being dragged
  const INTRO = ['o2', 'h2o', 'sea'];
  const speed = () => Math.min(0.85, 0.3 + st.correct * 0.035);
  const maxLive = () => (st.correct < 4 ? 1 : st.correct < 10 ? 2 : 3);
  const interval = () => Math.max(2.4, 7 - st.correct * 0.32);
  function nextSub() {
    const force = new URLSearchParams(location.search).get('sub'); if (force && byId(force)) return byId(force); // debug: always spawn one substance
    if (!st.deck.length) { for (let b = 0; b < 3; b++) st.deck.push(...C.shuffle([0, 1, 2])); }
    const cat = st.deck.shift();
    const pool = SUBS.filter(s => s.cat === cat && !st.recent.includes(s.id));
    const s = C.pick(pool.length ? pool : SUBS.filter(s => s.cat === cat));
    st.recent.push(s.id); if (st.recent.length > 8) st.recent.shift();
    return s;
  }

  /* ---------- HUD + notebook ---------- */
  const hc = document.createElement('div'); hc.className = 'hudcard pl-hud'; hud.append(hc);
  const hearts = () => Array.from({ length: LIVES }, (_, i) => i < st.lives ? '♥' : '<span class="off">♥</span>').join('');
  function updHud() {
    if (st.phase === 'intro' || st.phase === 'brief') { hc.innerHTML = `<div class="s"><b>Guided ${Math.min(3, st.intro + 1)} / 3</b><span>learn the 3 steps</span></div>`; return; }
    const sp = Math.round((speed() - 0.3) / 0.55 * 100);
    hc.innerHTML = `<div class="h" title="Lives">${hearts()}</div><div class="sep"></div><div class="s"><b>${st.correct} / ${GOAL}</b><span>sorted</span></div><div class="s st"><b>×${st.streak}</b><span>streak</span></div><div class="s"><b>${st.score}</b><span>score</span></div><div class="sep"></div><div class="s"><span>speed</span><div class="meter"><i style="width:${10 + sp * 0.9}%"></i></div></div>`;
  }
  const legend = ['H', 'C', 'N', 'O', 'Na', 'Cl', 'Ar', 'Ne', 'Cu', 'Fe', 'Au', 'Zn'].map(e => `<span><i style="background:${EL[e][4]}"></i>${e} ${EL[e][3]}</span>`).join('') + `<span><i style="background:#8a5a34;border-radius:3px"></i>clay grain</span>`;
  C.notebook(`<h3>Particle Lab</h3>
  <p><span class="tag">4.4.2</span> Everything is made of particles. Under the particle microscope you can tell <b>pure</b> from <b>impure</b> matter.</p>
  <div class="live"></div>
  <div class="pl-defs">
  <h4>Pure substances: one substance only</h4>
  <p><span class="pl-c0">Element</span>: only <b>one kind of atom</b>. The atoms can be single (argon, Ar) or joined (oxygen, O₂). Metals like copper are elements too.</p>
  <p><span class="pl-c1">Compound</span>: <b>two or more elements chemically combined</b> in a fixed ratio. Water has identical H₂O molecules. In table salt, sodium and chloride ions repeat in a 1:1 crystal pattern.</p>
  <h4>Impure substances</h4>
  <p><span class="pl-c2">Mixture</span>: <b>two or more kinds of particle</b>, mixed but not joined (air, seawater, alloys). Mixtures can be separated by physical methods.</p></div>
  <h4>Decide in 3 steps</h4>
  <ol class="pl-steps"><li>Is there more than one <b>substance</b>? If yes → <span class="pl-c2">mixture</span>.</li><li>For one substance, inspect a molecule or a repeating crystal pattern. Count the kinds of atom.</li><li>One kind → <span class="pl-c0">element</span>. Two or more joined → <span class="pl-c1">compound</span>.</li></ol>
  <h4>Atom colour key</h4><div class="pl-leg">${legend}</div>
  <p class="src">Models are simplified: real samples contain billions of particles, and particles are much closer together in liquids and solids.</p>`);
  function updLive() {
    if (st.phase === 'intro' && st.introHtml) return C.nbLive(st.introHtml);
    const why = st.last ? `<div class="pl-why">${st.last}</div>` : '<div class="pl-why">Sort each sample before it reaches the vessels. Wrong answers and missed samples cost a life.</div>';
    C.nbLive(`<div class="pl-row"><span class="h">${hearts()}</span><span>Sorted ${st.correct}/${GOAL}</span><span>Streak ${st.streak} (best ${st.best})</span><span>Score ${st.score}</span></div>${why}`);
  }
  let lastTarget;
  const infoPlay = () => C.info('<b>Sort the glowing sample:</b> click it then click a vessel, <b>drag</b> it onto a vessel, or press <b>1</b> Element · <b>2</b> Compound · <b>3</b> Mixture. Use the 3 steps in your notebook.');

  /* ---------- interaction ---------- */
  function target() {
    if (st.hold) return null;
    const c = live.filter(s => s.state === 'fall' || s.state === 'hover');
    if (st.sel && c.includes(st.sel)) return st.sel;
    let b = null; for (const s of c) if (!b || s.g.position.y < b.g.position.y) b = s; return b;
  }
  const bubbles = () => live.filter(s => s.state === 'fall' || s.state === 'hover').map(s => s.bubble);
  function jarAt(ev) {
    const h = ev.hit(jars.map(J => J.hit)); if (h) return h.object.userData.j;
    return -1;
  }
  let drag = null;
  const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), dp = V3();
  E.on('down', ev => {
    if (st.hold || st.phase === 'end' || st.phase === 'brief') return;
    const h = ev.hit(bubbles());
    if (h) { const S = h.object.userData.S; drag = { S, px: ev.px, py: ev.py, moved: false, prev: S.state }; return; }
    const j = jarAt(ev);
    if (j >= 0) { const S = target(); if (S) sendTo(S, j); else C.toast('Wait for a sample to appear, then sort it.'); }
    else if (st.sel) { st.sel = null; }
  });
  E.on('move', ev => {
    if (!ev) return;
    if (drag && !st.hold) {
      if (!drag.moved && Math.hypot(ev.px - drag.px, ev.py - drag.py) > 6 && (drag.S.state === 'fall' || drag.S.state === 'hover')) { drag.moved = true; drag.S.state = 'drag'; st.sel = drag.S; clearCallouts(); C.sfx('pop'); }
      if (drag.moved) { zPlane.constant = -drag.S.g.position.z; if (ev.ray.intersectPlane(zPlane, dp)) { drag.S.g.position.x = C.clamp(dp.x, -4, 4); drag.S.g.position.y = C.clamp(dp.y, -1.6, 3.4); } }
      st.jarHover = drag.moved ? jarAt(ev) : -1; cv.style.cursor = 'grabbing'; return;
    }
    const h = st.hold ? null : ev.hit(bubbles()); st.hover = h ? h.object.userData.S : null;
    st.jarHover = st.hold ? -1 : jarAt(ev);
    cv.style.cursor = st.hover ? 'grab' : st.jarHover >= 0 && target() ? 'pointer' : 'default';
  });
  E.on('up', ev => {
    if (!drag) return; const d = drag; drag = null;
    if (d.S.state !== 'drag') { if (!d.moved && ev) { st.sel = d.S; C.sfx('click'); } return; }
    let j = ev ? jarAt(ev) : -1;
    if (j < 0 && d.S.g.position.y < -0.6) { let bd = 9; jars.forEach(J => { const dd = Math.abs(J.x - d.S.g.position.x); if (dd < bd && dd < 1.2) { bd = dd; j = J.j; } }); }
    if (j >= 0) { d.S.state = d.prev; sendTo(d.S, j); }
    else if (d.prev === 'hover') { d.S.state = 'fly'; const p0 = d.S.g.position.clone(); tween(0.5, k => d.S.g.position.lerpVectors(p0, V3(...HOVER), k), () => { d.S.state = 'hover'; introCallouts(d.S); }); }
    else { d.S.state = 'fall'; d.S.g.position.y = Math.max(d.S.g.position.y, MISS_Y + 0.5); d.S.x0 = d.S.g.position.x - Math.sin(st.T * 0.5 + d.S.ph) * 0.2; }
    st.jarHover = -1; cv.style.cursor = 'default';
  });

  /* ---------- sorting ---------- */
  function jarMouth(j) { return V3(JX[j], BASE_Y + 1.5, 0.1); }
  function sendTo(S, j) {
    if (!S || st.hold || !['fall', 'hover', 'drag'].includes(S.state)) return;
    const ok = S.sub.cat === j;
    S.state = 'fly'; if (st.sel === S) st.sel = null; live.splice(live.indexOf(S), 1);
    if (st.phase === 'intro') { clearCallouts(); }
    S.halo.visible = false; C.sfx('whoosh');
    const p0 = S.g.position.clone(), p2 = jarMouth(j), p1 = p0.clone().lerp(p2, 0.5); p1.y = Math.max(p0.y, p2.y) + 0.8;
    const s0 = S.g.scale.x;
    tween(0.55, k => { const a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k; S.g.position.set(p0.x * a + p1.x * b + p2.x * c, p0.y * a + p1.y * b + p2.y * c, p0.z * a + p1.z * b + p2.z * c); S.g.scale.setScalar(s0 + (0.55 - s0) * k); }, () => ok ? accept(S, j) : reject(S, j));
  }
  function nameLabel(j, html, bad) {
    const J = jars[j]; if (J.name) J.name.remove();
    const L = E.label(html, V3(JX[j], BASE_Y + 1.95, 0.3), { cls: 'pl-name ' + (bad ? 'bad' : 'good') }); J.name = L;
    C.later(() => { if (J.name === L) { L.remove(); J.name = null; } }, 2800);
  }
  function store(S, j, quiet) {
    const J = jars[j]; J.count++; redrawPlaque(j);
    J.stored.push(S); if (J.stored.length > 12) { killSample(J.stored.shift()); }
    const idx = (J.count - 1) % 12, layer = Math.floor(idx / 3), a = (idx % 3) * 2.094 + layer * 1.05;
    const slot = V3(JX[j] + Math.cos(a) * 0.26, BASE_Y + 0.62 + layer * 0.21, Math.sin(a) * 0.26 - 0.02);
    S.state = 'stored'; S.slot = slot; S.bubMat.uniforms.uA.value = 0.0; S.shine.visible = false;
    const p0 = S.g.position.clone(), s0 = S.g.scale.x;
    tween(0.45, k => { S.g.position.lerpVectors(p0, slot, k); S.g.scale.setScalar(s0 + (0.3 - s0) * k); }, null);
    J.flash = 1; J.flashCol.set(quiet ? 0xffffff : CAT[j].col);
  }
  function accept(S, j) {
    const c = CAT[j];
    burst(jarMouth(j), c.col, 80, 2.4, 1.6); C.sfx('clink'); C.sfx('good');
    let pts = 0;
    if (st.phase === 'play') {
      st.correct++; st.streak++; st.best = Math.max(st.best, st.streak);
      const quick = C.clamp((S.g.position.y - MISS_Y) / (SPAWN_Y - MISS_Y), 0, 1);
      pts = 100 + Math.min(10, st.streak - 1) * 25; st.score += pts;
      if (st.streak > 1 && st.streak % 5 === 0) { C.sfx('star'); burst(jarMouth(j), 0xffe08a, 60, 3, 2); }
    }
    nameLabel(j, `${S.sub.name}, ${S.sub.f}: <b style="color:${c.css}">${c.n.toLowerCase()}</b> ✓${pts ? `<em>+${pts}${st.streak > 1 ? ` · streak ×${st.streak}` : ''}</em>` : ''}`);
    st.last = `<b>✓ ${S.sub.name} (${S.sub.f}) → ${c.n.toLowerCase()}.</b> ${S.A.why} <i>${S.sub.fact}</i>`;
    store(S, j);
    updHud(); updLive();
    if (st.phase === 'intro') C.later(() => nextIntro(), 1600);
    else if (st.phase === 'play' && st.correct >= GOAL) win();
  }
  function reject(S, j) {
    const p = jarMouth(j); burst(p, 0xff4a4a, 60, 2, 1); C.sfx('bad');
    jars[j].flash = 1; jars[j].flashCol.set(0xff3030);
    explain(S, j);
  }
  function loseLife(S, chosen) {
    if (st.phase !== 'play') { st.introWrong++; return; }
    st.lives--; st.streak = 0; st.miss[S.sub.cat]++;
    st.wrong.push(chosen === null ? `${S.sub.name}: too slow (it is a${S.sub.cat === 0 ? 'n' : ''} ${CAT[S.sub.cat].k})` : `${S.sub.name} put in ${CAT[chosen].k} (it is a${S.sub.cat === 0 ? 'n' : ''} ${CAT[S.sub.cat].k})`);
    if (chosen === null) st.slow++;
    shake = 0.35; updHud();
  }
  function explain(S, chosen) {
    hc.style.transition = 'opacity .4s'; hc.style.opacity = '0.2';
    st.hold = true; S.state = 'expl'; st.sel = null; const i = live.indexOf(S); if (i >= 0) live.splice(i, 1);
    loseLife(S, chosen);
    const p0 = S.g.position.clone(), s0 = S.g.scale.x, q0 = S.inner.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0.5, 0));
    S.halo.visible = false;
    tween(0.75, k => { S.g.position.lerpVectors(p0, V3(...EXPL), k); S.g.scale.setScalar(s0 + (1.32 - s0) * k); S.inner.quaternion.slerpQuaternions(q0, q1, k); }, () => {
      const c = CAT[S.sub.cat];
      const head = chosen === null ? 'Too slow! It reached the vessels unsorted.' : `Not ${CAT[chosen].n.toLowerCase()}: you lose a life`;
      const items = featureCallouts(S, 'why');
      showCallouts(S, items, `<small>${st.phase === 'play' ? head : head.replace(': you lose a life', '')}</small>${S.sub.name}: ${S.A.verdict}`, true);
      const tip = chosen === null ? '' : TIP[S.sub.cat][chosen];
      st.last = `<b>✗ ${S.sub.name} (${S.sub.f}) is a${S.sub.cat === 0 ? 'n' : ''} <span class="pl-c${S.sub.cat}">${c.n.toLowerCase()}</span>.</b> ${S.A.why}${tip ? ` <b>Tip:</b> ${tip}` : ''}`;
      if (st.phase === 'intro') { st.introHtml = `<b>Let's look again.</b><div class="pl-why">${st.last}</div>`; }
      updLive();
      C.info(`<b>Why?</b> Read the labels on the model and the explanation in your notebook, then continue.`);
      const ctl = C.controls([{ t: 'Got it, continue (Space)', cls: 'go', fn: endExplain }]);
      ctl[0].el.disabled = true; st.expl = { S, ready: false };
      C.later(() => { if (st.expl && st.expl.S === S) { st.expl.ready = true; ctl[0].el.disabled = false; ctl[0].el.focus(); } }, 1400);
    });
  }
  function endExplain() {
    if (!st.expl || !st.expl.ready) return; const S = st.expl.S; st.expl = null;
    clearCallouts(); C.controls([]);
    hc.style.opacity = '';
    const j = S.sub.cat, p0 = S.g.position.clone(), p2 = jarMouth(j), s0 = S.g.scale.x;
    S.state = 'fly'; C.sfx('whoosh');
    tween(0.6, k => { S.g.position.lerpVectors(p0, p2, k); S.g.scale.setScalar(s0 + (0.55 - s0) * k); }, () => {
      store(S, j, true); nameLabel(j, `${S.sub.name}, ${S.sub.f}: <b style="color:${CAT[j].css}">${CAT[j].n.toLowerCase()}</b>`);
      if (st.phase === 'intro') { st.hold = false; C.later(() => nextIntro(), 1200); return; }
      if (st.lives <= 0) { st.phase = 'end'; C.later(lose, 900); return; }
      st.hold = false; st.spawnT = Math.min(st.spawnT, 1.2); infoPlay();
    });
  }
  function miss(S) { burst(S.g.position, 0xff6a5a, 50, 1.6, 0.6); C.sfx('thud'); explain(S, null); }

  /* ---------- spawning ---------- */
  function spawn(sub, x) {
    const S = makeSample(sub);
    if (x === undefined) { const others = live.map(s => s.g.position.x); let bx = 0, bd = -1; for (let t = 0; t < 12; t++) { const cx = C.rnd(-2.6, 2.6), d = others.length ? Math.min(...others.map(o => Math.abs(o - cx))) : 9; if (d > bd) { bd = d; bx = cx; } } x = bx; }
    S.x0 = x; S.g.position.set(x, SPAWN_Y, 0); S.state = 'fall'; live.push(S); return S;
  }

  /* ---------- intro (guided) ---------- */
  function introCallouts(S) {
    if (st.phase !== 'intro' || S.state !== 'hover') return;
    showCallouts(S, featureCallouts(S, 'intro'), null);
  }
  function nextIntro() {
    if (st.intro >= INTRO.length) return startPlay();
    const idx = st.intro, sub = byId(INTRO[idx]), S = makeSample(sub);
    S.g.position.set(0, SPAWN_Y, 0); S.state = 'fly'; live.push(S); updHud();
    const A = S.A;
    const step = (n, q, a) => `<div class="pl-step" data-s="${n}"><b>Step ${n}.</b> ${q} <b>→</b> ${a}</div>`;
    st.introHtml = `<b>Guided sample ${idx + 1} of 3: ${sub.name}</b>` +
      step(1, 'Are all the particles identical?', A.step1) +
      step(2, 'Look inside one particle. How many kinds of atom?', A.step2) +
      step(3, 'Decide.', ['One kind of atom, so which vessel?', 'Identical particles, different atoms joined: which vessel?', 'More than one kind of particle: which vessel?'][sub.cat]);
    updLive();
    C.info(`<b>Guided sample ${idx + 1} of 3.</b> Follow the steps in your notebook, then <b>drag</b> the sample onto a vessel, click it then a vessel, or press <b>1</b>, <b>2</b> or <b>3</b>.`);
    tween(2.0, k => { S.g.position.set(HOVER[0], SPAWN_Y + (HOVER[1] - SPAWN_Y) * k, HOVER[2] * k); S.g.scale.setScalar(1 + 0.3 * k); }, () => {
      S.state = 'hover'; introCallouts(S);
      [1, 2, 3].forEach(n => C.later(() => { const el = document.querySelector(`#nb .pl-step[data-s="${n}"]`); if (el) el.classList.add('on'); st.introHtml = document.querySelector('#nb .live') ? document.querySelector('#nb .live').innerHTML : st.introHtml; }, 200 + (n - 1) * 1300));
    });
    st.intro++;
  }
  function startPlay(skipBrief) {
    const go = () => { st.phase = 'play'; st.hold = false; st.introHtml = ''; st.last = ''; st.spawnT = 0.5; st.t0 = st.T; updHud(); updLive(); infoPlay(); C.controls([]); };
    if (skipBrief) return go();
    st.phase = 'brief';
    C.briefing('Timed round', `<p>Nice work. Now the samples drop by themselves and get <b>faster</b>, with up to three at once later on.</p>
      <p><b>Goal:</b> sort <b>${GOAL} samples correctly</b>. You have <b>3 lives</b>: a wrong vessel or a sample that reaches the vessels unsorted costs one.</p>
      <p>The <b>glowing ring</b> shows which sample the 1 / 2 / 3 keys will send. Click another sample to pick it instead. Correct answers in a row build a <b>streak bonus</b>.</p>
      <p>Don't guess: use the 3 steps. After the round there is a 2-question check.</p>`, 'Start the timed round', go);
  }

  /* ---------- end ---------- */
  function win() {
    st.phase = 'end'; st.hold = true;
    for (const S of live.slice()) { burst(S.g.position, 0x9ff0ff, 30, 1.2, 0.5); live.splice(live.indexOf(S), 1); killSample(S); }
    jars.forEach((J, i) => C.later(() => { burst(jarMouth(i), CAT[i].col, 90, 3, 2.2); J.flash = 1; J.flashCol.set(CAT[i].col); C.sfx('clink'); }, 200 + i * 250));
    C.info('<b>Round complete!</b> One last check…'); C.controls([]);
    C.later(quiz, 1900);
  }
  function quiz() {
    const Q = {
      mix: ['Seawater is mostly water. Why is it classified as a <b>mixture</b>?', ['It has more than one kind of particle (water molecules, sodium ions and chloride ions) mixed but not joined', 'Because it is a liquid', 'Because each water molecule contains two kinds of atom', 'Because salt is an element'], 'Count the kinds of particle: water molecules AND sodium and chloride ions. More than one kind = mixture. That is why salt can be separated from seawater by evaporation.'],
      el: ['Oxygen gas is made of O₂ particles: two atoms chemically joined. Why is it still an <b>element</b>?', ['Both atoms are oxygen: there is only one kind of atom', 'Because it is a gas', 'Any two joined atoms make an element', 'Because it has exactly two atoms'], 'An element contains only one kind of atom. Atoms of the SAME element can be joined (O₂, N₂, O₃) and it is still an element.'],
      comp: ['One jar holds H₂ and O₂ particles. Another holds only H₂O particles. Which statement is right?', ['The H₂O jar is a compound (H and O joined in every particle); the H₂ + O₂ jar is a mixture of two elements', 'Both jars are compounds because both contain hydrogen and oxygen', 'Both jars are mixtures', 'The H₂ + O₂ jar is a compound because it has two kinds of atom'], 'Same atoms, different arrangement: in H₂O the different atoms are chemically joined in every particle (compound). In the H₂ + O₂ jar they are in separate particles (mixture).']
    };
    // ask first about the category the student found hardest
    const order = [['mix', st.miss[2]], ['el', st.miss[0]], ['comp', st.miss[1]]].sort((a, b) => b[1] - a[1]);
    let pick = order.map(o => o[0]).slice(0, 2); if (!order[0][1]) pick = ['mix', 'el'];
    const qs = pick.map(k => Q[k]);
    C.chain(qs, n => { st.quiz = n; done(pick, n); });
  }
  function done(pick, n) {
    const stars = C.clamp(st.lives - (2 - n), 1, 3);
    const mins = Math.max(1, Math.round((st.T - st.t0) / 60));
    const QN = { mix: 'why seawater is a mixture', el: 'why O₂ is an element', comp: 'H₂O compound vs H₂ + O₂ mixture' };
    C.setLog('sort', [
      `Guided intro: sorted 3 example samples (oxygen gas, pure water, seawater)${st.introWrong ? ` with ${st.introWrong} wrong first try` : ' all correct first try'}.`,
      `Timed round: ${st.correct}/${GOAL} correct in about ${mins} min, ${st.lives} of 3 lives left, best streak ${st.best}, score ${st.score}.`,
      `Mistakes by category: elements ${st.miss[0]}, compounds ${st.miss[1]}, mixtures ${st.miss[2]} (${st.slow} too slow).`,
      ...(st.wrong.length ? ['Mistakes: ' + st.wrong.slice(0, 6).join('; ') + '.'] : []),
      `Check questions: ${n}/2 (${pick.map(k => QN[k]).join('; ')}).`
    ]);
    C.finish('sort', stars, 'Particle Lab cleared!', `You sorted ${GOAL} samples with ${3 - st.lives} life${3 - st.lives === 1 ? '' : 's'} lost and scored ${n}/2 on the check.<br><br><b>Elements</b> (one kind of atom) and <b>compounds</b> (different elements chemically combined in fixed proportions) are <b>pure substances</b>. <b>Mixtures</b> contain more than one kind of particle, so they are <b>impure</b>. Because the particles in a mixture are not joined, mixtures can be separated by physical methods: that is your job in the Field Lab.`);
  }
  function lose() {
    const worst = st.miss.indexOf(Math.max(...st.miss));
    C.setLog('sort', [`Timed round: ran out of lives after ${st.correct}/${GOAL} correct. Mistakes: elements ${st.miss[0]}, compounds ${st.miss[1]}, mixtures ${st.miss[2]}.`]);
    C.fail('sort', 'Out of lives!', `You sorted ${st.correct} of ${GOAL}. Most trouble with <b>${CAT[worst].n.toLowerCase()}s</b>.<br><br>Use the 3 steps every time:<br>1. More than one substance? Yes → <b>mixture</b>.<br>2. For one substance, look at its molecule or crystal pattern and count the <b>colours of atom</b>.<br>3. One kind → <b>element</b> (even if the atoms are joined, like O₂). Different atoms joined → <b>compound</b>.<br><br>Sort early while samples are high up: you get time to think.`);
  }

  /* ---------- frame loop ---------- */
  let shake = 0;
  const camBase = E.camera.position.clone();
  const TS = +(new URLSearchParams(location.search).get('ts') || 1); // debug time-scale for slow headless renders
  E.onFrame((dt, t) => {
    dt *= TS; st.T += dt;
    // background life
    for (const b of bokeh) { for (let i = 0; i < b.n; i++) { b.pos[i * 3 + 1] += b.seed[i * 2 + 1] * dt; b.pos[i * 3] += Math.sin(t * 0.3 + b.seed[i * 2]) * 0.02 * dt; if (b.pos[i * 3 + 1] > 6.5) b.pos[i * 3 + 1] = -4; } b.pts.geometry.attributes.position.needsUpdate = true; }
    shafts.forEach(m => { m.material.opacity = 0.05 + 0.03 * Math.sin(t * 0.4 + m.userData.ph); m.rotation.z += Math.sin(t * 0.2 + m.userData.ph) * 0.0005; });
    if (shake > 0) { shake -= dt; const a = shake * 0.12; E.camera.position.set(camBase.x + C.rnd(-a, a), camBase.y + C.rnd(-a, a), camBase.z); if (shake <= 0) E.camera.position.copy(camBase); }
    placeVig();
    // tweens
    for (let i = tweens.length - 1; i >= 0; i--) { const T = tweens[i]; T.t += dt; const k = Math.min(1, T.t / T.d); T.fn(T.e(k)); if (k >= 1) { tweens.splice(i, 1); if (T.done) T.done(); } }
    // spawning + falling
    if (st.phase === 'play' && !st.hold) {
      st.spawnT -= dt;
      const falling = live.filter(s => s.state === 'fall' || s.state === 'drag').length;
      if (falling < maxLive() && (st.spawnT <= 0 || falling === 0) && st.correct + falling < GOAL + 2) { spawn(nextSub()); st.spawnT = interval(); }
      const v = speed();
      for (const S of live.slice()) {
        if (S.state !== 'fall') continue;
        S.g.position.y -= v * dt; S.g.position.x = S.x0 + Math.sin(st.T * 0.5 + S.ph) * 0.2;
        if (S.g.position.y < MISS_Y) miss(S);
      }
    }
    const focused = target();
    if (st.phase === 'play' && focused !== lastTarget) {
      lastTarget = focused;
      if (focused) C.info('<b>Glowing sample:</b> ' + focused.sub.name + ' · ' + focused.sub.f + '. &nbsp; <b>1</b> Element · <b>2</b> Compound · <b>3</b> Mixture');
      else infoPlay();
    }
    // per-sample animation
    const tgt = target();
    for (const S of samples) {
      if (S.state === 'stored') { S.inner.rotation.y += dt * 0.3; S.g.position.y = S.slot.y + Math.sin(t * 1.2 + S.ph) * 0.02; continue; }
      if (S.state === 'fall' || S.state === 'fly' || S.state === 'drag') { S.inner.rotation.x += S.spin.x * dt; S.inner.rotation.y += S.spin.y * dt; S.inner.rotation.z += S.spin.z * dt; }
      if (S.state === 'hover') { S.inner.rotation.y += dt * 0.12; S.g.position.y = HOVER[1] + Math.sin(t * 1.1) * 0.04; }
      const hov = st.hover === S || (drag && drag.S === S);
      S.hov += ((hov ? 1 : 0) - S.hov) * Math.min(1, dt * 10);
      S.bubMat.uniforms.uRim.value = 1 + S.hov * 0.9 + (S === tgt ? 0.3 : 0);
      const isT = S === tgt && !st.hold;
      S.halo.visible = isT;
      if (isT) { const sel = st.sel === S || S.state === 'drag'; S.halo.material.color.set(sel ? 0xffa64a : 0x8ff0ff); S.halo.scale.setScalar(2.15 + Math.sin(t * 4) * 0.08 + (sel ? 0.1 : 0)); S.halo.material.opacity = 0.75 + Math.sin(t * 4) * 0.2; }
    }
    // jars
    for (const J of jars) {
      const hv = (st.jarHover === J.j && (drag || target())) ? 1 : 0; J.hov += (hv - J.hov) * Math.min(1, dt * 10);
      J.flash = Math.max(0, J.flash - dt * 1.4);
      J.ringMat.color.copy(J.base).lerp(J.flashCol, J.flash).multiplyScalar(1 + J.hov * 1.2 + J.flash);
      J.mouthMat.opacity = 0.22 + J.hov * 0.4 + J.flash * 0.5 + Math.sin(t * 2 + J.j) * 0.04;
      J.pl.intensity = (HQ ? 5 : 4) * (1 + J.hov * 1.2 + J.flash * 1.5);
      J.pl.color.copy(J.base).lerp(J.flashCol, J.flash);
    }
    stepBursts(dt);
    if (callouts.length) updCallouts();
  });

  /* ---------- keyboard ---------- */
  function key(k) {
    if (st.expl && (k === ' ' || k === 'Enter')) return endExplain();
    if (st.hold) return;
    if (k === '1' || k === '2' || k === '3') { const S = target(); if (S) sendTo(S, +k - 1); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Tab') {
      const c = live.filter(s => s.state === 'fall' || s.state === 'hover').sort((a, b) => a.g.position.x - b.g.position.x); if (c.length < 2) return;
      const cur = c.indexOf(target()); st.sel = c[(cur + (k === 'ArrowLeft' ? c.length - 1 : 1)) % c.length]; C.sfx('click');
    }
    if (k === 'Escape') st.sel = null;
  }

  /* ---------- start ---------- */
  updHud(); updLive();
  // debug / test hook: ?level=sort&test=1&state=intro|play|expl|win|lose
  const DBG = new URLSearchParams(location.search).get('state');
  if (/[?&]test=1/.test(location.search)) window.__sort = { st, target, live, makeSample, killSample, SUBS }; // test hook for automated play-throughs
  const whenTarget = fn => { const S = target(); if (S && S.g.position.y < 2.6) fn(S); else C.later(() => whenTarget(fn), 300); };
  if (DBG === 'play' || DBG === 'expl') {
    st.intro = 3; startPlay(true);
    if (DBG === 'expl') whenTarget(S => sendTo(S, (S.sub.cat + 1) % 3));
  } else if (DBG === 'win') {
    st.intro = 3; startPlay(true); st.correct = GOAL - 1; st.streak = 6; st.best = 6; st.score = 2100; st.lives = 2; st.miss = [0, 0, 1]; st.wrong = ['Seawater put in compound (it is a mixture)'];
    updHud(); updLive();
    whenTarget(S => sendTo(S, S.sub.cat));
  } else if (DBG === 'lose') {
    st.intro = 3; startPlay(true); st.correct = 5; st.lives = 1; updHud(); updLive();
    whenTarget(S => sendTo(S, (S.sub.cat + 1) % 3));
    const tryEnd = () => { if (st.expl && st.expl.ready) endExplain(); else C.later(tryEnd, 300); }; C.later(tryEnd, 1500);
  }
  if (DBG && /[?&]auto=1/.test(location.search)) { // auto-answer dialogs so headless tests reach the finish screen
    const iv = setInterval(() => {
      if (!document.body.contains(cv)) return clearInterval(iv);
      const d = document.querySelector('#modal.on .dlg'); if (!d || d.querySelector('.stars')) return;
      const r = d.querySelector('.c1[data-i="0"]:not([disabled])'); if (r) return r.click();
      const n = d.querySelector('.nx .btn.go'); if (n && !d.querySelector('#again')) n.click();
    }, 400);
  }
  if (DBG === 'play' || DBG === 'expl' || DBG === 'win' || DBG === 'lose') {} else if (DBG === 'intro') {
    st.phase = 'intro'; nextIntro();
  } else {
    C.info('Read the briefing to begin.');
    C.briefing('Particle Lab', `<p>Welcome to the council lab's <b>particle microscope</b>. Before we clean up Gumtree Creek, you need to know what you're dealing with: is a sample a <b>pure substance</b> or an <b>impure</b> mixture?</p>
      <p>Each sample appears as its <b>particles</b> (atoms are colour-coded: see the key in your notebook). Sort each one into the right vessel: <b>Element</b>, <b>Compound</b> or <b>Mixture</b>.</p>
      <p><b>How:</b> drag a sample onto a vessel, or click it then click a vessel, or press <b>1</b>, <b>2</b>, <b>3</b>.</p>
      <p>First, <b>3 guided samples</b> show you how to decide. Then the <b>timed round</b>: ${GOAL} correct to win, 3 lives.</p>`, 'Show me the first sample', () => { st.phase = 'intro'; nextIntro(); });
  }

  return {
    key,
    exit() { if (window.__sort && window.__sort.st === st) delete window.__sort; clearCallouts(); css.remove(); cv.style.cursor = ''; E.controls.enabled = true; E.camera.position.copy(camBase); }
  };
}
