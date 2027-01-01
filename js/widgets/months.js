import { $, $$, esc, getJSON, num, signed, routeParts, emptyNotice, RUN_HINT } from '../util.js';
import { SEG, REGIMES, regimeVar } from '../charts/gauge.js';
import { icon } from '../icons.js';
// Monthly explorer: thirty years as a grid, then one year in detail. Numbers from data/monthly/metrics.json; events are the hand-written data/monthly/YYYY.json.
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let M = null, R = {}, years = [], Y = {}, year = null, mode = 'score', cats = {};
const regime = v => REGIMES[SEG.findIndex(([, b]) => v < b)] || 'Critical';
const MODES = {
  score: ['Stress score', r => r.score, v => num(v, 0), v => [regimeVar(regime(v)), 16 + v * .5], 'Green is calm, yellow watch, orange elevated, red critical.'],
  spx: ['S&P 500', r => r.spx, v => signed(v, 0), v => [v < 0 ? '--orange' : '--acc', Math.min(1, Math.abs(v) / 10) * 46], 'Change over the month in percent. Blue is up, orange is down.'],
  cpi: ['Inflation', r => r.cpi, v => num(v, 1), v => [v > 2 ? '--orange' : '--acc', Math.min(1, Math.abs(v - 2) / 5) * 46], 'Consumer prices against a year earlier, in percent. Blue is below 2%, orange is above.'],
};
/** One sentence from the numbers, for months without a hand-written event. Pure. */
export function describe(r, names = {}) {
  if (!r) return '';
  const a = r.spx == null ? '' : Math.abs(r.spx) < .5 ? 'US shares ended the month little changed' : `US shares ${r.spx > 0 ? 'rose' : 'fell'} ${num(Math.abs(r.spx), 1)}%`;
  const c = r.score_chg == null || Math.abs(r.score_chg) < 2 ? 'the stress score hardly moved' : `the stress score ${r.score_chg > 0 ? 'rose' : 'fell'} ${num(Math.abs(r.score_chg), 0)} points${r.mover ? `, mostly because of ${names[r.mover] || r.mover}` : ''}`;
  return a ? `${a}, and ${c}.` : `${c[0].toUpperCase()}${c.slice(1)}.`;
}
function grid() {
  const [, get, fmt, col] = MODES[mode];
  $('#mxGrid').innerHTML = `<table class="mx"><thead><tr><th scope="col">Year</th>${MN.map(m => `<th scope="col"><abbr title="${m}">${m.slice(0, 1)}<span>${m.slice(1, 3)}</span></abbr></th>`).join('')}</tr></thead><tbody>${years.map(y => `<tr class="${y === year ? 'on' : ''}"><th scope="row"><button type="button" data-y="${y}" aria-pressed="${y === year}">${y}</button></th>${MN.map((m, k) => { const r = R[`${y}-${String(k + 1).padStart(2, '0')}`], v = r && get(r); if (v == null) return '<td class="nil"></td>'; const [h, p] = col(v); return `<td data-y="${y}" data-m="${k}" style="--mh:var(${h});--mx:${p.toFixed(0)}%" title="${m} ${y}: ${fmt(v)}${mode === 'score' ? ' (' + regime(v) + ')' : '%'}"><span>${fmt(v)}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  $('#mxNote').textContent = MODES[mode][4];
}
async function show(y, m) {
  year = y; $('#monthYear').value = y; $$('#mxGrid tr').forEach(t => { const b = t.querySelector('button'); if (!b) return; const on = +b.dataset.y === y; t.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (!Y[y]) Y[y] = (M.written || []).includes(y) ? await getJSON(`data/monthly/${y}.json`).catch(() => []) : [];
  if (year !== y) return;                                                       // another year was chosen while this one loaded
  const ov = (Y.all || []).find(v => v.year === y), met = (ov && ov.metrics) || {}, st = (l, v) => v ? `<div><span>${l}</span><b>${v}</b></div>` : '';
  const rows = MN.map((_, k) => R[`${y}-${String(k + 1).padStart(2, '0')}`]), sc = rows.filter(Boolean).map(r => r.score);
  $('#mxYear').innerHTML = `<h2>${y}${ov && ov.impact ? `<span>${esc(ov.headline)}</span>` : ''}</h2>${ov && ov.impact ? `<p>${esc(ov.summary)}</p>` : `<p>${String(M.partial).startsWith(y + '-') ? 'This year is still running, so its story is not finished. ' : ''}${Y[y].length ? 'Events are written by hand after checking them, and the numbers come from the latest data run.' : 'Its events have not been written up yet; the numbers below are up to date.'}</p>`}
    <div class="cr-n">${st('S&P 500', met.sp500_return_pct != null && signed(met.sp500_return_pct, 1, '%'))}${st(ov && ov.impact ? 'Inflation' : 'Inflation, year to date', met.cpi_inflation_pct != null && num(met.cpi_inflation_pct, 1) + '%')}${st('Unemployment', met.unemployment_avg_pct != null && num(met.unemployment_avg_pct, 1) + '%')}${st(ov && ov.impact ? 'Fed funds, year end' : 'Fed funds, latest', met.fed_funds_end_pct != null && num(met.fed_funds_end_pct, 2) + '%')}${st('Stress score, low to high', sc.length ? `${num(Math.min(...sc), 0)}–${num(Math.max(...sc), 0)}` : '')}</div>`;
  $('#monthGrid').innerHTML = rows.map((r, k) => {
    const e = Y[y][k] || {}; if (!r && !e.event) return '';
    const own = e.event && e.market_effect, part = r && r.month === M.partial;
    return `<article class="mcard${e.event ? '' : ' quiet'}" id="mx-${k}"><h3>${MN[k]}${part ? ' <small>so far</small>' : ''}${r && r.recession ? '<em class="mx-rec">recession</em>' : ''}</h3>${e.event ? `<p class="ev">${esc(e.event)}</p>${own ? `<p class="ctx">${esc(e.market_effect)}</p>` : ''}` : ''}${r ? `<p class="ctx">${esc(describe(r, cats))}</p>
      <dl><div><dt>S&amp;P 500</dt><dd>${r.spx == null ? 'n/a' : signed(r.spx, 1, '%')}</dd></div><div><dt>Score</dt><dd><i class="ia-dot" style="background:var(${regimeVar(regime(r.score))})" aria-hidden="true"></i>${num(r.score, 0)} ${regime(r.score)}</dd></div><div><dt>10-year yield</dt><dd>${r.y10 == null ? 'n/a' : num(r.y10, 2) + '%'}</dd></div><div><dt>Inflation</dt><dd>${r.cpi == null ? 'n/a' : num(r.cpi, 1) + '%'}</dd></div><div><dt>Unemployment</dt><dd>${r.unemp == null ? 'n/a' : num(r.unemp, 1) + '%'}</dd></div><div><dt>Oil</dt><dd>${r.oil == null ? 'n/a' : '$' + num(r.oil, 0)}</dd></div></dl>` : ''}</article>`;
  }).join('');
  if (m != null && $('#mx-' + m)) { const c = $('#mx-' + m); c.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); c.classList.add('hit'); setTimeout(() => c.classList.remove('hit'), 1800); }
}
export async function initMonths() {
  const root = $('#view-months'); if (!root) return;
  const [m, ov] = await Promise.all([getJSON('data/monthly/metrics.json').catch(() => null), getJSON('data/yearly/overview.json').catch(() => [])]);
  if (!m || !m.rows.length) { root.innerHTML = `<div class="card"><h2>Monthly explorer</h2>${emptyNotice(RUN_HINT)}</div>`; return; }
  M = m; Y.all = ov; cats = { curve: 'the yield curve', liquidity: 'liquidity', credit: 'credit and banks', cross: 'currencies, commodities and inflation', vol: 'market swings', growth: 'jobs and growth' };
  m.rows.forEach(r => { R[r[0]] = Object.fromEntries(m.columns.map((c, k) => [c, r[k]])); }); years = [...new Set(m.rows.map(r => +r[0].slice(0, 4)))].reverse();
  root.innerHTML = `<section class="card"><div class="card-h"><h2>Thirty years at a glance</h2><div class="seg" role="group" aria-label="Colour by">${Object.entries(MODES).map(([k, v]) => `<button type="button" data-mode="${k}" class="${k === mode ? 'on' : ''}" aria-pressed="${k === mode}">${v[0]}</button>`).join('')}</div></div><p class="oh-note" id="mxNote"></p><div id="mxGrid" class="tw" tabindex="0" role="region" aria-label="Months since ${years[years.length - 1]}"></div></section>
    <section class="card"><div class="mx-nav"><button id="prevY" type="button" class="btn-lighter" aria-label="Earlier year">${icon('chevron-right', 15, 'flip')}</button><label><span class="sr">Year</span><select id="monthYear">${years.map(y => `<option>${y}</option>`).join('')}</select></label><button id="nextY" type="button" class="btn-lighter" aria-label="Later year">${icon('chevron-right', 15)}</button></div><div id="mxYear"></div><div id="monthGrid" class="mx-cards"></div></section>`;
  const set = (y, k) => { history.replaceState(null, '', '#months/' + y); show(y, k); };
  $('#mxGrid').onclick = e => { const t = e.target.closest('[data-y]'); if (t) set(+t.dataset.y, t.dataset.m != null ? +t.dataset.m : null); };
  $$('.seg button', root).forEach(b => { b.onclick = () => { mode = b.dataset.mode; $$('.seg button', root).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); grid(); }; });
  $('#monthYear').onchange = e => set(+e.target.value); const step = d => { const k = years.indexOf(year) + d; if (years[k]) set(years[k]); }; $('#prevY').onclick = () => step(1); $('#nextY').onclick = () => step(-1);
  const fromHash = () => { const r = routeParts(); return r.tab === 'months' && years.includes(+r.arg) ? +r.arg : null; };
  year = fromHash() || Math.max(...(m.written && m.written.length ? m.written : years)); grid(); show(year); addEventListener('hashchange', () => { const y = fromHash(); if (y && y !== year) show(y); });
}
