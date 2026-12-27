# Methodology and limits

MarketPrism turns public data into colours and one score. This page explains the choices behind it, and what they cannot tell you.

> **In short:** the numbers are real, but the warning levels are judgement calls made with knowledge of past crises. Use the site to understand conditions, not to time decisions.

## Where the numbers come from
Data comes from free public sources, mainly FRED (the St. Louis Fed's database), Yahoo Finance, the US Treasury and DefiLlama. Figures are downloaded, never typed in. The descriptions of past years and months are written by hand. [Data & sources](https://jackpison.github.io/Market-Prism/#about) lists every source and whether it is working.

## How a status is set
Each sign has a warning level and a critical level. Passing the first turns it yellow, and passing the second turns it red. [The indicators](https://jackpison.github.io/Market-Prism/#learn/indicators) explains how signs are combined into the score.

## Who chose the levels
The maintainer did, based on commonly used values, such as an inverted yield curve or the Sahm rule's 0.5 points. No computer search was used to find the "best" levels. They were still chosen **with hindsight**, knowing how past crises went. That makes any test of the past look better than it should.

## How far to trust the track record
- Only four US recessions have started since 1990.
- Figures count from their usual publication date, but in today's corrected form.
- A good record means a sign was useful in those few cases. It does not mean it will be next time.

[Backtest](https://jackpison.github.io/Market-Prism/#learn/backtest) has the results.

## How the history was rebuilt
The daily score goes back to 1990, but the site began saving it live only in November 2026. Earlier days were calculated from today's data. Early years also use fewer signs, because some data did not exist yet. Overview compares this rebuilt history with one based on figures as they were first published.

## How the stress test works
It uses simple statistical links between share prices, interest rates and oil in the past. Those links explain only a small part of the movement, so treat the results as a direction and not an amount. Effects that could not be measured use assumptions, and these are labelled.

## When data is late or missing
- Every sign shows the date of its latest figure, and a clock icon appears when that is older than usual.
- Some sources are optional, such as GDELT, Reddit and SEC filings. They can fail without affecting the score.
- Nothing is filled in with a guess.

## All warning levels
Signs marked "trial" are shown but do not count towards the score.

| Sign | Area | Updated | Yellow | Red |
|---|---|---|---|---|
| 10Y-3M Treasury spread | Yield curve | Daily | below 0.5 points | below 0 points |
| 10Y-2Y Treasury spread | Yield curve | Daily | below 0.5 points | below 0 points |
| Fed net liquidity, 6M change | Liquidity | Weekly | below -2% | below -6% |
| US M2 growth, YoY | Liquidity | Monthly | below 4% | below 0% |
| High-yield OAS | Credit & banks | Daily | above 4.5% | above 6.5% |
| Investment-grade OAS | Credit & banks | Daily | above 1.6% | above 2.5% |
| St. Louis Fed Financial Stress Index | Credit & banks | Weekly | above 0 | above 1.5 |
| Regional banks drawdown (KRE) | Credit & banks | Daily | below -15% | below -25% |
| US dollar momentum, 6M | FX, commodities, inflation | Daily | above 6% | above 12% |
| Copper/Gold ratio, 6M change | FX, commodities, inflation | Daily | below -8% | below -15% |
| WTI oil, 3M move (absolute) | FX, commodities, inflation | Daily | 25% either way | 45% either way |
| 10Y breakeven inflation (de-anchoring) | FX, commodities, inflation | Daily | 0.5 points away from 2.25% | 0.9 points away from 2.25% |
| VIX | Volatility | Daily | above 22 | above 30 |
| MOVE (bond volatility) | Volatility | Daily | above 110 | above 140 |
| Sahm rule indicator | Labor & growth | Monthly | above 0.3 points | above 0.5 points |
| CBOE SKEW (trial) | Volatility | Daily | above 145 | above 160 |
| Dealer gamma exposure, GEX (trial) | Volatility | Daily | below 2 $bn | below 0 $bn |
| Chicago Fed financial conditions (NFCI) | Credit & banks | Weekly | above -0.2 | above 0.3 |
| Baa corporate bond spread | Credit & banks | Daily | above 2.6 points | above 3.6 points |
| Initial jobless claims, 4-week avg, yoy | Labor & growth | Weekly | above 10% | above 25% |
| Consumer sentiment (U. Michigan) | Labor & growth | Monthly | below 60 | below 45 |
| Building permits, yoy | Labor & growth | Monthly | below -10% | below -25% |
| Bank lending standards (SLOOS) | Credit & banks | Quarterly | above 10% | above 30% |
| CCC and lower high-yield spread (trial) | Credit & banks | Daily | above 15% | above 22% |
| Continuing jobless claims, yoy (trial) | Labor & growth | Weekly | above 10% | above 25% |
| VIX term structure, VIX / VIX3M (trial) | Volatility | Daily | above 1 x | above 1.15 x |
| SOFR minus fed funds rate (trial) | Liquidity | Daily | above 0.15 points | above 0.4 points |
| BBB corporate spread (trial) | Credit & banks | Daily | above 1.75 points | above 3 points |
| 10-year real yield (trial) | Liquidity | Daily | above 2.25% | above 3% |
| Bank reserves at the Fed, yoy (trial) | Liquidity | Weekly | below -20% | below -30% |
| Job openings, yoy (trial) | Labor & growth | Monthly | below -10% | below -25% |
| Credit-card delinquency rate (trial) | Credit & banks | Quarterly | above 5% | above 6% |
| Economic policy uncertainty (trial) | Volatility | Monthly | above 200 | above 300 |
| Atlanta Fed GDPNow estimate (trial) | Labor & growth | Quarterly | below 1% | below 0% |
| U.S. federal debt growth, yoy (trial) | Liquidity | Daily | above 10% | above 18% |
| Average interest rate on federal debt (trial) | Liquidity | Monthly | above 4% | above 5% |
| Global supply chain pressure (NY Fed, trial) | FX, commodities, inflation | Monthly | above 1 sd | above 2 sd |

## For developers
Levels and weights are in `config/indicators.json`, which `scripts/defs/indicator_defs.py` generates. This page is written by `scripts/build_methodology.py`, so change the text there.
