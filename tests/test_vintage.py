"""Offline tests for scripts/build_vintage.py (release-date history). Run: python3 tests/test_vintage.py"""
import csv, datetime as dt, json, os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import build_indicators as B
import build_vintage as V
D = dt.date
ROOT = os.path.join(os.path.dirname(__file__), "..")
CFG = json.load(open(os.path.join(ROOT, "config", "indicators.json")))


def test_month_ends_stop_before_the_current_month():
    me = V.month_ends(D(2026, 1, 31), D(2026, 4, 15))
    assert me == [D(2026, 1, 31), D(2026, 2, 28), D(2026, 3, 31)]
    assert V.month_ends(D(2026, 1, 31), D(2026, 3, 31)) == [D(2026, 1, 31), D(2026, 2, 28)]      # a month ending today is not complete
    assert V.month_ends(D(2026, 5, 31), D(2026, 4, 15)) == []


def test_parse_vintage_skips_missing_values_and_html():
    t = "observation_date,UNRATE_20150131\r\n2014-10-01,5.7\r\n2014-11-01,.\r\n2014-12-01,5.6\r\n"
    assert V.parse_vintage(t) == [(D(2014, 10, 1), 5.7), (D(2014, 12, 1), 5.6)]
    assert V.parse_vintage("<!DOCTYPE html><html>nope</html>") == [] and V.parse_vintage("") == []


def _fake_fetch(bump):
    """Pretend the archive had UNRATE as of the date, with the newest four readings `bump` points higher than today's revised values; nothing for the other series."""
    base = B.load("market/unemployment_rate.csv")
    def fetch(sid, d):
        if sid != "UNRATE": return None
        pts = [(x, v) for x, v in zip(base.d, base.v) if x <= d]
        return pts[:-4] + [(x, v + bump) for x, v in pts[-4:]]
    return fetch


def test_only_the_revised_input_changes_and_missing_vintages_fall_back():
    base = {i["id"]: B.metric(i) for i in CFG["indicators"]}
    d = D(2026, 3, 31); orig = B.load("market/unemployment_rate.csv")
    ca, det = V.compute(CFG, d, {"market/unemployment_rate.csv": _fake_fetch(1.0)("UNRATE", d)}, base)
    assert list(det) == ["sahm"]                                                   # only the indicator built on the swapped input is recomputed
    obs, av, asc = det["sahm"]; rv = base["sahm"].at(d)
    assert obs == orig.d[[x <= d for x in orig.d].index(False) - 1] and av > rv + 0.5 and asc > B.score(next(i for i in CFG["indicators"] if i["id"] == "sahm"), rv)
    assert B._cache["market/unemployment_rate.csv"] is orig                        # the real series is put back afterwards
    ca0, det0 = V.compute(CFG, d, {}, base)
    assert det0 == {} and ca > ca0                                                 # no vintage: today's data; the higher Sahm score lifts the as-of composite


def test_known_value_uses_nothing_newer_than_what_was_released():
    s = B.Ser([(D(2020, 3, 1), 4.4), (D(2020, 4, 1), 14.7)])
    assert V.known_value(s, D(2020, 4, 30), D(2020, 3, 1), 115) == 4.4             # April's figure came out in May
    assert V.known_value(s, D(2020, 4, 30), D(2020, 4, 1), 115) == 14.7
    assert V.known_value(s, D(2020, 9, 30), D(2020, 3, 1), 115) is None            # staleness is still judged from the scoring date


def test_a_failed_request_leaves_the_month_out_instead_of_freezing_it():
    tmp = tempfile.mkdtemp(); saved = (V.HIST, V.F_COMP, V.F_IND, V.F_COV, V.START)
    V.HIST = tmp; V.F_COMP, V.F_IND, V.F_COV = (os.path.join(tmp, n) for n in ("c.csv", "i.csv", "v.json")); V.START = D(2026, 1, 31)
    try:
        ok = _fake_fetch(0.0)
        def flaky(sid, d):
            if sid == "UNRATE" and d.month == 2: raise RuntimeError("timeout")
            return None if sid == "UNRATE" and d.month == 3 else ok(sid, d)        # a sudden "not found" after earlier vintages is a failure too
        assert V.main(fetch=flaky, today=D(2026, 4, 15), workers=1) == [D(2026, 2, 28), D(2026, 3, 31)]
        assert [r["date"] for r in csv.DictReader(open(V.F_COMP))] == ["2026-01-31"]
        assert V.main(fetch=ok, today=D(2026, 4, 15), workers=1) == [] and len(list(csv.DictReader(open(V.F_COMP)))) == 3
    finally: V.HIST, V.F_COMP, V.F_IND, V.F_COV, V.START = saved


def test_main_end_to_end_freezes_asof_and_refreshes_revised():
    tmp = tempfile.mkdtemp()
    saved = (V.HIST, V.F_COMP, V.F_IND, V.F_COV, V.START)
    V.HIST = tmp; V.F_COMP, V.F_IND, V.F_COV = (os.path.join(tmp, n) for n in ("composite_asof.csv", "indicators_asof.csv", "vintage_coverage.json")); V.START = D(2026, 1, 31)
    try:
        V.main(fetch=_fake_fetch(1.0), today=D(2026, 4, 15), workers=2)
        rows = list(csv.DictReader(open(V.F_COMP)))
        assert [r["date"] for r in rows] == ["2026-01-31", "2026-02-28", "2026-03-31"] and all(r["n_vint"] == "1" for r in rows)
        # corrupt the revised column and add a month: the as-of values must stay, the revised values must be recomputed
        frozen = {r["date"]: r["asof"] for r in rows}
        with open(V.F_COMP, "w", newline="") as f:
            w = csv.writer(f); w.writerow(V.H_COMP); w.writerows([[r["date"], r["asof"], "99", "99", r["n_vint"]] for r in rows])
        calls = []
        def counting(sid, d): calls.append((sid, d)); return _fake_fetch(1.0)(sid, d)
        V.main(fetch=counting, today=D(2026, 5, 15), workers=2)
        rows2 = list(csv.DictReader(open(V.F_COMP)))
        assert [r["date"] for r in rows2][-1] == "2026-04-30" and len(rows2) == 4
        assert all(r["asof"] == frozen[r["date"]] for r in rows2 if r["date"] in frozen)            # frozen
        assert all(r["revised"] != "99" and r["known"] != "99" for r in rows2)                                              # refreshed
        assert {d for _, d in calls} == {D(2026, 4, 30)} and len(calls) == len(V.REVISED)           # network only for the new month
        cov = json.load(open(V.F_COV)); assert cov["series"]["UNRATE"]["first_month"] == "2026-01" and cov["summary"]["months"] == 4
        ind = list(csv.DictReader(open(V.F_IND))); assert {r["id"] for r in ind} == {"sahm"} and len(ind) == 4
    finally: V.HIST, V.F_COMP, V.F_IND, V.F_COV, V.START = saved


def test_committed_files_are_consistent():
    p = os.path.join(ROOT, "data", "history", "composite_asof.csv")
    if not os.path.exists(p): return
    rows = list(csv.DictReader(open(p))); ds = [r["date"] for r in rows]
    assert ds == sorted(set(ds)) and all(d[5:7] and dt.date.fromisoformat(d) for d in ds)
    for r in rows:
        assert 0 <= float(r["asof"]) <= 100 and 0 <= float(r["revised"]) <= 100 and 0 <= int(r["n_vint"]) <= len(V.REVISED), r
    assert json.load(open(os.path.join(ROOT, "data", "history", "vintage_coverage.json")))["summary"]["months"] == len(rows)


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"): f(); print("ok", n)
