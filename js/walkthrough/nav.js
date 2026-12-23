// Walkable grid for Walk It mode: walls and furniture block, door and elevator openings stay open, the stairs and
// shaft in the core are closed off. A* with string-pulling for click-to-walk, the room tour and go-to directions.
import { WALLS, SUITE, PIECES, NOWALK } from './layout.js';

const CELL = 0.5, X0 = -48, Z0 = -33, NX = 192, NZ = 162;
const R_WALL = 0.9, R_NEAR = 1.6, R_FURN = 0.42;   // hard limit keeps 3 ft passages open; paths prefer the middle, up to R_NEAR clear
const grid = new Uint8Array(NX * NZ).fill(1);
const clear = new Float32Array(NX * NZ);   // feet to the closest wall, glass or open door leaf, counted up to R_NEAR
const ix = (x) => Math.floor((x - X0) / CELL), iz = (z) => Math.floor((z - Z0) / CELL);
const cx = (i) => X0 + (i + 0.5) * CELL, cz = (j) => Z0 + (j + 0.5) * CELL;
// a cell is set when its centre lies inside the rectangle (rounding outward would seal 3 ft passages between wall ends)
const ci0 = (x) => Math.ceil((x - X0) / CELL - 0.5), ci1 = (x) => Math.floor((x - X0) / CELL - 0.5);
const cj0 = (z) => Math.ceil((z - Z0) / CELL - 0.5), cj1 = (z) => Math.floor((z - Z0) / CELL - 0.5);
function fill(x0, z0, x1, z1, v) {
  for (let j = Math.max(0, cj0(z0)); j <= Math.min(NZ - 1, cj1(z1)); j++)
    for (let i = Math.max(0, ci0(x0)); i <= Math.min(NX - 1, ci1(x1)); i++) grid[j * NX + i] = v;
}

// clearance around a wall or an open door leaf: cells within `hard` feet of it are closed, the rest remember how far it is
function edge(x1, z1, x2, z2, half, hard) {
  const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz || 1e-6, R = half + R_NEAR;
  for (let j = Math.max(0, iz(Math.min(z1, z2) - R)); j <= Math.min(NZ - 1, iz(Math.max(z1, z2) + R)); j++)
    for (let i = Math.max(0, ix(Math.min(x1, x2) - R)); i <= Math.min(NX - 1, ix(Math.max(x1, x2) + R)); i++) {
      const x = cx(i), z = cz(j), t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l2)), d = Math.hypot(x - x1 - t * dx, z - z1 - t * dz) - half, n = j * NX + i;
      if (d < hard) grid[n] = 1; if (d < clear[n]) clear[n] = Math.max(0, d);
    }
}
// modelBoxes: [{x0, z0, x1, z1}] world footprints of the CC0 furniture models (measured from the scene)
export function initNav(modelBoxes = []) {
  grid.fill(1); clear.fill(R_NEAR);
  fill(SUITE.x0, SUITE.z0, SUITE.x1, SUITE.z1, 0);
  for (const w of WALLS) {
    const along = w.z1 === w.z2, h = w.t / 2 + R_WALL;
    edge(w.x1, w.z1, w.x2, w.z2, w.t / 2, 0);
    fill(Math.min(w.x1, w.x2) - (along ? 0 : h), Math.min(w.z1, w.z2) - (along ? h : 0),
      Math.max(w.x1, w.x2) + (along ? 0 : h), Math.max(w.z1, w.z2) + (along ? h : 0), 1);
  }
  fill(-60, SUITE.z1 - 0.6, 60, 60, 1);
  for (const [a, b, c, d] of NOWALK) fill(a, b, c, d, 1);
  fill(SUITE.x0 - 10, SUITE.z0 - 10, SUITE.x0 + 0.6, SUITE.z1 + 0.2, 1); fill(SUITE.x1 - 0.6, SUITE.z0 - 10, SUITE.x1 + 10, SUITE.z1 + 0.2, 1);
  fill(SUITE.x0 - 10, SUITE.z0 - 10, SUITE.x1 + 10, SUITE.z0 + 0.6, 1);
  for (const p of PIECES) if (p.door) {   // doors stand open: walk round the leaf, never through it
    const [, , , , , sx, , sz] = p.parts[0];
    if (sx > sz) edge(p.x - sx / 2, p.z, p.x + sx / 2, p.z, sz / 2, 0.6); else edge(p.x, p.z - sz / 2, p.x, p.z + sz / 2, sx / 2, 0.6);
  }
  for (const p of PIECES) {
    if (!p.parts || p.door) continue;
    const c = Math.cos(p.ry), s = Math.sin(p.ry);
    for (const [, , px, py, pz, sx, sy, sz] of p.parts) {
      if (py + sy / 2 < 0.25 || py - sy / 2 > 3.4) continue;   // rugs and anything above waist height don't block
      let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
      for (const [dx, dz] of [[-sx / 2, -sz / 2], [sx / 2, -sz / 2], [sx / 2, sz / 2], [-sx / 2, sz / 2]]) {
        const lx = px + dx, lz = pz + dz, wx = p.x + lx * c + lz * s, wz = p.z - lx * s + lz * c;
        mnx = Math.min(mnx, wx); mxx = Math.max(mxx, wx); mnz = Math.min(mnz, wz); mxz = Math.max(mxz, wz);
      }
      fill(mnx - R_FURN, mnz - R_FURN, mxx + R_FURN, mxz + R_FURN, 1);
    }
  }
  for (const b of modelBoxes) fill(b.x0 - R_FURN, b.z0 - R_FURN, b.x1 + R_FURN, b.z1 + R_FURN, 1);
}

export function blocked(x, z) {
  const i = ix(x), j = iz(z);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return true;
  return grid[j * NX + i] === 1;
}
export function nearestFree(x, z) {
  if (!blocked(x, z)) return [x, z];
  for (let r = 1; r < 40; r++) for (let a = 0; a < 24; a++) {
    const t = (a / 24) * Math.PI * 2, px = x + Math.cos(t) * r * CELL, pz = z + Math.sin(t) * r * CELL;
    if (!blocked(px, pz)) return [px, pz];
  }
  return [x, z];
}
// a straight cut is fine only if it stays as clear of walls and doors as the route it replaces
function lineFree(x0, z0, x1, z1, need) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25);
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n;
    if (blocked(x, z) || clear[iz(z) * NX + ix(x)] < need) return false;
  }
  return true;
}
export function findPath(x0, z0, x1, z1) {
  [x0, z0] = nearestFree(x0, z0); [x1, z1] = nearestFree(x1, z1);
  const s = iz(z0) * NX + ix(x0), g = iz(z1) * NX + ix(x1);
  const G = new Float32Array(NX * NZ).fill(Infinity), from = new Int32Array(NX * NZ).fill(-1), done = new Uint8Array(NX * NZ);
  const heap = [];
  const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  const gx = g % NX, gz = (g / NX) | 0;
  const hfn = (n) => { const dx = Math.abs((n % NX) - gx), dz = Math.abs(((n / NX) | 0) - gz); return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz); };
  G[s] = 0; push(s, hfn(s));
  let found = false;
  while (heap.length) {
    const n = pop();
    if (done[n]) continue; done[n] = 1;
    if (n === g) { found = true; break; }
    const ni = n % NX, nj = (n / NX) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const i2 = ni + di, j2 = nj + dj;
      if (i2 < 0 || j2 < 0 || i2 >= NX || j2 >= NZ) continue;
      const m = j2 * NX + i2;
      if (grid[m] || done[m]) continue;
      if (di && dj && (grid[nj * NX + i2] || grid[j2 * NX + ni])) continue;
      const cost = G[n] + (di && dj ? Math.SQRT2 : 1) * (1 + 5 * (1 - clear[m] / R_NEAR) ** 2);
      if (cost < G[m]) { G[m] = cost; from[m] = n; push(m, cost + hfn(m)); }
    }
  }
  if (!found) return null;
  const raw = [];
  for (let n = g; n !== -1; n = from[n]) raw.push([cx(n % NX), cz((n / NX) | 0)]);
  raw.reverse(); raw[0] = [x0, z0]; raw[raw.length - 1] = [x1, z1];
  const at = raw.map(([x, z]) => clear[iz(z) * NX + ix(x)]), low = (a, b) => { let m = R_NEAR; for (let i = a; i <= b; i++) if (at[i] < m) m = at[i]; return m; };
  const out = [raw[0]];
  let k = 0;
  while (k < raw.length - 1) {
    let j = raw.length - 1;
    while (j > k + 1 && !lineFree(raw[k][0], raw[k][1], raw[j][0], raw[j][1], Math.min(1.35, low(k, j)) - 0.12)) j--;
    out.push(raw[j]); k = j;
  }
  return round(out);
}
// nothing in the way on the straight line between two points
export function openLine(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.1) || 1;
  for (let k = 1; k <= n; k++) if (blocked(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n)) return false;
  return true;
}
// corners turn in a short curve, the way a person walks them
function round(p) {
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], [dx, dz] = p[i + 1], la = Math.hypot(bx - ax, bz - az), lb = Math.hypot(dx - bx, dz - bz), c = Math.min(1.5, la * 0.45, lb * 0.45);
    if (c < 0.2) { out.push(p[i]); continue; }
    const s = [bx + ((ax - bx) / la) * c, bz + ((az - bz) / la) * c], e = [bx + ((dx - bx) / lb) * c, bz + ((dz - bz) / lb) * c], arc = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; arc.push([u * u * s[0] + 2 * u * t * bx + t * t * e[0], u * u * s[1] + 2 * u * t * bz + t * t * e[1]]); }
    if (arc.some(([x, z], k) => blocked(x, z) || (k && !openLine(...arc[k - 1], x, z)))) out.push(p[i]); else out.push(...arc);
  }
  if (p.length > 1) out.push(p[p.length - 1]);
  return out;
}
export const pathLen = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
