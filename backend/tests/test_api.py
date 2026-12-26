from conftest import register
from app.db import Session
from app.models import Outbox
from sqlalchemy import select

BASE = "/api/v1"

def make_project(client, auth, key="FF"):
    r = client.post(BASE+"/projects", headers=auth, json={"key":key,"name":"Test project"})
    assert r.status_code == 201, r.text
    return r.json()

def test_auth_and_registration(client):
    assert client.get(BASE+"/projects").status_code == 401
    user, auth = register(client, "test@example.com")
    assert client.get(BASE+"/auth/me", headers=auth).json()["email"] == user["email"]
    assert client.post(BASE+"/auth/login", json={"email":"TEST@example.com","password":"test-password123"}).status_code == 200
    assert client.post(BASE+"/auth/login", json={"email":"test@example.com","password":"wrong"}).status_code == 401
    assert client.post(BASE+"/auth/register", json={"email":"test@example.com","name":"Duplicate","password":"test-password123"}).status_code == 409

def test_issue_crud_and_outbox(client):
    user, auth = register(client, "owner@example.com")
    p = make_project(client, auth)
    path = BASE+f"/projects/{p['id']}/issues"
    r = client.post(path, headers=auth, json={"title":"First task","priority":"high","assignee_id":user["id"]})
    assert r.status_code == 201, r.text
    issue = r.json()
    assert issue["key"] == "FF-1" and issue["assignee"]["id"] == user["id"]
    r = client.post(path, headers=auth, json={"title":"Second task"})
    assert r.json()["key"] == "FF-2"
    detail = BASE+f"/issues/{issue['id']}"
    r=client.patch(detail,headers=auth,json={"status":"in_progress","story_points":5})
    assert r.status_code == 200 and r.json()["status"]=="in_progress"
    assert client.patch(detail,headers=auth,json={"title":None}).status_code == 422
    assert client.get(path+"?q=FF-1",headers=auth).json()[0]["id"]==issue["id"]
    assert client.get(path+"?status=in_progress",headers=auth).json()[0]["id"]==issue["id"]
    assert client.post(detail+"/comments",headers=auth,json={"body":"Looks good"}).status_code==201
    assert client.get(detail+"/comments",headers=auth).json()[0]["body"]=="Looks good"
    assert client.delete(detail,headers=auth).status_code==204
    assert client.get(detail,headers=auth).status_code==404
    with Session() as db:
        events=db.scalars(select(Outbox).where(Outbox.project_id==p["id"])).all()
        kinds={e.kind for e in events}
        assert {"project.created","issue.created","issue.moved","issue.commented","issue.deleted"}<=kinds
        assert all(e.published_at is None for e in events)

def test_project_boundary_and_member_permissions(client):
    owner, auth = register(client,"owner@example.com")
    member, memberauth = register(client,"member@example.com")
    outsider, outsiderauth = register(client,"outside@example.com")
    p=make_project(client,auth); path=BASE+f"/projects/{p['id']}"
    assert client.get(path,headers=memberauth).status_code==404
    assert client.post(path+"/issues",headers=auth,json={"title":"A","assignee_id":outsider["id"]}).status_code==422
    assert client.post(path+"/members",headers=auth,json={"email":member["email"]}).status_code==201
    assert client.get(path,headers=memberauth).status_code==200
    assert client.post(path+"/members",headers=memberauth,json={"email":outsider["email"]}).status_code==403
    issue=client.post(path+"/issues",headers=memberauth,json={"title":"Member task","assignee_id":member["id"]}).json()
    assert client.get(BASE+f"/issues/{issue['id']}",headers=outsiderauth).status_code==404
    assert client.delete(BASE+f"/issues/{issue['id']}",headers=outsiderauth).status_code==404
    assert client.get(path+"/activity",headers=outsiderauth).status_code==404
    assert client.get(BASE+"/projects",headers=outsiderauth).json()==[]

def test_sprint_transitions_and_cross_project_assignment(client):
    _,auth=register(client,"owner@example.com")
    p=make_project(client,auth); p2=make_project(client,auth,"OTHER")
    path=BASE+f"/projects/{p['id']}"
    r=client.post(path+"/sprints",headers=auth,json={"name":"Sprint 1","start_date":"2026-01-02","end_date":"2026-01-01"})
    assert r.status_code==422
    a=client.post(path+"/sprints",headers=auth,json={"name":"Sprint 1"}).json()
    b=client.post(path+"/sprints",headers=auth,json={"name":"Sprint 2"}).json()
    assert client.patch(BASE+f"/sprints/{a['id']}",headers=auth,json={"status":"active"}).status_code==200
    assert client.patch(BASE+f"/sprints/{b['id']}",headers=auth,json={"status":"active"}).status_code==409
    assert client.post(BASE+f"/projects/{p2['id']}/issues",headers=auth,json={"title":"Cross","sprint_id":a["id"]}).status_code==422
    assert client.patch(BASE+f"/sprints/{a['id']}",headers=auth,json={"status":"completed"}).status_code==200
    assert client.patch(BASE+f"/sprints/{b['id']}",headers=auth,json={"status":"active"}).status_code==200

def test_activity_projection_idempotency(client):
    from app.worker import persist_event
    _,auth=register(client,"owner@example.com")
    p=make_project(client,auth)
    with Session() as db:
        outbox=db.scalar(select(Outbox).where(Outbox.project_id==p["id"]))
        event={"id":outbox.id,"version":1,"project_id":outbox.project_id,
               "kind":outbox.kind,"payload":outbox.payload,"created_at":outbox.created_at.isoformat()}
    persist_event(event)
    persist_event(event)
    items=client.get(BASE+f"/projects/{p['id']}/activity",headers=auth).json()
    assert len(items)==1 and items[0]["id"]==event["id"]
