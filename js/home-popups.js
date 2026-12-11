/**
 * Skyrise Pro homepage: click a card on YOUR TI PROJECT DASHBOARD and its numbers open in a
 * pop-up (Victor 2026-12-10). Nothing is written down twice: every figure and sentence is
 * read from what the page already shows (the Chart.js datasets, the court's four catches,
 * the money-on-the-clock panel, the live project record), so a pop-up can never disagree
 * with the card behind it. No libraries, so it works with or without the 3D.
 */
(function () {
  const D = document;
  const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
  const sec = $('#dashboard'); if (!sec) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const TONE = { c: '#00c8e8', o: '#ff6b35', b: '#3182ce', p: '#805ad5' };

  const css = D.createElement('style');
  css.textContent = `
#dashboard .kpi-card,#dashboard .chart-card{cursor:pointer}
#dashboard .kpi-card:focus-visible,#dashboard .chart-card:focus-visible{outline:2px solid #00c8e8;outline-offset:3px}
#dashboard .kpi-card,#dashboard .chart-card{position:relative}
#dashboard .chart-title-txt{padding-right:36px}
#dashboard .dp-more{position:absolute;top:10px;right:10px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:8px;border:1px solid rgba(0,200,232,.4);background:rgba(0,200,232,.08);color:#7fe8f8;font:600 14px/1 system-ui,sans-serif;pointer-events:none;transition:background .2s,color .2s,border-color .2s}
#dashboard .kpi-card:hover .dp-more,#dashboard .chart-card:hover .dp-more,#dashboard .kpi-card:focus-visible .dp-more,#dashboard .chart-card:focus-visible .dp-more{background:#00c8e8;border-color:#00c8e8;color:#0a1628}
.dp-back{position:fixed;inset:0;z-index:700;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,12,24,.78);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.dp-back[hidden]{display:none}
.dp-box{position:relative;width:min(620px,100%);max-height:calc(100vh - 32px);overflow:auto;overscroll-behavior:contain;background:linear-gradient(165deg,#12254a,#0a1628);border:1px solid rgba(0,200,232,.45);border-radius:16px;padding:24px;color:#e8f8ff;box-shadow:0 30px 80px rgba(0,0,0,.55);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left;animation:dp-in .26s cubic-bezier(.2,.7,.2,1)}
@keyframes dp-in{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.dp-box{animation:none}}
.dp-x{position:absolute;right:12px;top:12px;width:34px;height:34px;border-radius:8px;border:1px solid rgba(0,200,232,.35);background:rgba(255,255,255,.06);color:#e8f8ff;font-size:20px;line-height:1;cursor:pointer}
.dp-x:hover{background:rgba(0,200,232,.18)}
.dp-h{margin:0 44px 4px 0;font:800 14px/1.4 'Orbitron',sans-serif;letter-spacing:.8px}
.dp-big{font:900 38px/1.1 'Orbitron',sans-serif;color:#00c8e8;margin:8px 0 2px}
.dp-say{margin:10px 0 16px;font-size:14px;line-height:1.55;color:rgba(232,248,255,.88)}
.dp-key{display:flex;flex-wrap:wrap;gap:6px 16px;margin:0 0 12px;font-size:11.5px;color:rgba(232,248,255,.7)}
.dp-key i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.dp-row{padding:9px 0;border-top:1px solid rgba(0,200,232,.14)}
.dp-lab{font-size:12.5px;font-weight:600;margin-bottom:6px}
.dp-line{display:flex;align-items:center;gap:10px;margin-top:4px}
.dp-track{flex:1;height:10px;border-radius:5px;background:rgba(255,255,255,.07);overflow:hidden}
.dp-fill{display:block;height:100%;border-radius:5px;transform-origin:0 50%;animation:dp-grow .5s cubic-bezier(.2,.7,.2,1) both}
@keyframes dp-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.dp-val{min-width:76px;text-align:right;font:700 11px/1 'Orbitron',sans-serif;white-space:nowrap}
.dp-item{display:flex;gap:10px;padding:11px 0;border-top:1px solid rgba(0,200,232,.14);font-size:13px;line-height:1.55}
.dp-tag{flex:none;align-self:flex-start;min-width:46px;text-align:center;font:700 9px/1 'Orbitron',sans-serif;letter-spacing:1px;text-transform:uppercase;padding:5px 6px;border-radius:6px;border:1px solid rgba(0,200,232,.45);color:#7fe8f8}
.dp-tag.steal{border-color:rgba(255,107,53,.55);color:#ffb38f}
.dp-src{margin:14px 0 0;font-size:11px;line-height:1.5;color:rgba(232,248,255,.52)}
@media (max-width:700px){.dp-box{padding:18px}.dp-big{font-size:30px}}
`;
  D.head.appendChild(css);

  const back = D.createElement('div');
  back.className = 'dp-back'; back.hidden = true;
  back.innerHTML = '<div class="dp-box" role="dialog" aria-modal="true" aria-labelledby="dpTitle"><button type="button" class="dp-x" aria-label="Close">×</button><h3 class="dp-h" id="dpTitle"></h3><div class="dp-body"></div></div>';
  D.body.appendChild(back);
  const box = $('.dp-box', back), body = $('.dp-body', back), title = $('.dp-h', back), shut = $('.dp-x', back);

  // rows of bars: every bar is drawn to the same scale and carries its own number
  const bars = (labels, series, max, unit) => labels.map((lab, i) => '<div class="dp-row"><div class="dp-lab">' + esc(lab) + '</div>' +
    series.map((s) => '<div class="dp-line"><span class="dp-track"><span class="dp-fill" style="width:' + (100 * s.data[i] / max).toFixed(2) + '%;background:' + (s.colors ? s.colors[i] : s.color) + '"></span></span><span class="dp-val">' + esc(s.fmt ? s.fmt(s.data[i]) : s.data[i] + (s.data[i] === 1 ? unit.replace(/s$/, '') : unit)) + '</span></div>').join('') + '</div>').join('');
  const key = (series) => '<div class="dp-key">' + series.map((s) => '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>').join('') + '</div>';
  const say = (t) => '<p class="dp-say">' + esc(t) + '</p>';
  const src = (t) => '<p class="dp-src">' + esc(t) + '</p>';

  /* ── the four charts ── */
  const MODEL = 'Illustrative model, not measured data.';
  function chart(card) {
    const cv = $('canvas', card), ch = cv && window.Chart && window.Chart.getChart(cv);
    if (!ch) return say('The chart is still loading. Close this and tap it again.');
    const labels = ch.data.labels, d = ch.data.datasets, id = cv.id;
    if (id === 'chart-donut') {
      const data = d[0].data, top = data.indexOf(Math.max(...data));
      return say(labels[top] + ' is the biggest single place a TI schedule slips: ' + data[top] + '%.') +
        bars(labels, [{ data, colors: [TONE.c, TONE.o, TONE.b, TONE.p] }], 100, '%') + src(MODEL);
    }
    const series = d.map((s, i) => ({ data: s.data, color: i ? TONE.c : TONE.o, name: $$('.chart-legend-item', card)[i] ? text($$('.chart-legend-item', card)[i]) : s.label }));
    const max = Math.max(...series.flatMap((s) => s.data));
    if (id === 'chart-line') {
      const last = labels.length - 1, wk = String(labels[last]).replace('Wk', 'week');
      return say('By ' + wk + ', untracked held days add up to ' + series[0].data[last] + '. With Court Vision, ' + series[1].data[last] + '.') +
        key(series) + bars(labels.map((l) => String(l).replace('Wk', 'Week')), series, max, ' days') + src(MODEL);
    }
    let line;
    if (id === 'chart-leads') {
      const top = series[0].data.indexOf(Math.max(...series[0].data));
      line = 'The heaviest phase by hand is ' + labels[top] + ': ' + series[0].data[top] + ' hours a week, against ' + series[1].data[top] + ' with Court Vision.';
    } else {
      const sum = (a) => Math.round(a.reduce((x, y) => x + y, 0) * 10) / 10;
      line = 'By hand, your team spends ' + sum(series[0].data) + ' hours a week chasing. Sky takes over ' + sum(series[1].data) + ' of them.';
    }
    return say(line) + key(series) + bars(labels, series, max, ' hrs') + src(MODEL);
  }

  /* ── the four stats ── */
  let record = null;
  const getRecord = () => record || (record = fetch('/.netlify/functions/live-project', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const LIVE = 'From the live Court Vision build at the top of this page.';
  function stat(i, card) {
    const big = '<div class="dp-big">' + esc($('.kpi-num', card).dataset.final || text($('.kpi-num', card))) + '</div>';
    if (i === 0) {
      const items = $$('.lb-item').map((it) => {
        const badge = text($('.lb-badge', it));
        return '<div class="dp-item"><span class="dp-tag' + (/steal/i.test(badge) ? ' steal' : '') + '">' + esc(badge) + '</span><span>' + esc(text($('.lb-txt', it))) + '</span></div>';
      }).join('');
      return big + say('Caught before they hit the schedule.') + items + src(LIVE);
    }
    if (i === 1) {
      const parts = [...text($('.kpi-compare', card)).matchAll(/([a-z]+)\s+(\d+)/gi)].map((m) => [m[1][0].toUpperCase() + m[1].slice(1), +m[2]]);
      const max = Math.max(1, ...parts.map((p) => p[1]));
      return big + say(text($('.clk-side.bad p'))) + bars(parts.map((p) => p[0]), [{ data: parts.map((p) => p[1]), color: TONE.o }], max, ' days') + say(text($('.clk-side.good p'))) + src(LIVE);
    }
    if (i === 2) {
      getRecord().then((r) => {
        const s = r && r.submittals, slot = $('.dp-slot', body);
        if (!slot || !s || !s.total) return;
        slot.innerHTML = say(s.cleared + ' of ' + s.total + ' submittals are cleared.') + bars(['Cleared'], [{ data: [s.cleared], color: TONE.c, fmt: (v) => v + ' of ' + s.total }], s.total, '');
      });
      return big + '<div class="dp-slot">' + say('Submittals cleared, from the project record.') + '</div>' + src(LIVE);
    }
    const steps = $$('.clk-step').map((s) => [text($('.clk-d', s)), text($('.clk-a', s))]);
    const amounts = steps.map((s) => +s[1].replace(/[^0-9.]/g, ''));
    return big + say(text($('.lb-pen-b'))) +
      bars(steps.map((s) => s[0]), [{ data: amounts, color: TONE.o, fmt: (v) => steps[amounts.indexOf(v)][1] }], Math.max(...amounts), '') + src(LIVE);
  }

  /* ── open, close, keyboard ── */
  let opener = null;
  function open(card, name, html) {
    opener = card; title.textContent = name; body.innerHTML = html;
    back.hidden = false; box.scrollTop = 0; D.documentElement.style.overflow = 'hidden'; shut.focus();
  }
  function close() {
    if (back.hidden) return;
    back.hidden = true; D.documentElement.style.overflow = '';
    if (opener) opener.focus({ preventScroll: true });
  }
  shut.addEventListener('click', close);
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  D.addEventListener('keydown', (e) => {
    if (back.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { e.preventDefault(); shut.focus(); }
  });
  function wire(card, name, html) {
    card.tabIndex = 0; card.setAttribute('role', 'button'); card.setAttribute('aria-haspopup', 'dialog');
    const more = D.createElement('span'); more.className = 'dp-more'; more.textContent = '↗'; more.setAttribute('aria-hidden', 'true'); card.appendChild(more);
    const go = () => open(card, name(), html());
    card.addEventListener('click', go);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }
  $$('.kpi-card', sec).forEach((c, i) => wire(c, () => text($('.kpi-label', c)), () => stat(i, c)));
  $$('.chart-card', sec).forEach((c) => wire(c, () => text($('.chart-title-txt', c)), () => chart(c)));
})();
