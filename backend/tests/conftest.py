import os
import tempfile
from pathlib import Path
path = Path(tempfile.mkdtemp()) / "test.db"
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "sqlite:///" + str(path))
os.environ["JWT_SECRET"] = "test-secret-only-please-never-use-in-a-live-environment"
os.environ["DEMO_SEED"] = "false"

import pytest
from fastapi.testclient import TestClient
from app.db import Base, engine
from app.main import app

@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(engine)

def register(client, email, name="Test User"):
    r = client.post("/api/v1/auth/register", json={"email":email,"name":name,"password":"test-password123"})
    assert r.status_code == 201, r.text
    body = r.json()
    return body["user"], {"Authorization": "Bearer " + body["access_token"]}
