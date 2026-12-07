// Field Lab (4.4.3, 4.4.4): separate a creek-water mixture on a 3D lab bench.
// Order: sieve -> separating funnel -> filter -> magnet on dried residue -> evaporate. Chromatography is a distractor.
import { makeKit } from './lab-kit.js';
import { makeModels } from './lab-models.js';

const ORDER = ['sieve', 'funnel', 'filter', 'magnet', 'evap'];
const START = { gravel: 25, oil: 60, water: 120, sand: 15, iron: 5, salt: 10 };
const EQUIP = {
  sieve: { n: 'Sieve', p: 'particle size (big solids)' },
  funnel: { n: 'Separating funnel', p: 'density + immiscibility' },
  filter: { n: 'Filter funnel + paper', p: 'particle size (insoluble solids)' },
  magnet: { n: 'Magnet', p: 'magnetism' },
  evap: { n: 'Evaporating basin + Bunsen', p: 'boiling point (solute vs solvent)' },
  chrom: { n: 'Chromatography paper', p: 'solubility of dyes' }
};
// what goes wrong if this tool is picked now (step = index of the correct next tool)
function why(k, step) {
  const ix = ORDER.indexOf(k);
  if (k === 'chrom') return 'Chromatography separates <b>coloured dyes</b> that dissolve in a solvent by how far they travel up paper. Our mixture has no dyes to separate, and it would take forever for a 200 mL sample. Not useful here.';
  if (ix < step) return EQUIP[k].n + ' has already done its job.';
  const msgs = {
    funnel: 'The gravel and leaves are still in the mixture. They jam the narrow tap of the separating funnel and block it. Remove the big pieces first.',
    filter: step === 0 ? 'Gravel and leaves would tear and clog the filter paper straight away. Sieve out the big solids first.' : 'The oil layer would coat the filter paper and seal its pores, so water can\'t drain through. Remove the oil first.',
    magnet: 'The iron filings are mixed through wet mud. The magnet would come out coated in mud and water. Filter and dry the solid residue first, then use the magnet.',
    evap: 'Boiling now would bake all the mud, oil and iron into a crusty mess with the salt, and hot oil can spit and catch fire. Evaporate only the clear filtrate, last.',
    sieve: ''
  };
  return msgs[k] || 'That step needs to come later.';
}

export default { async enter({ E, THREE, C, hud }) {
  const kit = makeKit(E), models = makeModels(E, kit);
  const P = new URLSearchParams(location.search), DBG = P.get('state');

  E.lights({ sun: [1.2, 2.2, 1.4], sunI: 2.4, shadow: E.q === 'high' ? 1 : 0, fill: 0.6 });
  E.root.add(models.room());
  const water = kit.liq(0x4aa8dd), oil = kit.liq(0xd99a1a), mud = kit.liq(0x6b4f2a), murky = kit.liq(0x5d6f3a), saltw = kit.liq(0x5ab4e0);
  const rigs = new THREE.Group(); E.root.add(rigs);
  const S = { step: 0, mistakes: 0, quiz: 0, qn: 0, q: {}, rec: {}, log: [], stLog: [] };
  const SP = P.get('auto') ? 40 : 1;
  let update = null; E.onFrame((dt, t) => { if (SP === 1 && update) update(Math.min(dt, 0.1), t); });
  if (SP > 1) { const iv2 = setInterval(() => { if (!document.body.contains(card)) return clearInterval(iv2); if (document.querySelector('#modal.on')) return; for (let i = 0; i < 20 && update; i++) update(0.05, performance.now() / 1000); }, 50); }
  const card = document.createElement('div'); card.className = 'hudcard'; card.style.cssText = 'left:12px;top:12px;min-width:190px'; hud.append(card);
  const showCard = () => { card.innerHTML = `<b>Field Lab</b><br>Step ${Math.min(S.step + 1, 5)} / 5 · Mistakes: ${S.mistakes}<div class="meter"><i style="width:${S.step * 20}%"></i></div>`; };
  const clearRig = () => { rigs.children.slice().forEach(c => rigs.remove(c)); LBL.forEach(l => l.remove()); LBL.length = 0; };
  const LBL = [];
  const notebookShell = (h) => C.notebook(h + '<div class="live"></div>');

  /* ================= SHELF: choose the next tool ================= */
  function shelf() {
    clearRig(); update = null; showCard();
    const g = new THREE.Group(); rigs.add(g);
    // the mixture beaker, centre stage
    const mix = models.beaker({ ml: 600 }); mix.place(0, 0, 0.02); g.add(mix.pivot);
    const layers = [];
    if (S.step <= 2) layers.push({ ml: S.step <= 1 ? 120 : 0, mat: S.step === 0 ? mud : mud });
    if (S.step <= 1) layers.push({ ml: 60, mat: oil });
    if (S.step === 2) layers[0] = { ml: 120, mat: mud };
    if (S.step >= 3) layers.push({ ml: S.step === 3 ? 115 : 0, mat: saltw });
    mix.liquid.set(layers.filter(l => l.ml > 0), 0);
    if (S.step === 0) { const gr = E.grains(30, new THREE.DodecahedronGeometry(0.006, 0), E.M.matte(0x7a7468)); g.add(gr.mesh); for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 0.03 * Math.sqrt(i / 30); gr.set(i, r * Math.cos(a), 0.008, 0.02 + r * Math.sin(a), 0.8 + Math.random() * .6, a, i, 0); } gr.commit(); }
    // equipment line-up
    const items = [
      ['sieve', () => { const s = models.sieve(); s.group.position.y = 0.05; return s.group; }, -0.34],
      ['funnel', () => { const s = models.sepFunnel(); s.group.position.y = 0.11; s.group.scale.setScalar(.8); return s.group; }, -0.2],
      ['filter', () => { const s = models.filterFunnel(); s.group.position.y = 0.09; return s.group; }, 0.16],
      ['magnet', () => models.magnet().group, 0.27],
      ['evap', () => models.basin().group, 0.38],
      ['chrom', () => models.chrom().group, 0.5]
    ];
    const hits = [];
    items.forEach(([k, mk, x], ii) => {
      const o = mk(), w = new THREE.Group(); w.add(o); w.position.set(x, 0, -0.06); w.userData.k = k; g.add(w); hits.push(w);
      const lb = E.label(EQUIP[k].n, w, { cls: 'click', off: [0, ii % 2 ? -0.045 : -0.005, 0.09], onClick: () => pick(k) }); LBL.push(lb);
    });
    E.view([0.08, 0.42, 0.95], [0.08, 0.08, 0], { min: 0.5, max: 1.6 });
    let hov = null;
    E.on('move', ev => { if (S.mode !== 'shelf') return; const h = ev.hit(hits); let w = h && h.object; while (w && !w.userData.k) w = w.parent; if (w !== hov) { if (hov) kit.highlight(hov, false); hov = w; if (hov) kit.highlight(hov, true); } });
    E.on('down', ev => { if (S.mode !== 'shelf') return; const h = ev.hit(hits); let w = h && h.object; while (w && !w.userData.k) w = w.parent; if (w) pick(w.userData.k); });
    S.mode = 'shelf';
    const left = ['Gravel and leaves', 'Oil layer', 'Mud/sand + iron filings', 'Iron filings (in dry residue)', 'Dissolved salt'].slice(S.step);
    notebookShell(`<h3>What's left in the beaker?</h3><p>Your creek sample is a <b>mixture</b>: each part keeps its own properties, so we can use a <b>different property</b> to pull out each part.</p>
      <ul>${left.map(x => `<li>${x}</li>`).join('')}</ul><p><b>Rule of thumb:</b> remove the biggest, easiest things first, and leave the dissolved substance until last. Each tool uses one property:</p>
      <ul>${Object.values(EQUIP).map(e => `<li><b>${e.n}</b>: ${e.p}</li>`).join('')}</ul>`);
    C.nbLive(`Step ${S.step + 1} of 5 · mistakes so far: ${S.mistakes}`);
    C.info(`<b>Field Lab</b> &nbsp; Click the piece of equipment you should use <b>next</b> (or press 1-6).`);
    C.controls(items.map(([k], i) => ({ t: (i + 1) + ' ' + EQUIP[k].n, fn: () => pick(k) })));
  }
  function pick(k) {
    if (S.mode !== 'shelf') return;
    if (k === ORDER[S.step]) { C.sfx('good'); S.mode = 'station'; station(k); return; }
    S.mistakes++; C.sfx('bad'); showCard();
    S.log.push(`Chose ${EQUIP[k].n} at step ${S.step + 1} (wrong order)`);
    notebookShell(`<h3>Not yet: ${EQUIP[k].n}</h3><p class="no">${why(k, S.step)}</p><p>Think: which part of what's left can be removed by its <b>size</b>, <b>density</b>, <b>magnetism</b> or <b>boiling point</b> right now?</p>`);
    C.nbLive(`Mistakes: ${S.mistakes}. Pick again.`);
    C.toast('Wrong order. Read the notebook to see why.', 'bad');
  }

  /* ================= STATIONS ================= */
  const QS = {
    sieve: ['Why do gravel and leaves stay in the sieve?', ['Their pieces are bigger than the holes in the mesh', 'They are denser than water', 'They are magnetic'], 'Sieving separates by particle size: water, oil, mud and salt particles are small enough to pass through the holes.'],
    funnel: ['Why does the water drain out before the oil?', ['Water is denser, so it forms the lower layer by the tap', 'Water particles are bigger', 'Oil dissolves in water'], 'Oil and water are immiscible (they don\'t mix). The denser water sinks to the bottom, next to the tap.'],
    filter: ['Why does the salt pass through the filter paper?', ['It is dissolved: salt particles are spread between water particles, far smaller than the pores', 'Salt is magnetic', 'The paper is too big'], 'A dissolved solute is broken into tiny particles mixed among the water particles, so it passes through with the filtrate. Sand grains are too big.'],
    magnet: ['Why does the magnet pick up iron but not sand?', ['Iron is a magnetic material; sand is not', 'Iron is lighter than sand', 'Sand is dissolved'], 'Magnetic separation uses the property of magnetism. Only iron, nickel, cobalt (and some of their alloys) are attracted.'],
    evap: ['What happens to the water during evaporation?', ['It turns into water vapour and leaves; the salt stays behind', 'It becomes salt', 'It is destroyed by heat'], 'Water has a much lower boiling point than salt, so the water particles escape as vapour while the salt particles stay as crystals.']
  };
  const NB = {
    sieve: `<h3>1 · Sieving</h3><p><b>Property used:</b> particle size.</p><p>The mesh holes are about 2 mm wide. Water, oil, mud and dissolved salt particles are far smaller, so they pass straight through. Gravel and leaf pieces are bigger than the holes and are trapped.</p><p><b>Skill:</b> hold <b>Pour</b>. Pour too fast and the sample splashes over the side of the sieve (lost sample). Keep the pour rate at 20 mL/s or less.</p><p><b>Real world:</b> trash racks and screens at the start of a sewage or water treatment plant.</p>`,
    funnel: `<h3>2 · Separating funnel</h3><p><b>Property used:</b> density, and the fact that oil and water are <b>immiscible</b> (don't mix).</p><p>Oil particles are not attracted to water particles, so they stay together in a separate layer. Oil is less dense, so it floats; the denser muddy water forms the bottom layer beside the tap.</p><p><b>Skill:</b> hold <b>Open tap</b> to drain the lower layer and <b>let go at the interface</b>. Stop too early = water left behind; too late = oil in your beaker.</p><p><b>Real world:</b> oil-water separators in carpark drains.</p>`,
    filter: `<h3>3 · Filtration</h3><p><b>Property used:</b> particle size (insoluble vs dissolved).</p><p>Filter paper is a mat of fibres with tiny pores. Sand and mud grains are bigger than the pores, so they stay on the paper as the <b>residue</b>. Water and the <b>dissolved</b> salt particles fit through and become the <b>filtrate</b>.</p><p><b>Skill:</b> hold <b>Pour</b>. The paper cone holds 25 mL and drains about 12 mL/s. Pour faster than it drains and the cone overflows, letting mud bypass the paper.</p>`,
    magnet: `<h3>4 · Magnetic separation</h3><p><b>Property used:</b> magnetism.</p><p>The residue has dried into sand with grey iron filings mixed through. Iron is attracted to a magnet; sand is not. The magnet sits inside a zip-lock bag so the filings can be released by pulling the magnet out.</p><p><b>Skill:</b> drag the magnet over the tray (or use the arrow keys) to sweep up the filings. Hold <b>Lower magnet</b> close to the tray to grab them. Collect at least 80%.</p><p><b>Real world:</b> scrapyards and recycling plants use giant electromagnets to separate steel.</p>`,
    evap: `<h3>5 · Evaporation</h3><p><b>Property used:</b> boiling point.</p><p>Heating gives the water particles more energy; they escape from the surface as water vapour (evaporation happens below 100 °C too, which is how salt pans work; heating just speeds it up; 100 °C is water's boiling point). Salt particles need far more energy (salt boils at 1413 °C) so they stay, and crystals form as the water disappears.</p><p><b>Skill:</b> set the <b>gas</b> and hold <b>Heat</b>. A gentle flame is slow but safe. A roaring flame makes the last bit of liquid <b>spit</b>, throwing salty droplets out of the basin. Turn down the heat when the liquid gets low!</p><p><b>Real world:</b> salt pans and some desalination plants.</p>`
  };

  function station(k) {
    S.autoTick = null; clearRig(); showCard(); S.mode = 'station';
    const g = new THREE.Group(); rigs.add(g);
    notebookShell(NB[k]);
    let st = { moved: 0, done: false, rate: 0, hold: false, spill: 0 };
    const finishStation = (quality, line, rec) => {
      if (st.done) return; st.done = true; C.noise(0); update = null;
      if (quality < 0.6) {
        S.log.push(`${EQUIP[k].n}: quality ${Math.round(quality * 100)}% (redo)`);
        C.toast(`Only ${Math.round(quality * 100)}% quality. Redo this step more carefully.`, 'bad');
        C.later(() => station(k), 1400); return;
      }
      Object.assign(S.rec, rec); S.stLog.push(line); C.sfx('good');
      const q = QS[k]; S.qn++;
      C.ask(q[0], q[1], 0, q[2], ok => { if (ok) S.quiz++; S.step++; if (S.step >= 5) end(); else shelf(); });
    };
    const beakerAt = (x, y, z, ml = 600) => { const b = models.beaker({ ml }); b.place(x, y, z); g.add(b.pivot); return b; };

    if (k === 'sieve') {
      const src = beakerAt(-0.12, 0.16, 0);
      const sv = models.sieve(); sv.group.position.set(0, 0.165, 0); g.add(sv.group);
      const rcv = beakerAt(0, 0, 0, 600); rcv.pivot.scale.setScalar(1.35); rcv.place(0, 0, 0);
      const stand = models.retortStand(0.4); g.add(stand.group); stand.group.position.x = -0.12;
      const gr = E.grains(40, new THREE.DodecahedronGeometry(0.006, 0), E.M.matte(0x7a7468)); g.add(gr.mesh);
      const lf = E.grains(10, new THREE.CircleGeometry(0.008, 6), E.M.matte(0x5a7a2a)); g.add(lf.mesh);
      const stream = kit.Stream ? null : null;
      const strm = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 8), mud); strm.position.set(-0.066, 0.2, 0); strm.visible = false; g.add(strm);
      E.view([0.05, 0.42, 0.62], [-0.02, 0.15, 0], { min: 0.35, max: 1.2 });
      let rate = 15;
      C.controls([{ t: 'Pour rate', range: v => rate = v, min: 5, max: 40, v: rate, u: ' mL/s' }, { t: 'Hold to pour', cls: 'go', hold: b => st.hold = b }]);
      C.info('<b>Step 1 · Sieve</b> &nbsp; Hold <b>Hold to pour</b> (or Space). Keep the rate sensible so nothing splashes over.');
      const draw = () => {
        const left = 180 - st.moved;
        src.liquid.set([{ ml: left * 2 / 3, mat: mud }, { ml: left / 3, mat: oil }], st.hold ? -1.2 : 0);
        src.pivot.rotation.z = st.hold ? -1.1 : 0;
        rcv.liquid.set([{ ml: (st.moved - st.spill) * 2 / 3, mat: mud }, { ml: (st.moved - st.spill) / 3, mat: oil }], 0);
        const n = Math.floor(40 * Math.min(1, st.moved / 120));
        gr.count = n; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i / 40); gr.set(i, r * Math.cos(a), 0.165 + sv.floor(r * Math.cos(a), r * Math.sin(a)) + 0.005, r * Math.sin(a), 1, a, i, 0); } gr.commit();
        lf.count = Math.floor(10 * Math.min(1, st.moved / 120)); for (let i = 0; i < lf.count; i++) { const a = i * 1.7, r = 0.035; lf.set(i, r * Math.cos(a), 0.165 + sv.floor(r * Math.cos(a), r * Math.sin(a)) + 0.012, r * Math.sin(a), 1, -Math.PI / 2 + 0.3, a, 0); } lf.commit();
        const rec = Math.round(START.gravel * Math.min(1, st.moved / 180));
        C.nbLive(`Poured: <b>${Math.round(st.moved)} / 180 mL</b> · Splashed out: <b>${st.spill.toFixed(1)} mL</b><br>Gravel + leaves caught: <b>${rec} g</b> of ${START.gravel} g`);
      };
      let acc = 0;
      update = (dt) => {
        if (st.hold && st.moved < 180) { const d = Math.min(dt * rate, 180 - st.moved); st.moved += d; if (rate > 20) st.spill += d * (rate - 20) / 30; C.noise(500 + rate * 10); } else C.noise(0);
        strm.visible = st.hold && st.moved < 180;
        acc += dt; if (acc > 0.08) { acc = 0; draw(); }
        if (st.moved >= 180) { const qy = Math.max(0, 1 - st.spill / 60); finishStation(qy, `Sieve: caught ${START.gravel} g gravel/leaves, ${st.spill.toFixed(1)} mL splashed (${Math.round(qy * 100)}%)`, { gravel: START.gravel * qy, liquidKeep: qy }); }
      };
      S.autoTick = () => st.hold = true; S.keyHold = b => st.hold = b; draw();
      if (DBG === 'sieve-done') st.moved = 179;
    }

    if (k === 'funnel') {
      const stand = models.retortStand(0.49); g.add(stand.group);
      const sf = models.sepFunnel(); sf.group.position.y = 0.25; g.add(sf.group);
      g.add(models.ringClamp(0.043, 0.27, 0));
      const rcv = beakerAt(0, 0, 0, 250);
      const strm = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.12, 10), mud); strm.position.y = 0.116; strm.visible = false; g.add(strm);
      const W0 = 120 * (S.rec.liquidKeep || 1), O0 = 60 * (S.rec.liquidKeep || 1);
      E.view([0.30, 0.36, 0.66], [0, 0.2, 0], { min: 0.35, max: 1.3 });
      C.controls([{ t: 'Hold to open tap', cls: 'go', hold: b => st.hold = b }, { t: 'Done draining', fn: () => assess() }]);
      C.info('<b>Step 2 · Separating funnel</b> &nbsp; Hold <b>Open tap</b> (or Space). Let go when the brown/orange boundary reaches the tap, then click <b>Done</b>.');
      const draw = () => {
        const lower = Math.max(0, W0 - st.moved), oily = Math.max(0, st.moved - W0);
        sf.key.rotation.z = st.hold ? 0 : Math.PI / 2;
        sf.liquid.set([{ ml: lower, mat: mud }, { ml: O0 - oily, mat: oil }]);
        rcv.liquid.set([{ ml: Math.min(W0, st.moved), mat: mud }, { ml: oily, mat: oil }], 0);
        strm.material = st.moved >= W0 ? oil : mud;
        C.nbLive(`Muddy water drained: <b>${Math.round(Math.min(W0, st.moved))} / ${Math.round(W0)} mL</b><br>Oil in beaker: <b>${oily.toFixed(1)} mL</b> · Water still in funnel: <b>${lower.toFixed(1)} mL</b>`);
      };
      const assess = () => {
        if (st.done) return; if (st.moved < 5) return C.toast('Open the tap first.', 'bad');
        const lost = Math.max(0, W0 - st.moved), oily = Math.max(0, st.moved - W0);
        const qy = Math.max(0, 1 - lost / 30 - oily / 6);
        finishStation(qy, `Separating funnel: drained ${Math.round(Math.min(W0, st.moved))} mL water, ${oily.toFixed(1)} mL oil carried over (${Math.round(qy * 100)}%)`, { oil: Math.max(0, O0 - oily), waterKeep: qy });
      };
      let acc = 0;
      update = (dt) => {
        if (SP > 1 && st.moved >= W0 - 2) st.hold = false;
        if (st.hold && st.moved < W0 + O0) { const near = Math.abs(st.moved - W0) < 15 ? 0.45 : 1; st.moved += dt * 14 * near; C.noise(700); } else C.noise(0);
        strm.visible = st.hold; acc += dt; if (acc > 0.08) { acc = 0; draw(); }
      };
      S.autoTick = () => { st.hold = st.moved < W0 - 2; if (!st.hold) assess(); }; S.keyHold = b => st.hold = b; draw();
    }

    if (k === 'filter') {
      const stand = models.retortStand(0.49); g.add(stand.group);
      const ff = models.filterFunnel(); ff.group.position.y = 0.25; g.add(ff.group);
      g.add(models.ringClamp(0.043, 0.27, 0));
      const rcv = beakerAt(0, 0, 0, 250);
      const src = beakerAt(-0.08, 0.26, 0, 250);
      const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.12, 8), saltw); drip.position.y = 0.116; drip.visible = false; g.add(drip);
      const V0 = 100; let pool = 0;
      E.view([0.30, 0.38, 0.70], [0, 0.20, 0], { min: 0.35, max: 1.3 });
      let rate = 10;
      C.controls([{ t: 'Pour rate', range: v => rate = v, min: 2, max: 30, v: rate, u: ' mL/s' }, { t: 'Hold to pour', cls: 'go', hold: b => st.hold = b }]);
      C.info('<b>Step 3 · Filter</b> &nbsp; Hold <b>Hold to pour</b>. Watch the cone: don\'t let it overflow (cone holds 25 mL, drains 12 mL/s).');
      const draw = () => {
        src.pivot.rotation.z = st.hold ? -0.85 : 0; src.liquid.set([{ ml: V0 - st.moved, mat: mud }], st.hold ? -0.9 : 0);
        ff.liquid.set([{ ml: pool, mat: mud }]); ff.paperM.color.set(st.moved > 2 ? 0x977353 : 0xffffff);
        const fil = st.moved - pool; rcv.liquid.set([{ ml: fil, mat: st.spill > 1 ? murky : saltw }], 0);
        C.nbLive(`Poured: <b>${Math.round(st.moved)} / ${V0} mL</b> · In cone: <b>${pool.toFixed(1)} / 25 mL</b><br>Filtrate (clear, salty): <b>${Math.round(fil)} mL</b> · Overflowed: <b>${st.spill.toFixed(1)} mL</b>`);
      };
      let acc = 0;
      update = (dt) => {
        if (st.hold && st.moved < V0) { const d = Math.min(dt * rate, V0 - st.moved); st.moved += d; pool += d; C.noise(500); } else C.noise(0);
        pool = Math.max(0, pool - dt * 12); if (pool > 25) { st.spill += pool - 25; pool = 25; }
        drip.visible = pool > 0.05;
        acc += dt; if (acc > 0.08) { acc = 0; draw(); }
        if (st.moved >= V0 && pool <= 0.05) { const qy = Math.max(0, 1 - st.spill / 25); finishStation(qy, `Filter: ${Math.round(V0 - st.spill)} mL clear filtrate, ${st.spill.toFixed(1)} mL overflowed (${Math.round(qy * 100)}%)`, { sand: START.sand * qy, filtKeep: qy }); }
      };
      S.autoTick = () => st.hold = true; S.keyHold = b => st.hold = b; draw();
    }

    if (k === 'magnet') {
      const tr = models.tray(); g.add(tr.group);
      const N = 70, NI = 26;
      const sand = E.grains(N, new THREE.DodecahedronGeometry(0.0035, 0), E.M.matte(0xb89a68)); g.add(sand.mesh);
      for (let i = 0; i < N; i++) sand.set(i, (Math.random() - .5) * 0.2, 0.009, (Math.random() - .5) * 0.12, 1, i, i * 2, 0); sand.commit();
      const iron = E.grains(NI, new THREE.BoxGeometry(0.006, 0.0015, 0.0015), E.M.metal ? E.M.metal(0x55585c, 0.4) : E.M.matte(0x55585c)); g.add(iron.mesh);
      const fil = []; for (let i = 0; i < NI; i++) fil.push({ x: (Math.random() - .5) * 0.2, y: 0.009, z: (Math.random() - .5) * 0.12, on: false, r: Math.random() * 6 });
      const mg = models.magnet(); g.add(mg.group); mg.group.position.set(-0.08, 0.06, 0);
      E.view([0, 0.34, 0.42], [0, 0.0, 0.02], { min: 0.3, max: 0.9 });
      let low = false, drag = false;
      C.controls([{ t: 'Hold to lower magnet', cls: 'go', hold: b => low = b }, { t: 'Done collecting', fn: () => assess() }]);
      C.info('<b>Step 4 · Magnet</b> &nbsp; Drag the magnet over the tray (or arrow keys). Hold <b>Lower magnet</b> / Space to pull filings up. Then <b>Done</b>.');
      E.on('down', ev => { if (S.mode === 'station' && !st.done) { drag = true; low = true; } });
      E.on('up', () => { if (drag) { drag = false; low = false; } });
      
      E.on('move', ev => { if (!drag || st.done) return; const p = E.onPlane(ev, 0.03); if (p) { mg.group.position.x = C.clamp(p.x, -0.12, 0.12); mg.group.position.z = C.clamp(p.z, -0.07, 0.07); } });
      S.keyMove = (dx, dz) => { mg.group.position.x = C.clamp(mg.group.position.x + dx, -0.12, 0.12); mg.group.position.z = C.clamp(mg.group.position.z + dz, -0.07, 0.07); };
      if (E.controls) E.controls.enabled = false;
      const assess = () => {
        if (st.done) return; const n = fil.filter(f => f.on).length, qy = n / NI;
        if (E.controls) E.controls.enabled = true;
        finishStation(qy < 0.6 ? qy : Math.min(1, qy / 0.95), `Magnet: collected ${n}/${NI} filings = ${(START.iron * n / NI).toFixed(1)} g iron (${Math.round(qy * 100)}%)`, { iron: START.iron * n / NI });
      };
      let acc = 0;
      update = (dt, t) => {
        const my = low ? 0.022 : 0.06; mg.group.position.y += (my - mg.group.position.y) * Math.min(1, dt * 10);
        const m = mg.group.position;
        fil.forEach((f, i) => {
          if (!f.on && m.y < 0.035 && Math.hypot(f.x - m.x, f.z - m.z) < 0.035) { f.on = true; C.sfx('click'); }
          if (f.on) { const tx = m.x + Math.cos(i * 2.4) * 0.012 * ((i % 3) + 1) / 3 * 2, tz = m.z + Math.sin(i * 2.4) * 0.006; f.x += (tx - f.x) * Math.min(1, dt * 12); f.z += (tz - f.z) * Math.min(1, dt * 12); f.y += (m.y + 0.001 - f.y) * Math.min(1, dt * 12); }
          iron.set(i, f.x, f.y, f.z, 1, 0, f.r, f.on ? 1.5 : 0);
        });
        iron.commit();
        acc += dt; if (acc > 0.1) { acc = 0; const n = fil.filter(f => f.on).length; C.nbLive(`Filings collected: <b>${n} / ${NI}</b> = <b>${(START.iron * n / NI).toFixed(1)} g</b> of ${START.iron} g iron (${Math.round(n / NI * 100)}%)<br>Sand left in tray: <b>${(START.sand * (S.rec.filtKeep || 1)).toFixed(1)} g</b>`); }
      };
      S.autoTick = () => { low = true; const f = fil.find(f => !f.on); if (f) { mg.group.position.x = f.x; mg.group.position.z = f.z; } else assess(); };
      if (DBG === 'magnet') fil.forEach((f, i) => { if (i < 18) f.on = true; });
    }

    if (k === 'evap') {
      g.add(models.heatMat()); const tri = models.tripod(); g.add(tri.group);
      const bn = models.bunsen(); g.add(bn.group);
      const bs = models.basin(); bs.group.position.y = tri.top; g.add(bs.group);
      const NC = 60;
      const cr = E.grains(NC, new THREE.BoxGeometry(0.0035, 0.0035, 0.0035), E.M.matte(0xf8f6e6)); cr.mesh.position.y = tri.top + 0.006; g.add(cr.mesh);
      for (let i = 0; i < NC; i++) { const a = i * 2.4, r = 0.03 * Math.sqrt(i / NC); cr.set(i, r * Math.cos(a), 0, r * Math.sin(a), 1, a, a, 0); } cr.commit(); cr.count = 0;
      const steam = E.grains(18, new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ color: 0xe1edf0, transparent: true, opacity: 0.35, depthWrite: false })); steam.mesh.position.y = tri.top + 0.04; g.add(steam.mesh);
      const spit = E.grains(12, new THREE.SphereGeometry(0.0025, 6, 4), E.M.matte(0xdfeef5)); spit.mesh.position.y = tri.top + 0.02; g.add(spit.mesh); spit.count = 0;
      const V0 = 100 * (S.rec.filtKeep || 1); let salt = 100, spits = [];
      E.view([0.32, 0.42, 0.58], [0, 0.2, 0], { min: 0.3, max: 1.2 });
      let gas = 50;
      C.controls([{ t: 'Gas', range: v => gas = v, min: 10, max: 100, v: gas, u: '%' }, { t: 'Hold to heat', cls: 'go', hold: b => st.hold = b }]);
      C.info('<b>Step 5 · Evaporate</b> &nbsp; Set the gas, hold <b>Heat</b>. Turn the gas down below 40% when under 25 mL is left, or it spits!');
      let acc = 0;
      update = (dt, t) => {
        const left = V0 - st.moved;
        if (st.hold && left > 0) {
          st.moved = Math.min(V0, st.moved + dt * gas * 0.09); C.noise(200 + gas * 3);
          if (left < 25 && gas > 40 && Math.random() < dt * (gas - 40) / 12) { salt = Math.max(0, salt - 2.5); C.sfx('pop'); spits.push({ x: 0, y: 0, z: 0, vx: (Math.random() - .5) * 0.3, vy: 0.35, vz: (Math.random() - .5) * 0.3, l: 0.6 }); }
        } else C.noise(0);
        bn.flame.set(st.hold ? gas / 100 : 0, t);
        steam.count = st.hold && left > 0 ? 18 : 0; for (let i = 0; i < steam.count; i++) { const h = (t * 0.5 + i / 18) % 1; steam.set(i, 0.02 * Math.sin(i * 3 + h * 3), h * 0.12, 0.015 * Math.cos(i * 2), 1 + h * 2, 0, 0, 0); } steam.commit();
        spits = spits.filter(s => (s.l -= dt) > 0); spits.forEach(s => { s.vy -= dt * 1.2; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; });
        spit.count = Math.min(12, spits.length); for (let i = 0; i < spit.count; i++) spit.set(i, spits[i].x, spits[i].y, spits[i].z, 1, 0, 0, 0); spit.commit();
        acc += dt; if (acc > 0.08) {
          acc = 0; bs.liquid.set([{ ml: Math.max(0, V0 - st.moved), mat: saltw }]);
          cr.count = Math.floor(NC * Math.max(0, (st.moved / V0 - 0.6) / 0.4) * salt / 100);
          const sg = START.salt * (S.rec.filtKeep || 1) * salt / 100;
          C.nbLive(`Liquid left: <b>${Math.max(0, left).toFixed(0)} mL</b> · Gas: <b>${gas}%</b> ${left < 25 && gas > 40 && st.hold ? '<b class="no">Spitting risk!</b>' : ''}<br>Salt kept: <b>${sg.toFixed(1)} g</b> of ${START.salt} g (${Math.round(salt)}%)`);
        }
        if (st.moved >= V0) { const sg = START.salt * (S.rec.filtKeep || 1) * salt / 100; finishStation(salt / 100, `Evaporation: ${sg.toFixed(1)} g salt crystals, ${Math.round(100 - salt)}% lost to spitting`, { salt: sg }); }
      };
      S.autoTick = () => { st.hold = true; gas = (V0 - st.moved) < 25 ? 30 : 60; }; S.keyHold = b => st.hold = b;
      if (DBG === 'evap') { st.moved = V0 * 0.85; }
    }
  }

  /* ================= END ================= */
  function end() {
    S.mode = 'end'; clearRig(); update = null; showCard();
    const r = S.rec, rows = [
      ['Gravel + leaves', START.gravel, r.gravel ?? START.gravel, 'g'], ['Oil', START.oil, r.oil ?? START.oil, 'mL'], ['Sand / mud', START.sand, r.sand ?? START.sand, 'g'],
      ['Iron filings', START.iron, r.iron ?? START.iron, 'g'], ['Salt', START.salt, r.salt ?? START.salt, 'g']];
    const pct = rows.reduce((a, x) => a + Math.min(1, x[2] / x[1]), 0) / rows.length * 100;
    const quiz = S.qn ? S.quiz / S.qn : 1;
    let stars = 1; if (pct >= 70 && S.mistakes <= 3 && quiz >= 0.6) stars = 2; if (pct >= 85 && S.mistakes <= 1 && quiz >= 0.8) stars = 3;
    // jars of products on the bench
    const g = new THREE.Group(); rigs.add(g);
    const cols = ['#6d6458', '#d99a1a', '#b89a68', '#55585c', '#e8e8e0'];
    rows.forEach((x, i) => { const j = models.jar(x[0], x[2].toFixed(1) + ' ' + x[3], cols[i]); j.group.position.set(-0.24 + i * 0.12, 0, 0); g.add(j.group); });
    E.view([0, 0.25, 0.6], [0, 0.05, 0], { min: 0.35, max: 1.2 });
    const table = `<table style="width:100%;border-collapse:collapse"><tr><th align=left>Part</th><th>Start</th><th>Recovered</th><th>%</th></tr>${rows.map(x => `<tr><td>${x[0]}</td><td align=center>${x[1]} ${x[3]}</td><td align=center>${x[2].toFixed(1)} ${x[3]}</td><td align=center>${Math.round(Math.min(1, x[2] / x[1]) * 100)}%</td></tr>`).join('')}</table>`;
    notebookShell(`<h3>Results</h3>${table}<p>Each separation used a different <b>property</b>: size (sieve, filter), density (separating funnel), magnetism (magnet) and boiling point (evaporation).</p>`);
    C.nbLive(`Overall recovery <b>${Math.round(pct)}%</b> · Order mistakes <b>${S.mistakes}</b> · Quiz <b>${S.quiz}/${S.qn}</b>`);
    C.info('<b>Field Lab complete!</b>'); C.controls([]);
    C.setLog('lab', [`Separated creek mixture in order: sieve, separating funnel, filter, magnet, evaporation (${S.mistakes} wrong-order choices)`, ...S.stLog, ...S.log.filter(l => /redo/.test(l)),
      `Recovered: ${rows.map(x => `${x[0]} ${x[2].toFixed(1)}/${x[1]} ${x[3]}`).join('; ')}`, `Overall recovery ${Math.round(pct)}%`, `Explanation checks: ${S.quiz}/${S.qn} correct`]);
    C.later(() => C.finish('lab', stars, 'Field Lab complete', `${table}<br>Overall recovery <b>${Math.round(pct)}%</b>, ${S.mistakes} order mistake(s), ${S.quiz}/${S.qn} explanation checks correct.`), DBG === 'end' ? 300 : 1200);
  }

  S.key = (key, down) => {
    if (key === ' ' && S.keyHold && S.mode === 'station') S.keyHold(down);
    if (down && S.mode === 'shelf' && /^[1-6]$/.test(key)) pick(['sieve', 'funnel', 'filter', 'magnet', 'evap', 'chrom'][+key - 1]);
    if (down && S.mode === 'station' && S.keyMove) { const d = 0.01; if (key === 'ArrowLeft') S.keyMove(-d, 0); if (key === 'ArrowRight') S.keyMove(d, 0); if (key === 'ArrowUp') S.keyMove(0, -d); if (key === 'ArrowDown') S.keyMove(0, d); }
  };
  KEY.fn = S.key;

  // auto-play driver for headless end-to-end testing (&auto=1)
  if (P.get('auto')) {
    const iv = setInterval(() => {
      if (!document.body.contains(card)) return clearInterval(iv);
      const m = document.querySelector('#modal.on .dlg');
      if (m) {
        if (m.querySelector('#tomap')) { document.title = 'AUTO DONE ' + document.querySelectorAll('.stars i.on').length + ' stars'; clearInterval(iv); return; }
        const c = m.querySelector('.c1:not([disabled])'); if (c) { (S.autoAnsWrong++ ? m.querySelectorAll('.c1')[0] : c).click(); return; }
        const n = m.querySelector('.nx .btn.go'); if (n) n.click(); return;
      }
      if (S.mode === 'shelf') { if (!S.autoWrong) { S.autoWrong = 1; pick('magnet'); C.later(() => {}, 1); } else pick(ORDER[S.step]); return; }
      if (S.mode === 'station' && S.autoTick) S.autoTick();
    }, 150);
  }
  S.autoAnsWrong = 0;
  // debug states
  if (DBG && DBG !== 'shelf') {
    const ix = ORDER.indexOf(DBG);
    if (ix >= 0) { S.step = ix; S.mode = 'station'; station(DBG); return; }
    if (DBG === 'end') { S.step = 5; S.qn = 5; S.quiz = 4; S.rec = { gravel: 25, oil: 57, sand: 14, iron: 4.2, salt: 8.9 }; end(); return; }
  }
  C.briefing('Field Lab: separate the creek sample', `<p>You've collected a beaker of storm water from Gumtree Creek. It contains <b>gravel and leaves</b>, a layer of <b>motor oil</b>, <b>muddy water with sand and iron filings</b>, and <b>dissolved salt</b>.</p><p>Choose the right equipment <b>in the right order</b> to recover every part. Read your field notebook: it tells you which property each tool uses. Wrong order costs you stars.</p>`, 'Start', () => shelf());
  if (DBG === 'shelf') { C.closeM && C.closeM(); shelf(); }
}, key(k, down) { KEY.fn && KEY.fn(k, down); }, exit() { KEY.fn = null; } };
const KEY = { fn: null };
