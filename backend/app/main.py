from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.rate_limit import RateLimitMiddleware
from app.core.security import decode_token
import app.models  # noqa: F401
from app.routers import admin, advisor, auth, crop_analysis, farms, forecast, inventory, market, marketplace, notifications, orders, soil, weather
from app.services.notification_service import notification_manager
from app.services.seed import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    warnings = settings.validate_startup()
    for w in warnings:
        print(f"[AgriSphere Config Warning] {w}")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="AgriSphere API",
    description="AI-Powered Smart Agriculture, Crop Intelligence and Supply Chain Ecosystem",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware, max_requests_per_minute=settings.RATE_LIMIT_PER_MINUTE)

uploads_dir = Path(settings.LOCAL_UPLOAD_DIR)
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.include_router(auth.router)
app.include_router(farms.router)
app.include_router(crop_analysis.router)
app.include_router(soil.router)
app.include_router(weather.router)
app.include_router(advisor.router)
app.include_router(market.router)
app.include_router(forecast.router)
app.include_router(inventory.router)
app.include_router(marketplace.router)
app.include_router(orders.router)
app.include_router(notifications.router)
app.include_router(admin.router)


@app.get("/health", tags=["Health"])
def health_check():
    db_ok = True
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "AgriSphere API",
        "version": settings.APP_VERSION,
        "database": "connected" if db_ok else "disconnected",
    }


@app.websocket("/ws/notifications")
async def notifications_ws(websocket: WebSocket, token: str = ""):
    payload = decode_token(token) if token else None
    if not payload or "sub" not in payload:
        await websocket.close(code=1008)
        return
    user_id = int(payload["sub"])
    await notification_manager.connect(user_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        notification_manager.disconnect(user_id, websocket)
