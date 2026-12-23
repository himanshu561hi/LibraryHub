#!/usr/bin/env python3
"""
extract_questions.py
Extracts and normalizes MCQs from every downloaded raw dataset into the
unified question-bank schema, writing processed JSONL per dataset under
datasets/processed/.

Supports:
- ai4bharat/MILU-1.5 (English & Hindi Indian competitive exam MCQs)
- deepmind/aqua_rat (Quantitative Aptitude with step-by-step rationales)
- CohereLabs/Global-MMLU (true bilingual EN+HI paired by sample_id)
- cais/mmlu (English multi-subject)
- TIGER-Lab/MMLU-Pro (up to 10-option challenging MCQs)
- allenai/qasc (Science MCQs with combinedfact explanations)
- tau/commonsense_qa (Verbal/commonsense reasoning MCQs)
- allenai/ai2_arc (ARC-Easy & ARC-Challenge science MCQs)
- opentdb/api (CC-BY-SA-4.0 verified trivia/GK if present)
"""

from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path
from typing import Any, Iterator

import pyarrow.parquet as pq

from normalize_questions import (
    OPTION_LABELS,
    build_standard_question,
    clean_text,
    resolve_correct_option_label,
)

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "datasets" / "raw"
PROCESSED_DIR = ROOT / "datasets" / "processed"
CONFIG_DIR = ROOT / "config"


def load_registry_map() -> dict[str, dict[str, Any]]:
    data = json.loads((CONFIG_DIR / "source-registry.json").read_text(encoding="utf-8"))
    return {s["id"]: s for s in data.get("acceptedSources", [])}


def iter_parquet_rows(path: Path, batch_size: int = 5000) -> Iterator[dict[str, Any]]:
    pf = pq.ParquetFile(path)
    for batch in pf.iter_batches(batch_size=batch_size):
        yield from batch.to_pylist()


def extract_milu_1_5(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "ai4bharat_milu_1_5"
    for lang_folder, lang_code in (("English", "en"), ("Hindi", "hi")):
        for split in ("test", "validation"):
            path = base / lang_folder / f"{split}-00000-of-00001.parquet"
            if not path.exists():
                continue
            for idx, row in enumerate(iter_parquet_rows(path)):
                q_text = row.get("question")
                opts: list[dict[str, Any]] = []
                for opt_i in range(1, 5):
                    val = row.get(f"option{opt_i}")
                    if val is not None and str(val).strip():
                        opts.append({
                            "id": OPTION_LABELS[opt_i - 1],
                            "en": val if lang_code == "en" else None,
                            "hi": val if lang_code == "hi" else None,
                        })
                # target is like 'option1' .. 'option4'
                target_raw = str(row.get("target") or "").strip().lower()
                m = re.fullmatch(r"option(\d+)", target_raw)
                correct = OPTION_LABELS[int(m.group(1)) - 1] if (m and 1 <= int(m.group(1)) <= len(opts)) else None
                if not correct:
                    correct = resolve_correct_option_label(target_raw, opts, index_base=1)

                subj_hint = row.get("subject") or row.get("domain")
                yield build_standard_question(
                    question_en=q_text if lang_code == "en" else None,
                    question_hi=q_text if lang_code == "hi" else None,
                    options=opts,
                    correct_option=correct,
                    subject=None,
                    source_dataset_name=meta["datasetName"],
                    source_url=meta["sourceUrl"],
                    original_question_id=f"{lang_folder}_{split}_{idx}",
                    license_name=meta["license"],
                    attribution=meta["attribution"],
                    source_type="OPEN_DATASET",
                    is_previous_year_question=False,
                    translation_status="SOURCE_TRANSLATED" if row.get("is_translated") else "NOT_VERIFIED",
                    extra_meta={"miluDomain": row.get("domain"), "miluSubject": subj_hint, "split": split, "language": lang_code},
                )


def extract_aqua_rat(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "deepmind_aqua_rat" / "raw"
    opt_re = re.compile(r"^\s*([A-Ea-e])\s*[\)\.]\s*(.*)$")
    for split in ("train", "validation", "test"):
        path = base / f"{split}-00000-of-00001.parquet"
        if not path.exists():
            continue
        for idx, row in enumerate(iter_parquet_rows(path)):
            raw_opts = row.get("options") or []
            opts: list[dict[str, Any]] = []
            for oi, raw in enumerate(raw_opts):
                s = str(raw).strip()
                m = opt_re.match(s)
                if m:
                    oid = m.group(1).upper()
                    otext = m.group(2).strip()
                else:
                    oid = OPTION_LABELS[oi] if oi < len(OPTION_LABELS) else f"OPT{oi+1}"
                    otext = s
                opts.append({"id": oid, "en": otext, "hi": None})

            correct = resolve_correct_option_label(row.get("correct"), opts)
            rationale = row.get("rationale")
            yield build_standard_question(
                question_en=row.get("question"),
                options=opts,
                correct_option=correct,
                explanation_en=rationale,
                subject="Quantitative Aptitude",
                topic="Arithmetic",
                subtopic="Word Problems",
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=f"aqua_{split}_{idx}",
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                is_previous_year_question=False,
                extra_meta={"split": split},
            )


def extract_global_mmlu(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    """Pair English and Hindi rows by sample_id into bilingual records."""
    base = RAW_DIR / "coherelabs_global_mmlu"
    for split in ("dev", "test"):
        en_path = base / "en" / f"{split}-00000-of-00001.parquet"
        hi_path = base / "hi" / f"{split}-00000-of-00001.parquet"
        hi_by_id: dict[str, dict[str, Any]] = {}
        if hi_path.exists():
            for row in iter_parquet_rows(hi_path):
                sid = row.get("sample_id")
                if sid:
                    hi_by_id[str(sid)] = row

        if not en_path.exists():
            continue
        seen_ids: set[str] = set()
        for row in iter_parquet_rows(en_path):
            sid = str(row.get("sample_id") or "")
            seen_ids.add(sid)
            hi_row = hi_by_id.get(sid)
            opts = []
            for lbl, col in (("A", "option_a"), ("B", "option_b"), ("C", "option_c"), ("D", "option_d")):
                opts.append({
                    "id": lbl,
                    "en": row.get(col),
                    "hi": hi_row.get(col) if hi_row else None,
                })
            correct = resolve_correct_option_label(row.get("answer"), opts)
            subj_hint = row.get("subject")
            yield build_standard_question(
                question_en=row.get("question"),
                question_hi=hi_row.get("question") if hi_row else None,
                options=opts,
                correct_option=correct,
                subject=None,
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=sid or None,
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                translation_status="NOT_VERIFIED" if hi_row else "NOT_VERIFIED",
                extra_meta={"mmluSubject": subj_hint, "split": split, "subjectCategory": row.get("subject_category")},
            )

        # Any HI-only rows not paired
        for sid, hi_row in hi_by_id.items():
            if sid in seen_ids:
                continue
            opts = [
                {"id": lbl, "en": None, "hi": hi_row.get(col)}
                for lbl, col in (("A", "option_a"), ("B", "option_b"), ("C", "option_c"), ("D", "option_d"))
            ]
            correct = resolve_correct_option_label(hi_row.get("answer"), opts)
            yield build_standard_question(
                question_hi=hi_row.get("question"),
                options=opts,
                correct_option=correct,
                subject=None,
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=sid,
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                extra_meta={"mmluSubject": hi_row.get("subject"), "split": split},
            )


def extract_cais_mmlu(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "cais_mmlu" / "all"
    for split in ("dev", "validation", "test"):
        path = base / f"{split}-00000-of-00001.parquet"
        if not path.exists():
            continue
        for idx, row in enumerate(iter_parquet_rows(path)):
            choices = row.get("choices") or []
            opts = [
                {"id": OPTION_LABELS[i], "en": c, "hi": None}
                for i, c in enumerate(choices)
                if i < len(OPTION_LABELS)
            ]
            correct = resolve_correct_option_label(row.get("answer"), opts, index_base=0)
            yield build_standard_question(
                question_en=row.get("question"),
                options=opts,
                correct_option=correct,
                subject=None,
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=f"mmlu_{split}_{idx}",
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                extra_meta={"mmluSubject": row.get("subject"), "split": split},
            )


def extract_mmlu_pro(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "tiger_lab_mmlu_pro" / "data"
    for split in ("validation", "test"):
        path = base / f"{split}-00000-of-00001.parquet"
        if not path.exists():
            continue
        for row in iter_parquet_rows(path):
            raw_opts = row.get("options") or []
            opts = [
                {"id": OPTION_LABELS[i], "en": c, "hi": None}
                for i, c in enumerate(raw_opts)
                if i < len(OPTION_LABELS)
            ]
            correct = resolve_correct_option_label(row.get("answer"), opts)
            if not correct:
                correct = resolve_correct_option_label(row.get("answer_index"), opts, index_base=0)
            yield build_standard_question(
                question_en=row.get("question"),
                options=opts,
                correct_option=correct,
                explanation_en=row.get("cot_content") or None,
                difficulty="hard",
                subject=None,
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=str(row.get("question_id")),
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                extra_meta={"mmluProCategory": row.get("category"), "split": split, "origSrc": row.get("src")},
            )


def extract_qasc(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "allenai_qasc" / "data"
    for split in ("train", "validation"):
        path = base / f"{split}-00000-of-00001.parquet"
        if not path.exists():
            continue
        for row in iter_parquet_rows(path):
            ch = row.get("choices") or {}
            texts = ch.get("text") or []
            labels = ch.get("label") or []
            opts = []
            for i, txt in enumerate(texts):
                lbl = str(labels[i]).upper() if i < len(labels) else (OPTION_LABELS[i] if i < len(OPTION_LABELS) else f"OPT{i+1}")
                opts.append({"id": lbl, "en": txt, "hi": None})
            correct = resolve_correct_option_label(row.get("answerKey"), opts)
            yield build_standard_question(
                question_en=row.get("question"),
                options=opts,
                correct_option=correct,
                explanation_en=row.get("combinedfact") or None,
                difficulty="easy",
                subject="Physics",
                topic="General Science",
                subtopic="Reasoning",
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=row.get("id"),
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                extra_meta={"split": split, "hint": "science"},
            )


def extract_commonsense_qa(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "tau_commonsense_qa" / "data"
    for split in ("train", "validation"):
        path = base / f"{split}-00000-of-00001.parquet"
        if not path.exists():
            continue
        for row in iter_parquet_rows(path):
            ch = row.get("choices") or {}
            texts = ch.get("text") or []
            labels = ch.get("label") or []
            opts = []
            for i, txt in enumerate(texts):
                lbl = str(labels[i]).upper() if i < len(labels) else OPTION_LABELS[i]
                opts.append({"id": lbl, "en": txt, "hi": None})
            correct = resolve_correct_option_label(row.get("answerKey"), opts)
            yield build_standard_question(
                question_en=row.get("question"),
                options=opts,
                correct_option=correct,
                difficulty="medium",
                subject="Logical Reasoning",
                topic="Verbal Reasoning",
                subtopic="Analogies",
                source_dataset_name=meta["datasetName"],
                source_url=meta["sourceUrl"],
                original_question_id=row.get("id"),
                license_name=meta["license"],
                attribution=meta["attribution"],
                source_type="OPEN_DATASET",
                extra_meta={"split": split, "concept": row.get("question_concept")},
            )


def extract_ai2_arc(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    base = RAW_DIR / "allenai_ai2_arc"
    for subset, diff in (("ARC-Easy", "easy"), ("ARC-Challenge", "hard")):
        for split in ("train", "validation", "test"):
            path = base / subset / f"{split}-00000-of-00001.parquet"
            if not path.exists():
                continue
            for row in iter_parquet_rows(path):
                ch = row.get("choices") or {}
                texts = ch.get("text") or []
                labels = ch.get("label") or []
                opts = []
                # Normalize numeric labels '1','2','3','4' to 'A','B','C','D'
                ans_raw = str(row.get("answerKey") or "").strip().upper()
                lbl_map: dict[str, str] = {}
                for i, txt in enumerate(texts):
                    if i >= len(OPTION_LABELS):
                        break
                    orig_lbl = str(labels[i]).strip().upper() if i < len(labels) else OPTION_LABELS[i]
                    new_lbl = OPTION_LABELS[i]
                    lbl_map[orig_lbl] = new_lbl
                    opts.append({"id": new_lbl, "en": txt, "hi": None})
                correct = lbl_map.get(ans_raw) or resolve_correct_option_label(ans_raw, opts)
                yield build_standard_question(
                    question_en=row.get("question"),
                    options=opts,
                    correct_option=correct,
                    difficulty=diff,
                    subject=None,
                    source_dataset_name=meta["datasetName"],
                    source_url=meta["sourceUrl"],
                    original_question_id=f"{subset}_{row.get('id')}",
                    license_name=meta["license"],
                    attribution=meta["attribution"],
                    source_type="OPEN_DATASET",
                    extra_meta={"subset": subset, "split": split, "hint": "science"},
                )


def extract_opentdb(meta: dict[str, Any]) -> Iterator[dict[str, Any]]:
    path = RAW_DIR / "opentdb_api" / "opentdb_questions.json"
    if not path.exists():
        return
    rows = json.loads(path.read_text(encoding="utf-8"))
    for idx, row in enumerate(rows):
        correct_raw = html.unescape(str(row.get("correct_answer") or ""))
        incorrect_raw = [html.unescape(str(x)) for x in (row.get("incorrect_answers") or [])]
        all_opts = sorted([correct_raw, *incorrect_raw])
        opts = [
            {"id": OPTION_LABELS[i], "en": val, "hi": None}
            for i, val in enumerate(all_opts)
            if i < len(OPTION_LABELS)
        ]
        correct = resolve_correct_option_label(correct_raw, opts)
        yield build_standard_question(
            question_en=row.get("question"),
            options=opts,
            correct_option=correct,
            difficulty=row.get("difficulty"),
            subject=None,
            source_dataset_name=meta["datasetName"],
            source_url=meta["sourceUrl"],
            original_question_id=f"opentdb_{idx}",
            license_name=meta["license"],
            attribution=meta["attribution"],
            source_type="OPEN_API",
            extra_meta={"category": row.get("category")},
        )


def write_processed(name: str, iterator: Iterator[dict[str, Any]]) -> int:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out = PROCESSED_DIR / f"{name}.jsonl"
    count = 0
    with out.open("w", encoding="utf-8") as f:
        for rec in iterator:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            count += 1
    print(f"  Extracted {count:,} records -> {out.name}")
    return count


def extract_all() -> dict[str, int]:
    reg = load_registry_map()
    counts: dict[str, int] = {}
    extractors = [
        ("ai4bharat/MILU-1.5", "milu_1_5", extract_milu_1_5),
        ("deepmind/aqua_rat", "aqua_rat", extract_aqua_rat),
        ("CohereLabs/Global-MMLU", "global_mmlu", extract_global_mmlu),
        ("cais/mmlu", "cais_mmlu", extract_cais_mmlu),
        ("TIGER-Lab/MMLU-Pro", "mmlu_pro", extract_mmlu_pro),
        ("allenai/qasc", "qasc", extract_qasc),
        ("tau/commonsense_qa", "commonsense_qa", extract_commonsense_qa),
        ("allenai/ai2_arc", "ai2_arc", extract_ai2_arc),
        ("opentdb/api", "opentdb", extract_opentdb),
    ]
    for src_id, out_name, fn in extractors:
        if src_id not in reg:
            continue
        print(f"Extracting {src_id}...")
        counts[out_name] = write_processed(out_name, fn(reg[src_id]))
    return counts


if __name__ == "__main__":
    totals = extract_all()
    print(f"Total raw extracted across all datasets: {sum(totals.values()):,}")
    sys.exit(0)
