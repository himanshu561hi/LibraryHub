#!/usr/bin/env python3
"""
build_master_bank.py
End-to-end orchestrator for CODE-A-NOVA's centralized government exam MCQ
question bank:

1. Extract & normalize all downloaded raw datasets -> datasets/processed/*.jsonl
2. Classify subject/topic/subtopic & verified examTags
3. Deduplicate (exact + subject-scoped fuzzy) & quarantine conflicting answers
4. Validate every record & quarantine invalid/incomplete records
5. Export single-source-of-truth master files:
   - master/master_questions.jsonl
   - master/master_questions.csv
   - master/master_questions.parquet
6. Export ID-reference index files under categorized/{subjects,exams,languages}/
7. Generate final quality & discovery reports
"""

from __future__ import annotations

import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

import pandas as pd

from classify_questions import classify_record, load_exam_syllabus_map
from deduplicate_questions import deduplicate_records
from extract_questions import extract_all
from generate_report import build_reports
from validate_questions import validate_record

ROOT = Path(__file__).resolve().parent.parent
PROCESSED_DIR = ROOT / "datasets" / "processed"
QUARANTINE_DIR = ROOT / "datasets" / "quarantine"
MASTER_DIR = ROOT / "master"
CATEGORIZED_DIR = ROOT / "categorized"
REPORTS_DIR = ROOT / "reports"


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")


def extract_hint(rec: dict[str, Any]) -> str | None:
    refs = (rec.get("source") or {}).get("references") or []
    for ref in refs:
        if isinstance(ref, dict):
            for key in ("mmluSubject", "mmluProCategory", "miluSubject", "miluDomain", "category", "hint"):
                val = ref.get(key)
                if val:
                    return str(val)
    return None


def flatten_for_tabular(rec: dict[str, Any]) -> dict[str, Any]:
    opts = rec.get("options") or []
    q = rec.get("question") or {}
    exp = rec.get("explanation") or {}
    src = rec.get("source") or {}
    ver = rec.get("verification") or {}

    row: dict[str, Any] = {
        "questionId": rec.get("questionId"),
        "questionType": rec.get("questionType"),
        "subject": rec.get("subject"),
        "topic": rec.get("topic"),
        "subtopic": rec.get("subtopic"),
        "difficulty": rec.get("difficulty"),
        "examTags": "|".join(rec.get("examTags") or []),
        "availableLanguages": "|".join(rec.get("availableLanguages") or []),
        "question_en": q.get("en"),
        "question_hi": q.get("hi"),
        "options_json": json.dumps(opts, ensure_ascii=False),
        "option_count": len(opts),
        "correctOption": rec.get("correctOption"),
        "explanation_en": exp.get("en"),
        "explanation_hi": exp.get("hi"),
        "marks": rec.get("marks"),
        "source_datasetName": src.get("datasetName"),
        "source_url": src.get("sourceUrl"),
        "source_license": src.get("license"),
        "source_originalQuestionId": src.get("originalQuestionId"),
        "source_isPreviousYearQuestion": bool(src.get("isPreviousYearQuestion", False)),
        "verification_answerStatus": ver.get("answerStatus"),
        "verification_translationStatus": ver.get("translationStatus"),
        "verification_licenseStatus": ver.get("licenseStatus"),
        "verification_reviewStatus": ver.get("reviewStatus"),
        "normalizedHash": rec.get("normalizedHash"),
        "status": rec.get("status"),
        "schemaVersion": rec.get("schemaVersion", 1),
    }
    return row


def write_categorized_indexes(records: list[dict[str, Any]]) -> None:
    """
    Master bank is the single source of truth. Categorized files store
    questionId references only (no duplicated question bodies).
    """
    subj_dir = CATEGORIZED_DIR / "subjects"
    exam_dir = CATEGORIZED_DIR / "exams"
    lang_dir = CATEGORIZED_DIR / "languages"
    for d in (subj_dir, exam_dir, lang_dir):
        d.mkdir(parents=True, exist_ok=True)

    by_subj: dict[str, list[str]] = defaultdict(list)
    by_exam: dict[str, list[str]] = defaultdict(list)
    by_lang: dict[str, list[str]] = defaultdict(list)

    for rec in records:
        qid = rec["questionId"]
        by_subj[rec.get("subject") or "Unknown"].append(qid)
        for ex in rec.get("examTags") or []:
            by_exam[ex].append(qid)
        langs = set(rec.get("availableLanguages") or [])
        if "en" in langs:
            by_lang["en"].append(qid)
        if "hi" in langs:
            by_lang["hi"].append(qid)
        if "en" in langs and "hi" in langs:
            by_lang["bilingual"].append(qid)

    for subj, qids in by_subj.items():
        (subj_dir / f"{slugify(subj)}.json").write_text(
            json.dumps({"subject": subj, "count": len(qids), "questionIds": qids}, ensure_ascii=False),
            encoding="utf-8",
        )
    for ex, qids in by_exam.items():
        (exam_dir / f"{slugify(ex)}.json").write_text(
            json.dumps({"examCode": ex, "count": len(qids), "questionIds": qids}, ensure_ascii=False),
            encoding="utf-8",
        )
    for lang, qids in by_lang.items():
        (lang_dir / f"{lang}.json").write_text(
            json.dumps({"language": lang, "count": len(qids), "questionIds": qids}, ensure_ascii=False),
            encoding="utf-8",
        )


def main() -> int:
    MASTER_DIR.mkdir(parents=True, exist_ok=True)
    QUARANTINE_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    print("=== Step 1: Extracting & normalizing raw datasets ===")
    extract_counts = extract_all()
    raw_extracted_total = sum(extract_counts.values())
    print(f"Total extracted: {raw_extracted_total:,}")

    print("\n=== Step 2: Classifying subjects, topics, and verified examTags ===")
    syllabus_map = load_exam_syllabus_map()
    all_records: list[dict[str, Any]] = []
    # Process in priority order so higher-quality bilingual/Indian sources win ties
    priority_order = [
        "milu_1_5.jsonl",
        "global_mmlu.jsonl",
        "aqua_rat.jsonl",
        "mmlu_pro.jsonl",
        "qasc.jsonl",
        "commonsense_qa.jsonl",
        "ai2_arc.jsonl",
        "cais_mmlu.jsonl",
        "opentdb.jsonl",
    ]
    files_to_read = [PROCESSED_DIR / fn for fn in priority_order if (PROCESSED_DIR / fn).exists()]
    for extra in sorted(PROCESSED_DIR.glob("*.jsonl")):
        if extra not in files_to_read:
            files_to_read.append(extra)

    for path in files_to_read:
        loaded = 0
        with path.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                rec = json.loads(line)
                hint = extract_hint(rec)
                rec = classify_record(rec, syllabus_map, hint_subject=hint)
                all_records.append(rec)
                loaded += 1
        print(f"  Loaded & classified {loaded:,} from {path.name}")

    print("\n=== Step 3: Validating records before deduplication ===")
    valid_pre_dedup: list[dict[str, Any]] = []
    quarantined: list[dict[str, Any]] = []
    for rec in all_records:
        ok, reason = validate_record(rec)
        if ok:
            valid_pre_dedup.append(rec)
        else:
            rec["quarantineReason"] = reason
            quarantined.append(rec)
    print(f"  Valid before dedup: {len(valid_pre_dedup):,} | Quarantined invalid: {len(quarantined):,}")

    print("\n=== Step 4: Deduplicating (exact hash + subject-scoped fuzzy) ===")
    unique_records, conflict_records, dedup_stats = deduplicate_records(valid_pre_dedup, near_dup_threshold=94)
    quarantined.extend(conflict_records)
    print(f"  Dedup stats: {json.dumps(dedup_stats)}")

    print("\n=== Step 5: Writing master exports (JSONL, CSV, Parquet) & quarantine ===")
    master_jsonl = MASTER_DIR / "master_questions.jsonl"
    master_csv = MASTER_DIR / "master_questions.csv"
    master_parquet = MASTER_DIR / "master_questions.parquet"
    quarantine_jsonl = QUARANTINE_DIR / "quarantined_questions.jsonl"

    with master_jsonl.open("w", encoding="utf-8") as f:
        for rec in unique_records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    with quarantine_jsonl.open("w", encoding="utf-8") as f:
        for rec in quarantined:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    rows = [flatten_for_tabular(rec) for rec in unique_records]
    df = pd.DataFrame(rows)
    df.to_csv(master_csv, index=False, encoding="utf-8", quoting=csv.QUOTE_MINIMAL)
    df.to_parquet(master_parquet, index=False, compression="snappy")

    print(f"  Wrote {len(unique_records):,} questions to:")
    print(f"    - {master_jsonl}")
    print(f"    - {master_csv}")
    print(f"    - {master_parquet}")
    print(f"  Wrote {len(quarantined):,} quarantined records to {quarantine_jsonl}")

    print("\n=== Step 6: Writing ID-reference categorized indexes ===")
    write_categorized_indexes(unique_records)

    pipeline_stats = {
        "rawExtractedCount": raw_extracted_total,
        "normalizedCount": len(all_records),
        "extractByDataset": extract_counts,
        **dedup_stats,
        "invalidBeforeDedup": len(quarantined) - len(conflict_records),
        "totalQuarantined": len(quarantined),
    }
    (REPORTS_DIR / "pipeline_stats.json").write_text(
        json.dumps(pipeline_stats, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    print("\n=== Step 7: Generating final quality & discovery reports ===")
    report = build_reports(pipeline_stats)
    print(f"\nDONE! Master question bank contains {report['counts']['uniqueValidQuestions']:,} unique, valid, commercially eligible MCQs.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
