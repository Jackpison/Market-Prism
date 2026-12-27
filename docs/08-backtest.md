# Backtest: did the signs work before?

A backtest replays history to see whether each sign gave a warning before trouble came. This page explains the test and what it found.

> **In short:** the yield curve has the best record before recessions. The overall score ranks risky months well, but it missed two of four recessions and half of its alerts were false. Treat it as a thermometer, not an alarm.

## What the test found
Figures from the review in December 2026. The latest ones are on [Radar](https://jackpison.github.io/Market-Prism/#radar) under "Track record".

| Question | Result for the overall score |
|---|---|
| Did it reach Elevated before recessions? | 2 of 4 |
| Did it reach Elevated before bear markets? | 3 of 4 |
| How early, before those recessions? | 13.5 months, typically |
| How many recession alerts were false? | 5 of 10 |
| How well did it rank risky months? | 0.84, where 0.5 is a coin flip and 1.0 is perfect |

| Record before recessions | Signs |
|---|---|
| Best | 10-year minus 3-month spread, 10-year minus 2-year spread |
| Useful | Building permits, jobless claims, financial conditions (NFCI), lending standards, copper against gold |
| Weak | Financial stress index, regional banks, VIX, expected inflation |
| No better than chance | Money growth, net liquidity, oil, dollar, Baa spread, MOVE, SKEW, consumer sentiment, Sahm rule |
| Cannot be tested | High-yield and investment-grade spreads: only about 3 years of free data |

"No better than chance" does not make a sign useless. The Sahm rule, for example, is meant to confirm a recession as it begins, not to warn a year ahead.

## Ten market falls
[Past crises](https://jackpison.github.io/Market-Prism/#crises) replays ten falls in US shares since 1990. In the year before the peak, the score had reached Elevated ahead of only 3 of them, and it was not Elevated on the peak day of any. It rose by at least 10 points during all ten. We picked these ten because they are well known, so they are examples and not a fair sample.

## How the test works
- **Period:** the end of every month since 1990, or since a sign's data begins.
- **No peeking:** a figure counts only from the date it is usually published. April unemployment is unknown until May.
- **Recessions:** a US recession, as dated by the NBER, starts within the next 12 months.
- **Bear markets:** a fall of 20% or more in the S&P 500 begins within the next 12 months.
- **An alert:** a sign scores 50 or more, or the overall score reaches 45.
- **A hit:** an alert appeared in the 18 months before the event.
- **A false alarm:** no event followed an alert within 18 months.
- **Track record (AUC):** the chance that a month before a recession scored higher than an ordinary month. We call 0.65 and above "useful", 0.55 to 0.65 "weak", and anything lower "no skill".

## Do the signs repeat each other?
Partly. The 22 scored signs carry about as much separate information as 8 unrelated ones. The two yield-curve spreads are the closest pair. We compared three other ways of weighting the signs, and none warned better, so the weights stayed as they are.

## The signs on trial
Fifteen more signs are shown but do not count towards the score. None has earned a place yet, and most cover only one to three recessions, too few to separate skill from luck. For example, growth in government debt jumps after a recession starts, so it cannot warn of one.

## Why to be careful
- **Four recessions are very few.** One different result moves a rate by 25 points.
- **Warning levels were chosen with hindsight,** which flatters the results.
- **Figures are in today's corrected form.** People at the time saw earlier versions.
- **The past may not repeat.** A good record does not mean a sign will work next time.

## For developers
`scripts/backtest.py` writes `data/indicators/backtest.json`. Publication delays are in `config/indicators.json` under `release_lag`. The overlap test is `scripts/build_overlap.py` and the ten falls come from `scripts/build_context.py`.
