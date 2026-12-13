from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.commerce import InventoryItem
from app.models.market_forecast import DemandForecast
from app.models.user import User
from app.schemas.schemas import ForecastGenerateRequest
from app.services.forecast_service import generate_demand_forecast

router = APIRouter(prefix="/api/forecast", tags=["AI Demand Forecasting"])


@router.post("/generate")
def create_forecast(
    payload: ForecastGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hist = payload.historical_series
    is_demo = False

    if not hist:
        # Derive a labelled demonstration seasonal baseline for standard crops if user doesn't supply custom points
        today = date.today()
        base_map = {"tomato": 460.0, "rice": 820.0, "groundnut": 340.0, "maize": 510.0}
        base = base_map.get(payload.crop_name.strip().lower(), 0.0)
        if base > 0:
            hist = [
                {
                    "date": (today - timedelta(days=20 - i)).isoformat(),
                    "demand_kg": round(base + i * 8.5 + ((i % 7) - 3) * 26, 1),
                }
                for i in range(21)
            ]
            is_demo = True
        else:
            hist = []

    inv_rows = (
        db.query(InventoryItem)
        .filter(InventoryItem.farmer_id == current_user.id, InventoryItem.crop_name.ilike(f"%{payload.crop_name}%"))
        .all()
    )
    total_inv = sum(max(0.0, i.quantity_kg - i.reserved_kg) for i in inv_rows)

    result = generate_demand_forecast(
        crop_name=payload.crop_name,
        market_location=payload.market_location,
        historical_points=hist,
        horizon_days=payload.horizon_days,
        current_inventory_kg=total_inv,
        is_demo=is_demo,
    )

    record = DemandForecast(
        user_id=current_user.id,
        crop_name=payload.crop_name,
        category=payload.category,
        market_location=payload.market_location,
        horizon_days=payload.horizon_days,
        model_used=result["model_used"],
        data_sufficient=result["data_sufficient"],
        historical_series=result["historical_series"],
        forecast_series=result["forecast_series"],
        recommendations=result["recommendations"],
        uncertainty_note=result["uncertainty_note"],
        is_demo=is_demo,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {"id": record.id, **result, "created_at": record.created_at.isoformat()}


@router.get("/history")
def list_forecasts(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(DemandForecast)
    if current_user.role != "admin":
        q = q.filter(DemandForecast.user_id == current_user.id)
    rows = q.order_by(DemandForecast.created_at.desc()).limit(25).all()
    return [
        {
            "id": r.id,
            "crop_name": r.crop_name,
            "category": r.category,
            "market_location": r.market_location,
            "horizon_days": r.horizon_days,
            "model_used": r.model_used,
            "data_sufficient": r.data_sufficient,
            "historical_series": r.historical_series,
            "forecast_series": r.forecast_series,
            "recommendations": r.recommendations,
            "uncertainty_note": r.uncertainty_note,
            "is_demo": r.is_demo,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
