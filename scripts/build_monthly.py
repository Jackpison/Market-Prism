import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "defs"))
from months_1996_2005 import M as M1
from months_2006_2025 import M as M2
from months_2026 import M as M3
from months_2027 import M as M4
M = {**M1, **M2, **M3, **M4}
base = os.path.join(os.path.dirname(__file__), "..", "data", "monthly")
for y, rows in M.items():
    assert len(rows) == 12, y
    if not any(e for e, _ in rows): continue      # a new year gets its file, and is listed as written, once it has a first event
    out = [dict(month=f"{y}-{i+1:02d}", event=e, market_effect=m, metrics=None,
                confidence=("high" if e else "context-only")) for i,(e,m) in enumerate(rows)]
    json.dump(out, open(os.path.join(base, f"{y}.json"), "w"), indent=1, ensure_ascii=False)
import glob
yrs = sorted(int(os.path.basename(f)[:4]) for f in glob.glob(os.path.join(base, "[0-9][0-9][0-9][0-9].json")))
json.dump({"years": yrs}, open(os.path.join(base, "index.json"), "w"))
print(len(yrs), "years of monthly events in the index")
