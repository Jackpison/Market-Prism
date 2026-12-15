"""Derived history from the indicator scores: daily breadth and lead times before past rises to Elevated.

  data/history/breadth_daily.csv   date,warn,red,n   how many scored indicators were in warning (score >= 50) / red (>= 100) that day, since 1990
  data/history/lead_times.json     for each scored indicator: of the past episodes where the composite first rose to Elevated, how many it
                                   already warned before (within WINDOW days), the median lead, and how often its warnings were followed by one

Both are regenerated from the raw data on every run (like data/history/ind/), so data revisions flow through. The composite file is not touched.
Everything here is descriptive history over a handful of episodes: small samples, overlapping windows, revised data."""
import csv, datetime as dt, json, os, statistics

import build_indicators as B

WINDOW = 180        # days before an episode in which a warning counts as "early"
QUIET = 90          # days below Elevated before a rise counts as a new episode
ELEVATED = 45       # composite level that starts an episode (regimes: Elevated begins at 45)
HIT = 50            # indicator score >= 50 is a warning (yellow), the dashboard's own cut


def episodes(rows, level=ELEVATED, quiet=QUIET):
    """rows: [(date, composite)] ascending. Dates where the composite first reaches `level` after at least `quiet` days below it."""
    out, last_above = [], None
    for d, c in rows:
        if c >= level:
            if last_above is None or (d - last_above).days > quiet: out.append(d)
            last_above = d
    return out


def lead_stats(scores, eps, window=WINDOW):
    """scores: [(date, score)] ascending for one indicator; eps: episode dates.
    -> covered (episodes with any score in the window), hit (of those, warned in the window), median lead in days, precision (share of warning days followed by an episode within `window` days), warn_days"""
    covered = hit = 0; leads = []
    for e in eps:
        lo = e - dt.timedelta(days=window); w = [(d, s) for d, s in scores if lo <= d <= e]
        if not w: continue
        covered += 1; first = next((d for d, s in w if s >= HIT), None)
        if first is not None: hit += 1; leads.append((e - first).days)
    warn = [d for d, s in scores if s >= HIT]
    prec = None
    if warn:
        good = sum(1 for d in warn if any(0 < (e - d).days <= window for e in eps)); prec = good / len(warn)
    return {"covered": covered, "hit": hit, "median_lead": int(statistics.median(leads)) if leads else None,
            "precision": None if prec is None else round(prec, 2), "warn_days": len(warn)}


def build(cfg, days, composite_rows, out_dir):
    scored = [i for i in cfg["indicators"] if i.get("weight", 1.0) > 0]
    series = [(i, B.metric(i), cfg["stale_days"][i["freq"]] + 45) for i in scored]
    per = {i["id"]: [] for i in scored}; breadth = []
    for d in days:
        warn = red = n = 0
        for ind, s, age in series:
            x = B.score(ind, s.at(d, max_age=age))
            if x is None: continue
            per[ind["id"]].append((d, x)); n += 1; warn += x >= HIT; red += x >= 100
        if n: breadth.append((d, warn, red, n))
    os.makedirs(out_dir, exist_ok=True)
    tmp = os.path.join(out_dir, "breadth_daily.csv.tmp")
    with open(tmp, "w", newline="") as f:
        f.write("date,warn,red,n\n"); f.writelines("%s,%d,%d,%d\n" % (d.isoformat(), w, r, n) for d, w, r, n in breadth)
    os.replace(tmp, os.path.join(out_dir, "breadth_daily.csv"))
    eps = episodes(composite_rows)
    doc = {"generated": B.TODAY.isoformat(), "window_days": WINDOW, "episode_level": ELEVATED, "episodes": [e.isoformat() for e in eps],
           "note": "Descriptive history over few episodes (small, overlapping samples, revised data). Not a forecast.",
           "indicators": {k: lead_stats(v, eps) for k, v in per.items() if v}}
    tmp = os.path.join(out_dir, "lead_times.json.tmp")
    with open(tmp, "w") as f: json.dump(doc, f, indent=1)
    os.replace(tmp, os.path.join(out_dir, "lead_times.json"))
    return len(breadth), len(eps)


def read_composite(path):
    with open(path, newline="") as f:
        r = csv.reader(f); next(r)
        return [(dt.date.fromisoformat(x[0]), float(x[1])) for x in r if len(x) > 1 and x[1] != ""]
