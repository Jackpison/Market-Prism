// Pure helpers for the on-site alerts card (no DOM): read events from data/alerts.json, group them, and count how often a trend changed quadrant.
const DAY = 864e5, t = ts => Date.parse(String(ts).length <= 16 ? ts + ':00Z' : ts);

/** Events from the last `days` days up to `now` (ms), newest first. */
export function recent(events, now, days) {
  return (events || []).filter(e => { const x = t(e.ts); return x <= now && now - x <= days * DAY; }).sort((a, b) => t(b.ts) - t(a.ts));
}

/** Trend id, from and to for a quadrant event. Older events carry only a title "Name: A -> B", so fall back to matching Name against `trends` [{id,name}]. */
export function trendOf(e, trends) {
  if (e.kind !== 'quadrant') return null;
  if (e.trend) return { id: e.trend, from: e.from ?? null, to: e.to ?? null };
  const m = /^(.*): (.*) -> (.*)$/.exec(e.title || ''); if (!m) return null;
  const tr = (trends || []).find(x => x.name === m[1]);
  return tr ? { id: tr.id, from: m[2], to: m[3] } : null;
}

/** How many times each trend changed quadrant in the last `days` days: { trendId: n }. */
export function flips(events, now, days, trends) {
  const out = {};
  for (const e of recent(events, now, days)) { const k = trendOf(e, trends); if (k) out[k.id] = (out[k.id] || 0) + 1; }
  return out;
}

/** Keep every non-trend event; keep trend events only for watched trends when `onlyWatched` is set. */
export function filterWatched(events, watched, trends, onlyWatched) {
  if (!onlyWatched) return events;
  return events.filter(e => { const k = trendOf(e, trends); return !k || watched.includes(k.id); });
}

/** Group newest-first events by UTC date: [[date, [events]]]. */
export function byDay(events) {
  const g = new Map(); for (const e of events) { const d = String(e.ts).slice(0, 10); if (!g.has(d)) g.set(d, []); g.get(d).push(e); }
  return [...g.entries()];
}
