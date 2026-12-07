// The game controls move the dish. Collection, losses and feedback all read the same grains.
import { buildWorld, makeDish } from './yandy-world.js';
import { DISH, createSim, surfY, IN, FLY, GOT } from './yandy-sim.js';
import { drawCutaway } from './yandy-hud.js';

const pct = n => Math.round(n * 100);
const sources = '<p class="src"><a target="_blank" rel="noopener" href="https://www.abc.net.au/news/deeptime/about/michael-woodley/yindjibarndi-yandying/">Michael Woodley · Yindjibarndi yandying</a><br><a target="_blank" rel="noopener" href="https://www.australiancurriculum.edu.au/support-resources/background-information/science_teacher_background_information_AC9S7U06_E6/">Australian Curriculum · seed processing</a></p>';
const closeView = [[.06,.53,.78],[.015,.07,-.015]];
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
    let simStart=100;
    const evidence = [];
    const hudCanvas = document.createElement('canvas');
    hudCanvas.width=460; hudCanvas.height=164;
    hudCanvas.setAttribute('aria-label','Cross-section showing small grains below the seeds in the dish');
    hudCanvas.style.cssText='position:absolute;bottom:10px;left:10px;width:min(46%,460px);height:auto;pointer-events:none;border-radius:12px';
    hud.append(hudCanvas);
    const g = hudCanvas.getContext('2d');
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
      const c=S.scoop(); C.sfx('pop');
      status=sum(c)?'Scooped '+c.seed+' seeds and '+(sum(c)-c.seed)+' other pieces. '+(c.seed/sum(c)<.85?'Rock longer and toss loose flakes before scooping again.':'Check how many seeds you have recovered.'):'The front lip is empty. Rock and tilt the dish to move seeds forward.';
      readings();
    }
    function finishStage(){
      if(!moving || S.got.seed<Math.ceil(simStart*.6) || pct(seedPurity())<85)return;
      moving=false;
      const purity=pct(seedPurity()),yieldPct=pct(S.got.seed/simStart);
      evidence.push({seeds:S.got.seed,purity,yieldPct});
      if(stage===1){
        C.controls([]);hudCanvas.style.display='none'; roastTime=1.8;
        C.info('<b>Between separations</b> · The recovered seeds are baked in hot sand and ash.');
        C.notebook('<h3>A second mixture</h3><p>The pods have been removed. Baking the seeds in sand and ash introduces new particles that must be separated before grinding.</p>'+sources);
        const p=world.firePos;E.flyTo([p.x+.48,p.y+.42,p.z+.6],[p.x,p.y+.08,p.z],.9);
      }else{
        C.chain([
          ['Why did grit collect lower in your dish?',['Shaking opened gaps that the smaller grains could pass through.','Grit dissolved in the seeds.','Air pushed grit up to the lip.'],'Grain size and density affect the way the mixture forms layers.'],
          ['Why did the mixture need a second separation?',['Baking mixed the seeds with sand and ash.','Rocking changed the seeds into ash.','The pod fragments melted into the seeds.'],'The first pass removed pod fragments. The second removed particles from baking.'],
          ['Which change would improve a scoop containing many pod fragments?',['Toss the mixture so air carries light fragments away.','Shake as fast as possible to scatter the whole mixture.','Hold the yandy still and scoop the same material.'],'The broad, light flakes are carried farther by moving air than compact seeds.']
        ],correct=>{
          const lines=evidence.map((r,i)=>'Pass '+(i+1)+': '+r.seeds+' seeds recovered, '+r.purity+'% sample purity, '+r.yieldPct+'% yield.');
          C.setLog('yandy',[...lines,correct+'/3 explanations correct. Investigated Yindjibarndi yandying and a documented Yankunytjatjara use of mulga seeds.']);
          const best=evidence.every(r=>r.yieldPct>=80 && r.purity>=90);
          C.finish('yandy',best && correct===3?3:correct>=2?2:1,'Seed separation complete',lines.join('<br>')+'<br>'+correct+'/3 explanations correct.');
        });
      }
    }
    function start(n) {
      stage=n;simStart=n===1?100:evidence[0].seeds;
      S=createSim(n===1?{seed:simStart,husk:64,sand:66}:{seed:simStart,sand:240,ash:60});
      frequency=0;tilt=35;clock=0;lastBeat=-10;lastDirection=0;manualFreq=0;tossAt=-5;panelTime=0;moving=true;status='';
      hudCanvas.style.display='block'; E.view(...closeView,{rotate:false,zoom:false});
      C.notebook('<h3>'+ (n===1?'Separate the pods':'Separate the roasted seeds')+'</h3><p>'+ (n===1?'Dark seeds are mixed with pale pod fragments and grit. Toss to lift the light flakes into a breeze.':'Fine sand and grey ash surround the seeds. Toss to clear loose ash, then rock the dish.')+'</p><p>Set <b>2 shakes/s</b> for a steady rhythm. A gentle forward tilt helps the upper layer reach the scoop. Watch the cutaway. Scoop when at least 85% of the front pieces are seeds.</p><div class="live"></div><details><summary>Whose knowledge?</summary><p>Yindjibarndi Knowledge Holder Michael Woodley describes seed separation in the Pilbara, Western Australia. ACARA documents two rounds of yandying in Yankunytjatjara mulga-seed processing in South Australia. This particle model illustrates the physical properties involved.</p>'+sources+'</details>');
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
    C.briefing('Yandying seeds','<p>Yindjibarndi Knowledge Holder Michael Woodley describes using a wooden yandy to separate seed in the Pilbara. In a separate example, Yankunytjatjara people process mulga seeds before and after baking. You will investigate those two separations in a simplified model.</p><p>Try a slow and a steady rhythm. Watch where grit and seeds move, then decide when to scoop.</p>'+sources,'Inspect the mixture',()=>start(1));
  },
  key(k,down,e){keyAction?.(k,down,e);},
  exit(){keyAction=null;}
};
