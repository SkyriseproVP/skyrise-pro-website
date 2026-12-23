// /walkthrough v2 — SAMPLE tenant-improvement suite. Invented generic layout. No real plans, names or addresses.
// Units: feet. x runs east, z runs south. Every piece's front faces +z before rotation; ry = face(dx, dz) turns it to face (dx, dz).
export const WALL_H = 9;           // cutaway wall height in plan view
export const CEIL_H = 10;          // ceiling height (walk mode)
export const SUITE = { x0: -45, z0: -30, x1: 45, z1: 30 };
export const ENTRY = { x: 0, z: 6 };   // you arrive by elevator: the middle car opens onto the lobby
export const face = (dx, dz) => Math.atan2(dx, dz);

/* ── walls ── kind: int | glass | window | storefront | ext | core (existing concrete core) */
export const WALLS = [];
function run(axis, c, from, to, gaps = [], kind = 'int', t) {
  t = t ?? ({ int: 0.42, glass: 0.18, window: 0.75, storefront: 0.4, ext: 0.75, core: 0.75 }[kind]);
  const g = gaps.slice().sort((a, b) => a[0] - b[0]);
  let s = from;
  const push = (a, b) => WALLS.push(axis === 'x' ? { x1: a, z1: c, x2: b, z2: c, t, kind } : { x1: c, z1: a, x2: c, z2: b, t, kind });
  for (const [a, b] of [...g, [to, to]]) { if (a - s > 0.05) push(s, a); s = Math.max(s, b); }
}
export const DOORS = [];   // {axis, c, a, b, swing:+1/-1 (side of the wall the leaf opens to), glass}
function door(axis, c, a, b, swing, glass = false, leaves = 1, far = false) { DOORS.push({ axis, c, a, b, swing, glass, leaves, far }); }   // far: hinged at b, so the open leaf stands clear of the aisle

// exterior shell: an upper floor, windows on three sides, party wall to the east
run('x', -30, -45, 30, [], 'window');
run('x', -30, 30, 45, [], 'ext');
run('z', -45, -30, 30, [], 'window');
run('z', 45, -30, 30, [], 'ext');
run('x', 30, -45, 45, [], 'window');

// building core in the centre (existing base building): 3 elevators opening south onto the lobby, 2 stairs and a shaft behind
export const CORE = { x0: -12, z0: -8, x1: 12, z1: 6 };
export const ELEVATORS = [-6, 0, 6];   // car centre x; each door opening is 3.5 ft wide in the z = 6 wall
run('x', -8, -12, 12, [], 'core');
run('z', -12, -8, 6, [], 'core'); run('z', 12, -8, 6, [], 'core');
run('x', 6, -12, 12, ELEVATORS.map((x) => [x - 1.75, x + 1.75]), 'core');
run('x', -0.5, -12, 12, [], 'core', 0.4);
run('z', -3, -8, 6, [], 'core', 0.4); run('z', 3, -8, 6, [], 'core', 0.4);
run('z', -9, -0.5, 6, [], 'core', 0.4); run('z', 9, -0.5, 6, [], 'core', 0.4);
export const NOWALK = [[-12, -8, 12, -0.5], [-12, -0.5, -9, 6], [9, -0.5, 12, 6]];   // stairs, shaft, dead space beside the cars

// private offices, conference, break room along the north
run('x', -14, -45, -12, [[-41.5, -38.5], [-30.5, -27.5], [-19.5, -16.5]]);
door('x', -14, -41.5, -38.5, -1); door('x', -14, -30.5, -27.5, -1); door('x', -14, -19.5, -16.5, -1);
run('z', -34, -30, -14); run('z', -23, -30, -14); run('z', -12, -30, -14);
run('x', -14, -12, 10, [[-2.5, 1]], 'glass');
door('x', -14, -2.5, 1, -1, true);
run('z', 10, -30, -14);
run('x', -14, 10, 30, [[17, 25]]);
run('z', 30, -30, -14);
// restrooms behind a small vestibule
run('z', 37.5, -30, -20);
run('x', -20, 30, 45, [[32, 35], [40, 43]]);
door('x', -20, 32, 35, -1); door('x', -20, 40, 43, -1);
// IT / electrical
run('x', -14, 33, 45);
run('z', 33, -14, 4, [[-7, -4]]);
door('z', 33, -7, -4, 1);
run('x', 4, 33, 45);
// elevator lobby (glass front, double doors) and reception, glass to the open office and the team area
run('x', 12, -12, 12, [[-3, 3]], 'glass'); door('x', 12, -3, 3, 1, true, 2);
run('z', -12, 6, 30, [[21, 24]], 'glass'); door('z', -12, 21, 24, -1, true, 1, true);
run('z', 12, 6, 30, [[21, 24]], 'glass'); door('z', 12, 21, 24, 1, true, 1, true);
// lounge
run('x', 4, 27, 33);
run('z', 27, 4, 30, [[9, 14]], 'glass');
// mech rooms, one air handler each, on this floor: AHU 1 in the south-west corner on the exterior wall,
// AHU 2 beside the core (north end of the team area), AHU 3 next to IT
run('x', 23, -45, -37); run('z', -37, 23, 30, [[24, 27]]); door('z', -37, 24, 27, 1);
run('x', -8, 12, 27, [[23, 26]]); door('x', -8, 23, 26, -1);
run('x', 0, 12, 27); run('z', 27, -8, 0);
run('x', 12, 37, 45); run('z', 37, 4, 12, [[6, 9]]); door('z', 37, 6, 9, -1);

/* ── rooms ── floor: pale | oak | carpet | tile | concrete */
export const ROOMS = [
  { id: 'lobby', name: 'Elevator Lobby', rects: [[-12, 6, 12, 12]], floor: 'tile', spot: [0, 9.2], look: [0, 22] },
  { id: 'reception', name: 'Reception', rects: [[-12, 12, 12, 30]], floor: 'pale', spot: [0, 14.6], look: [0, 24] },
  { id: 'open', name: 'Open Office', rects: [[-45, -14, -12, 23], [-37, 23, -12, 30]], floor: 'pale', spot: [-15, -11], look: [-33, 8] },
  { id: 'office1', name: 'Private Office 1', rects: [[-45, -30, -34, -14]], floor: 'oak', spot: [-40, -17], look: [-40, -27] },
  { id: 'office2', name: 'Private Office 2', rects: [[-34, -30, -23, -14]], floor: 'oak', spot: [-29, -17], look: [-29, -27] },
  { id: 'office3', name: 'Private Office 3', rects: [[-23, -30, -12, -14]], floor: 'oak', spot: [-18, -17], look: [-18, -27] },
  { id: 'conference', name: 'Conference', rects: [[-12, -30, 10, -14]], floor: 'carpet', spot: [-1, -17], look: [-1, -26] },
  { id: 'break', name: 'Break Room', rects: [[10, -30, 30, -14]], floor: 'tile', spot: [21, -17], look: [21, -27] },
  { id: 'menrr', name: "Men's Restroom", rects: [[30, -30, 37.5, -20]], floor: 'tile', spot: [33.5, -22], look: [33.5, -28] },
  { id: 'womenrr', name: "Women's Restroom", rects: [[37.5, -30, 45, -20]], floor: 'tile', spot: [41.5, -22], look: [41.5, -28] },
  { id: 'it', name: 'IT / Electrical', rects: [[33, -14, 45, 4]], floor: 'concrete', spot: [36, -5.5], look: [44, -5] },
  { id: 'lounge', name: 'Lounge', rects: [[27, 4, 37, 12], [27, 12, 45, 30]], floor: 'oak', spot: [31, 12], look: [40, 20] },
  { id: 'team', name: 'Team Area', rects: [[12, 0, 27, 30]], floor: 'pale', spot: [19.5, 3.6], look: [19.5, 18] },
  { id: 'mech1', name: 'Mech Room · AHU 1', rects: [[-45, 23, -37, 30]], floor: 'concrete', spot: [-38.9, 26.4], look: [-42.3, 26.6] },
  { id: 'mech2', name: 'Mech Room · AHU 2', rects: [[12, -8, 27, 0]], floor: 'concrete', spot: [25.2, -4.6], look: [18, -4.2] },
  { id: 'mech3', name: 'Mech Room · AHU 3', rects: [[37, 4, 45, 12]], floor: 'concrete', spot: [39, 8], look: [43, 8] },
  { id: 'corridor', name: 'Corridor', rects: [[-12, -14, 33, -8], [27, -8, 33, 4], [30, -20, 45, -14]], floor: 'pale', spot: [0, -11], look: [30, -11] },
  // base building, not part of the build-out
  { id: 'elevator', name: 'Elevator', rects: [[-9, -0.5, 9, 6]], floor: 'tile', base: true, spot: [0, 2.4], look: [0, 22] },
  { id: 'stair', name: 'Stair', rects: [[-12, -8, -3, -0.5], [3, -8, 12, -0.5]], floor: 'concrete', base: true, spot: [-7, -4], look: [-7, 0] },
];
export const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export function roomAt(x, z) {
  for (const r of ROOMS) for (const [a, b, c, d] of r.rects) if (x >= a && x <= c && z >= b && z <= d) return r;
  return null;
}
export const RISE_ORDER = ['lobby', 'reception', 'team', 'lounge', 'open', 'office1', 'office2', 'office3', 'conference', 'break', 'menrr', 'womenrr', 'it', 'mech1', 'mech2', 'mech3', 'corridor'];

/* ── furniture ──
   procedural part: [shape, material, x, y, z, sx, sy, sz] (box | cyl | rbox)  ·  model: { m, x, z, ry, s, tint } */
const B = (m, x, y, z, sx, sy, sz) => ['box', m, x, y, z, sx, sy, sz];
const R = (m, x, y, z, sx, sy, sz) => ['rbox', m, x, y, z, sx, sy, sz];
const C = (m, x, y, z, r, h) => ['cyl', m, x, y, z, r * 2, h, r * 2];
export const PIECES = [];   // {room, x, z, ry, parts?, model?, s?, tint?}
const piece = (room, x, z, ry, parts) => PIECES.push({ room, x, z, ry, parts });
const model = (room, m, x, z, ry = 0, s = 1, tint, y = 0) => PIECES.push({ room, x, z, ry, model: m, s, tint, y });

const desk = (w = 5, d = 2.5) => [
  R('oak', 0, 2.42, 0, w, 0.12, d),
  B('white', -w / 2 + 0.1, 1.18, 0, 0.14, 2.36, d - 0.15), B('white', w / 2 - 0.1, 1.18, 0, 0.14, 2.36, d - 0.15),
  B('white', 0, 1.65, -d / 2 + 0.1, w - 0.3, 1.1, 0.06),
  R('black', 0, 3.55, -d / 2 + 0.45, 1.95, 1.15, 0.07), B('metal', 0, 2.8, -d / 2 + 0.38, 0.14, 0.7, 0.1), B('metal', 0, 2.5, -d / 2 + 0.45, 0.7, 0.04, 0.45),
  B('white', 0.15, 2.5, 0.1, 1.4, 0.04, 0.45),
];
const taskChair = () => [
  C('charcoal', 0, 0.12, 0, 0.95, 0.08), C('metal', 0, 0.8, 0, 0.08, 1.3),
  R('charcoal', 0, 1.55, 0, 1.6, 0.3, 1.55), R('charcoal', 0, 2.55, -0.74, 1.5, 1.6, 0.22),
];
const sideChair = (m = 'fabricLight') => [B('metal', 0, 0.78, 0, 1.3, 1.45, 1.3), R(m, 0, 1.6, 0, 1.55, 0.26, 1.55), R(m, 0, 2.45, -0.7, 1.55, 1.5, 0.2)];
const credenza = (w) => [R('oak', 0, 1.25, 0, w, 2.5, 1.5), B('white', 0, 0.06, 0, w - 0.2, 0.12, 1.3)];
const rug = (w, d, m = 'rug') => [B(m, 0, 0.03, 0, w, 0.06, d)];

/* open office: 6 pods of 6 desks + collaboration lounge */
for (const px of [-37, -23]) for (const pz of [-6, 6, 18]) {
  for (const sx of [-5.1, 0, 5.1]) {
    piece('open', px + sx, pz - 1.3, Math.PI, desk());    // monitors meet at the centre screen
    piece('open', px + sx, pz + 1.3, 0, desk());
    piece('open', px + sx, pz - 3.3, 0, taskChair());
    piece('open', px + sx, pz + 3.3, Math.PI, taskChair());
  }
  piece('open', px, pz, 0, [B('white', 0, 3.4, 0, 15.4, 1.6, 0.12)]);
}
model('open', 'potted_plant_02', -43.3, -12.3, 0, 5.2); model('open', 'potted_plant_02', -35.4, 28.3, 0, 5.2);
model('open', 'potted_plant_02', -14.3, 28.4, 0, 4.6);

/* team area, east of the core: bench table with stools, a pod of 4 desks, soft seating by the windows */
piece('team', 19.5, 0.95, 0, [R('oak', 0, 1.5, 0, 8, 3, 1.3)]);   // storage credenza along the mech room wall
for (const sx of [-2.55, 2.55]) {
  piece('team', 19.5 + sx, 8.2, Math.PI, desk()); piece('team', 19.5 + sx, 10.8, 0, desk());
  piece('team', 19.5 + sx, 6.2, 0, taskChair()); piece('team', 19.5 + sx, 12.8, Math.PI, taskChair());
}
piece('team', 19.5, 9.5, 0, [B('white', 0, 3.4, 0, 10.3, 1.6, 0.12)]);
piece('team', 19.5, 22, 0, rug(11, 10));
model('team', 'sofa_02', 19.5, 27.4, face(0, -1), 3.4, 0xd6d8db);
model('team', 'GreenChair_01', 15.4, 21, face(1, 0), 3.4, 0xf2b705);
model('team', 'GreenChair_01', 23.6, 21, face(-1, 0), 3.4, 0xe8731c);
model('team', 'modern_coffee_table_01', 19.5, 21.6, Math.PI / 2, 3.4);
model('team', 'potted_plant_02', 13.6, 28.4, 0, 5); model('team', 'potted_plant_02', 25.6, 1.6, 0, 4.6);

/* private offices */
['office1', 'office2', 'office3'].forEach((room, i) => {
  const x0 = [-45, -34, -23][i], cx = x0 + 5.5;
  piece(room, cx, -21.5, 0, rug(8, 7));
  piece(room, cx, -25.8, Math.PI, desk(6, 3));
  piece(room, cx, -28, 0, taskChair());                // behind the desk, faces the door
  piece(room, cx - 1.5, -22.4, Math.PI, sideChair());
  piece(room, cx + 1.5, -22.4, Math.PI, sideChair());
  piece(room, cx, -29.2, 0, credenza(6));
  model(room, 'calathea_orbifolia_01', cx + 2.1, -29.2, 0, 3.2, undefined, 2.5);
  model(room, 'potted_plant_02', x0 + 1.4, -15.6, 0, 4.4);
});

/* conference: oak table for 12, display wall */
piece('conference', -1, -22, 0, rug(18, 11, 'rugDark'));
piece('conference', -1, -22, 0, [R('oak', 0, 2.45, 0, 15, 0.16, 4.6), B('white', -4.6, 1.2, 0, 1.2, 2.3, 2.4), B('white', 4.6, 1.2, 0, 1.2, 2.3, 2.4)]);
for (let i = 0; i < 6; i++) {
  const x = -7.25 + i * 2.5;
  piece('conference', x, -25.4, 0, taskChair());
  piece('conference', x, -18.6, Math.PI, taskChair());
}
piece('conference', -1, -29.45, 0, [R('black', 0, 5.2, 0, 7.2, 4.1, 0.15), B('oak', 0, 1.3, 0.35, 9, 2.6, 1.2)]);
model('conference', 'potted_plant_02', 8.6, -28.6, 0, 4.6);
model('conference', 'potted_plant_02', -10.6, -28.6, 0, 4.6);

/* break room: wall counter, fridge, island, bistro tables */
piece('break', 20, -29.05, 0, [B('white', 0, 1.5, 0, 16, 3, 1.9), R('quartz', 0, 3.06, 0.05, 16.1, 0.12, 2.05), B('white', 0, 6.7, 0.35, 16, 2.4, 1.2), B('metal', -3, 3.14, 0.1, 2.2, 0.05, 1.3)]);
piece('break', 28.5, -28.8, 0, [R('metal', 0, 3.3, 0, 2.7, 6.6, 2.5), B('charcoal', 0.9, 4.3, 1.27, 0.06, 2.2, 0.05)]);
piece('break', 18, -22.5, 0, [B('white', 0, 1.5, 0, 9, 3, 3), R('oak', 0, 3.08, 0, 9.6, 0.14, 3.8)]);
for (const dx of [-3, 0, 3]) piece('break', 18 + dx, -20, Math.PI, [C('metal', 0, 1.25, 0, 0.07, 2.5), C('orange', 0, 2.55, 0, 0.6, 0.2), C('metal', 0, 0.05, 0, 0.55, 0.08)]);
for (const [tx, tz] of [[13.5, -18], [25, -18.5]]) {
  piece('break', tx, tz, 0, [C('white', 0, 2.42, 0, 1.6, 0.1), C('metal', 0, 1.2, 0, 0.1, 2.3), C('metal', 0, 0.05, 0, 0.8, 0.08)]);
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) piece('break', tx + Math.sin(a) * 2.3, tz + Math.cos(a) * 2.3, a + Math.PI, sideChair(a % Math.PI ? 'yellow' : 'fabricLight'));
}
model('break', 'calathea_orbifolia_01', 13.5, -18, 0, 2.4, undefined, 2.47);

/* restrooms */
const toilet = () => [R('porcelain', 0, 0.75, 0.15, 1.35, 1.5, 2.1), R('porcelain', 0, 2.15, -0.75, 1.75, 1.3, 0.62), B('porcelain', 0, 1.53, 0.2, 1.4, 0.07, 1.9)];
const vanity = () => [R('quartz', 0, 2.85, 0, 4, 0.22, 1.8), R('porcelain', 0, 2.82, 0.05, 1.3, 0.3, 1.1), R('mirror', 0, 5.2, -0.86, 3.4, 2.8, 0.05)];
piece('menrr', 32.2, -28.6, 0, toilet());
piece('menrr', 35.5, -29.5, 0, [R('porcelain', 0, 2.6, 0, 1.3, 2, 0.8)]);
piece('menrr', 34, -27.6, 0, [B('charcoal', 0, 3.4, 0, 0.12, 5.2, 4.6)]);
piece('menrr', 36.3, -24, face(-1, 0), vanity());
piece('womenrr', 43, -28.6, 0, toilet());
piece('womenrr', 41, -27.2, 0, [B('charcoal', 0, 3.4, 0, 0.12, 5.2, 5.6)]);
piece('womenrr', 38.7, -24, face(1, 0), vanity());
model('womenrr', 'potted_plant_04', 38.4, -22.6, 0, 3, undefined, 2.96);

/* IT / electrical */
for (const z of [-11, -8, -5]) piece('it', 43.6, z, face(-1, 0), [R('black', 0, 3.6, 0, 2.6, 7.2, 2.6), B('cyan', 0, 5.6, 1.31, 1.8, 0.05, 0.02), B('cyan', 0, 4.4, 1.31, 1.8, 0.05, 0.02)]);
piece('it', 41, 3.3, 0, [B('steel', -2, 3.2, 0, 2.2, 3.8, 0.6), B('steel', 1, 3.2, 0, 2.2, 3.8, 0.6), B('charcoal', 3.2, 1.8, 0, 1.6, 3.6, 1.2)]);
piece('it', 36, 1, 0, [R('oak', 0, 2.42, 0, 4.6, 0.12, 2.2), B('steel', -2.1, 1.2, 0, 0.12, 2.36, 2), B('steel', 2.1, 1.2, 0, 0.12, 2.36, 2)]);
piece('it', 36, 3, Math.PI, taskChair());

/* elevator lobby: plants either side of the glass doors */
model('lobby', 'potted_plant_02', -10.6, 10.8, 0, 4.6); model('lobby', 'potted_plant_02', 10.6, 10.8, 0, 4.6);

/* reception: oak-faced desk facing the elevators, waiting area by the windows */
piece('reception', 0, 19, 0, [R('white', 0, 1.9, -0.6, 11, 3.8, 1.1), R('oak', 0, 3.86, -0.35, 11.4, 0.12, 1.7), R('white', 0, 2.42, 1.0, 10.6, 0.1, 2.2),
  B('oak', 0, 1.85, -1.17, 10.8, 3.4, 0.08), R('white', -5.2, 1.2, 1.2, 0.9, 2.4, 2.6), R('black', 2, 3.25, 1.6, 1.9, 1.15, 0.07)]);
piece('reception', 0, 21.6, Math.PI, taskChair());
piece('reception', -5.6, 26.2, 0, rug(10, 6.5));
model('reception', 'sofa_02', -5.6, 28.3, face(0, -1), 3.4, 0xe2e3e4);
model('reception', 'ArmChair_01', -9.8, 25, face(1, 0.2), 3.2, 0xf4f4f2);
model('reception', 'ArmChair_01', -1.4, 25, face(-1, 0.2), 3.2, 0xf4f4f2);
model('reception', 'side_table_01', -5.6, 25.4, 0, 3.3);
model('reception', 'potted_plant_02', 10.4, 28.4, 0, 5.4); model('reception', 'potted_plant_02', 10.6, 13.8, 0, 4.6);

/* air handlers in the mech rooms: housekeeping pad, cabinet, access doors on the service side */
const ahu = (w, d) => [B('white', 0, 0.2, 0, w + 0.6, 0.4, d + 0.6), B('steel', 0, 3.65, 0, w, 6.5, d),
  B('metal', w / 2 + 0.02, 3.6, -d * 0.22, 0.04, 5.2, d * 0.38), B('metal', w / 2 + 0.02, 3.6, d * 0.22, 0.04, 5.2, d * 0.38),
  B('charcoal', w / 2 + 0.07, 3.6, -d * 0.05, 0.06, 0.6, 0.12), B('charcoal', w / 2 + 0.07, 3.6, d * 0.39, 0.06, 0.6, 0.12)];
piece('mech1', -42.3, 26.6, 0, ahu(3.2, 5));
piece('mech2', 19.25, -4.2, Math.PI / 2, ahu(4.2, 7.5));
piece('mech3', 42.6, 8, Math.PI, ahu(3.2, 5.2));

/* lounge: grey rug, sofas, accent chairs, coffee table, plants */
piece('lounge', 37, 19.2, 0, rug(14, 13));
model('lounge', 'sofa_03', 37, 25.8, Math.PI, 3.1, 0xe9e9e6);
model('lounge', 'sofa_02', 44, 18.5, face(-1, 0), 3.4, 0xc9ccd0);
model('lounge', 'GreenChair_01', 31.8, 15.2, face(1, 0.5), 3.4, 0xf2b705);
model('lounge', 'GreenChair_01', 31.8, 21.2, face(1, -0.4), 3.4, 0xe8731c);
model('lounge', 'Ottoman_01', 37, 14.2, 0, 3.2, 0xbfc3c8);
model('lounge', 'modern_coffee_table_01', 37.5, 18.8, Math.PI / 2, 3.4);
model('lounge', 'potted_plant_02', 43.4, 28.3, 0, 5.4); model('lounge', 'potted_plant_02', 43.4, 13.6, 0, 5);
model('lounge', 'potted_plant_04', 37.5, 18.8, 0, 3.4, undefined, 1.33);
piece('lounge', 29.4, 7.4, 0, [R('oak', 0, 3.6, 0, 3.2, 7.2, 1.4)]);

/* door leaves, all open (oak; glass where the opening is glass) */
for (const d of DOORS) {
  const len = (d.b - d.a) / d.leaves;
  for (let k = 0; k < d.leaves; k++) {
    const end = k === 1 || d.far, hinge = end ? d.b : d.a, sign = end ? -1 : 1, m = d.glass ? 'glass' : 'oak';
    const off = d.swing * (len / 2 + 0.22);
    const parts = d.axis === 'x' ? [B(m, 0, 3.55, 0, 0.13, 7.1, len)] : [B(m, 0, 3.55, 0, len, 7.1, 0.13)];
    const x = d.axis === 'x' ? hinge + sign * 0.12 : d.c + off, z = d.axis === 'x' ? d.c + off : hinge + sign * 0.12;
    PIECES.push({ room: (roomAt(x, z) || { id: 'corridor' }).id, x, z, ry: 0, parts, door: true });
  }
}
