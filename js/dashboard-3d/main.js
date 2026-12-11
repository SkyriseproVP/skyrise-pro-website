// /dashboard-3d — wires data, the 3D city (or the 2D fallback), the glass panels,
// fly-through and reel mode.
//
// URL options (handy for recording):
//   ?reel=1          open in 9:16 reel mode
//   ?fly=1           start the fly-through on load
//   ?project=<id>    open on one project
//   ?2d=1            force the flat 2D view
import { loadProjects } from './data-loader.js';
import { createPanels, STATUS } from './panels.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const REEL_SHIFT = 0.08; // lifts the city above the panels in the 9:16 frame
const mobile = matchMedia('(max-width: 1024px)').matches || matchMedia('(pointer: coarse)').matches;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

async function boot() {
  const loading = $('#loading');
  let data;
  try {
    data = await loadProjects();
  } catch (e) {
    loading.textContent = 'The sample projects could not be loaded. Refresh to try again.';
    console.error(e);
    return;
  }
  const byId = Object.fromEntries(data.projects.map(p => [p.id, p]));

  // legend counts
  const counts = { on_track: 0, at_risk: 0, late: 0, done: 0 };
  data.projects.forEach(p => counts[p.status]++);
  $('#legend-row').innerHTML = `<span class="sample-tag">SAMPLE DATA</span>` +
    Object.entries(STATUS).map(([k, s]) => `<span><i style="background:${s.color}"></i>${s.label} <b>${counts[k]}</b></span>`).join('');

  const panels = createPanels($('#panels'), data, { onSelect: id => select(id, true) });

  // scene
  const sceneEl = $('#scene');
  let city = null;
  if (!params.has('2d') && hasWebGL()) {
    try {
      const mod = await import('./scene.js');
      city = mod.createCity(sceneEl, data.projects, { onSelect: id => select(id, true), mobile });
    } catch (e) {
      console.warn('3D unavailable, using the flat view.', e);
      sceneEl.querySelectorAll('canvas,.labels').forEach(n => n.remove());
      city = null;
    }
  }
  if (!city) {
    const mod = await import('./fallback.js');
    city = mod.createFallback(sceneEl, data.projects, { onSelect: id => select(id, false) });
    $('#btn-fly').disabled = true;
    $('#btn-overview').disabled = true;
  }
  loading.classList.add('gone');

  // selection
  let selected = null;
  function select(id, fly) {
    const p = byId[id];
    if (!p) return;
    selected = id;
    city.select(id, { fly });
    panels.update(p);
    paintCard(p);
  }

  function paintCard(p) {
    const s = STATUS[p.status];
    const rent = p.status === 'done' ? 'Rent started' : `Rent starts in ${p.daysToRentStart} days`;
    $('#pc-kicker').textContent = `Sample project · ${p.use}`;
    $('#pc-name').textContent = p.name;
    $('#pc-meta').innerHTML = `${p.sqft.toLocaleString('en-US')} sq ft · ${rent} <span class="chip"><i style="background:${s.color}"></i>${s.label}</span>`;
    $('#pc-pct').textContent = `${p.percentComplete}%`;
  }

  const first = params.get('project');
  const initial = byId[first] ? first : (data.projects.find(p => p.status === 'late') || data.projects[0]).id;
  select(initial, false);

  // overview
  $('#btn-overview').addEventListener('click', () => city.overview());

  // fly-through
  const flyBtn = $('#btn-fly');
  function setFlying(on) {
    flyBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    flyBtn.querySelector('.lbl-short').textContent = on ? 'Stop' : 'Fly-through';
    document.body.classList.toggle('flying', on);
  }
  function startFly() {
    if (city.flat) return;
    city.flyThrough({ onVisit: id => select(id, false), onEnd: () => setFlying(false) });
    setFlying(true);
  }
  flyBtn.addEventListener('click', () => (city.flying ? city.stopFly() : startFly()));

  // reel mode
  const reelBtn = $('#btn-reel'), exitBtn = $('#reel-exit');
  let idle = 0;
  function nudgeExit() {
    exitBtn.classList.remove('idle');
    clearTimeout(idle);
    idle = setTimeout(() => exitBtn.classList.add('idle'), 2200);
  }
  function setReel(on) {
    document.body.classList.toggle('reel', on);
    reelBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    city.setViewShift(on ? REEL_SHIFT : 0);
    const u = new URL(location.href);
    if (on) u.searchParams.set('reel', '1'); else u.searchParams.delete('reel');
    history.replaceState(null, '', u);
    if (on) nudgeExit();
    // the frame changes size; let the layout settle, then re-apply the shift
    requestAnimationFrame(() => city.setViewShift(on ? REEL_SHIFT : 0));
  }
  reelBtn.addEventListener('click', () => setReel(!document.body.classList.contains('reel')));
  exitBtn.addEventListener('click', () => setReel(false));
  document.addEventListener('pointermove', () => { if (document.body.classList.contains('reel')) nudgeExit(); });

  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
    if (e.key === 'Escape') {
      if (city.flying) city.stopFly();
      else if (document.body.classList.contains('reel')) setReel(false);
    } else if (e.key === 'f' || e.key === 'F') {
      city.flying ? city.stopFly() : startFly();
    } else if (e.key === 'r' || e.key === 'R') {
      setReel(!document.body.classList.contains('reel'));
    }
  });

  if (params.get('reel') === '1') setReel(true);
  if (params.get('fly') === '1') setTimeout(startFly, 1800);

  // swipe-card dots (phones / tablets)
  const panelsEl = $('#panels'), dots = $('#dots');
  const cards = [...panelsEl.querySelectorAll('.panel')];
  dots.innerHTML = cards.map((c, i) => `<button type="button" aria-label="Show ${c.querySelector('.p-title').textContent}" data-i="${i}"></button>`).join('');
  const dotBtns = [...dots.children];
  dotBtns.forEach(b => b.addEventListener('click', () => cards[+b.dataset.i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })));
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting && en.intersectionRatio > 0.6) {
        const i = cards.indexOf(en.target);
        dotBtns.forEach((d, j) => d.classList.toggle('on', j === i));
      }
    });
  }, { root: panelsEl, threshold: [0.6] });
  cards.forEach(c => io.observe(c));
  dotBtns[0]?.classList.add('on');
}

boot();
