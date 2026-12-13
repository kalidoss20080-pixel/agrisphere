from collections import defaultdict
from typing import Dict, Set

from fastapi import WebSocket
from sqlalchemy.orm import Session

from app.models.system import Notification


class NotificationManager:
    """In-memory WebSocket connection registry keyed by user_id."""

    def __init__(self):
        self.connections: Dict[int, Set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.connections[user_id].add(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket):
        if user_id in self.connections:
            self.connections[user_id].discard(websocket)

    async def push_to_user(self, user_id: int, payload: dict):
        dead = []
        for ws in list(self.connections.get(user_id, [])):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(user_id, ws)


notification_manager = NotificationManager()


async def create_notification(
    db: Session,
    user_id: int,
    category: str,
    title: str,
    message: str,
    link: str = "",
    is_demo: bool = False,
) -> Notification:
    note = Notification(
        user_id=user_id,
        category=category,
        title=title,
        message=message,
        link=link,
        is_demo=is_demo,
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    await notification_manager.push_to_user(
        user_id,
        {
            "type": "notification",
            "data": {
                "id": note.id,
                "category": note.category,
                "title": note.title,
                "message": note.message,
                "link": note.link,
                "is_read": note.is_read,
                "created_at": note.created_at.isoformat(),
            },
        },
    )
    return note
