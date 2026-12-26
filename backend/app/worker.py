"""Two Kafka processes: transactional outbox relay and idempotent activity consumer."""
import asyncio
import json
import logging
import os
from datetime import datetime
from aiokafka import AIOKafkaProducer, AIOKafkaConsumer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from .db import Session, utcnow
from .models import Outbox, Activity

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("xora.events")
BROKERS = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
TOPIC = os.getenv("KAFKA_TOPIC", "xora.events.v1")

async def relay():
    producer = AIOKafkaProducer(bootstrap_servers=BROKERS, enable_idempotence=True)
    await producer.start()
    try:
        while True:
            try:
                # One relay instance for v0.1; lock makes additional instances safe
                # against simultaneous sends, though retries may still duplicate.
                with Session() as db:
                    row = db.scalar(select(Outbox).where(Outbox.published_at.is_(None))
                        .order_by(Outbox.created_at, Outbox.id).limit(1).with_for_update(skip_locked=True))
                    if row:
                        event = {"id": row.id, "project_id": row.project_id, "kind": row.kind,
                                 "payload": row.payload, "created_at": row.created_at.isoformat(), "version": 1}
                        await producer.send_and_wait(TOPIC, json.dumps(event).encode(), key=str(row.project_id).encode())
                        row.published_at = utcnow()
                        db.commit()
                        continue
            except Exception:
                log.exception("Relay failed; pending rows will be retried")
                await asyncio.sleep(3)
            await asyncio.sleep(0.75)
    finally:
        await producer.stop()

def persist_event(event):
    """Write an event once, including on an at-least-once Kafka redelivery."""
    if event.get("version") != 1:
        raise ValueError("Unsupported event version")
    with Session() as db:
        if not db.get(Activity, event["id"]):
            db.add(Activity(id=event["id"], project_id=event["project_id"], kind=event["kind"],
                            payload=event["payload"], created_at=datetime.fromisoformat(event["created_at"])))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                if not db.get(Activity, event["id"]):
                    raise

async def consume():
    consumer = AIOKafkaConsumer(TOPIC, bootstrap_servers=BROKERS, group_id="xora-activity-v1",
                               enable_auto_commit=False, auto_offset_reset="earliest")
    await consumer.start()
    try:
        async for message in consumer:
            event = json.loads(message.value)
            persist_event(event)
            # Commit only after the database transaction succeeds.
            await consumer.commit()
    finally:
        await consumer.stop()

if __name__ == "__main__":
    import sys
    role = sys.argv[1] if len(sys.argv) > 1 else "relay"
    if role not in ("relay", "consume"):
        raise SystemExit("Use relay or consume")
    asyncio.run(relay() if role == "relay" else consume())
