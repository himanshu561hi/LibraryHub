#!/usr/bin/env python3
"""
download_datasets.py
Downloads all accepted raw datasets listed in config/source-registry.json into
datasets/raw/<slug>/, preserving original files unchanged.

Features:
- Idempotent checkpoint-based skipping if file already exists
- SHA-256 checksum calculation
- Retries with exponential backoff
- Generates manifests/sources.json, manifests/licenses.json, manifests/attribution.md
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from huggingface_hub import hf_hub_download

ROOT = Path(__file__).resolve().parent.parent
CONFIG_DIR = ROOT / "config"
RAW_DIR = ROOT / "datasets" / "raw"
MANIFESTS_DIR = ROOT / "manifests"


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_hf_source(src: dict[str, Any]) -> dict[str, Any]:
    repo_id = src["repoId"]
    dest_dir = RAW_DIR / slugify(repo_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    downloaded_files: list[dict[str, Any]] = []

    for rel_file in src.get("files", []):
        local_target = dest_dir / rel_file
        local_target.parent.mkdir(parents=True, exist_ok=True)

        if local_target.exists() and local_target.stat().st_size > 0:
            print(f"  [SKIP] {repo_id}/{rel_file} (already downloaded)")
        else:
            print(f"  [GET]  {repo_id}/{rel_file}")
            last_err: Exception | None = None
            for attempt in range(3):
                try:
                    cached_path = hf_hub_download(
                        repo_id=repo_id,
                        filename=rel_file,
                        repo_type="dataset",
                        local_dir=str(dest_dir),
                    )
                    local_target = Path(cached_path)
                    last_err = None
                    break
                except Exception as exc:
                    last_err = exc
                    time.sleep(2 ** (attempt + 1))
            if last_err is not None:
                print(f"  [ERR]  Failed {repo_id}/{rel_file}: {last_err}")
                continue

        size = local_target.stat().st_size
        checksum = sha256_file(local_target)
        downloaded_files.append({
            "filename": rel_file,
            "localPath": str(local_target.relative_to(ROOT)).replace("\\", "/"),
            "sizeBytes": size,
            "sha256": checksum,
        })

    return {
        "id": src["id"],
        "datasetName": src["datasetName"],
        "sourceUrl": src["sourceUrl"],
        "license": src["license"],
        "attribution": src["attribution"],
        "sourceType": src.get("sourceType", "OPEN_DATASET"),
        "shareAlike": bool(src.get("shareAlike", False)),
        "notes": src.get("notes", ""),
        "downloadedAt": datetime.now(timezone.utc).isoformat(),
        "files": downloaded_files,
        "status": "DOWNLOADED" if downloaded_files else "FAILED",
    }


def download_opentdb(src: dict[str, Any]) -> dict[str, Any]:
    dest_dir = RAW_DIR / "opentdb_api"
    dest_dir.mkdir(parents=True, exist_ok=True)
    out_file = dest_dir / "opentdb_questions.json"
    max_q = int(src.get("maxQuestions", 2500))

    if out_file.exists() and out_file.stat().st_size > 1000:
        print(f"  [SKIP] opentdb_questions.json (already downloaded)")
        data = json.loads(out_file.read_text(encoding="utf-8"))
        count = len(data)
    else:
        print(f"  [GET]  OpenTDB API (up to {max_q} multiple-choice questions)...")
        session = requests.Session()
        session.headers.update({"User-Agent": "LibraryHub-QuestionBank/1.0"})
        token = None
        try:
            tr = session.get("https://opentdb.com/api_token.php?command=request", timeout=15)
            if tr.status_code == 200:
                token = tr.json().get("token")
        except Exception:
            pass

        collected: list[dict[str, Any]] = []
        batch_num = 0
        # OpenTDB enforces ~1 request per 5 seconds rate limit
        while len(collected) < max_q and batch_num < 60:
            batch_num += 1
            params: dict[str, Any] = {"amount": 50, "type": "multiple"}
            if token:
                params["token"] = token
            try:
                resp = session.get("https://opentdb.com/api.php", params=params, timeout=20)
                if resp.status_code == 429:
                    time.sleep(6)
                    continue
                if resp.status_code != 200:
                    break
                payload = resp.json()
                rc = payload.get("response_code", -1)
                results = payload.get("results") or []
                if rc == 4 or (rc == 1 and not results):
                    # Token exhausted or no more questions
                    break
                if rc == 5:
                    time.sleep(6)
                    continue
                collected.extend(results)
                if batch_num % 10 == 0:
                    print(f"    Fetched {len(collected)} OpenTDB questions...")
                # Incremental checkpoint save
                out_file.write_text(json.dumps(collected, indent=2, ensure_ascii=False), encoding="utf-8")
                time.sleep(5.2)
            except Exception as exc:
                print(f"    OpenTDB warning on batch {batch_num}: {exc}")
                time.sleep(6)
                break

        out_file.write_text(json.dumps(collected, indent=2, ensure_ascii=False), encoding="utf-8")
        count = len(collected)
        print(f"  [DONE] Saved {count} OpenTDB questions.")

    return {
        "id": src["id"],
        "datasetName": src["datasetName"],
        "sourceUrl": src["sourceUrl"],
        "license": src["license"],
        "attribution": src["attribution"],
        "sourceType": src.get("sourceType", "OPEN_API"),
        "shareAlike": bool(src.get("shareAlike", False)),
        "notes": src.get("notes", ""),
        "downloadedAt": datetime.now(timezone.utc).isoformat(),
        "files": [{
            "filename": "opentdb_questions.json",
            "localPath": str(out_file.relative_to(ROOT)).replace("\\", "/"),
            "sizeBytes": out_file.stat().st_size if out_file.exists() else 0,
            "sha256": sha256_file(out_file) if out_file.exists() else "",
            "recordCount": count,
        }],
        "status": "DOWNLOADED" if count > 0 else "FAILED",
    }


def write_manifests(entries: list[dict[str, Any]]) -> None:
    MANIFESTS_DIR.mkdir(parents=True, exist_ok=True)
    generated_at = datetime.now(timezone.utc).isoformat()

    (MANIFESTS_DIR / "sources.json").write_text(
        json.dumps({"generatedAt": generated_at, "sources": entries}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    licenses = []
    for e in entries:
        licenses.append({
            "datasetName": e["datasetName"],
            "sourceUrl": e["sourceUrl"],
            "license": e["license"],
            "commercialUseAllowed": True,
            "shareAlikeRequired": e["shareAlike"],
            "attributionRequired": True,
            "attributionText": e["attribution"],
            "licenseStatus": "APPROVED",
        })
    (MANIFESTS_DIR / "licenses.json").write_text(
        json.dumps({"generatedAt": generated_at, "licenses": licenses}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    attr_lines = [
        "# Attribution & Commercial Licensing Notice",
        "",
        "This question bank consolidates multiple openly licensed educational and benchmark datasets.",
        "When redistributing or serving questions in CODE-A-NOVA's Library Management System, retain the following attributions:",
        "",
    ]
    for e in entries:
        sa = " (ShareAlike applies to redistributed derivatives)" if e["shareAlike"] else ""
        attr_lines.append(f"## {e['datasetName']}")
        attr_lines.append(f"- **License**: `{e['license']}`{sa}")
        attr_lines.append(f"- **Source**: {e['sourceUrl']}")
        attr_lines.append(f"- **Attribution**: {e['attribution']}")
        attr_lines.append("")

    (MANIFESTS_DIR / "attribution.md").write_text("\n".join(attr_lines), encoding="utf-8")


def main() -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    registry = json.loads((CONFIG_DIR / "source-registry.json").read_text(encoding="utf-8"))
    accepted = registry.get("acceptedSources", [])
    skip_opentdb = "--skip-opentdb" in sys.argv

    entries: list[dict[str, Any]] = []
    for src in accepted:
        print(f"\n=== Processing source: {src['id']} ({src['license']}) ===")
        if src["type"] == "huggingface":
            entries.append(download_hf_source(src))
        elif src["type"] == "opentdb":
            if skip_opentdb:
                print("  [SKIP] OpenTDB skipped by flag.")
                continue
            entries.append(download_opentdb(src))

    write_manifests(entries)
    print(f"\nFinished downloads. Manifests written to {MANIFESTS_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
