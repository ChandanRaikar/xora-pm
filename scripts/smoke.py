#!/usr/bin/env python3
"""Exercise the running frontend proxy, API, database, and Kafka activity projection."""
import argparse
import json
import time
import uuid
from urllib.request import Request, urlopen
from urllib.error import HTTPError

parser = argparse.ArgumentParser()
parser.add_argument("--base-url", default="http://localhost:3000/api/backend")
parser.add_argument("--skip-kafka", action="store_true", help="For API-only local development")
args = parser.parse_args()
base = args.base_url.rstrip("/")

def req(path, method="GET", data=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        with urlopen(Request(base + path, method=method, headers=headers,
                            data=json.dumps(data).encode() if data is not None else None), timeout=20) as r:
            return json.load(r) if r.status != 204 else None
    except HTTPError as e:
        raise RuntimeError(f"{method} {path}: HTTP {e.code} {e.read().decode()}") from e

suffix = uuid.uuid4().hex[:7]
auth = req("/auth/register", "POST", {"name": "Smoke test", "email": f"smoke-{suffix}@example.test",
                                      "password": "SmokePass-" + uuid.uuid4().hex})
token = auth["access_token"]
project = req("/projects", "POST", {"key": "T"+suffix.upper(), "name": "Smoke test " + suffix}, token)
pid = project["id"]
sprint = req(f"/projects/{pid}/sprints", "POST", {"name": "Smoke sprint"}, token)
req(f"/sprints/{sprint['id']}", "PATCH", {"status":"active"}, token)
issue = req(f"/projects/{pid}/issues", "POST", {"title":"Deployment smoke task","sprint_id":sprint["id"]}, token)
moved = req(f"/issues/{issue['id']}", "PATCH", {"status":"done"}, token)
assert moved["status"] == "done"
req(f"/issues/{issue['id']}/comments", "POST", {"body":"Smoke test passed"}, token)
assert len(req(f"/issues/{issue['id']}/comments", token=token)) == 1
print("PASS: frontend proxy, auth, projects, sprints, issues, comments, PostgreSQL-backed API")
if not args.skip_kafka:
    for _ in range(45):
        events = req(f"/projects/{pid}/activity", token=token)
        if any(e["kind"] == "issue.moved" and e["payload"].get("issue_id") == issue["id"] for e in events):
            print("PASS: transactional outbox → Kafka → activity consumer")
            break
        time.sleep(2)
    else:
        raise SystemExit("FAIL: activity event not projected within 90 seconds; inspect relay/consumer logs.")
print("Smoke test complete. Created a test account and project:", project["key"])
