// Watchlist: indicator ids the visitor pins. Stored in localStorage only (never sent anywhere); every call tolerates blocked storage.
const KEY = 'mt-watch';
let mem = null;
export function getWatch() {
  if (mem) return mem;
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); mem = Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch (e) { mem = []; }
  return mem;
}
export const isWatched = id => getWatch().includes(id);
export function toggleWatch(id) {
  const w = getWatch(), i = w.indexOf(id);
  if (i >= 0) w.splice(i, 1); else w.push(id);
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (e) { /* storage blocked: the list still works for this visit */ }
  document.dispatchEvent(new CustomEvent('watchchange', { detail: { id, on: i < 0 } }));
  return i < 0;
}

// Trend watchlist: narrative trend ids the visitor follows. Same rules: browser-only storage, tolerant of blocked storage.
const TKEY = 'mt-watch-trends';
let tmem = null;
export function getTrendWatch() {
  if (tmem) return tmem;
  try { const v = JSON.parse(localStorage.getItem(TKEY) || '[]'); tmem = Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch (e) { tmem = []; }
  return tmem;
}
export const isTrendWatched = id => getTrendWatch().includes(id);
export function toggleTrendWatch(id) {
  const w = getTrendWatch(), i = w.indexOf(id);
  if (i >= 0) w.splice(i, 1); else w.push(id);
  try { localStorage.setItem(TKEY, JSON.stringify(w)); } catch (e) { /* storage blocked: works for this visit only */ }
  document.dispatchEvent(new CustomEvent('trendwatchchange', { detail: { id, on: i < 0 } }));
  return i < 0;
}
