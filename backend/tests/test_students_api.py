import pytest


def test_list_students_returns_synthetic_previous_and_current_values(client):
    response = client.get("/api/v1/students")

    assert response.status_code == 200
    students = response.json()
    assert len(students) >= 20
    first = students[0]
    assert first["student_code"].startswith("SYN-")
    assert set(first["previous_engagement"]) == {
        "attendance_pct", "assignment_completion_pct", "learning_engagement_pct"
    }
    assert set(first["current_engagement"]) == set(first["previous_engagement"])
    for student in students:
        for period in ("previous_engagement", "current_engagement"):
            for value in student[period].values():
                assert 0 <= value <= 100


def test_student_engagement_detail_includes_both_periods(client):
    response = client.get("/api/v1/students/1/engagement")

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == 1
    assert {record["period"] for record in body["engagement_history"]} == {"previous", "current"}
    assert len(body["engagement_history"]) == 2


def test_missing_student_returns_404(client):
    response = client.get("/api/v1/students/99999/engagement")

    assert response.status_code == 404
    assert response.json()["detail"] == "Student 99999 was not found"


def test_invalid_student_id_returns_validation_error(client):
    response = client.get("/api/v1/students/not-an-id/engagement")

    assert response.status_code == 422


def test_health_reports_api_readiness(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


@pytest.mark.parametrize("origin", [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
])
def test_cors_allows_vite_origin(client, origin):
    response = client.options(
        "/api/v1/students",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
import pytest


