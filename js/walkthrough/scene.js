// Builds the sample dollhouse: blueprint sheet, slab, floors, plan lines, cutaway walls, instanced furniture and CC0 models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WALL_H, SUITE, WALLS, ROOMS, PIECES, RISE_ORDER, ELEVATORS } from './layout.js';
import { PAPER_SIZE } from './materials.js';

const GEO = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 28) };
const rboxCache = {};
function rbox(sx, sy, sz) {
  const k = [sx, sy, sz].map((v) => v.toFixed(2)).join('x');
  if (!rboxCache[k]) rboxCache[k] = new RoundedBoxGeometry(sx, sy, sz, 3, Math.min(0.09, Math.min(sx, sy, sz) * 0.42));
  return rboxCache[k];
}
const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));

export function buildSuite(scene, M, models, { mobile }) {
  const root = new THREE.Group(); scene.add(root);
  const shadows = true;

  /* blueprint sheet + slab */
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(PAPER_SIZE, PAPER_SIZE).rotateX(-Math.PI / 2), M.paper);
  paper.position.y = -0.62; paper.receiveShadow = true; root.add(paper);
  const W = SUITE.x1 - SUITE.x0, D = SUITE.z1 - SUITE.z0;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(W + 1.6, 0.6, D + 1.6, 2, 0.12), M.slab);
  slab.position.y = -0.3; slab.receiveShadow = true; slab.castShadow = true; root.add(slab);

  /* room floors */
  const floors = new THREE.Group(); root.add(floors);
  for (const r of ROOMS) for (const [a, b, c, d] of r.rects) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(c - a, d - b).rotateX(-Math.PI / 2), M.floor(r.floor, c - a, d - b));
    m.position.set((a + c) / 2, 0.004 + (r.id === 'corridor' ? 0 : 0.003), (b + d) / 2); m.receiveShadow = true; floors.add(m);
  }

  /* plan lines (drawn first, before the walls rise) */
  const lp = [];
  for (const w of WALLS) {
    const along = w.z1 === w.z2, o = w.t / 2;
    const q = along ? [[w.x1, w.z1 - o], [w.x2, w.z1 - o], [w.x2, w.z1 + o], [w.x1, w.z1 + o]] : [[w.x1 - o, w.z1], [w.x1 + o, w.z1], [w.x1 + o, w.z2], [w.x1 - o, w.z2]];
    for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; lp.push(p[0], 0.03, p[1], n[0], 0.03, n[1]); }
  }
  const planLines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)), M.planLine);
  planLines.userData.count = lp.length / 3; root.add(planLines);

  /* cutaway walls */
  const walls = new THREE.Group(); root.add(walls);
  const L = {};   // "group|material" -> list of {c, d}; groups: shell (existing building), int (new drywall), glass (glass fronts)
  let grp = 'shell';
  const add = (mat, c, d) => (L[grp + '|' + mat] = L[grp + '|' + mat] || []).push({ c, d });
  for (const w of WALLS) {
    grp = w.kind === 'int' ? 'int' : w.kind === 'glass' ? 'glass' : 'shell';
    const along = w.z1 === w.z2, len = along ? w.x2 - w.x1 : w.z2 - w.z1;
    const mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2, t = w.t;
    const box = (mat, y0, y1, th = t, off = 0, l = len, at = 0.5) => {
      const s = along ? w.x1 + len * at : w.z1 + len * at;
      add(mat, along ? [s, (y0 + y1) / 2, mz + off] : [mx + off, (y0 + y1) / 2, s], along ? [l, y1 - y0, th] : [th, y1 - y0, l]);
    };
    const out = along ? (w.z1 <= SUITE.z0 ? -1 : w.z1 >= SUITE.z1 ? 1 : 0) : (w.x1 <= SUITE.x0 ? -1 : w.x1 >= SUITE.x1 ? 1 : 0);
    const mullions = (every, y0, y1, th, mat = 'cap', wd = 0.16) => {
      const n = Math.max(1, Math.round(len / every));
      for (let k = 0; k <= n; k++) box(mat, y0, y1, th, 0, wd, k / n);
    };
    if (w.kind === 'int' || w.kind === 'ext' || w.kind === 'core') {
      box(w.kind === 'core' ? 'coreWall' : 'wall', 0, WALL_H);
      if (out) box('wallOut', 0, WALL_H, 0.06, out * (t / 2 + 0.03));
      box('cap', WALL_H, WALL_H + 0.12, t + 0.06);
    } else if (w.kind === 'window') {
      box('wall', 0, 2.6); box('wall', 8.3, WALL_H);
      box('wallOut', 0, 2.6, 0.06, out * (t / 2 + 0.03)); box('wallOut', 8.3, WALL_H, 0.06, out * (t / 2 + 0.03));
      box('glass', 2.6, 8.3, 0.08); box('cap', 2.56, 2.66, t + 0.1);
      mullions(5, 2.6, 8.3, t * 0.55);
      box('cap', WALL_H, WALL_H + 0.12, t + 0.06);
    } else if (w.kind === 'storefront') {
      box('cap', 0, 0.45, t); box('glass', 0.45, 8.5, 0.1); box('cap', 8.5, WALL_H + 0.12, t);
      mullions(6, 0.45, 8.5, t * 0.8, 'cap', 0.2);
    } else if (w.kind === 'glass') {
      box('cap', 0, 0.3, t + 0.04); box('glass', 0.3, WALL_H - 0.25, 0.06); box('cap', WALL_H - 0.25, WALL_H + 0.05, t + 0.04);
      mullions(5, 0.3, WALL_H - 0.25, t, 'cap', 0.1);
    }
  }
  for (const [key, list] of Object.entries(L)) {
    const [g, mat] = key.split('|');
    const im = new THREE.InstancedMesh(GEO.box, M[mat], list.length);
    im.userData.grp = g;   // core walls belong to the shell (existing building)
    list.forEach((p, i) => im.setMatrixAt(i, M4(...p.c, ...p.d)));
    im.castShadow = shadows && mat !== 'glass'; im.receiveShadow = mat !== 'glass';
    if (mat === 'glass') im.renderOrder = 2;
    walls.add(im);
  }

  /* building core details: elevator doors (they slide open in Walk It), frames, floor indicators, call buttons, car
     finishes, switchback stairs and the stair doors on the corridor. Lives in the walls group so it rises and closes with the walls. */
  const core = new THREE.Group(); core.userData.grp = 'shell'; walls.add(core);
  const part = (mat, c, d) => { const m = new THREE.Mesh(GEO.box, M[mat]); m.position.set(...c); m.scale.set(...d); m.castShadow = true; m.receiveShadow = true; core.add(m); return m; };
  const leaves = ELEVATORS.map((x) => {
    part('cap', [x - 1.92, 3.65, 6.42], [0.22, 7.3, 0.12]); part('cap', [x + 1.92, 3.65, 6.42], [0.22, 7.3, 0.12]); part('cap', [x, 7.4, 6.42], [4.06, 0.2, 0.12]);
    part('black', [x, 7.95, 6.42], [1.3, 0.42, 0.08]); part('cyan', [x, 7.95, 6.47], [0.7, 0.12, 0.02]);   // floor indicator
    part('steel', [x, 0.04, 6.0], [3.5, 0.08, 0.75]);   // sill
    part('oak', [x, 4.1, -0.27], [5.5, 6.6, 0.06]); part('steel', [x, 3.1, -0.17], [5.2, 0.12, 0.14]);   // car: wood back panel + handrail
    for (const sx of [-1, 1]) part('steel', [x + sx * 2.78, 3.1, 2.8], [0.14, 0.12, 5.2]);
    return [part('steel', [x - 0.875, 3.5, 6.0], [1.74, 7, 0.1]), part('steel', [x + 0.875, 3.5, 6.0], [1.74, 7, 0.1])];
  });
  for (const x of [-3, 3]) { part('steel', [x, 3.6, 6.42], [0.36, 0.7, 0.06]); part('cyan', [x, 3.75, 6.46], [0.1, 0.1, 0.02]); part('cyan', [x, 3.45, 6.46], [0.1, 0.1, 0.02]); }
  function setElevator(i, v) {   // v: 0 closed, 1 open (leaves slide into the wall pockets)
    const x = ELEVATORS[i], [l, r] = leaves[i];
    l.position.x = x - 0.875 - 1.75 * v; r.position.x = x + 0.875 + 1.75 * v;
  }
  for (const sgn of [-1, 1]) {   // stairs: two flights with a half landing; stair B is the mirror of stair A
    const X = (x) => sgn * x;
    for (let k = 0; k < 6; k++) {
      part('steel', [X(-10.9 + k * 0.92), (k + 1) * 0.31, -5.95], [0.92, (k + 1) * 0.62, 3.2]);
      part('steel', [X(-5.86 - k * 0.92), 4.34 + (k + 1) * 0.31, -2.3], [0.92, (k + 1) * 0.62 + 0.4, 3.0]);
    }
    part('steel', [X(-4.3), 2.17, -4.15], [2.4, 4.34, 6.95]);   // landing
    part('cap', [X(-8.2), 4.6, -4.1], [6.2, 0.1, 0.12]); part('cap', [X(-8.2), 2.4, -4.1], [0.1, 4.6, 0.1]);
    part('cap', [X(-8), 3.6, -8.39], [3.3, 7.2, 0.03]); part('steel', [X(-8), 3.5, -8.44], [3, 7, 0.06]); part('metal', [X(-8), 3.4, -8.5], [2.4, 0.16, 0.12]);   // stair door + push bar
  }

  /* furniture: procedural parts instanced by (shape, size, material); models cloned */
  const furn = new THREE.Group(); root.add(furn);
  const equip = new THREE.Group(); root.add(equip);   // mech-room equipment (the AHUs): moves with the HVAC layer in stack view
  const buckets = {};
  const pieces = PIECES.map((p) => {
    const base = M4(p.x, 0, p.z, 1, 1, 1, p.ry);
    const rec = { room: p.room, door: !!p.door, top: 1, slots: [], obj: null, t0: 0 }, eq = p.room.startsWith('mech') ? 'eq|' : '';
    if (p.parts) {
      let top = 0;
      for (const [shape, mat, x, y, z, sx, sy, sz] of p.parts) {
        top = Math.max(top, y + sy / 2);
        let k, local;
        if (shape === 'rbox') { k = `${eq}r${sx.toFixed(2)}x${sy.toFixed(2)}x${sz.toFixed(2)}|${mat}`; local = M4(x, y, z); }
        else { k = `${eq}${shape}|${mat}`; local = M4(x, y, z, sx, sy, sz); }
        const b = (buckets[k] = buckets[k] || { geo: shape === 'rbox' ? rbox(sx, sy, sz) : GEO[shape], mat, list: [], eq: !!eq });
        const m = base.clone().multiply(local);
        b.list.push(m); rec.slots.push({ k, i: b.list.length - 1, m });
      }
      rec.top = top;
    } else if (p.model && models[p.model]) {
      const src = models[p.model];
      const o = src.clone(true);
      o.traverse((n) => {
        if (!n.isMesh) return;
        n.castShadow = !(mobile && p.model.startsWith('potted')); n.receiveShadow = true;
        if (p.tint !== undefined) { n.material = n.material.clone(); n.material.map = null; n.material.color.set(p.tint); n.material.needsUpdate = true; }
      });
      o.scale.setScalar(p.s); o.rotation.y = p.ry; o.position.set(p.x, p.y || 0, p.z);
      o.userData.y0 = p.y || 0;
      furn.add(o);
      const bb = new THREE.Box3().setFromObject(o);
      rec.obj = o; rec.top = Math.max(0.5, bb.max.y);
    }
    return rec;
  });
  const meshes = {};
  for (const [k, b] of Object.entries(buckets)) {
    const im = new THREE.InstancedMesh(b.geo, M[b.mat], b.list.length);
    b.list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = shadows && b.mat !== 'glass'; im.receiveShadow = true;
    if (b.mat === 'glass') im.renderOrder = 2;
    (b.eq ? equip : furn).add(im); meshes[k] = im;
  }
  let s = 5;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  pieces.forEach((p) => { p.t0 = Math.max(0, RISE_ORDER.indexOf(p.room)) * 0.17 + rnd() * 0.35; });
  const riseDur = 0.7, riseTotal = Math.max(...pieces.map((p) => p.t0)) + riseDur;
  const _t = new THREE.Matrix4();
  // which: undefined = everything, 'door' = door leaves only, 'furn' = furniture only (the build timeline moves them separately)
  function setRise(t, which) {
    for (const p of pieces) {
      if (which && (which === 'door') !== p.door) continue;
      const k = Math.min(1, Math.max(0, (t - p.t0) / riseDur));
      const e = k === 1 ? 1 : 1 - Math.pow(1 - k, 3) * (1 + 2.2 * k * (1 - k));   // soft ease with a hint of settle
      const dy = -(p.top + 0.3) * (1 - e);
      if (p.obj) { p.obj.position.y = p.obj.userData.y0 + dy; p.obj.visible = k > 0; }
      else for (const sl of p.slots) { _t.makeTranslation(0, dy, 0).multiply(sl.m); meshes[sl.k].setMatrixAt(sl.i, _t); }
    }
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
  }

  return { root, walls, planLines, setRise, riseTotal, slab, paper, floors, furn, equip, setElevator };
}
