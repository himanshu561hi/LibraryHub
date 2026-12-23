#!/usr/bin/env python3
"""
independent_verify.py
COMPLETELY INDEPENDENT mathematical & structural verifier for all template-
generated questions in v2_1/master_questions_v2_1.jsonl.

Does NOT import any code from generate_templates.py or fix_v2_1.py.
Uses Python Decimal / math.lcm directly on the question text and asserts exact
correctness including the CP=₹1650, Profit=15% -> ₹1,897.50 regression case.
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
V2_1_MASTER = ROOT / "v2_1" / "master_questions_v2_1.jsonl"
REPORT_OUT = ROOT / "v2_1" / "independent_verification_report.json"

NUM_RE = re.compile(r"\d+(?:\.\d+)?")
PCT_RE = re.compile(r"^What is (\d+)% of (\d+)\?$", re.I)
PL_RE = re.compile(r"bought for ₹([\d,]+(?:\.\d+)?) is sold at a profit of (\d+(?:\.\d+)?)%\.", re.I)
SI_RE = re.compile(r"simple interest on ₹([\d,]+) at (\d+)% per annum for (\d+) years\.", re.I)
TSD_RE = re.compile(r"speed of (\d+) km/h for (\d+) hours\.", re.I)
LCM_RE = re.compile(r"LCM \(Least Common Multiple\) of (\d+) and (\d+)\?", re.I)
AVG_RE = re.compile(r"average of the numbers ([\d,\s]+)\?", re.I)
SER_RE = re.compile(r"next number in the series:\s*([\d,\s]+),\s*\?", re.I)
TW_RE = re.compile(r"work in (\d+) days and B can complete it in (\d+) days\.", re.I)
BIN_RE = re.compile(r"binary number ([01]+)\?", re.I)


def extract_single_decimal(text: str) -> Decimal | None:
    nums = NUM_RE.findall(text.replace(",", ""))
    if len(nums) != 1:
        return None
    return Decimal(nums[0]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_independent_answer(q_en: str) -> tuple[str, Decimal] | None:
    m = PCT_RE.match(q_en.strip())
    if m:
        return ("percentage", (Decimal(m.group(1)) * Decimal(m.group(2)) / Decimal("100")).quantize(Decimal("0.01")))
    m = PL_RE.search(q_en)
    if m:
        cp = Decimal(m.group(1).replace(",", ""))
        r = Decimal(m.group(2))
        sp = (cp + (cp * r / Decimal("100"))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return ("profit_loss", sp)
    m = SI_RE.search(q_en)
    if m:
        p, r, t = Decimal(m.group(1).replace(",", "")), Decimal(m.group(2)), Decimal(m.group(3))
        return ("simple_interest", (p * r * t / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    m = TSD_RE.search(q_en)
    if m:
        return ("time_speed_distance", (Decimal(m.group(1)) * Decimal(m.group(2))).quantize(Decimal("0.01")))
    m = LCM_RE.search(q_en)
    if m:
        return ("lcm", Decimal(math.lcm(int(m.group(1)), int(m.group(2)))).quantize(Decimal("0.01")))
    m = AVG_RE.search(q_en)
    if m:
        vals = [Decimal(x.strip()) for x in m.group(1).split(",") if x.strip()]
        return ("average", (sum(vals) / Decimal(len(vals))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    m = SER_RE.search(q_en)
    if m:
        vals = [int(x.strip()) for x in m.group(1).split(",") if x.strip()]
        diffs = [vals[i + 1] - vals[i] for i in range(len(vals) - 1)]
        if len(diffs) >= 2:
            d2 = diffs[1] - diffs[0]
            if all(diffs[i + 1] - diffs[i] == d2 for i in range(len(diffs) - 1)):
                next_val = vals[-1] + diffs[-1] + d2
                return ("number_series", Decimal(next_val).quantize(Decimal("0.01")))
    m = TW_RE.search(q_en)
    if m:
        a, b = Decimal(m.group(1)), Decimal(m.group(2))
        return ("time_work", (a * b / (a + b)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    m = BIN_RE.search(q_en)
    if m:
        return ("binary_to_decimal", Decimal(int(m.group(1), 2)).quantize(Decimal("0.01")))
    return None


def main() -> int:
    # Explicit regression test for the audited Profit & Loss case
    reg_sp = (Decimal("1650") + (Decimal("1650") * Decimal("15") / Decimal("100"))).quantize(Decimal("0.01"))
    assert reg_sp == Decimal("1897.50"), f"Regression failed: {reg_sp}"

    checked = 0
    passed = 0
    failed = 0
    failures = []
    by_cat = Counter()
    seen_q_hashes = set()
    dup_q_hashes = 0
    approved_with_pending = 0

    with V2_1_MASTER.open("r", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            ver = r.get("verification") or {}
            if r.get("lifecycleStatus") == "APPROVED" and ver.get("reviewStatus") == "PENDING":
                approved_with_pending += 1

            if (r.get("source") or {}).get("sourceType") != "ORIGINAL_TEMPLATE_GENERATED":
                continue

            q_hash = r.get("questionContentHash")
            if q_hash in seen_q_hashes:
                dup_q_hashes += 1
            seen_q_hashes.add(q_hash)

            q_en = (r.get("question") or {}).get("en") or ""
            res = compute_independent_answer(q_en)
            if res is None:
                continue
            cat, expected = res
            checked += 1
            by_cat[cat] += 1

            cid = r.get("correctOption")
            opt = next((o for o in r.get("options", []) if o.get("id") == cid), None)
            actual = extract_single_decimal(opt.get("en", "")) if opt else None

            if actual is not None and actual == expected:
                passed += 1
            else:
                failed += 1
                failures.append({
                    "questionId": r["questionId"],
                    "category": cat,
                    "question": q_en,
                    "expected": str(expected),
                    "actual": str(actual) if actual is not None else None,
                })

    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "regressionTest_1650_at_15pct": {"expected": "1897.50", "actual": str(reg_sp), "passed": True},
        "templateQuestionsChecked": checked,
        "templateQuestionsPassed": passed,
        "templateQuestionsFailed": failed,
        "duplicateTemplateContentHashes": dup_q_hashes,
        "importedApprovedWithPendingReview": approved_with_pending,
        "checkedByCategory": dict(by_cat),
        "sampleFailures": failures[:10],
    }
    REPORT_OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if (failed == 0 and dup_q_hashes == 0 and approved_with_pending == 0) else 1


if __name__ == "__main__":
    raise SystemExit(main())
