from typing import Any, Dict

import httpx

from app.core.config import get_settings

settings = get_settings()


def _build_demo_advisor_reply(question: str, context: Dict[str, Any], language: str) -> str:
    crop = context.get("crop") or "your crop"
    location = context.get("location") or "your farm region"
    soil = context.get("latest_soil")
    weather = context.get("latest_weather")
    analysis = context.get("latest_analysis")

    if language == "ta":
        parts = [
            f"[செயல்முறை விளக்க முறை (Demonstration Mode) - AI_API_KEY அமைக்கப்பட்டால் நேரடி AI பதில் கிடைக்கும்]\n",
            f"வணக்கம்! {location} பகுதியில் உள்ள {crop} பயிருக்கான உங்கள் கேள்விக்குப் பதில்:",
        ]
        if soil:
            parts.append(
                f"• மண் நிலை: pH {soil.get('ph', 'N/A')}, ஈரப்பதம் {soil.get('moisture', 'N/A')}%, ஆரோக்கிய மதிப்பெண் {soil.get('health_score', 'N/A')}/100 ({soil.get('health_label', '')})."
            )
        if weather:
            parts.append(
                f"• வானிலை: {weather.get('temperature_c', 'N/A')}°C, ஈரப்பதம் {weather.get('humidity_pct', 'N/A')}%, மழை வாய்ப்பு {weather.get('rainfall_prob_pct', 'N/A')}%."
            )
        if analysis:
            parts.append(
                f"• சமீபத்திய பயிர் ஆய்வு: {analysis.get('predicted_condition')}."
            )
        parts.append(
            "\nபரிந்துரைகள்:\n"
            "1. மண் ஈரப்பதம் மற்றும் மழை முன்னறிவிப்புக்கு ஏற்ப நீர்ப்பாசனத்தைத் திட்டமிடுங்கள்.\n"
            "2. இலைகளில் புள்ளிகள் அல்லது நிற மாற்றம் அதிகரித்தால் தெளிவான புகைப்படத்துடன் வேளாண் நிபுணரின் (Expert Review) ஆலோசனையைப் பெறுங்கள்.\n"
            "3. துல்லியமான இரசாயன அளவுகளுக்கு எப்போதும் உள்ளூர் வேளாண் நிபுணரை அணுகவும்."
        )
        return "\n".join(parts)

    q_lower = question.lower()
    bullets = []
    if soil:
        bullets.append(
            f"- **Soil Snapshot ({soil.get('crop_type', crop)})**: pH {soil.get('ph', 'N/A')}, N={soil.get('nitrogen', 'N/A')}, P={soil.get('phosphorus', 'N/A')}, K={soil.get('potassium', 'N/A')}, Moisture={soil.get('moisture', 'N/A')}% (Score: {soil.get('health_score', 'N/A')}/100 — {soil.get('health_label', '')})."
        )
    if weather:
        bullets.append(
            f"- **Weather Context ({weather.get('location', location)})**: {weather.get('temperature_c')}°C, Humidity {weather.get('humidity_pct')}%, Rain probability {weather.get('rainfall_prob_pct')}% ({weather.get('condition')})."
        )
    if analysis:
        bullets.append(
            f"- **Latest Leaf Analysis**: {analysis.get('predicted_condition')} (Expert status: {analysis.get('expert_status')})."
        )

    guidance = [
        "1. **Immediate Observation**: Inspect 10–15 representative plants across the plot (upper and lower leaf surfaces) and note whether patterns are uniform or clustered.",
        "2. **Water & Nutrition Balance**: Align irrigation timing with the 7-day forecast above; avoid waterlogging if rainfall probability exceeds 60%.",
        "3. **Before Consulting an Expert**: Gather close-up daylight leaf photos, the latest soil test values, planting date, and recent input history.",
    ]
    if "soil" in q_lower or "ph" in q_lower or "fertil" in q_lower:
        guidance[0] = "1. **Soil Interpretation**: Compare your measured pH and NPK readings against crop target ranges in the Soil Intelligence module; address organic matter and pH balance before heavy fertilization."
    elif "disease" in q_lower or "leaf" in q_lower or "spot" in q_lower:
        guidance[0] = "1. **Disease Scouting**: Isolate visibly affected foliage where practical, avoid overhead watering during high humidity, and request Expert Review on your uploaded leaf case."
    elif "market" in q_lower or "sell" in q_lower or "price" in q_lower:
        guidance[0] = "1. **Market Timing**: Check Market Intelligence regional price spreads and run a 14-day Demand Forecast before scheduling harvest lots."

    context_block = "\n".join(bullets) if bullets else "- No farm soil/analysis records attached yet; providing general agronomic guidance."
    return (
        f"**[Demonstration Mode — configure `AI_API_KEY` for live LLM advisory]**\n\n"
        f"Here is a context-aware agricultural summary for **{crop}** in **{location}**:\n\n"
        f"**Connected Farm Context:**\n{context_block}\n\n"
        f"**Actionable Next Steps:**\n" + "\n".join(guidance) + "\n\n"
        f"_Uncertainty & Safety Note: AgriSphere AI does not prescribe exact pesticide or chemical dosages. For confirmed diagnosis or chemical treatment, consult a certified Agricultural Expert via the Expert Review workflow._"
    )


async def generate_advisor_response(
    question: str,
    context: Dict[str, Any],
    language: str = "en",
) -> tuple[str, str]:
    """Generate a context-aware multilingual advisor reply. Returns (text, source_mode)."""
    if not settings.AI_API_KEY:
        return _build_demo_advisor_reply(question, context, language), "demonstration"

    lang_name = "Tamil (தமிழ்)" if language == "ta" else "English"
    system_instruction = (
        f"You are AgriSphere AI Agricultural Advisor. Respond in {lang_name}. "
        "Use the farmer's real context provided below (crop, location, soil readings, weather, recent crop analysis, cultivation stage). "
        "Be clear, practical, and easy for farmers to understand. "
        "NEVER fabricate certainty or prescribe exact chemical/pesticide dosages; include clear uncertainty disclaimers and recommend consulting an Agricultural Expert when disease or soil correction requires lab/field confirmation."
    )
    prompt = f"{system_instruction}\n\nFarmer Context JSON:\n{context}\n\nFarmer Question:\n{question}"

    try:
        if settings.AI_PROVIDER.lower() == "gemini":
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.AI_MODEL}:generateContent"
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.4},
            }
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, params={"key": settings.AI_API_KEY}, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    text = (
                        data.get("candidates", [{}])[0]
                        .get("content", {})
                        .get("parts", [{}])[0]
                        .get("text", "")
                    )
                    if text.strip():
                        return text.strip(), f"live_ai ({settings.AI_MODEL})"
    except Exception:
        pass

    return _build_demo_advisor_reply(question, context, language), "demonstration"
