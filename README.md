# MarketPrism

**An early-warning dashboard for the macro cycle, a radar for speculative trends, and 100 years of market history, in one static site.**

[![CI](https://github.com/Jackpison/Market-Prism/actions/workflows/ci.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/ci.yml)
[![Macro data](https://github.com/Jackpison/Market-Prism/actions/workflows/fetch-data.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/fetch-data.yml)
[![Trend data](https://github.com/Jackpison/Market-Prism/actions/workflows/update_trends.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/update_trends.yml)
[![Alerts](https://github.com/Jackpison/Market-Prism/actions/workflows/alerts.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/alerts.yml)
[![Watchdog](https://github.com/Jackpison/Market-Prism/actions/workflows/watchdog.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/watchdog.yml)

Live site: **https://jackpison.github.io/Market-Prism/** · Atom alerts feed: [`data/feed.xml`](https://jackpison.github.io/Market-Prism/data/feed.xml) · No build step, no third-party requests, no backend.

**Contents:** [What it does](#what-it-does) · [Using the site](#using-the-site) · [Interface](#interface) · [Data sources](#data-sources) · [Automation](#automation) · [Configure your own copy](#configure-your-own-copy) · [Run it locally](#run-it-locally) · [Layout](#layout) · [Method and honesty rules](#method-and-honesty-rules) · [Known limitations](#known-limitations)

> Research and education only. Not financial advice. Indicator thresholds are heuristics, historical text is curated, and every figure should be checked against primary sources before you rely on it.

![Overview, dark theme](docs/img/overview-dark.png)

| Light theme | Radar | Trends |
|---|---|---|
| ![Overview, light theme](docs/img/overview-light.png) | ![Early-warning radar](docs/img/radar-dark.png) | ![Narratives and capital](docs/img/narratives-light.png) |

## What it does

| Area | What you get |
|---|---|
| **Overview** | Composite risk scale and regime (Calm, Watch, Elevated, Critical), what is driving it, 5-year composite chart with regime bands, key indicator tiles, risk by area, yield-curve comparison, trend radar, recent changes, and your own watchlist |
| **Start here** | Six short steps for newcomers using today's real numbers, questions to test yourself, a word list and free places to learn more |
| **Radar** | 22 scored leading indicators (plus 15 experimental ones that are shown but not scored), measured against warning and critical thresholds, a filterable matrix, a detail drawer for each indicator (logic, thresholds, history, sources), a 15-year heatmap and a backtested track record against recessions and bear markets |
| **Market map** | 31 world prices in six groups plus the 13 investment themes, coloured by change over a day, a month or three months; currencies and crypto refresh live. Below it: how each warning sign adds up to today's score |
| **Yield curve** | Month-end Treasury curves since 1990 with a scrubber, inversion and steepening markers |
| **Stress test** | Inflation, rates, oil and credit shocks with modelled impact and its uncertainty |
| **Trends** | Narrative velocity vs capital backing for 13 themes, a Smart Money Inflow Index, DeFi liquidity, VC clusters, an asset-propagation network, a smart-money signal stream and a past-cycle overlay |
| **History** | A year-by-year timeline from 1926, **Past crises** (ten falls since 1990 replayed day by day against the score), a **Monthly explorer** with every month since 1996 (hand-written events, computed numbers to today) and long-run market charts |
| **Alerts** | Regime changes, indicators turning red and trend quadrant moves, logged to `data/alerts.json`, published as an Atom feed and raised as GitHub issues |

### Indicators (23)
- **Yield curve:** 10Y-3M and 10Y-2Y Treasury spreads
- **Liquidity:** Fed net liquidity, M2 growth
- **Credit and banks:** high-yield OAS, investment-grade OAS, Baa spread, St. Louis Fed stress index, Chicago Fed financial conditions (NFCI), bank lending standards (SLOOS), regional banks (KRE)
- **FX, commodities, inflation:** dollar momentum, copper/gold ratio, WTI oil, 10Y breakeven inflation
- **Volatility:** VIX, MOVE, CBOE SKEW, dealer gamma (experimental, unscored)
- **Labor and growth:** Sahm rule, initial jobless claims, consumer sentiment, building permits

## Using the site

New here? Open **Learn**, which starts on a guide with a glossary, or press `Ctrl/Cmd+K` and choose "Open the guide and glossary" or "Take the quick tour".

1. **Overview:** read the regime and the "This week" card.
2. **Radar:** open any indicator for its chart, thresholds, history and sources. The drawer says how far the value is from the next level, can overlay another indicator with the correlation of their monthly changes, and offers *Copy link* (a permalink such as `#radar/vix`) and *History CSV*. On the matrix, *Export CSV* downloads the rows shown and *All history* downloads every indicator's monthly history in one file.
3. **Stress test:** try a shock, then read the low-fit warning before the numbers.
4. **Learn (Docs):** grouped documents with icons and a filter box, an on-page outline that follows your scroll, a reading-progress bar, prev/next, reading time, full-text search with highlighted excerpts, a print layout, and deep links such as `#learn/methodology`: the guide, the methodology and limits, and the research notes.

## Interface

- **Sidebar shell** with grouped pages, live badges and a data-freshness card; a bottom dock and slide-in drawer on phones.
- **Command palette** (`Ctrl/Cmd+K` or `/`) searches pages, indicators and trends.
- **Keyboard shortcuts:** `g` then `o` `r` `y` `s` `n` `c` `m` `h` to jump between pages, `t` toggles the theme, `?` lists them all.
- **Watchlist:** pin indicators from the radar drawer; they appear on the Overview (kept in your browser only).
- **Plain language:** every page has a "How to read this page" guide and every indicator a one-sentence meaning (`js/plain.js`).
- **Motion with restraint:** pointer spotlight on cards, an animated border on the hero card, shimmer on the regime word, a circular reveal when switching theme, and scroll progress. All of it switches off under `prefers-reduced-motion`.
- **Details:** KPI numbers tick up briefly on load (the final text is always the true value); pill and sidebar navs have a sliding indicator; toasts show time left, pause on hover, swipe away and offer Undo; line charts show a hover dot and zoom when you drag across them (double-click to reset); empty states say what to do next; the phone dock slides away while you scroll down.
- **Built-in help:** a four-step first-run tour (shown once, replay from the palette) and a guide, glossary and methodology page under Learn.
- **Fresh and honest data:** rows show their observation date, and a clock badge appears when a series is older than usual for its schedule. Optional sources can fail without raising the site-wide health banner.
- **Ticker labels:** every price says what it is: `close` (last daily close), `live` (Bitcoin and Ether, refreshed each minute in the browser) or `delayed` (crypto when the live source cannot be reached, so the last data-run price).
- **Alerts on the site (Overview):** the last 14 days of regime, indicator and trend alerts, with one row per trend (latest state, last move, moves in 30 days), a Follow button and a My trends filter (stored in this browser only), and links that open the trend (`#narratives/<id>`). Trend moves no longer open GitHub issues; they stay in `data/alerts.json` and the Atom feed. Regime history is listed under History in context.
- **History in context (Overview):** what moved the composite over the last 3 months, which regimes followed earlier days in today's regime, and the past months whose category scores looked most like today (`js/insights.js`, computed in the browser from the daily history; small, overlapping samples, so shown as illustration, not forecast).
- **Experimental indicators (weight 0, shown but not scored):** GEX, CCC high-yield spread, continuing jobless claims, VIX term structure (VIX / VIX3M) and SOFR minus fed funds. Promote one to a scored indicator only after its backtest and behaviour look sensible.
- **Daily history, 1990 to today:** the Overview chart can show the composite by day, week or month over 1, 5, 10 years or everything, and a "Where today sits" card says how today compares (share of days with a lower score, time in the current regime, 12-month range, share of days in each regime). Values before the first live day are *reconstructed* from today's data with today's scoring; from then on each day is logged as it happens. The Radar composite chart and every indicator drawer have the same Day / Week / Month and 1Y / 5Y / 10Y / Max controls (a series is never offered finer than it is published). The Overview also shows breadth (how many indicators are in warning, against every day since 1990) and each indicator drawer says how it behaved before past rises to Elevated. The Narratives data-coverage table shows how many of the last 30 days each source worked. The Overview also compares the composite as it would have looked at each past month-end using the data available then (FRED's archive) with today's reconstruction, split into the effect of later revisions and of release timing. Files: `data/history/composite_asof.csv`, `data/history/composite_daily.csv`, `data/history/breadth_daily.csv`, `data/history/lead_times.json`, `data/history/ind/<id>.csv`, `indicators_log.csv`, `sources_log.csv` (details in `docs/data-schema.md`).
- **Understanding aids:** a "What would move the regime" sensitivity panel on the Overview, an indicator comparison overlay with correlation of monthly changes, inline glossary terms (hover, focus or tap) and full-text search in the Docs.
- **Shareable and offline:** indicator permalinks, Copy link, CSV export. A small service worker (`sw.js`, network first, nothing precached) shows the last data this browser saw when you are offline; it only registers on http(s).
- **Notifications:** subscribe to `data/feed.xml` (Atom) in any reader, or Watch the repo's GitHub issues for red-indicator and regime alerts. The weekly summary is the "This week" card on Overview. There is no push or email service of its own.
- **Accessible by default:** every status has a label and a shape (never colour alone), text meets WCAG AA in both themes (enforced by `tests/check_contrast.py`), drawers and dialogs move focus in and restore it on close, and there is a skip link.

Design notes: tokens live in `css/theme.css` (dark and light, hex values so charts can append alpha). Type is Archivo throughout, using its width axis for headings, numerals are tabular, icons are an inlined Lucide subset. Fonts and libraries are vendored, so the only third-party request is the live crypto price from Coinbase. Component conventions follow the public documentation of the [AlignUI](https://www.alignui.com/) design system, and interaction ideas (spotlight cards, border beam, shimmer text, animated theme toggle, dock, command palette) are inspired by patterns showcased on [21st.dev](https://21st.dev/), [React Bits](https://reactbits.dev/), [Magic UI](https://magicui.design/), [Uiverse](https://uiverse.io/), [Mobbin](https://mobbin.com/discover/) and [Aceternity UI](https://ui.aceternity.com/). Everything here is an independent vanilla CSS/JS implementation: no code or assets were copied and the project is not affiliated with any of them.

## Data sources

All free, all fetched by GitHub Actions on a schedule.

| Source | Used for |
|---|---|
| FRED (St. Louis Fed) | Treasury yields, spreads, liquidity, financial conditions, claims, sentiment, permits, bank lending standards |
| New York Fed | Global Supply Chain Pressure Index (monthly, `.xls`, read with `xlrd`) |
| FRED archive (ALFRED) | Earlier versions of the revised series, for the as-first-published comparison |
| U.S. Treasury FiscalData | Total public debt (daily), average interest rate on federal debt (monthly); no key needed |
| Yahoo Finance | Equity, volatility, commodity and FX series, ticker, options skew, 13F holder changes |
| Coinbase public prices | Live Bitcoin and Ether in the ticker, and live currencies and crypto on the Market map while that page is open, fetched by the browser every minute (no key, nothing sent but the request; if it fails the last data-run price stays). All other prices are the last daily close or data-run price |
| DefiLlama | DeFi TVL, stablecoin supply, DEX volume |
| Hacker News, GitHub, arXiv, Wikipedia, GDELT, SEC EDGAR (filing mentions, Form D) | Narrative velocity per trend |
| Y Combinator directory | Early-stage VC clusters |
| Reddit (optional) | Extra narrative source; add `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET` repo secrets |
| NBER recession dates (via FRED) | Backtest targets |

## Automation

| Workflow | When | What |
|---|---|---|
| **Data · macro indicators** (`fetch-data.yml`) | Weekdays, after the US close | Fetch FRED and market series, score indicators, build heatmap, yield curve, stress betas and the backtest; validates, then commits |
| **Data · trend signals** (`update_trends.yml`) | Every 6 hours | Score narratives, capital flows, smart-money signals and DeFi; validates, then commits |
| **Data · alerts and feed** (`alerts.yml`) | After either data run | Single writer for `alerts.json` and `feed.xml`; quadrant alerts need three consecutive runs and a 7 day cooldown, and experimental indicators never open an issue |
| **Site · tests** (`ci.yml`) | Pull requests, pushes to `main` | Workflow lint, Python tests (pipeline, alerts, watchdog, scoring, trend self-test), data validation, WCAG contrast gate; browser smoke, feature and axe accessibility tests over every page, theme and viewport; uploads a screenshot gallery for review (not a pixel-diff test); on pull requests also builds the single-file site as a preview artifact |
| **Data · freshness watchdog** (`watchdog.yml`) | Every 6 hours | Opens one issue while data is stale, a core source has failed, an indicator's newest value is unusually old or an indicator has no data; closes it when all is well. Optional sources are ignored |
| **Site · offline snapshot** (`release-single.yml`) | After each macro data run | Publishes `marketprism.html`, the whole site in one offline file |
| **Site · reference screenshots** (`visual-baselines.yml`) | By hand, after an intended change to Docs or Data & sources | Renders the images the visual test compares against, saves them and starts the tests |

Each data run writes a job summary (regime, warnings, source health) to the Actions page. The commit step is a shared composite action (`.github/actions/commit-data`) that retries `pull --rebase` and `push`, so overlapping runs do not drop data. Actions are pinned to major versions and kept current by Dependabot.

## Configure your own copy

1. Enable GitHub Pages from the `main` branch root.
2. Set the repository **variable** `SEC_CONTACT` to a real contact address; SEC EDGAR requires it in the User-Agent.
3. Optional **secrets** `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET` add a Reddit narrative source.
4. Run the two data workflows once from the Actions tab. Without them, the committed data is used as it is.

## Run it locally

```bash
python3 -m http.server                 # then open http://localhost:8000   (no build step)

python3 scripts/fetch_market_data.py   # long-history monthly series
python3 scripts/fetch_macro.py         # daily macro series (FRED, Yahoo)
python3 scripts/build_indicators.py    # indicators, heatmap, yield curve, stress betas
python3 scripts/backtest.py            # track record -> data/indicators/backtest.json
python3 scripts/build_overlap.py       # do the signs repeat each other? other weightings -> data/indicators/overlap.json
python3 scripts/build_history.py       # daily composite since 1990 + append-only logs -> data/history/ (add --rebuild only if scoring rules change)
python3 scripts/build_context.py       # months since 1996 and past crises -> data/monthly/metrics.json, data/history/crises.json
python3 scripts/build_monthly.py       # monthly events since 1996 from scripts/defs/
python3 scripts/fetch_trends.py        # trend signals -> data/macro_data.json
python3 scripts/alerts.py              # change log and feed
python3 scripts/build_yearly.py        # rebuild data/yearly/overview.json (summaries + computed metrics)
python3 scripts/build_methodology.py   # docs/04 (indicators) and docs/09 (methodology) from config/indicators.json
python3 scripts/build_single.py        # one-file offline build -> dist/ (needs Node for esbuild)
```

Tests:

```bash
# Python (no dependencies except pyyaml for the workflow lint)
python3 tests/test_pipeline_fixes.py   # offline tests for source health, backoff, Form D parser
python3 tests/test_alerts.py           # alert detection, debouncing, unscored indicators
python3 tests/test_watchdog.py         # data-freshness watchdog
python3 tests/test_scoring.py          # scoring, regime and threshold maths
python3 tests/test_history.py          # daily history file, append-only logging, agreement with the backtest
node tests/regime_explain.mjs .        # composite sensitivity maths (pure, no browser)
node tests/history_resample.mjs        # day/week/month resampling and "where today sits" maths (pure, no browser)
python3 tests/check_workflows.py       # workflow lint (timeouts, permissions, pinned actions)
python3 tests/validate_data.py         # structure of every data/config file the site reads
python3 tests/check_contrast.py        # WCAG AA gate for css/theme.css
TRENDS_OUT=/tmp/t/data python3 tests/selftest_trends.py   # always set TRENDS_OUT, or it overwrites data/

# Browser (install playwright, and axe-core for a11y, in a folder outside the repo; serve the site first)
node tests/smoke.mjs <url>             # every page x dark/light x desktop/phone: errors, overflow, tour, toast
node tests/features.mjs <url>          # permalinks, CSV, chart zoom, dock, offline cache, guide
node tests/a11y.mjs <url>              # axe scan, serious and critical violations only   # also scans the data-health banner, forced on
VISUAL_DIR=tests/visual node tests/visual.mjs out <url>   # pixel check of Learn and About; baselines are generated by the "Site · reference screenshots" workflow, not locally
node tests/screens.mjs shots <url>     # screenshot gallery; add --readme to rebuild the README images
node scripts/social_card.mjs .         # rebuild img/og-card.png (run where playwright is installed)

# <url> = http://localhost:8000/index.html
```

## Layout

```
index.html            single page; every view is a <section id="view-...">
css/                  base.css (legacy views) · terminal.css · trends.css · theme.css (tokens, shell, components; loaded last)
js/                   main.js boots everything; shell, palette, shortcuts, secnav, ui2 (motion helpers), onboard (tour), fx (toasts), watch, pages, legacy.js (history, markets, learn)
  widgets/            one module per page: overview, earlyWarning, yieldCurve, stressTest, narratives, capitalFlows, network, smartMoney, ticker
  charts/             SVG chart helpers (gauge, radar, heatmap, line, yield, spark)
vendor/               Chart.js, vis-network, fonts, licences (no third-party requests at runtime)
config/               indicators.json (generated from scripts/defs/indicator_defs.py), trends.json, network.json, market_map.json
scripts/              data pipeline: fetch_*.py, build_*.py, backtest.py, alerts.py (hand-edited definitions live in scripts/defs/)
data/                 macro/ market/ (raw series) · indicators/ (computed) · yearly/ monthly/ (curated history) · alerts.json, feed.xml
docs/                 00 guide, 01-08 research notes, 09 methodology (generated), device-checklist.md, data-schema.md, img/ (README screenshots)
tests/                unit tests, data validation, contrast gate, browser smoke, feature, axe and visual tests (baselines in tests/visual), screenshot tool
sw.js                 offline service worker (network first)
.github/CONTRIBUTING.md, robots.txt, sitemap.xml, .github/ (issue templates, CODEOWNERS, Dependabot)
img/                 icons, favicon and social image (site.webmanifest stays at the root)
.github/workflows/    scheduled data runs, alerts, watchdog, CI, single-file release (+ actions/commit-data)
dist/                 generated single-file build (git-ignored)
```

## Method and honesty rules

- Narrative text is written from widely documented history and marked with a `confidence` field; year summaries are curated, so verify specifics against primary sources.
- Numbers shown for each year (index returns, inflation, rates, unemployment, oil, recession months) are computed from the downloaded series, never typed by hand. 2026 is generated from data until the year closes.
- Months without a clearly identified standout event are marked `context-only` instead of being filled with guesses.
- The backtest rests on very few independent events (4 recessions, 4 bear markets since 1990), so the page says so and shows false-alarm rates beside hit rates.

## Known limitations

- GDELT allows one request every 5 seconds per address and GitHub-hosted runners share theirs, so requests are often refused. Each trend is fetched once a day and kept in `data/gdelt_daily.json`; what one run misses, the next one picks up. Until then the narrative score uses the other sources.
- Form D uses EDGAR's daily index and matches filer names to trend keywords, a coarse proxy. When the Archives host answers 403 to a runner, it falls back to counting Form D hits for the same keywords through the efts search that the SEC-mentions source uses (untested from the development sandbox, which the SEC blocks). It needs a real contact address in the repository variable `SEC_CONTACT`; the server errors seen in 2026 are fixed and most trends now get a figure each day. Trends whose keywords match no filer name (such as uranium and stablecoins) stay empty, which is not an outage. It is an optional source and never raises the health banner.
- FRED serves only about 3 years of ICE credit-spread data, so HY and IG OAS cannot be backtested (the Baa spread covers the long history).
- Stress-test sensitivities have low explanatory power (R-squared roughly 0.02 to 0.27); the page shows model uncertainty and a low-fit flag.
- Dealer gamma comes from an unofficial public file that may disappear; it is shown but not scored.
- Stooq's long Dow history was dropped because it only serves a JavaScript challenge to automated clients; the Dow series starts in the 1990s (Yahoo). Downloads are validated before they replace a committed file.
- Every scheduled data commit lands on `main`, which grows git history over time. Shallow clones (`--depth 1`) are fine for development. Moving data to its own branch was considered and not done: it would change Pages paths, the single-file build, the tests and the workflows. Revisit if cloning gets slow.
- Alerts are an Atom feed and GitHub issues only; there is no push or email service.
- Touch behaviour is tested with emulation, not on real devices; `docs/device-checklist.md` lists what a manual pass should cover and has not been run yet. The accessibility scan covers serious and critical axe violations on desktop; it is not a full audit.
- Thresholds are heuristics set with hindsight, so the backtest is optimistic (see `docs/09-methodology.md`).

## Credits

Charts by [Chart.js](https://www.chartjs.org/) and [vis-network](https://visjs.github.io/vis-network/); icons from [Lucide](https://lucide.dev/); font Archivo (SIL OFL). Licences for vendored files are in `vendor/LICENSES.md`.

Made by [Jackpison](https://github.com/Jackpison). Released under the MIT licence: see [LICENSE](LICENSE), © 2026 Jackpison.
