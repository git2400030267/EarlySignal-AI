from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_code: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(100))
    program: Mapped[str] = mapped_column(String(100))
    year_of_study: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    engagement_records: Mapped[list["EngagementRecord"]] = relationship(
        back_populates="student", cascade="all, delete-orphan", order_by="EngagementRecord.id"
    )


class EngagementRecord(Base):
    __tablename__ = "engagement_records"
    __table_args__ = (
        UniqueConstraint("student_id", "period", name="uq_student_engagement_period"),
        CheckConstraint("attendance_pct >= 0 AND attendance_pct <= 100", name="ck_attendance_pct"),
        CheckConstraint("assignment_completion_pct >= 0 AND assignment_completion_pct <= 100", name="ck_assignment_pct"),
        CheckConstraint("learning_engagement_pct >= 0 AND learning_engagement_pct <= 100", name="ck_learning_engagement_pct"),
        CheckConstraint("period IN ('previous', 'current')", name="ck_engagement_period"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), index=True)
    period: Mapped[str] = mapped_column(String(10))
    attendance_pct: Mapped[float] = mapped_column(Float)
    assignment_completion_pct: Mapped[float] = mapped_column(Float)
    learning_engagement_pct: Mapped[float] = mapped_column(Float)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    student: Mapped[Student] = relationship(back_populates="engagement_records")


class EarlyWarningAlert(Base):
    __tablename__ = "early_warning_alerts"
    __table_args__ = (
        UniqueConstraint("source_fingerprint", name="uq_alert_source_fingerprint"),
        CheckConstraint("severity IN ('moderate', 'high')", name="ck_alert_severity"),
        CheckConstraint("review_status IN ('needs_review', 'approved', 'dismissed')", name="ck_alert_review_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), index=True)
    student_code: Mapped[str] = mapped_column(String(16), index=True)
    severity: Mapped[str] = mapped_column(String(10), index=True)
    triggered_indicators: Mapped[list[dict]] = mapped_column(JSON)
    explanation: Mapped[str] = mapped_column(String(1000))
    review_status: Mapped[str] = mapped_column(String(20), default="needs_review", index=True)
    source_fingerprint: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)

    student: Mapped[Student] = relationship()


class AlertReview(Base):
    __tablename__ = "alert_reviews"

    alert_id: Mapped[str] = mapped_column(ForeignKey("early_warning_alerts.id", ondelete="CASCADE"), primary_key=True)
    decision: Mapped[str] = mapped_column(String(10))
    reviewer_identity: Mapped[str] = mapped_column(String(80))
    reviewer_role: Mapped[str] = mapped_column(String(30))
    review_note: Mapped[str] = mapped_column(String(2000), default="")
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class SupportCase(Base):
    __tablename__ = "support_cases"
    __table_args__ = (
        UniqueConstraint("alert_id", name="uq_support_case_alert"),
        CheckConstraint("priority IN ('standard', 'high')", name="ck_case_priority"),
        CheckConstraint("status IN ('open', 'in_progress', 'waiting_on_student', 'resolved', 'closed')", name="ck_case_status"),
        CheckConstraint("integration_mode IN ('local_simulation', 'servicenow')", name="ck_case_integration_mode"),
    )

    case_ref: Mapped[str] = mapped_column(String(32), primary_key=True)
    alert_id: Mapped[str] = mapped_column(ForeignKey("early_warning_alerts.id", ondelete="RESTRICT"), index=True)
    assigned_team: Mapped[str] = mapped_column(String(100))
    priority: Mapped[str] = mapped_column(String(10), index=True)
    status: Mapped[str] = mapped_column(String(30), default="open", index=True)
    integration_mode: Mapped[str] = mapped_column(String(30), default="local_simulation")
    latest_outcome: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    entity_type: Mapped[str] = mapped_column(String(20), index=True)
    entity_id: Mapped[str] = mapped_column(String(36), index=True)
    action: Mapped[str] = mapped_column(String(40))
    actor_identity: Mapped[str] = mapped_column(String(80))
    actor_role: Mapped[str] = mapped_column(String(30))
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
