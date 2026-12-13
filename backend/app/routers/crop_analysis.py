from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.crop_analysis import CropAnalysis, ExpertReview
from app.models.user import User
from app.schemas.schemas import ExpertReviewCreate
from app.services.ai_vision import analyze_crop_image
from app.services.notification_service import create_notification
from app.services.storage_service import store_file, validate_image_upload

router = APIRouter(tags=["Crop Disease Detection & Expert Review"])


def serialize_analysis(a: CropAnalysis, db: Session) -> dict:
    farmer = db.query(User).filter(User.id == a.farmer_id).first()
    return {
        "id": a.id,
        "farmer_id": a.farmer_id,
        "farmer_name": farmer.full_name if farmer else "Farmer",
        "farm_id": a.farm_id,
        "crop_id": a.crop_id,
        "crop_type": a.crop_type,
        "image_url": a.image_url,
        "image_filename": a.image_filename,
        "predicted_condition": a.predicted_condition,
        "confidence": a.confidence,
        "confidence_note": a.confidence_note,
        "visual_indicators": a.visual_indicators or [],
        "recommendations": a.recommendations or [],
        "severity": a.severity,
        "analysis_mode": a.analysis_mode,
        "source_label": a.source_label,
        "expert_review_requested": a.expert_review_requested,
        "expert_status": a.expert_status,
        "notes": a.notes,
        "is_demo": a.is_demo,
        "created_at": a.created_at.isoformat() if a.created_at else None,
        "reviews": [
            {
                "id": r.id,
                "expert_id": r.expert_id,
                "status": r.status,
                "expert_diagnosis": r.expert_diagnosis,
                "recommendations": r.recommendations,
                "response_to_farmer": r.response_to_farmer,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in a.reviews
        ],
    }


@router.post("/api/crop-analysis", status_code=201)
async def create_crop_analysis(
    image: UploadFile = File(...),
    crop_type: str = Form("Unknown"),
    farm_id: Optional[int] = Form(None),
    crop_id: Optional[int] = Form(None),
    notes: str = Form(""),
    request_expert_review: bool = Form(False),
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    content = await image.read()
    validate_image_upload(image, content)
    image_url, storage_backend = await store_file(
        "crop-analyses",
        image.filename or "leaf.jpg",
        content,
        image.content_type or "image/jpeg",
    )

    ai_res = await analyze_crop_image(
        content,
        image.content_type or "image/jpeg",
        crop_type=crop_type,
        filename=image.filename or "leaf.jpg",
    )

    expert_req = request_expert_review or bool(ai_res.get("recommend_expert_review", False))
    expert_status = "pending" if expert_req else "not_requested"

    analysis = CropAnalysis(
        farmer_id=current_user.id,
        farm_id=farm_id,
        crop_id=crop_id,
        crop_type=crop_type or "Unknown",
        image_url=image_url,
        image_filename=image.filename or "leaf.jpg",
        predicted_condition=ai_res["predicted_condition"],
        confidence=ai_res.get("confidence"),
        confidence_note=ai_res.get("confidence_note", ""),
        visual_indicators=ai_res.get("visual_indicators", []),
        recommendations=ai_res.get("recommendations", []),
        severity=ai_res.get("severity", "unknown"),
        analysis_mode=ai_res.get("analysis_mode", "demonstration"),
        source_label=f"{ai_res.get('source_label', 'Demo')} • {storage_backend}",
        expert_review_requested=expert_req,
        expert_status=expert_status,
        notes=notes,
        is_demo=ai_res.get("analysis_mode") != "live_ai",
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    await create_notification(
        db,
        current_user.id,
        "analysis",
        "Crop Analysis Completed",
        f"{analysis.crop_type}: {analysis.predicted_condition}",
        link="/disease-detection",
    )

    if expert_req:
        experts = db.query(User).filter(User.role == "expert", User.is_active == True).all()
        for exp in experts:
            await create_notification(
                db,
                exp.id,
                "expert",
                "Expert Review Requested",
                f"{current_user.full_name} submitted a {analysis.crop_type} leaf case for review.",
                link=f"/expert/cases/{analysis.id}",
            )

    return serialize_analysis(analysis, db)


@router.get("/api/crop-analysis")
def list_crop_analyses(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(CropAnalysis)
    if current_user.role == "farmer":
        q = q.filter(CropAnalysis.farmer_id == current_user.id)
    items = q.order_by(CropAnalysis.created_at.desc()).all()
    return [serialize_analysis(a, db) for a in items]


@router.get("/api/crop-analysis/{analysis_id}")
def get_crop_analysis(analysis_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(CropAnalysis).filter(CropAnalysis.id == analysis_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Crop analysis not found")
    if current_user.role == "farmer" and item.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return serialize_analysis(item, db)


@router.post("/api/crop-analysis/{analysis_id}/request-expert")
async def request_expert(
    analysis_id: int,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    item = db.query(CropAnalysis).filter(CropAnalysis.id == analysis_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Crop analysis not found")
    if current_user.role == "farmer" and item.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    item.expert_review_requested = True
    if item.expert_status == "not_requested":
        item.expert_status = "pending"
    db.commit()
    db.refresh(item)

    experts = db.query(User).filter(User.role == "expert", User.is_active == True).all()
    for exp in experts:
        await create_notification(
            db,
            exp.id,
            "expert",
            "New Case Queued for Expert Review",
            f"{item.crop_type} analysis #{item.id} requires expert assessment.",
            link=f"/expert/cases/{item.id}",
        )
    return serialize_analysis(item, db)


@router.get("/api/expert/cases")
def list_expert_cases(
    status: Optional[str] = None,
    current_user: User = Depends(require_roles("expert", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(CropAnalysis)
    if status:
        q = q.filter(CropAnalysis.expert_status == status)
    cases = q.order_by(CropAnalysis.created_at.desc()).all()
    return [serialize_analysis(c, db) for c in cases]


@router.post("/api/expert/cases/{analysis_id}/review", status_code=201)
async def submit_expert_review(
    analysis_id: int,
    payload: ExpertReviewCreate,
    current_user: User = Depends(require_roles("expert", "admin")),
    db: Session = Depends(get_db),
):
    analysis = db.query(CropAnalysis).filter(CropAnalysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Case not found")

    review = ExpertReview(
        analysis_id=analysis.id,
        expert_id=current_user.id,
        status=payload.status,
        expert_diagnosis=payload.expert_diagnosis,
        recommendations=payload.recommendations,
        response_to_farmer=payload.response_to_farmer,
    )
    analysis.expert_status = payload.status
    analysis.expert_review_requested = True
    db.add(review)
    db.commit()
    db.refresh(analysis)

    await create_notification(
        db,
        analysis.farmer_id,
        "expert",
        "Expert Review Added",
        f"{current_user.full_name} marked your {analysis.crop_type} case as {payload.status}.",
        link="/disease-detection",
    )
    return serialize_analysis(analysis, db)


@router.get("/api/expert/trends")
def expert_trends(
    current_user: User = Depends(require_roles("expert", "admin")),
    db: Session = Depends(get_db),
):
    all_cases = db.query(CropAnalysis).all()
    by_crop = {}
    by_status = {}
    for c in all_cases:
        by_crop[c.crop_type] = by_crop.get(c.crop_type, 0) + 1
        by_status[c.expert_status] = by_status.get(c.expert_status, 0) + 1
    return {
        "total_cases": len(all_cases),
        "pending_cases": by_status.get("pending", 0),
        "reviewed_cases": by_status.get("reviewed", 0) + by_status.get("resolved", 0),
        "by_crop": [{"crop": k, "count": v} for k, v in by_crop.items()],
        "by_status": [{"status": k, "count": v} for k, v in by_status.items()],
    }
