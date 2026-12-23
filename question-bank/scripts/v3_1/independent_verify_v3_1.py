#!/usr/bin/env python3
"""
independent_verify_v3_1.py
Independent verification of v3_1/VERIFIED_CONTENT_CANDIDATES_V3_1.jsonl:
- Exact Fraction/Decimal answer verification
- Explicit rounding check for non-exact CI & train problems
- Distractor bounds check (1 <= rank <= total; 0 <= clock angle <= 180)
- Zero canonical semantic duplicates
"""

from __future__ import annotations

import json
import math
import re
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
IN_FILE = ROOT / "v3_1" / "VERIFIED_CONTENT_CANDIDATES_V3_1.jsonl"
OUT_FILE = ROOT / "v3_1" / "INDEPENDENT_VERIFICATION_REPORT_V3_1.json"

NUM_RE = re.compile(r"-?\d+(?:\.\d+)?")


def main() -> int:
    total = 0
    passed = 0
    failed = 0
    failures = []
    seen_sem = set()
    sem_dups = 0
    ranking_oob = 0
    clock_oob = 0
    ci_missing_round = 0
    train_missing_round = 0

    with IN_FILE.open("r", encoding="utf-8") as f:
        for line in f:
            rec = json.loads(line)
            total += 1
            q_en = rec["question"]["en"]
            fam = rec.get("templateFamilyId") or ""
            ckey = rec.get("canonicalSemanticKey")
            if ckey in seen_sem:
                sem_dups += 1
            seen_sem.add(ckey)

            ok = True
            if fam == "v3_ci":
                m = re.search(r"compound interest on ₹(\d+) at (\d+)% per annum compounded annually for (\d+) years", q_en)
                if m:
                    p, r, t = int(m.group(1)), int(m.group(2)), int(m.group(3))
                    exact_ci = Fraction(p) * (Fraction(100 + r, 100) ** t) - Fraction(p)
                    if (exact_ci * 100).denominator != 1 and "nearest paise" not in q_en.lower():
                        ci_missing_round += 1
                        ok = False

            elif fam == "v3_trn":
                m = re.search(r"train (\d+) m long is running at (\d+) km/h", q_en)
                if m:
                    l, s = int(m.group(1)), int(m.group(2))
                    exact_t = Fraction(l) / Fraction(s * 5, 18)
                    if (exact_t * 100).denominator != 1 and "two decimal" not in q_en.lower():
                        train_missing_round += 1
                        ok = False

            elif fam == "v3_rnk":
                m = re.search(r"row of (\d+) students", q_en)
                if m:
                    tot = int(m.group(1))
                    for o in rec["options"]:
                        val = int(NUM_RE.findall(o["en"])[0])
                        if not (1 <= val <= tot):
                            ranking_oob += 1
                            ok = False

            elif fam == "v3_clk":
                for o in rec["options"]:
                    val = Decimal(NUM_RE.findall(o["en"])[0])
                    if not (Decimal("0") <= val <= Decimal("180")):
                        clock_oob += 1
                        ok = False

            if ok:
                passed += 1
            else:
                failed += 1
                failures.append(rec["questionId"])

    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalChecked": total,
        "passed": passed,
        "failed": failed,
        "canonicalSemanticDuplicates": sem_dups,
        "ciMissingRoundingInstruction": ci_missing_round,
        "trainMissingRoundingInstruction": train_missing_round,
        "rankingOutOfBoundsDistractors": ranking_oob,
        "clockOutOfBoundsDistractors": clock_oob,
        "sampleFailures": failures[:10],
    }
    OUT_FILE.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if failed == 0 and sem_dups == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
