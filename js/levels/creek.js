// Field investigation, controlled treatment trial and catchment recovery.
import { buildWorld } from './creek-world.js';
import { BUDGET, FIXES, FULL, READ, SITES, SOURCES, START, TECH, TESTS, fmt, loadsFor, measure, readAll, simulate, trueVal } from './creek-data.js';

const fieldTests = [0, 5, 4, 3, 1];
const siteNames = SITES.map(s => s.n);
const sourceTest = [0, 5, 1, 4];
const viewOpts = { min: 12, max: 170, fov: 39 };
const byKey = k => TECH.find(method => method.k === k);
const table = (heads, rows) => '<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const units = (ti, val) => fmt(ti, val) + (TESTS[ti].u ? ' '+TESTS[ti].u : '');

function buildBench(E, T) {
  const group = new T.Group();
  const bench = new T.Mesh(new T.BoxGeometry(.8,.04,.45), E.M.wood({base:'#bba37f',dark:'#977e60'}));
  bench.position.y = -.022; group.add(bench);
  const hemi = new T.HemisphereLight(0xf7f9ff,0x726250,1.4);
  const lamp = new T.DirectionalLight(0xfff1cc,2.4);
  lamp.position.set(.5,1,.4); group.add(hemi,lamp);
  const samples = [-.09,.09].map(x=>{
    const jar = E.vessel(E.P.beaker(.052,.15),{thick:.002});
    jar.group.position.x=x; group.add(jar.group);
    E.marks(jar,{y1:.015,y2:.132,n:10,step:100,label:'mL'});
    const fluid=E.fill(jar), water=E.M.liquid(0x765329), oil=E.M.liquid(0xb88821);
    const paper=E.grains(12,new T.BoxGeometry(.009,.0008,.006),E.M.matte(0xffe4aa));
    jar.group.add(paper.mesh);
    return v=>{
      const h=.004+.128*v.vol/1000, layer=.005*v.oil/100;
      water.color.set(0x66bfd5).lerp(new T.Color(0x775330),Math.min(1,v.silt/100));
      fluid.set(v.vol ? [{h:h-layer,mat:water},{h,mat:oil}] : []);
      paper.count=v.vol ? Math.round(12*v.litter/100) : 0;
      for(let i=0;i<paper.count;i++){const a=i*2.4,r=.041*Math.sqrt(i/12);paper.set(i,r*Math.cos(a),h+.001,r*Math.sin(a),1,0,a,0);}
      paper.commit();
    };
  });
  E.root.add(group);group.visible=false;
  return {group,reset:v=>{samples[0](START);samples[1](v);}};
}

export default { enter({E,THREE:T,C,hud}) {
  const W=buildWorld(E,T); E.root.add(W.group);
  const sky=E.skyGradient('#719bbf','#d9e8e4');
  E.scene.fog=new T.FogExp2(0xd7e2db,.003);
  const bench=buildBench(E,T);
  const labels=[];
  let phase='survey', site=0, storm=false, busy=false, sampleCount=0, trials=0;
  let method=0, plan=[], result=null, step=0, source=0, choice=0, judgement=0;
  const records=new Map(), projects=new Set(), evidence=[];
  const empty={sed:0,oil:0,litter:0,metal:0,nutr:0,algae:0};
  W.setLoads(empty);W.health=1;
  function card(title,body){hud.innerHTML='<div class="hudcard" style="top:12px;left:12px"><h4>'+title+'</h4>'+body+'</div>';}
  function camera(snap=false){const v=W.siteView(site);if(snap)E.view(v.pos,v.target,viewOpts);else E.flyTo(v.pos,v.target,.65);}
  E.onFrame((dt,t)=>{if(W.group.visible)W.update(dt,t);});
  function viewSite(i) {
    if(busy || phase!=='survey')return;
    site=i;camera();survey(); 
  }
  E.on('down',ev=>{if(phase!=='survey'||busy||!storm)return;const hit=ev.hit(W.sitePick);if(hit)viewSite(hit.object.userData.site);});
  function survey(){
    card(storm?'Storm survey':'Gumtree Creek','Site '+(site+1)+' / '+SITES.length+' · '+SITES[site].short);
    W.sites.forEach((s,i)=>s.hot=i===site?1:0);
    if(!storm){
      C.notebook('<h3>Before the storm</h3><p>You are at the upstream reference site. Rain will carry loose material from four land uses into the creek. Follow the water downstream to trace the changes.</p><div class="live">Watch for brown water, surface films and algal growth.</div>');
      C.info('Start the storm, then send your drone to collect comparable samples.');
      C.controls([{t:'Release storm runoff',cls:'go',fn:()=>{storm=true;W.setLoads({...FULL,algae:1});W.health=0;site=1;camera();survey();}}]);return;
    }
    const entry=records.get(site);
    const ref=records.get(0);
    C.notebook('<h3>'+SITES[site].n+'</h3><p>'+SITES[site].see+'</p><div class="live">'+(busy?'Drone in flight. Collecting a sample at the orange buoy.':entry?table(['Test','Here','Reference'],fieldTests.map(ti=>[TESTS[ti].n,units(ti,entry[ti]),ref?units(ti,ref[ti]):'—'])):'No sample yet. Fly the drone and dip its probe.')+'</div><p>Cloudiness tracks suspended material. Nitrate is dissolved. Conductivity responds to dissolved ions and cannot identify a metal on its own.</p>');
    C.info('<b>'+sampleCount+'/3 required sites</b> · Compare the upstream reference, building site and farm. Explore the other sites for extra evidence.');
    const controls=C.controls([{t:'Fly to',select:siteNames,fn:viewSite},{t:busy?'Sampling…':entry?'Repeat sample':'Take sample',cls:'go',fn:sample},...(sampleCount===3?[{t:'Build a creek model',cls:'go',fn:beginBench}]:[])]);
    controls[0].el.value=site;controls.forEach(b=>b.el.disabled=busy);
  }
  function sample(){
    if(busy)return;busy=true;survey();
    W.droneTo(site,()=>W.droneDip(()=>{records.set(site,TESTS.map((_,ti)=>measure(site,ti)));sampleCount=[0,1,4].filter(i=>records.has(i)).length;busy=false;C.sfx('clink');survey();}));
  }
  function beginBench(){
    const ref=records.get(0), farm=records.get(4);
    C.ask('Nitrate measured '+units(4,ref[4])+' upstream and '+units(4,farm[4])+' below the farm. Which explanation fits this evidence?', ['Dissolved fertiliser washed off the paddock.','A litter trap released large pieces of paper.','Sand alone raised the nitrate reading.'],0,'Nitrate dissolves in water. Rain can carry it off a fertilised paddock. A reading supports a hypothesis; tracing the source requires more evidence.',ok=>{
      judgement+=Number(ok);phase='bench';W.group.visible=false;bench.group.visible=true;E.scene.background=new T.Color(0x40636a);E.scene.fog=null;
      E.view([.06,.19,.52],[0,.067,0],{min:.32,max:.9,maxAz:.55,minAz:-.55,fov:35});
      for(const [x,title] of [[-.09,'Untreated control'],[.09,'Test sample']])labels.push(E.label(title,[x,.176,0]));
      evidence.push('Measured '+units(0,records.get(1)[0])+' turbidity below construction, compared with '+units(0,ref[0])+' upstream. Farm nitrate '+units(4,farm[4])+'.');
      bench.reset(START);planning();
    });
  }
  function planning(){
    const m=TECH[method];
    card('Treatment trial','1,000 mL per beaker');
    C.notebook('<h3>Plan the separation</h3><p>Both beakers contain the same amounts of paper, oil, soil, iron filings and dissolved salt. Salt stands in for the dissolved substances in runoff. Keep the control untouched.</p><h4>Selected equipment</h4><p>'+m.d+'</p><div class="live">'+(plan.length?plan.map((k,i)=>(i+1)+'. '+byKey(k).n).join('<br>'):'Your treatment sequence is empty.')+'</div><p>Protect narrow openings first. Remove oil, then fine solids, before collecting water from vapour. A clear sample can still contain dissolved salt.</p>');
    C.info('Build up to six steps. Aim for over 300 mL of water that passes all five model tests.');
    const btns=C.controls([{t:'Equipment',select:TECH.map(x=>x.n),fn:i=>{method=i;planning();}},{t:'Add step',fn:()=>{plan.push(m.k);planning();}},{t:'Undo',fn:()=>{plan.pop();planning();}},{t:'Run trial',cls:'go',fn:()=>{trials++;result=simulate(plan);step=0;reviewStep();}}]);
    btns[0].el.value=method;btns[1].el.disabled=plan.length>=6;btns[2].el.disabled=btns[3].el.disabled=!plan.length;
  }
  function reviewStep(){
    const s=result.steps[step];bench.reset(s.after);const final=step===result.steps.length-1;
    card('Trial '+trials,'Step '+(step+1)+' / '+result.steps.length+' · '+byKey(s.k).n);
    const before=readAll(START),after=readAll(s.after);
    C.notebook('<h3>'+byKey(s.k).n+'</h3><div class="live">'+s.m+'</div>'+table(['Reading','Control','Test'],READ.map((r,i)=>[r.n+(r.u?' · '+r.u:''),r.show?r.show(before[i]):before[i],s.after.vol?(r.show?r.show(after[i]):after[i]):'No water']))+'<p>Model targets: turbidity ≤10 NTU, conductivity ≤400 µS/cm, no visible oil or litter, and no measurable iron filings.</p>');
    C.info('<b>'+s.after.vol+' mL recovered</b> · '+(final?(result.pass?'Sample meets the model targets.':'Revise the order or try another technique.'):'Compare the control with your test sample.'));
    C.controls(final?[{t:'Revise plan',fn:()=>{bench.reset(START);planning();}},...(result.pass?[{t:'Protect the catchment',cls:'go',fn:beginRecovery}]:[])]:[{t:'Next technique',cls:'go',fn:()=>{step++;reviewStep();}}]);
  }
  function beginRecovery(){
    phase='recovery';bench.group.visible=false;labels.forEach(l=>l.remove());W.group.visible=true;E.scene.background=sky;E.scene.fog=new T.FogExp2(0xd7e2db,.003);
    evidence.push('Trial '+trials+': '+plan.map(k=>byKey(k).n).join(' → ')+'. Recovered '+result.v.vol+' mL from 1,000 mL; conductivity '+result.r[3]+' µS/cm.');
    sourceView(true);recovery();
  }
  function sourceView(snap=false){const v=W.srcView(source);if(snap)E.view(v.pos,v.target,viewOpts);else E.flyTo(v.pos,v.target,.65);}
  const cost=()=>FIXES.reduce((n,f)=>n+(projects.has(f.k)?f.c:0),0);
  function recovery(){
    const options=FIXES.filter(f=>f.src===source),f=options[choice];
    const {L,fx}=loadsFor(projects);W.setLoads({...L,algae:fx.algaecide?.1:L.nutr});W.growPlanting(projects.has('riparian')?1:0,0);
    for(const [k,obj] of Object.entries(W.props))obj.visible=projects.has(k);
    const reduction=Object.values(L).reduce((a,v)=>a+1-v,0)/5;W.health=Math.max(0,reduction);
    const idx=sourceTest[source],si=SOURCES[source].site, val=trueVal(si,idx,L,fx),base=trueVal(si,idx), installed=projects.has(f.k);
    card('Council works',cost()+' / '+BUDGET+' credits committed');
    const projectNames=FIXES.filter(x=>projects.has(x.k)).map(x=>x.n);
    C.notebook('<h3>'+SOURCES[source].n+'</h3><p>'+f.d+'</p><div class="live"><b>Next storm forecast</b><br>'+TESTS[idx].n+' at this site: '+units(idx,base)+' → '+units(idx,val)+'</div><h4>Funded projects</h4><p>'+(projectNames.join(' · ')||'None yet.')+'</p>'+table(['Pollutant','Load prevented'],Object.entries(L).map(([k,v])=>[{sed:'Sediment',oil:'Oil',litter:'Litter',metal:'Scrap & rust',nutr:'Nutrients'}[k],Math.round(100*(1-v))+'%']))+'<p>Meet the council target: halve three different loads and reduce the mean load by at least 40%. The same storm runs for every forecast.</p>');
    C.info('<b>'+Math.round(100*reduction)+'% mean reduction</b> · Visit each source to compare works. Selecting a project previews its purpose; funding changes the forecast.');
    const btns=C.controls([{t:'Source',select:SOURCES.map(s=>s.n),fn:i=>{source=i;choice=0;sourceView();recovery();}},{t:'Works',select:options.map(x=>x.n+' · '+x.c),fn:i=>{choice=i;recovery();}},{t:installed?'Remove project':'Fund project',fn:()=>{if(installed)projects.delete(f.k);else projects.add(f.k);recovery();}},{t:'Submit forecast',cls:'go',fn:()=>{
      const halves=Object.values(L).filter(v=>v<=.5).length;
      if(halves<3||reduction<.4){C.toast('Your plan halves '+halves+' loads. Compare source controls across more sites.','bad');return;}
      C.ask('Why can the next storm carry less oil even though you treated only one litre at the bench?',['A catchment project can intercept runoff before it reaches the creek.','Distilling one litre purified the whole creek.','Clear water contains no pollutants.'],0,'The beaker tests separation on a small sample. Source controls change the pollution entering the catchment.',ok=>{
        judgement+=Number(ok);evidence.push('Council works: '+projectNames.join(', ')+'. Cost '+cost()+' credits; modelled mean load reduction '+Math.round(100*reduction)+'%.');
        C.setLog('creek',evidence);C.finish('creek',1+Number(judgement>=1)+Number(judgement===2&&reduction>=.55),'Gumtree Creek investigation complete','Your projects prevent '+Math.round(100*reduction)+'% of the modelled pollutant load on average. Open My report to hand in your measurements and treatment plan.');
      });
    }}]);
    btns[0].el.value=source;btns[1].el.value=choice;btns[2].el.disabled=!installed&&cost()+f.c>BUDGET;
  }
  camera(true);survey();
}};
