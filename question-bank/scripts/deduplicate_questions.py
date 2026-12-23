#!/usr/bin/env python3
"""
deduplicate_questions.py
Exact and subject-scoped near-duplicate detection using normalized SHA-256
hashes and rapidfuzz token-set matching.

Safety rules:
- Retain highest-quality eligible version (explanation > bilingual > metadata).
- Preserve all valid source references when merging duplicates.
- Merge relevant examTags.
- Quarantine conflicting answer keys instead of silently overwriting.
- Do NOT merge distinct numerical questions solely because they share a template.
"""

from __future__ import annotations

import re
from typing import Any

from rapidfuzz import fuzz

from normalize_questions import normalize_for_hash

NUMBERS_RE = re.compile(r"\d+(?:\.\d+)?")

LICENSE_PRIORITY = {
    "CC0-1.0": 5,
    "CC0": 5,
    "Public Domain": 5,
    "CC-BY-4.0": 4,
    "CC-BY-3.0": 4,
    "MIT": 4,
    "Apache-2.0": 4,
    "ODC-BY": 3,
    "CC-BY-SA-4.0": 2,
    "CC-BY-SA-3.0": 2,
}


def quality_score(rec: dict[str, Any]) -> tuple[int, int, int, int, int]:
    has_exp = 1 if (rec.get("explanation", {}).get("en") or rec.get("explanation", {}).get("hi")) else 0
    is_bilingual = 1 if len(rec.get("availableLanguages") or []) >= 2 else 0
    has_diff = 1 if rec.get("difficulty") else 0
    lic_score = LICENSE_PRIORITY.get((rec.get("source", {}).get("license") or "").strip(), 1)
    q_len = len((rec.get("question", {}).get("en") or "") + (rec.get("question", {}).get("hi") or ""))
    return (has_exp, is_bilingual, lic_score, has_diff, q_len)


def get_primary_text(rec: dict[str, Any]) -> str:
    q = rec.get("question") or {}
    return q.get("en") or q.get("hi") or ""


def get_correct_text(rec: dict[str, Any]) -> str:
    cid = rec.get("correctOption")
    for opt in rec.get("options") or []:
        if opt.get("id") == cid:
            return normalize_for_hash(opt.get("en") or opt.get("hi") or "")
    return ""


def numbers_signature(text: str) -> tuple[str, ...]:
    return tuple(NUMBERS_RE.findall(text))


def merge_metadata(keeper: dict[str, Any], other: dict[str, Any]) -> dict[str, Any]:
    # Merge examTags
    tags = set(keeper.get("examTags") or []) | set(other.get("examTags") or [])
    keeper["examTags"] = sorted(tags)

    # Fill missing explanations / languages if available on other
    for field in ("explanation", "question"):
        for lang in ("en", "hi"):
            if not keeper.get(field, {}).get(lang) and other.get(field, {}).get(lang):
                keeper[field][lang] = other[field][lang]
    langs = set(keeper.get("availableLanguages") or [])
    if keeper.get("question", {}).get("en"):
        langs.add("en")
    if keeper.get("question", {}).get("hi"):
        langs.add("hi")
    keeper["availableLanguages"] = sorted(langs)

    # Preserve secondary source reference
    refs = keeper.setdefault("source", {}).setdefault("references", [])
    other_src = other.get("source") or {}
    ref_entry = {
        "datasetName": other_src.get("datasetName"),
        "sourceUrl": other_src.get("sourceUrl"),
        "originalQuestionId": other_src.get("originalQuestionId"),
        "license": other_src.get("license"),
    }
    if ref_entry not in refs and other_src.get("datasetName") != keeper.get("source", {}).get("datasetName"):
        refs.append(ref_entry)
    return keeper


def deduplicate_records(
    records: list[dict[str, Any]],
    near_dup_threshold: int = 94,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, int]]:
    """
    Returns (unique_records, quarantined_conflicts, stats).
    """
    by_hash: dict[str, dict[str, Any]] = {}
    quarantined: list[dict[str, Any]] = []
    exact_dups = 0
    near_dups = 0
    conflicts = 0

    # Pass 1: Exact normalizedHash deduplication (order-independent options)
    for rec in records:
        h = rec.get("normalizedHash")
        if not h:
            continue
        if h not in by_hash:
            by_hash[h] = rec
            continue

        existing = by_hash[h]
        ans_a = get_correct_text(existing)
        ans_b = get_correct_text(rec)
        if ans_a and ans_b and ans_a != ans_b:
            conflicts += 1
            rec["quarantineReason"] = "CONFLICTING_ANSWER_KEY_EXACT_DUPLICATE"
            rec["conflictsWithQuestionId"] = existing["questionId"]
            quarantined.append(rec)
            continue

        exact_dups += 1
        if quality_score(rec) > quality_score(existing):
            by_hash[h] = merge_metadata(rec, existing)
        else:
            by_hash[h] = merge_metadata(existing, rec)

    # Pass 2: Subject-scoped & prefix-bucketed near-duplicate detection
    # Bucket by (subject, first_20_norm_chars, numbers_signature) so numeric
    # template questions are never merged and runtime stays near O(N).
    unique_pass1 = list(by_hash.values())
    buckets: dict[tuple[str, str, tuple[str, ...]], list[dict[str, Any]]] = {}
    kept: list[dict[str, Any]] = []

    for rec in unique_pass1:
        subj = rec.get("subject") or "General"
        q_norm = normalize_for_hash(get_primary_text(rec))
        # Short questions are too risky for fuzzy merging
        if len(q_norm) < 35:
            kept.append(rec)
            continue

        num_sig = numbers_signature(q_norm)
        # Use first 22 chars as fast blocking key
        bkey = (subj, q_norm[:22], num_sig)
        bucket = buckets.setdefault(bkey, [])

        matched_idx: int | None = None
        for idx, cand in enumerate(bucket):
            cand_norm = normalize_for_hash(get_primary_text(cand))
            # Skip if lengths differ dramatically
            if abs(len(q_norm) - len(cand_norm)) > max(12, int(len(q_norm) * 0.12)):
                continue
            score = fuzz.ratio(q_norm, cand_norm)
            if score >= near_dup_threshold:
                matched_idx = idx
                break

        if matched_idx is None:
            bucket.append(rec)
            kept.append(rec)
            continue

        existing = bucket[matched_idx]
        ans_a = get_correct_text(existing)
        ans_b = get_correct_text(rec)
        if ans_a and ans_b and ans_a != ans_b:
            conflicts += 1
            rec["quarantineReason"] = "CONFLICTING_ANSWER_KEY_NEAR_DUPLICATE"
            rec["conflictsWithQuestionId"] = existing["questionId"]
            quarantined.append(rec)
            continue

        near_dups += 1
        if quality_score(rec) > quality_score(existing):
            merged = merge_metadata(rec, existing)
            bucket[matched_idx] = merged
            # Replace in kept list as well
            for k_i, k_rec in enumerate(kept):
                if k_rec["questionId"] == existing["questionId"]:
                    kept[k_i] = merged
                    break
        else:
            merge_metadata(existing, rec)

    stats = {
        "inputCount": len(records),
        "exactDuplicatesRemoved": exact_dups,
        "nearDuplicatesRemoved": near_dups,
        "conflictingAnswerKeysQuarantined": conflicts,
        "uniqueAfterDedup": len(kept),
    }
    return kept, quarantined, stats
