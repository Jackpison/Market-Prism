import { getJSON, esc } from './util.js';
let _p = null, _h = null;
export const loadTrends = () => _p || (_p = getJSON('data/macro_data.json').catch(() => null));
export const loadHistory = () => _h || (_h = getJSON('data/trends_history.json').catch(() => []));
export const SECTORS = ['Equities', 'Commodities', 'Crypto/DeFi', 'Private VC'];
export const HORIZONS = ['1-30 Days', '3-12 Months', '1-5 Years'];
export const SECTOR_COLOR = { 'Equities': '#6d8bff', 'Commodities': '#ffb84d', 'Crypto/DeFi': '#b78cff', 'Private VC': '#3ddc97' };
export const QUAD_CLASS = { 'Smart Money Stealth': 'q-stealth', 'Mainstream Trend': 'q-main', 'Retail Hype / Bubble': 'q-hype', 'Dormant / Seed': 'q-dormant' };
export const NO_DATA = 'No trend data yet. Open the repo <b>Actions</b> tab, choose <b>Data · trend signals</b> and press <b>Run workflow</b>; refresh after about 3 minutes.';
const SRC_LABEL = { hn: 'Hacker News', reddit: 'Reddit', github: 'GitHub new repos', arxiv: 'arXiv papers', wiki: 'Wikipedia pageviews', gdelt: 'GDELT news', sec: 'SEC filings', formd: 'SEC Form D', yahoo_chart: 'Yahoo price bars', yahoo_bench: 'Yahoo history (benchmarks)', yahoo_crumb: 'Yahoo session', options: 'Options skew', inst13f: '13F holders', yc: 'Y Combinator', defillama_tvl: 'DefiLlama TVL', defillama_chains: 'DefiLlama chains', defillama_chain: 'DefiLlama chain history', defillama_stable: 'DefiLlama stablecoins', defillama_stable_top: 'DefiLlama top stablecoins', defillama_dex: 'DefiLlama DEX', wiki_article: 'Wikipedia (articles)', gdelt_tone: 'GDELT tone' };
/** Sources that are optional or known to be blocked from cloud runners. Their failure lowers one narrative component but never triggers the site-wide data-health banner. */
export const OPTIONAL_SRC = new Set(['gdelt', 'gdelt_tone', 'reddit', 'formd', 'sec']);
export const isCore = k => !OPTIONAL_SRC.has(k);
let _sl = null;
export const loadSourceLog = () => _sl || (_sl = fetch('data/history/sources_log.csv').then(r => r.ok ? r.text() : '').catch(() => ''));
/** Per source: days with at least one successful fetch out of days logged, over the last `days` calendar days. A day counts as worked when ok > 0. Pure; '' or garbage gives {}. */
export function reliability(csv, days = 30) {
  const rows = String(csv || '').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(c => c.length >= 4 && /^\d{4}-\d{2}-\d{2}$/.test(c[0]));
  if (!rows.length) return {};
  const last = rows.reduce((m, c) => c[0] > m ? c[0] : m, '');
  const cut = new Date(Date.parse(last + 'T00:00:00Z') - (days - 1) * 864e5).toISOString().slice(0, 10);
  const out = {};
  for (const [d, src, ok] of rows) {
    if (d < cut) continue;
    const o = out[src] || (out[src] = { worked: 0, days: 0 }); o.days++; if (+ok > 0) o.worked++;
  }
  return out;
}
export function statusTable(doc, rel = {}) {
  const rows = Object.entries(doc.status || {}).map(([k, v]) => `<tr><td>${esc(SRC_LABEL[k] || k)}${OPTIONAL_SRC.has(k) ? ' <span class="muted small" title="Optional: rate-limited or blocked from cloud runners. Its failure does not raise the data-health banner.">(optional)</span>' : ''}</td><td><span class="pill st-${v.state}">${v.state}</span></td><td class="n">${v.ok}</td><td class="n">${v.fail}</td><td class="n">${rel[k] ? rel[k].worked + ' of ' + rel[k].days : '–'}</td><td class="muted small">${esc((v.errors || [])[0] || '')}</td></tr>`).join('');
  return `<div class="tw"><table class="matrix"><thead><tr><th>Source</th><th>State</th><th class="n">OK</th><th class="n">Failed</th><th class="n" title="Days with at least one successful fetch, of days logged in the last 30">30 days</th><th>Last error</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
