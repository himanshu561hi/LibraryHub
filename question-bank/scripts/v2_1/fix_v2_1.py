#!/usr/bin/env python3
"""
fix_v2_1.py
Phase 2.1 Final Quality Fixes:
1. Regenerates Profit & Loss template questions using exact Python Decimal
   arithmetic (ROUND_HALF_UP to 2 decimal places) preserving decimals in both
   answers and explanations (e.g. CP=1650, profit=15% -> ₹1,897.50).
2. Computes separate hashes & identity fields:
   - questionContentHash
   - optionSetHash
   - semanticDuplicateGroupId
   - templateFamilyId
   - templateParameterSignature
   Deduplicates repeated English statements while retaining distinct numerical
   problems from the same template family.
3. Fixes the 12 imported benchmark records marked APPROVED despite PENDING
   review status -> demotes lifecycleStatus to VALIDATED.
4. Replaces automatic CC0-1.0 label on original generated questions with
   'PROPRIETARY_INTERNAL_PENDING_OWNER_LICENSE' (pending explicit owner decision).
5. Produces:
   - v2_1/master_questions_v2_1.jsonl
   - v2_1/production_eligible_questions.jsonl
   - v2_1/duplicate_audit_report.json
"""

from __future__ import annotations

import hashlib
import json
import random
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent.parent
V2_MASTER = ROOT / "v2" / "master_questions_v2.jsonl"
V2_1_DIR = ROOT / "v2_1"
RNG = random.Random(20261223)
LABELS = ["A", "B", "C", "D"]
NUM_RE = re.compile(r"\d+(?:\.\d+)?")
PL_RE = re.compile(r"bought\s+for\s*₹?([\d,]+(?:\.\d+)?)\s+is\s+sold\s+at\s+a\s+profit\s+of\s+(\d+(?:\.\d+)?)%", re.I)


def sha256_str(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def norm_text(text: str | None) -> str:
    if not text:
        return ""
    s = text.lower().strip()
    s = re.sub(r"\s+", " ", s)
    return s


def fmt_rupees(val: Decimal) -> str:
    q = val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if q == q.to_integral_value():
        return f"₹{int(q)}"
    return f"₹{q:.2f}"


def fmt_num_plain(val: Decimal) -> str:
    q = val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if q == q.to_integral_value():
        return f"{int(q)}"
    return f"{q:.2f}"


def build_decimal_pl_options(correct: Decimal, spread: Decimal) -> tuple[list[dict[str, Any]], str]:
    c = correct.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    vals: set[Decimal] = {c}
    deltas = [-3, -2, -1, 1, 2, 3, 4, -4]
    RNG.shuffle(deltas)
    for d in deltas:
        cand = (c + spread * Decimal(d)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if cand > Decimal("0") and cand != c:
            vals.add(cand)
        if len(vals) == 4:
            break
    # Ensure at least one decimal distractor when correct has decimals
    if c != c.to_integral_value() and all(v == v.to_integral_value() for v in vals if v != c):
        alt = (c + Decimal("0.50")).quantize(Decimal("0.01"))
        vals.discard(max(v for v in vals if v != c))
        vals.add(alt)
    while len(vals) < 4:
        vals.add((c + spread * Decimal(len(vals) + 1)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

    ordered = sorted(vals)
    opts: list[dict[str, Any]] = []
    cid = "A"
    for i, v in enumerate(ordered):
        txt = f"{fmt_num_plain(v)} ₹"
        opts.append({"id": LABELS[i], "en": txt, "hi": txt})
        if v == c:
            cid = LABELS[i]
    return opts, cid


def template_family_from_qid(qid: str) -> str | None:
    m = re.match(r"qb_tpl_([a-z]+)_", qid)
    return f"tpl_{m.group(1)}" if m else None


def param_signature(text: str) -> str:
    nums = NUM_RE.findall(text.replace(",", ""))
    return "|".join(nums)


def main() -> int:
    V2_1_DIR.mkdir(parents=True, exist_ok=True)
    master_out = V2_1_DIR / "master_questions_v2_1.jsonl"
    prod_out = V2_1_DIR / "production_eligible_questions.jsonl"
    dup_audit_out = V2_1_DIR / "duplicate_audit_report.json"

    pl_fixed = 0
    approved_demoted_pending = 0
    tpl_license_updated = 0
    tpl_dedup_removed = 0
    total_written = 0
    prod_written = 0

    seen_tpl_content_hashes: set[str] = set()
    content_hash_counts: Counter[str] = Counter()
    tpl_before_count = 0
    tpl_after_count = 0
    repeated_tpl_groups: dict[str, list[str]] = defaultdict(list)

    with (
        V2_MASTER.open("r", encoding="utf-8") as fin,
        master_out.open("w", encoding="utf-8") as fout,
        prod_out.open("w", encoding="utf-8") as fprod,
    ):
        for line in fin:
            rec = json.loads(line)
            qid = rec["questionId"]
            q_en = (rec.get("question") or {}).get("en") or ""
            q_hi = (rec.get("question") or {}).get("hi") or ""
            src = rec.setdefault("source", {})
            ver = rec.setdefault("verification", {})
            is_tpl = src.get("sourceType") == "ORIGINAL_TEMPLATE_GENERATED"

            # Compute separate content & option-set hashes
            q_content_hash = sha256_str(norm_text(q_en or q_hi))
            opt_texts = sorted(norm_text(o.get("en") or o.get("hi")) for o in (rec.get("options") or []))
            opt_set_hash = sha256_str("|".join(opt_texts))
            rec["questionContentHash"] = q_content_hash
            rec["optionSetHash"] = opt_set_hash
            rec["semanticDuplicateGroupId"] = f"sdg_{q_content_hash[:12]}"

            if is_tpl:
                tpl_before_count += 1
                fam = template_family_from_qid(qid)
                rec["templateFamilyId"] = fam
                rec["templateParameterSignature"] = param_signature(q_en)
                repeated_tpl_groups[q_content_hash].append(qid)

                # Fix owner licensing decision (do not auto-declare CC0)
                src["license"] = "PROPRIETARY_INTERNAL_PENDING_OWNER_LICENSE"
                ver["licenseStatus"] = "PENDING_OWNER_DECISION"
                tpl_license_updated += 1

                # Fix Profit & Loss decimal precision using exact Decimal
                m_pl = PL_RE.search(q_en)
                if m_pl:
                    cp = Decimal(m_pl.group(1).replace(",", ""))
                    p_pct = Decimal(m_pl.group(2))
                    profit = (cp * p_pct / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                    sp = (cp + profit).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

                    # Check if existing correct option matches exact SP
                    old_cid = rec.get("correctOption")
                    old_opt = next((o for o in rec.get("options", []) if o.get("id") == old_cid), None)
                    old_nums = NUM_RE.findall((old_opt.get("en") or "").replace(",", "")) if old_opt else []
                    old_val = Decimal(old_nums[0]) if len(old_nums) == 1 else None

                    if old_val is None or old_val != sp:
                        spread = max(Decimal("10"), (cp / Decimal("20")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
                        new_opts, new_cid = build_decimal_pl_options(sp, spread)
                        rec["options"] = new_opts
                        rec["correctOption"] = new_cid
                        rec["optionSetHash"] = sha256_str("|".join(sorted(norm_text(o["en"]) for o in new_opts)))
                        rec["explanation"] = {
                            "en": f"Profit = {p_pct}% of {fmt_rupees(cp)} = {fmt_rupees(profit)}. Selling Price = {fmt_rupees(cp)} + {fmt_rupees(profit)} = {fmt_rupees(sp)}.",
                            "hi": f"लाभ = {fmt_rupees(cp)} का {p_pct}% = {fmt_rupees(profit)}। विक्रय मूल्य = {fmt_rupees(cp)} + {fmt_rupees(profit)} = {fmt_rupees(sp)}।",
                        }
                        rec.setdefault("transformationHistory", []).append({
                            "version": "2.1",
                            "change": "EXACT_DECIMAL_PL_FIX",
                            "oldValue": str(old_val) if old_val is not None else None,
                            "newValue": str(sp),
                        })
                        pl_fixed += 1

                # Deduplicate repeated template question statements
                if q_content_hash in seen_tpl_content_hashes:
                    tpl_dedup_removed += 1
                    continue
                seen_tpl_content_hashes.add(q_content_hash)
                tpl_after_count += 1
                # Template questions remain APPROVED candidate only pending owner license sign-off
                rec["lifecycleStatus"] = "VALIDATED"
                rec["status"] = "VALIDATED"
                ver["reviewStatus"] = "PENDING_OWNER_LICENSE"

            else:
                # Fix the 12 imported records marked APPROVED despite PENDING reviewStatus
                if rec.get("lifecycleStatus") == "APPROVED" and ver.get("reviewStatus") == "PENDING":
                    rec["lifecycleStatus"] = "VALIDATED"
                    rec["status"] = "VALIDATED"
                    rec.setdefault("transformationHistory", []).append({
                        "version": "2.1",
                        "change": "DEMOTED_APPROVED_WITH_PENDING_REVIEW",
                        "from": "APPROVED",
                        "to": "VALIDATED",
                    })
                    approved_demoted_pending += 1

            # Ensure source-rationale agreement is clearly distinct from independent verification
            if ver.get("answerStatus") == "SOURCE_WITH_CONSISTENT_RATIONALE":
                ver["independentlyVerified"] = False
            elif ver.get("answerStatus") == "VERIFIED":
                ver["independentlyVerified"] = True
            else:
                ver["independentlyVerified"] = False

            rec["schemaVersion"] = 2.1
            content_hash_counts[q_content_hash] += 1

            s_line = json.dumps(rec, ensure_ascii=False) + "\n"
            fout.write(s_line)
            total_written += 1

            # Production-eligible export: deterministically verified, valid options, ready for final owner/SME sign-off
            if (
                ver.get("answerStatus") == "VERIFIED"
                and (rec.get("source") or {}).get("licensePartition") == "PERMISSIVE_COMMERCIAL"
                and len(rec.get("options") or []) >= 3
            ):
                fprod.write(s_line)
                prod_written += 1

    repeated_before = {k: v for k, v in repeated_tpl_groups.items() if len(v) > 1}
    dup_report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "schemaVersion": "2.1",
        "templateQuestionsBefore": tpl_before_count,
        "templateQuestionsAfter": tpl_after_count,
        "repeatedTemplateStatementsRemoved": tpl_dedup_removed,
        "distinctRepeatedGroupsFound": len(repeated_before),
        "profitAndLossDecimalFixes": pl_fixed,
        "importedApprovedPendingDemoted": approved_demoted_pending,
        "templateLicenseFlagsUpdatedToPendingOwner": tpl_license_updated,
        "totalV2_1Questions": total_written,
        "productionEligibleCandidateCount": prod_written,
    }
    dup_audit_out.write_text(json.dumps(dup_report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(dup_report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
