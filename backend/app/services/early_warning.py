"""Transparent engagement-change rules. This service only prioritizes human review."""

from dataclasses import dataclass
from hashlib import sha256
import json
import math
from typing import Mapping
from uuid import uuid4

from app.config import Settings, get_settings
from app.models import EarlyWarningAlert

INDICATORS = (
    "attendance_pct",
    "assignment_completion_pct",
    "learning_engagement_pct",
)
INDICATOR_LABELS = {
    "attendance_pct": "attendance",
    "assignment_completion_pct": "assignment completion",
    "learning_engagement_pct": "learning engagement",
}


@dataclass(frozen=True)
class Detection:
    severity: str
    triggered_indicators: list[dict]
    explanation: str
    fingerprint: str


def _valid_values(values: Mapping[str, object] | None) -> bool:
    if values is None:
        return False
    for indicator in INDICATORS:
        raw = values.get(indicator)
        if isinstance(raw, bool) or not isinstance(raw, (int, float)):
            return False
        if not math.isfinite(float(raw)) or not 0 <= float(raw) <= 100:
            return False
    return True


def is_valid_engagement_pair(
    previous: Mapping[str, object] | None,
    current: Mapping[str, object] | None,
) -> bool:
    return _valid_values(previous) and _valid_values(current)


def detect_decline(
    student_id: int,
    student_code: str,
    previous: Mapping[str, object] | None,
    current: Mapping[str, object] | None,
    config: Settings | None = None,
) -> Detection | None:
    """Return an explainable alert payload, or None for stable/invalid values."""
    config = config or get_settings()
    if not is_valid_engagement_pair(previous, current):
        return None

    changes = {
        indicator: round(float(current[indicator]) - float(previous[indicator]), 2)
        for indicator in INDICATORS
    }
    drops = {name: -change for name, change in changes.items() if change < 0}
    individual = {
        name: drop for name, drop in drops.items()
        if drop >= config.alert_individual_decline_pp
    }
    combined = {
        name: drop for name, drop in drops.items()
        if drop >= config.alert_combined_indicator_decline_pp
    }
    combined_total = sum(combined.values())
    combined_triggered = (
        len(combined) >= config.alert_combined_min_indicators
        and combined_total >= config.alert_combined_total_decline_pp
    )
    if not individual and not combined_triggered:
        return None

    triggered_names = set(individual)
    if combined_triggered:
        triggered_names.update(combined)
    triggered = [
        {
            "indicator": name,
            "previous_value": float(previous[name]),
            "current_value": float(current[name]),
            "change_pp": changes[name],
        }
        for name in INDICATORS if name in triggered_names
    ]

    high_combined = (
        combined_triggered
        and len(combined) >= config.alert_combined_min_indicators
        and all(drop >= config.alert_high_combined_indicator_decline_pp for drop in combined.values())
        and combined_total >= config.alert_high_combined_total_decline_pp
    )
    severity = "high" if any(
        drop >= config.alert_high_individual_decline_pp for drop in individual.values()
    ) or high_combined else "moderate"

    reason_parts = [
        f"{INDICATOR_LABELS[name]} decreased from {float(previous[name]):.2f}% "
        f"to {float(current[name]):.2f}% ({changes[name]:+.2f} percentage points)"
        for name in INDICATORS if name in triggered_names
    ]
    explanation = (
        "; ".join(reason_parts)
        + ". This rule-based alert recommends confidential human review; it is not a diagnosis or prediction."
    )
    source = {
        "student_id": student_id,
        "previous": {key: float(previous[key]) for key in INDICATORS},
        "current": {key: float(current[key]) for key in INDICATORS},
    }
    fingerprint = sha256(json.dumps(source, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    return Detection(severity, triggered, explanation, fingerprint)


def alert_from_detection(student_id: int, student_code: str, detection: Detection) -> EarlyWarningAlert:
    return EarlyWarningAlert(
        id=str(uuid4()),
        student_id=student_id,
        student_code=student_code,
        severity=detection.severity,
        triggered_indicators=detection.triggered_indicators,
        explanation=detection.explanation,
        review_status="needs_review",
        source_fingerprint=detection.fingerprint,
    )
