import { $, esc, getJSON, onTab } from '../util.js';
import { loadTrends, loadSourceLog, reliability, statusTable, isCore } from '../trendsData.js';
// Data & sources: how each trend source did in the latest run, and how recent every indicator's reading is.
let loaded = false;
const FREQ = { D: 'Daily', W: 'Weekly', M: 'Monthly', Q: 'Quarterly' };
export const freqName = f => FREQ[String(f || '')[0]?.toUpperCase()] || String(f || 'n/a');
async function load() {
  if (loaded) return; loaded = true;
  const [T, log, L] = await Promise.all([loadTrends().catch(() => null), loadSourceLog(), getJSON('data/indicators/latest.json').catch(() => null)]);
  const box = document.createElement('div'); box.id = 'srcHealth'; box.className = 'panel'; let h = '<h2>Source health</h2>';
  if (T && T.status) {
    const core = Object.entries(T.status).filter(([k]) => isCore(k)), up = core.filter(([, v]) => v.ok > 0).length;
    h += `<p class="src-sum"><span><b>${up} of ${core.length}</b> core sources reporting</span><span>Latest trend run: <b>${esc(T.generated.replace('T', ' '))}</b></span></p><p class="muted small">Optional sources are often limited or refused, and the scores work without them. "30 days" counts the days on which a source returned something.</p>${statusTable(T, reliability(log))}`;
  } else h += '<p class="muted">No trend run could be loaded.</p>';
  if (L && L.indicators) h += `<h3>How recent each indicator is</h3><p class="muted small">Monthly and quarterly figures are published weeks after the period they describe, so an older date is normal for them.</p><div class="tw"><table class="matrix"><thead><tr><th>Indicator</th><th>Published</th><th>Latest reading</th><th>State</th></tr></thead><tbody>${L.indicators.map(i => `<tr><td><a href="#radar/${esc(i.id)}">${esc(i.name)}</a></td><td>${esc(freqName(i.freq))}</td><td>${esc(i.asof || 'n/a')}</td><td>${(i.flags || []).some(f => /^stale/.test(f)) || i.value == null ? '<span class="pill st-failed">later than usual</span>' : 'up to date'}</td></tr>`).join('')}</tbody></table></div>`;
  box.innerHTML = h; $('#view-about').prepend(box);
}
export function initSources() { onTab('about', load); }
