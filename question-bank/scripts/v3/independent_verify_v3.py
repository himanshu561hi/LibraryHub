#!/usr/bin/env python3
"""
independent_verify_v3.py
Independent mathematical/logical verifier for ALL new v3 original candidates
in v3/VERIFIED_CONTENT_CANDIDATES.jsonl. Shares zero code with build_v3_bank.py.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
CAND_FILE = ROOT / "v3" / "VERIFIED_CONTENT_CANDIDATES.jsonl"
REPORT_OUT = ROOT / "v3" / "INDEPENDENT_VERIFICATION_REPORT.json"

NUM_RE = re.compile(r"\d+(?:\.\d+)?")
ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def dec(v: str) -> Decimal:
    return Decimal(v.replace(",", "")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def verify_one(rec: dict) -> tuple[bool, str]:
    q = (rec.get("question") or {}).get("en") or ""
    cid = rec.get("correctOption")
    opt = next((o for o in rec.get("options", []) if o.get("id") == cid), None)
    if not opt:
        return False, "missing_correct_option"
    actual_txt = str(opt.get("en", "")).strip()

    # CI
    m = re.search(r"compound interest on ₹(\d+) at (\d+)% per annum compounded annually for (\d+) years", q)
    if m:
        p, r, t = Decimal(m.group(1)), Decimal(m.group(2)), int(m.group(3))
        amt = (p * ((Decimal("1") + r / Decimal("100")) ** t)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        exp = (amt - p).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "ci"

    # Trains
    m = re.search(r"train (\d+) m long is running at (\d+) km/h", q)
    if m:
        l, s = Decimal(m.group(1)), Decimal(m.group(2)) * Decimal("5") / Decimal("18")
        exp = (l / s).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "train"

    # Ratio
    m = re.search(r"sum of ₹(\d+) is divided between A and B in the ratio (\d+):(\d+)", q)
    if m:
        tot, a, b = Decimal(m.group(1)), int(m.group(2)), int(m.group(3))
        exp = (tot * Decimal(max(a, b)) / Decimal(a + b)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "ratio"

    # Cylinder
    m = re.search(r"cylinder with radius (\d+) cm and height (\d+) cm", q)
    if m:
        r, h = int(m.group(1)), int(m.group(2))
        exp = Decimal(int((Decimal("22") / Decimal("7")) * r * r * h)).quantize(Decimal("0.01"))
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "cylinder"

    # HCF
    m = re.search(r"HCF \(Highest Common Factor\) of (\d+) and (\d+)", q)
    if m:
        exp = Decimal(math.gcd(int(m.group(1)), int(m.group(2)))).quantize(Decimal("0.01"))
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "hcf"

    # Geometric/linear recurrence series: a_{n+1} = a_n * r + c
    m = re.search(r"number series:\s*([\d,\-\s]+),\s*\?", q)
    if m:
        vals = [int(x.strip()) for x in m.group(1).split(",")]
        for r in (2, 3):
            c = vals[1] - vals[0] * r
            if all(vals[i + 1] == vals[i] * r + c for i in range(len(vals) - 1)):
                exp = Decimal(vals[-1] * r + c).quantize(Decimal("0.01"))
                nums = re.findall(r"-?\d+(?:\.\d+)?", actual_txt)
                return (len(nums) == 1 and dec(nums[0]) == exp), "gseries"
        return False, "gseries_unmatched"

    # Coding-Decoding
    m = re.search(r"forward by (\d+) positions in the English alphabet, how is '([A-Z]+)' coded", q)
    if m:
        shift, w = int(m.group(1)), m.group(2)
        exp = "".join(ALPH[(ALPH.index(ch) + shift) % 26] for ch in w)
        return (actual_txt == exp), "coding"

    # Clock angle
    m = re.search(r"clock at (\d+):(\d+)", q)
    if m:
        hr, mn = int(m.group(1)), int(m.group(2))
        raw = abs(Decimal(hr * 30) - Decimal("5.5") * Decimal(mn))
        exp = min(raw, Decimal("360") - raw).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "clock"

    # Ranking
    m = re.search(r"row of (\d+) students, Ravi ranks (\d+) from the top", q)
    if m:
        exp = Decimal(int(m.group(1)) - int(m.group(2)) + 1).quantize(Decimal("0.01"))
        nums = NUM_RE.findall(actual_txt)
        return (len(nums) == 1 and dec(nums[0]) == exp), "ranking"

    # Decimal to Binary
    m = re.search(r"binary representation of the decimal number (\d+)", q)
    if m:
        return (actual_txt == bin(int(m.group(1)))[2:]), "d2b"

    # Decimal to Hex
    m = re.search(r"hexadecimal equivalent of the decimal number (\d+)", q)
    if m:
        return (actual_txt == hex(int(m.group(1)))[2:].upper()), "d2h"

    return False, "unknown_pattern"


def main() -> int:
    total = 0
    passed = 0
    failed = 0
    failures = []
    by_cat = Counter()
    seen_hashes = set()
    dups = 0

    with CAND_FILE.open("r", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            total += 1
            qh = r.get("questionContentHash")
            if qh in seen_hashes:
                dups += 1
            seen_hashes.add(qh)

            ok, cat = verify_one(r)
            by_cat[cat] += 1
            if ok:
                passed += 1
            else:
                failed += 1
                failures.append({"questionId": r["questionId"], "cat": cat, "q": r["question"]["en"]})

    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalChecked": total,
        "passed": passed,
        "failed": failed,
        "duplicateContentHashes": dups,
        "byCategory": dict(by_cat),
        "sampleFailures": failures[:10],
    }
    REPORT_OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if (failed == 0 and dups == 0) else 1


if __name__ == "__main__":
    raise SystemExit(main())
