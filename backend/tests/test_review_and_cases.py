ADVISOR = {"X-Staff-Token": "demo-advisor-token"}
SUPPORT = {"X-Staff-Token": "demo-support-token"}


def test_approval_creates_assigned_local_case_with_minimal_student_data(client, create_alert):
    response = client.post(
        f"/api/v1/alerts/{create_alert['id']}/approve",
        json={"note": "Please review available academic support options."},
        headers=ADVISOR,
    )

    assert response.status_code == 200
    result = response.json()
    assert result["decision"] == "approved"
    assert result["reviewer_identity"] == "demo-advisor"
    assert result["review_note"] == "Please review available academic support options."
    assert result["reviewed_at"]
    assert result["case_ref"].startswith("ES-")

    cases = client.get("/api/v1/cases", headers=ADVISOR)
    assert cases.status_code == 200
    assert len(cases.json()) == 1
    case = cases.json()[0]
    assert case["case_ref"] == result["case_ref"]
    assert case["assigned_team"] == "Student Advising"
    assert case["priority"] == "high"
    assert case["status"] == "open"
    assert case["integration_mode"] == "local_simulation"
    assert "display_name" not in case
    assert "student_id" not in case

    detail = client.get(f"/api/v1/cases/{case['case_ref']}", headers=SUPPORT)
    assert detail.status_code == 200
    assert [event["action"] for event in detail.json()["audit_history"]] == ["case_created"]

    alert_audit = client.get(f"/api/v1/alerts/{create_alert['id']}/audit", headers=ADVISOR)
    assert alert_audit.status_code == 200
    assert alert_audit.json()[0]["action"] == "alert_approved"


def test_dismissal_records_review_and_does_not_create_case(client, create_alert):
    response = client.post(
        f"/api/v1/alerts/{create_alert['id']}/dismiss",
        json={"note": "Reviewed; no follow-up case is needed at this time."},
        headers=ADVISOR,
    )

    assert response.status_code == 200
    assert response.json()["decision"] == "dismissed"
    assert response.json()["case_ref"] is None
    assert client.get("/api/v1/cases", headers=ADVISOR).json() == []
    assert client.post(
        f"/api/v1/alerts/{create_alert['id']}/approve", json={}, headers=ADVISOR
    ).status_code == 409


def test_duplicate_review_action_returns_conflict(client, create_alert):
    url = f"/api/v1/alerts/{create_alert['id']}/approve"
    assert client.post(url, json={"note": "Approved for follow-up."}, headers=ADVISOR).status_code == 200
    assert client.post(url, json={"note": "Trying to approve again."}, headers=ADVISOR).status_code == 409


def test_unauthorized_and_wrong_role_actions_are_rejected(client, create_alert):
    review_url = f"/api/v1/alerts/{create_alert['id']}/approve"
    assert client.post(review_url, json={}, headers={}).status_code == 401
    assert client.post(review_url, json={}, headers=SUPPORT).status_code == 403

    approved = client.post(review_url, json={"note": "Approve."}, headers=ADVISOR).json()
    case_url = f"/api/v1/cases/{approved['case_ref']}"
    update = {"status": "in_progress", "note": "Initial support contact started."}
    assert client.patch(case_url, json=update, headers=ADVISOR).status_code == 403
    assert client.patch(case_url, json=update, headers={}).status_code == 401


def test_support_staff_can_update_status_notes_outcome_and_audit(client, create_alert):
    approved = client.post(
        f"/api/v1/alerts/{create_alert['id']}/approve",
        json={"note": "Approved for human follow-up."},
        headers=ADVISOR,
    ).json()
    case_url = f"/api/v1/cases/{approved['case_ref']}"

    started = client.patch(
        case_url,
        json={"status": "in_progress", "note": "Support team began outreach."},
        headers=SUPPORT,
    )
    assert started.status_code == 200
    assert started.json()["status"] == "in_progress"

    resolved = client.patch(
        case_url,
        json={
            "status": "resolved",
            "note": "Follow-up meeting completed.",
            "outcome": "Student was connected with tutoring resources.",
        },
        headers=SUPPORT,
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "resolved"
    assert resolved.json()["latest_outcome"] == "Student was connected with tutoring resources."
    events = resolved.json()["audit_history"]
    assert [event["action"] for event in events] == [
        "case_created", "case_status_updated", "case_status_updated"
    ]
    assert events[1]["actor_identity"] == "demo-support"
    assert events[1]["details"]["follow_up_note"] == "Support team began outreach."
    assert events[2]["details"]["outcome"] == "Student was connected with tutoring resources."
    audit_response = client.get(f"{case_url}/audit", headers=SUPPORT)
    assert audit_response.status_code == 200
    assert len(audit_response.json()) == 3


def test_invalid_case_transition_and_missing_outcome_are_rejected(client, create_alert):
    approved = client.post(
        f"/api/v1/alerts/{create_alert['id']}/approve", json={"note": "Approve."}, headers=ADVISOR
    ).json()
    case_url = f"/api/v1/cases/{approved['case_ref']}"

    invalid_transition = client.patch(
        case_url,
        json={"status": "resolved", "note": "Attempt direct resolution.", "outcome": "Done."},
        headers=SUPPORT,
    )
    assert invalid_transition.status_code == 409

    no_outcome = client.patch(
        case_url,
        json={"status": "in_progress", "note": "Start."},
        headers=SUPPORT,
    )
    assert no_outcome.status_code == 200
    no_outcome = client.patch(
        case_url,
        json={"status": "resolved", "note": "Resolve without outcome."},
        headers=SUPPORT,
    )
    assert no_outcome.status_code == 422


def test_case_management_is_explicitly_local_simulation(client):
    response = client.get("/api/v1/integration/case-management")

    assert response.status_code == 200
    assert response.json() == {
        "mode": "local_simulation",
        "label": "Local ServiceNow simulation (no ServiceNow instance contacted)",
    }


def test_staff_identity_is_verified_by_backend(client):
    response = client.get("/api/v1/staff/me", headers=SUPPORT)

    assert response.status_code == 200
    assert response.json() == {"identity": "demo-support", "role": "support_staff"}
