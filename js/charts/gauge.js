// Shared by the Overview and Radar pages: the regime spectrum (0 to 100 in four bands, with the composite score riding on it) and the regime vocabulary.
export const SEG = [[0, 25, '--ok'], [25, 45, '--warn'], [45, 65, '--orange'], [65, 100, '--bad']];
export const REGIMES = ['Calm', 'Watch', 'Elevated', 'Critical'];
export const REGIME_TEXT = {
  Calm: 'Conditions look benign: few indicators are near their warning thresholds.',
  Watch: 'Some stress is building, but there is no broad deterioration. Worth monitoring, not acting on.',
  Elevated: 'Multiple indicators are in warning territory at once. Late-cycle risks are rising.',
  Critical: 'Broad stress across indicators. Historically this is where drawdowns and credit events cluster.',
};
export const regimeVar = r => ({ Calm: '--ok', Watch: '--warn', Elevated: '--orange', Critical: '--bad' }[r] || '--acc');

const FILL = ['--ok', '--i3', '--i4', '--i5'];   // large areas use the brighter scale colours: the text-safe amber looks brown as a fill in the light theme

/** The score sits above its place on the spectrum; the flag is kept inside the track at both ends. */
export function gauge(score, rv) {
  const v = Math.max(0, Math.min(100, score)), k = SEG.findIndex(([, b]) => v < b), r = REGIMES[k < 0 ? 3 : k];
  return `<div class="rs" role="img" aria-label="Composite risk ${Math.round(score)} out of 100, ${r}" style="--v:${v.toFixed(1)};--rc:var(${rv})">
    <div class="rs-flag"><span class="g-num" data-count="${Math.round(score)}">${Math.round(score)}</span><span class="g-sub">of 100</span></div>
    <div class="rs-track">${SEG.map(([a, b], n) => `<i class="${REGIMES[n] === r ? 'on' : ''}" style="flex:${b - a};background:var(${FILL[n]})"></i>`).join('')}<u></u></div></div>`;
}

export function gaugeLegend(regime) {
  return `<div class="oh-legend">${SEG.map(([a, b, v], k) => `<span class="${REGIMES[k] === regime ? 'on' : ''}" style="flex:${b - a}"><b>${REGIMES[k]}</b><small>${a}&ndash;${b}</small></span>`).join('')}</div>`;
}
