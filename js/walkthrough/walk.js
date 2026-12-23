// Walk It mode: you arrive by elevator. The camera glides down into the middle car at 5.5 ft eye height, the cutaway
// closes into full-height walls and ceilings, the doors slide open and you step out into the lobby. WASD / arrows, drag to look, click the floor to walk, joystick on phones. Walls block, doors are
// open. Glass mini-map (click a room to jump), room tour (4 s a stop), go-to directions with arrows on the floor.
import * as THREE from 'three';
import { ROOMS, roomAt, roomById, WALLS, WALL_H, CEIL_H } from './layout.js';
import { initNav, blocked, findPath, nearestFree, pathLen, openLine } from './nav.js';
import { TRADES, ROOM_TRADES } from './tradeData.js';

const EYE = 5.5, V = (x, y, z) => new THREE.Vector3(x, y, z);
const TOUR = ['reception', 'open', 'office2', 'conference', 'break', 'menrr', 'it', 'lounge'];
const CAR = [0, 2.2], ARRIVE = [0, 14.6];   // standing in the middle elevator car; first stop: reception, in front of the desk
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const walkFov = () => { const a = innerWidth / innerHeight; return a >= 1.2 ? 68 : Math.min(100, (2 * Math.atan(Math.tan((74 * Math.PI) / 360) / a) * 180) / Math.PI); };

export function createWalk(ctx) {
  const { camera, controls, renderer, scene, S, T, tween, easeIO, reduce, tradesOn, pickTrade, showTag, hideTag, onMode } = ctx;
  const $ = (s) => document.querySelector(s);
  const P = { x: CAR[0], z: CAR[1], yaw: Math.PI, pitch: 0 };
  let active = false, driving = false, navReady = false, bob = 0, bobOn = false, wheelV = 0, auto = null, touring = false, nav = null;
  let ceilK = 0, curRoom, changed = false, routeU = 0;
  const keys = new Set(), joy = { x: 0, y: 0 };
  const wallScale = CEIL_H / (WALL_H + 0.12);
  const yawTo = (x, z) => Math.atan2(-(x - P.x), -(z - P.z));

  /* markers: destination ring, route ribbon of chevrons, beam over the destination */
  const cyan = 0x00c8e8;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.05, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0, depthWrite: false }));
  ring.position.y = 0.06; ring.visible = false; scene.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9.6, 28, 1, true), new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  beam.visible = false; scene.add(beam);
  const chev = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,200,232,0.5)'; g.fillRect(0, 14, 128, 36);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.beginPath(); g.moveTo(40, 10); g.lineTo(80, 32); g.lineTo(40, 54); g.stroke();
    g.strokeStyle = '#00a9c4'; g.lineWidth = 7; g.beginPath(); g.moveTo(40, 10); g.lineTo(80, 32); g.lineTo(40, 54); g.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const route = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: chev, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  route.renderOrder = 5; route.visible = false; scene.add(route);
  function setRoute(path) {
    const pos = [], uv = [], idx = [], H = 0.42;   // narrower than the clearance every route keeps, so it never touches a wall or a door
    path = path.filter((q, i) => !i || Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) > 0.02);
    let u = 0;
    path.forEach(([x, z], i) => {
      const [ax, az] = path[Math.max(0, i - 1)], [bx, bz] = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * H, nz = ((bx - ax) / l) * H;
      if (i) { u += Math.hypot(x - ax, z - az) / 1.7; const b = i * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); }
      pos.push(x + nx, 0.07, z + nz, x - nx, 0.07, z - nz); uv.push(u, 1, u, 0);
    });
    if (path.length < 2) pos.length = uv.length = idx.length = 0;
    route.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    route.geometry = g; route.visible = pos.length > 0;
  }

  /* the cutaway closes: walls rise to the ceiling, ceiling tiles close over the rooms */
  function closeIn(k) {
    S.walls.scale.y = 1 + (wallScale - 1) * k;
    ceilK = k; T.ceiling.visible = k > 0.001;
    paintCeil(); changed = true;
  }
  function paintCeil() {   // with a trade on, the ceiling turns see-through so you can look up at the ducts and pipes
    const o = ceilK * (tradesOn() ? 0.12 : 1);
    for (const m of T.ceilMats) { m.opacity = o; m.depthWrite = o > 0.98; }
    changed = true;
  }

  function buildNav() {
    const boxes = [];
    for (const o of S.furn.children) {
      if (o.isInstancedMesh) continue;
      const b = new THREE.Box3().setFromObject(o);
      if (b.min.y < 3.4) boxes.push({ x0: b.min.x, z0: b.min.z, x1: b.max.x, z1: b.max.z });
    }
    initNav(boxes); navReady = true;
  }
  function applyCam() {
    camera.position.set(P.x, EYE + (bobOn && !reduce ? Math.sin(bob) * 0.07 : 0), P.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
  }
  function lookPoint() { return camera.position.clone().add(V(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(30)); }
  const _look = V(0, 0, 0);
  function camMove(toPos, toLook, toFov, dur, fromLook = lookPoint()) {
    const fp = camera.position.clone(), ff = camera.fov;
    return tween(reduce ? 1 : dur, (e) => {
      camera.position.lerpVectors(fp, toPos, e);
      _look.lerpVectors(fromLook, toLook, e); camera.lookAt(_look);
      camera.fov = ff + (toFov - ff) * e; camera.updateProjectionMatrix();
    }, easeIO);
  }

  /* enter / exit */
  async function enter() {
    if (active) return;
    active = true; driving = true; onMode('walk');
    if (!navReady) buildNav();
    controls.enabled = false;
    camera.near = 0.2;
    const fov = walkFov();
    if (reduce) {
      closeIn(1); S.setElevator(1, 1);
      Object.assign(P, { x: CAR[0], z: 8.6, yaw: Math.PI, pitch: -0.03 });
      camera.rotation.order = 'YXZ'; camera.fov = fov; camera.updateProjectionMatrix(); applyCam();
    } else {
      // glide down into the middle elevator car, facing its closed doors; the walls and ceiling close in on arrival
      S.setElevator(1, 0);
      const look = V(CAR[0], EYE - 0.3, 22);
      setTimeout(() => { if (active) tween(1300, closeIn, easeIO); }, 1700);
      await camMove(V(CAR[0], EYE, CAR[1]), look, fov, 2600);
      camera.rotation.order = 'YXZ';
      Object.assign(P, { x: CAR[0], z: CAR[1], yaw: Math.PI, pitch: -Math.atan2(EYE - look.y, look.z - CAR[1]) });
      applyCam();
    }
    renderer.shadowMap.needsUpdate = true;
    showUI(true);
    paintRoom(roomAt(P.x, P.z), true, 'You arrive by');
    if (!reduce) {
      await new Promise((r) => setTimeout(r, 650));
      if (!active) { driving = false; return; }
      await tween(1400, (e) => { S.setElevator(1, e); changed = true; }, easeIO);   // doors slide open onto the lobby
      renderer.shadowMap.needsUpdate = true;
    }
    driving = false;
    if (!reduce && active) walkTo(ARRIVE[0], ARRIVE[1], { speed: 4.5 });
  }
  async function exit() {
    if (!active || driving) return;
    driving = true; stopTour(); stopAuto(); endNav(); closeGo(); showUI(false); hideTag();
    const home = ctx.homePose(), look0 = lookPoint();
    if (!reduce) setTimeout(() => tween(1300, (e) => closeIn(1 - e), easeIO), 300);
    await camMove(home.pos, home.target, ctx.planFov(), 1900, look0);
    closeIn(0); S.setElevator(1, 0);
    camera.rotation.order = 'XYZ'; camera.near = 1; camera.updateProjectionMatrix();
    controls.target.copy(home.target); controls.enabled = true; controls.update();
    renderer.shadowMap.needsUpdate = true;
    active = false; driving = false; onMode('plan');
  }

  /* UI */
  const ui = ['#walkbar', '#minimap-wrap', '#room-label'];
  function showUI(v) {
    ui.forEach((s) => { $(s).hidden = !v; });
    if (!v) { $('#room-label').classList.add('off'); document.body.classList.remove('trades-open'); }
    curRoom = undefined; drawMap();
  }
  function paintRoom(r, force, kicker = '') {
    const id = r ? r.id : 'outside';
    if (id === curRoom && !force) return;
    curRoom = id;
    const el = $('#room-label');
    $('#rl-k').textContent = kicker || (r ? 'You are in' : 'Outside the suite');
    $('#rl-name').textContent = r ? r.name : 'Front entry';
    const set = r ? ROOM_TRADES[r.id] : null;
    $('#rl-chips').innerHTML = set ? TRADES.filter((t) => set.has(t.id)).map((t) => `<span><i style="background:${t.css}"></i>${t.name.split(' ')[0]}</span>`).join('') : '';
    el.classList.remove('off', 'pop'); void el.offsetWidth; el.classList.add('pop');
  }

  /* input: keys, drag to look, wheel, tap a part / click the floor, joystick */
  addEventListener('keydown', (e) => {
    if (!active || e.target.closest('input,textarea,select')) return;
    const k = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(k)) {
      if (k.startsWith('Arrow')) e.preventDefault();
      keys.add(k); return;
    }
    if (k === 'KeyT') toggleTour();
    else if (k === 'KeyG') toggleGo();
    else if (k === 'Escape') { stopTour(); stopAuto(); endNav(); closeGo(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const cv = renderer.domElement, ray = new THREE.Raycaster();
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (!active || driving) return;
    cv.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const k = e.pointerType === 'touch' ? 0.0065 : 0.0042, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) { stopTour(); hideTag(); }
    P.yaw += dx * k; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch + dy * k));
    applyCam(); changed = true;
  });
  cv.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || !active || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6 || performance.now() - d.t > 600) return;
    const r = cv.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = pickTrade(ray);
    if (hit) { showTag(hit); return; }
    hideTag();
    const fh = ray.intersectObjects([S.floors, S.paper], true)[0];
    if (fh) { stopTour(); walkTo(fh.point.x, fh.point.z); }
  });
  cv.addEventListener('wheel', (e) => {
    if (!active || driving) return;
    e.preventDefault(); stopTour(); auto = null;
    wheelV = Math.max(-14, Math.min(14, wheelV - e.deltaY * 0.03)); changed = true;
  }, { passive: false });
  const joyEl = $('#joy'), knob = $('#joy-knob');
  let joyId = null;
  function joyMove(e) {
    const r = joyEl.getBoundingClientRect(), R = r.width / 2, m = R * 0.62;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const d = Math.hypot(dx, dy);
    if (d > m) { dx *= m / d; dy *= m / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    joy.x = dx / m; joy.y = dy / m;
  }
  joyEl.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyMove(e); stopTour(); });
  joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);

  /* auto-walk along an A* path */
  function walkTo(x, z, { speed = 5, onArrive, onCancel } = {}) {
    const path = findPath(P.x, P.z, x, z);
    if (!path) { onCancel && onCancel(); return; }
    const [fx, fz] = path[path.length - 1];
    ring.position.set(fx, 0.06, fz); ring.material.opacity = 0.95; ring.scale.setScalar(1); ring.visible = true;
    auto = { path, i: 1, speed, onArrive, onCancel };
  }
  // the point this many feet further along a path from where you stand
  function ahead(path, i, feet) {
    let x = P.x, z = P.z;
    for (; i < path.length; i++) { const [a, b] = path[i], d = Math.hypot(a - x, b - z); if (d >= feet) return [x + ((a - x) / d) * feet, z + ((b - z) / d) * feet]; feet -= d; x = a; z = b; }
    return [x, z];
  }
  function stopAuto() { if (auto) { const a = auto; auto = null; a.onCancel && a.onCancel(); } }
  const walkToAsync = (x, z, speed) => new Promise((res) => walkTo(x, z, { speed, onArrive: () => res(true), onCancel: () => res(false) }));
  async function turnTo(x, z, dur) {
    const y0 = P.yaw, dy = angDiff(y0, yawTo(x, z)), p0 = P.pitch;
    await tween(reduce ? 1 : dur, (e) => { P.yaw = y0 + dy * e; P.pitch = p0 + (-0.05 - p0) * e; applyCam(); changed = true; }, easeIO);
  }

  function step(dt) {
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
    f += -joy.y; s += joy.x;
    const manual = Math.hypot(f, s) > 0.08 || Math.abs(wheelV) > 0.15;
    if (manual && (keys.size || joyId !== null)) { if (touring) stopTour(); else if (auto) stopAuto(); }
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let vx = 0, vz = 0;
    if (manual) {
      const sp = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 11 : 6.5, n = Math.max(1, Math.hypot(f, s));
      vx = ((fx * f + rx * s) / n) * sp + fx * wheelV; vz = ((fz * f + rz * s) / n) * sp + fz * wheelV;
    } else if (auto) {
      while (auto.i < auto.path.length - 1 && Math.hypot(auto.path[auto.i][0] - P.x, auto.path[auto.i][1] - P.z) < 0.35 && openLine(P.x, P.z, ...auto.path[auto.i + 1])) auto.i++;   // turn only once the way ahead is clear
      const [tx, tz] = auto.path[auto.i], dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
      if (d < (auto.i < auto.path.length - 1 ? 0.05 : 0.35)) {
        auto.i++;
        if (auto.i >= auto.path.length) { const a = auto; auto = null; a.onArrive && a.onArrive(); }
      } else {
        const sp = Math.min(auto.speed, (d + pathLen(auto.path.slice(auto.i))) * 2 + 1.2);   // an even pace, easing off only at the end
        const go = Math.min(sp, d / Math.max(dt, 1e-3));   // land on the turn, never overshoot it
        vx = (dx / d) * go; vz = (dz / d) * go;
        const [ax, az] = ahead(auto.path, auto.i, 3.5);   // look where the path is going, a step or two ahead
        if (Math.hypot(ax - P.x, az - P.z) > 0.4) P.yaw += angDiff(P.yaw, yawTo(ax, az)) * (1 - Math.exp(-dt * 3));
        P.pitch += (-0.04 - P.pitch) * (1 - Math.exp(-dt * 3));
      }
    }
    wheelV *= Math.exp(-dt * 5);
    if (Math.abs(wheelV) < 0.05) wheelV = 0;
    const ox = P.x, oz = P.z, nx = P.x + vx * dt, nz = P.z + vz * dt;
    if (!blocked(nx, P.z)) P.x = nx;          // walls and furniture block; slide along them
    if (!blocked(P.x, nz)) P.z = nz;
    const moving = Math.hypot(P.x - ox, P.z - oz) > 1e-4;
    if (auto && !manual) {   // caught on a corner: plan again from here rather than push against it
      auto.held = moving ? 0 : (auto.held || 0) + 1;
      if (auto.held > 6) { const g = auto.path[auto.path.length - 1], p = (auto.tries = (auto.tries || 0) + 1) < 5 && findPath(P.x, P.z, g[0], g[1]); auto.held = 0; if (p) { auto.path = p; auto.i = 1; } else stopAuto(); }
    }
    if (moving) bob += dt * Math.hypot(vx, vz) * 1.5;
    if (moving || auto) { applyCam(); changed = true; }
    paintRoom(roomAt(P.x, P.z));
  }

  /* room tour: every room for 4 s with a glass label */
  function paintTour() {
    $('#btn-tour').setAttribute('aria-pressed', String(touring));
    $('#tour-lbl').textContent = touring ? 'Stop tour' : 'Room tour';
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function runTour() {
    if (!active || driving) return;
    endNav(); closeGo(); hideTag();
    touring = true; paintTour();
    for (let k = 0; k < TOUR.length && touring; k++) {
      const r = roomById[TOUR[k]];
      const ok = await walkToAsync(r.spot[0], r.spot[1], 5.5);
      if (!ok || !touring) break;
      await turnTo(r.look[0], r.look[1], 800);
      if (!touring) break;
      paintRoom(r, true, `Room tour · stop ${k + 1} of ${TOUR.length}`);
      for (let t = 0; t < 40 && touring; t++) await sleep(100);
    }
    touring = false; paintTour();
    if (active) paintRoom(roomAt(P.x, P.z), true);
  }
  function stopTour() { if (touring) { touring = false; paintTour(); stopAuto(); } }
  function toggleTour() { if (touring) stopTour(); else runTour(); }
  $('#btn-tour').addEventListener('click', toggleTour);
  $('#btn-bob').addEventListener('click', () => {
    bobOn = !bobOn;
    $('#btn-bob').setAttribute('aria-pressed', String(bobOn));
    $('#bob-state').textContent = bobOn ? 'on' : 'off';
    applyCam(); changed = true;
  });
  $('#btn-trades-m').addEventListener('click', () => document.body.classList.toggle('trades-open'));

  /* go-to directions: arrows on the floor */
  const goMenu = $('#go-menu'), goList = $('#go-list');
  function openGo() {
    goList.innerHTML = '';
    for (const r of ROOMS.filter((x) => x.id !== 'corridor' && !x.base)) {
      const p = findPath(P.x, P.z, r.spot[0], r.spot[1]);
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<span>${r.name}</span><small>${p ? Math.round(pathLen(p)) + ' ft' : ''}</small>`;
      b.addEventListener('click', () => { closeGo(); startNav(r); });
      goList.appendChild(b);
    }
    goMenu.hidden = false; $('#btn-go').setAttribute('aria-expanded', 'true');
    goList.querySelector('button')?.focus();
  }
  function closeGo() { goMenu.hidden = true; $('#btn-go').setAttribute('aria-expanded', 'false'); }
  function toggleGo() { if (!active || driving) return; goMenu.hidden ? openGo() : closeGo(); }
  $('#btn-go').addEventListener('click', toggleGo);
  function startNav(r) {
    stopTour();
    nav = { room: r, lastX: 1e9, lastZ: 1e9, path: null };
    beam.position.set(r.spot[0], 4.8, r.spot[1]); beam.visible = true;
    $('#nav-name').textContent = r.name; $('#nav-card').hidden = false;
    navUpdate(true);
    if (nav?.path && nav.path.length > 1) {   // turn to face the first arrow, looking down at the floor
      const [tx, tz] = nav.path[1], y0 = P.yaw, dy = angDiff(y0, yawTo(tx, tz)), p0 = P.pitch;
      tween(reduce ? 1 : 800, (e) => { P.yaw = y0 + dy * e; P.pitch = p0 + (-0.32 - p0) * e; applyCam(); changed = true; }, easeIO);
    }
    changed = true;
  }
  function endNav() { nav = null; route.visible = false; beam.visible = false; $('#nav-card').hidden = true; changed = true; }
  function navUpdate(force) {
    if (!nav) return;
    if (!force && Math.hypot(P.x - nav.lastX, P.z - nav.lastZ) < 0.8) return;
    nav.lastX = P.x; nav.lastZ = P.z;
    const r = nav.room, here = roomAt(P.x, P.z), p = findPath(P.x, P.z, r.spot[0], r.spot[1]);
    if (!p) return;
    nav.path = p;
    const d = pathLen(p);
    if ((here && here.id === r.id && d < 6) || d < 1.5) {
      $('#nav-dist').textContent = 'You have arrived';
      route.visible = false;
      setTimeout(() => { if (nav && nav.room === r) endNav(); }, 1800);
      return;
    }
    setRoute(p);
    $('#nav-dist').textContent = `${Math.round(d)} ft · follow the arrows`;
  }
  $('#nav-go').addEventListener('click', () => {
    if (!nav) return;
    const r = nav.room;
    walkTo(r.spot[0], r.spot[1], { speed: 4, onArrive: () => turnTo(r.look[0], r.look[1], 700) });
  });
  $('#nav-end').addEventListener('click', endNav);
  function navArrow() {
    if (!nav || !nav.path || nav.path.length < 2) return;
    const [tx, tz] = ahead(nav.path, 1, 4);
    $('#nav-arrow').style.transform = `rotate(${(-angDiff(P.yaw, yawTo(tx, tz)) * 180) / Math.PI}deg)`;
  }

  /* glass mini-map: click a room to jump there */
  const mm = $('#minimap'), mx = mm.getContext('2d');
  const MB = { x0: -47, z0: -32, x1: 47, z1: 32 };
  function drawMap() {
    if ($('#minimap-wrap').hidden) return;
    const w = mm.clientWidth, h = mm.clientHeight, dpr = Math.min(2, devicePixelRatio);
    if (mm.width !== Math.round(w * dpr)) { mm.width = Math.round(w * dpr); mm.height = Math.round(h * dpr); }
    const sx = w / (MB.x1 - MB.x0), sz = h / (MB.z1 - MB.z0), X = (x) => (x - MB.x0) * sx, Z = (z) => (z - MB.z0) * sz;
    mx.setTransform(dpr, 0, 0, dpr, 0, 0); mx.clearRect(0, 0, w, h);
    mx.fillStyle = 'rgba(13,21,38,.16)'; mx.fillRect(X(-12), Z(-8), 24 * sx, 14 * sz);   // building core
    for (const r of ROOMS) for (const [a, b, c, e] of r.rects) {
      mx.fillStyle = curRoom === r.id ? 'rgba(0,200,232,.28)' : r.base ? '#dfe2e6' : r.id === 'corridor' ? '#f3f4f5' : '#ffffff';
      mx.fillRect(X(a), Z(b), (c - a) * sx, (e - b) * sz);
    }
    for (const wl of WALLS) {
      mx.strokeStyle = wl.kind === 'glass' || wl.kind === 'storefront' ? '#00a9c4' : '#1d2a44';
      mx.lineWidth = Math.max(1, wl.t * sx * 1.4);
      mx.beginPath(); mx.moveTo(X(wl.x1), Z(wl.z1)); mx.lineTo(X(wl.x2), Z(wl.z2)); mx.stroke();
    }
    if (w > 150) {
      mx.fillStyle = 'rgba(13,21,38,.62)'; mx.font = '600 7.5px Inter, sans-serif'; mx.textAlign = 'center';
      const short = { menrr: 'Men', womenrr: 'Women', it: 'IT', conference: 'Conference', break: 'Break', reception: 'Reception', open: 'Open Office', lounge: 'Lounge', office1: 'Off. 1', office2: 'Off. 2', office3: 'Off. 3', lobby: 'Lobby', team: 'Team', elevator: 'Lifts', mech1: 'AHU 1', mech2: 'AHU 2', mech3: 'AHU 3' };
      for (const r of ROOMS) {
        if (r.id === 'corridor' || r.id === 'stair') continue;
        const [a, b, c, e] = r.rects[0];
        mx.fillText(short[r.id] || r.name, X((a + c) / 2), Z((b + e) / 2) + 3);
      }
    }
    if (nav && nav.path && route.visible) {
      mx.strokeStyle = '#00c8e8'; mx.lineWidth = 2.2; mx.setLineDash([3, 2]);
      mx.beginPath(); nav.path.forEach(([x, z], i) => (i ? mx.lineTo(X(x), Z(z)) : mx.moveTo(X(x), Z(z)))); mx.stroke(); mx.setLineDash([]);
    }
    const px = X(P.x), pz = Z(P.z), a = -P.yaw - Math.PI / 2;
    mx.fillStyle = 'rgba(0,200,232,.3)';
    mx.beginPath(); mx.moveTo(px, pz); mx.arc(px, pz, 18, a - 0.6, a + 0.6); mx.closePath(); mx.fill();
    mx.fillStyle = '#0d1526'; mx.beginPath(); mx.arc(px, pz, 4.2, 0, 7); mx.fill();
    mx.fillStyle = '#00c8e8'; mx.beginPath(); mx.arc(px, pz, 2.6, 0, 7); mx.fill();
  }
  mm.addEventListener('click', (e) => {
    if (!active || driving) return;
    const r = mm.getBoundingClientRect();
    const x = MB.x0 + ((e.clientX - r.left) / r.width) * (MB.x1 - MB.x0), z = MB.z0 + ((e.clientY - r.top) / r.height) * (MB.z1 - MB.z0);
    const room = roomAt(x, z);
    if (room && room.id !== 'stair') jump(room.spot, room.look);
  });
  function jump([x, z], [lx, lz]) {
    stopTour(); stopAuto(); hideTag();
    const fl = $('#flash'); fl.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => fl.classList.remove('on')));
    [P.x, P.z] = nearestFree(x, z); P.yaw = yawTo(lx, lz); P.pitch = -0.04;
    applyCam(); paintRoom(roomAt(P.x, P.z), true); navUpdate(true); changed = true;
  }

  /* per frame: returns true when the view changed and needs a new render */
  let mapT = 0;
  function update(dt, now) {
    if (!active || driving) return false;
    step(dt);
    navUpdate(false); navArrow();
    if (beam.visible) {   // fade the destination beam as you reach it, so it never tints the room you walk into
      const k = Math.min(1, Math.max(0, (Math.hypot(beam.position.x - P.x, beam.position.z - P.z) - 2) / 8));
      if (Math.abs(beam.material.opacity - 0.16 * k) > 0.002) { beam.material.opacity = 0.16 * k; changed = true; }
    }
    if (route.visible) { routeU = (routeU + dt * 0.32) % 1; chev.offset.x = -routeU; changed = true; }
    if (ring.visible) {
      ring.material.opacity *= Math.exp(-dt * (auto ? 0.4 : 3));
      ring.scale.setScalar(1 + (1 - ring.material.opacity) * 0.6);
      if (ring.material.opacity < 0.02) ring.visible = false;
      changed = true;
    }
    if (changed && now - mapT > 60) { drawMap(); mapT = now; }
    const c = changed; changed = false;
    return c;
  }

  return {
    enter, exit, update, paintCeil, jump, runTour, startNav: (id) => startNav(roomById[id]),
    get active() { return active; }, get busy() { return driving; }, get P() { return P; },
    fov: walkFov,
  };
}
