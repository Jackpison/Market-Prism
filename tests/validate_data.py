#!/usr/bin/env python3
"""Structural validation of every data/config file the frontend reads (stdlib only). Exits non-zero with a list of problems.
Run: python3 tests/validate_data.py   (CI runs it on every pull request, so a pipeline change cannot silently break the site)."""
import datetime as dt, json, os, re, sys, xml.dom.minidom

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
errs = []
def err(f, msg): errs.append("%s: %s" % (f, msg))
def load(rel, required=True):
    try: return json.load(open(os.path.join(ROOT, rel)))
    except FileNotFoundError:
        if required: err(rel, "missing")
    except Exception as e: err(rel, "invalid JSON (%s)" % e)
def need(f, o, keys, what=""):
    for k in keys:
        if not isinstance(o, dict) or k not in o: err(f, "%smissing key '%s'" % (what, k))
def num01(f, name, v, lo=0, hi=100):
    if v is not None and not (isinstance(v, (int, float)) and lo <= v <= hi): err(f, "%s out of range [%s,%s]: %r" % (name, lo, hi, v))
def iso(f, name, v, fmt):
    try: dt.datetime.strptime(v, fmt)
    except Exception: err(f, "%s not a valid timestamp (%r)" % (name, v))

# ---- indicators ----
L = load("data/indicators/latest.json")
if L:
    f = "data/indicators/latest.json"; need(f, L, ["generated", "composite", "regime", "categories", "indicators", "coverage"]); iso(f, "generated", L.get("generated"), "%Y-%m-%dT%H:%MZ")
    num01(f, "composite", L.get("composite")); ids = set()
    for i in L.get("indicators", []):
        need(f, i, ["id", "name", "cat", "direction", "warn", "crit", "status"], "indicator: "); ids.add(i.get("id"))
        if i.get("status") not in ("green", "yellow", "red", "nodata", "stale"): err(f, "%s: bad status %r" % (i.get("id"), i.get("status")))
        num01(f, i.get("id", "?") + ".score", i.get("score"))
        if i.get("direction") not in ("higher_worse", "lower_worse"): err(f, "%s: bad direction" % i.get("id"))
    if len(ids) != len(L.get("indicators", [])): err(f, "duplicate indicator ids")
    cats = {c["id"] for c in L.get("categories", [])}
    for i in L.get("indicators", []):
        if i.get("cat") not in cats: err(f, "%s: unknown category %r" % (i.get("id"), i.get("cat")))
H = load("data/indicators/heatmap.json")
if H:
    f = "data/indicators/heatmap.json"; need(f, H, ["months", "rows", "composite"])
    if len(H.get("composite", [])) != len(H.get("months", [])): err(f, "composite length != months length")
    for r in H.get("rows", []):
        if len(r.get("scores", [])) != len(H.get("months", [])): err(f, "%s: scores length != months length" % r.get("id"))
Y = load("data/indicators/yield_curve.json")
if Y:
    f = "data/indicators/yield_curve.json"; need(f, Y, ["maturities", "dates", "curves"])
    if len(Y.get("dates", [])) != len(Y.get("curves", [])): err(f, "dates/curves length mismatch")
    if any(len(c) != len(Y.get("maturities", [])) for c in Y.get("curves", [])): err(f, "curve row width != maturities")
S = load("data/indicators/stress.json")
if S:
    f = "data/indicators/stress.json"; need(f, S, ["baseline", "betas", "priors", "transmission"])
    for b in S.get("betas", []):
        need(f, b, ["target", "coef", "t", "r2", "n", "se", "resid_sd"], "beta '%s': " % b.get("target"))
        if len(b.get("coef", [])) != len(b.get("se", [])): err(f, "%s: coef/se length mismatch" % b.get("target"))
BT = load("data/indicators/backtest.json")
if BT:
    f = "data/indicators/backtest.json"; need(f, BT, ["sample", "targets", "method", "caveats", "composite", "indicators", "composite_series"])
    for r in BT.get("indicators", []) + [BT.get("composite", {})]:
        for tgt in ("recession", "drawdown"):
            if tgt in r:
                a = r[tgt].get("auc"); num01(f, "%s.%s.auc" % (r.get("id"), tgt), a, 0, 1)
                for k, v in r[tgt].items():
                    if isinstance(v, dict): num01(f, "%s.%s.%s.hit_rate" % (r.get("id"), tgt, k), v.get("hit_rate"), 0, 1); num01(f, "%s.%s.%s.false" % (r.get("id"), tgt, k), v.get("false_alarm_share"), 0, 1)

# ---- trends ----
M = load("data/macro_data.json")
if M:
    f = "data/macro_data.json"; need(f, M, ["generated", "status", "trends", "signals", "benchmarks", "defi", "ticker", "method"]); iso(f, "generated", M.get("generated"), "%Y-%m-%dT%H:%MZ")
    for s, v in M.get("status", {}).items():
        if v.get("state") not in ("live", "partial", "failed", "unconfigured"): err(f, "status.%s: bad state %r" % (s, v.get("state")))
    quads = {"Smart Money Stealth", "Mainstream Trend", "Retail Hype / Bubble", "Dormant / Seed", None}
    for t in M.get("trends", []):
        need(f, t, ["id", "name", "sector", "horizon", "nvs", "capital", "smii", "quadrant", "stage"], "trend: ")
        num01(f, t.get("id", "?") + ".nvs", t.get("nvs")); num01(f, t.get("id", "?") + ".capital", (t.get("capital") or {}).get("score")); num01(f, t.get("id", "?") + ".smii", (t.get("smii") or {}).get("score"))
        if t.get("quadrant") not in quads: err(f, "%s: bad quadrant %r" % (t.get("id"), t.get("quadrant")))
    for s in M.get("signals", []):
        if s.get("strength") not in ("High", "Medium", "Speculative"): err(f, "signal strength %r" % s.get("strength"))
T = load("config/trends.json"); NET = load("config/network.json")
if T and M:
    cfg, got = {t["id"] for t in T["trends"]}, {t["id"] for t in M.get("trends", [])}
    if cfg != got: err("data/macro_data.json", "trend ids differ from config/trends.json: %s" % sorted(cfg ^ got))
if NET:
    for g in NET.get("graphs", []):
        nodes = {n["id"] for n in g["nodes"]}
        for e in g["edges"]:
            if e["from"] not in nodes or e["to"] not in nodes: err("config/network.json", "graph %s: edge %s->%s references an unknown node" % (g["id"], e["from"], e["to"]))
        for n in g["nodes"]:
            if n.get("role") not in ("driver", "core", "enabler", "beneficiary", "bottleneck", "risk"): err("config/network.json", "node %s: bad role %r" % (n["id"], n.get("role")))

# ---- alerts ----
A = load("data/alerts.json", required=False)
if A:
    for e in A.get("events", []):
        need("data/alerts.json", e, ["ts", "kind", "severity", "title", "detail"], "event: ")
        if e.get("severity") not in ("info", "warning", "critical"): err("data/alerts.json", "bad severity %r" % e.get("severity"))
if os.path.exists(os.path.join(ROOT, "data", "feed.xml")):
    try: xml.dom.minidom.parse(os.path.join(ROOT, "data", "feed.xml"))
    except Exception as e: err("data/feed.xml", "not well-formed XML (%s)" % e)

# ---- history files: daily composite (reconstructed then live) and the append-only logs ----
import csv
def rows_of(rel):
    try:
        with open(os.path.join(ROOT, rel), newline="") as f: return list(csv.DictReader(f))
    except FileNotFoundError: err(rel, "missing"); return []
    except Exception as e: err(rel, "unreadable (%s)" % e); return []
cd = rows_of("data/history/composite_daily.csv")
if cd:
    ds = [r.get("date") for r in cd]
    if ds != sorted(set(ds)): err("data/history/composite_daily.csv", "dates must be unique and ascending")
    for r in cd:
        num01("data/history/composite_daily.csv", "composite on " + str(r.get("date")), float(r["composite"]) if r.get("composite") else -1)
        if r.get("src") not in ("recon", "live", "fill"): err("data/history/composite_daily.csv", "bad src %r on %s" % (r.get("src"), r.get("date")))
    if L and ds and (dt.date.fromisoformat(L["generated"][:10]) - dt.date.fromisoformat(ds[-1])).days > 4: err("data/history/composite_daily.csv", "ends %s but indicators are from %s" % (ds[-1], L["generated"][:10]))
il = rows_of("data/history/indicators_log.csv")
ks = [(r.get("date"), r.get("id")) for r in il]
if len(ks) != len(set(ks)): err("data/history/indicators_log.csv", "duplicate (date, id) rows")
for r in il: num01("data/history/indicators_log.csv", "score of %s on %s" % (r.get("id"), r.get("date")), float(r["score"]) if r.get("score") else None)
sl = rows_of("data/history/sources_log.csv"); sk = [(r.get("date"), r.get("source")) for r in sl]
if len(sk) != len(set(sk)): err("data/history/sources_log.csv", "duplicate (date, source) rows")

for f in sorted(os.listdir(os.path.join(ROOT, "data", "history", "ind"))) if os.path.isdir(os.path.join(ROOT, "data", "history", "ind")) else []:
    rr = rows_of("data/history/ind/" + f); dd = [r.get("date") for r in rr]
    if dd != sorted(set(dd)) or any(not r.get("value") for r in rr): err("data/history/ind/" + f, "dates must be unique and ascending with a value on every row")

br = rows_of("data/history/breadth_daily.csv")
bd = [r.get("date") for r in br]
if bd != sorted(set(bd)): err("data/history/breadth_daily.csv", "dates must be unique and ascending")
for r in br:
    try: w, rd, n = int(r["warn"]), int(r["red"]), int(r["n"])
    except Exception: err("data/history/breadth_daily.csv", "non-numeric counts on %s" % r.get("date")); break
    if not (0 <= rd <= w <= n): err("data/history/breadth_daily.csv", "need red <= warn <= n on %s" % r.get("date")); break
try:
    lt = json.load(open(os.path.join(ROOT, "data", "history", "lead_times.json")))
    for k, v in lt["indicators"].items():
        if not (0 <= v["hit"] <= v["covered"]): err("data/history/lead_times.json", "hit must be within covered for " + k)
except Exception as e: err("data/history/lead_times.json", "missing or unreadable (%s)" % e)

ao = rows_of("data/history/composite_asof.csv") if os.path.exists(os.path.join(ROOT, "data", "history", "composite_asof.csv")) else []
if ao:
    ad = [r.get("date") for r in ao]
    if ad != sorted(set(ad)): err("data/history/composite_asof.csv", "dates must be unique and ascending")
    for r in ao:
        try: a, kn, rv, nv = float(r["asof"]), float(r["known"]), float(r["revised"]), int(r["n_vint"])
        except Exception: err("data/history/composite_asof.csv", "non-numeric values on %s" % r.get("date")); break
        if not (0 <= a <= 100 and 0 <= kn <= 100 and 0 <= rv <= 100 and 0 <= nv <= 8): err("data/history/composite_asof.csv", "value out of range on %s" % r.get("date")); break

# ---- three decades by month, past crises, overlap and trend-label check ----
mt = load("data/monthly/metrics.json")
if mt:
    ms = [r[0] for r in mt["rows"]]; n = len(ms); y0, m0 = map(int, ms[0].split("-"))
    if ms != ["%04d-%02d" % (y0 + (m0 - 1 + i) // 12, (m0 - 1 + i) % 12 + 1) for i in range(n)] or n < 360: err("data/monthly/metrics.json", "months must be complete and in order")
    if any(len(r) != len(mt["columns"]) for r in mt["rows"]): err("data/monthly/metrics.json", "row length differs from columns")
    for y in mt["written"]:
        if not os.path.exists(os.path.join(ROOT, "data", "monthly", "%d.json" % y)): err("data/monthly/metrics.json", "no event file for %s" % y)
cr = load("data/history/crises.json")
for c in (cr or {}).get("crises", []):
    if not (c["peak"] < c["low"] and -90 < c["fall"] < -10 and (c["recovered"] is None or c["recovered"] > c["low"]) and len(c["path"]) > 50): err("data/history/crises.json", "implausible dates or fall for " + c["id"])
ov = load("data/indicators/overlap.json")
if ov and not (1 <= ov["effective"] <= ov["scored"] and all(-1 <= p["corr"] <= 1 for p in ov["pairs"])): err("data/indicators/overlap.json", "values out of range")
te = load("data/trends_eval.json")
if te and te["verdict"] not in ("too_early", "measurable"): err("data/trends_eval.json", "unknown verdict")

# ---- yearly history: every year has a 500-1000 character narrative and consistent fields ----
yrs = load("data/yearly/overview.json")
if yrs:
    seen = set()
    for r in yrs:
        y = r.get("year")
        if y in seen: err("data/yearly/overview.json", "duplicate year %s" % y)
        seen.add(y)
        t = r.get("summary") or ""
        if not (500 <= len(t) <= 1000): err("data/yearly/overview.json", "%s: summary is %d chars (want 500-1000)" % (y, len(t)))
        if not r.get("headline"): err("data/yearly/overview.json", "%s: missing headline" % y)
    if sorted(seen) != list(range(min(seen), max(seen) + 1)): err("data/yearly/overview.json", "years are not contiguous")

# ---- index.html references only files that exist ----
html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
for ref in re.findall(r'(?:href|src)="((?!https?:|#|data:)[^"]+)"', html):
    if not os.path.exists(os.path.join(ROOT, ref.split("?")[0])): err("index.html", "references missing file %s" % ref)

if errs:
    print("DATA VALIDATION FAILED (%d):" % len(errs)); [print("  -", e) for e in errs]; sys.exit(1)
print("data validation ok")
