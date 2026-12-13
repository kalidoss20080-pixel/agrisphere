import base64
import json
from typing import Any, Dict

import httpx

from app.core.config import get_settings

settings = get_settings()

VISION_PROMPT = """You are an agricultural plant pathology assistant analysing a crop leaf image.
Respond ONLY with strict JSON matching this schema:
{
  "predicted_condition": "short condition name or 'Unable to determine reliably. Expert review recommended.'",
  "confidence": 0.0 to 1.0 or null if uncertain,
  "confidence_note": "brief explanation of certainty or uncertainty",
  "severity": "low" | "moderate" | "high" | "unknown",
  "visual_indicators": ["list of visible leaf indicators observed"],
  "recommendations": ["practical general crop-care steps without prescribing exact chemical dosages"],
  "recommend_expert_review": true or false
}
Rules:
- Never fabricate certainty. If the image is blurry, non-plant, or ambiguous, set predicted_condition to "Unable to determine reliably. Expert review recommended.", confidence to null, and recommend_expert_review to true.
- Do not prescribe exact pesticide dosages; advise consulting a local agronomist for chemical treatments.
"""


def _demo_vision_result(crop_type: str, filename: str, reason: str) -> Dict[str, Any]:
    lower = f"{crop_type} {filename}".lower()
    if "blur" in lower or "unclear" in lower or "unknown" in lower:
        return {
            "predicted_condition": "Unable to determine reliably. Expert review recommended.",
            "confidence": None,
            "confidence_note": "Demonstration mode: sample image marked ambiguous; expert review advised.",
            "severity": "unknown",
            "visual_indicators": [
                "Insufficient clear foliar lesion contrast in sample input",
                "Requires higher-resolution close-up of affected leaf surface",
            ],
            "recommendations": [
                "Capture a sharp daylight photo of both upper and lower leaf surfaces.",
                "Submit this case for Agricultural Expert review inside AgriSphere.",
            ],
            "recommend_expert_review": True,
            "analysis_mode": "demonstration",
            "source_label": f"Demonstration Mode ({reason})",
        }

    if "rice" in lower or "paddy" in lower:
        return {
            "predicted_condition": "Suspected Rice Leaf Blast / Brown Spot (Demo Sample)",
            "confidence": None,
            "confidence_note": "Demonstration mode output — not a live model prediction.",
            "severity": "moderate",
            "visual_indicators": [
                "Sample pattern: elliptical spindle-shaped lesions with greyish centres",
                "Yellowish halo along leaf margins in demonstration template",
            ],
            "recommendations": [
                "Avoid excessive nitrogen top-dressing during active leaf spotting.",
                "Maintain balanced field water levels without prolonged stagnation.",
                "Request an Agricultural Expert review before applying targeted fungicides.",
            ],
            "recommend_expert_review": True,
            "analysis_mode": "demonstration",
            "source_label": f"Demonstration Mode ({reason})",
        }

    if "tomato" in lower or "blight" in lower:
        return {
            "predicted_condition": "Suspected Early Blight / Leaf Spot (Demo Sample)",
            "confidence": None,
            "confidence_note": "Demonstration mode output — not a live model prediction.",
            "severity": "moderate",
            "visual_indicators": [
                "Sample pattern: concentric dark brown rings on older lower leaves",
                "Mild surrounding chlorosis (yellowing) visible in reference pattern",
            ],
            "recommendations": [
                "Prune heavily affected lower leaves and dispose away from the plot.",
                "Switch to base/drip watering to keep foliage dry.",
                "Consult an Agricultural Expert for region-approved management.",
            ],
            "recommend_expert_review": True,
            "analysis_mode": "demonstration",
            "source_label": f"Demonstration Mode ({reason})",
        }

    return {
        "predicted_condition": f"Foliar Stress / Nutrient Imbalance Pattern on {crop_type or 'Crop'} (Demo Sample)",
        "confidence": None,
        "confidence_note": "Demonstration mode output — configure AI_API_KEY for live multimodal vision analysis.",
        "severity": "low",
        "visual_indicators": [
            "Mild interveinal discoloration pattern in demonstration baseline",
            "No definitive severe necrotic lesions identified in sample mode",
        ],
        "recommendations": [
            "Cross-check recent soil nitrogen, potassium, and moisture readings.",
            "Monitor nearby plants over 48 hours for lesion spread.",
            "Request expert review if symptoms expand across the canopy.",
        ],
        "recommend_expert_review": False,
        "analysis_mode": "demonstration",
        "source_label": f"Demonstration Mode ({reason})",
    }


async def analyze_crop_image(
    image_bytes: bytes,
    mime_type: str,
    crop_type: str = "Unknown",
    filename: str = "leaf.jpg",
) -> Dict[str, Any]:
    """Analyze a crop leaf image using Gemini Vision API, or return a clearly labelled demonstration result."""
    if not settings.AI_API_KEY:
        return _demo_vision_result(crop_type, filename, "AI_API_KEY not configured")

    b64_img = base64.b64encode(image_bytes).decode("utf-8")
    user_text = f"Crop type reported by farmer: {crop_type or 'Unknown'}. Analyse this image carefully."

    try:
        if settings.AI_PROVIDER.lower() == "gemini":
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.AI_MODEL}:generateContent"
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": f"{VISION_PROMPT}\n\n{user_text}"},
                            {"inline_data": {"mime_type": mime_type or "image/jpeg", "data": b64_img}},
                        ]
                    }
                ],
                "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
            }
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, params={"key": settings.AI_API_KEY}, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    raw_text = (
                        data.get("candidates", [{}])[0]
                        .get("content", {})
                        .get("parts", [{}])[0]
                        .get("text", "{}")
                    )
                    parsed = json.loads(raw_text)
                    conf = parsed.get("confidence")
                    condition = parsed.get("predicted_condition") or "Unable to determine reliably. Expert review recommended."
                    if conf is not None and float(conf) < 0.45:
                        condition = "Unable to determine reliably. Expert review recommended."
                        parsed["recommend_expert_review"] = True
                    return {
                        "predicted_condition": condition,
                        "confidence": round(float(conf), 2) if conf is not None else None,
                        "confidence_note": parsed.get("confidence_note", "AI Vision model assessment."),
                        "severity": parsed.get("severity", "unknown"),
                        "visual_indicators": parsed.get("visual_indicators", []),
                        "recommendations": parsed.get("recommendations", []),
                        "recommend_expert_review": bool(parsed.get("recommend_expert_review", True)),
                        "analysis_mode": "live_ai",
                        "source_label": f"Live AI Vision ({settings.AI_MODEL})",
                    }
    except Exception as exc:
        return _demo_vision_result(crop_type, filename, f"Live AI temporarily unavailable: {type(exc).__name__}")

    return _demo_vision_result(crop_type, filename, "Live AI endpoint returned non-200 status")
