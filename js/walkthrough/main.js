// /walkthrough v2 — Plan View: a photoreal cutaway dollhouse of a SAMPLE TI suite on blueprint paper.
// Step 1: load (glass progress bar), plan lines draw in, walls rise, furniture lifts out of the plan room by room.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeMaterials } from './materials.js';
import { buildSuite } from './scene.js';
import { ROOMS } from './layout.js';
import { buildTrades } from './trades.js';
import { TRADES, roomById } from './tradeData.js';
import { createWalk } from './walk.js';
import { createTimeline } from './timeline.js';
import { buildItems, OPEN_ITEMS, KINDS } from './items.js';

const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.has('still');
const mobile = innerWidth <= 820 || (matchMedia('(pointer: coarse)').matches && innerWidth <= 1100);
const ASSETS = '/assets/walkthrough/';

/* no WebGL: still render + looping tour video */
function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
if (!hasGL() || qs.has('nogl')) {
  document.querySelectorAll('.wt-actions,.loader,.sample').forEach((n) => n.remove());
  const v = $('#fallback video'); v.poster = v.dataset.poster; v.src = v.dataset.src;
  $('#fallback').hidden = false; $('#hint').hidden = true;
  throw new Error('WebGL not available: showing the tour video');
}

/* renderer */
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: mobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 2 : 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = mobile ? THREE.PCFSoftShadowMap : THREE.VSMShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf7f7f5);
const camera = new THREE.PerspectiveCamera(30, 1, 1, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, minDistance: 35, maxDistance: 520, minPolarAngle: 0.12, maxPolarAngle: 1.22, screenSpacePanning: false, zoomToCursor: true });
controls.target.set(0, 0, 2);

/* light: soft daylight HDRI + one sun with long soft shadows */
const sun = new THREE.DirectionalLight(0xfff1de, 3.1);
sun.position.set(-95, 74, -58);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 2048 : 4096, mobile ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 95, bottom: -95, near: 20, far: 360 });
if (mobile) { sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; }
else { sun.shadow.radius = 7; sun.shadow.blurSamples = 16; sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.25; }
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xffffff, 0xece8e1, 0.55));

/* post: ambient occlusion + MSAA on desktop only */
let composer = null, aoPass = null;
if (!mobile) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({ radius: 2.6, distanceExponent: 1.4, thickness: 2.2, scale: 1.1, samples: 10 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 10 });
  ao.blendIntensity = 0.9;
  composer.addPass(ao); aoPass = ao;
  composer.addPass(new OutputPass());
}

/* loading */
const bar = $('#load-fill'), pct = $('#load-pct');
const manager = new THREE.LoadingManager();
manager.onProgress = (_u, done, total) => { const k = done / total; bar.style.transform = `scaleX(${k})`; pct.textContent = Math.round(k * 100) + '%'; };
const MODELS = ['sofa_03', 'sofa_02', 'GreenChair_01', 'ArmChair_01', 'Ottoman_01', 'potted_plant_02', 'potted_plant_04', 'calathea_orbifolia_01', 'modern_coffee_table_01', 'side_table_01'];
const gltf = new GLTFLoader(manager);
const models = {};
const loads = MODELS.map((id) => gltf.loadAsync(`${ASSETS}models/${id}/${id}_1k.gltf`).then((g) => {
  let o = g.scene;
  if (id === 'calathea_orbifolia_01') {            // the file holds several variants side by side: keep one
    const keep = o.getObjectByName('calathea_orbifolia_01_b');
    o = new THREE.Group(); keep.position.set(0, 0, 0); o.add(keep);
  }
  if (id === 'potted_plant_04') o.getObjectByName('potted_plant_04_ground')?.removeFromParent();
  if (id === 'potted_plant_02') { const w = new THREE.Group(); o.position.y = 0.1; w.add(o); o = w; }
  models[id] = o;
}).catch((e) => console.warn('model skipped', id, e.message)));
const env = new RGBELoader(manager).loadAsync(`${ASSETS}env/photo_studio_london_hall_1k.hdr`).then((hdr) => {
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(hdr).texture;
  scene.environmentIntensity = 1.05;
  scene.environmentRotation.y = 1.1;
  hdr.dispose(); pm.dispose();
});

/* camera framing: isometric-style three-quarter view */
function homePose() {
  const a = camera.aspect, tanV = Math.tan(THREE.MathUtils.degToRad(planFov() / 2)), tanH = tanV * a;   // plan fov, even when called from walk mode
  const d = Math.max(118 / (2 * tanH), 92 / (2 * tanV)) * (a < 1 ? 1.0 : 1.12);   // a touch wider so the suite clears the timeline dock
  const az = THREE.MathUtils.degToRad(-32), el = THREE.MathUtils.degToRad(a < 1 ? 52 : 44);
  return { pos: new THREE.Vector3(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d).add(new THREE.Vector3(0, 0, a < 1 ? 6 : 5)), target: new THREE.Vector3(0, 0, a < 1 ? 6 : 5) };
}
let walk = null;   // Walk It mode (walk.js), created once the suite is built
let TL = null;     // build timeline (timeline.js)
const planFov = () => (stage.clientWidth / stage.clientHeight < 1 ? 38 : 30);
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h); composer?.setSize(w, h);
  camera.aspect = w / h; camera.fov = walk?.active ? walk.fov() : planFov(); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage); resize();

/* tweens */
let tweens = [];
const tween = (dur, fn, ease = (k) => k) => new Promise((res) => tweens.push({ t0: performance.now(), dur: Math.max(1, dur), fn, ease, res }));
const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function runTweens(now) {
  if (!tweens.length) return;
  tweens = tweens.filter((t) => { const k = Math.min(1, (now - t.t0) / t.dur); t.fn(t.ease(k), k); if (k >= 1) { t.res(); return false; } return true; });
}

let S = null, phase = 'loading', building = 0;
async function build() {
  const run = ++building;
  phase = 'rise';
  renderer.shadowMap.autoUpdate = true;
  const n = S.planLines.userData.count;
  S.walls.scale.y = 0.001; S.walls.visible = false; S.setRise(0);
  S.planLines.geometry.setDrawRange(0, 0); S.planLines.visible = true;
  if (reduce) {
    S.planLines.geometry.setDrawRange(0, n); S.walls.visible = true; S.walls.scale.y = 1; S.setRise(Infinity);
  } else {
    await tween(850, (e) => S.planLines.geometry.setDrawRange(0, Math.floor(n * e / 2) * 2), easeIO);
    if (run !== building) return;
    S.walls.visible = true;
    const rise = tween(1000, (e) => { S.walls.scale.y = Math.max(0.001, e); }, (k) => 1 - Math.pow(1 - k, 3));
    await new Promise((r) => setTimeout(r, 650));
    if (run !== building) return;
    await tween(S.riseTotal * 1000, (_e, k) => S.setRise(k * S.riseTotal));
    await rise;
    if (run !== building) return;
    S.setRise(Infinity);
  }
  phase = 'plan';
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // the scene is still now: bake the shadow once
  if (mode === 'plan') { $('#trades').hidden = false; TL?.show(true); }
  // Part 3 of the demo opens with the open-item pins already showing.
  if (demoItems && mode === 'plan' && !itemsOn) { demoItems = false; itemBtn.click(); }
}
$('#btn-replay').addEventListener('click', () => {
  if (!S || mode !== 'plan') return;
  hideTag(); TL.finish(); TL.show(false); $('#trades').hidden = true;
  for (const t of TRADES) { on.delete(t.id); drawTrade(t.id, 0, 0, true); }
  syncUI(); setGhost(1, true);
  build();
});

Promise.all([...loads, env]).then(() => {
  const M = makeMaterials(renderer, { mobile });
  S = buildSuite(scene, M, models, { mobile });
  T = buildTrades(scene, S);
  setupTrades();
  I = buildItems(scene);
  setupItems();
  walk = createWalk({ camera, controls, renderer, scene, S, T, tween, easeIO, reduce, homePose, planFov,
    tradesOn: () => on.size > 0, pickTrade: (r) => T.pick(r), showTag, hideTag, onMode: setMode });
  TL = createTimeline({ S, tween, easeIO, reduce, drawTrade, camera,
    live: (v) => { renderer.shadowMap.autoUpdate = v; if (!v) renderer.shadowMap.needsUpdate = true; },
    kick: () => { dirty = 2; },
    onStage: (s) => {
      hideTag();
      if (s < TL_LAST) { for (const t of TRADES) if (on.has(t.id)) { on.delete(t.id); drawTrade(t.id, 0, 0, true); } setGhost(1, true); }
      if (mode === 'plan' && phase === 'plan') $('#trades').hidden = s < TL_LAST;
      $('#tl-trades').hidden = s < TL_LAST;
      if (s < TL_LAST) setTradesOpen(false);
      refreshItems(s);
      syncUI();
    } });
  const p = homePose();
  camera.position.copy(p.pos); controls.target.copy(p.target); controls.update();
  $('#loader').classList.add('done');
  setTimeout(() => $('#loader').hidden = true, 700);
  build();
});

/* ── step 2: trade toggles, tap-to-tag, stack view ── */
let T = null, mode = 'plan';
const TL_LAST = 7;
// phone: the trades list folds behind a button in the timeline dock so the suite stays in view
function setTradesOpen(v) { document.body.classList.toggle('trades-open', v); $('#tl-trades').setAttribute('aria-expanded', String(v)); }
$('#tl-trades').addEventListener('click', () => setTradesOpen(!document.body.classList.contains('trades-open')));
const on = new Set(), prog = {}, tok = {}, wallMats = [];
let ghost = 1, ghostTok = 0;
function setGhost(target, now = false) {
  const from = ghost, my = ++ghostTok;
  const apply = (v) => { ghost = v; for (const m of wallMats) { m.opacity = v; m.depthWrite = v > 0.99; } };
  if (reduce || now) { apply(target); dirty = 2; return; }
  tween(450, (e) => { if (my === ghostTok) apply(from + (target - from) * e); }, easeIO);
}
// draw a trade in (from its source outward, ~1 s) or out; `on` is the user's toggle state and is handled by the caller
function drawTrade(id, to, delay = 0, now = false) {
  const my = (tok[id] = (tok[id] || 0) + 1), g = T.groups[id], from = prog[id] || 0;
  const set = (v) => { prog[id] = v; T.setProgress(id, v >= 1 ? 1.001 : v); };
  if (to > 0) g.visible = true;
  const done = () => { if (my !== tok[id]) return; set(to); if (to <= 0) g.visible = false; dirty = 2; };
  if (reduce || now || from === to) return done();
  setTimeout(() => {
    if (my !== tok[id]) return;
    tween(to > 0 ? 1000 : 420, (e) => { if (my === tok[id]) set(from + (to - from) * e); }, to > 0 ? (k) => 1 - Math.pow(1 - k, 1.6) : easeIO).then(done);
  }, delay);
}
const ghostLevel = () => (on.size ? (mode === 'walk' ? 0.2 : 0.24) : 1);
function setTrade(id, val, delay = 0) {
  if (val) on.add(id); else on.delete(id);
  drawTrade(id, val ? 1 : 0, delay);
  if (!val && tagSel?.trade === id) hideTag();
  syncUI(); setGhost(ghostLevel()); walk?.paintCeil();
}
const trList = $('#tr-list'), lyList = $('#ly-list'), lblBox = $('#stack-lbls'), hint = $('#hint');
const HINT = hint.innerHTML;
function syncUI() {
  trList.querySelectorAll('.tr').forEach((b) => b.setAttribute('aria-checked', on.has(b.dataset.id)));
  if (mode === 'plan' && TL && TL.stage < TL_LAST) hint.innerHTML = '<b>Drag</b> the timeline or press <b>play</b> to watch the build · <b>drag</b> the model to orbit';
  else if (mode === 'plan' && itemsOn) hint.innerHTML = '<b>Tap</b> a pin for the open item, or <b>pick</b> one from the list';
  else if (mode === 'plan') hint.innerHTML = on.size ? '<b>Tap</b> a pipe, duct or fixture for its spec · <b>drag</b> to orbit' : HINT;
  else if (mode === 'walk') hint.innerHTML = '<b>W A S D</b> or arrows to walk · <b>drag</b> to look · <b>click</b> the floor to go there' + (on.size ? ' · <b>tap</b> a pipe for its spec' : '');
}

/* tap a part: glass tag with its (made-up) spec */
const tagEl = $('#tag');
let tagSel = null;
function showTag(hit) {
  tagSel = { trade: hit.trade, point: hit.point.clone() };
  const tr = TRADES.find((t) => t.id === hit.trade), txt = hit.item.label;
  $('#tag-dot').style.background = tr.css;
  $('#tag-trade').textContent = tr.name;
  $('#tag-text').textContent = txt.slice(txt.indexOf(' · ') + 3).replace(/\s*\(sample\)$/, '');
  const rm = roomById[hit.item.room];
  $('#tag-room').textContent = rm ? rm.name : '';
  $('.tag-s').textContent = 'Sample spec · illustrative only';
  tagEl.hidden = false;
  I?.select(0);
  T.select(hit.trade, hit.index); dirty = 2;
  placeTag();
}
function hideTag() { if (!tagSel && tagEl.hidden) return; tagSel = null; tagEl.hidden = true; T?.select(null, -1); I?.select(0); markRow(0); dirty = 2; }
const _v = new THREE.Vector3();
function placeTag() {
  if (!tagSel) return;
  _v.copy(tagSel.point).project(camera);
  const x = (_v.x + 1) / 2 * innerWidth, y = (1 - _v.y) / 2 * innerHeight, w = tagEl.offsetWidth, h = tagEl.offsetHeight;
  const tx = x + 18 + w > innerWidth - 8 ? x - w - 18 : x + 18;
  tagEl.style.transform = `translate(${Math.round(Math.max(8, tx))}px, ${Math.round(Math.min(Math.max(96, y - h / 2), innerHeight - h - 60))}px)`;
}
$('#tag-x').addEventListener('click', hideTag);
const ray = new THREE.Raycaster();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || !T || mode === 'leaving' || walk?.active) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
  if (moved > 6 || dt > 500) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const item = I?.pick(ray);
  if (item) return showItem(item);
  const hit = T.pick(ray);
  if (hit) showTag(hit); else hideTag();
});

/* open action items (sample): pins on the model and the list beside it */
let I = null, itemsOn = false, itemFilter = null;
let demoItems = new URLSearchParams(location.search).get('demo') === '1';
const itemsBox = $('#items'), itemList = $('#it-list'), itemBtn = $('#btn-items');
function markRow(n) { itemList.querySelectorAll('.it').forEach((r) => r.classList.toggle('sel', +r.dataset.n === n)); }
function refreshItems(stage = TL?.stage) {
  if (!I) return;
  const show = itemsOn && (mode === 'walk' || (mode === 'plan' && stage === TL_LAST));
  I.setWalking(mode === 'walk'); I.show(show); itemsBox.hidden = !show;
  itemBtn.setAttribute('aria-pressed', String(itemsOn));
  document.body.classList.toggle('items-open', show);
  dirty = 2;
}
function showItem(it) {
  tagSel = { item: it, point: I.pointOf(it) };
  const k = KINDS[it.kind];
  $('#tag-dot').style.background = k.css;
  $('#tag-trade').textContent = `${k.name} · #${it.n}`;
  $('#tag-text').textContent = it.title;
  $('#tag-room').textContent = `${I.roomName(it)} · With: ${it.who} · Open ${it.days} day${it.days === 1 ? '' : 's'}`;
  $('.tag-s').textContent = 'Sample item · illustrative only';
  tagEl.hidden = false;
  T.select(null, -1); I.select(it.n); markRow(it.n); dirty = 2;
  placeTag();
}
function drawItemList() {
  const rows = OPEN_ITEMS.filter((it) => !itemFilter || it.kind === itemFilter);
  itemList.innerHTML = rows.map((it) => `<button type="button" class="it" data-n="${it.n}" style="--c:${KINDS[it.kind].css}">
    <span class="no">${it.n}</span><span class="tx"><b>${it.title}</b><em>${I.roomName(it)} · ${it.who} · ${it.days} day${it.days === 1 ? '' : 's'}</em></span></button>`).join('');
  $('#it-count').textContent = `${rows.length} open · sample`;
}
function setupItems() {
  $('#items-n').textContent = OPEN_ITEMS.length;
  const bar = $('#it-filter');
  [[null, 'All'], ...Object.entries(KINDS).map(([id, k]) => [id, k.name])].forEach(([id, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'it-f b3 b3-quiet b3-sm'; b.textContent = name; b.setAttribute('aria-pressed', String(id === null));
    b.addEventListener('click', () => {
      itemFilter = id; hideTag(); I.setFilter(id); drawItemList();
      bar.querySelectorAll('.it-f').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      dirty = 2;
    });
    bar.append(b);
  });
  drawItemList();
  itemList.addEventListener('click', (e) => {
    const row = e.target.closest('.it'); if (!row) return;
    const it = OPEN_ITEMS[+row.dataset.n - 1];
    if (walk?.active) { markRow(it.n); walk.startNav(it.room); return; }   // walking: follow the arrows to it
    showItem(it);
    const az = deg(-32), el = deg(52), d = innerWidth <= 820 ? 120 : 92;
    const target = new THREE.Vector3(it.x, 3, it.z);
    const pos = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(target);
    flyTo({ pos, target }, 800);
  });
  itemBtn.addEventListener('click', async () => {
    if (phase !== 'plan') return;
    itemsOn = !itemsOn;
    if (itemsOn && mode === 'stack') await exitStack();
    if (itemsOn && mode === 'plan' && TL.stage !== TL_LAST) { TL.stopPlay(); await TL.go(TL_LAST, { fast: true }); }
    if (!itemsOn) hideTag();
    refreshItems(); syncUI();
    if (mode === 'plan') flyTo(itemsOn ? itemsPose() : homePose(), 800);
  });
}
// the whole suite, pins included, in the part of the screen the list leaves free
function itemsPose() {
  const box = new THREE.Box3().setFromObject(S.slab); box.max.y = 16;
  const W = innerWidth, H = innerHeight;
  return fitPose(box, W <= 820 ? 52 : 46, W <= 820 ? { l: 12, r: W - 12, t: 96, b: H * 0.70 - 188 } : { l: 262, r: W - 344, t: 104, b: H - 210 });
}

/* stack view: slab, partitions, plumbing, power, lighting, HVAC, fire, ceiling, furniture */
const GAP = 14;
let LAYERS = [], solo = null, stackK = 0;
const deg = THREE.MathUtils.degToRad;
function flyTo(pose, dur) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  return tween(reduce ? 1 : dur, (e) => { camera.position.lerpVectors(p0, pose.pos, e); controls.target.lerpVectors(t0, pose.target, e); }, easeIO);
}
// fit a box into the free part of the screen (clear of the panel, labels, header) at a given view angle
function fitPose(box, elDeg, rect) {
  const az = deg(-32), el = deg(elDeg), W = innerWidth, H = innerHeight;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const target = box.getCenter(new THREE.Vector3());
  let d = box.getSize(new THREE.Vector3()).length() * 1.6;
  const cam = camera.clone(), pts = [];
  for (let k = 0; k < 8; k++) pts.push(new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z));
  for (let it = 0; it < 6; it++) {
    cam.position.copy(dir).multiplyScalar(d).add(target); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (const p of pts) { const v = p.clone().project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const s = Math.max((r - l) / (rect.r - rect.l), (b - t) / (rect.b - rect.t));
    const worldPerPx = (2 * d * Math.tan(deg(cam.fov / 2))) / H;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, ((l + r) / 2 - (rect.l + rect.r) / 2) * worldPerPx).addScaledVector(up, -((t + b) / 2 - (rect.t + rect.b) / 2) * worldPerPx);
    d *= 0.35 + 0.65 * s;
  }
  return { pos: dir.multiplyScalar(d).add(target), target };
}
function stackRect() {
  const W = innerWidth, H = innerHeight, phone = W <= 820;
  return phone ? { l: 10, r: W - 108, t: 84, b: H - 132 } : { l: 270, r: W - 210, t: 108, b: H - 74 };
}
function stackPose(i = null) {
  const box = new THREE.Box3();
  if (i === null) LAYERS.forEach((L, k) => box.union(L.box.clone().translate(new THREE.Vector3(0, k * GAP, 0))));
  else box.copy(LAYERS[i].box).translate(new THREE.Vector3(0, i * GAP, 0));
  return fitPose(box, i === null ? 22 : 34, stackRect());
}
function applyStack(k) {
  stackK = k;
  // staged: the slab stays, then each layer lifts off in turn from the bottom up (and settles back top-first on the way down)
  const n = LAYERS.length, S = 0.075, span = 1 - S * (n - 1);
  LAYERS.forEach((L, i) => {
    const e = easeIO(Math.min(1, Math.max(0, (k - S * i) / span)));
    L.e = e;
    L.objs.forEach((o) => { o.position.y = o.userData.baseY + i * GAP * e; });
    L.plate?.forEach(([m, o]) => { m.opacity = o * e; });
    L.lbl.style.opacity = i === 0 ? Math.min(1, k * 3) : Math.min(1, e * 1.6);
  });
}
function setupTrades() {
  for (const m of S.walls.children) {
    if (!m.material || m.material.transparent) continue;   // the core detail group and glass stay as they are   // glass is already see-through
    m.material = m.material.clone(); m.material.transparent = true; wallMats.push(m.material);
  }
  for (const t of TRADES) {
    const b = document.createElement('button');
    b.className = 'tr'; b.type = 'button'; b.dataset.id = t.id;
    b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', 'false');
    b.style.setProperty('--c', t.css);
    b.innerHTML = `<span class="sw" style="background:${t.css}"></span><span class="nm">${t.name}</span><span class="tg"></span>`;
    b.addEventListener('click', () => setTrade(t.id, !on.has(t.id)));
    trList.append(b);
  }
  const tr = (id) => TRADES.find((t) => t.id === id);
  LAYERS = [
    { id: 'slab', name: 'Slab + floor finishes', css: '#a7adb3', y: 0, objs: [S.slab, S.floors, S.planLines] },
    { id: 'partitions', name: 'Partitions', css: tr('partitions').css, y: 5, objs: [S.walls, T.groups.partitions] },
    ...['plumbing', 'power', 'lighting', 'hvac', 'fire'].map((id) => ({ id, name: tr(id).name, css: tr(id).css, y: { plumbing: 6, power: 6, lighting: 10, hvac: 11.5, fire: 12 }[id], objs: id === 'hvac' ? [T.groups.hvac, S.equip] : [T.groups[id]] })),
    { id: 'ceiling', name: 'Ceiling', css: '#d5d7d9', y: 10, objs: [T.ceiling] },
    { id: 'furniture', name: 'Furniture', css: '#c9a57a', y: 3, objs: [S.furn] },
  ];
  LAYERS.forEach((L, i) => {
    L.objs.forEach((o) => { o.userData.baseY = o.position.y; });
    L.box = new THREE.Box3(); L.objs.forEach((o) => L.box.expandByObject(o));
    L.y = (L.box.min.y + L.box.max.y) / 2;
    const n = String(i + 1).padStart(2, '0'), short = { slab: 'Slab', hvac: 'HVAC', fire: 'Fire' }[L.id] || L.name.split(' ')[0];
    const inner = `<span class="n">${n}</span><span class="sw" style="background:${L.css}"></span><span class="lg">${L.name}</span><span class="st">${short}</span>`;
    const row = document.createElement('button');
    row.className = 'ly'; row.type = 'button'; row.dataset.id = L.id; row.setAttribute('aria-pressed', 'false'); row.innerHTML = inner;
    row.addEventListener('click', () => setSolo(L.id));
    lyList.append(row);
    const lbl = document.createElement('div');
    lbl.className = 'slbl glass'; lbl.dataset.id = L.id; lbl.innerHTML = inner;
    lbl.addEventListener('click', () => setSolo(L.id));
    lblBox.append(lbl); L.lbl = lbl;
  });
  lblBox.hidden = true;
  // a glass plate with the floor plan drawn on it under each lifted layer, so the stack reads as slices of one floor:
  // at the floor for floor-up trades, at the ceiling plane for the ceiling trades (what hangs below it is below the ceiling)
  const suite = new THREE.Box3().setFromObject(S.slab), sc = suite.getCenter(new THREE.Vector3()), ss = suite.getSize(new THREE.Vector3());
  const PLATE_Y = { partitions: 0.06, plumbing: 0.06, power: 0.06, lighting: 9.8, hvac: 9.8, fire: 9.8, furniture: 0.06 };
  const sheetGeo = new THREE.PlaneGeometry(ss.x, ss.z).rotateX(-Math.PI / 2);
  const edgeGeo = new THREE.BoxGeometry(1, 1, 1);
  LAYERS.forEach((L) => {
    const y = PLATE_Y[L.id]; if (y === undefined) return;
    const g = new THREE.Group(); g.position.y = y; g.userData.baseY = y;
    const sheetM = new THREE.MeshBasicMaterial({ color: 0xf3f6f9, transparent: true, opacity: 0, depthWrite: false });
    const lineM = new THREE.LineBasicMaterial({ color: 0x7d8894, transparent: true, opacity: 0 });
    const edgeM = new THREE.MeshBasicMaterial({ color: L.css, transparent: true, opacity: 0 });
    const sheet = new THREE.Mesh(sheetGeo, sheetM); sheet.position.set(sc.x, 0, sc.z);
    const lines = new THREE.LineSegments(S.planLines.geometry, lineM); lines.position.y = -0.02;
    g.add(sheet, lines);
    for (const [cx, cz, w, d] of [[sc.x, suite.min.z, ss.x, 0.3], [sc.x, suite.max.z, ss.x, 0.3], [suite.min.x, sc.z, 0.3, ss.z], [suite.max.x, sc.z, 0.3, ss.z]]) {
      const e = new THREE.Mesh(edgeGeo, edgeM); e.scale.set(w, 0.14, d); e.position.set(cx, 0, cz); g.add(e);
    }
    g.traverse((o) => { o.raycast = () => {}; });   // never catches a tap meant for a pipe
    L.plate = [[sheetM, 0.3], [lineM, 0.6], [edgeM, 0.95]];
    if (L.id === 'hvac') {   // the three mech rooms lit up on the HVAC plate: each AHU hangs right under its room
      const roomM = new THREE.MeshBasicMaterial({ color: L.css, transparent: true, opacity: 0, depthWrite: false });
      for (const r of ROOMS.filter((q) => q.id.startsWith('mech'))) {
        const [a, b, c, d] = r.rects[0], m = new THREE.Mesh(new THREE.PlaneGeometry(c - a, d - b).rotateX(-Math.PI / 2), roomM);
        m.position.set((a + c) / 2, 0.02, (b + d) / 2); m.raycast = () => {}; g.add(m);
      }
      L.plate.push([roomM, 0.3]);
    }
    S.root.add(g); L.objs.push(g);
  });
}
function setSolo(id) {
  if (mode !== 'stack') return;
  solo = solo === id ? null : id;
  LAYERS.forEach((L) => {
    L.objs.forEach((o) => { o.visible = !solo || L.id === solo; });
    L.lbl.classList.toggle('dim', !!solo && L.id !== solo); L.lbl.classList.toggle('on', L.id === solo);
  });
  lyList.querySelectorAll('.ly').forEach((r) => r.setAttribute('aria-pressed', r.dataset.id === solo));
  $('#layers').classList.toggle('layers-solo', !!solo);
  hideTag();
  renderer.shadowMap.needsUpdate = true;
  flyTo(stackPose(solo ? LAYERS.findIndex((L) => L.id === solo) : null), 900);
}
async function enterStack() {
  if (mode !== 'plan' || phase !== 'plan') return;
  if (TL.stage !== TL_LAST) await TL.go(TL_LAST, { fast: true });
  if (mode !== 'plan') return;
  mode = 'stack'; hideTag(); TL.show(false); refreshItems();
  $('#trades').hidden = true; $('#layers').hidden = false; lblBox.hidden = false;
  $('#btn-plan').setAttribute('aria-pressed', 'false');
  hint.innerHTML = '<b>Tap</b> a layer to solo it · <b>tap</b> a part for its spec';
  TRADES.forEach((t, i) => drawTrade(t.id, 1, on.has(t.id) ? 0 : 350 + i * 160));
  T.ceiling.visible = true; setGhost(0.24);
  renderer.shadowMap.autoUpdate = true;
  await Promise.all([tween(reduce ? 1 : 2300, applyStack, (x) => x), flyTo(stackPose(), 1900)]);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  lastInput = performance.now();
}
async function exitStack() {
  if (mode !== 'stack') return;
  mode = 'leaving'; solo = null; hideTag();
  LAYERS.forEach((L) => { L.objs.forEach((o) => { o.visible = true; }); L.lbl.classList.remove('dim', 'on'); });
  lyList.querySelectorAll('.ly').forEach((r) => r.setAttribute('aria-pressed', 'false'));
  $('#layers').classList.remove('layers-solo');
  for (const t of TRADES) if (!on.has(t.id)) drawTrade(t.id, 0, 0);
  lblBox.hidden = true;
  renderer.shadowMap.autoUpdate = true;
  await Promise.all([tween(reduce ? 1 : 1700, (e) => applyStack(1 - e), (x) => x), flyTo(homePose(), 1500)]);
  T.ceiling.visible = false; setGhost(on.size ? 0.24 : 1);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  mode = 'plan';
  $('#layers').hidden = true; $('#trades').hidden = false; $('#btn-plan').setAttribute('aria-pressed', 'true');
  TL.show(true);
  refreshItems();
  syncUI();
}
$('#tr-all').addEventListener('click', () => { let k = 0; TRADES.forEach((t) => { if (!on.has(t.id)) setTrade(t.id, true, 160 * k++); }); });
$('#tr-none').addEventListener('click', () => TRADES.forEach((t) => { if (on.has(t.id)) setTrade(t.id, false); }));
$('#btn-stack').addEventListener('click', enterStack);
$('#btn-stack-m').addEventListener('click', enterStack);
$('#btn-back').addEventListener('click', exitStack);
$('#btn-walk-stack').addEventListener('click', () => $('#btn-walk').click());   // straight from the stack into the walk
$('#btn-plan').addEventListener('click', () => { if (walk?.active) walk.exit(); else exitStack(); });
function setMode(m) {
  mode = m; document.body.dataset.mode = m;
  const walking = m === 'walk';
  $('#btn-plan').setAttribute('aria-pressed', String(m === 'plan'));
  $('#btn-walk').setAttribute('aria-pressed', String(walking));
  $('#walk-lbl').textContent = walking ? 'Exit walk' : 'Walk it ▶';
  $('#btn-walk').setAttribute('aria-label', walking ? 'Exit walk' : 'Walk it');
  setGhost(ghostLevel()); hideTag(); syncUI();
  TL?.show(m === 'plan' && phase === 'plan');
  refreshItems();
}
$('#btn-walk').addEventListener('click', async () => {
  if (!walk || phase !== 'plan' || walk.busy) return;
  if (walk.active) { walk.exit(); return; }
  if (mode === 'stack') await exitStack();
  if (mode === 'plan' && TL.stage !== TL_LAST) { TL.stopPlay(); await TL.go(TL_LAST, { fast: true }); }
  if (mode === 'plan' && !walk.active && !walk.busy) walk.enter();
});
const _l = new THREE.Vector3();
function placeLabels() {
  if (lblBox.hidden) return;
  const phone = innerWidth <= 820, W = innerWidth, H = innerHeight;
  const P = LAYERS.map((L, i) => {
    _l.set(phone ? 0 : 47, L.y + i * GAP * (L.e ?? stackK), phone ? 0 : 32).project(camera);
    return { x: (_l.x + 1) / 2 * W, y: (1 - _l.y) / 2 * H, w: L.lbl.offsetWidth, h: L.lbl.offsetHeight };
  });
  // keep every label on screen, in stack order, never overlapping (soloing a layer can push others out of frame)
  const top = phone ? 80 : 96, bot = H - (phone ? 140 : 70), gap = (P[0]?.h || 28) + 6;
  P.forEach((p) => { p.y = Math.min(Math.max(p.y, top + p.h / 2), bot - p.h / 2); });
  for (let i = 1; i < P.length; i++) P[i].y = Math.min(P[i].y, P[i - 1].y - gap);
  for (let i = P.length - 1; i >= 0; i--) P[i].y = Math.max(P[i].y, i === P.length - 1 ? top + P[i].h / 2 : P[i + 1].y + gap);
  LAYERS.forEach((L, i) => {
    const p = P[i], x = phone ? W - p.w - 8 : Math.min(p.x + 20, W - p.w - 12);
    L.lbl.style.transform = `translate(${Math.round(x)}px, ${Math.round(p.y - p.h / 2)}px)`;
  });
}

/* loop: render only while something moves (camera, tweens); paused while the tab is hidden */
let last = performance.now(), acc = 0, frames = 0, fps = 0, dirty = 2, msAcc = 0, ms = 0, moved = 0, aoDone = false;
const bench = qs.has('bench');
controls.addEventListener('change', () => { dirty = 2; moved = performance.now(); aoDone = false; });
// stack view turntable: after a few seconds untouched the exploded stack turns slowly on its own; any touch stops it
let lastInput = performance.now();
for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true });
const _ax = new THREE.Vector3(0, 1, 0);
addEventListener('resize', () => { dirty = 2; });
renderer.setAnimationLoop(() => {
  if (document.hidden) return;
  const now = performance.now(), dt = Math.min(0.05, (now - (window.__lastT || now)) / 1000); window.__lastT = now;
  runTweens(now);
  if (mode === 'stack' && !solo && !reduce && !tweens.length && now - lastInput > 4000) {
    camera.position.sub(controls.target).applyAxisAngle(_ax, 0.075 * dt).add(controls.target);
    dirty = 2; moved = now; aoDone = false;
  }
  if (controls.enabled) controls.update();
  if (walk && walk.update(dt, now)) { dirty = 2; moved = now; aoDone = false; }
  T?.syncStatic();
  if (tweens.length || bench) { dirty = 2; moved = now; aoDone = false; }
  // ambient occlusion only once the view has settled: a moving camera gets the fast path
  if (aoPass && !aoDone && now - moved > 180) { dirty = Math.max(dirty, 1); aoDone = true; }
  if (aoPass) aoPass.enabled = aoDone;
  if (!dirty) { last = now; return; }
  dirty--;
  acc += now - last; last = now; frames++;
  const t0 = performance.now();
  if (composer) composer.render(); else renderer.render(scene, camera);
  msAcc += performance.now() - t0;
  placeLabels(); placeTag(); TL?.place();
  if (acc > 1000) { fps = Math.round((frames * 1000) / acc); ms = +(msAcc / frames).toFixed(1); acc = 0; frames = 0; msAcc = 0; }
});
window.__wt = { get phase() { return phase; }, get mode() { return mode; }, get walk() { return walk; }, setTrade, enterStack, exitStack, setSolo, on, T: () => T, TL: () => TL, get fps() { return fps; }, get ms() { return ms; }, camera, controls, kick: () => { dirty = 2; } };
