// Desal Plant HUD helpers: particle-level membrane inset (osmosis vs reverse osmosis) and the 24 h demand/supply graph.

// ---------- membrane inset ----------
export function createInset(canvas) {
  const W = 236, H = 132, dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const g = canvas.getContext('2d'); g.scale(dpr, dpr);
  const MX = W / 2, TOP = 18, BOT = H - 18;
  const parts = [];
  const add = (type, side) => parts.push({ type, x: side < 0 ? 12 + Math.random() * (MX - 22) : MX + 8 + Math.random() * (MX - 20), y: TOP + 4 + Math.random() * (BOT - TOP - 8), vx: 0, vy: 0, flash: 0 });
  for (let i = 0; i < 46; i++) add('w', -1);
  for (let i = 0; i < 40; i++) add('w', 1);
  for (let i = 0; i < 7; i++) { add('na', -1); add('cl', -1); }
  const I = { mode: 'ro', P: 60, pi: 38, tds: 250, run: true, crossed: 0, leaked: 0, rate: 0, net: 0 };
  let acc = 0, crossAcc = 0, t = 0;
  function step(dt) {
    t += dt;
    const ro = I.mode === 'ro';
    // net driving pressure: reverse osmosis uses the live plant pressure; osmosis = no applied pressure
    const ndp = ro ? I.P - I.pi : -I.pi;
    I.net = ndp;
    for (const p of parts) {
      const m = p.type === 'w' ? 1 : 0.45; // ions (with their hydration shells) move more slowly
      p.vx += (Math.random() - 0.5) * 260 * dt * m; p.vy += (Math.random() - 0.5) * 260 * dt * m;
      // bulk drift toward the membrane on the pressurised side
      if (ro && p.x < MX && I.run) p.vx += Math.max(0, ndp) * 0.35 * dt;
      p.vx *= 0.94; p.vy *= 0.94;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y < TOP + 3) { p.y = TOP + 3; p.vy = Math.abs(p.vy); } if (p.y > BOT - 3) { p.y = BOT - 3; p.vy = -Math.abs(p.vy); }
      if (p.x < 6) { p.x = 6; p.vx = Math.abs(p.vx); } if (p.x > W - 6) { p.x = W - 6; p.vx = -Math.abs(p.vx); }
      p.flash = Math.max(0, p.flash - dt * 2.5);
      // membrane interaction
      const left = p.x < MX;
      const nearM = Math.abs(p.x - MX) < 3;
      if (nearM) {
        let pass = false;
        if (p.type === 'w') {
          // water crosses in the direction of the net push; a little back-and-forth diffusion always happens
          const dirLR = left ? 1 : -1;
          const push = ndp * dirLR; // positive when this crossing goes "with" the net push
          const prob = 0.10 + Math.max(0, push) / 40 * 0.85 - Math.max(0, -push) / 40 * 0.1;
          pass = Math.random() < Math.max(0.02, Math.min(0.95, prob));
          if (pass) { if (left) { I.crossed++; crossAcc++; } else I.crossed--; }
        } else {
          // ions are almost always rejected; a few leak, more when the net pressure is low
          const leak = ro && left ? Math.min(0.25, I.tds / 9000) : 0;
          pass = left && Math.random() < leak;
          if (pass) I.leaked++;
        }
        if (pass) { p.x = left ? MX + 4 : MX - 4; p.vx = (left ? 1 : -1) * Math.abs(p.vx || 20); p.flash = 1; }
        else { p.x = left ? MX - 4 : MX + 4; p.vx = (left ? -1 : 1) * Math.abs(p.vx) * 0.8; if (p.type !== 'w') p.flash = 0.6; }
      }
    }
    // keep the population balanced: product leaves on the right, new seawater arrives on the left
    const L = parts.filter(p => p.type === 'w' && p.x < MX).length;
    if (ro && L < 40) { const r = parts.filter(p => p.type === 'w' && p.x > MX + 30); if (r.length) { const q = r[Math.floor(Math.random() * r.length)]; q.x = 8; q.y = TOP + 6 + Math.random() * (BOT - TOP - 12); q.vx = 30; } }
    if (!ro && L > 62) { const l = parts.filter(p => p.type === 'w' && p.x < 30); if (l.length) { const q = l[0]; q.x = W - 10; } }
    // leaked ions eventually flow out with the product (respawn on the seawater side)
    for (const p of parts) if (p.type !== 'w' && p.x > MX + 60) { p.x = 10; p.y = TOP + 6 + Math.random() * (BOT - TOP - 12); }
    acc += dt; if (acc > 1) { I.rate = crossAcc / acc; crossAcc = 0; acc = 0; }
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    const ro = I.mode === 'ro';
    // sides
    const gl = g.createLinearGradient(0, 0, MX, 0); gl.addColorStop(0, '#0e4f63'); gl.addColorStop(1, '#13627a');
    g.fillStyle = gl; g.fillRect(0, TOP, MX, BOT - TOP);
    const gr = g.createLinearGradient(MX, 0, W, 0); gr.addColorStop(0, '#1b6f9e'); gr.addColorStop(1, '#2487bf');
    g.fillStyle = gr; g.fillRect(MX, TOP, W - MX, BOT - TOP);
    // membrane
    g.fillStyle = '#e9e2c9'; for (let y = TOP; y < BOT; y += 7) g.fillRect(MX - 1.5, y, 3, 4.5);
    // particles
    for (const p of parts) {
      if (p.type === 'w') { g.fillStyle = p.flash > 0 ? `rgba(255,255,255,${0.6 + 0.4 * p.flash})` : '#bfefff'; g.beginPath(); g.arc(p.x, p.y, 2.1, 0, 7); g.fill(); }
      else {
        const na = p.type === 'na';
        g.fillStyle = na ? '#b47cff' : '#58d36a'; g.beginPath(); g.arc(p.x, p.y, na ? 3.6 : 4.2, 0, 7); g.fill();
        if (p.flash > 0) { g.strokeStyle = `rgba(255,120,80,${p.flash})`; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.stroke(); }
        g.fillStyle = '#10202a'; g.font = '800 7px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(na ? '+' : '−', p.x, p.y + 0.5);
      }
    }
    // piston / pressure arrow on the seawater side
    g.font = '800 10px Nunito, sans-serif'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#cfe9ef'; g.fillText(ro ? 'Seawater + pressure' : 'Seawater (salty)', 4, 12);
    g.textAlign = 'right'; g.fillText('Fresh water', W - 4, 12);
    if (ro) { const k = Math.max(0, Math.min(1, I.P / 80)); g.fillStyle = '#ff8a2a'; g.fillRect(2, TOP + 2, 4 + 6 * k, BOT - TOP - 4); }
    // net flow arrow
    const ndp = I.net, dir = Math.sign(ndp), mag = Math.min(1, Math.abs(ndp) / 30);
    const ay = BOT + 9;
    g.strokeStyle = g.fillStyle = dir >= 0 ? '#7df0ff' : '#ff9d6e'; g.lineWidth = 2.5;
    const x0 = MX - dir * (10 + 22 * mag), x1 = MX + dir * (10 + 22 * mag);
    if (Math.abs(ndp) > 0.5) { g.beginPath(); g.moveTo(x0, ay); g.lineTo(x1, ay); g.stroke(); g.beginPath(); g.moveTo(x1 + dir * 5, ay); g.lineTo(x1 - dir * 2, ay - 4); g.lineTo(x1 - dir * 2, ay + 4); g.fill(); }
    g.textAlign = 'left'; g.font = '700 9.5px Nunito, sans-serif'; g.fillStyle = '#cfe9ef';
    g.fillText(ro ? (ndp > 0 ? 'water pushed out of seawater' : 'water flows INTO seawater!') : 'water moves into salty side', 4, H - 3);
    g.textAlign = 'right'; g.fillText(`salt leaks: ${I.leaked}`, W - 4, H - 3);
  }
  I.frame = (dt) => { step(Math.min(dt, 0.05)); draw(); };
  I.reset = () => { I.crossed = 0; I.leaked = 0; };
  return I;
}

// ---------- 24 h demand vs supply graph ----------
export function drawGraph(canvas, S, K, demandAt) {
  const W = 236, H = 92, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; }
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const L = 26, Rr = W - 6, T = 6, B = H - 16, max = 450;
  const day = Math.floor(S.t / 24), d0 = day * 24;
  const X = h => L + (h - d0) / 24 * (Rr - L), Y = q => B - Math.min(max, q) / max * (B - T);
  // night shading
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(X(d0), T, X(d0 + 6) - X(d0), B - T); g.fillRect(X(d0 + 20), T, X(d0 + 24) - X(d0 + 20), B - T);
  // grid + axis labels
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.fillStyle = '#9fc3c4'; g.font = '700 9px Nunito, sans-serif'; g.textAlign = 'right';
  for (const q of [0, 200, 400]) { g.beginPath(); g.moveTo(L, Y(q)); g.lineTo(Rr, Y(q)); g.stroke(); g.fillText(q, L - 3, Y(q) + 3); }
  g.textAlign = 'center'; for (const h of [0, 6, 12, 18, 24]) g.fillText(h === 24 ? '24' : String(h).padStart(2, '0'), X(d0 + h), H - 4);
  // reservoir level (area, right scale 0-100 %)
  const hist = S.hist.filter(p => p[0] >= d0);
  if (hist.length > 1) {
    g.fillStyle = 'rgba(80,160,255,.16)'; g.beginPath(); g.moveTo(X(hist[0][0]), B);
    for (const p of hist) g.lineTo(X(p[0]), B - p[3] * (B - T)); g.lineTo(X(hist[hist.length - 1][0]), B); g.fill();
  }
  // demand forecast (dashed)
  g.strokeStyle = '#ffb35c'; g.setLineDash([4, 3]); g.lineWidth = 1.6; g.beginPath();
  for (let h = 0; h <= 24; h += 0.25) { const q = demandAt(d0 + h); h === 0 ? g.moveTo(X(d0 + h), Y(q)) : g.lineTo(X(d0 + h), Y(q)); }
  g.stroke(); g.setLineDash([]);
  // actual supply
  if (hist.length > 1) { g.strokeStyle = '#5fd2ff'; g.lineWidth = 2; g.beginPath(); hist.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[2])) : g.moveTo(X(p[0]), Y(p[2]))); g.stroke(); }
  // now
  g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(S.t), T); g.lineTo(X(S.t), B); g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#9fc3c4'; g.fillText('ML/day', 2, T + 6);
}
