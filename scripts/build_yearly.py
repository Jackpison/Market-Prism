"""Builds data/yearly/overview.json from scripts/defs/years.py (headline, regime, tags), the hand-written narratives in scripts/defs/year_summaries_*.py,
and per-year numbers computed from data/market/*.csv (so the figures in the UI are never typed by hand).
Run: python3 scripts/build_yearly.py"""
import csv, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(HERE, "defs"))
from years import Y
import year_summaries_1926_1950 as s1, year_summaries_1951_1975 as s2, year_summaries_1976_2000 as s3, year_summaries_2001_2025 as s4, year_summaries_2026 as s5
SUMMARIES = {**s1.S, **s2.S, **s3.S, **s4.S, **s5.S}
MIN_LEN, MAX_LEN = 500, 1000

def series(name, col=None):
    """{ 'YYYY-MM': value } from a monthly CSV with either DATE,VALUE or OHLC columns (uses close)."""
    path = os.path.join(ROOT, "data", "market", name + ".csv"); out = {}
    if not os.path.exists(path): return out
    with open(path, newline="") as f:
        r = csv.DictReader(f)
        for row in r:
            k = {c.lower(): c for c in row}
            c = col or ("close" if "close" in k else "value")
            try: out[(row[k["date"]])[:7]] = float(row[k[c]])
            except Exception: pass
    return out

def ret(s, y, first_open=None):
    """Calendar-year % change: December close vs prior December close (latest month for a partial year)."""
    cur = [k for k in s if k.startswith(str(y))]; prev = s.get("%d-12" % (y - 1))
    if not cur or prev is None: return None
    return round((s[max(cur)] / prev - 1) * 100, 1)

def avg(s, y):
    v = [s[k] for k in s if k.startswith(str(y))]
    return round(sum(v) / len(v), 2) if v else None

def end(s, y):
    ks = sorted(k for k in s if k.startswith(str(y)))
    return round(s[ks[-1]], 2) if ks else None

def metrics_for(y, S, running=False):
    sp, nq, gold, cpi, ff, t10, un, oil, rec = S["sp"], S["nq"], S["gold"], S["cpi"], S["ff"], S["t10"], S["un"], S["oil"], S["rec"]
    m = {"sp500_return_pct": ret(sp, y), "nasdaq_return_pct": ret(nq, y), "gold_return_pct": ret(gold, y),
         "cpi_inflation_pct": ret(cpi, y), "fed_funds_end_pct": end(ff, y), "treasury_10y_end_pct": end(t10, y), "unemployment_avg_pct": avg(un, y),
         "wti_avg_usd": avg(oil, y), "recession_months": sum(1 for k, v in rec.items() if k.startswith(str(y)) and v >= 1) if any(k.startswith(str(y)) for k in rec) else None}
    if not running:                                          # a finished year shows no year-end figure until its December value is published
        for k, s in (("cpi_inflation_pct", cpi), ("fed_funds_end_pct", ff), ("treasury_10y_end_pct", t10)):
            if "%d-12" % y not in s: m[k] = None
    m = {k: v for k, v in m.items() if v is not None}
    return m or None

def summary_running(y, S, m):
    """The running year's text is generated from the data rather than written by hand, and says so. It must read well with no data at all (early January)."""
    parts = ["%d is still running, so this entry is built from the data on this site rather than a finished narrative." % y]
    def sgn(v): return ("up %.1f%%" % v) if v >= 0 else ("down %.1f%%" % abs(v))
    bits = [name + " " + sgn(m[k]) for k, name in (("sp500_return_pct", "the S&P 500 is"), ("nasdaq_return_pct", "the Nasdaq Composite is"), ("gold_return_pct", "gold is")) if k in m]
    if bits: parts.append("So far this year, %s." % ", ".join(bits))
    macro = []
    if "unemployment_avg_pct" in m: macro.append("US unemployment has averaged %.1f%%" % m["unemployment_avg_pct"])
    if "fed_funds_end_pct" in m: macro.append("the federal funds rate stands at %.2f%%" % m["fed_funds_end_pct"])
    if "treasury_10y_end_pct" in m: macro.append("the 10-year Treasury yield at %.2f%%" % m["treasury_10y_end_pct"])
    if "wti_avg_usd" in m: macro.append("WTI crude has averaged about $%.0f a barrel" % m["wti_avg_usd"])
    if macro: parts.append("On the macro side, %s." % ", ".join(macro))
    if not bits and not macro: parts.append("The first monthly figures for the year have not been published yet, so there is nothing to report so far.")
    try:
        L = json.load(open(os.path.join(ROOT, "data", "indicators", "latest.json")))
        parts.append("The early-warning composite read %d (%s) across %d indicators at the last data run; see the Overview and Radar pages for the live picture." % (round(L["composite"]), L["regime"], len(L["indicators"])))
    except Exception: pass
    parts.append("A full, sourced narrative will replace this text once the year closes and its events can be checked against primary sources. Until then the year has no impact rating, and the entry is a work in progress rather than a settled account.")
    return " ".join(parts)

def main():
    S = {"sp": series("sp500"), "nq": series("nasdaq_composite"), "gold": series("gold_futures"), "cpi": series("cpi_all_items"), "ff": series("fed_funds_rate"),
         "t10": series("treasury_10y"), "un": series("unemployment_rate"), "oil": series("wti_oil"), "rec": series("recession_flag")}
    rows, problems, last = [], [], max(yy for yy, *_ in Y)
    for (y, h, r, i, t, c) in Y:
        running = y == last and y not in SUMMARIES
        m = metrics_for(y, S, running)
        text = SUMMARIES.get(y) or (summary_running(y, S, m or {}) if running else None)
        if not text: problems.append("%d: no summary" % y)
        elif not (MIN_LEN <= len(text) <= MAX_LEN): problems.append("%d: summary is %d chars (want %d-%d)" % (y, len(text), MIN_LEN, MAX_LEN))
        rows.append(dict(year=y, headline=h, regime=r, impact=i, tags=t, confidence=c, summary=text, metrics=m))
    if problems: sys.exit("build_yearly: " + "; ".join(problems))
    out = os.path.join(ROOT, "data", "yearly", "overview.json")
    json.dump(rows, open(out, "w"), indent=1, ensure_ascii=False)
    print(len(rows), "years written;", sum(1 for r in rows if r["metrics"]), "with computed metrics")

if __name__ == "__main__": main()
