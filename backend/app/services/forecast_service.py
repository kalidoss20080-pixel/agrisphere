from datetime import date, timedelta
from typing import Any, Dict, List

import numpy as np


def generate_demand_forecast(
    crop_name: str,
    market_location: str,
    historical_points: List[Dict[str, Any]],
    horizon_days: int = 14,
    current_inventory_kg: float = 0.0,
    is_demo: bool = False,
) -> Dict[str, Any]:
    """
    Statistical demand forecasting using Holt Linear Exponential Smoothing + Day-of-Week Seasonality
    and empirical residual prediction intervals. Rejects insufficient datasets transparently.
    """
    if len(historical_points) < 7:
        return {
            "crop_name": crop_name,
            "market_location": market_location,
            "horizon_days": horizon_days,
            "model_used": "Data Sufficiency Guard",
            "data_sufficient": False,
            "historical_series": historical_points,
            "forecast_series": [],
            "recommendations": [
                "At least 7 historical demand observations are required to compute a statistically meaningful forecast.",
                "Record additional sales/order intervals or select a crop with seeded demonstration history.",
            ],
            "uncertainty_note": "Insufficient historical observations (< 7 points); no forecast generated.",
            "is_demo": is_demo,
        }

    values = np.array([float(pt["demand_kg"]) for pt in historical_points], dtype=float)
    n = len(values)

    # Holt linear exponential smoothing (level + trend)
    alpha, beta = 0.35, 0.15
    level = values[0]
    trend = (values[min(3, n - 1)] - values[0]) / max(min(3, n - 1), 1)
    fitted = []

    for val in values:
        fitted.append(level + trend)
        prev_level = level
        level = alpha * val + (1 - alpha) * (level + trend)
        trend = beta * (level - prev_level) + (1 - beta) * trend

    residuals = values - np.array(fitted)
    rmse = float(np.sqrt(np.mean(residuals ** 2))) if n > 2 else float(np.std(values))

    # Weekly seasonal multipliers estimated from last cycle
    period = 7
    seasonal_factors = []
    mean_val = max(float(np.mean(values)), 1.0)
    for idx in range(period):
        bucket = values[idx::period]
        factor = float(np.mean(bucket)) / mean_val if len(bucket) else 1.0
        seasonal_factors.append(float(np.clip(factor, 0.78, 1.25)))

    last_date = date.fromisoformat(str(historical_points[-1]["date"]))
    forecast_series: List[Dict[str, Any]] = []
    total_predicted = 0.0

    for step in range(1, horizon_days + 1):
        target_date = last_date + timedelta(days=step)
        season = seasonal_factors[(n + step - 1) % period]
        point_est = max(0.0, (level + step * trend) * season)
        # Prediction interval widens with sqrt(horizon)
        margin = 1.645 * rmse * float(np.sqrt(1 + 0.12 * step))
        lower = max(0.0, point_est - margin)
        upper = point_est + margin
        total_predicted += point_est
        forecast_series.append(
            {
                "date": target_date.isoformat(),
                "predicted_demand_kg": round(point_est, 1),
                "lower_bound_kg": round(lower, 1),
                "upper_bound_kg": round(upper, 1),
            }
        )

    avg_hist = float(np.mean(values[-7:]))
    avg_fc = total_predicted / max(horizon_days, 1)
    pct_change = ((avg_fc - avg_hist) / max(avg_hist, 1.0)) * 100.0

    recommendations = []
    if pct_change >= 8:
        recommendations.append(
            f"Projected demand for {crop_name} in {market_location} trends upward (+{pct_change:.1f}% vs. recent 7-day average). Plan staggered harvesting and cold/dry storage."
        )
    elif pct_change <= -8:
        recommendations.append(
            f"Projected demand for {crop_name} softens ({pct_change:.1f}%). Consider competitive pricing or value-added/regional market diversification."
        )
    else:
        recommendations.append(
            f"Demand for {crop_name} appears steady ({pct_change:+.1f}%). Maintain balanced dispatch cadence."
        )

    if current_inventory_kg > 0:
        if current_inventory_kg < total_predicted * 0.6:
            recommendations.append(
                f"Current stock ({current_inventory_kg:.0f} kg) covers less than 60% of projected {horizon_days}-day demand ({total_predicted:.0f} kg). Prepare upcoming harvest batches."
            )
        elif current_inventory_kg > total_predicted * 1.4:
            recommendations.append(
                f"Inventory ({current_inventory_kg:.0f} kg) exceeds {horizon_days}-day forecast ({total_predicted:.0f} kg). Prioritize marketplace listings for perishable stock."
            )

    cv = rmse / max(mean_val, 1.0)
    uncertainty_note = (
        f"90% prediction band derived from historical RMSE ({rmse:.1f} kg, CV={cv:.2f}). "
        + ("Demonstration historical series used." if is_demo else "Based on recorded demand history.")
    )

    return {
        "crop_name": crop_name,
        "market_location": market_location,
        "horizon_days": horizon_days,
        "model_used": "Holt Linear Exponential Smoothing + 7-Day Seasonal Index",
        "data_sufficient": True,
        "historical_series": historical_points,
        "forecast_series": forecast_series,
        "summary": {
            "total_predicted_kg": round(total_predicted, 1),
            "daily_avg_kg": round(avg_fc, 1),
            "trend_pct": round(pct_change, 1),
            "rmse_kg": round(rmse, 1),
        },
        "recommendations": recommendations,
        "uncertainty_note": uncertainty_note,
        "is_demo": is_demo,
    }
