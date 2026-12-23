# Centralized Government Exam MCQ Question Bank — Final Summary

Generated: `2026-12-23T05:47:21.799153+00:00`

## Core Metrics

| Metric | Value |
|---|---|
| Datasets discovered | 237 |
| Accepted & downloaded datasets | 8 |
| Rejected datasets | 10 |
| Original extracted questions | 197,735 |
| Total processed questions | 197,735 |
| Exact duplicates removed | 15,765 |
| Near duplicates removed | 18,237 |
| Conflicting answer keys quarantined | 11,100 |
| Total quarantined records | 13,706 |
| **Unique valid questions (Master Bank)** | **150,027** |
| Deterministically verified answers | 12 |
| Questions requiring review | 150,027 |
| English questions | 134,742 |
| Hindi questions | 29,037 |
| Bilingual (EN+HI) questions | 13,752 |
| Missing explanations | 69,495 |
| Missing translations | 136,275 |

## Storage Requirements

| Artifact | Size |
|---|---|
| `master/master_questions.jsonl` | 294.72 MB |
| `master/master_questions.csv` | 177.17 MB |
| `master/master_questions.parquet` | 49.77 MB |
| **Total Master Exports** | **521.66 MB** |

## Dataset Distribution

| Dataset | Questions |
|---|---|
| DeepMind AQuA-RAT | 72,225 |
| AI4Bharat MILU-1.5 (English & Hindi) | 29,286 |
| CohereLabs Global-MMLU (EN & HI) | 13,713 |
| TAU CommonsenseQA | 10,806 |
| AI2 QASC | 8,252 |
| AI2 ARC (Easy & Challenge) | 7,733 |
| TIGER-Lab MMLU-Pro | 6,591 |
| CAIS MMLU | 1,421 |

## License Distribution

| License | Questions |
|---|---|
| Apache-2.0 | 85,938 |
| CC-BY-4.0 | 37,538 |
| MIT | 18,818 |
| CC-BY-SA-4.0 | 7,733 |

## Subject Distribution

| Subject | Questions |
|---|---|
| Quantitative Aptitude | 74,806 |
| Physics | 22,603 |
| General Knowledge | 15,836 |
| Logical Reasoning | 12,243 |
| Biology | 4,425 |
| Indian Economy | 3,320 |
| Indian Constitution | 2,922 |
| Chemistry | 2,544 |
| General Awareness | 2,137 |
| Indian History | 1,936 |
| World Geography | 1,791 |
| Computer Awareness | 1,697 |
| Banking Awareness | 1,395 |
| Indian Polity | 1,276 |
| English Language | 516 |
| Hindi Language | 450 |
| Environmental Science | 69 |
| Uttar Pradesh General Knowledge | 47 |
| Indian Geography | 14 |

## Exam Coverage (Syllabus-Mapped)

| Exam Code | Eligible Questions |
|---|---|
| SSC_CGL | 148,277 |
| UPSC_CSE_PRELIMS | 146,582 |
| SSC_CHSL | 146,459 |
| RRB_NTPC | 145,999 |
| CAPF | 144,818 |
| SSC_CPO | 144,763 |
| UPPSC_PCS | 144,307 |
| BIHAR_PCS | 143,874 |
| SSC_GD | 138,853 |
| SSC_MTS | 138,522 |
| AGNIVEER | 134,879 |
| RRB_GROUP_D | 134,859 |
| UPSSSC_PET | 129,315 |
| CDS | 127,670 |
| NDA | 126,059 |
| CTET | 124,681 |
| RRB_ALP | 118,822 |
| RRB_TECH | 118,822 |
| UP_POLICE_CONSTABLE | 111,838 |
| DELHI_POLICE | 110,234 |
| UP_POLICE_SI | 109,903 |
| AFCAT | 109,054 |
| IBPS_CLERK | 96,153 |
| IBPS_PO | 96,153 |
| RBI_ASSISTANT | 96,153 |
| SBI_PO | 96,153 |
| IBPS_RRB | 93,272 |
| SBI_CLERK | 92,822 |
| UPTET | 79,136 |
| STATE_TET | 75,862 |
| SSC_STENO | 67,111 |
| UPSSSC_JA | 32,667 |
| STATE_PSC | 25,865 |

## Quarantine Breakdown

| Reason | Count |
|---|---|
| CONFLICTING_ANSWER_KEY_NEAR_DUPLICATE | 11,076 |
| DUPLICATE_OPTIONS | 2,575 |
| CONFLICTING_ANSWER_KEY_EXACT_DUPLICATE | 24 |
| MISSING_DIAGRAM_OR_IMAGE_ASSET | 12 |
| QUESTION_TOO_SHORT | 10 |
| EMPTY_OPTION_TEXT | 7 |
| MATH_ANSWER_MISMATCH | 2 |

## Rejected Sources Summary

| Source | License | Reason |
|---|---|---|
| `bharatgenai/ParamBench` | Non-commercial research and evaluation | Dataset card explicitly restricts use to non-commercial research and evaluation; ineligible for commercial SaaS platform. |
| `ai4bharat/MILU` | CC-BY-4.0 | Gated Hugging Face dataset requiring interactive user login and terms acceptance. Superseded by accessible ungated ai4bharat/MILU-1.5 (CC-BY-4.0). |
| `allenai/sciq` | cc-by-nc-3.0 | Non-Commercial (NC) license explicitly prohibits commercial SaaS reuse. |
| `allenai/openbookqa` | unknown | License metadata on Hugging Face is 'unknown'; excluded under strict commercial provenance policy. |
| `UBC-ViL/BlackSwanSuite-MCQ` | cc-by-nc-sa-4.0 | Non-Commercial ShareAlike (NC-SA) license prohibits commercial reuse. |
| `adalat-ai/indian-legal-exam-benchmark` | mit | Gated dataset requiring Hugging Face authentication; blocked without user credentials. |
| `data.gov.in` | GODL-India (varies by dataset) | No standardized machine-readable MCQ question bank dataset verified for bulk exam-question extraction; individual datasets must be audited separately. |
| `upsc.gov.in` | Government website copyright / unclear commercial redistribution | Publicly available exam PDFs do not carry an explicit commercial redistribution license for question banks; excluded pending legal clearance. |
| `ssc.gov.in` | Government website copyright / unclear commercial redistribution | No openly licensed bulk MCQ feed; portal content is not assumed commercially redistributable. |
| `FreedomIntelligence/MMLU_Hindi` | mit (auto-translated, unverified provenance) | Excluded in favor of CohereLabs/Global-MMLU (Apache-2.0) Hindi split which provides higher cultural verification and cleaner parquet schema. |
