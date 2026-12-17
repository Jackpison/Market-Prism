# Data schema

## data/yearly/overview.json (101 rows, 1926-2026)
| field | type | meaning |
|---|---|---|
| year | int | calendar year |
| headline | string | key events and market-relevant facts |
| summary | string (500-1000 chars) | curated narrative for the year, written in `scripts/defs/year_summaries_*.py`; 2026 is generated from data until the year closes |
| regime | string | short label for the market/cycle phase |
| impact | 0-5 | subjective market/economic significance (0 = not yet rated) |
| tags | string[] | topics for filtering (e.g. `dotcom`, `fed`, `oil`) |
| confidence | high / medium / low | how well-sourced the entry is |
| metrics | object or null | computed by `scripts/build_yearly.py` from `data/market/`: S&P 500 / Nasdaq / gold calendar-year % change (where the series exist), CPI Dec/Dec %, December-average fed funds and 10Y yield, average unemployment and WTI, recession months |

## data/monthly/YYYY.json (12 rows per file)
| field | type | meaning |
|---|---|---|
| month | `YYYY-MM` | month |
| event | string or null | the standout event(s); null = none confidently identified |
| market_effect | string | impact or context |
| metrics | object or null | filled later from `data/market/` |
| confidence | high / context-only | `context-only` = no standout event, regime context only |

## data/market/*.csv
Raw monthly series downloaded by `scripts/fetch_market_data.py` (FRED, Yahoo Finance, Stooq).

## data/history/composite_daily.csv

One row per weekday from 1990-01-01: `date, composite, <one column per category>, n, src`.

- `composite` and the category columns are 0 to 100, scored exactly like the dashboard and the backtest (`scripts/build_history.py` reuses `scripts/build_indicators.py`). Blank category = no data that day.
- `n` is how many scored indicators had data that day. It is 5 in 1990 and 22 today, so early values rest on much less evidence. Read them as a rough guide only.
- `src` says where the row came from: `recon` = reconstructed once from the data as it stands today (final, revised values, not what was published at the time); `live` = computed on the day itself; `fill` = a skipped day computed later because a run was missed.
- Rows are never rewritten. Only today's own `live` row is refreshed if the job runs twice in a day.
- Dates are observation dates, not release dates: a series is treated as known from the date it refers to, even though some (such as weekly claims or monthly surveys) are published days or weeks later. The backtest scores the same way and also uses revised data (see `docs/08-backtest.md`), so both inherit this optimism.

## data/history/indicators_log.csv

`date, id, value, score, status, asof, age_days`: one row per indicator per day as the pipeline reported it. It starts on the day the logging was added and only grows. Use it to study how readings, revisions and data staleness actually looked at the time.

## data/history/sources_log.csv

`date, source, ok, fail, state`: one row per data source per day (requests that worked, requests that failed, and the source state). The `fred` row summarises the FRED downloads. Use it to see how often a source such as GDELT or SEC Form D fails.

All three files are written by `python scripts/build_history.py`, which the daily workflow runs after the indicators and the backtest.

## Experimental series

`macro/BAMLH0A3HYC.csv`, `CCSA.csv`, `SOFR.csv`, `DFF.csv` (FRED) and `vix3m.csv` (Yahoo `^VIX3M`) feed the five weight-0 indicators. SOFR starts in April 2018 and FRED serves about 3 years of ICE spread history.

Six more weight-0 indicators use FRED series `WRESBAL` (bank reserves), `BAMLC0A4CBBB` (BBB spread; about 3 years of history), `DFII10` (10-year real yield), `JTSJOL` (job openings), `DRCCLACBS` (credit-card delinquency, quarterly) and `USEPUINDXM` (economic policy uncertainty, monthly). Their thresholds are heuristics that have not been backtested, so they stay unscored until reviewed.

Three more use `GDPNOW` (Atlanta Fed GDP nowcast, via FRED) and two files written from the U.S. Treasury FiscalData API (no key): `macro/DEBTPENNY.csv` (total public debt, daily) and `macro/AVGINTMKT.csv` (average interest rate on marketable debt, monthly). Debt growth jumped in 2008-09 and 2020, so it is a coincident signal. All are weight 0 with unbacktested thresholds.

`macro/GSCPI.csv` is the New York Fed's Global Supply Chain Pressure Index (monthly, standard deviations from average). The NY Fed publishes it only as a legacy `.xls` file, so `fetch_macro.py` reads it with `xlrd`, which the data workflow installs (pinned 2.0.2). If xlrd is missing or the format changes, that series fails and the indicator goes stale rather than breaking the run.

## data/history/breadth_daily.csv

`date, warn, red, n`: for every weekday since 1990, how many of the scored indicators (weight above 0) had a score of 50 or more (`warn`), 100 or more (`red`), out of the `n` that had data that day. `n` grows over the years, so compare shares, not counts. Regenerated from the raw data on every run by `scripts/build_lead.py`.

## data/history/lead_times.json

How each scored indicator behaved before past rises of the composite to Elevated (45). `episodes` lists the dates the composite first reached 45 after at least 90 days below it. Per indicator: `covered` (episodes with any score in the 180 days before), `hit` (of those, warned at some point in that window), `median_lead` (days before the episode of the first warning in the window; a value near 180 only means "already warning when the window opened"), `precision` (share of its warning days followed by an episode within 180 days) and `warn_days`. Descriptive only: few episodes, overlapping windows, revised data, and the composite includes each indicator, so it is partly circular.

## data/history/composite_asof.csv, indicators_asof.csv, vintage_coverage.json

Release-date history: the composite as it would have been computed at each month-end from the data that existed then, next to today's reconstruction. Built by `scripts/build_vintage.py` from FRED's archive (ALFRED, no key).

`composite_asof.csv` has `date, asof, revised, n_vint`: the month-end composite from vintage data, the month-end composite from today's data, and how many of the seven revision-prone inputs had a true vintage that month (0 means both columns are identical). `indicators_asof.csv` has `date, id, asof_value, asof_score, revised_value, revised_score` for the indicators built on those inputs. `vintage_coverage.json` lists the first month each series has a vintage and summary differences.

Only the inputs that get revised are swapped: money supply (`M2SL`), unemployment (`UNRATE`, behind the Sahm rule), 4-week jobless claims (`IC4WSA`), consumer sentiment (`UMCSENT`), building permits (`PERMIT`) and the two financial-conditions indices (`NFCI`, `STLFSI4`). Market prices and rates are not revised. A series with no vintage that early (the archive starts later for some) falls back to today's data for that month. The as-of columns are frozen once written; the revised columns are recomputed every run. The workflow adds the newest completed month-end each month; the first backfill from January 2010 is slow (about 10 seconds per request).

## data/history/ind/<id>.csv

One file per indicator: `date, value`. The value is the derived number the dashboard shows for that indicator (for example a year-on-year change or a drawdown, not the raw series), at the series' own native frequency since 1990, or since the source starts (FRED serves only about 3 years of credit spreads). Unlike the logs these files are regenerated from the raw data on every run, so data revisions flow through. The drawer draws the warn and critical lines from `latest.json`, and only offers day or week resolution when the series is really published that often.
