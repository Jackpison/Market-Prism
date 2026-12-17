"""Release-date history: what the composite said at each past month-end using only the data that existed then.

The daily composite history before the first live day is reconstructed from today's (revised) data. A handful of the scored indicators are
revised after publication (money supply, unemployment, jobless claims, consumer sentiment, building permits, and the two financial-conditions
indices), so a past score can differ from what a reader would have seen at the time. This script asks FRED's archive (ALFRED, no key needed)
for each of those series as it stood at a month-end, recomputes the affected indicators and the composite from that, and stores both versions.

  data/history/composite_asof.csv    date,asof,revised,n_vint     month-end composite from vintage data vs from today's data
  data/history/indicators_asof.csv   date,id,asof_value,asof_score,revised_value,revised_score
  data/history/vintage_coverage.json which series had vintages from which month, and summary differences

Only the revision-prone inputs are swapped; market prices and rates are never revised, so they are used as they are. A series with no vintage
for a given month (the archive starts later for some) falls back to today's data for that month and does not count in n_vint.
The as-of columns are frozen once written (a vintage never changes); the revised columns are recomputed every run from the current files.
Network is used only for months not yet in the file, so a normal run fetches at most the newest month."""
import csv, datetime as dt, json, os, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

import build_indicators as B

HIST = B.P("data", "history")
F_COMP, F_IND, F_COV = (os.path.join(HIST, n) for n in ("composite_asof.csv", "indicators_asof.csv", "vintage_coverage.json"))
START = dt.date(2010, 1, 31)
# input file (as the indicator config names it) -> ALFRED series id
REVISED = {"macro/M2SL.csv": "M2SL", "market/unemployment_rate.csv": "UNRATE", "macro/NFCI.csv": "NFCI", "macro/STLFSI4.csv": "STLFSI4",
           "macro/IC4WSA.csv": "IC4WSA", "macro/UMCSENT.csv": "UMCSENT", "macro/PERMIT.csv": "PERMIT"}
UA = {"User-Agent": "MarketPrism-Research (https://github.com/Jackpison/Market-Prism)"}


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
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r: pts = parse_vintage(r.read().decode("utf-8", "replace"))
            return pts or None
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return None
            last = e
        except Exception as e: last = e
        time.sleep(3 * (k + 1))
    raise last


def regime(cfg, c):
    return next(r["label"] for r in cfg["regimes"] if c < r["max"])


def compute(cfg, d, vint, base):
    """Scores at month-end `d`. vint: {input file: [(date, value)]} for the revision-prone inputs that have a vintage for this date.
    Returns (asof composite, revised composite, {indicator id: (asof value, asof score, revised value, revised score)})."""
    saved = {rel: B.load(rel) for rel in vint}
    detail, sa, sr = {}, {}, {}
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
                detail[ind["id"]] = (av, asc, rv, rs)
            else: av, asc = rv, rs
            if rs is not None: sr[ind["id"]] = rs
            if asc is not None: sa[ind["id"]] = asc
    finally:
        for rel, ser in saved.items(): B._cache[rel] = ser
    ca, _ = B.composite(cfg, sa); cr, _ = B.composite(cfg, sr)
    return ca, cr, detail


def read_csv(path):
    if not os.path.exists(path): return []
    with open(path, newline="") as f: return list(csv.DictReader(f))


def write_atomic(path, head, rows):
    tmp = path + ".tmp"
    with open(tmp, "w", newline="") as f:
        w = csv.writer(f); w.writerow(head); w.writerows(rows)
    os.replace(tmp, path)


fmt = lambda v: "" if v is None else ("%.4f" % v).rstrip("0").rstrip(".")


def summary(cfg, comp):
    """Differences between the two composites over the months that rest on at least one true vintage."""
    rows = [(r["date"], float(r["asof"]), float(r["revised"]), int(r["n_vint"])) for r in comp if r["asof"] and r["revised"]]
    used = [r for r in rows if r[3] > 0]
    if not used: return {"months": len(rows), "months_with_vintage": 0}
    diffs = [(abs(a - rv), d) for d, a, rv, _ in used]
    worst = max(diffs)
    return {"months": len(rows), "months_with_vintage": len(used), "mean_abs_diff": round(sum(x for x, _ in diffs) / len(diffs), 2),
            "max_abs_diff": round(worst[0], 1), "max_abs_diff_month": worst[1][:7],
            "regime_differs_months": sum(1 for _, a, rv, _ in used if regime(cfg, a) != regime(cfg, rv))}


def main(fetch=fetch_vintage, today=None, workers=8, batch=12):
    cfg = json.load(open(B.P("config", "indicators.json"))); today = today or B.TODAY
    base = {i["id"]: B.metric(i) for i in cfg["indicators"]}
    comp = {r["date"]: r for r in read_csv(F_COMP)}; ind = {(r["date"], r["id"]): r for r in read_csv(F_IND)}
    todo = [d for d in month_ends(START, today) if d.isoformat() not in comp]
    print("vintage: %d months in file, %d to fetch" % (len(comp), len(todo)))
    first_vint = json.load(open(F_COV)).get("series", {}) if os.path.exists(F_COV) else {}
    for i in range(0, len(todo), batch):
        chunk = todo[i:i + batch]; jobs = [(rel, sid, d) for d in chunk for rel, sid in REVISED.items()]
        with ThreadPoolExecutor(max_workers=workers) as ex: got = list(ex.map(lambda j: fetch(j[1], j[2]), jobs))
        by = {}
        for (rel, sid, d), pts in zip(jobs, got):
            if pts: by.setdefault(d, {})[rel] = pts; first_vint.setdefault(sid, {"first_month": d.isoformat()[:7]})
        for d in chunk:
            v = by.get(d, {}); ca, cr, det = compute(cfg, d, v, base)
            if ca is None or cr is None: continue
            comp[d.isoformat()] = {"date": d.isoformat(), "asof": fmt(ca), "revised": fmt(cr), "n_vint": str(len(v))}
            for k, (av, asc, rv, rs) in det.items():
                ind[(d.isoformat(), k)] = {"date": d.isoformat(), "id": k, "asof_value": fmt(av), "asof_score": fmt(asc), "revised_value": fmt(rv), "revised_score": fmt(rs)}
        save(cfg, comp, ind, first_vint, base, today)
        print("  saved through %s" % chunk[-1], flush=True)
    save(cfg, comp, ind, first_vint, base, today)


def save(cfg, comp, ind, first_vint, base, today):
    """Write the files. The revised columns are recomputed from the current data every time; the as-of columns are kept as first written."""
    for dkey, r in comp.items():
        d = dt.date.fromisoformat(dkey); sr = {}
        for i in cfg["indicators"]:
            x = B.score(i, base[i["id"]].at(d, max_age=cfg["stale_days"][i["freq"]] + 45))
            if x is not None: sr[i["id"]] = x
        c, _ = B.composite(cfg, sr); r["revised"] = fmt(c)
    for (dkey, k), r in ind.items():
        i = next(x for x in cfg["indicators"] if x["id"] == k); d = dt.date.fromisoformat(dkey); age = cfg["stale_days"][i["freq"]] + 45
        v = base[k].at(d, max_age=age); r["revised_value"] = fmt(v); r["revised_score"] = fmt(B.score(i, v))
    os.makedirs(HIST, exist_ok=True)
    cl = sorted(comp.values(), key=lambda r: r["date"]); il = sorted(ind.values(), key=lambda r: (r["date"], r["id"]))
    write_atomic(F_COMP, ["date", "asof", "revised", "n_vint"], [[r["date"], r["asof"], r["revised"], r["n_vint"]] for r in cl])
    write_atomic(F_IND, ["date", "id", "asof_value", "asof_score", "revised_value", "revised_score"], [[r["date"], r["id"], r["asof_value"], r["asof_score"], r["revised_value"], r["revised_score"]] for r in il])
    doc = {"generated": today.isoformat(), "start": START.isoformat(), "series": first_vint, "summary": summary(cfg, cl),
           "note": "As-of values use FRED/ALFRED vintages for the revision-prone inputs only; other inputs are never revised. A series with no vintage that early falls back to today's data for that month."}
    tmp = F_COV + ".tmp"
    with open(tmp, "w") as f: json.dump(doc, f, indent=1)
    os.replace(tmp, F_COV)


if __name__ == "__main__":
    main()
