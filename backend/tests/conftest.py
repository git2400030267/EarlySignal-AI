import pytest
from contextlib import asynccontextmanager
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.seed import seed_students


@pytest.fixture
def client():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=test_engine)
    with TestingSessionLocal() as db:
        seed_students(db)

    def override_get_db():
        with TestingSessionLocal() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    original_lifespan = app.router.lifespan_context

    @asynccontextmanager
    async def test_lifespan(_app):
        yield

    app.router.lifespan_context = test_lifespan
    with TestClient(app) as test_client:
        app.state.test_session_factory = TestingSessionLocal
        yield test_client
    del app.state.test_session_factory
    app.router.lifespan_context = original_lifespan
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture
def create_alert(client):
    from app.models import EngagementRecord

    with client.app.state.test_session_factory() as db:
        current = db.query(EngagementRecord).filter_by(student_id=1, period="current").one()
        current.attendance_pct = 55
        current.assignment_completion_pct = 88
        current.learning_engagement_pct = 86
        db.commit()
    response = client.post("/api/v1/alerts/generate", headers={"X-Staff-Token": "demo-advisor-token"})
    assert response.status_code == 200
    assert response.json()["generated_count"] == 1
    return response.json()["alerts"][0]
