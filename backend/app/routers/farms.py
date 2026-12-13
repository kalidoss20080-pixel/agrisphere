from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.farm import Crop, Farm, FarmPlot
from app.models.user import User
from app.schemas.schemas import CropCreate, CropUpdate, FarmCreate, FarmUpdate, PlotCreate

router = APIRouter(tags=["Farms & Crops"])


def serialize_farm(farm: Farm) -> dict:
    return {
        "id": farm.id,
        "farmer_id": farm.farmer_id,
        "name": farm.name,
        "location": farm.location,
        "region": farm.region,
        "latitude": farm.latitude,
        "longitude": farm.longitude,
        "total_area_acres": farm.total_area_acres,
        "soil_type": farm.soil_type,
        "irrigation_type": farm.irrigation_type,
        "notes": farm.notes,
        "is_demo": farm.is_demo,
        "created_at": farm.created_at.isoformat() if farm.created_at else None,
        "plots": [
            {
                "id": p.id,
                "farm_id": p.farm_id,
                "name": p.name,
                "area_acres": p.area_acres,
                "soil_type": p.soil_type,
                "status": p.status,
            }
            for p in farm.plots
        ],
        "crops_count": len(farm.crops),
    }


def serialize_crop(crop: Crop) -> dict:
    return {
        "id": crop.id,
        "farm_id": crop.farm_id,
        "plot_id": crop.plot_id,
        "crop_name": crop.crop_name,
        "variety": crop.variety,
        "cultivation_stage": crop.cultivation_stage,
        "planting_date": crop.planting_date.isoformat() if crop.planting_date else None,
        "expected_harvest_date": crop.expected_harvest_date.isoformat() if crop.expected_harvest_date else None,
        "area_acres": crop.area_acres,
        "health_status": crop.health_status,
        "activities_notes": crop.activities_notes,
        "is_demo": crop.is_demo,
        "created_at": crop.created_at.isoformat() if crop.created_at else None,
    }


@router.get("/api/farms")
def list_farms(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Farm)
    if current_user.role == "farmer":
        q = q.filter(Farm.farmer_id == current_user.id)
    farms = q.order_by(Farm.created_at.desc()).all()
    return [serialize_farm(f) for f in farms]


@router.post("/api/farms", status_code=201)
def create_farm(
    payload: FarmCreate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    farm = Farm(farmer_id=current_user.id, **payload.model_dump())
    db.add(farm)
    db.commit()
    db.refresh(farm)
    return serialize_farm(farm)


@router.get("/api/farms/{farm_id}")
def get_farm(farm_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    farm = db.query(Farm).filter(Farm.id == farm_id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if current_user.role == "farmer" and farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return serialize_farm(farm)


@router.put("/api/farms/{farm_id}")
def update_farm(
    farm_id: int,
    payload: FarmUpdate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == farm_id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if current_user.role == "farmer" and farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(farm, k, v)
    db.commit()
    db.refresh(farm)
    return serialize_farm(farm)


@router.delete("/api/farms/{farm_id}")
def delete_farm(
    farm_id: int,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == farm_id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if current_user.role == "farmer" and farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    db.delete(farm)
    db.commit()
    return {"deleted": True, "id": farm_id}


@router.post("/api/farms/{farm_id}/plots", status_code=201)
def create_plot(
    farm_id: int,
    payload: PlotCreate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == farm_id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if current_user.role == "farmer" and farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    plot = FarmPlot(farm_id=farm.id, **payload.model_dump())
    db.add(plot)
    db.commit()
    db.refresh(plot)
    return {
        "id": plot.id,
        "farm_id": plot.farm_id,
        "name": plot.name,
        "area_acres": plot.area_acres,
        "soil_type": plot.soil_type,
        "status": plot.status,
    }


@router.get("/api/crops")
def list_crops(
    farm_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Crop).join(Farm)
    if current_user.role == "farmer":
        q = q.filter(Farm.farmer_id == current_user.id)
    if farm_id is not None:
        q = q.filter(Crop.farm_id == farm_id)
    crops = q.order_by(Crop.created_at.desc()).all()
    return [serialize_crop(c) for c in crops]


@router.post("/api/crops", status_code=201)
def create_crop(
    payload: CropCreate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == payload.farm_id).first()
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if current_user.role == "farmer" and farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot add crop to another user's farm")
    crop = Crop(**payload.model_dump())
    db.add(crop)
    db.commit()
    db.refresh(crop)
    return serialize_crop(crop)


@router.put("/api/crops/{crop_id}")
def update_crop(
    crop_id: int,
    payload: CropUpdate,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found")
    if current_user.role == "farmer" and crop.farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(crop, k, v)
    db.commit()
    db.refresh(crop)
    return serialize_crop(crop)


@router.delete("/api/crops/{crop_id}")
def delete_crop(
    crop_id: int,
    current_user: User = Depends(require_roles("farmer", "admin")),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found")
    if current_user.role == "farmer" and crop.farm.farmer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    db.delete(crop)
    db.commit()
    return {"deleted": True, "id": crop_id}
