#!/usr/bin/env python3
"""
normalize_questions.py
Shared text, option, answer, and schema normalization helpers for the
centralized government exam MCQ question bank.

Preserves mathematical symbols, equations, meaningful punctuation, and
Hindi Devanagari Unicode (NFC normalized). Strips unwanted HTML and invisible
control characters.
"""

from __future__ import annotations

import hashlib
import html
import re
import unicodedata
from typing import Any

from bs4 import BeautifulSoup

OPTION_LABELS = list("ABCDEFGHIJ")

INVISIBLE_CHARS_RE = re.compile(
    r"[\u200b\u200c\u200d\u200e\u200f\u202a-\u202e\u2060\ufeff\x00-\x08\x0b\x0c\x0e-\x1f\x7f]"
)
WHITESPACE_RE = re.compile(r"[ \t\r\f\v]+")
NEWLINES_RE = re.compile(r"\n{3,}")
LEADING_QNUM_RE = re.compile(
    r"^(?:Q(?:uestion)?\s*\.?\s*\d+\s*[\.\):\-]\s*|प्र(?:\.|श्न)?\s*\d+\s*[\.\):\-]\s*|\d+\s*[\.\)]\s+(?=[A-Za-z\u0900-\u097F]))",
    re.IGNORECASE,
)
OPTION_PREFIX_RE = re.compile(r"^\s*(?:\([a-fA-F1-6]\)|[a-fA-F1-6][\.\)])\s+")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
HTML_TAG_RE = re.compile(r"<[a-zA-Z!/][^>]*>")


def clean_text(value: Any, strip_question_number: bool = False, strip_option_prefix: bool = False) -> str | None:
    if value is None:
        return None
    text = str(value)
    if not text.strip():
        return None

    # Decode HTML entities (twice for double-encoded sources like OpenTDB)
    text = html.unescape(text)
    if "&amp;" in text or "&quot;" in text or "&#" in text:
        text = html.unescape(text)

    # Strip HTML tags only when markup is present, preserving literal '<' math comparisons
    if HTML_TAG_RE.search(text):
        soup = BeautifulSoup(text, "lxml")
        text = soup.get_text(separator=" ")

    # Normalize Unicode to NFC (safe for Hindi Devanagari matras)
    text = unicodedata.normalize("NFC", text)
    # Remove invisible / control chars (keep \n for multi-line passages)
    text = INVISIBLE_CHARS_RE.sub("", text)
    # Normalize non-breaking spaces and other Unicode spaces
    text = text.replace("\u00a0", " ")
    text = WHITESPACE_RE.sub(" ", text)
    text = NEWLINES_RE.sub("\n\n", text)
    text = text.strip()

    if strip_question_number:
        text = LEADING_QNUM_RE.sub("", text).strip()
    if strip_option_prefix:
        text = OPTION_PREFIX_RE.sub("", text).strip()

    return text if text else None


def detect_language(text: str | None) -> str:
    if not text:
        return "en"
    dev_chars = len(DEVANAGARI_RE.findall(text))
    alpha_chars = sum(1 for c in text if c.isalpha())
    if alpha_chars == 0:
        return "en"
    return "hi" if (dev_chars / alpha_chars) >= 0.25 else "en"


def normalize_for_hash(text: str | None) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFKC", text).lower()
    s = INVISIBLE_CHARS_RE.sub("", s)
    # Remove common punctuation for hash stability, keep math operators & digits & Devanagari
    s = re.sub(r"[\s\"'`,.;:!?()\[\]{}]+", " ", s)
    return s.strip()


def compute_normalized_hash(question_text: str, option_texts: list[str]) -> str:
    """
    Order-independent SHA-256 fingerprint combining normalized question text
    and sorted normalized option texts so distinct numeric questions don't collide.
    """
    q_norm = normalize_for_hash(question_text)
    opts_norm = sorted(normalize_for_hash(o) for o in option_texts if o)
    payload = f"{q_norm}||{'|'.join(opts_norm)}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def compute_question_id(source_name: str, original_id: str | None, normalized_hash: str) -> str:
    """Deterministic unique question ID."""
    seed = f"{source_name}:{original_id or ''}:{normalized_hash}"
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:16]
    slug = re.sub(r"[^a-z0-9]+", "_", source_name.lower()).strip("_")[:20] or "src"
    return f"qb_{slug}_{digest}"


def resolve_correct_option_label(raw_answer: Any, options: list[dict[str, Any]], index_base: int | None = None) -> str | None:
    """
    Resolve correct answer from:
    - 0-based or 1-based integer/numeric string
    - Letter A..F (or a..f)
    - Option text exact/case-insensitive match
    """
    if raw_answer is None:
        return None
    valid_ids = [opt["id"] for opt in options]
    if not valid_ids:
        return None

    ans_str = clean_text(raw_answer)
    if ans_str is None:
        return None

    # 1. Direct letter match
    upper = ans_str.strip("().").upper()
    if upper in valid_ids:
        return upper

    # 2. Numeric index match
    if re.fullmatch(r"\d+", upper):
        num = int(upper)
        if index_base == 0 and 0 <= num < len(valid_ids):
            return valid_ids[num]
        if index_base == 1 and 1 <= num <= len(valid_ids):
            return valid_ids[num - 1]
        if index_base is None:
            if 0 <= num < len(valid_ids):
                return valid_ids[num]
            if 1 <= num <= len(valid_ids):
                return valid_ids[num - 1]

    # 3. Match by option text (en or hi)
    ans_norm = normalize_for_hash(ans_str)
    for opt in options:
        for lang in ("en", "hi"):
            val = opt.get(lang)
            if val and normalize_for_hash(val) == ans_norm:
                return opt["id"]

    return None


def build_standard_question(
    *,
    question_en: str | None = None,
    question_hi: str | None = None,
    options: list[dict[str, str | None]],
    correct_option: str | None,
    explanation_en: str | None = None,
    explanation_hi: str | None = None,
    subject: str | None = None,
    topic: str | None = None,
    subtopic: str | None = None,
    difficulty: str | None = None,
    exam_tags: list[str] | None = None,
    marks: int | float = 1,
    source_dataset_name: str,
    source_url: str,
    original_question_id: str | None = None,
    license_name: str,
    attribution: str,
    source_type: str = "OPEN_DATASET",
    exam_name: str | None = None,
    exam_year: int | None = None,
    is_previous_year_question: bool = False,
    answer_status: str = "SOURCE_PROVIDED",
    translation_status: str = "NOT_VERIFIED",
    license_status: str = "APPROVED",
    review_status: str = "PENDING",
    extra_meta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    q_en = clean_text(question_en, strip_question_number=True)
    q_hi = clean_text(question_hi, strip_question_number=True)
    exp_en = clean_text(explanation_en)
    exp_hi = clean_text(explanation_hi)

    avail_langs: list[str] = []
    if q_en:
        avail_langs.append("en")
    if q_hi:
        avail_langs.append("hi")

    cleaned_options: list[dict[str, Any]] = []
    opt_hash_texts: list[str] = []
    for idx, opt in enumerate(options):
        oid = opt.get("id") or (OPTION_LABELS[idx] if idx < len(OPTION_LABELS) else f"OPT{idx+1}")
        oen = clean_text(opt.get("en"), strip_option_prefix=True)
        ohi = clean_text(opt.get("hi"), strip_option_prefix=True)
        cleaned_options.append({"id": str(oid).upper(), "en": oen, "hi": ohi})
        opt_hash_texts.append(oen or ohi or "")

    primary_q = q_en or q_hi or ""
    norm_hash = compute_normalized_hash(primary_q, opt_hash_texts)
    qid = compute_question_id(source_dataset_name, original_question_id, norm_hash)

    if difficulty:
        dlow = str(difficulty).strip().lower()
        if dlow in {"easy", "medium", "hard"}:
            difficulty = dlow
        elif dlow in {"beginner", "low", "basic"}:
            difficulty = "easy"
        elif dlow in {"intermediate", "moderate"}:
            difficulty = "medium"
        elif dlow in {"difficult", "advanced", "high", "challenging"}:
            difficulty = "hard"
        else:
            difficulty = None

    record: dict[str, Any] = {
        "questionId": qid,
        "questionType": "MCQ",
        "examTags": sorted(set(exam_tags or [])),
        "subject": subject,
        "topic": topic,
        "subtopic": subtopic,
        "difficulty": difficulty,
        "availableLanguages": avail_langs,
        "question": {
            "en": q_en,
            "hi": q_hi,
        },
        "options": cleaned_options,
        "correctOption": str(correct_option).upper() if correct_option else None,
        "explanation": {
            "en": exp_en,
            "hi": exp_hi,
        },
        "marks": marks,
        "source": {
            "datasetName": source_dataset_name,
            "sourceUrl": source_url,
            "originalQuestionId": str(original_question_id) if original_question_id is not None else None,
            "license": license_name,
            "attribution": attribution,
            "sourceType": source_type,
            "examName": exam_name,
            "examYear": int(exam_year) if isinstance(exam_year, (int, float)) or (isinstance(exam_year, str) and exam_year.isdigit()) else None,
            "isPreviousYearQuestion": bool(is_previous_year_question),
        },
        "verification": {
            "answerStatus": answer_status,
            "translationStatus": translation_status,
            "licenseStatus": license_status,
            "reviewStatus": review_status,
        },
        "normalizedHash": norm_hash,
        "status": "DRAFT",
        "schemaVersion": 1,
    }
    if extra_meta:
        record["source"]["references"] = [extra_meta]
    return record
