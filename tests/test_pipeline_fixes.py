"""Offline regression tests for the source-health fixes. Run: python3 tests/test_pipeline_fixes.py"""
import json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import fetch_trends as F
ROOT = os.path.join(os.path.dirname(__file__), "..")

def gdelt_query_ok(q):
    """GDELT DOC API rejects nested parentheses and AND inside parentheses ('Parentheses may only be used around OR'd statements')."""
    depth = 0
    for m in re.finditer(r"[()]", q):
        depth += 1 if m.group() == "(" else -1
        if depth > 1 or depth < 0: return False
    return all(" AND " not in g for g in re.findall(r"\(([^)]*)\)", q))

def test_news_queries():
    cfg = json.load(open(os.path.join(ROOT, "config", "trends.json")))
    bad = [t["id"] for t in cfg["trends"] if not gdelt_query_ok(t["news_query"])]
    assert not bad, "invalid GDELT queries: %s" % bad
    assert not gdelt_query_ok("(copper AND (shortage OR deficit))")        # the original bug must be detected

def test_source_state():
    assert F.source_state({"ok": 3, "fail": 0, "errors": []}) == "live"
    assert F.source_state({"ok": 3, "fail": 1, "errors": ["x"]}) == "partial"
    assert F.source_state({"ok": 0, "fail": 2, "errors": ["a: HTTP 429"]}) == "failed"
    assert F.source_state({"ok": 0, "fail": 4, "errors": ["ai_infra: no REDDIT_CLIENT_ID/SECRET set (blocked)"]}) == "unconfigured"
    assert F.source_state({"ok": 0, "fail": 2, "errors": ["a: no REDDIT_CLIENT_ID/SECRET set", "b: HTTP 500"]}) == "failed"

def test_gdelt_is_fetched_once_a_day_and_refusals_wait_their_turn():
    import tempfile
    T = [{"id": i, "news_query": i} for i in ("a", "b", "c")]; path = os.path.join(tempfile.mkdtemp(), "g.json"); calls, sleeps = [], []
    days = lambda n: [{"date": (F.END - F.dt.timedelta(days=k)).strftime("%Y%m%dT000000Z"), "value": 1.0 + k % 3} for k in range(n, -1, -1)]
    deny = {"n": 0}
    def fake(url, **kw):
        q = url.split("query=")[1][0]; kind = "tone" if "timelinetone" in url else "vol"; calls.append((kind, q))
        if deny.get("all") or (q == "a" and kind == "vol" and deny["n"] == 0): deny["n"] += 1; raise RuntimeError("HTTP Error 429: Too Many Requests")
        if deny.get("tone") and kind == "tone": return "Please limit requests to one every 5 seconds"
        return json.dumps({"timeline": [{"data": days(6 if kind == "tone" else 34)}]})
    og, os_, st = F.get, F.time.sleep, dict(F.STATUS); F.get, F.time.sleep = fake, sleeps.append
    try:
        deny["tone"] = True; F.STATUS.clear(); r = F.run_gdelt(T, path)
        assert calls[:4] == [("vol", "a"), ("vol", "b"), ("vol", "c"), ("vol", "a")] and all(r.values()), calls          # a refused trend goes to the back of the queue
        assert sleeps[0] == F.GDELT_GAP + 10 and sleeps[1] == F.GDELT_GAP, sleeps                                        # longer pause after a refusal, normal after a success
        assert len(calls) == 4 + F.GDELT_MAX_REFUSALS and F.STATUS["gdelt"]["ok"] == 3 and F.STATUS["gdelt_tone"]["fail"] == 3, (len(calls), F.STATUS)
        deny["tone"] = False; calls.clear(); r = F.run_gdelt(T, path)
        assert [k for k, _ in calls] == ["tone"] * 3 and r["a"]["tone"] is not None, calls                               # volume is not asked for again the same day
        calls.clear(); F.run_gdelt(T, path); assert calls == []                                                          # complete: no requests at all
        T[0]["news_query"] = "z"; F.run_gdelt(T, path); assert calls == [("vol", "z"), ("tone", "z")], calls              # an edited query is fetched again
        d = json.load(open(path)); d["day"] = "2000-01-01"; json.dump(d, open(path, "w")); calls.clear(); deny["all"] = True; F.STATUS.clear()
        r = F.run_gdelt(T, path); assert len(calls) == F.GDELT_MAX_REFUSALS and not any(r.values()) and F.STATUS["gdelt"]["fail"] == 3, calls   # yesterday's values are never reused; a blocked service is left alone
        n = []                                                                                                           # a dropped connection is retried, a rejected query is not
        def drop(url, **kw): n.append(url); raise (OSError("Connection reset by peer") if len(n) == 1 else RuntimeError("HTTP Error 400: Bad Request"))
        F.get = drop; os.remove(path); F.run_gdelt(T[:1], path); assert len(n) == 2, n
    finally: F.get, F.time.sleep = og, os_; F.STATUS.clear(); F.STATUS.update(st)

def test_form_idx_parser():
    fx = ("Form Type   Company Name                                                  CIK         Date Filed  File Name\n" + "-" * 100 + "\n"
          "10-K        ACME CORP                                                     12345       20261105    edgar/data/12345/0001.txt\n"
          "D           Fusion Energy Fund I LP                                       1999999     20261105    edgar/data/1999999/0002.txt\n"
          "D/A         Nuclear Ventures LLC                                          2000000     20261105    edgar/data/2000000/0003.txt\n")
    rows = F.parse_form_idx(fx)
    assert [r[1] for r in rows] == ["Fusion Energy Fund I LP"], rows                 # amendments and other forms excluded
    rx = F.formd_terms({"query": '"copper" shortage', "vc_terms": []})
    assert any(r.search("Copper Basin Mining LP") for r in rx) and not any(r.search("Copperfield Estates") for r in rx)   # whole-word match, generic words dropped

def test_formd_failure_is_cached():
    calls = []
    def deny(url, **kw): calls.append(url); raise RuntimeError("HTTP Error 403: Forbidden")
    og = F.get; F.get = deny; F._FORMD.clear()
    for v in F.TH.values(): v.i = 0
    try:
        for _ in range(3):
            try: F.formd_filings(); assert False, "should have raised"
            except RuntimeError as e: assert "403" in str(e)
    finally: F.get = og; F._FORMD.clear()
    assert len(calls) == 1, "a refusing source must be tried once per run, got %d calls" % len(calls)

def test_f13_outlier_holder_cannot_swamp_the_average():
    rows = [(1000.0, 0.05), (800.0, -0.02), (500.0, 0.10), (3000.0, 25.0)]       # the last holder went from ~115 shares to 3000 (+2500%)
    old = sum(p * c for p, c in rows) / sum(p for p, _ in rows)                     # the previous, position-weighted formula
    v = F.f13_change(rows)
    assert old > 10, old                                                            # the bug: a +1000% reading from one tiny prior stake
    assert 0.0 < v < 0.1, v                                                         # fixed: a modest net accumulation
    assert F.f13_change([(10.0, 0.2), (5.0, 0.1)]) is None                          # too few holders to say anything
    assert F.f13_change([(10.0, -1.0), (0.0, 0.5), (None, 0.2), (7.0, None)]) is None  # exits, zero and missing rows are ignored

def test_market_csv_rejects_html_and_keeps_previous_file():
    import tempfile, fetch_market_data as M
    d = tempfile.mkdtemp(); og = M.OUT; M.OUT = d
    try:
        good = "DATE,VALUE\n2020-01-01,1\n2020-02-01,2\n2020-03-01,3\n"
        assert M.save("x", good, "date,value") == 3
        for bad in ('<!DOCTYPE html><html><head></head><body>challenge</body></html>', "", "DATE,VALUE\n2020-01-01,1\n"):
            try: M.save("x", bad, "date,value"); assert False, "should have been rejected: %r" % bad[:20]
            except M.BadDownload: pass
        assert open(os.path.join(d, "x.csv")).read() == good, "the previous file must survive a bad download"
        assert not [f for f in os.listdir(d) if f.endswith(".tmp")]
    finally: M.OUT = og
    assert not os.path.exists(os.path.join(ROOT, "data", "market", "dow_jones_long.csv")), "the Stooq challenge page must not be committed"
def test_arxiv_backoff():
    sleeps = []
    og, os_ = F.get, F.time.sleep
    F.time.sleep = sleeps.append
    for v in F.TH.values(): v.i = 0
    try:
        # arXiv: a 429 is retried with backoff, then succeeds
        seq = iter([RuntimeError("HTTP Error 429"), '<feed xmlns="http://www.w3.org/2005/Atom"></feed>']); sleeps.clear()
        def flaky(url, **kw):
            r = next(seq)
            if isinstance(r, Exception): raise r
            return r
        F.get = flaky
        try: F.src_arxiv({"arxiv": "x"})
        except Exception as e: assert "429" not in str(e), e              # an empty feed may fail later in zstat, but not on the 429
        assert 15 in sleeps, sleeps
    finally: F.get, F.time.sleep = og, os_
def test_formd_falls_back_to_search_when_the_archives_host_refuses():
    calls = []; saved = (F.efts, F.formd_filings); day = lambda n: (F.END - F.dt.timedelta(days=n)).isoformat()
    hit = lambda i, name, n, form="D": {"_id": i, "_source": {"adsh": i, "form": form, "file_date": day(n), "display_names": [name + "  (CIK 0001)"]}}
    page1 = [hit("a", "Fusion Energy Fund LP", 0), hit("a", "Fusion Energy Fund LP", 0), hit("b", "Small Modular Co", 1), hit("c", "Diffusion Labs", 2), hit("d", "Fusion II", 3, "D/A"), hit("e", "Old Fusion", 55)]
    page1 += [hit("x%d" % i, "Unrelated %d" % i, 10) for i in range(94)]
    def boom(): raise RuntimeError("HTTP Error 403: Forbidden")
    F.efts = lambda q, s, e, forms, frm=0: (calls.append((q, forms, frm)), {"hits": page1 if not frm else [hit("z", "Fusion III", 8)]})[1]; F.formd_filings = boom
    try:
        z = F.src_formd({"query": "x", "vc_terms": ["fusion", "small modular"]})
        assert calls == [('"fusion" OR "small modular"', "D", 0), ('"fusion" OR "small modular"', "D", 100)], calls      # one query for all weeks, second page only because the first was full
        assert z["series"] == [1, 0, 0, 0, 0, 0, 1, 2] and z["via"] == "search", z                                       # names only, no amendments, no duplicates, part-words ignored
        def other(): raise RuntimeError("only 3 daily indexes retrieved")
        F.formd_filings = other
        try: F.src_formd({"query": "x", "vc_terms": ["fusion"]}); assert False, "other errors must not trigger the fallback"
        except RuntimeError as e: assert "only 3" in str(e)
    finally: F.efts, F.formd_filings = saved
def test_sec_search_retries_server_errors_only():
    n = []; saved = (F.jget, F.time.sleep); F.time.sleep = lambda s: None
    def flaky(u, **k):
        n.append(u)
        if len(n) < 3: raise RuntimeError("HTTP Error 500: Internal Server Error")
        return {"hits": {"total": {"value": 7}}}
    def refused(u, **k): n.append(u); raise RuntimeError("HTTP Error 403: Forbidden")
    try:
        F.jget = flaky; assert F.efts("x", "a", "b", "D")["total"]["value"] == 7 and len(n) == 3
        n.clear(); F.jget = refused
        try: F.efts("x", "a", "b", "D"); assert False
        except RuntimeError: assert len(n) == 1                              # a refusal is not hammered
    finally: F.jget, F.time.sleep = saved


def test_fiscal_fetcher_writes_clean_csv_and_rejects_short_answers():
    import tempfile
    src = open(os.path.join(ROOT, "scripts", "fetch_macro.py")).read()
    head = src[:src.index('jobs = [("fred:"')]
    tmp = tempfile.mkdtemp(); head = re.sub(r"(?m)^OUT\s*=.*$", "OUT=%r" % tmp, head)
    ns = {}; exec(compile(head, "fetch_macro", "exec"), ns)
    rows = [{"record_date": "2020-01-%02d" % (1 + i % 28), "v": str(i), "x": "1"} for i in range(150)] + [{"record_date": "2020-02-01", "v": "null"}]
    ns["get"] = lambda url, **k: json.dumps({"data": rows})
    assert ns["fiscal"]("TST", "p", "record_date", "v") == 150                      # the null row is dropped
    lines = open(os.path.join(tmp, "TST.csv")).read().splitlines(); assert lines[0] == "DATE,TST" and len(lines) == 151
    ns["get"] = lambda url, **k: json.dumps({"data": rows[:5]})
    try: ns["fiscal"]("TST2", "p", "record_date", "v"); assert False, "a short answer must raise"
    except RuntimeError as e: assert "only 5" in str(e)
    assert "page%5Bsize%5D" in src and "page[size]" not in src.split("FISCAL_JOBS")[1].split("]\n")[0]   # brackets must stay URL-encoded


def test_gscpi_parser_skips_header_blanks_and_bad_cells():
    src = open(os.path.join(ROOT, "scripts", "fetch_macro.py")).read()
    import tempfile
    head = re.sub(r"(?m)^OUT\s*=.*$", "OUT=%r" % tempfile.mkdtemp(), src[:src.index('jobs = [("fred:"')])
    ns = {}; exec(compile(head, "fetch_macro", "exec"), ns)
    cells = [("Date", "GSCPI"), ("", ""), ("31-Jan-1998", -1.1783953973935377), ("28-Feb-1998", 0), ("not a date", 1.0), ("31-Mar-1998", "n/a"), ("30-Apr-1998", True)]
    assert ns["gscpi_parse"](cells) == [("1998-01-31", -1.1784), ("1998-02-28", 0.0)]
    assert "xlrd==2.0.2" in open(os.path.join(ROOT, ".github", "workflows", "fetch-data.yml")).read()      # the workflow must install the parser


def test_label_check_stays_too_early_until_enough_separate_periods():
    d0 = F.END - F.dt.timedelta(days=800); days = [d0 + F.dt.timedelta(days=i) for i in range(801)]; saved = F.chart
    F.chart = lambda s: [(d, 100 * (1.001 if s == "UP" else 1.0) ** i) for i, d in enumerate(days)]
    try:
        tr = [{"id": "t", "tickers": ["UP"]}]
        h = lambda n: [{"date": d.isoformat(), "t": {"t": [20, 80]}} for d in days[:n]]
        short = F.evaluate_labels(h(40), tr); full = F.evaluate_labels(h(801), tr)
    finally: F.chart = saved
    assert short["verdict"] == "too_early" and short["periods"] == 2
    assert full["verdict"] == "measurable" and full["labels"]["Smart Money Stealth"]["share_ahead"] == 1.0 and abs(full["labels"]["Smart Money Stealth"]["mean_excess"] - (1.001 ** 30 - 1)) < 1e-3
    assert full["days"] == 801 - 30                                              # days whose outcome is not known yet are left out
    assert F.evaluate_labels([], tr)["days"] == 0


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"): f(); print("ok", n)
