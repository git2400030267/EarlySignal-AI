from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import EngagementRecord, Student


SYNTHETIC_STUDENTS = [
    ("Avery Chen", "Computer Science", 2, (94, 90, 88), (92, 88, 86)),
    ("Jordan Patel", "Biology", 1, (91, 84, 82), (89, 82, 80)),
    ("Morgan Rivera", "Economics", 3, (88, 86, 90), (87, 85, 89)),
    ("Taylor Kim", "Psychology", 2, (96, 92, 91), (94, 90, 90)),
    ("Riley Thompson", "Mathematics", 4, (85, 80, 78), (83, 79, 77)),
    ("Casey Singh", "English", 1, (90, 87, 85), (88, 85, 83)),
    ("Cameron Brooks", "Chemistry", 3, (92, 89, 86), (90, 87, 84)),
    ("Quinn Davis", "History", 2, (86, 83, 81), (84, 82, 80)),
    ("Skyler Nguyen", "Computer Science", 1, (89, 91, 87), (86, 87, 85)),
    ("Reese Martin", "Sociology", 4, (93, 88, 90), (92, 87, 89)),
    ("Parker Wilson", "Physics", 2, (84, 86, 82), (81, 83, 80)),
    ("Rowan Garcia", "Political Science", 3, (90, 85, 88), (89, 83, 86)),
    ("Emerson Lee", "Business", 1, (95, 94, 92), (94, 92, 90)),
    ("Finley Ahmed", "Art", 2, (82, 79, 84), (79, 77, 82)),
    ("Dakota Johnson", "Nursing", 3, (97, 91, 89), (95, 90, 87)),
    ("Harper Wilson", "Environmental Science", 4, (87, 85, 83), (85, 82, 81)),
    ("Alex Morgan", "Communications", 2, (92, 90, 87), (91, 88, 86)),
    ("Sage Robinson", "Statistics", 1, (86, 82, 80), (83, 80, 78)),
    ("Charlie Park", "Design", 3, (91, 89, 86), (88, 86, 83)),
    ("Jamie Foster", "Education", 4, (89, 87, 85), (86, 84, 82)),
    ("Robin Clark", "Chemistry", 2, (93, 89, 91), (91, 87, 89)),
    ("Elliot Shah", "Economics", 3, (88, 84, 86), (86, 82, 84)),
]


DEMO_SCENARIO_CODES = ("SYN-DEMO-ATT", "SYN-DEMO-ASM", "SYN-DEMO-MULTI")


def _add_student(
    db: Session,
    code: str,
    name: str,
    program: str,
    previous: tuple[float, float, float],
    current: tuple[float, float, float],
) -> None:
    db.add(Student(
        student_code=code,
        display_name=name,
        program=program,
        year_of_study=2,
        engagement_records=[
            EngagementRecord(
                period=period,
                attendance_pct=values[0],
                assignment_completion_pct=values[1],
                learning_engagement_pct=values[2],
            )
            for period, values in (("previous", previous), ("current", current))
        ],
    ))


def seed_demo_scenarios(db: Session) -> int:
    """Add synthetic, threshold-targeted examples without changing existing records.

    Seeding is skipped if the database contains any non-synthetic student. Existing
    demo rows are keyed by student_code, so this operation is additive and repeatable.
    """
    settings = get_settings()
    existing_students = db.scalars(select(Student)).all()
    if not existing_students or any(not student.student_code.startswith("SYN-") for student in existing_students):
        return 0

    existing_codes = {student.student_code for student in existing_students}
    high_drop = settings.alert_high_individual_decline_pp
    moderate_drop = settings.alert_individual_decline_pp
    combined_count = settings.alert_combined_min_indicators
    combined_drop = max(
        settings.alert_combined_indicator_decline_pp,
        settings.alert_combined_total_decline_pp / combined_count,
    )
    combined_previous = (90.0, 90.0, 90.0)
    combined_current = list(combined_previous)
    for indicator_index in range(combined_count):
        combined_current[indicator_index] -= combined_drop

    scenarios = [
        (
            "SYN-DEMO-ATT", "Taylor Reed", "Environmental Science",
            (100.0, 92.0, 90.0), (100.0 - high_drop, 92.0, 90.0),
        ),
        (
            "SYN-DEMO-ASM", "Casey Brooks", "Business",
            (92.0, 90.0, 87.0), (92.0, 90.0 - moderate_drop, 87.0),
        ),
        (
            "SYN-DEMO-MULTI", "Jordan Ellis", "Psychology",
            combined_previous, tuple(combined_current),
        ),
    ]

    added = 0
    for code, name, program, previous, current in scenarios:
        if code in existing_codes:
            continue
        if min(*previous, *current) < 0:
            continue
        _add_student(db, code, name, program, previous, current)
        added += 1
    if added:
        db.commit()
    return added


def seed_students(db: Session, include_demo_scenarios: bool = False) -> None:
    if db.scalar(select(Student.id).limit(1)) is None:
        for index, (name, program, year, previous, current) in enumerate(SYNTHETIC_STUDENTS, start=1):
            db.add(Student(
                student_code=f"SYN-{index:04d}",
                display_name=name,
                program=program,
                year_of_study=year,
                engagement_records=[
                    EngagementRecord(
                        period=period,
                        attendance_pct=values[0],
                        assignment_completion_pct=values[1],
                        learning_engagement_pct=values[2],
                    )
                    for period, values in (("previous", previous), ("current", current))
                ],
            ))
        db.commit()
    if include_demo_scenarios and get_settings().seed_demo_scenarios:
        seed_demo_scenarios(db)
