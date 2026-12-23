# Dataset Discovery Report

Generated: `2026-12-23T05:43:38.573809+00:00`

- **Hugging Face datasets inspected**: 232
- **GitHub repositories found**: 4
- **OpenTDB API inspected**: True

## Accepted Sources for Commercial SaaS Question Bank

| Dataset | License | Source URL | Notes |
|---|---|---|---|
| `AI4Bharat MILU-1.5 (English & Hindi)` | CC-BY-4.0 | https://huggingface.co/datasets/ai4bharat/MILU-1.5 | Multi-task Indic Language Understanding Benchmark covering Indian national and state competitive exams in English and Hindi. |
| `DeepMind AQuA-RAT` | Apache-2.0 | https://huggingface.co/datasets/deepmind/aqua_rat | Algebraic and Quantitative Aptitude MCQs with step-by-step rationales (explanations). |
| `CohereLabs Global-MMLU (EN & HI)` | Apache-2.0 | https://huggingface.co/datasets/CohereLabs/Global-MMLU | Multilingual culturally-verified MMLU benchmark in English and Hindi across 57 subjects. |
| `CAIS MMLU` | MIT | https://huggingface.co/datasets/cais/mmlu | 57 academic and professional subjects; deduplicated against Global-MMLU during pipeline. |
| `TIGER-Lab MMLU-Pro` | MIT | https://huggingface.co/datasets/TIGER-Lab/MMLU-Pro | Challenging multi-subject reasoning and knowledge MCQs (up to 10 options normalized cleanly). |
| `AI2 QASC` | CC-BY-4.0 | https://huggingface.co/datasets/allenai/qasc | Elementary and middle-school science MCQs with 8 choices and combined fact explanations. |
| `TAU CommonsenseQA` | MIT | https://huggingface.co/datasets/tau/commonsense_qa | 5-option verbal reasoning and commonsense knowledge MCQs. |
| `AI2 ARC (Easy & Challenge)` | CC-BY-SA-4.0 | https://huggingface.co/datasets/allenai/ai2_arc | Grade-school science MCQs. ShareAlike (CC BY-SA 4.0) applies to distributed modifications of these records. |

## Rejected / Blocked Sources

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
