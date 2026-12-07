// Desal Plant: simplified (but directionally correct) seawater reverse-osmosis plant model.
// Pure JS (no three.js) so it can be balance-tested in node.
// Units: time in simulated hours, flows in ML/day, pressure in bar, salinity (TDS) in mg/L.

export const K = {
  HOURS: 96,               // 4 simulated days
  SEA_TDS: 35500,          // mg/L, typical seawater
  PI_SEA: 27.4,            // bar, osmotic pressure of that seawater
  LOSS: 1.5,               // bar, pressure lost along the vessels
  TRAIN_Q: 75,             // ML/day per RO train at 22 bar net driving pressure, clean
  NDP_REF: 22,
  INTAKE_Q: 680,           // ML/day through clean screens
  FILTER_Q: 175,           // ML/day per media filter
  RES_CAP: 120,            // ML, city reservoir
  TDS_LIMIT: 500,          // mg/L, game drinking-water limit
  BRINE_LIMIT: 70000,      // mg/L, game licence limit at the outfall
  P_SAFE: 72,              // bar, above this membranes are damaged (game value)
  K_SALT: 0.0788,          // salt passage constant
  REMIN: 40,               // mg/L added by lime/CO2 remineralisation
  PRICE_KWH: 0.12, COAG_KG: 1.5,
  COST_CIP: 30000, COST_BW: 1500, COST_SCREEN: 1000,
  BUDGET: 520000,
  CIP_H: 6, BW_H: 1.5, SCREEN_H: 1, SCREEN_COOL: 4
};

// city demand shape (mean 1): night trough, morning and evening peaks
export function demandShape(h) {
  h = ((h % 24) + 24) % 24;
  const g = (c, w) => Math.exp(-0.5 * Math.pow(Math.min(Math.abs(h - c), 24 - Math.abs(h - c)) / w, 2));
  return 0.62 + 0.62 * g(7.5, 1.5) + 0.48 * g(18.5, 1.8) + 0.22 * g(12.5, 3);
}
const SHAPE_MEAN = (() => { let s = 0; for (let i = 0; i < 240; i++) s += demandShape(i / 10); return s / 240; })();

export function createSim(opts = {}) {
  const rand = opts.rand || Math.random;
  const jit = a => (rand() - 0.5) * 2 * a;
  // event timetable (sim hours), lightly randomised each play
  const ev = {
    drift: [13 + jit(1.5), 0], storm: [26 + jit(3), 0], bloom: [52 + jit(2), 0], heatForecast: 0, heat: [76 + jit(1.5), 0]
  };
  ev.drift[1] = ev.drift[0] + 5; ev.storm[1] = ev.storm[0] + 18; ev.bloom[1] = ev.bloom[0] + 20; ev.heat[1] = 96; ev.heatForecast = ev.heat[0] - 14;

  const S = {
    t: 0, P: 55, R: 0.40, dose: 1.0,
    screen: 0.12, screenClean: 0, screenCool: 0,
    filters: [0.22, 0.45, 0.10, 0.31].map(c => ({ clog: c, bw: 0 })),
    trains: [0.12, 0.30, 0.18, 0.44].map(f => ({ f, cip: 0 })),
    damage: 0, res: 72, cost: 0,
    turb: 1, weed: 0, algae: 0, demandMult: 1,
    ev, events: [],
    // live outputs
    o: {},
    // accumulators
    A: { dem: 0, sup: 0, prod: 0, tdsV: 0, okV: 0, kwh: 0, brineV: 0, brineOkV: 0, shortages: 0, inShort: false, lowRes: 1e9, maxTurb: 0, cips: 0, bws: 0, screens: 0, pSum: 0, rSum: 0, dSum: 0, n: 0, hours: 0, worstTds: 0, maxBrine: 0, peakDeficit: 0, sdiSum: 0, coagGood: 0, coagN: 0, cipInHeat: 0, cipInPeak: 0, overP: 0 },
    hist: [], // per 0.25 h: [t, demand, supply, res]
    log: []
  };

  function eventsAt(t) {
    const on = k => t >= ev[k][0] && t < ev[k][1];
    return { drift: on('drift'), storm: on('storm'), bloom: on('bloom'), heat: on('heat'), heatSoon: t >= ev.heatForecast && t < ev.heat[0] };
  }

  function env(t) {
    const E = eventsAt(t);
    let turb = 1.0 + 0.3 * Math.sin(t * 0.7), weed = 0.02, algae = 0;
    if (E.drift) weed = 0.45;
    if (E.storm) { const k = (t - ev.storm[0]) / (ev.storm[1] - ev.storm[0]); const s = Math.sin(Math.PI * Math.min(1, k * 1.25)); turb += 26 * Math.max(0, s); weed = 0.25 + 0.95 * Math.max(0, s); }
    else if (t > ev.storm[1] && t < ev.storm[1] + 8) turb += 5 * (1 - (t - ev.storm[1]) / 8);
    if (E.bloom) { const k = (t - ev.bloom[0]) / (ev.bloom[1] - ev.bloom[0]); algae = Math.sin(Math.PI * k); turb += 3 * algae; }
    const demandMult = E.heat ? 1.34 : 1;
    return { turb, weed, algae, demandMult, E };
  }

  // the physics: compute instantaneous plant state from controls + condition
  function solve() {
    const e = env(S.t); S.turb = e.turb; S.weed = e.weed; S.algae = e.algae; S.demandMult = e.demandMult;
    const o = S.o; o.E = e.E;
    o.demand = 226 / SHAPE_MEAN * demandShape(S.t) * S.demandMult; // ML/day
    // intake (screens)
    o.intakeCap = K.INTAKE_Q * (1 - 0.88 * Math.pow(S.screen, 1.5)) * (S.screenClean > 0 ? 0.5 : 1);
    // media filters
    const onF = S.filters.filter(f => f.bw <= 0);
    o.filterCap = onF.reduce((a, f) => a + K.FILTER_Q * (1 - 0.7 * f.clog * f.clog), 0);
    o.feedAvail = Math.min(o.intakeCap, o.filterCap);
    o.limit = o.intakeCap < o.filterCap ? 'screens' : 'filters';
    // osmotic pressure rises along the vessel as water is removed (brine gets saltier)
    const conc = 1 / (1 - S.R);
    o.piFeed = K.PI_SEA; o.piBrine = K.PI_SEA * conc; o.piAvg = K.PI_SEA * (1 + conc) / 2;
    o.ndp = S.P - o.piAvg - K.LOSS;
    // membranes
    const onT = S.trains.filter(r => r.cip <= 0);
    o.trainsOn = onT.length;
    const per = Math.max(0, o.ndp) / K.NDP_REF;
    o.memCap = onT.reduce((a, r) => a + K.TRAIN_Q * per * (1 - 0.75 * r.f), 0);
    o.fAvg = onT.length ? onT.reduce((a, r) => a + r.f, 0) / onT.length : 0;
    let qp = Math.min(o.memCap, S.R * o.feedAvail);
    o.bottleneck = o.memCap <= S.R * o.feedAvail ? 'membranes' : o.limit;
    o.turndown = false;
    if (S.res >= K.RES_CAP * 0.985 && qp > o.demand) { qp = o.demand; o.turndown = true; }
    if (o.ndp <= 0) { qp = 0; o.bottleneck = 'pressure'; }
    o.qp = qp; o.qf = qp / S.R; o.qb = o.qf - qp;
    o.flux = onT.length ? qp / (onT.length * K.TRAIN_Q) : 0;
    // coagulation + filtration -> fine particles reaching membranes (SDI)
    o.doseIdeal = 1.0 + 0.35 * S.turb + 3 * S.algae;
    const r = S.dose / o.doseIdeal;
    o.doseRatio = r;
    const clogAvg = onF.length ? onF.reduce((a, f) => a + f.clog, 0) / onF.length : 1;
    const short = 0.004 + 0.45 * Math.pow(1 - Math.min(1, r), 1.5);
    o.excess = Math.max(0, S.dose - 1.5 * o.doseIdeal - 0.5);
    o.filtTurb = S.turb * short * (1 + 1.5 * Math.max(0, clogAvg - 0.6) / 0.4) + 0.02;
    o.sdi = Math.min(6.5, 1.5 + 2.2 * Math.log(1 + o.filtTurb / 0.08) + 1.5 * S.algae * (1 - 0.6 * Math.min(1, r)) + 0.4 * o.excess);
    // product quality: salt crosses at a roughly fixed rate, water crosses in proportion to net pressure
    const cAvg = K.SEA_TDS * (1 + conc) / 2;
    o.perm = K.K_SALT * cAvg / Math.max(0.6, o.ndp) * (1 + 1.2 * o.fAvg) * (1 + 3 * S.damage);
    o.tds = Math.min(9999, o.perm + K.REMIN);
    o.brine = K.SEA_TDS * conc;
    // energy (kWh per m3 of product). HP pump efficiency 80 %, energy recovery device returns 95 % of brine energy
    const bracket = 1 / S.R - 0.95 * (1 / S.R - 1);
    o.secRO = S.P / 36 / 0.8 * bracket;
    o.secNoERD = S.P / 36 / 0.8 / S.R + 0.30 / S.R + 0.25;
    o.sec = o.secRO + 0.30 / S.R + 0.25;
    o.coagKgDay = S.dose * o.qf; // mg/L * ML/day = kg/day
    o.costRate = (o.sec * o.qp * 1000 * K.PRICE_KWH + o.coagKgDay * K.COAG_KG) / 24; // $ per hour
    o.resPct = S.res / K.RES_CAP;
    // Divert batches above the model product-salinity limit before storage.
    o.supply = o.tds <= K.TDS_LIMIT ? qp : 0;
    return o;
  }

  function step(dt) { // dt in sim hours
    if (S.done) return;
    const o = solve();
    const t = S.t;
    // timers
    if (S.screenClean > 0) { S.screenClean -= dt; if (S.screenClean <= 0) { S.screen = 0.03; S.screenCool = K.SCREEN_COOL; } }
    else if (S.screenCool > 0) S.screenCool -= dt;
    S.filters.forEach(f => { if (f.bw > 0) { f.bw -= dt; if (f.bw <= 0) { f.bw = 0; f.clog = 0.03; } } });
    S.trains.forEach(r => { if (r.cip > 0) { r.cip -= dt; if (r.cip <= 0) { r.cip = 0; r.f = 0.04; } } });
    // screens block with seaweed and debris
    if (S.screenClean <= 0) S.screen = Math.min(1, S.screen + (0.0025 + 0.10 * S.weed) * dt * (o.qf / 450 + 0.3));
    // filters clog with particles (more with turbidity; more floc if over-dosed)
    const onF = S.filters.filter(f => f.bw <= 0);
    const share = onF.length ? o.qf / onF.length / K.FILTER_Q : 0;
    const flocF = 1 + 0.25 * Math.min(2, o.doseRatio) + 0.3 * o.excess;
    onF.forEach(f => { f.clog = Math.min(1, f.clog + 0.0045 * Math.pow(S.turb, 0.8) * share * flocF * dt); });
    // membrane fouling
    const fr = 0.0052 * Math.pow(Math.max(0, o.sdi - 1.5), 1.6) * Math.max(0.3, o.flux * o.flux) + 0.008 * S.algae + 0.002 * o.excess + 0.012 * Math.max(0, S.R - 0.5) * 10;
    S.trains.forEach(r => { if (r.cip <= 0 && o.qp > 0) r.f = Math.min(1, r.f + fr * dt * (0.8 + 0.4 * r.f)); });
    o.foulRate = fr;
    // damage: over-pressure compacts/tears membranes; extreme fouling damages them
    if (S.P > K.P_SAFE) { S.damage += 0.065 * (S.P - K.P_SAFE) / 8 * dt; S.A.overP += dt; }
    S.trains.forEach(r => { if (r.f > 0.85 && r.cip <= 0) S.damage += 0.01 * dt; });
    S.damage = Math.min(1, S.damage);
    // reservoir
    const dem = o.demand;
    let sup = dem;
    S.res += (o.supply - dem) * dt / 24;
    if (S.res < 0) { sup = dem + S.res * 24 / dt; S.res = 0; }
    S.res = Math.min(K.RES_CAP, S.res);
    // costs
    S.cost += o.costRate * dt;
    // stats
    const A = S.A, v = o.qp * dt / 24;
    A.dem += dem * dt / 24; A.sup += sup * dt / 24; A.prod += v;
    A.tdsV += o.tds * v; if (o.tds <= K.TDS_LIMIT) A.okV += v;
    A.kwh += o.sec * v * 1000; // ML -> 1000 m3
    A.brineV += o.qb * dt / 24; if (o.brine <= K.BRINE_LIMIT) A.brineOkV += o.qb * dt / 24;
    A.lowRes = Math.min(A.lowRes, S.res / K.RES_CAP);
    A.maxTurb = Math.max(A.maxTurb, S.turb);
    A.pSum += S.P * dt; A.rSum += S.R * dt; A.dSum += S.dose * dt; A.hours += dt; A.sdiSum += o.sdi * dt;
    A.coagN += dt; if (o.doseRatio >= 0.85 && o.excess <= 0) A.coagGood += dt;
    if (o.qp > 0) A.worstTds = Math.max(A.worstTds, o.tds);
    A.maxBrine = Math.max(A.maxBrine, o.qb > 0 ? o.brine : 0);
    const low = S.res / K.RES_CAP < 0.12;
    if (low && !A.inShort) { A.shortages++; A.inShort = true; S.log.push([t, 'shortage']); }
    if (S.res / K.RES_CAP > 0.2) A.inShort = false;
    // history for the graph
    if (!S.hist.length || t - S.hist[S.hist.length - 1][0] >= 0.25) S.hist.push([t, dem, o.supply, S.res / K.RES_CAP]);
    S.t += dt;
    if (S.res <= 0) { S.done = 'dry'; }
    else if (S.damage >= 1) { S.done = 'membrane'; }
    else if (S.t >= K.HOURS) { S.done = 'end'; }
  }

  // operator actions. return {ok, msg}
  const act = {
    screens() {
      if (S.screenClean > 0) return { ok: false, msg: 'The screens are already being cleaned.' };
      if (S.screenCool > 0) return { ok: false, msg: `The screen crew is busy for another ${S.screenCool.toFixed(1)} h.` };
      S.screenClean = K.SCREEN_H; S.cost += K.COST_SCREEN; S.A.screens++; S.log.push([S.t, 'screens', S.screen]); return { ok: true };
    },
    backwash() {
      if (S.filters.some(f => f.bw > 0)) return { ok: false, msg: 'One filter is already backwashing. Only one at a time can be offline.' };
      let i = 0; S.filters.forEach((f, j) => { if (f.clog > S.filters[i].clog) i = j; });
      S.filters[i].bw = K.BW_H; S.cost += K.COST_BW; S.A.bws++; S.log.push([S.t, 'backwash', i]); return { ok: true, i };
    },
    cip() {
      if (S.trains.some(r => r.cip > 0)) return { ok: false, msg: 'A train is already being cleaned. Only one can be offline at a time.' };
      let i = 0; S.trains.forEach((r, j) => { if (r.f > S.trains[i].f) i = j; });
      S.trains[i].cip = K.CIP_H; S.cost += K.COST_CIP; S.A.cips++;
      const e = eventsAt(S.t); if (e.heat) S.A.cipInHeat++;
      S.log.push([S.t, 'cip', i]); return { ok: true, i };
    }
  };

  function summary() {
    const A = S.A, prod = Math.max(1e-6, A.prod);
    return {
      demand: A.dem, supplied: A.sup, frac: A.sup / Math.max(1e-6, A.dem), produced: A.prod,
      tdsAvg: A.tdsV / prod, okFrac: A.okV / prod, sec: A.kwh / (prod * 1000),
      brineOk: A.brineV > 0 ? A.brineOkV / A.brineV : 1, cost: S.cost, costKL: S.cost / (prod * 1e6 / 1000),
      shortages: A.shortages, lowRes: A.lowRes === 1e9 ? S.res / K.RES_CAP : A.lowRes,
      pAvg: A.pSum / Math.max(1e-6, A.hours), rAvg: A.rSum / Math.max(1e-6, A.hours), doseAvg: A.dSum / Math.max(1e-6, A.hours),
      sdiAvg: A.sdiSum / Math.max(1e-6, A.hours), coagGood: A.coagGood / Math.max(1e-6, A.coagN),
      maxTurb: A.maxTurb, cips: A.cips, bws: A.bws, screens: A.screens, damage: S.damage, worstTds: A.worstTds, maxBrine: A.maxBrine, overP: A.overP,
      hours: A.hours
    };
  }

  // balanced score: five areas, each 0..1. No single control can max them all.
  function score(sm = summary()) {
    const c = (v) => Math.max(0, Math.min(1, v));
    const parts = {
      supply: c((sm.frac - 0.9) / 0.1 - 0.15 * sm.shortages),
      quality: c((sm.okFrac - 0.7) / 0.3) * c((700 - sm.tdsAvg) / 300 + 0.4),
      energy: c((4.2 - sm.sec) / 1.0),
      environment: c((sm.brineOk - 0.7) / 0.3),
      care: c(1 - Math.max(0, sm.cost - K.BUDGET) / (K.BUDGET * 0.2)) * c(1 - sm.damage * 1.5)
    };
    const vals = Object.values(parts), avg = vals.reduce((a, b) => a + b, 0) / vals.length, min = Math.min(...vals);
    const stars = avg >= 0.8 && min >= 0.5 ? 3 : avg >= 0.6 ? 2 : 1;
    return { parts, avg, min, stars };
  }

  solve();
  const demandAt = h => 226 / SHAPE_MEAN * demandShape(h) * env(h).demandMult;
  return { S, K, solve, step, act, summary, score, eventsAt, env, demandAt };
}
