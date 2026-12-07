// Particle Lab data: atoms, particle templates, substances and the reasoning used to classify them.
// Pure data + text (no three.js) so it can be checked on its own.

// symbol: [ball radius, colour, metal?, name, legend css]
export const EL = {
  H: [0.055, 0xf2f2f2, 0, 'hydrogen', '#f2f2f2'],
  C: [0.08, 0x383c42, 0, 'carbon', '#3a3e44'],
  N: [0.078, 0x2f63e8, 0, 'nitrogen', '#2f63e8'],
  O: [0.078, 0xe3342b, 0, 'oxygen', '#e3342b'],
  Na: [0.09, 0x9a52de, 0, 'sodium', '#9a52de'],
  Cl: [0.13, 0x3ccf50, 0, 'chlorine', '#3ccf50'],
  Ar: [0.1, 0x9fe9f2, 0, 'argon', '#9fe9f2'],
  Ne: [0.088, 0xff8c70, 0, 'neon', '#ff8c70'],
  Cu: [0.11, 0xe08a5c, 1, 'copper', 'linear-gradient(135deg,#f3b48c,#b0582e)'],
  Fe: [0.11, 0xa9b0b8, 1, 'iron', 'linear-gradient(135deg,#e4e8ec,#7b828a)'],
  Au: [0.11, 0xffc845, 1, 'gold', 'linear-gradient(135deg,#fff0a0,#d29a18)'],
  Zn: [0.11, 0x9cb0c9, 1, 'zinc', 'linear-gradient(135deg,#dfe8f4,#7186a3)']
};

const D = Math.PI / 180;
const s52 = Math.sin(52.25 * D), c52 = Math.cos(52.25 * D);
const T = 0.17 / Math.sqrt(3);
// particle templates: n name, f formula, a atoms [el,x,y,z], b bonds [i,j,order]
export const MOL = {
  O2: { n: 'oxygen molecule', f: 'O₂', a: [['O', -0.1, 0, 0], ['O', 0.1, 0, 0]], b: [[0, 1, 2]] },
  N2: { n: 'nitrogen molecule', f: 'N₂', a: [['N', -0.095, 0, 0], ['N', 0.095, 0, 0]], b: [[0, 1, 3]] },
  H2: { n: 'hydrogen molecule', f: 'H₂', a: [['H', -0.075, 0, 0], ['H', 0.075, 0, 0]], b: [[0, 1, 1]] },
  Cl2: { n: 'chlorine molecule', f: 'Cl₂', a: [['Cl', -0.16, 0, 0], ['Cl', 0.16, 0, 0]], b: [[0, 1, 1]] },
  O3: { n: 'ozone molecule', f: 'O₃', a: [['O', 0, 0.06, 0], ['O', -0.17, -0.045, 0], ['O', 0.17, -0.045, 0]], b: [[0, 1, 2], [0, 2, 1]] },
  Ar: { n: 'argon atom', f: 'Ar', a: [['Ar', 0, 0, 0]] },
  Ne: { n: 'neon atom', f: 'Ne', a: [['Ne', 0, 0, 0]] },
  Cu: { n: 'copper atom', f: 'Cu', a: [['Cu', 0, 0, 0]] },
  Fe: { n: 'iron atom', f: 'Fe', a: [['Fe', 0, 0, 0]] },
  Au: { n: 'gold atom', f: 'Au', a: [['Au', 0, 0, 0]] },
  Zn: { n: 'zinc atom', f: 'Zn', a: [['Zn', 0, 0, 0]] },
  Cs: { n: 'carbon atom', f: 'C', a: [['C', 0, 0, 0]] },
  NaI: { n: 'sodium ion', f: 'Na⁺', a: [['Na', 0, 0, 0]] },
  ClI: { n: 'chloride ion', f: 'Cl⁻', a: [['Cl', 0, 0, 0]] },
  H2O: { n: 'water molecule', f: 'H₂O', a: [['O', 0, 0.04, 0], ['H', -0.16 * s52, 0.04 - 0.16 * c52, 0], ['H', 0.16 * s52, 0.04 - 0.16 * c52, 0]], b: [[0, 1, 1], [0, 2, 1]] },
  CO2: { n: 'carbon dioxide molecule', f: 'CO₂', a: [['C', 0, 0, 0], ['O', -0.2, 0, 0], ['O', 0.2, 0, 0]], b: [[0, 1, 2], [0, 2, 2]] },
  CO: { n: 'carbon monoxide molecule', f: 'CO', a: [['C', -0.095, 0, 0], ['O', 0.095, 0, 0]], b: [[0, 1, 3]] },
  CH4: { n: 'methane molecule', f: 'CH₄', a: [['C', 0, 0, 0], ['H', T, T, T], ['H', T, -T, -T], ['H', -T, T, -T], ['H', -T, -T, T]], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]] },
  NH3: { n: 'ammonia molecule', f: 'NH₃', a: [['N', 0, 0.05, 0], ...[0, 1, 2].map(i => ['H', 0.15 * Math.cos(i * 120 * D), -0.05, 0.15 * Math.sin(i * 120 * D)])], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1]] },
  GLU: glucose(),
  CLAY: { n: 'clay grain', f: 'clay', clay: true, a: [], rad: 0.21 }
};
// simplified glucose ring: 5 C + 1 O in a ring, OH groups and a CH2OH arm (most H on carbon hidden)
function glucose() {
  const a = [], b = [], R = 0.19;
  for (let i = 0; i < 6; i++) { const t = i * 60 * D; a.push([i === 0 ? 'O' : 'C', R * Math.cos(t), (i % 2 ? 0.035 : -0.035), R * Math.sin(t)]); b.push([i, (i + 1) % 6, 1]); }
  for (let i = 1; i <= 5; i++) {
    const t = i * 60 * D, cx = Math.cos(t), cz = Math.sin(t), up = i % 2 ? 1 : -1, base = a[i];
    if (i < 5) {
      const o = ['O', base[1] + cx * 0.13, base[2] + up * 0.11, base[3] + cz * 0.13]; a.push(o); b.push([i, a.length - 1, 1]);
      a.push(['H', o[1] + cx * 0.1, o[2] + up * 0.06, o[3] + cz * 0.1]); b.push([a.length - 2, a.length - 1, 1]);
    } else {
      const c6 = ['C', base[1] + cx * 0.15, base[2] + 0.1, base[3] + cz * 0.15]; a.push(c6); const ci = a.length - 1; b.push([i, ci, 1]);
      const o = ['O', c6[1] + cx * 0.08, c6[2] + 0.15, c6[3] + cz * 0.08]; a.push(o); b.push([ci, a.length - 1, 1]);
      a.push(['H', o[1] + 0.1, o[2] + 0.06, o[3]]); b.push([a.length - 2, a.length - 1, 1]);
    }
  }
  return { n: 'glucose molecule', f: 'C₆H₁₂O₆', a, b, simple: true };
}
for (const k in MOL) { const m = MOL[k]; m.k = k; if (!m.clay) m.rad = Math.max(...m.a.map(([e, x, y, z]) => Math.hypot(x, y, z) + EL[e][0])); m.els = m.clay ? [] : [...new Set(m.a.map(x => x[0]))]; }

const rep = (k, n) => Array(n).fill(k);
// substances. kind: 'mol' = list of particles scattered in the bubble; 'lat' = crystal/metal lattice (3x3x3)
export const CAT = [
  { k: 'element', n: 'Element', N: 'ELEMENT', pure: true, col: 0x48a6ff, css: '#48a6ff', dk: '#1d5fa8', sub: 'PURE SUBSTANCE' },
  { k: 'compound', n: 'Compound', N: 'COMPOUND', pure: true, col: 0xb27dff, css: '#b27dff', dk: '#6434b0', sub: 'PURE SUBSTANCE' },
  { k: 'mixture', n: 'Mixture', N: 'MIXTURE', pure: false, col: 0xff9a3c, css: '#ff9a3c', dk: '#b4520c', sub: 'IMPURE SUBSTANCE' }
];
export const SUBS = [
  { id: 'o2', name: 'Oxygen gas', f: 'O₂', cat: 0, mol: rep('O2', 8), fact: 'The oxygen we breathe.' },
  { id: 'n2', name: 'Nitrogen gas', f: 'N₂', cat: 0, mol: rep('N2', 8), fact: 'Most of the air is nitrogen.' },
  { id: 'h2', name: 'Hydrogen gas', f: 'H₂', cat: 0, mol: rep('H2', 9), fact: 'Used as a clean fuel in hydrogen buses.' },
  { id: 'cl2', name: 'Chlorine gas', f: 'Cl₂', cat: 0, mol: rep('Cl2', 6), fact: 'Used (in tiny amounts) to disinfect drinking water.' },
  { id: 'o3', name: 'Ozone', f: 'O₃', cat: 0, mol: rep('O3', 7), fact: 'The ozone layer blocks UV light. Three atoms joined, but all oxygen.' },
  { id: 'ar', name: 'Argon gas', f: 'Ar', cat: 0, mol: rep('Ar', 9), fact: 'Used inside light globes and for welding.' },
  { id: 'ne', name: 'Neon gas', f: 'Ne', cat: 0, mol: rep('Ne', 9), fact: 'Glows red-orange in neon signs.' },
  { id: 'cu', name: 'Copper metal', f: 'Cu', cat: 0, lat: () => 'Cu', fact: 'Copper wire carries electricity in your house.' },
  { id: 'fe', name: 'Iron metal', f: 'Fe', cat: 0, lat: () => 'Fe', fact: 'Pure iron is soft; most "iron" objects are really steel.' },
  { id: 'au', name: 'Gold metal', f: 'Au', cat: 0, lat: () => 'Au', fact: '24 carat gold is pure gold.' },
  { id: 'h2o', name: 'Pure water', f: 'H₂O', cat: 1, mol: rep('H2O', 8), fact: 'Distilled water: every particle is H₂O.' },
  { id: 'co2', name: 'Carbon dioxide', f: 'CO₂', cat: 1, mol: rep('CO2', 7), fact: 'You breathe it out; plants take it in.' },
  { id: 'ch4', name: 'Methane', f: 'CH₄', cat: 1, mol: rep('CH4', 7), fact: 'The main gas in natural gas for cooking.' },
  { id: 'nh3', name: 'Ammonia', f: 'NH₃', cat: 1, mol: rep('NH3', 7), fact: 'Made in huge amounts to produce fertiliser.' },
  { id: 'co', name: 'Carbon monoxide', f: 'CO', cat: 1, mol: rep('CO', 8), fact: 'A poisonous gas from car exhausts.' },
  { id: 'nacl', name: 'Sodium chloride (table salt)', f: 'NaCl', cat: 1, lat: (i, j, k) => (i + j + k) % 2 ? 'NaI' : 'ClI', fact: 'Pure salt crystals: sodium and chloride ions in a fixed 1 : 1 ratio.' },
  { id: 'glu', name: 'Glucose (a sugar)', f: 'C₆H₁₂O₆', cat: 1, mol: rep('GLU', 3), fact: 'The sugar your cells use for energy.' },
  { id: 'air', name: 'Air', f: 'N₂ + O₂ + Ar + CO₂', cat: 2, mol: ['N2', 'N2', 'N2', 'N2', 'O2', 'O2', 'Ar', 'CO2'], fact: 'About 78% nitrogen, 21% oxygen, 1% argon and a little CO₂.' },
  { id: 'sea', name: 'Seawater', f: 'H₂O + Na⁺ + Cl⁻', cat: 2, mol: [...rep('H2O', 6), 'NaI', 'ClI'], fact: 'Salt dissolved in water: a solution is a mixture.' },
  { id: 'mud', name: 'Muddy creek water', f: 'H₂O + clay', cat: 2, mol: ['CLAY', ...rep('H2O', 7)], fact: 'The clay grains can be filtered out.' },
  { id: 'soda', name: 'Fizzy soft drink', f: 'H₂O + CO₂ + sugar', cat: 2, mol: ['GLU', 'CO2', 'CO2', ...rep('H2O', 5)], fact: 'The CO₂ bubbles escape when you open the bottle.' },
  { id: 'hox', name: 'Hydrogen + oxygen gases', f: 'H₂ + O₂', cat: 2, mol: [...rep('H2', 5), ...rep('O2', 3)], fact: 'Two elements mixed, but not joined: not water!' },
  { id: 'bio', name: 'Biogas', f: 'CH₄ + CO₂', cat: 2, mol: [...rep('CH4', 5), ...rep('CO2', 3)], fact: 'Made by bacteria breaking down food scraps and manure.' },
  { id: 'sign', name: 'Neon sign gas', f: 'Ne + Ar', cat: 2, mol: [...rep('Ne', 5), ...rep('Ar', 4)], fact: 'Two elements mixed together in the glowing tube.' },
  { id: 'brass', name: 'Brass (an alloy)', f: 'Cu + Zn', cat: 2, lat: () => (Math.random() < 0.33 ? 'Zn' : 'Cu'), fact: 'Alloys are mixtures of metals. Brass is used for taps and trumpets.' },
  { id: 'steel', name: 'Steel (an alloy)', f: 'Fe + C', cat: 2, lat: () => 'Fe', extraC: 3, fact: 'A little carbon mixed into iron makes it much stronger.' }
];
export const byId = id => SUBS.find(s => s.id === id);

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five'];
const elNames = els => els.map(e => EL[e][3]);
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

// describe one kind of particle (used for on-model callouts)
export function featureText(m) {
  const M = MOL[m];
  if (M.clay) return 'clay grain: a huge cluster of many atoms';
  if (M.a.length === 1) return `${M.n} (${M.f})`;
  if (M.els.length === 1) return `${M.f}: ${NUM[M.a.length]} ${EL[M.els[0]][3]} atoms joined`;
  return `${M.f}: ${andList(elNames(M.els))} atoms joined${M.simple ? ' (simplified)' : ''}`;
}

// reasoning for a substance given its parts. Returns everything the UI needs to explain it.
export function analyse(sub, parts) {
  const counts = {};
  for (const p of parts) counts[p.m] = (counts[p.m] || 0) + 1;
  const kinds = Object.keys(counts).map(m => ({ m, count: counts[m], M: MOL[m] }));
  const n = parts.length, k0 = kinds[0].M;
  const A = { kinds, n, cat: sub.cat };
  const list = andList(kinds.map(k => `${k.M.n}s (${k.M.f})`.replace('glasss', 'glass')));
  if (sub.id === 'nacl') {
    A.step1 = 'It is one crystal of a single substance: sodium ions and chloride ions in a fixed 1 : 1 pattern.';
    A.step2 = 'Two kinds of atom (sodium and chlorine), chemically joined in a fixed ratio.';
    A.verdict = 'Na⁺ and Cl⁻ chemically joined in a fixed 1 : 1 ratio → <b>COMPOUND</b> (pure)';
    A.why = 'Salt is one substance: sodium and chloride ions are chemically joined in a fixed 1 : 1 ratio throughout the crystal. Two kinds of atom joined in a fixed ratio = compound.';
  } else if (sub.lat && sub.cat === 2) {
    const names = kinds.map(k => EL[k.M.els[0]][3]);
    A.step1 = `No: ${andList(names)} atoms are both there, mixed through the solid.`;
    A.step2 = 'Not needed: two kinds of particle already means more than one substance.';
    A.verdict = `${andList(names.map(x => x[0].toUpperCase() + x.slice(1)))} atoms mixed, not in a fixed ratio → <b>MIXTURE</b> (alloy)`;
    A.why = `This is an alloy: ${andList(names)} atoms are mixed together but not chemically joined in a fixed ratio. You can change the amounts. Alloys are mixtures.`;
  } else if (kinds.length > 1) {
    A.step1 = `No: ${NUM[kinds.length]} different kinds: ${list}.`;
    A.step2 = 'Not needed: more than one kind of particle already means more than one substance.';
    A.verdict = `${NUM[kinds.length][0].toUpperCase() + NUM[kinds.length].slice(1)} different kinds of particle, not joined → <b>MIXTURE</b> (impure)`;
    A.why = `Count the kinds of particle: ${list}. More than one kind of particle means more than one substance, so it is a mixture (impure). They are mixed, not chemically joined, so they can be separated by physical methods.`;
  } else if (k0.els.length === 1) {
    const e = EL[k0.els[0]][3];
    const solid = !!sub.lat;
    A.step1 = solid ? `Yes: every particle is a ${k0.n}.` : `Yes: all ${n} particles are ${k0.f}.`;
    A.step2 = `One kind only: ${e} (${colourWord(k0.els[0])}).`;
    A.verdict = k0.a.length > 1 ? `Only ${e} atoms (joined in ${k0.f}) → <b>ELEMENT</b> (pure)` : `Only ${e} atoms → <b>ELEMENT</b> (pure)`;
    A.why = k0.a.length > 1
      ? `Every particle is ${k0.f}. The atoms are joined, but they are ALL ${e} atoms: one kind of atom = element. Joined atoms only make a compound when they are different elements.`
      : `Every particle is a single ${e} atom. Only one kind of atom = element, a pure substance.`;
  } else {
    const es = elNames(k0.els);
    A.step1 = `Yes: all ${n} particles are ${k0.f}.`;
    A.step2 = `${NUM[es.length][0].toUpperCase() + NUM[es.length].slice(1)} kinds: ${andList(es)}, chemically joined.`;
    A.verdict = `Every particle is ${k0.f}: ${andList(es)} joined → <b>COMPOUND</b> (pure)`;
    A.why = `All the particles are identical (${k0.f}), so it is a pure substance. Inside each particle, ${andList(es)} atoms are chemically joined in a fixed ratio, so it is a compound.`;
  }
  return A;
}
function colourWord(e) { return { H: 'white', C: 'dark grey', N: 'blue', O: 'red', Na: 'purple', Cl: 'green', Ar: 'pale cyan', Ne: 'coral', Cu: 'copper', Fe: 'silver-grey', Au: 'gold', Zn: 'blue-grey' }[e]; }

// targeted tip: TIP[actual][chosen]
export const TIP = [
  [null, 'Joined atoms only make a compound if they are DIFFERENT elements. These are all the same colour.', 'Every particle here is identical, so there is only one substance. A mixture needs two or more kinds of particle.'],
  ['Look inside one particle: there are two or more colours of atom joined. One kind of atom only = element.', null, 'Only one substance is here. Its different elements are chemically joined in a fixed ratio (as molecules, or as a repeating lattice of ions like salt), which makes a compound, not a mixture.'],
  ['There is more than one kind of particle. Even a mix of two elements is a mixture.', 'The different particles are separate, not joined together in one particle. Separate kinds of particle = mixture.', null]
];
