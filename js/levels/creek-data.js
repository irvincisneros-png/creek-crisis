// Gumtree Creek: data model. Catchment readings, beaker-model treatment simulator, interventions.
// Every number the student sees is generated from this one model, so the data are internally consistent.

/* ---------- sampling sites (s = position along the creek, 0 = top of catchment, 1 = sea) ---------- */
export const SITES = [
  { n: 'Upstream reference', short: 'Reference', s: 0.1, see: 'Shaded bushland. Clear water over mossy rocks; you can see the bottom. No pollution sources upstream: this is your <b>reference site</b> (what the creek should be like).' },
  { n: 'Below the building site', short: 'Building site', s: 0.305, see: 'A bare-dirt housing site on the north bank. A brown gully runs from the site into the creek after rain. The water looks like milky coffee.' },
  { n: 'Below the carpark drain', short: 'Carpark drain', s: 0.455, see: 'A big stormwater pipe drains the Gumtree Plaza carpark. Rainbow swirls on the surface, chip packets and bottles caught on the reeds, a fuel smell.' },
  { n: 'Below the scrapyard', short: 'Scrapyard', s: 0.6, see: 'Piles of old car bodies and rusty scrap sit uncovered in the rain. Orange staining on the rocks along the bank.' },
  { n: 'Below the farm', short: 'Farm', s: 0.755, see: 'A bright green, heavily fertilised paddock runs right to the water. Cattle have trampled the bank. Green slime and algae mats cover the surface.' },
  { n: 'Estuary (town)', short: 'Estuary', s: 0.94, see: 'The creek widens past the town and meets the sea. The tide pushes seawater in twice a day.' }
];

/* ---------- pollution sources (between sites i-1 and i) ---------- */
export const SOURCES = [
  { k: 'sed', n: 'Building site', site: 1, s: 0.225, side: -1, ans: 0 },
  { k: 'oil', n: 'Carpark stormwater drain', site: 2, s: 0.385, side: 1, ans: 1 },
  { k: 'metal', n: 'Scrapyard', site: 3, s: 0.535, side: -1, ans: 2 },
  { k: 'nutr', n: 'Dairy & cropping farm', site: 4, s: 0.675, side: 1, ans: 3 }
];
export const POLLUTANTS = ['Sediment (soil and mud)', 'Oil, fuel and litter', 'Metals (scrap and rust)', 'Nutrients (fertiliser and manure)', 'Seawater salt', 'Sewage germs'];

/* ---------- field tests ---------- */
export const TESTS = [
  { k: 'turb', n: 'Turbidity', u: 'NTU', dp: 0, ic: '◐', inst: 'turbidity tube', what: 'how cloudy the water is. Suspended particles (soil, algae) scatter light.' },
  { k: 'cond', n: 'Conductivity', u: 'µS/cm', dp: 0, ic: '⚡', inst: 'conductivity probe', what: 'how much dissolved salt is in the water. Dissolved ions let electricity flow.' },
  { k: 'ph', n: 'pH', u: '', dp: 1, ic: '⚗', inst: 'pH meter', what: 'acidic (below 7) or basic (above 7). Healthy creeks are about 6.5 to 8.' },
  { k: 'do', n: 'Dissolved oxygen', u: 'mg/L', dp: 1, ic: 'O₂', inst: 'DO probe', what: 'oxygen gas dissolved in the water. Fish and bugs need more than about 6 mg/L.' },
  { k: 'no3', n: 'Nitrate', u: 'mg/L', dp: 1, ic: 'N', inst: 'nitrate test strip', what: 'a nutrient from fertiliser and manure. Above about 0.5 mg/L feeds algae blooms.' },
  { k: 'oil', n: 'Oil sheen', u: '', dp: 0, ic: '◍', inst: 'surface observation', what: 'an observation, not a number: is there a film of oil on the surface?' },
  { k: 'bugs', n: 'Water bugs', u: 'per net', dp: 0, ic: '🪲', inst: 'kick-net sample', what: 'how many water bugs (macroinvertebrates) live here. Sensitive bugs disappear when the water is polluted.' }
];
export const OILOBS = ['None', 'Slight film', 'Rainbow sheen', 'Thick film'];

// natural (unpolluted) creek, per site: turb, cond, ph, do, no3, oil, bugs
const CLEAN = [
  [5, 240, 7.1, 8.9, 0.1, 0, 34],
  [6, 250, 7.1, 8.8, 0.12, 0, 33],
  [6, 260, 7.1, 8.7, 0.15, 0, 32],
  [7, 270, 7.1, 8.6, 0.15, 0, 31],
  [7, 280, 7.2, 8.5, 0.2, 0, 30],
  [9, 2400, 7.8, 7.6, 0.25, 0, 22]
];
// what each pollutant adds at each site when its load = 1 (polluted)
const CONTRIB = {
  sed: { turb: [0, 234, 144, 108, 83, 46], ph: [0, 0.5, 0.2, 0.1, 0, 0], do: [0, -0.4, -0.3, -0.2, -0.2, -0.1], bugs: [0, -18, -12, -8, -6, -4] },
  oil: { oil: [0, 0, 2.2, 1.2, 0.6, 1.1], cond: [0, 0, 110, 90, 70, 50], do: [0, 0, -1.6, -1.0, -0.6, -0.3], bugs: [0, 0, -8, -6, -4, -2], turb: [0, 0, 10, 8, 6, 4] },
  litter: { bugs: [0, 0, -2, -2, -1, -1] },
  metal: { cond: [0, 0, 0, 190, 150, 90], ph: [0, 0, 0, -0.9, -0.5, -0.2], bugs: [0, 0, 0, -10, -6, -3], do: [0, 0, 0, -0.2, -0.2, -0.1] },
  nutr: { no3: [0, 0, 0, 0, 5.4, 2.2], do: [0, 0, 0, 0, -4.6, -1.8], ph: [0, 0, 0, 0, 1.5, 0.3], cond: [0, 0, 0, 0, 90, 60], bugs: [0, 0, 0, 0, -6, -3], turb: [0, 0, 0, 0, 12, 6] }
};
export const FULL = { sed: 1, oil: 1, litter: 1, metal: 1, nutr: 1 };

// true (noise-free) value of test ti at site si for given loads (+ extra effects from interventions)
export function trueVal(si, ti, loads = FULL, fx = {}) {
  const k = TESTS[ti].k; let v = CLEAN[si][ti];
  for (const p in CONTRIB) { const c = CONTRIB[p][k]; if (c) v += c[si] * (loads[p] ?? 1); }
  if (fx.algaecide && si >= 4) { if (k === 'do') v -= si === 4 ? 1.6 : 0.6; if (k === 'bugs') v -= 4; }
  if (k === 'bugs') v = Math.max(1, v);
  if (k === 'do') v = Math.max(0.8, v);
  return v;
}
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
// a measured value: true value + realistic instrument noise
export function measure(si, ti, loads, fx) {
  const k = TESTS[ti].k, v = trueVal(si, ti, loads, fx);
  if (k === 'oil') return Math.max(0, Math.min(3, Math.round(v)));
  if (k === 'bugs') return Math.max(0, Math.round(v + gauss() * 2));
  if (k === 'ph') return Math.round((v + gauss() * 0.1) * 10) / 10;
  if (k === 'do') return Math.round((v + gauss() * 0.2) * 10) / 10;
  if (k === 'no3') return Math.max(0, Math.round((v + gauss() * Math.max(0.04, v * 0.05)) * 10) / 10);
  if (k === 'turb') return Math.max(1, Math.round(v * (1 + gauss() * 0.06)));
  if (k === 'cond') return Math.round(v * (1 + gauss() * 0.03) / 5) * 5;
  return v;
}
export function fmt(ti, v) {
  if (v == null) return '–';
  const T = TESTS[ti]; if (T.k === 'oil') return OILOBS[v];
  return (T.dp ? v.toFixed(T.dp) : String(Math.round(v)));
}

// did reading ti get WORSE from site a (before) to site b (after)? 'yes' | 'no' | 'maybe' (borderline: not marked either way)
export function worse(ti, a, b) {
  if (a == null || b == null) return 'na';
  const k = TESTS[ti].k;
  let d, th;
  if (k === 'turb') { d = b - a; th = Math.max(15, a * 0.3); }
  else if (k === 'cond') { d = b - a; th = 60; }
  else if (k === 'ph') { d = Math.abs(b - 7) - Math.abs(a - 7); th = 0.35; }
  else if (k === 'do') { d = a - b; th = 0.8; }
  else if (k === 'no3') { d = b - a; th = 0.8; }
  else if (k === 'oil') { return b > a ? 'yes' : 'no'; }
  else if (k === 'bugs') { d = (a - b) / Math.max(1, a); th = 0.25; }
  return d >= th ? 'yes' : d >= th * 0.5 ? 'maybe' : 'no';
}

// health check of a full data set (sites 1..4, the reaches affected by sources). Returns fraction of criteria met.
export const HEALTH = [
  ['turb', v => v <= 25, 'Turbidity ≤ 25 NTU'], ['cond', v => v <= 450, 'Conductivity ≤ 450 µS/cm'], ['ph', v => v >= 6.5 && v <= 8, 'pH 6.5 to 8'],
  ['do', v => v >= 6, 'Dissolved oxygen ≥ 6 mg/L'], ['no3', v => v <= 0.7, 'Nitrate ≤ 0.7 mg/L'], ['oil', v => v === 0, 'No oil sheen'], ['bugs', v => v >= 20, 'Water bugs ≥ 20']
];
export function healthOf(data) {
  let ok = 0, n = 0; const fails = [];
  for (let si = 1; si <= 4; si++) HEALTH.forEach(([k, f, lab]) => { const ti = TESTS.findIndex(t => t.k === k); const v = data[si][ti]; n++; if (f(v)) ok++; else fails.push(si); });
  return { frac: ok / n, ok, n };
}

/* ---------- the beaker model: stand-ins ---------- */
export const STANDINS = [
  { k: 'soil', n: 'Garden soil', p: 'sed', good: true, m: 'Fine soil particles stay <b>suspended</b> and make the water cloudy, just like mud washed off a building site.' },
  { k: 'cookoil', n: 'Cooking oil', p: 'oil', good: true, m: 'Cooking oil does not dissolve and is <b>less dense</b> than water, so it floats as a layer, like motor oil from the carpark (but far less toxic).' },
  { k: 'salt', n: 'Salt + fertiliser solution', p: 'nutr', good: true, m: 'Salt and fertiliser <b>dissolve</b>: the particles spread out between water particles and become invisible, like nutrients and salts in real runoff.' },
  { k: 'iron', n: 'Iron filings', p: 'metal', good: true, m: 'Iron filings are dense, insoluble and <b>magnetic</b>: a safe stand-in for scrap metal.' },
  { k: 'paper', n: 'Paper scraps', p: 'litter', good: true, m: 'Paper scraps are large solid pieces that float for a while, like chip packets and bottles.' },
  { k: 'dye', n: 'Food colouring', p: null, good: false, m: 'Food colouring dissolves completely and only changes the colour. It does not behave like mud (which settles), oil (which floats) or metal (which sinks).' },
  { k: 'marbles', n: 'Glass marbles', p: null, good: false, m: 'Marbles are far too big and sink straight away. They don\'t make the water cloudy and aren\'t like any of our pollutants.' }
];
export const MODEL_ORDER = [
  { p: 'sed', n: 'sediment from the building site', want: 'soil' },
  { p: 'oil', n: 'oil and fuel from the carpark drain', want: 'cookoil' },
  { p: 'nutr', n: 'dissolved nutrients and salts from the farm', want: 'salt' },
  { p: 'metal', n: 'scrap metal from the scrapyard', want: 'iron' },
  { p: 'litter', n: 'litter from the carpark drain', want: 'paper' }
];

/* ---------- treatment techniques & trial simulator ---------- */
export const TECH = [
  { k: 'sieve', n: 'Sieve', prop: 'particle size (big pieces can\'t fit through the mesh)', d: 'Catches large solids like paper scraps. Small soil grains and liquids pass through.' },
  { k: 'funnel', n: 'Separating funnel', prop: 'density + not mixing (oil floats on water)', d: 'Oil and water form two layers. Open the tap to drain the water off the bottom and keep the oil in the funnel.' },
  { k: 'decant', n: 'Settle & decant', prop: 'density (heavy solids sink)', d: 'Leave it to stand so heavy solids sink, then pour the liquid off the top. Fine clay stays suspended; floating things pour off too.' },
  { k: 'filter', n: 'Filter', prop: 'particle size (tiny holes in filter paper)', d: 'Filter paper traps insoluble solids, even fine soil. Dissolved particles are far too small to be trapped. Large pieces and oil clog it.' },
  { k: 'magnet', n: 'Magnet', prop: 'magnetism (iron is attracted)', d: 'Pulls out iron filings. Has no effect on soil, oil, paper or salt.' },
  { k: 'distil', n: 'Distillation', prop: 'boiling point (water boils at 100 °C, salt stays behind)', d: 'Boil the water, cool the steam back into liquid in a clean flask. Removes dissolved salts. Never heat oil or paper: fire risk.' },
  { k: 'evap', n: 'Evaporation', prop: 'boiling point (water evaporates, solids stay)', d: 'Heats the water away to leave the dissolved solids behind as crystals. Good for getting salt back, but you lose the water.' },
  { k: 'chrom', n: 'Chromatography', prop: 'how strongly substances stick to paper', d: 'Separates tiny drops of dissolved dyes on paper. It can\'t treat a whole litre of water.' }
];
export const START = { litter: 100, oil: 100, silt: 100, iron: 100, salt: 100, vol: 1000 };
export const READ = [
  { k: 'turb', n: 'Turbidity', u: 'NTU', f: v => Math.round(2 + v.silt * 3.2 + v.iron * 0.35 + v.litter * 0.1), ok: x => x <= 10, tgt: '≤ 10' },
  { k: 'oil', n: 'Oil', u: '', f: v => v.oil > 60 ? 3 : v.oil > 15 ? 2 : v.oil > 3 ? 1 : 0, ok: x => x === 0, tgt: 'None', show: x => OILOBS[x] },
  { k: 'iron', n: 'Iron', u: 'g', f: v => Math.round(v.iron * 0.04 * 10) / 10, ok: x => x === 0, tgt: '0 g', show: x => x.toFixed(1) },
  { k: 'cond', n: 'Conductivity', u: 'µS/cm', f: v => Math.round((12 + v.salt * 30) / 5) * 5, ok: x => x <= 400, tgt: '≤ 400' },
  { k: 'litter', n: 'Litter', u: 'pieces', f: v => Math.round(v.litter * 0.24), ok: x => x === 0, tgt: '0' }
];
export const readAll = v => READ.map(r => r.f(v));

export function simulate(plan) {
  const v = { ...START }; const steps = []; let unsafe = false, lost = false, stop = false;
  for (const k of plan) {
    let m = '', ok = true, fx = k; const before = { ...v };
    if (stop) break;
    if (k === 'sieve') { m = v.litter ? 'Caught the paper scraps: they are bigger than the mesh holes. Soil, oil and dissolved salt went straight through.' : 'Nothing big left to catch. Wasted step.'; if (!v.litter) ok = false; v.litter = 0; v.vol -= 10; }
    else if (k === 'funnel') {
      if (v.litter) { m = 'Paper scraps jammed the narrow tap! Remove large pieces before using the separating funnel.'; ok = false; fx = 'jam'; }
      else if (v.oil) { m = 'The oil floated as a top layer. You drained the water out from underneath and kept the oil in the funnel.'; v.oil = 0; v.vol -= 50; }
      else { m = 'No oil layer left to separate. Wasted step.'; ok = false; }
    }
    else if (k === 'decant') {
      const had = v.silt > 35 || v.iron > 5;
      v.silt = Math.min(v.silt, 35); v.iron = Math.min(v.iron, 4); v.vol -= 70;
      m = had ? 'Heavy grains and iron filings sank to the bottom and stayed behind when you poured off the liquid. Fine clay stayed cloudy, and any floating oil or paper poured off with the water.' : 'Nothing heavy left to settle out. Wasted step.';
      if (!had) ok = false;
    }
    else if (k === 'filter') {
      if (v.litter) { m = 'Paper scraps clogged the filter paper and the water stopped dripping through. Use a sieve first.'; ok = false; fx = 'clog'; }
      else if (v.oil > 15) { m = 'Oil coated the filter paper and blocked it. Remove the oil first.'; ok = false; fx = 'clog'; }
      else { const had = v.silt > 1 || v.iron > 0; v.silt = Math.round(v.silt * 0.01 * 10) / 10; v.iron = 0; v.vol -= 40; m = had ? 'The filter paper trapped the soil and any iron filings (insoluble solids). The salt passed straight through: dissolved particles are far smaller than the holes.' : 'No insoluble solids left. Dissolved salt passes straight through filter paper. Wasted step.'; if (!had) ok = false; }
    }
    else if (k === 'magnet') { m = v.iron ? 'The magnet pulled out the iron filings. Nothing else in the water is magnetic.' : 'No iron left. Wasted step.'; if (!v.iron) ok = false; v.iron = 0; }
    else if (k === 'distil') {
      if (v.oil > 15) { m = 'UNSAFE: heating oily water is a fire risk. The hot oil spat and smoked, so the trial was stopped. Always remove oil before heating.'; unsafe = true; ok = false; stop = true; fx = 'fire'; }
      else if (v.litter) { m = 'UNSAFE: paper scraps scorched on the hot glass and started to smoke. Trial stopped. Remove solids before heating.'; unsafe = true; ok = false; stop = true; fx = 'fire'; }
      else if (v.silt + v.iron > 30) { m = 'The muddy water foamed and "bumped" violently as it boiled. Mud splashed over into the condenser, so the collected water is still cloudy. Remove the insoluble solids before you distil.'; v.silt = 8; v.iron = 0; v.salt = 2; v.oil = 0; v.vol -= 160; ok = false; fx = 'bump'; }
      else { m = 'The water boiled, the steam cooled in the condenser and dripped into a clean flask as pure water. The salt stayed behind in the hot flask.'; v.silt = 0; v.iron = 0; v.salt = 0; v.oil = 0; v.vol -= 120; }
    }
    else if (k === 'evap' && (v.oil > 15 || v.litter)) { m = 'UNSAFE: heating untreated water with ' + (v.oil > 15 ? 'oil' : 'paper scraps') + ' in it is a fire risk, whatever the heating method. Trial stopped. Remove oil and solids before heating.'; unsafe = true; ok = false; stop = true; fx = 'fire'; }
    else if (k === 'evap') { m = 'All the water evaporated away! White salt crystals are left in the basin, but there is no water left to return to the creek.'; v.salt = 0; v.silt = 0; v.oil = 0; v.vol = 0; lost = true; ok = false; stop = true; }
    else if (k === 'chrom') { m = 'Chromatography only separates tiny drops of dissolved dyes on paper. It can\'t treat a litre of water. Wasted step.'; ok = false; }
    steps.push({ k, m, ok, fx, before, after: { ...v } });
  }
  const r = readAll(v);
  const pass = !unsafe && !lost && READ.every((x, i) => x.ok(r[i])) && v.vol > 300;
  return { steps, v, r, unsafe, lost, pass };
}

/* ---------- catchment interventions ---------- */
export const BUDGET = 320;
export const FIXES = [
  { k: 'fence', src: 0, n: 'Silt fence', c: 40, eff: { sed: 0.45 }, d: 'A fabric fence along the downhill edge. Water seeps through slowly and the soil is trapped behind it (filtration).' },
  { k: 'basin', src: 0, n: 'Sediment basin', c: 90, eff: { sed: 0.4 }, d: 'A pond that holds runoff so soil settles to the bottom before the water overflows (sedimentation).' },
  { k: 'hose', src: 0, n: 'Hose mud into the gutter', c: 5, eff: { sed: 1.1 }, bad: true, d: 'Washes the mud off the site... straight into the stormwater drain and the creek.' },
  { k: 'gpt', src: 1, n: 'Gross pollutant trap', c: 70, eff: { litter: 0.1, oil: 0.9 }, d: 'An underground cage in the drain that catches litter and leaves (sieving).' },
  { k: 'ows', src: 1, n: 'Oil–water separator', c: 60, eff: { oil: 0.2 }, d: 'A tank where oil floats to the top and is skimmed off before the water leaves (density).' },
  { k: 'pipe', src: 1, n: 'Bigger drain pipe', c: 50, eff: { oil: 1.1, litter: 1.15 }, bad: true, d: 'Drains the carpark faster. It moves pollution into the creek faster too.' },
  { k: 'bund', src: 2, n: 'Bunding + covered storage', c: 60, eff: { metal: 0.15 }, d: 'A low wall around the yard and a roof over the scrap. Rain no longer washes rust and metals out.' },
  { k: 'dredge', src: 2, n: 'Dredge the creek bed', c: 150, eff: { metal: 0.85, sed: 0.9 }, bad: true, d: 'Digs polluted mud out of the creek once. The source keeps polluting, and dredging stirs mud up.' },
  { k: 'riparian', src: 3, n: 'Riparian planting + fencing', c: 60, eff: { nutr: 0.6, sed: 0.85 }, d: 'Native plants along the bank soak up nutrients and trap soil; a fence keeps cattle out of the creek.' },
  { k: 'fert', src: 3, n: 'Less fertiliser, not before rain', c: 20, eff: { nutr: 0.45 }, d: 'Use only what the crop needs and never spread it before a storm, so less washes off.' },
  { k: 'algaecide', src: 3, n: 'Spray algaecide on the creek', c: 50, eff: {}, bad: true, fx: 'algaecide', d: 'Kills the algae, but the dead algae rot and use up the oxygen. The nutrients are still coming in.' }
];
export function loadsFor(sel) {
  const L = { ...FULL }, fx = {};
  for (const f of FIXES) if (sel.has(f.k)) { for (const p in f.eff) L[p] *= f.eff[p]; if (f.fx) fx[f.fx] = 1; }
  for (const p in L) L[p] = Math.min(1.2, L[p]);
  return { L, fx };
}
