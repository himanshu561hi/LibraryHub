# LibraryHub Exam Preparation v1.0 — Production Deployment Guide

Generated: `2026-12-23`  
Status: **RELEASE PREPARED — DO NOT EXECUTE PRODUCTION DEPLOYMENT WITHOUT EXPLICIT OWNER APPROVAL**

---

## 1. Architecture & Actual Deployment Targets

- **Frontend:** Netlify (`netlify.toml`, base `frontend`, publish `dist`, `npm run build`)
- **Backend:** Vercel Serverless (`backend/vercel.json`, entry `api/index.js`, cron `/api/v1/jobs/auto-checkout`)
- **Database:** MongoDB Atlas (existing production database — **separate from `LibraryHub_ExamPrep_Staging`**)
- **Feature Scope:** Internal LibraryHub student feature (no external API, no API keys, no separate auth or tenancy)
- **Canonical Release File:** `question-bank/release/LIBRARYHUB_EXAM_PREP_V1_RELEASE.jsonl` (`4.03 MB`, **`2,016`** records)
- **SHA-256 Checksum:** `bceb3079de5565eb07c63fe0fdf324bc4b8ada024e9b7d7f3771004f25d03b73`

---

## 2. Pre-Deployment Backup & Storage Check

1. Create an **on-demand MongoDB Atlas Snapshot** (or `mongodump`) of the production database before any write.
2. Confirm available Atlas storage exceeds **`20 MB`** (the `2,016` release records require ~`4 MB` data + ~`5 MB` indexes).
3. Verify the release file checksum before importing:
   ```powershell
   Get-FileHash "question-bank/release/LIBRARYHUB_EXAM_PREP_V1_RELEASE.jsonl" -Algorithm SHA256
   ```
   Expected: `bceb3079de5565eb07c63fe0fdf324bc4b8ada024e9b7d7f3771004f25d03b73`

---

## 3. Environment Configuration Checklist

- **Backend (Vercel):**
  - Keep existing `MONGODB_URI`, `JWT_SECRET`, `COOKIE_NAME`, Google OAuth & SMTP variables unchanged.
  - Ensure `MONGODB_DB_NAME` is **NOT** set to `LibraryHub_ExamPrep_Staging` in production.
- **Frontend (Netlify):**
  - `VITE_API_BASE_URL` remains `https://library-hub-amber.vercel.app/api/v1` (from `netlify.toml`).
- **Feature Flag:**
  - `SiteSetting` key `exam_prep_enabled` defaults to **`false`** (hidden from all students on initial deploy).

---

## 4. Safe Deployment Order

### Step A — Deploy Code with Feature Disabled
1. Merge the release branch to `main`.
2. Let **Vercel** deploy `backend/` and **Netlify** build `frontend/` (`npm run build`).
3. Verify existing LibraryHub smoke checks:
   - `GET /api/v1/health` → `200 OK`
   - Student login, attendance, membership, and billing dashboards work normally.
   - Confirm **Exam Preparation** tab is **hidden** from students (`exam_prep_enabled = false`).

### Step B — Authorized Production Import (ONLY After Explicit Approval)
1. Dry-run validate the exact release export:
   ```bash
   node backend/src/scripts/importQuestionBank.js --file question-bank/release/LIBRARYHUB_EXAM_PREP_V1_RELEASE.jsonl --dry-run
   ```
2. Import **only** the `2,016` release questions (never the offline `150,860` archive) using a separate explicitly approved production command, then seed the `19` `Exam` documents.
3. Keep `lifecycleStatus` verified and run `importQuestionBank.js` a second time to verify idempotency (`inserted: 0`).

### Step C — Admin Smoke Check & Visibility Activation
1. Sign in as `super_admin` → **Admin Console → Question Bank**.
2. Confirm counts: **`2,016` questions** (`Quantitative Aptitude: 1,100`, `Logical Reasoning: 629`, `Computer Awareness: 287`; `easy: 576`, `medium: 1,020`, `hard: 420`).
3. When ready for release, click **Enable for Students** (sets `exam_prep_enabled = true` and records `AuditLog`).

---

## 5. Immediate Rollback Procedure

1. **Instant Feature Kill-Switch (< 5 seconds):**
   - In Admin **Question Bank**, click **Hide from Students** (sets `exam_prep_enabled = false`).
   - All student quiz endpoints immediately return `403 EXAM_PREP_DISABLED`. Ordinary LibraryHub features continue unaffected.
2. **Code Rollback:**
   - Roll back the deployment in **Vercel** and **Netlify** to the previous known-good deployment ID.
3. **Database Safety:**
   - Do **NOT** drop `PracticeSession`, `ExamAttempt`, or `QuestionVersion` collections so historical records remain intact.
   - If necessary, restore the pre-deployment Atlas Snapshot.
