from datetime import date
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.market_forecast import MarketPrice

settings = get_settings()


def query_market_prices(
    db: Session,
    crop: Optional[str] = None,
    region: Optional[str] = None,
    market: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> Dict[str, Any]:
    q = db.query(MarketPrice)
    if crop:
        q = q.filter(MarketPrice.crop_name.ilike(f"%{crop.strip()}%"))
    if region:
        q = q.filter(MarketPrice.region.ilike(f"%{region.strip()}%"))
    if market:
        q = q.filter(MarketPrice.market_name.ilike(f"%{market.strip()}%"))
    if start_date:
        q = q.filter(MarketPrice.price_date >= start_date)
    if end_date:
        q = q.filter(MarketPrice.price_date <= end_date)

    rows = q.order_by(MarketPrice.price_date.desc(), MarketPrice.crop_name.asc()).all()
    is_live_api = bool(settings.MARKET_DATA_API_KEY)
    source_label = (
        "Configured External Market Feed"
        if is_live_api
        else "Demonstration Market Dataset (Sample Data — Not Live Mandi Quotes)"
    )

    items = [
        {
            "id": r.id,
            "crop_name": r.crop_name,
            "category": r.category,
            "market_name": r.market_name,
            "region": r.region,
            "min_price": r.min_price,
            "max_price": r.max_price,
            "modal_price": r.modal_price,
            "unit": r.unit,
            "currency": r.currency,
            "price_date": r.price_date.isoformat(),
            "source": r.source,
            "is_demo": r.is_demo,
        }
        for r in rows
    ]

    summary = {}
    if rows:
        modals = [r.modal_price for r in rows]
        summary = {
            "count": len(rows),
            "min_modal": round(min(modals), 2),
            "max_modal": round(max(modals), 2),
            "avg_modal": round(sum(modals) / len(modals), 2),
            "latest_date": rows[0].price_date.isoformat(),
        }

    return {
        "items": items,
        "summary": summary,
        "source": source_label,
        "is_demo": not is_live_api,
    }


def compute_market_trends(db: Session, crop: Optional[str] = None) -> Dict[str, Any]:
    q = db.query(MarketPrice)
    if crop:
        q = q.filter(MarketPrice.crop_name.ilike(f"%{crop.strip()}%"))
    rows = q.order_by(MarketPrice.price_date.asc()).all()

    by_date: Dict[str, List[float]] = {}
    by_market: Dict[str, List[float]] = {}
    by_crop: Dict[str, List[float]] = {}
    by_region: Dict[str, List[float]] = {}

    for r in rows:
        d = r.price_date.isoformat()
        by_date.setdefault(d, []).append(r.modal_price)
        by_market.setdefault(r.market_name, []).append(r.modal_price)
        by_crop.setdefault(r.crop_name, []).append(r.modal_price)
        by_region.setdefault(r.region, []).append(r.modal_price)

    time_series = [
        {"date": d, "avg_price": round(sum(vals) / len(vals), 2), "min": round(min(vals), 2), "max": round(max(vals), 2)}
        for d, vals in sorted(by_date.items())
    ]

    market_comparison = [
        {"market": m, "avg_price": round(sum(vals) / len(vals), 2), "latest_price": round(vals[-1], 2)}
        for m, vals in sorted(by_market.items())
    ]

    crop_comparison = []
    for c, vals in sorted(by_crop.items()):
        direction = "stable"
        pct = 0.0
        if len(vals) >= 2 and vals[0] > 0:
            pct = ((vals[-1] - vals[0]) / vals[0]) * 100.0
            direction = "up" if pct > 2.5 else ("down" if pct < -2.5 else "stable")
        crop_comparison.append(
            {
                "crop": c,
                "avg_price": round(sum(vals) / len(vals), 2),
                "latest_price": round(vals[-1], 2),
                "trend_direction": direction,
                "change_pct": round(pct, 1),
            }
        )

    regional_analysis = [
        {"region": reg, "avg_price": round(sum(vals) / len(vals), 2)}
        for reg, vals in sorted(by_region.items())
    ]

    return {
        "time_series": time_series,
        "market_comparison": market_comparison,
        "crop_comparison": crop_comparison,
        "regional_analysis": regional_analysis,
        "source": "Demonstration Market Dataset (Sample Data)" if not settings.MARKET_DATA_API_KEY else "Configured Market Feed",
        "is_demo": not bool(settings.MARKET_DATA_API_KEY),
    }
