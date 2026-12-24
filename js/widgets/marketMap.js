import { $, $$, esc, getJSON, num, signed, unitFmt, scoreColor, STATUS, emptyNotice } from '../util.js';
import { loadTrends, NO_DATA } from '../trendsData.js';
import { PLAIN } from '../plain.js';
import { icon } from '../icons.js';
// Market map: latest prices grouped by what they tell you, and the path from each scored indicator to the total.
const RANGES = [['chg', 'Last day', .03], ['ret_1m', '1 month', .1], ['ret_3m', '3 months', .2]];
let CFG = null, D = null, L = null, range = 'chg';
const liveQ = {};                                                              // sym -> { last, chg } from the browser's own request

/** Points each scored indicator adds to the composite: area weight (renormalised over the areas with data) x its share of the area x its score. Pure; sums to the composite. */
export function pointsOf(latest) {
  const ok = latest.indicators.filter(i => i.weight > 0 && i.score != null && i.status !== 'stale'), cats = latest.categories.filter(c => ok.some(i => i.cat === c.id));
  const tot = cats.reduce((s, c) => s + c.weight, 0) || 1;
  return cats.map(c => { const list = ok.filter(i => i.cat === c.id), w = list.reduce((s, i) => s + i.weight, 0);
    const items = list.map(i => ({ i, max: c.weight / tot * i.weight / w * 100, points: c.weight / tot * i.weight / w * i.score })).sort((a, b) => b.points - a.points);
    return { id: c.id, name: c.name, score: c.score, max: c.weight / tot * 100, points: items.reduce((s, x) => s + x.points, 0), items }; }).sort((a, b) => b.points - a.points);
}
/** Change in the chosen range; yields change in percentage points, everything else in percent. */
function move(it, q) {
  const r = q[range]; if (r == null || !isFinite(r)) return null;
  return it.unit === 'pp' ? { v: q.last - q.last / (1 + r), text: signed(q.last - q.last / (1 + r), 2, ' pp') } : { v: r, text: signed(r * 100, 1, '%') };
}
function tile(it, q) {
  if (!q) return '';
  const m = move(it, q), flat = m && !/[1-9]/.test(m.text), cap = it.unit === 'pp' ? { chg: .12, ret_1m: .4, ret_3m: .8 }[range] : RANGES.find(r => r[0] === range)[2];
  const a = m ? Math.min(1, Math.abs(m.v) / cap) : 0, hue = m && m.v < 0 ? '--orange' : '--acc', live = liveQ[it.sym];
  const dp = it.dp != null ? it.dp : q.last >= 1000 ? 0 : 2, f = (it.feeds || []).map(id => L && L.indicators.find(i => i.id === id)).filter(Boolean);
  return `<div class="mm-t" data-sym="${esc(it.sym)}" style="--mx:${Math.round(6 + a * 30)}%;--mh:var(${m && !flat ? hue : '--line2'})"><div class="mm-n"><b>${esc(it.name)}</b><small>${esc(it.sub || '')}</small></div>
    <div class="mm-v"><span>${num(q.last, dp)}${it.unit === 'pp' ? '%' : ''}</span><strong>${m ? `<i aria-hidden="true">${flat ? '■' : m.v > 0 ? '▲' : '▼'}</i> ${flat ? m.text.replace(/^[+-]/, '') : m.text}` : 'n/a'}</strong></div>
    <div class="mm-f">${live ? '<em class="mm-live">live</em>' : `<em>${esc(when(q.asof))}</em>`}${f.length ? `<span>feeds ${f.map(i => `<a href="#radar/${esc(i.id)}" title="${esc(i.name)}: ${esc(PLAIN[i.id] || '')}">${esc(short(i))}</a>`).join(', ')}</span>` : ''}</div></div>`;
}
const when = d => new Date(d + 'T00:00:00Z').toLocaleString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const SHORT = { t10y3m: '10Y-3M gap', t10y2y: '10Y-2Y gap', usd: 'dollar move', cugold: 'copper vs gold', oil: 'oil shock', kre: 'bank shares', vix: 'share swings', move: 'bond swings' };
const short = i => SHORT[i.id] || i.name;
const quote = it => { const q = (D.map_quotes || {})[it.sym] || (D.ticker || []).find(t => t.sym === it.sym) || (D.network_quotes || {})[it.sym]; return liveQ[it.sym] && q ? { ...q, ...liveQ[it.sym] } : q; };
/** Return over the last `n` calendar days of a theme basket path; n = 0 means the last move that was not a weekend repeat. */
function pathRet(p, n) { if (!p || p.length < 100) return null; const e = p[p.length - 1]; if (n) return e / p[p.length - 1 - n] - 1; let k = p.length - 2; while (k > p.length - 6 && p[k] === e) k--; return e / p[k] - 1; }

function drawTiles() {
  const themes = (D.trends || []).filter(t => t.basket && t.basket.path.length > 100).map(t => [{ sym: t.id, name: t.name, sub: t.basket.tickers.slice(0, 3).join(', ') + (t.basket.tickers.length > 3 ? '…' : '') }, { last: t.basket.path[t.basket.path.length - 1], chg: pathRet(t.basket.path, 0), ret_1m: pathRet(t.basket.path, 30), ret_3m: pathRet(t.basket.path, 91), asof: D.window_end }]);
  const co = Object.entries(D.network_quotes || {}).filter(([s]) => CFG.companies[s]).map(([s, q]) => [{ sym: s, name: CFG.companies[s], sub: s }, q]).sort((a, b) => (b[1][range] ?? -9) - (a[1][range] ?? -9));
  const sec = (id, name, tells, tiles) => tiles ? `<section class="mm-g" id="mm-${id}"><header><h3>${esc(name)}</h3><p>${esc(tells)}</p></header><div class="mm-tiles">${tiles}</div></section>` : '';
  $('#mmBody').innerHTML = CFG.groups.map(g => sec(g.id, g.name, g.tells, g.items.map(it => tile(it, quote(it))).join(''))).join('')
    + sec('themes', 'Investment themes', 'Average of a few shares in each theme, where 100 is about a year ago. Details are on the Narratives page.', themes.map(([a, b]) => tile(a, b)).join(''))
    + (co.length ? `<details class="mm-more"><summary>${icon('building-2', 15)}<span>Show ${co.length} companies and funds, best to worst</span></summary><div class="mm-tiles">${co.map(([a, b]) => tile(a, b)).join('')}</div></details>` : '');
}
function pointsCard() {
  const P = pointsOf(L), sum = P.reduce((s, c) => s + c.points, 0);
  return `<section class="card" id="mmPoints"><div class="card-h"><h2>From prices to the score</h2></div>
    <p class="lead-s">Each warning sign gets its own score from 0 to 100. It then counts towards one of six areas, and the areas add up to today's total of <b>${num(sum, 0)}</b>.</p>
    <div class="mp">${P.map(c => `<details class="mp-a"${c === P[0] ? ' open' : ''}><summary><span class="mp-n">${esc(c.name)}</span><span class="mp-bar" aria-hidden="true"><i style="width:${(c.max / P.reduce((m, x) => Math.max(m, x.max), 0) * 100).toFixed(1)}%"><u style="width:${(c.points / c.max * 100).toFixed(1)}%;background:${scoreColor(c.score)}"></u></i></span><b>${num(c.points, 1)}<small> of ${num(c.max, 0)}</small></b></summary>
      <div class="tw"><table class="ia-t"><thead><tr><th>Warning sign</th><th class="n">Latest</th><th class="n">Its score</th><th class="n">Adds</th></tr></thead><tbody>${c.items.map(({ i, points, max }) => `<tr><th scope="row"><a href="#radar/${esc(i.id)}">${esc(i.name)}</a><small class="mp-p">${esc(PLAIN[i.id] || '')}</small></th><td class="n">${esc(unitFmt(i.value, i.unit))}</td><td class="n"><span class="ia-dot" style="background:${STATUS[i.status]}" aria-hidden="true"></span>${num(i.score, 0)}</td><td class="n">${num(points, 1)} of ${num(max, 1)}</td></tr>`).join('')}</tbody></table></div></details>`).join('')}</div>
    <p class="oh-note">The length of each bar shows how much the area could add at most; the coloured part is what it adds today. A sign's own score reaches 50 at its warning level and 100 at its alert level.</p></section>`;
}
/** One keyless request returns every currency and coin against the dollar. Only while the page is open and visible. */
async function tick() {
  if (document.hidden || !$('#view-map').classList.contains('on')) return;
  try {
    const r = await fetch('https://api.coinbase.com/v2/exchange-rates?currency=USD'); if (!r.ok) return;
    const rates = ((await r.json()).data || {}).rates || {}; let n = 0;
    CFG.groups.forEach(g => g.items.forEach(it => { if (!it.live) return; const v = parseFloat(rates[it.live]), px = it.inverse ? 1 / v : v; delete liveQ[it.sym]; const q = quote(it); if (!(px > 0) || !isFinite(px) || !q || q.chg == null) return;
      if (Math.abs(px / q.last - 1) > .5) return;                               // an implausible jump is a bad quote, not news
      const rel = k => q[k] == null ? null : px / (q.last / (1 + q[k])) - 1; liveQ[it.sym] = { last: px, chg: rel('chg'), ret_1m: rel('ret_1m'), ret_3m: rel('ret_3m') }; n++; }));
    if (n) { const open = $('.mm-more') && $('.mm-more').open; drawTiles(); if (open) $('.mm-more').open = true; $('#mmLive').textContent = `${n} prices live, checked ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`; }
  } catch (e) { /* offline or blocked: the data-run prices stay */ }
}
export async function initMarketMap() {
  const root = $('#view-map'); if (!root) return;
  [CFG, D, L] = await Promise.all([getJSON('config/market_map.json').catch(() => null), loadTrends(), getJSON('data/indicators/latest.json').catch(() => null)]);
  if (!CFG || !D) { root.innerHTML = `<div class="card"><h2>Market map</h2>${emptyNotice(NO_DATA)}</div>`; return; }
  root.innerHTML = `<section class="card" id="mmCard"><div class="card-h"><h2>Prices now</h2><div class="seg" role="group" aria-label="Change over">${RANGES.map(([k, l]) => `<button type="button" data-r="${k}" class="${k === range ? 'on' : ''}" aria-pressed="${k === range}">${l}</button>`).join('')}</div></div>
    <div class="mm-key"><span><i style="background:color-mix(in srgb,var(--orange) 36%,var(--card2))"></i>Down</span><span><i style="background:var(--card2)"></i>Little change</span><span><i style="background:color-mix(in srgb,var(--acc) 36%,var(--card2))"></i>Up</span><span class="muted" id="mmLive">Prices from the last data run</span></div><div id="mmBody"></div></section>${L ? pointsCard() : ''}`;
  drawTiles();
  $$('#mmCard .seg button').forEach(b => { b.onclick = () => { range = b.dataset.r; $$('#mmCard .seg button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); drawTiles(); }; });
  document.addEventListener('tabchange', e => { if (e.detail === 'map') tick(); }); document.addEventListener('visibilitychange', tick); tick(); setInterval(tick, 60000);
}
