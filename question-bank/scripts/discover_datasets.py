#!/usr/bin/env python3
"""
discover_datasets.py
Discovers candidate MCQ / competitive-exam datasets from Hugging Face Hub,
GitHub, and OpenTDB, inspects their licenses and gating status, and writes a
discovery inventory JSON + Markdown report.

Never downloads dataset payloads directly; strictly metadata-only inspection.
"""

from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parent.parent
REPORTS_DIR = ROOT / "reports"
MANIFESTS_DIR = ROOT / "manifests"
CONFIG_DIR = ROOT / "config"

HF_SEARCH_QUERIES = [
    "MILU",
    "ParamBench",
    "indian exam",
    "ssc",
    "upsc",
    "rrb",
    "railway",
    "hindi mcq",
    "general knowledge",
    "indian polity",
    "quantitative aptitude",
    "logical reasoning",
    "banking exam",
    "ctet",
    "up police",
    "mmlu",
    "arc",
    "sciq",
    "openbookqa",
    "trivia",
    "aqua_rat",
    "medmcqa",
    "hellaswag",
    "hindi",
    "indic",
    "gk",
    "mcq",
    "competitive exam",
]

SEED_HF_DATASETS = [
    "ai4bharat/MILU",
    "ai4bharat/MILU-1.5",
    "bharatgenai/ParamBench",
    "allenai/ai2_arc",
    "allenai/sciq",
    "allenai/openbookqa",
    "cais/mmlu",
    "TIGER-Lab/MMLU-Pro",
    "openlifescienceai/medmcqa",
    "deepmind/aqua_rat",
    "openai/gsm8k",
    "sarvamai/indic-evals",
    "ai4bharat/IndicQA",
    "ai4bharat/IndicGlue",
    "google/xquad",
    "allenai/qasc",
    "tau/commonsense_qa",
    "ucinlp/drop",
    "metaeval/trivia_qa",
]

COMMERCIAL_ALLOWED_HINTS = {
    "cc0-1.0",
    "cc0",
    "cc-by-4.0",
    "cc-by-3.0",
    "cc-by-2.0",
    "cc-by-sa-4.0",
    "cc-by-sa-3.0",
    "mit",
    "apache-2.0",
    "bsd-3-clause",
    "bsd-2-clause",
    "odc-by",
    "pddl",
    "public-domain",
    "unlicense",
}

NON_COMMERCIAL_HINTS = {
    "cc-by-nc",
    "cc-by-nc-sa",
    "cc-by-nc-nd",
    "cc-by-nc-4.0",
    "cc-by-nc-sa-4.0",
    "cc-by-nc-nd-4.0",
    "cc-by-nc-3.0",
    "gpl",
    "agpl",
    "lgpl",
    "other",
    "unknown",
}


def safe_get(url: str, params: dict[str, Any] | None = None, timeout: int = 20) -> requests.Response | None:
    for attempt in range(3):
        try:
            resp = requests.get(
                url,
                params=params,
                timeout=timeout,
                headers={"User-Agent": "LibraryHub-QuestionBank-Discovery/1.0"},
            )
            if resp.status_code == 429:
                time.sleep(2 ** (attempt + 1))
                continue
            return resp
        except requests.RequestException:
            time.sleep(1.5 ** attempt)
    return None


def extract_license(tags: list[str], card_data: dict[str, Any] | None) -> str | None:
    for tag in tags or []:
        if tag.startswith("license:"):
            return tag.split("license:", 1)[1].strip()
    if card_data:
        lic = card_data.get("license")
        if isinstance(lic, list) and lic:
            return ", ".join(str(x) for x in lic)
        if isinstance(lic, str) and lic.strip():
            return lic.strip()
    return None


def extract_languages(tags: list[str], card_data: dict[str, Any] | None) -> list[str]:
    langs: list[str] = []
    for tag in tags or []:
        if tag.startswith("language:"):
            langs.append(tag.split("language:", 1)[1].strip())
    if not langs and card_data:
        cl = card_data.get("language")
        if isinstance(cl, list):
            langs = [str(x) for x in cl]
        elif isinstance(cl, str):
            langs = [cl]
    return sorted(set(langs))


def classify_license_eligibility(license_str: str | None) -> str:
    if not license_str:
        return "UNKNOWN"
    low = license_str.lower()
    if "nc" in low or "non-commercial" in low or "noncommercial" in low:
        return "REJECTED_NON_COMMERCIAL"
    if "nd" in low and "by-nd" in low:
        return "REVIEW_NO_DERIVATIVES"
    for hint in COMMERCIAL_ALLOWED_HINTS:
        if hint in low:
            if "sa" in low and "cc-by-sa" in low:
                return "ELIGIBLE_SHARE_ALIKE"
            return "ELIGIBLE"
    if low in {"other", "unknown"}:
        return "UNKNOWN"
    return "REVIEW_REQUIRED"


def inspect_hf_dataset(dataset_id: str) -> dict[str, Any] | None:
    resp = safe_get(f"https://huggingface.co/api/datasets/{dataset_id}", timeout=20)
    if not resp or resp.status_code != 200:
        return {
            "source": "huggingface",
            "id": dataset_id,
            "url": f"https://huggingface.co/datasets/{dataset_id}",
            "accessible": False,
            "httpStatus": resp.status_code if resp else None,
            "gated": None,
            "license": None,
            "licenseEligibility": "UNREACHABLE",
        }
    data = resp.json()
    tags = data.get("tags", [])
    card = data.get("cardData") or {}
    lic = extract_license(tags, card)
    langs = extract_languages(tags, card)
    gated = bool(data.get("gated"))
    siblings = [s.get("rfilename", "") for s in (data.get("siblings") or [])]
    data_files = [
        f for f in siblings if f.endswith((".parquet", ".jsonl", ".json", ".csv", ".tsv", ".zip", ".xlsx"))
    ]
    return {
        "source": "huggingface",
        "id": data.get("id", dataset_id),
        "url": f"https://huggingface.co/datasets/{data.get('id', dataset_id)}",
        "accessible": not gated,
        "gated": gated,
        "downloads": data.get("downloads", 0),
        "likes": data.get("likes", 0),
        "lastModified": data.get("lastModified"),
        "sha": data.get("sha"),
        "license": lic,
        "licenseEligibility": classify_license_eligibility(lic),
        "languages": langs[:15],
        "dataFileCount": len(data_files),
        "sampleFiles": data_files[:8],
    }


def search_hf_datasets() -> list[str]:
    found: set[str] = set(SEED_HF_DATASETS)
    for q in HF_SEARCH_QUERIES:
        resp = safe_get(
            "https://huggingface.co/api/datasets",
            params={"search": q, "limit": 12, "sort": "downloads", "direction": -1},
            timeout=20,
        )
        if resp and resp.status_code == 200:
            for item in resp.json():
                did = item.get("id")
                if did:
                    found.add(did)
    return sorted(found)


def inspect_opentdb() -> dict[str, Any]:
    resp = safe_get("https://opentdb.com/api_count_global.php", timeout=15)
    total_verified = None
    if resp and resp.status_code == 200:
        try:
            total_verified = resp.json().get("overall", {}).get("total_num_of_verified_questions")
        except Exception:
            pass
    return {
        "source": "opentdb",
        "id": "opentdb/api",
        "url": "https://opentdb.com/api_config.php",
        "accessible": resp is not None and resp.status_code == 200,
        "gated": False,
        "license": "CC-BY-SA-4.0",
        "licenseEligibility": "ELIGIBLE_SHARE_ALIKE",
        "languages": ["en"],
        "estimatedRecords": total_verified,
        "notes": "Open Trivia DB API. All data provided under CC BY-SA 4.0. Verify attribution and ShareAlike obligations before commercial SaaS inclusion.",
    }


def search_github_repos() -> list[dict[str, Any]]:
    queries = [
        "indian exam mcq dataset",
        "ssc cgl mcq json",
        "upsc questions json",
        "general knowledge mcq json",
    ]
    results: dict[str, dict[str, Any]] = {}
    for q in queries:
        resp = safe_get(
            "https://api.github.com/search/repositories",
            params={"q": q, "sort": "stars", "order": "desc", "per_page": 8},
            timeout=20,
        )
        if resp and resp.status_code == 200:
            for repo in resp.json().get("items", []):
                full_name = repo.get("full_name")
                if not full_name or full_name in results:
                    continue
                lic = (repo.get("license") or {}).get("spdx_id")
                results[full_name] = {
                    "source": "github",
                    "id": full_name,
                    "url": repo.get("html_url"),
                    "stars": repo.get("stargazers_count", 0),
                    "description": (repo.get("description") or "")[:200],
                    "repoLicense": lic,
                    "contentLicenseVerified": False,
                    "licenseEligibility": "REVIEW_REQUIRED_CONTENT_PROVENANCE",
                    "notes": "GitHub repository software license does NOT automatically cover embedded question content.",
                }
        time.sleep(0.5)
    return list(results.values())


def main() -> int:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)

    print("Searching Hugging Face Datasets...")
    hf_ids = search_hf_datasets()
    print(f"Found {len(hf_ids)} unique HF dataset IDs. Inspecting metadata...")

    # Prioritize Indian / exam / MCQ / benchmark datasets for detailed API lookup
    keywords = (
        "milu", "param", "india", "ssc", "upsc", "rrb", "rail", "hindi", "gk",
        "general", "polity", "aptitude", "reason", "bank", "ctet", "exam", "mcq",
        "trivia", "quiz", "mmlu", "arc", "sciq", "openbook", "aqua", "gsm8k",
        "qasc", "commonsense", "medmcqa", "indic", "xquad", "history", "geog",
        "econ", "police", "bihar", "science", "computer", "english", "drop",
    )
    filtered_ids = [d for d in hf_ids if any(k in d.lower() for k in keywords)]
    print(f"Inspecting {len(filtered_ids)} relevant HF datasets...")

    hf_records: list[dict[str, Any]] = []
    for i, did in enumerate(filtered_ids, 1):
        rec = inspect_hf_dataset(did)
        if rec:
            hf_records.append(rec)
        if i % 25 == 0:
            print(f"  Inspected {i}/{len(filtered_ids)} HF datasets...")

    hf_records.sort(key=lambda r: (r.get("downloads") or 0), reverse=True)

    print("Checking OpenTDB...")
    opentdb_rec = inspect_opentdb()

    print("Searching GitHub repositories...")
    gh_records = search_github_repos()

    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalDiscovered": len(hf_records) + 1 + len(gh_records),
        "huggingfaceCount": len(hf_records),
        "githubCount": len(gh_records),
        "opentdb": opentdb_rec,
        "huggingface": hf_records,
        "github": gh_records,
    }

    out_json = REPORTS_DIR / "discovered_datasets.json"
    out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {out_json}")

    # Quick console summary of top eligible, accessible HF datasets
    eligible = [
        r for r in hf_records
        if r.get("accessible") and r.get("licenseEligibility") in {"ELIGIBLE", "ELIGIBLE_SHARE_ALIKE"}
    ]
    print(f"\nTop accessible & license-eligible HF datasets ({len(eligible)} total):")
    for r in eligible[:35]:
        print(
            f"  {r['id']} | dl={r.get('downloads')} | lic={r.get('license')} "
            f"| {r.get('licenseEligibility')} | langs={r.get('languages')[:4]} | files={r.get('dataFileCount')}"
        )

    gated = [r for r in hf_records if r.get("gated")]
    print(f"\nGated HF datasets ({len(gated)} total):")
    for r in gated[:15]:
        print(f"  {r['id']} | dl={r.get('downloads')} | lic={r.get('license')} | {r.get('licenseEligibility')}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
