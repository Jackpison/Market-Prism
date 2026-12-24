"""Derived history from the indicator scores: daily breadth and lead times before past rises to Elevated.

  data/history/breadth_daily.csv   date,warn,red,n   how many scored indicators were in warning (score >= 50) / red (>= 100) that day, since 1990
  data/history/lead_times.json     for each scored indicator: of the past rises to Elevated of the composite computed WITHOUT that indicator,
                                   how many it warned before (within WINDOW days) and how often its warnings were followed by one, each next to
                                   the rate expected by chance (any window, any day)

Both are regenerated from the raw data on every run (like data/history/ind/), so data revisions flow through. The composite file is not touched.
Everything here is descriptive history over a handful of episodes: small samples, overlapping windows, revised data."""
import bisect, csv, datetime as dt, json, os, statistics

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


def lead_stats(scores, eps, window=WINDOW, busy=()):
    """scores: [(date, score)] ascending for one indicator; eps: episode dates (from a composite that leaves this indicator out).
    busy: days that composite was already Elevated. They are left out of both rates: a new rise cannot start there, so counting them would punish indicators that keep warning during stress.
    covered      episodes with data for most of the window before them
    hit          of those, with a warning in the `window` days BEFORE the episode (the day itself does not count)
    window_rate  chance level for hit: share of all such windows (ending on a day that was not already Elevated) that contain a warning
    precision    share of warning days followed by an episode within `window` days; the last `window` days are left out, their outcome is unknown
    base_rate    chance level for precision: the same share over all days with data"""
    span = dt.timedelta(days=window); ds = [d for d, _ in scores]; warn = [d for d, s in scores if s >= HIT]; need = window * 5 // 7 // 2
    has = lambda xs, a, b: bisect.bisect_left(xs, b) - bisect.bisect_left(xs, a)            # how many of xs fall in [a, b)
    followed = lambda d: bisect.bisect_right(eps, d + span) > bisect.bisect_right(eps, d)
    share = lambda xs: None if not xs else round(sum(map(followed, xs)) / len(xs), 2)
    eps = sorted(eps); cov = [e for e in eps if has(ds, e - span, e) >= need]
    leads = [(e - warn[bisect.bisect_left(warn, e - span)]).days for e in cov if has(warn, e - span, e)]
    full = [d for d in ds if d not in busy and has(ds, d - span, d) >= need]
    settled = lambda xs: [d for d in xs if d <= ds[-1] - span and d not in busy] if ds else []
    return {"covered": len(cov), "hit": len(leads), "window_rate": None if not full else round(sum(1 for d in full if has(warn, d - span, d)) / len(full), 2),
            "median_lead": int(statistics.median(leads)) if leads else None, "precision": share(settled(warn)), "base_rate": share(settled(ds)), "warn_days": len(warn)}


def build(cfg, days, composite_rows, out_dir):
    scored = [i for i in cfg["indicators"] if i.get("weight", 1.0) > 0]
    series = [(i, B.released(i), cfg["stale_days"][i["freq"]] + 45) for i in scored]
    per = {i["id"]: [] for i in scored}; breadth = []; without = {i["id"]: [] for i in scored}
    for d in days:
        warn = red = n = 0; sc = {}
        for ind, s, age in series:
            x = B.score(ind, s.at(d, max_age=age))
            if x is None: continue
            per[ind["id"]].append((d, x)); sc[ind["id"]] = x; n += 1; warn += x >= HIT; red += x >= 100
        if n: breadth.append((d, warn, red, n))
        for k in per:                                   # the composite as it would be without indicator k, so no indicator is judged against itself
            c = B.composite(cfg, {a: v for a, v in sc.items() if a != k})[0]
            if c is not None: without[k].append((d, c))
    os.makedirs(out_dir, exist_ok=True)
    tmp = os.path.join(out_dir, "breadth_daily.csv.tmp")
    with open(tmp, "w", newline="") as f:
        f.write("date,warn,red,n\n"); f.writelines("%s,%d,%d,%d\n" % (d.isoformat(), w, r, n) for d, w, r, n in breadth)
    os.replace(tmp, os.path.join(out_dir, "breadth_daily.csv"))
    eps = episodes(composite_rows)
    doc = {"generated": B.TODAY.isoformat(), "window_days": WINDOW, "episode_level": ELEVATED, "episodes": [e.isoformat() for e in eps],
           "note": "Descriptive history over few episodes (small, overlapping samples, revised values dated by usual publication day). Compare hit/covered with window_rate and precision with base_rate: without a clear gap the indicator did no better than chance. Not a forecast.",
           "indicators": {k: lead_stats(v, episodes(without[k]), busy={d for d, c in without[k] if c >= ELEVATED}) for k, v in per.items() if v}}
    tmp = os.path.join(out_dir, "lead_times.json.tmp")
    with open(tmp, "w") as f: json.dump(doc, f, indent=1)
    os.replace(tmp, os.path.join(out_dir, "lead_times.json"))
    return len(breadth), len(eps)


def read_composite(path):
    with open(path, newline="") as f:
        r = csv.reader(f); next(r)
        return [(dt.date.fromisoformat(x[0]), float(x[1])) for x in r if len(x) > 1 and x[1] != ""]
