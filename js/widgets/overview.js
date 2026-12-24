import { PLAIN, warnLine, plainEvent } from '../plain.js';
import { $, $$, esc, getJSON, num, signed, unitFmt, STATUS, scoreColor, cssVar, loadScript, onTab } from '../util.js';
import { explain } from '../regimeExplain.js';
import { glossify } from '../glossary.js';
import { loadHistory, resample, lastYears, autoRes, outlook, loadBreadth, loadAsof } from '../history.js';
import { analogues, transitions, contributions, spells, weekSummary, breadthStats, asofStats } from '../insights.js';
import { recent, trendOf, flips, filterWatched, byDay } from '../alertsView.js';
import { icon } from '../icons.js';
import { loadTrends, QUAD_CLASS } from '../trendsData.js';
import { spark } from '../charts/spark.js';
import { gauge, gaugeLegend, SEG, REGIME_TEXT, regimeVar } from '../charts/gauge.js';
import { getWatch, toggleWatch, getTrendWatch, toggleTrendWatch } from '../watch.js';
import { toast } from '../fx.js';
import { tickNumbers } from '../ui2.js';

// Overview: the home page. Everything here is derived from files the pipeline already writes; each block degrades to nothing when its data is missing.
let loaded = false, D = null, charts = [], range = 60;   // months shown in the hero chart (0 = everything)
let res = null;                                           // chart resolution 'D' | 'W' | 'M'; null = automatic from the range
const effRes = () => res || autoRes(range / 12);
const KPI_IDS = ['t10y2y', 'vix', 'hyoas', 'netliq', 'usd', 'oil'];
const rel = iso => { const t = Date.parse(iso || ''); if (isNaN(t)) return ''; const h = (Date.now() - t) / 3600e3; return h < 1 ? 'just now' : h < 24 ? Math.round(h) + 'h ago' : Math.round(h / 24) + 'd ago'; };

/* ---------------- helpers ---------------- */
function fillNulls(row) {
  const ok = row.map((v, i) => (v == null ? -1 : i)).filter(i => i >= 0); if (!ok.length) return null;
  return row.map((v, i) => { if (v != null) return v; const lo = [...ok].reverse().find(k => k < i), hi = ok.find(k => k > i); return lo == null ? row[hi] : hi == null ? row[lo] : row[lo] + (row[hi] - row[lo]) * (i - lo) / (hi - lo); });
}
const chartBase = () => ({ responsive: true, maintainAspectRatio: false, animation: { duration: 700 }, interaction: { mode: 'index', intersect: false },
  plugins: { legend: { display: false }, tooltip: { backgroundColor: cssVar('--ink'), titleColor: cssVar('--bg'), bodyColor: cssVar('--bg'), padding: 10, cornerRadius: 8, displayColors: false, titleFont: { family: cssVar('--sans'), weight: '600' }, bodyFont: { family: cssVar('--mono') } } } });
const axis = (extra = {}) => Object.assign({ grid: { color: cssVar('--line'), drawTicks: false }, border: { display: false }, ticks: { color: cssVar('--muted'), font: { family: cssVar('--mono'), size: 11 }, padding: 8 } }, extra);
function fade(ctx, color) { const g = ctx.createLinearGradient(0, 0, 0, ctx.canvas.clientHeight || 200); g.addColorStop(0, color + '44'); g.addColorStop(1, color + '00'); return g; }

/* ---------------- sections ---------------- */
function hero(L, BT, H) {
  const score = L.composite, r = L.regime, rv = regimeVar(r);
  const inds = L.indicators.filter(i => i.status !== 'nodata'), red = inds.filter(i => i.status === 'red').length, yel = inds.filter(i => i.status === 'yellow').length, ok = inds.length - red - yel;
  const top = [...inds].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).filter(i => (i.score ?? 0) >= 50 && (i.weight ?? 1) > 0).slice(0, 2).map(i => i.name);
  const series = BT ? BT.composite_series : H ? H.months.map((m, k) => [m, H.composite[k]]).filter(p => p[1] != null) : [];
  let delta = '';
  if (series.length > 1) { const d = score - series[series.length - 2][1], prev = series[series.length - 2][0]; delta = `<span class="delta ${d > 0.4 ? 'up' : d < -0.4 ? 'dn' : ''}">${icon(d > 0.4 ? 'arrow-up-right' : d < -0.4 ? 'arrow-down-right' : 'arrow-right', 14)}${signed(d, 1)} since ${esc(prev)}</span>`; }
  const ct = BT && BT.composite && BT.composite.recession && BT.composite.recession.t45;
  const cred = ct && ct.hit_rate != null ? `Since 1990, a composite reading of 45 or more preceded ${ct.hits} of ${ct.events_covered} recessions${ct.median_lead_months != null ? ` by a median of ${ct.median_lead_months} months` : ''}, but ${Math.round((ct.false_alarm_share ?? 0) * 100)}% of such episodes were false alarms. <a href="#radar">See the track record</a>.` : '';
  return `<section class="card ov-hero c12" style="--rc:var(${rv})">
    <div class="oh-gauge">${gauge(score, rv)}${gaugeLegend(r)}</div>
    <div class="oh-text"><div class="eyebrow">Market regime ${delta}</div><div class="oh-regime">${esc(r)}</div>
      <p class="oh-lead">${esc(REGIME_TEXT[r] || '')}${top.length ? ` Pressure is coming mainly from <b>${top.map(esc).join('</b> and <b>')}</b>.` : ''}</p>
      <div class="oh-counts"><span><b>${red}</b> alert</span><span><b>${yel}</b> warning</span><span><b>${ok}</b> normal</span></div>
      ${cred ? `<p class="oh-cred">${cred}</p>` : ''}</div>
    <div class="oh-chart"><div class="oh-chart-h"><span>Composite risk</span><div class="seg" role="group" aria-label="Chart range">${[[12, '1Y'], [60, '5Y'], [120, '10Y'], [0, 'Max']].map(([m, l]) => `<button type="button" data-range="${m}" aria-pressed="${m === range}" class="${m === range ? 'on' : ''}">${l}</button>`).join('')}</div></div><div class="oh-res" id="resRow" hidden><div class="seg" id="resSeg" role="group" aria-label="Chart resolution">${[['D', 'Day'], ['W', 'Week'], ['M', 'Month']].map(([k, l]) => `<button type="button" data-res="${k}" aria-pressed="false">${l}</button>`).join('')}</div><span class="muted small" id="ovCount"></span></div><div class="chartbox"><canvas id="ovComposite" role="img" aria-label="Composite risk score history"></canvas></div><p class="oh-note" id="ovNote" hidden></p></div>
  </section>`;
}
/** "What would move the regime": sensitivity of the composite to each indicator, from the published weights (see regimeExplain.js). */
function regimeCard(L) {
  const E = explain(L); if (!E) return '';
  const pts = v => num(v, 1), li = (r, verb, d, sign) => `<li><a href="#radar" data-focus="${esc(r.id)}"><b>${esc(r.name)}</b></a> <span class="muted">score ${Math.round(r.score)}</span><br>${verb} <b>${sign}${pts(d)}</b> points &rarr; ${pts(r.to)}${r.regime !== E.regime ? ` (<b>${esc(r.regime)}</b>)` : ''}</li>`;
  return `<section class="card c12 rx"><div class="card-h"><h2>What would move the regime</h2><span class="muted small">A sensitivity, not a forecast</span></div>
   <p>The composite is <b>${pts(E.composite)}</b> (${esc(E.regime)}).${E.toNext ? ` It becomes <b>${esc(E.toNext.label)}</b> at ${E.toNext.at}, which is <b>${pts(E.toNext.points)}</b> points higher.` : ' This is the highest regime.'}${E.toPrev ? ` It would drop back to <b>${esc(E.toPrev.label)}</b> if it fell by <b>${pts(E.toPrev.points)}</b> points.` : ''}</p>
   <div class="rx-cols"><div><h3>What could push it up</h3><ul>${E.lift.map(r => li(r, 'Alone at its critical level the composite would rise by', r.up, '+')).join('') || '<li class="muted">Every weighted indicator is already at its extreme.</li>'}</ul></div>
   <div><h3>What is holding it up now</h3><ul>${E.hold.map(r => li(r, 'If it were fully calm the composite would fall by', r.down, '&minus;')).join('') || '<li class="muted">Nothing: every weighted indicator is already calm.</li>'}</ul></div></div>
   <p class="muted small">Each indicator is moved alone to its extreme with all others unchanged, using the published weights (experimental indicators carry none). Real moves are rarely this clean, and the thresholds are heuristics: see <a href="#learn/methodology">Methodology and limits</a>.</p></section>`;
}
function tiles(L) {
  const by = Object.fromEntries(L.indicators.map(i => [i.id, i]));
  const picks = KPI_IDS.map(id => by[id]).filter(i => i && i.status !== 'nodata');
  return `<section class="tiles c12 kpi-tiles">${picks.map(i => {
    const lab = { green: 'Normal', yellow: 'Warning', red: 'Alert', stale: 'Stale' }[i.status] || '';
    return `<a class="tile" href="#radar" data-focus="${esc(i.id)}"><div class="t-top"><span class="t-name">${esc(i.name)}</span><span class="t-st" style="color:${STATUS[i.status]}"><i style="background:${STATUS[i.status]}"></i>${lab}</span></div>
      <div class="t-val">${unitFmt(i.value, i.unit)}</div><p class="t-plain">${esc(PLAIN[i.id] || '')}</p><div class="t-foot"><span class="t-d">${signed(i.chg_1m, 2)} <small>in 1 month</small></span>${spark((i.hist || []).slice(-36), STATUS[i.status], 110, 30)}</div><div class="t-line">${esc(warnLine(i, unitFmt))}</div></a>`;
  }).join('')}</section>`;
}
function watchCard(L) {
  const ids = getWatch(), by = Object.fromEntries(L.indicators.map(i => [i.id, i])), picks = ids.map(id => by[id]).filter(Boolean);
  if (!picks.length) return `<div class="wl-empty">${icon('star', 18)}<span><b>Your watchlist is empty.</b> Open any indicator on the <a href="#radar">radar</a> and press <b>Watch</b> to pin it here. Pins stay in this browser only.</span></div>`;
  return `<div class="card-h" style="margin-bottom:10px"><h2>Your watchlist</h2><span class="muted small">${picks.length} pinned</span></div><div class="tiles wl">${picks.map(i => {
    const lab = { green: 'Normal', yellow: 'Warning', red: 'Alert', stale: 'Stale', nodata: 'No data' }[i.status] || '';
    return `<div class="tile"><button type="button" class="icon-btn wl-x" data-unwatch="${esc(i.id)}" aria-label="Remove ${esc(i.name)} from watchlist" title="Remove">${icon('x', 14)}</button><a class="wl-a" href="#radar" data-focus="${esc(i.id)}"><div class="t-top"><span class="t-name">${esc(i.name)}</span><span class="t-st" style="color:${STATUS[i.status]}"><i style="background:${STATUS[i.status]}"></i>${lab}</span></div>
      <div class="t-val">${i.status === 'nodata' ? '–' : unitFmt(i.value, i.unit)}</div><div class="t-foot"><span class="t-d">${signed(i.chg_1m, 2)} <small>in 1 month</small></span>${spark((i.hist || []).slice(-36), STATUS[i.status], 110, 30)}</div></a></div>`;
  }).join('')}</div>`;
}
/* ---------------- alerts, on the site itself ---------------- */
let onlyWatched = false; try { onlyWatched = localStorage.getItem('mt-alerts-watched') === '1'; } catch (e) { /* storage blocked */ }
const KIND_ICON = { regime: 'gauge', indicator: 'triangle-alert', quadrant: 'trending-up' };
function alertsCard(A, M) {
  if (!A) return '';
  const trends = (M && M.trends) || [], now = Math.max(Date.parse(A.generated || '') || 0, Date.parse(D.L.generated || '') || 0) || Date.now(), watched = getTrendWatch();
  const all = recent(A.events, now, 14), moves = flips(A.events, now, 30, trends), names = Object.fromEntries(trends.map(t => [t.id, t.name]));
  const system = all.filter(e => !trendOf(e, trends));
  // one row per trend: its latest state, when it last moved, how often it moved
  const by = new Map();
  for (const e of all) { const k = trendOf(e, trends); if (!k) continue; if (!by.has(k.id)) by.set(k.id, { id: k.id, to: k.to, last: e.ts, n: 0 }); by.get(k.id).n++; }
  let rows = [...by.values()]; if (onlyWatched) rows = rows.filter(r => watched.includes(r.id));
  const shown = rows.slice(0, 4), more = rows.slice(4);
  const sys = e => `<li class="al-row ${esc(e.severity)}"><span class="f-ic ${esc(e.severity)}">${icon(KIND_ICON[e.kind] || 'bell', 15)}</span><span class="al-b"><b>${esc(e.title)}</b><small>${esc(String(e.ts).slice(0, 10))} · ${esc(e.detail)}</small></span></li>`;
  const tr = r => {
    const w = watched.includes(r.id), m = moves[r.id] || r.n, noisy = m >= 3;
    return `<li class="al-row"><span class="f-ic">${icon('trending-up', 15)}</span><span class="al-b"><b><a href="#narratives/${esc(encodeURIComponent(r.id))}">${esc(names[r.id] || r.id)}</a></b>
      <small>Now ${esc(r.to || 'unknown')} · last moved ${esc(String(r.last).slice(0, 10))} · ${m} move${m === 1 ? '' : 's'} in 30 days${noisy ? ' <span class="al-flip">(sits near a quadrant boundary)</span>' : ''}</small></span>
      <button type="button" class="star-btn al-w" data-twatch="${esc(r.id)}" aria-pressed="${w}" title="${w ? 'Stop following' : 'Follow'} ${esc(names[r.id] || r.id)}">${icon('star', 14)}<span>${w ? 'Following' : 'Follow'}</span></button></li>`;
  };
  const sysHtml = system.length ? `<h3 class="al-day">Regime and indicator alerts</h3><ul class="al-list">${system.slice(0, 3).map(sys).join('')}</ul>${system.length > 3 ? `<details class="al-more"><summary>Show ${Math.min(system.length, 12) - 3} earlier</summary><ul class="al-list">${system.slice(3, 12).map(sys).join('')}</ul></details>` : ''}` : '';
  const trHtml = rows.length ? `<h3 class="al-day">Trend moves, ${rows.length} trend${rows.length === 1 ? '' : 's'}</h3><ul class="al-list">${shown.map(tr).join('')}</ul>${more.length ? `<details class="al-more"><summary>Show ${more.length} more</summary><ul class="al-list">${more.map(tr).join('')}</ul></details>` : ''}`
    : `<p class="muted small">${onlyWatched ? 'No moves for the trends you follow in the last 14 days. Follow trends from the list under "All".' : ''}</p>`;
  const empty = !system.length && !rows.length && !onlyWatched ? '<p class="muted small">No alerts in the last 14 days.</p>' : '';
  return `<section class="card al"><div class="card-h"><h2>Alerts, last 14 days</h2><div class="seg" id="alWatchSeg" role="group" aria-label="Which alerts to show">
      <button type="button" data-aw="0" aria-pressed="${!onlyWatched}" class="${onlyWatched ? '' : 'on'}">All</button><button type="button" data-aw="1" aria-pressed="${onlyWatched}" class="${onlyWatched ? 'on' : ''}">My trends</button></div></div>
    ${sysHtml}${trHtml}${empty}
    <p class="oh-note">Regime changes and scored-indicator breaches also open a GitHub issue. Trend moves stay here and in the <a href="data/feed.xml">feed</a>. Follow a trend to filter on it; that choice is stored in this browser only.</p></section>`;
}
function renderAlerts() { const el = $('#alertSlot'); if (el && D) { el.innerHTML = alertsCard(D.A, D.M); glossify(el); } }
function renderWatch() { const el = $('#watchSlot'); if (el && D) el.innerHTML = watchCard(D.L); }
function attention(L) {
  const rows = [...L.indicators].filter(i => i.status !== 'nodata' && i.score != null).sort((a, b) => b.score - a.score).slice(0, 10);
  return `<section class="card c7"><div class="card-h"><h2>Needs attention</h2><a href="#radar" class="more">All indicators ${icon('arrow-right', 14)}</a></div>
    <div class="att">${rows.map(i => `<a class="att-row" href="#radar" data-focus="${esc(i.id)}"><span class="a-dot" style="background:${STATUS[i.status]}"></span><span class="a-name">${esc(i.name)}<small>${esc(PLAIN[i.id] || '')}</small></span><span class="a-val">${unitFmt(i.value, i.unit)}</span>
      <span class="a-bar"><i style="width:${Math.min(100, i.score)}%;background:${STATUS[i.status]}"></i></span><span class="a-score">${Math.round(i.score)}</span></a>`).join('')}</div>
    <p class="muted small">A half-full bar is the warning level; a full bar is the alert level.</p></section>`;
}
function yieldCard(Y) {
  if (!Y || !Y.curves || Y.curves.length < 30) return '';
  const last = Y.curves.length - 1, row = Y.curves[last], i10 = Y.maturities.indexOf('10Y'), i2 = Y.maturities.indexOf('2Y'), i3 = Y.maturities.indexOf('3M');
  const s = (a, b) => (row[a] != null && row[b] != null) ? Math.round((row[a] - row[b]) * 100) : null, s210 = s(i10, i2), s310 = s(i10, i3);
  const chip = (n, v) => v == null ? '' : `<span class="chip-s ${v < 0 ? 'neg' : ''}">${n} <b>${v > 0 ? '+' : ''}${v}bp</b>${v < 0 ? ' · inverted' : ''}</span>`;
  return `<section class="card c5"><div class="card-h"><h2>Yield curve</h2><a href="#yield" class="more">Explore history ${icon('arrow-right', 14)}</a></div>
    <div class="chips-s">${chip('10Y–2Y', s210)}${chip('10Y–3M', s310)}</div><div class="chartbox"><canvas id="ovYield" role="img" aria-label="US Treasury yield curve now, one year ago and two years ago"></canvas></div></section>`;
}
function areasCard(L) {
  const cats = [...(L.categories || [])].filter(c => c.score != null).sort((a, b) => b.score - a.score);
  if (!cats.length) return '';
  const tot = cats.reduce((a, c) => a + c.weight * c.score, 0) || 1;
  return `<section class="card c5"><div class="card-h"><h2>Risk by area</h2><a href="#radar" class="more">Heatmap ${icon('arrow-right', 14)}</a></div>
    <div class="areas">${cats.map(c => `<div class="area"><div class="ar-top"><span class="ar-name">${esc(c.name)}</span><span class="ar-w">${Math.round(c.weight * 100)}% weight</span><b class="ar-score" data-count="${Math.round(c.score)}">${Math.round(c.score)}</b></div>
      <div class="ar-track" role="img" aria-label="${esc(c.name)} risk ${Math.round(c.score)} of 100"><i style="width:${Math.max(3, c.score)}%;background:${scoreColor(c.score)}"></i><u style="left:25%"></u><u style="left:45%"></u><u style="left:65%"></u></div>
      <small>${Math.round(c.weight * c.score / tot * 100)}% of the composite</small></div>`).join('')}</div></section>`;
}
function countUp(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('[data-count]', root).forEach(el => { const to = +el.dataset.count, t0 = performance.now(), d = 900;
    const f = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
}
function trendsCard(M) {
  if (!M || !(M.trends || []).length) return '';
  const pr = { 'Smart Money Stealth': 0, 'Mainstream Trend': 1, 'Retail Hype / Bubble': 2, 'Dormant / Seed': 3 };
  const rows = [...M.trends].filter(t => t.nvs != null && t.capital && t.capital.score != null).sort((a, b) => (pr[a.quadrant] ?? 4) - (pr[b.quadrant] ?? 4) || b.capital.score - a.capital.score).slice(0, 6);
  return `<section class="card c7"><div class="card-h"><h2>Trend radar</h2><a href="#narratives" class="more">All trends ${icon('arrow-right', 14)}</a></div>
    <div class="trs"><div class="trs-h"><span>Trend</span><span>Attention</span><span>Capital</span><span></span></div>${rows.map(t => `<a class="trs-row" href="#narratives"><span class="tr-name"><b>${esc(t.name)}</b><small>${esc(t.sector)} · ${esc(t.horizon)}</small></span>
      <span class="tr-bar"><i style="width:${t.nvs}%;background:var(--acc)"></i><em>${Math.round(t.nvs)}</em></span><span class="tr-bar"><i style="width:${t.capital.score}%;background:var(--ok)"></i><em>${Math.round(t.capital.score)}</em></span>
      <span>${t.quadrant ? `<span class="pill ${QUAD_CLASS[t.quadrant]}">${esc(t.quadrant)}</span>` : ''}</span></a>`).join('')}</div>
    <p class="muted small">Attention is how much people talk about a theme; capital is how much money seems to be moving in. "Smart Money Stealth" means money is ahead of the talk.</p></section>`;
}
/** "This week": the weekly digest, worked out in the browser for the last 7 days, so it is never older than the data. The score lines appear once the daily history has loaded. */
function weekCard({ A, M, HS, L }) {
  const now = Date.parse(L.generated || '') || Date.now(), W = HS && weekSummary(HS.rows, L.categories.map(c => ({ id: c.id, name: c.name, weight: c.weight })), L.regimes);
  const hot = L.indicators.filter(i => i.weight !== 0 && (i.status === 'yellow' || i.status === 'red')).sort((a, b) => b.score - a.score);
  const names = l => l.slice(0, 2).map(x => `<b>${esc(x.name)}</b>`).join(' and ');
  const lead = W ? `<p class="wk-lead">${W.dir === 'flat' ? `The score barely moved: it is <b>${Math.round(W.to)}</b>.` : `Stress ${W.dir === 'up' ? 'rose' : 'eased'}: the score went from <b>${W.from.toFixed(1)}</b> to <b>${W.to.toFixed(1)}</b>.`}
      ${W.regime === W.wasRegime ? `The regime is still <b>${esc(W.regime)}</b>.` : `The regime moved from ${esc(W.wasRegime)} to <b>${esc(W.regime)}</b>.`}</p>
    <dl class="wk">${W.up.length ? `<div><dt>Pushed it up</dt><dd>${names(W.up)}</dd></div>` : ''}${W.down.length ? `<div><dt>Brought it down</dt><dd>${names(W.down)}</dd></div>` : ''}
      <div><dt>In warning now</dt><dd>${hot.length ? `${hot.length} scored indicators: ${hot.map(i => `<a href="#radar" data-focus="${esc(i.id)}">${esc(i.name.split(',')[0].split('(')[0].trim())}</a>`).join(', ')}` : 'No scored indicators'}</dd></div></dl>` : '';
  const ev = recent(A && A.events, Math.max(now, Date.parse((A && A.generated) || '') || 0), 7).map(e => ({ ts: e.ts, ...plainEvent(e), sev: e.severity, ic: KIND_ICON[e.kind] || 'bell', href: e.kind === 'quadrant' ? '#narratives' : '#radar' }));
  const sg = ((M && M.signals) || []).filter(s => s.strength === 'High').slice(0, 4).map(s => ({ ts: s.ts, title: s.title, detail: s.trend_name, sev: 'signal', ic: 'fish', href: '#smart' }));
  const all = [...ev, ...sg].sort((a, b) => String(b.ts).localeCompare(String(a.ts))), top = all.slice(0, 5);
  return `<div class="card wk-card"><div class="card-h"><h2>This week</h2><a href="data/feed.xml" class="more">${icon('bell', 14)} Feed</a></div>${lead}
    <h3 class="al-day">Latest events${all.length > top.length ? `, ${top.length} of ${all.length}` : ''}</h3>${top.length ? `<div class="feed one">${top.map((e, n) => `<a class="f-row" style="--i:${n}" href="${e.href}"><span class="f-ic ${esc(e.sev)}">${icon(e.ic, 15)}</span><span class="f-body"><b>${esc(e.title)}</b><small>${esc(e.detail || '')}</small></span><time>${esc(rel(e.ts))}</time></a>`).join('')}</div>` : '<p class="muted small">Nothing was logged in the last 7 days.</p>'}</div>`;
}
function renderWeek() { const el = $('#weekSlot'); if (el && D) el.innerHTML = weekCard(D); }

/* ---------------- daily history: resolution control, outlook card ---------------- */
function syncRes(root) { const r = effRes(); $$('[data-res]', root).forEach(b => { const on = b.dataset.res === r; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
function outlookCard(O, L) {
  const yr = d => d.slice(0, 4), scored = L.indicators.filter(i => (i.weight ?? 1) > 0).length, n0 = O.coverage;
  const plural = n => `${n} day${n === 1 ? '' : 's'}`, spell = O.spell.days === 0 ? `<b>Today</b><span>is the first day in ${esc(O.regime)}.</span>`
    : `<b>${plural(O.spell.days)}</b><span>in ${esc(O.regime)} so far${O.spell.fromStart ? ', since the record begins' : `, since ${esc(O.spell.since)}`}.</span>`;
  const pc = p => (p > 0 && p < 1 ? '<1' : p.toFixed(0)), label = s => `${s.label} ${pc(s.pct)}%`;
  return `<section class="card ol"><div class="card-h"><h2>Where today sits</h2><span class="muted small">${yr(O.first)} to today, ${O.days.toLocaleString()} weekdays</span></div>
    <div class="ol-grid"><div class="ol-k"><b>${O.pctLower}%</b><span>of days since ${yr(O.first)} had a lower composite than today's ${Math.round(O.now)}.</span></div>
      <div class="ol-k">${spell}</div>
      <div class="ol-k"><b>${Math.round(O.year.min)}&ndash;${Math.round(O.year.max)}</b><span>range over the last 12 months, average ${Math.round(O.year.avg)}.</span></div></div>
    <div class="ol-share" role="img" aria-label="Share of weekdays in each regime since ${yr(O.first)}: ${O.share.map(label).join(', ')}">${O.share.map(s => `<i style="flex:${Math.max(s.pct, .4)};background:var(${regimeVar(s.label)})" title="${esc(label(s))}"></i>`).join('')}</div>
    <ul class="ol-legend">${O.share.map(s => `<li><i style="background:var(${regimeVar(s.label)})" aria-hidden="true"></i>${esc(s.label)} <b>${pc(s.pct)}%</b> of days</li>`).join('')}</ul>
    <p class="oh-note">Reconstructed from today's data with today's scoring, so past values can differ from what was published at the time. ${n0 ? `Early years rest on fewer indicators: ${n0.first.n} of ${scored} in ${yr(n0.first.d)}, ${n0.last.n} now.` : ''} <a href="#learn/methodology">Method and limits</a>. Raw files: <a href="data/history/composite_daily.csv">daily composite</a>.</p></section>`;
}
function insightCard(HS, L, BR, AS) {
  const rows = HS.rows, A = analogues(rows), T3 = transitions(rows, L.regimes, 63), T6 = transitions(rows, L.regimes, 126), T12 = transitions(rows, L.regimes, 252);
  const C = contributions(rows, L.categories.map(c => ({ id: c.id, name: c.name, weight: c.weight })), 63);
  const SP = spells(rows, L.regimes).slice(0, 8);
  if (!A.length && !T6 && !C && !SP.length && !BR && !AS) return '';
  const mon = d => { const t = new Date(d + 'T00:00:00Z'); return t.toLocaleString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const f0 = v => Math.round(v), sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
  const analog = A.length ? `<div class="ia-blk"><h3>Past months that looked like today</h3>
    <div class="tw"><table class="ia-t"><thead><tr><th>Month</th><th class="n">Composite then</th><th class="n">+3 months</th><th class="n">+6 months</th><th class="n">+12 months</th><th class="n">Peak in next 12</th></tr></thead><tbody>${A.map(a => `<tr><th scope="row">${esc(mon(a.d))}</th><td class="n">${f0(a.c)}</td><td class="n">${f0(a.after.m3)}</td><td class="n">${f0(a.after.m6)}</td><td class="n">${f0(a.after.m12)}</td><td class="n">${f0(a.after.peak12)}</td></tr>`).join('')}</tbody></table></div>
    <p class="oh-note">Closest by category scores (${A[0].shared} categories compared), at least 9 months apart. Today's composite is ${f0(L.composite)}. Early years rest on fewer indicators. A handful of similar months is an illustration, not a forecast.</p></div>` : '';
  const tr = (T, name) => T ? `<tr><th scope="row">${name}</th>${T.share.map(s => `<td class="n">${s.pct < 1 && s.pct > 0 ? '&lt;1' : s.pct.toFixed(0)}%</td>`).join('')}<td class="n muted">${T.n.toLocaleString()}</td></tr>` : '';
  const trans = T6 ? `<div class="ia-blk"><h3>After ${esc(T6.regime)} days, where the regime was later</h3>
    <div class="tw"><table class="ia-t"><thead><tr><th>Later</th>${T6.share.map(s => `<th class="n">${esc(s.label)}</th>`).join('')}<th class="n">Days sampled</th></tr></thead><tbody>${tr(T3, '3 months')}${tr(T6, '6 months')}${tr(T12, '12 months')}</tbody></table></div>
    <p class="oh-note">Share of earlier ${esc(T6.regime)} weekdays since ${HS.rows[0].d.slice(0, 4)} that were in each regime afterwards. Neighbouring days overlap, so there are far fewer independent episodes than days.</p></div>` : '';
  const maxAbs = C ? Math.max(1, ...C.list.map(x => Math.abs(x.points))) : 1;
  const contrib = C ? `<div class="ia-blk"><h3>What moved the composite, last 3 months</h3>
    <p class="muted small">Composite ${f0(C.composite.from)} to ${f0(C.composite.to)} (${sg(C.composite.to - C.composite.from)} points) since ${esc(C.from)}.</p>
    <ul class="ia-bars">${C.list.map(x => `<li><span class="ia-n">${esc(x.name)}</span><span class="ia-b" aria-hidden="true"><i class="${x.points >= 0 ? 'up' : 'dn'}" style="width:${Math.abs(x.points) / maxAbs * 100}%"></i></span><b class="n">${sg(x.points)} pts</b></li>`).join('')}</ul></div>` : '';
  const hist = SP.length ? `<div class="ia-blk"><h3>Regime history</h3><div class="tw"><table class="ia-t"><thead><tr><th>Regime</th><th>From</th><th>To</th><th class="n">Weekdays</th><th class="n">Peak</th></tr></thead><tbody>${SP.map(s => `<tr><th scope="row"><span class="ia-dot" style="background:var(${regimeVar(s.regime)})" aria-hidden="true"></span>${esc(s.regime)}</th><td>${esc(s.from)}</td><td>${s.ongoing ? 'now' : esc(s.to)}</td><td class="n">${s.days}</td><td class="n">${Math.round(s.peak)}</td></tr>`).join('')}</tbody></table></div>
    <p class="oh-note">Runs of weekdays in one regime. Dips shorter than two weeks are folded into the surrounding regime so a score hovering on a boundary does not look like many changes.</p></div>` : '';
  const mon2 = d => new Date(d + 'T00:00:00Z').toLocaleString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const breadth = BR ? `<div class="ia-blk"><h3>Breadth: how many indicators are warning</h3>
    <p><b>${BR.today.warn} of ${BR.today.n}</b> scored indicators are in warning today${BR.today.red ? ` (${BR.today.red} in red)` : ''}. That share is higher than on ${BR.pctBelow}% of weekdays since ${esc(BR.first.slice(0, 4))}. The widest it has been was ${BR.peak.warn} of ${BR.peak.n} in ${esc(mon2(BR.peak.d))}.</p>
    <p class="oh-note">A warning is a score of 50 or more. Counted as a share because the number of indicators with data grows over the years, and early years rest on fewer of them.</p></div>` : '';
  const asof = AS ? `<div class="ia-blk"><h3>As first published vs today</h3>
    <p>At ${AS.n} month-ends from ${esc(mon2(AS.first))} to ${esc(mon2(AS.last))}, the composite from the data that was out at the time differed from today's reconstruction by <b>${AS.meanAbs.toFixed(1)} points</b> on average, and the regime label differed in <b>${AS.regimeDiff} of ${AS.n}</b> months. Almost all of that comes from figures being revised later (${AS.meanRevision.toFixed(1)} points); unusual release dates add ${AS.meanTiming.toFixed(1)}.</p>
    <div class="tw"><table class="ia-t"><thead><tr><th>Month</th><th class="n">As published</th><th class="n">Same releases, revised</th><th class="n">Reconstruction</th><th>Regime then → now</th></tr></thead><tbody>${AS.worst.map(w => `<tr><th scope="row">${esc(mon2(w.d))}</th><td class="n">${w.asof.toFixed(0)}</td><td class="n">${w.known.toFixed(0)}</td><td class="n">${w.revised.toFixed(0)}</td><td>${w.from === w.to ? esc(w.from) + ' both' : esc(w.from) + ' → ' + esc(w.to)}</td></tr>`).join('')}</tbody></table></div>
    <p class="oh-note">The five largest gaps. The history uses each figure only from the day it is usually published, but in its latest revised form. Where the archive has no earlier version of a series, today's value is used.</p></div>` : '';
  return `<section class="card ia"><div class="card-h"><h2>History in context</h2><span class="muted small">computed from the daily history</span></div><div class="ia-grid">${contrib}${trans}</div>${breadth}${asof}<div class="ia-grid ia-pair">${hist}${analog}</div></section>`;
}
function showHistory(root, HS, L, BRS, ASS) {
  const O = outlook(HS.rows, L.regimes), slot = $('#outlookSlot', root);
  if (slot && O) { slot.innerHTML = outlookCard(O, L); glossify(slot); }
  const isl = $('#insightSlot', root); if (isl) { isl.innerHTML = insightCard(HS, L, BRS, ASS); glossify(isl); }
  const row = $('#resRow', root); if (row) { row.hidden = false; syncRes(root); }
  const note = $('#ovNote', root); if (note) { const live = O && O.live; note.hidden = false; note.textContent = `Daily values from ${HS.rows[0].d.slice(0, 4)} are reconstructed from today's data${live ? `; rows from ${live} on are logged as they happen` : ''}. Early years use fewer indicators.`; }
}

/* ---------------- charts ---------------- */
function destroyCharts() { charts.forEach(c => c.destroy()); charts = []; }
function buildCharts(ctx) {
  destroyCharts(); const { BT, H, Y } = ctx, acc = cssVar('--acc');
  const HS = ctx.HS, r = effRes();
  const series = HS ? resample(lastYears(HS.rows, range / 12), r).map(x => [x.d, x.c, x.n, x.src])
    : (BT ? BT.composite_series : H ? H.months.map((m, k) => [m, H.composite[k]]).filter(p => p[1] != null) : []).slice(range ? -range : 0);
  const el = $('#ovComposite'), big = series.length > 800;
  if (el && series.length > 2) {
    const bands = { id: 'bands', beforeDatasetsDraw(c) { const { ctx: g, chartArea: a, scales: { y } } = c; g.save(); [[0, 25, '--ok'], [25, 45, '--warn'], [45, 65, '--orange'], [65, 100, '--bad']].forEach(([lo, hi, col]) => { const t = y.getPixelForValue(hi), b = y.getPixelForValue(lo); g.globalAlpha = .07; g.fillStyle = cssVar(col); g.fillRect(a.left, t, a.right - a.left, b - t); }); g.restore(); } };
    charts.push(new Chart(el, { type: 'line', plugins: [bands], data: { labels: series.map(p => p[0]), datasets: [{ data: series.map(p => p[1]), borderColor: acc, borderWidth: big ? 1.6 : 2.2, tension: big ? 0 : .35, pointRadius: 0, pointHoverRadius: 4, fill: true, backgroundColor: c => fade(c.chart.ctx, acc) }] },
      options: Object.assign(chartBase(), { animation: { duration: big ? 0 : 700 }, plugins: Object.assign(chartBase().plugins, { tooltip: Object.assign(chartBase().plugins.tooltip, { callbacks: { label: c => ` Composite ${c.parsed.y.toFixed(1)}`, afterLabel: c => { const p = series[c.dataIndex]; return p && p[2] != null ? [`${p[2]} indicators had data`, p[3] === 'recon' ? 'reconstructed from today\'s data' : 'logged live'] : []; } } }) }), scales: { x: axis({ grid: { display: false }, ticks: { color: cssVar('--muted'), font: { family: cssVar('--mono'), size: 11 }, maxTicksLimit: 6, maxRotation: 0, padding: 8, callback(v) { const l = String(this.getLabelForValue(v)); const span = (Date.parse(series[series.length - 1][0]) - Date.parse(series[0][0])) / 31557600000; return span > 3 ? l.slice(0, 4) : span > 1.2 ? l.slice(0, 7) : l.slice(2, 4) + '/' + l.slice(5, 7).replace(/^0/, '') + '/' + l.slice(8, 10); } } }), y: axis({ min: 0, max: 100, ticks: { stepSize: 25, color: cssVar('--muted'), font: { family: cssVar('--mono'), size: 11 }, padding: 8 } }) } }) }));
  }
  const ey = $('#ovYield');
  if (ey && Y) {
    const last = Y.curves.length - 1, mk = (k, label, color, w, dash, fillIt) => { const row = Y.curves[k] && fillNulls(Y.curves[k]); const [yy, mm] = (Y.dates[k] || '').split('-'); return row && { label: `${label} (${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mm - 1]} ${yy})`, data: row, borderColor: color, borderWidth: w, borderDash: dash, tension: .35, pointRadius: 0, pointHoverRadius: 4, fill: fillIt, backgroundColor: fillIt ? (c => fade(c.chart.ctx, color)) : undefined }; };
    const ds = [mk(last - 24, '2 years ago', cssVar('--line2'), 1.5, [], false), mk(last - 12, '1 year ago', cssVar('--muted'), 1.6, [5, 4], false), mk(last, 'Latest', acc, 2.4, [], true)].filter(Boolean);
    charts.push(new Chart(ey, { type: 'line', data: { labels: Y.maturities, datasets: ds }, options: Object.assign(chartBase(), { plugins: Object.assign(chartBase().plugins, { legend: { display: true, position: 'bottom', labels: { color: cssVar('--muted'), usePointStyle: true, boxWidth: 7, boxHeight: 7, font: { family: cssVar('--sans'), size: 12 } } },
      tooltip: Object.assign(chartBase().plugins.tooltip, { callbacks: { label: c => ` ${c.dataset.label}: ${c.parsed.y.toFixed(2)}%` } }) }), scales: { x: axis({ grid: { display: false } }), y: axis({ ticks: { callback: v => v.toFixed(1) + '%', color: cssVar('--muted'), font: { family: cssVar('--mono'), size: 11 }, padding: 8 } }) } }) }));
  }
}

/* ---------------- load ---------------- */
async function load() {
  if (loaded) return; loaded = true; const root = $('#view-overview');
  const [L, M, H, BT, Y, A] = await Promise.all([getJSON('data/indicators/latest.json').catch(() => null), loadTrends(), getJSON('data/indicators/heatmap.json').catch(() => null), getJSON('data/indicators/backtest.json').catch(() => null),
    getJSON('data/indicators/yield_curve.json').catch(() => null), getJSON('data/alerts.json').catch(() => null)]);
  if (!L) { root.innerHTML = '<div class="card"><div class="notice">No indicator data yet. Open the repo Actions tab, run <b>Data · macro indicators</b>, and refresh.</div></div>'; return; }
  D = { L, M, H, BT, Y, A };
  root.innerHTML = `<p class="nudge">New to this? <a href="#start">Start here</a> <a href="#crises">Replay past crises</a> <a href="#map">See live prices</a></p><div class="bento">${hero(L, BT, H)}${tiles(L)}<section class="c12" id="watchSlot"></section>${attention(L)}${areasCard(L)}<section class="c7" id="alertSlot"></section><section class="c5" id="weekSlot"></section>${trendsCard(M)}${yieldCard(Y)}${regimeCard(L)}<section class="c12" id="outlookSlot"></section><section class="c12" id="insightSlot"></section></div>`;
  glossify(root.querySelector('.oh-text')); glossify(root.querySelector('.rx'));
  renderWatch(); renderAlerts(); renderWeek(); countUp(root); tickNumbers(root);
  Promise.all([loadHistory(), loadBreadth(), loadAsof()]).then(([HS, br, as]) => { if (!HS) return; D.HS = HS; showHistory(root, HS, L, breadthStats(br), asofStats(as, L.regimes)); renderWeek(); if (window.Chart) buildCharts(D); });
  try { await loadScript('vendor/chart.umd.js'); buildCharts(D); } catch (e) { console.warn('[overview] charts unavailable', e); }
  root.addEventListener('click', e => {
    const tw = e.target.closest('[data-twatch]');
    if (tw) { const on = toggleTrendWatch(tw.dataset.twatch); toast(on ? 'Following this trend' : 'Stopped following', { action: 'Undo', onAction: () => toggleTrendWatch(tw.dataset.twatch) }); return; }
    const aw = e.target.closest('[data-aw]');
    if (aw) { onlyWatched = aw.dataset.aw === '1'; try { localStorage.setItem('mt-alerts-watched', onlyWatched ? '1' : '0'); } catch (x) { /* storage blocked */ } renderAlerts(); return; }
    const u = e.target.closest('[data-unwatch]');
    if (u) { const id = u.dataset.unwatch; toggleWatch(id); toast('Removed from watchlist', { action: 'Undo', onAction: () => toggleWatch(id) }); return; }
    const r = e.target.closest('[data-range]');
    if (r) { range = +r.dataset.range; $$('[data-range]', root).forEach(b => { const on = b === r; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); syncRes(root); if (window.Chart) buildCharts(D); return; }
    const rs = e.target.closest('[data-res]');
    if (rs) { res = rs.dataset.res; syncRes(root); if (window.Chart) buildCharts(D); return; }
    const a = e.target.closest('[data-focus]'); if (a) { window.__focusIndicator = a.dataset.focus; document.dispatchEvent(new CustomEvent('focus-indicator', { detail: a.dataset.focus })); } });
}
export function initOverview() {
  onTab('overview', load);
  document.addEventListener('watchchange', renderWatch);
  document.addEventListener('trendwatchchange', renderAlerts);
  document.addEventListener('themechange', () => { if (loaded && D && window.Chart) buildCharts(D); });
}
