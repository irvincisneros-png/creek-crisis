// Gumtree Creek (4.5.1): investigate the catchment, model it in a beaker, plan & conduct a treatment trial, fix the catchment.
import { buildWorld } from './creek-world.js';
import { BUDGET, FIXES, FULL, MODEL_ORDER, POLLUTANTS, READ, SITES, SOURCES, STANDINS, START, TECH, TESTS, fmt, loadsFor, measure, readAll, simulate, trueVal } from './creek-data.js';

const siteNames = SITES.map(s => s.n);
const sourceTest = [0, 5, 1, 4];
const viewOpts = { min: 12, max: 170, fov: 39 };
const byKey = k => TECH.find(m => m.k === k);
const table = (heads, rows) => '<table><thead><tr>' + heads.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(v => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
const units = (ti, val) => fmt(ti, val) + (TESTS[ti].u ? ' ' + TESTS[ti].u : '');
const SEASONS = ['Summer', 'Autumn', 'Winter', 'Spring'];

function buildBench(E, T) {
  const group = new T.Group();
  const bench = new T.Mesh(new T.BoxGeometry(.8, .04, .45), E.M.wood({ base: '#bba37f', dark: '#977e60' }));
  bench.position.y = -.022; group.add(bench);
  const hemi = new T.HemisphereLight(0xf7f9ff, 0x726250, 1.4);
  const lamp = new T.DirectionalLight(0xfff1cc, 2.4);
  lamp.position.set(.5, 1, .4); group.add(hemi, lamp);
  // hot plate under the test beaker (for the heating step) + flame/smoke effect for unsafe heating
  const plate = new T.Mesh(new T.CylinderGeometry(.06, .065, .012, 32), E.M.metal(0x555a60, .5)); plate.position.set(.09, -.004, 0); group.add(plate);
  const glowMat = new T.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0, depthWrite: false });
  const flames = []; for (let i = 0; i < 5; i++) { const f = new T.Mesh(new T.ConeGeometry(.012, .07, 8), glowMat); f.position.set(.09 + Math.cos(i * 1.3) * .03, .17, Math.sin(i * 1.3) * .03); group.add(f); flames.push(f); }
  const fireLight = new T.PointLight(0xff7a2a, 0, .6); fireLight.position.set(.09, .2, .05); group.add(fireLight);
  const samples = [-.09, .09].map(x => {
    const jar = E.vessel(E.P.beaker(.052, .15), { thick: .002 });
    jar.group.position.x = x; group.add(jar.group);
    E.marks(jar, { y1: .015, y2: .132, n: 10, step: 100, label: 'mL' });
    const fluid = E.fill(jar), water = E.M.liquid(0x765329), oil = E.M.liquid(0xd99a1a);
    const paper = E.grains(12, new T.BoxGeometry(.009, .0008, .006), E.M.matte(0xffe4aa));
    const iron = E.grains(30, new T.BoxGeometry(.003, .002, .002), E.M.metal(0x3a3a3e, .6));
    jar.group.add(paper.mesh, iron.mesh);
    return v => {
      const h = .004 + .128 * v.vol / 1000, layer = .005 * v.oil / 100;
      water.color.set(0x4aa8dd).lerp(new T.Color(0x775330), Math.min(1, v.silt / 100));
      fluid.set(v.vol ? (layer > 0 ? [{ h: h - layer, mat: water }, { h, mat: oil }] : [{ h, mat: water }]) : []);
      paper.count = v.vol ? Math.round(12 * v.litter / 100) : 0;
      for (let i = 0; i < paper.count; i++) { const a = i * 2.4, r = .041 * Math.sqrt(i / 12); paper.set(i, r * Math.cos(a), h + .001, r * Math.sin(a), 1, 0, a, 0); }
      paper.commit();
      iron.count = Math.round(30 * v.iron / 100);
      for (let i = 0; i < iron.count; i++) { const a = i * 2.1, r = .04 * Math.sqrt(i / 30); iron.set(i, r * Math.cos(a), .004, r * Math.sin(a), 1, 0, a, 0); }
      iron.commit();
    };
  });
  E.root.add(group); group.visible = false;
  let fire = 0;
  return {
    group, reset: (a, b) => { samples[0](a); samples[1](b); },
    fire: () => { fire = 2.5; },
    update: (dt, t) => {
      fire = Math.max(0, fire - dt);
      const k = Math.min(1, fire);
      glowMat.opacity = .85 * k; fireLight.intensity = 3 * k * (0.7 + 0.3 * Math.sin(t * 30));
      flames.forEach((f, i) => { f.scale.y = .6 + .6 * Math.abs(Math.sin(t * 9 + i)); f.visible = k > 0; });
    }
  };
}

export default { enter({ E, THREE: T, C, hud }) {
  const W = buildWorld(E, T); E.root.add(W.group);
  const sky = E.skyGradient('#719bbf', '#d9e8e4');
  E.scene.fog = new T.FogExp2(0xd7e2db, .003);
  const bench = buildBench(E, T);
  const labels = [];
  const dbg = new URLSearchParams(location.search).get('state') || '';
  let phase = 'investigate', site = 0, storm = false, busy = false, graphT = 0;
  let method = 0, plan = [], result = null, step = 0, source = 0, choice = 0, trials = 0, passTrial = 0, unsafeCount = 0;
  const records = new Map(), projects = new Set(), evidence = [], trialRows = [];
  const S = { data: 0, model: 0, limits: 0, design: 0, trial: 0, fix: 0, quiz: 0 };
  let modelV = { litter: 0, oil: 0, silt: 0, iron: 0, salt: 0, vol: 1000 }, modelStep = 0, modelMiss = 0, fixL = null, recovered = false;
  W.setLoads({ sed: 0, oil: 0, litter: 0, metal: 0, nutr: 0, algae: 0 }); W.health = 1;
  function card(title, body) { hud.innerHTML = '<div class="hudcard" style="top:12px;left:12px;max-width:340px"><h4>' + title + '</h4>' + body + '</div>'; }
  function camera(snap = false) { const v = W.siteView(site); v.pos[1] += 18; W.clearView && W.clearView(v.pos, v.target); if (snap) E.view(v.pos, v.target, viewOpts); else E.flyTo(v.pos, v.target, .65); }
  E.onFrame((dt, t) => { if (W.group.visible) W.update(dt, t); if (bench.group.visible) bench.update(dt, t); });
  const phaseTag = n => '<span style="opacity:.75">Phase ' + n + ' of 4</span> · ';

  /* ================= PHASE 1: INVESTIGATE ================= */
  function graph(ti) {
    const vals = SITES.map((_, i) => records.has(i) ? records.get(i)[ti] : null);
    const max = Math.max(1, ...vals.filter(v => v != null));
    return '<div style="display:flex;gap:4px;align-items:flex-end;height:90px;margin-top:6px">' + vals.map((v, i) => '<div style="flex:1;text-align:center;font-size:10px"><div style="height:' + (v == null ? 0 : Math.max(3, 70 * v / max)) + 'px;background:' + (i === site ? '#e8792b' : '#3a8fb7') + ';border-radius:3px 3px 0 0"></div>' + (i + 1) + '</div>').join('') + '</div><div style="font-size:11px;opacity:.8">' + TESTS[ti].n + (TESTS[ti].u ? ' (' + TESTS[ti].u + ')' : ' (0 none … 3 thick)') + ' by site, upstream → sea</div>';
  }
  function viewSite(i) { if (busy || phase !== 'investigate') return; site = i; camera(); survey(); }
  E.on('down', ev => { if (phase !== 'investigate' || busy || !storm) return; const hit = ev.hit(W.sitePick); if (hit) viewSite(hit.object.userData.site); });
  function survey() {
    W.sites.forEach((s, i) => s.hot = i === site ? 1 : 0);
    if (!storm) {
      card(phaseTag(1) + 'Gumtree Creek', 'Calm before the storm. Clear water, fish and egrets.');
      C.notebook('<h3>Before the storm</h3><p>You are the council\'s new water scientist. Four land uses drain into Gumtree Creek: a <b>building site</b>, a <b>carpark drain</b>, a <b>scrapyard</b> and a <b>farm</b>. A storm is coming.</p><div class="live">Watch the creek change colour as runoff arrives.</div><p>Your job: sample all 6 sites with the drone, then use the data to match each source to its pollutant.</p>');
      C.info('Release the storm, then click the orange buoys (or use "Fly to") to sample each site.');
      C.controls([{ t: 'Release storm runoff', cls: 'go', fn: () => { storm = true; C.sfx('whoosh'); W.setLoads({ ...FULL, algae: 1 }); W.health = 0; site = 0; camera(); survey(); C.toast('The storm hits! Runoff pours into the creek.'); } }]);
      return;
    }
    const entry = records.get(site), ref = records.get(0);
    card(phaseTag(1) + 'Storm survey · ' + records.size + '/6 sites', 'Site ' + (site + 1) + ': ' + SITES[site].short + (records.size ? graph(graphT) : ''));
    C.notebook('<h3>' + SITES[site].n + '</h3><p>' + SITES[site].see + '</p><div class="live">' + (busy ? 'Drone in flight. Dipping the probe at the orange buoy…' : entry ? table(['Test', 'Here', 'Reference'], TESTS.map((T0, ti) => [T0.n, units(ti, entry[ti]), ref ? units(ti, ref[ti]) : '—'])) : 'No sample yet. Send the drone.') + '</div><p><b>Read the data:</b> compare each site with the one just <i>upstream</i>. A jump tells you what the source in between added. Turbidity = suspended solids; conductivity = dissolved ions; nitrate = fertiliser; low dissolved oxygen and few bugs = stressed creek.</p>');
    C.info('<b>' + records.size + '/6 sites sampled.</b> Click a buoy or use Fly to. Change the graph to compare sites.' + (records.size === 6 ? ' All sampled: match the sources!' : ''));
    const ctl = C.controls([{ t: 'Fly to', select: siteNames, fn: viewSite }, { t: 'Graph', select: TESTS.map(x => x.n), fn: i => { graphT = i; survey(); } }, { t: busy ? 'Sampling…' : entry ? 'Repeat sample' : 'Take sample', cls: entry ? '' : 'go', fn: sample }, ...(records.size === 6 ? [{ t: 'Match sources to pollutants', cls: 'go', fn: () => matchSource(0, 0) }] : [])]);
    ctl[0].el.value = site; ctl[1].el.value = graphT; ctl.forEach(b => b.el.disabled = busy);
  }
  function sample() {
    if (busy) return; busy = true; survey();
    W.droneTo(site, () => W.droneDip(() => { records.set(site, TESTS.map((_, ti) => measure(site, ti))); busy = false; C.sfx('clink'); survey(); }));
  }
  function matchSource(i, ok) {
    if (i >= SOURCES.length) {
      S.data = ok; evidence.push('INVESTIGATE: sampled 6 sites after the storm. Matched ' + ok + '/4 pollution sources to their pollutants using the data.');
      SITES.forEach((s, si) => { const r = records.get(si); evidence.push('  ' + s.short + ': ' + TESTS.map((t, ti) => t.n + ' ' + units(ti, r[ti])).join(', ')); });
      C.briefing('Investigation complete', '<p>You matched <b>' + ok + ' of 4</b> sources using your data. Scientists now test their ideas with a <b>model</b>: a creek in a beaker you can experiment on safely.</p>', 'Go to the lab', beginModel);
      return;
    }
    const src = SOURCES[i], a = records.get(src.site - 1), b = records.get(src.site);
    const rows = TESTS.map((t, ti) => t.n + ': ' + units(ti, a[ti]) + ' → <b>' + units(ti, b[ti]) + '</b>').join('<br>');
    C.ask('<b>' + src.n + '</b> (between site ' + src.site + ' and site ' + (src.site + 1) + ').<br><span style="font-size:13px">' + rows + '</span><br>Which pollutant is this source mainly adding?', POLLUTANTS.slice(0, 4), src.ans, 'The biggest change across this reach is the clue: ' + ['turbidity jumps (suspended soil).', 'an oil sheen appears and litter is caught on reeds.', 'conductivity rises and pH drops (dissolved metals and rust).', 'nitrate jumps, algae grow and dissolved oxygen crashes.'][i], r => matchSource(i + 1, ok + (r ? 1 : 0)));
  }

  /* ================= PHASE 2: MODEL ================= */
  function toBench() {
    W.group.visible = false; bench.group.visible = true; E.scene.background = new T.Color(0x40636a); E.scene.fog = null;
    E.view([.06, .19, .52], [0, .067, 0], { min: .32, max: .9, maxAz: .55, minAz: -.55, fov: 35 });
    labels.forEach(l => l.remove()); labels.length = 0;
  }
  function beginModel() {
    phase = 'model'; toBench();
    labels.push(E.label('Clean water (control)', [-.09, .176, 0]), E.label('Model creek', [.09, .176, 0]));
    modelStep = 0; modelMiss = 0; modelV = { litter: 0, oil: 0, silt: 0, iron: 0, salt: 0, vol: 1000 }; modelUI();
  }
  let pick = -1; const SI = C.shuffle(STANDINS);
  function modelUI() {
    bench.reset({ ...modelV, litter: 0, oil: 0, silt: 0, iron: 0, salt: 0 }, modelV);
    if (modelStep >= MODEL_ORDER.length) return modelLimits();
    const want = MODEL_ORDER[modelStep], st = SI[pick];
    card(phaseTag(2) + 'Build a creek in a beaker', 'Pollutant ' + (modelStep + 1) + ' / ' + MODEL_ORDER.length + ': <b>' + want.n + '</b>');
    C.notebook('<h3>Model the creek</h3><p>A <b>model</b> is a simpler, safer version of the real thing. Choose a lab stand-in that <i>behaves the same way</i> as each real pollutant (floats, sinks, dissolves, stays suspended…).</p>' + (st ? '<h4>Selected: ' + st.n + '</h4><p>Think: does it float, sink, dissolve or stay suspended like ' + want.n + '?</p>' : '<p><b>Choose a stand-in</b> from the list below.</p>') + '<div class="live">Model contains: ' + (MODEL_ORDER.slice(0, modelStep).map(m => STANDINS.find(s => s.k === m.want).n).join(', ') || 'just clean water') + '</div><p>Mistakes so far: ' + modelMiss + '</p>');
    C.info('Choose a stand-in for <b>' + want.n + '</b>, then add it to the model creek.');
    const c = C.controls([{ t: 'Stand-in', select: ['— choose —', ...SI.map(s => s.n)], fn: i => { pick = i - 1; modelUI(); } }, { t: 'Add to beaker', cls: 'go', fn: addStandin }]);
    c[0].el.value = pick + 1; c[1].el.disabled = pick < 0;
  }
  function addStandin() {
    const want = MODEL_ORDER[modelStep], st = SI[pick]; if (!st) return;
    if (st.k === want.want) {
      C.sfx('pop'); C.toast('Good model choice! ' + st.n + ' stands in for ' + want.n + '.', 'good');
      const k = { sed: 'silt', oil: 'oil', nutr: 'salt', metal: 'iron', litter: 'litter' }[want.p]; modelV[k] = 100;
      modelStep++; pick = -1; C.notebook('<h3>' + st.n + '</h3><p>' + st.m + '</p>'); C.later(modelUI, 1400);
    } else { modelMiss++; C.toast('Not a good stand-in: ' + st.m.replace(/<[^>]+>/g, ''), 'bad'); modelUI(); }
  }
  function modelLimits() {
    C.info('Your model creek is built. Now think about its limits.');
    C.chain([
      ['Your beaker model is useful, but what is one real <b>limitation</b>?', ['It is a tiny, still sample: a real creek flows, mixes and keeps receiving new pollution.', 'It contains exactly the same chemicals as the real creek.', 'It has no limitations because it uses real water.'], 'Models simplify. A beaker cannot show flow, rain, living things or new pollution arriving.'],
      ['Why use cooking oil instead of real motor oil in the model?', ['It behaves the same way (floats, doesn\'t dissolve) but is far less toxic.', 'Cooking oil dissolves in water like motor oil.', 'Motor oil sinks, so it would be harder to see.'], 'A good stand-in shares the property that matters (density, does not mix) while being safe in a school lab.']
    ], n => {
      S.model = Math.max(0, 5 - modelMiss); S.limits = n;
      evidence.push('MODEL: built a creek-in-a-beaker (soil = sediment, cooking oil = motor oil, salt/fertiliser solution = dissolved nutrients, iron filings = scrap metal, paper = litter). ' + modelMiss + ' poor stand-in choices. Limitations quiz ' + n + '/2.');
      beginTrial();
    });
  }

  /* ================= PHASE 3: PLAN & CONDUCT ================= */
  function beginTrial() {
    phase = 'trial'; toBench();
    labels.push(E.label('Untreated control', [-.09, .176, 0]), E.label('Test sample', [.09, .176, 0]));
    bench.reset(START, START);
    card(phaseTag(3) + 'Plan your investigation', 'Hypothesis and variables first.');
    C.notebook('<h3>Plan before you pour</h3><p>A fair test changes <b>one</b> thing (independent variable), measures the result (dependent variable) and keeps everything else the same (controlled variables).</p><div class="live">Both beakers: 1,000 mL with paper, oil, soil, iron filings and dissolved salt.</div>');
    C.info('Answer the planning questions to write your hypothesis.');
    C.chain([
      ['Pick the best <b>hypothesis</b> for your treatment trial.', ['If we remove large and floating pollutants before filtering and heating, then we will recover more clean water, because they clog filters and are a fire risk.', 'Water will be cleaner.', 'If we heat the water first, all pollutants will disappear because heat kills them.'], 'A good hypothesis is testable: "If … then … because …", and it gives a scientific reason.'],
      ['In your trial, what is the <b>independent variable</b> (the thing you change)?', ['The order and choice of separation techniques.', 'The turbidity of the treated water.', 'The volume of water in each beaker.'], 'You change the treatment sequence. Turbidity and conductivity are what you measure (dependent). Volume is kept the same (controlled).'],
      ['Which of these must be <b>controlled</b> (kept the same) to make the trial fair?', ['The starting volume and amount of each pollutant.', 'The treatment steps.', 'The final turbidity.'], 'Same 1,000 mL and same pollutant amounts every trial, so only your treatment plan explains differences.']
    ], n => { S.design = n; evidence.push('PLAN: hypothesis & variables quiz ' + n + '/3 (IV = treatment sequence; DV = turbidity, conductivity, oil, iron, litter, volume recovered; controlled = 1,000 mL, same pollutants).'); planning(); });
  }
  function trialTable() {
    return trialRows.length ? table(['#', 'Plan', 'mL', 'NTU', 'µS/cm', 'Result'], trialRows) : '';
  }
  function planning() {
    const m = TECH[method];
    card(phaseTag(3) + 'Treatment trial ' + (trials + 1), 'Separates by: ' + m.prop);
    C.notebook('<h3>Plan the separation</h3><h4>' + m.n + '</h4><p>' + m.d + '</p><div class="live">' + (plan.length ? plan.map((k, i) => (i + 1) + '. ' + byKey(k).n).join('<br>') : 'Your treatment sequence is empty.') + '</div><p>Targets: turbidity ≤10 NTU, conductivity ≤400 µS/cm, no oil, litter or iron, and over 300 mL recovered.</p>' + trialTable());
    C.info('Add steps (up to six), then run the trial. Think about <b>which property</b> each technique uses and what could clog, jam or catch fire.');
    const btns = C.controls([{ t: 'Technique', select: TECH.map(x => x.n), fn: i => { method = i; planning(); } }, { t: 'Add step', fn: () => { plan.push(m.k); C.sfx('click'); planning(); } }, { t: 'Undo', fn: () => { plan.pop(); planning(); } }, { t: 'Run trial', cls: 'go', fn: runTrial }, ...(trials >= 4 && !passTrial ? [{ t: 'Skip to catchment (low score)', fn: beginRecovery }] : [])]);
    btns[0].el.value = method; btns[1].el.disabled = plan.length >= 6; btns[2].el.disabled = btns[3].el.disabled = !plan.length;
  }
  function runTrial() { trials++; result = simulate(plan); step = 0; C.sfx('whoosh'); reviewStep(); }
  function reviewStep() {
    const s = result.steps[step]; bench.reset(START, s.after); const final = step === result.steps.length - 1;
    if (s.fx === 'fire') { bench.fire(); C.sfx('bad'); C.toast('UNSAFE! Heating oily or littered water. Trial stopped.', 'bad'); }
    else C.sfx(s.ok ? 'pop' : 'thud');
    card(phaseTag(3) + 'Trial ' + trials, 'Step ' + (step + 1) + ' / ' + result.steps.length + ' · ' + byKey(s.k).n);
    const before = readAll(START), after = readAll(s.after);
    C.notebook('<h3>' + byKey(s.k).n + '</h3><div class="live">' + s.m + '</div>' + table(['Reading', 'Control', 'Test'], READ.map((r, i) => [r.n + (r.u ? ' · ' + r.u : ''), r.show ? r.show(before[i]) : before[i], s.after.vol ? (r.show ? r.show(after[i]) : after[i]) : 'No water'])) + '<p>Property used: ' + byKey(s.k).prop + '.</p>');
    C.info('<b>' + s.after.vol + ' mL in test beaker</b> · ' + (final ? (result.pass ? 'Sample meets every target!' : 'Not there yet: improve your plan and re-run.') : 'Compare the control with your test sample.'));
    if (final) {
      if (result.unsafe) unsafeCount++;
      trialRows.push([trials, plan.map(k => byKey(k).n).join(' → '), result.v.vol, result.r[0], result.r[3], result.unsafe ? 'UNSAFE' : result.pass ? 'PASS' : 'fail']);
      evidence.push('TRIAL ' + trials + ': ' + plan.map(k => byKey(k).n).join(' → ') + '. Recovered ' + result.v.vol + ' mL; turbidity ' + result.r[0] + ' NTU; conductivity ' + result.r[3] + ' µS/cm; ' + (result.unsafe ? 'UNSAFE (heated oily/littered water)' : result.pass ? 'met all targets' : 'did not meet targets') + '.');
      if (result.pass && !passTrial) { passTrial = trials; C.toast('Success! Clean water recovered.', 'good'); }
    }
    C.controls(final ? [{ t: 'Improve & re-run', fn: () => { bench.reset(START, START); planning(); } }, ...(result.pass ? [{ t: 'Fix the catchment', cls: 'go', fn: trialDone }] : [])] : [{ t: 'Next step', cls: 'go', fn: () => { step++; reviewStep(); } }]);
  }
  function trialDone() {
    // efficiency: fewer trials and steps, no unsafe heating
    S.trial = Math.max(0, 4 - (passTrial - 1) - unsafeCount - Math.max(0, plan.length - 4) * .5);
    C.ask('Your trial showed that heating oily water is unsafe. What is the safest improvement?', ['Remove the oil with a separating funnel before any heating step.', 'Heat it faster so the oil burns off.', 'Add more oil so it floats higher.'], 0, 'Oil can catch fire when heated. Separate it first (density, does not mix with water), then distil.', ok => { S.design += ok ? 1 : 0; beginRecovery(); });
  }

  /* ================= PHASE 4: FIX ================= */
  function beginRecovery() {
    phase = 'fix'; bench.group.visible = false; labels.forEach(l => l.remove()); labels.length = 0; W.group.visible = true; E.scene.background = sky; E.scene.fog = new T.FogExp2(0xd7e2db, .003);
    W.setLoads({ ...FULL, algae: 1 }); W.health = 0; storm = true;
    sourceView(true); recovery();
  }
  function sourceView(snap = false) { const v = W.srcView(source); v.pos[1] += 16; W.clearView && W.clearView(v.pos, v.target); if (snap) E.view(v.pos, v.target, viewOpts); else E.flyTo(v.pos, v.target, .65); }
  const cost = () => FIXES.reduce((n, f) => n + (projects.has(f.k) ? f.c : 0), 0);
  function forecast() { const { L } = loadsFor(projects); return { L, reduction: Object.values(L).reduce((a, v) => a + 1 - v, 0) / 5, halves: Object.values(L).filter(v => v <= .5).length }; }
  function recovery() {
    const options = FIXES.filter(f => f.src === source), f = options[choice];
    for (const [k, obj] of Object.entries(W.props)) obj.visible = projects.has(k);
    const { L, reduction } = forecast(), { fx } = loadsFor(projects);
    const wi = loadsFor(new Set([...projects, f.k])); const idx = sourceTest[source], si = SOURCES[source].site, val = trueVal(si, idx, wi.L, wi.fx), base = trueVal(si, idx), installed = projects.has(f.k);
    card(phaseTag(4) + 'Council works', cost() + ' / ' + BUDGET + ' credits committed<div class="meter"><i style="width:' + Math.round(100 * cost() / BUDGET) + '%"></i></div>');
    const names = FIXES.filter(x => projects.has(x.k)).map(x => x.n);
    C.notebook('<h3>' + SOURCES[source].n + '</h3><h4>' + f.n + ' · ' + f.c + ' credits</h4><p>' + f.d + '</p><div class="live"><b>Forecast with this project' + (installed ? '' : ' (if funded)') + '</b><br>' + TESTS[idx].n + ' at site ' + (si + 1) + ': ' + units(idx, base) + ' → ' + units(idx, val) + '</div><h4>Funded</h4><p>' + (names.join(' · ') || 'None yet.') + '</p>' + table(['Pollutant', 'Load prevented'], Object.entries(L).map(([k, v]) => [{ sed: 'Sediment', oil: 'Oil', litter: 'Litter', metal: 'Scrap & rust', nutr: 'Nutrients' }[k], Math.round(100 * (1 - v)) + '%'])) + '<p>Target: halve at least three loads and cut the mean load by 40%. Treat the <b>source</b>, not the symptom: some cheap options make things worse!</p>');
    C.info('<b>' + Math.round(100 * reduction) + '% mean reduction</b> · Visit each source, fund works within budget, then fast-forward the seasons.');
    const btns = C.controls([{ t: 'Source', select: SOURCES.map(s => s.n), fn: i => { source = i; choice = 0; sourceView(); recovery(); } }, { t: 'Works', select: options.map(x => x.n + ' · ' + x.c), fn: i => { choice = i; recovery(); } }, { t: installed ? 'Remove project' : 'Fund project', fn: () => { if (installed) projects.delete(f.k); else { projects.add(f.k); C.sfx('pop'); } recovery(); } }, { t: 'Fast-forward 4 seasons', cls: 'go', fn: fastForward }]);
    btns[0].el.value = source; btns[1].el.value = choice; btns[2].el.disabled = !installed && cost() + f.c > BUDGET;
  }
  function fastForward(instant) {
    const { L, reduction, halves } = forecast(), { fx } = loadsFor(projects);
    if (!projects.size) { C.toast('Fund at least one project first.', 'bad'); return; }
    phase = 'ff'; C.controls([]); fixL = { L, fx, reduction, halves };
    { const v = W.siteView(3); E.flyTo([v.pos[0], v.pos[1] + 30, v.pos[2]], v.target, 1.2); }
    let t = instant === true ? 3.99 : 0;
    const tick = () => {
      t = Math.min(4, t + .05);
      const k = t / 4, mix = {}; for (const p in L) mix[p] = 1 + (L[p] - 1) * k;
      W.setLoads({ ...mix, algae: fx.algaecide ? .1 : mix.nutr }); W.health = Math.max(0, reduction) * k;
      W.growPlanting(projects.has('riparian') ? k : 0, projects.has('fence') ? k * .6 : 0);
      if (W.setFarmLush) W.setFarmLush(projects.has('fert') ? 1 - k * .5 : 1);
      card(phaseTag(4) + 'Time-lapse: ' + SEASONS[Math.min(3, Math.floor(t))], 'Year 1 · creek health<div class="meter"><i style="width:' + Math.round(100 * W.health) + '%"></i></div>');
      C.info('Seasons passing… ' + SEASONS[Math.min(3, Math.floor(t))]);
      if (t < 4) C.later(tick, 60); else remeasure();
    };
    tick();
  }
  function remeasure() {
    const { L, fx, reduction, halves } = fixL; recovered = true;
    const data = SITES.map((_, si) => TESTS.map((_, ti) => measure(si, ti, L, fx)));
    S.fix = (halves >= 3 && reduction >= .4 ? 2 : 0) + (reduction >= .55 ? 1 : 0) + (fx.algaecide || projects.has('hose') || projects.has('pipe') || projects.has('dredge') ? -1 : 0);
    const ti = [0, 1, 3, 4, 6];
    C.notebook('<h3>One year later: re-measured</h3><p>The same storm hits again. Your drone re-samples every site.</p>' + '<div style="font-size:11px">' + table(['Site', 'NTU', 'µS/cm', 'DO', 'NO₃', 'Bugs'], data.map((r, si) => [si + 1, ...ti.map(i => fmt(i, r[i]) + (records.has(si) ? '<br><span style="opacity:.55">was ' + fmt(i, records.get(si)[i]) + '</span>' : ''))])) + '</div>' + '<div class="live">Mean pollutant load cut by <b>' + Math.round(100 * reduction) + '%</b>; ' + halves + ' loads halved. ' + (halves >= 3 && reduction >= .4 ? 'Council target met!' : 'Council target NOT met.') + '</div>');
    evidence.push('FIX: funded ' + FIXES.filter(x => projects.has(x.k)).map(x => x.n).join(', ') + ' (' + cost() + '/' + BUDGET + ' credits). Mean load cut ' + Math.round(100 * reduction) + '%, ' + halves + ' loads halved. After one year: site 2 turbidity ' + fmt(0, data[1][0]) + ' NTU, site 5 nitrate ' + fmt(4, data[4][4]) + ' mg/L, site 5 DO ' + fmt(3, data[4][3]) + ' mg/L, site 5 bugs ' + data[4][6] + '.');
    C.info(halves >= 3 && reduction >= .4 ? '<b>The creek is recovering!</b> Fish and birds are returning. Write your reflection.' : 'Not enough recovery. You can rethink your works or carry on to the reflection.');
    C.controls([{ t: 'Rethink works', fn: () => { phase = 'fix'; recovery(); } }, { t: 'Write reflection', cls: 'go', fn: reflect }]);
  }
  function reflect() {
    const d = C.modal('<h2>Reflection</h2><p class="q">In 2–3 sentences: which pollution source mattered most according to your data, and how did your works fix it at the source? What would you change next time?</p><textarea id="rf" style="width:100%;height:110px" maxlength="600"></textarea><p class="small">This is saved into your report.</p><div class="nx"><button class="btn go" id="rfok">Save reflection</button></div>');
    d.querySelector('#rfok').onclick = () => {
      const txt = d.querySelector('#rf').value.trim();
      if (txt.split(/\s+/).length < 8) { C.toast('Write a bit more (at least a full sentence or two).', 'bad'); return; }
      C.closeM(); evidence.push('REFLECTION: ' + txt.replace(/\s+/g, ' ')); finalQuiz();
    };
  }
  function finalQuiz() {
    C.chain([
      ['Why does the next storm carry less oil even though you only treated one litre at the bench?', ['The oil–water separator stops oil at the source, before it reaches the creek.', 'Distilling one litre purified the whole creek.', 'Clear water contains no pollutants.'], 'Bench trials test methods on a sample; catchment works stop pollution entering the creek.'],
      ['Spraying algaecide made dissolved oxygen worse. Why?', ['Dead algae rot, and the decomposers use up the oxygen; nutrients keep arriving.', 'Algaecide is made of oxygen.', 'Algae produce pollution.'], 'Treating the symptom (algae) not the cause (nutrients) backfires.'],
      ['Which reading best shows the creek is healthier for living things?', ['More water bugs and dissolved oxygen above 6 mg/L.', 'Higher conductivity.', 'A thicker oil film.'], 'Sensitive bugs return only when oxygen is high and pollution is low.']
    ], n => {
      S.quiz = n;
      const tot = S.data / 4 * 20 + S.model / 5 * 10 + S.limits / 2 * 10 + Math.min(4, S.design) / 4 * 15 + Math.max(0, S.trial) / 4 * 15 + Math.max(0, S.fix) / 3 * 15 + S.quiz / 3 * 15;
      let stars = tot >= 78 ? 3 : tot >= 50 ? 2 : 1; if (S.fix <= 0) stars = Math.min(stars, 1);
      C.G.creekClean = S.fix > 0 && !/\(practice run/.test(location.search) && !new URLSearchParams(location.search).has('state'); C.save();
      evidence.push('SCORES: data matching ' + S.data + '/4; model ' + S.model + '/5; limitations ' + S.limits + '/2; design ' + S.design + '/4; trial efficiency ' + Math.max(0, S.trial).toFixed(1) + '/4 (' + trials + ' trials, ' + unsafeCount + ' unsafe); interventions ' + Math.max(0, S.fix) + '/3; final quiz ' + n + '/3. Total ' + Math.round(tot) + '%.');
      C.setLog('creek', evidence);
      C.finish('creek', stars, 'Gumtree Creek investigation complete', 'Total ' + Math.round(tot) + '%. You traced the pollution with data, modelled it, designed a safe treatment and fixed the catchment at its sources. Open <b>My report</b> to hand in your data, trials and reflection.');
    });
  }

  /* ================= debug jumps ================= */
  const fill = () => SITES.forEach((_, si) => records.set(si, TESTS.map((_, ti) => measure(si, ti))));
  if (dbg) { storm = true; W.setLoads({ ...FULL, algae: 1 }); W.health = 0; fill(); }
  if (dbg === 'model') beginModel();
  else if (dbg === 'trial') { plan = ['sieve', 'funnel', 'filter', 'distil']; beginTrial(); }
  else if (dbg === 'fix') beginRecovery();
  else if (dbg === 'recovered') { beginRecovery(); ['fence', 'ows', 'gpt', 'bund', 'fert', 'riparian'].forEach(k => projects.add(k)); recovery(); fastForward(true); }
  else {
    camera(true); survey();
    if (dbg === 'investigate') { site = 2; camera(true); survey(); }
    else C.briefing('Gumtree Creek: the investigation', '<p>A storm is about to wash runoff from four land uses into Gumtree Creek (Dharawal Country). Your mission, in <b>4 phases</b>:</p><p>1 <b>Investigate</b>: fly a drone to 6 sites and use the data to match each source to its pollutant.<br>2 <b>Model</b>: build a creek in a beaker.<br>3 <b>Plan & conduct</b>: design a safe treatment trial.<br>4 <b>Fix</b>: spend the council budget and watch the creek recover.</p>', 'Let\'s go', () => {});
  }
}};
