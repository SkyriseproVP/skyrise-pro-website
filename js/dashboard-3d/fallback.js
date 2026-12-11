// 2D fallback for devices without WebGL: the same city as a flat SVG skyline.
// Same rules as 3D — bar height = % complete, dashed frame = finished height.
import { STATUS } from './panels.js';

const NS = 'http://www.w3.org/2000/svg';

export function createFallback(container, projects, { onSelect } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'fallback';
  const note = document.createElement('div');
  note.className = 'fallback-note';
  note.textContent = 'Flat view: this device does not run 3D.';

  const n = projects.length;
  const colW = 70, gap = 26, H = 220, base = 250, top = base - H;
  const W = n * colW + (n - 1) * gap + 40;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} 300`);
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Sample projects, height shows percent complete');

  const ground = document.createElementNS(NS, 'line');
  Object.entries({ x1: 0, x2: W, y1: base, y2: base, stroke: 'rgba(13,21,38,.18)', 'stroke-width': 1.5 }).forEach(([k, v]) => ground.setAttribute(k, v));
  svg.appendChild(ground);

  const groups = [];
  projects.forEach((p, i) => {
    const x = 20 + i * (colW + gap);
    const h = (p.percentComplete / 100) * H;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'fb-b');
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', `${p.name}, ${p.percentComplete}% complete, ${STATUS[p.status].label}`);
    g.innerHTML = `
      <rect x="${x}" y="${top}" width="${colW}" height="${H}" rx="3" fill="rgba(255,255,255,.5)" stroke="rgba(13,21,38,.25)" stroke-dasharray="4 4"/>
      <rect class="solid" x="${x}" y="${base - h}" width="${colW}" height="${h}" rx="3" fill="${STATUS[p.status].color}"/>
      <text x="${x + colW / 2}" y="${top - 10}" text-anchor="middle" font-size="14" font-weight="700" fill="#0d1526">${p.percentComplete}%</text>
      <text x="${x + colW / 2}" y="${base + 20}" text-anchor="middle" font-size="11" fill="rgba(13,21,38,.7)">${p.name.split(' ')[0]}</text>`;
    const go = () => onSelect && onSelect(p.id);
    g.addEventListener('click', go);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    svg.appendChild(g);
    groups.push({ id: p.id, g });
  });

  wrap.appendChild(svg);
  container.appendChild(wrap);
  container.appendChild(note);

  function select(id) {
    groups.forEach(({ id: gid, g }) => {
      g.style.opacity = gid === id ? '1' : '.55';
      g.querySelector('.solid').setAttribute('stroke', gid === id ? '#0d1526' : 'none');
      g.querySelector('.solid').setAttribute('stroke-width', '2');
    });
  }

  return {
    select(id) { select(id); },
    flyTo() {}, overview() {}, stopFly() {}, setViewShift() {},
    flyThrough() { return false; },
    get flying() { return false; },
    flat: true,
  };
}
