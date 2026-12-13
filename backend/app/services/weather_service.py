from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import httpx

from app.core.config import get_settings

settings = get_settings()

WMO_WEATHER_CODES = {
    0: "Clear Sky",
    1: "Mainly Clear",
    2: "Partly Cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Depositing Rime Fog",
    51: "Light Drizzle",
    53: "Moderate Drizzle",
    61: "Light Rain",
    63: "Moderate Rain",
    65: "Heavy Rain",
    80: "Rain Showers",
    95: "Thunderstorm",
}


def build_weather_advisories(
    temp_c: float,
    humidity_pct: float,
    rainfall_prob_pct: float,
    wind_kmh: float,
    forecast: List[Dict[str, Any]],
) -> List[Dict[str, str]]:
    advisories: List[Dict[str, str]] = []
    max_rain_next = max([d.get("rainfall_prob_pct", 0) for d in forecast[:3]] or [rainfall_prob_pct])
    max_temp_next = max([d.get("temp_max_c", temp_c) for d in forecast[:3]] or [temp_c])

    if max_rain_next >= 60 or rainfall_prob_pct >= 60:
        advisories.append(
            {
                "level": "warning",
                "title": "Expected Rainfall Advisory",
                "detail": "Significant rainfall probability ahead. Review irrigation schedules, clear field drainage channels, and pause foliar sprays.",
            }
        )
    if max_temp_next >= 35 or temp_c >= 35:
        advisories.append(
            {
                "level": "warning",
                "title": "Heat Stress Monitoring",
                "detail": "High temperatures expected. Monitor crop moisture stress and prefer early-morning or evening irrigation.",
            }
        )
    if humidity_pct >= 80:
        advisories.append(
            {
                "level": "caution",
                "title": "High Humidity Fungal Watch",
                "detail": "Elevated humidity increases risk of leaf blight and mildew. Inspect dense canopies for early symptoms.",
            }
        )
    if wind_kmh >= 25:
        advisories.append(
            {
                "level": "caution",
                "title": "Windy Conditions",
                "detail": "Strong winds detected. Avoid pesticide/nutrient spraying to minimize drift and stake tall crops if needed.",
            }
        )
    if not advisories:
        advisories.append(
            {
                "level": "info",
                "title": "Favourable Field Window",
                "detail": "Current and short-term conditions appear stable for routine cultivation, scouting, and harvest planning.",
            }
        )
    return advisories


async def fetch_weather(location: str = "Coimbatore, India") -> Dict[str, Any]:
    """Fetch live weather from OpenWeatherMap (if key set) or Open-Meteo; return labelled demo data if offline."""
    now_iso = datetime.now(timezone.utc).isoformat()
    clean_location = (location or "Coimbatore, India").strip()

    # 1) OpenWeatherMap if user configured WEATHER_API_KEY
    if settings.WEATHER_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                cur_resp = await client.get(
                    "https://api.openweathermap.org/data/2.5/weather",
                    params={"q": clean_location, "appid": settings.WEATHER_API_KEY, "units": "metric"},
                )
                fc_resp = await client.get(
                    "https://api.openweathermap.org/data/2.5/forecast",
                    params={"q": clean_location, "appid": settings.WEATHER_API_KEY, "units": "metric"},
                )
                if cur_resp.status_code == 200 and fc_resp.status_code == 200:
                    cur = cur_resp.json()
                    fc = fc_resp.json()
                    daily_map: Dict[str, Dict[str, Any]] = {}
                    for item in fc.get("list", []):
                        day = item["dt_txt"].split(" ")[0]
                        t = item["main"]["temp"]
                        pop = item.get("pop", 0) * 100
                        entry = daily_map.setdefault(
                            day,
                            {
                                "date": day,
                                "temp_min_c": t,
                                "temp_max_c": t,
                                "humidity_pct": item["main"]["humidity"],
                                "rainfall_prob_pct": round(pop, 1),
                                "condition": item["weather"][0]["description"].title(),
                            },
                        )
                        entry["temp_min_c"] = min(entry["temp_min_c"], t)
                        entry["temp_max_c"] = max(entry["temp_max_c"], t)
                        entry["rainfall_prob_pct"] = max(entry["rainfall_prob_pct"], round(pop, 1))
                    forecast_list = list(daily_map.values())[:7]
                    temp_c = float(cur["main"]["temp"])
                    hum = float(cur["main"]["humidity"])
                    wind_kmh = round(float(cur["wind"]["speed"]) * 3.6, 1)
                    rain_prob = forecast_list[0]["rainfall_prob_pct"] if forecast_list else 15.0
                    return {
                        "location": cur.get("name", clean_location),
                        "latitude": cur.get("coord", {}).get("lat"),
                        "longitude": cur.get("coord", {}).get("lon"),
                        "temperature_c": round(temp_c, 1),
                        "humidity_pct": round(hum, 1),
                        "rainfall_prob_pct": rain_prob,
                        "wind_kmh": wind_kmh,
                        "condition": cur["weather"][0]["description"].title(),
                        "forecast": forecast_list,
                        "advisories": build_weather_advisories(temp_c, hum, rain_prob, wind_kmh, forecast_list),
                        "source": "OpenWeatherMap Live API",
                        "is_demo": False,
                        "last_updated": now_iso,
                    }
        except Exception:
            pass

    # 2) Live Open-Meteo Geocoding + 7-day Forecast (no API key required)
    try:
        city_query = clean_location.split(",")[0].strip()
        async with httpx.AsyncClient(timeout=4.0) as client:
            geo = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": city_query, "count": 1, "language": "en", "format": "json"},
            )
            lat, lon, resolved_name = 11.0168, 76.9558, clean_location
            if geo.status_code == 200 and geo.json().get("results"):
                r = geo.json()["results"][0]
                lat = r["latitude"]
                lon = r["longitude"]
                resolved_name = f"{r['name']}, {r.get('country', '')}".strip(", ")

            meteo = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
                    "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
                    "timezone": "auto",
                },
            )
            if meteo.status_code == 200:
                data = meteo.json()
                cur = data.get("current", {})
                daily = data.get("daily", {})
                dates = daily.get("time", [])
                forecast_list: List[Dict[str, Any]] = []
                for idx, d in enumerate(dates[:7]):
                    code = int(daily.get("weather_code", [2])[idx]) if idx < len(daily.get("weather_code", [])) else 2
                    forecast_list.append(
                        {
                            "date": d,
                            "temp_min_c": round(float(daily["temperature_2m_min"][idx]), 1),
                            "temp_max_c": round(float(daily["temperature_2m_max"][idx]), 1),
                            "rainfall_prob_pct": round(float(daily.get("precipitation_probability_max", [20])[idx] or 0), 1),
                            "condition": WMO_WEATHER_CODES.get(code, "Variable"),
                        }
                    )
                temp_c = round(float(cur.get("temperature_2m", 28.0)), 1)
                hum = round(float(cur.get("relative_humidity_2m", 65.0)), 1)
                wind_kmh = round(float(cur.get("wind_speed_10m", 11.0)), 1)
                rain_prob = forecast_list[0]["rainfall_prob_pct"] if forecast_list else 20.0
                code = int(cur.get("weather_code", 2))
                return {
                    "location": resolved_name,
                    "latitude": lat,
                    "longitude": lon,
                    "temperature_c": temp_c,
                    "humidity_pct": hum,
                    "rainfall_prob_pct": rain_prob,
                    "wind_kmh": wind_kmh,
                    "condition": WMO_WEATHER_CODES.get(code, "Partly Cloudy"),
                    "forecast": forecast_list,
                    "advisories": build_weather_advisories(temp_c, hum, rain_prob, wind_kmh, forecast_list),
                    "source": "Open-Meteo Live Weather API",
                    "is_demo": False,
                    "last_updated": now_iso,
                }
    except Exception:
        pass

    # 3) Labelled Demonstration Data fallback (e.g. offline sandbox)
    today = datetime.now(timezone.utc).date()
    demo_forecast = [
        {
            "date": (today + timedelta(days=i)).isoformat(),
            "temp_min_c": round(22.5 + (i % 3), 1),
            "temp_max_c": round(31.5 + (i % 4) * 0.8, 1),
            "rainfall_prob_pct": [18.0, 35.0, 68.0, 45.0, 22.0, 15.0, 25.0][i],
            "condition": ["Partly Cloudy", "Humid Breeze", "Showers Likely", "Light Rain", "Clear Sky", "Sunny", "Partly Cloudy"][i],
        }
        for i in range(7)
    ]
    return {
        "location": clean_location,
        "latitude": 11.0168,
        "longitude": 76.9558,
        "temperature_c": 29.4,
        "humidity_pct": 72.0,
        "rainfall_prob_pct": 35.0,
        "wind_kmh": 14.2,
        "condition": "Partly Cloudy (Demo)",
        "forecast": demo_forecast,
        "advisories": build_weather_advisories(29.4, 72.0, 35.0, 14.2, demo_forecast),
        "source": "Demonstration Weather Dataset (Live API unreachable)",
        "is_demo": True,
        "last_updated": now_iso,
        "notice": "Displaying clearly labelled demonstration weather data because live weather endpoints could not be reached.",
    }
