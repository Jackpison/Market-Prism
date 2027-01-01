# MarketPrism

**How much stress is there in the economy and markets today, and what is causing it?** MarketPrism is a free dashboard that answers that with an early-warning score, follows which investment themes are getting attention and money, and puts both next to a century of market history.

[![CI](https://github.com/Jackpison/Market-Prism/actions/workflows/ci.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/ci.yml)
[![Macro data](https://github.com/Jackpison/Market-Prism/actions/workflows/fetch-data.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/fetch-data.yml)
[![Trend data](https://github.com/Jackpison/Market-Prism/actions/workflows/update_trends.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/update_trends.yml)
[![Watchdog](https://github.com/Jackpison/Market-Prism/actions/workflows/watchdog.yml/badge.svg)](https://github.com/Jackpison/Market-Prism/actions/workflows/watchdog.yml)

**Live site: https://jackpison.github.io/Market-Prism/** · [Alerts feed (Atom)](https://jackpison.github.io/Market-Prism/data/feed.xml)

A static site on GitHub Pages. No account, no backend, no build step. Data refreshes itself through GitHub Actions.

> **Research and education only, not financial advice.** The score is a thermometer, not an alarm. Warning levels are rules of thumb set with hindsight, and written history can contain mistakes. Check anything you rely on against primary sources.

![Overview, dark theme](docs/img/overview-dark.png)

| Overview, light | Early-warning radar | Narratives and capital |
|---|---|---|
| ![Overview, light theme](docs/img/overview-light.png) | ![Early-warning radar](docs/img/radar-dark.png) | ![Narratives and capital](docs/img/narratives-light.png) |

**Contents:** [Pages](#pages) · [The score](#the-score) · [How far to trust it](#how-far-to-trust-it) · [Data sources](#data-sources) · [Automation](#automation) · [Run your own copy](#run-your-own-copy) · [Development](#development) · [Project layout](#project-layout) · [Known limitations](#known-limitations)

## Pages

New to this? Open [Start here](https://jackpison.github.io/Market-Prism/#start). Every page also has a "How to read this page" guide in plain English.

| Group | Page | What it shows |
|---|---|---|
| | **Overview** | Today's score and level, what is driving it, what changed, what would move it, its history, and your own watchlist |
| | **Start here** | Six short steps using today's real numbers, questions to test yourself and a word list |
| **Macro** | **Radar** | Every warning sign against its warning and critical levels, with detail per sign, a heatmap, the track record and how much the signs repeat each other |
| | **Market map** | 31 world prices in six groups plus the investment themes, over a day, a month or three months; currencies and crypto refresh live |
| | **Yield curve** | Month-end US Treasury curves since 1990 |
| | **Stress test** | What an inflation, rate, oil or credit shock could do, and how uncertain that is |
| **Trends** | **Narratives** | 13 themes: who is talking about them and whether money is following |
| | **Capital & DeFi** | Where money appears to be flowing, by theme and in crypto |
| | **Asset network** | How one trend could affect other companies and materials |
| | **Smart money** | Unusual activity that may show what large investors are doing |
| **History** | **Timeline** | Year by year since 1926 |
| | **Past crises** | Ten market falls since 1990 replayed day by day against the score |
| | **Monthly explorer** | Every month since 1996: written events and computed numbers |
| | **Markets** | Long-run charts with events and recessions marked |
| **Learn** | **Docs** | The guide, research notes, backtest and method, with search |
| | **Data & sources** | Where every number comes from and how healthy each source is |

**Handy extras**
- `Ctrl/Cmd+K` or `/` searches pages, indicators and themes. Press `?` for all keyboard shortcuts.
- Open any indicator for its chart, history and sources, then copy a link to it (such as `#radar/vix`) or download CSV.
- Dark and light themes, phone layout, and an offline fallback that shows the last data your browser saw.
- The whole site is also published as one offline file, `marketprism.html`.

## The score

One number from 0 to 100, built from **22 scored indicators**. Each scores 0 while normal, 50 at its warning level and 100 at its critical level, in a straight line between.

| Area | Weight | Scored indicators |
|---|---|---|
| Yield curve | 20% | 10-year minus 3-month and 10-year minus 2-year Treasury spreads |
| Liquidity | 15% | Fed net liquidity, money supply (M2) |
| Credit and banks | 25% | High-yield, investment-grade and Baa spreads, financial stress index (St. Louis Fed), financial conditions (Chicago Fed), bank lending standards, regional bank shares |
| Currencies, commodities, inflation | 15% | Dollar, copper against gold, oil, expected inflation |
| Volatility | 10% | VIX, MOVE (bond volatility), CBOE SKEW (counts half) |
| Labor and growth | 15% | Sahm rule, jobless claims, consumer sentiment, building permits |

| Score | 0 to 25 | 25 to 45 | 45 to 65 | 65 and up |
|---|---|---|---|---|
| Level | Calm | Watch | Elevated | Critical |

Another **15 indicators are on trial**: they are shown but have zero weight. Every definition, level and source is in [docs/04](docs/04-indicator-framework.md), and the method is in [docs/09](docs/09-methodology.md).

## How far to trust it

The [backtest](docs/08-backtest.md), as run in December 2026 on data since 1990, found:

- The score reached Elevated before **2 of 4 recessions** and **3 of 4 bear markets**.
- About **half of its recession alerts were false**.
- The yield curve has the best record of the single signs. Several others did no better than chance.
- The signs overlap heavily: the 22 carry about as much separate information as 8.

Four recessions and four bear markets are very few events, so treat any hit rate with caution. The live figures are on [Radar](https://jackpison.github.io/Market-Prism/#radar) under "Track record".

**Rules the project keeps**
- Market numbers come from a downloaded series or a calculation, not typed by hand. (The dated backtest summaries in the docs and above are the exception.)
- Only free, citable sources. Proxies, opinions and experimental data are labelled, and a gap is shown instead of a guess.
- A past score uses each figure only from the date it was usually published.
- Written history is curated and carries a confidence mark. The running year is marked as unfinished.

## Data sources

All free. Fetched on a schedule, except the live prices.

| Source | Used for |
|---|---|
| FRED and ALFRED (St. Louis Fed) | Yields, spreads, liquidity, financial conditions, jobs, sentiment, permits, lending standards, NBER recession dates, earlier versions of revised series |
| Yahoo Finance | Shares, volatility, commodities, currencies, options skew, 13F holder changes |
| New York Fed | Global supply chain pressure |
| U.S. Treasury FiscalData | Federal debt and its average interest rate |
| Coinbase public prices | Live currencies and crypto, fetched by your browser (the only third-party request the site makes) |
| DefiLlama | DeFi value locked, stablecoin supply, trading volume |
| Hacker News, GitHub, arXiv, Wikipedia, GDELT, SEC EDGAR | How much each theme is being talked about and filed about |
| Y Combinator directory | Early-stage company clusters |
| Reddit (optional) | Extra source for themes; needs your own API keys |

## Automation

| Workflow | When (UTC) | What it does |
|---|---|---|
| Data · macro indicators | Weekdays 22:37 | Fetches series, scores indicators, rebuilds history and the yearly figures, validates, commits |
| Data · trend signals | Every 6 hours | Scores themes, capital flows, smart-money signals and DeFi |
| Data · alerts and feed | After either data run | Writes the alert log and Atom feed; opens GitHub issues for regime changes and scored indicators turning red |
| Data · freshness watchdog | Every 6 hours | Opens one issue while data is stale or a core source is failing, and closes it when fixed |
| Site · tests | Pushes to `main`, pull requests | Code, data, contrast, browser and accessibility tests |
| Site · offline snapshot | After a macro run | Publishes the one-file version |
| Site · reference screenshots | By hand | Renews the images the visual test compares against |

Scheduled runs on GitHub can start hours late, which is normal.

## Run your own copy

1. Fork the repository and enable GitHub Pages from the root of `main`.
2. Add the repository **variable** `SEC_CONTACT` with a real contact address. The SEC requires one from automated clients.
3. Add the **secret** `FRED_API_KEY` ([free key](https://fred.stlouisfed.org/docs/api/api_key.html)) for reliable downloads.
4. Optional: add the secrets `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET`.
5. Run the two data workflows once from the Actions tab. Until then the committed data is shown.

## Development

```bash
python3 -m http.server    # then open http://localhost:8000
```

There is nothing to install or build for the site itself. [CONTRIBUTING](.github/CONTRIBUTING.md) has the ground rules.

<details>
<summary><b>Data pipeline commands</b></summary>

The data is committed, so you only need these to change how it is made.

```bash
python3 scripts/fetch_market_data.py   # long-history monthly series
python3 scripts/fetch_macro.py         # daily macro series
python3 scripts/build_indicators.py    # indicators, heatmap, yield curve, stress betas
python3 scripts/backtest.py            # track record
python3 scripts/build_overlap.py       # how much the signs repeat each other
python3 scripts/build_history.py       # daily score since 1990 (add --rebuild only if scoring rules change)
python3 scripts/build_lead.py          # breadth history and lead times
python3 scripts/build_vintage.py       # the score as it was first published
python3 scripts/build_context.py       # monthly numbers and past crises
python3 scripts/build_monthly.py       # written monthly events
python3 scripts/build_yearly.py        # yearly summaries and figures
python3 scripts/fetch_trends.py        # theme signals
python3 scripts/alerts.py              # alert log and feed
python3 scripts/build_methodology.py   # regenerates docs/04 and docs/09
python3 scripts/build_single.py        # one-file build into dist/ (needs Node for esbuild)
```

Indicators are edited in `scripts/defs/indicator_defs.py`; run that file to regenerate `config/indicators.json`.

</details>

<details>
<summary><b>Tests</b></summary>

Python tests need only `pyyaml`, for the workflow check.

```bash
for t in tests/test_*.py tests/validate_data.py tests/check_contrast.py tests/check_workflows.py; do python3 $t || echo "FAILED $t"; done
node tests/regime_explain.mjs .
node tests/history_resample.mjs
TRENDS_OUT=/tmp/trends python3 tests/selftest_trends.py   # always set TRENDS_OUT, or it overwrites data/
```

Browser tests need Playwright and `axe-core@4.10.2`. Serve the site, copy `tests/*.mjs` to a folder outside the repository that has both, and run there:

```bash
node smoke.mjs http://localhost:8000/index.html      # every page, theme and screen size
node features.mjs http://localhost:8000/index.html   # links, downloads, charts, offline
node a11y.mjs http://localhost:8000/index.html       # serious and critical accessibility faults
```

`tests/visual.mjs` compares screenshots made on GitHub, so it is expected to differ on your machine. `tests/screens.mjs <folder> <url> --readme` renews the images in this README.

</details>

## Project layout

```
index.html        the single page; each view is a section
css/              styles; theme.css holds the design tokens and loads last
js/               app code; widgets/ has the page modules, plain.js the plain-language texts
vendor/           bundled chart libraries and fonts
config/           indicators, themes, network and market-map settings
scripts/          data pipeline; defs/ holds everything edited by hand
data/             downloaded series, computed results, history, alerts
docs/             guide, research notes, method, data schema, device checklist
tests/            unit, data, browser, accessibility and visual tests
img/              icons and social image
.github/          workflows, issue templates, contributing notes
sw.js             offline fallback
```

Data files are described in [docs/data-schema.md](docs/data-schema.md).

## Known limitations

- **News data is patchy.** GDELT often refuses requests from GitHub's shared servers, and its news tone rarely arrives. Themes are then scored from the other sources.
- **SEC Form D is a rough proxy.** It matches company names against keywords, so some themes never match and stay empty.
- **Two spreads cannot be backtested.** FRED gives only about 3 years of high-yield and investment-grade history.
- **The stress test explains little.** R-squared is roughly 0.02 to 0.27, and the page flags low fit.
- **Dealer gamma** comes from an unofficial public file that may disappear. It is not scored.
- **The backtest is optimistic**, because warning levels were chosen knowing what happened.
- **Alerts** are an Atom feed and GitHub issues only, with no email or push.
- **Not tested on real phones.** Phone layouts are checked by emulation; see the [device checklist](docs/device-checklist.md). The accessibility scan is not a full audit.
- **The repository grows**, since data is committed to `main`. A shallow clone (`--depth 1`) is enough for development.

## Credits

Charts by [Chart.js](https://www.chartjs.org/) and [vis-network](https://visjs.github.io/vis-network/), icons from [Lucide](https://lucide.dev/), font Archivo (SIL OFL). Licences for bundled files are in [vendor/LICENSES.md](vendor/LICENSES.md).

Component conventions follow the public documentation of [AlignUI](https://www.alignui.com/), and some interaction ideas were inspired by [21st.dev](https://21st.dev/), [React Bits](https://reactbits.dev/), [Magic UI](https://magicui.design/), [Uiverse](https://uiverse.io/), [Mobbin](https://mobbin.com/discover/) and [Aceternity UI](https://ui.aceternity.com/). The code here is an independent implementation, and the project is not affiliated with any of them.

Made by [Jackpison](https://github.com/Jackpison). Released under the [MIT licence](LICENSE).
