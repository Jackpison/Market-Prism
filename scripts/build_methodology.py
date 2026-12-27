#!/usr/bin/env python3
"""Write the two docs that list indicators, docs/04-indicator-framework.md and docs/09-methodology.md, from config/indicators.json and js/plain.js,
so they cannot drift from what the site really uses. Edit the text here, not in the docs. tests/test_scoring.py checks that they are up to date."""
import json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://jackpison.github.io/Market-Prism/#"       # the site turns these into in-page links; on GitHub they open the live page
link = lambda route, text: "[%s](%s%s)" % (text, SITE, route)
UNIT = {"pp": " points", "%": "%", "idx": ""}
EITHER = {"oil", "be10"}                                  # scored on the size of the move, up or down


def load():
    cfg = json.load(open(os.path.join(R, "config", "indicators.json"), encoding="utf-8"))
    js = open(os.path.join(R, "js", "plain.js"), encoding="utf-8").read().split("export const PLAIN = {")[1].split("\n};")[0]
    return cfg, {k: v.replace("\\'", "'") for k, v in re.findall(r"^\s*(\w+): '((?:[^'\\]|\\.)*)',", js, re.M)}


def level(i, key):
    v = "%g%s" % (i[key], " points" if i["id"] == "be10" else UNIT.get(i["unit"], " " + i["unit"]))
    if i["id"] == "be10": return "%s away from %g%%" % (v, i.get("center", 2.25))
    return v + " either way" if i["id"] in EITHER else ("below\u00a0" if i["direction"] == "lower_worse" else "above\u00a0") + v


def framework(cfg, plain):
    on = [i for i in cfg["indicators"] if i.get("weight", 1) > 0]; trial = [i for i in cfg["indicators"] if i.get("weight", 1) == 0]
    name = lambda i: link("radar/" + i["id"], i["name"].replace(" (experimental)", "").replace(", experimental)", ")"))
    parts = ["""# The indicators

MarketPrism follows %d public measures of the economy and markets. %d of them make up the score, and %d more are on trial. This page says what each one means and when it turns yellow or red.

> **In short:** each sign gets 0 to 100 points. 50 is the warning level and 100 is the critical level. The score is a weighted average of six areas.

## How the score is built
1. **Each sign gets points.** A calm reading scores 0, the warning level scores 50 and the critical level scores 100. Readings in between get points in between.
2. **Signs are averaged by area.** There are six areas, listed below.
3. **Areas are combined.** Some areas count for more than others.
4. **The result gets a level.** Below 25 is Calm, 25 to 45 is Watch, 45 to 65 is Elevated, and 65 or more is Critical.

If an area has no data, the others share its weight.

## The six areas
| Area | Share of the score | Signs |
|---|---|---|""" % (len(on) + len(trial), len(on), len(trial))]
    for c in cfg["categories"]: parts.append("| %s | %d%% | %d |" % (c["name"], round(c["weight"] * 100), sum(1 for i in on if i["cat"] == c["id"])))
    parts.append("\nThe tables below list every sign. Select a name to see its chart, history and source.")
    for c in cfg["categories"]:
        parts.append("\n## %s\n| Sign | What it tells you | Yellow | Red |\n|---|---|---|---|" % c["name"])
        for i in on:
            if i["cat"] == c["id"]: parts.append("| %s | %s | %s | %s |" % (name(i), plain[i["id"]], level(i, "warn"), level(i, "crit")))
    half = [i["name"].replace(" (experimental)", "") for i in on if i.get("weight", 1) != 1]
    if half: parts.append("\n%s counts for half as much as the other signs in its area." % " and ".join(half))
    parts.append("\n## On trial\nThese are shown on Radar but do not change the score.\n\n| Sign | What it tells you | Yellow | Red |\n|---|---|---|---|")
    for i in trial: parts.append("| %s | %s | %s | %s |" % (name(i), plain[i["id"]], level(i, "warn"), level(i, "crit")))
    parts.append("""
## How to use them well
- **Look for several areas at once.** One yellow sign is common. Several areas turning together matter more.
- **Watch the speed.** A fast change can matter as much as the level.
- **Expect false alarms and early warnings.** Some signs turn months or years before anything happens, and sometimes nothing does.

## What is missing, and why
- **Insurance against bank failure (CDS prices):** only sold by data companies. Regional bank shares and the stress indexes stand in for it.
- **Money growth outside the US:** no single reliable free source, so only US money growth is used.
- **How expensive shares are:** no free long-run source that is kept up to date was found.
- **Private trading venues:** free data is patchy and delayed.

See %s for how well each sign worked in the past.
""" % link("learn/backtest", "Backtest"))
    return "\n".join(parts)


def methodology(cfg, plain):
    cat = {c["id"]: c["name"] for c in cfg["categories"]}
    rows = "\n".join("| %s | %s | %s | %s | %s |" % (i["name"].replace("(experimental)", "(trial)").replace(", experimental)", ", trial)"), cat[i["cat"]], i["freq"].capitalize(), level(i, "warn"), level(i, "crit")) for i in cfg["indicators"])
    return """# Methodology and limits

MarketPrism turns public data into colours and one score. This page explains the choices behind it, and what they cannot tell you.

> **In short:** the numbers are real, but the warning levels are judgement calls made with knowledge of past crises. Use the site to understand conditions, not to time decisions.

## Where the numbers come from
Data comes from free public sources, mainly FRED (the St. Louis Fed's database), Yahoo Finance, the US Treasury and DefiLlama. Figures are downloaded, never typed in. The descriptions of past years and months are written by hand. {about} lists every source and whether it is working.

## How a status is set
Each sign has a warning level and a critical level. Passing the first turns it yellow, and passing the second turns it red. {indicators} explains how signs are combined into the score.

## Who chose the levels
The maintainer did, based on commonly used values, such as an inverted yield curve or the Sahm rule's 0.5 points. No computer search was used to find the "best" levels. They were still chosen **with hindsight**, knowing how past crises went. That makes any test of the past look better than it should.

## How far to trust the track record
- Only four US recessions have started since 1990.
- Figures count from their usual publication date, but in today's corrected form.
- A good record means a sign was useful in those few cases. It does not mean it will be next time.

{backtest} has the results.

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
{rows}

## For developers
Levels and weights are in `config/indicators.json`, which `scripts/defs/indicator_defs.py` generates. This page is written by `scripts/build_methodology.py`, so change the text there.
""".replace("{rows}", rows).replace("{about}", link("about", "Data & sources")).replace("{indicators}", link("learn/indicators", "The indicators")).replace("{backtest}", link("learn/backtest", "Backtest"))


def build():
    cfg, plain = load()
    return {"04-indicator-framework.md": framework(cfg, plain), "09-methodology.md": methodology(cfg, plain)}


if __name__ == "__main__":
    for f, text in build().items():
        with open(os.path.join(R, "docs", f), "w", encoding="utf-8") as h: h.write(text)
        print("wrote docs/" + f)
