#!/usr/bin/env python3
"""
mongodb_import.py
Reusable, idempotent MongoDB batch importer for master_questions.jsonl.

Safety:
- Defaults to DRY RUN (--dry-run).
- Requires explicit --execute AND MONGO_URI environment variable to write.
- Uses a dedicated collection (default: qb_questions) and NEVER touches
  existing Library Management System collections.
- Creates recommended indexes when executing.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "master" / "master_questions.jsonl"


def ensure_indexes(col: Any) -> None:
    from pymongo import ASCENDING

    col.create_index([("questionId", ASCENDING)], unique=True, name="uniq_questionId")
    col.create_index([("normalizedHash", ASCENDING)], unique=True, name="uniq_normalizedHash")
    col.create_index([("subject", ASCENDING), ("topic", ASCENDING)], name="idx_subject_topic")
    col.create_index([("examTags", ASCENDING)], name="idx_examTags")
    col.create_index([("difficulty", ASCENDING)], name="idx_difficulty")
    col.create_index([("availableLanguages", ASCENDING)], name="idx_availableLanguages")
    col.create_index(
        [("verification.reviewStatus", ASCENDING), ("status", ASCENDING)],
        name="idx_review_status",
    )


def run_import(input_path: Path, collection_name: str, batch_size: int, execute: bool) -> int:
    if not input_path.exists():
        print(f"ERROR: Input file not found: {input_path}", file=sys.stderr)
        return 1

    if not execute:
        count = 0
        with input_path.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                rec = json.loads(line)
                if not rec.get("questionId") or not rec.get("normalizedHash"):
                    print(f"WARN: Missing required key at line {count + 1}")
                count += 1
        print(f"DRY RUN OK: Validated {count:,} JSONL records for collection '{collection_name}'.")
        print("Re-run with --execute and MONGO_URI env var set to perform actual upsert.")
        return 0

    mongo_uri = os.environ.get("MONGO_URI")
    if not mongo_uri:
        print("ERROR: MONGO_URI environment variable is required when using --execute.", file=sys.stderr)
        return 1

    from pymongo import MongoClient, UpdateOne

    client = MongoClient(mongo_uri)
    db_name = os.environ.get("MONGO_DB_NAME")
    db = client[db_name] if db_name else client.get_default_database()
    if db is None:
        print("ERROR: Provide database name in MONGO_URI or MONGO_DB_NAME.", file=sys.stderr)
        return 1

    col = db[collection_name]
    ensure_indexes(col)

    ops: list[Any] = []
    processed = 0
    upserted = 0
    modified = 0

    with input_path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            doc = json.loads(line)
            ops.append(UpdateOne({"questionId": doc["questionId"]}, {"$set": doc}, upsert=True))
            if len(ops) >= batch_size:
                res = col.bulk_write(ops, ordered=False)
                upserted += res.upserted_count
                modified += res.modified_count
                processed += len(ops)
                ops.clear()
                print(f"  Processed {processed:,} records...")

    if ops:
        res = col.bulk_write(ops, ordered=False)
        upserted += res.upserted_count
        modified += res.modified_count
        processed += len(ops)

    client.close()
    print(f"IMPORT COMPLETE: processed={processed:,}, upserted={upserted:,}, modified={modified:,}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Batch upsert master_questions.jsonl into MongoDB.")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--collection", default="qb_questions")
    parser.add_argument("--batch-size", type=int, default=1000)
    parser.add_argument("--execute", action="store_true", help="Actually write to MongoDB (default is dry-run).")
    args = parser.parse_args()
    return run_import(args.input, args.collection, args.batch_size, args.execute)


if __name__ == "__main__":
    sys.exit(main())
