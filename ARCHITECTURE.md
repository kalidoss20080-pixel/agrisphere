# AgriSphere System Architecture

```mermaid
flowchart TD
    User["Farmer / Expert / Buyer / Admin (Browser)"] -->|HTTPS / WSS| Vercel["Frontend: React + TypeScript + Vite (Vercel)"]
    Vercel -->|REST API + JWT + WebSockets| Render["Backend: FastAPI + Pydantic + Uvicorn (Render)"]

    Render --> Auth["Auth & RBAC Service"]
    Render --> Vision["AI Crop Vision Service"]
    Render --> Advisor["Multilingual AI Advisor"]
    Render --> Soil["Soil Diagnostics Engine"]
    Render --> Weather["Weather Advisory Service"]
    Render --> Forecast["Holt Seasonal Forecasting"]
    Render --> Commerce["Transactional Marketplace & Inventory"]
    Render --> Notif["WebSocket Notification Hub"]

    Render -->|SQLAlchemy / Alembic| SupabaseDB[("Database: Supabase PostgreSQL")]
    Render -->|REST Storage API| SupabaseStore[("Object Storage: Supabase Storage")]
    Vision -->|Optional AI_API_KEY| Gemini["Google Gemini Vision API"]
    Advisor -->|Optional AI_API_KEY| GeminiChat["Google Gemini LLM"]
    Weather -->|Live / Fallback| OpenMeteo["Open-Meteo / OpenWeatherMap"]
```
