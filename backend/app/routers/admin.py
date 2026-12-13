from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import require_roles
from app.models.commerce import InventoryItem, Order, Product
from app.models.crop_analysis import CropAnalysis
from app.models.farm import Crop, Farm
from app.models.soil_weather import SoilRecord
from app.models.system import AuditLog
from app.models.user import Role, User
from app.schemas.schemas import AdminUserUpdate

router = APIRouter(prefix="/api/admin", tags=["Admin Command Centre"])
settings = get_settings()


@router.get("/analytics")
def admin_analytics(
    region: Optional[str] = None,
    crop: Optional[str] = None,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).all()
    farms_q = db.query(Farm)
    crops_q = db.query(Crop)
    if region:
        farms_q = farms_q.filter(Farm.region.ilike(f"%{region}%"))
    if crop:
        crops_q = crops_q.filter(Crop.crop_name.ilike(f"%{crop}%"))

    farms = farms_q.all()
    crops = crops_q.all()
    analyses = db.query(CropAnalysis).all()
    orders = db.query(Order).all()
    products = db.query(Product).filter(Product.is_active == True).all()
    inventory = db.query(InventoryItem).all()
    soil_count = db.query(SoilRecord).count()

    pending_reviews = sum(1 for a in analyses if a.expert_status == "pending")
    demo_users = sum(1 for u in users if u.is_demo)

    role_counts = {}
    region_counts = {}
    for u in users:
        role_counts[u.role] = role_counts.get(u.role, 0) + 1
        reg = u.region or "Unspecified"
        region_counts[reg] = region_counts.get(reg, 0) + 1

    crop_counts = {}
    for c in crops:
        crop_counts[c.crop_name] = crop_counts.get(c.crop_name, 0) + 1

    order_status_counts = {}
    for o in orders:
        order_status_counts[o.status] = order_status_counts.get(o.status, 0) + 1

    return {
        "kpis": {
            "total_users": len(users),
            "demo_users": demo_users,
            "total_farmers": role_counts.get("farmer", 0),
            "active_farms": len(farms),
            "crop_analysis_requests": len(analyses),
            "pending_expert_reviews": pending_reviews,
            "marketplace_listings": len(products),
            "total_orders": len(orders),
            "total_inventory_kg": round(sum(i.quantity_kg for i in inventory), 1),
            "soil_readings": soil_count,
        },
        "role_distribution": [{"role": k, "count": v} for k, v in role_counts.items()],
        "regional_activity": [{"region": k, "users": v} for k, v in region_counts.items()],
        "crop_distribution": [{"crop": k, "count": v} for k, v in crop_counts.items()],
        "order_status_breakdown": [{"status": k, "count": v} for k, v in order_status_counts.items()],
        "integrations": settings.integration_status(),
        "data_note": "Includes clearly marked demonstration records where is_demo=true alongside live user activity.",
    }


@router.get("/users")
def admin_users(current_user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "region": u.region,
            "is_active": u.is_active,
            "is_demo": u.is_demo,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]


@router.put("/users/{user_id}")
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.role is not None:
        role_obj = db.query(Role).filter(Role.name == payload.role).first()
        u.role = payload.role
        u.role_id = role_obj.id if role_obj else u.role_id
    if payload.is_active is not None:
        u.is_active = payload.is_active
    db.add(AuditLog(user_id=current_user.id, action="ADMIN_UPDATE_USER", entity_type="user", entity_id=str(u.id), details=payload.model_dump(exclude_none=True)))
    db.commit()
    db.refresh(u)
    return {"id": u.id, "role": u.role, "is_active": u.is_active}


@router.get("/roles")
def admin_roles(current_user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    roles = db.query(Role).all()
    return [{"id": r.id, "name": r.name, "display_name": r.display_name, "description": r.description, "permissions": r.permissions} for r in roles]


@router.get("/activity")
def admin_activity(current_user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(60).all()
    return [
        {
            "id": l.id,
            "user_id": l.user_id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]


@router.get("/system-health")
def system_health(current_user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.query(User).limit(1).all()
    except Exception:
        db_ok = False
    return {
        "status": "healthy" if db_ok else "degraded",
        "database_connected": db_ok,
        "environment": settings.ENVIRONMENT,
        "integrations": settings.integration_status(),
    }
