import { makeKit } from './lab-kit.js';
import { makeModels } from './lab-models.js';

export default { enter({ E, THREE, C }) {
  const kit = makeKit(E), models = makeModels(E, kit);
  E.lights({sun:[1,2,1],shadow:1}); E.root.add(models.room());
  const stations = [
    ['Drain the lower layer','Oil floats above 120 mL of water. Collect at least 110 mL of water without collecting oil. Choose how far to open the tap, then close it near the boundary.','Tap opening','%'],
    ['Filter the runoff','Feed 100 mL of muddy salt water through paper. The paper drains at 12 mL/s and holds 25 mL. Faster pouring can send muddy water over the rim. Collect at least 95 mL of clear filtrate.','Pour rate',' mL/s'],
    ['Recover salt crystals','The filtrate contains dissolved salt. Use the steam leaving the basin and the shrinking liquid level as evidence. Heat gently to evaporate the water. Strong heating spits salty droplets out of the basin. Recover at least 90% of the salt.','Heat','%']
  ];
  const water=kit.liq(0x49a8cb), oil=kit.liq(0xecaa24), mud=kit.liq(0x775337);
  let update, station=0, correct=0;
  const results=[], rigs=new THREE.Group(); E.root.add(rigs);
  E.onFrame((dt,t)=>update?.(dt,t));
  function setup(){
    rigs.children.forEach(x=>x.visible=false);
    const group=new THREE.Group(); rigs.add(group);
    const add=(obj,y=0,x=0)=>{obj.position.set(x,y,0);group.add(obj);};
    const [title,why,label,unit]=stations[station];
    C.notebook('<h2>'+title+'</h2><p>'+why+'</p><div class="live"></div>');
    C.info('<b>Field Lab · '+(station+1)+'/3</b> &nbsp; '+title);
    const cup=models.beaker(); cup.place(0,0,0); group.add(cup.pivot);
    let apparatus, burner, crystals, source, stream, steam;
    if(station<2){
      const stand=models.retortStand(.49);add(stand.group);
      apparatus=station===0?models.sepFunnel():models.filterFunnel(); add(apparatus.group,.25);
      add(models.ringClamp(.043,.27,0));
      stream=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,.12,10),water);add(stream,.116);stream.visible=false;
      if(station===1){source=models.beaker();group.add(source.pivot);source.place(-.08,.26,0);}
    }else{
      cup.pivot.visible=false; add(models.heatMat()); const tripod=models.tripod();add(tripod.group,.008);
      burner=models.bunsen();add(burner.group,.008);apparatus=models.basin();add(apparatus.group,tripod.top+.008);
      crystals=E.grains(48,new THREE.BoxGeometry(.003,.003,.003),E.M.matte(0xf8f6e6));add(crystals.mesh,tripod.top+.018);
      for(let i=0;i<48;i++){const a=i*2.4,r=.025*Math.sqrt(i/48);crystals.set(i,r*Math.cos(a),0,r*Math.sin(a),1,a,a,0);}crystals.commit();
      steam=E.grains(15,new THREE.SphereGeometry(.003,6,4),new THREE.MeshBasicMaterial({color:0xe1edf0,transparent:true,opacity:.38}));add(steam.mesh,tripod.top+.055);
    }
    E.view([.34,.38,.70],[0,.20,0],{min:.35,max:1.3});
    let active=false,rate=station===1?10:40,moved=0,pool=0,spill=0,salt=100,elapsed=1,finished=false;
    function draw(t){
      const lower=Math.max(0,120-moved), clear=Math.min(120,moved), oily=Math.max(0,moved-120);
      if(station===0){apparatus.key.rotation.z=active?0:Math.PI/2;apparatus.stopper.visible=!active;
        apparatus.liquid.set([{ml:lower,mat:water},{ml:60-oily,mat:oil}]);cup.liquid.set([{ml:clear,mat:water},{ml:oily,mat:oil}],0);
        C.nbLive(Math.round(clear)+' mL water collected · '+Math.ceil(oily)+' mL oil in receiver');}
      if(station===1){source.pivot.rotation.z=active?-.85:0;source.liquid.set([{ml:100-moved,mat:mud}],active?-.9:0);
        apparatus.liquid.set([{ml:pool,mat:mud}]);apparatus.paperM.color.set(moved>2?0x977353:0xffffff);
        cup.liquid.set([{ml:moved-pool,mat:spill>.5?mud:water}],0);C.nbLive(Math.round(100-moved)+' mL left to pour · '+Math.round(pool)+' mL on paper · '+Math.ceil(spill)+' mL overflow');}
      if(station===2){apparatus.liquid.set([{ml:100-moved,mat:water}]);crystals.count=Math.floor(48*Math.max(0,(moved-72)/28)*salt/100);
        C.nbLive(Math.ceil(100-moved)+' mL water left · '+Math.floor(salt)+'% salt retained');}
    }
    function assess(){
      const ok=station===0?moved>=110&&moved<=120:station===1?moved-pool>=95&&spill<.01:moved>=99.99&&salt>=90;
      if(!ok){C.toast(station===0?'Close the tap between 110 and 120 mL. Reset if oil entered.':station===1?'Let the funnel drain. If it overflowed, reset and pour more slowly.':'Keep heating gently. Reset if too much salt was lost.','bad');return;}
      active=false;finished=true;C.noise(0);
      const qs=[['Why could you drain the water first?',['Water formed the denser lower layer.','Water had larger particles.','Oil dissolved in the water.']],['Which material passed through the paper with the water?',['Dissolved salt','The trapped soil','Only the largest pieces']],['Where did the water from the basin go?',['Into the air as water vapour','It became salt','It was destroyed by heat']]];
      C.ask(qs[station][0],qs[station][1],0,why,ok=>{if(ok)correct++;results.push(station===0?Math.round(moved)+' mL water drained without oil':station===1?Math.round(moved-pool)+' mL collected without overflow':Math.round(salt)+'% salt retained');if(++station<3)setup();else{C.setLog('lab',[...results,correct+'/3 explanations correct']);C.finish('lab',1+Math.round(correct*2/3),'Field Lab complete',results.join(' · '));}});
    }
    const buttons=C.controls([{t:label,min:1,max:station===1?40:100,v:rate,u:unit,range:v=>rate=v},{t:'Start / pause',cls:'go',fn:()=>{active=!active;}},{t:'Reset trial',fn:()=>{active=false;moved=pool=spill=0;salt=100;draw(0);}},{t:'Check sample',fn:assess}]);
    update=(dt,t)=>{
      if(finished)return;
      if(active){
        const flow=station===0?rate*.55:station===1?rate:rate*.34;
        const delta=Math.min(dt*flow,(station===0?180:100)-moved);moved+=delta;
        if(station===1)pool+=delta;
        if(station===2&&rate>70)salt=Math.max(0,salt-delta*(rate-70)/60);
        if(moved>=(station===0?180:100))active=false;
      }
      if(station===1){pool=Math.max(0,pool-dt*12);spill+=Math.max(0,pool-25);pool=Math.min(25,pool);}
      if(stream)stream.visible=station===0?active:pool>.01;
      if(burner){burner.flame.set(active?rate/100:0,t);steam.count=active?15:0;for(let i=0;i<steam.count;i++){const h=(t*.6+i/15)%1;steam.set(i,.018*Math.sin(i+h*3),h*.095,.012*Math.cos(i),1+h);}steam.commit();}
      elapsed+=dt;if(elapsed>.10){draw(t);elapsed=0;}
    };draw(0);
  }
  setup();
}};
