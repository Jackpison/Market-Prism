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

/** Regime history from the daily file: runs of consecutive weekdays in one regime. Runs shorter than `minDays` are folded into the surrounding regime,
 *  so a score hovering on a boundary does not show up as dozens of tiny spells. Returns newest first: [{ regime, from, to, days, peak, ongoing }]. */
export function spells(rows, regimes, minDays = 10) {
  if (!rows || rows.length < 2) return [];
  const runs = []; for (const r of rows) { const g = regimeOf(regimes, r.c), l = runs[runs.length - 1]; if (l && l.regime === g) { l.to = r.d; l.n++; l.peak = Math.max(l.peak, r.c); } else runs.push({ regime: g, from: r.d, to: r.d, n: 1, peak: r.c }); }
  const out = [];
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i], last = i === runs.length - 1;
    if (r.n < minDays && !last && out.length) { const p = out[out.length - 1]; p.to = r.to; p.n += r.n; p.peak = Math.max(p.peak, r.peak); continue; }
    const p = out[out.length - 1];
    if (p && p.regime === r.regime) { p.to = r.to; p.n += r.n; p.peak = Math.max(p.peak, r.peak); } else out.push({ ...r });
  }
  return out.map((s, i, a) => ({ regime: s.regime, from: s.from, to: s.to, days: Math.round((day(s.to) - day(s.from)) / DAYMS) + 1, peak: s.peak, ongoing: i === a.length - 1 })).reverse();
}
const DAYMS = 864e5;

/** One honest sentence about how an indicator behaved before past rises to Elevated (data/history/lead_times.json), or null with too few episodes covered. */
export function leadLine(st, windowDays = 180, minCovered = 5) {
  if (!st || !(st.covered >= minCovered)) return null;
  const lead = st.median_lead != null && st.median_lead < windowDays - 5 ? `, typically about ${st.median_lead} days before` : '';
  const first = st.hit === 0 ? `It was not in warning beforehand in any of the ${st.covered} past rises to Elevated it covers.`
    : `It was already in warning in the ${Math.round(windowDays / 30)} months before ${st.hit} of the ${st.covered} past rises to Elevated it covers${lead}.`;
  const prec = st.precision != null && st.warn_days > 0 ? ` On days it warned, a rise followed within ${Math.round(windowDays / 30)} months ${Math.round(st.precision * 100)}% of the time.` : '';
  return first + prec;
}

/** Breadth (data/history/breadth_daily.csv: date,warn,red,n): how many scored indicators are in warning today, and how unusual that is. Share, not count, because the number of indicators with data grows over the years. */
export function breadthStats(csv) {
  const rows = String(csv || '').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(c => c.length >= 4 && /^\d{4}-\d{2}-\d{2}$/.test(c[0]) && +c[3] >= 8)
    .map(c => ({ d: c[0], warn: +c[1], red: +c[2], n: +c[3], f: +c[1] / +c[3] }));
  if (rows.length < 250) return null;
  const t = rows[rows.length - 1], below = rows.filter(r => r.f < t.f).length, peak = rows.reduce((m, r) => r.f > m.f ? r : m, rows[0]);
  return { today: t, pctBelow: Math.round(below / rows.length * 100), peak, days: rows.length, first: rows[0].d };
}

/** "As first published vs revised" (data/history/composite_asof.csv: date,asof,revised,n_vint). Only months that rest on at least one true vintage count.
 *  -> { n, first, last, meanAbs, max: {d, asof, revised}, regimeDiff, worst: [{d, asof, revised, from, to}] } or null with too little data. */
export function asofStats(csv, regimes) {
  const label = c => (regimes.find(r => c < r.max) || regimes[regimes.length - 1]).label;
  const rows = String(csv || '').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(c => c.length >= 4 && /^\d{4}-\d{2}-\d{2}$/.test(c[0]) && c[1] !== '' && c[2] !== '' && +c[3] > 0)
    .map(c => ({ d: c[0], asof: +c[1], revised: +c[2] })).filter(r => isFinite(r.asof) && isFinite(r.revised));
  if (rows.length < 12) return null;
  const diff = r => Math.abs(r.asof - r.revised), sorted = [...rows].sort((a, b) => diff(b) - diff(a));
  return {
    n: rows.length, first: rows[0].d, last: rows[rows.length - 1].d, meanAbs: rows.reduce((s, r) => s + diff(r), 0) / rows.length,
    max: sorted[0], regimeDiff: rows.filter(r => label(r.asof) !== label(r.revised)).length,
    worst: sorted.slice(0, 5).map(r => ({ ...r, from: label(r.asof), to: label(r.revised) })),
  };
}
