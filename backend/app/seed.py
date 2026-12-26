from datetime import date, timedelta
from sqlalchemy import select
from .models import User, Project, Member, Sprint, Issue
from .security import hash_password
from .events import emit

def seed_demo(db):
    if db.scalar(select(User.id).where(User.email == "demo@xora.local")):
        return
    people = [("Alex Morgan", "demo@xora.local"), ("Maya Patel", "maya@xora.local"),
              ("Sam Rivera", "sam@xora.local")]
    users = [User(name=name, email=email, password_hash=hash_password("XoraDemo!2026")) for name, email in people]
    db.add_all(users); db.flush()
    project = Project(name="Platform experience", key="PX", description="Build a faster, more intuitive customer platform.")
    db.add(project); db.flush()
    for idx, user in enumerate(users):
        db.add(Member(project_id=project.id, user_id=user.id, role="owner" if idx == 0 else "member"))
    sprint = Sprint(project_id=project.id, name="Sprint 04", goal="Ship the improved onboarding and dashboard.", status="active",
                    start_date=date.today()-timedelta(days=3), end_date=date.today()+timedelta(days=10))
    db.add(sprint); db.flush()
    samples = [
        ("Design empty states", "Create helpful empty-state patterns for the dashboard.", "todo", "medium", "story", 3, 1),
        ("Add organization settings", "Allow workspace owners to manage organization branding.", "todo", "high", "task", 5, 2),
        ("Investigate slow query", "Review the project list query for performance bottlenecks.", "todo", "urgent", "bug", 3, 0),
        ("Build dashboard layout", "Implement responsive layout with the new component system.", "in_progress", "high", "story", 8, 0),
        ("Integrate search API", "Connect global search to the project issue endpoint.", "in_progress", "medium", "task", 5, 2),
        ("Refactor notification panel", "Improve accessibility and reduce redundant requests.", "review", "low", "task", 3, 1),
        ("Fix account creation validation", "Display clear messages on invalid form fields.", "review", "high", "bug", 2, 2),
        ("Define navigation patterns", "Document the primary user journeys.", "done", "medium", "story", 3, 1),
        ("Configure CI checks", "Add automated lint and test checks to the pipeline.", "done", "low", "task", 2, 0),
        ("Improve audit search", "Support searching activity by issue key.", "todo", "medium", "task", 3, 0),
        ("Mobile onboarding", "Plan a streamlined setup experience for smaller screens.", "todo", "low", "epic", 8, 1),
    ]
    for number, (title, desc, status, pri, kind, points, owner) in enumerate(samples, 1):
        issue = Issue(project_id=project.id, number=number, title=title, description=desc,
                      status=status, priority=pri, type=kind, story_points=points,
                      assignee_id=users[owner].id, reporter_id=users[0].id,
                      sprint_id=sprint.id if number <= 9 else None)
        db.add(issue); db.flush()
        emit(db, project.id, "issue.created", users[0], issue_id=issue.id, issue_key=f"PX-{number}", title=title)
    project.next_issue = len(samples)
    emit(db, project.id, "project.created", users[0], name=project.name)
    db.commit()
