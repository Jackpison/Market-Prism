import { $, esc, num } from '../util.js';
import { loadTrends } from '../trendsData.js';
export async function initTicker() {
  const d = await loadTrends(); const bar = $('#tickerbar'); if (!d || !(d.ticker || []).length) return;
  const item = t => { const c = t.chg * 100, cls = c > 0.005 ? 'up' : c < -0.005 ? 'dn' : ''; return `<span class="tk" data-sym="${esc(t.sym)}"><b>${esc(t.name)}</b> <span class="tk-p">${num(t.last, t.last >= 1000 ? 0 : 2)}</span> <i class="${cls}">${c > 0 ? '+' : ''}${num(c, 2)}%</i> <small class="tk-c">${LIVE[t.sym] ? 'delayed' : 'close'}</small></span>`; };
  const html = d.ticker.map(item).join('');
  bar.innerHTML = `<div class="tk-track" tabindex="0" role="region" aria-label="Market prices ticker"><div class="tk-set">${html}</div><div class="tk-set" aria-hidden="true">${html}</div></div><span class="tk-asof" title="Prices refresh every 6 hours; crypto updates live">as of ${esc(d.generated.replace('T', ' '))} UTC</span>`; bar.hidden = false;
  live(bar, d.ticker);
}

// Crypto trades around the clock, so a price from the last data run can be hours old. Bitcoin and Ether are refreshed in the browser from
// Coinbase's public spot endpoint; every other price stays the last daily close. Any failure leaves the data-run price in place.
var LIVE = { 'BTC-USD': 'BTC-USD', 'ETH-USD': 'ETH-USD' };
function live(bar, ticker) {
  const items = ticker.filter(t => LIVE[t.sym] && isFinite(t.last) && isFinite(t.chg) && 1 + t.chg > 0);
  if (!items.length || typeof fetch !== 'function') return;
  const tick = async () => {
    if (document.hidden) return;
    await Promise.all(items.map(async t => {
      try {
        const r = await fetch('https://api.coinbase.com/v2/prices/' + LIVE[t.sym] + '/spot'); if (!r.ok) return;
        const px = parseFloat(((await r.json()).data || {}).amount); if (!(px > 0)) return;
        const prev = t.last / (1 + t.chg), c = (px / prev - 1) * 100, cls = c > 0.005 ? 'up' : c < -0.005 ? 'dn' : '';   // change since the previous daily close
        bar.querySelectorAll(`.tk[data-sym="${t.sym}"]`).forEach(el => {
          const pe = el.querySelector('.tk-p'), ce = el.querySelector('i'); if (!pe || !ce) return;
          const lab = el.querySelector('.tk-c'); if (lab) lab.textContent = 'live';
          pe.textContent = num(px, px >= 1000 ? 0 : 2); ce.className = cls; ce.textContent = (c > 0 ? '+' : '') + num(c, 2) + '%'; el.classList.add('is-live'); el.title = 'Live spot price from Coinbase, change since the previous daily close';
        });
      } catch (e) { /* offline or blocked: keep the data-run price */ }
    }));
  };
  tick(); setInterval(tick, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}
