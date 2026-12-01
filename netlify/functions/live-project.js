/**
 * Skyrise Pro website — live-project figures, from the Court Vision record.
 * Route: /.netlify/functions/live-project  (GET, public)
 *
 * HARD RULE (Victor, 2026-11-24): "why does the skyrisepro website still say
 * 62 days left .... Hard rule, this should never happen again." No date, count
 * or status in the homepage live-project panel is typed into the page. This
 * proxies the app's names-free feed (cv-showcase), so the page and the 7:30
 * scan read the same thing. If the record can't be read, the page shows
 * dashes rather than an old number.
 */
'use strict';

const SOURCE = 'https://app.skyrisepro.ai/.netlify/functions/cv-showcase';
const KEEP = ['as_of', 'deadline', 'tco', 'label', 'days_to_tco', 'days_ahead', 'contract_value', 'sqft', 'per_sqft',
  'permit', 'submittals', 'inspections', 'updates'];

exports.handler = async () => {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  try {
    const res = await fetch(SOURCE, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const out = {};
    for (const k of KEEP) if (d[k] !== undefined) out[k] = d[k];
    return { statusCode: 200, headers: { ...headers, 'Cache-Control': 'public, max-age=300' }, body: JSON.stringify(out) };
  } catch (e) {
    console.error('[live-project]', e.message);
    return { statusCode: 503, headers: { ...headers, 'Cache-Control': 'no-store' }, body: JSON.stringify({ error: 'Record unavailable' }) };
  }
};
