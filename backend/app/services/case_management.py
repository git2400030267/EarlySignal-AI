"""Case management provider boundary; local simulation is the configured default."""

from dataclasses import dataclass
from typing import Protocol

from app.models import EarlyWarningAlert


class CaseManagementProvider(Protocol):
    mode: str

    def assignment_for(self, alert: EarlyWarningAlert) -> str: ...


@dataclass(frozen=True)
class LocalServiceNowSimulation:
    """Creates local case records; it does not contact a ServiceNow instance."""

    mode: str = "local_simulation"

    def assignment_for(self, alert: EarlyWarningAlert) -> str:
        indicators = {item["indicator"] for item in alert.triggered_indicators}
        if len(indicators) > 1:
            return "Student Success Coordination"
        if "attendance_pct" in indicators:
            return "Student Advising"
        if "assignment_completion_pct" in indicators:
            return "Academic Support"
        return "Learning Support"


def get_case_provider() -> CaseManagementProvider:
    # Replace this factory with a credential-backed ServiceNow provider when configured.
    return LocalServiceNowSimulation()
