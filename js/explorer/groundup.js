/* Florida Ground-Up · Commercial Sample
   Procedural 5-stage site. All quantities and geometry are SAMPLE · EXAMPLE DATA. */
import * as THREE from 'three';

export const GROUND_STAGES = [
  { id: 1, name: 'Vacant FL Parcel', note: 'Raw Florida lot, scrub, and a glowing property line' },
  { id: 2, name: 'Clearing & Grading', note: 'Cyan scan sweep, cleared dirt, graded pad' },
  { id: 3, name: 'Pad, Roads & Foundations', note: 'Access drive, slab foundations, utility stub-outs' },
  { id: 4, name: 'Core & Shell Rising', note: 'Steel / tilt-up walls, columns, roof deck, crane' },
  { id: 5, name: 'Finished Commercial Building', note: 'Curtain wall, parking, landscape, optional night glow' },
];

const LOT = 130; // ~4.2 acres sample square, not a surveyed parcel

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.04, ...extras });
}

function palm(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 4.2 * scale, 7), mat('#8A6A3E'));
  trunk.position.y = 2.1 * scale; g.add(trunk);
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.35 * scale, 2.6 * scale, 5), mat('#3F7A3A'));
    frond.position.set(Math.cos(i) * 0.7 * scale, 4.3 * scale, Math.sin(i) * 0.7 * scale);
    frond.rotation.z = Math.cos(i) * 0.9;
    frond.rotation.x = Math.sin(i) * 0.9;
    g.add(frond);
  }
  g.position.set(x, 0, z);
  return g;
}

function scrub(x, z, s = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.1 * s, 8, 6), mat('#6B8A45'));
  m.scale.y = 0.55; m.position.set(x, 0.5 * s, z); m.castShadow = true;
  return m;
}

function equipment(kind) {
  const g = new THREE.Group();
  const body = mat('#2C333A', { metalness: 0.35, roughness: 0.45 });
  const accent = mat('#C9A227', { metalness: 0.2, roughness: 0.5 });
  if (kind === 'dozer') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 2.2), body); hull.position.y = 1.0; g.add(hull);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 2.6), accent); blade.position.set(2.3, 0.9, 0); g.add(blade);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.5), mat('#1B242C')); cab.position.set(-0.6, 2.1, 0); g.add(cab);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 2.4), body); base.position.y = 0.9; g.add(base);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.6), mat('#1B242C')); cab.position.set(-0.4, 2.1, 0); g.add(cab);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 0.28), accent); boom.position.set(1.8, 2.4, 0); boom.rotation.z = -0.45; g.add(boom);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function crane() {
  const g = new THREE.Group();
  const steel = mat('#D0A12A', { metalness: 0.4, roughness: 0.4 });
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.7, 22, 0.7), steel); mast.position.y = 11; g.add(mast);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(18, 0.45, 0.45), steel); jib.position.set(7, 21.4, 0); g.add(jib);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 6), mat('#333')); hook.position.set(13, 18, 0); g.add(hook);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function createGroundUp() {
  const root = new THREE.Group();
  root.name = 'groundUpSample';
  root.visible = false;

  const earth = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), mat('#C9B48A', { roughness: 0.95 }));
  earth.rotation.x = -Math.PI / 2; earth.receiveShadow = true; root.add(earth);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(420, 16), mat('#5C6570', { roughness: 0.9 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.03, LOT / 2 + 14); road.receiveShadow = true; root.add(road);
  const roadLine = new THREE.Mesh(new THREE.PlaneGeometry(420, 0.25), new THREE.MeshBasicMaterial({ color: '#E8C547' }));
  roadLine.rotation.x = -Math.PI / 2; roadLine.position.set(0, 0.04, LOT / 2 + 14); root.add(roadLine);

  const lot = new THREE.Mesh(new THREE.PlaneGeometry(LOT, LOT), mat('#B7A06A', { roughness: 0.96 }));
  lot.rotation.x = -Math.PI / 2; lot.position.y = 0.02; lot.receiveShadow = true; root.add(lot);

  const boundPts = [
    new THREE.Vector3(-LOT / 2, 0.12, -LOT / 2), new THREE.Vector3(LOT / 2, 0.12, -LOT / 2),
    new THREE.Vector3(LOT / 2, 0.12, LOT / 2), new THREE.Vector3(-LOT / 2, 0.12, LOT / 2),
    new THREE.Vector3(-LOT / 2, 0.12, -LOT / 2),
  ];
  const boundary = new THREE.Line(new THREE.BufferGeometry().setFromPoints(boundPts), new THREE.LineBasicMaterial({ color: '#00B8E6' }));
  root.add(boundary);
  const glow = new THREE.Group();
  const glowMat = new THREE.MeshBasicMaterial({ color: '#00B8E6', transparent: true, opacity: 0.55, depthWrite: false });
  [[0, -LOT / 2, LOT, 1.4], [0, LOT / 2, LOT, 1.4], [-LOT / 2, 0, 1.4, LOT], [LOT / 2, 0, 1.4, LOT]].forEach(([x, z, w, d]) => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), glowMat);
    edge.position.set(x, 0.12, z); glow.add(edge);
  });
  root.add(glow);

  const vacant = new THREE.Group();
  [[-48, -40], [-30, 36], [42, -28], [50, 30], [-10, -52], [18, 48], [-52, 12], [8, -8]].forEach(([x, z], i) => vacant.add(palm(x, z, 1.15 + (i % 3) * 0.16)));
  for (let i = 0; i < 28; i++) vacant.add(scrub(-55 + (i * 17) % 110, -50 + (i * 29) % 100, 0.7 + (i % 4) * 0.15));
  root.add(vacant);

  const clearing = new THREE.Group();
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(78, 62), mat('#A67C52', { roughness: 1 }));
  dirt.rotation.x = -Math.PI / 2; dirt.position.set(0, 0.05, -4); clearing.add(dirt);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(62, 0.35, 44), mat('#C2A27A'));
  pad.position.set(0, 0.2, -6); pad.receiveShadow = true; clearing.add(pad);
  const dozer = equipment('dozer'); dozer.position.set(-22, 0, 10); clearing.add(dozer);
  const excav = equipment('excavator'); excav.position.set(24, 0, 8); excav.rotation.y = -0.6; clearing.add(excav);
  const scan = new THREE.Mesh(
    new THREE.PlaneGeometry(LOT + 8, 3.2),
    new THREE.MeshBasicMaterial({ color: '#00B8E6', transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  scan.rotation.x = -Math.PI / 2; scan.position.y = 0.35; clearing.add(scan);
  root.add(clearing);

  const civil = new THREE.Group();
  const drive = new THREE.Mesh(new THREE.PlaneGeometry(16, 62), mat('#3F4750'));
  drive.rotation.x = -Math.PI / 2; drive.position.set(0, 0.07, 46); civil.add(drive);
  const slabA = new THREE.Mesh(new THREE.BoxGeometry(36, 0.45, 24), mat('#D5D8DC')); slabA.position.set(-10, 0.28, -8); civil.add(slabA);
  const slabB = new THREE.Mesh(new THREE.BoxGeometry(22, 0.45, 18), mat('#D5D8DC')); slabB.position.set(22, 0.28, -4); civil.add(slabB);
  [[-18, -16], [-4, -16], [10, -16], [-18, 0], [10, 0]].forEach(([x, z]) => {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 10), mat('#00B8E6', { emissive: '#00B8E6', emissiveIntensity: 0.25 }));
    stub.position.set(x, 0.7, z); civil.add(stub);
  });
  root.add(civil);

  const shell = new THREE.Group();
  const cols = [];
  for (let x = -16; x <= 16; x += 8) {
    for (let z = -16; z <= 8; z += 8) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, 9.2, 0.55), mat('#8E9AA8', { metalness: 0.35, roughness: 0.4 }));
      c.position.set(x, 4.8, z); c.castShadow = true; shell.add(c); cols.push(c);
    }
  }
  const wallMat = mat('#C5CCD3');
  const walls = [
    new THREE.Mesh(new THREE.BoxGeometry(36, 9, 0.4), wallMat),
    new THREE.Mesh(new THREE.BoxGeometry(36, 9, 0.4), wallMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 26), wallMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 26), wallMat),
  ];
  walls[0].position.set(0, 4.7, -17); walls[1].position.set(0, 4.7, 9);
  walls[2].position.set(-18, 4.7, -4); walls[3].position.set(18, 4.7, -4);
  walls.forEach(w => { w.castShadow = true; shell.add(w); });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(37, 0.35, 27), mat('#9AA3AD', { metalness: 0.3 }));
  deck.position.set(0, 9.3, -4); shell.add(deck);
  const tower = crane(); tower.position.set(28, 0, 10); shell.add(tower);
  root.add(shell);

  const finished = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(36.4, 9.2, 26.4), mat('#E8EAED', { roughness: 0.55 }));
  body.position.set(0, 4.8, -4); body.castShadow = true; body.receiveShadow = true; finished.add(body);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#3E6F86', roughness: 0.05, metalness: 0.2, transmission: 0.18, transparent: true, opacity: 0.92, emissive: '#FFC27A', emissiveIntensity: 0 });
  const curtain = new THREE.Mesh(new THREE.BoxGeometry(30, 7.8, 0.28), glassMat);
  curtain.position.set(0, 4.7, 9.35); finished.add(curtain);
  const accent = new THREE.Mesh(new THREE.BoxGeometry(36.6, 0.35, 26.6), mat('#00B8E6', { emissive: '#00B8E6', emissiveIntensity: 0.15 }));
  accent.position.set(0, 8.9, -4); finished.add(accent);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 3.2), mat('#0B192C'));
  canopy.position.set(0, 3.4, 11.1); finished.add(canopy);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(37, 0.4, 27), mat('#F4F6F8'));
  roofCap.position.set(0, 9.5, -4); finished.add(roofCap);
  const parking = new THREE.Mesh(new THREE.PlaneGeometry(70, 28), mat('#5A6270'));
  parking.rotation.x = -Math.PI / 2; parking.position.set(0, 0.05, 28); finished.add(parking);
  for (let i = 0; i < 10; i++) {
    const stall = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.2), new THREE.MeshBasicMaterial({ color: '#F4F6F8' }));
    stall.rotation.x = -Math.PI / 2; stall.position.set(-30 + i * 6.4, 0.06, 28); finished.add(stall);
  }
  [[-28, 18], [28, 18], [-32, -22], [32, -20], [-24, 8], [26, 6]].forEach(([x, z]) => finished.add(palm(x, z, 0.9)));
  root.add(finished);

  const windowMats = [glassMat];
  let progress = 0;
  let night = 0;

  function stageWeight(p, a, b) {
    if (p <= a) return 0;
    if (p >= b) return 1;
    return (p - a) / (b - a);
  }

  function setProgress(p) {
    progress = THREE.MathUtils.clamp(p, 0, 1);
    const s2 = stageWeight(progress, 0.18, 0.32);
    const s3 = stageWeight(progress, 0.38, 0.52);
    const s4 = stageWeight(progress, 0.58, 0.74);
    const s5 = stageWeight(progress, 0.78, 0.94);
    vacant.visible = s2 < 0.98;
    vacant.traverse(o => { if (o.isMesh) { o.material.transparent = true; o.material.opacity = 1 - s2; } });
    clearing.visible = s2 > 0.02 && s3 < 0.98;
    civil.visible = s3 > 0.05;
    shell.visible = s4 > 0.04 && s5 < 0.98;
    const rise = Math.max(0.08, s4);
    walls.forEach(w => { w.scale.y = rise; w.position.y = 0.2 + 4.5 * rise; });
    cols.forEach(c => { c.scale.y = rise; c.position.y = 0.2 + 4.6 * rise; });
    deck.visible = s4 > 0.72;
    tower.visible = s4 > 0.2 && s5 < 0.85;
    finished.visible = s5 > 0.05;
    finished.traverse(o => {
      if (!o.isMesh || !o.material) return;
      if (o.material === glassMat) return;
      o.material.transparent = s5 < 0.999;
      o.material.opacity = s5;
    });
    glassMat.opacity = 0.88 * Math.max(s5, 0.001);
    lot.material.color.set(s2 > 0.4 ? '#A88858' : '#B7A06A');
  }

  function update(dt, t) {
    if (!root.visible) return;
    glowMat.opacity = 0.38 + 0.28 * (0.5 + 0.5 * Math.sin(t * 2.1));
    if (clearing.visible) {
      scan.position.z = THREE.MathUtils.lerp(-LOT / 2, LOT / 2, (Math.sin(t * 1.4) + 1) / 2);
    }
    windowMats.forEach(m => { m.emissiveIntensity = night * 1.15; });
  }

  function setNight(k) { night = k; }

  function stageIndex() {
    if (progress < 0.2) return 0;
    if (progress < 0.4) return 1;
    if (progress < 0.6) return 2;
    if (progress < 0.8) return 3;
    return 4;
  }

  setProgress(0);
  return {
    root,
    setProgress,
    update,
    setNight,
    get progress() { return progress; },
    get stage() { return stageIndex(); },
    callout: new THREE.Vector3(0, 8, 0),
    camera: { pos: new THREE.Vector3(118, 78, 132), target: new THREE.Vector3(0, 4, 0) },
  };
}
