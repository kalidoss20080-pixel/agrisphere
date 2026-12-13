from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.services.market_service import compute_market_trends, query_market_prices

router = APIRouter(prefix="/api/market", tags=["Market Price Intelligence"])


@router.get("/prices")
def get_market_prices(
    crop: Optional[str] = None,
    region: Optional[str] = None,
    market: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return query_market_prices(db, crop=crop, region=region, market=market, start_date=start_date, end_date=end_date)


@router.get("/trends")
def get_market_trends(
    crop: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return compute_market_trends(db, crop=crop)
