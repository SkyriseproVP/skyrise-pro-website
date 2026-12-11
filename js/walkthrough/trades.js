// Trade geometry for the sample suite: Revit-style pipes (straight runs, curved elbows, couplings), rectangular ducts,
// conduit, fixtures. One merged mesh per (trade, finish). Each vertex carries `reveal` (0..1, flowing out from the
// trade's source: panel, riser, rooftop unit) and `itemId` (for tap-to-tag). A uniform draws the trade in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRADES, ITEMS, FIX, DIFFUSERS } from './tradeData.js';
import { ROOMS, CEIL_H } from './layout.js';

const UP = new THREE.Vector3(0, 1, 0);
const THICK = { plumbing: 1.6, fire: 1.4, lighting: 1.8, power: 1.7, hvac: 1, partitions: 1 };   // read clearly from plan distance
const SOURCES = { plumbing: [44.4, -13.2], fire: [44.4, 2.6], lighting: [33.35, -11], power: [33.35, -1.6], partitions: [16, 30], hvac: [20, -5] };

function revealMaterial(params, front) {
  const m = new THREE.MeshPhysicalMaterial(params);
  const u = { uProg: { value: 0 }, uSel: { value: -1 }, uFront: { value: new THREE.Color(front) } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float reveal;\nattribute float itemId;\nvarying float vRev;\nvarying float vItem;\n'
      + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRev = reveal; vItem = itemId;');
    sh.fragmentShader = 'uniform float uProg;\nuniform float uSel;\nuniform vec3 uFront;\nvarying float vRev;\nvarying float vItem;\n'
      + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vRev > uProg) discard;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float edge = (1.0 - smoothstep(0.0, 0.045, uProg - vRev)) * step(uProg, 0.999);
          totalEmissiveRadiance += uFront * edge * 1.8;
          if (abs(vItem - uSel) < 0.5) totalEmissiveRadiance += diffuseColor.rgb * 0.55 + vec3(0.0, 0.42, 0.5);`);
  };
  m.customProgramCacheKey = () => 'reveal-v1';
  return m;
}

function stamp(g, rv, id) {
  const n = g.attributes.position.count;
  if (typeof rv === 'number') rv = new Float32Array(n).fill(rv);
  g.setAttribute('reveal', new THREE.BufferAttribute(rv, 1));
  g.setAttribute('itemId', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1));
  return g;
}
const radialFor = (r) => (r >= 0.15 ? 18 : r >= 0.06 ? 12 : 7);

// a run of pipe/duct/conduit: straight lengths, a curved elbow at every turn, couplings either side of each elbow
function pathGeos(prim, r0, r1, id, out, k = 1) {
  const P = prim.pts.map((p) => new THREE.Vector3(...p)), r = prim.r * k, radial = radialFor(r);
  const segs = [];
  let total = 0;
  for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); if (l > 1e-4) { segs.push({ A: P[i], B: P[i + 1], l, cum: total }); total += l; } }
  if (!segs.length) return;
  const trimA = segs.map(() => 0), trimB = segs.map(() => 0);
  for (let i = 0; i < segs.length - 1; i++) {
    const a = segs[i].B.clone().sub(segs[i].A).normalize(), b = segs[i + 1].B.clone().sub(segs[i + 1].A).normalize();
    const th = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
    if (th < 0.02) continue;
    const t = Math.min(prim.bend * k * Math.tan(th / 2), segs[i].l * 0.45, segs[i + 1].l * 0.45);
    trimB[i] = t; trimA[i + 1] = t;
    const c = segs[i].B, p0 = c.clone().addScaledVector(a, -t), p1 = c.clone().addScaledVector(b, t);
    const rv = r0 + (r1 - r0) * (segs[i].cum + segs[i].l) / total;
    out.push(stamp(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, c.clone(), p1), r > 0.15 ? 10 : 7, r, radial, false), rv, id));
    if (r >= 0.05) for (const [p, d] of [[p0, a], [p1, b]]) {
      const len = Math.max(r * 0.75, 0.07), g = new THREE.CylinderGeometry(r * 1.2, r * 1.2, len, radial);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)); g.translate(p.x, p.y, p.z);
      out.push(stamp(g, rv, id));
    }
  }
  segs.forEach((s, i) => {
    const dir = s.B.clone().sub(s.A).normalize(), s0 = trimA[i], L = s.l - trimA[i] - trimB[i];
    if (L < 1e-3) return;
    const g = new THREE.CylinderGeometry(r, r, L, radial, 1, false);
    g.translate(0, L / 2, 0);
    const pos = g.attributes.position, rv = new Float32Array(pos.count);
    for (let k = 0; k < pos.count; k++) rv[k] = r0 + (r1 - r0) * (s.cum + s0 + pos.getY(k)) / total;
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
    const st = s.A.clone().addScaledVector(dir, s0); g.translate(st.x, st.y, st.z);
    out.push(stamp(g, rv, id));
  });
}

function ceilingTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f3f3f1'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
  x.fillStyle = '#d5d7d9'; x.fillRect(0, 0, 128, 3); x.fillRect(0, 0, 3, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildTrades(scene, S) {
  const groups = {}, mats = {}, meshes = [], items = {};
  for (const tr of TRADES) {
    const g = new THREE.Group(); g.name = tr.id; g.visible = false; S.root.add(g); groups[tr.id] = g;
    const list = ITEMS[tr.id], src = SOURCES[tr.id];
    const first = (it) => { const p = it.prims[0]; const c = p.c || p.pts[0]; return Math.hypot(c[0] - src[0], c[2] - src[1]); };
    const order = list.map((it, i) => ({ i, d: first(it) })).sort((a, b) => a.d - b.d);
    const rank = new Map(order.map((o, k) => [o.i, k]));
    const byMat = { main: [], alt: [], neutral: [], lens: [] };
    list.forEach((it, i) => {
      const k = rank.get(i), N = Math.max(1, list.length - 1);
      const r0 = 0.8 * (k / N), r1 = r0 + 0.2, np = it.prims.length;
      it.prims.forEach((p, j) => {
        const a = r0 + (r1 - r0) * (j / np), b = r0 + (r1 - r0) * ((j + 1) / np), out = byMat[p.mat];
        if (p.t === 'path') pathGeos(p, a, b, i, out, p.mat === 'neutral' ? 1 : THICK[tr.id]);
        else if (p.t === 'box') { const gg = new THREE.BoxGeometry(...p.d); gg.translate(...p.c); out.push(stamp(gg, a, i)); }
        else { const gg = new THREE.CylinderGeometry(p.r, p.r, p.h, radialFor(p.r)); gg.translate(...p.c); out.push(stamp(gg, a, i)); }
      });
    });
    items[tr.id] = list;
    const isLight = tr.id === 'lighting', black = tr.id === 'partitions';
    const front = tr.id === 'partitions' ? 0x00c8e8 : 0xffffff;
    mats[tr.id] = {
      main: revealMaterial({ color: tr.color, roughness: black ? 0.65 : 0.38, metalness: black ? 0 : 0.12, clearcoat: black ? 0 : 0.5, clearcoatRoughness: 0.28 }, front),
      alt: revealMaterial({ color: tr.alt, roughness: 0.45, metalness: 0.15, clearcoat: 0.3, clearcoatRoughness: 0.35 }, front),
      neutral: revealMaterial({ color: 0x8d949b, roughness: 0.4, metalness: 0.65 }, front),
      lens: revealMaterial({ color: 0xffffff, roughness: 0.55, emissive: isLight ? 0xfff2d2 : 0x000000, emissiveIntensity: isLight ? 1.25 : 0 }, front),
    };
    for (const [k, geos] of Object.entries(byMat)) {
      if (!geos.length) continue;
      const m = new THREE.Mesh(mergeGeometries(geos), mats[tr.id][k]);
      geos.forEach((x) => x.dispose());
      m.userData.trade = tr.id; m.frustumCulled = false;
      g.add(m); meshes.push(m);
    }
  }

  /* suspended acoustic ceiling, 2x2 grid (stack view now, walk mode later); gypsum in the restrooms */
  const ceiling = new THREE.Group(); ceiling.visible = false; S.root.add(ceiling);
  const act = new THREE.MeshStandardMaterial({ map: ceilingTexture(), roughness: 0.92, side: THREE.DoubleSide, transparent: true });
  const gyp = new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.9, side: THREE.DoubleSide, transparent: true });
  for (const r of ROOMS) for (const [a, b, c, d] of r.rects) {
    const geo = new THREE.PlaneGeometry(c - a, d - b).rotateX(Math.PI / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (c - a) / 2, uv.getY(i) * (d - b) / 2);
    const m = new THREE.Mesh(geo, r.floor === 'tile' ? gyp : act);
    m.position.set((a + c) / 2, CEIL_H, (b + d) / 2); m.receiveShadow = true;
    ceiling.add(m);
  }

  /* what you see in the ceiling while walking: lit fixtures and supply diffusers (hidden while their trade is on) */
  const M4 = (c, d) => new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion(), new THREE.Vector3(...d));
  const inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, M4(...x))); return m; };
  const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
  const lens = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 1.15, roughness: 0.5 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe4e6e8, roughness: 0.45, metalness: 0.25 });
  const body = new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.5, metalness: 0.4 });
  const grille = new THREE.MeshStandardMaterial({ color: 0xc3c7cc, roughness: 0.7 });
  const L = { trimB: [], lensB: [], trimC: [], lensC: [], body: [], cable: [] };
  for (const f of FIX) {
    if (f.kind === 'troffer') { L.trimB.push([[f.x, 9.975, f.z], [2.1, 0.05, 4.1]]); L.lensB.push([[f.x, 9.95, f.z], [1.8, 0.02, 3.8]]); }
    else if (f.kind === 'down') { L.trimC.push([[f.x, 9.98, f.z], [0.9, 0.04, 0.9]]); L.lensC.push([[f.x, 9.955, f.z], [0.62, 0.02, 0.62]]); }
    else if (f.kind === 'strip') { L.trimB.push([[f.x, 9.9, f.z], [0.5, 0.2, 4.2]]); L.lensB.push([[f.x, 9.79, f.z], [0.3, 0.02, 4]]); }
    else {
      const w = f.kind === 'linear' ? 14 : 12;
      L.body.push([[f.x, 8.3, f.z], [w, 0.3, 0.5]]); L.lensB.push([[f.x, 8.14, f.z], [w - 0.2, 0.02, 0.34]]);
      for (const o of [-4, 4]) L.cable.push([[f.x + o, 9.22, f.z], [0.03, 1.6, 0.03]]);
    }
  }
  const ceilLights = new THREE.Group(), ceilDiff = new THREE.Group();
  ceilLights.add(inst(BOX, trim, L.trimB), inst(BOX, lens, L.lensB), inst(CYL, trim, L.trimC), inst(CYL, lens, L.lensC), inst(BOX, body, L.body), inst(BOX, body, L.cable));
  ceilDiff.add(inst(BOX, trim, DIFFUSERS.map(([x, z]) => [[x, 9.98, z], [2, 0.04, 2]])), inst(BOX, grille, DIFFUSERS.map(([x, z]) => [[x, 9.965, z], [1.35, 0.03, 1.35]])));
  ceiling.add(ceilLights, ceilDiff);
  const syncStatic = () => { ceilLights.visible = !groups.lighting.visible; ceilDiff.visible = !groups.hvac.visible; };

  const setProgress = (id, v) => { for (const m of Object.values(mats[id])) m.userData.u.uProg.value = v; };
  const select = (id, i) => { for (const t of TRADES) for (const m of Object.values(mats[t.id])) m.userData.u.uSel.value = t.id === id ? i : -1; };
  const pick = (raycaster) => {
    const vis = meshes.filter((m) => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return mats[m.userData.trade].main.userData.u.uProg.value > 0.99; });
    const hit = raycaster.intersectObjects(vis, false)[0];
    if (!hit) return null;
    const id = hit.object.userData.trade, i = hit.object.geometry.attributes.itemId.getX(hit.face.a);
    return { trade: id, index: i, item: items[id][i], point: hit.point };
  };
  return { groups, mats, setProgress, select, pick, ceiling, ceilMats: [act, gyp], syncStatic };
}
