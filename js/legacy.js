'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const LABELS = {sp500:'S&P 500',nasdaq_composite:'Nasdaq Composite',dow_jones_yahoo:'Dow Jones (Yahoo)',
  fed_funds_rate:'Fed funds rate (%)',cpi_all_items:'CPI, all items',unemployment_rate:'Unemployment rate (%)',treasury_10y:'10-year Treasury yield (%)',
  wti_oil:'WTI crude oil ($)',industrial_production:'Industrial production',gold_futures:'Gold futures ($)',bitcoin_usd:'Bitcoin (USD)'};
// [file, short title, one-line description, slug for #learn/<slug>, group, icon]
const DOCS = [
  ['docs/00-guide.md','How to use this site','Quick start, page tour, features, glossary','guide','Start here','compass'],
  ['docs/09-methodology.md','Methodology and limits','How levels are set, and what to doubt','methodology','Start here','scale'],
  ['docs/04-indicator-framework.md','The indicators','Every sign, what it means and its levels','indicators','Understand the signals','gauge'],
  ['docs/05-transmission-channels.md','How a shock spreads','From one market to the wider economy','channels','Understand the signals','network'],
  ['docs/06-impact-horizons.md','Impact by horizon','What matters after 1, 5, 10 and 20 years','horizons','Understand the signals','clock'],
  ['docs/02-signals-checklist.md','Signals checklist','Is a trend early or late? Tick and see','checklist','Understand the signals','circle-check'],
  ['docs/08-backtest.md','Backtest: track record','Did the signs work before?','backtest','Evidence and history','history'],
  ['docs/07-narrative-engine.md','How trends are scored','Measuring attention and money','narratives','Evidence and history','radio'],
  ['docs/01-cycle-frameworks.md','Cycle frameworks','Five ideas about booms and busts','cycles','Evidence and history','waves'],
  ['docs/03-case-studies.md','Case studies','Eight booms and what remained','cases','Evidence and history','building-2']];
// Quick links shown under the guide's title: [hash, label, icon]
const GUIDE_LINKS = [['#overview','Overview','layout-dashboard'],['#radar','Radar','radar'],['#stress','Stress test','sliders-horizontal'],['#narratives','Narratives','radio']];
const S = {years:[], monthIdx:[], months:{}, tags:new Set(), q:'', minImpact:0, decade:0, sel:null, series:[], cache:{}, recession:null};

/* ---------- tiny markdown renderer ---------- */
const SITE = 'https://jackpison.github.io/Market-Prism/#';   // links to the site itself become in-page links; on GitHub the same text opens the live page
function md(src){
  const L = src.replace(/\r/g,'').split('\n'), out = [], seen = new Set(); let i = 0;
  const inl = s => esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g,'$1<em>$2</em>').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,(m,t,u)=>u.startsWith(SITE)?`<a href="${u.slice(SITE.length-1)}">${t}</a>`:`<a href="${u}" target="_blank" rel="noopener">${t}</a>`);
  const li = /^\s*([-*]|\d+\.)\s+/;
  while (i < L.length) {
    const l = L[i]; let m;
    if (/^```/.test(l)) { const b=[]; i++; while(i<L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push('<pre><code>'+esc(b.join('\n'))+'</code></pre>'); continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { const n=m[1].length+1; const id=m[2].toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'section'; let k=id, c=2; while(seen.has(k)) k=id+'-'+c++; seen.add(k); out.push(`<h${n} id="doc-${k}">${inl(m[2])}</h${n}>`); i++; continue; }
    if (/^\|/.test(l) && /^\|?\s*:?-{2,}/.test(L[i+1]||'')) {
      const row = r => r.replace(/^\||\|$/g,'').split('|').map(c=>c.trim()); const h=row(l); i+=2; const rows=[];
      while(i<L.length && /^\|/.test(L[i])) rows.push(row(L[i++]));
      const lab = h.map(c=>esc(c.replace(/[*`]/g,'')));
      out.push(`<div class="tw${h.length>2?' stack':''}${h.length>4?' many':''}"><table><thead><tr>`+h.map(c=>`<th>${inl(c)}</th>`).join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,k)=>`<td data-label="${lab[k]||''}">${inl(c)}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>'); continue; }
    if (/^>\s?/.test(l)) { const b=[]; while(i<L.length && /^>\s?/.test(L[i])) b.push(L[i++].replace(/^>\s?/,'')); out.push('<blockquote>'+inl(b.join(' '))+'</blockquote>'); continue; }
    if (li.test(l)) { const ord=/^\s*\d+\./.test(l), items=[]; while(i<L.length && li.test(L[i])) items.push(L[i++].replace(li,''));
      out.push((ord?'<ol>':'<ul>')+items.map(t=>{const c=t.match(/^\[( |x)\]\s+(.*)/); return c?`<li class="chk"><label><input type="checkbox" ${c[1]==='x'?'checked':''}><span>${inl(c[2])}</span></label></li>`:`<li>${inl(t)}</li>`}).join('')+(ord?'</ol>':'</ul>')); continue; }
    if (/^---+$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (!l.trim()) { i++; continue; }
    const p=[]; while(i<L.length && L[i].trim() && !/^(#{1,4}\s|\||>|```)/.test(L[i]) && !li.test(L[i])) p.push(L[i++]);
    if (!p.length) p.push(L[i++]);
    out.push('<p>'+inl(p.join(' '))+'</p>');
  }
  return out.join('\n');
}

/* ---------- tooltip ---------- */
const tip = $('#tip');
function showTip(html, ev){ tip.innerHTML = html; tip.hidden = false; const w = tip.offsetWidth, x = Math.min(ev.clientX + 14, innerWidth - w - 10); tip.style.left = Math.max(8, x) + 'px'; tip.style.top = (ev.clientY + 16) + 'px'; }
function hideTip(){ tip.hidden = true; }

/* ---------- data ---------- */
async function getJSON(p){ const r = await fetch(p); if(!r.ok) throw new Error(p+' '+r.status); return r.json(); }
async function init(){
  try { S.years = await getJSON('data/yearly/overview.json'); }
  catch(e){ $('#stats').innerHTML = '<div class="notice" style="grid-column:1/-1">Could not load data. If you opened this file directly, serve it instead: <code>python3 -m http.server</code> then open http://localhost:8000</div>'; return; }
  try { S.monthIdx = (await getJSON('data/monthly/index.json')).years; } catch(e){ S.monthIdx = []; }
  try { S.series = (await getJSON('data/market/index.json')).series; } catch(e){ S.series = []; }
  buildControls(); drawStats(); drawBars(); drawList(); selectYear((S.years.filter(y=>y.impact>0).pop() || S.years[0]).year, true);
  buildMarkets(); buildLearn(); buildAbout();
  route();
}

function drawStats(){
  const n = S.years.length, avg = (S.years.filter(y=>y.impact>0).reduce((a,y)=>a+y.impact,0) / S.years.filter(y=>y.impact>0).length).toFixed(1);
  const hi = S.years.filter(y=>y.impact===5).length;
  $('#stats').innerHTML = [[n,'years covered'],[S.monthIdx.length,'years with monthly detail'],[hi,'impact-5 years'],[S.series.length,'market series loaded']]
    .map(([a,b])=>`<div class="stat"><b>${a}</b><span>${b}</span></div>`).join('');
}

/* ---------- timeline ---------- */
function matches(y){
  if (y.impact < S.minImpact) return false;
  if (S.decade && Math.floor(y.year/10)*10 !== S.decade) return false;
  if (S.tags.size && !y.tags.some(t=>S.tags.has(t))) return false;
  if (S.q) { const h = (y.year+' '+y.headline+' '+y.regime+' '+y.tags.join(' ')+' '+(y.summary||'')).toLowerCase(); if (!h.includes(S.q)) return false; }
  return true;
}
function buildControls(){
  const decades = [...new Set(S.years.map(y=>Math.floor(y.year/10)*10))];
  $('#decade').innerHTML = '<option value="">All</option>' + decades.map(d=>`<option value="${d}">${d}s</option>`).join('');
  const freq = {}; S.years.forEach(y=>y.tags.forEach(t=>freq[t]=(freq[t]||0)+1));
  const top = Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,22).map(e=>e[0]);
  const SHOWN = 8; let chipsOpen = false;
  const drawChips = () => { $('#chips').innerHTML = top.map((t,i)=>`<button type="button" class="chip${S.tags.has(t)?' on':''}" data-tag="${esc(t)}" aria-pressed="${S.tags.has(t)}"${!chipsOpen && i>=SHOWN && !S.tags.has(t) ? ' hidden' : ''}>${esc(t)}</button>`).join('')
    + `<button type="button" class="chip chip-more" data-more aria-expanded="${chipsOpen}">${chipsOpen ? 'Fewer topics' : 'More topics (' + (top.length-SHOWN) + ')'}</button>`; };
  drawChips();
  $('#chips').onclick = e => { const m = e.target.closest('[data-more]'); if (m){ chipsOpen = !chipsOpen; drawChips(); return; }
    const t = e.target.dataset.tag; if(!t) return; S.tags.has(t) ? S.tags.delete(t) : S.tags.add(t); drawChips(); refresh(); };
  $('#q').oninput = e => { S.q = e.target.value.trim().toLowerCase(); refresh(); };
  $('#minImpact').onchange = e => { S.minImpact = +e.target.value; refresh(); };
  $('#decade').onchange = e => { S.decade = +e.target.value || 0; refresh(); };
  $('#reset').onclick = () => { S.tags.clear(); S.q=''; S.minImpact=0; S.decade=0; $('#q').value=''; $('#minImpact').value=0; $('#decade').value=''; drawChips(); refresh(); };
}
function refresh(){ drawBars(); drawList(); }
function drawBars(){
  const svg = $('#bars'), W = Math.max(300, Math.round(svg.clientWidth || 1010)), gap = W < 600 ? 20 : 10, H = 190, base = H - 22, step = W / S.years.length;
  let h = '';
  S.years.forEach((y,i)=>{
    const bh = Math.max(y.impact/5*(base-14), 3), x = i*step;
    h += `<rect class="bar i${y.impact}${matches(y)?'':' dim'}${S.sel===y.year?' sel':''}" data-year="${y.year}" x="${x+.5}" y="${base-bh}" width="${Math.max(1.5,step-1.5)}" height="${bh}" rx="1.5"></rect>`;
    if (y.year % gap === 0) h += `<line class="axis" x1="${x+step/2}" x2="${x+step/2}" y1="${base}" y2="${base+4}"/><text class="axis" x="${x+step/2}" y="${H-6}" text-anchor="middle" fill="currentColor" style="font-size:11px;fill:var(--muted)">${y.year}</text>`;
  });
  h += `<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line)"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = h;
  svg.onclick = e => { const y = e.target.dataset?.year; if (y) selectYear(+y); };
  svg.onmousemove = e => { const y = e.target.dataset?.year; if (!y) return hideTip(); const r = S.years.find(v=>v.year==y); showTip(`<b>${r.year}</b> (impact ${r.impact})<br>${esc(r.regime)}`, e); };
  svg.onmouseleave = hideTip;
}
function drawList(){
  const f = S.years.filter(matches).reverse();   // newest first
  $('#count').textContent = `(${f.length})`;
  $('#list').innerHTML = f.length ? f.map(y=>`<div class="row${S.sel===y.year?' sel':''}" data-year="${y.year}"><b>${y.year}</b><span>${esc(y.headline.length>110?y.headline.slice(0,108)+'...':y.headline)}</span><em>${y.impact?'impact '+y.impact:'n/a'}</em></div>`).join('') : '<p class="muted">No years match the filters.</p>';
  $('#list').onclick = e => { const r = e.target.closest('.row'); if (r) selectYear(+r.dataset.year); };
}
const YSTAT = [['sp500_return_pct','S&P 500','%',1],['nasdaq_return_pct','Nasdaq','%',1],['gold_return_pct','Gold','%',1],['cpi_inflation_pct','CPI inflation','%',1],
  ['unemployment_avg_pct','Unemployment (avg)','%',0],['fed_funds_end_pct','Fed funds (Dec)','%',0],['treasury_10y_end_pct','10Y yield (Dec)','%',0],['wti_avg_usd','WTI oil (avg)','$',0]];
function yearStats(y){
  const m = y.metrics; if (!m) return '';
  const cells = YSTAT.filter(r => m[r[0]] != null).map(([k,l,u,signed]) => { if (!y.impact) l = l.replace('(Dec)','(latest)').replace('CPI inflation','CPI, year to date'); const v = m[k], t = u==='$' ? '$'+v.toFixed(0) : (signed && v>0 ? '+' : '')+v.toFixed(1)+'%', c = signed ? (v>0?' pos':v<0?' neg':'') : '';
    return `<div class="ys"><small>${l}</small><b class="${c.trim()}">${t}</b></div>`; });
  if (m.recession_months) cells.push(`<div class="ys"><small>US recession</small><b>${m.recession_months} mo</b></div>`);
  return cells.length ? `<div class="ystats" aria-label="Key numbers for ${y.year}">${cells.join('')}</div>` : '';
}
function selectYear(year, silent){
  S.sel = year; const y = S.years.find(v=>v.year===year); if (!y) return;
  const hasM = S.monthIdx.includes(year);
  $('#detail').innerHTML = `<h2>${y.year}</h2><p><span class="badge i${y.impact}">${y.impact?'Impact '+y.impact:'Not rated'}</span><b>${esc(y.regime)}</b></p>
    <p class="y-head">${esc(y.headline)}</p>
    ${y.summary ? `<p class="y-sum">${esc(y.summary)}</p>` : ''}
    ${yearStats(y)}
    <div class="tags">${y.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div>
    <p class="muted small">Confidence: ${esc(y.confidence)}. Figures in the grid are computed from this site's market data (calendar-year change; monthly averages for rates), the narrative is curated: verify specifics against primary sources.</p>
    <div class="controls">${hasM?`<button class="ghost" id="goMonths">View month by month</button>`:'<span class="muted">Monthly detail for this year not written yet.</span>'}
    <button class="ghost" id="goMarkets">See on market chart</button></div>`;
  if (hasM) $('#goMonths').onclick = () => { location.hash = '#months/' + year; };
  $('#goMarkets').onclick = () => { $('#from').value = Math.max(1900, year-5); $('#to').value = Math.min(2030, year+5); location.hash = '#markets'; plot(); };
  drawBars(); drawList();
  if (!silent) $$('#list .row.sel')[0]?.scrollIntoView({block:'nearest'});
}

/* ---------- markets ---------- */
async function loadSeries(name){
  if (S.cache[name]) return S.cache[name];
  const r = await fetch(`data/market/${name}.csv`); if (!r.ok) throw new Error('missing');
  const lines = (await r.text()).trim().split(/\r?\n/), head = lines[0].split(',').map(s=>s.trim().toLowerCase());
  let ci = head.indexOf('close'); if (ci < 0) ci = 1; const pts = [];
  for (let i=1;i<lines.length;i++){ const c = lines[i].split(','), v = parseFloat(c[ci]), t = Date.parse(c[0]); if (isFinite(v) && !isNaN(t)) pts.push([t,v]); }
  return S.cache[name] = pts;
}
function buildMarkets(){
  const sel = $('#series');
  if (!S.series.length){
    sel.innerHTML = '<option>No data yet</option>';
    $('#mkMsg').innerHTML = 'No market data downloaded yet. On GitHub open the <b>Actions</b> tab, choose <b>Fetch market data</b> and press <b>Run workflow</b>. After about a minute, refresh this page.';
    $('#line').innerHTML = ''; return;
  }
  sel.innerHTML = S.series.map(n=>`<option value="${esc(n)}">${esc(LABELS[n]||n)}</option>`).join('');
  ['#from','#to','#log','#evt','#rec'].forEach(id=>$(id).onchange = plot);
  // choosing another series snaps the range to the years that series actually covers, so the chart never opens mostly empty
  $('#series').onchange = async () => { try { const pts = await loadSeries($('#series').value); if (pts.length){ $('#from').value = new Date(pts[0][0]).getUTCFullYear(); $('#to').value = new Date(pts[pts.length-1][0]).getUTCFullYear(); } } catch(e){} plot(); };
  if (S.series.includes('recession_flag')) loadSeries('recession_flag').then(p=>{ S.recession = p; plot(); }).catch(()=>{});
  const first = S.series.includes('sp500') ? 'sp500' : S.series[0]; sel.value = first; sel.onchange();
}
async function plot(){
  const svg = $('#line'); if (!S.series.length) return;
  const name = $('#series').value; let pts;
  try { pts = await loadSeries(name); } catch(e){ $('#mkMsg').textContent = 'Could not load '+name+'.'; return; }
  $('#mkMsg').textContent = '';
  const y0 = +$('#from').value || 1900, y1 = +$('#to').value || 2030, t0 = Date.UTC(y0,0,1), t1 = Date.UTC(y1+1,0,1);
  pts = pts.filter(p=>p[0]>=t0 && p[0]<t1); if (pts.length < 2){ svg.innerHTML=''; $('#mkMsg').textContent='No data in this range for this series.'; return; }
  const W=Math.max(300,Math.min(1200,Math.round(svg.clientWidth||1000))), small=W<600, H=small?300:400, m={l:small?46:58,r:14,t:18,b:28}, log = $('#log').checked && pts.every(p=>p[1]>0);
  const tf = v => log ? Math.log(v) : v, ys = pts.map(p=>tf(p[1])); let lo = Math.min(...ys), hi = Math.max(...ys); const pad=(hi-lo)*.05||1; lo-=pad; hi+=pad;
  const X = t => m.l + (t-t0)/(t1-t0)*(W-m.l-m.r), Y = v => H-m.b - (tf(v)-lo)/(hi-lo)*(H-m.t-m.b);
  let h = '';
  if ($('#rec').checked && S.recession){ let st=null; S.recession.forEach(([t,v],i)=>{ if (v===1 && st===null) st=t; if ((v!==1||i===S.recession.length-1) && st!==null){ const a=Math.max(st,t0), b=Math.min(t,t1); if (b>a) h+=`<rect class="rec" x="${X(a)}" y="${m.t}" width="${X(b)-X(a)}" height="${H-m.t-m.b}"/>`; st=null; } }); }
  for (let k=0;k<=5;k++){ const v = lo+(hi-lo)*k/5, real = log?Math.exp(v):v, yy = H-m.b-(H-m.t-m.b)*k/5;
    h += `<line x1="${m.l}" x2="${W-m.r}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${m.l-6}" y="${yy+3}" text-anchor="end" style="font-size:11px;fill:var(--muted)">${real>=1000?Math.round(real).toLocaleString():real.toPrecision(3)}</text>`; }
  const span = y1-y0+1, stepY = (span>60?10:span>25?5:span>10?2:1)*(small&&span>5?2:1);
  for (let y=Math.ceil(y0/stepY)*stepY; y<=y1; y+=stepY) h += `<text x="${X(Date.UTC(y,0,1))}" y="${H-10}" text-anchor="middle" style="font-size:11px;fill:var(--muted)">${y}</text>`;
  h += `<path class="ser" d="${pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('')}"/>`;
  if (+$('#evt').value) S.years.filter(y=>y.impact>=+$('#evt').value && y.year>=y0 && y.year<=y1).forEach(y=>{ const x = X(Date.UTC(y.year,6,1)); h += `<line class="mk" x1="${x}" x2="${x}" y1="${m.t}" y2="${H-m.b}"/><circle class="mkdot" data-year="${y.year}" cx="${x}" cy="${m.t+4}" r="4.5"/>`; });
  h += `<line class="cross" id="cx" y1="${m.t}" y2="${H-m.b}" style="display:none"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = h;
  const cx = svg.querySelector('#cx');
  svg.onmousemove = e => {
    const dot = e.target.dataset?.year; if (dot){ const r = S.years.find(v=>v.year==dot); return showTip(`<b>${r.year}</b>: ${esc(r.headline)}`, e); }
    const box = svg.getBoundingClientRect(), px = (e.clientX-box.left)/box.width*W; if (px<m.l||px>W-m.r) { cx.style.display='none'; return hideTip(); }
    const t = t0 + (px-m.l)/(W-m.l-m.r)*(t1-t0); let a=0,b=pts.length-1; while(b-a>1){ const mid=(a+b)>>1; pts[mid][0]<t?a=mid:b=mid; }
    const p = Math.abs(pts[a][0]-t)<Math.abs(pts[b][0]-t)?pts[a]:pts[b], d = new Date(p[0]);
    cx.setAttribute('x1',X(p[0])); cx.setAttribute('x2',X(p[0])); cx.style.display='';
    showTip(`<b>${MONTHS[d.getUTCMonth()].slice(0,3)} ${d.getUTCFullYear()}</b><br>${p[1].toLocaleString(undefined,{maximumFractionDigits:2})}`, e);
  };
  svg.onmouseleave = () => { hideTip(); cx.style.display='none'; };
  svg.onclick = e => { const y = e.target.dataset?.year; if (y){ location.hash='#timeline'; selectYear(+y); } };
}

/* ---------- learn + about ---------- */
function buildLearn(){
  const slugOf = h => (String(h||'').replace(/^#/, '').split('/')[1] || '');
  const idxOf = slug => Math.max(0, DOCS.findIndex(d => d[3] === slug));
  const onLearn = () => (location.hash||'').split('/')[0] === '#learn';
  const hyd = el => { if (window.hydrateIcons) window.hydrateIcons(el); };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = -1, spy = null;
  const groups = [...new Set(DOCS.map(d => d[4]))];
  $('#docnav').innerHTML = `<label class="ln-search"><i data-icon="search" data-size="14"></i><input id="lnQ" type="search" placeholder="Filter docs" aria-label="Filter documents" autocomplete="off"></label>`
    + groups.map(g => `<div class="ln-group"><div class="ln-h">${esc(g)}</div>${DOCS.map((d,i)=>[d,i]).filter(([d])=>d[4]===g).map(([d,i])=>`<button type="button" class="ln-item" data-i="${i}" data-q="${esc((d[1]+' '+d[2]).toLowerCase())}"><span class="ln-ic"><i data-icon="${d[5]}" data-size="16"></i></span><span class="ln-tx"><b>${esc(d[1])}</b><span>${esc(d[2])}</span></span></button>`).join('')}</div>`).join('')
    + `<p class="ln-none muted small" hidden>No document matches.</p>`;
  hyd($('#docnav'));
  // Filter by title and description at once; from the second character also search the text of every document (fetched once, on first use).
  let texts = null, raws = null, loading = null;
  const loadAll = () => loading || (loading = Promise.all(DOCS.map(d => fetch(d[0]).then(r => r.ok ? r.text() : '').catch(() => ''))).then(t => { raws = t; texts = t.map(x => x.toLowerCase()); }));
  const count = (hay, q) => { let n = 0, i = 0; while ((i = hay.indexOf(q, i)) !== -1) { n++; i += q.length; } return n; };
  // a short excerpt around the first match, with the match highlighted (plain text only: headings, table pipes and link syntax are stripped)
  const snippet = (i, q) => { const t = raws[i], at = texts[i].indexOf(q); if (at < 0) return '';
    const a = Math.max(0, at - 36), z = Math.min(t.length, at + q.length + 56), clean = x => esc(x.replace(/[#*_`|>\[\]]/g, '').replace(/\s+/g, ' '));
    return `<em class="ln-snip">${a ? '&hellip;' : ''}${clean(t.slice(a, at))}<mark>${clean(t.slice(at, at + q.length))}</mark>${clean(t.slice(at + q.length, z))}${z < t.length ? '&hellip;' : ''}</em>`; };
  const runFilter = () => { const q = $('#lnQ').value.trim().toLowerCase(); let any = false;
    $$('#docnav .ln-item').forEach(b => { const i = +b.dataset.i, hits = q && texts ? count(texts[i], q) : 0, show = !q || b.dataset.q.includes(q) || hits > 0;
      b.hidden = !show; if (show) any = true; const old = b.querySelector('.ln-hit'); if (old) old.parentNode.removeChild(old);
      if (q && hits) b.querySelector('.ln-tx').insertAdjacentHTML('beforeend', `<em class="ln-hit">${hits} match${hits === 1 ? '' : 'es'} in the text</em>${snippet(i, q)}`); });
    $$('#docnav .ln-group').forEach(g => { g.hidden = ![...g.querySelectorAll('.ln-item')].some(b => !b.hidden); });
    $('#docnav .ln-none').hidden = any; };
  $('#lnQ').oninput = () => { runFilter(); if ($('#lnQ').value.trim().length >= 2 && !texts) loadAll().then(runFilter); };
  const toc = () => {
    const hs = [...$('#doc').querySelectorAll('h3')]; if (spy) { spy.disconnect(); spy = null; }
    $('#doctoc').innerHTML = hs.length < 3 ? '' : `<div class="lt-h">On this page</div>` + hs.map(h => `<a href="#${esc(h.id)}" data-t="${esc(h.id)}">${h.textContent}</a>`).join('') + `<a href="#" class="lt-top" data-top="1">Back to top</a>`;
    $('#doctoc').onclick = e => { const t = e.target.closest('a'); if (!t) return; e.preventDefault(); const beh = reduced() ? 'auto' : 'smooth';
      if (t.dataset.top) { window.scrollTo({ top: 0, behavior: beh }); return; }
      const h = document.getElementById(t.dataset.t); if (h) h.scrollIntoView({ behavior: beh, block: 'start' }); };
    if (hs.length >= 3 && 'IntersectionObserver' in window) { spy = new IntersectionObserver(es => { es.forEach(en => { if (en.isIntersecting) $$('#doctoc a[data-t]').forEach(a => a.classList.toggle('on', a.dataset.t === en.target.id)); }); }, { rootMargin: '-80px 0px -70% 0px' }); hs.forEach(h => spy.observe(h)); }
  };
  // checklist pages: count the ticks per section and show them above the table that explains the result
  const tally = () => { const uls = [...$('#doc').querySelectorAll('ul')].filter(u => u.querySelector('.chk')); if (!uls.length) return;
    const last = uls[uls.length - 1], out = document.createElement('div'); out.className = 'ck-out'; out.setAttribute('role', 'status'); last.after(out);
    const draw = () => { out.innerHTML = uls.map(u => { let h = u.previousElementSibling; const a = u.querySelectorAll('input'), n = u.querySelectorAll('input:checked').length; return `<div><span>${esc(h ? h.textContent : '')}</span><b>${n} of ${a.length}</b><i><em style="width:${(n / a.length * 100).toFixed(0)}%"></em></i></div>`; }).join(''); };
    uls.forEach(u => { u.onchange = draw; }); draw(); };
  const pager = i => { const p = DOCS[i-1], n = DOCS[i+1];
    $('#docpager').innerHTML = (p ? `<a href="#learn/${p[3]}" class="lp prev"><small>&larr; Previous</small><b>${esc(p[1])}</b></a>` : '<span></span>') + (n ? `<a href="#learn/${n[3]}" class="lp next"><small>Next &rarr;</small><b>${esc(n[1])}</b></a>` : '<span></span>'); };
  const progress = () => { const el = $('#docProgress'), m = document.querySelector('#view-learn .learn-main'); if (!el || !m || !onLearn()) return;
    const r = m.getBoundingClientRect(), total = r.height - innerHeight * .6, done = Math.min(1, Math.max(0, -r.top / Math.max(1, total))); el.style.transform = `scaleX(${done.toFixed(3)})`; };
  let raf = 0; addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; progress(); }); }, { passive: true });
  const open = async (i, push) => {
    if (i === cur) return; cur = i; const d = DOCS[i];
    $$('#docnav .ln-item').forEach(b => { const on = +b.dataset.i === i; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); if (on && $('#docnav').scrollWidth > $('#docnav').clientWidth) $('#docnav').scrollLeft = i === 0 ? 0 : Math.max(0, b.offsetLeft - $('#docnav').offsetLeft - 12); });
    if (push && onLearn()) { try { history.replaceState(null, '', '#learn/' + d[3]); } catch (e) { /* sandboxed frame: no deep link */ } }
    $('#doc').setAttribute('aria-busy', 'true');
    try { const r = await fetch(d[0]); if (!r.ok) throw new Error(r.status); const txt = await r.text(); if (cur !== i) return;
      $('#doc').innerHTML = md(txt); const mins = Math.max(1, Math.round(txt.split(/\s+/).length / 220)), h = $('#doc').querySelector('h2');
      if (h) {
        let after = `<div class="doc-meta"><span class="doc-tag"><i data-icon="${d[5]}" data-size="13"></i>${esc(d[4])}</span><span class="reading-time">${mins} min read</span></div>`;
        if (d[3] === 'guide') after += `<div class="doc-links" aria-label="Jump to a page"><span>Jump to</span>${GUIDE_LINKS.map(([hash, t, ic]) => `<a href="${hash}"><i data-icon="${ic}" data-size="14"></i>${esc(t)}</a>`).join('')}</div>`;
        h.insertAdjacentHTML('afterend', after);
        const lead = h.parentElement.querySelector(':scope > p:not(.reading-time)'); if (lead) lead.classList.add('lead');
        hyd($('#doc')); tally();
      }
    } catch(e){ if (cur === i) $('#doc').innerHTML = `<p>Could not load ${esc(d[0])}. Check your connection and try again.</p>`; }
    $('#doc').removeAttribute('aria-busy'); toc(); pager(i); progress();
  };
  $('#docnav').onclick = e => { const b = e.target.closest('.ln-item'); if (!b) return; open(+b.dataset.i, true); if (matchMedia('(max-width:860px)').matches) { const m = document.querySelector('#view-learn .learn-main'); if (m) m.scrollIntoView({ block: 'start' }); } };
  addEventListener('hashchange', () => { if (onLearn()) { open(idxOf(slugOf(location.hash)), false); window.scrollTo(0, 0); } });
  open(onLearn() ? idxOf(slugOf(location.hash)) : 0, false);
}
function buildAbout(){
  const raw = 'https://raw.githubusercontent.com/Jackpison/Market-Prism/main/';
  $('#about').innerHTML = `<h2>Data and how it works</h2>
  <p>Everything on this site is read from plain files in the repository, so you can download and analyse the same data yourself.</p>
  <ul><li><a href="${raw}data/yearly/overview.json" target="_blank">data/yearly/overview.json</a> : one row per year</li>
  <li>data/monthly/YYYY.json : month-by-month events (${S.monthIdx.length} years so far)</li>
  <li>data/market/*.csv : real monthly market and macro series (${S.series.length} loaded)</li>
  <li><a href="${raw}data/history/composite_daily.csv" target="_blank">data/history/composite_daily.csv</a> : the composite risk score for every weekday since 1990 (reconstructed first, then logged live)</li>
  <li>data/history/indicators_log.csv and sources_log.csv : append-only daily logs of each indicator and each data source</li></ul>
  <h3>When it updates</h3>
  <p>GitHub refreshes the trend signals about every six hours and the economic indicators on weekday evenings after the US market closes. Runs often start late, so check the dates above. Bitcoin and Ether prices in the top bar are fetched live by your browser.</p>
  <p>To refresh by hand, open the repository's <b>Actions</b> tab, pick <b>Data · macro indicators</b> or <b>Data · trend signals</b>, and press <b>Run workflow</b>.</p>
  <h3>Method</h3>
  <p>The numbers are downloaded or computed; the descriptions of years and months are written by hand. Monthly events since 2006 have been reviewed, many of them against news reports, official releases or price data. Older ones come from general historical knowledge, so check anything you plan to quote. Months without a clearly identified standout event are shown as such instead of being filled with guesses.</p>
  <p class="muted">Research and education only. Not financial advice.</p>`;
}

/* ---------- routing ---------- */
const TABS = ['overview','start','radar','map','yield','stress','narratives','capital','network','smart','timeline','crises','months','markets','learn','about'];
function route(){
  const t = (location.hash||'#overview').slice(1).split('/')[0], tab = TABS.includes(t) ? t : 'overview';
  $$('.view').forEach(v=>v.classList.toggle('on', v.id==='view-'+tab));
  $('#stats').style.display = tab === 'timeline' ? '' : 'none';
  if (tab==='markets') plot(); if (tab==='timeline' && S.years.length) drawBars();
  document.dispatchEvent(new CustomEvent('tabchange', {detail: tab}));
}
addEventListener('hashchange', route);
let rsT = 0; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { const v = document.querySelector('.view.on'); if (!v) return; if (v.id === 'view-markets') plot(); if (v.id === 'view-timeline' && S.years.length) drawBars(); }, 150); });
init();
addEventListener('DOMContentLoaded', route);
route();
