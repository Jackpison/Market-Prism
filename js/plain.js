// Plain-language layer: one short sentence per indicator, a "how to read this page" guide per page, and readable alert titles.
// Wording only: no numbers from the data are typed here. tests/history_resample.mjs checks that every configured indicator has a sentence.
export const PLAIN = {
  t10y3m: 'Long-term minus short-term interest rates. Below zero has often come before recessions.',
  t10y2y: 'The gap between 10-year and 2-year rates. Below zero means markets expect rate cuts.',
  netliq: 'How much Fed cash is available to markets, compared with six months ago.',
  m2yoy: 'How fast the amount of money in the economy is growing.',
  hyoas: 'Extra interest that risky companies pay to borrow. It rises when lenders worry.',
  igoas: 'Extra interest that solid companies pay to borrow.',
  stlfsi: 'One score for strain across many financial markets. Zero is normal.',
  kre: 'How far regional bank shares are below their recent high.',
  usd: 'How much the dollar has moved in six months. A fast rise squeezes borrowers worldwide.',
  cugold: 'Copper compared with gold. It falls when investors prefer safety to growth.',
  oil: 'Size of the three-month oil price move. A large move either way is a shock.',
  be10: 'How far expected inflation has drifted from its usual level.',
  vix: 'How big the stock-market swings are that traders expect over the next month.',
  move: 'How big the swings are that traders expect in government bonds.',
  sahm: 'How far unemployment has risen from its recent low. A sign that a recession may be starting.',
  skew: 'How much traders pay to insure against a sudden stock-market crash.',
  gex: 'Whether option dealers are likely to calm or amplify daily stock moves.',
  nfci: 'How easy it is to borrow across the financial system. Above zero is tighter than average.',
  baa10y: 'Extra interest that average-quality companies pay over the government.',
  claims: 'New applications for unemployment benefits, compared with a year ago.',
  umcsent: 'How confident households feel about their finances and the economy.',
  permits: 'Permits to build new homes, compared with a year ago. Housing often turns first.',
  sloos: 'Share of banks making business loans harder to get.',
  ccc: 'Extra interest that the very riskiest companies pay to borrow.',
  ccsa: 'People still receiving unemployment benefits, compared with a year ago.',
  vixterm: 'Whether traders fear the next month more than the next three. Above 1 is acute stress.',
  sofrgap: 'Whether overnight cash costs more than the Fed intends. A sign of cash shortage.',
  bbb: 'Extra interest paid by companies one step above "junk" rating.',
  realy10: 'The cost of 10-year borrowing after inflation.',
  reserves: 'Cash that banks hold at the Fed, compared with a year ago.',
  jolts: 'Open jobs, compared with a year ago. Hiring slows before layoffs start.',
  ccdelinq: 'Share of credit-card debt that is overdue.',
  epu: 'How often newspapers write about uncertain economic policy.',
  gdpnow: 'A running estimate of how fast the economy is growing this quarter.',
  debtgrowth: 'How fast US government debt is growing.',
  avgint: 'The average interest rate the US government pays on its debt.',
  gscpi: 'How strained global shipping and supply are. Zero is normal.',
};

/** "Warning below 0.5pp": the line that matters next, from the configured thresholds. */
const EITHER_WAY = ['oil', 'be10'];   // scored on the size of the move, up or down
export const warnLine = (i, fmt) => i.warn == null ? '' : EITHER_WAY.includes(i.id) ? `Warning at ${fmt(i.warn, i.unit)} either way` : `Warning ${i.direction === 'lower_worse' ? 'below' : 'above'} ${fmt(i.warn, i.unit)}`;

export const QUAD_PLAIN = {
  'Smart Money Stealth': 'money is moving in, few people are talking about it',
  'Mainstream Trend': 'both money and attention are high',
  'Retail Hype / Bubble': 'lots of talk, little money behind it',
  'Dormant / Seed': 'little money and little attention so far',
};

/** Event title and detail without the "A -> B" notation of the raw feed. */
export function plainEvent(e) {
  const m = /^(.*): (.*) -> (.*)$/.exec(e.title || '');
  if (!m) return { title: (e.title || '').replace('turned RED', 'reached its alert level').replace('recovered from red', 'left its alert level'), detail: e.detail || '' };
  if (e.kind !== 'quadrant') return { title: `${m[1]}: from ${m[2]} to ${m[3]}`, detail: e.detail || '' };
  return { title: `${m[1]} is now ${m[3]}`, detail: `${QUAD_PLAIN[m[3]] ? QUAD_PLAIN[m[3]][0].toUpperCase() + QUAD_PLAIN[m[3]].slice(1) : ''}. Was ${m[2]}.`.replace(/^\. /, '') };
}

/** Per page: [what it shows, how to read it, what it cannot tell you]. */
export const GUIDE = {
  overview: ['One score from 0 to 100 that sums up how much stress there is in the economy and markets.', 'Start with the coloured scale: further right means more stress. Then see which indicators are pushing it up under "Needs attention".', 'It describes conditions, not the future. High scores have often been false alarms.'],
  radar: ['Every warning sign the site follows, with its latest value and how close it is to trouble.', 'The Risk bar is the quickest read: half full means the warning level, full means the alert level. Select any row for an explanation.', 'Indicators marked "unscored" are on trial and do not count towards the total.'],
  yield: ['What the US government pays to borrow for different lengths of time, from one month to 30 years.', 'A line that rises to the right is normal. When the left side is higher than the right, the curve is "inverted", which has often come before recessions. Drag the slider to see past dates.', 'The delay between an inversion and a recession has varied from months to years, and it has not always followed.'],
  stress: ['A calculator: change inflation, interest rates, oil or credit costs and see the rough effect on markets.', 'Move one slider at a time and compare the results with the "unexplained swing" beside each one.', 'If the unexplained swing is bigger than the result, the result says very little. This is not a forecast.'],
  narratives: ['Investment themes, scored on two things: how much people talk about them and how much money is moving in.', 'Compare the two bars. More money than talk is "Smart Money Stealth". More talk than money is "Retail Hype / Bubble".', 'Money flows are estimated from free public data, so treat small differences as noise.'],
  capital: ['Where money appears to be going: theme by theme, and in crypto.', 'Higher scores mean stronger signs of buying. Check "Cov." first: it is the share of the evidence that was available.', 'These are stand-ins for data that big investors pay for, not actual trade records.'],
  network: ['A map of how one theme could affect other companies and materials.', 'Follow the arrows from cause to effect. Select a box to highlight what feeds it and what it feeds.', 'The links are our own reasoning, not measured relationships.'],
  smart: ['Unusual activity that may show what large investors are doing.', 'Begin with the High strength items: they are the most unusual or have been confirmed twice.', 'One signal alone means little, and most are indirect evidence.'],
  timeline: ['The biggest economic and market events of each year for the last century.', 'Each mark is a year. Higher and redder marks had more impact. Select one to read what happened.', 'The impact score from 1 to 5 is a judgement, not a measurement.'],
  months: ['Thirty years in one grid, then every month of the year you choose.', 'Each square is a month: the warmer the colour, the higher the stress score. Select one to see what happened.', 'The descriptions of events are written by hand. The score for past months is worked out from today\'s data, using each figure only from when it was published.'],
  crises: ['How shares and the stress score behaved around each big fall in the market.', 'Pick a crisis. The dashed line is the day shares peaked. Look at the score to its left: that is what you would have seen beforehand.', 'Ten falls is a small sample, and each had a different cause. The next one may look like none of them.'],
  map: ['The latest prices for shares, bonds, currencies, commodities and crypto, side by side.', 'Blue means up and orange means down; stronger colour means a bigger move. Tiles with a link feed one of the warning signs.', 'Only prices marked "live" update by themselves. The rest are from the last data run, often hours old.'],
  markets: ['Long-run prices, with major events and recessions marked.', 'Grey bands are recessions. Dashed lines are major events: point at one to see what it was. Keep "Log scale" on to compare growth fairly across decades.', 'Events and price moves at the same time are not always cause and effect.'],
};
