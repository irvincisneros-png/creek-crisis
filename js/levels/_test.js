export default { enter({ E, THREE }) {
  E.skyGradient('#cfe9ee', '#7fb3bd'); E.lights({ shadow: 0.4, sun: [0.6, 1.4, 0.8] });
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.6), E.M.wood()); bench.position.y = -0.02; bench.receiveShadow = true; E.root.add(bench);
  const b = E.vessel(E.P.beaker()); E.root.add(b.group); b.group.position.x = -0.12;
  const f = E.fill(b); f.set([{ h: 0.03, mat: E.M.liquid(0x7a5a2e) }, { h: 0.06, mat: E.M.liquid(0x8fd3ff, { clear: true }) }, { h: 0.072, mat: E.M.liquid(0xe0a526, { opacity: 0.9 }) }]);
  E.marks(b, { y1: 0.01, y2: 0.08, label: '250 mL' });
  const fl = E.vessel(E.P.flask()); fl.group.position.x = 0.1; E.root.add(fl.group); E.fill(fl).set([{ h: 0.05, mat: E.M.liquid(0x9fe0ff, { clear: true }) }]);
  const sf = E.vessel(E.P.sepFunnel()); sf.group.position.set(0.28, 0.08, 0); E.root.add(sf.group); E.fill(sf).set([{ h: 0.07, mat: E.M.liquid(0x6fc3ef, { clear: true }) }, { h: 0.11, mat: E.M.liquid(0xe6a92a, { opacity: 0.92 }) }]);
  const bs = E.vessel(E.P.basin(), { mat: new THREE.MeshPhysicalMaterial({ color: 0xf6f2ea, roughness: 0.25, clearcoat: 1 }) }); bs.group.position.set(-0.3, 0, 0.05); E.root.add(bs.group);
  E.view([0, 0.22, 0.55], [0, 0.06, 0], { min: 0.2, max: 1.5 });
  E.label('Beaker', b.group, { off: [0, 0.12, 0] });
} };
