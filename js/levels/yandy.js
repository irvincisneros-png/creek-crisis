// The game controls move the dish. Collection, losses and feedback all read the same grains.
import { buildWorld, makeDish } from './yandy-world.js';
import { DISH, createSim, surfY, IN, FLY, GOT } from './yandy-sim.js';
import { drawCutaway, drawSoak, drawLeach, drawNgunnhu } from './yandy-hud.js';

const pct = n => Math.round(n * 100);
const sources = '<p class="src"><b>Sources</b><br>CSIRO Indigenous STEM Education Project · <i>Traditional separation techniques</i> teacher guide<br>Archae-aus · <i>Yandi dish</i> fact sheet<br><a target="_blank" rel="noopener" href="https://www.australiancurriculum.edu.au/">Australian Curriculum</a> · Science v9, AC9S7U06 elaboration E6 background information</p>';
const respect = '<p><b>Respecting knowledge.</b> "Yandy" is described in these sources as a Yindjibarndi word (Pilbara, WA). Aboriginal women across arid Australia have processed seeds in similar ways for thousands of years; Warlpiri and Anmatyerr seed songs, for example, carry this knowledge, and Anangu (Pitjantjatjara and Yankunytjatjara) people of Central Australia prepare mulga seeds as food (Parks Australia, Uluru-Kata Tjuta). This game uses a simplified particle model of the physics only. Ask your school\'s Aboriginal Education Officer before using or sharing cultural material. Woonona High School stands on Dharawal Country.</p>';
const strike = '<h3>Story card · Pilbara, 1946</h3><p>In the 1946 Pilbara strike, Aboriginal pastoral workers walked off stations. To support themselves, people used yandi dishes to separate tin and other minerals from crushed rock and sand. Dense mineral grains sink and gather apart from lighter rock, the same size and density sorting you just used on seeds.</p>';
const closeView = [[.05,.37,.8],[.015,.09,-.05]];
const sum = counts => Object.values(counts).reduce((a,b) => a + b, 0);

let keyAction;
export default {
  enter({E, THREE, C, hud}) {
    const world = buildWorld(E,THREE);
    E.view(...closeView,{rotate:false,zoom:false});
    const rig = new THREE.Group();
    rig.position.y = .085;
    E.root.add(rig);
    const woodenDish = makeDish(THREE,DISH,{bump:.00075});
    // This lathed surface winds inward. Render the inner and outer faces.
    woodenDish.mesh.material.side = THREE.DoubleSide;
    rig.add(woodenDish.mesh);
    const tray = makeDish(THREE,{...DISH,a:.1,b:.064,D:.025,t:.007,lift:.007},{seg:56,bump:.0005});
    tray.mesh.material.side = THREE.DoubleSide;
    tray.mesh.position.set(.29,.035,-.19);
    E.root.add(tray.mesh);
    const grainTypes = {
      seed: [new THREE.SphereGeometry(.005,7,5).scale(1.4,.55,.85),0x4a2918],
      husk: [new THREE.IcosahedronGeometry(.006).scale(1.65,.23,.78),0xf4d7a0],
      sand: [new THREE.IcosahedronGeometry(.0026),0xd98439],
      ash: [new THREE.IcosahedronGeometry(.0028).scale(.9,.5,1.2),0xcbc9c5]
    };
    const grains = {};
    for(const [type,[geo,tint]] of Object.entries(grainTypes)){
      const mat=E.M.matte(tint);
      grains[type]=E.grains(350,geo,mat);
      E.root.add(grains[type].mesh);
    }
    const v = new THREE.Vector3();
    let S, stage, frequency, tilt, lastBeat, lastDirection, manualFreq, clock, tossAt, moving, status, panelTime, roastTime=0;
    let simStart=100, early=0, phase='yandy', techI=0, techT=0;
    const dbg=new URLSearchParams(location.search).get('state');
    const evidence = [];
    const hudCanvas = document.createElement('canvas');
    hudCanvas.width=460; hudCanvas.height=164;
    hudCanvas.setAttribute('aria-label','Cross-section showing small grains below the seeds in the dish');
    hudCanvas.style.cssText='position:absolute;bottom:10px;left:10px;width:min(46%,460px);height:auto;pointer-events:none;border-radius:12px';
    hud.append(hudCanvas);
    const g = hudCanvas.getContext('2d');
    const techCanvas = document.createElement('canvas');
    techCanvas.width=560; techCanvas.height=320;
    techCanvas.setAttribute('aria-label','Animated diagram of the separation technique described in the notebook');
    techCanvas.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(78%,620px);height:auto;pointer-events:none;border-radius:14px;box-shadow:0 10px 40px #0008;display:none;border:3px solid #f4d7a0';
    hud.append(techCanvas);
    const tg = techCanvas.getContext('2d');
    let buttons;

    function input() {
      const f = clock-lastBeat<1.1 ? manualFreq : frequency;
      return { f, agit:Math.min(1.5,f/1.5), good:f>=1.4 && f<=2.8 ? 1 : f>0 ? .12 : 0,
        excess:Math.max(0,(f-3.1)/1.9), tilt:tilt/100 };
    }
    function seedPurity(){ return S.got.seed / Math.max(1,sum(S.got)); }
    function drawGrains() {
      const counts={seed:0,husk:0,sand:0,ash:0};
      const collected={...counts};
      rig.updateMatrixWorld();
      for(const grain of S.grains) {
        const {s,t} = grain;
        if(s===GOT) {
          const i=collected[t]++, a=grain.j+i*2.4, r=.04*Math.sqrt((i%100)/100);
          v.set(.29+r*Math.cos(a),.017+Math.floor(i/100)*.005+(.04-r)*.17,-.19+r*Math.sin(a)*.65);
        } else if(s===IN || s===FLY) {
          if(s===IN) v.set(grain.x,surfY(grain.x,grain.z)+.002+S.h(grain.x,grain.z)*(1-grain.d),grain.z);
          else v.set(grain.fx,grain.fy,grain.fz);
          v.applyMatrix4(rig.matrixWorld);
        } else continue;
        grains[t].set(counts[t]++,v.x,v.y,v.z,grain.sc,grain.rot*.1,grain.rot,0);
      }
      for(const t of Object.keys(grains)){grains[t].count=counts[t]; grains[t].commit();}
    }
    function readings() {
      const st=S.stats(), motion=input(), p=pct(seedPurity());
      drawCutaway(g,460,164,S,st,{...motion,t:clock,stage:stage===2?3:1});
      const action = status || (motion.excess>0?'Grains are spilling. Lower the rhythm.':
        motion.good>.8?'Small grains are settling. The moving top layer carries seeds towards the lip.':
        'The mixture is resting. Use 2 shakes/s, or alternate the arrow keys in rhythm.');
      const ready = S.got.seed>=Math.ceil(simStart*.6) && p>=85;
      const message=action+'<br><b>Front scoop:</b> '+st.zone.seed+' seeds among '+st.zoneN+' pieces ('+pct(st.zonePurity)+'% seeds).<br><b>Collected:</b> '+S.got.seed+' / '+simStart+' seeds · '+p+'% purity.<br><b>'+ (ready?'Sample meets both targets.':('Target: '+Math.ceil(simStart*.6)+' seeds at 85% purity.'))+'</b>';
      if (C.$('#nb .live')?.innerHTML!==message) C.nbLive(message);
      buttons[4].el.disabled=!ready;
    }
    function toss(){
      if(!moving || clock-tossAt<1.45)return;
      tossAt=clock; const caught=S.toss(); C.sfx('whoosh');
      status='Breeze caught '+(stage===1?caught.husk+' pod fragments.':caught.ash+' ash flakes.')+' The heavier seeds fall back.';
      readings();
    }
    function scoop(){
      if(!moving || clock-tossAt<1.05)return;
      const strat=S.stats().strat; const c=S.scoop(); C.sfx('pop'); if(sum(c)&&strat<.45)early++;
      status=sum(c)?'Scooped '+c.seed+' seeds and '+(sum(c)-c.seed)+' other pieces. '+(c.seed/sum(c)<.85?'Rock longer and toss loose flakes before scooping again.':'Check how many seeds you have recovered.'):'The front lip is empty. Rock and tilt the dish to move seeds forward.';
      readings();
    }
    function finishStage(){
      if(!moving || S.got.seed<Math.ceil(simStart*.6) || pct(seedPurity())<85)return;
      moving=false;
      const purity=pct(seedPurity()),yieldPct=pct(S.got.seed/simStart);
      const spilt=S.spilled.seed+S.blown.seed;
      evidence.push({seeds:S.got.seed,purity,yieldPct,spilt,early});
      if(stage===1){
        C.controls([]);hudCanvas.style.display='none'; roastTime=1.8;
        C.info('<b>Between separations</b> · The clean seeds are roasted in hot sand and ash beside the fire.');
        C.notebook('<h3>A second mixture</h3><p>The pod fragments are gone. Mulga seeds are then <b>roasted in hot sand and ash</b>, which cooks them evenly (sand spreads the heat). But now the seeds are mixed with sand and ash, so they must be yandied again before grinding.</p><p><b>Predict:</b> sand grains are small and dense; ash flakes are small and very light. Where will each go when you shake and toss?</p>'+sources);
        const p=world.firePos;E.flyTo([p.x+.48,p.y+.42,p.z+.6],[p.x,p.y+.08,p.z],.9);
      }else techniques();
    }
    const techs=[
      {name:'Soaks: filtering through sand',draw:drawSoak,html:'<h3>Soaks</h3><p>In dry country, people dig a <b>soak</b> in a sandy creek bed down to where water is held in the sand. Water seeps in through the gaps between sand grains, while larger mud and debris particles are held back.</p><p><b>Separation:</b> filtration. Particle <b>size</b> decides what passes.</p><p class="warn"><b>Careful:</b> filtration makes water <b>clearer</b>, not automatically <b>safe</b>. Dissolved substances and microbes are small enough to pass through.</p>'},
      {name:'Leaching toxic seeds',draw:drawLeach,html:'<h3>Leaching</h3><p>Some seeds, such as black bean (<i>Castanospermum australe</i>) in rainforest country, contain toxins. Aboriginal people developed processes such as roasting, slicing and soaking the pieces in running water for days. The toxins <b>dissolve</b> in the water and are carried away.</p><p><b>Separation:</b> dissolving (leaching). Property used: <b>solubility</b>.</p><p class="warn"><b>Never try this.</b> Getting it slightly wrong leaves poison in the food. This is expert knowledge refined over generations.</p>'},
      {name:"Baiame's Ngunnhu fish traps",draw:drawNgunnhu,html:"<h3>Baiame's Ngunnhu</h3><p>At Brewarrina on the Barwon River (Ngemba Country, NSW), Baiame's Ngunnhu is a large network of stone walls and pens, among the oldest known human-built structures. Water flows through the gaps between stones, but fish are guided into the pens and held there.</p><p><b>Like sieving:</b> the walls let the small water particles pass while holding back the much larger fish. Separation by <b>size</b>.</p>"}
    ];
    let techBtns;
    function techniques(){
      phase='tech';techI=0;moving=false;
      hudCanvas.style.display='none';techCanvas.style.display='block';
      E.view(...closeView,{rotate:false,zoom:false});
      showTech();
    }
    function showTech(){
      const k=techs[techI];
      C.info('<b>Other separation techniques</b> · '+(techI+1)+' / '+techs.length+': '+k.name);
      C.notebook(k.html+respect.replace('<p>','<details><summary>Whose knowledge?</summary><p>')+'</details>'+sources);
      techBtns=C.controls([
        {t:'Back',fn:()=>{if(techI>0){techI--;showTech();}}},
        {t:techI<techs.length-1?'Next technique':'Read story card',cls:'go',fn:()=>{if(techI<techs.length-1){techI++;showTech();}else storyCard();}}
      ]);
      techBtns[0].el.disabled=techI===0;
    }
    function storyCard(){
      phase='story';techCanvas.style.display='none';C.controls([]);
      C.briefing('Story card',strike+'<p class="src">Source: Archae-aus <i>Yandi dish</i> fact sheet; CSIRO <i>Traditional separation techniques</i> guide.</p>','Check my understanding',quiz);
    }
    function quiz(){
      phase='quiz';
      C.chain([
        ['After steady shaking, why did sand and grit end up low and at the back of the yandy?',['Small, dense grains slip down through the gaps between larger seeds.','Sand dissolves in the seeds and sinks.','Air pushes the sand down.'],'Shaking opens gaps for an instant. Small grains fit through them and dense grains settle, so they work down to the wood, where the dish motion carries them back.'],
        ['Why do larger, lighter seeds rise to the top and front?',['They cannot fit down the gaps, so the small grains fill in underneath and lift them.','They are attracted to the front lip.','They are denser than the sand.'],'Big particles are pushed upward as small ones fill the spaces beneath them. The loose top layer is then carried forward to the lip.'],
        ['Why does a toss remove husks and ash but not seeds?',['Light, flat flakes are slowed by air and carried by the breeze; compact seeds fall back.','The flakes dissolve in the air.','Seeds are magnetic.'],'Winnowing separates by how strongly air drags on a particle compared with its weight.'],
        ['A scoop taken before shaking had lots of sand in it. Why?',['The mixture had not yet stratified into layers, so the top was still mixed.','Scooping adds sand.','The tilt was too low.'],'Separation needs the layers to form first. Scooping an unsorted mixture just moves the mixture.'],
        ['Water from a soak looks clear. What can you conclude?',['Filtering removed suspended particles, but it may still hold dissolved substances or microbes.','It is definitely safe to drink.','It contains no dissolved salt.'],'Filtration works on particle size. Dissolved substances and microbes are tiny and pass through.'],
        ['Leaching toxins from black bean seeds relies on which property?',['Solubility: the toxins dissolve in water and are washed away.','Magnetism.','Density: the toxins float.'],'The toxins dissolve in running water. This is expert knowledge: never try it.'],
        ["Which part of how Baiame's Ngunnhu works is most like a sieve?",['Water keeps flowing through gaps in the stone walls while fish, guided by the river flow into pens, are held there.','It evaporates the water to leave fish.','It dissolves the fish.'],'Like a sieve, it separates by size: small particles pass, large objects are held back.']
      ],finishAll);
    }
    function finishAll(correct){{
        const lines=evidence.map((r,i)=>'Pass '+(i+1)+(i?' (sand + ash)':' (pod fragments)')+': '+r.seeds+' seeds, '+r.purity+'% purity, '+r.yieldPct+'% yield, '+r.spilt+' seeds spilt or blown'+(r.early?', '+r.early+' early scoop(s) before layering':'')+'.');
        let pts=0;
        for(const r of evidence){pts+=(r.purity>=92?2:r.purity>=85?1:0)+(r.yieldPct>=80?2:r.yieldPct>=65?1:0)-(r.spilt>8?1:0)-(r.early?1:0);}
        const quizOK=correct>=6, stars=pts>=6&&quizOK?3:(pts>=3&&correct>=4)?2:1;
        C.setLog('yandy',[...lines,'Explanation quiz: '+correct+'/7 correct (stratification by size and density, winnowing, filtration, solubility, sieving).','Learned about yandying (a Yindjibarndi word) and seed processing by Aboriginal women across arid Australia; soaks, leaching, Baiame\'s Ngunnhu.']);
        C.finish('yandy',stars,'Coolamon Camp complete',lines.join('<br>')+'<br>Explanation quiz: '+correct+'/7.<br><small>Stars need high purity and yield in both passes, few spills, no scooping before the layers form, and correct explanations.</small>');
      }
    }
    function start(n) {
      stage=n;simStart=n===1?100:evidence[0].seeds;
      S=createSim(n===1?{seed:simStart,husk:64,sand:66}:{seed:simStart,sand:240,ash:60});
      frequency=0;tilt=35;clock=0;lastBeat=-10;lastDirection=0;manualFreq=0;tossAt=-5;panelTime=0;moving=true;status='';early=0;phase='yandy';techCanvas.style.display='none';
      hudCanvas.style.display='block'; E.view(...closeView,{rotate:false,zoom:false});
      C.notebook('<h3>'+ (n===1?'Separate the pods':'Separate the roasted seeds')+'</h3><p>'+ (n===1?'Dark seeds are mixed with pale pod fragments and grit. Toss to lift the light flakes into a breeze.':'Fine sand and grey ash surround the seeds. Toss to clear loose ash, then rock the dish.')+'</p><p><b>Why it works:</b> each shake opens tiny gaps for an instant. <b>Small, dense</b> grains (sand, grit) drop through the gaps and sink to the wood, where the motion walks them to the back. <b>Larger, lighter</b> seeds cannot fit down the gaps, so they are lifted to the top and ride forward to the lip. Particle <b>size</b> and <b>density</b> do the sorting.</p><p>Set <b>2 shakes/s</b> (or alternate ←/→ in rhythm; ↑/↓ tilts) for a steady rhythm. A gentle forward tilt helps the upper layer reach the scoop. Watch the cutaway. Scoop when at least 85% of the front pieces are seeds.</p><div class="live"></div><details><summary>Whose knowledge?</summary>'+respect+sources+'</details>');
      C.info('<b>Pass '+n+' / 2</b> · '+(n===1?'Remove pod fragments.':'Remove sand and ash.'));
      buttons=C.controls([
        {t:'Rhythm',min:0,max:5,step:.1,v:0,u:'/s',range:v=>{frequency=v;lastBeat=-10;status='';}},
        {t:'Tilt',min:0,max:100,v:tilt,u:'%',range:v=>{tilt=v;status='';}},
        {t:'Toss',fn:toss},{t:'Scoop',fn:scoop},{t:n===1?'Bake seeds':'Record results',cls:'go',fn:finishStage},
        {t:'Reset pass',fn:()=>start(n)}
      ]);
      drawGrains();readings();
    }
    function beat(dir){
      if(dir===lastDirection)return;
      const delta=clock-lastBeat;lastDirection=dir;
      manualFreq=delta>0 && delta<1?Math.min(5,.5/delta):1;
      lastBeat=clock;status='';
    }
    keyAction=(k,down,e)=>{
      if(!down || !moving || e.repeat)return;
      if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();beat(k==='ArrowLeft'?-1:1);}
      if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();tilt=C.clamp(tilt+(k==='ArrowUp'?5:-5),0,100);buttons[1].set(tilt);}
    };
    let dragX;
    E.on('down',ev=>{dragX=ev.ndc.x;});
    E.on('move',ev=>{if(!E.down || !moving || dragX==null)return;const delta=ev.ndc.x-dragX;if(Math.abs(delta)>.07){beat(Math.sign(delta));dragX=ev.ndc.x;}});
    E.on('up',()=>{dragX=null;});
    E.onFrame((dt,t)=>{
      world.update(dt,t);
      if(roastTime>0){
        roastTime-=dt;
        if(roastTime<=0) C.briefing('After baking','<p>The seeds have cooled. Examine the new batch and compare its layers with the first pass.</p>','Inspect the dish',()=>start(2));
        return;
      }
      if(phase==='tech'){techT+=dt;techs[techI].draw(tg,560,320,techT);return;}
      if(!moving)return;
      clock+=dt;
      const motion=input();S.step(dt,motion);
      const wave=Math.sin(clock*motion.f*Math.PI*2);
      rig.position.x=wave*.008*motion.agit;
      const hop=clock-tossAt;
      rig.position.y=.085+(hop>=0 && hop<.55?.042*Math.sin(Math.PI*hop/.55):0);
      rig.rotation.z=-motion.tilt*.12+wave*.035*motion.agit;
      drawGrains();
      panelTime+=dt;if(panelTime>.30){readings();panelTime=0;}
    });
    const intro=()=>C.briefing('Coolamon Camp: yandying seeds','<p>A <b>yandy</b> (yandi dish, coolamon) is a shallow carved wooden dish. With a skilled rhythmic shake, a mixture of seeds, pod fragments and grit <b>sorts itself into layers</b>; a toss lets the breeze carry light husks away; the clean top layer is scooped off.</p><p>You will process <b>mulga seeds</b>: yandy out the pod fragments, roast the seeds in hot sand and ash, then yandy again to remove the sand and ash.</p>'+respect+sources,'Inspect the mixture',()=>start(1));
    if(dbg==='shaking'){start(1);frequency=2;buttons[0].set(2);for(let i=0;i<300;i++)S.step(1/60,input());clock=5;drawGrains();readings();}
    else if(dbg==='stage3'){evidence.push({seeds:84,purity:93,yieldPct:84,spilt:2,early:0});start(2);frequency=2;buttons[0].set(2);for(let i=0;i<240;i++)S.step(1/60,input());clock=4;drawGrains();readings();}
    else if(dbg==='techniques'||dbg==='end'){evidence.push({seeds:84,purity:93,yieldPct:84,spilt:2,early:0},{seeds:72,purity:91,yieldPct:86,spilt:1,early:0});start(2);moving=false;techniques();if(dbg==='end'){phase='done';techCanvas.style.display='none';finishAll(7);}}
    else intro();
  },
  key(k,down,e){keyAction?.(k,down,e);},
  exit(){keyAction=null;}
};
