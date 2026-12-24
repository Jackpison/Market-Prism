// Pure-node tests for js/history.js (parsing, resampling, "where today sits"). Run: node tests/history_resample.mjs
import { parseHistory, resample, lastYears, weekKey, autoRes, outlook, parseSeries, nativeRes, allowedRes } from '../js/history.js';
import { analogues, transitions, contributions, spells, weekSummary } from '../js/insights.js';
import { recent, trendOf, flips, filterWatched, byDay } from '../js/alertsView.js';
import { PLAIN, GUIDE, plainEvent } from '../js/plain.js';
import { PAGES } from '../js/pages.js';
import { pointsOf } from '../js/widgets/marketMap.js';
import { describe } from '../js/widgets/months.js';
import { persistentFailures } from '../js/health.js';
import fs from 'node:fs';
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

const csv = ['date,composite,curve,liquidity,n,src',
  '2026-11-02,20.0,10.0,,5,recon', '2026-11-03,22.5,12.5,30.0,5,recon', '2026-11-06,25.0,15.0,35.0,6,recon', '2026-11-09,30.0,,,6,fill', '2026-11-10,31.0,50.5,40.0,6,live', 'bad,row,x', ''].join('\n');
const H = parseHistory(csv);
check(H && H.rows.length === 5 && H.categories.join() === 'curve,liquidity', 'parse should keep 5 good rows and the category columns');
check(H.rows[0].cats.liquidity === null && H.rows[1].cats.liquidity === 30 && H.rows[4].src === 'live' && H.rows[4].n === 6, 'parse should read blanks as null, numbers, n and src');
check(parseHistory('') === null && parseHistory('date,composite\n2026-01-01,5') === null && parseHistory('a,b\n1,2\n3,4\n5,6') === null, 'unusable input should give null');

check(weekKey('2026-11-09') === '2026-11-09' && weekKey('2026-11-15') === '2026-11-09' && weekKey('2026-11-08') === '2026-11-02' && weekKey('2026-01-01') === '2025-12-29', 'weekKey should return the Monday');
const W = resample(H.rows, 'W'); check(W.map(r => r.d).join() === '2026-11-06,2026-11-10', 'weekly keeps the last row of each week, got ' + W.map(r => r.d));
const M = resample(H.rows, 'M'); check(M.length === 1 && M[0].d === '2026-11-10' && M[0].c === 31, 'monthly keeps the last row of the month');
const D = resample(H.rows, 'D'); check(D.length === 5 && D !== H.rows, 'daily returns a copy of every row');
check(resample(H.rows, 'W')[resample(H.rows, 'W').length - 1].d === H.rows[H.rows.length - 1].d, 'the newest point must always be the final day');

const long = []; for (let y = 2000; y <= 2026; y++) for (const m of ['03', '09']) long.push({ d: `${y}-${m}-15`, c: 10 + (y % 10) * 5, n: 20, src: 'recon', cats: {} });
check(lastYears(long, 0).length === long.length && lastYears(long, 1).length === 3 && lastYears(long, 10)[0].d >= '2016-', 'lastYears should cut counting back from the final date');
check(autoRes(1) === 'D' && autoRes(5) === 'W' && autoRes(10) === 'W' && autoRes(0) === 'M' && autoRes(30) === 'M', 'autoRes picks day/week/month by range');

// outlook on synthetic data with known answers: 40 days, composite 10 for 20 days then 30 for 19 days then 50 on the final day
const regimes = [{ max: 25, label: 'Calm' }, { max: 45, label: 'Watch' }, { max: 65, label: 'Elevated' }, { max: 101, label: 'Critical' }];
const syn = []; for (let i = 0; i < 40; i++) { const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); syn.push({ d, c: i < 20 ? 10 : i < 39 ? 30 : 50, n: 10 + (i >> 3), src: i === 39 ? 'live' : 'recon', cats: {} }); }
const O = outlook(syn, regimes);
check(O.regime === 'Elevated' && O.now === 50 && O.pctLower === 98 && O.days === 40, 'outlook headline: regime, value, share of lower days (39/40 = 98%)');
check(O.spell.days === 0 && O.spell.since === syn[39].d && !O.spell.fromStart, 'current spell starts on the final day');
check(Math.abs(O.share.find(s => s.label === 'Calm').pct - 50) < 1e-9 && Math.abs(O.share.find(s => s.label === 'Watch').pct - 47.5) < 1e-9 && Math.abs(O.share.reduce((a, s) => a + s.pct, 0) - 100) < 1e-9, 'regime shares add up to 100%');
check(O.coverage.first.n === 10 && O.coverage.last.n === 14 && O.live === syn[39].d, 'coverage and first live day');
check(outlook(syn.slice(0, 10), regimes) === null && outlook(null, regimes) === null, 'too little data gives null');
const calm = syn.slice(0, 20).map(r => ({ ...r })); for (let i = 20; i < 35; i++) calm.push({ ...syn[0], d: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10) }); const OC = outlook(calm, regimes); check(OC.spell.fromStart && OC.spell.days === 34 && OC.regime === 'Calm', 'a regime that spans the whole file is flagged as starting at the beginning');

// the committed file parses, is ascending, and the newest point equals the dashboard's composite
const real = parseHistory(fs.readFileSync(new URL('../data/history/composite_daily.csv', import.meta.url), 'utf8'));
const L = JSON.parse(fs.readFileSync(new URL('../data/indicators/latest.json', import.meta.url), 'utf8'));
check(real && real.rows.length > 9000 && real.rows.every((r, i) => i === 0 || r.d > real.rows[i - 1].d), 'the committed history parses and is strictly ascending');
const genDow = new Date(L.generated).getUTCDay(), lastRow = real.rows[real.rows.length - 1];   // history logs weekdays only: a weekend data run has no row of its own
check(genDow === 0 || genDow === 6 ? lastRow.d >= new Date(Date.parse(L.generated) - 3 * 864e5).toISOString().slice(0, 10) : Math.abs(lastRow.c - L.composite) < 0.11, `latest history row (${real.rows[real.rows.length - 1].c}) must equal latest.json composite (${L.composite})`);
const RO = outlook(real.rows, L.regimes); check(RO && RO.regime === L.regime, 'outlook regime should equal latest.json regime');

// per-indicator series
const ps = parseSeries('date,value\n2026-01-01,1.5\n2026-01-02,2\nbad,x\n2026-01-05,-3\n'); check(ps && ps.length === 3 && ps[2].c === -3, 'parseSeries keeps good rows');
check(parseSeries('') === null && parseSeries('a,b\n1,2\n3,4\n5,6') === null && parseSeries('date,value\n2026-01-01,1') === null, 'parseSeries rejects unusable input');
const mk = (step, n) => Array.from({ length: n }, (_, i) => ({ d: new Date(Date.UTC(2020, 0, 1 + i * step)).toISOString().slice(0, 10), c: i }));
check(nativeRes(mk(1, 80)) === 'D' && nativeRes(mk(7, 80)) === 'W' && nativeRes(mk(31, 80)) === 'M', 'nativeRes from median spacing');
check(allowedRes('D').join() === 'D,W,M' && allowedRes('W').join() === 'W,M' && allowedRes('M').join() === 'M', 'allowedRes never offers finer than native');
const realInd = parseSeries(fs.readFileSync(new URL('../data/history/ind/' + L.indicators[0].id + '.csv', import.meta.url), 'utf8')); check(realInd && realInd.length > 100, 'committed indicator file parses');

// insights: analogues, transitions, contributions
const syn2 = []; for (let i = 0; i < 1500; i++) { const d = new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(0, 10); const c = 20 + 20 * Math.sin(i / 120); syn2.push({ d, c, n: 10, src: 'recon', cats: { a: c, b: c / 2, cc: 50 - c, dd: c + 5 } }); }
const AN = analogues(syn2); check(AN.length >= 3 && AN.every((x, i) => i === 0 || x.dist >= AN[i - 1].dist), 'analogues come closest first');
check(AN.every((x, i) => AN.every((y, j) => i === j || Math.abs(Date.parse(x.d) - Date.parse(y.d)) >= 270 * 864e5)), 'analogues are at least 9 months apart');
check(AN[0].dist < 6 && AN.every(x => x.shared === 4 && x.after.peak12 >= x.after.m3 - 1e-9 || x.after.peak12 >= x.c - 1e-9), 'analogue distances and follow-up are computed');
check(analogues(syn2.slice(0, 100)).length === 0 && analogues(null).length === 0, 'too little history gives no analogues');
const TR = transitions(syn2, regimes, 63); check(TR && TR.n > 100 && Math.abs(TR.share.reduce((a, s) => a + s.pct, 0) - 100) < 1e-9, 'transition shares add up to 100%');
check(transitions(syn2.slice(0, 80), regimes, 63) === null, 'too few samples gives null transitions');
const CO = contributions(syn2, [{ id: 'a', name: 'A', weight: 0.5 }, { id: 'b', name: 'B', weight: 0.5 }], 63);
check(CO && Math.abs(CO.list.reduce((a, x) => a + x.points, 0) - (syn2[syn2.length - 1].cats.a * .5 + syn2[syn2.length - 1].cats.b * .5 - syn2[syn2.length - 64].cats.a * .5 - syn2[syn2.length - 64].cats.b * .5)) < 1e-9, 'contributions add up to the change of the weighted score');
const rAN = analogues(real.rows), rTR = transitions(real.rows, L.regimes, 126), rCO = contributions(real.rows, L.categories.map(c => ({ id: c.id, name: c.name, weight: c.weight })), 63);
check(rAN.length >= 3 && rTR && rCO && rCO.list.length === L.categories.length, 'insights work on the committed history');

// regime spells: a 3-day dip below a boundary must not split a long spell
const sp = []; for (let i = 0; i < 60; i++) sp.push({ d: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), c: i < 20 ? 10 : i < 23 ? 30 : i < 50 ? 10 : 50, cats: {} });
const SP = spells(sp, regimes); check(SP.length === 2 && SP[0].regime === 'Elevated' && SP[0].ongoing && SP[1].regime === 'Calm' && SP[1].days === 50 && SP[1].peak === 30, 'spells fold short dips and report the ongoing one first: ' + JSON.stringify(SP));
check(spells(real.rows, L.regimes).length >= 3, 'real history has several regime spells');

// alerts view helpers
const NOWMS = Date.parse('2026-12-04T12:00:00Z'), ev = [
  { ts: '2026-12-03T21:39', kind: 'quadrant', severity: 'info', title: 'Gold: Dormant / Seed -> Smart Money Stealth', detail: '' },
  { ts: '2026-11-27T01:35', kind: 'quadrant', severity: 'info', trend: 'gold', from: 'Smart Money Stealth', to: 'Dormant / Seed', title: 'Gold: x -> y', detail: '' },
  { ts: '2026-11-01T01:35', kind: 'quadrant', severity: 'info', trend: 'gold', from: 'a', to: 'b', title: 'Gold: a -> b', detail: '' },
  { ts: '2026-12-02T10:00', kind: 'regime', severity: 'warning', title: 'Risk regime rose: Watch -> Elevated', detail: '' }];
const TRS = [{ id: 'gold', name: 'Gold' }];
check(recent(ev, NOWMS, 14).length === 3 && recent(ev, NOWMS, 14)[0].ts.startsWith('2026-12-03'), 'recent keeps the window and sorts newest first');
check(trendOf(ev[0], TRS).id === 'gold' && trendOf(ev[0], TRS).to === 'Smart Money Stealth' && trendOf(ev[1], TRS).from === 'Smart Money Stealth' && trendOf(ev[3], TRS) === null, 'trendOf reads fields, falls back to the title, ignores non-trend events');
check(flips(ev, NOWMS, 30, TRS).gold === 2, 'flips counts trend moves inside the window only');
check(filterWatched(ev, ['gold'], TRS, true).length === 4 && filterWatched(ev, ['other'], TRS, true).length === 1 && filterWatched(ev, [], TRS, false).length === 4, 'watched filter keeps non-trend events');
check(byDay(recent(ev, NOWMS, 14)).map(g => g[0]).join() === '2026-12-03,2026-12-02,2026-11-27', 'byDay groups newest first');

// ---- source reliability (trendsData.reliability) ----
{
  const { reliability } = await import('../js/trendsData.js');
  const csv = ['date,source,ok,fail,state', '2026-11-01,hn,5,0,live', '2026-12-10,hn,5,0,live', '2026-12-10,formd,0,4,failed', '2026-12-11,formd,0,4,failed', '2026-12-11,hn,0,5,failed', '2026-12-12,hn,3,2,partial'].join('\n');
  const r = reliability(csv, 30);
  check(JSON.stringify(r.hn) === JSON.stringify({ worked: 2, days: 3 }), 'reliability: window and worked days');          // 2026-11-01 is outside the 30-day window
  check(JSON.stringify(r.formd) === JSON.stringify({ worked: 0, days: 2 }), 'reliability: a source that always fails');
  check(Object.keys(reliability('', 30)).length === 0 && Object.keys(reliability('junk\nx,y', 30)).length === 0, 'reliability: empty or junk input gives nothing');
}

// ---- lead line and breadth ----
{
  const { leadLine, breadthStats } = await import('../js/insights.js');
  const ls = o => leadLine({ covered: 9, hit: 6, window_rate: .38, precision: .27, base_rate: .12, warn_days: 100, ...o });
  check(ls({ covered: 3, hit: 3 }) === null && ls({ window_rate: null }) === null, 'leadLine: too few rises, or no chance level, gives nothing');
  check(/before 6 of 9 past rises to Elevated \(67%\); any 6-month stretch had a warning 38%/.test(ls({})) && /27% of the time, against 12% for any day: better than chance/.test(ls({})), 'leadLine: hits and follow-through are shown next to chance');
  check(/about the same as chance/.test(ls({ precision: .13 })) && /worse than chance/.test(ls({ precision: 0 })), 'leadLine: no credit without a clear gap');
  check(!/After a warning day/.test(ls({ precision: null })), 'leadLine: no follow-through claim without settled warnings');
  const lines = ['date,warn,red,n']; for (let i = 0; i < 400; i++) lines.push(`2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')},${i === 399 ? 6 : i % 4},0,20`);
  const B = breadthStats(lines.join('\n'));
  check(B && B.today.warn === 6 && B.today.n === 20 && B.pctBelow === 100 && B.peak.warn === 6, 'breadthStats: today, percentile and peak');
  check(breadthStats('') === null && breadthStats('date,warn,red,n\n2025-01-01,1,0,20') === null, 'breadthStats: empty or too short gives null');
  const real = breadthStats(fs.readFileSync(new URL('../data/history/breadth_daily.csv', import.meta.url), 'utf8'));
  check(real && real.today.n >= 20 && real.today.warn <= real.today.n && real.pctBelow >= 0 && real.pctBelow <= 100, 'the committed breadth file parses');
  const lt = JSON.parse(fs.readFileSync(new URL('../data/history/lead_times.json', import.meta.url), 'utf8'));
  check(lt.episodes.length >= 5 && Object.values(lt.indicators).every(v => v.hit <= v.covered), 'lead_times.json: episodes present and hits never exceed covered');
}

// ---- as first published vs revised ----
{
  const { asofStats } = await import('../js/insights.js');
  const regimes = [{ max: 25, label: 'Calm' }, { max: 45, label: 'Watch' }, { max: 65, label: 'Elevated' }, { max: 101, label: 'Critical' }];
  const L = ['date,asof,known,revised,n_vint']; for (let i = 0; i < 20; i++) L.push(`2012-${String(1 + (i % 12)).padStart(2, '0')}-28,${30 + i},${31 + i},${30 + i - (i === 7 ? 6 : 1)},${i === 3 ? 0 : 2}`);
  const A = asofStats(L.join('\n'), regimes);
  check(A && A.n === 19 && Math.abs(A.max.asof - A.max.revised) === 6 && A.worst.length === 5 && A.worst[0].d === L[8].split(',')[0], 'asofStats: months without a vintage are left out and the largest gap comes first');
  check(Math.abs(A.meanRevision - 1) < 1e-9 && Math.abs(A.meanTiming - (18 * 2 + 7) / 19) < 1e-9 && A.regimeDiff >= 1, 'asofStats: revision and timing effects are separated');
  check(asofStats('', regimes) === null && asofStats('date,asof,known,revised,n_vint\n2012-01-31,30,30,29,2', regimes) === null, 'asofStats: too little data gives null');
  const p = new URL('../data/history/composite_asof.csv', import.meta.url);
  if (fs.existsSync(p)) { const R = asofStats(fs.readFileSync(p, 'utf8'), regimes); check(R && R.n > 100 && R.meanAbs >= 0 && R.meanAbs < 15, 'the committed as-of file parses and the typical gap is sane'); }
}

{ // weekly summary: direction, regime change, the areas behind it, and too little history
  const regs = [{ max: 25, label: 'Calm' }, { max: 45, label: 'Watch' }, { max: 101, label: 'Elevated' }], cats = [{ id: 'a', name: 'A', weight: .5 }, { id: 'b', name: 'B', weight: .5 }];
  const row = (n, a, b) => ({ d: `2026-12-0${n}`, c: (a + b) / 2, cats: { a, b } }), up = [row(1, 20, 20), row(2, 20, 20), row(3, 20, 20), row(4, 20, 20), row(5, 20, 20), row(6, 50, 16)];
  const w = weekSummary(up, cats, regs);
  check(w.dir === 'up' && w.from === 20 && w.to === 33 && w.wasRegime === 'Calm' && w.regime === 'Watch' && w.up[0].id === 'a' && w.down[0].id === 'b' && w.since === '2026-12-01', 'week summary ' + JSON.stringify(w));
  check(weekSummary(up.slice(0, 5), cats, regs) === null && weekSummary([row(0, 20, 20), ...up.slice(0, 5)], cats, regs).dir === 'flat', 'week summary: too short, or flat');
}

{ // plain-language layer: every indicator and every working page is explained, and alert titles lose the arrow notation
  const ids = JSON.parse(fs.readFileSync(new URL('../config/indicators.json', import.meta.url), 'utf8')).indicators.map(i => i.id);
  check(ids.every(i => PLAIN[i]) && Object.keys(PLAIN).every(i => ids.includes(i)), 'plain.js must have exactly one sentence per configured indicator: ' + ids.filter(i => !PLAIN[i]).join(', '));
  check(Object.keys(PAGES).every(p => ['learn', 'about', 'start'].includes(p) || (GUIDE[p] || []).length === 3), 'every page except the docs needs a three-part guide');
  const e = plainEvent({ kind: 'quadrant', title: 'Gold: Dormant / Seed -> Smart Money Stealth', detail: 'x' });
  check(e.title === 'Gold is now Smart Money Stealth' && /^Money is moving in.*Was Dormant \/ Seed\.$/.test(e.detail), 'plain event ' + JSON.stringify(e));
  check(plainEvent({ kind: 'regime', title: 'Risk regime rose: Watch -> Elevated' }).title === 'Risk regime rose: from Watch to Elevated', 'plain regime event');
}

{ // market map: the areas' points add up to the composite the site shows
  const L = JSON.parse(fs.readFileSync(new URL('../data/indicators/latest.json', import.meta.url), 'utf8')), P = pointsOf(L), sum = P.reduce((s, c) => s + c.points, 0);
  check(Math.abs(sum - L.composite) < 0.2, `area points should add up to the composite: ${sum} vs ${L.composite}`);
  check(P.every(c => Math.abs(c.items.reduce((s, x) => s + x.points, 0) - c.points) < 1e-9), 'indicator points should add up to their area');
  const M = JSON.parse(fs.readFileSync(new URL('../config/market_map.json', import.meta.url), 'utf8')), ids = L.indicators.map(i => i.id);
  check(M.groups.every(g => g.items.every(i => (i.feeds || []).every(f => ids.includes(f)))), 'market map feeds must name real indicators');
}
{ // monthly sentence
  check(describe({ spx: -5.04, score_chg: 6.2, mover: 'vol' }, { vol: 'market swings' }) === 'US shares fell 5.0%, and the stress score rose 6 points, mostly because of market swings.', 'monthly sentence: ' + describe({ spx: -5.04, score_chg: 6.2, mover: 'vol' }, { vol: 'market swings' }));
  check(describe({ spx: .2, score_chg: 1 }) === 'US shares ended the month little changed, and the stress score hardly moved.' && describe({ spx: null, score_chg: null }) === 'The stress score hardly moved.' && describe(null) === '', 'monthly sentence edge cases');
}
{ // health banner: a core source must have failed on two logged days
  const st = { arxiv: { state: 'failed' }, hn: { state: 'live' }, gdelt: { state: 'failed' } }, log = s => `date,source,ok,fail,state\n2026-12-01,arxiv,0,4,failed\n2026-12-02,arxiv,4,0,${s}\n2026-12-03,arxiv,0,4,failed`;
  check(persistentFailures(st, log('live'), '2026-12-03').length === 0, 'one bad day must not raise the banner');
  check(persistentFailures(st, log('failed'), '2026-12-03').join() === 'arxiv', 'two bad days must raise it, optional sources never');
  check(persistentFailures(st, '', '2026-12-03').join() === 'arxiv', 'without a log a failure is reported');
}

if (fail.length) { console.error('history tests FAILED:\n - ' + fail.join('\n - ')); process.exit(1); }
console.log('history tests ok: parse, week and month resampling, ranges, outlook statistics, committed file agrees with latest.json');
