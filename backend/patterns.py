"""
patterns.py — Cross-application pattern extraction logic.

After every outcome update, this module analyses the accumulated
application history and looks for statistically meaningful patterns
that should be persisted to Stream 3 (Pattern Intelligence Memory).

Rules:
  - A pattern is only stored when evidence_count >= 2
  - Patterns update in-place (same pattern_id) when new evidence arrives
  - Pattern types: "angle", "timing", "company_type", "jd_signal"
"""

from __future__ import annotations

import re
from collections import defaultdict
from typing import Any


# ---------------------------------------------------------------------------
# Pattern extraction from a list of application records
# ---------------------------------------------------------------------------

def extract_patterns(applications: list[dict]) -> list[dict]:
    """
    Given a list of application dicts (from Stream 1 recall, parsed), return
    a list of pattern dicts ready to be retained to Stream 3.

    Each returned dict has:
        pattern_id, pattern_type, pattern_description,
        evidence_count, confidence (0.0–1.0), action
    """
    patterns: list[dict] = []

    # Filter applications that have a resolved outcome
    resolved = [
        a for a in applications
        if a.get("response_status") in ("interview", "offer", "rejected", "no_response")
    ]
    if len(resolved) < 2:
        return patterns   # not enough data

    # -----------------------------------------------------------------------
    # 1. Angle patterns
    # -----------------------------------------------------------------------
    patterns.extend(_angle_patterns(resolved))

    # -----------------------------------------------------------------------
    # 2. Timing patterns
    # -----------------------------------------------------------------------
    patterns.extend(_timing_patterns(resolved))

    # -----------------------------------------------------------------------
    # 3. Company-type patterns
    # -----------------------------------------------------------------------
    patterns.extend(_company_type_patterns(resolved))

    # -----------------------------------------------------------------------
    # 4. JD-signal patterns
    # -----------------------------------------------------------------------
    patterns.extend(_jd_signal_patterns(resolved))

    return patterns


# ---------------------------------------------------------------------------
# Angle patterns
# ---------------------------------------------------------------------------

def _angle_patterns(apps: list[dict]) -> list[dict]:
    """
    Compare response rates across different cover-letter angles.
    Only emit patterns when an angle has >= 2 applications.
    """
    bucket: dict[str, list[bool]] = defaultdict(list)

    for app in apps:
        angle = _normalise_angle(app.get("cover_letter_angle", "other"))
        positive = app.get("response_status") in ("interview", "offer")
        bucket[angle].append(positive)

    results = []
    for angle, outcomes in bucket.items():
        n = len(outcomes)
        if n < 2:
            continue
        rate = sum(outcomes) / n
        p_id = f"pattern-angle-{_slug(angle)}"

        if rate >= 0.5:
            desc = (
                f"Leading with '{angle}': "
                f"{int(rate * 100)}% response rate across {n} applications."
            )
            action = f"Keep using '{angle}' angle — it works for you."
        else:
            desc = (
                f"Leading with '{angle}': "
                f"only {int(rate * 100)}% response rate across {n} applications."
            )
            action = f"Avoid '{angle}' angle — consider alternatives."

        results.append({
            "pattern_id":          p_id,
            "pattern_type":        "angle",
            "pattern_description": desc,
            "evidence_count":      n,
            "confidence":          _confidence(n, rate),
            "action":              action,
            "response_rate":       rate,
        })

    return results


# ---------------------------------------------------------------------------
# Timing patterns
# ---------------------------------------------------------------------------

def _timing_patterns(apps: list[dict]) -> list[dict]:
    """
    Compare response rates for applications submitted within 48 hrs, 3–7 days,
    and after 7 days of a job posting.
    """
    # We approximate timing from days_to_response — if the field
    # "apply_lag_days" is present we use it; otherwise we skip timing analysis.
    buckets = {
        "within_48hrs": [],
        "3_to_7_days":  [],
        "after_7_days": [],
    }

    for app in apps:
        lag = app.get("apply_lag_days")
        if lag is None:
            continue
        try:
            lag = int(lag)
        except (TypeError, ValueError):
            continue
        positive = app.get("response_status") in ("interview", "offer")
        if lag <= 2:
            buckets["within_48hrs"].append(positive)
        elif lag <= 7:
            buckets["3_to_7_days"].append(positive)
        else:
            buckets["after_7_days"].append(positive)

    results = []
    labels = {
        "within_48hrs": "within 48 hours of posting",
        "3_to_7_days":  "3–7 days after posting",
        "after_7_days": "more than 7 days after posting",
    }
    for key, outcomes in buckets.items():
        n = len(outcomes)
        if n < 2:
            continue
        rate = sum(outcomes) / n
        desc = (
            f"Applications submitted {labels[key]}: "
            f"{int(rate * 100)}% response rate ({n} applications)."
        )
        action = (
            f"Apply {labels[key]} to maximise response rate."
            if rate >= 0.3
            else f"Applying {labels[key]} has not worked well — try earlier."
        )
        results.append({
            "pattern_id":          f"pattern-timing-{key}",
            "pattern_type":        "timing",
            "pattern_description": desc,
            "evidence_count":      n,
            "confidence":          _confidence(n, rate),
            "action":              action,
            "response_rate":       rate,
        })

    return results


# ---------------------------------------------------------------------------
# Company-type patterns
# ---------------------------------------------------------------------------

def _company_type_patterns(apps: list[dict]) -> list[dict]:
    bucket: dict[str, list[bool]] = defaultdict(list)
    for app in apps:
        ct = app.get("company_type", "unknown")
        positive = app.get("response_status") in ("interview", "offer")
        bucket[ct].append(positive)

    results = []
    for ct, outcomes in bucket.items():
        n = len(outcomes)
        if n < 2:
            continue
        rate = sum(outcomes) / n
        desc = (
            f"{ct.capitalize()} companies: {int(rate * 100)}% response rate "
            f"across {n} of your applications."
        )
        action = (
            f"Prioritise {ct} companies — higher response rate for you."
            if rate >= 0.3
            else f"{ct.capitalize()} companies have low response rates — diversify."
        )
        results.append({
            "pattern_id":          f"pattern-company-{_slug(ct)}",
            "pattern_type":        "company_type",
            "pattern_description": desc,
            "evidence_count":      n,
            "confidence":          _confidence(n, rate),
            "action":              action,
            "response_rate":       rate,
        })

    return results


# ---------------------------------------------------------------------------
# JD-signal patterns
# ---------------------------------------------------------------------------

def _jd_signal_patterns(apps: list[dict]) -> list[dict]:
    """
    Detect JD keywords that correlate with positive or negative outcomes.
    Only surfaces signals with >= 2 evidence points.
    """
    signal_bucket: dict[str, list[bool]] = defaultdict(list)
    for app in apps:
        signals = app.get("jd_signals", []) or []
        positive = app.get("response_status") in ("interview", "offer")
        for sig in signals:
            signal_bucket[sig.lower()].append(positive)

    results = []
    for signal, outcomes in signal_bucket.items():
        n = len(outcomes)
        if n < 2:
            continue
        rate = sum(outcomes) / n
        if rate >= 0.6:
            desc = (
                f"JDs mentioning '{signal}': "
                f"{int(rate * 100)}% response rate ({n} applications)."
            )
            action = f"Target roles with '{signal}' in the JD."
        elif rate == 0.0:
            desc = (
                f"JDs mentioning '{signal}': "
                f"0% response rate across {n} applications."
            )
            action = f"Be cautious about '{signal}' roles — no responses yet."
        else:
            continue   # middle-of-road signals aren't worth storing

        results.append({
            "pattern_id":          f"pattern-jd-{_slug(signal)}",
            "pattern_type":        "jd_signal",
            "pattern_description": desc,
            "evidence_count":      n,
            "confidence":          _confidence(n, rate),
            "action":              action,
            "response_rate":       rate,
        })

    return results


# ---------------------------------------------------------------------------
# Utilities
# ---------------------------------------------------------------------------

def _normalise_angle(angle: str) -> str:
    """Bucket free-text angles into canonical labels for pattern grouping."""
    a = angle.lower()
    if any(w in a for w in ["hackathon", "competition", "hack", "winner"]):
        return "hackathon_wins"
    if any(w in a for w in ["cgpa", "gpa", "grade", "academic", "topper"]):
        return "cgpa_academic"
    if any(w in a for w in ["project", "built", "developed", "open source"]):
        return "project_impact"
    if any(w in a for w in ["internship", "work experience", "intern"]):
        return "prior_experience"
    if any(w in a for w in ["research", "paper", "publication"]):
        return "research"
    return "other"


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:30]


def _confidence(n: int, rate: float) -> float:
    """
    Simple confidence heuristic:
      - Scaled by number of evidence points (up to 10 = max)
      - Boosted for extreme rates (very high or very low)
    """
    evidence_factor = min(n / 10.0, 1.0)
    extremity       = abs(rate - 0.5) * 2   # 0..1
    base            = 0.4 + 0.4 * evidence_factor + 0.2 * extremity
    return round(min(base, 1.0), 2)


def parse_applications_from_recall(recall_text: str) -> list[dict]:
    """
    Best-effort parser to extract application records from Hindsight recall text.

    Hindsight returns natural-language memory text; we look for key/value
    patterns that were embedded at retain-time.
    """
    apps: list[dict] = []
    # Split by the delimiter we used at retain time (each app starts with "Application ")
    segments = re.split(r"Application [A-Za-z0-9\-]+:", recall_text)
    for seg in segments[1:]:   # skip first empty segment
        app: dict[str, Any] = {}

        # response_status
        m = re.search(r"Response status:\s*(\w+)", seg)
        if m:
            app["response_status"] = m.group(1).lower()

        # cover_letter_angle
        m = re.search(r"Cover letter angle used:\s*'([^']+)'", seg)
        if m:
            app["cover_letter_angle"] = m.group(1)

        # company_type
        m = re.search(r"Company type:\s*(\w+)", seg)
        if m:
            app["company_type"] = m.group(1).lower()

        # jd_signals
        m = re.search(r"JD signals detected:\s*(\[.*?\])", seg)
        if m:
            try:
                import json
                app["jd_signals"] = json.loads(m.group(1))
            except Exception:
                app["jd_signals"] = []

        # days_to_response
        m = re.search(r"Days to response:\s*(\d+)", seg)
        if m:
            app["days_to_response"] = int(m.group(1))

        if app.get("response_status"):
            apps.append(app)

    return apps
