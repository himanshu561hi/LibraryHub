#!/usr/bin/env python3
"""
validate_questions.py
Validates every MCQ record against strict quality, schema, completeness,
and commercial licensing rules. Includes deterministic arithmetic verification
for simple numerical questions.
"""

from __future__ import annotations

import re
from typing import Any

from normalize_questions import normalize_for_hash

SIMPLE_PCT_RE = re.compile(
    r"what\s+is\s+(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)\s*\??$",
    re.IGNORECASE,
)
SIMPLE_ARITH_RE = re.compile(
    r"(?:what\s+is|evaluate|calculate|find)\s+(\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(\d+(?:\.\d+)?)\s*\??$",
    re.IGNORECASE,
)
DATE_SENSITIVE_RE = re.compile(
    r"\b(current\s+(?:president|prime\s+minister|chief\s+minister|governor|ceo|chairman)|currently|this\s+year|presently|incumbent)\b",
    re.IGNORECASE,
)
IMAGE_REF_RE = re.compile(
    r"(?:<img\b|see\s+(?:the\s+)?(?:figure|diagram|image|chart|graph)\s+below|given\s+figure|shown\s+in\s+(?:the\s+)?(?:figure|diagram))",
    re.IGNORECASE,
)
YEAR_RE = re.compile(r"\b(19\d{2}|20\d{2})\b")

APPROVED_LICENSES = {
    "CC0-1.0",
    "CC0",
    "Public Domain",
    "CC-BY-4.0",
    "CC-BY-3.0",
    "CC-BY-2.0",
    "CC-BY-SA-4.0",
    "CC-BY-SA-3.0",
    "MIT",
    "Apache-2.0",
    "BSD-3-Clause",
    "BSD-2-Clause",
    "ODC-BY",
}


def deterministic_math_check(rec: dict[str, Any]) -> str | None:
    """
    Returns 'DETERMINISTIC_VERIFIED', 'DETERMINISTIC_MISMATCH', or None if
    question doesn't match a deterministically verifiable template.
    """
    q_en = (rec.get("question") or {}).get("en") or ""
    q_en = q_en.strip()
    if not q_en:
        return None

    expected: float | None = None
    m_pct = SIMPLE_PCT_RE.match(q_en)
    if m_pct:
        p, base = float(m_pct.group(1)), float(m_pct.group(2))
        expected = (p / 100.0) * base
    else:
        m_ar = SIMPLE_ARITH_RE.match(q_en)
        if m_ar:
            a, op, b = float(m_ar.group(1)), m_ar.group(2), float(m_ar.group(3))
            if op == "+":
                expected = a + b
            elif op == "-":
                expected = a - b
            elif op in {"*", "×"}:
                expected = a * b
            elif op in {"/", "÷"} and b != 0:
                expected = a / b

    if expected is None:
        return None

    cid = rec.get("correctOption")
    for opt in rec.get("options") or []:
        if opt.get("id") == cid:
            otxt = (opt.get("en") or "").replace(",", "").strip()
            nums = re.findall(r"-?\d+(?:\.\d+)?", otxt)
            if len(nums) == 1:
                try:
                    val = float(nums[0])
                    if abs(val - expected) < 1e-6:
                        return "DETERMINISTIC_VERIFIED"
                    return "DETERMINISTIC_MISMATCH"
                except ValueError:
                    return None
    return None


def validate_record(rec: dict[str, Any]) -> tuple[bool, str | None]:
    q = rec.get("question") or {}
    q_en = (q.get("en") or "").strip()
    q_hi = (q.get("hi") or "").strip()
    if not q_en and not q_hi:
        return False, "EMPTY_QUESTION_TEXT"

    primary_q = q_en or q_hi
    if len(primary_q) < 5:
        return False, "QUESTION_TOO_SHORT"

    # Quarantine questions referencing missing diagrams/images
    if IMAGE_REF_RE.search(primary_q):
        return False, "MISSING_DIAGRAM_OR_IMAGE_ASSET"

    # Options validation
    options = rec.get("options") or []
    if len(options) < 2:
        return False, "INSUFFICIENT_OPTIONS"

    seen_opt_texts: set[str] = set()
    valid_ids: set[str] = set()
    for opt in options:
        oid = (opt.get("id") or "").strip().upper()
        oen = (opt.get("en") or "").strip()
        ohi = (opt.get("hi") or "").strip()
        if not oid or (not oen and not ohi):
            return False, "EMPTY_OPTION_TEXT"
        norm_o = normalize_for_hash(oen or ohi)
        if norm_o in seen_opt_texts:
            return False, "DUPLICATE_OPTIONS"
        seen_opt_texts.add(norm_o)
        valid_ids.add(oid)

    # Correct answer validation
    cid = (rec.get("correctOption") or "").strip().upper()
    if not cid or cid not in valid_ids:
        return False, "INVALID_OR_MISSING_CORRECT_OPTION"

    # Source and license validation
    src = rec.get("source") or {}
    if not src.get("datasetName") or not src.get("sourceUrl"):
        return False, "MISSING_SOURCE_METADATA"

    lic = (src.get("license") or "").strip()
    if lic not in APPROVED_LICENSES or (rec.get("verification") or {}).get("licenseStatus") != "APPROVED":
        return False, f"UNAPPROVED_LICENSE:{lic or 'MISSING'}"

    # Date-sensitive context flag
    if DATE_SENSITIVE_RE.search(primary_q) and not YEAR_RE.search(primary_q):
        rec.setdefault("verification", {})["reviewStatus"] = "NEEDS_DATE_CONTEXT"

    # Deterministic math verification
    math_status = deterministic_math_check(rec)
    if math_status == "DETERMINISTIC_MISMATCH":
        return False, "MATH_ANSWER_MISMATCH"
    if math_status == "DETERMINISTIC_VERIFIED":
        rec.setdefault("verification", {})["answerStatus"] = "VERIFIED"

    return True, None
