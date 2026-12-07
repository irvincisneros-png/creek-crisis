// Coolamon Camp: granular yandying model (pure JS, no three.js so it can be unit-tested in node).
// A simplified, explainable model of a shaken shallow dish:
//  - every grain has a position on the dish (x along the length: -a = back, +a = front lip; z across)
//    and a depth d in the layer (0 = top surface of the pile, 1 = down on the wood).
//  - steady rhythmic agitation lets small dense grains slip down through the gaps between bigger
//    grains (d -> 1) while big light seeds/husks are pushed up (d -> 0): stratification.
//  - the yandying motion carries the top layer forward and the bottom layer back.
//  - tilting the front lip down lets the loose top layer slide forward; the bottom layer grips the wood.
//  - too-fast shaking throws grains over the rim and stirs the layers back together.
//  - a toss lifts the mixture: light flakes on top are caught by the breeze (winnowing).

export const DISH = { a: 0.30, b: 0.118, D: 0.05, p: 2.3, lift: 0.024, t: 0.012 };
const { a: A_, b: B_, D: D_, p: P_, lift: L_ } = DISH;

// inner surface height (dish-local, rim of the bowl ~0, bottom ~ -D)
export function surfY(x, z) {
  const r = Math.sqrt((x / A_) ** 2 + (z / B_) ** 2);
  return -D_ * (1 - Math.pow(Math.min(r, 1.25), P_)) + L_ * (x / A_) ** 2;
}
export function surfSlope(x, z) {
  const e = 0.002;
  return [(surfY(x + e, z) - surfY(x - e, z)) / (2 * e), (surfY(x, z + e) - surfY(x, z - e)) / (2 * e)];
}
export const rNorm = (x, z) => Math.sqrt((x / A_) ** 2 + (z / B_) ** 2);

// k: how fast it finds its layer when shaken well; top: preferred depth; mob: how freely it moves;
// vol: how much pile height one grain makes; blow: chance the breeze takes it when tossed (from the top layer)
export const TYPES = {
  seed: { k: 0.34, top: 0.0, mob: 1.0, vol: 1.0, blow: 0.0, name: 'mulga seeds' },
  husk: { k: 0.42, top: 0.0, mob: 0.45, vol: 0.55, blow: 0.88, name: 'pod fragments' },
  sand: { k: 0.40, top: 1.0, mob: 0.55, vol: 0.16, blow: 0.01, name: 'sand and grit' },
  ash: { k: 0.30, top: 0.86, mob: 0.5, vol: 0.12, blow: 0.6, name: 'ash' }
};

export const IN = 0, FLY = 1, LOST = 2, GOT = 3, BLOWN = 4;
const NX = 28, NZ = 12;
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };

export function createSim(spec, o = {}) {
  const grains = [];
  const cx = o.cx ?? -0.02, sx = o.sx ?? 0.085, sz = o.sz ?? 0.045;
  for (const t of ['seed', 'husk', 'sand', 'ash']) for (let i = 0; i < (spec[t] || 0); i++) {
    let x, z; do { x = cx + gauss() * sx; z = gauss() * sz; } while (rNorm(x, z) > 0.8);
    grains.push({ t, x, z, d: Math.random(), coarse: t === 'sand' && Math.random() < 0.08, vx: 0, vz: 0, s: IN, fx: 0, fy: 0, fz: 0, fvx: 0, fvy: 0, fvz: 0, land: 0, life: 0, why: '', rot: Math.random() * 6.28, sc: 0.8 + Math.random() * 0.4, j: Math.random() * 6.28 });
  }
  const H = new Float32Array(NX * NZ);
  const S = { grains, H, NX, NZ, time: 0, spilled: { seed: 0, husk: 0, sand: 0, ash: 0 }, blown: { seed: 0, husk: 0, sand: 0, ash: 0 }, got: { seed: 0, husk: 0, sand: 0, ash: 0 }, total: { ...spec }, scoops: [], hScale: o.hScale ?? 0.0011, events: [] };
  const cell = (x, z) => [Math.max(0, Math.min(NX - 1, Math.floor((x + A_) / (2 * A_) * NX))), Math.max(0, Math.min(NZ - 1, Math.floor((z + B_) / (2 * B_) * NZ)))];
  S.cellW = 2 * A_ / NX; S.cellD = 2 * B_ / NZ;
  function grid() {
    H.fill(0);
    for (const g of grains) if (g.s === IN || (g.s === FLY && g.land)) { const [i, k] = cell(g.x, g.z); H[k * NX + i] += TYPES[g.t].vol; }
    // light smoothing so the pile looks like a heap, not a bar chart
    const T = H.slice();
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      let s = T[k * NX + i] * 4, n = 4;
      if (i > 0) { s += T[k * NX + i - 1]; n++; } if (i < NX - 1) { s += T[k * NX + i + 1]; n++; }
      if (k > 0) { s += T[(k - 1) * NX + i]; n++; } if (k < NZ - 1) { s += T[(k + 1) * NX + i]; n++; }
      H[k * NX + i] = s / n * S.hScale;
    }
  }
  // pile height (m) at a point, bilinear
  S.h = (x, z) => {
    const fx = (x + A_) / (2 * A_) * NX - 0.5, fz = (z + B_) / (2 * B_) * NZ - 0.5;
    const i0 = Math.max(0, Math.min(NX - 2, Math.floor(fx))), k0 = Math.max(0, Math.min(NZ - 2, Math.floor(fz)));
    const u = Math.max(0, Math.min(1, fx - i0)), v = Math.max(0, Math.min(1, fz - k0));
    const h00 = H[k0 * NX + i0], h10 = H[k0 * NX + i0 + 1], h01 = H[(k0 + 1) * NX + i0], h11 = H[(k0 + 1) * NX + i0 + 1];
    return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
  };
  S.grid = grid; grid();

  function launch(g, vx, vy, vz, land) {
    g.s = FLY; g.land = land; g.fx = g.x; g.fz = g.z; g.fy = surfY(g.x, g.z) + S.h(g.x, g.z) * (1 - g.d) + 0.002;
    g.fvx = vx; g.fvy = vy; g.fvz = vz; g.life = 0;
  }
  S.wind = [-0.55, 0, -0.85];

  // inp: {agit 0..1.5 (how hard it's being shaken), good 0..1 (steady rhythm in the ideal band), excess 0..1 (too fast), tilt -1..1}
  S.step = (dt, inp = {}) => {
    const agit = inp.agit || 0, good = inp.good || 0, excess = inp.excess || 0, tilt = inp.tilt || 0;
    S.time += dt; grid();
    const damp = Math.exp(-8 * dt), tiltSlope = tilt * 0.16, G = 1.6, DRIFT = 0.26, SPREAD = 0.9;
    for (const g of grains) {
      if (g.s === FLY) { fly(g, dt); continue; }
      if (g.s !== IN) continue;
      const T = TYPES[g.t];
      // ---- vertical sorting (stratification) ----
      // coarse grit is about the size of a seed, so it only sinks slowly (separation by size works best when sizes differ)
      const k = g.coarse ? 0.1 : T.k, top = g.coarse ? 0.7 : T.top;
      g.d += (top - g.d) * (1 - Math.exp(-k * good ** 1.5 * 1.15 * dt));
      g.d += gauss() * Math.sqrt(dt) * (0.06 * agit + 0.55 * excess);
      g.d = Math.max(0, Math.min(1, g.d));
      // ---- sideways motion ----
      const [slx, slz] = surfSlope(g.x, g.z);
      const e = 0.012, hx = (S.h(g.x + e, g.z) - S.h(g.x - e, g.z)) / (2 * e), hz = (S.h(g.x, g.z + e) - S.h(g.x, g.z - e)) / (2 * e);
      const layer = 0.3 + 0.7 * (1 - g.d);
      const mob = (0.06 + 0.94 * Math.min(1, agit)) * T.mob * layer;
      // a tilted dish: the loose top layer slides even when the dish is still (seeds roll, sand grips)
      const slide = Math.abs(tilt) > 0.05 ? T.mob * (1 - g.d) ** 2 * (0.35 + 0.65 * Math.min(1, agit)) : 0;
      let ax = -slx * G * mob + tiltSlope * G * 1.4 * slide - hx * SPREAD * (0.25 + agit) * T.mob;
      let az = -slz * G * mob - hz * SPREAD * (0.25 + agit) * T.mob;
      ax += good * DRIFT * ((1 - g.d) - 0.25 * g.d) * (g.t === 'seed' ? 1 : 0.8);
      ax += gauss() * 0.35 * agit; az += gauss() * 0.3 * agit;
      g.vx = g.vx * damp + ax * dt; g.vz = g.vz * damp + az * dt;
      g.x += g.vx * dt; g.z += g.vz * dt;
      // ---- the rim ----
      const r = rNorm(g.x, g.z);
      // shaken too hard: loose grains near the edge jump the rim
      if (excess > 0 && r > 0.62 && g.d < 0.55 && Math.random() < excess * 1.4 * dt * (r - 0.5) * 3) {
        const nx = g.x / A_ / A_, nz = g.z / B_ / B_, nl = Math.hypot(nx, nz) || 1;
        launch(g, nx / nl * 0.7 + gauss() * 0.1, 0.9 + Math.random() * 0.5, nz / nl * 0.7 + gauss() * 0.1, 0); g.why = 'spill'; continue;
      }
      // tipped too far: the top layer slides over the front lip
      if (tilt > 0.72 && g.x > A_ * 0.78 && g.d < 0.4 && Math.random() < (tilt - 0.72) * 5 * dt) { launch(g, 0.35, 0.2, gauss() * 0.1, 0); g.why = 'spill'; continue; }
      // agitation can lift a few light flakes on the very top into the breeze
      if (T.blow > 0.3 && g.d < 0.12 && agit > 0.5 && Math.random() < 0.025 * agit * dt * 60 / 60) { launch(g, S.wind[0] * 0.3, 0.6, S.wind[2] * 0.3, 0); g.why = 'blow'; continue; }
      if (r > 0.9) { const k = 0.9 / r; g.x *= k; g.z *= k; g.vx *= -0.2; g.vz *= -0.2; }
    }
    S.events.length = 0;
  };

  function fly(g, dt) {
    g.life += dt;
    const T = TYPES[g.t], blowing = g.why === 'blow';
    if (blowing) { // drag towards the wind; flakes flutter and sink slowly
      const k = 1 - Math.exp(-3 * dt);
      g.fvx += (S.wind[0] - g.fvx) * k; g.fvz += (S.wind[2] - g.fvz) * k; g.fvy += (-0.25 - g.fvy) * k + Math.sin(g.life * 9 + g.j) * 0.6 * dt;
    } else g.fvy -= 9.8 * dt;
    g.fx += g.fvx * dt; g.fy += g.fvy * dt; g.fz += g.fvz * dt;
    if (g.land) { // tossed: comes back down into the dish
      const y0 = surfY(g.fx, g.fz) + S.h(g.fx, g.fz) * (1 - g.d);
      if (g.fvy < 0 && g.fy <= y0) { g.s = IN; g.land = 0; g.x = g.fx; g.z = g.fz; g.vx = g.fvx * 0.3; g.vz = g.fvz * 0.3; const r = rNorm(g.x, g.z); if (r > 0.9) { g.x *= 0.9 / r; g.z *= 0.9 / r; } }
      return;
    }
    const groundY = -DISH.D - DISH.t + 0.006;
    if ((!blowing && g.fy < groundY && rNorm(g.fx, g.fz) > 1.02) || g.life > 3.2) {
      g.s = blowing ? BLOWN : LOST;
      (blowing ? S.blown : S.spilled)[g.t]++;
      S.events.push([g.s, g.t]);
    }
    // grains thrown out fall past the rim: keep them outside the bowl
    if (!blowing && rNorm(g.fx, g.fz) < 1.02 && g.fy < surfY(g.fx, g.fz) + 0.004 && g.life > 0.05) { const r = rNorm(g.fx, g.fz) || 1; g.fx *= 1.03 / r; g.fz *= 1.03 / r; }
  }

  // toss: flick the dish up. Everything rises a few cm; flakes on top are caught by the breeze.
  S.toss = () => {
    let caught = { seed: 0, husk: 0, sand: 0, ash: 0 };
    for (const g of grains) {
      if (g.s !== IN) continue;
      const T = TYPES[g.t];
      const p = T.blow * (g.d < 0.55 ? 1 - g.d * 0.9 : 0.12);
      if (Math.random() < p) { launch(g, S.wind[0] * 0.4 + gauss() * 0.1, 0.8 + Math.random() * 0.5, S.wind[2] * 0.4 + gauss() * 0.1, 0); g.why = 'blow'; caught[g.t]++; continue; }
      if (g.t === 'seed' && Math.random() < 0.006) { launch(g, gauss() * 0.4, 1.1, 0.5 + Math.random() * 0.3, 0); g.why = 'spill'; continue; }
      // the toss stirs the layers a little
      g.d += (Math.random() - g.d) * 0.3;
      launch(g, gauss() * 0.05, 0.55 + Math.random() * 0.35 - g.d * 0.2, gauss() * 0.04, 1);
    }
    return caught;
  };

  // scoop: the front-top region (front part of the dish, upper half of the layer)
  S.zoneX = A_ * 0.3;
  S.inZone = g => g.s === IN && g.x > S.zoneX && g.d < 0.5;
  S.scoop = () => {
    const c = { seed: 0, husk: 0, sand: 0, ash: 0 };
    for (const g of grains) if (S.inZone(g)) { g.s = GOT; c[g.t]++; S.got[g.t]++; }
    S.scoops.push(c); return c;
  };

  S.stats = () => {
    const st = { inDish: { seed: 0, husk: 0, sand: 0, ash: 0 }, top: { seed: 0, husk: 0, sand: 0, ash: 0 }, zone: { seed: 0, husk: 0, sand: 0, ash: 0 }, topN: 0, zoneN: 0, sx: 0, sn: 0, gx: 0, gn: 0, dSeed: 0, dFine: 0, nf: 0 };
    for (const g of grains) {
      if (g.s !== IN) continue;
      st.inDish[g.t]++;
      if (g.d < 0.4) { st.top[g.t]++; st.topN++; }
      if (S.inZone(g)) { st.zone[g.t]++; st.zoneN++; }
      if (g.t === 'seed') { st.sx += g.x; st.sn++; st.dSeed += g.d; } else if (g.t === 'sand' || g.t === 'ash') { st.gx += g.x; st.gn++; st.dFine += g.d; st.nf++; }
    }
    st.fineTop = st.topN ? (st.top.sand + st.top.ash) / st.topN : 0;
    st.huskTop = st.topN ? st.top.husk / st.topN : 0;
    st.zonePurity = st.zoneN ? st.zone.seed / st.zoneN : 0;
    st.seedX = st.sn ? st.sx / st.sn : 0; st.fineX = st.gn ? st.gx / st.gn : 0;
    st.seedD = st.sn ? st.dSeed / st.sn : 0; st.fineD = st.nf ? st.dFine / st.nf : 0;
    // 0..1: how layered the pile is (seeds high, fine stuff low)
    st.strat = Math.max(0, Math.min(1, (st.fineD - st.seedD) / 0.75));
    return st;
  };
  return S;
}
