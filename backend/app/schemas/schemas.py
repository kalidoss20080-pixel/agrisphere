from datetime import date, datetime
from typing import Any, List, Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: str = Field(default="farmer", pattern="^(farmer|expert|buyer|admin)$")
    phone: str = ""
    location: str = ""
    region: str = "Tamil Nadu, India"
    country: str = "India"
    language: str = "en"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = Field(default=None, pattern="^(farmer|expert|buyer)$")
    phone: Optional[str] = None
    location: Optional[str] = None
    region: Optional[str] = None
    country: Optional[str] = None
    language: Optional[str] = None
    currency: Optional[str] = None
    measurement_unit: Optional[str] = None
    timezone_name: Optional[str] = None
    bio: Optional[str] = None
    onboarding_completed: Optional[bool] = None


class FarmCreate(BaseModel):
    name: str = Field(min_length=2, max_length=140)
    location: str = Field(min_length=2, max_length=160)
    region: str = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    total_area_acres: float = Field(default=1.0, gt=0)
    soil_type: str = "Loamy"
    irrigation_type: str = "Drip"
    notes: str = ""


class FarmUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    region: Optional[str] = None
    total_area_acres: Optional[float] = Field(default=None, gt=0)
    soil_type: Optional[str] = None
    irrigation_type: Optional[str] = None
    notes: Optional[str] = None


class PlotCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    area_acres: float = Field(default=0.5, gt=0)
    soil_type: str = "Loamy"
    status: str = "active"


class CropCreate(BaseModel):
    farm_id: int
    plot_id: Optional[int] = None
    crop_name: str = Field(min_length=1, max_length=100)
    variety: str = ""
    cultivation_stage: str = "vegetative"
    planting_date: Optional[date] = None
    expected_harvest_date: Optional[date] = None
    area_acres: float = Field(default=1.0, gt=0)
    health_status: str = "healthy"
    activities_notes: str = ""


class CropUpdate(BaseModel):
    crop_name: Optional[str] = None
    variety: Optional[str] = None
    cultivation_stage: Optional[str] = None
    expected_harvest_date: Optional[date] = None
    health_status: Optional[str] = None
    activities_notes: Optional[str] = None


class ExpertReviewCreate(BaseModel):
    status: str = Field(default="reviewed", pattern="^(reviewed|resolved|needs_more_info)$")
    expert_diagnosis: str = ""
    recommendations: str = Field(min_length=3)
    response_to_farmer: str = ""


class SoilRecordCreate(BaseModel):
    farm_id: Optional[int] = None
    crop_type: str = "General"
    soil_type: str = "Loamy"
    location: str = ""
    ph: Optional[float] = Field(default=None, ge=0, le=14)
    nitrogen: Optional[float] = Field(default=None, ge=0)
    phosphorus: Optional[float] = Field(default=None, ge=0)
    potassium: Optional[float] = Field(default=None, ge=0)
    moisture: Optional[float] = Field(default=None, ge=0, le=100)
    temperature: Optional[float] = None
    data_source: str = "Manual Entry"
    measured_at: Optional[datetime] = None


class AdvisorChatRequest(BaseModel):
    conversation_id: Optional[int] = None
    question: str = Field(min_length=2, max_length=2000)
    crop_context: str = ""
    location_context: str = ""
    language: str = "en"


class ForecastGenerateRequest(BaseModel):
    crop_name: str = Field(min_length=1, max_length=100)
    category: str = "Vegetables"
    market_location: str = "Chennai Koyambedu"
    horizon_days: int = Field(default=14, ge=3, le=30)
    historical_series: Optional[List[dict]] = None


class InventoryCreate(BaseModel):
    farm_id: Optional[int] = None
    crop_name: str = Field(min_length=1, max_length=100)
    category: str = "Produce"
    quantity_kg: float = Field(ge=0)
    low_stock_threshold_kg: float = Field(default=50.0, ge=0)
    harvest_date: Optional[date] = None
    expiry_date: Optional[date] = None
    storage_location: str = "Main Warehouse"
    quality_grade: str = "Grade A"


class InventoryUpdate(BaseModel):
    quantity_kg: Optional[float] = Field(default=None, ge=0)
    low_stock_threshold_kg: Optional[float] = Field(default=None, ge=0)
    storage_location: Optional[str] = None
    quality_grade: Optional[str] = None
    reason: str = "Manual Adjustment"


class ProductCreate(BaseModel):
    inventory_item_id: Optional[int] = None
    title: str = Field(min_length=2, max_length=160)
    crop_name: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=80)
    description: str = ""
    available_quantity_kg: float = Field(gt=0)
    min_order_kg: float = Field(default=10.0, gt=0)
    price_per_kg: float = Field(gt=0)
    currency: str = "INR"
    location: str = Field(min_length=2, max_length=150)
    quality_grade: str = "Grade A"
    image_url: str = ""


class ProductUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    available_quantity_kg: Optional[float] = Field(default=None, ge=0)
    price_per_kg: Optional[float] = Field(default=None, gt=0)
    location: Optional[str] = None
    quality_grade: Optional[str] = None
    is_active: Optional[bool] = None


class OrderCreate(BaseModel):
    product_id: int
    quantity_kg: float = Field(gt=0)
    delivery_address: str = Field(min_length=3, max_length=300)
    buyer_notes: str = ""


class OrderStatusUpdate(BaseModel):
    status: str = Field(
        pattern="^(Requested|Accepted|Processing|Ready for Dispatch|Dispatched|Delivered|Cancelled)$"
    )
    dispatch_carrier: Optional[str] = None
    tracking_number: Optional[str] = None
    estimated_delivery_date: Optional[date] = None
    location: Optional[str] = None
    description: Optional[str] = None
    is_delayed: Optional[bool] = None


class OrderEventCreate(BaseModel):
    status: str
    location: str = ""
    description: str = ""
    is_simulated: bool = True


class AdminUserUpdate(BaseModel):
    role: Optional[str] = Field(default=None, pattern="^(farmer|expert|buyer|admin)$")
    is_active: Optional[bool] = None
