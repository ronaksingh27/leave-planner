#!/usr/bin/env python3
"""Turns the counter log into a small private page. Daily totals are kept in counts.json, so log rotation loses nothing."""
import collections, datetime, glob, gzip, html, json, os, sys
LOG = os.environ.get("COUNTS", "/var/log/nginx/leave-planner-count.log"); STATE = os.environ.get("STATE", "/var/lib/leave-planner/counts.json"); OUT = os.environ.get("OUT", "/var/www/leave-planner/stats/index.html")
KINDS = ["visit", "plan", "export", "share"]
now = collections.defaultdict(lambda: collections.Counter())
for f in glob.glob(LOG + "*"):
    with (gzip.open(f, "rt") if f.endswith(".gz") else open(f)) as h:
        for line in h:
            p = line.split()
            if len(p) == 2 and p[1].startswith("/c/") and p[1][3:] in KINDS: now[p[0][:10]][p[1][3:]] += 1
try: old = json.load(open(STATE))
except (OSError, ValueError): old = {}
for d, c in now.items():
    o = old.setdefault(d, {})
    for k in KINDS: o[k] = max(o.get(k, 0), c[k])   # a day only ever grows, even after its log is rotated away
with open(STATE + ".tmp", "w") as h: json.dump(old, h, sort_keys=True)
os.replace(STATE + ".tmp", STATE)
rows = sorted(old.items(), reverse=True); total = {k: sum(c.get(k, 0) for _, c in rows) for k in KINDS}
cells = lambda c: "".join(f"<td>{c.get(k, 0):,}" for k in KINDS)
page = f"""<!DOCTYPE html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width"><meta name=robots content=noindex><title>Leave Planner stats</title><style>body{{font:1rem/1.5 system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem}}table{{border-collapse:collapse;width:100%}}td,th{{text-align:right;padding:.4rem;border-top:1px solid #ccc}}td:first-child,th:first-child{{text-align:left}}</style><h1>Leave Planner stats</h1><p>Updated {datetime.datetime.now():%d %b %Y, %H:%M}. Anonymous counts only. A visit is one opening of the planner.<table><tr><th>Day<th>Visits<th>Plans changed<th>Exports<th>Shares<tr><th>All time{cells(total).replace("<td>", "<th>")}{"".join(f"<tr><td>{html.escape(d)}{cells(c)}" for d, c in rows[:400])}</table>"""
with open(OUT, "w") as h: h.write(page)
