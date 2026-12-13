from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.soil_weather import WeatherRecord
from app.models.user import User
from app.services.weather_service import fetch_weather

router = APIRouter(prefix="/api/weather", tags=["Weather Intelligence"])


@router.get("/current")
async def current_weather(
    location: str = "Coimbatore, India",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = await fetch_weather(location)
    rec = WeatherRecord(
        location=data["location"],
        latitude=data.get("latitude"),
        longitude=data.get("longitude"),
        temperature_c=data["temperature_c"],
        humidity_pct=data["humidity_pct"],
        rainfall_prob_pct=data["rainfall_prob_pct"],
        wind_kmh=data["wind_kmh"],
        condition=data["condition"],
        forecast_json=data["forecast"],
        advisories_json=data["advisories"],
        source=data["source"],
        is_demo=data["is_demo"],
    )
    db.add(rec)
    db.commit()
    return data


@router.get("/forecast")
async def weather_forecast(
    location: str = "Coimbatore, India",
    current_user: User = Depends(get_current_user),
):
    data = await fetch_weather(location)
    return {
        "location": data["location"],
        "forecast": data["forecast"],
        "advisories": data["advisories"],
        "source": data["source"],
        "is_demo": data["is_demo"],
        "last_updated": data["last_updated"],
    }


@router.get("/history")
def weather_history(
    location: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(WeatherRecord)
    if location:
        q = q.filter(WeatherRecord.location.ilike(f"%{location.strip()}%"))
    rows = q.order_by(WeatherRecord.fetched_at.desc()).limit(20).all()
    return [
        {
            "id": r.id,
            "location": r.location,
            "temperature_c": r.temperature_c,
            "humidity_pct": r.humidity_pct,
            "rainfall_prob_pct": r.rainfall_prob_pct,
            "wind_kmh": r.wind_kmh,
            "condition": r.condition,
            "source": r.source,
            "is_demo": r.is_demo,
            "fetched_at": r.fetched_at.isoformat() if r.fetched_at else None,
        }
        for r in rows
    ]
