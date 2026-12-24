#!/usr/bin/env python3
"""How much do the scored indicators repeat each other, and how much does the composite depend on the chosen weights?
Writes data/indicators/overlap.json. Month-end scores since 1990, dated by publication (B.released), so it uses exactly what the history uses.

  pairs      indicator pairs whose monthly scores move together most (correlation of scores, at least MIN_MONTHS shared months)
  effective  "independent signals" behind the scored indicators: (sum of eigenvalues)^2 / sum of squared eigenvalues of the correlation matrix, which equals
             k^2 / sum of squared correlations. 22 identical series give 1; 22 unrelated ones give 22
  schemes    the composite today and its whole history under other reasonable weightings, next to the one in use
  leave_out  today's composite without each indicator in turn
Descriptive only: nothing here changes a weight."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import build_indicators as B

MIN_MONTHS = 60


def corr(a, b):
    n = len(a); ma, mb = sum(a) / n, sum(b) / n; sa = sum((x - ma) ** 2 for x in a); sb = sum((y - mb) ** 2 for y in b)
    return None if sa == 0 or sb == 0 else sum((x - ma) * (y - mb) for x, y in zip(a, b)) / math.sqrt(sa * sb)


def effective(ids, r):
    """k^2 / sum of r^2 over the full matrix; pairs without enough shared history count as unrelated."""
    k = len(ids); return k * k / (k + 2 * sum((r.get((a, b)) or 0) ** 2 for i, a in enumerate(ids) for b in ids[i + 1:]))


def flat(scores, w):
    den = sum(w[k] for k in scores if w.get(k)); return sum(scores[k] * w[k] for k in scores if w.get(k)) / den if den else None


def main():
    cfg = json.load(open(B.P("config", "indicators.json"))); ind = [i for i in cfg["indicators"] if i.get("weight", 1.0) > 0]; ids = [i["id"] for i in ind]
    MEs = [m for m in B.month_ends(12 * 37) if m.year >= 1990]; rows = [{} for _ in MEs]
    for i in ind:
        s = B.released(i); age = cfg["stale_days"][i["freq"]] + 45
        for k, me in enumerate(MEs):
            x = B.score(i, s.at(me, max_age=age))
            if x is not None: rows[k][i["id"]] = x
    r = {}; months = {}
    for a in range(len(ids)):
        for b in range(a + 1, len(ids)):
            both = [(q[ids[a]], q[ids[b]]) for q in rows if ids[a] in q and ids[b] in q]
            if len(both) >= MIN_MONTHS:
                c = corr([x for x, _ in both], [y for _, y in both])
                if c is not None: r[(ids[a], ids[b])] = c; months[(ids[a], ids[b])] = len(both)
    name = {i["id"]: i["name"] for i in ind}; cat = {i["id"]: i["cat"] for i in ind}
    top = sorted(r, key=lambda p: -r[p])[:10]

    # alternative weightings, each as a function of one month's scores
    base = lambda q: B.composite(cfg, q)[0]
    share = {k: 1 / sum(1 for b in ids if (r.get((k, b)) or r.get((b, k)) or 0) >= 0.6 or b == k) for k in ids}      # indicators that move together split one vote
    eqcat = {**cfg, "categories": [{**c, "weight": 1.0} for c in cfg["categories"]]}
    dedup = {**cfg, "indicators": [{**i, "weight": i.get("weight", 1.0) * share.get(i["id"], 1)} for i in cfg["indicators"]]}
    schemes = [("current", "Weights in use", base), ("equal_areas", "All six areas count the same", lambda q: B.composite(eqcat, q)[0]),
               ("equal_indicators", "Every indicator counts the same", lambda q: flat(q, {k: 1.0 for k in ids})),
               ("shared_votes", "Indicators that move together share one vote", lambda q: B.composite(dedup, q)[0])]
    ref = [base(q) for q in rows]; lab = lambda v: B.regime(cfg, v); out = []
    for key, text, f in schemes:
        v = [f(q) for q in rows]; ok = [(a, b) for a, b in zip(ref, v) if a is not None and b is not None]
        out.append({"id": key, "name": text, "today": round(v[-1], 1), "regime": lab(v[-1]), "corr": round(corr([a for a, _ in ok], [b for _, b in ok]), 3),
                    "mean_abs_diff": round(sum(abs(a - b) for a, b in ok) / len(ok), 1), "same_regime": round(sum(lab(a) == lab(b) for a, b in ok) / len(ok), 2)})
    now = rows[-1]; lo = sorted(((k, B.composite(cfg, {a: b for a, b in now.items() if a != k})[0]) for k in now), key=lambda x: x[1])
    doc = {"generated": B.TODAY.isoformat(), "months": len(MEs), "scored": len(ids), "effective": round(effective(ids, r), 1),
           "pairs": [{"a": a, "b": b, "a_name": name[a], "b_name": name[b], "same_area": cat[a] == cat[b], "corr": round(r[(a, b)], 2), "months": months[(a, b)]} for a, b in top],
           "schemes": out, "leave_out": {"min": {"id": lo[0][0], "name": name[lo[0][0]], "composite": round(lo[0][1], 1)}, "max": {"id": lo[-1][0], "name": name[lo[-1][0]], "composite": round(lo[-1][1], 1)}}}
    json.dump(doc, open(B.P("data", "indicators", "overlap.json"), "w"), indent=1)
    print("overlap: %d scored, about %.1f independent; schemes today: %s" % (len(ids), doc["effective"], ", ".join("%s %.1f" % (o["id"], o["today"]) for o in out)))


if __name__ == "__main__": main()
