import pytest

from app.models import EngagementRecord
from app.services.early_warning import detect_decline, is_valid_engagement_pair

ADVISOR_HEADERS = {"X-Staff-Token": "demo-advisor-token"}


def values(attendance, assignments, learning):
    return {
        "attendance_pct": attendance,
        "assignment_completion_pct": assignments,
        "learning_engagement_pct": learning,
    }


@pytest.mark.parametrize(
    "previous,current",
    [
        (values(90, 85, 80), values(90, 85, 80)),
        (values(90, 85, 80), values(88, 83, 78)),
    ],
)
def test_stable_and_small_fluctuations_do_not_alert(previous, current):
    assert detect_decline(1, "SYN-0001", previous, current) is None


def test_significant_single_indicator_decline_is_moderate_and_explained():
    detection = detect_decline(1, "SYN-0001", values(95, 90, 85), values(75, 90, 85))

    assert detection is not None
    assert detection.severity == "moderate"
    assert detection.triggered_indicators == [{
        "indicator": "attendance_pct",
        "previous_value": 95.0,
        "current_value": 75.0,
        "change_pp": -20.0,
    }]
    assert "attendance decreased from 95.00% to 75.00% (-20.00 percentage points)" in detection.explanation
    assert "confidential human review" in detection.explanation
    assert "diagnosis or prediction" in detection.explanation


def test_high_severity_for_large_individual_drop():
    detection = detect_decline(1, "SYN-0001", values(95, 90, 85), values(65, 90, 85))

    assert detection is not None
    assert detection.severity == "high"


def test_combined_declines_trigger_alert_and_include_each_change():
    detection = detect_decline(1, "SYN-0001", values(95, 90, 85), values(79, 76, 84))

    assert detection is not None
    assert detection.severity == "moderate"
    assert [item["indicator"] for item in detection.triggered_indicators] == [
        "attendance_pct", "assignment_completion_pct"
    ]
    assert [item["change_pp"] for item in detection.triggered_indicators] == [-16.0, -14.0]


@pytest.mark.parametrize(
    "previous,current",
    [
        (None, values(80, 80, 80)),
        (values(80, None, 80), values(70, 70, 70)),
        (values(80, 80, 80), values(70, float("nan"), 70)),
        (values(101, 80, 80), values(70, 70, 70)),
        (values(80, 80, 80), values(-1, 70, 70)),
    ],
)
def test_missing_or_invalid_values_are_skipped(previous, current):
    assert not is_valid_engagement_pair(previous, current)
    assert detect_decline(1, "SYN-0001", previous, current) is None


def test_generate_endpoint_persists_explained_alert_and_prevents_duplicates(client):
    with client.app.state.test_session_factory() as db:
        current = db.query(EngagementRecord).filter_by(student_id=1, period="current").one()
        current.attendance_pct = 60
        current.assignment_completion_pct = 60
        current.learning_engagement_pct = 60
        db.commit()

    first = client.post("/api/v1/alerts/generate", headers=ADVISOR_HEADERS)
    assert first.status_code == 200
    result = first.json()
    assert result["generated_count"] == 1
    assert result["duplicate_count"] == 0
    alert = result["alerts"][0]
    assert alert["student_code"] == "SYN-0001"
    assert alert["severity"] == "high"
    assert alert["review_status"] == "needs_review"
    assert len(alert["id"]) == 36
    assert len(alert["triggered_indicators"]) == 3
    assert "-34.00 percentage points" in alert["explanation"]

    second = client.post("/api/v1/alerts/generate", headers=ADVISOR_HEADERS)
    assert second.status_code == 200
    assert second.json()["generated_count"] == 0
    assert second.json()["duplicate_count"] == 1

    detail = client.get(f"/api/v1/alerts/{alert['id']}", headers=ADVISOR_HEADERS)
    assert detail.status_code == 200
    assert detail.json()["id"] == alert["id"]
    assert client.get("/api/v1/alerts", headers=ADVISOR_HEADERS).json()[0]["id"] == alert["id"]


def test_get_missing_alert_returns_404(client):
    response = client.get("/api/v1/alerts/unknown-alert", headers=ADVISOR_HEADERS)

    assert response.status_code == 404
