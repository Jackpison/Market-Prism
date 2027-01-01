# Data schema

## data/yearly/overview.json (102 rows, 1926-2027)
| field | type | meaning |
|---|---|---|
| year | int | calendar year |
| headline | string | key events and market-relevant facts |
| summary | string (500-1000 chars) | curated narrative for the year, written in `scripts/defs/year_summaries_*.py`; the running year is generated from data until it closes |
| regime | string | short label for the market/cycle phase |
| impact | 0-5 | subjective market/economic significance (0 = not yet rated) |
| tags | string[] | topics for filtering (e.g. `dotcom`, `fed`, `oil`) |
| confidence | high / medium / low | how well-sourced the entry is |
| metrics | object or null | computed by `scripts/build_yearly.py` from `data/market/`: S&P 500 / Nasdaq / gold calendar-year % change (where the series exist), CPI Dec/Dec %, December-average fed funds and 10Y yield, average unemployment and WTI, recession months |

## data/monthly/YYYY.json (12 rows per file)
Built by `scripts/build_monthly.py` from `scripts/defs/months_*.py`. The running year has its own file (`months_2027.py`) and is updated by hand; its JSON file appears once it has a first event.

| field | type | meaning |
|---|---|---|
| month | `YYYY-MM` | month |
| event | string or null | the standout event(s); null = none confidently identified |
| market_effect | string | impact or context |
| metrics | object or null | unused; the computed numbers are in `metrics.json` below |
| confidence | high / context-only | `context-only` = no standout event, regime context only |

## data/market/*.csv
Raw monthly series downloaded by `scripts/fetch_market_data.py` (FRED, Yahoo Finance, Stooq).

## data/history/composite_daily.csv

One row per weekday from 1990-01-01: `date, composite, <one column per category>, n, src`.

- `composite` and the category columns are 0 to 100, scored exactly like the dashboard and the backtest (`scripts/build_history.py` reuses `scripts/build_indicators.py`). Blank category = no data that day.
- `n` is how many scored indicators had data that day. It is 5 in 1990 and 22 today, so early values rest on much less evidence. Read them as a rough guide only.
- `src` says where the row came from: `recon` = reconstructed once from the data as it stands today (final, revised values, not what was published at the time); `live` = computed on the day itself; `fill` = a skipped day computed later because a run was missed.
- Rows are never rewritten. Only today's own `live` row is refreshed if the job runs twice in a day.
- Each figure counts from its usual publication date (`release_lag` days after the period it describes), so nothing is known before it was out. Values are still today's revised ones (see `docs/08-backtest.md`). Files in `data/history/ind/` keep observation dates.

## data/history/indicators_log.csv

`date, id, value, score, status, asof, age_days`: one row per indicator per day as the pipeline reported it. It starts on the day the logging was added and only grows. Use it to study how readings, revisions and data staleness actually looked at the time.

## data/history/sources_log.csv

`date, source, ok, fail, state`: one row per data source per day (requests that worked, requests that failed, and the source state). The `fred` row summarises the FRED downloads. Use it to see how often a source such as GDELT or SEC Form D fails.

All three files are written by `python scripts/build_history.py`, which the daily workflow runs after the indicators and the backtest.

## Experimental series

`macro/BAMLH0A3HYC.csv`, `CCSA.csv`, `SOFR.csv`, `DFF.csv` (FRED) and `vix3m.csv` (Yahoo `^VIX3M`) feed the five weight-0 indicators. SOFR starts in April 2018 and FRED serves about 3 years of ICE spread history.

Six more weight-0 indicators use FRED series `WRESBAL` (bank reserves), `BAMLC0A4CBBB` (BBB spread; about 3 years of history), `DFII10` (10-year real yield), `JTSJOL` (job openings), `DRCCLACBS` (credit-card delinquency, quarterly) and `USEPUINDXM` (economic policy uncertainty, monthly). Their thresholds are heuristics that are not tuned to outcomes (see `docs/08-backtest.md` for how each one did), so they stay unscored.

Three more use `GDPNOW` (Atlanta Fed GDP nowcast, via FRED) and two files written from the U.S. Treasury FiscalData API (no key): `macro/DEBTPENNY.csv` (total public debt, daily) and `macro/AVGINTMKT.csv` (average interest rate on marketable debt, monthly). Debt growth jumped in 2008-09 and 2020, so it is a coincident signal. All are weight 0.

`macro/GSCPI.csv` is the New York Fed's Global Supply Chain Pressure Index (monthly, standard deviations from average). The NY Fed publishes it only as a legacy `.xls` file, so `fetch_macro.py` reads it with `xlrd`, which the data workflow installs (pinned 2.0.2). If xlrd is missing or the format changes, that series fails and the indicator goes stale rather than breaking the run.

## data/history/breadth_daily.csv

`date, warn, red, n`: for every weekday since 1990, how many of the scored indicators (weight above 0) had a score of 50 or more (`warn`), 100 or more (`red`), out of the `n` that had data that day. `n` grows over the years, so compare shares, not counts. Regenerated from the raw data on every run by `scripts/build_lead.py`.

## data/history/lead_times.json

How each scored indicator behaved before past rises of the composite to Elevated (45, after at least 90 days below it). For each indicator the rises are found on the composite computed without that indicator. `covered`, `hit` (it warned in the 180 days before, the day itself not counted) and `precision` (share of warning days followed by a rise within 180 days, leaving out days whose outcome is not known yet and days already Elevated) come with their chance levels: `window_rate` for `hit / covered` and `base_rate` for `precision`. Without a clear gap to chance the indicator showed no early-warning value here. `median_lead` is capped at 180. There are only 5 to 12 rises per indicator, and the data are revised and dated by period.

## data/history/composite_asof.csv, indicators_asof.csv, vintage_coverage.json

Release-date history at month-ends since January 2010, built by `scripts/build_vintage.py` from FRED's archive (ALFRED, no key).

`composite_asof.csv` has `date, asof, known, revised, n_vint`:

- `asof`: the composite from the data that was out at the time.
- `known`: today's revised values, but only for the exact observations that had been released by then. `asof - known` is the effect of revisions.
- `revised`: the reconstruction as `composite_daily.csv` does it, using each series' usual release delay. `known - revised` is what is left because real release dates vary around the usual one.
- `n_vint`: how many of the eight late or revised inputs had a true archive version that month.

`indicators_asof.csv` has `date, id, asof_obs, asof_value, asof_score, revised_value, revised_score` (`asof_obs` is the newest observation out by then). `vintage_coverage.json` lists the first month each series has a version and summary differences.

The inputs are `M2SL`, `UNRATE`, `IC4WSA`, `UMCSENT`, `PERMIT`, `DRTSCILM`, `NFCI` and `STLFSI4`. Where the archive has no earlier version (NFCI before May 2011, STLFSI4 before November 2022), today's value is used. As-of columns are frozen once written; the others are recomputed every run. A month where a request fails is left out and retried.

## data/history/ind/<id>.csv

One file per indicator: `date, value`. The value is the derived number the dashboard shows for that indicator (for example a year-on-year change or a drawdown, not the raw series), at the series' own native frequency since 1990, or since the source starts (FRED serves only about 3 years of credit spreads). Unlike the logs these files are regenerated from the raw data on every run, so data revisions flow through. The drawer draws the warn and critical lines from `latest.json`, and only offers day or week resolution when the series is really published that often.

## data/monthly/metrics.json
Built by `scripts/build_context.py`. `columns` names the fields of each array in `rows`, one row per month since January 1996: percentage change of the S&P 500, Nasdaq and gold (`spx`, `ndq`, `gold`), month-end or monthly `y10`, `fedfunds`, `cpi` (year on year), `unemp`, `oil`, `vix`, the composite `score` with its change and the area that moved it most (`mover`, `mover_chg`), and `recession` (1 or 0). `partial` is the running month and `written` lists the years that have an event file.

## data/history/crises.json
Ten falls, defined in `scripts/defs/crises.py`; every number is computed. `peak`, `low` and `recovered` are closing dates of the S&P 500, `score` holds the composite around the fall, `elevated_days` of `days_before` counts days at 45 or more in the year before the peak, `warn_peak` and `warn_low` list indicators in warning, and `path` is the price and score line for the chart.

## data/indicators/overlap.json
`effective` is the number of unrelated indicators that would carry the same information as the `scored` ones, `pairs` the closest pairs, `schemes` today's composite under other weights with the share of past months in the same regime, and `leave_out` the effect of dropping single indicators.

## data/trends_eval.json
Did a trend label say anything about the next 30 days? Mean return of the theme's shares minus SPY per label. `periods` counts separate 30-day stretches; below `min_periods` the `verdict` is `too_early` and the site says so.

## data/macro_data.json: map_quotes
Last price and change over a day, a month and three months for each symbol in `config/market_map.json`.
