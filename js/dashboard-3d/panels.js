// The four frosted-glass panels. Plain SVG + DOM, no chart library.
// Every number drawn is read straight from the project record, and every
// label states the same number the mark shows.

export const STATUS = {
  on_track: { label: 'On track', color: '#00C2E0' },
  at_risk:  { label: 'At risk',  color: '#F2A33A' },
  late:     { label: 'Late',     color: '#E5484D' },
  done:     { label: 'Done',     color: '#B9C3CD' },
};

// Trade colours: validated as a ring (colour-blind adjacent pairs pass), and
// kept clear of the status colours so a trade never reads as "late".
const TRADE_COLORS = ['#257de0', '#00b894', '#6a4ce2', '#ee7fac', '#008a17'];

const money = n => '$' + Math.round(n).toLocaleString('en-US');
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SVGNS = 'http://www.w3.org/2000/svg';

export function createPanels(root, data, { onSelect } = {}) {
  const el = name => root.querySelector(`[data-panel="${name}"]`);
  const panels = { schedule: el('schedule'), rent: el('rent'), cost: el('cost'), issues: el('issues') };
  const tradeColor = {};
  data.trades.forEach((t, i) => { tradeColor[t] = TRADE_COLORS[i % TRADE_COLORS.length]; });

  let current = null;
  let countRaf = 0;

  // Panel 2 is the portfolio view: build its rows once, then only re-highlight.
  buildRentBars();

  function buildRentBars() {
    const body = panels.rent.querySelector('.p-body');
    const rows = data.projects.slice().sort((a, b) => a.daysToRentStart - b.daysToRentStart);
    const max = Math.max(10, ...rows.map(p => p.daysToRentStart));
    const axisMax = Math.ceil(max / 20) * 20;
    body.innerHTML = `
      <div class="bars" role="list">
        ${rows.map(p => `
          <button class="bar-row" role="listitem" data-id="${esc(p.id)}" type="button"
            aria-label="${esc(p.name)}: ${p.daysToRentStart ? p.daysToRentStart + ' days to rent start' : 'rent started'}, ${STATUS[p.status].label}">
            <span class="bn">${esc(p.name)}</span>
            <span class="bt"><span class="bf" style="background:${STATUS[p.status].color}" data-w="${(p.daysToRentStart / axisMax) * 100}"></span></span>
            <span class="bv">${p.daysToRentStart ? p.daysToRentStart + ' days' : 'Rent started'}</span>
          </button>`).join('')}
      </div>
      <div class="bar-scale" aria-hidden="true"><span></span><span><span>0</span><span>${axisMax / 2}</span><span>${axisMax} days</span></span><span></span></div>`;
    body.querySelectorAll('.bar-row').forEach(b => b.addEventListener('click', () => onSelect && onSelect(b.dataset.id)));
  }

  function growBars() {
    panels.rent.querySelectorAll('.bf').forEach(f => { f.style.width = f.dataset.w + '%'; });
  }

  // ── Panel 1: schedule vs actual ─────────────────────────
  function renderSchedule(p) {
    const { planned, actual } = p.schedule;
    const W = 300, H = 150, L = 26, R = 50, T = 10, B = 20;
    const n = planned.length - 1;
    const x = i => L + (i / n) * (W - L - R);
    const y = v => T + (1 - v / 100) * (H - T - B);
    const path = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const now = actual.length - 1;
    const planNow = planned[Math.min(now, n)];
    const actNow = actual[now];
    const gap = planNow - actNow;
    const area = `${path(actual)}L${x(now).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;
    // keep the two end labels from colliding
    let yAct = y(actNow) + 4, yPlan = y(planNow) + 4;
    if (Math.abs(yAct - yPlan) < 12) { if (actNow <= planNow) yAct = yPlan + 12; else yPlan = yAct + 12; }
    const labelX = x(now) + 8;

    const sub = panels.schedule.querySelector('.p-sub');
    sub.textContent = `Week ${now} of ${n}`;
    const body = panels.schedule.querySelector('.p-body');
    body.innerHTML = `
      <div class="chart">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(p.name)}: plan ${planNow}% and actual ${actNow}% at week ${now}">
          <defs><linearGradient id="actFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#00C2E0" stop-opacity=".28"/><stop offset="1" stop-color="#00C2E0" stop-opacity="0"/></linearGradient></defs>
          <g class="grid">${[0, 50, 100].map(v => `<line x1="${L}" x2="${W - R + 4}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
          <g class="axis">
            ${[0, 50, 100].map(v => `<text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${v}%</text>`).join('')}
            <text x="${x(0)}" y="${H - 4}" text-anchor="start">Wk 0</text>
            <text x="${x(n)}" y="${H - 4}" text-anchor="end">Wk ${n}</text>
          </g>
          <path class="plan" d="${path(planned)}"/>
          <path d="${area}" fill="url(#actFill)" class="act-area" style="opacity:0;transition:opacity .9s .3s"/>
          <path class="actual" d="${path(actual)}"/>
          <line class="today" x1="${x(now)}" x2="${x(now)}" y1="${T}" y2="${y(0)}"/>
          <circle class="dot" cx="${x(now)}" cy="${y(planNow)}" r="4" stroke="#1d2a44"/>
          <circle class="dot" cx="${x(now)}" cy="${y(actNow)}" r="4.5" stroke="#00C2E0"/>
          <text class="lbl dim" x="${labelX}" y="${yPlan}">Plan ${planNow}%</text>
          <text class="lbl" x="${labelX}" y="${yAct}">Actual ${actNow}%</text>
          <line class="hover-line" y1="${T}" y2="${y(0)}"/>
          <rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/>
        </svg>
        <div class="tip"></div>
      </div>
      <div class="legend-inline"><span><span class="sw dash"></span>Plan</span><span><span class="sw act"></span>Actual</span></div>
      <p class="p-note">${p.status === 'done'
        ? 'Built to plan. Every week landed.'
        : gap > 0 ? `<b>${gap} ${gap === 1 ? 'point' : 'points'} behind plan</b> this week.` : gap < 0 ? `<b>${-gap} ${gap === -1 ? 'point' : 'points'} ahead of plan</b> this week.` : '<b>Right on plan</b> this week.'}</p>
      <table class="sr-only"><caption>Percent complete by week</caption><tr><th>Week</th><th>Plan</th><th>Actual</th></tr>
        ${planned.map((v, i) => `<tr><td>${i}</td><td>${v}%</td><td>${actual[i] != null ? actual[i] + '%' : ''}</td></tr>`).join('')}</table>`;

    // draw-on animation for the actual line
    const line = body.querySelector('.actual');
    if (!reduceMotion() && line.getTotalLength) {
      const len = line.getTotalLength();
      line.style.strokeDasharray = `${len}`;
      line.style.strokeDashoffset = `${len}`;
      line.getBoundingClientRect();
      line.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.22,.61,.36,1)';
      requestAnimationFrame(() => { line.style.strokeDashoffset = '0'; });
    }
    requestAnimationFrame(() => { body.querySelector('.act-area').style.opacity = '1'; });

    // crosshair + tooltip
    const svg = body.querySelector('svg'), tip = body.querySelector('.tip'), hl = body.querySelector('.hover-line');
    const move = e => {
      const r = svg.getBoundingClientRect();
      const sx = ((e.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(n, Math.round(((sx - L) / (W - L - R)) * n)));
      hl.setAttribute('x1', x(i)); hl.setAttribute('x2', x(i)); hl.style.opacity = '.35';
      tip.innerHTML = `<b>Week ${i}</b> · Plan ${planned[i]}%${actual[i] != null ? ` · Actual ${actual[i]}%` : ''}`;
      tip.style.left = (x(i) / W) * r.width + 'px';
      tip.style.top = (y(Math.max(planned[i], actual[i] ?? 0)) / H) * r.height - 8 + 'px';
      tip.style.opacity = '1';
    };
    const leave = () => { tip.style.opacity = '0'; hl.style.opacity = '0'; };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerleave', leave);
  }

  // ── Panel 2: highlight the selected bar ─────────────────
  function renderRent(p) {
    const bars = panels.rent.querySelector('.bars');
    bars.classList.add('has-sel');
    bars.querySelectorAll('.bar-row').forEach(r => {
      const on = r.dataset.id === p.id;
      r.classList.toggle('sel', on);
      r.setAttribute('aria-current', on ? 'true' : 'false');
    });
    growBars();
  }

  // ── Panel 3: cost of a late day ─────────────────────────
  function renderCost(p) {
    const body = panels.cost.querySelector('.p-body');
    const atRisk = p.lateDayCost * p.daysLate;
    let note;
    if (p.status === 'done') note = 'Delivered. Rent is running, so no late days are adding up.';
    else if (p.daysLate > 0) note = `<b>${p.daysLate} days late</b> so far: ${p.daysLate} × ${money(p.lateDayCost)} = <b>${money(atRisk)}</b>.`;
    else note = 'On the date today. Every day it slips adds this much.';
    body.innerHTML = `
      <div>
        <div class="hero-num" aria-live="polite" data-to="${p.lateDayCost}">${money(reduceMotion() ? p.lateDayCost : 0)}</div>
        <div class="hero-unit">per day the space isn&rsquo;t ready · sample figure</div>
      </div>
      <div class="cost-split">
        <div><b>${p.daysLate}</b><span>days late</span></div>
        <div><b>${money(atRisk)}</b><span>lost to late days</span></div>
      </div>
      <p class="p-note">${note}</p>`;
    countUp(body.querySelector('.hero-num'), p.lateDayCost);
  }

  function countUp(node, to) {
    cancelAnimationFrame(countRaf);
    if (reduceMotion()) { node.textContent = money(to); return; }
    const t0 = performance.now(), dur = 1200;
    const tick = t => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      node.textContent = money(to * e);
      if (k < 1) countRaf = requestAnimationFrame(tick);
    };
    countRaf = requestAnimationFrame(tick);
  }

  // ── Panel 4: open issues by trade ───────────────────────
  function renderIssues(p) {
    const body = panels.issues.querySelector('.p-body');
    const entries = data.trades.map(t => ({ trade: t, n: p.openIssues[t] || 0 }));
    const total = entries.reduce((s, e) => s + e.n, 0);
    const R = 46, C = 2 * Math.PI * R, GAP = total > 1 ? 2.5 : 0;
    let offset = 0;
    const segs = entries.filter(e => e.n > 0).map(e => {
      const len = (e.n / total) * C;
      const s = { ...e, len: Math.max(0, len - GAP), off: offset };
      offset += len;
      return s;
    });
    body.innerHTML = `
      <div class="donut-wrap">
        <div class="donut">
          <svg viewBox="0 0 120 120" role="img" aria-label="${total} open issues on ${esc(p.name)}">
            <circle class="track" cx="60" cy="60" r="${R}"/>
            <g transform="rotate(-90 60 60)">
              ${segs.map(s => `<circle class="seg" cx="60" cy="60" r="${R}" stroke="${tradeColor[s.trade]}"
                 style="stroke-dasharray:0 ${C};stroke-dashoffset:${-s.off}" data-len="${s.len}" data-c="${C}"><title>${esc(s.trade)}: ${s.n} open</title></circle>`).join('')}
            </g>
            <text class="c-num" x="60" y="62" text-anchor="middle">${total}</text>
            <text class="c-lbl" x="60" y="76" text-anchor="middle">${total === 1 ? 'open issue' : 'open issues'}</text>
          </svg>
        </div>
        <ul class="dl">
          ${entries.map(e => `<li class="${e.n ? '' : 'zero'}"><i style="background:${e.n ? tradeColor[e.trade] : 'rgba(13,21,38,.12)'}"></i><span>${esc(e.trade)}</span><b>${e.n}</b></li>`).join('')}
        </ul>
      </div>
      <p class="p-note">${total === 0 ? 'Nothing open. Every trade has closed out.' : `Most open: <b>${esc(entries.slice().sort((a, b) => b.n - a.n)[0].trade)}</b>.`}</p>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      body.querySelectorAll('.seg').forEach(c => { c.style.strokeDasharray = `${c.dataset.len} ${c.dataset.c}`; });
    }));
  }

  function update(p) {
    if (!p) return;
    const first = current == null;
    const changed = current !== p.id;
    current = p.id;
    renderSchedule(p);
    renderRent(p);
    renderCost(p);
    renderIssues(p);
    const list = Object.values(panels);
    if (first) {
      list.forEach((el, i) => setTimeout(() => el.classList.add('in'), 120 + i * 110));
    } else if (changed && !reduceMotion()) {
      list.forEach((el, i) => {
        el.classList.remove('refresh');
        void el.offsetWidth;
        setTimeout(() => el.classList.add('refresh'), i * 60);
      });
    }
  }

  return { update };
}
