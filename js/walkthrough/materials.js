// Physically based materials with procedural textures (wood grain, planks, fabric, tile, blueprint paper). No texture downloads.
import * as THREE from 'three';
import { WALLS, SUITE } from './layout.js';

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let ANISO = 8;
function tex(c, { repeat = [1, 1], srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* oak grain along u */
function woodCanvas(base = [214, 178, 124], w = 1024, h = 512) {
  const [c, g] = canvas(w, h);
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = rnd() * h, amp = 2 + rnd() * 6, freq = 0.002 + rnd() * 0.006, ph = rnd() * 6;
    const dark = rnd() < 0.55;
    g.strokeStyle = dark ? `rgba(120,80,40,${0.05 + rnd() * 0.12})` : `rgba(255,240,210,${0.05 + rnd() * 0.1})`;
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.3; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
    g.stroke();
  }
  for (let i = 0; i < 18; i++) {   // a few soft knots/flecks
    g.fillStyle = `rgba(110,72,36,${0.04 + rnd() * 0.05})`;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 16, 2 + rnd() * 4, 0, 0, 7); g.fill();
  }
  return c;
}
/* oak plank floor: 6 in. boards, staggered joints; 1 tile = 8 ft x 8 ft */
function planksCanvas() {
  const S = 1024, [c, g] = canvas(S, S), board = S / 16;
  const grain = woodCanvas([206, 170, 118], 1024, 256);
  for (let r = 0; r < 16; r++) {
    let x = -rnd() * S * 0.5;
    while (x < S) {
      const len = S * (0.35 + rnd() * 0.45);
      const tone = 0.9 + rnd() * 0.2;
      g.save(); g.filter = `brightness(${tone})`;
      g.drawImage(grain, rnd() * 400, rnd() * 180, 600, 60, x, r * board, len, board);
      g.restore();
      g.fillStyle = 'rgba(90,60,30,0.28)'; g.fillRect(x, r * board, 1.5, board);
      x += len;
    }
    g.fillStyle = 'rgba(90,60,30,0.22)'; g.fillRect(0, r * board, S, 1.2);
  }
  return c;
}
function noiseCanvas(base, spread, S = 512, fleck = 0) {
  const [c, g] = canvas(S, S), img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const n = (rnd() - 0.5) * spread;
    img.data[i * 4] = base[0] + n; img.data[i * 4 + 1] = base[1] + n; img.data[i * 4 + 2] = base[2] + n; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < fleck; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
  return c;
}
/* woven rug: heather grey with a fine weave and a darker border band */
function rugCanvas(base) {
  const S = 512, c = noiseCanvas(base, 26, S), g = c.getContext('2d');
  g.globalAlpha = 0.07;
  for (let i = 0; i < S; i += 3) { g.fillStyle = i % 6 ? '#000' : '#fff'; g.fillRect(0, i, S, 1); g.fillRect(i, 0, 1, S); }
  return c;
}
function tileCanvas() {
  const S = 512, c = noiseCanvas([236, 236, 233], 8, S), g = c.getContext('2d');
  g.strokeStyle = 'rgba(150,150,145,0.55)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * S / 4, 0); g.lineTo(i * S / 4, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 4); g.lineTo(S, i * S / 4); g.stroke(); }
  return c;
}

/* blueprint paper: white sheet, faint grid, graphite plan lines, dimension strings, grid bubbles */
export const PAPER_SIZE = 380;
function paperCanvas() {
  const S = 4096, F = S / PAPER_SIZE, O = PAPER_SIZE / 2;
  const X = (x) => (x + O) * F, Z = (z) => (z + O) * F;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, S, S);
  // grid
  for (let v = -O; v <= O; v += 4) {
    const major = Math.round(v) % 20 === 0;
    g.strokeStyle = major ? 'rgba(120,140,160,0.16)' : 'rgba(120,140,160,0.07)'; g.lineWidth = major ? 1.4 : 0.8;
    g.beginPath(); g.moveTo(X(v), 0); g.lineTo(X(v), S); g.stroke();
    g.beginPath(); g.moveTo(0, Z(v)); g.lineTo(S, Z(v)); g.stroke();
  }
  const ink = (a) => `rgba(52,60,72,${a})`;
  // neighbouring plans (invented): double-line walls, doors, stairs, columns
  const plan = (x0, z0, w, d, rooms) => {
    g.strokeStyle = ink(0.5); g.lineWidth = 3.2; g.strokeRect(X(x0), Z(z0), w * F, d * F);
    g.lineWidth = 1.2; g.strokeRect(X(x0) + 0.7 * F, Z(z0) + 0.7 * F, (w - 1.4) * F, (d - 1.4) * F);
    g.strokeStyle = ink(0.36); g.lineWidth = 1.4;
    for (let i = 0; i < rooms; i++) {
      const vx = x0 + 6 + rnd() * (w - 12), hz = z0 + 6 + rnd() * (d - 12);
      if (rnd() < 0.5) { g.beginPath(); g.moveTo(X(vx), Z(z0)); g.lineTo(X(vx), Z(z0 + d * (0.3 + rnd() * 0.7))); g.stroke(); }
      else { g.beginPath(); g.moveTo(X(x0), Z(hz)); g.lineTo(X(x0 + w * (0.3 + rnd() * 0.7)), Z(hz)); g.stroke(); }
      const ax = X(x0 + 4 + rnd() * (w - 8)), az = Z(z0 + 4 + rnd() * (d - 8));
      g.beginPath(); g.arc(ax, az, 3 * F, 0, Math.PI / 2); g.stroke(); g.beginPath(); g.moveTo(ax, az); g.lineTo(ax + 3 * F, az); g.stroke();
    }
    for (let cx = x0 + 10; cx < x0 + w - 4; cx += 20) for (let cz = z0 + 10; cz < z0 + d - 4; cz += 20) {
      g.fillStyle = ink(0.28); g.fillRect(X(cx) - 0.7 * F, Z(cz) - 0.7 * F, 1.4 * F, 1.4 * F);
    }
  };
  plan(-150, -150, 92, 78, 9); plan(-46, -160, 100, 96, 11); plan(70, -140, 88, 70, 8);
  plan(-160, -40, 82, 100, 10); plan(66, -42, 96, 74, 9); plan(-150, 74, 120, 74, 10);
  plan(-10, 66, 74, 92, 8); plan(78, 50, 84, 104, 10);
  // stairs in a neighbouring core
  g.strokeStyle = ink(0.34); g.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(X(54), Z(-110 + i * 1)); g.lineTo(X(64), Z(-110 + i * 1)); g.stroke(); }
  // this suite: extension lines, dimension strings, grid bubbles
  g.strokeStyle = ink(0.42); g.fillStyle = ink(0.6); g.lineWidth = 1.3;
  g.font = `${1.9 * F}px Inter, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const dimH = (x0, x1, z, label) => {
    g.beginPath(); g.moveTo(X(x0), Z(z)); g.lineTo(X(x1), Z(z)); g.stroke();
    for (const x of [x0, x1]) { g.beginPath(); g.moveTo(X(x) - 0.8 * F, Z(z) + 0.8 * F); g.lineTo(X(x) + 0.8 * F, Z(z) - 0.8 * F); g.stroke(); g.beginPath(); g.moveTo(X(x), Z(z) - 1.5 * F); g.lineTo(X(x), Z(z) + 4 * F); g.stroke(); }
    g.fillStyle = '#fbfbf9'; g.fillRect(X((x0 + x1) / 2) - 5 * F, Z(z) - 1.2 * F, 10 * F, 2.4 * F); g.fillStyle = ink(0.62); g.fillText(label, X((x0 + x1) / 2), Z(z));
  };
  const dimV = (z0, z1, x, label) => {
    g.beginPath(); g.moveTo(X(x), Z(z0)); g.lineTo(X(x), Z(z1)); g.stroke();
    for (const z of [z0, z1]) { g.beginPath(); g.moveTo(X(x) - 0.8 * F, Z(z) + 0.8 * F); g.lineTo(X(x) + 0.8 * F, Z(z) - 0.8 * F); g.stroke(); g.beginPath(); g.moveTo(X(x) - 1.5 * F, Z(z)); g.lineTo(X(x) + 4 * F, Z(z)); g.stroke(); }
    g.save(); g.translate(X(x), Z((z0 + z1) / 2)); g.rotate(-Math.PI / 2);
    g.fillStyle = '#fbfbf9'; g.fillRect(-5 * F, -1.2 * F, 10 * F, 2.4 * F); g.fillStyle = ink(0.62); g.fillText(label, 0, 0); g.restore();
  };
  dimH(SUITE.x0, SUITE.x1, SUITE.z0 - 7, `90'-0"`); dimH(SUITE.x0, -12, SUITE.z0 - 12, `33'-0"`); dimH(-12, 30, SUITE.z0 - 12, `42'-0"`); dimH(30, SUITE.x1, SUITE.z0 - 12, `15'-0"`);
  dimV(SUITE.z0, SUITE.z1, SUITE.x0 - 7, `60'-0"`); dimV(SUITE.z0, -14, SUITE.x0 - 12, `16'-0"`); dimV(-14, SUITE.z1, SUITE.x0 - 12, `44'-0"`);
  dimH(SUITE.x0, SUITE.x1, SUITE.z1 + 8, `90'-0"`); dimV(SUITE.z0, SUITE.z1, SUITE.x1 + 8, `60'-0"`);
  const bub = (x, z, t) => { g.strokeStyle = ink(0.5); g.beginPath(); g.arc(X(x), Z(z), 2.2 * F, 0, 7); g.stroke(); g.fillStyle = ink(0.65); g.fillText(t, X(x), Z(z)); };
  g.setLineDash([2.2 * F, 1.2 * F]); g.strokeStyle = ink(0.22);
  [-45, -15, 15, 45].forEach((x, i) => { g.beginPath(); g.moveTo(X(x), Z(SUITE.z0 - 18)); g.lineTo(X(x), Z(SUITE.z1 + 16)); g.stroke(); });
  [-30, 0, 30].forEach((z) => { g.beginPath(); g.moveTo(X(SUITE.x0 - 18), Z(z)); g.lineTo(X(SUITE.x1 + 16), Z(z)); g.stroke(); });
  g.setLineDash([]);
  [-45, -15, 15, 45].forEach((x, i) => bub(x, SUITE.z0 - 20.5, 'ABCD'[i]));
  [-30, 0, 30].forEach((z, i) => bub(SUITE.x0 - 20.5, z, String(i + 1)));
  // suite plan itself (under the model, peeks out at the edges)
  g.strokeStyle = ink(0.55); g.lineWidth = 2;
  for (const w of WALLS) { g.beginPath(); g.moveTo(X(w.x1), Z(w.z1)); g.lineTo(X(w.x2), Z(w.z2)); g.stroke(); }
  // title block corner + north arrow
  g.strokeStyle = ink(0.4); g.lineWidth = 2; g.strokeRect(X(100), Z(118), 72 * F, 46 * F);
  g.beginPath(); g.moveTo(X(100), Z(132)); g.lineTo(X(172), Z(132)); g.moveTo(X(140), Z(118)); g.lineTo(X(140), Z(164)); g.stroke();
  g.fillStyle = ink(0.55); g.textAlign = 'left'; g.font = `600 ${2.4 * F}px Inter, Arial, sans-serif`;
  g.fillText('SAMPLE TI BUILD-OUT', X(103), Z(124)); g.font = `${1.8 * F}px Inter, Arial, sans-serif`; g.fillText('FLOOR PLAN  ·  A-101', X(103), Z(128.5));
  g.beginPath(); g.arc(X(-62), Z(-48), 4 * F, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(X(-62), Z(-54)); g.lineTo(X(-63.6), Z(-47)); g.lineTo(X(-60.4), Z(-47)); g.closePath(); g.fill();
  // fade the sheet out at the edges
  const grd = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
  grd.addColorStop(0, 'rgba(251,251,249,0)'); grd.addColorStop(1, 'rgba(251,251,249,1)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  return c;
}

export function makeMaterials(renderer, { mobile }) {
  ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const oakMap = tex(woodCanvas());
  const M = {
    oak: P({ map: oakMap, color: 0xffffff, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    white: P({ color: 0xf4f4f1, roughness: 0.55, clearcoat: 0.1 }),
    wall: P({ color: 0xf5f5f2, roughness: 0.92 }),
    coreWall: P({ color: 0xc9cdd1, roughness: 0.9 }),   // existing concrete core: reads apart from the new white partitions
    wallOut: P({ color: 0x9a9ea3, roughness: 0.9 }),
    cap: P({ color: 0x34383d, roughness: 0.6 }),
    charcoal: P({ color: 0x3a3e44, roughness: 0.85, sheen: 0.4, sheenColor: 0x555a60 }),
    black: P({ color: 0x15171a, roughness: 0.25, clearcoat: 0.6 }),
    metal: P({ color: 0xb8bec4, roughness: 0.3, metalness: 0.85 }),
    steel: P({ color: 0x9aa1a8, roughness: 0.42, metalness: 0.7 }),
    fabricLight: P({ color: 0xd9dbde, roughness: 0.95, sheen: 0.6, sheenColor: 0xffffff }),
    yellow: P({ color: 0xf2b705, roughness: 0.8, sheen: 0.4, sheenColor: 0xffe28a }),
    orange: P({ color: 0xe8731c, roughness: 0.8, sheen: 0.4, sheenColor: 0xffb27a }),
    quartz: P({ color: 0xf0f0ee, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    porcelain: P({ color: 0xffffff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    mirror: P({ color: 0xdfe6ea, roughness: 0.02, metalness: 1 }),
    cyan: new THREE.MeshBasicMaterial({ color: 0x00c8e8 }),
    glass: P({ color: 0xe8f6fa, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, ior: 1.5, specularIntensity: 1, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide }),
    rug: P({ map: tex(rugCanvas([150, 153, 157]), { repeat: [3, 3] }), roughness: 1, sheen: 0.5, sheenColor: 0xd0d4d8 }),
    rugDark: P({ map: tex(rugCanvas([108, 112, 117]), { repeat: [3, 3] }), roughness: 1, sheen: 0.5, sheenColor: 0xb0b4b8 }),
    slab: P({ color: 0xcfd2d5, roughness: 0.9 }),
    planLine: new THREE.LineBasicMaterial({ color: 0x2c333b }),
  };
  const floorMaps = {
    pale: () => tex(noiseCanvas([233, 232, 228], 7, 256), { repeat: [1, 1] }),
    oak: () => tex(planksCanvas()),
    carpet: () => tex(rugCanvas([128, 132, 137])),
    tile: () => tex(tileCanvas()),
    concrete: () => tex(noiseCanvas([196, 198, 200], 14, 256, 1500)),
  };
  const cache = {};
  M.floor = (kind, w, d) => {
    const per = { pale: 10, oak: 8, carpet: 6, tile: 4, concrete: 10 }[kind];
    if (!cache[kind]) cache[kind] = floorMaps[kind]();
    const t = cache[kind].clone(); t.needsUpdate = true; t.repeat.set(w / per, d / per);
    return P({ map: t, roughness: { pale: 0.42, oak: 0.5, carpet: 1, tile: 0.3, concrete: 0.75 }[kind],
      clearcoat: { pale: 0.35, oak: 0.3, carpet: 0, tile: 0.4, concrete: 0.1 }[kind], clearcoatRoughness: 0.35 });
  };
  M.paper = new THREE.MeshStandardMaterial({ map: tex(paperCanvas()), roughness: 0.95 });
  M.paper.map.anisotropy = ANISO;
  return M;
}
