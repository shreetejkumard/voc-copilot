# Voice of Customer Copilot (VoC) 💳⚡

> **"This is the most Product Manager project on this list, because this is a real workflow that you do on day 1 of your product manager job."**  
> _Turning messy, unstructured feedback from Play Store reviews, support tickets, and community forums into ranked pain points, verifiable customer quotes, churn signals, and evidence-backed roadmap recommendations._

[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![Gemini 2.0 Flash](https://img.shields.io/badge/LLM-Gemini%202.0%20Flash-4285F4.svg)](https://ai.google.dev/)
[![Citation Pass Rate](https://img.shields.io/badge/Citations-100%25%20Verbatim-34A853.svg)](#1-verbatim-citation-audit)
[![Batch Pipeline](https://img.shields.io/badge/Pipeline-On--Demand%20Sync-blueviolet.svg)](#-dual-execution-architecture-live-serverless--batch-pipeline)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed-Vercel-black.svg)](https://vercel.com)

---

## 📌 Why This Exists

In a real product management job, customer feedback doesn't arrive in clean spreadsheets:

- It pours in from **Play Store reviews, customer support tickets, sales calls, user interviews, and WhatsApp screenshots**.
- The Product Manager's core responsibility is to **turn messy, qualitative chaos into prioritized product decisions**.

Most AI portfolio projects build basic "summarizers". A generic summarizer says:

> _"Users are unhappy with payments."_

**A real Product Manager asks:**

> _"Based on what? How many users? What exact words did they use? What is the churn rate? What is the risk and North Star metric?"_

This **Voice of Customer Copilot** is built to answer those exact questions with mathematical rigor and zero fabricated citations.

---

## ⚖️ The APM Standard: Bad Output vs. Good Output

| Dimension              | The Naive "Bad" Output ❌                                | The Grounded "Good" Output (Our Copilot) ✅                                                                                                                                               |
| :--------------------- | :------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Headline**           | _"Users are unhappy with payments and server timeouts."_ | **Theme #2**: _"Bank Timeouts & Delayed Refunds"_                                                                                                                                         |
| **Quantification**     | _"Many users complained about failed payments."_         | **68 reviews (3.31% of dataset)**, with a **100.0% active churn rate** (68/68 users cite uninstalling or switching to competitor QR).                                                     |
| **Root Cause**         | _"Payment gateway issues."_                              | Specific systemic failure: **SBI and HDFC peak-hour server timeouts** where money is debited but takes >7 business days to refund.                                                        |
| **Verbatim Citations** | None (or hallucinated paraphrases).                      | **100% Verbatim & Traceable**: `[rd_1108]`: _"UPI App transaction failed due to bank server timeout with SBI. My ₹1200 has been stuck for over a week... Switched to Paytm soundbox QR."_ |
| **Roadmap Proposal**   | _"Make payments more reliable."_                         | **Initiative**: _"Smart Bank Routing & Automated Real-Time Refund Tracking"_                                                                                                              |
| **North Star KPI**     | _"Improve user satisfaction (CSAT)."_                    | **Measurable Metric**: Reduce bank-timeout failure rates by **30%** and automate **80% of stuck refunds within T+1 day** over 90 days.                                                    |
| **Eng Alignment**      | AI-guessed effort scores without eng input.              | **Explicit Trade-off + Engineering Discovery Questions**: Concrete technical questions to align with engineering before scoping effort.                                                   |

---

## 🖥️ The 3-Screen SaaS Workflow: Upload → Analyze → Executive Dashboard

1. **Screen 1: Upload & Ingestion**
   - **File Upload Dropzone:** Drag & drop `.csv` or `.txt` customer feedback files (UTF-8 reviews, support logs, or transcripts).
   - **Paste Mode & Indian Product Presets:** Instant testing across **Swiggy / Zomato** (Food Delivery), **Meesho** (E-Commerce), **Urban Company** (Home Services), and **UPI Payments** (Fintech).
   - **6,000-Review Benchmark Demo:** Downloadable `sample_customer_reviews.csv` and a 1-click **Open Benchmark Demo** powered by pre-computed HDBSCAN + Gemini analysis (`data_bundle.js`).

2. **Screen 2: 5-Stage Processing Pipeline**
   - Step 1: Normalize & deduplicate
   - Step 2: Language & nuance tagging (English, Hinglish, Hindi)
   - Step 3: Theme clustering
   - Step 4: Verbatim quote audit (exact substring verification)
   - Step 5: Roadmap synthesis & engineering triage questions

3. **Screen 3: 4-Tab PM Dashboard + Eval & Flywheel Drawer**
   - **KPI Strip & Live Model Telemetry:** Reviews analyzed, pain point clusters, active churn risk %, verbatim pass rate %, model used, latency, and active few-shot count.
   - **Tab 1 — Pain Points:** Searchable themes with **Channel** (`Play Store Review`, `Community Forum`) and **Language** (`english`, `hinglish`) filters, expandable verbatim quotes, clickable `[review_id]` verification toasts, and an isolated HDBSCAN outlier noise bucket.
   - **Tab 2 — Strategic Roadmap:** Prioritized initiatives with real counts, 90-day North Star metrics, engineering trade-offs, **Engineering Discovery Questions**, and 1-click **Export PRD / Linear Spec** (`.md`), plus **Export CSV** and **Export JSON**.
   - **Tab 3 — Ask VoC Copilot (`api/ask.js`):** Grounded Q&A chat answering follow-up questions exclusively from customer reviews with clickable `[review_id]` citations and suggested follow-up prompts.
   - **Tab 4 — Competitor Switching:** Tracks competitors cited by churning users (e.g., Paytm, PhonePe) with mention counts, context, and review citations.
   - **AI Evals & Guardrails Drawer + HITL Few-Shot Flywheel:** Surfaces automated eval results (`evals/`) alongside a **Human-in-the-Loop (HITL) Few-Shot Flywheel**—letting PMs **👍 Approve Few-Shot**, **✏️ Calibrate**, or **👎 Log Anti-Pattern** on any card and inject those standards into future Gemini prompts (`api/analyze.js`, `scripts/name_themes.py`, `scripts/recommend.py`, and `data/golden_examples.json`).

---

## 🔄 Dual-Execution Architecture: Live Serverless + Batch Pipeline

- **Interactive Live Inference (Vercel Serverless Functions):**
  - `POST /api/analyze` (`api/analyze.js`) runs `gemini-2.0-flash` on custom user uploads/pastes (sampling up to 50 reviews for low-latency serverless execution), injects PM-curated few-shot examples, detects competitors, and runs live verbatim substring verification before returning JSON.
  - `POST /api/ask` (`api/ask.js`) answers PM follow-up questions grounded in the analyzed themes and citations.
- **On-Demand Benchmark Refresh Pipeline (GitHub Actions — [`.github/workflows/daily_sync.yml`](.github/workflows/daily_sync.yml)):**
  - Manual workflow (`workflow_dispatch`) to optionally refresh the 6,000-review benchmark dataset (`data_bundle.js`) using HDBSCAN + Gemini:

```
┌─────────────────────────────────────────────────────────────┐
│        ON-DEMAND BENCHMARK PIPELINE (workflow_dispatch)     │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 1. PULL: Ingest Play Store & community reviews              │
│ 2. CLEAN: Deduplicate, strip noise, tag Hinglish/Hindi      │
│ 3. CLUSTER: Compute embeddings & HDBSCAN density clusters   │
│ 4. SYNTHESIZE: Gemini names themes (calibrated via golden_examples.json) │
│ 5. CHURN: Score attrition intensity & compute dual rankings │
│ 6. EVALUATE: Assert 100% verbatim citation pass rate        │
│ 7. DEPLOY: Commit fresh data_bundle.js -> auto-updates Vercel │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔬 Evaluation Results & Safety Guardrails (`evals/`)

### 1. Verbatim Citation Audit (`evals/citation_check.py`)

- **Metric:** Verbatim Substring Matching against ground-truth raw review texts.
- **Pass Rate:** **100.0%** (47 out of 47 quotes and citations verified with 0 failures).
- **Target:** 100% (Guarantees zero hallucinated quotes presented to product leadership).

### 2. Failure Mode & Edge Case Stress Tests (`evals/failure_mode_tests.py`)

| Test ID     | Edge Case                                                              | Observed System Behavior                                                                       | Verdict    |
| :---------- | :--------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- | :--------- |
| **`FM_01`** | **Sarcasm Handling** (_"Great, another failed payment! Thanks..."_)    | Caught customer friction despite positive surface words ("Great", "Thanks").                   | **`PASS`** |
| **`FM_02`** | **Hinglish Processing** (_"Bhai paise kat gaye dost ko nahi mile..."_) | Correctly tagged as `hinglish` and extracted churn triggers (`paise kat gaye`, `uninstalled`). | **`PASS`** |
| **`FM_03`** | **Duplicate Bot Spam**                                                 | Normalized hashing purged 100% of duplicate promotional bot clones.                            | **`PASS`** |
| **`FM_04`** | **Tiny Cluster Guardrail**                                             | Automatically attached `Low Confidence (< 35 reviews)` badge to avoid over-indexing.           | **`PASS`** |

### 3. Google Sheets Export Portfolio Tabs (`evals/export_all_sheets.py`)

Pre-formatted CSVs located in `evals/results/google_sheets_export/`:

- `tab1_data_cleaning.csv` (Funnel metrics)
- `tab2_citation_check.csv` (100% citation audit)
- `tab3_theme_accuracy.csv` (Human benchmark comparison)
- `tab4_failure_modes.csv` (Edge case test scorecard)
- `tab5_fixes_and_roadmap.csv` (Roadmap proposals with metrics and trade-offs)

---

## 🎯 3 Evidence-Backed Roadmap Recommendations (Benchmark)

### 1. Smart Bank Routing & Automated Real-Time Refund Tracking (Priority: P0)

- **Target Theme:** `theme_02` (Bank Timeouts & Delayed Refunds)
- **Data Justification:** Directly addresses 68 user reviews representing a **100.0% churn rate**, where users permanently switch to competitor soundboxes due to locked funds exceeding 7 days during SBI/HDFC server downtime.
- **North Star Metric:** Reduce bank-timeout failure rates by **30%** and automate **80% of stuck refunds to clear within T+1 day** over 90 days.
- **Engineering Risk & Trade-off:** Heavy reliance on partner bank API uptime and webhook responsiveness for real-time reconciliation.
- **Verified Review Citations:** `rd_1108`, `rd_0975`, `rd_0758`

### 2. Real-Time Payment Failure Fallback & Instant Provisional Reversal (Priority: P0)

- **Target Theme:** `theme_04` (Merchant POS Payment Failures)
- **Data Justification:** Accounts for 41 reviews with a **100.0% active churn rate** where users immediately uninstalled after facing public embarrassment at grocery counters when money was debited but showed "Processing".
- **North Star Metric:** Reduce merchant payment failure dispute escalations by **50%** and decrease delayed-refund churn from 100% to under 15% within 90 days.
- **Engineering Risk & Trade-off:** Automated provisional refunds introduce short-term financial ledger reconciliation and fraud risk.
- **Verified Review Citations:** `rd_0672`, `rd_1539`, `rd_1645`

### 3. Intelligent Gateway Routing & Automated UPI Lite Health Recovery (Priority: P1)

- **Target Theme:** `theme_10` (Persistent UPI Payment and Server Errors)
- **Data Justification:** Largest operational bottleneck representing **1,146 reviews (55.8% of feedback)** and 83 churn flags, citing repetitive "Issuer bank unavailable" errors and failed UPI Lite transactions.
- **North Star Metric:** Reduce transaction failure support tickets by **40%** and achieve automatic reversal within 1 hour for **95% of cases**.
- **Engineering Risk & Trade-off:** Multi-bank health telemetry may introduce slight handshake latency (~100ms) during peak evening traffic.
- **Verified Review Citations:** `gp_880f2583...`, `gp_bdc9e4fd...`, `gp_b581f92f...`

---
