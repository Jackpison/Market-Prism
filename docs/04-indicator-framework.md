# The indicators

MarketPrism follows 37 public measures of the economy and markets. 22 of them make up the score, and 15 more are on trial. This page says what each one means and when it turns yellow or red.

> **In short:** each sign gets 0 to 100 points. 50 is the warning level and 100 is the critical level. The score is a weighted average of six areas.

## How the score is built
1. **Each sign gets points.** A calm reading scores 0, the warning level scores 50 and the critical level scores 100. Readings in between get points in between.
2. **Signs are averaged by area.** There are six areas, listed below.
3. **Areas are combined.** Some areas count for more than others.
4. **The result gets a level.** Below 25 is Calm, 25 to 45 is Watch, 45 to 65 is Elevated, and 65 or more is Critical.

If an area has no data, the others share its weight.

## The six areas
| Area | Share of the score | Signs |
|---|---|---|
| Yield curve | 20% | 2 |
| Liquidity | 15% | 2 |
| Credit & banks | 25% | 7 |
| FX, commodities, inflation | 15% | 4 |
| Volatility | 10% | 3 |
| Labor & growth | 15% | 4 |

The tables below list every sign. Select a name to see its chart, history and source.

## Yield curve
| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [10Y-3M Treasury spread](https://jackpison.github.io/Market-Prism/#radar/t10y3m) | Long-term minus short-term interest rates. Below zero has often come before recessions. | below 0.5 points | below 0 points |
| [10Y-2Y Treasury spread](https://jackpison.github.io/Market-Prism/#radar/t10y2y) | The gap between 10-year and 2-year rates. Below zero means markets expect rate cuts. | below 0.5 points | below 0 points |

## Liquidity
| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [Fed net liquidity, 6M change](https://jackpison.github.io/Market-Prism/#radar/netliq) | How much Fed cash is available to markets, compared with six months ago. | below -2% | below -6% |
| [US M2 growth, YoY](https://jackpison.github.io/Market-Prism/#radar/m2yoy) | How fast the amount of money in the economy is growing. | below 4% | below 0% |

## Credit & banks
| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [High-yield OAS](https://jackpison.github.io/Market-Prism/#radar/hyoas) | Extra interest that risky companies pay to borrow. It rises when lenders worry. | above 4.5% | above 6.5% |
| [Investment-grade OAS](https://jackpison.github.io/Market-Prism/#radar/igoas) | Extra interest that solid companies pay to borrow. | above 1.6% | above 2.5% |
| [St. Louis Fed Financial Stress Index](https://jackpison.github.io/Market-Prism/#radar/stlfsi) | One score for strain across many financial markets. Zero is normal. | above 0 | above 1.5 |
| [Regional banks drawdown (KRE)](https://jackpison.github.io/Market-Prism/#radar/kre) | How far regional bank shares are below their recent high. | below -15% | below -25% |
| [Chicago Fed financial conditions (NFCI)](https://jackpison.github.io/Market-Prism/#radar/nfci) | How easy it is to borrow across the financial system. Above zero is tighter than average. | above -0.2 | above 0.3 |
| [Baa corporate bond spread](https://jackpison.github.io/Market-Prism/#radar/baa10y) | Extra interest that average-quality companies pay over the government. | above 2.6 points | above 3.6 points |
| [Bank lending standards (SLOOS)](https://jackpison.github.io/Market-Prism/#radar/sloos) | Share of banks making business loans harder to get. | above 10% | above 30% |

## FX, commodities, inflation
| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [US dollar momentum, 6M](https://jackpison.github.io/Market-Prism/#radar/usd) | How much the dollar has moved in six months. A fast rise squeezes borrowers worldwide. | above 6% | above 12% |
| [Copper/Gold ratio, 6M change](https://jackpison.github.io/Market-Prism/#radar/cugold) | Copper compared with gold. It falls when investors prefer safety to growth. | below -8% | below -15% |
| [WTI oil, 3M move (absolute)](https://jackpison.github.io/Market-Prism/#radar/oil) | Size of the three-month oil price move. A large move either way is a shock. | 25% either way | 45% either way |
| [10Y breakeven inflation (de-anchoring)](https://jackpison.github.io/Market-Prism/#radar/be10) | How far expected inflation has drifted from its usual level. | 0.5 points away from 2.25% | 0.9 points away from 2.25% |

## Volatility
| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [VIX](https://jackpison.github.io/Market-Prism/#radar/vix) | How big the stock-market swings are that traders expect over the next month. | above 22 | above 30 |
| [MOVE (bond volatility)](https://jackpison.github.io/Market-Prism/#radar/move) | How big the swings are that traders expect in government bonds. | above 110 | above 140 |
| [CBOE SKEW](https://jackpison.github.io/Market-Prism/#radar/skew) | How much traders pay to insure against a sudden stock-market crash. | above 145 | above 160 |

## Labor & growth
| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [Sahm rule indicator](https://jackpison.github.io/Market-Prism/#radar/sahm) | How far unemployment has risen from its recent low. A sign that a recession may be starting. | above 0.3 points | above 0.5 points |
| [Initial jobless claims, 4-week avg, yoy](https://jackpison.github.io/Market-Prism/#radar/claims) | New applications for unemployment benefits, compared with a year ago. | above 10% | above 25% |
| [Consumer sentiment (U. Michigan)](https://jackpison.github.io/Market-Prism/#radar/umcsent) | How confident households feel about their finances and the economy. | below 60 | below 45 |
| [Building permits, yoy](https://jackpison.github.io/Market-Prism/#radar/permits) | Permits to build new homes, compared with a year ago. Housing often turns first. | below -10% | below -25% |

CBOE SKEW counts for half as much as the other signs in its area.

## On trial
These are shown on Radar but do not change the score.

| Sign | What it tells you | Yellow | Red |
|---|---|---|---|
| [Dealer gamma exposure, GEX](https://jackpison.github.io/Market-Prism/#radar/gex) | Whether option dealers are likely to calm or amplify daily stock moves. | below 2 $bn | below 0 $bn |
| [CCC and lower high-yield spread](https://jackpison.github.io/Market-Prism/#radar/ccc) | Extra interest that the very riskiest companies pay to borrow. | above 15% | above 22% |
| [Continuing jobless claims, yoy](https://jackpison.github.io/Market-Prism/#radar/ccsa) | People still receiving unemployment benefits, compared with a year ago. | above 10% | above 25% |
| [VIX term structure, VIX / VIX3M](https://jackpison.github.io/Market-Prism/#radar/vixterm) | Whether traders fear the next month more than the next three. Above 1 is acute stress. | above 1 x | above 1.15 x |
| [SOFR minus fed funds rate](https://jackpison.github.io/Market-Prism/#radar/sofrgap) | Whether overnight cash costs more than the Fed intends. A sign of cash shortage. | above 0.15 points | above 0.4 points |
| [BBB corporate spread](https://jackpison.github.io/Market-Prism/#radar/bbb) | Extra interest paid by companies one step above "junk" rating. | above 1.75 points | above 3 points |
| [10-year real yield](https://jackpison.github.io/Market-Prism/#radar/realy10) | The cost of 10-year borrowing after inflation. | above 2.25% | above 3% |
| [Bank reserves at the Fed, yoy](https://jackpison.github.io/Market-Prism/#radar/reserves) | Cash that banks hold at the Fed, compared with a year ago. | below -20% | below -30% |
| [Job openings, yoy](https://jackpison.github.io/Market-Prism/#radar/jolts) | Open jobs, compared with a year ago. Hiring slows before layoffs start. | below -10% | below -25% |
| [Credit-card delinquency rate](https://jackpison.github.io/Market-Prism/#radar/ccdelinq) | Share of credit-card debt that is overdue. | above 5% | above 6% |
| [Economic policy uncertainty](https://jackpison.github.io/Market-Prism/#radar/epu) | How often newspapers write about uncertain economic policy. | above 200 | above 300 |
| [Atlanta Fed GDPNow estimate](https://jackpison.github.io/Market-Prism/#radar/gdpnow) | A running estimate of how fast the economy is growing this quarter. | below 1% | below 0% |
| [U.S. federal debt growth, yoy](https://jackpison.github.io/Market-Prism/#radar/debtgrowth) | How fast US government debt is growing. | above 10% | above 18% |
| [Average interest rate on federal debt](https://jackpison.github.io/Market-Prism/#radar/avgint) | The average interest rate the US government pays on its debt. | above 4% | above 5% |
| [Global supply chain pressure (NY Fed)](https://jackpison.github.io/Market-Prism/#radar/gscpi) | How strained global shipping and supply are. Zero is normal. | above 1 sd | above 2 sd |

## How to use them well
- **Look for several areas at once.** One yellow sign is common. Several areas turning together matter more.
- **Watch the speed.** A fast change can matter as much as the level.
- **Expect false alarms and early warnings.** Some signs turn months or years before anything happens, and sometimes nothing does.

## What is missing, and why
- **Insurance against bank failure (CDS prices):** only sold by data companies. Regional bank shares and the stress indexes stand in for it.
- **Money growth outside the US:** no single reliable free source, so only US money growth is used.
- **How expensive shares are:** no free long-run source that is kept up to date was found.
- **Private trading venues:** free data is patchy and delayed.

See [Backtest](https://jackpison.github.io/Market-Prism/#learn/backtest) for how well each sign worked in the past.
