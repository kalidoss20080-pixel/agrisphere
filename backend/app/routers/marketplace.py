from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user, require_roles
from app.models.commerce import Product
from app.models.user import User
from app.schemas.schemas import ProductCreate, ProductUpdate
from app.services.storage_service import store_file, validate_image_upload

router = APIRouter(prefix="/api/products", tags=["Marketplace"])


def serialize_product(p: Product, db: Session) -> dict:
    farmer = db.query(User).filter(User.id == p.farmer_id).first()
    return {
        "id": p.id,
        "farmer_id": p.farmer_id,
        "farmer_name": farmer.full_name if farmer else "AgriSphere Farmer",
        "inventory_item_id": p.inventory_item_id,
        "title": p.title,
        "crop_name": p.crop_name,
        "category": p.category,
        "description": p.description,
        "available_quantity_kg": p.available_quantity_kg,
        "min_order_kg": p.min_order_kg,
        "price_per_kg": p.price_per_kg,
        "currency": p.currency,
        "location": p.location,
        "quality_grade": p.quality_grade,
        "image_url": p.image_url,
        "is_active": p.is_active,
        "is_demo": p.is_demo,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


@router.get("")
def list_products(
    crop: Optional[str] = None,
    category: Optional[str] = None,
    location: Optional[str] = None,
    max_price: Optional[float] = None,
    mine_only: bool = False,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(Product)
    if mine_only and current_user:
        q = q.filter(Product.farmer_id == current_user.id)
    else:
        q = q.filter(Product.is_active == True)
    if crop:
        q = q.filter((Product.crop_name.ilike(f"%{crop.strip()}%")) | (Product.title.ilike(f"%{crop.strip()}%")))
    if category:
        q = q.filter(Product.category.ilike(f"%{category.strip()}%"))
    if location:
        q = q.filter(Product.location.ilike(f"%{location.strip()}%"))
    if max_price is not None:
        q = q.filter(Product.price_per_kg <= max_price)

    rows = q.order_by(Product.created_at.desc()).all()
    return [serialize_product(p, db) for p in rows]


@router.post("", status_code=201)
def create_product(
    payload: ProductCreate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    product = Product(farmer_id=current_user.id, **payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return serialize_product(product, db)


@router.post("/upload-image")
async def upload_product_image(
    image: UploadFile = File(...),
    current_user: User = Depends(require_roles("farmer", "admin")),
):
    content = await image.read()
    validate_image_upload(image, content)
    url, backend = await store_file("products", image.filename or "product.jpg", content, image.content_type or "image/jpeg")
    return {"image_url": url, "storage_backend": backend}


@router.get("/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize_product(p, db)


@router.put("/{product_id}")
def update_product(
    product_id: int,
    payload: ProductUpdate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    if current_user.role == "farmer" and p.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(p, k, v)
    db.commit()
    db.refresh(p)
    return serialize_product(p, db)


@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    if current_user.role == "farmer" and p.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    p.is_active = False
    db.commit()
    return {"deleted": True, "id": product_id}
