from app.config import get_settings
from app.models import EngagementRecord, Student
from app.seed import seed_demo_scenarios


ADVISOR_HEADERS = {"X-Staff-Token": "demo-advisor-token"}


def test_demo_seed_is_additive_idempotent_and_preserves_existing_engagement(client):
    with client.app.state.test_session_factory() as db:
        original = db.query(EngagementRecord).filter_by(student_id=1, period="current").one()
        original.attendance_pct = 77
        db.commit()

        assert seed_demo_scenarios(db) == 3
        assert seed_demo_scenarios(db) == 0
        assert db.query(Student).count() == 25
        preserved = db.query(EngagementRecord).filter_by(student_id=1, period="current").one()
        assert preserved.attendance_pct == 77


def test_demo_scenarios_generate_exact_threshold_alerts_and_repeat_without_duplicates(client):
    settings = get_settings()
    with client.app.state.test_session_factory() as db:
        assert seed_demo_scenarios(db) == 3

    first = client.post("/api/v1/alerts/generate", headers=ADVISOR_HEADERS)
    assert first.status_code == 200
    result = first.json()
    assert result["generated_count"] == 3
    by_code = {alert["student_code"]: alert for alert in result["alerts"]}

    attendance = by_code["SYN-DEMO-ATT"]
    assert attendance["severity"] == "high"
    assert [(item["indicator"], item["change_pp"]) for item in attendance["triggered_indicators"]] == [
        ("attendance_pct", -settings.alert_high_individual_decline_pp)
    ]

    assignments = by_code["SYN-DEMO-ASM"]
    assert assignments["severity"] == "moderate"
    assert [(item["indicator"], item["change_pp"]) for item in assignments["triggered_indicators"]] == [
        ("assignment_completion_pct", -settings.alert_individual_decline_pp)
    ]

    combined = by_code["SYN-DEMO-MULTI"]
    combined_changes = {item["indicator"]: item["change_pp"] for item in combined["triggered_indicators"]}
    assert len(combined_changes) >= settings.alert_combined_min_indicators
    assert sum(abs(value) for value in combined_changes.values()) == max(
        settings.alert_combined_total_decline_pp,
        settings.alert_combined_indicator_decline_pp * settings.alert_combined_min_indicators,
    )
    assert all(abs(value) >= settings.alert_combined_indicator_decline_pp for value in combined_changes.values())

    second = client.post("/api/v1/alerts/generate", headers=ADVISOR_HEADERS)
    assert second.status_code == 200
    assert second.json()["generated_count"] == 0
    assert second.json()["duplicate_count"] == 3


def test_demo_seed_skips_database_with_non_synthetic_students(client):
    with client.app.state.test_session_factory() as db:
        db.add(Student(
            student_code="CAMPUS-001",
            display_name="Existing Campus Record",
            program="Mathematics",
            year_of_study=1,
        ))
        db.commit()
        before = db.query(Student).count()

        assert seed_demo_scenarios(db) == 0
        assert db.query(Student).count() == before
