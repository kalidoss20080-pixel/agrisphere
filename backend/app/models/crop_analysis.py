from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CropAnalysis(Base):
    __tablename__ = "crop_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    farm_id: Mapped[int | None] = mapped_column(ForeignKey("farms.id", ondelete="SET NULL"), nullable=True)
    crop_id: Mapped[int | None] = mapped_column(ForeignKey("crops.id", ondelete="SET NULL"), nullable=True)
    crop_type: Mapped[str] = mapped_column(String(100), default="Unknown")
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    image_filename: Mapped[str] = mapped_column(String(255), default="")
    predicted_condition: Mapped[str] = mapped_column(String(200), nullable=False)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    confidence_note: Mapped[str] = mapped_column(String(255), default="")
    visual_indicators: Mapped[list] = mapped_column(JSON, default=list)
    recommendations: Mapped[list] = mapped_column(JSON, default=list)
    severity: Mapped[str] = mapped_column(String(40), default="unknown")
    analysis_mode: Mapped[str] = mapped_column(String(40), default="demonstration")
    source_label: Mapped[str] = mapped_column(String(120), default="Demonstration Mode")
    expert_review_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    expert_status: Mapped[str] = mapped_column(String(40), default="not_requested", index=True)
    notes: Mapped[str] = mapped_column(Text, default="")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    reviews = relationship("ExpertReview", back_populates="analysis", cascade="all, delete-orphan")

    __table_args__ = (Index("ix_crop_analyses_status_created", "expert_status", "created_at"),)


class ExpertReview(Base):
    __tablename__ = "expert_reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("crop_analyses.id", ondelete="CASCADE"), nullable=False, index=True)
    expert_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(40), default="reviewed")
    expert_diagnosis: Mapped[str] = mapped_column(String(200), default="")
    recommendations: Mapped[str] = mapped_column(Text, nullable=False)
    response_to_farmer: Mapped[str] = mapped_column(Text, default="")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    analysis = relationship("CropAnalysis", back_populates="reviews")
