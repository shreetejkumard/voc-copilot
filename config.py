"""
Configuration settings for Voice of Customer Copilot for UPI Payments (India).
Centralizes file paths, model configurations, data schemas, and churn detection heuristics.
"""

import json
import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Base project paths
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
SCRIPTS_DIR = BASE_DIR / "scripts"
EVALS_DIR = BASE_DIR / "evals"

# Ensure essential directories exist
DATA_DIR.mkdir(parents=True, exist_ok=True)

# Google Gemini API configuration
# Read from environment variables with sensible defaults
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_TEXT_MODEL = os.getenv("GEMINI_TEXT_MODEL", "gemini-3.5-flash-lite")
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")

# Google Play Store scraping parameters
PLAYSTORE_APP_ID = "com.google.android.apps.nbu.paisa.user"  # UPI App India app package
PLAYSTORE_LANG = "en"
PLAYSTORE_COUNTRY = "in"
TARGET_PLAYSTORE_REVIEWS = 4000  # Scaled up for higher volume (800 per star rating)

# Universal Data Schema
# Every data source must strictly adhere to these exact 7 columns
UNIVERSAL_SCHEMA = ["id", "source", "date", "rating", "text", "url", "language"]

# Clustering & Quality thresholds
MIN_CLUSTER_SIZE = 15           # Minimum cluster size for HDBSCAN
LOW_CONFIDENCE_THRESHOLD = 35   # Clusters with fewer reviews receive a "Low Confidence" badge
MIN_REVIEW_WORDS = 5            # Filter out low-effort reviews (e.g. "good", "nice app")

# Churn indicator keywords (English & Hinglish)
# Configurable list representing user frustration and churn intent
CHURN_KEYWORDS = [
    "uninstalled",
    "uninstall",
    "switching",
    "switched to phonepe",
    "switched to paytm",
    "switch to paytm",
    "switch to phonepe",
    "phonepe",
    "paytm",
    "money deducted",
    "amount deducted",
    "no refund",
    "refund not received",
    "account blocked",
    "blocked my account",
    "delete",
    "deleted",
    "worst app",
    "useless app",
    "fraud app",
    "cheated",
    "scam",
    # Hinglish & Hindi colloquial expressions
    "paise kat gaye",
    "paise kat gye",
    "paisa phas gaya",
    "paisa fas gaya",
    "bakwas app",
    "ghatiya",
    "chor app",
    "refund nahi aaya",
    "refund nahi mila",
    "kaam nahi kar raha",
]


def load_few_shot_prompt(kind: str) -> str:
    """Loads PM-approved few-shot examples and negative patterns for prompt calibration."""
    golden_path = DATA_DIR / "golden_examples.json"
    if not golden_path.exists():
        return ""
    try:
        data = json.loads(golden_path.read_text(encoding="utf-8"))
    except Exception:
        return ""

    lines = []
    if kind == "themes":
        for ex in (data.get("theme_examples") or [])[-4:]:
            lines.append(f"- Approved Theme: \"{ex.get('theme_name', '')}\" -> {ex.get('one_line_summary', '')}")
    elif kind == "roadmap":
        for ex in (data.get("roadmap_examples") or [])[-4:]:
            lines.append(f"- Approved Initiative: \"{ex.get('roadmap_item', '')}\" | Metric: {ex.get('success_metric', '')} | Risk: {ex.get('risk', '')}")

    for neg in (data.get("negative_patterns") or [])[-3:]:
        lines.append(f"- Avoid Anti-Pattern: \"{neg.get('bad_example', '')}\" ({neg.get('reason', '')})")

    if not lines:
        return ""
    return "\nPM Calibration Examples (Learned from Human Feedback):\n" + "\n".join(lines) + "\n"
