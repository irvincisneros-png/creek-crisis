// Creek Crisis core: saved state, UI shell (info bar, controls, notebook, modals, quizzes), sound, report.
export const $ = s => document.querySelector(s);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- saved state ---------- */
const KEY = 'creekcrisis3';
export let G = { name: '', stars: {}, log: {}, mute: false, quality: '' };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.stars) G = Object.assign(G, s); } catch (e) {}
export let CANSAVE = true;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { CANSAVE = false; } }
save();
export function resetPlayer(name) { G.name = name; G.stars = {}; G.log = {}; save(); }

/* ---------- level registry (filled by main) ---------- */
export const LEVELS = [
  { k: 'sort', n: 'Particle Lab', dp: 'Pure or impure? (4.4.2)' },
  { k: 'lab', n: 'Field Lab', dp: 'Separate a mixture (4.4.3, 4.4.4)' },
  { k: 'yandy', n: 'Coolamon Camp', dp: 'Aboriginal techniques (4.4.5)' },
  { k: 'desal', n: 'Desal Plant', dp: 'Industrial separation (4.4.6)' },
  { k: 'creek', n: 'Gumtree Creek', dp: 'Model & clean a creek (4.5.1)' }
];

/* ---------- generation guard: timers die when the scene changes ---------- */
export const NAV = { gen: 0, go: null };
export function later(fn, ms, cond) {
  const g = NAV.gen;
  const run = () => { if (g !== NAV.gen || (cond && !cond())) return; if (modalOn()) return setTimeout(run, 300); fn(); };
  setTimeout(run, ms);
}

/* ---------- info bar & controls ---------- */
export function info(h) { $('#info').innerHTML = h; }
export function controls(list) {
  const c = $('#ctl'); c.innerHTML = '';
  for (const b of list) {
    let e;
    if (b.range) {
      e = document.createElement('label'); e.className = 'rng';
      e.innerHTML = `<span>${b.t}</span><input type="range" min="${b.min}" max="${b.max}" step="${b.step || 1}" value="${b.v}"><span class="rv">${b.v}${b.u || ''}</span>`;
      const i = e.querySelector('input'), o = e.querySelector('.rv');
      i.oninput = () => { o.textContent = i.value + (b.u || ''); b.range(+i.value); };
      b.el = i; b.set = v => { i.value = v; o.textContent = v + (b.u || ''); };
    } else if (b.select) {
      e = document.createElement('label'); e.className = 'rng';
      e.innerHTML = `<span>${b.t}</span><select>${b.select.map((o, i) => `<option value="${i}">${o}</option>`).join('')}</select>`;
      const s = e.querySelector('select'); s.style.font = '700 14px Nunito'; s.onchange = () => b.fn(+s.value); b.el = s;
    } else {
      e = document.createElement('button'); e.className = 'btn ' + (b.cls || ''); e.textContent = b.t; if (b.id) e.id = b.id;
      if (b.hold) {
        const on = ev => { ev.preventDefault(); b.hold(true); }, off = () => b.hold(false);
        e.addEventListener('pointerdown', on);
        ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(n => e.addEventListener(n, off));
        e.addEventListener('keydown', ev => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); b.hold(true); } });
        e.addEventListener('keyup', ev => { if (ev.key === ' ' || ev.key === 'Enter') b.hold(false); });
        e.title = 'Hold down (mouse, touch or Space)';
      } else e.onclick = b.fn;
      b.el = e;
    }
    c.append(e);
  }
  return list;
}

/* ---------- field notebook (the always-visible science explanation panel) ---------- */
export function notebook(html) { $('#nb').innerHTML = html; }
export function nbLive(html) { const l = $('#nb .live'); if (l) l.innerHTML = html; }

/* ---------- toast ---------- */
let toastT;
export function toast(m, k = '') { if (k === 'bad') sfx('bad'); if (k === 'good') sfx('good'); const t = $('#toast'); t.textContent = m; t.className = 'on ' + k; clearTimeout(toastT); toastT = setTimeout(() => t.className = k, 3400); }

/* ---------- modals ---------- */
export const modalOn = () => $('#modal').classList.contains('on');
export function modal(html) {
  const m = $('#modal'), d = m.querySelector('.dlg'); d.innerHTML = html; m.classList.add('on');
  $('header').inert = true; $('.wrap').inert = true;
  setTimeout(() => { const f = d.querySelector('input,textarea:not([readonly]),button'); if (f && !d.contains(document.activeElement)) f.focus(); }, 30);
  return d;
}
export function closeM() { $('#modal').classList.remove('on'); $('header').inert = false; $('.wrap').inert = false; }
export function ask(q, opts, ans, why, cb) {
  const o = shuffle(opts.map((t, i) => ({ t, i })));
  const d = modal(`<h2>Quick check</h2><p class="q">${q}</p><div class="ch">${o.map(x => `<button class="btn c1" data-i="${x.i}">${x.t}</button>`).join('')}</div><p class="fb"></p><div class="nx"></div>`);
  d.querySelectorAll('.c1').forEach(b => b.onclick = () => {
    const ok = +b.dataset.i === ans;
    d.querySelectorAll('.c1').forEach(x => { x.disabled = true; if (+x.dataset.i === ans) x.classList.add('right'); });
    if (!ok) b.classList.add('wrong'); sfx(ok ? 'good' : 'bad');
    d.querySelector('.fb').innerHTML = (ok ? '<b class="ok">Correct!</b> ' : '<b class="no">Not quite.</b> ') + why;
    const n = document.createElement('button'); n.className = 'btn go'; n.textContent = 'Continue'; n.onclick = () => { closeM(); cb(ok); }; d.querySelector('.nx').append(n); n.focus();
  });
}
export function chain(qs, cb, i = 0, c = 0) { if (i >= qs.length) return cb(c); const q = qs[i]; ask(q[0], q[1], 0, q[2], ok => chain(qs, cb, i + 1, c + (ok ? 1 : 0))); }
export function briefing(title, html, btn, cb) { const d = modal(`<h2>${title}</h2>${html}<div class="nx"><button class="btn go" id="bgo">${btn}</button></div>`); d.querySelector('#bgo').onclick = () => { closeM(); cb && cb(); }; }

/* ---------- results ---------- */
const PEND = {};
export function setLog(m, lines) { PEND[m] = lines; }
export function hud() { const n = Object.values(G.stars).reduce((a, b) => a + b, 0); $('#starc').textContent = `★ ${n} / 15`; $('#who').textContent = G.name || ''; $('#who').style.display = G.name ? '' : 'none'; }
const DEBUG = new URLSearchParams(location.search).has('state');
export function finish(m, stars, title, body) {
  stars = clamp(Math.round(stars), 1, 3);
  if (DEBUG) { delete PEND[m]; title += ' (practice run: not saved)'; }
  else { if (PEND[m] && stars >= (G.stars[m] || 0)) G.log[m] = PEND[m]; delete PEND[m]; G.stars[m] = Math.max(G.stars[m] || 0, stars); save(); }
  hud(); sfx('win'); for (let i = 0; i < stars; i++) setTimeout(() => sfx('star'), 500 + i * 260);
  const d = modal(`<h2>${title}</h2><div class="stars">${[0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${.45 + i * .26}s">★</i>`).join('')}</div><p>${body}</p><div class="nx"><button class="btn" id="again">Play again</button><button class="btn go" id="tomap">Back to map</button></div>`);
  d.querySelector('#again').onclick = () => NAV.go(m); d.querySelector('#tomap').onclick = () => NAV.go('hub');
}
export function fail(m, title, body) { const d = modal(`<h2>${title}</h2><p>${body}</p><div class="nx"><button class="btn" id="tomap">Map</button><button class="btn go" id="again">Try again</button></div>`); d.querySelector('#again').onclick = () => NAV.go(m); d.querySelector('#tomap').onclick = () => NAV.go('hub'); }

/* ---------- sound (synthesised; no files) ---------- */
let AC = null, NZ = null;
export function ac() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, type, a, d, t0 = 0, f2) { const A = ac(), t = A.currentTime + t0, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * .8); o.connect(g); g.connect(A.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(a, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.start(t); o.stop(t + d + .02); }
export function sfx(k) {
  if (G.mute) return; try {
    if (k === 'good') { tone(660, 'triangle', .2, .18); tone(990, 'triangle', .2, .3, .09); }
    else if (k === 'bad') tone(220, 'sawtooth', .1, .32, 0, 110);
    else if (k === 'pop') tone(480, 'sine', .22, .12, 0, 1300);
    else if (k === 'click') tone(900, 'square', .04, .05);
    else if (k === 'clink') { tone(2100, 'sine', .1, .35); tone(2900, 'sine', .05, .25, .02); }
    else if (k === 'whoosh') tone(300, 'sine', .06, .35, 0, 1200);
    else if (k === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 'triangle', .18, .45, i * .13));
    else if (k === 'star') tone(1200, 'triangle', .16, .25, 0, 1800);
    else if (k === 'thud') tone(120, 'sine', .25, .2, 0, 60);
  } catch (e) {}
}
// continuous filtered noise: pour/flow/boil. Call every frame with a frequency (0 = silent).
export function noise(f) {
  try {
    if (!AC) return;
    if (!NZ) { const b = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const src = AC.createBufferSource(); src.buffer = b; src.loop = true; const fl = AC.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.4; const g = AC.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(AC.destination); src.start(); NZ = { fl, g }; }
    if (f) NZ.fl.frequency.setTargetAtTime(f, AC.currentTime, .05);
    NZ.g.gain.setTargetAtTime(f && !G.mute ? .14 : 0, AC.currentTime, .06);
  } catch (e) {}
}

/* ---------- report ---------- */
export function reportText() {
  const n = Object.values(G.stars).reduce((a, b) => a + b, 0);
  const L = ['CREEK CRISIS: separating mixtures lab report', `Name: ${G.name || '(no name)'}    Date: ${new Date().toLocaleDateString('en-AU')}    Stars: ${n}/15`, ''];
  LEVELS.forEach((l, i) => { L.push(`${i + 1} ${l.n} (${l.dp}): ${G.stars[l.k] ? '★'.repeat(G.stars[l.k]) : 'not completed'}`); for (const x of G.log[l.k] || []) L.push('   - ' + x); L.push(''); });
  return L.join('\n');
}
export function report() {
  const d = modal(`<h2>My lab report</h2><p>Copy your report and paste it where your teacher asked (for example your class's online assignment). Finish all 5 locations for full marks.</p><textarea id="rt" readonly></textarea><div class="nx"><button class="btn" id="cl">Close</button><button class="btn go" id="cp">Copy report</button></div>`);
  const t = d.querySelector('#rt'); t.value = reportText(); d.querySelector('#cl').onclick = closeM;
  d.querySelector('#cp').onclick = async () => { try { await navigator.clipboard.writeText(t.value); toast('Report copied! Now paste it into your assignment.', 'good'); } catch (e) { t.focus(); t.select(); toast('The text is selected. Press Ctrl+C (Cmd+C on Mac), or long-press it and choose Copy.'); } };
}
