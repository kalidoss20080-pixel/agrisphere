from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.commerce import InventoryItem, InventoryMovement, Order
from app.models.user import User
from app.schemas.schemas import InventoryCreate, InventoryUpdate
from app.services.notification_service import create_notification

router = APIRouter(prefix="/api/inventory", tags=["Smart Inventory Management"])


def serialize_inventory(item: InventoryItem) -> dict:
    available = max(0.0, round(item.quantity_kg - item.reserved_kg, 2))
    return {
        "id": item.id,
        "farmer_id": item.farmer_id,
        "farm_id": item.farm_id,
        "crop_name": item.crop_name,
        "category": item.category,
        "quantity_kg": item.quantity_kg,
        "reserved_kg": item.reserved_kg,
        "available_kg": available,
        "low_stock_threshold_kg": item.low_stock_threshold_kg,
        "is_low_stock": available <= item.low_stock_threshold_kg,
        "unit": item.unit,
        "harvest_date": item.harvest_date.isoformat() if item.harvest_date else None,
        "expiry_date": item.expiry_date.isoformat() if item.expiry_date else None,
        "storage_location": item.storage_location,
        "quality_grade": item.quality_grade,
        "is_demo": item.is_demo,
        "movements": [
            {
                "id": m.id,
                "change_kg": m.change_kg,
                "reason": m.reason,
                "reference_order_id": m.reference_order_id,
                "created_at": m.created_at.isoformat(),
            }
            for m in sorted(item.movements, key=lambda x: x.created_at, reverse=True)[:10]
        ],
    }


@router.get("")
def list_inventory(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(InventoryItem)
    if current_user.role == "farmer":
        q = q.filter(InventoryItem.farmer_id == current_user.id)
    items = q.order_by(InventoryItem.updated_at.desc()).all()
    return [serialize_inventory(i) for i in items]


@router.post("", status_code=201)
async def create_inventory(
    payload: InventoryCreate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    item = InventoryItem(farmer_id=current_user.id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)

    db.add(InventoryMovement(inventory_item_id=item.id, change_kg=item.quantity_kg, reason="Initial Harvest Stock Added"))
    db.commit()
    db.refresh(item)

    if item.quantity_kg <= item.low_stock_threshold_kg:
        await create_notification(
            db,
            current_user.id,
            "inventory",
            "Low Inventory Threshold Alert",
            f"{item.crop_name} stock ({item.quantity_kg} kg) is at or below threshold ({item.low_stock_threshold_kg} kg).",
            link="/inventory",
        )
    return serialize_inventory(item)


@router.put("/{item_id}")
async def update_inventory(
    item_id: int,
    payload: InventoryUpdate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    item = db.query(InventoryItem).filter(InventoryItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    if current_user.role == "farmer" and item.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    old_qty = item.quantity_kg
    if payload.quantity_kg is not None:
        delta = round(payload.quantity_kg - old_qty, 2)
        item.quantity_kg = payload.quantity_kg
        if delta != 0:
            db.add(InventoryMovement(inventory_item_id=item.id, change_kg=delta, reason=payload.reason))
    if payload.low_stock_threshold_kg is not None:
        item.low_stock_threshold_kg = payload.low_stock_threshold_kg
    if payload.storage_location is not None:
        item.storage_location = payload.storage_location
    if payload.quality_grade is not None:
        item.quality_grade = payload.quality_grade

    db.commit()
    db.refresh(item)

    available = item.quantity_kg - item.reserved_kg
    if available <= item.low_stock_threshold_kg:
        await create_notification(
            db,
            item.farmer_id,
            "inventory",
            "Low Stock Alert",
            f"Available {item.crop_name} dropped to {available:.1f} kg.",
            link="/inventory",
        )
    return serialize_inventory(item)


@router.get("/analytics")
def inventory_analytics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(InventoryItem)
    oq = db.query(Order).filter(Order.status.in_(["Requested", "Accepted", "Processing", "Ready for Dispatch"]))
    if current_user.role == "farmer":
        q = q.filter(InventoryItem.farmer_id == current_user.id)
        oq = oq.filter(Order.farmer_id == current_user.id)

    items = q.all()
    pending_orders = oq.count()
    by_crop = {}
    low_stock_items = []
    for i in items:
        avail = max(0.0, i.quantity_kg - i.reserved_kg)
        by_crop[i.crop_name] = by_crop.get(i.crop_name, 0.0) + avail
        if avail <= i.low_stock_threshold_kg:
            low_stock_items.append({"id": i.id, "crop_name": i.crop_name, "available_kg": avail})

    return {
        "total_stock_kg": round(sum(i.quantity_kg for i in items), 1),
        "total_available_kg": round(sum(max(0.0, i.quantity_kg - i.reserved_kg) for i in items), 1),
        "total_reserved_kg": round(sum(i.reserved_kg for i in items), 1),
        "pending_orders_count": pending_orders,
        "low_stock_count": len(low_stock_items),
        "low_stock_items": low_stock_items,
        "crop_breakdown": [{"crop": k, "available_kg": round(v, 1)} for k, v in by_crop.items()],
    }
