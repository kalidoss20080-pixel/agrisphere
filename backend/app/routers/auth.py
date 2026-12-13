from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models.system import AuditLog
from app.models.user import Role, User
from app.schemas.schemas import LoginRequest, ProfileUpdateRequest, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "phone": user.phone,
        "location": user.location,
        "region": user.region,
        "country": user.country,
        "language": user.language,
        "currency": user.currency,
        "measurement_unit": user.measurement_unit,
        "timezone_name": user.timezone_name,
        "bio": user.bio,
        "onboarding_completed": user.onboarding_completed,
        "is_active": user.is_active,
        "is_demo": user.is_demo,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    # Security: self-registration allows farmer/buyer/expert; admin accounts are restricted unless seeded
    requested_role = payload.role if payload.role in ("farmer", "expert", "buyer") else "farmer"
    role_obj = db.query(Role).filter(Role.name == requested_role).first()

    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=requested_role,
        role_id=role_obj.id if role_obj else None,
        phone=payload.phone,
        location=payload.location,
        region=payload.region,
        country=payload.country,
        language=payload.language,
        onboarding_completed=False,
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    db.add(AuditLog(user_id=user.id, action="USER_REGISTERED", entity_type="user", entity_id=str(user.id), details={"role": user.role}))
    db.commit()

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been deactivated.")

    db.add(AuditLog(user_id=user.id, action="USER_LOGIN", entity_type="user", entity_id=str(user.id), details={"role": user.role}))
    db.commit()

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.put("/me")
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    update_data = payload.model_dump(exclude_unset=True)
    if "role" in update_data and current_user.role != "admin":
        role_obj = db.query(Role).filter(Role.name == update_data["role"]).first()
        current_user.role_id = role_obj.id if role_obj else current_user.role_id
    for k, v in update_data.items():
        setattr(current_user, k, v)
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)
