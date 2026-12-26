import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Annotated
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select, update, or_, func, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .db import get_db, engine, Session as DBSession
from .models import User, Project, Member, Sprint, Issue, Comment, Activity
from .schemas import Register, Login, ProjectCreate, MemberAdd, SprintCreate, SprintUpdate, IssueCreate, IssueUpdate, CommentCreate, Status, Priority, IssueType
from .serializers import user_view, project_view, sprint_view, issue_view, project_users, comment_view
from .security import current_user, hash_password, verify_password, token_for
from .events import emit
from .seed import seed_demo

@asynccontextmanager
async def lifespan(app):
    if os.getenv("DEMO_SEED", "false").lower() == "true":
        with DBSession() as db:
            seed_demo(db)
    yield

app = FastAPI(title="Xora API", version="0.1.1", lifespan=lifespan)
api = APIRouter(prefix="/api/v1")
DB = Annotated[Session, Depends(get_db)]
Actor = Annotated[User, Depends(current_user)]

@app.get("/health")
def health(db: DB):
    db.execute(text("SELECT 1"))
    return {"status": "ok"}

def access(db, actor, project_id, owner_only=False):
    member = db.get(Member, (project_id, actor.id))
    if not member:
        raise HTTPException(404, "Project not found")
    if owner_only and member.role != "owner":
        raise HTTPException(403, "Project owner permission required")
    return db.get(Project, project_id), member

def get_issue(db, actor, issue_id):
    issue = db.get(Issue, issue_id)
    if not issue:
        raise HTTPException(404, "Issue not found")
    project, _ = access(db, actor, issue.project_id)
    return issue, project

def check_issue_links(db, project_id, data):
    if data.get("assignee_id") is not None and not db.get(Member, (project_id, data["assignee_id"])):
        raise HTTPException(422, "Assignee must be a member of the project")
    if data.get("sprint_id") is not None:
        sprint = db.get(Sprint, data["sprint_id"])
        if not sprint or sprint.project_id != project_id:
            raise HTTPException(422, "Sprint must belong to the project")

def commit_unique(db, detail):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, detail)

@api.post("/auth/register", status_code=201)
def register(data: Register, db: DB):
    user = User(name=data.name, email=data.email, password_hash=hash_password(data.password))
    db.add(user)
    commit_unique(db, "Email already registered")
    return {"access_token": token_for(user), "token_type": "bearer", "user": user_view(user)}

_DUMMY_HASH = hash_password("unused-dummy-password")

@api.post("/auth/login")
def login(data: Login, db: DB):
    user = db.scalar(select(User).where(User.email == data.email.strip().lower()))
    valid = verify_password(data.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not valid:
        raise HTTPException(401, "Invalid email or password")
    return {"access_token": token_for(user), "token_type": "bearer", "user": user_view(user)}

@api.get("/auth/me")
def me(actor: Actor):
    return user_view(actor)

@api.get("/projects")
def projects(db: DB, actor: Actor):
    rows = db.execute(select(Project, Member.role).join(Member, Member.project_id == Project.id)
                      .where(Member.user_id == actor.id).order_by(Project.created_at.desc())).all()
    return [project_view(project, role) for project, role in rows]

@api.post("/projects", status_code=201)
def create_project(data: ProjectCreate, db: DB, actor: Actor):
    p = Project(**data.model_dump())
    db.add(p)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Project key is already in use")
    db.add(Member(project_id=p.id, user_id=actor.id, role="owner"))
    emit(db, p.id, "project.created", actor, name=p.name)
    db.commit()
    return project_view(p, "owner")

@api.get("/projects/{project_id}")
def project(project_id: int, db: DB, actor: Actor):
    p, member = access(db, actor, project_id)
    return project_view(p, member.role)

@api.get("/projects/{project_id}/members")
def members(project_id: int, db: DB, actor: Actor):
    access(db, actor, project_id)
    rows = db.execute(select(User, Member.role).join(Member, Member.user_id == User.id)
                      .where(Member.project_id == project_id).order_by(User.name)).all()
    return [{**user_view(u), "role": role} for u, role in rows]

@api.post("/projects/{project_id}/members", status_code=201)
def add_member(project_id: int, data: MemberAdd, db: DB, actor: Actor):
    access(db, actor, project_id, owner_only=True)
    user = db.scalar(select(User).where(User.email == data.email.strip().lower()))
    if not user:
        raise HTTPException(404, "No registered user with that email")
    if db.get(Member, (project_id, user.id)):
        raise HTTPException(409, "User is already a member")
    db.add(Member(project_id=project_id, user_id=user.id, role="member"))
    emit(db, project_id, "member.added", actor, member_name=user.name)
    commit_unique(db, "User is already a member")
    return {**user_view(user), "role": "member"}

@api.get("/projects/{project_id}/sprints")
def sprints(project_id: int, db: DB, actor: Actor):
    access(db, actor, project_id)
    return [sprint_view(s) for s in db.scalars(select(Sprint).where(Sprint.project_id == project_id)
        .order_by(Sprint.created_at.desc())).all()]

@api.post("/projects/{project_id}/sprints", status_code=201)
def create_sprint(project_id: int, data: SprintCreate, db: DB, actor: Actor):
    access(db, actor, project_id)
    sprint = Sprint(project_id=project_id, **data.model_dump())
    db.add(sprint); db.flush()
    emit(db, project_id, "sprint.created", actor, sprint_id=sprint.id, name=sprint.name)
    db.commit()
    return sprint_view(sprint)

@api.patch("/sprints/{sprint_id}")
def update_sprint(sprint_id: int, data: SprintUpdate, db: DB, actor: Actor):
    s = db.get(Sprint, sprint_id)
    if not s:
        raise HTTPException(404, "Sprint not found")
    access(db, actor, s.project_id)
    # Serialize changes within a project to enforce one active sprint.
    db.execute(select(Project.id).where(Project.id == s.project_id).with_for_update()).scalar_one()
    db.refresh(s)
    if data.status == s.status:
        return sprint_view(s)
    if data.status not in {"planned": ["active"], "active": ["completed"], "completed": []}[s.status]:
        raise HTTPException(422, "Sprint must progress from planned to active to completed")
    if data.status == "active" and db.scalar(select(Sprint.id).where(Sprint.project_id == s.project_id,
            Sprint.status == "active", Sprint.id != s.id)):
        raise HTTPException(409, "Complete the current active sprint first")
    s.status = data.status
    emit(db, s.project_id, "sprint." + s.status, actor, sprint_id=s.id, name=s.name)
    db.commit()
    return sprint_view(s)

@api.get("/projects/{project_id}/issues")
def issues(project_id: int, db: DB, actor: Actor, q: str = Query(default="", max_length=200),
           status: Status | None = None, priority: Priority | None = None,
           type: IssueType | None = None, assignee_id: int | None = None,
           sprint_id: int | None = None, backlog: bool = False,
           limit: int = Query(200, ge=1, le=500), offset: int = Query(0, ge=0)):
    p, _ = access(db, actor, project_id)
    stmt = select(Issue).where(Issue.project_id == project_id)
    if q:
        terms = q.strip()
        match = []
        if terms.upper().startswith(p.key + "-"):
            number = terms[len(p.key)+1:]
            if number.isascii() and number.isdigit() and len(number) <= 10 and int(number) <= 2147483647:
                match.append(Issue.number == int(number))
        stmt = stmt.where(or_(Issue.title.ilike(f"%{terms}%"), Issue.description.ilike(f"%{terms}%"), *match))
    for col, value in [(Issue.status, status), (Issue.priority, priority), (Issue.type, type),
                       (Issue.assignee_id, assignee_id), (Issue.sprint_id, sprint_id)]:
        if value is not None:
            stmt = stmt.where(col == value)
    if backlog:
        stmt = stmt.where(Issue.sprint_id.is_(None))
    rows = db.scalars(stmt.order_by(Issue.number.desc()).offset(offset).limit(limit)).all()
    users = project_users(db, project_id)
    return [issue_view(i, p, users) for i in rows]

@api.post("/projects/{project_id}/issues", status_code=201)
def create_issue(project_id: int, data: IssueCreate, db: DB, actor: Actor):
    p, _ = access(db, actor, project_id)
    values = data.model_dump()
    check_issue_links(db, project_id, values)
    number = db.execute(update(Project).where(Project.id == project_id)
        .values(next_issue=Project.next_issue+1).returning(Project.next_issue)).scalar_one()
    issue = Issue(project_id=project_id, number=number, reporter_id=actor.id, **values)
    db.add(issue); db.flush()
    emit(db, project_id, "issue.created", actor, issue_id=issue.id, issue_key=f"{p.key}-{number}", title=issue.title)
    db.commit()
    return issue_view(issue, p, project_users(db, project_id))

@api.get("/issues/{issue_id}")
def issue_detail(issue_id: int, db: DB, actor: Actor):
    i, p = get_issue(db, actor, issue_id)
    return issue_view(i, p, project_users(db, p.id))

@api.patch("/issues/{issue_id}")
def update_issue(issue_id: int, data: IssueUpdate, db: DB, actor: Actor):
    i, p = get_issue(db, actor, issue_id)
    values = data.model_dump(exclude_unset=True)
    check_issue_links(db, p.id, values)
    fields = [key for key, value in values.items() if getattr(i, key) != value]
    previous = i.status
    for key in fields:
        setattr(i, key, values[key])
    if fields:
        emit(db, p.id, "issue.moved" if "status" in fields else "issue.updated", actor,
            issue_id=i.id, issue_key=f"{p.key}-{i.number}", title=i.title, fields=fields,
            previous_status=previous, status=i.status)
        db.commit()
    return issue_view(i, p, project_users(db, p.id))

@api.delete("/issues/{issue_id}", status_code=204)
def delete_issue(issue_id: int, db: DB, actor: Actor):
    i, p = get_issue(db, actor, issue_id)
    emit(db, p.id, "issue.deleted", actor, issue_id=i.id, issue_key=f"{p.key}-{i.number}", title=i.title)
    db.delete(i); db.commit()
    return Response(status_code=204)

@api.get("/issues/{issue_id}/comments")
def comments(issue_id: int, db: DB, actor: Actor):
    i, p = get_issue(db, actor, issue_id)
    rows = db.scalars(select(Comment).where(Comment.issue_id == i.id).order_by(Comment.created_at)).all()
    users = project_users(db, p.id)
    return [comment_view(c, users) for c in rows]

@api.post("/issues/{issue_id}/comments", status_code=201)
def comment(issue_id: int, data: CommentCreate, db: DB, actor: Actor):
    i, p = get_issue(db, actor, issue_id)
    c = Comment(issue_id=i.id, author_id=actor.id, body=data.body)
    db.add(c)
    emit(db, p.id, "issue.commented", actor, issue_id=i.id, issue_key=f"{p.key}-{i.number}", title=i.title)
    db.commit()
    return comment_view(c, {actor.id: actor})

@api.get("/projects/{project_id}/activity")
def activity(project_id: int, db: DB, actor: Actor, limit: int = Query(50, ge=1, le=200)):
    access(db, actor, project_id)
    rows = db.scalars(select(Activity).where(Activity.project_id == project_id)
        .order_by(Activity.created_at.desc()).limit(limit)).all()
    return [{"id": a.id, "kind": a.kind, "payload": a.payload, "created_at": a.created_at} for a in rows]

app.include_router(api)
