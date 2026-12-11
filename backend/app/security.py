from dataclasses import dataclass
import hmac
from typing import Callable

from fastapi import Depends, Header, HTTPException

from app.config import get_settings


@dataclass(frozen=True)
class StaffIdentity:
    identity: str
    role: str


def current_staff(x_staff_token: str | None = Header(default=None, alias="X-Staff-Token")) -> StaffIdentity:
    settings = get_settings()
    credentials = (
        (settings.staff_advisor_token, StaffIdentity("demo-advisor", "advisor")),
        (settings.staff_support_token, StaffIdentity("demo-support", "support_staff")),
        (settings.staff_admin_token, StaffIdentity("demo-admin", "admin")),
    )
    if x_staff_token:
        for token, identity in credentials:
            if token and hmac.compare_digest(x_staff_token, token):
                return identity
    raise HTTPException(status_code=401, detail="Valid staff credentials are required")


def require_roles(*roles: str) -> Callable:
    def authorize(staff: StaffIdentity = Depends(current_staff)) -> StaffIdentity:
        if staff.role not in roles:
            raise HTTPException(status_code=403, detail="Your staff role cannot perform this action")
        return staff

    return authorize
