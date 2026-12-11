// Data loader for /dashboard-3d.
//
// The page only ever talks to loadProjects(). Today it reads the SAMPLE file
// (data/projects.json). To show real projects later, point `source` at an API
// that returns the same shape (or add an adapter below) — the scene and the
// panels do not change.
//
// Shape returned:
// { asOf, currency, trades: [..], projects: [{ id, name, use, sqft, status,
//   percentComplete, schedule: { unit, planned: [%], actual: [%] },
//   daysToRentStart, daysLate, lateDayCost, openIssues: { trade: count } }] }

export const STATUSES = ['on_track', 'at_risk', 'late', 'done'];

export const DEFAULT_SOURCE = '/data/projects.json';

export async function loadProjects({ source = DEFAULT_SOURCE, adapter = null } = {}) {
  const res = await fetch(source, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load projects (${res.status})`);
  const raw = await res.json();
  return normalize(adapter ? adapter(raw) : raw);
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function pct(v) {
  return Math.max(0, Math.min(100, Math.round(num(v))));
}

export function normalize(raw) {
  const list = Array.isArray(raw?.projects) ? raw.projects : [];
  const trades = Array.isArray(raw?.trades) && raw.trades.length
    ? raw.trades.slice()
    : [...new Set(list.flatMap(p => Object.keys(p.openIssues || {})))];

  const projects = list.map((p, i) => {
    const planned = (p.schedule?.planned || []).map(pct);
    const actual = (p.schedule?.actual || []).map(pct);
    const status = STATUSES.includes(p.status) ? p.status : 'on_track';
    const percentComplete = pct(p.percentComplete ?? actual[actual.length - 1] ?? 0);
    const openIssues = {};
    trades.forEach(t => { openIssues[t] = Math.max(0, Math.round(num(p.openIssues?.[t]))); });
    return {
      id: String(p.id ?? `project-${i + 1}`),
      name: String(p.name ?? `Project ${i + 1}`),
      use: String(p.use ?? ''),
      sqft: Math.max(0, Math.round(num(p.sqft))),
      status,
      percentComplete,
      schedule: { unit: p.schedule?.unit || 'week', planned, actual },
      daysToRentStart: Math.max(0, Math.round(num(p.daysToRentStart))),
      daysLate: Math.max(0, Math.round(num(p.daysLate))),
      lateDayCost: Math.max(0, Math.round(num(p.lateDayCost))),
      openIssues,
    };
  });

  return { asOf: raw?.asOf || null, currency: raw?.currency || 'USD', trades, projects };
}
