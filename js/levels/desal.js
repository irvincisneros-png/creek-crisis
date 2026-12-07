// Students forecast each shift, operate the plant and compare the measured result.
import { createSim, K } from './desal-sim.js';
import { buildScene } from './desal-scene.js';
import { createInset, drawGraph } from './desal-inset.js';

const fieldNotes = {
  intake: 'The intake brings seawater into the plant. Both water and dissolved salts enter.',
  screens: 'Rotating screens intercept seaweed and large debris. A clogged screen cuts the flow to every later stage. Cleaning takes one hour and costs $1,000.',
  dosing: 'Coagulant helps fine suspended particles clump so the media filters can catch them. More is needed during a muddy storm.',
  filters: 'Water moves through a bed of filter material. The bed traps the clumps. The crew backwashes dirty filters to restore flow.',
  cartridge: 'Cartridge filters intercept remaining fine solids before they reach the membrane. Dissolved salt still passes through.',
  pumps: 'A high-pressure pump provides the push that makes water cross the membrane. Too much pressure wastes energy and can damage the membrane.',
  ro: 'Water can pass through a selective membrane much more easily than dissolved salt ions. Pressure on the seawater side pushes water into the product stream.',
  erd: 'Brine leaves the membrane under pressure. An energy recovery device transfers some of that pressure to the incoming seawater.',
  post: 'The product has very little dissolved mineral matter. Minerals are added back before distribution. This model tracks salinity.',
  city: 'The reservoir stores surplus product for peak demand. If demand exceeds incoming supply, its level falls.',
  outfall: 'Brine carries the rejected salt back to sea. Taking a larger percentage of the feed as product concentrates that salt in a smaller volume of brine.'
};
const round = Math.round;
const pct = value => round(value * 100) + '%';
const money = value => '$' + round(value).toLocaleString('en-AU');
const overview = [1.65, 2.15, 2.75];
const centre = [0, 0.10, 0];

function enter({ E, THREE, C, hud }) {
  const plant = createSim(), { S } = plant;
  const site = buildScene(E, THREE);
  E.skyGradient('#699cbe', '#d4eced');
  E.view(overview, centre, { min: 0.5, max: 5, fov: 34 });
  let last = 'Dispatch has released the plant to your crew. Inspect the settings before starting.';
  C.notebook(`<h3>Coastal waterworks</h3>
    <p>Supply the town for four model days. Change a setting to preview the flow, then run a shift. Time waits while you decide.</p>
    <div class="live"></div>
    <details open><summary><b>Operator settings</b></summary>
      <label>Pump pressure <output id="pressOut"></output><input id="pump" type="range" min="28" max="80" value="55" aria-label="Pump pressure"></label>
      <label>Water recovery <output id="recOut"></output><input id="recovery" type="range" min="30" max="60" value="40" aria-label="Water recovery"></label>
      <label>Coagulant dose <output id="doseOut"></output><input id="dose" type="range" min="0" max="16" step="0.5" value="1.5" aria-label="Coagulant dose"></label>
      <p><b>Dose rule of thumb:</b> about 1 mg/L plus 0.35 mg/L for every NTU of turbidity (cloudiness), more during an algal bloom. Too little and fine mud slips through the filters and fouls the membranes; far too much wastes money and clogs the filters.</p>
      <p>Start near 62–65 bar and 45% recovery. Watch the store during heat. Above 72 bar the membrane suffers damage. Recovery sets the fraction of intake collected as product.</p>
    </details>
    <details><summary><b>What is inside the plant?</b></summary>
      <label>Inspect <select id="stagePick">${Object.keys(fieldNotes).map(k=>'<option value="'+k+'">'+site.stages[k].name+'</option>').join('')}</select></label>
      <p id="stageScience"></p><canvas id="membrane" aria-label="Water particles pass through the membrane more easily than salt ions."></canvas>
      <p>White dots show water. Coloured ions represent dissolved salt. The arrow shows the net direction of water movement.</p>
    </details>
    <details><summary><b>Town demand forecast</b></summary><canvas id="flowgraph" style="background:#0c303a" aria-label="Today's demand forecast and actual supply"></canvas>
      <p>Orange dashes show demand. Blue shows plant supply. Shaded blue shows stored water.</p></details>
    <details><summary><b>Real world: Sydney Desalination Plant</b></summary>
      <p>Sydney's plant at Kurnell (Botany Bay) uses this same reverse-osmosis process. It can make up to about 250 ML of drinking water a day, roughly 15% of Sydney's supply (approximate figures). Brine goes back to sea through diffusers that dilute it quickly to reduce harm to sea life (studies near the outfall still found some changes, so it is monitored), and the plant's electricity is matched with renewable energy.</p></details>
    <p class="src">You manage intake screens, coagulant dose, filter backwashing, pump pressure and recovery. The crew does the 6-hour chemical clean of fouled membranes when the reservoir is above 60%. Plant numbers here are simplified game values.</p>`);
  const nb = C.$('#nb'), q = s => nb.querySelector(s);
  const settings = nb.querySelectorAll('input');
  settings.forEach(input=>{input.style.cssText='display:block;width:100%;accent-color:#147586;margin:1px 0 7px';});
  nb.querySelectorAll('details').forEach(el=>el.style.cssText='border-bottom:1px solid #c9d6cc;padding:6px 0');
  nb.querySelectorAll('summary').forEach(el=>el.style.cursor='pointer');
  const inset = createInset(q('#membrane'));
  q('#membrane').style.background='#103d47';
  const anchor=site.stages.ro.anchor.clone();
  const marker=E.label('',anchor,{cls:'big'});
  function focus(k, zoom) {
    const stage=site.stages[k];
    if (!stage) return;
    site.select(k);
    q('#stagePick').value=k;
    q('#stageScience').textContent=fieldNotes[k];
    anchor.copy(stage.anchor);
    marker.set(stage.name);
    if (zoom) E.flyTo([anchor.x+0.78,anchor.y+0.73,anchor.z+1.02],anchor.toArray(),0.65);
  }
  focus('ro',false);
  q('#stagePick').onchange=e=>focus(e.target.value,true);
  E.on('down',ev=>{const k=site.pick(ev);if(k){q('#stagePick').closest('details').open=true;focus(k,true);}});
  E.on('move',ev=>site.hover(site.pick(ev)));

  hud.innerHTML='<div class="hudcard" style="left:10px;top:10px;max-width:90%"><h4 id="shiftClock"></h4><div id="store"></div><div class="meter"><i></i></div></div>';
  const display = () => {
    const o=plant.solve();
    const warn = S.P>K.P_SAFE?'Pressure exceeds the membrane limit.':o.ndp<=0?'Pressure is too low to produce fresh water.':
      o.tds>K.TDS_LIMIT?'Product is too salty. The outlet diverts it away from the town.':
      o.brine>K.BRINE_LIMIT?'Brine exceeds the outfall target. Reduce recovery.':
      o.doseRatio<0.85?'Coagulant dose is too low for this turbidity. Fine particles will foul the membranes.':Math.max(...S.filters.map(f=>f.clog))>0.65?'A media filter is clogging. Backwash it.':S.screen>0.38?'Debris is restricting the intake. Send the screen crew.':
      S.res<38?'Reservoir running low. Compare production with demand and check the intake.':
      o.E.heatSoon?'Heat is forecast. Build a reserve before demand rises.':
      o.E.heat?'Heatwave. Town demand is higher.':'Check the reservoir trend before the next shift.';
    const event = o.E.storm?'Storm runoff':o.E.heat?'Heatwave':o.E.drift?'Seaweed drift':o.E.bloom?'Algal bloom':'Normal intake';
    hud.querySelector('#shiftClock').textContent=S.t>=K.HOURS?'End of shift · 96 h':'Day '+Math.min(4,Math.floor(S.t/24)+1)+' · '+String(Math.floor(S.t%24)).padStart(2,'0')+':00 · '+event;
    hud.querySelector('#store').textContent='Town reserve '+round(S.res)+' / '+K.RES_CAP+' ML';
    hud.querySelector('i').style.width=pct(S.res/K.RES_CAP);
    C.nbLive('<b>'+warn+'</b><table><tr><th>Product flow</th><td>'+round(o.supply)+' ML/day</td></tr><tr><th>Town demand</th><td>'+round(o.demand)+' ML/day</td></tr><tr><th>Screen blocked</th><td>'+pct(S.screen)+'</td></tr><tr><th>Turbidity</th><td>'+S.turb.toFixed(1)+' NTU</td></tr><tr><th>Coagulant</th><td>'+S.dose.toFixed(1)+' mg/L '+(o.doseRatio<0.85?'(too low)':o.excess>0?'(too high)':'(OK)')+'</td></tr><tr><th>Dirtiest filter</th><td>'+pct(Math.max(...S.filters.map(f=>f.clog)))+(S.filters.some(f=>f.bw>0)?' (one backwashing)':'')+'</td></tr><tr><th>Membrane fouling</th><td>'+pct(o.fAvg)+'</td></tr><tr><th>Energy</th><td>'+o.sec.toFixed(2)+' kWh/m³</td></tr><tr><th>Product salt</th><td>'+(o.qp>0?round(o.tds)+' mg/L':'No product')+'</td></tr><tr><th>Brine salt</th><td>'+(o.qb>0?round(o.brine).toLocaleString('en-AU')+' mg/L':'No discharge')+'</td></tr></table>Product target ≤500 mg/L. Brine target ≤70,000 mg/L.');
    q('#pressOut').value=S.P+' bar';q('#recOut').value=pct(S.R);q('#doseOut').value=S.dose.toFixed(1)+' mg/L';
    inset.P=S.P;inset.pi=o.piAvg+K.LOSS;inset.tds=o.tds;
    drawGraph(q('#flowgraph'),S,K,plant.demandAt);
    C.info('<b>Shift log</b> &nbsp;'+last);
  };
  q('#pump').oninput=e=>{S.P=+e.target.value;display();};
  q('#dose').value=S.dose;q('#pump').value=S.P;q('#recovery').value=round(S.R*100);
  q('#dose').oninput=e=>{S.dose=+e.target.value;display();};
  q('#recovery').oninput=e=>{S.R=+e.target.value/100;display();};
  const finish = () => {
    C.controls([]); const sm=plant.summary();
    if(S.done!=='end') {
      const reason=S.done==='dry'?'The reservoir emptied':'The membrane failed';
      C.fail('desal',reason,reason+' after '+round(S.t)+' h. '+(S.done==='dry'?'Keep supply above demand across a shift. Clean the intake screens near 40% blockage, match the coagulant dose to the turbidity (cloudiness) so fine mud does not foul the membranes, backwash filters before they choke, and raise pressure a little during the heatwave. Read the live box in the notebook before each run.':'Keep pressure at or below 72 bar. Look for a blocked intake before increasing pressure.'));return;
    }
    if(sm.brineOk<0.8||sm.okFrac<0.8){C.fail('desal','Water quality review','The town reached day four, but too much water missed its target. Product within target: '+pct(sm.okFrac)+'. Brine within target: '+pct(sm.brineOk)+'. Lower recovery to dilute the brine, and keep enough pressure to produce low-salt water.');return;}
    C.chain([
      ['Your plant produced '+round(sm.produced)+' ML. How did it separate most of the salt?',['Pressure pushed water across a selective membrane while most ions stayed behind.','A screen caught individual salt ions.','Salt evaporated first.'],'The product and the concentrated brine leave by different pipes.'],
      ['What happens to the brine if you collect a larger share of the seawater as fresh water?',['Its salt concentration rises.','Its salt concentration falls.','All salt stays in the fresh water.'],'Most of the salt remains in a smaller volume of water. Your highest brine was '+round(sm.maxBrine).toLocaleString('en-AU')+' mg/L (limit 70,000).']
      ,['Your coagulant dose was in the right range '+pct(sm.coagGood)+' of the time, and the membranes needed '+sm.cips+' chemical clean(s). Why must fine particles be removed BEFORE the RO membranes?',['They block (foul) the membrane surface, so more pressure and energy are needed and cleaning costs downtime.','Particles make the water saltier.','The membrane turns particles into salt.'],'Screens and media filters remove undissolved solids by size. The membrane is for dissolved salt; mud and algae would clog it.']
    ],correct=>{
      const stars=Math.min(plant.score(sm).stars,correct>=3?3:correct>=2?2:1);
      const lines=['Ran the plant for 96 h. Produced '+round(sm.produced)+' ML at '+round(sm.tdsAvg)+' mg/L average product salinity.','Brine within target for '+pct(sm.brineOk)+' of discharged volume. Energy '+sm.sec.toFixed(2)+' kWh/m³. Operating cost '+money(sm.cost)+'.','Average settings: '+round(sm.pAvg)+' bar, '+pct(sm.rAvg)+' recovery. Coagulant in range '+pct(sm.coagGood)+' of the time. '+sm.screens+' screen cleans, '+sm.bws+' backwashes, '+sm.cips+' membrane cleans.','Town demand met: '+pct(sm.frac)+'. Lowest reservoir '+pct(sm.lowRes)+'.',correct+'/3 explanations correct.'];
      C.setLog('desal',lines);C.finish('desal',stars,'Town supplied',lines.join('<br>'));
    });
  };
  function shift(hours) {
    if(S.done) return;
    const start=S.res;let emerg=0;
    for(let n=0;n<hours*40&&!S.done;n++){
      const o=plant.solve();
      if(S.filters.some(f=>f.clog>0.85)&&plant.act.backwash().ok){S.cost+=K.COST_BW;emerg++;}
      if(S.res/K.RES_CAP>0.6 && S.trains.some(r=>r.f>0.4))plant.act.cip();
      plant.step(0.025);
    }
    // Round only the dispatch clock at whole-hour boundaries.
    if(Math.abs(S.t-Math.round(S.t))<1e-7)S.t=Math.round(S.t);
    if(!S.done && S.t>=K.HOURS)S.done='end';
    const delta=S.res-start;
    last='Reserve '+(delta<0?'fell':'rose')+' by '+Math.abs(delta).toFixed(1)+' ML this shift. '+(delta<0?'The town used more than the plant delivered.':'Surplus product went into storage.')+(emerg?' A filter choked, so the crew did an emergency backwash at double cost.':'');
    display();if(S.done)finish();
  }
  C.controls([{t:'Run 4 hours',cls:'go',fn:()=>shift(4)},{t:'Run 1 hour',fn:()=>shift(1)},
    {t:'Backwash filter',fn:()=>{const r=plant.act.backwash();last=r.ok?'Backwashing filter '+(r.i+1)+': clean water is pumped up through the bed to lift out trapped particles. It is offline for 1.5 h ($1,500).':r.msg;display();}},
    {t:'Clean screens',fn:()=>{const r=plant.act.screens();last=r.ok?'Screen crew dispatched. Half the intake stays open for one hour.':r.msg;display();}},
    {t:'Plant overview',fn:()=>E.flyTo(overview,centre,.65)}]);
  E.onFrame((dt,t)=>{site.update(dt,t,S);if(q('#membrane').closest('details').open)inset.frame(dt);});
  display();
  const dbg=new URLSearchParams(location.search).get('state');
  if(dbg){
    const until=dbg==='storm'?S.ev.storm[0]+5:dbg==='end'?K.HOURS+1:8;
    while(!S.done&&S.t<until-1e-6){
      const o=plant.solve();S.P=o.E.heat?68:64;S.R=0.45;S.dose=Math.round(o.doseIdeal*2)/2;
      if(S.filters.some(f=>f.clog>0.6))plant.act.backwash();if(S.screen>0.35)plant.act.screens();
      shift(0.25);
    }
    q('#pump').value=S.P;q('#recovery').value=round(S.R*100);q('#dose').value=S.dose;display();
    if(dbg==='end'&&/autoq/.test(location.search)){let k=0;const tick=()=>{const d=document.querySelector('#modal .dlg');const b=d&&d.querySelector('.c1[data-i="0"]:not([disabled])');if(b)b.click();else{const n=d&&d.querySelector('.nx .btn.go');if(n&&!n.id)n.click();}if(++k<40)setTimeout(tick,150);};setTimeout(tick,300);}
    if(dbg==='storm'){q('#stagePick').closest('details').open=true;focus('screens',true);}
    return;
  }
  C.briefing('The four-day water shift','<p>You are the operator of a seawater <b>reverse-osmosis</b> plant, like Sydney’s at Kurnell. Seawater is a <b>solution</b>: salt is dissolved in it, so no filter or screen can catch the salt. Screens and media filters remove the <b>undissolved</b> stuff (seaweed, mud, algae). Then a pump pushes the water hard against a <b>membrane</b> that lets water particles through but holds back most salt ions. The salty leftover (brine) goes back to sea.</p><p><b>Your jobs:</b> pump pressure, recovery, coagulant dose, filter backwashes and screen cleaning. Every job has a cost: high pressure burns energy and damages membranes above 72 bar, high recovery makes brine too salty, cleaning takes equipment offline. A storm and a heatwave are coming.</p><p>Try <b>63 bar</b>, <b>45% recovery</b> and a dose that matches the turbidity. Click plant parts to learn what each one does. Then run the plant 4 hours at a time.</p>','Take the controls');
}
export default { enter(ctx) { try { return enter(ctx); } catch (e) { console.log('DESAL-ERR '+e.stack.replace(/\n/g,' | ')); throw e; } } };
