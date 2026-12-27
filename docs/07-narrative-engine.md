# How trends are scored

The trend pages ask two questions about 13 investment themes: are people talking about it, and is money following? This page explains how both are measured.

> **In short:** attention comes from news, code, research and filings. Money comes from prices, trading, options and start-ups. Comparing the two puts each theme in one of four groups. None of this predicts returns.

## The four groups
| Group | Money | Attention |
|---|---|---|
| Smart Money Stealth | High | Low |
| Mainstream Trend | High | High |
| Retail Hype / Bubble | Low | High |
| Dormant / Seed | Low | Low |

"High" means 50 or more out of 100. It is too early to say whether these groups tell you anything about later returns. [Narratives](https://jackpison.github.io/Market-Prism/#narratives) shows the evidence as it builds up.

## Measuring attention
The attention score is called NVS, or Narrative Velocity Score. It asks how unusual the latest day or week is compared with that theme's own recent past.

1. Count mentions in each source.
2. Compare the count with its recent average, and with how much it normally varies.
3. Combine the sources, then adjust slightly for whether news tone is positive or negative.
4. Convert the result to a score from 0 to 100.

A quiet theme usually scores about 10. Random noise alone passes 50 only 2 to 3% of the time in our simulation.

## How far a theme has spread
| Stage | Where the attention is seen |
|---|---|
| Fringe / Seed | New code projects and research papers |
| Developer / Reddit | Hacker News, and Reddit when available |
| FinTwit / VC | Company filings and unusual trading. Posts on X cannot be measured for free, so this stage is inferred |
| Mainstream News | News articles and Wikipedia page views |

## Measuring money
| Score | How it is made |
|---|---|
| SMII (Smart Money Inflow Index) | 40% start-ups, 40% options, 20% holdings of big funds |
| Price and trading | Strength against the market over three months, trading volume, and whether buying or selling dominates |
| Capital score | 60% price and trading, 40% SMII. Crypto themes also use crypto money flows |

- **Start-ups:** the share of recent Y Combinator companies that match the theme. It is a small sample of very young companies.
- **Options:** how much trading is in calls, which gain when prices rise, compared with a typical level. The typical levels are estimates.
- **Big funds:** changes in reported holdings. These filings can be more than six weeks old.

When an input is missing, the others share its weight and the page shows how much data was available.

## What is measured and what is a stand-in
| Item | Status |
|---|---|
| Hacker News, Wikipedia, GitHub, arXiv, SEC filing mentions | Measured |
| GDELT news volume and tone | Measured, but the free service often refuses requests, so gaps are common |
| SEC Form D | Stand-in: weekly count of new filings whose company name contains one of the theme's keywords |
| Start-up investment | Stand-in: Y Combinator companies. No paid deal database is used |
| Holdings of big funds | Stand-in: ownership changes reported by Yahoo Finance |
| Reddit | Off, because it needs a login that has not been set up |
| X (Twitter), private trading venues, crypto wallets | Not available for free |
| Links on the Asset network | Opinion: ideas about what may affect what, not calculated |

## Crypto money flows
The flow score averages three changes over a month: money held in lending and trading apps (TVL), the supply of stablecoins, and trading volume. Above 60 suggests investors are taking more risk. Below 40 suggests less.

## Known limits
- Words such as "gold" and "copper" appear in many unrelated texts.
- Most sources are a day behind, and fund holdings are weeks behind.
- The weights and cut-offs are judgement calls.

## For developers
`scripts/fetch_trends.py` runs about every six hours and reads the themes from `config/trends.json`. Exact formulas:

- z = (latest count - recent average) / usual variation, limited to between -5 and 8. The variation has a minimum, so very quiet themes cannot produce extreme values.
- NVS = 100 x (1 - exp(-max(z x S, 0) / 3)), where S runs from 0.5 to 1.5 with news tone.
- Company filings are compared with all filings that contain the word "revenue", because every theme is mentioned more in reporting season.
