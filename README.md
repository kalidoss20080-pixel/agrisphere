# AgriSphere — Empowering Agriculture Through Intelligence

AgriSphere is a full-stack, AI-powered smart agriculture, crop intelligence, and farm-to-buyer supply chain ecosystem built with **React + TypeScript + Vite + Tailwind CSS**, **FastAPI + Pydantic + SQLAlchemy + Alembic**, and **PostgreSQL (Supabase)**.

---

## Core Modules

1. **AI Crop Disease Detection** (`POST /api/crop-analysis`): JPG/JPEG/PNG upload, image validation, Gemini Vision integration (with clearly labelled Demonstration Mode when `AI_API_KEY` is absent), honest uncertainty fallback (`"Unable to determine reliably. Expert review recommended."`), downloadable reports, and expert escalation.
2. **Smart Soil Intelligence** (`POST /api/soil-records`, `/upload-csv`, `/analytics`): Manual entry & CSV import, crop-specific reference ranges, missing-data detection, health score, and NPK/pH trend charts.
3. **Weather Intelligence** (`GET /api/weather/current`, `/forecast`, `/history`): Live Open-Meteo (no key required) or OpenWeatherMap (`WEATHER_API_KEY`) with labelled demo fallback and automated irrigation/heat/fungal advisories.
4. **AI Agricultural Advisor** (`POST /api/advisor/chat`, `/history`): Multilingual (English & Tamil) conversational assistant linked to farm crop, soil, weather, and leaf analysis history.
5. **Market Price Intelligence** (`GET /api/market/prices`, `/trends`): Multi-market comparisons, historical trends, regional analytics, CSV export, and source/timestamp badges.
6. **AI Demand Forecasting** (`POST /api/forecast/generate`, `/history`): Holt Linear Exponential Smoothing + 7-day seasonal indexing with 90% prediction bands and insufficient-data guards.
7. **Smart Inventory Management** (`GET/POST/PUT /api/inventory`, `/analytics`): Harvest batches, storage locations, movement ledger, low-stock alerts, and transactional order reservations.
8. **Farmer & Buyer Marketplace** (`GET/POST/PUT/DELETE /api/products`, `POST /api/orders`): Direct listings, search/filters, and 7-stage order lifecycle (`Requested` → `Accepted` → `Processing` → `Ready for Dispatch` → `Dispatched` → `Delivered` / `Cancelled`).
9. **Supply Chain & Logistics** (`GET /api/supply-chain/tracking`): Milestone timelines, interactive regional corridor map, carrier/tracking numbers, and clearly labelled simulated events.
10. **Real-Time Notification Engine** (`GET /api/notifications`, `WS /ws/notifications`): Role-based WebSocket alerts and read/unread filtering.
11. **Admin Command Centre** (`GET /api/admin/analytics`, `/users`, `/roles`, `/activity`, `/system-health`): User & role governance, regional/crop filters, audit logs, and live integration health status.

---

## Demonstration Accounts

All seeded accounts are clearly flagged `is_demo = true` (Password for all: `AgriDemo#2026`):

| Role | Email | Focus |
|---|---|---|
| **Farmer** | `farmer@agrisphere.demo` | Pollachi & Coimbatore farms, Tomato & Groundnut |
| **Farmer (Tamil)** | `meena.farmer@agrisphere.demo` | Thanjavur Cauvery Delta Rice Estate |
| **Agricultural Expert** | `expert@agrisphere.demo` | Plant Pathology & Case Reviews |
| **Buyer / Retailer** | `buyer@agrisphere.demo` | Retail Procurement & Cold-Chain Orders |
| **Administrator** | `admin@agrisphere.demo` | Ecosystem Command Centre & Integration Health |

---

## Local Development Setup

### Backend (FastAPI)

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- Swagger API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`
- Run E2E Tests: `pytest -v`
- Apply Alembic Migrations: `alembic upgrade head`

### Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

---

## Environment Variables & External APIs

### Backend (`backend/.env.example`)
- `DATABASE_URL`: Supabase PostgreSQL connection string (`postgresql+psycopg://...`). Falls back to local SQLite in dev if unset.
- `JWT_SECRET`: Strong random secret for signing JWT access tokens (required in production).
- `CORS_ORIGINS`: Comma-separated list of allowed frontend origins (e.g., Vercel URL).
- `AI_API_KEY`: Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) for live Crop Vision & Advisor. Without it, clearly labelled Demonstration Mode is used.
- `WEATHER_API_KEY`: Optional OpenWeatherMap key (`openweathermap.org/api`). Uses live Open-Meteo API if omitted.
- `MARKET_DATA_API_KEY`: Optional Agmarknet / data.gov.in key for live mandi feeds.
- `STORAGE_URL`, `STORAGE_SECRET_KEY`, `STORAGE_BUCKET`: Supabase Storage credentials for persistent cloud media.

### Frontend (`frontend/.env.example`)
- `VITE_API_BASE_URL`: Public URL of the deployed FastAPI backend (e.g. `https://agrisphere-api.onrender.com`).

---

## Cloud Deployment Architecture

- **Database**: Supabase PostgreSQL (`backend/sql/schema.sql` + `alembic upgrade head`)
- **Storage**: Supabase Storage (`agrisphere-media` bucket)
- **Backend**: Render Web Service (`render.yaml`, start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`)
- **Frontend**: Vercel (`frontend/vercel.json` SPA rewrites, build command: `npm run build`, output: `dist`)
