// Step 4: 4D build timeline. Eight stages from demo to move-in; each shows only what is built by then,
// with a sample schedule and a possession clock (days until rent starts, cushion at move-in). All dates are made up.
import * as THREE from 'three';
import { ROOMS, RISE_ORDER } from './layout.js';
import { TRADES } from './tradeData.js';

const D = (m, d) => Date.UTC(2027, m - 1, d), DAY = 864e5;
export const START = D(1, 4), RENT = D(5, 3);
export const STAGES = [
  { name: 'Demo', short: 'Demo', from: D(1, 4), to: D(1, 8), say: 'Old finishes come out. The shell is swept and the new layout is chalked on the slab.' },
  { name: 'Framing', short: 'Frame', from: D(1, 11), to: D(1, 22), say: 'Metal studs go up on the chalk lines: the offices, the restrooms and the IT room.' },
  { name: 'MEP Rough-In', short: 'MEP', from: D(1, 25), to: D(2, 12), say: 'Plumbing, power, lighting, ductwork and sprinkler lines run while the walls are still open.' },
  { name: 'Inspections', short: 'Insp.', from: D(2, 15), to: D(2, 19), say: "Each trade's rough-in is inspected and signed off before anything is closed up." },
  { name: 'Drywall', short: 'Drywall', from: D(2, 22), to: D(3, 12), say: 'Walls are boarded, taped and finished. The pipes, wiring and ducts now sit inside the walls and above the ceiling.' },
  { name: 'Finishes', short: 'Finish', from: D(3, 15), to: D(4, 2), say: 'Flooring, glass fronts and doors go in, room by room.' },
  { name: 'Furniture', short: 'Furn.', from: D(4, 5), to: D(4, 9), say: 'Desks, chairs and the conference table are delivered and set.' },
  { name: 'Move-In', short: 'Move-in', from: D(4, 12), to: D(4, 12), say: 'Keys handed over. The team moves in with time to spare before rent starts.' },
];
const LAST = STAGES.length - 1;
const INSP = [
  { trade: 'partitions', name: 'Framing', short: 'Framing', date: D(2, 15), at: [-25, 9.4, -14] },
  { trade: 'plumbing', name: 'Plumbing rough-in', short: 'Plumbing', date: D(2, 16), at: [37.5, 9.4, -27] },
  { trade: 'power', name: 'Electrical rough-in', short: 'Electrical', date: D(2, 16), at: [33.35, 9.4, -11] },
  { trade: 'hvac', name: 'Mechanical rough-in', short: 'Mechanical', date: D(2, 17), at: [19.25, 9.4, -4.2] },
  { trade: 'fire', name: 'Fire sprinkler rough-in', short: 'Sprinklers', date: D(2, 18), at: [44.4, 12.5, 2.6] },
];
const MEP = ['plumbing', 'power', 'lighting', 'hvac', 'fire'];
const fmt = (t, y) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}), timeZone: 'UTC' });
const want = (s) => ({ int: s >= 4, glass: s >= 5, floors: s >= 5, doors: s >= 5, furn: s >= 6, studs: s >= 1 && s <= 3, mep: s >= 2 && s <= 3 });
const $ = (q) => document.querySelector(q);

export function createTimeline({ S, tween, easeIO, reduce, drawTrade, live, kick, camera, onStage }) {
  const intW = S.walls.children.filter((m) => m.userData.grp === 'int');
  const glassW = S.walls.children.filter((m) => m.userData.grp === 'glass');
  // floors in build order (same order scene.js made them in)
  const fl = []; let n = 0;
  for (const r of ROOMS) for (const _ of r.rects) { const m = S.floors.children[n++]; if (!r.base) fl.push({ m, o: Math.max(0, RISE_ORDER.indexOf(r.id)) }); }   // core floors are there from day one
  const maxO = Math.max(...fl.map((f) => f.o));
  const outC = (k) => 1 - Math.pow(1 - k, 3);

  const setScaleY = (list) => (v) => list.forEach((m) => { m.scale.y = Math.max(0.001, v); m.visible = v > 0.002; });
  const SET = {
    int: setScaleY(intW),
    glass: setScaleY(glassW),
    floors: (v) => fl.forEach((f) => {   // flooring rolls out room by room
      const k = Math.min(1, Math.max(0, v * 1.6 - (f.o / maxO) * 0.6)), e = outC(k);
      f.m.scale.set(Math.max(0.001, e), 1, Math.max(0.001, e)); f.m.visible = k > 0;
    }),
    doors: (v) => S.setRise(v * S.riseTotal, 'door'),
    furn: (v) => S.setRise(v * S.riseTotal, 'furn'),
  };
  const cur = { int: 1, glass: 1, floors: 1, doors: 1, furn: 1, studs: 0, mep: 0 };
  let stage = LAST, tok = 0, playing = false, ptimer = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ── DOM ── */
  const el = $('#tl'), track = $('#tl-track'), stops = $('#tl-stops'), fill = $('#tl-fill'), clock = $('#clock'), chipBox = $('#chips');
  STAGES.forEach((st, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'stop'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.style.left = `${(i / LAST) * 100}%`;
    b.innerHTML = `<i></i><span class="lg">${st.name}</span><span class="st">${st.short}</span>`;   // taps land on the track (see scrub below)
    stops.appendChild(b);
  });
  const chips = INSP.map((c, i) => {
    const tr = TRADES.find((t) => t.id === c.trade), d = document.createElement('div');
    d.className = 'chip glass'; d.style.setProperty('--d', `${i * 260}ms`);
    d.innerHTML = `<span class="ok" style="background:${tr.css}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="tx"><b><span class="lg">${c.name}</span><span class="st">${c.short}</span></b><small>Passed · ${fmt(c.date)}</small></span>`;
    chipBox.appendChild(d);
    return { ...c, el: d, p: new THREE.Vector3(...c.at) };
  });

  function ui() {
    const st = STAGES[stage], tot = Math.round((RENT - START) / DAY), used = Math.round((st.from - START) / DAY), left = tot - used;
    $('#tl-name').textContent = st.name;
    $('#tl-dates').textContent = st.from === st.to ? fmt(st.from, true) : `${fmt(st.from)} – ${fmt(st.to, true)}`;
    $('#tl-say').textContent = st.say;
    fill.style.width = `${(stage / LAST) * 100}%`;
    stops.querySelectorAll('.stop').forEach((b, i) => { b.classList.toggle('done', i < stage); b.classList.toggle('cur', i === stage); });
    track.setAttribute('aria-valuenow', stage); track.setAttribute('aria-valuetext', `${st.name}, ${$('#tl-dates').textContent}`);
    // possession clock: the number, the words and the bar all say the same thing
    $('#ck-n').textContent = left;
    $('#ck-l').textContent = stage === LAST ? 'days of cushion before rent starts' : 'days until rent starts';
    $('#ck-bar').style.width = `${(used / tot) * 100}%`;
    $('#ck-s').textContent = `${used} of ${tot} days used · rent starts ${fmt(RENT, true)}`;
    $('#ck-bar-wrap').setAttribute('aria-label', `${used} of ${tot} days used`);
    clock.classList.toggle('done', stage === LAST);
  }

  /* ── stage transitions: forward builds things up, backward takes them away ── */
  async function go(s, { fast = false } = {}) {
    s = Math.max(0, Math.min(LAST, s));
    const my = ++tok, fwd = s >= stage, w = want(s), k = reduce ? 0 : fast ? 0.35 : 1;
    stage = s; ui(); onStage(s);
    chipBox.classList.remove('on');
    live(true);
    const anim = (key, to, dur, ease = easeIO) => {
      const from = cur[key];
      if (from === to) return Promise.resolve();
      if (!k) { cur[key] = to; SET[key](to); kick(); return Promise.resolve(); }
      return tween(dur * k, (e) => { if (my !== tok) return; cur[key] = from + (to - from) * e; SET[key](cur[key]); }, ease);
    };
    const trades = (key, ids, to, stagger) => {
      if (cur[key] === to) return 0;
      cur[key] = to;
      ids.forEach((id, i) => drawTrade(id, to, to ? i * stagger * k : 0, !k));
      return to ? (1000 + (ids.length - 1) * stagger) * k : 450 * k;
    };
    // studs and MEP leave once they are closed in (or straight away when going back)
    const dropTrades = () => Math.max(!w.mep ? trades('mep', MEP, 0) : 0, !w.studs ? trades('studs', ['partitions'], 0) : 0);
    const removals = async () => {
      const waits = [];
      for (const key of ['furn', 'doors', 'floors', 'glass', 'int']) if (!w[key] && cur[key] > 0) waits.push(anim(key, 0, key === 'int' ? 800 : 650));
      await Promise.all([...waits, sleep(dropTrades())]);
    };
    const additions = async () => {
      if (w.studs) { const t = trades('studs', ['partitions'], 1, 0); if (t) await sleep(t); }
      if (my !== tok) return;
      if (w.int) await anim('int', 1, 1000, outC);
      if (my !== tok) return;
      if (fwd) dropTrades();
      if (w.mep) { const t = trades('mep', MEP, 1, 230); if (t) await sleep(t); }
      if (my !== tok) return;
      await Promise.all([w.glass ? anim('glass', 1, 800, outC) : 0, w.floors ? anim('floors', 1, 1500, (x) => x) : 0, w.doors ? anim('doors', 1, 1300, (x) => x) : 0]);
      if (my !== tok) return;
      if (w.furn) await anim('furn', 1, S.riseTotal * 850, (x) => x);
    };
    if (fwd) { await additions(); if (my === tok) await removals(); } else { await removals(); if (my === tok) await additions(); }
    if (my !== tok) return;
    if (s === 3) chipBox.classList.add('on');
    live(false); kick();
  }

  /* ── play: one stage every few seconds, from Demo if already at Move-In ── */
  const HOLD = [2600, 2800, 3600, 3400, 3000, 3200, 3600, 2600];
  function setPlayUI() {
    $('#tl-play').setAttribute('aria-pressed', String(playing));
    $('#tl-play').setAttribute('aria-label', playing ? 'Pause' : 'Play the build');
  }
  function stopPlay() { playing = false; clearTimeout(ptimer); setPlayUI(); }
  function tick() {
    if (!playing) return;
    if (stage >= LAST) { stopPlay(); return; }
    go(stage + 1);
    ptimer = setTimeout(tick, HOLD[stage]);
  }
  function play() {
    if (playing) { stopPlay(); return; }
    playing = true; setPlayUI();
    if (stage >= LAST) { go(0, { fast: true }); ptimer = setTimeout(tick, 2400); } else tick();
  }
  $('#tl-play').addEventListener('click', play);

  /* scrub: drag along the track, or arrow keys */
  const at = (x) => { const r = $('#tl-rail').getBoundingClientRect(); return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * LAST); };
  let drag = false;
  track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); stopPlay(); const s = at(e.clientX); if (s !== stage) go(s, { fast: true }); });
  track.addEventListener('pointermove', (e) => { if (!drag) return; const s = at(e.clientX); if (s !== stage) go(s, { fast: true }); });
  track.addEventListener('pointerup', () => { drag = false; });
  track.addEventListener('pointercancel', () => { drag = false; });
  track.addEventListener('keydown', (e) => {
    const s = { ArrowRight: stage + 1, ArrowUp: stage + 1, ArrowLeft: stage - 1, ArrowDown: stage - 1, Home: 0, End: LAST }[e.key];
    if (s === undefined) return;
    e.preventDefault(); stopPlay();
    if (s >= 0 && s <= LAST && s !== stage) go(s);
  });

  /* inspection chips follow their 3D spot; nudged apart so they never overlap */
  const _v = new THREE.Vector3();
  function place() {
    if (!chipBox.classList.contains('on')) return;
    const W = innerWidth, H = innerHeight;
    const P = chips.map((c) => { _v.copy(c.p).project(camera); return { c, x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H, w: c.el.offsetWidth, h: c.el.offsetHeight }; });
    P.sort((a, b) => a.y - b.y);
    for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) {
      const a = P[j], b = P[i];
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6 && b.y - a.y < b.h + 6) b.y = a.y + b.h + 6;
    }
    for (const p of P) {
      const x = Math.min(Math.max(p.x - p.w / 2, 8), W - p.w - 8), y = Math.max(p.y - p.h - 16, 84);
      p.c.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }

  function show(v) {
    el.hidden = !v; clock.hidden = !v;
    document.body.classList.toggle('tl-on', v);
    if (!v) stopPlay();
  }
  // back to the finished suite at once (replay, walk, stack)
  function finish() {
    stopPlay(); ++tok;
    for (const key of ['int', 'glass', 'floors', 'doors', 'furn']) { cur[key] = 1; SET[key](1); }
    if (cur.mep) { cur.mep = 0; MEP.forEach((id) => drawTrade(id, 0, 0, true)); }
    if (cur.studs) { cur.studs = 0; drawTrade('partitions', 0, 0, true); }
    chipBox.classList.remove('on');
    stage = LAST; ui(); onStage(LAST); live(false); kick();
  }
  ui();
  return { go, show, finish, place, play, stopPlay, get stage() { return stage; }, get playing() { return playing; }, STAGES };
}
