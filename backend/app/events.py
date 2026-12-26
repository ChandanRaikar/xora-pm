import uuid
from .models import Outbox
from .db import utcnow

def emit(db, project_id, kind, actor, **payload):
    event_id = str(uuid.uuid4())
    db.add(Outbox(id=event_id, kind=kind, project_id=project_id,
        payload={"actor_id": actor.id, "actor_name": actor.name, **payload}, created_at=utcnow()))
    return event_id
