#!/usr/bin/env python3
"""
generate_report.py
Computes real, auditable metrics from the built master question bank,
quarantine records, and rejected source registry, writing:
- reports/data_quality_report.json
- reports/final_summary.md
- reports/dataset_discovery_report.md
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
MASTER_DIR = ROOT / "master"
DATASETS_DIR = ROOT / "datasets"
REPORTS_DIR = ROOT / "reports"
MANIFESTS_DIR = ROOT / "manifests"


def count_jsonl(path: Path) -> int:
    if not path.exists():
        return 0
    with path.open("r", encoding="utf-8") as f:
        return sum(1 for line in f if line.strip())


def format_bytes(num_bytes: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if num_bytes < 1024:
            return f"{num_bytes:.2f} {unit}"
        num_bytes /= 1024
    return f"{num_bytes:.2f} TB"


def build_reports(pipeline_stats: dict[str, Any] | None = None) -> dict[str, Any]:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    master_jsonl = MASTER_DIR / "master_questions.jsonl"
    master_csv = MASTER_DIR / "master_questions.csv"
    master_parquet = MASTER_DIR / "master_questions.parquet"
    quarantine_jsonl = DATASETS_DIR / "quarantine" / "quarantined_questions.jsonl"
    rejected_sources_path = REPORTS_DIR / "rejected_sources.json"
    sources_manifest_path = MANIFESTS_DIR / "sources.json"
    discovered_path = REPORTS_DIR / "discovered_datasets.json"

    rejected_sources = json.loads(rejected_sources_path.read_text(encoding="utf-8")) if rejected_sources_path.exists() else []
    sources_manifest = json.loads(sources_manifest_path.read_text(encoding="utf-8")) if sources_manifest_path.exists() else {"sources": []}
    discovered = json.loads(discovered_path.read_text(encoding="utf-8")) if discovered_path.exists() else {}

    subject_counts: Counter[str] = Counter()
    exam_counts: Counter[str] = Counter()
    license_counts: Counter[str] = Counter()
    dataset_counts: Counter[str] = Counter()
    difficulty_counts: Counter[str] = Counter()
    answer_status_counts: Counter[str] = Counter()
    review_status_counts: Counter[str] = Counter()
    lang_counts: Counter[str] = Counter()
    missing_explanation = 0
    missing_translation = 0
    en_count = 0
    hi_count = 0
    bilingual_count = 0
    verified_count = 0
    total_valid = 0

    if master_jsonl.exists():
        with master_jsonl.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                rec = json.loads(line)
                total_valid += 1
                subject_counts[rec.get("subject") or "Unknown"] += 1
                for tag in rec.get("examTags") or []:
                    exam_counts[tag] += 1
                src = rec.get("source") or {}
                license_counts[src.get("license") or "Unknown"] += 1
                dataset_counts[src.get("datasetName") or "Unknown"] += 1
                difficulty_counts[rec.get("difficulty") or "unspecified"] += 1

                ver = rec.get("verification") or {}
                astatus = ver.get("answerStatus") or "UNKNOWN"
                answer_status_counts[astatus] += 1
                if astatus == "VERIFIED":
                    verified_count += 1
                review_status_counts[ver.get("reviewStatus") or "PENDING"] += 1

                langs = set(rec.get("availableLanguages") or [])
                if "en" in langs:
                    en_count += 1
                    lang_counts["en"] += 1
                if "hi" in langs:
                    hi_count += 1
                    lang_counts["hi"] += 1
                if "en" in langs and "hi" in langs:
                    bilingual_count += 1
                else:
                    missing_translation += 1

                exp = rec.get("explanation") or {}
                if not (exp.get("en") or exp.get("hi")):
                    missing_explanation += 1

    quarantine_reasons: Counter[str] = Counter()
    quarantine_total = 0
    if quarantine_jsonl.exists():
        with quarantine_jsonl.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                rec = json.loads(line)
                quarantine_total += 1
                quarantine_reasons[rec.get("quarantineReason") or "UNKNOWN"] += 1

    accepted_sources = sources_manifest.get("sources") or []
    storage = {
        "masterJsonlBytes": master_jsonl.stat().st_size if master_jsonl.exists() else 0,
        "masterCsvBytes": master_csv.stat().st_size if master_csv.exists() else 0,
        "masterParquetBytes": master_parquet.stat().st_size if master_parquet.exists() else 0,
        "quarantineJsonlBytes": quarantine_jsonl.stat().st_size if quarantine_jsonl.exists() else 0,
    }
    storage["totalMasterBytes"] = (
        storage["masterJsonlBytes"] + storage["masterCsvBytes"] + storage["masterParquetBytes"]
    )

    pstats = pipeline_stats or {}
    report: dict[str, Any] = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "discovery": {
            "totalDatasetsDiscovered": discovered.get("totalDiscovered", len(accepted_sources) + len(rejected_sources)),
            "huggingfaceDiscovered": discovered.get("huggingfaceCount", 0),
            "githubDiscovered": discovered.get("githubCount", 0),
        },
        "datasets": {
            "totalDownloaded": len(accepted_sources),
            "acceptedCount": len(accepted_sources),
            "rejectedCount": len(rejected_sources),
            "acceptedSources": [s.get("datasetName") for s in accepted_sources],
            "rejectionReasons": [
                {"id": r.get("id"), "reason": r.get("reason"), "license": r.get("license")}
                for r in rejected_sources
            ],
        },
        "counts": {
            "originalQuestionCount": pstats.get("rawExtractedCount", total_valid + quarantine_total),
            "totalProcessedQuestions": pstats.get("normalizedCount", total_valid + quarantine_total),
            "exactDuplicatesRemoved": pstats.get("exactDuplicatesRemoved", 0),
            "nearDuplicatesRemoved": pstats.get("nearDuplicatesRemoved", 0),
            "conflictingAnswerKeysQuarantined": pstats.get("conflictingAnswerKeysQuarantined", 0),
            "invalidQuestionsQuarantined": quarantine_total,
            "uniqueValidQuestions": total_valid,
            "independentlyVerifiedQuestions": verified_count,
            "questionsRequiringReview": review_status_counts.get("PENDING", 0) + review_status_counts.get("NEEDS_DATE_CONTEXT", 0),
            "englishQuestionCount": en_count,
            "hindiQuestionCount": hi_count,
            "bilingualQuestionCount": bilingual_count,
            "missingExplanations": missing_explanation,
            "missingTranslations": missing_translation,
        },
        "distributions": {
            "bySubject": dict(subject_counts.most_common()),
            "byExam": dict(exam_counts.most_common()),
            "byLicense": dict(license_counts.most_common()),
            "byDataset": dict(dataset_counts.most_common()),
            "byDifficulty": dict(difficulty_counts.most_common()),
            "byAnswerStatus": dict(answer_status_counts.most_common()),
            "byReviewStatus": dict(review_status_counts.most_common()),
            "quarantineByReason": dict(quarantine_reasons.most_common()),
        },
        "storage": {
            **storage,
            "masterJsonlHuman": format_bytes(storage["masterJsonlBytes"]),
            "masterCsvHuman": format_bytes(storage["masterCsvBytes"]),
            "masterParquetHuman": format_bytes(storage["masterParquetBytes"]),
            "totalMasterHuman": format_bytes(storage["totalMasterBytes"]),
        },
    }

    (REPORTS_DIR / "data_quality_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    # Markdown final summary
    c = report["counts"]
    lines = [
        "# Centralized Government Exam MCQ Question Bank — Final Summary",
        "",
        f"Generated: `{report['generatedAt']}`",
        "",
        "## Core Metrics",
        "",
        "| Metric | Value |",
        "|---|---|",
        f"| Datasets discovered | {report['discovery']['totalDatasetsDiscovered']} |",
        f"| Accepted & downloaded datasets | {report['datasets']['acceptedCount']} |",
        f"| Rejected datasets | {report['datasets']['rejectedCount']} |",
        f"| Original extracted questions | {c['originalQuestionCount']:,} |",
        f"| Total processed questions | {c['totalProcessedQuestions']:,} |",
        f"| Exact duplicates removed | {c['exactDuplicatesRemoved']:,} |",
        f"| Near duplicates removed | {c['nearDuplicatesRemoved']:,} |",
        f"| Conflicting answer keys quarantined | {c['conflictingAnswerKeysQuarantined']:,} |",
        f"| Total quarantined records | {c['invalidQuestionsQuarantined']:,} |",
        f"| **Unique valid questions (Master Bank)** | **{c['uniqueValidQuestions']:,}** |",
        f"| Deterministically verified answers | {c['independentlyVerifiedQuestions']:,} |",
        f"| Questions requiring review | {c['questionsRequiringReview']:,} |",
        f"| English questions | {c['englishQuestionCount']:,} |",
        f"| Hindi questions | {c['hindiQuestionCount']:,} |",
        f"| Bilingual (EN+HI) questions | {c['bilingualQuestionCount']:,} |",
        f"| Missing explanations | {c['missingExplanations']:,} |",
        f"| Missing translations | {c['missingTranslations']:,} |",
        "",
        "## Storage Requirements",
        "",
        "| Artifact | Size |",
        "|---|---|",
        f"| `master/master_questions.jsonl` | {report['storage']['masterJsonlHuman']} |",
        f"| `master/master_questions.csv` | {report['storage']['masterCsvHuman']} |",
        f"| `master/master_questions.parquet` | {report['storage']['masterParquetHuman']} |",
        f"| **Total Master Exports** | **{report['storage']['totalMasterHuman']}** |",
        "",
        "## Dataset Distribution",
        "",
        "| Dataset | Questions |",
        "|---|---|",
    ]
    for name, cnt in dataset_counts.most_common():
        lines.append(f"| {name} | {cnt:,} |")

    lines.extend([
        "",
        "## License Distribution",
        "",
        "| License | Questions |",
        "|---|---|",
    ])
    for lic, cnt in license_counts.most_common():
        lines.append(f"| {lic} | {cnt:,} |")

    lines.extend([
        "",
        "## Subject Distribution",
        "",
        "| Subject | Questions |",
        "|---|---|",
    ])
    for subj, cnt in subject_counts.most_common():
        lines.append(f"| {subj} | {cnt:,} |")

    lines.extend([
        "",
        "## Exam Coverage (Syllabus-Mapped)",
        "",
        "| Exam Code | Eligible Questions |",
        "|---|---|",
    ])
    for ex, cnt in exam_counts.most_common():
        lines.append(f"| {ex} | {cnt:,} |")

    lines.extend([
        "",
        "## Quarantine Breakdown",
        "",
        "| Reason | Count |",
        "|---|---|",
    ])
    for rsn, cnt in quarantine_reasons.most_common():
        lines.append(f"| {rsn} | {cnt:,} |")

    lines.extend([
        "",
        "## Rejected Sources Summary",
        "",
        "| Source | License | Reason |",
        "|---|---|---|",
    ])
    for r in rejected_sources:
        lines.append(f"| `{r.get('id')}` | {r.get('license') or 'Unknown'} | {r.get('reason')} |")

    (REPORTS_DIR / "final_summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # Discovery report markdown
    disc_lines = [
        "# Dataset Discovery Report",
        "",
        f"Generated: `{discovered.get('generatedAt', report['generatedAt'])}`",
        "",
        f"- **Hugging Face datasets inspected**: {discovered.get('huggingfaceCount', 0)}",
        f"- **GitHub repositories found**: {discovered.get('githubCount', 0)}",
        f"- **OpenTDB API inspected**: {bool(discovered.get('opentdb', {}).get('accessible'))}",
        "",
        "## Accepted Sources for Commercial SaaS Question Bank",
        "",
        "| Dataset | License | Source URL | Notes |",
        "|---|---|---|---|",
    ]
    for s in accepted_sources:
        disc_lines.append(
            f"| `{s.get('datasetName')}` | {s.get('license')} | {s.get('sourceUrl')} | {s.get('notes', '')} |"
        )
    disc_lines.extend([
        "",
        "## Rejected / Blocked Sources",
        "",
        "| Source | License | Reason |",
        "|---|---|---|",
    ])
    for r in rejected_sources:
        disc_lines.append(f"| `{r.get('id')}` | {r.get('license') or 'Unknown'} | {r.get('reason')} |")

    (REPORTS_DIR / "dataset_discovery_report.md").write_text("\n".join(disc_lines) + "\n", encoding="utf-8")
    return report


def main() -> int:
    stats_path = REPORTS_DIR / "pipeline_stats.json"
    pstats = json.loads(stats_path.read_text(encoding="utf-8")) if stats_path.exists() else None
    report = build_reports(pstats)
    print(f"Generated reports. Unique valid questions: {report['counts']['uniqueValidQuestions']:,}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
