// Views derived only from data/history/composite_daily.csv: past periods that looked like today, what regimes tended to follow, and what moved the composite.
// Pure functions (no DOM) so node can test them. Every number is computed from the file; samples are small and overlapping, so the UI states n and caveats.
const day = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const regimeOf = (regimes, c) => (regimes.find(r => c < r.max) || regimes[regimes.length - 1]).label;

/** Months from the history that looked most like the latest day, judged on the category scores both days have (at least 4).
 *  rows: parseHistory().rows. Returns [{ d, dist, c, shared, after: {m3,m6,m12,peak12} }] closest first, at least `gapDays` apart and with 12 months of follow-up. */
export function analogues(rows, { k = 5, gapDays = 270, minShared = 4 } = {}) {
  if (!rows || rows.length < 400) return [];
  const now = rows[rows.length - 1], keys = Object.keys(now.cats).filter(c => now.cats[c] != null);
  if (keys.length < minShared) return [];
  const byEnd = []; for (const r of rows) { if (byEnd.length && byEnd[byEnd.length - 1].d.slice(0, 7) === r.d.slice(0, 7)) byEnd[byEnd.length - 1] = r; else byEnd.push(r); }
  const cutoff = day(now.d) - 365 * 864e5, idx = new Map(rows.map((r, i) => [r.d, i]));
  const cand = [];
  for (const r of byEnd) {
    if (day(r.d) > cutoff) continue;
    const sh = keys.filter(c => r.cats[c] != null); if (sh.length < minShared) continue;
    const dist = Math.sqrt(sh.reduce((a, c) => a + (r.cats[c] - now.cats[c]) ** 2, 0) / sh.length);
    cand.push({ r, dist, shared: sh.length });
  }
  cand.sort((a, b) => a.dist - b.dist);
  const at = (i, n) => rows[Math.min(rows.length - 1, i + n)], picked = [];
  for (const x of cand) {
    if (picked.length >= k) break;
    if (picked.some(p => Math.abs(day(p.d) - day(x.r.d)) < gapDays * 864e5)) continue;
    const i = idx.get(x.r.d), win = rows.slice(i, i + 253);
    picked.push({ d: x.r.d, dist: x.dist, c: x.r.c, shared: x.shared, after: { m3: at(i, 63).c, m6: at(i, 126).c, m12: at(i, 252).c, peak12: Math.max(...win.map(w => w.c)) } });
  }
  return picked;
}

/** Where the regime stood h weekdays after every earlier day that was in today's regime. Returns { regime, n, h, share: [{label,pct}] } or null when there are fewer than `min` samples. */
export function transitions(rows, regimes, h, min = 60) {
  if (!rows || !regimes || rows.length < h + min) return null;
  const cur = regimeOf(regimes, rows[rows.length - 1].c), counts = Object.fromEntries(regimes.map(r => [r.label, 0]));
  let n = 0;
  for (let i = 0; i + h < rows.length; i++) if (regimeOf(regimes, rows[i].c) === cur) { counts[regimeOf(regimes, rows[i + h].c)]++; n++; }
  return n < min ? null : { regime: cur, n, h, share: regimes.map(r => ({ label: r.label, pct: counts[r.label] / n * 100 })) };
}

/** What moved the composite over the last `back` weekdays: change in each category's score and its weighted share of the composite change.
 *  cats: [{id, name, weight}]. Weights are renormalised to the categories that have data on each day, as the composite does. */
export function contributions(rows, cats, back = 63) {
  if (!rows || rows.length <= back) return null;
  const a = rows[rows.length - 1 - back], b = rows[rows.length - 1];
  const pts = r => { const w = cats.filter(c => r.cats[c.id] != null), tot = w.reduce((s, c) => s + c.weight, 0) || 1; return Object.fromEntries(w.map(c => [c.id, r.cats[c.id] * c.weight / tot])); };
  const pa = pts(a), pb = pts(b);
  const list = cats.map(c => ({ id: c.id, name: c.name, from: a.cats[c.id], to: b.cats[c.id], points: (pb[c.id] || 0) - (pa[c.id] || 0) }));
  return { from: a.d, to: b.d, composite: { from: a.c, to: b.c }, list: list.sort((x, y) => Math.abs(y.points) - Math.abs(x.points)) };
}
