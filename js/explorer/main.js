import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGroundUp, GROUND_STAGES } from './groundup.js';
import { charcoalMaps, cortenMaps, woodMaps, asphaltMaps, concreteMaps, clayMaps, roofMaps } from './textures.js';

/* =====================================================================
   1. DATA
   Public facts: LoopNet, Foundry Commercial, GrowthSpotter, Smith Dalia Architects.
   Context positions/heights: OpenStreetMap (building centroids, metres from 150 N Orange Ave).
   Suite / TI / permit rows are EXAMPLE DATA placeholders.
===================================================================== */
const BUILDING = { stories: 4, floorH: 4.6, W: 66, D: 40, height: 20 }; // footprint = visual approximation; OSM height 20 m
const FH = BUILDING.floorH, W = BUILDING.W, D = BUILDING.D, N = BUILDING.stories;

// Finishes observed in public photos of the 2020 renovation
const FINISHES = [
  { id: 1, name: 'Charcoal panel cladding', note: 'Large-format dark grey panels, visible joints', color: '#4A4E53' },
  { id: 2, name: 'White feature bay', note: 'Tall vertical window slots with dark frames + muntins', color: '#E9E7E1' },
  { id: 3, name: 'White canopy ledges', note: 'Horizontal white ledges at floor lines (old balcony lines)', color: '#F2F1ED' },
  { id: 4, name: 'Weathering-steel corner + blade sign', note: 'Rust-toned steel corner accent', color: '#8B4A2F' },
  { id: 5, name: 'Ground-floor storefront', note: 'Recessed entries, canopies, warm wood soffits', color: '#2B2F33' },
  { id: 6, name: 'Flat roof + parapet', note: 'Low parapet, light roof membrane', color: '#C9CDD2' },
];

// EXAMPLE DATA — replace with real suite / TI / permit records
const FLOORS = [
  { n: 1, use: 'Ground floor · lobby + street-level storefront', suites: ['1A', '1B', '1C'] },
  { n: 2, use: 'Office floor', suites: ['2A', '2B'] },
  { n: 3, use: 'Office floor', suites: ['3A', '3B', '3C'] },
  { n: 4, use: 'Office floor', suites: ['4A', '4B'] },
];
// EXAMPLE DATA — placeholder TI status only. Not a live project record.
const TI_STATUS = ['Core & Shell', 'In Permitting', 'Active TI', 'Complete'];
const TI_ROWS = [
  { floor: 1, suite: '1A', status: 'Core & Shell' },
  { floor: 1, suite: '1B', status: 'In Permitting' },
  { floor: 1, suite: '1C', status: 'Active TI' },
  { floor: 2, suite: '2A', status: 'Active TI' },
  { floor: 2, suite: '2B', status: 'In Permitting' },
  { floor: 3, suite: '3A', status: 'Complete' },
  { floor: 3, suite: '3B', status: 'Core & Shell' },
  { floor: 3, suite: '3C', status: 'In Permitting' },
  { floor: 4, suite: '4A', status: 'Complete' },
  { floor: 4, suite: '4B', status: 'Core & Shell' },
];
const TI_PILL = { 'Core & Shell': 'b-shell', 'In Permitting': 'b-permit', 'Active TI': 'b-active', 'Complete': 'b-done' };
let tiFilter = 'all';
const PUBLIC_FLOOR = [
  'Public listing: ≈127,000 SF office + ≈14,000 SF retail · 12 ft unfinished ceiling height',
  'Public listing: typical floor ≈ 39,933 SF',
  'Public listing: typical floor ≈ 39,933 SF',
  'Public listing: typical floor ≈ 39,933 SF',
];

// Surrounding physical structures (OSM). E/N metres from building centroid. h = OSM height (m) or estimate.
const CONTEXT = [
  { name: '131 N Orange Ave (garage)', e: 71, n: 2, h: 12, w: 40, d: 60, est: true },
  { name: 'Dolive Building · 104 N Orange', e: 21, n: -59, h: 10, w: 22, d: 24 },
  { name: '120 N Orange Ave', e: 13, n: -34, h: 10, w: 20, d: 18 },
  { name: 'Jefferson Street Garage', e: -89, n: -23, h: 25, w: 55, d: 60 },
  { name: 'Washington Street Garage', e: -88, n: -128, h: 18, w: 55, d: 40 },
  { name: 'The Beacham · 46 N Orange', e: 16, n: -145, h: 11, w: 20, d: 26 },
  { name: 'Angebilt Building · 37 N Orange', e: 72, n: -161, h: 42, w: 22, d: 26, est: true },
  { name: '20 N Orange Ave', e: 5, n: -192, h: 69, w: 40, d: 36, est: true },
  { name: 'One North Orange', e: 73, n: -222, h: 30, w: 30, d: 30, est: true },
  { name: '250 N Orange Ave', e: 11, n: 101, h: 14, w: 30, d: 26, est: true },
  { name: 'Orange County Regional History Center', e: 166, n: -133, h: 21, w: 40, d: 36 },
  { name: 'Aspire · 111 N Magnolia (under construction)', e: 238, n: -47, h: 109, w: 50, d: 50 },
  { name: 'CoAdvantage', e: -167, n: 71, h: 12, w: 36, d: 30 },
  { name: 'Cathedral Church of St. Luke', e: 162, n: 13, h: 10, w: 26, d: 30 },
];
// Streets (OSM centreline offsets, metres). axis 'z' = runs north–south, 'x' = runs east–west
const STREETS = [
  { name: 'N Orange Ave', axis: 'z', at: 44, width: 20 },
  { name: 'N Garland Ave', axis: 'z', at: -222, width: 18 },
  { name: 'N Magnolia Ave', axis: 'z', at: 200, width: 16 },
  { name: 'W Jefferson St', axis: 'x', at: -44, width: 14, xMax: 44 },
  { name: 'E Jefferson St', axis: 'x', at: -36, width: 14, xMin: 44 },
  { name: 'Washington St', axis: 'x', at: 78, width: 16 },
  { name: 'Robinson St', axis: 'x', at: -153, width: 18 },
];

/* =====================================================================
   2. RENDERER / SCENE
===================================================================== */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.HemisphereLight('#dce9f7', '#8b939c', 1.1));
const envSun = new THREE.DirectionalLight('#fff4e0', 2.2); envSun.position.set(40, 60, 20); envScene.add(envSun);
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.MeshBasicMaterial({ color: '#9ec4ea', side: THREE.BackSide })));
scene.environment = pmrem.fromScene(envScene, 0.02).texture;
pmrem.fromScene(new RoomEnvironment(), 0.04);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 2000);
const CAM_OVERVIEW = { pos: new THREE.Vector3(105, 62, 118), target: new THREE.Vector3(0, 8, 0) };
camera.position.copy(CAM_OVERVIEW.pos);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.07;
controls.target.copy(CAM_OVERVIEW.target);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 14; controls.maxDistance = 420;
controls.autoRotate = true; controls.autoRotateSpeed = 0.5;

const hemi = new THREE.HemisphereLight('#eef4fb', '#8d969f', 0.72); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3dc', 2.65);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -180, right: 180, top: 180, bottom: -180, near: 1, far: 640 });
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.03;
scene.add(sun);
const fill = new THREE.DirectionalLight('#c9d8ea', 0.45); fill.position.set(-80, 40, -50); scene.add(fill);

// sky dome with simple gradient driven by time of day
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: new THREE.Color('#8FBCE6') }, bottom: { value: new THREE.Color('#E9EDF2') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.6)), 1.0); }',
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
scene.fog = new THREE.Fog('#C9D3DE', 340, 820);

/* =====================================================================
   3. SITE: ground, street grid, surrounding blocks
===================================================================== */
const asphalt = asphaltMaps();
const concrete = concreteMaps();
const clay = clayMaps();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: '#3A4048', map: asphalt.map, roughness: 0.92, metalness: 0.04 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const cityGrid = new THREE.GridHelper(900, 90, '#4A5560', '#3A424C');
cityGrid.position.y = 0.015; cityGrid.material.transparent = true; cityGrid.material.opacity = 0.18; scene.add(cityGrid);
const contextRoot = new THREE.Group(); scene.add(contextRoot);
const labelLayer = document.getElementById('labels');
const worldLabels = [];
function addWorldLabel(text, pos, cls = '', parent = contextRoot) {
  const el = document.createElement('div'); el.className = 'lbl ' + cls; el.innerHTML = text; labelLayer.appendChild(el);
  worldLabels.push({ el, pos: pos.clone(), parent });
}
const streetMat = new THREE.MeshStandardMaterial({ color: '#2A3038', map: asphalt.map, roughness: 0.88, metalness: 0.06 });
const walkMat = new THREE.MeshStandardMaterial({ color: '#E4E8ED', map: concrete.map, roughness: 0.78 });
const curbMat = new THREE.MeshStandardMaterial({ color: '#C5CCD4', roughness: 0.7 });
STREETS.forEach(s => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), streetMat);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.025;
  if (s.axis === 'z') {
    m.scale.set(s.width, 900, 1); m.position.x = s.at; addWorldLabel(s.name, new THREE.Vector3(s.at, 0.5, 120), 'street');
    for (let z = -420; z < 420; z += 14) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 6), new THREE.MeshBasicMaterial({ color: '#E8C547' }));
      dash.rotation.x = -Math.PI / 2; dash.position.set(s.at, 0.03, z); contextRoot.add(dash);
    }
  } else {
    const x0 = s.xMin ?? -450, x1 = s.xMax ?? 450;
    m.scale.set(x1 - x0, s.width, 1); m.position.x = (x0 + x1) / 2; m.position.z = s.at;
    addWorldLabel(s.name, new THREE.Vector3(s.xMin ? 120 : -120, 0.5, s.at), 'street');
    for (let x = x0 + 8; x < x1 - 8; x += 14) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.28), new THREE.MeshBasicMaterial({ color: '#E8C547' }));
      dash.rotation.x = -Math.PI / 2; dash.position.set(x, 0.03, s.at); contextRoot.add(dash);
    }
  }
  m.receiveShadow = true; contextRoot.add(m);
});
// crosswalks at N Orange / Jefferson
for (let i = 0; i < 8; i++) {
  const cw = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 8), new THREE.MeshBasicMaterial({ color: '#F2F4F6' }));
  cw.rotation.x = -Math.PI / 2; cw.position.set(38 + i * 1.6, 0.032, -40); contextRoot.add(cw);
}
const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(W + 14, 0.22, D + 14), walkMat); sidewalk.position.y = 0.11; sidewalk.receiveShadow = true; scene.add(sidewalk);
const curb = new THREE.Mesh(new THREE.BoxGeometry(W + 15.2, 0.28, D + 15.2), curbMat); curb.position.y = 0.08; scene.add(curb);
const lot = new THREE.Mesh(new THREE.PlaneGeometry(36, D + 6), new THREE.MeshStandardMaterial({ color: '#2E343C', map: asphalt.map, roughness: 0.9 }));
lot.rotation.x = -Math.PI / 2; lot.position.set(-W / 2 - 25, 0.03, 0); lot.receiveShadow = true; scene.add(lot);
const orangeSite = new THREE.Group(); scene.add(orangeSite);
orangeSite.add(sidewalk); orangeSite.add(curb); orangeSite.add(lot);
for (let i = 0; i < 10; i++) {
  const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.4), new THREE.MeshBasicMaterial({ color: '#F4F6F8' }));
  l.rotation.x = -Math.PI / 2; l.position.set(-W / 2 - 13, 0.04, -D / 2 + 3 + i * 4.1); orangeSite.add(l);
  const l2 = l.clone(); l2.position.x = -W / 2 - 37; orangeSite.add(l2);
}
const ctxClay = new THREE.MeshStandardMaterial({ color: '#E8EAED', map: clay.map, roughness: 0.78, metalness: 0.02 });
const ctxSlate = new THREE.MeshStandardMaterial({ color: '#C5CDD6', map: clay.map, roughness: 0.7, metalness: 0.04 });
const aoMat = new THREE.MeshBasicMaterial({ color: '#1A1F26', transparent: true, opacity: 0.22, depthWrite: false });
CONTEXT.forEach(c => {
  const g = new THREE.Group();
  const mat = c.h > 40 ? ctxSlate : ctxClay;
  const m = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), mat);
  m.position.y = c.h / 2; m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  const floors = Math.max(2, Math.round(c.h / 3.6));
  for (let f = 1; f < floors; f++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.08, 0.08, c.d + 0.08), new THREE.MeshStandardMaterial({ color: '#B7C0C9', roughness: 0.8 }));
    line.position.y = (c.h / floors) * f; g.add(line);
  }
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.5, 0.45, c.d + 0.5), new THREE.MeshStandardMaterial({ color: '#D5DBE1', roughness: 0.72 }));
  parapet.position.y = c.h + 0.1; g.add(parapet);
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(c.w + 4, c.d + 4), aoMat);
  skirt.rotation.x = -Math.PI / 2; skirt.position.y = 0.03; g.add(skirt);
  g.position.set(c.e, 0, -c.n);
  contextRoot.add(g);
  addWorldLabel(c.name + '<small>' + c.h + ' m' + (c.est ? ' (approx.)' : '') + '</small>', new THREE.Vector3(c.e, c.h + 3, -c.n));
});
function architecturalTree(x, z) {
  const g = new THREE.Group();
  const planter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 1.6), new THREE.MeshStandardMaterial({ color: '#C9D0D6', roughness: 0.7 }));
  planter.position.y = 0.28; g.add(planter);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.4, 8), new THREE.MeshStandardMaterial({ color: '#3A332C', roughness: 0.85 }));
  trunk.position.y = 2.0; g.add(trunk);
  const olive = new THREE.MeshStandardMaterial({ color: '#4A5644', roughness: 0.9, transparent: true, opacity: 0.88 });
  [[0, 3.7, 0, 1.15], [0.45, 4.15, 0.2, 0.8], [-0.4, 4.05, -0.15, 0.75], [0.1, 4.55, -0.25, 0.62]].forEach(([cx, cy, cz, r]) => {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), olive);
    crown.position.set(cx, cy, cz); crown.scale.y = 0.72; crown.castShadow = true; g.add(crown);
  });
  g.position.set(x, 0, z); orangeSite.add(g);
}
for (let z = -D / 2; z <= D / 2; z += 11) architecturalTree(W / 2 + 8.4, z);
for (let x = -W / 2 + 6; x <= W / 2; x += 14) architecturalTree(x, -D / 2 - 8.4);

// Concentric cyan site-radius rings on the city ground plane (toggle with Surrounding Blocks)
const ringsRoot = new THREE.Group(); scene.add(ringsRoot);
const ringMeshes = [];
[22, 38, 56, 78].forEach((r, idx) => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r, r + 0.85, 96),
    new THREE.MeshBasicMaterial({ color: '#00B8E6', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07 + idx * 0.01;
  ring.userData.phase = idx * 0.7;
  ringsRoot.add(ring); ringMeshes.push(ring);
});

const groundUp = createGroundUp();
scene.add(groundUp.root);
let sampleId = 'orange';
let groundAuto = false;
const CAM_GROUND = groundUp.camera;

/* =====================================================================
   4. HERO BUILDING — placeholder massing with observed finishes
   Each floor is its own group so it can be scanned, hovered, exploded.
===================================================================== */
const buildingRoot = new THREE.Group(); scene.add(buildingRoot);
const procedural = new THREE.Group(); buildingRoot.add(procedural);

const charcoal = charcoalMaps();
const corten = cortenMaps();
const wood = woodMaps();
const roofTex = roofMaps();
const MAT = {
  charcoal: () => new THREE.MeshStandardMaterial({ color: '#4A4F55', map: charcoal.map, roughnessMap: charcoal.roughnessMap, bumpMap: charcoal.bumpMap, bumpScale: 0.045, roughness: 0.62, metalness: 0.12 }),
  white: () => new THREE.MeshStandardMaterial({ color: '#F1EFEA', roughness: 0.58, metalness: 0.04 }),
  ledge: () => new THREE.MeshStandardMaterial({ color: '#F6F4EF', roughness: 0.48 }),
  frame: () => new THREE.MeshStandardMaterial({ color: '#1A1E22', roughness: 0.32, metalness: 0.72 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: '#7E93A3', roughness: 0.04, metalness: 0.08, transmission: 0.42, transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.06, reflectivity: 0.9, envMapIntensity: 1.85, thickness: 0.4 }),
  storefront: () => new THREE.MeshPhysicalMaterial({ color: '#2C3842', roughness: 0.03, metalness: 0.18, transmission: 0.48, transparent: true, opacity: 0.8, clearcoat: 1, envMapIntensity: 2.0 }),
  steel: () => new THREE.MeshStandardMaterial({ color: '#8B4A2F', map: corten.map, roughness: 0.78, metalness: 0.38 }),
  wood: () => new THREE.MeshStandardMaterial({ color: '#A8703F', map: wood.map, roughness: 0.5 }),
  slab: () => new THREE.MeshStandardMaterial({ color: '#D6D9DD', roughness: 0.82 }),
};
const floorGroups = [], floorMeshes = [], suiteMeshes = [];

// window helper: dark frame + glass, facing ±x or ±z
const glassPanes = [];
function windowUnit(w, h, axis, sign, mullCols = 2, mullRows = 3) {
  const g = new THREE.Group();
  const fr = new THREE.Mesh(new THREE.BoxGeometry(axis === 'z' ? w : 0.22, h, axis === 'z' ? 0.22 : w), MAT.frame());
  const backing = new THREE.Mesh(new THREE.BoxGeometry(axis === 'z' ? w - 0.22 : 0.04, h - 0.22, axis === 'z' ? 0.04 : w - 0.22), new THREE.MeshStandardMaterial({ color: '#1B242C', roughness: 0.9 }));
  backing.position[axis] = -sign * 0.08;
  const gl = new THREE.Mesh(new THREE.BoxGeometry(axis === 'z' ? w - 0.18 : 0.08, h - 0.18, axis === 'z' ? 0.08 : w - 0.18), MAT.glass());
  gl.position[axis] = sign * 0.08;
  g.add(fr, backing, gl); glassPanes.push(gl);
  for (let c = 1; c < mullCols; c++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(axis === 'z' ? 0.06 : 0.14, h - 0.18, axis === 'z' ? 0.14 : 0.06), MAT.frame());
    const off = -w / 2 + (w / mullCols) * c;
    if (axis === 'z') m.position.x = off; else m.position.z = off;
    m.position[axis] = sign * 0.15; g.add(m);
  }
  for (let r = 1; r < mullRows; r++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(axis === 'z' ? w - 0.18 : 0.14, 0.06, axis === 'z' ? 0.14 : w - 0.18), MAT.frame());
    m.position.y = -h / 2 + (h / mullRows) * r; m.position[axis] = sign * 0.15; g.add(m);
  }
  return g;
}

// Layout (from public photos): long elevation faces the west parking lot with a white bay;
// the N Orange corner has the white bay + weathering-steel accent. Simplified to two detailed elevations.
const BAY_W = 15;                      // white feature bay width
const BAY_X_WEST = 4;                  // west elevation bay centre (x)
const BAY_Z_EAST = 6;                  // east elevation bay centre (z)

for (let i = 0; i < N; i++) {
  const g = new THREE.Group(); g.position.y = i * FH;
  const ground0 = i === 0;
  const wallH = FH;

  // main charcoal mass
  const mass = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, D), MAT.charcoal());
  mass.position.y = wallH / 2; mass.castShadow = true; mass.receiveShadow = true;
  mass.userData = { type: 'floor', index: i };
  g.add(mass); floorMeshes.push(mass);
  // panel joints
  const joints = new THREE.Group();
  const jm = new THREE.LineBasicMaterial({ color: '#3A3E42', transparent: true, opacity: 0.6 });
  for (let y = 1.5; y < wallH; y += 1.5) {
    const pts = [new THREE.Vector3(-W / 2, y, D / 2 + 0.01), new THREE.Vector3(W / 2, y, D / 2 + 0.01), new THREE.Vector3(W / 2, y, -D / 2 - 0.01), new THREE.Vector3(-W / 2, y, -D / 2 - 0.01), new THREE.Vector3(-W / 2, y, D / 2 + 0.01)];
    joints.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), jm));
  }
  g.add(joints);

  // floor slab edge (visible between floors in exploded stack)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.3, D + 0.3), MAT.slab()); slab.position.y = 0.15; g.add(slab);

  // white feature bays: west face (-X) and east face (+X)
  for (const [axisSign, along] of [[-1, BAY_X_WEST], [1, BAY_Z_EAST]]) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, BAY_W), MAT.white());
    bay.position.set(axisSign * (W / 2 + 0.15), wallH / 2, along); bay.castShadow = true; g.add(bay);
  }
  // north face white bay (Jefferson side corner), smaller
  const bayN = new THREE.Mesh(new THREE.BoxGeometry(BAY_W * 0.8, wallH, 0.35), MAT.white());
  bayN.position.set(W / 2 - BAY_W * 0.55, wallH / 2, -D / 2 - 0.15); g.add(bayN);

  if (!ground0) {
    // punched windows on charcoal field, both long elevations
    for (const sign of [-1, 1]) {
      const alongC = sign < 0 ? BAY_X_WEST : BAY_Z_EAST;
      for (let z = -D / 2 + 4; z < D / 2 - 2; z += 5.2) {
        if (Math.abs(z - alongC) < BAY_W / 2 + 1.6) continue;
        const tall = (Math.round((z + 40) / 5.2) % 3 === 0);
        const wu = windowUnit(tall ? 2.4 : 3.0, tall ? 3.3 : 2.6, 'x', sign, 2, tall ? 3 : 2);
        wu.position.set(sign * (W / 2 + 0.02), tall ? 2.35 : 2.45, z);
        g.add(wu);
        // white canopy ledge under window
        if (i >= 1) {
          const lg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, (tall ? 2.4 : 3.0) + 1.2), MAT.ledge());
          lg.position.set(sign * (W / 2 + 0.45), 0.95, z); lg.castShadow = true; g.add(lg);
          const under = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, (tall ? 2.4 : 3.0) + 1.05), new THREE.MeshStandardMaterial({ color: '#8E959C', roughness: 0.9 }));
          under.position.set(sign * (W / 2 + 0.42), 0.85, z); g.add(under);
        }
      }
      // tall slot windows in white bay
      for (const off of [-BAY_W / 3, 0, BAY_W / 3]) {
        const wu = windowUnit(2.1, 3.6, 'x', sign, 2, 3);
        wu.position.set(sign * (W / 2 + 0.34), 2.3, alongC + off); g.add(wu);
      }
    }
    // north + south short elevations: punched windows
    for (const sign of [-1, 1]) {
      for (let x = -W / 2 + 5; x < W / 2 - 3; x += 6) {
        if (sign < 0 && Math.abs(x - (W / 2 - BAY_W * 0.55)) < BAY_W * 0.4 + 1.5) continue;
        const wu = windowUnit(2.8, 2.6, 'z', sign, 2, 2);
        wu.position.set(x, 2.45, sign * (D / 2 + 0.02)); g.add(wu);
      }
    }
  } else {
    // ground floor: recessed storefront glazing + canopies with warm wood soffits
    for (const sign of [-1, 1]) {
      for (let z = -D / 2 + 4; z < D / 2 - 2; z += 6.5) {
        const sf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.2, 4.6), MAT.storefront());
        sf.position.set(sign * (W / 2 - 0.35), 1.75, z); g.add(sf); glassPanes.push(sf);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.3, 0.1), MAT.frame()); fr.position.set(sign * (W / 2 - 0.25), 1.75, z); g.add(fr);
      }
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, D - 6), MAT.ledge());
      canopy.position.set(sign * (W / 2 + 1.0), 3.55, 0); canopy.castShadow = true; g.add(canopy);
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, D - 6.2), MAT.wood());
      soffit.position.set(sign * (W / 2 + 1.0), 3.41, 0); g.add(soffit);
    }
    // north face storefront (Jefferson corner retail)
    const sfN = new THREE.Mesh(new THREE.BoxGeometry(BAY_W, 3.2, 0.2), MAT.storefront());
    sfN.position.set(W / 2 - BAY_W * 0.55, 1.75, -D / 2 - 0.02); g.add(sfN); glassPanes.push(sfN);
  }

  // weathering-steel corner accent at NE corner (N Orange / Jefferson)
  const steel = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, 2.2), MAT.steel());
  steel.position.set(W / 2 + 0.1, wallH / 2, -D / 2 + 1.1); g.add(steel);
  const steelN = new THREE.Mesh(new THREE.BoxGeometry(2.2, wallH, 0.4), MAT.steel());
  steelN.position.set(W / 2 - 1.1, wallH / 2, -D / 2 - 0.1); g.add(steelN);

  // glow / hologram shell for this floor
  const glow = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, FH + 0.2, D + 1.4), new THREE.MeshBasicMaterial({ color: '#00B8E6', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.y = FH / 2; g.add(glow);
  const glowEdges = new THREE.LineSegments(new THREE.EdgesGeometry(glow.geometry), new THREE.LineBasicMaterial({ color: '#7FE6FF', transparent: true, opacity: 0 }));
  glow.add(glowEdges);
  // hologram scan lines
  const holoLines = new THREE.Group();
  for (let y = 0.4; y < FH; y += 0.45) {
    const pts = [new THREE.Vector3(-W / 2 - 0.72, y, D / 2 + 0.72), new THREE.Vector3(W / 2 + 0.72, y, D / 2 + 0.72), new THREE.Vector3(W / 2 + 0.72, y, -D / 2 - 0.72), new THREE.Vector3(-W / 2 - 0.72, y, -D / 2 - 0.72), new THREE.Vector3(-W / 2 - 0.72, y, D / 2 + 0.72)];
    holoLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#7FE6FF', transparent: true, opacity: 0 })));
  }
  glow.add(holoLines);

  // structural floor-plate cutaway for the Floor Pull view (physical structure only)
  const interior = new THREE.Group(); interior.visible = false;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.35, D - 0.4), new THREE.MeshStandardMaterial({ color: '#E4E7EB', roughness: 0.9 }));
  plate.position.y = 0.2; plate.receiveShadow = true; interior.add(plate);
  plate.add(new THREE.LineSegments(new THREE.EdgesGeometry(plate.geometry), new THREE.LineBasicMaterial({ color: '#8C98A6' })));
  // structural core (EXAMPLE placement/size - confirm from structural drawings)
  const core = new THREE.Mesh(new THREE.BoxGeometry(9, FH - 0.6, 7), new THREE.MeshStandardMaterial({ color: '#B9C2CC', roughness: 0.7 }));
  core.position.set(-6, 0.38 + (FH - 0.6) / 2, 0); interior.add(core);
  core.add(new THREE.LineSegments(new THREE.EdgesGeometry(core.geometry), new THREE.LineBasicMaterial({ color: '#5E6B7C' })));
  for (const rx of [-8.2, -6, -3.8]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 2.2), new THREE.MeshStandardMaterial({ color: '#7E8B99' }));
    sh.position.set(rx, 0.38 + FH - 0.6 + 0.03, 0); interior.add(sh);
  }
  // column grid (EXAMPLE spacing - confirm from structural drawings)
  const colMat = new THREE.MeshStandardMaterial({ color: '#8E9AA8', roughness: 0.6, metalness: 0.2 });
  const xs = [], zs = [];
  for (let x = -W / 2 + 5; x <= W / 2 - 5 + 0.01; x += (W - 10) / 5) xs.push(x);
  for (let z = -D / 2 + 5; z <= D / 2 - 5 + 0.01; z += (D - 10) / 3) zs.push(z);
  xs.forEach(x => zs.forEach(z => {
    if (x > -11.5 && x < -0.5 && Math.abs(z) < 4.5) return;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, FH - 0.4, 0.7), colMat);
    c.position.set(x, 0.38 + (FH - 0.4) / 2, z); c.castShadow = true; interior.add(c);
  }));
  // perimeter envelope band (low so the structure reads)
  const envMat = new THREE.MeshPhysicalMaterial({ color: '#6E8EA0', roughness: 0.05, transmission: 0.4, transparent: true, opacity: 0.45, depthWrite: false });
  const envH = 1.3;
  [[D / 2 - 0.3], [-D / 2 + 0.3]].forEach(([z]) => { const e = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, envH, 0.12), envMat); e.position.set(0, 0.38 + envH / 2, z); interior.add(e); });
  [[W / 2 - 0.3], [-W / 2 + 0.3]].forEach(([x]) => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.12, envH, D - 0.4), envMat); e.position.set(x, 0.38 + envH / 2, 0); interior.add(e); });
  // dimension lines (model scale; footprint is an approximation)
  const dimMat = new THREE.LineBasicMaterial({ color: '#00B8E6' });
  const dz = D / 2 + 2.2, dx = W / 2 + 2.2;
  interior.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-W / 2, 0.45, dz), new THREE.Vector3(W / 2, 0.45, dz)]), dimMat));
  interior.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(dx, 0.45, -D / 2), new THREE.Vector3(dx, 0.45, D / 2)]), dimMat));
  [-W / 2, W / 2].forEach(x => interior.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0.45, dz - 0.8), new THREE.Vector3(x, 0.45, dz + 0.8)]), dimMat)));
  [-D / 2, D / 2].forEach(z => interior.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(dx - 0.8, 0.45, z), new THREE.Vector3(dx + 0.8, 0.45, z)]), dimMat)));
  interior.userData = { grid: { xs, zs } };
  g.add(interior);

  // MEP discipline overlay (EXAMPLE routing) — shown on the pulled floor plate
  const mep = new THREE.Group(); mep.visible = false;
  const mepLayers = { hvac: new THREE.Group(), plumb: new THREE.Group(), elec: new THREE.Group() };
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#00B8E6', roughness: 0.4, metalness: 0.3, emissive: '#00B8E6', emissiveIntensity: 0.25 });
  const plumbMat = new THREE.MeshStandardMaterial({ color: '#FF8A3D', roughness: 0.4, metalness: 0.3, emissive: '#FF8A3D', emissiveIntensity: 0.2 });
  const elecMat = new THREE.MeshStandardMaterial({ color: '#F45B9E', roughness: 0.4, metalness: 0.2, emissive: '#F45B9E', emissiveIntensity: 0.2 });
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(W - 12, 0.7, 1.2), hvacMat); trunk.position.set(3, FH - 0.9, -D / 2 + 6); mepLayers.hvac.add(trunk);
  for (let x = -W / 2 + 8; x < W / 2 - 4; x += 7) {
    for (const dir of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, D / 2 - 7), hvacMat);
      br.position.set(x, FH - 1.0, -D / 2 + 6 + dir * (D / 4 - 2.5)); mepLayers.hvac.add(br);
    }
  }
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, FH - 0.4, 12), plumbMat); riser.position.set(-6, FH / 2, 0); mepLayers.plumb.add(riser);
  const riser2 = riser.clone(); riser2.position.x = -8.2; mepLayers.plumb.add(riser2);
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, D - 8, 10), plumbMat); main.rotation.x = Math.PI / 2; main.position.set(-6, 0.7, 0); mepLayers.plumb.add(main);
  for (const z of [-D / 2 + 5, D / 2 - 5]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, W - 14, 10), plumbMat); pp.rotation.z = Math.PI / 2; pp.position.set(4, 0.7, z); mepLayers.plumb.add(pp); }
  for (const z of [-D / 2 + 3.5, 0, D / 2 - 3.5]) { const tray = new THREE.Mesh(new THREE.BoxGeometry(W - 8, 0.15, 0.6), elecMat); tray.position.set(1, FH - 0.55, z); mepLayers.elec.add(tray); }
  const feed = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, D - 6), elecMat); feed.position.set(-1.2, FH - 0.55, 0); mepLayers.elec.add(feed);
  Object.values(mepLayers).forEach(l => mep.add(l));
  interior.add(mep);

  const exterior = g.children.filter(o => o !== interior && o !== glow);
  g.userData = { index: i, mass, glow, glowEdges, holoLines, interior, exterior, mep, mepLayers, baseY: i * FH, glowAmount: 0, scanGlow: 0 };
  procedural.add(g); floorGroups.push(g);
}

// roof + parapet + rooftop mechanicals
const roof = new THREE.Group(); roof.position.y = N * FH;
const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, D), new THREE.MeshStandardMaterial({ color: '#C9CDD2', map: roofTex.map, roughness: 0.86 }));
roofSlab.position.y = 0.2; roofSlab.castShadow = true; roofSlab.receiveShadow = true; roof.add(roofSlab);
for (const [px, pz, pw, pd] of [[0, D / 2 - 0.2, W, 0.4], [0, -D / 2 + 0.2, W, 0.4], [W / 2 - 0.2, 0, 0.4, D], [-W / 2 + 0.2, 0, 0.4, D]]) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.0, pd), MAT.charcoal()); p.position.set(px, 0.9, pz); p.castShadow = true; roof.add(p);
  const coping = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.12, 0.12, pd + 0.12), MAT.ledge());
  coping.position.set(px, 1.46, pz); roof.add(coping);
}
for (const [rx, rz, rw, rd] of [[-18, -8, 5, 3], [-8, 6, 4, 2.6], [6, -4, 5.5, 3], [18, 8, 3.5, 2.4]]) {
  const u = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.8, rd), new THREE.MeshStandardMaterial({ color: '#B8C1CB', metalness: 0.55, roughness: 0.38 }));
  u.position.set(rx, 1.3, rz); u.castShadow = true; roof.add(u);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), new THREE.MeshStandardMaterial({ color: '#6E7882', metalness: 0.6, roughness: 0.3 }));
  fan.position.set(rx, 2.28, rz); roof.add(fan);
}
const penthouse = new THREE.Mesh(new THREE.BoxGeometry(7, 3, 6), MAT.charcoal()); penthouse.position.set(24, 1.9, -12); penthouse.castShadow = true; roof.add(penthouse);
roof.userData = { baseY: N * FH };
procedural.add(roof);

/* ---- Real drone photo / 3D scan hook ---- */
let realScan = null;
const gltfLoader = new GLTFLoader();
const hitProxies = new THREE.Group(); hitProxies.visible = false; buildingRoot.add(hitProxies);
const proxyMeshes = [];
for (let i = 0; i < N; i++) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(W + 2, FH, D + 2), new THREE.MeshBasicMaterial({ visible: false }));
  p.position.y = i * FH + FH / 2; p.userData = { type: 'floor', index: i }; hitProxies.add(p); proxyMeshes.push(p);
}
function clearRealScan() { if (realScan) { buildingRoot.remove(realScan); realScan = null; } procedural.visible = true; hitProxies.visible = false; }
function fitToBuilding(obj) {
  const b1 = new THREE.Box3().setFromObject(obj); const size = b1.getSize(new THREE.Vector3());
  obj.scale.setScalar(BUILDING.height / Math.max(size.y, 0.001));
  const b2 = new THREE.Box3().setFromObject(obj); const c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
}
function loadRealScan(file) {
  const url = URL.createObjectURL(file);
  if (/\.(glb|gltf)$/i.test(file.name)) {
    gltfLoader.load(url, (gltf) => {
      clearRealScan(); realScan = gltf.scene; fitToBuilding(realScan);
      realScan.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      buildingRoot.add(realScan); procedural.visible = false; hitProxies.visible = true;
      toast('3D scan loaded. Floor hover/click uses floor zones mapped to the scan height.');
    }, undefined, () => toast('Could not read that .glb/.gltf file.'));
  } else if (file.type.startsWith('image/')) {
    new THREE.TextureLoader().load(url, (tex) => {
      clearRealScan(); tex.colorSpace = THREE.SRGBColorSpace;
      const h = BUILDING.height + 1, w = h * tex.image.width / tex.image.height;
      realScan = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
      realScan.position.set(-W / 2 - 0.6, h / 2, 0); realScan.rotation.y = -Math.PI / 2;
      buildingRoot.add(realScan); procedural.visible = false; hitProxies.visible = true;
      toast('Drone photo loaded as a facade reference. Upload a .glb for full 3D.');
    });
  } else toast('Please drop a .glb, .gltf or image file.');
}
/* ---- Surrounding-context hook: Google Photorealistic 3D Tiles (needs API key; see Claude prompt) ---- */
async function loadPhotorealisticContext(apiKey) { /* plug in 3d-tiles-renderer here */ return false; }

const dropZone = document.getElementById('dropZone');
document.getElementById('fileInput').addEventListener('change', (e) => { if (e.target.files[0]) loadRealScan(e.target.files[0]); });
['dragenter', 'dragover'].forEach(ev => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove('over'); }));
dropZone.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) loadRealScan(f); });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());

/* =====================================================================
   5. DRONE + SCAN PLANE
===================================================================== */
const scanGroup = new THREE.Group(); scene.add(scanGroup);
const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, D + 12), new THREE.MeshBasicMaterial({ color: '#00B8E6', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
scanPlane.rotation.x = -Math.PI / 2; scanGroup.add(scanPlane);
const scanEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(W + 12, D + 12)), new THREE.LineBasicMaterial({ color: '#7FE6FF', linewidth: 2 }));
scanEdge.rotation.x = -Math.PI / 2; scanGroup.add(scanEdge);
scanGroup.add(new THREE.PointLight('#00B8E6', 80, 45));
const drone = new THREE.Group();
drone.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), new THREE.MeshStandardMaterial({ color: '#0B192C', metalness: 0.5, roughness: 0.3 })));
for (const [ax, az] of [[1.3, 1.3], [-1.3, 1.3], [1.3, -1.3], [-1.3, -1.3]]) {
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 20), new THREE.MeshBasicMaterial({ color: '#00B8E6', transparent: true, opacity: 0.35 }));
  rotor.position.set(ax, 0.25, az); rotor.userData.rotor = true; drone.add(rotor);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 2.4), new THREE.MeshStandardMaterial({ color: '#0B192C' }));
  arm.position.set(ax / 2, 0.1, az / 2); arm.lookAt(ax, 0.1, az); drone.add(arm);
}
scene.add(drone);
let scanOn = true, orbitOn = true;
const scanLabel = document.getElementById('scanLabel');

/* =====================================================================
   6. STATE MACHINE
===================================================================== */
const S = { OVERVIEW: 'OVERVIEW', SCANNING: 'SCANNING', TO_STACK: 'TO_STACK', STACK: 'FLOOR_STACK', TO_OVERVIEW: 'TO_OVERVIEW', FACADE: 'FACADE' };
let mode = S.OVERVIEW, selectedFloor = -1, selectedSuite = -1, activeTab = 'suites';
let trans = null, layoutK = 0, holoTimer = 0;
let scanPass = null;
const SCAN_PASS_DUR = 1.6;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const statusEl = document.getElementById('status'), statusText = document.getElementById('statusText');
function setStatus(text, busy) { statusText.textContent = text; statusEl.classList.toggle('busy', !!busy); }

function stackCameraFor(i) { const y = i * FH; return { pos: new THREE.Vector3(58, y + 46, 92), target: new THREE.Vector3(6, y + 1, 22) }; }

function setFloorFade(g, a) {
  g.traverse(o => {
    if (!o.isMesh && !o.isLine) return;
    if (o === g.userData.glow || o.parent === g.userData.glow || isDescendant(o, g.userData.interior) || o === g.userData.glowEdges) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => { if (m.userData.baseOpacity === undefined) { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; } m.transparent = a < 0.999 || m.userData.baseTransparent; m.opacity = m.userData.baseOpacity * a; m.depthWrite = a > 0.95 && !m.userData.baseTransparent; });
  });
}
function isDescendant(o, root) { let p = o; while (p) { if (p === root) return true; p = p.parent; } return false; }

function applyStackLayout(i, k) {
  floorGroups.forEach((g, j) => {
    const u = g.userData; let y = u.baseY, z = 0, x = 0, fade = 1;
    if (j > i) { y = u.baseY + ((j - i) * 6 + 5) * k; fade = 1 - 0.8 * k; }
    if (j === i) { z = 24 * k; x = 6 * k; }
    if (j < i) { fade = 1 - 0.3 * k; }
    g.position.y = y; g.position.z = z; g.position.x = (j === i ? x : 0);
    setFloorFade(g, fade);
    const sel = j === i && k > 0.55 && !realScan;
    u.interior.visible = sel;
    // cutaway: hide this floor's exterior shell (mass, cladding details, windows) and show the interior plate
    u.exterior.forEach(o => { o.visible = !sel; });
  });
  const top = N - 1;
  roof.position.y = roof.userData.baseY + (top > i ? ((top - i) * 6 + 5) * k : 0);
  roof.traverse(o => { if (o.isMesh) { o.material.transparent = true; o.material.opacity = 1 - 0.82 * k; } });
}

function scanCameraFor(i) {
  const y = i * FH + FH / 2;
  return { pos: new THREE.Vector3(52, y + 16, 64), target: new THREE.Vector3(4, y, 6) };
}
function droneScanPose(i, k) {
  const y = i * FH + FH / 2;
  // Keep the drone on the camera side of the scanned band so the fly-in reads clearly.
  const x = 34 - k * 10;
  const z = 30 - k * 8;
  return new THREE.Vector3(x, y + 2.4 + Math.sin(k * Math.PI) * 1.1, z);
}

function beginFloorPull(i) {
  const switching = layoutK > 0.2;
  const from = { pos: camera.position.clone(), target: controls.target.clone() };
  selectedFloor = i; selectedSuite = -1;
  mode = S.TO_STACK; controls.autoRotate = false; controls.enabled = false;
  trans = { t: 0, dur: switching ? 0.95 : 1.25, from, to: stackCameraFor(i), startK: layoutK };
  holoTimer = 0.35;
  document.body.classList.remove('scanning');
  document.body.classList.add('stack');
  setTabs('floors'); syncBar();
  setStatus('Pulling Floor ' + (i + 1) + ' cutaway...', true);
  scanGroup.visible = false; scanLabel.classList.remove('show');
  hideTip(); renderStackUI();
}

function selectFloor(i) {
  if (i < 0 || i >= N) return;
  if (mode === S.SCANNING && selectedFloor === i) return;
  exitFacade(true);
  if (layoutK > 0.01) {
    layoutK = 0; applyStackLayout(0, 0);
    floorGroups.forEach(g => { g.userData.interior.visible = displayMode !== 'finishes' && !realScan; if (!realScan) g.userData.exterior.forEach(o => { o.visible = true; }); });
    roof.position.y = roof.userData.baseY;
  }
  selectedFloor = i; selectedSuite = -1;
  mode = S.SCANNING; controls.autoRotate = false; controls.enabled = false; orbitOn = false;
  document.body.classList.remove('stack');
  document.body.classList.add('scanning');
  document.querySelectorAll('.fpBtn').forEach(b => b.classList.toggle('active', +b.dataset.f === i));
  const from = { pos: camera.position.clone(), target: controls.target.clone() };
  scanPass = {
    t: 0, dur: SCAN_PASS_DUR, floor: i,
    fromCam: from, toCam: scanCameraFor(i),
    fromDrone: drone.position.clone(),
  };
  trans = null; fly = null;
  setTabs('floors'); syncBar();
  setStatus('Drone scanning Floor ' + (i + 1) + '...', true);
  scanGroup.visible = true; drone.visible = true;
  hideTip();
}
function backToOverview() {
  if (mode === S.OVERVIEW || mode === S.TO_OVERVIEW) { exitFacade(); return; }
  scanPass = null;
  mode = S.TO_OVERVIEW;
  trans = { t: 0, dur: 1.5, from: { pos: camera.position.clone(), target: controls.target.clone() }, to: { pos: CAM_OVERVIEW.pos.clone(), target: CAM_OVERVIEW.target.clone() }, startK: layoutK };
  document.body.classList.remove('stack', 'scanning');
  document.querySelectorAll('.fpBtn').forEach(b => b.classList.remove('active'));
  setTabs('overview');
  setStatus('Returning to Overview...', true);
  selectedSuite = -1;
}

/* =====================================================================
   7. FACADE / FINISHES DETAIL MODE
===================================================================== */
const facadePins = [];
FINISHES.forEach(f => {
  const pin = document.createElement('div'); pin.className = 'facadePin hidden'; pin.textContent = f.id;
  const tag = document.createElement('div'); tag.className = 'facadeTag hidden'; tag.textContent = f.name;
  labelLayer.append(pin, tag); facadePins.push({ f, pin, tag });
});
const FACADE_ANCHORS = [
  new THREE.Vector3(-W / 2 - 0.3, FH * 2 + 2.2, -D / 2 + 6),          // charcoal panels
  new THREE.Vector3(-W / 2 - 0.5, FH * 2 + 2.3, BAY_X_WEST),          // white bay
  new THREE.Vector3(-W / 2 - 1.0, FH * 2 + 0.95, -D / 2 + 9.2 + 5.2),  // ledge
  new THREE.Vector3(W / 2 + 0.4, FH * 3 + 2, -D / 2 + 1.1),           // steel corner
  new THREE.Vector3(-W / 2 - 1.2, 3.5, 6),                             // ground storefront canopy
  new THREE.Vector3(-W / 2 + 2, N * FH + 1.2, -D / 2 + 0.2),           // parapet
];
document.getElementById('legendList').innerHTML = FINISHES.map(f => '<div class="leg"><i style="background:' + f.color + '"></i><div><b>' + f.id + '. ' + f.name + '</b><small>' + f.note + '</small></div></div>').join('');
let facadeOn = false;
function enterFacade() {
  if (mode === S.STACK || mode === S.TO_STACK) { backToOverview(); }
  facadeOn = true; document.body.classList.add('facade');
  controls.autoRotate = false;
  flyTo({ pos: new THREE.Vector3(-78, 16, 34), target: new THREE.Vector3(-W / 2, 9, 0) }, 'Flying to facade detail...', 1.6);
  syncBar();
}
function exitFacade(silent) {
  if (!facadeOn) return;
  facadeOn = false; document.body.classList.remove('facade');
  facadePins.forEach(p => { p.pin.classList.add('hidden'); p.tag.classList.add('hidden'); });
  if (!silent && mode === S.OVERVIEW) flyTo(CAM_OVERVIEW, 'Returning to Overview...', 1.4);
  syncBar();
}
let fly = null;
function flyTo(to, label, dur = 1.4) {
  fly = { t: 0, dur, from: { pos: camera.position.clone(), target: controls.target.clone() }, to: { pos: to.pos.clone(), target: to.target.clone() } };
  controls.enabled = false; setStatus(label, true);
}

/* =====================================================================
   8. UI WIRING
===================================================================== */
const floorList = document.getElementById('floorList');
for (let i = N - 1; i >= 0; i--) {
  const b = document.createElement('button'); b.className = 'floorRow'; b.dataset.i = i;
  b.innerHTML = '<b>Floor ' + (i + 1) + '</b><small>' + (FH * i).toFixed(1) + '–' + (FH * (i + 1)).toFixed(1) + ' m · ' + FLOORS[i].suites.length + ' zones <span class="ex">Example</span></small>';
  b.addEventListener('click', () => selectFloor(i));
  floorList.appendChild(b);
}
document.getElementById('backBtn').addEventListener('click', backToOverview);
addEventListener('keydown', e => { if (e.key === 'Escape') backToOverview(); });
document.querySelectorAll('.dtab').forEach(t => t.addEventListener('click', () => { activeTab = t.dataset.tab; renderStackUI(); }));
function setTabs(which) { document.querySelectorAll('#tabsMode button').forEach(b => b.classList.toggle('active', b.dataset.mode === which)); }
document.querySelectorAll('#tabsMode button').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.mode === 'overview') backToOverview();
  else if (mode !== S.STACK && mode !== S.TO_STACK && mode !== S.SCANNING) selectFloor(selectedFloor >= 0 ? selectedFloor : 0);
}));

function miniPlanSVG(i) {
  const w = 300, h = 184, pad = 14;
  const sx = (w - pad * 2) / W, sz = (h - pad * 2) / D;
  const X = (x) => pad + (x + W / 2) * sx, Z = (z) => pad + (z + D / 2) * sz;
  let g = '<rect x="' + pad + '" y="' + pad + '" width="' + (W * sx) + '" height="' + (D * sz) + '" fill="#F4F7FA" stroke="#0B192C" stroke-width="2.5"/>';
  g += '<rect x="' + (pad + 2) + '" y="' + (pad + 2) + '" width="' + (W * sx - 4) + '" height="' + (D * sz - 4) + '" fill="none" stroke="#00B8E6" stroke-width="1.2" stroke-dasharray="4 3"/>';
  const grid = floorGroups[i].userData.interior.userData.grid;
  grid.xs.forEach(x => grid.zs.forEach(z => { if (x > -11.5 && x < -0.5 && Math.abs(z) < 4.5) return; g += '<rect x="' + (X(x) - 2.5) + '" y="' + (Z(z) - 2.5) + '" width="5" height="5" fill="#5E6B7C"/>'; }));
  g += '<rect x="' + X(-10.5) + '" y="' + Z(-3.5) + '" width="' + (9 * sx) + '" height="' + (7 * sz) + '" fill="#D5DCE4" stroke="#5E6B7C"/>';
  [-8.2, -6, -3.8].forEach(rx => { g += '<rect x="' + (X(rx) - 3) + '" y="' + (Z(0) - 4) + '" width="6" height="8" fill="#8E9AA8"/>'; });
  g += '<text x="' + X(-6) + '" y="' + (Z(0) + 3) + '" font-size="7" text-anchor="middle" fill="#0B192C" opacity="0">core</text>';
  g += '<text x="' + (w / 2) + '" y="' + (h - 3) + '" font-size="8" text-anchor="middle" fill="#5E6B7C">Envelope · core · columns · risers (EXAMPLE layout)</text>';
  return '<div class="miniPlan"><svg viewBox="0 0 ' + w + ' ' + h + '">' + g + '</svg><div class="cap">Floor ' + (i + 1) + ' plan schematic · <span class="ex">Example Data</span></div></div>';
}
function renderStackUI() {
  if (selectedFloor < 0) return;
  const f = FLOORS[selectedFloor];
  document.querySelectorAll('.floorRow').forEach(b => b.classList.toggle('active', +b.dataset.i === selectedFloor));
  document.getElementById('dTitle').innerHTML = 'Floor ' + f.n + ' <span class="ex">Example Data</span>';
  document.getElementById('dMeta').textContent = '150 N. Orange Avenue · ' + f.use;
  document.querySelectorAll('.dtab').forEach(t => t.classList.toggle('active', t.dataset.tab === activeTab));
  const body = document.getElementById('tabBody');
  let h = '';
  if (activeTab === 'suites') {
    h += miniPlanSVG(selectedFloor);
    h += '<div class="callout"><span class="ex">Example Data</span> &nbsp;Schematic only: core, risers and column grid are placeholders until structural drawings are loaded. CAD / floor-plan overlay slot ready.</div>';
    h += '<div class="kv"><span>Floor plate</span><b>' + PUBLIC_FLOOR[selectedFloor].replace('Public listing: ', '') + '</b></div>';
    h += '<div class="kv"><span>Floor-to-floor</span><b>' + FH.toFixed(1) + ' m model scale · not verified</b></div>';
    h += '<div class="kv"><span>Core / columns</span><b>Example placement</b></div>';
    h += f.suites.map((x) => '<div class="suiteRow"><span class="chip"></span><span class="nm">Suite ' + x + '</span><span class="badge b-idle">Example</span></div>').join('');
  } else if (activeTab === 'structure') {
    h += '<div class="kv"><span>Level</span><b>' + f.n + ' of 4</b></div>';
    h += '<div class="kv"><span>Elevation band</span><b>' + (FH * selectedFloor).toFixed(1) + '–' + (FH * (selectedFloor + 1)).toFixed(1) + ' m (model scale)</b></div>';
    h += '<div class="kv"><span>Public size note</span><b>' + PUBLIC_FLOOR[selectedFloor] + '</b></div>';
    h += '<div class="kv"><span>Exterior at this level</span><b>' + (f.n === 1 ? 'Recessed storefront, canopies, wood soffits' : 'Charcoal panels, punched windows, white ledges, white bay slots') + '</b></div>';
    h += '<div class="kv"><span>Structure type</span><b>Not verified — confirm from drawings</b></div>';
  } else if (activeTab === 'ti') {
    h += '<div class="tiHead"><b>TI Build-Out Status</b><span class="ex">Example Data</span></div>';
    h += '<div class="callout"><span class="ex">Example Data</span> &nbsp;Suite status pills are placeholders until real TI records load.</div>';
    h += '<div class="tiFilters"><button class="tiF' + (tiFilter === 'all' ? ' on' : '') + '" data-ti="all">All floors</button>';
    TI_STATUS.forEach(s => { h += '<button class="tiF' + (tiFilter === s ? ' on' : '') + '" data-ti="' + s + '">' + s + '</button>'; });
    h += '</div>';
    const rows = TI_ROWS.filter(r => (tiFilter === 'all' || r.status === tiFilter));
    h += '<table class="tiTable"><thead><tr><th>Floor</th><th>Suite</th><th>Status</th></tr></thead><tbody>';
    rows.forEach(r => {
      h += '<tr><td>Floor ' + r.floor + '</td><td>Suite ' + r.suite + '</td><td><span class="badge ' + TI_PILL[r.status] + '">' + r.status + '</span></td></tr>';
    });
    if (!rows.length) h += '<tr><td colspan="3">No example rows in this filter.</td></tr>';
    h += '</tbody></table>';
  } else {
    h += '<div class="callout"><span class="ex">Example Data</span> &nbsp;Permit and inspection rows are placeholders.</div>';
    ['Building permit', 'Rough inspections', 'Fire final', 'Certificate of occupancy'].forEach(x => h += '<div class="kv"><span>' + x + '</span><b>Example</b></div>');
  }
  body.innerHTML = h;
  body.querySelectorAll('.suiteRow').forEach(r => r.addEventListener('click', () => pickSuite(+r.dataset.k)));
  body.querySelectorAll('.tiF').forEach(b => b.addEventListener('click', () => { tiFilter = b.dataset.ti; renderStackUI(); }));
}
function pickSuite(k) {
  selectedSuite = selectedSuite === k ? -1 : k;
  suiteMeshes.forEach(m => { if (m.userData.floor === selectedFloor) m.material.emissiveIntensity = m.userData.suite === selectedSuite ? 0.55 : 0; });
  activeTab = 'suites'; renderStackUI();
}

// bottom control bar
let contextOn = true;
function syncBar() {
  document.querySelectorAll('.cBtn').forEach(b => {
    const c = b.dataset.ctl; let on = false;
    if (c === 'orbit') on = orbitOn && mode === S.OVERVIEW && !facadeOn;
    if (c === 'scan') on = (scanOn && mode === S.OVERVIEW) || mode === S.SCANNING;
    if (c === 'facade') on = facadeOn;
    if (c === 'stack') on = mode === S.STACK || mode === S.TO_STACK || mode === S.SCANNING;
    if (c === 'context') on = contextOn;
    b.classList.toggle('active', on);
  });
}
document.querySelectorAll('.cBtn').forEach(b => b.addEventListener('click', () => {
  const c = b.dataset.ctl;
  if (c === 'orbit') { if (mode !== S.OVERVIEW) backToOverview(); exitFacade(); orbitOn = !orbitOn; controls.autoRotate = orbitOn; }
  if (c === 'scan') { scanOn = !scanOn; }
  if (c === 'facade') { facadeOn ? exitFacade() : enterFacade(); }
  if (c === 'stack') { (mode === S.STACK || mode === S.TO_STACK || mode === S.SCANNING) ? backToOverview() : selectFloor(selectedFloor >= 0 ? selectedFloor : 0); }
  if (c === 'context') { contextOn = !contextOn; contextRoot.visible = contextOn; ringsRoot.visible = contextOn; worldLabels.forEach(l => { if (l.parent === contextRoot) l.el.classList.toggle('hidden', !contextOn); }); }
  syncBar();
}));

// sun / time of day (Orlando, approx. winter sun path: rises ESE, sets WSW, low arc)
const sunSlider = document.getElementById('sunSlider'), sunTime = document.getElementById('sunTime');
function updateSun() {
  const hr = parseFloat(sunSlider.value);
  const hh = Math.floor(hr), mm = Math.round((hr - hh) * 60);
  const ampm = hh >= 12 ? 'PM' : 'AM'; const h12 = ((hh + 11) % 12) + 1;
  sunTime.textContent = h12 + ':' + String(mm).padStart(2, '0') + ' ' + ampm;
  const dayFrac = THREE.MathUtils.clamp((hr - 7.1) / (17.6 - 7.1), 0, 1); // Dec sunrise/sunset approx
  const az = THREE.MathUtils.lerp(-115, 115, dayFrac) * Math.PI / 180;       // from south, east negative
  const elev = Math.sin(dayFrac * Math.PI) * 40 * Math.PI / 180;             // max ~40° in December
  const r = 260;
  sun.position.set(Math.sin(az) * Math.cos(elev) * r, Math.max(Math.sin(elev) * r, -20), Math.cos(az) * Math.cos(elev) * r);
  const daylight = THREE.MathUtils.clamp(Math.sin(dayFrac * Math.PI) * 1.6, 0, 1);
  const golden = THREE.MathUtils.clamp(1 - Math.abs(dayFrac - 0.5) * 2.2, 0, 1) < 0.35 ? 1 : 0;
  sun.intensity = 0.25 + 2.4 * daylight;
  sun.color.set(golden ? '#FFD2A1' : '#FFF4E0');
  hemi.intensity = 0.35 + 0.55 * daylight;
  skyMat.uniforms.top.value.set(golden ? '#6E8FC4' : '#7FB2E3').lerp(new THREE.Color('#1B2A44'), 1 - daylight);
  skyMat.uniforms.bottom.value.set('#E9EDF2').lerp(new THREE.Color(golden ? '#F6C9A0' : '#E9EDF2'), golden).lerp(new THREE.Color('#2A3550'), 1 - daylight);
  scene.fog.color.copy(skyMat.uniforms.bottom.value);
  renderer.toneMappingExposure = 0.75 + 0.3 * daylight;
  applyNight(); applyWindowLights();
}
let night = 0, nightTarget = 0;
const nightBtn = document.getElementById('nightBtn');
nightBtn.addEventListener('click', () => {
  nightTarget = nightTarget ? 0 : 1;
  nightBtn.classList.toggle('on', !!nightTarget);
  document.getElementById('nightState').textContent = nightTarget ? 'Night' : 'Day';
});
sunSlider.addEventListener('input', () => { if (nightTarget) { nightTarget = 0; nightBtn.classList.remove('on'); document.getElementById('nightState').textContent = 'Day'; } updateSun(); });
updateSun();
function applyNight() {
  if (night <= 0.001) return;
  const k = night;
  sun.intensity *= (1 - 0.88 * k);
  hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, 0.22, k);
  skyMat.uniforms.top.value.lerp(new THREE.Color('#070D1C'), k);
  skyMat.uniforms.bottom.value.lerp(new THREE.Color('#1A2440'), k);
  scene.fog.color.copy(skyMat.uniforms.bottom.value);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, 0.85, k);
}
function applyWindowLights() {
  glassPanes.forEach((gl, idx) => {
    const m = gl.material;
    if (!m.emissive) return;
    const lit = ((idx * 7) % 10) < 6; // some windows lit, some dark
    m.emissive.set('#FFC27A');
    m.emissiveIntensity = lit ? 1.1 * night : 0;
  });
}

let focusFloorIdx = -1;
function focusFloor(i) {
  if (mode !== S.OVERVIEW && mode !== S.TO_OVERVIEW) backToOverview();
  exitFacade(true);
  focusFloorIdx = i;
  document.querySelectorAll('.fpBtn').forEach(b => b.classList.toggle('active', +b.dataset.f === i));
  controls.autoRotate = false; orbitOn = false;
  const y = i * FH + FH / 2;
  const dir = camera.position.clone().sub(controls.target); dir.y = 0; dir.normalize();
  flyTo({ pos: new THREE.Vector3(dir.x * 95, y + 16, dir.z * 95), target: new THREE.Vector3(0, y, 0) }, 'Navigating to Floor ' + (i + 1) + '...', 1.5);
  syncBar();
}
document.querySelectorAll('.fpBtn').forEach(b => b.addEventListener('click', () => selectFloor(+b.dataset.f)));
canvas.addEventListener('pointerdown', () => { if (focusFloorIdx >= 0 && mode === S.OVERVIEW) { focusFloorIdx = -1; document.querySelectorAll('.fpBtn').forEach(b => b.classList.remove('active')); } });

function updateHUD() {
  const hf = document.getElementById('hudFloor'), hm = document.getElementById('hudMode');
  const hb = document.getElementById('hudBuilding');
  if (sampleId === 'ground') {
    hb.textContent = 'Florida Ground-Up Sample';
    hf.textContent = 'Stage ' + (groundUp.stage + 1) + ' of 5';
    hm.textContent = GROUND_STAGES[groundUp.stage].name + (night > 0.5 ? ' · Night' : '');
    return;
  }
  hb.textContent = '150 N. Orange Ave';
  hf.textContent = selectedFloor >= 0 && mode !== S.OVERVIEW ? 'Floor ' + (selectedFloor + 1) + ' of 4' : (focusFloorIdx >= 0 ? 'Floor ' + (focusFloorIdx + 1) + ' of 4' : 'All · 4 stories');
  let m = 'Drone Overview';
  if (facadeOn) m = 'Facade / Finishes';
  else if (mode === S.SCANNING) m = 'Drone scanning Floor ' + (selectedFloor + 1);
  else if (mode === S.TO_STACK) m = 'Floor Pull...';
  else if (mode === S.STACK) m = 'Floor-Plate Cutaway';
  else if (mode === S.TO_OVERVIEW) m = 'Returning';
  else if (scanOn) m = orbitOn ? 'Drone Orbit + Floor Scan' : 'Floor-by-Floor Scan';
  else if (orbitOn) m = 'Drone Orbit';
  if (night > 0.5) m += ' · Night';
  hm.textContent = m;
}

const groundSlider = document.getElementById('groundSlider');
const groundPlay = document.getElementById('groundPlay');
const groundNote = document.getElementById('groundNote');
const groundStagesEl = document.getElementById('groundStages');
GROUND_STAGES.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'guStage'; b.dataset.stage = String(i);
  b.textContent = 'Stage ' + s.id;
  b.title = s.name;
  b.addEventListener('click', () => setGroundProgress(i / 4));
  groundStagesEl.appendChild(b);
});
function setGroundProgress(p) {
  groundUp.setProgress(p);
  groundSlider.value = String(Math.round(p * 1000) / 10);
  const st = GROUND_STAGES[groundUp.stage];
  groundNote.textContent = 'Stage ' + st.id + ' — ' + st.name + ' · ' + st.note;
  document.querySelectorAll('.guStage').forEach((b, i) => b.classList.toggle('on', i === groundUp.stage));
}
groundSlider.addEventListener('input', () => { groundAuto = false; groundPlay.classList.remove('on'); groundPlay.textContent = 'Auto-Play Timelapse'; setGroundProgress(parseFloat(groundSlider.value) / 100); });
groundPlay.addEventListener('click', () => {
  groundAuto = !groundAuto;
  groundPlay.classList.toggle('on', groundAuto);
  groundPlay.textContent = groundAuto ? 'Pause Timelapse' : 'Auto-Play Timelapse';
  if (groundAuto && groundUp.progress >= 0.999) setGroundProgress(0);
});

function setOrangeVisible(on) {
  buildingRoot.visible = on;
  orangeSite.visible = on;
  contextRoot.visible = on && contextOn;
  cityGrid.visible = on;
  ringsRoot.visible = on && contextOn;
  scanGroup.visible = on && scanOn && mode === S.OVERVIEW;
  drone.visible = on && scanOn && mode === S.OVERVIEW;
  ground.visible = on;
}

function setSample(id) {
  if (id === sampleId) return;
  sampleId = id;
  if (displayMode !== 'finishes') setDisplayMode('finishes');
  document.body.classList.toggle('groundup', id === 'ground');
  document.querySelectorAll('.sampleBtn').forEach(b => {
    const on = b.dataset.sample === id;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.getElementById('groundUi').classList.toggle('hidden', id !== 'ground');
  document.getElementById('acreCallout').classList.toggle('hidden', id !== 'ground');
  if (id === 'ground') {
    if (mode !== S.OVERVIEW) backToOverview();
    scanPass = null; trans = null; fly = null;
    setOrangeVisible(false);
    groundUp.root.visible = true;
    document.getElementById('siteTitle').textContent = 'Florida Ground-Up · Commercial Sample';
    document.getElementById('siteSub').innerHTML = 'Vacant parcel to finished shell · <span class="ex">Sample · Example Data</span>';
    camera.position.copy(CAM_GROUND.pos); controls.target.copy(CAM_GROUND.target);
    controls.autoRotate = true; controls.minDistance = 40; controls.maxDistance = 280;
    setGroundProgress(groundUp.progress);
    setStatus('Ground-Up Sample Ready', false);
  } else {
    groundAuto = false; groundPlay.classList.remove('on'); groundPlay.textContent = 'Auto-Play Timelapse';
    groundUp.root.visible = false;
    setOrangeVisible(true);
    document.getElementById('siteTitle').textContent = '150 N. Orange Avenue';
    document.getElementById('siteSub').textContent = 'Orlando, FL 32801 · 4 stories · ≈141K SF · Built 1960 / renovated 2020';
    camera.position.copy(CAM_OVERVIEW.pos); controls.target.copy(CAM_OVERVIEW.target);
    controls.autoRotate = orbitOn; controls.minDistance = 14; controls.maxDistance = 420;
    setStatus('System Ready', false);
  }
  hideTip();
}
document.querySelectorAll('.sampleBtn').forEach(b => b.addEventListener('click', () => setSample(b.dataset.sample)));

let displayMode = 'finishes';
const mepOn = { hvac: true, plumb: true, elec: true };
const savedMats = new Map();
function setWire(on) {
  floorGroups.forEach(g => {
    g.userData.exterior.forEach(o => o.traverse(m => {
      if (!m.isMesh || m === g.userData.glow) return;
      if (on) {
        if (!savedMats.has(m)) savedMats.set(m, m.material);
        const base = savedMats.get(m);
        const w = base.clone(); w.transparent = true; w.opacity = 0.12; w.depthWrite = false; w.transmission = 0;
        m.material = w;
        if (!m.userData.wireEdges) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: '#0B192C', transparent: true, opacity: 0.55 })); m.add(e); m.userData.wireEdges = e; }
        m.userData.wireEdges.visible = true;
      } else if (savedMats.has(m)) {
        m.material = savedMats.get(m);
        if (m.userData.wireEdges) m.userData.wireEdges.visible = false;
      }
    }));
    // reveal structure inside: show interior columns/core as wire-visible solids
    if (on && mode === S.OVERVIEW) { g.userData.interior.visible = !realScan; g.userData.mass.visible = true; }
    if (!on && mode === S.OVERVIEW) g.userData.interior.visible = false;
  });
  roof.traverse(m => {
    if (!m.isMesh) return;
    if (on) { if (!savedMats.has(m)) savedMats.set(m, m.material); const w = savedMats.get(m).clone(); w.transparent = true; w.opacity = 0.12; w.depthWrite = false; m.material = w; }
    else if (savedMats.has(m)) m.material = savedMats.get(m);
  });
}
function applyMEP() {
  floorGroups.forEach((g, j) => {
    const showMep = displayMode === 'mep' && (mode === S.STACK ? j === selectedFloor : true) && !realScan;
    g.userData.mep.visible = showMep;
    Object.entries(g.userData.mepLayers).forEach(([k, l]) => { l.visible = mepOn[k]; });
    if (displayMode === 'mep' && mode === S.OVERVIEW) g.userData.interior.visible = showMep;
  });
}
function setDisplayMode(dm) {
  displayMode = dm;
  document.querySelectorAll('.dmBtn').forEach(b => b.classList.toggle('active', b.dataset.dm === dm));
  document.getElementById('mepLegend').classList.toggle('show', dm === 'mep');
  setWire(dm !== 'finishes');
  applyMEP();
}
document.querySelectorAll('.dmBtn').forEach(b => b.addEventListener('click', () => setDisplayMode(b.dataset.dm)));
document.querySelectorAll('.mepRow').forEach(r => r.addEventListener('click', () => { const k = r.dataset.mep; mepOn[k] = !mepOn[k]; r.classList.toggle('off', !mepOn[k]); applyMEP(); }));

// ---- Connect Revit (UI stubs; wiring steps are in the Claude prompt) ----
const revitModal = document.getElementById('revitModal');
document.getElementById('revitBtn').addEventListener('click', () => revitModal.classList.add('open'));
document.getElementById('revitClose').addEventListener('click', () => revitModal.classList.remove('open'));
revitModal.addEventListener('click', (e) => { if (e.target === revitModal) revitModal.classList.remove('open'); });
const ifcDrop = document.getElementById('ifcDrop');
['dragenter', 'dragover'].forEach(ev => ifcDrop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); ifcDrop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => ifcDrop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); ifcDrop.classList.remove('over'); }));
ifcDrop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) handleIFC(f); });
document.getElementById('ifcInput').addEventListener('change', (e) => { if (e.target.files[0]) handleIFC(e.target.files[0]); });
function handleIFC(file) {
  const st = document.getElementById('ifcStatus');
  if (!/\.ifc$/i.test(file.name)) { st.textContent = 'That is not an .ifc file. In Revit use File → Export → IFC.'; return; }
  window.__pendingIFC = file;
  st.textContent = 'Got "' + file.name + '" (' + (file.size / 1048576).toFixed(1) + ' MB). File stays on your device. Live mesh parsing needs WebAssembly, which this site CSP does not allow yet.';
}
document.getElementById('speckleLoad').addEventListener('click', () => {
  const v = document.getElementById('speckleLink').value.trim();
  const st = document.getElementById('speckleStatus');
  if (!/^https?:\/\/.+speckle/i.test(v)) { st.textContent = 'Paste a Speckle model link (it contains "speckle").'; return; }
  // STUB: replace with @speckle/viewer loading
  window.__pendingSpeckle = v;
  st.textContent = 'Link saved. A live Speckle viewer needs an extra connect-src host; the link is stored on this page only.';
});

const toastEl = document.getElementById('toast'); let toastTimer;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4000); }

/* =====================================================================
   9. POINTER
===================================================================== */
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
let hoverFloor = -1, hoverSuite = -1, pointerPx = { x: 0, y: 0 }, downPx = null;
const tip = document.getElementById('tip');
function setPointer(e) {
  const r = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  pointerPx = { x: e.clientX, y: e.clientY };
}
function pickFloor() {
  ray.setFromCamera(pointer, camera);
  if (realScan) { const hits = ray.intersectObjects(proxyMeshes, false); if (!hits.length) return -1; return THREE.MathUtils.clamp(Math.floor(hits[0].point.y / FH), 0, N - 1); }
  const hits = ray.intersectObjects(floorMeshes.filter(m => m.visible && m.parent.visible), false);
  return hits.length ? hits[0].object.userData.index : -1;
}
function pickSuiteMesh() {
  ray.setFromCamera(pointer, camera);
  const hits = ray.intersectObjects(suiteMeshes.filter(m => m.parent.visible && m.userData.floor === selectedFloor), false);
  return hits.length ? hits[0].object.userData.suite : -1;
}
function showTip(i) {
  const f = FLOORS[i];
  tip.innerHTML = '<div class="t"><span>Floor ' + f.n + '</span><span class="ex">Example</span></div>'
    + '<div class="r"><span>Level</span><b>' + f.use + '</b></div>'
    + '<div class="r"><span>Suite zones</span><b>' + f.suites.length + '</b></div>'
    + '<div class="r"><span>Exterior</span><b>' + (f.n === 1 ? 'Storefront + canopies' : 'Charcoal panels + white bay') + '</b></div>'
    + '<div class="r"><span>Click</span><b>Open floor stack →</b></div>';
  tip.classList.add('show');
}
function hideTip() { tip.classList.remove('show'); }
function placeTip() {
  const w = tip.offsetWidth, h = tip.offsetHeight; let x = pointerPx.x + 18, y = pointerPx.y + 18;
  if (x + w > innerWidth - 10) x = pointerPx.x - w - 18;
  if (y + h > innerHeight - 10) y = pointerPx.y - h - 18;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
canvas.addEventListener('pointermove', e => {
  setPointer(e);
  if (sampleId === 'ground') { hideTip(); canvas.style.cursor = 'grab'; }
  else if (mode === S.OVERVIEW && !facadeOn) { hoverFloor = pickFloor(); if (hoverFloor >= 0) { showTip(hoverFloor); placeTip(); canvas.style.cursor = 'pointer'; } else { hideTip(); canvas.style.cursor = 'grab'; } }
  else if (mode === S.SCANNING) { hideTip(); canvas.style.cursor = 'progress'; }
  else if (mode === S.STACK) { hoverSuite = pickSuiteMesh(); canvas.style.cursor = hoverSuite >= 0 ? 'pointer' : 'grab'; }
});
canvas.addEventListener('pointerleave', () => { hoverFloor = -1; hideTip(); });
canvas.addEventListener('pointerdown', e => { downPx = { x: e.clientX, y: e.clientY }; if (controls.autoRotate) { controls.autoRotate = false; orbitOn = false; syncBar(); } });
canvas.addEventListener('pointerup', e => {
  if (!downPx) return;
  const moved = Math.hypot(e.clientX - downPx.x, e.clientY - downPx.y) > 5; downPx = null;
  if (moved) return;
  setPointer(e);
  if (sampleId !== 'ground' && mode === S.OVERVIEW && !facadeOn) { const i = pickFloor(); if (i >= 0) selectFloor(i); }
  else if (mode === S.STACK) { const k = pickSuiteMesh(); if (k >= 0) pickSuite(k); }
});

/* =====================================================================
   10. PROJECTION + LOOP
===================================================================== */
const tmpV = new THREE.Vector3();
function project(v) { tmpV.copy(v).project(camera); return { x: (tmpV.x * 0.5 + 0.5) * innerWidth, y: (-tmpV.y * 0.5 + 0.5) * innerHeight, behind: tmpV.z > 1 }; }
const dimLabels = [];
for (let i = 0; i < N; i++) {
  const mk = (text) => { const el = document.createElement('div'); el.className = 'dimLabel hidden'; el.textContent = text; labelLayer.appendChild(el); return el; };
  dimLabels.push({ i, el: mk('Length ≈ ' + W + ' m (model, approx.)'), local: new THREE.Vector3(0, 0.6, D / 2 + 2.2) });
  dimLabels.push({ i, el: mk('Depth ≈ ' + D + ' m (model, approx.)'), local: new THREE.Vector3(W / 2 + 2.2, 0.6, 0) });
  dimLabels.push({ i, el: mk('Floor-to-floor ' + FH.toFixed(1) + ' m (model scale)'), local: new THREE.Vector3(-W / 2 - 1.5, FH / 2, D / 2 + 0.5) });
}
const clock = new THREE.Clock();
let scanT = 0; const SCAN_PERIOD = 9;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.5), t = clock.elapsedTime;
  if (Math.abs(night - nightTarget) > 0.002) { night += (nightTarget - night) * Math.min(1, dt * 2.2); updateSun(); }
  else if (night !== nightTarget) { night = nightTarget; updateSun(); }

  // click-to-scan: drone fly-in + cyan sweep, then seamless floor pull
  if (sampleId === 'orange' && scanPass && mode === S.SCANNING) {
    scanPass.t += dt / scanPass.dur;
    const k = ease(Math.min(scanPass.t, 1));
    camera.position.lerpVectors(scanPass.fromCam.pos, scanPass.toCam.pos, k);
    controls.target.lerpVectors(scanPass.fromCam.target, scanPass.toCam.target, k);
    const dest = droneScanPose(scanPass.floor, k);
    drone.position.lerpVectors(scanPass.fromDrone, dest, Math.min(1, k * 1.15));
    drone.lookAt(0, scanPass.floor * FH + FH / 2, 0);
    drone.scale.setScalar(1.55);
    drone.traverse(o => { if (o.userData.rotor) o.rotation.y += dt * 34; });
    const y0 = scanPass.floor * FH + 0.15, y1 = scanPass.floor * FH + FH - 0.1;
    scanGroup.position.y = THREE.MathUtils.lerp(y0, y1, k);
    scanGroup.visible = true; drone.visible = true;
    floorGroups[scanPass.floor].userData.scanGlow = 1;
    const p = project(new THREE.Vector3(-W / 2 - 6, scanGroup.position.y, D / 2));
    scanLabel.style.left = p.x + 'px'; scanLabel.style.top = p.y + 'px';
    scanLabel.textContent = 'Scanning floor ' + (scanPass.floor + 1);
    scanLabel.classList.toggle('show', !p.behind);
    if (scanPass.t >= 1) {
      const done = scanPass.floor;
      scanPass = null;
      beginFloorPull(done);
    }
  }

  // stack transitions
  if (trans) {
    trans.t += dt / trans.dur; const k = ease(Math.min(trans.t, 1));
    camera.position.lerpVectors(trans.from.pos, trans.to.pos, k);
    controls.target.lerpVectors(trans.from.target, trans.to.target, k);
    if (mode === S.TO_STACK) {
      // hold the layout during the hologram phase, then explode
      const kk = THREE.MathUtils.clamp((k - 0.35) / 0.65, 0, 1);
      layoutK = THREE.MathUtils.lerp(trans.startK, 1, ease(kk));
      applyStackLayout(selectedFloor, layoutK);
    } else if (mode === S.TO_OVERVIEW) {
      layoutK = trans.startK * (1 - k); applyStackLayout(Math.max(selectedFloor, 0), layoutK);
    }
    if (trans.t >= 1) {
      if (mode === S.TO_STACK) { mode = S.STACK; layoutK = 1; applyStackLayout(selectedFloor, 1); }
      if (mode === S.TO_OVERVIEW) { mode = S.OVERVIEW; layoutK = 0; selectedFloor = -1; applyStackLayout(0, 0); floorGroups.forEach(g => { g.userData.interior.visible = false; if (!realScan) g.userData.exterior.forEach(o => { o.visible = true; }); }); controls.autoRotate = orbitOn; }
      controls.enabled = true; trans = null; setStatus('System Ready', false); syncBar();
    }
  }
  // generic fly-to
  if (fly) {
    fly.t += dt / fly.dur; const k = ease(Math.min(fly.t, 1));
    camera.position.lerpVectors(fly.from.pos, fly.to.pos, k); controls.target.lerpVectors(fly.from.target, fly.to.target, k);
    if (fly.t >= 1) { fly = null; controls.enabled = true; setStatus('System Ready', false); }
  }

  // pulse site-radius rings with Surrounding Blocks
  ringsRoot.visible = sampleId === 'orange' && contextOn && mode !== S.STACK && mode !== S.TO_STACK;
  if (ringsRoot.visible) {
    ringMeshes.forEach((ring, idx) => {
      const wave = 0.5 + 0.5 * Math.sin(t * 1.6 - ring.userData.phase);
      ring.material.opacity = 0.42 + wave * 0.4;
      const s = 1 + wave * 0.035;
      ring.scale.set(s, s, 1);
    });
  }

  // drone scan
  const scanning = sampleId === 'orange' && scanOn && mode === S.OVERVIEW && !facadeOn;
  if (mode !== S.SCANNING) {
    scanGroup.visible = scanning; drone.visible = scanning;
    drone.scale.setScalar(1);
  }
  if (mode !== S.SCANNING) floorGroups.forEach(g => { g.userData.scanGlow = 0; });
  if (scanning) {
    scanT = (scanT + dt / SCAN_PERIOD) % 1;
    const y = THREE.MathUtils.lerp(N * FH + 1.4, 0.3, scanT);
    scanGroup.position.y = y;
    const fl = THREE.MathUtils.clamp(Math.floor(y / FH), 0, N - 1);
    if (y < N * FH) floorGroups[fl].userData.scanGlow = 0.35;
    const p = project(new THREE.Vector3(-W / 2 - 6, y, D / 2));
    scanLabel.style.left = p.x + 'px'; scanLabel.style.top = p.y + 'px';
    scanLabel.textContent = y < N * FH ? 'Scanning floor ' + (fl + 1) : 'Scan start · roof';
    scanLabel.classList.toggle('show', !p.behind);
    const a = t * 0.45;
    drone.position.set(Math.cos(a) * 52, N * FH + 10 + Math.sin(t * 1.3) * 0.6, Math.sin(a) * 52);
    drone.rotation.y = -a; drone.traverse(o => { if (o.userData.rotor) o.rotation.y += dt * 30; });
  } else scanLabel.classList.remove('show');

  // hologram timer
  if (holoTimer > 0) holoTimer -= dt;

  // floor glow / x-ray hologram
  floorGroups.forEach((g, j) => {
    const u = g.userData;
    const hovered = mode === S.OVERVIEW && !facadeOn && (j === hoverFloor || j === focusFloorIdx);
    const scanningThis = mode === S.SCANNING && j === selectedFloor;
    const selectedHolo = (mode === S.TO_STACK || mode === S.STACK) && j === selectedFloor;
    let want = hovered ? 1 : u.scanGlow;
    if (scanningThis) want = 1;
    if (selectedHolo) want = holoTimer > 0 ? 1 : (mode === S.STACK ? 0.0 : 0.6);
    u.glowAmount += (want - u.glowAmount) * Math.min(1, dt * 8);
    const flick = 0.85 + 0.15 * Math.sin(t * 9 + j);
    u.glow.material.opacity = u.glowAmount * ((selectedHolo || scanningThis) ? 0.34 : 0.2) * flick;
    u.glowEdges.material.opacity = Math.max(u.glowAmount * 0.95, selectedHolo && mode === S.STACK ? 0.85 : 0);
    u.holoLines.children.forEach(l => { l.material.opacity = u.glowAmount * 0.45; });
    u.glow.position.z = 0;
  });
  // selected floor in stack: keep crisp cutaway, cyan edge outline
  if (realScan) {
    floorGroups.forEach(g => { g.userData.exterior.forEach(o => { o.visible = false; }); g.userData.interior.visible = false; });
    roof.visible = false;
  } else if (roof.visible === false) { roof.visible = true; }

  suiteMeshes.forEach(m => {
    if (m.userData.floor !== selectedFloor || m.userData.suite === selectedSuite) return;
    m.material.emissiveIntensity += (((mode === S.STACK && m.userData.suite === hoverSuite) ? 0.3 : 0) - m.material.emissiveIntensity) * Math.min(1, dt * 10);
  });

  // world labels (context + streets)
  worldLabels.forEach(l => {
    const vis = sampleId === 'orange' && l.parent.visible && mode !== S.STACK && mode !== S.TO_STACK;
    if (!vis) { l.el.style.display = 'none'; return; }
    const s = project(l.pos);
    const dist = camera.position.distanceTo(l.pos);
    const hero = project(new THREE.Vector3(0, 10, 0));
    const overlapsHero = !l.el.classList.contains('street') && Math.hypot(s.x - hero.x, s.y - hero.y) < 150;
    l.el.style.display = s.behind || dist > 330 || overlapsHero ? 'none' : 'block';
    l.el.style.opacity = dist > 240 ? '0.45' : '1';
    l.el.style.left = s.x + 'px'; l.el.style.top = s.y + 'px';
  });
  // facade pins
  facadePins.forEach((p, k) => {
    const show = facadeOn && !fly;
    p.pin.classList.toggle('hidden', !show); p.tag.classList.toggle('hidden', !show);
    if (!show) return;
    const s = project(FACADE_ANCHORS[k]);
    p.pin.style.left = s.x + 'px'; p.pin.style.top = s.y + 'px'; p.tag.style.left = s.x + 'px'; p.tag.style.top = s.y + 'px';
  });
  // dimension labels on the pulled floor plate
  dimLabels.forEach(Lb => {
    const g = floorGroups[Lb.i];
    const show = mode === S.STACK && Lb.i === selectedFloor && g.userData.interior.visible && !realScan;
    Lb.el.classList.toggle('hidden', !show); if (!show) return;
    const wp = g.localToWorld(Lb.local.clone());
    const sc = project(wp); Lb.el.style.left = sc.x + 'px'; Lb.el.style.top = sc.y + 'px';
  });
  if (sampleId === 'ground') {
    if (groundAuto) {
      const next = groundUp.progress + dt / 12;
      setGroundProgress(next >= 1 ? 1 : next);
      if (next >= 1) { groundAuto = false; groundPlay.classList.remove('on'); groundPlay.textContent = 'Auto-Play Timelapse'; }
    }
    groundUp.setNight(night);
    groundUp.update(dt, t);
    const callout = document.getElementById('acreCallout');
    const cp = project(groundUp.callout);
    callout.style.left = cp.x + 'px'; callout.style.top = cp.y + 'px';
    callout.classList.toggle('hidden', cp.behind);
  }
  updateHUD();
  if (sampleId === 'orange' && displayMode !== 'finishes' && mode === S.OVERVIEW && !realScan) floorGroups.forEach(g => { if (!g.userData.interior.visible) g.userData.interior.visible = true; });
  if (sampleId === 'orange' && displayMode === 'structure') floorGroups.forEach(g => { g.userData.mep.visible = false; });

  controls.update();
  renderer.render(scene, camera);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
animate();
setTimeout(() => document.getElementById('loader').classList.add('done'), 500);
window.__explorer = { selectFloor, backToOverview, enterFacade, setSample, setGroundProgress, get mode() { return mode; }, get floor() { return selectedFloor; }, get scanning() { return mode === S.SCANNING; }, get sample() { return sampleId; }, get groundStage() { return groundUp.stage; } };
