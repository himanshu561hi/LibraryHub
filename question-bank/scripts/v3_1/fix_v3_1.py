#!/usr/bin/env python3
"""
fix_v3_1.py
Phase 5.1 — Final Content Quality Corrections for v3 original candidates:
1. Compound Interest: uses exact Fraction/Decimal to detect non-exact paise
   values and adds explicit rounding instructions (EN + HI) + shows unrounded
   vs rounded values in explanations.
2. Train problems: uses exact Fraction arithmetic to detect repeating/non-exact
   decimals and adds explicit '(Round to two decimal places.)' (EN + HI).
3. Ranking problems: guarantees ALL 4 options satisfy 1 <= rank <= total.
4. Clock angles: guarantees ALL 4 options satisfy 0 <= angle <= 180.
5. Canonical semantic duplicate detection:
   - HCF(a, b) == HCF(b, a)
   - Ratio a:b reduced by gcd and unordered (min, max) for larger share
   - Preserves distinct numerical problems and transformation history.
6. Outputs:
   - v3_1/VERIFIED_CONTENT_CANDIDATES_V3_1.jsonl
   - v3_1/SEMANTIC_DUPLICATE_AUDIT_V3_1.json
"""

from __future__ import annotations

import hashlib
import json
import math
import random
import re
from collections import Counter
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent.parent
V3_CAND = ROOT / "v3" / "VERIFIED_CONTENT_CANDIDATES.jsonl"
V3_1_DIR = ROOT / "v3_1"
RNG = random.Random(20260510)
LABELS = ["A", "B", "C", "D"]


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def fmt_dec(val: Decimal) -> str:
    q = val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return str(int(q)) if q == q.to_integral_value() else f"{q:.2f}"


def is_exact_two_dec(frac: Fraction) -> bool:
    scaled = frac * 100
    return scaled.denominator == 1


def rebuild_bounded_int_options(correct: int, low: int, high: int) -> tuple[list[dict[str, Any]], str]:
    vals: set[int] = {correct}
    offsets = [-4, -3, -2, -1, 1, 2, 3, 4, -5, 5, -6, 6]
    RNG.shuffle(offsets)
    for d in offsets:
        cand = correct + d
        if low <= cand <= high and cand != correct:
            vals.add(cand)
        if len(vals) == 4:
            break
    # Fallback sweep if tight bounds
    for cand in range(low, high + 1):
        if len(vals) == 4:
            break
        if cand != correct:
            vals.add(cand)
    ordered = sorted(vals)
    opts = []
    cid = "A"
    for i, v in enumerate(ordered):
        txt = str(v)
        opts.append({"id": LABELS[i], "en": txt, "hi": txt})
        if v == correct:
            cid = LABELS[i]
    return opts, cid


def rebuild_clock_options(correct: Decimal) -> tuple[list[dict[str, Any]], str]:
    c = correct.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    vals: set[Decimal] = {c}
    offsets = [Decimal(x) for x in (-30, -20, -15, -10, -5, 5, 10, 15, 20, 30)]
    RNG.shuffle(offsets)
    for d in offsets:
        cand = (c + d).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if Decimal("0") <= cand <= Decimal("180") and cand != c:
            vals.add(cand)
        if len(vals) == 4:
            break
    ordered = sorted(vals)
    opts = []
    cid = "A"
    for i, v in enumerate(ordered):
        txt = f"{fmt_dec(v)}°"
        opts.append({"id": LABELS[i], "en": txt, "hi": txt})
        if v == c:
            cid = LABELS[i]
    return opts, cid


def canonical_param_key(rec: dict[str, Any]) -> str:
    fam = rec.get("templateFamilyId") or ""
    q = (rec.get("question") or {}).get("en") or ""

    if fam == "v3_hcf":
        m = re.search(r"HCF \(Highest Common Factor\) of (\d+) and (\d+)", q)
        if m:
            a, b = int(m.group(1)), int(m.group(2))
            return f"hcf:{min(a,b)}:{max(a,b)}"

    if fam == "v3_rat":
        m = re.search(r"sum of ₹(\d+) is divided between A and B in the ratio (\d+):(\d+)", q)
        if m:
            tot, a, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
            g = math.gcd(a, b)
            ra, rb = a // g, b // g
            return f"ratio:{tot}:{min(ra,rb)}:{max(ra,rb)}"

    return f"{fam}:{rec.get('templateParameterSignature') or rec.get('questionContentHash')}"


def main() -> int:
    V3_1_DIR.mkdir(parents=True, exist_ok=True)
    out_file = V3_1_DIR / "VERIFIED_CONTENT_CANDIDATES_V3_1.jsonl"
    dup_out = V3_1_DIR / "SEMANTIC_DUPLICATE_AUDIT_V3_1.json"

    ci_rounding_clarified = 0
    train_rounding_clarified = 0
    ranking_distractors_fixed = 0
    clock_distractors_fixed = 0
    semantic_dups_removed = 0
    semantic_dup_examples: list[dict[str, Any]] = []
    seen_canonical: dict[str, str] = {}
    written = 0
    by_diff = Counter()

    with V3_CAND.open("r", encoding="utf-8") as fin, out_file.open("w", encoding="utf-8") as fout:
        for line in fin:
            rec = json.loads(line)
            qid = rec["questionId"]
            q_en = (rec.get("question") or {}).get("en") or ""
            q_hi = (rec.get("question") or {}).get("hi") or ""
            fam = rec.get("templateFamilyId") or ""

            # Canonical semantic duplicate check
            ckey = canonical_param_key(rec)
            if ckey in seen_canonical:
                semantic_dups_removed += 1
                semantic_dup_examples.append({
                    "removedQuestionId": qid,
                    "duplicateOf": seen_canonical[ckey],
                    "canonicalKey": ckey,
                })
                continue
            seen_canonical[ckey] = qid
            rec["canonicalSemanticKey"] = ckey

            # 1. Compound Interest rounding clarification (exact Fraction check!)
            if fam == "v3_ci":
                m = re.search(r"compound interest on ₹(\d+) at (\d+)% per annum compounded annually for (\d+) years", q_en)
                if m:
                    p_int, r_int, t_int = int(m.group(1)), int(m.group(2)), int(m.group(3))
                    exact_amt = Fraction(p_int) * (Fraction(100 + r_int, 100) ** t_int)
                    exact_ci = exact_amt - Fraction(p_int)
                    rounded_amt = (Decimal(exact_amt.numerator) / Decimal(exact_amt.denominator)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                    rounded_ci = (Decimal(exact_ci.numerator) / Decimal(exact_ci.denominator)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                    if not is_exact_two_dec(exact_ci):
                        if "nearest paise" not in q_en.lower():
                            rec["question"]["en"] = f"{q_en} (Round to the nearest paise.)"
                            rec["question"]["hi"] = f"{q_hi} (निकटतम पैसे तक पूर्णांकित करें।)"
                        exact_ci_dec = float(exact_ci)
                        rec["explanation"]["en"] = (
                            f"Exact Amount = ₹{p_int} × (1 + {r_int}/100)^{t_int} = ₹{exact_ci_dec + p_int:.4f}. "
                            f"Exact CI = ₹{exact_ci_dec:.4f}, which rounds to ₹{fmt_dec(rounded_ci)} (nearest paise)."
                        )
                        rec["explanation"]["hi"] = (
                            f"सटीक मिश्रधन = ₹{exact_ci_dec + p_int:.4f}। "
                            f"सटीक चक्रवृद्धि ब्याज = ₹{exact_ci_dec:.4f}, निकटतम पैसे तक पूर्णांकित मान = ₹{fmt_dec(rounded_ci)}।"
                        )
                        rec.setdefault("transformationHistory", []).append({"version": "3.1", "change": "CI_ROUNDING_CLARIFIED"})
                        ci_rounding_clarified += 1

            # 2. Train rounding clarification (exact Fraction check!)
            elif fam == "v3_trn":
                m = re.search(r"train (\d+) m long is running at (\d+) km/h", q_en)
                if m:
                    l_int, s_int = int(m.group(1)), int(m.group(2))
                    exact_time = Fraction(l_int) / (Fraction(s_int * 5, 18))
                    if not is_exact_two_dec(exact_time):
                        if "two decimal" not in q_en.lower():
                            rec["question"]["en"] = f"{q_en} (Round to two decimal places.)"
                            rec["question"]["hi"] = f"{q_hi} (दो दशमलव स्थानों तक पूर्णांकित करें।)"
                        rounded_t = (Decimal(exact_time.numerator) / Decimal(exact_time.denominator)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                        rec["explanation"]["en"] = (
                            f"Exact Time = {l_int} / ({s_int} × 5/18) = {float(exact_time):.4f} s, "
                            f"rounded to two decimal places = {fmt_dec(rounded_t)} s."
                        )
                        rec["explanation"]["hi"] = (
                            f"सटीक समय = {float(exact_time):.4f} सेकंड, दो दशमलव स्थानों तक पूर्णांकित मान = {fmt_dec(rounded_t)} सेकंड।"
                        )
                        rec.setdefault("transformationHistory", []).append({"version": "3.1", "change": "TRAIN_ROUNDING_CLARIFIED"})
                        train_rounding_clarified += 1

            # 3. Ranking impossible distractors fix (1 <= rank <= total)
            elif fam == "v3_rnk":
                m = re.search(r"row of (\d+) students, Ravi ranks (\d+) from the top", q_en)
                if m:
                    total, from_top = int(m.group(1)), int(m.group(2))
                    correct_rank = total - from_top + 1
                    opts = rec.get("options") or []
                    bad = any(not (1 <= int(re.findall(r"\d+", o["en"])[0]) <= total) for o in opts)
                    if bad:
                        new_opts, new_cid = rebuild_bounded_int_options(correct_rank, 1, total)
                        rec["options"] = new_opts
                        rec["correctOption"] = new_cid
                        rec.setdefault("transformationHistory", []).append({"version": "3.1", "change": "RANKING_DISTRACTORS_BOUNDED"})
                        ranking_distractors_fixed += 1

            # 4. Clock angle range check (0 <= angle <= 180)
            elif fam == "v3_clk":
                m = re.search(r"clock at (\d+):(\d+)", q_en)
                if m:
                    hr, mn = int(m.group(1)), int(m.group(2))
                    raw_ang = abs(Decimal(hr * 30) - Decimal("5.5") * Decimal(mn))
                    ang = min(raw_ang, Decimal("360") - raw_ang).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                    opts = rec.get("options") or []
                    bad = any(not (Decimal("0") <= Decimal(re.findall(r"-?\d+(?:\.\d+)?", o["en"])[0]) <= Decimal("180")) for o in opts)
                    if bad:
                        new_opts, new_cid = rebuild_clock_options(ang)
                        rec["options"] = new_opts
                        rec["correctOption"] = new_cid
                        rec.setdefault("transformationHistory", []).append({"version": "3.1", "change": "CLOCK_DISTRACTORS_BOUNDED"})
                        clock_distractors_fixed += 1

            # Refresh hashes after edits
            qh = sha256(re.sub(r"\s+", " ", rec["question"]["en"].lower().strip()))
            oh = sha256("|".join(sorted(re.sub(r"\s+", " ", o["en"].lower().strip()) for o in rec["options"])))
            rec["questionContentHash"] = qh
            rec["optionSetHash"] = oh
            rec["schemaVersion"] = 3.1
            by_diff[rec.get("difficulty") or "unspecified"] += 1

            fout.write(json.dumps(rec, ensure_ascii=False) + "\n")
            written += 1

    audit = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "inputCandidates": written + semantic_dups_removed,
        "outputCandidatesV3_1": written,
        "semanticDuplicatesRemoved": semantic_dups_removed,
        "ciRoundingClarified": ci_rounding_clarified,
        "trainRoundingClarified": train_rounding_clarified,
        "rankingDistractorsFixed": ranking_distractors_fixed,
        "clockDistractorsFixed": clock_distractors_fixed,
        "difficultyDistribution": dict(by_diff),
        "semanticDuplicateExamples": semantic_dup_examples[:20],
    }
    dup_out.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(audit, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
