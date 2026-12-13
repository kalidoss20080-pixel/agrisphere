import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

CROP_REFERENCE_RANGES: Dict[str, Dict[str, Tuple[float, float, str]]] = {
    "Rice": {
        "ph": (5.5, 6.8, "pH"),
        "nitrogen": (80.0, 140.0, "kg/ha"),
        "phosphorus": (30.0, 60.0, "kg/ha"),
        "potassium": (35.0, 70.0, "kg/ha"),
        "moisture": (55.0, 85.0, "%"),
        "temperature": (22.0, 34.0, "°C"),
    },
    "Tomato": {
        "ph": (6.0, 6.8, "pH"),
        "nitrogen": (90.0, 150.0, "kg/ha"),
        "phosphorus": (45.0, 80.0, "kg/ha"),
        "potassium": (100.0, 180.0, "kg/ha"),
        "moisture": (45.0, 70.0, "%"),
        "temperature": (18.0, 29.0, "°C"),
    },
    "Maize": {
        "ph": (5.8, 7.2, "pH"),
        "nitrogen": (100.0, 160.0, "kg/ha"),
        "phosphorus": (40.0, 75.0, "kg/ha"),
        "potassium": (50.0, 100.0, "kg/ha"),
        "moisture": (40.0, 65.0, "%"),
        "temperature": (20.0, 32.0, "°C"),
    },
    "Cotton": {
        "ph": (6.0, 7.8, "pH"),
        "nitrogen": (70.0, 120.0, "kg/ha"),
        "phosphorus": (35.0, 65.0, "kg/ha"),
        "potassium": (40.0, 80.0, "kg/ha"),
        "moisture": (35.0, 60.0, "%"),
        "temperature": (22.0, 35.0, "°C"),
    },
    "Groundnut": {
        "ph": (6.0, 7.0, "pH"),
        "nitrogen": (20.0, 50.0, "kg/ha"),
        "phosphorus": (40.0, 70.0, "kg/ha"),
        "potassium": (40.0, 75.0, "kg/ha"),
        "moisture": (35.0, 60.0, "%"),
        "temperature": (22.0, 32.0, "°C"),
    },
    "General": {
        "ph": (6.0, 7.2, "pH"),
        "nitrogen": (60.0, 130.0, "kg/ha"),
        "phosphorus": (30.0, 65.0, "kg/ha"),
        "potassium": (40.0, 90.0, "kg/ha"),
        "moisture": (40.0, 70.0, "%"),
        "temperature": (18.0, 32.0, "°C"),
    },
}


def get_reference_ranges(crop_type: str) -> Dict[str, Tuple[float, float, str]]:
    for key in CROP_REFERENCE_RANGES:
        if key.lower() == (crop_type or "").strip().lower():
            return CROP_REFERENCE_RANGES[key]
    return CROP_REFERENCE_RANGES["General"]


def evaluate_soil_record(
    crop_type: str,
    ph: Optional[float],
    nitrogen: Optional[float],
    phosphorus: Optional[float],
    potassium: Optional[float],
    moisture: Optional[float],
    temperature: Optional[float],
) -> Dict[str, Any]:
    """Compare soil readings against crop reference ranges, detect missing inputs, and compute advisories."""
    refs = get_reference_ranges(crop_type)
    inputs = {
        "ph": ph,
        "nitrogen": nitrogen,
        "phosphorus": phosphorus,
        "potassium": potassium,
        "moisture": moisture,
        "temperature": temperature,
    }

    missing_fields: List[str] = []
    recommendations: List[str] = []
    param_scores: List[float] = []
    comparisons: List[Dict[str, Any]] = []

    for param, value in inputs.items():
        low, high, unit = refs[param]
        if value is None:
            missing_fields.append(param)
            comparisons.append(
                {
                    "parameter": param,
                    "value": None,
                    "min_optimal": low,
                    "max_optimal": high,
                    "unit": unit,
                    "status": "missing",
                }
            )
            continue

        if low <= value <= high:
            status = "optimal"
            score = 100.0
        elif value < low:
            status = "low"
            deficit_ratio = (low - value) / max(low, 1.0)
            score = max(30.0, 100.0 - deficit_ratio * 100.0)
            if param == "ph":
                recommendations.append(
                    f"Soil pH ({value:.1f}) is acidic for {crop_type or 'this crop'} (target {low}–{high}). Consider agricultural lime after lab confirmation."
                )
            elif param == "moisture":
                recommendations.append(
                    f"Soil moisture ({value:.1f}%) is below optimal ({low}–{high}%). Review irrigation scheduling and mulching."
                )
            else:
                recommendations.append(
                    f"{param.capitalize()} ({value:.1f} {unit}) is below target ({low}–{high} {unit}). Incorporate compost or targeted basal nutrition."
                )
        else:
            status = "high"
            excess_ratio = (value - high) / max(high, 1.0)
            score = max(35.0, 100.0 - excess_ratio * 90.0)
            if param == "ph":
                recommendations.append(
                    f"Soil pH ({value:.1f}) is alkaline for {crop_type or 'this crop'} (target {low}–{high}). Organic matter or elemental sulfur amendments may help."
                )
            elif param == "moisture":
                recommendations.append(
                    f"Soil moisture ({value:.1f}%) is elevated ({low}–{high}%). Ensure proper drainage to prevent root stress."
                )
            else:
                recommendations.append(
                    f"{param.capitalize()} ({value:.1f} {unit}) exceeds target ({low}–{high} {unit}). Avoid over-application to reduce leaching."
                )

        param_scores.append(score)
        comparisons.append(
            {
                "parameter": param,
                "value": value,
                "min_optimal": low,
                "max_optimal": high,
                "unit": unit,
                "status": status,
            }
        )

    if missing_fields:
        recommendations.append(
            f"Incomplete reading: missing {', '.join(missing_fields)}. Collect a complete soil test for higher-precision guidance."
        )

    if not recommendations:
        recommendations.append(
            f"All measured soil parameters are well aligned with reference ranges for {crop_type or 'General crops'}. Maintain organic matter and periodic monitoring."
        )

    health_score = round(sum(param_scores) / len(param_scores), 1) if param_scores else 0.0
    if not param_scores:
        health_label = "Insufficient Data"
    elif health_score >= 85:
        health_label = "Optimal"
    elif health_score >= 68:
        health_label = "Moderate"
    else:
        health_label = "Needs Attention"

    return {
        "health_score": health_score,
        "health_label": health_label,
        "missing_fields": missing_fields,
        "recommendations": recommendations,
        "comparisons": comparisons,
    }


def parse_soil_csv(csv_bytes: bytes) -> List[Dict[str, Any]]:
    text = csv_bytes.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    rows: List[Dict[str, Any]] = []

    def to_float(val: Any) -> Optional[float]:
        if val is None or str(val).strip() == "":
            return None
        try:
            return float(str(val).strip())
        except ValueError:
            return None

    for raw in reader:
        norm = {k.strip().lower(): v for k, v in raw.items() if k}
        measured_raw = norm.get("measured_at") or norm.get("date")
        measured_at = datetime.now(timezone.utc)
        if measured_raw:
            try:
                measured_at = datetime.fromisoformat(measured_raw.strip())
                if measured_at.tzinfo is None:
                    measured_at = measured_at.replace(tzinfo=timezone.utc)
            except ValueError:
                pass
        rows.append(
            {
                "crop_type": (norm.get("crop_type") or norm.get("crop") or "General").strip(),
                "soil_type": (norm.get("soil_type") or "Loamy").strip(),
                "location": (norm.get("location") or "").strip(),
                "ph": to_float(norm.get("ph")),
                "nitrogen": to_float(norm.get("nitrogen") or norm.get("n")),
                "phosphorus": to_float(norm.get("phosphorus") or norm.get("p")),
                "potassium": to_float(norm.get("potassium") or norm.get("k")),
                "moisture": to_float(norm.get("moisture")),
                "temperature": to_float(norm.get("temperature") or norm.get("soil_temperature")),
                "measured_at": measured_at,
            }
        )
    return rows
