import { $, $$, esc, getJSON, num, routeParts, tip, emptyNotice, RUN_HINT } from '../util.js';
import { PLAIN } from '../plain.js';
import { SEG, REGIMES, regimeVar } from '../charts/gauge.js';
// Past crises: every number comes from data/history/crises.json (scripts/build_context.py); only the explanations are hand-written.
let C = null, L = null, cur = null;
const day = d => new Date(d + 'T00:00:00Z').toLocaleString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const regime = v => REGIMES[SEG.findIndex(([, b]) => v < b)] || 'Critical';
const span = n => n == null ? 'not yet' : n < 60 ? n + ' days' : n < 730 ? Math.round(n / 30.4) + ' months' : num(n / 365.25, 1) + ' years';
/** What the score did in the year before all crises: { n, elevated, atPeak, rose }. Pure. */
export const verdict = list => ({ n: list.length, elevated: list.filter(c => c.elevated_days > 0).length, atPeak: list.filter(c => c.score.peak >= 45).length, rose: list.filter(c => c.score.max - c.score.peak >= 10).length });

/** Two stacked panels on one time axis (weeks from the share-price peak): S&P 500 as % of its peak, and the stress score. */
function draw(svg, c) {
  const W = Math.max(300, Math.round(svg.getBoundingClientRect().width) || 760), m = { l: 40, r: 14 }, H1 = 170, H2 = 130, g = 34, top = 22, H = top + H1 + g + H2 + 26;
  const x0 = c.path[0][0], x1 = c.path[c.path.length - 1][0], X = w => m.l + (w - x0) / (x1 - x0) * (W - m.l - m.r), px = c.path.map(p => p[1]).filter(v => v != null);
  const lo = Math.floor(Math.min(...px) / 10) * 10, hi = Math.ceil(Math.max(...px) / 10) * 10, Y1 = v => top + H1 - (v - lo) / (hi - lo) * H1, t2 = top + H1 + g, Y2 = v => t2 + H2 - v / 100 * H2;
  const lowW = (Date.parse(c.low) - Date.parse(c.peak)) / 6048e5, step = (hi - lo) / 10 > 5 ? 20 : 10; let h = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) h += `<line class="cr-gr" x1="${m.l}" x2="${W - m.r}" y1="${Y1(v)}" y2="${Y1(v)}"/><text class="cr-ax" x="${m.l - 6}" y="${Y1(v) + 4}" text-anchor="end">${v}</text>`;
  SEG.forEach(([a, b], k) => { h += `<rect x="${m.l}" width="${W - m.l - m.r}" y="${Y2(b)}" height="${Y2(a) - Y2(b)}" fill="var(${SEG[k][2]})" opacity=".12"/>${b < 100 ? `<text class="cr-ax" x="${m.l - 6}" y="${Y2(b) + 4}" text-anchor="end">${b}</text>` : ''}`; });
  if (lowW > 0) h += `<rect x="${X(0)}" width="${Math.max(2, X(Math.min(lowW, x1)) - X(0))}" y="${top}" height="${H1}" fill="var(--rec)"/>`;
  const line = (k, Y) => c.path.filter(p => p[k] != null).map(p => X(p[0]).toFixed(1) + ',' + Y(p[k]).toFixed(1)).join(' ');
  h += `<text class="cr-t" x="${m.l}" y="13">Share prices (100 = the peak)</text><text class="cr-t" x="${m.l}" y="${t2 - 9}">Stress score (0 to 100)</text>
    <polyline class="cr-l" fill="none" points="${line(1, Y1)}"/><polyline class="cr-l" fill="none" points="${line(2, Y2)}"/><line class="cr-pk" x1="${X(0)}" x2="${X(0)}" y1="${top}" y2="${t2 + H2}"/>`;
  const months = W < 460 ? 12 : 6; for (let mo = -12; mo <= 24; mo += months) { const w = mo * 4.345; if (w < x0 - 1 || w > x1 + 1) continue; h += `<text class="cr-ax" x="${Math.min(W - m.r, Math.max(m.l, X(w)))}" y="${H - 6}" text-anchor="${mo === -12 ? 'start' : mo === 24 ? 'end' : 'middle'}">${mo === 0 ? 'Peak' : (mo > 0 ? '+' : '−') + Math.abs(mo) + ' mo'}</text>`; }
  h += `<line class="cr-pk" id="crx" y1="${top}" y2="${t2 + H2}" style="display:none"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px'; svg.innerHTML = h;
  const cx = svg.querySelector('#crx');
  svg.onmousemove = e => { const b = svg.getBoundingClientRect(), w = x0 + ((e.clientX - b.left) / b.width * W - m.l) / (W - m.l - m.r) * (x1 - x0), p = c.path.reduce((a, q) => Math.abs(q[0] - w) < Math.abs(a[0] - w) ? q : a);
    cx.style.display = ''; cx.setAttribute('x1', X(p[0])); cx.setAttribute('x2', X(p[0])); tip.show(`<b>${day(new Date(Date.parse(c.peak) + p[0] * 6048e5).toISOString().slice(0, 10))}</b><br>Shares ${p[1] == null ? 'n/a' : num(p[1], 0)} · Score ${num(p[2], 0)} (${regime(p[2])})`, e); };
  svg.onmouseleave = () => { tip.hide(); cx.style.display = 'none'; };
}
function chips(list, other) {
  const nm = id => (L && L.indicators.find(i => i.id === id) || {}).name || id, had = new Set(other.map(x => x[0]));
  return list.length ? `<ul class="cr-w">${list.map(([id, s]) => `<li${had.size && !had.has(id) ? ' class="new"' : ''}><a href="#radar/${esc(id)}" title="${esc(PLAIN[id] || '')}">${esc(nm(id))}</a> <b>${s}</b></li>`).join('')}</ul>` : '<p class="muted">None were at their warning level.</p>';
}
function detail() {
  const c = cur, s = c.score, now = L && Object.fromEntries(L.categories.map(k => [k.id, k]));
  $('#crDetail').innerHTML = `<div class="card-h"><h2>${esc(c.name)}, ${c.peak.slice(0, 4)}</h2><span class="cr-k">${esc(c.kind)}</span></div>
    <p class="cr-what">${esc(c.what)}</p>
    <div class="cr-n"><div><span>Shares fell</span><b>${num(Math.abs(c.fall), 0)}%</b><small>${day(c.peak)} to ${day(c.low)}</small></div><div><span>Time to the low</span><b>${span(c.days_down)}</b><small>from peak to low</small></div><div><span>Back to the old peak</span><b>${span(c.days_back)}</b><small>${c.recovered ? 'on ' + day(c.recovered) : ''}</small></div><div><span>Score at the peak</span><b>${num(s.peak, 0)}</b><small>${regime(s.peak)}; later reached ${num(s.max, 0)}</small></div></div>
    <div class="cr-ch"><svg id="crChart" role="img" aria-label="${esc(c.name)}: share prices fell ${num(Math.abs(c.fall), 0)} percent; the stress score was ${num(s.peak, 0)} at the peak and reached ${num(s.max, 0)}"></svg></div>
    <p class="oh-note">Dashed line: the day share prices peaked. Grey area: the fall. ${c.elevated_days ? `In the year before the peak the score was at Elevated on ${c.elevated_days} of ${c.days_before} weekdays.` : 'The score never reached Elevated in the year before the peak.'}${c.days_before < 200 ? ' The history starts in January 1990, so this covers less than a year.' : ''}${c.recession ? ` A US recession overlapped with it (${c.recession[0]} to ${c.recession[1]} in this window).` : ' No US recession followed.'}</p>
    <div class="cr-cols"><div><h3>Warning at the peak: ${c.warn_peak.length} of ${c.indicators}</h3>${chips(c.warn_peak, [])}</div><div><h3>Warning at the low: ${c.warn_low.length} of ${c.indicators}</h3>${chips(c.warn_low, c.warn_peak)}</div></div>
    <div class="cr-less"><b>What it teaches</b> ${esc(c.lesson)}</div>
    ${now ? `<h3>Then and now, area by area</h3><div class="tw"><table class="ia-t cr-cmp"><thead><tr><th>Area</th><th class="n">At that peak</th><th class="n">Today</th><th>Today is</th></tr></thead><tbody>${L.categories.map(k => { const a = c.areas[k.id], b = k.score, d = a == null || b == null ? null : b - a; return `<tr><th scope="row">${esc(k.name)}</th><td class="n">${a == null ? 'no data' : num(a, 0)}</td><td class="n">${b == null ? 'no data' : num(b, 0)}</td><td>${d == null ? '' : Math.abs(d) < 8 ? 'about the same' : d > 0 ? 'more stressed' : 'less stressed'}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
    <p class="cr-links"><a href="#months/${Math.max(1996, +c.peak.slice(0, 4))}">See ${Math.max(1996, +c.peak.slice(0, 4))} month by month</a><a href="#timeline">Open the timeline</a><a href="#learn/cases">Read the case studies</a></p>`;
  draw($('#crChart'), c);
}
function pick(id, push) {
  cur = C.find(c => c.id === id) || C.find(c => c.id === '2007') || C[0];
  $$('#crPick button').forEach(b => { const on = b.dataset.id === cur.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (push) history.replaceState(null, '', '#crises/' + cur.id); detail();
}
export async function initCrises() {
  const root = $('#view-crises'); if (!root) return;
  const [d, l] = await Promise.all([getJSON('data/history/crises.json').catch(() => null), getJSON('data/indicators/latest.json').catch(() => null)]);
  if (!d || !d.crises.length) { root.innerHTML = `<div class="card"><h2>Past crises</h2>${emptyNotice(RUN_HINT)}</div>`; return; }
  C = d.crises; L = l; const v = verdict(C);
  root.innerHTML = `<section class="card cr-v"><h2>Did the score warn in time?</h2><p class="cr-big">Usually not. In the year before these ${v.n} falls it reached Elevated ahead of only <b>${v.elevated}</b>, and on the day shares peaked it was at Elevated in <b>${v.atPeak === 0 ? 'none' : v.atPeak}</b>.</p>
    <p>It did react: it climbed at least 10 points once the trouble began in ${v.rose} of ${v.n}. Treat it as a thermometer, which tells you how things are, and not as an alarm that rings beforehand.</p></section>
    <div id="crPick" class="cr-pick" role="group" aria-label="Choose a crisis">${C.map(c => `<button type="button" data-id="${esc(c.id)}"><b>${c.peak.slice(0, 4)}</b><span>${esc(c.name)}</span><em>−${num(Math.abs(c.fall), 0)}%</em></button>`).join('')}</div>
    <section class="card" id="crDetail"></section>`;
  $('#crPick').onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.id, true); };
  const go = () => { const r = routeParts(); if (r.tab === 'crises') pick(r.arg || (cur && cur.id)); };
  pick(routeParts().tab === 'crises' ? routeParts().arg : null); addEventListener('hashchange', go);
  let w0 = 0; if ('ResizeObserver' in window) new ResizeObserver(() => { const w = Math.round(root.getBoundingClientRect().width); if (w && Math.abs(w - w0) > 24) { w0 = w; if ($('#crChart')) draw($('#crChart'), cur); } }).observe(root);
}
