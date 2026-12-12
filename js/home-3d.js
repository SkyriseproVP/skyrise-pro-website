/**
 * Skyrise Pro homepage in 3D (2026-12-11).
 *
 * Victor: the Live Court Vision project clock, the charts on YOUR TI PROJECT DASHBOARD,
 * the COURT VISION — PROJECT TRACKER court and "What the slip costs as it grows" "should
 * all be in 3D". Brief: a TI suite builds itself behind the countdown (numbers on frosted
 * glass, 3 floating glass tags, one cyan line trace); the dashboard charts become tilted
 * glass cards whose stats count up and whose charts animate in once; the slip-cost graph
 * gets a 3D suite on its left with day-blocks stacking grey, then cyan, then amber; the
 * court gets player tokens, a real ball that arcs between them, a shake on a steal and a
 * swish at the end (no confetti: Victor 2026-12-11, just the words "Secured CO"). Light grey and white, cyan accent,
 * sample data only, fast on a phone.
 *
 * Every figure is read from what the page already shows (the live-project record, the
 * Chart.js datasets, the calculator's own SVG path), so a 3D bar always stops where the
 * flat chart and its words say. One WebGL renderer for every scene, drawn only while on
 * screen; without WebGL nothing changes and the flat versions stay.
 */
// three.js from jsdelivr, with esm.sh as the second source (both allowed by the site's CSP).
// If neither loads, nothing below runs and the flat page stays as it is.
let THREE = null;
for (const src of ['https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', 'https://esm.sh/three@0.170.0/build/three.module.js']) {
  try { THREE = await import(src); break; } catch (_) { /* try the next source */ }
}

const D = document, W = window;
const REDUCE = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHONE = W.matchMedia('(max-width: 700px)').matches;
const DPR = Math.min(W.devicePixelRatio || 1, PHONE ? 1.6 : 2);
const $ = (s, r = D) => r.querySelector(s);
const $$ = (s, r = D) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) : '');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CYAN = THREE ? new THREE.Color('#00c8e8') : null;

/* ── one renderer ─────────────────────────────────────────────────────────── */
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: D.createElement('canvas'), antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !PHONE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setScissorTest(true);
} catch (e) { renderer = null; }

let cap = { w: 0, h: 0 };
function ensure(w, h) {
  if (w <= cap.w && h <= cap.h) return;
  cap = { w: Math.max(w, cap.w), h: Math.max(h, cap.h) };
  renderer.setSize(cap.w, cap.h, false);
}

let ENV = null;
function env() {
  if (ENV) return ENV;
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  s.add(new THREE.Mesh(new THREE.BoxGeometry(24, 12, 24), new THREE.MeshBasicMaterial({ color: 0x8a96a6, side: THREE.BackSide })));
  const panel = (x, y, z, sx, sy, sz, i) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i * 1.04) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); s.add(m); };
  panel(0, 5.9, 0, 14, 0.1, 9, 3.2); panel(-11.9, 3, 1, 0.1, 5, 12, 2.4); panel(11.9, 3.5, -3, 0.1, 4, 7, 1.8); panel(0, 2.5, -11.9, 10, 3, 0.1, 1.4);
  const pm = new THREE.PMREMGenerator(renderer);
  ENV = pm.fromScene(s, 0.035).texture; pm.dispose();
  return ENV;
}

/* ── geometry + materials ─────────────────────────────────────────────────── */
function roundedRect(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  r = Math.max(0.001, Math.min(r, w / 2 - 0.001, d / 2 - 0.001));
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A rounded bar standing from y=0 to y=1 (scale.y sets its height).
const BAR = (() => {
  const cache = new Map();
  return (w, d, r = 0.06) => {
    const k = w + '|' + d + '|' + r; if (cache.has(k)) return cache.get(k);
    const g = new THREE.ExtrudeGeometry(roundedRect(w, d, r), { depth: 1, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(-Math.PI / 2); cache.set(k, g); return g;
  };
})();
const box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.8, ...o });
const matte = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, envMapIntensity: 0.6, ...o });
function glowTex() {
  const c = D.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let GLOW = null; const glow = () => (GLOW = GLOW || glowTex());
function lights(scene, o = {}) {
  scene.add(new THREE.HemisphereLight(0xffffff, o.ground || 0xc9d3de, o.hemi == null ? 0.9 : o.hemi));
  const key = new THREE.DirectionalLight(0xffffff, o.key == null ? 1.6 : o.key);
  key.position.set(o.kx || 6, o.ky || 12, o.kz || 8);
  if (o.shadow && renderer.shadowMap.enabled) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    const s = o.shadow; Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 60 });
  }
  scene.add(key);
  return key;
}

/* ── views: one scene each, drawn into its own 2D canvas ──────────────────── */
const views = new Set();
let raf = 0, lastFrame = 0;
const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
function loop(now) {
  raf = 0;
  let again = false;
  // Phones: a held scene (the court, the suite's slow turn) runs at 30 frames a second.
  const throttle = PHONE && now - lastFrame < 31;
  for (const v of views) {
    if (!v.visible) continue;
    const act = v.active(now);
    if (v.dirty || (act && !throttle)) v.draw(now);
    if (act) again = true;
  }
  if (!throttle) lastFrame = now;
  if (again) kick();
}
const io = new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target.__v; if (!v) return;
  v.visible = e.isIntersecting;
  if (v.visible && !v.seen && v.ready) v.start();
  v.dirty = true; kick();
}), { rootMargin: '120px 0px', threshold: 0.12 });
// A scene builds (and compiles its shaders) about a screen before it scrolls in, so the flat
// version never flashes first; it only animates once it is actually on screen.
const nearIO = new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target.__v; if (!v || !e.isIntersecting || v.built) return;
  nearIO.unobserve(e.target); v.draw(performance.now());
}), { rootMargin: '1400px 0px' });
const ro = new ResizeObserver((es) => es.forEach((e) => { const v = e.target.__v; if (v) { v.dirty = true; kick(); } }));

class View {
  constructor(host, o) {
    this.o = o; this.host = host; host.__v = this;
    this.cv = D.createElement('canvas'); this.cv.className = 'h3d-cv'; this.cv.setAttribute('aria-hidden', 'true');
    this.lay = D.createElement('div'); this.lay.className = 'h3d-lay'; this.lay.setAttribute('aria-hidden', 'true');
    host.append(this.cv, this.lay);
    this.ctx = this.cv.getContext('2d');
    this.cam = new THREE.PerspectiveCamera(o.fov || 30, 1, 0.1, 500);
    this.target = new THREE.Vector3(); this.yaw = o.yaw || 0; this.pitch = o.pitch == null ? 0.5 : o.pitch; this.r = 20;
    this.w = 0; this.h = 0; this.t0 = 0; this.seen = false; this.ready = false; this.built = false; this.labels = []; this.tweens = []; this.end = 0;
    views.add(this); io.observe(host); nearIO.observe(host); ro.observe(host);
  }
  reset() {
    this.scene = new THREE.Scene(); this.scene.environment = env(); this.scene.environmentIntensity = this.o.envI == null ? 0.8 : this.o.envI;
    this.tweens = []; this.labels = []; this.fitPts = []; this.end = 0; this.tick = null; this.lay.textContent = '';
    this.pad = Object.assign({ l: 10, r: 10, t: 10, b: 10 }, this.o.pad ? this.o.pad(this) : {});
  }
  tween(delay, dur, fn, ease = easeOut) { this.tweens.push({ delay, dur, fn, ease }); this.end = Math.max(this.end, delay + dur); fn(REDUCE ? 1 : 0); }
  label(html, p, o = {}) {
    const el = D.createElement('div'); el.className = 'h3d-l ' + (o.cls || ''); el.innerHTML = html; this.lay.appendChild(el);
    const L = { el, p: p.clone(), ax: o.ax || 'c', ay: o.ay || 'b', dx: o.dx || 0, dy: o.dy || 0, at: o.at || 0, sz: null, alpha: 1, avoid: !!o.avoid };
    this.labels.push(L); return L;
  }
  build() {
    this.reset();
    this.o.build(this);
    this.built = true; this.ready = false;
    if (!this.o.fixed) this.fit(); else this.o.fixed(this);
    const my = this.scene, go = () => { if (this.scene !== my) return; this.ready = true; if (this.visible && !this.seen) this.start(); this.dirty = true; kick(); };
    if (renderer.compileAsync) renderer.compileAsync(this.scene, this.cam).then(go, go); else go();
  }
  start() { this.seen = true; this.t0 = REDUCE ? -1e9 : performance.now() + 100; kick(); }
  replay() { if (!this.seen) return; this.t0 = REDUCE ? -1e9 : performance.now(); this.dirty = true; kick(); }
  active(now) { if (this.tick && !REDUCE && this.seen) return true; return this.seen && now < this.t0 + this.end + 300; }
  place(yawOff = 0) {
    const y = this.yaw + yawOff, p = this.pitch, r = this.r;
    this.cam.position.set(this.target.x + r * Math.cos(p) * Math.sin(y), this.target.y + r * Math.sin(p), this.target.z + r * Math.cos(p) * Math.cos(y));
    this.cam.lookAt(this.target); this.cam.updateMatrixWorld();
  }
  fit() {
    if (!this.w || !this.h || !this.fitPts.length) return;
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix();
    const { l, r, t, b } = this.pad, mx0 = -1 + 2 * l / this.w, mx1 = 1 - 2 * r / this.w, my0 = -1 + 2 * b / this.h, my1 = 1 - 2 * t / this.h;
    const v = new THREE.Vector3();
    for (let pass = 0; pass < 4; pass++) {
      let lo = 1, hi = 400;
      for (let i = 0; i < 24; i++) {
        this.r = (lo + hi) / 2; this.place();
        let ok = true;
        for (const p of this.fitPts) { v.copy(p).project(this.cam); if (v.z > 1 || v.x < mx0 || v.x > mx1 || v.y < my0 || v.y > my1) { ok = false; break; } }
        if (ok) hi = this.r; else lo = this.r;
      }
      this.r = hi; this.place();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of this.fitPts) { v.copy(p).project(this.cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const ex = (x0 + x1) / 2 - (mx0 + mx1) / 2, ey = (y0 + y1) / 2 - (my0 + my1) / 2;
      if (Math.abs(ex) + Math.abs(ey) < 0.004) break;
      const hh = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * this.r, ww = hh * this.cam.aspect;
      const right = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
      this.target.addScaledVector(right, ex * ww).addScaledVector(up, ey * hh);
    }
  }
  draw(now) {
    // The page zooms <body> per breakpoint: the canvas renders at the size on screen (rw x rh),
    // the labels are placed in the page's own pixels (w x h).
    const rect = this.host.getBoundingClientRect(), rw = Math.max(1, Math.round(rect.width)), rh = Math.max(1, Math.round(rect.height));
    const w = this.host.offsetWidth, h = this.host.offsetHeight;
    if (!w || !h || !rect.width) return;
    if (w !== this.w || h !== this.h || rw !== this.rw) {
      this.w = w; this.h = h; this.rw = rw; this.rh = rh; this.cv.width = Math.round(rw * DPR); this.cv.height = Math.round(rh * DPR);
      this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
      this.labels.forEach((L) => { L.sz = null; });
      if (!this.built) this.build(); else if (this.o.fixed) this.o.fixed(this); else { this.pad = Object.assign({ l: 10, r: 10, t: 10, b: 10 }, this.o.pad ? this.o.pad(this) : {}); this.fit(); }
    }
    if (!this.built || !this.ready) return;
    const t = REDUCE ? 1e9 : now - this.t0;
    for (const tw of this.tweens) tw.fn(this.seen ? tw.ease(clamp((t - tw.delay) / tw.dur, 0, 1)) : 0);
    let yawOff = 0;
    if (this.tick) yawOff = this.tick(REDUCE ? 0 : now / 1000, t) || 0;
    this.place(yawOff);
    if (this.shake) this.shake(this.cam, now);
    ensure(rw, rh);
    renderer.setViewport(0, 0, rw, rh); renderer.setScissor(0, 0, rw, rh);
    renderer.setClearColor(this.o.clear == null ? 0x000000 : this.o.clear, this.o.clear == null ? 0 : 1);
    renderer.render(this.scene, this.cam);
    const src = renderer.domElement, sw = Math.round(rw * DPR), sh = Math.round(rh * DPR);
    this.ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    this.ctx.drawImage(src, 0, src.height - sh, sw, sh, 0, 0, this.cv.width, this.cv.height);
    this.placeLabels(t);
    this.dirty = false;
  }
  placeLabels(t) {
    const v = new THREE.Vector3(), taken = [];
    for (const L of this.labels) {
      if (!L.sz) L.sz = { w: L.el.offsetWidth, h: L.el.offsetHeight };
      v.copy(L.follow ? L.follow() : L.p).project(this.cam);
      if (v.z > 1) { L.el.style.opacity = 0; continue; }
      let x = (v.x + 1) / 2 * this.w + L.dx, y = (1 - v.y) / 2 * this.h + L.dy;
      x -= L.ax === 'c' ? L.sz.w / 2 : L.ax === 'r' ? L.sz.w : 0;
      y -= L.ay === 'b' ? L.sz.h : L.ay === 'm' ? L.sz.h / 2 : 0;
      x = clamp(x, 2, this.w - L.sz.w - 2); y = clamp(y, 2, this.h - L.sz.h - 2);
      if (L.avoid) {
        // step down past any label already placed where this one would sit
        for (let pass = 0; pass < 6; pass++) {
          const hit = taken.find((r) => x < r.x + r.w + 4 && x + L.sz.w + 4 > r.x && y < r.y + r.h + 3 && y + L.sz.h + 3 > r.y);
          if (!hit) break; y = hit.y + hit.h + 4;
        }
        taken.push({ x, y, w: L.sz.w, h: L.sz.h });
      }
      L.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      const a = this.seen ? clamp((t - L.at) / 320, 0, 1) : 0;
      L.el.style.opacity = a * L.alpha;
    }
  }
  // A screen point (0..1 from the top-left of the host) dropped onto the plane y = h.
  floorAt(px, py, h = 0) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(px * 2 - 1, 1 - py * 2), this.cam);
    const out = new THREE.Vector3(); ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -h), out); return out;
  }
}

/* ── styles (only added when 3D runs) ─────────────────────────────────────── */
function css() {
  const s = D.createElement('style'); s.id = 'h3d-css';
  s.textContent = `
.h3d-host{position:relative}
.h3d-cv{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.h3d-lay{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.h3d-l{position:absolute;left:0;top:0;opacity:0;white-space:nowrap;will-change:transform,opacity;transition:opacity .2s linear}
/* 1 · live clock: the suite behind, the numbers on frosted glass */
#live-build .rcd.h3d-on{position:relative;isolation:isolate;overflow:hidden}
#live-build .rcd.h3d-on>*{position:relative;z-index:1}
#live-build .rcd.h3d-on .rcd-u,#live-build .rcd.h3d-on .rcd-body{background:rgba(255,255,255,.6);-webkit-backdrop-filter:blur(14px) saturate(150%);backdrop-filter:blur(14px) saturate(150%);border:1px solid rgba(255,255,255,.85);box-shadow:0 6px 22px rgba(10,40,70,.08)}
#live-build .rcd.h3d-on .rcd-body{border-radius:12px;padding:14px 18px}
#live-build .rcd.h3d-on .rcd-ring{-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-radius:50%}
.h3d-tag{display:flex;align-items:center;gap:7px;padding:7px 11px 7px 9px;border-radius:8px;background:rgba(255,255,255,.66);-webkit-backdrop-filter:blur(12px) saturate(160%);backdrop-filter:blur(12px) saturate(160%);border:1px solid rgba(255,255,255,.9);box-shadow:0 8px 24px rgba(10,40,70,.12);font:600 11.5px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;color:#0a1628}
.h3d-tag i{width:7px;height:7px;border-radius:50%;background:#00c8e8;box-shadow:0 0 0 3px rgba(0,200,232,.18);flex:none}
.h3d-tag b{font-family:'Orbitron',sans-serif;font-size:10px;letter-spacing:.8px;font-weight:700}
.h3d-tag span{color:rgba(10,22,40,.62);font-weight:500}
/* the dial as a 3D instrument; the numbers stay crisp HTML on top */
#live-build .rcd-ring.h3d-on{background:none;box-shadow:none;overflow:visible;width:164px;height:164px}
#live-build .rcd-ring.h3d-on .rcd-clock{font-size:32px}
@media (max-width:700px){#live-build .rcd-ring.h3d-on{width:150px;height:150px}}
#live-build .rcd-ring.h3d-on>svg{visibility:hidden}
#live-build .rcd-ring.h3d-on::after{display:none}
#live-build .rcd-ring>.h3d-dial{position:absolute;inset:-16px -16px -22px -16px;z-index:0;pointer-events:none}
#live-build .rcd-ring.h3d-on .rcd-ring-mid{z-index:1;transform:translateY(-4px)}
#live-build .rcd-ring.h3d-on .rcd-clock{text-shadow:0 0 14px rgba(0,229,255,.55),0 2px 0 rgba(0,40,60,.9)}
/* the hours, minutes and seconds as thick glass tiles */
#live-build .rcd.h3d-on .rcd-units{perspective:700px}
#live-build .rcd.h3d-on .rcd-u{transform:rotateX(16deg);transform-origin:50% 100%;border-radius:11px;box-shadow:0 1px 0 rgba(255,255,255,.9) inset,0 3px 0 #cfe3ec,0 6px 0 #b9d4df,0 14px 22px rgba(10,40,70,.14)}
#live-build .rcd.h3d-on .rcd-u-days{box-shadow:0 1px 0 rgba(255,255,255,.9) inset,0 3px 0 #9fe3f2,0 6px 0 #6fd3e8,0 14px 24px rgba(0,150,190,.2)}
#live-build .rcd.h3d-on .rcd-u-n{text-shadow:0 1px 0 #fff,0 2px 0 rgba(10,22,40,.12)}
@media (max-width:700px){#live-build .rcd.h3d-on{--h3d-stage:210px}.h3d-tag{font-size:10.5px;padding:6px 9px 6px 8px}.h3d-tag b{font-size:9px}}
/* 2 · dashboard: tilted glass cards, 3D charts */
#dashboard.h3d-on .chart-card{transition:transform .35s cubic-bezier(.2,.7,.2,1),border-color .35s;background:linear-gradient(160deg,rgba(255,255,255,.075),rgba(255,255,255,.02));-webkit-backdrop-filter:blur(14px) saturate(140%);backdrop-filter:blur(14px) saturate(140%);border:1px solid rgba(0,200,232,.28);box-shadow:0 24px 50px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12)}
#dashboard.h3d-on .chart-card:hover{transform:translateY(-4px);border-color:rgba(0,200,232,.6)}
#dashboard.h3d-on .kpi-card{transition:transform .35s cubic-bezier(.2,.7,.2,1)}
#dashboard.h3d-on .kpi-card:hover{transform:translateY(-3px)}
.h3d-chart{position:absolute;inset:0}
.h3d-chartwrap.h3d-on>canvas{visibility:hidden}
.h3d-ax{font:600 9.5px/1 system-ui,-apple-system,"Segoe UI",sans-serif;color:rgba(232,248,255,.62);letter-spacing:.2px}
.h3d-val{font:700 10px/1 'Orbitron',sans-serif;color:#e8f8ff;letter-spacing:.4px;text-shadow:0 1px 6px rgba(0,0,0,.6)}
.h3d-val.o{color:#ffb38f}.h3d-val.c{color:#7fe8f8}
/* 3 · court */
#csCourtWrap.h3d-on>img{visibility:hidden}
#csCourtWrap>.h3d-court{position:absolute;inset:0;z-index:0;border-radius:14px;overflow:hidden}
.dc-court-inner.h3d-on>img{visibility:hidden}
.dc-court-inner>.h3d-court{position:absolute;inset:0;z-index:0;overflow:hidden}
.dc-court-inner.h3d-on .dc-ap{background:none}
.dc-court-inner.h3d-on .dc-ap-ball{display:none}
#csCourtWrap.h3d-on .cs-pin .ring{opacity:0}
#csCourtWrap.h3d-on #csBall,#csCourtWrap.h3d-on #csHoopRing,#csCourtWrap.h3d-on #csHoopNet{visibility:hidden!important}
#csCourtWrap.h3d-on #csStealOverlay{background:rgba(229,62,62,.14)!important}
/* the flat shot's glow particles: the 3D ball replaces them */
#csCourtWrap.h3d-on>div[style*="radial-gradient"][style*="border-radius:50%"],#csCourtWrap.h3d-on>div[style*="radial-gradient"][style*="border-radius: 50%"]{display:none!important}
/* 4 · slip cost */
.h3d-slipwrap.h3d-on>svg{visibility:hidden}
.h3d-slip{position:absolute;inset:0}
.h3d-slip .h3d-ax{color:rgba(10,22,40,.55)}
.h3d-end{font:800 13px/1 'Orbitron',sans-serif;color:#0a1628;background:rgba(255,255,255,.78);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(245,165,36,.55);border-radius:8px;padding:6px 9px;box-shadow:0 6px 18px rgba(10,40,70,.12)}
.h3d-key{display:flex;gap:12px;flex-wrap:wrap;margin:6px 0 0;font:500 11px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:rgba(10,22,40,.6)}
.h3d-key i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px}
`;
  D.head.appendChild(s);
}

/* ── the TI suite (used behind the clock and beside the slip chart) ───────── */
// Sample layout only: a generic office suite, not any real plan.
function buildSuite(v, o = {}) {
  const g = new THREE.Group(); v.scene.add(g);
  const W0 = 20, D0 = 12.4, H = o.h || 2.4, T = 0.22, S = o.scale || 1;
  g.scale.setScalar(S);
  const white = phys(0xffffff, { roughness: 0.5, clearcoat: 0.2 }), grey = matte(0xe3e8ee), mid = matte(0xc9d2dc), dark = matte(0x8a97a6);
  const cyanM = phys(CYAN, { emissive: CYAN, emissiveIntensity: 0.35, roughness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcff6ff, roughness: 0.06, metalness: 0, transmission: 0, transparent: true, opacity: 0.32, envMapIntensity: 1.2, clearcoat: 1, depthWrite: false });
  // slab
  const slabM = matte(0xf4f6f9); const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(W0 + 0.6, D0 + 0.6, 0.25), { depth: 0.3, bevelEnabled: false }), slabM);
  slab.geometry.rotateX(-Math.PI / 2); slab.geometry.translate(0, -0.3, 0); slab.receiveShadow = true; g.add(slab);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W0, D0), matte(0xfafbfc)); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; floor.receiveShadow = true; g.add(floor);
  // the cyan trace: the perimeter drawn once, as the suite is laid out
  const per = [[-W0 / 2, -D0 / 2], [W0 / 2, -D0 / 2], [W0 / 2, D0 / 2], [-W0 / 2, D0 / 2], [-W0 / 2, -D0 / 2]].map(([x, z]) => new THREE.Vector3(x, 0.03, z));
  const pts = []; for (let i = 0; i < per.length - 1; i++) for (let k = 0; k < 24; k++) pts.push(per[i].clone().lerp(per[i + 1], k / 24)); pts.push(per[per.length - 1]);
  const traceGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const trace = new THREE.Line(traceGeo, new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.95 })); g.add(trace);
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: CYAN, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  head.scale.setScalar(1.6); g.add(head);
  const parts = []; // {mesh, kind, delay}
  const wall = (x0, z0, x1, z1, mat = white, h = H, kind = 'wall') => {
    const len = Math.hypot(x1 - x0, z1 - z0); const m = new THREE.Mesh(box(len, 1, T), mat);
    m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.userData.h = h; m.castShadow = true; m.receiveShadow = true;
    g.add(m); parts.push({ m, kind }); return m;
  };
  // exterior: three solid walls with a window band, the front (z+) all glass storefront
  wall(-W0 / 2, -D0 / 2, W0 / 2, -D0 / 2, grey, H, 'ext'); wall(W0 / 2, -D0 / 2, W0 / 2, D0 / 2, grey, H, 'ext'); wall(-W0 / 2, D0 / 2, -W0 / 2, -D0 / 2, grey, H, 'ext');
  const front = new THREE.Mesh(box(W0, 1, 0.06), glass); front.position.set(0, 0, D0 / 2); front.userData.h = H; g.add(front); parts.push({ m: front, kind: 'glass' });
  for (let i = 0; i <= 10; i++) { const mu = new THREE.Mesh(box(0.08, 1, 0.12), mid); mu.position.set(-W0 / 2 + i * W0 / 10, 0, D0 / 2); mu.userData.h = H; g.add(mu); parts.push({ m: mu, kind: 'glass' }); }
  // columns
  for (const x of [-5, 0, 5]) for (const z of [-2.2, 2.6]) { const c = new THREE.Mesh(box(0.42, 1, 0.42), mid); c.position.set(x, 0, z); c.userData.h = H; c.castShadow = true; g.add(c); parts.push({ m: c, kind: 'col' }); }
  // new partitions (cyan caps = new construction): north offices, a glass conference room, a core
  const offices = [-10, -6.6, -3.2, 0.2];
  offices.forEach((x) => wall(x, -D0 / 2, x, -D0 / 2 + 3.4, white, H * 0.96, 'part'));
  wall(-10, -D0 / 2 + 3.4, 3.6, -D0 / 2 + 3.4, white, H * 0.96, 'part'); wall(3.6, -D0 / 2, 3.6, -D0 / 2 + 3.4, white, H * 0.96, 'part');
  const conf = new THREE.Mesh(box(4.6, 1, 0.05), glass); conf.position.set(6.3, 0, -D0 / 2 + 3.6); conf.userData.h = H * 0.96; g.add(conf); parts.push({ m: conf, kind: 'part' });
  wall(8.6, -D0 / 2, 8.6, -D0 / 2 + 3.6, white, H * 0.96, 'part'); wall(4, -D0 / 2, 4, -D0 / 2 + 3.6, white, H * 0.96, 'part');
  wall(-10, 1.2, -6, 1.2, white, H * 0.96, 'part'); wall(-6, 1.2, -6, D0 / 2 - 2.2, white, H * 0.96, 'part'); // core
  const caps = []; parts.filter((p) => p.kind === 'part' && p.m.material === white).forEach((p) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1, 0.035, T + 0.02), cyanM); c.scale.x = p.m.geometry.parameters.width; c.position.copy(p.m.position); c.rotation.copy(p.m.rotation); c.userData.h = p.m.userData.h; g.add(c); caps.push(c);
  });
  // furniture: desk clusters in the open office, a conference table, a reception desk
  const furn = [];
  const desk = (x, z, w = 1.5, d = 0.75, mat = white) => { const m = new THREE.Mesh(box(w, 0.72, d), mat); m.position.set(x, 0, z); m.castShadow = true; g.add(m); furn.push(m); };
  for (const x of [-3.5, -0.8, 1.9, 4.6]) for (const z of [0.3, 1.2, 3.4, 4.3]) desk(x, z);
  desk(6.3, -D0 / 2 + 1.8, 3.2, 1.2, grey); desk(7.4, D0 / 2 - 1.4, 2.6, 0.7, mid); desk(-8, -1.2, 1.2, 0.6, grey); desk(-8.6, 3.8, 1.6, 0.6, grey);
  for (const m of furn) { const top = new THREE.Mesh(new THREE.BoxGeometry(m.geometry.parameters.width + 0.04, 0.04, m.geometry.parameters.depth + 0.04), mid); top.position.y = 0.74; m.add(top); }
  // the build, in order: trace, walls, glass, columns, partitions, furniture
  const T0 = o.t0 || 0, sp = o.speed || 1;
  v.tween(T0, 1700 * sp, (k) => { const n = Math.max(2, Math.round(k * pts.length)); traceGeo.setDrawRange(0, n); head.position.copy(pts[Math.min(n - 1, pts.length - 1)]); head.material.opacity = k < 1 ? 1 : 0; }, (x) => x);
  const grow = (p, i, base, step, dur) => v.tween(T0 + (base + i * step) * sp, dur * sp, (k) => { p.m.scale.y = Math.max(0.001, k * p.m.userData.h); p.m.visible = k > 0.001; });
  parts.filter((p) => p.kind === 'ext').forEach((p, i) => grow(p, i, 700, 220, 900));
  parts.filter((p) => p.kind === 'col').forEach((p, i) => grow(p, i, 1100, 70, 700));
  parts.filter((p) => p.kind === 'glass').forEach((p, i) => grow(p, i, 1500, 40, 800));
  parts.filter((p) => p.kind === 'part').forEach((p, i) => grow(p, i, 2000, 90, 800));
  caps.forEach((c, i) => v.tween(T0 + (2300 + i * 90) * sp, 500 * sp, (k) => { c.position.y = c.userData.h; c.visible = k > 0.02; c.material.opacity = 1; }));
  furn.forEach((m, i) => v.tween(T0 + (2900 + i * 45) * sp, 600 * sp, (k) => { m.position.y = (1 - k) * 1.6; m.visible = k > 0.001; m.scale.setScalar(0.6 + 0.4 * k); }, (x) => 1 - Math.pow(1 - x, 4)));
  return { group: g, W: W0 * S, D: D0 * S, H: H * S, top: new THREE.Vector3(0, H * S, 0) };
}

/* ── 1 · the live Court Vision clock ──────────────────────────────────────── */
function liveClock() {
  // The build-out clip in the box (index.html) replaced the drawn suite; the dial stays 3D.
  const card = $('#live-build .rcd'); if (!card) return;
  card.classList.add('h3d-on');
  clockDial();
}

// The countdown dial itself, as a 3D instrument. Its cyan arc is read from the page's own
// arc (stroke-dashoffset over the circumference), so it always shows the same share of
// the way to commencement as the flat dial did.
function clockDial() {
  const ring = $('#live-build .rcd-ring'), arcEl = $('#rcdArc'); if (!ring || !arcEl) return;
  const host = D.createElement('div'); host.className = 'h3d-host h3d-dial'; ring.prepend(host);
  const CIRC = 364.4;
  const done = () => { const o = parseFloat(arcEl.style.strokeDashoffset); return isFinite(o) ? clamp(1 - o / CIRC, 0, 1) : 0; };
  let arcM = null, arcFrac = -1, bead = null, cap = null;
  const R = 2.0;
  const v = new View(host, {
    fov: 24, pitch: 0.92, yaw: 0, envI: 1.0,
    pad: () => ({ t: 4, b: 4, l: 4, r: 4 }),
    build: (vv) => {
      lights(vv.scene, { key: 2.0, hemi: 0.5, ground: 0x061220, kx: -4, ky: 9, kz: 6 });
      const s = vv.scene;
      // the puck: a dark machined instrument body with a bright bezel
      const body = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.35, R + 0.42, 0.42, 96), phys(0x0a1c2c, { roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }));
      body.position.y = -0.21; s.add(body);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(R + 0.36, 0.07, 16, 128), phys(0xdff6ff, { metalness: 0.9, roughness: 0.18, envMapIntensity: 1.6 }));
      bezel.rotation.x = Math.PI / 2; bezel.position.y = 0.01; s.add(bezel);
      const face = new THREE.Mesh(new THREE.CircleGeometry(R + 0.3, 96), new THREE.MeshPhysicalMaterial({ color: 0x071626, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.6 }));
      face.rotation.x = -Math.PI / 2; face.position.y = 0.002; s.add(face);
      // track + the progress arc, raised off the face
      const track = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 12, 128), new THREE.MeshBasicMaterial({ color: 0x0f3346 }));
      track.rotation.x = Math.PI / 2; track.position.y = 0.06; s.add(track);
      // 60 ticks, every fifth one taller
      const tg = new THREE.BoxGeometry(0.035, 1, 0.16), tm = phys(0x9fe9ff, { emissive: 0x00c8e8, emissiveIntensity: 0.55 });
      const ticks = new THREE.InstancedMesh(tg, tm, 60), o = new THREE.Object3D();
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2, maj = i % 5 === 0, h = maj ? 0.14 : 0.05, rr = R - 0.28 - (maj ? 0.04 : 0);
        o.position.set(Math.sin(a) * rr, h / 2, -Math.cos(a) * rr); o.rotation.set(0, -a, 0); o.scale.set(maj ? 1.6 : 1, h, maj ? 1.4 : 0.8); o.updateMatrix(); ticks.setMatrixAt(i, o.matrix);
      }
      s.add(ticks);
      // inner rings, etched
      for (const rr of [1.45, 1.05]) { const m = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 6, 96), new THREE.MeshBasicMaterial({ color: 0x0f4a62 })); m.rotation.x = Math.PI / 2; m.position.y = 0.01; s.add(m); }
      // the seconds bead: one orbit a minute, on the real clock
      bead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); s.add(bead);
      const bg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x00e5ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); bg.scale.setScalar(0.7); bead.add(bg);
      // glow under the arc
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x00c8e8, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(R * 2.6); halo.position.y = 0.02; s.add(halo);
      arcM = null; arcFrac = -1;
      vv.fitPts = [[-(R + 0.45), -0.42, 0], [R + 0.45, -0.42, 0], [0, -0.42, -(R + 0.45)], [0, -0.42, R + 0.45], [0, 0.1, -(R + 0.45)], [0, 0.1, R + 0.45], [-(R + 0.45), 0.1, 0], [R + 0.45, 0.1, 0]].map((a) => new THREE.Vector3(...a));
      // the arc sweeps up to its value once, then follows the page's own arc
      let shown = 0;
      vv.tween(200, 1400, (k) => { shown = k; });
      vv.tick = (sec) => {
        const f = done() * shown;
        if (Math.abs(f - arcFrac) > 0.0005) {
          arcFrac = f;
          if (arcM) { s.remove(arcM); arcM.geometry.dispose(); }
          if (f > 0.002) {
            arcM = new THREE.Mesh(new THREE.TorusGeometry(R, 0.095, 16, Math.max(8, Math.round(160 * f)), f * Math.PI * 2), phys(0x00e5ff, { emissive: 0x00c8e8, emissiveIntensity: 0.9, roughness: 0.2, clearcoat: 1 }));
            // start at 12 o'clock and run clockwise, like the flat dial
            arcM.rotation.set(Math.PI / 2, 0, -Math.PI / 2); arcM.position.y = 0.1; s.add(arcM);
            if (!cap) { cap = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); cap.scale.setScalar(0.55); s.add(cap); }
            const a = f * Math.PI * 2; cap.position.set(Math.sin(a) * R, 0.12, -Math.cos(a) * R); cap.visible = true;
          } else if (cap) cap.visible = false;
        }
        const now = new Date(), a = ((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * Math.PI * 2, br = R - 0.62;
        bead.position.set(Math.sin(a) * br, 0.08, -Math.cos(a) * br);
        return Math.sin(sec * 0.35) * 0.1;
      };
    },
  });
  const ready = () => { if (v.ready) ring.classList.add('h3d-on'); else setTimeout(ready, 120); };
  ready();
}

/* ── 2 · the dashboard charts ─────────────────────────────────────────────── */
function countUp(el) {
  const raw = el.textContent.trim(), m = raw.match(/^([^0-9]*)([0-9][0-9,]*\.?[0-9]*)(.*)$/);
  if (!m || REDUCE) return;
  el.dataset.final = raw;
  const pre = m[1], num = parseFloat(m[2].replace(/,/g, '')), suf = m[3], dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), dur = 1200;
  const step = (now) => { const k = easeOut(clamp((now - t0) / dur, 0, 1)); el.textContent = pre + (num * k).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; if (k < 1) requestAnimationFrame(step); else el.textContent = raw; };
  requestAnimationFrame(step);
}
function dashboard() {
  const sec = $('#dashboard'); if (!sec || !W.Chart) return;
  sec.classList.add('h3d-on');
  // The stats count up once, the first time the section is seen (the live one once its figure has loaded).
  const kio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; kio.unobserve(e.target);
    $$('.kpi-num', sec).forEach((el) => { if (/[0-9]/.test(el.textContent)) countUp(el); else { const mo = new MutationObserver(() => { if (/[0-9]/.test(el.textContent)) { mo.disconnect(); countUp(el); } }); mo.observe(el, { childList: true, characterData: true, subtree: true }); } });
  }), { threshold: 0.3 });
  kio.observe($('.kpi-grid', sec) || sec);
  const ids = ['chart-leads', 'chart-time', 'chart-donut', 'chart-line'];
  let tries = 0;
  const wait = () => {
    const charts = ids.map((id) => { const c = D.getElementById(id); return c && W.Chart.getChart(c); });
    if (charts.some((c) => !c)) { if (++tries < 60) return setTimeout(wait, 250); }
    charts.forEach((ch, i) => { if (ch) chart3d(ch, ids[i]); });
  };
  wait();
}
const colOf = (s) => { const c = new THREE.Color(); const m = String(s).match(/rgba?\(([^)]+)\)/); if (m) { const [r, g, b] = m[1].split(',').map((x) => +x); c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); } else c.setStyle(s); return c; };
function chart3d(ch, id) {
  const canvas = ch.canvas, wrap = canvas.parentElement; if (!wrap) return;
  wrap.classList.add('h3d-chartwrap'); wrap.style.height = PHONE ? '190px' : '200px';
  const host = D.createElement('div'); host.className = 'h3d-host h3d-chart'; wrap.appendChild(host);
  const type = ch.config.type, horiz = ch.options.indexAxis === 'y';
  // a phone has no room for the long phase names under six columns
  const SHORT = { Permitting: 'Permit', Construction: 'Build', Inspections: 'Inspect', 'Punch List': 'Punch' };
  const labels = ch.data.labels.map((l) => (PHONE && type === 'bar' && !horiz ? SHORT[l] || l : l)), sets = ch.data.datasets.map((d) => ({ data: d.data.slice(), color: d.backgroundColor, line: d.borderColor }));
  host.setAttribute('role', 'img'); host.setAttribute('aria-label', canvas.getAttribute('aria-label') || (wrap.closest('.chart-card') && wrap.closest('.chart-card').querySelector('.chart-title-txt') ? wrap.closest('.chart-card').querySelector('.chart-title-txt').textContent : 'Chart'));
  let built = false;
  const v = new View(host, {
    fov: 28, envI: 0.75,
    pitch: type === 'doughnut' ? 0.95 : horiz ? 0.9 : type === 'line' ? 0.3 : 0.26, yaw: 0,
    pad: () => (type === 'doughnut' ? { t: 8, b: 8, l: 10, r: 10 } : { t: 14, b: 24, l: horiz ? 96 : 26, r: 14 }),
    build: (vv) => {
      lights(vv.scene, { key: 1.25, hemi: 0.75, ground: 0x0b1a33, kx: 4, ky: 10, kz: 9 });
      const g = new THREE.Group(); vv.scene.add(g);
      const plate = (w, d, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(w, d, 0.18), { depth: 0.08, bevelEnabled: false }), phys(0x13294a, { roughness: 0.3, clearcoat: 0.8, transparent: true, opacity: 0.85 })); m.geometry.rotateX(-Math.PI / 2); m.geometry.translate(x, -0.08, z); g.add(m); return m; };
      if (type === 'doughnut') {
        const data = sets[0].data, cols = Array.isArray(sets[0].color) ? sets[0].color : [sets[0].color], tot = data.reduce((a, b) => a + b, 0);
        let a0 = Math.PI / 2; const R = 2.2, r0 = 1.25;
        data.forEach((val, i) => {
          const da = (val / tot) * Math.PI * 2, a1 = a0 - da, sh = new THREE.Shape();
          const seg = 40; sh.moveTo(Math.cos(a0) * R, Math.sin(a0) * R);
          for (let k = 1; k <= seg; k++) { const a = a0 - (da * k) / seg; sh.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
          for (let k = seg; k >= 0; k--) { const a = a0 - (da * k) / seg; sh.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
          const geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 1 }); geo.rotateX(-Math.PI / 2);
          const m = new THREE.Mesh(geo, phys(colOf(cols[i % cols.length]), { roughness: 0.3, clearcoat: 0.7 })); g.add(m);
          const hgt = 0.35 + 0.55 * (val / Math.max(...data)); const mid = (a0 + a1) / 2, gap = 0.06;
          m.position.set(Math.cos(mid) * gap, 0, -Math.sin(mid) * gap);
          vv.tween(150 + i * 160, 900, (k) => { m.scale.y = Math.max(0.001, k * hgt); m.visible = k > 0.001; });
          const lp = new THREE.Vector3(Math.cos(mid) * (R + r0) / 2, hgt + 0.05, -Math.sin(mid) * (R + r0) / 2);
          vv.label('<span class="h3d-val">' + Math.round((val / tot) * 100) + '%</span>', lp, { at: 700 + i * 160, ay: 'm' });
          a0 = a1;
        });
        vv.fitPts = [[-R, 0, -R], [R, 0, -R], [R, 0, R], [-R, 0, R], [0, 1, -R], [0, 1, R]].map((a) => new THREE.Vector3(...a));
        vv.yaw = 0; return;
      }
      if (type === 'line') {
        const n = labels.length, xs = 7.2, max = Math.max(...sets.flatMap((s) => s.data)), H = 2.6;
        const X = (i) => -xs / 2 + (i / (n - 1)) * xs;
        plate(xs + 1, sets.length * 1.1 + 0.8, 0, 0);
        sets.forEach((s, si) => {
          const z = (si - (sets.length - 1) / 2) * 1.1, c = colOf(s.line || s.color);
          const pts = s.data.map((y, i) => new THREE.Vector3(X(i), (y / max) * H, z));
          const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.06, 8, false), phys(c, { emissive: c, emissiveIntensity: 0.35 })); g.add(tube);
          // the area under the line, as a glass curtain
          const sp = curve.getPoints(80), pos = [], idx = [];
          sp.forEach((p, i) => { pos.push(p.x, p.y, z, p.x, 0, z); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
          const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setIndex(idx); ag.computeVertexNormals();
          const area = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); g.add(area);
          const dots = pts.map((p) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), phys(0xffffff, { emissive: c, emissiveIntensity: 0.4 })); d.position.copy(p); g.add(d); return d; });
          const total = tube.geometry.index.count;
          vv.tween(200 + si * 250, 1400, (k) => { tube.geometry.setDrawRange(0, Math.floor(total * k / 6) * 6); area.geometry.setDrawRange(0, Math.floor(idx.length * k / 6) * 6); dots.forEach((d, i) => { d.visible = i / (n - 1) <= k + 0.001; }); }, (x) => x);
          vv.label('<span class="h3d-val ' + (si ? 'c' : 'o') + '">' + s.data[n - 1] + '</span>', pts[n - 1].clone().add(new THREE.Vector3(0.1, 0.25, 0)), { at: 1500 + si * 250, ax: 'l' });
        });
        labels.forEach((lb, i) => vv.label('<span class="h3d-ax">' + esc(lb) + '</span>', new THREE.Vector3(X(i), 0, sets.length * 0.55 + 0.5), { ay: 't', dy: 4, avoid: true }));
        vv.fitPts = [[-xs / 2 - 0.5, 0, -1.4], [xs / 2 + 0.5, 0, -1.4], [xs / 2 + 0.5, 0, 1.4], [-xs / 2 - 0.5, 0, 1.4], [-xs / 2, H, 0], [xs / 2, H, 0]].map((a) => new THREE.Vector3(...a));
        return;
      }
      // bars: grouped, upright or lying along the floor (indexAxis y), against a scale with round ticks
      const n = labels.length, ns = sets.length, raw = Math.max(...sets.flatMap((s) => s.data));
      const stepV = [1, 2, 2.5, 5, 10, 20, 25, 50, 100].find((q) => raw / q <= 4) || Math.ceil(raw / 4), top = Math.ceil(raw / stepV) * stepV;
      const ticks = []; for (let t = 0; t <= top + 1e-9; t += stepV) ticks.push(+t.toFixed(4));
      const bw = 0.42, gap = 0.1, group = ns * bw + (ns - 1) * gap, step = group + (horiz ? 0.5 : 0.62), span = n * step, H = horiz ? 6.4 : 2.9;
      const lineM = new THREE.LineBasicMaterial({ color: 0x7fe8f8, transparent: true, opacity: 0.22 });
      const seg = (a, b) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), lineM); g.add(l); };
      if (!horiz) {
        plate(span + 0.6, 1.6, 0, 0);
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(span + 0.6, H + 0.2), new THREE.MeshBasicMaterial({ color: 0x9fe9ff, transparent: true, opacity: 0.045, depthWrite: false }));
        wall.position.set(0, (H + 0.2) / 2, -0.55); g.add(wall);
        ticks.forEach((t) => { const y = (t / top) * H; seg(new THREE.Vector3(-span / 2 - 0.3, y, -0.54), new THREE.Vector3(span / 2 + 0.3, y, -0.54)); vv.label('<span class="h3d-ax">' + t + '</span>', new THREE.Vector3(-span / 2 - 0.36, y, -0.54), { ax: 'r', ay: 'm', at: 300 }); });
        labels.forEach((lb, i) => {
          const gx = -span / 2 + step * (i + 0.5);
          sets.forEach((s, si) => {
            const c = colOf(Array.isArray(s.color) ? s.color[i] : s.color), x = gx - group / 2 + bw / 2 + si * (bw + gap), hgt = (s.data[i] / top) * H;
            const m = new THREE.Mesh(BAR(bw, 0.7, 0.05), phys(c, { roughness: 0.32, clearcoat: 0.6 })); m.position.set(x, 0, 0); g.add(m);
            vv.tween(120 + i * 110 + si * 60, 900, (k) => { m.scale.y = Math.max(0.001, k * hgt); m.visible = k > 0.001; });
          });
          vv.label('<span class="h3d-ax">' + esc(lb) + '</span>', new THREE.Vector3(gx, 0, 0.85), { ay: 't', dy: 4, avoid: true });
        });
        vv.fitPts = [[-span / 2 - 0.3, 0, -0.8], [span / 2 + 0.3, 0, -0.8], [span / 2 + 0.3, 0, 0.9], [-span / 2 - 0.3, 0, 0.9], [-span / 2, H + 0.2, -0.55], [span / 2, H + 0.2, -0.55]].map((a) => new THREE.Vector3(...a));
      } else {
        const depth = span; plate(H + 1.0, depth + 0.4, H / 2, 0);
        ticks.forEach((t) => { const x = (t / top) * H; seg(new THREE.Vector3(x, 0.005, -depth / 2 - 0.15), new THREE.Vector3(x, 0.005, depth / 2 + 0.15)); vv.label('<span class="h3d-ax">' + t + '</span>', new THREE.Vector3(x, 0, depth / 2 + 0.25), { ay: 't', dy: 3, at: 300 }); });
        labels.forEach((lb, i) => {
          const gz = -depth / 2 + step * (i + 0.5);
          sets.forEach((s, si) => {
            const c = colOf(Array.isArray(s.color) ? s.color[i] : s.color), z = gz - group / 2 + bw / 2 + si * (bw + gap), len = (s.data[i] / top) * H;
            const m = new THREE.Mesh(BAR(bw, 0.36, 0.05), phys(c, { roughness: 0.32, clearcoat: 0.6 }));
            m.rotation.z = -Math.PI / 2; m.position.set(0, 0.18, z); g.add(m);
            vv.tween(120 + i * 110 + si * 60, 900, (k) => { m.scale.y = Math.max(0.001, k * len); m.visible = k > 0.001; });
          });
          vv.label('<span class="h3d-ax">' + esc(lb) + '</span>', new THREE.Vector3(-0.2, 0.1, gz), { ax: 'r', ay: 'm' });
        });
        vv.fitPts = [[-0.3, 0, -depth / 2 - 0.2], [H + 0.5, 0, -depth / 2 - 0.2], [H + 0.5, 0, depth / 2 + 0.5], [-0.3, 0, depth / 2 + 0.5], [0, 0.4, 0], [H, 0.4, 0]].map((a) => new THREE.Vector3(...a));
      }
    },
  });
  // The flat chart steps aside once the 3D one has drawn its first frame.
  const swap = () => { if (v.ready && !built) { built = true; wrap.classList.add('h3d-on'); } else if (!built) setTimeout(swap, 120); };
  swap();
}

/* ── 3 · the court ────────────────────────────────────────────────────────── */
function woodTex(logo) {
  const c = D.createElement('canvas'), Wc = 2048, Hc = 1092; c.width = Wc; c.height = Hc;
  const x = c.getContext('2d'), r = (s) => { let q = s; return () => (q = (q * 9301 + 49297) % 233280) / 233280; }, rnd = r(7);
  // planks
  for (let yy = 0; yy < Hc; yy += 22) {
    let xx = -rnd() * 300;
    while (xx < Wc) { const len = 260 + rnd() * 320, l = 62 + rnd() * 8, sat = 52 + rnd() * 10; x.fillStyle = `hsl(31,${sat}%,${l}%)`; x.fillRect(xx, yy, len, 22); x.fillStyle = 'rgba(80,40,10,.18)'; x.fillRect(xx, yy, 2, 22); xx += len; }
    x.fillStyle = 'rgba(80,40,10,.16)'; x.fillRect(0, yy, Wc, 1.5);
  }
  const g = x.createRadialGradient(Wc / 2, Hc / 2, 80, Wc / 2, Hc / 2, Wc * 0.62); g.addColorStop(0, 'rgba(255,240,220,.16)'); g.addColorStop(1, 'rgba(60,30,5,.18)'); x.fillStyle = g; x.fillRect(0, 0, Wc, Hc);
  const sx = Wc / 28.65, sy = Hc / 15.24, P = (m) => m * sx;
  x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 6;
  x.strokeRect(3, 3, Wc - 6, Hc - 6);
  x.beginPath(); x.moveTo(Wc / 2, 0); x.lineTo(Wc / 2, Hc); x.stroke();
  x.beginPath(); x.arc(Wc / 2, Hc / 2, P(1.8), 0, Math.PI * 2); x.stroke();
  for (const side of [0, 1]) {
    const bx = side ? Wc - P(1.575) : P(1.575), dir = side ? -1 : 1;
    // the paint
    x.fillStyle = 'rgba(29,78,216,.88)'; x.fillRect(side ? Wc - P(5.8) : 0, Hc / 2 - P(2.45), P(5.8), P(4.9));
    x.strokeRect(side ? Wc - P(5.8) : 0, Hc / 2 - P(2.45), P(5.8), P(4.9));
    x.beginPath(); x.arc(side ? Wc - P(5.8) : P(5.8), Hc / 2, P(1.8), 0, Math.PI * 2); x.stroke();
    // three-point line
    x.beginPath(); x.moveTo(side ? Wc : 0, Hc / 2 - P(6.6)); x.lineTo(bx + dir * P(1.4), Hc / 2 - P(6.6));
    x.arc(bx, Hc / 2, P(6.75), side ? Math.PI + Math.asin(6.6 / 6.75) : -Math.asin(6.6 / 6.75), side ? Math.PI - Math.asin(6.6 / 6.75) : Math.asin(6.6 / 6.75), !!side);
    x.lineTo(side ? Wc : 0, Hc / 2 + P(6.6)); x.stroke();
  }
  if (logo && logo.complete && logo.naturalWidth) { const lw = P(5.2), lh = lw * logo.naturalHeight / logo.naturalWidth; x.globalAlpha = 0.9; x.drawImage(logo, Wc / 2 - lw / 2, Hc / 2 - lh / 2, lw, lh); x.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
// Thin bars between point pairs, merged into one geometry (nets, frames, struts).
function bars(pairs, r, sides = 4) {
  const pos = [], nor = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [p, q] of pairs) {
    a.set(...p); b.set(...q); d.subVectors(b, a).normalize();
    u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize(); w.crossVectors(d, u);
    const at = pos.length / 3;
    for (let i = 0; i < sides; i++) { const t = (i / sides) * Math.PI * 2 + Math.PI / 4; n.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); for (const e of [a, b]) { pos.push(e.x + n.x * r, e.y + n.y * r, e.z + n.z * r); nor.push(n.x, n.y, n.z); } }
    for (let i = 0; i < sides; i++) { const A = at + i * 2, B = at + ((i + 1) % sides) * 2; idx.push(A, B, A + 1, B, B + 1, A + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
// A padded block: rounded on every edge, centred on x/z, standing on y = 0.
function padded(w, h, d, r = 0.1) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - r, h - r, r), { depth: d - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelSegments: 4, curveSegments: 5 });
  g.translate(0, h / 2, -(d - r) / 2); return g;
}
// The clock over each backboard: the game clock on top, the shot clock under it. Digits only.
function clockFace() {
  const c = D.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d');
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const digits = (str, cx, cy, h, col) => {
    const w = h * 0.5, gap = h * 0.2, tw = [...str].reduce((t, ch) => t + (ch === ':' ? w * 0.36 : w) + gap, -gap); let X = cx - tw / 2; const T = cy - h / 2, M = cy, B = cy + h / 2;
    x.lineCap = 'round'; x.lineWidth = h * 0.13; x.shadowBlur = 14;
    for (const ch of str) {
      if (ch === ':') { x.fillStyle = x.shadowColor = col; for (const y of [cy - h * 0.2, cy + h * 0.2]) { x.beginPath(); x.arc(X + w * 0.18, y, h * 0.075, 0, 7); x.fill(); } X += w * 0.36 + gap; continue; }
      const L = X, Rr = X + w, on = SEG[ch] || '', S = { a: [L, T, Rr, T], b: [Rr, T, Rr, M], c: [Rr, M, Rr, B], d: [L, B, Rr, B], e: [L, M, L, B], f: [L, T, L, M], g: [L, M, Rr, M] };
      for (const k in S) { const lit = on.includes(k); x.strokeStyle = lit ? col : 'rgba(255,120,60,.07)'; x.shadowColor = lit ? col : 'transparent'; const q = S[k], m = h * 0.05; x.beginPath(); x.moveTo(q[0] + (q[0] === q[2] ? 0 : m), q[1] + (q[1] === q[3] ? 0 : m)); x.lineTo(q[2] - (q[0] === q[2] ? 0 : m), q[3] - (q[1] === q[3] ? 0 : m)); x.stroke(); }
      X += w + gap;
    }
    x.shadowBlur = 0;
  };
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; let was = '';
  t.userData.show = (game, left) => {
    if (was === game + '|' + left) return; was = game + '|' + left;
    x.fillStyle = '#05080f'; x.fillRect(0, 0, 256, 192);
    digits(game, 128, 54, 62, '#ffb437'); digits(left, 128, 140, 78, '#ff4a2e'); t.needsUpdate = true;
  };
  t.userData.show('12:00', '24'); return t;
}
// The seating bowl: rows of real seats around all four sides, with stepped aisles.
function stadium(cg, A, B) {
  const ROWS = PHONE ? 8 : 13, RD = 0.88, RR = 0.44, P = PHONE ? 0.74 : 0.62, RC = 3.2, H0 = 0.95, AISLE = 0.62, EVERY = 7.4;
  const loop = (d) => { const a = A + d, b = B + d, r = RC + d, s = new THREE.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false); return s; };
  const ringGeo = (d0, d1, h) => { const s = loop(d1); s.holes.push(new THREE.Path(loop(d0).getPoints(10))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-Math.PI / 2); return g; };
  const step = matte(0x0d1a33, { roughness: 0.9 }), step2 = matte(0x0a152a, { roughness: 0.9 });
  cg.add(new THREE.Mesh(ringGeo(-0.14, 0, H0), matte(0x10254d, { roughness: 0.6 }))); // the front wall
  for (let i = 0; i < ROWS; i++) cg.add(new THREE.Mesh(ringGeo(i * RD, (i + 1) * RD, H0 + i * RR), i % 2 ? step : step2));
  // one clean light line along the front wall
  const line = loop(-0.16).getPoints(14).map((q) => new THREE.Vector3(q.x, H0 - 0.1, q.y)).filter((q, i, all) => q.distanceTo(all[i ? i - 1 : all.length - 1]) > 0.01);
  cg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, true, 'catmullrom', 0), 260, 0.05, 6, true), new THREE.MeshBasicMaterial({ color: 0x00c8e8 })));
  // every seat and every aisle step
  const seats = [], lamps = [];
  for (let i = 0; i < ROWS; i++) {
    const d = i * RD + RD * 0.56, a = A + d, b = B + d, r = RC + d, y = H0 + i * RR, sx = a - r, sz = b - r;
    const put = (x, z, nx, nz) => seats.push({ x, y, z, t: Math.atan2(-nz, nx), i });
    const run = (len, at) => { const n = Math.floor(len / P), m = Math.max(1, Math.round(len / EVERY)), w = len / m; for (let k = 0; k <= m; k++) lamps.push(at(-len / 2 + k * w, -RD * 0.56 + 0.04, y)); for (let k = 0; k < n; k++) { const u = -len / 2 + (k + 0.5) * (len / n), near = Math.abs(((u + len / 2 + w / 2) % w) - w / 2); if (near > AISLE) put(...at(u, 0, y).slice(0, 2), ...at(u, 0, y).slice(3)); } };
    run(2 * sx, (u, o) => [u, -b - o, y, 0, -1]); run(2 * sx, (u, o) => [u, b + o, y, 0, 1]);
    run(2 * sz, (u, o) => [a + o, u, y, 1, 0]); run(2 * sz, (u, o) => [-a - o, u, y, -1, 0]);
    for (const [qx, qz, t0] of [[1, -1, -Math.PI / 2], [1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]]) {
      const n = Math.floor((r * Math.PI / 2) / P);
      for (let k = 0; k < n; k++) { const t = t0 + ((k + 0.5) / n) * Math.PI / 2; if (Math.abs(t - t0 - Math.PI / 4) * r < AISLE || Math.min(t - t0, Math.PI / 2 - (t - t0)) * r < AISLE) continue; put(qx * sx + Math.cos(t) * r, qz * sz + Math.sin(t) * r, Math.cos(t), Math.sin(t)); }
      const tm = t0 + Math.PI / 4, rr = r - RD * 0.56 + 0.04; lamps.push([qx * sx + Math.cos(tm) * rr, qz * sz + Math.sin(tm) * rr, y, Math.cos(tm), Math.sin(tm)]);
    }
  }
  // a tip-up seat seen side on (pan, back, leg), drawn out across its width
  const sh = new THREE.Shape(); [[-0.24, 0.36], [-0.25, 0.45], [0.1, 0.43], [0.2, 0.92], [0.28, 0.92], [0.24, 0.36], [0.1, 0.34], [0.12, 0], [0.04, 0], [0.02, 0.34]].forEach(([u, v], k) => (k ? sh.lineTo(u, v) : sh.moveTo(u, v))); sh.closePath();
  const sg = new THREE.ExtrudeGeometry(sh, { depth: P * 0.8, bevelEnabled: false }); sg.translate(0, 0, -P * 0.4);
  const sm = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.05, emissive: 0x0b2a78, emissiveIntensity: 0.32, envMapIntensity: 0.7 }), seats.length);
  const o = new THREE.Object3D(), col = new THREE.Color(); let q = 11; const rnd = () => (q = (q * 9301 + 49297) % 233280) / 233280;
  seats.forEach((e, k) => { o.position.set(e.x, e.y, e.z); o.rotation.set(0, e.t, 0); o.updateMatrix(); sm.setMatrixAt(k, o.matrix); col.setHex(0x2f66e0).multiplyScalar((0.86 + rnd() * 0.2) * (1 - e.i * 0.022)); sm.setColorAt(k, col); });
  cg.add(sm);
  const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.035, AISLE * 1.5), new THREE.MeshBasicMaterial({ color: 0xffe3b0 }), lamps.length);
  lamps.forEach(([x, z, y, nx, nz], k) => { o.position.set(x, y + 0.02, z); o.rotation.set(0, Math.atan2(-nz, nx), 0); o.updateMatrix(); lm.setMatrixAt(k, o.matrix); }); cg.add(lm);
}
function court() {
  // The homepage court, or the same court on the demo page (Victor 2026-12-10: the updated 3D court
  // in the demo section). The demo has no ball element: the ball goes to the stage's lit player.
  const home = $('#csCourtWrap'), wrap = home || $('.dc-court-inner'); if (!wrap) return;
  const demo = !home, PIN = demo ? '.dc-ap' : '.cs-pin', ball = demo ? null : $('#csBall', wrap);
  const logo = new Image(); logo.src = '/cyan-logo.png';
  const host = D.createElement('div'); host.className = 'h3d-host h3d-court'; wrap.prepend(host);
  // The basket is drawn a little over life size, as the ball and the players are, so the ball
  // clearly drops through it (Victor 2026-12-11: "it goes directly inside the basket").
  const RIM = { h: 3.3, r: 0.37 }, BALL = 0.27;
  const L = 28.65, Wd = 15.24, RIM_IN = L / 2 - 1.575;
  let tokens = [], ballM = null, cur = null, from = null, to = null, tMove = 0, shot = null, rimP = null, net = null, edge = null, clock = null, stealT = -1e9;
  const v = new View(host, {
    fov: 34, clear: 0x060c1a, envI: 0.55,
    fixed: (vv) => {
      // The same angle as the court photo it replaces (Victor 2026-12-10: "at an angle similar to
      // the one now, but just in 3D"): from off the near-left corner, the floor running from the
      // left hoop in the foreground up to the far right, matched to the photo by eye.
      vv.cam.fov = 30; vv.cam.aspect = vv.w / vv.h; vv.cam.updateProjectionMatrix();
      // A touch further back (2026-12-11) so both baskets and the seats are in the frame. The homepage
      // and the demo share this view and the same player spots.
      vv.target.set(-0.8, 1.2, 0); vv.yaw = -0.8; vv.pitch = 0.56; vv.r = 40;
      vv.place(); placeCourt(vv);
    },
    build: (vv) => {
      const s = vv.scene; s.fog = new THREE.Fog(0x060c1a, 40, 78);
      s.add(new THREE.HemisphereLight(0xcfe6ff, 0x0a1426, 0.55));
      const key = new THREE.SpotLight(0xffffff, 900, 0, 0.55, 0.6, 1.6); key.position.set(-4, 22, 10); key.target.position.set(0, 0, 0); s.add(key, key.target);
      if (renderer.shadowMap.enabled) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0003; }
      const fill = new THREE.DirectionalLight(0x9fd8ff, 0.6); fill.position.set(10, 8, -10); s.add(fill);
      const cg = new THREE.Group(); cg.name = 'court'; s.add(cg); vv.cg = cg;
      // apron + floor
      const A = L / 2 + 4.9, B = Wd / 2 + 3.5; // the front wall of the seats
      const apron = new THREE.Mesh(new THREE.PlaneGeometry(A * 2 + 1, B * 2 + 1), matte(0x0b1730, { roughness: 0.55 })); apron.rotation.x = -Math.PI / 2; apron.position.y = -0.01; apron.receiveShadow = true; cg.add(apron);
      const tex = woodTex(logo); logo.onload = () => { const t2 = woodTex(logo); floor.material.map = t2; floor.material.needsUpdate = true; tex.dispose(); vv.dirty = true; kick(); };
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.35 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; cg.add(floor);
      // the stadium, quieter than the floor so the floor carries the eye
      stadium(cg, A, B);
      // hoops: padded base and post, tapered arm, glass board, rim, net and clock. No names or marks on any of it.
      clock = clockFace();
      const vinyl = phys(0x1c50be, { roughness: 0.5, clearcoat: 0.4 }), stitch = matte(0x0c2c74), navy = phys(0x12264d, { metalness: 0.35, roughness: 0.36 }), pearl = phys(0xf1f5fa, { roughness: 0.26, clearcoat: 0.9 }), chrome = phys(0xe4eaf1, { metalness: 0.92, roughness: 0.16 }), white = phys(0xf2f6fb, { roughness: 0.3 }), orange = phys(0xff5a1c, { emissive: 0xff3c00, emissiveIntensity: 0.28, roughness: 0.35 });
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xdcefff, transparent: true, opacity: 0.2, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.7, depthWrite: false, side: THREE.DoubleSide });
      const face = new THREE.MeshBasicMaterial({ map: clock }), dark = phys(0x0a101b, { roughness: 0.45 });
      const hoop = (side) => {
        const hg = new THREE.Group(); hg.position.set(side * RIM_IN, 0, 0); cg.add(hg);
        const X = (m) => side * m, add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; hg.add(m); return m; };
        const BD = RIM.r + 0.26, BW = 2.9, BH = 1.7, BY = RIM.h - 0.24, HW = BW / 2; // the board: distance from the rim, width, height, lower edge
        // glass board in a white frame, the shooter's square, a light line that fires on the swish
        const gl = add(new THREE.BoxGeometry(0.05, BH, BW), glass, X(BD + 0.03), BY + BH / 2); gl.castShadow = false;
        const rect = (x, y0, y1, z) => [[[x, y0, -z], [x, y0, z]], [[x, y1, -z], [x, y1, z]], [[x, y0, -z], [x, y1, -z]], [[x, y0, z], [x, y1, z]]];
        add(bars(rect(X(BD + 0.03), BY, BY + BH, HW), 0.055), white);
        add(bars(rect(X(BD - 0.005), RIM.h + 0.06, RIM.h + 0.82, 0.5), 0.022), white);
        const ed = add(bars(rect(X(BD - 0.02), BY + 0.12, BY + BH - 0.12, HW - 0.12), 0.016), new THREE.MeshBasicMaterial({ color: 0x27406b })); ed.castShadow = false;
        add(padded(0.2, 0.24, BW + 0.2, 0.07), vinyl, X(BD + 0.03), BY - 0.15); // padding along the lower edge, up round both corners
        for (const z of [-HW, HW]) add(padded(0.2, 0.62, 0.17, 0.06), vinyl, X(BD + 0.03), BY - 0.12, z);
        // rim and its bracket
        const rim = add(new THREE.TorusGeometry(RIM.r, 0.03, 12, 44), orange, 0, RIM.h); rim.rotation.x = Math.PI / 2;
        add(new THREE.BoxGeometry(0.26, 0.07, 0.34), orange, X(RIM.r + 0.12), RIM.h - 0.01);
        // a knotted net
        const LV = [[0, RIM.r], [-0.2, RIM.r * 0.9], [-0.4, RIM.r * 0.76], [-0.58, RIM.r * 0.66], [-0.74, RIM.r * 0.62]], K = 12, pairs = [];
        const knot = (l, k) => { const a = ((k + (l % 2) / 2) / K) * Math.PI * 2; return [Math.cos(a) * LV[l][1], LV[l][0], Math.sin(a) * LV[l][1]]; };
        for (let l = 0; l < LV.length - 1; l++) for (let k = 0; k < K; k++) { pairs.push([knot(l, k), knot(l + 1, l % 2 ? k + 1 : k)]); pairs.push([knot(l, k), knot(l + 1, l % 2 ? k : k - 1)]); }
        const nt = add(bars(pairs, 0.011), new THREE.MeshBasicMaterial({ color: 0xf6f9ff }), 0, RIM.h); nt.castShadow = false;
        // the support: a full arena unit, finished from every side (the homepage looks at the near one
        // from behind). x runs outward from the rim, y up; every part is a rounded side profile.
        const slab = (pts, depth, r, bev) => { // a profile with rounded corners, given its width, with softened edges
          const q = new THREE.Shape(), n = pts.length, P = pts.map(([x, y]) => [X(x), y]);
          for (let i = 0; i < n; i++) {
            const p = P[i], o = P[(i + n - 1) % n], w = P[(i + 1) % n], la = Math.hypot(o[0] - p[0], o[1] - p[1]), lb = Math.hypot(w[0] - p[0], w[1] - p[1]), k = Math.min(r, la * 0.45, lb * 0.45);
            const s = [p[0] + ((o[0] - p[0]) / la) * k, p[1] + ((o[1] - p[1]) / la) * k], e = [p[0] + ((w[0] - p[0]) / lb) * k, p[1] + ((w[1] - p[1]) / lb) * k];
            if (i) q.lineTo(...s); else q.moveTo(...s); q.quadraticCurveTo(p[0], p[1], e[0], e[1]);
          }
          q.closePath(); const g = new THREE.ExtrudeGeometry(q, { depth: depth - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, -(depth - bev * 2) / 2); return g;
        };
        const seam = (pts) => { const p = []; for (let i = 0; i < pts.length - 1; i++) p.push([pts[i], pts[i + 1]]); const m = add(bars(p, 0.011), stitch); m.castShadow = false; };
        const pin = (x, y, r, w) => { const c = add(new THREE.CylinderGeometry(r, r, w, 24), navy, X(x), y); c.rotation.x = Math.PI / 2; const d = add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.05, 20), chrome, X(x), y); d.rotation.x = Math.PI / 2; };
        // base: navy chassis, one padded shell over it, a light line at the foot
        add(slab([[2.5, 0.05], [5.35, 0.05], [5.35, 0.24], [2.5, 0.24]], 1.74, 0.05, 0.03), navy);
        add(slab([[2.54, 0.2], [5.28, 0.2], [5.28, 0.68], [4.75, 0.98], [2.54, 1.06]], 1.62, 0.16, 0.07), vinyl);
        const foot = add(bars([[[X(2.46), 0.15, -0.88], [X(5.39), 0.15, -0.88]], [[X(2.46), 0.15, 0.88], [X(5.39), 0.15, 0.88]], [[X(2.46), 0.15, -0.88], [X(2.46), 0.15, 0.88]], [[X(5.39), 0.15, -0.88], [X(5.39), 0.15, 0.88]]], 0.018), new THREE.MeshBasicMaterial({ color: 0x00c8e8 })); foot.castShadow = false;
        for (const x of [3.35, 4.2]) seam([[X(x), 0.24, 0.815], [X(x), 0.95, 0.815]]), seam([[X(x), 0.24, -0.815], [X(x), 0.95, -0.815]]), seam([[X(x), 1.045, -0.74], [X(x), 1.045, 0.74]]);
        // post: a navy spine leaning toward the court, padded down its front and sides
        add(slab([[4.0, 0.9], [4.74, 0.9], [3.78, 3.2], [3.36, 3.2]], 0.5, 0.1, 0.04), navy);
        add(slab([[3.1, 0.92], [4.2, 0.92], [3.62, 2.52], [3.24, 2.62]], 0.76, 0.14, 0.07), vinyl);
        for (const k of [0.3, 0.64]) { const y = 0.92 + 1.65 * k, x0 = 3.1 + 0.14 * k, x1 = 4.2 - 0.58 * k; for (const z of [-0.385, 0.385]) seam([[X(x0 + 0.1), y, z], [X(x1 - 0.08), y, z]]); seam([[X(x0 - 0.005), y, -0.31], [X(x0 - 0.005), y, 0.31]]); }
        // boom: one tapered pearl arm, its parallel link under it, and the lift cylinder
        const MX = BD + 0.2, MY = BY + 0.98; // where it meets the board
        add(slab([[3.82, 2.86], [3.86, 3.24], [3.5, 3.44], [MX, MY + 0.17], [MX, MY - 0.13], [3.3, 2.9]], 0.36, 0.13, 0.045), pearl);
        for (const z of [-0.27, 0.27]) add(slab([[3.66, 2.24], [3.7, 2.4], [MX, BY + 0.47], [MX, BY + 0.33]], 0.1, 0.05, 0.02), pearl, 0, 0, z);
        const rod = (p, q, r, mat) => add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(X(p[0]), p[1], 0), new THREE.Vector3(X(q[0]), q[1], 0)), 1, r, 18), mat);
        rod([3.56, 2.5], [2.72, 2.93], 0.085, navy); rod([2.74, 2.92], [2.02, 3.29], 0.045, chrome);
        pin(3.58, 3.1, 0.17, 0.5); pin(3.64, 2.33, 0.1, 0.72); pin(2.04, 3.3, 0.085, 0.46);
        // the mount behind the glass: a spine up to the clock and a rib to each side of the frame
        const bk = BD + 0.13;
        add(slab([[bk - 0.04, BY + 0.18], [MX + 0.06, BY + 0.26], [MX + 0.06, MY + 0.24], [bk - 0.04, MY + 0.32]], 0.64, 0.06, 0.03), navy);
        add(slab([[bk - 0.04, BY + 0.2], [bk + 0.08, BY + 0.2], [bk + 0.08, BY + BH + 0.24], [bk - 0.04, BY + BH + 0.24]], 0.15, 0.03, 0.02), pearl);
        for (const y of [BY + 0.4, BY + BH - 0.3]) add(padded(0.07, 0.1, BW - 0.06, 0.03), pearl, X(BD + 0.1), y);
        for (const y of [BY + 0.45, BY + BH - 0.25]) for (const z of [-HW + 0.05, HW - 0.05]) { const c = add(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 16), chrome, X(BD + 0.1), y, z); c.rotation.z = Math.PI / 2; }
        // the clock, readable from both ends
        const cx = X(BD + 0.12), cy = BY + BH + 0.62;
        add(padded(0.26, 0.96, 1.3, 0.06), dark, cx, cy - 0.48);
        for (const f of [1, -1]) { const pl = add(new THREE.PlaneGeometry(1.16, 0.84), face, cx + f * 0.137, cy); pl.rotation.y = f * Math.PI / 2; pl.castShadow = false; }
        return { nt, ed };
      };
      const left = hoop(-1); hoop(1); net = left.nt; edge = left.ed;
      // the ball
      const bc = D.createElement('canvas'); bc.width = 256; bc.height = 128; const bx = bc.getContext('2d'); bx.fillStyle = '#e8701f'; bx.fillRect(0, 0, 256, 128); bx.strokeStyle = '#2a1306'; bx.lineWidth = 4;
      bx.beginPath(); bx.moveTo(0, 64); bx.lineTo(256, 64); bx.moveTo(128, 0); bx.lineTo(128, 128); bx.moveTo(64, 0); bx.bezierCurveTo(40, 40, 40, 88, 64, 128); bx.moveTo(192, 0); bx.bezierCurveTo(216, 40, 216, 88, 192, 128); bx.stroke();
      const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
      ballM = new THREE.Mesh(new THREE.SphereGeometry(BALL, 32, 20), new THREE.MeshPhysicalMaterial({ map: bt, roughness: 0.55, clearcoat: 0.2, emissive: 0xff3a1a, emissiveIntensity: 0 }));
      ballM.castShadow = true; s.add(ballM);
      const bglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x00c8e8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); bglow.scale.setScalar(1.8); ballM.add(bglow); ballM.userData.glow = bglow;
      vv.tick = (sec) => { animateBall(vv, performance.now()); return 0; };
      vv.shake = (cam, now) => { const k = now - stealT; if (k < 700) { const a = (1 - k / 700) * 0.12; cam.position.x += Math.sin(now * 0.09) * a; cam.position.y += Math.cos(now * 0.11) * a * 0.6; cam.updateMatrixWorld(); } };
    },
  });
  // The court sits so its left rim is exactly where the page's own shot ends.
  function placeCourt(vv) {
    if (!vv.cg) return;
    rimP = new THREE.Vector3(-RIM_IN, RIM.h, 0);
    tokens.forEach((t) => vv.scene.remove(t.g)); tokens = [];
    $$(PIN, wrap).forEach((pin) => {
      const cs = getComputedStyle(pin), px = parseFloat(pin.style.getPropertyValue('--x')) / 100, py = parseFloat(pin.style.getPropertyValue('--y')) / 100;
      if (!isFinite(px) || !isFinite(py)) return;
      const at = vv.floorAt(px, py, 0), city = pin.classList.contains('city'), c = new THREE.Color(demo ? cs.getPropertyValue('--c').trim() || '#2f7dff' : city ? 0xff9a1f : 0x2f7dff);
      const g = new THREE.Group(); g.position.copy(at);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.14, 40), phys(0xffffff, { emissive: c, emissiveIntensity: 0.25, roughness: 0.25, clearcoat: 1 })); disc.position.y = 0.07; disc.castShadow = true; g.add(disc);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 10, 48), new THREE.MeshBasicMaterial({ color: c })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; g.add(ring);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 32), new THREE.MeshBasicMaterial({ color: c })); top.position.y = 0.17; g.add(top);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: c, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(2.6, 1.1, 1); gl.position.y = 0.12; g.add(gl);
      vv.scene.add(g); tokens.push({ g, gl, ring, pin, who: pin.dataset.who, at: at.clone() });
    });
    if (!cur && (ball || demo) && tokens.length) cur = groundOf(vv);
  }
  const pct = (s) => parseFloat(s) / 100;
  function groundOf(vv) {
    if (demo) { const t = tokens.find((k) => k.pin.classList.contains('active')) || tokens[0]; return t.at.clone(); }
    const left = pct(ball.style.left || '41%'), bottom = pct(ball.style.bottom || '25%');
    const p = vv.floorAt(left, 1 - bottom, 0);
    // snap to the nearest player, so the ball always sits with whoever holds it
    let best = null, bd = 1e9; tokens.forEach((t) => { const d = t.at.distanceTo(p); if (d < bd) { bd = d; best = t; } });
    return best && bd < 3.5 ? best.at.clone() : p;
  }
  let lastKey = '';
  const GATHER = 0.4, FLY = 1.9, GOLD = new THREE.Color(0xffd23c); // seconds: the ball is through the ring as the page calls it
  // The shot holds until the play starts over (homepage) or the next player lights up (demo).
  const keyOf = () => (demo ? String(tokens.findIndex((k) => k.pin.classList.contains('active'))) : (ball.style.left || '') + '|' + (ball.style.bottom || ''));
  const shotOver = (now) => now - shot.t0 > 12000 || (now - shot.t0 > 600 && (demo ? keyOf() !== shot.key : /csBounce|csStealAnim/.test(ball.style.animation || '')));
  function animateBall(vv, now) {
    if (!ballM || !tokens.length) return;
    if (shot && shotOver(now)) { shot = null; lastKey = ''; clock.userData.show('12:00', '24'); }
    const shooting = !!shot;
    const key = keyOf();
    if (key !== lastKey && !shooting) { lastKey = key; from = ballM.position.clone(); to = groundOf(vv); tMove = now; }
    if (shooting) {
      const t = (now - shot.t0) / 1000, b = shot.b, f = t - GATHER - FLY;
      if (t < GATHER) ballM.position.lerpVectors(shot.a, shot.h, easeInOut(t / GATHER));
      else if (f < 0) { const k = (t - GATHER) / FLY; ballM.position.lerpVectors(shot.h, b, k).setY(shot.h.y + (b.y - shot.h.y) * k + shot.arc * 4 * k * (1 - k)); ballM.rotation.z += 0.16; }
      else {
        // through the middle of the ring, then straight down and a few bounces under the basket
        const g = 9.8, v0 = 2.4, t1 = (-v0 + Math.sqrt(v0 * v0 + 2 * g * (b.y - BALL))) / g; let y, u = f, v = v0 + g * t1;
        if (u < t1) y = b.y - v0 * u - 0.5 * g * u * u;
        else { u -= t1; v *= 0.6; while (v > 0.9 && u > (2 * v) / g) { u -= (2 * v) / g; v *= 0.6; } y = BALL + (v > 0.9 ? Math.max(0, v * u - 0.5 * g * u * u) : 0); }
        ballM.position.set(b.x + Math.min(1.1, Math.max(0, f - t1) * 0.5), y, b.z + Math.min(0.4, Math.max(0, f - t1) * 0.18)); ballM.rotation.z += f < t1 + 2 ? 0.05 : 0;
      }
      clock.userData.show('0:0' + Math.max(0, Math.ceil(-f)), String(Math.max(0, Math.ceil(-f))));
    } else if (from && to && now - tMove < 1600) {
      const k = easeInOut(clamp((now - tMove) / 1600, 0, 1)), dist = from.distanceTo(to);
      const p = from.clone().lerp(to, k); p.y = (1 - k) * from.y + k * 1.0 + Math.sin(Math.PI * k) * (1.2 + dist * 0.18); ballM.position.copy(p);
      ballM.rotation.x += 0.12; ballM.rotation.z -= 0.08;
    } else if (to) {
      // dribble at the holder's spot
      const dt = (now % 720) / 720, y = 0.32 + Math.abs(Math.cos(dt * Math.PI)) * 0.85;
      ballM.position.set(to.x + 0.75, y, to.z + 0.35); ballM.rotation.x += 0.05;
    }
    // the net snaps as the ball drops through, and the board's light line turns gold
    const fs = shot ? (now - shot.t0) / 1000 - GATHER - FLY : -1, sn = fs > 0 ? Math.exp(-fs * 4.2) * Math.sin(Math.min(fs * 13, 40)) : 0;
    if (net) net.scale.set(1 + sn * 0.16, 1 + sn * 0.42, 1 + sn * 0.16);
    if (edge) edge.material.color.setHex(0x27406b).lerp(GOLD, fs > 0 && fs < 3 ? 0.65 + 0.35 * Math.cos(fs * 12) : 0);
    // the holder's token lights up
    tokens.forEach((t) => { const hold = to && t.at.distanceTo(to) < 0.05; t.gl.material.opacity = hold ? 0.75 + Math.sin(now / 220) * 0.2 : 0.38; t.ring.scale.setScalar(hold ? 1.06 + Math.sin(now / 260) * 0.04 : 1); });
    // a steal: the ball glows red for its flash
    const st = now - stealT; ballM.material.emissiveIntensity = st < 1400 ? 0.6 * (0.5 + 0.5 * Math.sin(st / 70)) : 0;
    ballM.userData.glow.material.color.set(st < 1400 ? 0xff3b3b : 0x00c8e8);
  }
  // The page's own court script drives the play; the 3D court follows it.
  const watch = (id, fn) => { const el = D.getElementById(id); if (!el) return; let was = el.style.display; new MutationObserver(() => { const now = el.style.display; if (now !== was) { was = now; fn(now); } }).observe(el, { attributes: true, attributeFilter: ['style'] }); };
  const shoot = () => {
    if (!ballM || !rimP) return; const at = to || ballM.position, h = new THREE.Vector3(at.x, 2.15, at.z);
    // a high release, so the ball comes down into the ring instead of across it
    const dist = Math.hypot(rimP.x - h.x, rimP.z - h.z); shot = { a: ballM.position.clone(), h, b: rimP.clone(), t0: performance.now(), arc: (dist * 1.35 + rimP.y - h.y) / 4, key: keyOf() };
  };
  watch('csStealOverlay', (d) => { if (d === 'block') stealT = performance.now(); });
  watch('csHoopRing', (d) => { if (d === 'block') shoot(); });
  if (demo) {
    // The demo script drives it: it builds its pins when the screen opens, flashes red at the
    // steal, and shows the lessons box at the end, which is where the shot goes up.
    const pins = $('#dc-pins'), steal = $('#dc-steal-overlay');
    if (pins) new MutationObserver(() => { to = null; from = null; lastKey = ''; if (v.built) { placeCourt(v); v.dirty = true; kick(); } }).observe(pins, { childList: true });
    if (steal) new MutationObserver(() => { if (steal.classList.contains('flash')) stealT = performance.now(); }).observe(steal, { attributes: true, attributeFilter: ['class'] });
    watch('dc-lessons', (d) => { if (d === 'block') { shoot(); } });
  }
  const ready = () => { if (v.ready) { wrap.classList.add('h3d-on'); } else setTimeout(ready, 120); };
  ready();
  host.setAttribute('aria-hidden', 'true');
}

/* ── 4 · what the slip costs as it grows ──────────────────────────────────── */
function slip() {
  const svg = $('#sprc-area-line'); if (!svg) return;
  const chartSvg = svg.ownerSVGElement, wrap = chartSvg && chartSvg.parentElement; if (!wrap) return;
  wrap.classList.add('h3d-slipwrap'); if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  const host = D.createElement('div'); host.className = 'h3d-host h3d-slip'; wrap.appendChild(host);
  const key = D.createElement('div'); key.className = 'h3d-key'; key.setAttribute('aria-hidden', 'true');
  key.innerHTML = '<span>Each block is one slice of the cost:</span><span><i style="background:#b8c2cc"></i>First third</span><span><i style="background:#00c8e8"></i>Second third</span><span><i style="background:#f5a524"></i>Last third</span>';
  wrap.after(key);
  // The heights come straight from the calculator's own line, so the 3D stack ends where the flat chart ends.
  const read = () => {
    const d = svg.getAttribute('d') || '', nums = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number), pts = [];
    for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
    if (pts.length < 2) return null;
    const base = Math.max(...pts.map((p) => p[1])), top = Math.min(...pts.map((p) => p[1]));
    return pts.map((p) => (base - p[1]) / Math.max(1e-6, base - top));
  };
  const text = (id) => { const el = D.getElementById(id); return el ? el.textContent.trim() : ''; };
  const sigOf = () => JSON.stringify([read(), text('sprc-end-text'), text('sprc-xmid'), text('sprc-xend')]);
  let fr = read(), sig = sigOf();
  const v = new View(host, {
    fov: 26, pitch: 0.3, yaw: -0.28, envI: 0.85,
    pad: () => ({ t: 36, b: 24, l: 6, r: 12 }),
    build: (vv) => {
      lights(vv.scene, { shadow: 14, key: 1.5, hemi: 1.05, kx: -5, ky: 12, kz: 9 });
      fr = read() || [0, 1];
      // the suite, finished, on the left
      const s = buildSuite(vv, { scale: 0.17, t0: -1e6, speed: 0.0001 });
      s.group.position.set(-3.9, 0, 0);
      const n = fr.length, colW = 0.5, gap = 0.1, x0 = -1.7, H = 3.3, blk = 0.3;
      const geo = new THREE.BoxGeometry(colW, blk * 0.9, colW);
      const total = fr.reduce((a, f) => a + Math.max(0, Math.round((f * H) / blk)), 0);
      const im = new THREE.InstancedMesh(geo, phys(0xffffff, { roughness: 0.35, clearcoat: 0.6 }), Math.max(1, total)); im.castShadow = true; vv.scene.add(im);
      const GREY = new THREE.Color('#b8c2cc'), CY = new THREE.Color('#00c8e8'), AM = new THREE.Color('#f5a524');
      const cells = []; const maxB = Math.round(H / blk);
      fr.forEach((f, i) => { const nb = Math.max(0, Math.round((f * H) / blk)); for (let b = 0; b < nb; b++) cells.push({ i, b, tier: b / maxB < 1 / 3 ? GREY : b / maxB < 2 / 3 ? CY : AM }); });
      const o = new THREE.Object3D(), c = new THREE.Color();
      const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(n * (colW + gap) + 0.5, 1.0, 0.12), { depth: 0.06, bevelEnabled: false }), matte(0xeef2f6)); plate.geometry.rotateX(-Math.PI / 2); plate.geometry.translate(x0 + (n * (colW + gap)) / 2 - gap / 2, -0.06, 0); plate.receiveShadow = true; vv.scene.add(plate);
      cells.forEach((q, k) => {
        const delay = 300 + q.i * 120 + q.b * 26;
        vv.tween(delay, 420, (e) => {
          o.position.set(x0 + q.i * (colW + gap), blk / 2 + q.b * blk + (1 - e) * 1.2, 0); o.scale.setScalar(e < 0.001 ? 0.0001 : 1); o.updateMatrix(); im.setMatrixAt(k, o.matrix);
          // each day lands grey, then takes its colour as the cost builds
          c.copy(GREY).lerp(q.tier, clamp((e - 0.55) / 0.45, 0, 1)); im.setColorAt(k, c);
          im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        });
      });
      const lastTop = Math.max(0, Math.round((fr[n - 1] * H) / blk)) * blk;
      const endTxt = text('sprc-end-text');
      if (endTxt) vv.label('<span class="h3d-end">' + esc(endTxt) + '</span>', new THREE.Vector3(x0 + (n - 1) * (colW + gap), lastTop + 0.1, 0), { at: 300 + n * 120 + 300, dy: -6, ax: 'r' });
      const xl = [['0', 0], [text('sprc-xmid'), Math.floor((n - 1) / 2)], [text('sprc-xend'), n - 1]];
      xl.forEach(([t, i]) => { if (t) vv.label('<span class="h3d-ax">' + esc(t) + '</span>', new THREE.Vector3(x0 + i * (colW + gap), 0, 0.6), { ay: 't', dy: 4, ax: i === n - 1 ? 'r' : i === 0 ? 'l' : 'c', avoid: true }); });
      vv.fitPts = [[-5.7, 0, -1.2], [x0 + n * (colW + gap) + 0.2, 0, -0.6], [x0 + n * (colW + gap) + 0.2, 0, 0.8], [-5.7, 0, 1.2], [-3.9, 0.5, 0], [x0 + (n - 1) * (colW + gap), H + 0.3, 0]].map((a) => new THREE.Vector3(...a));
    },
  });
  host.setAttribute('role', 'img');
  const aria = () => host.setAttribute('aria-label', 'Cost by days behind, in 3D: ' + text('sprc-end-text') + ' at ' + text('sprc-xend') + '.');
  aria();
  // A slider moves the line: the stack rebuilds and stacks again.
  new MutationObserver(() => { const sg = sigOf(); if (sg !== sig) { sig = sg; aria(); clearTimeout(slip._t); slip._t = setTimeout(() => { if (v.built) { v.build(); v.replay(); } }, 180); } }).observe(chartSvg, { attributes: true, childList: true, characterData: true, subtree: true });
  const ready = () => { if (v.ready) wrap.classList.add('h3d-on'); else setTimeout(ready, 120); };
  ready();
}

/* ── go ───────────────────────────────────────────────────────────────────── */
function go() {
  if (!renderer) return; // no WebGL: the flat page stays exactly as it was
  css();
  const safe = (f) => { try { f(); } catch (e) { console.warn('[home-3d]', e); } };
  safe(liveClock); safe(dashboard); safe(court); safe(slip);
  W.__home3d = { views };
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', go); else go();
