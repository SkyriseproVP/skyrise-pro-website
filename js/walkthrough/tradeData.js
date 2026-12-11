// Trade layers for the SAMPLE suite. Routing and specs are made up for the demo (labelled "sample" in the UI).
// prim: { t:'path', pts:[[x,y,z]...], r, bend, mat } | { t:'box', c:[x,y,z], d:[sx,sy,sz], mat } | { t:'cyl', c, r, h, mat }
// mat: 'main' (trade colour) | 'alt' (second shade) | 'neutral' (hangers, rods) | 'lens' (lit white)
import { WALLS, ROOMS, SUITE, CORE, roomAt, roomById } from './layout.js';

export const TRADES = [
  { id: 'plumbing', name: 'Plumbing', color: 0x13a84a, alt: 0x0b6e2f, css: '#13a84a' },
  { id: 'fire', name: 'Fire protection', color: 0xd4141c, alt: 0x9e0e14, css: '#d4141c' },
  { id: 'lighting', name: 'Lighting', color: 0xf2c200, alt: 0xc79b00, css: '#e3b600' },
  { id: 'power', name: 'Power', color: 0xf07a12, alt: 0xb9560a, css: '#f07a12' },
  { id: 'partitions', name: 'Partitions / walls', color: 0x111316, alt: 0x3a3f46, css: '#111316' },
  { id: 'hvac', name: 'HVAC / ductwork', color: 0x1f3fbf, alt: 0x5d7cf2, css: '#1f3fbf' },
];
export const ITEMS = Object.fromEntries(TRADES.map((t) => [t.id, []]));
const roomOf = (x, z) => (roomAt(x, z) || { id: 'corridor' }).id;
function item(trade, label, prims, room) {
  const p = prims[0], at = p.c || p.pts[Math.floor(p.pts.length / 2)];
  ITEMS[trade].push({ label, room: room || roomOf(at[0], at[2]), prims });
}
const path = (pts, r, mat = 'main', bend) => ({ t: 'path', pts, r, mat, bend: bend ?? r * 2.6 });
const box = (c, d, mat = 'main') => ({ t: 'box', c, d, mat });
const cyl = (c, r, h, mat = 'main') => ({ t: 'cyl', c, r, h, mat });
const clamp = (v, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v));
function grid([a, b, c, d], sx, sz, inset) {
  const out = [], nx = Math.max(1, Math.round((c - a - inset * 2) / sx) + 1), nz = Math.max(1, Math.round((d - b - inset * 2) / sz) + 1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
    out.push([nx === 1 ? (a + c) / 2 : a + inset + (i * (c - a - inset * 2)) / (nx - 1), nz === 1 ? (b + d) / 2 : b + inset + (j * (d - b - inset * 2)) / (nz - 1)]);
  return out;
}
// orthogonal route: x first, then z (keeps runs square like a coordinated model)
const L = (a, b, y) => [[a[0], y, a[1]], [b[0], y, a[1]], [b[0], y, b[1]]];
const dedupe = (pts) => pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) > 0.05);

/* ── PLUMBING: supply in the ceiling, drops and waste inside the wet walls behind each fixture ── */
{
  const Y_CW = 11.0, Y_HW = 10.6, WW = -30.0;   // wet wall = middle of the north wall behind the restrooms
  item('plumbing', 'Plumbing · 2 in. domestic water service + backflow preventer (sample)', [path([[44.4, -0.4, -13.2], [44.4, Y_CW, -13.2]], 0.13), box([44.4, 4.2, -13.2], [0.9, 1.1, 0.9], 'alt')], 'it');
  item('plumbing', 'Plumbing · 1-1/2 in. cold water main (sample)', [path([[44.4, Y_CW, -13.2], [44.4, Y_CW, -17.4], [31.4, Y_CW, -17.4], [31.4, Y_CW, WW], [44.6, Y_CW, WW]], 0.1)], 'corridor');
  item('plumbing', 'Plumbing · 50 gal water heater WH-1 (sample)', [cyl([43.6, 2.6, -16.0], 0.95, 5.2, 'alt'), path([[43.6, 5.2, -16.0], [43.6, Y_HW, -16.0]], 0.07, 'alt')], 'corridor');
  item('plumbing', 'Plumbing · 1 in. hot water main (sample)', [path([[43.6, Y_HW, -16.0], [37.5, Y_HW, -16.0], [37.5, Y_HW, -24.0]], 0.075, 'alt')], 'corridor');
  // water closets + urinal: drops inside the north wet wall
  for (const [x, y, rm, what] of [[32.2, 1.25, 'menrr', 'water closet'], [35.5, 3.2, 'menrr', 'urinal'], [43.0, 1.25, 'womenrr', 'water closet']]) {
    item('plumbing', `Plumbing · 1 in. cold water drop to ${what}, in wall (sample)`, [path([[x, Y_CW, WW], [x, y, WW], [x, y, -29.45]], 0.06)], rm);
    item('plumbing', `Plumbing · ${what === 'urinal' ? 2 : 4} in. waste from ${what}, under slab (sample)`, [path([[x, y - 0.5, -29.4], [x, -0.35, -29.4], [x, -0.35, -29.7]], what === 'urinal' ? 0.1 : 0.17, 'alt')], rm);
    item('plumbing', `Plumbing · 2 in. vent from ${what}, in wall (sample)`, [path([[x + 0.6, -0.35, WW], [x + 0.6, 10.2, WW]], 0.08, 'alt')], rm);
  }
  // lavatories on the shared wet wall between the restrooms
  for (const [side, rm] of [[-1, 'menrr'], [1, 'womenrr']]) {
    item('plumbing', 'Plumbing · 1/2 in. cold water to lavatory, in wall (sample)', [path([[37.5, Y_CW, WW], [37.5, Y_CW, -24.4], [37.5, 2.2, -24.4], [37.5 + side * 0.55, 2.2, -24.4]], 0.05)], rm);
    item('plumbing', 'Plumbing · 1/2 in. hot water to lavatory, in wall (sample)', [path([[37.5, Y_HW, -24.0], [37.5, 2.2, -23.6], [37.5 + side * 0.55, 2.2, -23.6]], 0.05, 'alt')], rm);
  }
  item('plumbing', 'Plumbing · 2 in. lavatory waste, in wall to under slab (sample)', [path([[36.95, 1.9, -24], [37.5, 1.9, -24], [37.5, -0.35, -24], [37.5, -0.35, -29.7]], 0.1, 'alt')], 'menrr');
  item('plumbing', 'Plumbing · 4 in. sanitary main under slab (sample)', [path([[17.0, -0.35, -29.7], [44.6, -0.35, -29.7]], 0.18, 'alt')], 'menrr');
  item('plumbing', 'Plumbing · 4 in. sanitary + vent stack through roof (sample)', [path([[44.6, -0.35, -29.7], [44.6, 13.5, -29.7]], 0.18, 'alt'), path([[32.8, 10.2, WW], [44.6, 10.2, WW]], 0.08, 'alt')], 'womenrr');
  // break room sink + ice maker
  item('plumbing', 'Plumbing · 3/4 in. cold water to break-room sink (sample)', [path([[31.4, Y_CW, -17.4], [17.0, Y_CW, -17.4], [17.0, Y_CW, WW], [17.0, 2.4, WW], [17.0, 2.4, -29.5]], 0.065)], 'break');
  item('plumbing', 'Plumbing · 1/2 in. hot water to break-room sink (sample)', [path([[37.5, Y_HW, -16.0], [17.6, Y_HW, -16.0], [17.6, Y_HW, WW], [17.6, 2.4, WW], [17.6, 2.4, -29.5]], 0.055, 'alt')], 'break');
  item('plumbing', 'Plumbing · 2 in. break-room sink waste, in wall (sample)', [path([[17.3, 2.0, -29.5], [17.3, 2.0, WW], [17.3, -0.35, WW], [17.3, -0.35, -29.7]], 0.1, 'alt')], 'break');
  item('plumbing', 'Plumbing · 1/4 in. ice-maker line to refrigerator (sample)', [path([[28.5, Y_CW, -17.4], [28.5, Y_CW, WW], [28.5, 5.0, WW]], 0.035)], 'break');
  // hangers on the overhead runs
  const hang = [];
  for (let x = 32; x <= 44; x += 4) hang.push([x, Y_CW, WW]);
  for (let x = 19; x <= 43; x += 6) hang.push([x, Y_CW, -17.4]);
  item('plumbing', 'Plumbing · clevis hangers, 3/8 in. rod at 6 ft o.c. (sample)', hang.map(([x, y, z]) => path([[x, y + 0.15, z], [x, 13.6, z]], 0.018, 'neutral')), 'corridor');
}

/* ── HVAC: three air handlers on this floor, each in its own mech room (AHU 1 in the south-west corner with an
   outside-air louver, AHU 2 beside the core, AHU 3 next to IT). Each AHU feeds its own mains and the VAV boxes on them
   (VAV 1-x off AHU 1, and so on). FCU 2-2, a 6-ton fan coil, sits above the lobby ceiling in front of the elevator
   doors. Round branches run from each box to its diffusers; every zone has a thermostat wired to its box. ── */
// the floor's air handlers, one per mech room (cabinet sizes in plan, ft)
const AHUS = [
  { n: 1, room: 'mech1', c: [-42.3, 26.6], dim: [3.2, 5], sup: [-42.3, 24.8], ret: [-42.3, 28.4], louver: true,
    oa: [[-44.7, 5.2, 26.6], [-44.0, 5.2, 26.6]], disc: [-39, 5, 23.3], discDim: [1.1, 1.6, 0.35] },
  { n: 2, room: 'mech2', c: [19.25, -4.2], dim: [7.5, 4.2], sup: [20, -5], ret: [16.4, -4.2],
    oa: [[1.6, 12.9, -4.2], [1.6, 12.9, -9.8], [13.6, 12.9, -9.8], [13.6, 12.9, -4.2], [13.6, 5.2, -4.2], [15.3, 5.2, -4.2]], disc: [26.65, 5, -6.8], discDim: [0.35, 1.6, 1.1] },
  { n: 3, room: 'mech3', c: [42.6, 8], dim: [3.2, 5.2], sup: [41.6, 6], ret: [42.6, 9.8],
    oa: [[13.6, 12.9, -9.8], [31, 12.9, -9.8], [31, 12.9, 8], [39.8, 12.9, 8], [39.8, 5.2, 8], [40.8, 5.2, 8]], disc: [39, 5, 11.65], discDim: [1.1, 1.6, 0.35] },
];
const TRUNKS = [];
export const DIFFUSERS = [];   // [x, z] of every supply diffuser (the walk-mode ceiling shows them)
{
  const Y = 11.4, H = 1.2, YOA = 12.9, TOP = 6.9;   // TOP = top of an AHU cabinet on its 4 in. pad
  const T = (ahu, a, b, w, label) => {
    TRUNKS.push({ a, b, w, ahu });
    const along = a[1] === b[1], len = Math.abs(along ? b[0] - a[0] : b[1] - a[1]);
    item('hvac', `HVAC · ${label} from AHU ${ahu} (sample)`, [box([(a[0] + b[0]) / 2, Y, (a[1] + b[1]) / 2], along ? [len + w, H, w] : [w, H, len + w])]);
    const hangers = [];
    for (let s = 2; s < len; s += 8) {
      const x = along ? Math.min(a[0], b[0]) + s : a[0], z = along ? a[1] : Math.min(a[1], b[1]) + s;
      for (const o of [-1, 1]) {
        const hx = along ? x : x + o * (w / 2 + 0.12), hz = along ? z + o * (w / 2 + 0.12) : z;
        hangers.push(path([[hx, Y - H / 2 - 0.12, hz], [hx, 13.6, hz]], 0.018, 'neutral'));
      }
      hangers.push(box([x, Y - H / 2 - 0.1, z], along ? [0.12, 0.08, w + 0.5] : [w + 0.5, 0.08, 0.12], 'neutral'));
    }
    item('hvac', 'HVAC · trapeze hangers, 3/8 in. rod at 8 ft o.c. (sample)', hangers);
  };
  // AHU 1 (south-west corner): main up the west side, branches east over the open office and the private offices
  T(1, [-42.3, 24.8], [-42.3, -18], 2.0, '20x12 in. supply main');
  T(1, [-42.3, 18], [-16, 18], 1.4, '14x10 in. supply branch');
  T(1, [-42.3, -11], [-16, -11], 1.6, '16x12 in. supply branch');
  T(1, [-16, -11], [-16, 18], 1.4, '14x10 in. supply branch');
  T(1, [-42.3, -18], [-13, -18], 1.4, '14x10 in. supply branch');
  // AHU 2 (beside the core): north corridor, conference + break, team area
  T(2, [20, -5], [20, -11], 2.2, '22x14 in. supply main');
  T(2, [20, -11], [-10, -11], 2.0, '20x12 in. supply main');
  T(2, [2, -11], [2, -18], 1.6, '16x12 in. supply branch');
  T(2, [-10, -18], [28, -18], 1.4, '14x10 in. supply branch');
  T(2, [16, -5], [16, 24], 1.6, '16x12 in. supply branch');
  // AHU 3 (next to IT): IT and the lounge
  T(3, [41.6, 6], [41.6, -6], 1.6, '16x12 in. supply main');
  T(3, [41.6, 6], [41.6, 22], 1.6, '16x12 in. supply main');
  T(3, [29, 22], [41.6, 22], 1.4, '14x10 in. supply branch');
  const inCore = (x0, z0, x1, z1) => Math.max(x0, x1) > CORE.x0 + 0.3 && Math.min(x0, x1) < CORE.x1 - 0.3 && Math.max(z0, z1) > CORE.z0 + 0.3 && Math.min(z0, z1) < CORE.z1 - 0.3;
  let seed = 7;
  const rnd = () => { seed = (seed * 37 + 11) % 97; return seed / 97; };
  const cfm = () => 80 + Math.round(rnd() * 9) * 10;
  // zones: each on one VAV box (or the fan coil). Thermostats sit on a wall of the zone (open-office zones get a wireless sensor on a pod screen).
  const ZONES = [
    { ahu: 1, id: 'oo-n', name: 'Open Office north', test: (d) => d.room === 'open' && d.z < 0, stat: [-12.45, -3.5, 'z'] },
    { ahu: 1, id: 'oo-w', name: 'Open Office west', test: (d) => d.room === 'open' && d.x < -28, stat: [-37, 6, 'pod'] },
    { ahu: 1, id: 'oo-s', name: 'Open Office south', test: (d) => d.room === 'open', stat: [-23, 18, 'pod'] },
    { ahu: 1, id: 'office1', name: 'Private Office 1', stat: [-36.7, -14.3, 'x'] },
    { ahu: 1, id: 'office2', name: 'Private Office 2', stat: [-25.7, -14.3, 'x'] },
    { ahu: 1, id: 'office3', name: 'Private Office 3', stat: [-14.7, -14.3, 'x'] },
    { ahu: 2, id: 'conference', name: 'Conference', stat: [-11.7, -20, 'z'] },
    { ahu: 2, id: 'break', name: 'Break Room', stat: [27.5, -14.3, 'x'] },
    { ahu: 2, id: 'corridor', name: 'Corridor', stat: [16, -8.3, 'x'] },
    { ahu: 2, id: 'team', name: 'Team Area', stat: [12.45, 3, 'z'] },
    { ahu: 3, id: 'it', name: 'IT / Electrical', stat: [33.3, 2, 'z'] },
    { ahu: 3, id: 'lounge', name: 'Lounge', stat: [31, 4.3, 'x'] },
    { fcu: '2-2', id: 'reception', name: 'Reception + Elevator Lobby', test: (d) => d.room === 'reception' || d.room === 'lobby', stat: [-8.6, 6.45, 'x'] },
  ];
  // 1. diffusers on a grid in every room (none in the restrooms, which are exhausted, or the mech rooms)
  const DIFF = [];
  for (const r of ROOMS) {
    if (r.id === 'menrr' || r.id === 'womenrr' || r.id.startsWith('mech') || r.base) continue;
    for (const rect of r.rects) {
      const sp = r.id === 'open' ? 12 : 9, inset = r.id === 'corridor' ? 4 : 3;
      for (const [x, z] of grid(rect, sp, sp, inset)) DIFF.push({ x, z, room: r.id, size: r.id === 'open' ? 10 : 8, cfm: cfm() });
      const [a, b, c, d] = rect;
      if ((c - a) * (d - b) > 60) item('hvac', 'HVAC · 24x24 in. return grille to open plenum (sample)', [box([a + (c - a) * 0.75, 10.05, b + (d - b) * 0.3], [2, 0.1, 2], 'alt')], r.id);
    }
  }
  for (const d of DIFF) d.zone = ZONES.find((z) => (z.test ? z.test(d) : z.id === d.room));
  // FCU 2-2: 6 tons = 2,400 CFM, split evenly over its diffusers
  { const ds = DIFF.filter((d) => d.zone.fcu); ds.forEach((d, i) => { d.cfm = i < ds.length - 1 ? Math.round(2400 / ds.length / 10) * 10 : 2400 - Math.round(2400 / ds.length / 10) * 10 * (ds.length - 1); }); }
  // 2. a VAV box per zone on its own AHU's main, nearest the zone's middle, set beside the duct on the zone's side
  const nearestTrunk = (x, z, ahu) => {
    let best = null, bd = 1e9;
    for (const t of TRUNKS) {
      if (t.ahu !== ahu) continue;
      const along = t.a[1] === t.b[1];
      const px = along ? clamp(x, t.a[0], t.b[0]) : t.a[0], pz = along ? t.a[1] : clamp(z, t.a[1], t.b[1]);
      const dd = Math.hypot(px - x, pz - z); if (dd < bd && !inCore(px, pz, x, z)) { bd = dd; best = { px, pz, along, w: t.w }; }
    }
    return best;
  };
  const count = {};
  for (const zn of ZONES) {
    const ds = DIFF.filter((d) => d.zone === zn);
    zn.cfm = ds.reduce((a, d) => a + d.cfm, 0);
    zn.temp = (70.2 + rnd() * 3.4).toFixed(1);
    if (zn.fcu) {
      zn.tag = `FCU ${zn.fcu}`; zn.v = [0, 9.2]; zn.out = [0, 11.2];
      item('hvac', `HVAC · ${zn.tag} fan coil unit, 6 ton, 2,400 CFM, above the lobby ceiling in front of the elevator doors, serves ${zn.name} (sample)`, [
        box([0, Y, 9.2], [6.4, 1.5, 3.2], 'alt'), box([0, Y, 7.5], [6.2, 1.3, 0.2], 'neutral'),   // filter rack on the return side
        box([0, Y, 10.95], [4.2, 1.1, 0.5], 'main'),                                                // supply collar
        box([3.6, Y + 0.1, 9.2], [0.6, 0.9, 1.4], 'neutral'),                                       // controls
        path([[-3.1, Y - 0.8, 8.1], [-3.1, Y - 0.8, 6.9], [-9.4, Y - 0.8, 6.9]], 0.06, 'alt', 0.3)], 'lobby');   // condensate drain to the core
    } else {
      count[zn.ahu] = (count[zn.ahu] || 0) + 1;
      zn.tag = `VAV ${zn.ahu}-${count[zn.ahu]}`;
      const cx = ds.reduce((a, d) => a + d.x, 0) / ds.length, cz = ds.reduce((a, d) => a + d.z, 0) / ds.length;
      const t = nearestTrunk(cx, cz, zn.ahu), sg = (t.along ? cz - t.pz : cx - t.px) >= 0 ? 1 : -1, off = t.w / 2 + 2.1;
      const vx = t.along ? t.px : t.px + sg * off, vz = t.along ? t.pz + sg * off : t.pz;
      zn.v = [vx, vz]; zn.out = t.along ? [vx, vz + sg * 1.9] : [vx + sg * 1.9, vz];
      item('hvac', `HVAC · ${zn.tag} serving ${zn.name}, ${zn.cfm} CFM, electric reheat, DDC controls, on AHU ${zn.ahu} (sample)`, [
        box([vx, Y, vz], t.along ? [1.8, 1.3, 3.4] : [3.4, 1.3, 1.8], 'alt'),
        box(t.along ? [vx - 1.1, Y + 0.1, vz] : [vx, Y + 0.1, vz - 1.1], [0.5, 0.8, 0.9], 'neutral'),   // controls enclosure
        box(t.along ? [vx, Y, vz + sg * 1.3] : [vx + sg * 1.3, Y, vz], t.along ? [1.9, 1.4, 0.35] : [0.35, 1.4, 1.9], 'main'),   // reheat coil
        path([[t.px, Y, t.pz], t.along ? [vx, Y, vz - sg * 1.7] : [vx - sg * 1.7, Y, vz]], 0.42, 'main', 0.6)], ds[0]?.room);
    }
    // 3. thermostat or wireless zone sensor, wired back to its box
    const [sx, sz, kind] = zn.stat, pod = kind === 'pod', sy = pod ? 4.35 : 5, [vx, vz] = zn.v;
    const body = pod ? box([sx, sy, sz], [0.45, 0.3, 0.12], 'lens') : box([sx, sy, sz], kind === 'x' ? [0.32, 0.5, 0.1] : [0.1, 0.5, 0.32], 'lens');
    const wire = pod ? [] : [path(dedupe([[sx, sy + 0.3, sz], [sx, 10.6, sz], [vx, 10.6, sz], [vx, 10.6, vz], [vx, Y - 0.65, vz]]), 0.03, 'neutral', 0.2)];
    item('hvac', `HVAC · ${pod ? 'wireless zone sensor on the desk-pod screen' : 'thermostat, 60 in. above floor'} for ${zn.tag}, ${zn.name}, reads ${zn.temp} °F (sample)`, [body, box([sx, sy, sz], pod ? [0.3, 0.16, 0.14] : kind === 'x' ? [0.18, 0.12, 0.12] : [0.12, 0.12, 0.18], 'alt'), ...wire], ds[0]?.room);
  }
  // 4. round branches from each box's outlet to its diffusers, square bends, never through the core
  for (const d of DIFF) {
    const zn = d.zone, [ox, oz] = zn.out;
    const xFirst = !inCore(ox, oz, d.x, oz) && !inCore(d.x, oz, d.x, d.z);
    const pts = xFirst ? [[ox, Y, oz], [d.x, Y, oz], [d.x, Y, d.z], [d.x, 10.2, d.z]] : [[ox, Y, oz], [ox, Y, d.z], [d.x, Y, d.z], [d.x, 10.2, d.z]];
    item('hvac', `HVAC · ${d.size} in. round supply branch from ${zn.tag} (sample)`, [path(dedupe(pts), d.size / 24, 'main', 0.9)], d.room);
    DIFFUSERS.push([d.x, d.z]);
    item('hvac', `HVAC · 24x24 in. supply diffuser, ${d.cfm} CFM, on ${zn.tag} (sample)`, [box([d.x, 10.05, d.z], [2, 0.1, 2], 'lens'), box([d.x, 10.12, d.z], [1.3, 0.12, 1.3])], d.room);
  }
  // 5. the air handlers: cabinet (tap target over the equipment), supply discharge into the main, open plenum return,
  //    outside air (AHU 1 through a louver in the exterior wall, AHUs 2 and 3 ducted from the core shaft), disconnect
  for (const a of AHUS) {
    const zs = ZONES.filter((z) => z.ahu === a.n), total = zs.reduce((s, z) => s + z.cfm, 0);
    item('hvac', `HVAC · AHU ${a.n} air handler, ${total.toLocaleString('en-US')} CFM, cooling coil + MERV 13 filters, feeds ${zs.map((z) => z.tag).join(', ')} (sample)`, [
      box([a.c[0], 3.65, a.c[1]], [a.dim[0] + 0.08, 6.58, a.dim[1] + 0.08], 'alt')], a.room);
    item('hvac', `HVAC · 22x14 in. supply discharge, AHU ${a.n} up into its main (sample)`, [box([a.sup[0], (TOP + Y) / 2, a.sup[1]], [2, Y - TOP, 2])], a.room);
    item('hvac', `HVAC · AHU ${a.n} return air intake, open to the ceiling plenum (sample)`, [box([a.ret[0], (TOP + 10.4) / 2, a.ret[1]], [2.2, 10.4 - TOP, 2.2], 'alt'), box([a.ret[0], 10.45, a.ret[1]], [2.6, 0.1, 2.6], 'neutral')], a.room);
    const oaEnd = a.oa[a.oa.length - 1];
    item('hvac', a.louver ? `HVAC · outside-air louver in the exterior wall + motorized damper, AHU ${a.n} (sample)` : `HVAC · 14 in. outside-air duct from the core shaft + motorized damper, AHU ${a.n} (sample)`, [
      path(a.oa, 0.5, 'main', 0.8), box(oaEnd, [0.4, 1.3, 1.3], 'neutral'), ...(a.louver ? [box([-44.9, 5.2, a.c[1]], [0.2, 2.6, 3.2], 'neutral')] : [])], a.room);
    item('power', `Power · 30 A disconnect switch for AHU ${a.n}, 208 V 3-phase (sample)`, [box(a.disc, a.discDim, 'alt'), path([[a.disc[0], 5.8, a.disc[2]], [a.disc[0], 10.4, a.disc[2]]], 0.06)], a.room);
  }
  // restroom exhaust
  for (const [x, rm] of [[33.8, 'menrr'], [41.2, 'womenrr']]) {
    item('hvac', 'HVAC · 12x12 in. exhaust grille, 75 CFM (sample)', [box([x, 10.05, -25], [1.2, 0.1, 1.2], 'alt'), path([[x, 10.1, -25], [x, 11.0, -25], [44.3, 11.0, -25]], 0.3, 'alt', 0.7)], rm);
  }
  item('hvac', 'HVAC · EF-1 exhaust fan duct to roof, 150 CFM (sample)', [path([[44.3, 11.0, -25], [44.3, 14.4, -25]], 0.36, 'alt'), box([44.3, 14.6, -25], [1.8, 0.6, 1.8], 'alt')], 'womenrr');
}

/* ── FIRE PROTECTION: riser, cross main, branch lines, arm-overs to every head, cabinets, horn/strobes ── */
{
  const Y = 12.5;
  item('fire', 'Fire protection · 6 in. riser with alarm check valve + flow switch (sample)', [path([[44.4, -0.4, 2.6], [44.4, Y, 2.6]], 0.27), box([44.4, 4.2, 2.6], [1.1, 1.4, 1.1], 'alt'), cyl([43.7, 5.4, 2.6], 0.3, 0.2, 'alt')], 'it');
  item('fire', 'Fire protection · 4 in. cross main (sample)', [path([[44.4, Y, 2.6], [44.4, Y, -10.5], [-43, Y, -10.5]], 0.19)], 'corridor');
  const heads = [];
  for (const r of ROOMS) if (!r.base) for (const rect of r.rects) for (const [x, z] of grid(rect, 12, 12, r.id === 'corridor' ? 4 : 3.5)) heads.push({ x, z, room: r.id });
  // heads south of the core (lobby, reception) hang off a feed main that goes round the core; the rest off the cross main
  item('fire', 'Fire protection · 2-1/2 in. feed main round the core to the lobby and reception (sample)', [path([[-14, Y, -10.5], [-14, Y, 15], [13.5, Y, 15]], 0.13)], 'reception');
  const cols = {};
  heads.forEach((h) => { const k = (Math.abs(h.x) < 12.5 && h.z > CORE.z1 ? 's' : 'n') + Math.round(h.x); (cols[k] = cols[k] || []).push(h); });
  for (const [kx, hs] of Object.entries(cols)) {
    const x = +kx.slice(1), zs = hs.map((h) => h.z).concat(kx[0] === 's' ? 15 : -10.5), z0 = Math.min(...zs), z1 = Math.max(...zs);
    item('fire', 'Fire protection · 1-1/4 in. branch line (sample)', [path([[x, Y, z0], [x, Y, z1]], 0.085)], roomOf(x, (z0 + z1) / 2));
    for (const h of hs) {
      item('fire', 'Fire protection · pendent sprinkler head, quick response, 155°F, 1 in. arm-over (sample)', [
        path([[x, Y, h.z], [h.x + 0.6, Y, h.z], [h.x + 0.6, 10.6, h.z], [h.x, 10.6, h.z], [h.x, 10.12, h.z]], 0.055, 'main', 0.25),
        cyl([h.x, 9.98, h.z], 0.28, 0.05, 'alt'), cyl([h.x, 10.05, h.z], 0.1, 0.14, 'alt')], h.room);
    }
  }
  for (let x = -40; x <= 40; x += 10) item('fire', 'Fire protection · seismic sway brace + hanger (sample)', [path([[x, Y + 0.2, -10.5], [x, 13.6, -10.5]], 0.02, 'neutral'), path([[x, Y + 0.2, -10.5], [x + 1, 13.6, -10.5]], 0.018, 'neutral')], roomOf(x, -10.5));
  for (const [x, z, rot] of [[12, -13.6, 0], [10.4, 6.45, 0], [44.55, 15, 1], [29.7, -20.5, 1], [-44.55, 0, 1]]) {
    item('fire', 'Fire protection · semi-recessed extinguisher cabinet, 10 lb ABC (sample)', [box([x, 4.2, z], rot ? [0.5, 2.4, 1.0] : [1.0, 2.4, 0.5])]);
  }
  for (const [x, z, rot] of [[-20, -13.6, 0], [-44.55, 16, 1], [-1, -29.55, 0], [22, -29.6, 0], [33.5, -20.25, 0], [41.5, -20.25, 0], [-10.2, 6.45, 0], [44.55, 24, 1], [32.75, 0, 1]]) {
    item('fire', 'Fire alarm · horn/strobe, 75 cd, wall mount at 80 in. (sample)', [box([x, 6.9, z], rot ? [0.35, 0.6, 0.45] : [0.45, 0.6, 0.35], 'alt')]);
  }
}

/* ── ELECTRICAL: panels in IT; home runs bundled along the corridor, daisy-chained to each fixture/device ── */
const PANELS = { lighting: [33.35, -11], power: [33.35, -1.6] };
// how each room is reached from the corridor spine, and where its light switch sits (inside the wall)
const ENTRY = {
  office1: { e: [-40, -14], sw: [-37.9, -14] }, office2: { e: [-29, -14], sw: [-26.9, -14] }, office3: { e: [-18, -14], sw: [-15.9, -14] },
  conference: { e: [-0.75, -14], sw: [1.6, -14] }, break: { e: [21, -14], sw: [26, -14] }, menrr: { e: [33.5, -20], sw: [35.4, -20] },
  womenrr: { e: [41.5, -20], sw: [43.4, -20] }, it: { e: [33, -5.5], sw: [33, -3.4] },
  lobby: { e: [0, 9], via: 13.4, sw: [-10.6, 6.4] }, reception: { e: [0, 16], via: 13.4, sw: [-3.35, 12.2] },   // round the core, never through it
  team: { e: [18, -7], sw: [13.4, 0] }, lounge: { e: [27, 11.5], sw: [27, 15] }, open: { e: [-14, -11], sw: [-12.4, -5] }, corridor: { e: [20, -10], sw: [33, -9] },
  mech1: { e: [-36, 25.5], sw: [-37, 28] }, mech2: { e: [24.5, -8], sw: [22.4, -8] }, mech3: { e: [36, 9], sw: [37, 9.6] },
};
function homeRun(kind, k, room, y) {
  const [px, pz] = PANELS[kind], { e } = ENTRY[room];
  const off = (k % 6) * 0.22 + (kind === 'power' ? 1.5 : 0), sz = -12.6 + off;
  const pts = [[px, 7.6, pz], [px, y, pz], [px, y, sz]];
  if (e[1] <= -14) pts.push([e[0], y, sz], [e[0], y, e[1] - 1.2]);
  else if (room === 'open') pts.push([e[0], y, sz], [e[0], y, e[1]], [e[0] - 2.5, y, e[1]]);
  else if (room === 'lounge') pts.push([e[0], y, sz], [e[0], y, e[1]], [e[0] + 2.5, y, e[1]]);
  else if (room === 'it') pts.push([35, y, pz + 0.01]);
  else if (ENTRY[room].via !== undefined) { const v = ENTRY[room].via; pts.push([v, y, sz], [v, y, e[1]], [e[0], y, e[1]]); }
  else pts.push([e[0], y, sz], [e[0], y, e[1] + 1.2]);
  return dedupe(pts);
}
function chain(start, pts, y) {   // nearest-neighbour daisy chain with square bends
  const left = pts.slice(), out = [];
  let cur = start;
  while (left.length) {
    let bi = 0, bd = 1e9;
    left.forEach((p, i) => { const d = Math.abs(p[0] - cur[0]) + Math.abs(p[1] - cur[1]); if (d < bd) { bd = d; bi = i; } });
    const nx = left.splice(bi, 1)[0];
    out.push(dedupe(L(cur, nx, y))); cur = nx;
  }
  return out;
}

/* lighting fixtures */
export const FIX = [];   // {x, z, kind, room}
{
  for (const r of ROOMS) {
    const add = (x, z, kind) => FIX.push({ x, z, kind, room: r.id });
    if (r.id === 'open') {
      for (const px of [-37, -23]) for (const pz of [-6, 6, 18]) { add(px, pz - 1.3, 'pendant'); add(px, pz + 1.3, 'pendant'); }
      for (const [x, z] of grid([-16, -14, -12, 30], 8, 8, 2)) add(x, z, 'troffer');
    } else if (r.base) continue;
    else if (r.id === 'reception' || r.id === 'lounge' || r.id === 'lobby') { for (const rect of r.rects) for (const [x, z] of grid(rect, 5.5, 5.5, 2.5)) add(x, z, 'down'); }
    else if (r.id.startsWith('mech')) { const [a, b, c, d] = r.rects[0]; add((a + c) / 2, b + 1.2, 'strip'); add((a + c) / 2, d - 1.2, 'strip'); }
    else if (r.id === 'conference') { add(-1, -22, 'linear'); for (const [x, z] of grid(r.rects[0], 7, 6, 2)) if (Math.abs(z + 22) > 3) add(x, z, 'down'); }
    else if (r.id === 'menrr' || r.id === 'womenrr') { add((r.rects[0][0] + r.rects[0][2]) / 2, -27.5, 'down'); add((r.rects[0][0] + r.rects[0][2]) / 2, -23, 'down'); }
    else if (r.id === 'it') { add(39, -10, 'strip'); add(39, -1, 'strip'); }
    else for (const rect of r.rects) for (const [x, z] of grid(rect, 8, 8, r.id === 'corridor' ? 4 : 3)) add(x, z, 'troffer');
  }
  const DESC = { troffer: '2x4 LED troffer, 40 W, 4000 K', pendant: '12 ft linear LED pendant, 48 W', down: '6 in. LED downlight, 12 W', linear: '14 ft linear LED pendant over table, 56 W', strip: '4 ft LED strip, 32 W' };
  for (const f of FIX) {
    const p = f.kind === 'troffer' ? [box([f.x, 10.02, f.z], [2.1, 0.1, 4.1]), box([f.x, 9.96, f.z], [1.8, 0.03, 3.8], 'lens')]
      : f.kind === 'down' ? [cyl([f.x, 10.0, f.z], 0.42, 0.1), cyl([f.x, 9.94, f.z], 0.3, 0.03, 'lens')]
        : f.kind === 'strip' ? [box([f.x, 9.95, f.z], [0.5, 0.25, 4.2]), box([f.x, 9.81, f.z], [0.3, 0.03, 4], 'lens')]
          : [box([f.x, 8.3, f.z], [f.kind === 'linear' ? 14 : 12, 0.3, 0.5]), box([f.x, 8.14, f.z], [f.kind === 'linear' ? 13.8 : 11.8, 0.03, 0.34], 'lens'),
            path([[f.x - 4, 8.45, f.z], [f.x - 4, 10.0, f.z]], 0.02, 'neutral'), path([[f.x + 4, 8.45, f.z], [f.x + 4, 10.0, f.z]], 0.02, 'neutral')];
    item('lighting', `Lighting · ${DESC[f.kind]} (sample)`, p, f.room);
  }
  item('lighting', 'Lighting · panel LP-1, 120/208 V, 42 circuits (sample)', [box([PANELS.lighting[0], 5.2, PANELS.lighting[1]], [0.45, 4.2, 1.9]), box([PANELS.lighting[0] + 0.24, 5.2, PANELS.lighting[1]], [0.03, 3.8, 1.6], 'alt')], 'it');
  let k = 0;
  for (const r of ROOMS) {
    const fx = FIX.filter((f) => f.room === r.id);
    if (!fx.length) continue;
    const y = 10.75, run = homeRun('lighting', k, r.id, y), end = run[run.length - 1];
    const ckt = `L-${(k * 2 + 1)}`;
    const segs = chain([end[0], end[2]], fx.map((f) => [f.x, f.z]), 10.4);
    const sw = ENTRY[r.id].sw;
    item('lighting', `Lighting · circuit ${ckt}, 3/4 in. EMT home run, 12 AWG, 20 A (sample)`, [path(run, 0.07, 'alt', 0.5), path([end, [end[0], 10.4, end[2]]], 0.07, 'alt')], r.id);
    item('lighting', `Lighting · circuit ${ckt} branch wiring to ${fx.length} fixtures (sample)`, segs.map((s) => path(s, 0.05, 'main', 0.35)).concat(fx.map((f) => path([[f.x, 10.4, f.z], [f.x, 10.08, f.z]], 0.05))), r.id);
    item('lighting', `Lighting · switch + occupancy sensor, ${r.name} (sample)`, [path([[sw[0], 10.4, sw[1]], [sw[0], 4.3, sw[1]]], 0.05), box([sw[0], 4.0, sw[1]], [0.3, 0.5, 0.3], 'alt'), path(dedupe(L([end[0], end[2]], sw, 10.4)), 0.05)], r.id);
    k++;
  }
  for (const [x, z, rot] of [[-8, -8.5, 0], [8, -8.5, 0], [0, 11.75, 0], [-0.75, -13.75, 0], [33.25, -5.5, 1], [21, -13.75, 0]]) {
    item('lighting', 'Lighting · LED exit sign, 90 min battery (sample)', [box([x, 8.3, z], rot ? [0.2, 0.8, 1.4] : [1.4, 0.8, 0.2]), box([x, 8.3, z], rot ? [0.22, 0.5, 1.0] : [1.0, 0.5, 0.22], 'lens')]);
  }
}

/* power: receptacles in every room wall, desk raceways fed by power poles, dedicated circuits */
{
  item('power', 'Power · panel PP-1, 120/208 V, 225 A, 42 circuits (sample)', [box([PANELS.power[0], 5.2, PANELS.power[1]], [0.45, 4.2, 1.9]), box([PANELS.power[0] + 0.24, 5.2, PANELS.power[1]], [0.03, 3.8, 1.6], 'alt')], 'it');
  item('power', 'Power · 45 kVA transformer T-1 (sample)', [box([36.5, 2.2, 2.7], [3.2, 4.4, 2.2], 'alt')], 'it');
  item('power', 'Power · 2 in. EMT feeder, T-1 to PP-1 (sample)', [path([[36.5, 4.4, 2.7], [36.5, 9.0, 2.7], [33.35, 9.0, 2.7], [33.35, 9.0, -1.6], [33.35, 7.3, -1.6]], 0.11, 'alt', 0.6)], 'it');
  const REC = {};   // room -> [[x, z]]
  for (const w of WALLS) {
    if (w.kind === 'glass' || w.kind === 'storefront') continue;
    const along = w.z1 === w.z2, len = along ? w.x2 - w.x1 : w.z2 - w.z1;
    if (len < 4) continue;
    for (const side of [-1, 1]) {
      const o = w.t / 2 + 0.05, n = Math.max(1, Math.floor(len / 10));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = w.x1 + (w.x2 - w.x1) * t, z = w.z1 + (w.z2 - w.z1) * t;
        const px = along ? x : x + side * o, pz = along ? z + side * o : z;
        const rm = roomAt(along ? px : px + side * 0.8, along ? pz + side * 0.8 : pz);
        if (!rm || rm.base || px < SUITE.x0 || px > SUITE.x1 || pz < SUITE.z0 || pz > SUITE.z1) continue;
        (REC[rm.id] = REC[rm.id] || []).push({ x: px, z: pz, along, wx: along ? px : w.x1, wz: along ? w.z1 : pz });
      }
    }
  }
  let k = 0;
  for (const r of ROOMS) {
    const recs = REC[r.id] || [];
    if (!recs.length) continue;
    const gf = r.id === 'break' || r.id === 'menrr' || r.id === 'womenrr';
    const y = 10.9, run = homeRun('power', k, r.id, y), end = run[run.length - 1], ckt = `P-${k * 2 + 2}`;
    item('power', `Power · circuit ${ckt}, 3/4 in. EMT home run, 12 AWG, 20 A (sample)`, [path(run, 0.07, 'alt', 0.5)], r.id);
    // ring above the ceiling, then a drop inside the wall to each box
    const segs = chain([end[0], end[2]], recs.map((p) => [p.wx, p.wz]), 10.2);
    item('power', `Power · circuit ${ckt} branch wiring, MC cable (sample)`, [path([end, [end[0], 10.2, end[2]]], 0.05)].concat(segs.map((s) => path(s, 0.045, 'main', 0.3))), r.id);
    for (const p of recs) {
      item('power', `Power · ${gf ? '20 A GFCI duplex receptacle' : '20 A duplex receptacle'}, ${r.name} (sample)`,
        [path([[p.wx, 10.2, p.wz], [p.wx, 1.85, p.wz]], 0.04), box([p.x, 1.5, p.z], p.along ? [0.32, 0.48, 0.1] : [0.1, 0.48, 0.32])], r.id);
    }
    k++;
  }
  for (const px of [-37, -23]) for (const pz of [-6, 6, 18]) {
    item('power', 'Power · power pole, 2 circuits, feeds desk raceway (sample)', [path([[px - 7.9, 10.2, pz], [px - 7.9, 0.1, pz]], 0.09), path([[px - 7.9, 10.2, pz], [-12.6, 10.2, pz]], 0.045)], 'open');
    item('power', 'Power · desk raceway with 6 duplex receptacles + USB (sample)', [box([px, 2.25, pz], [15.2, 0.22, 0.3]), ...[-5.1, 0, 5.1].map((dx) => box([px + dx, 2.4, pz], [0.5, 0.1, 0.36], 'alt'))], 'open');
  }
  item('power', 'Power · dedicated 20 A receptacle for refrigerator (sample)', [path([[28.5, 10.2, -29.7], [28.5, 5.2, -29.7]], 0.045), box([28.5, 5.0, -29.55], [0.32, 0.48, 0.1])], 'break');
  item('power', 'Power · dedicated 20 A receptacle for display (sample)', [path([[-1, 10.2, -29.7], [-1, 4.7, -29.7]], 0.045), box([-1, 4.5, -29.55], [0.32, 0.48, 0.1])], 'conference');
  item('power', 'Power · floor box under table, power + data (sample)', [box([-4, 0.04, -22], [0.7, 0.08, 0.7]), box([2, 0.04, -22], [0.7, 0.08, 0.7]), path([[-4, -0.3, -22], [2, -0.3, -22], [2, -0.3, -29.7], [-1, -0.3, -29.7]], 0.045)], 'conference');
  for (const z of [-11, -8, -5]) item('power', 'Power · 30 A L6-30 twist-lock for IT rack (sample)', [path([[43.6, 10.2, z], [43.6, 7.6, z]], 0.06), box([43.6, 7.45, z], [0.4, 0.3, 0.4])], 'it');
}

/* ── PARTITIONS: black wall outlines, studs at 24 in. inside every partition, glass frames ── */
{
  const k = 0.07;
  for (const w of WALLS) {
    const along = w.z1 === w.z2, len = along ? w.x2 - w.x1 : w.z2 - w.z1, o = w.t / 2 + 0.025;
    const mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2, H = w.kind === 'glass' ? 8.75 : 9;
    const prims = [];
    for (const y of [k / 2, H - k / 2 + 0.12]) for (const s of [-o, o]) prims.push(box(along ? [mx, y, mz + s] : [mx + s, y, mz], along ? [len, k, k] : [k, k, len]));
    for (const [ex, ez] of [[w.x1, w.z1], [w.x2, w.z2]]) prims.push(box([ex, H / 2, ez], [along ? k : w.t + 0.05, H, along ? w.t + 0.05 : k]));
    if (w.kind === 'int' || w.kind === 'ext') {   // core walls are existing concrete: no studs
      for (let s = 2; s < len - 0.5; s += 2) {
        const x = along ? w.x1 + s : mx, z = along ? mz : w.z1 + s;
        prims.push(box([x, H / 2, z], along ? [0.13, H - 0.2, w.t * 0.62] : [w.t * 0.62, H - 0.2, 0.13], 'alt'));
      }
    }
    const probe = along ? [mx, mz + 1.2] : [mx + 1.2, mz];
    const rm = roomAt(...probe) || roomAt(along ? mx : mx - 1.2, along ? mz - 1.2 : mz) || { id: 'corridor' };
    const spec = w.kind === 'glass' ? 'Type G · 1/2 in. tempered glass, aluminium frame'
      : w.kind === 'int' ? 'Type A · 3-5/8 in. metal stud @ 24 in. o.c., 5/8 in. gypsum each side'
        : w.kind === 'storefront' ? 'Storefront · 1 in. insulated glass, existing shell'
          : w.kind === 'core' ? 'Core wall · existing concrete, base building'
          : 'Exterior wall · existing shell, furred 7/8 in.';
    item('partitions', `Partition · ${spec} · ${len.toFixed(0)} ft (sample)`, prims, rm.id);
  }
}

export const ROOM_TRADES = {};
for (const t of TRADES) for (const it of ITEMS[t.id]) (ROOM_TRADES[it.room] = ROOM_TRADES[it.room] || new Set()).add(t.id);
export { roomById };
