# Backtest: did each signal fire before downturns?

`scripts/backtest.py` produces `data/indicators/backtest.json`, shown in the Radar tab under "Track record".

## Method
- **Sample:** month-end data from 1990 (each indicator starts when its data starts). Scores use `scripts/build_indicators.py`, exactly as the live site does, including staleness rules. Each figure counts only from its usual publication date (`release_lag` in `config/indicators.json`, checked against FRED's archive), so April unemployment is unknown until May.
- **Targets:** (1) a new NBER recession starts within the next 12 months; (2) an S&P 500 bear market (-20% from a monthly-close peak) begins within the next 12 months. Months already inside a recession / bear market are excluded.
- **AUC:** probability that a pre-event month scores higher than a non-event month (Mann-Whitney). 0.5 = no skill; the verdict labels use >= 0.65 *Useful*, 0.55-0.65 *Weak*, below 0.55 *No skill*.
- **Hit rate:** share of events preceded by an alert (score >= 50; composite >= 45) in the prior 18 months. **Median lead:** months from the first alert in the prior 24 months to the event.
- **False alarms:** share of alert episodes (runs of consecutive alert months) with no event in the following 18 months. Recent episodes too young to judge are left out.

## Reading the results (as of the last run)
- The 10Y-3M and 10Y-2Y spreads and the composite score show real skill for recessions (AUC about 0.7 to 0.9) but with many false alarms.
- Some signals do not beat a coin flip on this sample (e.g. M2 growth, net liquidity, MOVE, SKEW, the Sahm rule, which is a coincident indicator by design). Consider lowering their weight in `config/indicators.json`; the backtest does not change weights automatically.
- HY and IG OAS cannot be tested: FRED serves about 3 years of history.

## Experimental indicators (weight 0)
They are in the same table and none has earned a weight yet. Most cover only one to three recessions, so their numbers cannot separate skill from luck. Thresholds are set from each series' own distribution (how unusual a reading is), not fitted to these few events. Review of December 2026:
- **Changed:** bank reserves (warning at -20% yoy, critical at -30%; the old -5% was in warning 37% of the time) and credit-card delinquency (warning at 5.0%; the old 4.5% was in warning a third of the time).
- **Cannot be judged:** CCC and BBB spreads (about 3 years of data, never in warning), GDPNow (its history shows only each quarter's final estimate, and it covers one recession).
- **No sign of early warning:** debt growth (recession AUC about 0.2: borrowing jumps after a recession starts), policy uncertainty, and the supply chain index for recessions.
- **Context, not signals:** the real yield and the average interest rate on federal debt describe how tight money is and move over years.

## Do the signs repeat each other?
`scripts/build_overlap.py` compares monthly scores since 1990. The 22 scored signs carry about as much separate information as 8 unrelated ones. The closest pairs are the two yield-curve spreads (correlation 0.80) and the two financial stress indexes (0.74).

It also recomputes the score with other weights: every area equal, every indicator equal, and overlapping indicators sharing one vote. The results stay within a few points of each other, so the weights in use were left as they are. Current figures are on the Radar page.

## Did the score warn before past falls?
`scripts/build_context.py` replays ten falls in US shares since 1990. In the year before the peak the score reached Elevated (45) ahead of only 3 of them, and it was at Elevated on the peak day in none. It climbed at least 10 points during all ten. It measures stress as it happens; it does not ring in advance. The ten were chosen by hand as well-known falls, so this is an illustration and not a sample.

## Limits
Only four recessions and a handful of bear markets exist in the sample, so each rate rests on very few independent events. Twelve-month labels overlap. Data are current vintages (revised), and the thresholds were chosen with hindsight, so results are optimistic compared with real-time use. Until December 2026 figures were dated by the period they describe. Correcting that barely moved the composite's recession AUC (0.85 to 0.84), but its hits at 45 fell from 3 of 4 recessions to 2 of 4: with so few events, one crossing changes the rate by 25 points. Use this as a sanity check on each signal, not as proof of forecasting skill.
