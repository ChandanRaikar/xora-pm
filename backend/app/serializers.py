from .models import User, Project, Member, Issue, Sprint, Comment
from sqlalchemy import select

def user_view(u):
    return {"id": u.id, "name": u.name, "email": u.email} if u else None

def project_view(p, role=None):
    return {"id": p.id, "name": p.name, "key": p.key, "description": p.description,
            "role": role, "created_at": p.created_at}

def sprint_view(s):
    return {"id": s.id, "project_id": s.project_id, "name": s.name, "goal": s.goal,
            "status": s.status, "start_date": s.start_date, "end_date": s.end_date}

def issue_view(i, project, users):
    return {"id": i.id, "project_id": i.project_id, "key": f"{project.key}-{i.number}",
            "title": i.title, "description": i.description, "status": i.status,
            "priority": i.priority, "type": i.type, "assignee_id": i.assignee_id,
            "assignee": user_view(users.get(i.assignee_id)), "reporter_id": i.reporter_id,
            "reporter": user_view(users.get(i.reporter_id)), "sprint_id": i.sprint_id,
            "story_points": i.story_points, "due_date": i.due_date,
            "created_at": i.created_at, "updated_at": i.updated_at}

def project_users(db, project_id):
    return {u.id: u for u in db.scalars(select(User).join(Member, Member.user_id == User.id)
        .where(Member.project_id == project_id)).all()}

def comment_view(c, users):
    return {"id": c.id, "issue_id": c.issue_id, "body": c.body,
            "author": user_view(users.get(c.author_id)), "created_at": c.created_at}
