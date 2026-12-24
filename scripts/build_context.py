#!/usr/bin/env python3
"""Context for the last three decades, computed from the files already in data/. No network.

  data/monthly/metrics.json   one row per month since 1996: market moves, the economy and the composite with the area that moved it most
  data/history/crises.json    each fall listed in scripts/defs/crises.py: peak, low and recovery of the S&P 500, what the composite and every scored
                              indicator said before, at and after the peak, and weekly paths for the chart

Scores are the history's own (each figure used from its usual publication day). Prices are index closes without dividends."""
import bisect, csv, datetime as dt, json, os, sys
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), "defs"))
import build_indicators as B
from crises import CRISES

D = dt.date.fromisoformat
COLS = ["month", "spx", "ndq", "gold", "y10", "fedfunds", "cpi", "unemp", "oil", "vix", "score", "score_chg", "mover", "mover_chg", "recession"]


def history():
    with open(B.P("data", "history", "composite_daily.csv"), newline="") as f: return [(D(r["date"]), r) for r in csv.DictReader(f)]


def month_last(pairs):
    out = {}
    for d, v in pairs: out[d.strftime("%Y-%m")] = v
    return out


def monthly(cfg, hist, first="1996-01"):
    lvl = lambda rel: month_last(zip(B.load(rel).d, B.load(rel).v))
    spx, ndq, gold = lvl("macro/spx.csv"), lvl("market/nasdaq_composite.csv"), lvl("macro/gold.csv")
    y10, ff, un, vix, rec, cpi = lvl("macro/DGS10.csv"), lvl("market/fed_funds_rate.csv"), lvl("market/unemployment_rate.csv"), lvl("macro/vix.csv"), lvl("market/recession_flag.csv"), lvl("market/cpi_all_items.csv")
    oil = lvl("market/wti_oil.csv"); score = month_last(hist); this = B.TODAY.strftime("%Y-%m"); rows = []
    pct = lambda m, k: None if k not in m or B.prevkey(k) not in m else round((m[k] / m[B.prevkey(k)] - 1) * 100, 1)
    r1 = lambda v, n=1: None if v is None else round(v, n)
    for k in sorted(score):
        if k < first or k > this: continue
        p, q = score.get(B.prevkey(k)), score[k]; mv = None; ya = "%d%s" % (int(k[:4]) - 1, k[4:])
        if p:
            w = {c["id"]: c["weight"] for c in cfg["categories"]}; ch = [((float(q[c]) - float(p[c])) * w[c], c, float(q[c]) - float(p[c])) for c in w if q[c] != "" and p[c] != ""]
            mv = max(ch, key=lambda x: abs(x[0])) if ch else None
        rows.append([k, pct(spx, k), pct(ndq, k), pct(gold, k), r1(y10.get(k), 2), r1(ff.get(k), 2), None if k not in cpi or ya not in cpi else round((cpi[k] / cpi[ya] - 1) * 100, 1),
                     r1(un.get(k)), r1(oil.get(k)), r1(vix.get(k)), float(q["composite"]), None if not p else round(float(q["composite"]) - float(p["composite"]), 1),
                     mv[1] if mv and abs(mv[2]) >= 3 else None, round(mv[2], 0) if mv and abs(mv[2]) >= 3 else None, int(rec[k]) if k in rec else None])
    return {"generated": B.TODAY.isoformat(), "partial": this, "written": [int(f[:4]) for f in sorted(os.listdir(B.P("data", "monthly"))) if f[:4].isdigit()], "columns": COLS, "rows": rows}


def crisis(cfg, c, px, hist, series):
    a, b = D(c["window"][0]), D(c["window"][1]); days = [d for d, _ in hist]; val = {d: float(r["composite"]) for d, r in hist}
    # deepest fall inside the window: the highest close before the lowest one that follows it
    best = None; hi = None
    for d, v in zip(px.d, px.v):
        if not a <= d <= b: continue
        if hi is None or v > hi[1]: hi = (d, v)
        if best is None or v / hi[1] < best[2]: best = (hi, (d, v), v / hi[1])
    (pd_, pv), (td, tv), ratio = best
    back = next((d for d, v in zip(px.d, px.v) if d > td and v >= pv), None)
    at = lambda d: hist[max(0, bisect.bisect_right(days, d) - 1)][1]
    before = [d for d in days if pd_ - dt.timedelta(days=365) <= d <= pd_]; during = [d for d in days if pd_ <= d <= td + dt.timedelta(days=90)]
    top = max(during, key=val.get); first = next((d for d in before if val[d] >= 45), None)
    def warning(d):
        out = []
        for i, s, age in series:
            x = B.score(i, s.at(d, max_age=age))
            if x is not None and x >= 50: out.append([i["id"], round(x)])
        return sorted(out, key=lambda x: -x[1])
    have = sum(1 for i, s, age in series if B.score(i, s.at(pd_, max_age=age)) is not None)
    rec = B.load("market/recession_flag.csv"); rm = [d.strftime("%Y-%m") for d, v in zip(rec.d, rec.v) if v == 1 and pd_ - dt.timedelta(days=92) <= d <= td + dt.timedelta(days=365)]
    path = []
    for w in range(-52, 105):
        d = pd_ + dt.timedelta(days=7 * w)
        if d < days[0] or d > min(days[-1], px.d[-1]): continue
        path.append([w, round(px.at(d) / pv * 100, 1) if px.at(d) else None, round(float(at(d)["composite"]), 1)])
    cats = [k["id"] for k in cfg["categories"]]; pk = at(pd_)
    return {**{k: c[k] for k in ("id", "name", "kind", "what", "lesson")}, "peak": pd_.isoformat(), "low": td.isoformat(), "fall": round((ratio - 1) * 100, 1), "days_down": (td - pd_).days,
            "recovered": back.isoformat() if back else None, "days_back": (back - pd_).days if back else None,
            "score": {"year_before": round(val[before[0]], 1), "peak": round(float(pk["composite"]), 1), "low": round(float(at(td)["composite"]), 1), "max": round(val[top], 1), "max_date": top.isoformat()},
            "elevated_from": first.isoformat() if first else None, "elevated_days": sum(val[d] >= 45 for d in before), "days_before": len(before), "indicators": have,
            "warn_peak": warning(pd_), "warn_low": warning(td), "areas": {k: None if pk[k] == "" else float(pk[k]) for k in cats}, "recession": [rm[0], rm[-1]] if rm else None, "path": path}


def main():
    cfg = json.load(open(B.P("config", "indicators.json"))); hist = history(); px = B.load("macro/spx.csv")
    if len(px) < 5000: raise SystemExit("macro/spx.csv is missing or short: files left as they are")
    series = [(i, B.released(i), cfg["stale_days"][i["freq"]] + 45) for i in cfg["indicators"] if i.get("weight", 1.0) > 0]
    M = monthly(cfg, hist); C = {"generated": B.TODAY.isoformat(), "crises": [crisis(cfg, c, px, hist, series) for c in CRISES]}
    for rel, doc in ((("data", "monthly", "metrics.json"), M), (("data", "history", "crises.json"), C)):
        tmp = B.P(*rel) + ".tmp"
        with open(tmp, "w") as f: json.dump(doc, f, separators=(",", ":"))
        os.replace(tmp, B.P(*rel))
    print("context: %d months, %d crises" % (len(M["rows"]), len(C["crises"])))
    for c in C["crises"]: print("  %-4s peak %s low %s %6.1f%% back %s | score year before %.0f, peak %.0f, max %.0f | elevated %d/%d days before | warnings %d/%d -> %d" % (c["id"], c["peak"], c["low"], c["fall"], c["recovered"], c["score"]["year_before"], c["score"]["peak"], c["score"]["max"], c["elevated_days"], c["days_before"], len(c["warn_peak"]), c["indicators"], len(c["warn_low"])))


if __name__ == "__main__": main()
