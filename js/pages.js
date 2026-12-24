// Single source of truth for navigation: groups, page titles and one-line descriptions (used by the sidebar, page header, breadcrumb and the command palette).
// Each page: [group label, title, description, icon, freshness source ('ind' = indicators run, 'trend' = trends run, null = static)]
export const PAGES = {
  overview: ['Overview', 'Overview', 'How much stress there is in the economy and markets today, and what is causing it.', 'layout-dashboard', 'ind'],
  start: ['Learn', 'Start here', 'New to this? Six short steps, using today\'s real numbers.', 'sprout', 'ind'],
  radar: ['Macro', 'Early-warning radar', 'Twenty-two warning signs that make up the score, plus fifteen on trial, and how well each has worked in the past.', 'radar', 'ind'],
  map: ['Macro', 'Market map', 'What prices are doing right now, and how they feed into the score.', 'globe', 'trend'],
  yield: ['Macro', 'Yield curve', 'What it costs the US government to borrow, short term to long term, since 1990.', 'chart-line', 'ind'],
  stress: ['Macro', 'Stress test', 'See roughly what a shock to inflation, rates, oil or credit could do, and how uncertain that is.', 'sliders-horizontal', 'ind'],
  narratives: ['Trends', 'Narratives & capital', 'Which investment themes people are talking about, and whether money is following.', 'radio', 'trend'],
  capital: ['Trends', 'Capital & DeFi', 'Where money appears to be flowing, by theme and in crypto.', 'coins', 'trend'],
  network: ['Trends', 'Asset network', 'How one trend could affect other companies and materials.', 'network', 'trend'],
  smart: ['Trends', 'Smart money', 'Unusual activity that may show what large investors are doing.', 'fish', 'trend'],
  timeline: ['History', 'Timeline', 'A century of cycles, crashes and technology waves.', 'history', null],
  crises: ['History', 'Past crises', 'Replay ten big market falls since 1990, and see what the warning signs said.', 'flame', 'ind'],
  months: ['History', 'Monthly explorer', 'Every month of the last three decades: what happened, and what the numbers did.', 'clock', 'ind'],
  markets: ['History', 'Markets', 'Long-run series with major events and recessions marked.', 'chart-column', null],
  learn: ['Learn', 'Docs', 'Frameworks, methods and what each indicator means.', 'book-open', null],
  about: ['Learn', 'Data & sources', 'Where every number comes from, and how healthy each source is.', 'database', 'trend'],
};
export const GROUPS = [
  { label: null, tabs: ['overview', 'start'] },
  { label: 'Macro', tabs: ['radar', 'map', 'yield', 'stress'] },
  { label: 'Trends', tabs: ['narratives', 'capital', 'network', 'smart'] },
  { label: 'History', tabs: ['timeline', 'crises', 'months', 'markets'] },
  { label: 'Learn', tabs: ['learn', 'about'] },
];
export const REGIME_KEY = { Calm: 'calm', Watch: 'watch', Elevated: 'elevated', Critical: 'critical' };

/** Data the shell and palette share (filled asynchronously by shell.js; every consumer must tolerate nulls). */
export const store = { latest: null, macro: null };
