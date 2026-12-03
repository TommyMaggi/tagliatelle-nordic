#!/usr/bin/env python3
"""Find the strongest real demo cases on Keenable Time Machine.

1. POST /v1/time-machine/versions (free) on a list of high-impact pages: status, number of saved copies, oldest, newest.
2. On the 2 pages with the most copies since 2024: fetch the oldest 2024 copy and the live page, print the real cost
   (usage.total.amount_decimal) and the paragraphs that changed.
3. Write the verified results to docs/demo-cases-scan.md.

Run from the repo root: python3 scripts/find_demo_cases.py
Reads KEENABLE_API_KEY from the environment or .env.local. Never prints it.
"""

import datetime as dt
import difflib
import json
import os
import pathlib
import re
import sys
import urllib.error
import urllib.request
import uuid

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = "https://api.keenable.ai"
SESSION = f"demo-cases-{uuid.uuid4().hex[:12]}"
FROM = "2023-01-01T00:00:00Z"
MAX_CHARS = 200_000

CANDIDATES = [
    "https://www.adobe.com/legal/terms.html",
    "https://www.adobe.com/creativecloud/plans.html",
    "https://explore.zoom.us/en/terms/",
    "https://www.zoom.com/en/trust/terms/",
    "https://openai.com/policies/terms-of-use/",
    "https://www.anthropic.com/legal/consumer-terms",
    "https://stripe.com/pricing",
    "https://github.com/pricing",
    "https://www.figma.com/pricing/",
    "https://www.notion.so/pricing",
]


def api_key() -> str:
    key = os.environ.get("KEENABLE_API_KEY", "")
    env = ROOT / ".env.local"
    if not key and env.exists():
        for line in env.read_text().splitlines():
            if line.startswith("KEENABLE_API_KEY="):
                key = line.split("=", 1)[1].strip().strip('"')
    if not key:
        sys.exit("KEENABLE_API_KEY is not set (environment or .env.local)")
    return key


KEY = api_key()


def post(path: str, body: dict) -> tuple[int, dict, str]:
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode(),
        headers={"X-API-Key": KEY, "Content-Type": "application/json", "X-Keenable-Session-Id": SESSION},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read() or b"{}"), r.headers.get("x-request-id", "")
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read() or b"{}")
        except ValueError:
            data = {}
        return e.code, data, e.headers.get("x-request-id", "")


def cost(data: dict, page: dict | None = None) -> float:
    total = float((data.get("usage") or {}).get("total", {}).get("amount_decimal") or 0)
    if page:
        total += float((page.get("usage") or {}).get("cost", {}).get("amount_decimal") or 0)
    return total


def day(iso: str) -> str:
    return iso[:10]


def sentences(text: str) -> list[str]:
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)          # images
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)        # links keep their words
    text = re.sub(r"[*_#>|`]+", " ", text)
    out = []
    for part in re.split(r"(?<=[.!?])\s+|\n+", text):
        part = re.sub(r"\s+", " ", part).strip()
        if len(part) >= 40 and re.search(r"[a-z]{3}", part):
            out.append(part)
    return out


# Words that make a change matter to a lawyer, a buyer or a judge.
STAKES = re.compile(r"credit|refund|cancel|terminat|renew|fee|price|\$|€|per (month|user|seat)|annual|"
                    r"train|AI|artificial|machine learning|content|licen[cs]e|liab|indemn|arbitrat|data|privacy|"
                    r"waive|class action|notice|without|not|no longer", re.I)


def changes(old: str, new: str) -> list[tuple[str, str]]:
    """Pairs of (before, after) sentences that differ, those that touch money, AI, data or rights first."""
    a, b = sentences(old), sentences(new)
    pairs = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            continue
        olds, news = a[i1:i2], b[j1:j2]
        used = set()
        for o in olds:
            best, score = None, 0.0
            for k, n in enumerate(news):
                r = difflib.SequenceMatcher(None, o, n).ratio()
                if k not in used and r > score:
                    best, score = k, r
            if best is not None and score >= 0.55:
                used.add(best)
                if score < 0.985:
                    pairs.append((o, news[best]))
            else:
                pairs.append((o, ""))
        pairs += [("", n) for k, n in enumerate(news) if k not in used]
    rank = lambda p: (len(STAKES.findall(p[0] + " " + p[1])) + (3 if p[0] and p[1] else 0))
    pairs.sort(key=lambda p: -rank(p))
    return pairs


def short(s: str, n: int = 220) -> str:
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def main() -> None:
    print(f"Keenable session {SESSION}\n")
    print(f"{'status':<7}{'copies':>7}{'2024+':>7}  {'oldest':<11}{'newest':<11} url")
    found = []
    total_cost = 0.0
    for url in CANDIDATES:
        status, data, rid = post("/v1/time-machine/versions", {"url": url, "from": FROM, "collapse": "month", "limit": 200})
        total_cost += cost(data)
        if status != 200:
            msg = data.get("code") or data.get("error") or data.get("message") or ""
            print(f"{status:<7}{'-':>7}{'-':>7}  {'-':<11}{'-':<11} {url}  {msg}  X-Request-Id={rid}")
            continue
        vs = sorted(v["acquired_at"] for v in data.get("versions", []))
        recent = [v for v in vs if v >= "2024-01-01"]
        print(f"{status:<7}{len(vs):>7}{len(recent):>7}  {day(vs[0]) if vs else '-':<11}{day(vs[-1]) if vs else '-':<11} {url}")
        found.append({"url": url, "versions": vs, "recent": recent})

    cases = []
    for f in found:
        before_june = [v for v in f["versions"] if v <= "2024-06-01T23:59:59Z"]
        if not before_june or before_june[-1] < "2024-01-01":
            continue  # no copy from the first half of 2024
        url, past_at = f["url"], before_june[-1]
        print(f"\n=== {url}\n    past copy {past_at} vs today")
        s1, past, rid1 = post("/v1/time-machine/fetch", {"urls": [url], "as_of": past_at, "content": {"max_chars": MAX_CHARS}})
        s2, live, rid2 = post("/v1/fetch", {"urls": [url], "content": {"max_chars": MAX_CHARS}, "retrieval": {"max_age_hours": 0}})
        p = (past.get("results") or [{}])[0]
        l = (live.get("results") or [{}])[0]
        c = cost(past) + cost(live, l)
        total_cost += c
        if s1 != 200 or s2 != 200 or p.get("status", "ok") != "ok" or not p.get("content") or not l.get("content"):
            print(f"    could not read both copies: past {s1} {p.get('status')}, live {s2} {l.get('error')}  ids {rid1} {rid2}")
            continue
        pairs = changes(p["content"], l["content"])
        print(f"    past {len(p['content'])} chars (acquired_at {p.get('acquired_at')}), live {len(l['content'])} chars")
        print(f"    Keenable cost ${c:.4f}, changed passages: {len(pairs)}")
        for before, after in [x for x in pairs if x[0] and x[1]][:4]:
            print(f"    - BEFORE: {short(before, 160)}\n      AFTER:  {short(after, 160)}")
        cases.append({"url": url, "acquired_at": p.get("acquired_at", past_at), "cost": c, "pairs": pairs,
                      "request_ids": [rid1, rid2], "copies": len(f["versions"])})

    cases.sort(key=lambda c: -sum(1 for b, a in c["pairs"] if b and a))
    print("\nRanking (edited sentences / removed / added):")
    for c in cases:
        e = sum(1 for b, a in c["pairs"] if b and a)
        r = sum(1 for b, a in c["pairs"] if b and not a)
        n = sum(1 for b, a in c["pairs"] if a and not b)
        print(f"  {e:>3} / {r:>3} / {n:>3}  {c['url']}  (copy {day(c['acquired_at'])})")
    print(f"\nTotal Keenable cost of this run: ${total_cost:.4f}")
    write_doc(found, cases)


def write_doc(found: list, cases: list) -> None:
    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [
        "# Demo cases scan (raw)",
        "",
        f"Generated by `python3 scripts/find_demo_cases.py` on {now}, against the live Keenable Time Machine API.",
        "Rerun it to refresh. Quotes are short excerpts of the public pages, kept to show what changed.",
        "",
        "## Saved copies since 2023 (`/v1/time-machine/versions`, free)",
        "",
        "| Page | Saved copies | Since 2024 | Oldest | Newest |",
        "|---|---:|---:|---|---|",
    ]
    for f in found:
        vs = f["versions"]
        lines.append(f"| {f['url']} | {len(vs)} | {len(f['recent'])} | {day(vs[0]) if vs else '-'} | {day(vs[-1]) if vs else '-'} |")
    for c in cases[:4]:
        lines += [
            "",
            f"## {c['url']}",
            "",
            f"- Past copy: `acquired_at` {c['acquired_at']}, compared with the live page.",
            f"- Keenable cost of the two reads: ${c['cost']:.4f}.",
            f"- Sentences edited / removed / added (plain text diff, not the AI audit): "
            f"{sum(1 for b, a in c['pairs'] if b and a)} / {sum(1 for b, a in c['pairs'] if b and not a)} / {sum(1 for b, a in c['pairs'] if a and not b)}.",
            f"- Keenable request ids: {', '.join(r for r in c['request_ids'] if r) or 'none returned'}.",
            "",
        ]
        for before, after in [p for p in c["pairs"] if p[0] and p[1]][:5]:
            lines += [f"- **Before:** {short(before) or '(not present)'}", f"  **After:** {short(after) or '(removed)'}"]
    (ROOT / "docs" / "demo-cases-scan.md").write_text("\n".join(lines) + "\n")
    print("Wrote docs/demo-cases-scan.md")


if __name__ == "__main__":
    main()
