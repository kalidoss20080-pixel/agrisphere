from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.soil_weather import SoilRecord
from app.models.user import User
from app.schemas.schemas import SoilRecordCreate
from app.services.soil_service import evaluate_soil_record, get_reference_ranges, parse_soil_csv

router = APIRouter(prefix="/api/soil-records", tags=["Soil Intelligence"])


def serialize_soil(r: SoilRecord) -> dict:
    eval_res = evaluate_soil_record(r.crop_type, r.ph, r.nitrogen, r.phosphorus, r.potassium, r.moisture, r.temperature)
    return {
        "id": r.id,
        "farmer_id": r.farmer_id,
        "farm_id": r.farm_id,
        "crop_type": r.crop_type,
        "soil_type": r.soil_type,
        "location": r.location,
        "ph": r.ph,
        "nitrogen": r.nitrogen,
        "phosphorus": r.phosphorus,
        "potassium": r.potassium,
        "moisture": r.moisture,
        "temperature": r.temperature,
        "health_score": r.health_score,
        "health_label": r.health_label,
        "missing_fields": r.missing_fields or [],
        "recommendations": r.recommendations or [],
        "comparisons": eval_res["comparisons"],
        "data_source": r.data_source,
        "measured_at": r.measured_at.isoformat() if r.measured_at else None,
        "is_demo": r.is_demo,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


@router.post("", status_code=201)
def create_soil_record(
    payload: SoilRecordCreate,
    current_user: User = Depends(require_roles("farmer", "expert", "admin")),
    db: Session = Depends(get_db),
):
    eval_res = evaluate_soil_record(
        payload.crop_type,
        payload.ph,
        payload.nitrogen,
        payload.phosphorus,
        payload.potassium,
        payload.moisture,
        payload.temperature,
    )
    record = SoilRecord(
        farmer_id=current_user.id,
        farm_id=payload.farm_id,
        crop_type=payload.crop_type,
        soil_type=payload.soil_type,
        location=payload.location,
        ph=payload.ph,
        nitrogen=payload.nitrogen,
        phosphorus=payload.phosphorus,
        potassium=payload.potassium,
        moisture=payload.moisture,
        temperature=payload.temperature,
        health_score=eval_res["health_score"],
        health_label=eval_res["health_label"],
        missing_fields=eval_res["missing_fields"],
        recommendations=eval_res["recommendations"],
        data_source=payload.data_source,
        measured_at=payload.measured_at or datetime.now(timezone.utc),
        is_demo=False,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return serialize_soil(record)


@router.post("/upload-csv", status_code=201)
async def upload_soil_csv(
    file: UploadFile = File(...),
    farm_id: Optional[int] = None,
    current_user: User = Depends(require_roles("farmer", "expert", "admin")),
    db: Session = Depends(get_db),
):
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")
    content = await file.read()
    if len(content) == 0 or len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="CSV file must be between 1 byte and 2 MB.")
    rows = parse_soil_csv(content)
    if not rows:
        raise HTTPException(status_code=400, detail="No valid soil records found in CSV.")

    created = []
    for row in rows[:50]:
        eval_res = evaluate_soil_record(
            row["crop_type"],
            row["ph"],
            row["nitrogen"],
            row["phosphorus"],
            row["potassium"],
            row["moisture"],
            row["temperature"],
        )
        rec = SoilRecord(
            farmer_id=current_user.id,
            farm_id=farm_id,
            crop_type=row["crop_type"],
            soil_type=row["soil_type"],
            location=row["location"],
            ph=row["ph"],
            nitrogen=row["nitrogen"],
            phosphorus=row["phosphorus"],
            potassium=row["potassium"],
            moisture=row["moisture"],
            temperature=row["temperature"],
            health_score=eval_res["health_score"],
            health_label=eval_res["health_label"],
            missing_fields=eval_res["missing_fields"],
            recommendations=eval_res["recommendations"],
            data_source=f"CSV Import ({file.filename})",
            measured_at=row["measured_at"],
            is_demo=False,
        )
        db.add(rec)
        created.append(rec)
    db.commit()
    for c in created:
        db.refresh(c)
    return {"imported_count": len(created), "records": [serialize_soil(c) for c in created]}


@router.get("")
def list_soil_records(
    farm_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(SoilRecord)
    if current_user.role == "farmer":
        q = q.filter(SoilRecord.farmer_id == current_user.id)
    if farm_id is not None:
        q = q.filter(SoilRecord.farm_id == farm_id)
    records = q.order_by(SoilRecord.measured_at.desc()).all()
    return [serialize_soil(r) for r in records]


@router.get("/analytics")
def soil_analytics(
    crop_type: str = "General",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(SoilRecord)
    if current_user.role == "farmer":
        q = q.filter(SoilRecord.farmer_id == current_user.id)
    records = q.order_by(SoilRecord.measured_at.asc()).all()
    refs = get_reference_ranges(crop_type)

    trend = [
        {
            "date": r.measured_at.date().isoformat() if r.measured_at else "",
            "ph": r.ph,
            "nitrogen": r.nitrogen,
            "phosphorus": r.phosphorus,
            "potassium": r.potassium,
            "moisture": r.moisture,
            "health_score": r.health_score,
            "crop_type": r.crop_type,
        }
        for r in records
    ]
    avg_score = round(sum(r.health_score for r in records) / len(records), 1) if records else 0.0
    return {
        "total_readings": len(records),
        "average_health_score": avg_score,
        "reference_ranges": {k: {"min": v[0], "max": v[1], "unit": v[2]} for k, v in refs.items()},
        "trend": trend,
        "latest": serialize_soil(records[-1]) if records else None,
    }
