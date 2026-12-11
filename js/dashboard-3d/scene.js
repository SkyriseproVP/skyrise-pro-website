// The 3D city. Each sample TI project is a building:
//   height = % complete (the thin frame around it is the finished height, 100%)
//   colour = status (on track cyan, at risk amber, late red, done soft grey)
// three.js comes from the import map in dashboard-3d.html (free, MIT).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { STATUS } from './panels.js';

const FULL_H = 16;      // height of a 100%-complete building
const FLOOR_H = 1.15;   // one storey, for the slab lines
const PAD_Y = 0.2;

const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = k => 1 - Math.pow(1 - k, 3);

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function slabTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(15,35,60,.20)'; g.fillRect(0, 0, 64, 7);       // slab edge
  g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(0, 7, 64, 2);       // highlight under slab
  g.fillStyle = 'rgba(15,35,60,.07)';
  for (let x = 0; x < 64; x += 16) g.fillRect(x, 9, 1.5, 55);         // mullions
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createCity(container, projects, { onSelect, mobile = false } = {}) {
  // ── renderer ────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'labels';
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe8eef3, 80, 190);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 500);
  const OVERVIEW = { pos: new THREE.Vector3(36, 31, 47), target: new THREE.Vector3(0, 4.5, 0) };
  let fit = 1;
  camera.position.copy(OVERVIEW.pos);

  // ── lights ──────────────────────────────────────────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd9e2, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.position.set(26, 50, 20);
  if (!mobile) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 130 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
  }
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdff6ff, 0.6);
  fill.position.set(-30, 18, -24);
  scene.add(fill);

  // ── ground ──────────────────────────────────────────────
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = !mobile;
  scene.add(ground);
  const grid = new THREE.GridHelper(260, 104, 0xd3dce4, 0xdfe6ec);
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  grid.position.y = 0.01;
  scene.add(grid);

  // ── layout ──────────────────────────────────────────────
  const n = projects.length;
  const cols = Math.min(4, Math.max(1, Math.ceil(n / 2)));
  const rows = Math.ceil(n / cols);
  const SX = 11.5, SZ = 13;
  const slots = projects.map((_, i) => ({
    x: ((i % cols) - (cols - 1) / 2) * SX,
    z: (Math.floor(i / cols) - (rows - 1) / 2) * SZ,
  }));
  const halfX = ((cols - 1) / 2) * SX + 8, halfZ = ((rows - 1) / 2) * SZ + 8;

  // ── context city (instanced, not clickable) ─────────────
  {
    const rand = rng(7);
    const count = mobile ? 46 : 78;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.92 });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let placed = 0, guard = 0;
    while (placed < count && guard++ < 2000) {
      const r = 25 + rand() * 38, a = rand() * Math.PI * 2;
      const x = Math.round((Math.cos(a) * r) / 4) * 4, z = Math.round((Math.sin(a) * r) / 4) * 4;
      if (Math.abs(x) < halfX + 2 && Math.abs(z) < halfZ + 2) continue;
      const near = 1 - Math.min(1, (r - 25) / 38);
      const h = 0.8 + rand() * (1.5 + near * 4.5);
      s.set(2.4 + rand() * 2.6, h, 2.4 + rand() * 2.6);
      p.set(x, 0, z);
      m.compose(p, q, s);
      inst.setMatrixAt(placed++, m);
    }
    inst.count = placed;
    inst.castShadow = inst.receiveShadow = !mobile;
    scene.add(inst);
  }

  // ── project buildings ───────────────────────────────────
  const baseTex = slabTexture();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  unitBox.translate(0, 0.5, 0);
  const white = new THREE.Color(0xffffff);
  const buildings = [];
  const hitMeshes = [];

  projects.forEach((p, i) => {
    const { x, z } = slots[i];
    const side = Math.sqrt(p.sqft || 6000) / 17;
    const w = THREE.MathUtils.clamp(side, 3.4, 6.6);
    const d = THREE.MathUtils.clamp(side * 0.82, 3.2, 5.8);
    const h = Math.max(0.12, (p.percentComplete / 100) * FULL_H);
    const color = new THREE.Color(STATUS[p.status].color);

    const group = new THREE.Group();
    group.position.set(x, 0, z);
    scene.add(group);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, PAD_Y, d + 2.2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
    pad.position.y = PAD_Y / 2;
    pad.receiveShadow = !mobile;
    group.add(pad);

    const tex = baseTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.round(w / 1.6)), 0.01);
    const sideMat = new THREE.MeshStandardMaterial({ color, map: tex, roughness: 0.4, metalness: 0.06, emissive: color, emissiveIntensity: 0.07 });
    const topMat = new THREE.MeshStandardMaterial({ color: color.clone().lerp(white, 0.3), roughness: 0.5, emissive: color, emissiveIntensity: 0.08 });
    const solid = new THREE.Mesh(unitBox, [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
    solid.position.y = PAD_Y;
    solid.scale.set(w, 0.001, d);
    solid.castShadow = solid.receiveShadow = !mobile;
    solid.userData.id = p.id;
    group.add(solid);

    // the finished height: a faint glass box with a thin frame
    const shellGeo = new THREE.BoxGeometry(w + 0.08, FULL_H, d + 0.08);
    const shell = new THREE.Mesh(shellGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }));
    shell.position.y = PAD_Y + FULL_H / 2;
    shell.userData.id = p.id;
    shell.renderOrder = 2;
    group.add(shell);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo), new THREE.LineBasicMaterial({ color: 0x0d1526, transparent: true, opacity: 0.2 }));
    frame.position.copy(shell.position);
    group.add(frame);

    // label
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'bl-label';
    el.dataset.id = p.id;
    el.setAttribute('aria-label', `${p.name}, ${p.percentComplete}% complete, ${STATUS[p.status].label}`);
    el.innerHTML = `<span class="bl-name">${p.name.replace(/[<>&]/g, '')}</span><span class="bl-pct"><i class="bl-dot" style="background:${STATUS[p.status].color}"></i>${p.percentComplete}%</span>`;
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => { e.stopPropagation(); onSelect && onSelect(p.id); });
    const label = new CSS2DObject(el);
    label.position.set(0, PAD_Y + 1.6, 0);
    group.add(label);

    hitMeshes.push(solid, shell);
    buildings.push({ p, group, solid, sideMat, topMat, tex, frame, label: el, labelObj: label, x, z, w, d, h, curH: 0, start: 0 });
  });

  // selection ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.12, 96), new THREE.MeshBasicMaterial({ color: 0x00c2e0, transparent: true, opacity: 0.95, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = PAD_Y + 0.02;
  ring.visible = false;
  scene.add(ring);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ color: 0x00c2e0, transparent: true, opacity: 0.1, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = PAD_Y + 0.015;
  halo.visible = false;
  scene.add(halo);

  // ── controls ────────────────────────────────────────────
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(OVERVIEW.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.5;
  controls.minDistance = 12;
  controls.maxDistance = 130;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.screenSpacePanning = false;
  let idleTimer = 0;
  controls.addEventListener('start', () => {
    clearTimeout(idleTimer);
    controls.autoRotate = false;
    tween = null;
    if (fly) stopFly();
  });
  controls.addEventListener('end', () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (!fly) controls.autoRotate = true; }, 6000);
  });

  // ── picking ─────────────────────────────────────────────
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downAt = null, hoverId = null, hoverQueued = false, lastMove = null;
  function pick(cx, cy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(hitMeshes, false)[0];
    return hit ? hit.object.userData.id : null;
  }
  renderer.domElement.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    downAt = null;
    if (moved > 6) return;
    const id = pick(e.clientX, e.clientY);
    if (id && onSelect) onSelect(id);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    lastMove = e;
    if (hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      const id = downAt ? null : pick(lastMove.clientX, lastMove.clientY);
      if (id !== hoverId) {
        hoverId = id;
        renderer.domElement.style.cursor = id ? 'pointer' : '';
        paintEmissive();
      }
    });
  });

  // ── selection ───────────────────────────────────────────
  let selectedId = null;
  function paintEmissive() {
    buildings.forEach(b => {
      const on = b.p.id === selectedId, hov = b.p.id === hoverId;
      b.sideMat.emissiveIntensity = on ? 0.2 : hov ? 0.16 : 0.07;
      b.topMat.emissiveIntensity = on ? 0.24 : hov ? 0.18 : 0.08;
      b.frame.material.opacity = on ? 0.5 : 0.2;
      b.label.classList.toggle('is-hover', hov);
    });
  }
  function setSelected(id) {
    selectedId = id;
    const b = buildings.find(x => x.p.id === id);
    buildings.forEach(x => x.label.classList.toggle('is-selected', x.p.id === id));
    if (b) {
      const r = Math.max(b.w, b.d) * 0.5 + 2.1;
      ring.scale.set(r, r, 1); halo.scale.set(r, r, 1);
      ring.position.x = halo.position.x = b.x;
      ring.position.z = halo.position.z = b.z;
      ring.visible = halo.visible = true;
    }
    paintEmissive();
  }

  // ── camera moves ────────────────────────────────────────
  let tween = null;
  function tweenTo(pos, target, dur = 1700) {
    tween = { fp: camera.position.clone(), ft: controls.target.clone(), tp: pos.clone(), tt: target.clone(), t0: performance.now(), dur };
  }
  function viewFor(b, az, dist, el) {
    const t = new THREE.Vector3(b.x, PAD_Y + Math.max(3, Math.min(b.h, FULL_H) * 0.55), b.z);
    const off = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist * fit);
    return { pos: t.clone().add(off), target: t };
  }
  function flyTo(id) {
    const b = buildings.find(x => x.p.id === id);
    if (!b) return;
    if (fly) stopFly();
    const off = camera.position.clone().sub(controls.target);
    const az = Math.atan2(off.x, off.z);
    // high enough to look over the neighbours, close enough to read the building
    const v = viewFor(b, az, 32 + b.h * 0.6, THREE.MathUtils.degToRad(46));
    controls.autoRotate = false;
    clearTimeout(idleTimer);
    tweenTo(v.pos, v.target);
    idleTimer = setTimeout(() => { if (!fly) controls.autoRotate = true; }, 7000);
  }
  function overview() {
    if (fly) stopFly();
    tweenTo(OVERVIEW.target.clone().add(OVERVIEW.pos.clone().sub(OVERVIEW.target).multiplyScalar(fit)), OVERVIEW.target);
    controls.autoRotate = true;
  }

  // ── fly-through: one slow loop past every building ──────
  let fly = null;
  function flyThrough({ onVisit, onEnd } = {}) {
    tween = null;
    controls.autoRotate = false;
    clearTimeout(idleTimer);
    const order = buildings.slice().sort((a, b) => Math.atan2(a.x, a.z + 0.01) - Math.atan2(b.x, b.z + 0.01));
    const pts = [camera.position.clone()], tgts = [controls.target.clone()];
    order.forEach((b, i) => {
      const outward = Math.atan2(b.x || 0.01, b.z || 0.01);
      const v = viewFor(b, outward + 0.55, 25 + b.h * 0.45, THREE.MathUtils.degToRad(i % 2 ? 34 : 25));
      pts.push(v.pos); tgts.push(v.target);
    });
    const endPos = OVERVIEW.target.clone().add(OVERVIEW.pos.clone().sub(OVERVIEW.target).multiplyScalar(fit * 1.05));
    pts.push(endPos); tgts.push(OVERVIEW.target.clone());
    fly = {
      cp: new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
      ct: new THREE.CatmullRomCurve3(tgts, false, 'centripetal'),
      segs: pts.length - 1, order, last: -1, t0: performance.now(), dur: (pts.length - 1) * 3600, onVisit, onEnd,
    };
  }
  function stopFly() {
    if (!fly) return;
    const f = fly;
    fly = null;
    idleTimer = setTimeout(() => { if (!fly) controls.autoRotate = true; }, 4000);
    f.onEnd && f.onEnd();
  }

  // ── framing for portrait / reel ─────────────────────────
  let viewShift = 0, W = 1, H = 1;
  function applyProjection() {
    const aspect = W / H;
    camera.aspect = aspect;
    camera.fov = aspect < 0.75 ? 48 : aspect < 1.1 ? 44 : 40;
    // portrait frames step back; the wide desktop layout steps back so the city sits between the panel columns
    fit = aspect < 1.1 ? 1 + (1.1 - aspect) * 0.95 : (W > 1024 ? 1.32 : 1);
    if (viewShift) camera.setViewOffset(W, H, 0, H * viewShift, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    W = Math.max(1, container.clientWidth);
    H = Math.max(1, container.clientHeight);
    renderer.setSize(W, H, false);
    labelRenderer.setSize(W, H);
    applyProjection();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  camera.position.copy(OVERVIEW.target.clone().add(OVERVIEW.pos.clone().sub(OVERVIEW.target).multiplyScalar(fit)));
  controls.update();

  // ── loop ────────────────────────────────────────────────
  const t0 = performance.now();
  buildings.forEach((b, i) => { b.start = t0 + 250 + i * 130; });
  renderer.setAnimationLoop(now => {
    // rise
    for (const b of buildings) {
      if (b.curH >= b.h) continue;
      const k = Math.min(1, Math.max(0, (now - b.start) / 1500));
      b.curH = Math.max(0.001, easeOut(k) * b.h);
      b.solid.scale.y = b.curH;
      b.tex.repeat.y = b.curH / FLOOR_H;
      b.labelObj.position.y = PAD_Y + b.curH + 1.6;
    }
    // camera
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.dur);
      const u = 0.7 * k + 0.3 * (0.5 - 0.5 * Math.cos(Math.PI * k));
      camera.position.copy(fly.cp.getPoint(u));
      controls.target.copy(fly.ct.getPoint(u));
      camera.lookAt(controls.target);
      const idx = Math.floor(u * fly.segs + 0.45) - 1;
      if (idx >= 0 && idx < fly.order.length && idx !== fly.last) {
        fly.last = idx;
        fly.onVisit && fly.onVisit(fly.order[idx].p.id);
      }
      if (k >= 1) { controls.update(); stopFly(); }
    } else if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = easeInOut(k);
      camera.position.lerpVectors(tween.fp, tween.tp, e);
      camera.position.y += Math.sin(Math.PI * e) * 3;
      controls.target.lerpVectors(tween.ft, tween.tt, e);
      camera.lookAt(controls.target);
      if (k >= 1) { tween = null; controls.update(); }
    } else {
      controls.update();
    }
    // selection pulse
    if (ring.visible) {
      const s = Math.sin(now / 420);
      ring.material.opacity = 0.75 + s * 0.2;
      halo.material.opacity = 0.09 + s * 0.04;
    }
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  });

  return {
    select(id, { fly: doFly = false } = {}) { setSelected(id); if (doFly) flyTo(id); },
    flyTo,
    overview,
    flyThrough,
    stopFly,
    get flying() { return !!fly; },
    setViewShift(f) { viewShift = f; applyProjection(); },
  };
}
