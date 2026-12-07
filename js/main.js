// Creek Crisis v3 entry: creates the engine, routes between levels, owns header + start screen.
import { createEngine, THREE } from './engine.js';
import * as C from './core.js';
const { $, G, save, hud, modal, closeM, modalOn, toast, report, NAV, LEVELS, CANSAVE, ac, sfx, noise } = C;

const params = new URLSearchParams(location.search);
if (!G.quality) { G.quality = /CrOS|Android|iPhone|iPad/.test(navigator.userAgent) ? 'low' : 'high'; save(); }
if (params.get('q')) G.quality = params.get('q');

let E;
try { E = createEngine({ canvas: $('#cv'), view: $('#view'), labelLayer: $('#labels'), quality: G.quality }); }
catch (e) { $('#loading').textContent = 'This computer could not start 3D graphics (WebGL). Try another browser such as Chrome.'; throw e; }

let cur = null, curKey = '';
const cache = {};
async function go(k) {
  NAV.gen++; closeM(); C.noise(0); E.block = performance.now() + 350;
  if (cur && cur.exit) { try { cur.exit(); } catch (e) { console.error(e); } }
  E.clear(); $('#hud').innerHTML = ''; C.notebook(''); C.info(''); C.controls([]);
  curKey = k; $('#loading').classList.remove('hide'); $('#loading').textContent = 'Loading…';
  const gen = NAV.gen;
  try { cache[k] = cache[k] || await import(`./levels/${k}.js`); }
  catch (e) { console.error(e); $('#loading').textContent = 'Could not load this level. Check your internet connection and refresh.'; return; }
  if (gen !== NAV.gen) return;
  cur = cache[k].default; $('#loading').classList.add('hide'); sfx('whoosh');
  try { await cur.enter(ctx); } catch (e) { console.error(e); toast('Something went wrong loading this level. Try the Map button.', 'bad'); }
  if (params.get('test')) document.title = 'READY ' + k;
}
NAV.go = go;
const ctx = { E, THREE, C, go, hud: $('#hud'), get gen() { return NAV.gen; } };

// pause level simulation while a dialog is open; silence flowing sounds
(function watch() { E.paused = modalOn(); if (E.paused) noise(0); requestAnimationFrame(watch); })();

/* ---------- header ---------- */
const qb = $('#qual'), qUI = () => qb.textContent = 'Graphics: ' + (E.q === 'high' ? 'High' : 'Fast');
qUI(); qb.onclick = () => { G.quality = E.q === 'high' ? 'low' : 'high'; save(); E.setQuality(G.quality); qUI(); toast('Graphics: ' + (G.quality === 'high' ? 'High' : 'Fast') + '. Takes full effect next time you open a level.'); };
const sb = $('#snd'), sUI = () => sb.textContent = G.mute ? 'Sound off' : 'Sound on';
sUI(); sb.onclick = () => { G.mute = !G.mute; save(); sUI(); if (!G.mute) { ac(); sfx('click'); } };
$('#mapb').onclick = () => { if (!modalOn()) go('hub'); };
$('#repb').onclick = () => { if (!modalOn()) report(); };
addEventListener('blur', () => { E.down = false; });
addEventListener('keydown', e => {
  if (modalOn() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if ((e.key === ' ' || e.key === 'Enter') && e.target.tagName === 'BUTTON') return;
  if (cur && cur.key) cur.key(e.key, true, e);
});
addEventListener('keyup', e => { if (cur && cur.key) cur.key(e.key, false, e); });

/* ---------- start ---------- */
function startScreen() {
  const d = modal(`<h2>Welcome to Creek Crisis!</h2><p>A storm has polluted Gumtree Creek. As the council's new water scientist you'll learn how mixtures are separated, then investigate and clean up the creek.</p>
  <p><b>What to do:</b> visit the 5 locations on the map in order. Read your <b>field notebook</b> (right of the screen) as you play: it explains what is happening and why. At the end, click <b>My report</b>, copy it and hand it in.</p>
  ${CANSAVE ? '' : '<p class="no"><b>Heads up:</b> this browser can\'t save progress. Play in one sitting and copy your report before closing.</p>'}
  <p class="q">Type your name</p><input type="text" id="nm" maxlength="40" autocomplete="off"><p class="small">On a shared computer? Typing a different name starts a fresh game.</p>
  <div class="nx"><button class="btn go" id="st">Start</button></div>`);
  const i = d.querySelector('#nm'); i.value = G.name || '';
  const s = () => {
    const nn = i.value.trim();
    if (!nn) { toast('Type your name first.', 'bad'); i.focus(); return; }
    if (Object.keys(G.stars).length && (!G.name || nn.toLowerCase() !== G.name.toLowerCase())) { C.resetPlayer(nn); toast('New player: fresh game for ' + nn + '.'); }
    G.name = nn; save(); hud(); try { ac(); } catch (e) {} go('hub');
  };
  d.querySelector('#st').onclick = s; i.onkeydown = e => { if (e.key === 'Enter') s(); };
}
hud();
if (params.get('level')) go(params.get('level')); else { go('hub'); startScreen(); }
