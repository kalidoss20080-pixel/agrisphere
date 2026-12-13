from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.advisor import AdvisorConversation, AdvisorMessage
from app.models.crop_analysis import CropAnalysis
from app.models.farm import Crop, Farm
from app.models.soil_weather import SoilRecord, WeatherRecord
from app.models.user import User
from app.schemas.schemas import AdvisorChatRequest
from app.services.ai_advisor import generate_advisor_response

router = APIRouter(prefix="/api/advisor", tags=["AI Agricultural Advisor"])


@router.post("/chat")
async def advisor_chat(
    payload: AdvisorChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = None
    if payload.conversation_id:
        conv = (
            db.query(AdvisorConversation)
            .filter(AdvisorConversation.id == payload.conversation_id, AdvisorConversation.user_id == current_user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
    else:
        conv = AdvisorConversation(
            user_id=current_user.id,
            title=payload.question[:80],
            crop_context=payload.crop_context,
            location_context=payload.location_context or current_user.location,
            language=payload.language,
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    # Assemble connected farm intelligence context
    farm = db.query(Farm).filter(Farm.farmer_id == current_user.id).first()
    crop_row = (
        db.query(Crop)
        .join(Farm)
        .filter(Farm.farmer_id == current_user.id)
        .order_by(Crop.created_at.desc())
        .first()
    )
    soil_row = (
        db.query(SoilRecord)
        .filter(SoilRecord.farmer_id == current_user.id)
        .order_by(SoilRecord.measured_at.desc())
        .first()
    )
    analysis_row = (
        db.query(CropAnalysis)
        .filter(CropAnalysis.farmer_id == current_user.id)
        .order_by(CropAnalysis.created_at.desc())
        .first()
    )
    weather_row = db.query(WeatherRecord).order_by(WeatherRecord.fetched_at.desc()).first()

    context = {
        "crop": payload.crop_context or (crop_row.crop_name if crop_row else "General Crops"),
        "cultivation_stage": crop_row.cultivation_stage if crop_row else "unknown",
        "location": payload.location_context or (farm.location if farm else current_user.location or "India"),
        "latest_soil": {
            "crop_type": soil_row.crop_type,
            "ph": soil_row.ph,
            "nitrogen": soil_row.nitrogen,
            "phosphorus": soil_row.phosphorus,
            "potassium": soil_row.potassium,
            "moisture": soil_row.moisture,
            "health_score": soil_row.health_score,
            "health_label": soil_row.health_label,
        }
        if soil_row
        else None,
        "latest_weather": {
            "location": weather_row.location,
            "temperature_c": weather_row.temperature_c,
            "humidity_pct": weather_row.humidity_pct,
            "rainfall_prob_pct": weather_row.rainfall_prob_pct,
            "condition": weather_row.condition,
        }
        if weather_row
        else None,
        "latest_analysis": {
            "predicted_condition": analysis_row.predicted_condition,
            "expert_status": analysis_row.expert_status,
        }
        if analysis_row
        else None,
    }

    user_msg = AdvisorMessage(
        conversation_id=conv.id,
        sender="user",
        content=payload.question,
        context_snapshot=context,
        source_mode="user_input",
    )
    db.add(user_msg)

    reply_text, mode = await generate_advisor_response(payload.question, context, language=payload.language)
    ai_msg = AdvisorMessage(
        conversation_id=conv.id,
        sender="assistant",
        content=reply_text,
        context_snapshot=context,
        source_mode=mode,
        is_demo=(mode == "demonstration"),
    )
    db.add(ai_msg)
    db.commit()
    db.refresh(ai_msg)

    return {
        "conversation_id": conv.id,
        "title": conv.title,
        "language": payload.language,
        "source_mode": mode,
        "context_used": context,
        "reply": {
            "id": ai_msg.id,
            "sender": ai_msg.sender,
            "content": ai_msg.content,
            "source_mode": ai_msg.source_mode,
            "created_at": ai_msg.created_at.isoformat(),
        },
    }


@router.get("/history")
def advisor_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    convs = (
        db.query(AdvisorConversation)
        .filter(AdvisorConversation.user_id == current_user.id)
        .order_by(AdvisorConversation.updated_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "title": c.title,
            "crop_context": c.crop_context,
            "location_context": c.location_context,
            "language": c.language,
            "created_at": c.created_at.isoformat(),
            "messages": [
                {
                    "id": m.id,
                    "sender": m.sender,
                    "content": m.content,
                    "source_mode": m.source_mode,
                    "created_at": m.created_at.isoformat(),
                }
                for m in c.messages
            ],
        }
        for c in convs
    ]
