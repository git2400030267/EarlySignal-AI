from contextlib import asynccontextmanager
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.database import Base, SessionLocal, engine, get_db
from app.models import AlertReview, AuditEvent, EarlyWarningAlert, Student, SupportCase
from app.schemas import (
    AlertGenerationOut, AlertOut, AlertReviewOut, AlertReviewRequest, AuditEventOut,
    CaseManagementStatusOut, CaseStatusUpdate, EngagementValues, HealthOut,
    StudentDetailOut, StudentOut, SupportCaseDetailOut, SupportCaseOut,
    StaffIdentityOut,
)
from app.security import StaffIdentity, current_staff, require_roles
from app.seed import seed_students
from app.services.early_warning import alert_from_detection, detect_decline, is_valid_engagement_pair
from app.services.case_management import get_case_provider

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_students(db, include_demo_scenarios=True)
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)


def student_to_out(student: Student) -> StudentOut:
    records = {record.period: record for record in student.engagement_records}
    return StudentOut(
        id=student.id,
        student_code=student.student_code,
        display_name=student.display_name,
        program=student.program,
        year_of_study=student.year_of_study,
        previous_engagement=EngagementValues.model_validate(records["previous"], from_attributes=True),
        current_engagement=EngagementValues.model_validate(records["current"], from_attributes=True),
    )


@app.get("/health", response_model=HealthOut, tags=["system"])
def health() -> HealthOut:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database is unavailable") from exc
    return HealthOut(status="ok", service=settings.app_name)


@app.get(f"{settings.api_prefix}/students", response_model=list[StudentOut], tags=["students"])
def list_students(db: Session = Depends(get_db)) -> list[StudentOut]:
    students = db.scalars(
        select(Student).options(selectinload(Student.engagement_records)).order_by(Student.id)
    ).all()
    return [student_to_out(student) for student in students]


@app.get(
    f"{settings.api_prefix}/students/{{student_id}}/engagement",
    response_model=StudentDetailOut,
    tags=["students"],
)
def get_student_engagement(student_id: int, db: Session = Depends(get_db)) -> StudentDetailOut:
    if student_id < 1:
        raise HTTPException(status_code=422, detail="student_id must be a positive integer")
    student = db.scalar(
        select(Student).where(Student.id == student_id).options(selectinload(Student.engagement_records))
    )
    if student is None:
        raise HTTPException(status_code=404, detail=f"Student {student_id} was not found")
    basic = student_to_out(student)
    return StudentDetailOut(
        **basic.model_dump(),
        engagement_history=student.engagement_records,
    )


@app.get(f"{settings.api_prefix}/alerts", response_model=list[AlertOut], tags=["alerts"])
def list_alerts(
    review_status: str | None = Query(default=None, pattern="^(needs_review|approved|dismissed)$"),
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(current_staff),
) -> list[EarlyWarningAlert]:
    query = select(EarlyWarningAlert).order_by(EarlyWarningAlert.created_at.desc(), EarlyWarningAlert.id)
    if review_status:
        query = query.where(EarlyWarningAlert.review_status == review_status)
    return list(db.scalars(query).all())


@app.get(f"{settings.api_prefix}/alerts/{{alert_id}}", response_model=AlertOut, tags=["alerts"])
def get_alert(
    alert_id: str,
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(current_staff),
) -> EarlyWarningAlert:
    alert = db.get(EarlyWarningAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} was not found")
    return alert


@app.post(f"{settings.api_prefix}/alerts/generate", response_model=AlertGenerationOut, tags=["alerts"])
def generate_alerts(
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(require_roles("advisor", "admin")),
) -> AlertGenerationOut:
    students = db.scalars(
        select(Student).options(selectinload(Student.engagement_records)).order_by(Student.id)
    ).all()
    new_alerts: list[EarlyWarningAlert] = []
    duplicate_count = 0
    skipped_invalid_count = 0
    for student in students:
        records = {record.period: record for record in student.engagement_records}
        previous_record = records.get("previous")
        current_record = records.get("current")
        if previous_record is None or current_record is None:
            skipped_invalid_count += 1
            continue
        previous = {name: getattr(previous_record, name, None) for name in (
            "attendance_pct", "assignment_completion_pct", "learning_engagement_pct"
        )}
        current = {name: getattr(current_record, name, None) for name in previous}
        detection = detect_decline(student.id, student.student_code, previous, current)
        if detection is None:
            if not is_valid_engagement_pair(previous, current):
                skipped_invalid_count += 1
            continue
        existing = db.scalar(select(EarlyWarningAlert.id).where(
            EarlyWarningAlert.source_fingerprint == detection.fingerprint
        ))
        if existing:
            duplicate_count += 1
            continue
        alert = alert_from_detection(student.id, student.student_code, detection)
        db.add(alert)
        new_alerts.append(alert)
    db.commit()
    for alert in new_alerts:
        db.refresh(alert)
    return AlertGenerationOut(
        generated_count=len(new_alerts),
        duplicate_count=duplicate_count,
        skipped_invalid_count=skipped_invalid_count,
        alerts=new_alerts,
    )


def _write_audit(
    db: Session,
    entity_type: str,
    entity_id: str,
    action: str,
    staff: StaffIdentity,
    details: dict,
) -> AuditEvent:
    event = AuditEvent(
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        actor_identity=staff.identity,
        actor_role=staff.role,
        details=details,
    )
    db.add(event)
    return event


def _review_alert(
    alert_id: str,
    decision: str,
    request: AlertReviewRequest,
    db: Session,
    staff: StaffIdentity,
) -> AlertReviewOut:
    alert = db.get(EarlyWarningAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} was not found")
    if alert.review_status != "needs_review" or db.get(AlertReview, alert_id) is not None:
        raise HTTPException(status_code=409, detail="This alert has already been reviewed")

    now = datetime.now(timezone.utc)
    alert.review_status = decision
    review = AlertReview(
        alert_id=alert.id,
        decision=decision,
        reviewer_identity=staff.identity,
        reviewer_role=staff.role,
        review_note=request.note.strip(),
        reviewed_at=now,
    )
    db.add(review)
    _write_audit(db, "alert", alert.id, f"alert_{decision}", staff, {
        "decision": decision,
        "review_note": request.note.strip(),
    })

    case_ref = None
    if decision == "approved":
        provider = get_case_provider()
        case_ref = f"ES-{uuid4().hex[:12].upper()}"
        case = SupportCase(
            case_ref=case_ref,
            alert_id=alert.id,
            assigned_team=provider.assignment_for(alert),
            priority="high" if alert.severity == "high" else "standard",
            status="open",
            integration_mode=provider.mode,
        )
        db.add(case)
        _write_audit(db, "case", case_ref, "case_created", staff, {
            "alert_id": alert.id,
            "assigned_team": case.assigned_team,
            "priority": case.priority,
            "integration_mode": case.integration_mode,
            "source_decision": "approved",
        })

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="This alert has already been reviewed") from exc
    db.refresh(alert)
    db.refresh(review)
    return AlertReviewOut(
        alert=alert,
        decision=decision,
        reviewer_identity=review.reviewer_identity,
        reviewer_role=review.reviewer_role,
        review_note=review.review_note,
        reviewed_at=review.reviewed_at,
        case_ref=case_ref,
    )


@app.post(
    f"{settings.api_prefix}/alerts/{{alert_id}}/approve",
    response_model=AlertReviewOut,
    tags=["alert review"],
)
def approve_alert(
    alert_id: str,
    request: AlertReviewRequest,
    db: Session = Depends(get_db),
    staff: StaffIdentity = Depends(require_roles("advisor", "admin")),
) -> AlertReviewOut:
    return _review_alert(alert_id, "approved", request, db, staff)


@app.post(
    f"{settings.api_prefix}/alerts/{{alert_id}}/dismiss",
    response_model=AlertReviewOut,
    tags=["alert review"],
)
def dismiss_alert(
    alert_id: str,
    request: AlertReviewRequest,
    db: Session = Depends(get_db),
    staff: StaffIdentity = Depends(require_roles("advisor", "admin")),
) -> AlertReviewOut:
    return _review_alert(alert_id, "dismissed", request, db, staff)


@app.get(
    f"{settings.api_prefix}/alerts/{{alert_id}}/audit",
    response_model=list[AuditEventOut],
    tags=["audit"],
)
def get_alert_audit(
    alert_id: str,
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(current_staff),
) -> list[AuditEvent]:
    if db.get(EarlyWarningAlert, alert_id) is None:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} was not found")
    events = db.scalars(select(AuditEvent).where(
        AuditEvent.entity_type == "alert", AuditEvent.entity_id == alert_id
    ).order_by(AuditEvent.created_at, AuditEvent.id)).all()
    return list(events)


@app.get(f"{settings.api_prefix}/cases", response_model=list[SupportCaseOut], tags=["cases"])
def list_cases(
    status: str | None = Query(default=None, pattern="^(open|in_progress|waiting_on_student|resolved|closed)$"),
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(current_staff),
) -> list[SupportCase]:
    query = select(SupportCase).order_by(SupportCase.created_at.desc(), SupportCase.case_ref)
    if status:
        query = query.where(SupportCase.status == status)
    return list(db.scalars(query).all())


@app.get(f"{settings.api_prefix}/cases/{{case_ref}}", response_model=SupportCaseDetailOut, tags=["cases"])
def get_case(
    case_ref: str,
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(current_staff),
) -> SupportCaseDetailOut:
    case = db.get(SupportCase, case_ref)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case {case_ref} was not found")
    events = db.scalars(select(AuditEvent).where(
        AuditEvent.entity_type == "case", AuditEvent.entity_id == case_ref
    ).order_by(AuditEvent.created_at, AuditEvent.id)).all()
    case_data = SupportCaseOut.model_validate(case, from_attributes=True).model_dump()
    return SupportCaseDetailOut(**case_data, audit_history=events)


@app.get(
    f"{settings.api_prefix}/cases/{{case_ref}}/audit",
    response_model=list[AuditEventOut],
    tags=["audit"],
)
def get_case_audit(
    case_ref: str,
    db: Session = Depends(get_db),
    _: StaffIdentity = Depends(current_staff),
) -> list[AuditEvent]:
    if db.get(SupportCase, case_ref) is None:
        raise HTTPException(status_code=404, detail=f"Case {case_ref} was not found")
    events = db.scalars(select(AuditEvent).where(
        AuditEvent.entity_type == "case", AuditEvent.entity_id == case_ref
    ).order_by(AuditEvent.created_at, AuditEvent.id)).all()
    return list(events)


CASE_TRANSITIONS = {
    "open": {"in_progress", "closed"},
    "in_progress": {"waiting_on_student", "resolved", "closed"},
    "waiting_on_student": {"in_progress", "resolved", "closed"},
    "resolved": {"in_progress", "closed"},
    "closed": set(),
}


@app.patch(f"{settings.api_prefix}/cases/{{case_ref}}", response_model=SupportCaseDetailOut, tags=["cases"])
def update_case(
    case_ref: str,
    request: CaseStatusUpdate,
    db: Session = Depends(get_db),
    staff: StaffIdentity = Depends(require_roles("support_staff", "admin")),
) -> SupportCaseDetailOut:
    case = db.get(SupportCase, case_ref)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case {case_ref} was not found")
    if not request.note.strip():
        raise HTTPException(status_code=422, detail="A follow-up note is required")
    if request.status not in CASE_TRANSITIONS[case.status]:
        raise HTTPException(status_code=409, detail=f"Cannot transition case from {case.status} to {request.status}")
    if request.status in {"resolved", "closed"} and not (request.outcome or "").strip():
        raise HTTPException(status_code=422, detail="An outcome is required when resolving or closing a case")

    previous_status = case.status
    case.status = request.status
    if request.outcome is not None:
        case.latest_outcome = request.outcome.strip()
    _write_audit(db, "case", case_ref, "case_status_updated", staff, {
        "from_status": previous_status,
        "to_status": request.status,
        "follow_up_note": request.note.strip(),
        "outcome": request.outcome.strip() if request.outcome else None,
    })
    db.commit()
    db.refresh(case)
    return get_case(case_ref, db, staff)


@app.get(f"{settings.api_prefix}/integration/case-management", response_model=CaseManagementStatusOut, tags=["integration"])
def case_management_status() -> CaseManagementStatusOut:
    provider = get_case_provider()
    label = "Local ServiceNow simulation (no ServiceNow instance contacted)" if provider.mode == "local_simulation" else "ServiceNow"
    return CaseManagementStatusOut(mode=provider.mode, label=label)


@app.get(f"{settings.api_prefix}/staff/me", response_model=StaffIdentityOut, tags=["staff"])
def get_staff_identity(staff: StaffIdentity = Depends(current_staff)) -> StaffIdentityOut:
    return StaffIdentityOut(identity=staff.identity, role=staff.role)
