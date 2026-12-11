from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class EngagementValues(BaseModel):
    attendance_pct: float = Field(ge=0, le=100)
    assignment_completion_pct: float = Field(ge=0, le=100)
    learning_engagement_pct: float = Field(ge=0, le=100)


class EngagementRecordOut(EngagementValues):
    model_config = ConfigDict(from_attributes=True)
    period: str
    recorded_at: datetime


class StudentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    student_code: str
    display_name: str
    program: str
    year_of_study: int
    previous_engagement: EngagementValues
    current_engagement: EngagementValues


class StudentDetailOut(StudentOut):
    engagement_history: list[EngagementRecordOut]


class HealthOut(BaseModel):
    status: str
    service: str


class AlertIndicatorOut(BaseModel):
    indicator: Literal["attendance_pct", "assignment_completion_pct", "learning_engagement_pct"]
    previous_value: float = Field(ge=0, le=100)
    current_value: float = Field(ge=0, le=100)
    change_pp: float


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    student_id: int
    student_code: str
    severity: Literal["moderate", "high"]
    triggered_indicators: list[AlertIndicatorOut]
    explanation: str
    review_status: Literal["needs_review", "approved", "dismissed"]
    created_at: datetime


class AlertGenerationOut(BaseModel):
    generated_count: int
    duplicate_count: int
    skipped_invalid_count: int
    alerts: list[AlertOut]


class AlertReviewRequest(BaseModel):
    note: str = Field(default="", max_length=2000)


class AlertReviewOut(BaseModel):
    alert: AlertOut
    decision: Literal["approved", "dismissed"]
    reviewer_identity: str
    reviewer_role: str
    review_note: str
    reviewed_at: datetime
    case_ref: str | None = None


class CaseStatusUpdate(BaseModel):
    status: Literal["in_progress", "waiting_on_student", "resolved", "closed"]
    note: str = Field(min_length=1, max_length=2000)
    outcome: str | None = Field(default=None, max_length=2000)


class AuditEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    action: str
    actor_identity: str
    actor_role: str
    details: dict
    created_at: datetime


class SupportCaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    case_ref: str
    alert_id: str
    assigned_team: str
    priority: Literal["standard", "high"]
    status: Literal["open", "in_progress", "waiting_on_student", "resolved", "closed"]
    integration_mode: Literal["local_simulation", "servicenow"]
    latest_outcome: str | None
    created_at: datetime


class SupportCaseDetailOut(SupportCaseOut):
    audit_history: list[AuditEventOut]


class CaseManagementStatusOut(BaseModel):
    mode: Literal["local_simulation", "servicenow"]
    label: str


class StaffIdentityOut(BaseModel):
    identity: str
    role: Literal["advisor", "support_staff", "admin"]
