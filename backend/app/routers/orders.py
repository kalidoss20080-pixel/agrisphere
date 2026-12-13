import uuid
from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.commerce import InventoryItem, InventoryMovement, Order, OrderEvent, Product
from app.models.user import User
from app.schemas.schemas import OrderCreate, OrderEventCreate, OrderStatusUpdate
from app.services.notification_service import create_notification

router = APIRouter(tags=["Orders & Supply Chain"])


def serialize_order(o: Order, db: Session) -> dict:
    product = db.query(Product).filter(Product.id == o.product_id).first()
    buyer = db.query(User).filter(User.id == o.buyer_id).first()
    farmer = db.query(User).filter(User.id == o.farmer_id).first()
    return {
        "id": o.id,
        "order_code": o.order_code,
        "product_id": o.product_id,
        "product_title": product.title if product else "Produce Lot",
        "crop_name": product.crop_name if product else "",
        "buyer_id": o.buyer_id,
        "buyer_name": buyer.full_name if buyer else "Buyer",
        "farmer_id": o.farmer_id,
        "farmer_name": farmer.full_name if farmer else "Farmer",
        "quantity_kg": o.quantity_kg,
        "unit_price": o.unit_price,
        "total_amount": o.total_amount,
        "currency": o.currency,
        "status": o.status,
        "delivery_address": o.delivery_address,
        "buyer_notes": o.buyer_notes,
        "dispatch_carrier": o.dispatch_carrier,
        "tracking_number": o.tracking_number,
        "origin_location": o.origin_location,
        "destination_location": o.destination_location,
        "estimated_delivery_date": o.estimated_delivery_date.isoformat() if o.estimated_delivery_date else None,
        "is_delayed": o.is_delayed,
        "is_demo": o.is_demo,
        "created_at": o.created_at.isoformat() if o.created_at else None,
        "updated_at": o.updated_at.isoformat() if o.updated_at else None,
        "events": [
            {
                "id": e.id,
                "status": e.status,
                "location": e.location,
                "description": e.description,
                "is_simulated": e.is_simulated,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in o.events
        ],
    }


@router.post("/api/orders", status_code=201)
async def create_order(
    payload: OrderCreate,
    current_user: User = Depends(require_roles("buyer", "admin")),
    db: Session = Depends(get_db),
):
    # Transactional product & inventory reservation
    try:
        product = db.query(Product).filter(Product.id == payload.product_id, Product.is_active == True).first()
        if not product:
            raise HTTPException(status_code=404, detail="Active marketplace listing not found.")
        if payload.quantity_kg < product.min_order_kg:
            raise HTTPException(status_code=400, detail=f"Minimum order quantity is {product.min_order_kg} kg.")
        if product.available_quantity_kg < payload.quantity_kg:
            raise HTTPException(status_code=400, detail="Insufficient available quantity for this listing.")

        order_code = f"AGS-{uuid.uuid4().hex[:6].upper()}"
        total_amount = round(payload.quantity_kg * product.price_per_kg, 2)

        product.available_quantity_kg = round(product.available_quantity_kg - payload.quantity_kg, 2)
        if product.inventory_item_id:
            inv = db.query(InventoryItem).filter(InventoryItem.id == product.inventory_item_id).first()
            if inv:
                inv.reserved_kg = round(inv.reserved_kg + payload.quantity_kg, 2)

        order = Order(
            order_code=order_code,
            product_id=product.id,
            buyer_id=current_user.id,
            farmer_id=product.farmer_id,
            quantity_kg=payload.quantity_kg,
            unit_price=product.price_per_kg,
            total_amount=total_amount,
            currency=product.currency,
            status="Requested",
            delivery_address=payload.delivery_address,
            buyer_notes=payload.buyer_notes,
            origin_location=product.location,
            destination_location=payload.delivery_address,
            estimated_delivery_date=date.today() + timedelta(days=3),
        )
        db.add(order)
        db.flush()

        db.add(
            OrderEvent(
                order_id=order.id,
                status="Requested",
                location=payload.delivery_address,
                description=f"Purchase request submitted by {current_user.full_name} for {payload.quantity_kg} kg.",
                is_simulated=False,
            )
        )
        db.commit()
        db.refresh(order)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Order transaction failed: {exc}")

    await create_notification(
        db,
        product.farmer_id,
        "order",
        "New Buyer Purchase Request",
        f"{current_user.full_name} requested {payload.quantity_kg} kg of {product.crop_name} ({order.order_code}).",
        link="/orders",
    )
    await create_notification(
        db,
        current_user.id,
        "order",
        "Order Request Submitted",
        f"Order {order.order_code} submitted to farmer for confirmation.",
        link="/orders",
    )
    return serialize_order(order, db)


@router.get("/api/orders")
def list_orders(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Order)
    if current_user.role == "farmer":
        q = q.filter(Order.farmer_id == current_user.id)
    elif current_user.role == "buyer":
        q = q.filter(Order.buyer_id == current_user.id)
    rows = q.order_by(Order.created_at.desc()).all()
    return [serialize_order(o, db) for o in rows]


@router.get("/api/orders/{order_id}")
def get_order(order_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    o = db.query(Order).filter(Order.id == order_id).first()
    if not o:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role not in ("admin",) and current_user.id not in (o.buyer_id, o.farmer_id):
        raise HTTPException(status_code=403, detail="Access denied")
    return serialize_order(o, db)


@router.put("/api/orders/{order_id}/status")
async def update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    current_user: User = Depends(require_roles("farmer", "buyer", "admin")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if current_user.role == "buyer":
        if order.buyer_id != current_user.id or payload.status != "Cancelled":
            raise HTTPException(status_code=403, detail="Buyers may only cancel their own requested orders.")
    elif current_user.role == "farmer" and order.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    prev_status = order.status
    new_status = payload.status
    low_stock_alert = None

    try:
        product = db.query(Product).filter(Product.id == order.product_id).first()
        inv = db.query(InventoryItem).filter(InventoryItem.id == product.inventory_item_id).first() if (product and product.inventory_item_id) else None

        if prev_status == "Requested" and new_status == "Accepted" and inv:
            inv.quantity_kg = max(0.0, round(inv.quantity_kg - order.quantity_kg, 2))
            inv.reserved_kg = max(0.0, round(inv.reserved_kg - order.quantity_kg, 2))
            db.add(
                InventoryMovement(
                    inventory_item_id=inv.id,
                    change_kg=-order.quantity_kg,
                    reason=f"Order {order.order_code} Accepted",
                    reference_order_id=order.id,
                )
            )
            avail = inv.quantity_kg - inv.reserved_kg
            if avail <= inv.low_stock_threshold_kg:
                low_stock_alert = (inv.crop_name, avail)

        elif new_status == "Cancelled" and prev_status != "Cancelled":
            if product:
                product.available_quantity_kg = round(product.available_quantity_kg + order.quantity_kg, 2)
            if inv:
                if prev_status == "Requested":
                    inv.reserved_kg = max(0.0, round(inv.reserved_kg - order.quantity_kg, 2))
                else:
                    inv.quantity_kg = round(inv.quantity_kg + order.quantity_kg, 2)
                    db.add(
                        InventoryMovement(
                            inventory_item_id=inv.id,
                            change_kg=order.quantity_kg,
                            reason=f"Order {order.order_code} Cancelled",
                            reference_order_id=order.id,
                        )
                    )

        order.status = new_status
        if payload.dispatch_carrier is not None:
            order.dispatch_carrier = payload.dispatch_carrier
        if payload.tracking_number is not None:
            order.tracking_number = payload.tracking_number
        elif new_status == "Dispatched" and not order.tracking_number:
            order.tracking_number = f"TRK-{order.order_code}"
        if payload.estimated_delivery_date is not None:
            order.estimated_delivery_date = payload.estimated_delivery_date
        if payload.is_delayed is not None:
            order.is_delayed = payload.is_delayed

        db.add(
            OrderEvent(
                order_id=order.id,
                status=new_status,
                location=payload.location or order.origin_location,
                description=payload.description or f"Order status updated from {prev_status} to {new_status}.",
                is_simulated=new_status in ("Dispatched", "Delivered") and not payload.dispatch_carrier,
            )
        )
        db.commit()
        db.refresh(order)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Status update failed: {exc}")

    # Real-time notifications
    await create_notification(
        db,
        order.buyer_id,
        "order",
        f"Order {order.order_code}: {new_status}",
        f"Your order status is now '{new_status}'.",
        link="/supply-chain",
    )
    await create_notification(
        db,
        order.farmer_id,
        "order",
        f"Order {order.order_code}: {new_status}",
        f"Order status updated to '{new_status}'.",
        link="/orders",
    )
    if low_stock_alert:
        await create_notification(
            db,
            order.farmer_id,
            "inventory",
            "Low Stock Threshold Reached",
            f"Available {low_stock_alert[0]} is now {low_stock_alert[1]:.1f} kg after fulfilling {order.order_code}.",
            link="/inventory",
        )

    return serialize_order(order, db)


@router.post("/api/orders/{order_id}/events", status_code=201)
def add_order_event(
    order_id: int,
    payload: OrderEventCreate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if current_user.role == "farmer" and order.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    evt = OrderEvent(order_id=order.id, **payload.model_dump())
    db.add(evt)
    db.commit()
    db.refresh(order)
    return serialize_order(order, db)


@router.get("/api/supply-chain/tracking")
def supply_chain_tracking(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Order)
    if current_user.role == "farmer":
        q = q.filter(Order.farmer_id == current_user.id)
    elif current_user.role == "buyer":
        q = q.filter(Order.buyer_id == current_user.id)
    orders = q.order_by(Order.updated_at.desc()).all()

    status_counts = {}
    delayed_count = 0
    for o in orders:
        status_counts[o.status] = status_counts.get(o.status, 0) + 1
        if o.is_delayed:
            delayed_count += 1

    return {
        "shipments": [serialize_order(o, db) for o in orders],
        "analytics": {
            "total_orders": len(orders),
            "in_transit": status_counts.get("Dispatched", 0),
            "delivered": status_counts.get("Delivered", 0),
            "delayed": delayed_count,
            "status_breakdown": [{"status": k, "count": v} for k, v in status_counts.items()],
        },
        "tracking_note": "Simulated logistics GPS milestones are clearly marked when external carrier APIs are not connected.",
    }
