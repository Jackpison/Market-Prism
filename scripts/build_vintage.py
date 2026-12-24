"""Release-date history: what the composite said at each past month-end using only the data that existed then.

The reconstructed composite differs from what a reader would have seen at the time for two separate reasons:
  timing     the reconstruction uses each figure from its USUAL publication day on (config `release_lag`); a release that came earlier or later
             than usual (a shutdown, a holiday) is off by that much.
  revisions  several series are changed after they are first published.
This script asks FRED's archive (ALFRED, no key needed) for each late or revised input as it stood at a month-end and recomputes the affected
indicators and the composite. Three versions are stored so the two effects can be told apart:
  asof     what the data said then
  known    today's values, but only for the observations that had been released by then
  revised  the reconstruction as the daily history does it (today's values, dated by usual publication day)
asof - known is the effect of revisions; known - revised is the effect of timing.

  data/history/composite_asof.csv    date,asof,known,revised,n_vint
  data/history/indicators_asof.csv   date,id,asof_obs,asof_value,asof_score,revised_value,revised_score   (asof_obs = newest observation out by then)
  data/history/vintage_coverage.json which series had vintages from which month, and summary differences

Market prices and rates are not revised and appear within a day, so they are used as they are. A series with no vintage for a month (the archive
starts later for some) falls back to today's data for that month and does not count in n_vint.
The as-of columns are frozen once written (a vintage never changes); known and revised are recomputed every run from the current files.
Network is used only for months not yet in the file. A month where any request fails is left out and retried on the next run."""
import csv, datetime as dt, json, os, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

import build_indicators as B

HIST = B.P("data", "history")
F_COMP, F_IND, F_COV = (os.path.join(HIST, n) for n in ("composite_asof.csv", "indicators_asof.csv", "vintage_coverage.json"))
START = dt.date(2010, 1, 31)
H_COMP = ["date", "asof", "known", "revised", "n_vint"]
H_IND = ["date", "id", "asof_obs", "asof_value", "asof_score", "revised_value", "revised_score"]
# input file (as the indicator config names it) -> ALFRED series id
REVISED = {"macro/M2SL.csv": "M2SL", "market/unemployment_rate.csv": "UNRATE", "macro/NFCI.csv": "NFCI", "macro/STLFSI4.csv": "STLFSI4",
           "macro/IC4WSA.csv": "IC4WSA", "macro/UMCSENT.csv": "UMCSENT", "macro/PERMIT.csv": "PERMIT", "macro/DRTSCILM.csv": "DRTSCILM"}


def month_ends(start, today):
    """Last calendar day of each month from `start` through the last month that is completely in the past."""
    out, y, m = [], start.year, start.month
    while True:
        nxt = dt.date(y + (m == 12), (m % 12) + 1, 1); e = nxt - dt.timedelta(days=1)
        if e >= today: return out
        out.append(e); y, m = nxt.year, nxt.month


def parse_vintage(text):
    """ALFRED graph CSV (observation_date,<ID>_<vintage>) -> [(date, value)]; '.' and blanks skipped."""
    rows = text.replace("\r", "").strip().splitlines()
    if len(rows) < 3 or "html" in rows[0].lower(): return []
    out = []
    for line in rows[1:]:
        p = line.split(",")
        if len(p) < 2 or p[1].strip() in ("", "."): continue
        try: out.append((dt.date.fromisoformat(p[0].strip()[:10]), float(p[1])))
        except ValueError: continue
    return out


def fetch_vintage(sid, d, tries=3):
    """The series as published on date `d`, or None when the archive has no vintage that early (HTTP 404)."""
    url = "https://alfred.stlouisfed.org/graph/alfredgraph.csv?id=%s&vintage_date=%s" % (sid, d.isoformat())
    last = None
    for k in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=90) as r: pts = parse_vintage(r.read().decode("utf-8", "replace"))
            if pts: return pts
            last = RuntimeError("%s %s: unreadable answer" % (sid, d))
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            last = e
        except Exception as e: last = e
        time.sleep(3 * (k + 1))
    raise last


def regime(cfg, c):
    return next(r["label"] for r in cfg["regimes"] if c < r["max"])


def compute(cfg, d, vint, base):
    """Scores at month-end `d`. vint: {input file: [(date, value)]} for the late or revised inputs that have a vintage for this date.
    Returns (asof composite, {indicator id: (newest observation date out by then, asof value, asof score)})."""
    saved = {rel: B.load(rel) for rel in vint}
    detail, sa = {}, {}
    try:
        for ind in cfg["indicators"]:
            age = cfg["stale_days"][ind["freq"]] + 45
            rv = base[ind["id"]].at(d, max_age=age); rs = B.score(ind, rv)
            if any(rel in vint for vs in ind["inputs"].values() for rel in vs):
                for rel, pts in vint.items(): B._cache[rel] = B.Ser(pts)
                try: s = B.metric(ind)
                finally:
                    for rel, ser in saved.items(): B._cache[rel] = ser
                av = s.at(d, max_age=age); asc = B.score(ind, av)
                detail[ind["id"]] = (max(x[0] for rel, pts in vint.items() if any(rel in vs for vs in ind["inputs"].values()) for x in pts), av, asc)
            else: av, asc = rv, rs
            if asc is not None: sa[ind["id"]] = asc
    finally:
        for rel, ser in saved.items(): B._cache[rel] = ser
    return B.composite(cfg, sa)[0], detail


def read_csv(path):
    if not os.path.exists(path): return []
    with open(path, newline="") as f: return list(csv.DictReader(f))


def write_atomic(path, head, rows):
    tmp = path + ".tmp"
    with open(tmp, "w", newline="") as f:
        w = csv.writer(f); w.writerow(head); w.writerows(rows)
    os.replace(tmp, path)


fmt = lambda v: "" if v is None else ("%.4f" % v).rstrip("0").rstrip(".")


def known_value(ser, d, obs, age):
    """Today's value of an indicator at `d`, using nothing newer than the observation that was out by then. Every calculation only looks backwards, so reading the finished series at `obs` is enough."""
    return ser.at(min(d, obs), max_age=age - max(0, (d - obs).days))


def summary(cfg, comp):
    """Differences between the two composites over the months that rest on at least one true vintage."""
    used = [(r["date"], float(r["asof"]), float(r["known"]), float(r["revised"])) for r in comp if r["asof"] and r["known"] and r["revised"] and int(r["n_vint"]) > 0]
    if not used: return {"months": len(comp), "months_with_vintage": 0}
    mean = lambda f: round(sum(abs(f(r)) for r in used) / len(used), 2)
    worst = max(used, key=lambda r: abs(r[1] - r[3]))
    return {"months": len(comp), "months_with_vintage": len(used), "mean_abs_diff": mean(lambda r: r[1] - r[3]),
            "mean_abs_revision": mean(lambda r: r[1] - r[2]), "mean_abs_timing": mean(lambda r: r[2] - r[3]),
            "max_abs_diff": round(abs(worst[1] - worst[3]), 1), "max_abs_diff_month": worst[0][:7],
            "regime_differs_months": sum(1 for r in used if regime(cfg, r[1]) != regime(cfg, r[3]))}


def main(fetch=fetch_vintage, today=None, workers=8, batch=12):
    cfg = json.load(open(B.P("config", "indicators.json"))); today = today or B.TODAY
    base = {i["id"]: B.released(i) for i in cfg["indicators"]}
    comp = {r["date"]: r for r in read_csv(F_COMP)}; ind = {(r["date"], r["id"]): r for r in read_csv(F_IND)}
    todo = [d for d in month_ends(START, today) if d.isoformat() not in comp]
    print("vintage: %d months in file, %d to fetch" % (len(comp), len(todo)))
    first_vint = json.load(open(F_COV)).get("series", {}) if os.path.exists(F_COV) else {}
    failed = []
    for i in range(0, len(todo), batch):
        chunk = todo[i:i + batch]; jobs = [(rel, sid, d) for d in chunk for rel, sid in REVISED.items()]
        def one(j):
            try: return fetch(j[1], j[2])
            except Exception as e: return e
        with ThreadPoolExecutor(max_workers=workers) as ex: got = list(ex.map(one, jobs))
        by, bad = {}, {}
        for (rel, sid, d), pts in zip(jobs, got):
            if pts is None and sid in first_vint and first_vint[sid]["first_month"] <= d.isoformat()[:7]: pts = RuntimeError("no vintage although the archive has earlier ones")
            if isinstance(pts, Exception): bad.setdefault(d, "%s: %s" % (sid, pts))
            elif pts: by.setdefault(d, {})[rel] = pts; first_vint.setdefault(sid, {"first_month": d.isoformat()[:7]})
        for d in chunk:
            if d in bad: failed.append(d); print("  %s skipped, will retry next run (%s)" % (d, bad[d]), flush=True); continue
            v = by.get(d, {}); ca, det = compute(cfg, d, v, base)
            if ca is None: continue
            comp[d.isoformat()] = {"date": d.isoformat(), "asof": fmt(ca), "n_vint": str(len(v))}
            for k, (obs, av, asc) in det.items():
                ind[(d.isoformat(), k)] = {"date": d.isoformat(), "id": k, "asof_obs": obs.isoformat(), "asof_value": fmt(av), "asof_score": fmt(asc)}
        save(cfg, comp, ind, first_vint, base, today)
        print("  saved through %s" % chunk[-1], flush=True)
    save(cfg, comp, ind, first_vint, base, today)
    return failed


def save(cfg, comp, ind, first_vint, base, today):
    """Write the files. known and revised are recomputed from the current data every time; the as-of columns are kept as first written."""
    age = {i["id"]: cfg["stale_days"][i["freq"]] + 45 for i in cfg["indicators"]}; byid = {i["id"]: i for i in cfg["indicators"]}
    ind = {k: r for k, r in ind.items() if k[1] in byid}; raw = {k: B.metric(i) for k, i in byid.items()}      # raw: dated by period, to look up the exact observation that was out
    for dkey, r in comp.items():
        d = dt.date.fromisoformat(dkey); now, known = {}, {}
        for k, i in byid.items():
            v = base[k].at(d, max_age=age[k]); x = B.score(i, v); q = ind.get((dkey, k)); y = x
            if q is not None:
                q["revised_value"], q["revised_score"] = fmt(v), fmt(x)
                y = B.score(i, known_value(raw[k], d, dt.date.fromisoformat(q["asof_obs"]), age[k]))
            if x is not None: now[k] = x
            if y is not None: known[k] = y
        r["revised"], r["known"] = fmt(B.composite(cfg, now)[0]), fmt(B.composite(cfg, known)[0])
    os.makedirs(HIST, exist_ok=True)
    cl = sorted(comp.values(), key=lambda r: r["date"]); il = sorted(ind.values(), key=lambda r: (r["date"], r["id"]))
    write_atomic(F_COMP, H_COMP, [[r[k] for k in H_COMP] for r in cl])
    write_atomic(F_IND, H_IND, [[r[k] for k in H_IND] for r in il])
    doc = {"generated": today.isoformat(), "start": START.isoformat(), "series": first_vint, "summary": summary(cfg, cl),
           "note": "As-of values use FRED/ALFRED vintages for the inputs that are published late or revised; market prices and rates are used as they are. A series with no vintage that early falls back to today's data for that month."}
    tmp = F_COV + ".tmp"
    with open(tmp, "w") as f: json.dump(doc, f, indent=1)
    os.replace(tmp, F_COV)


if __name__ == "__main__":
    main()
