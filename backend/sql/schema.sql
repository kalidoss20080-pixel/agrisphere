-- AgriSphere PostgreSQL Relational Schema (Supabase Compatible)
-- Generated for AgriSphere Ecosystem

CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(40) UNIQUE NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    description TEXT DEFAULT '',
    permissions JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role VARCHAR(40) NOT NULL DEFAULT 'farmer',
    role_id INTEGER REFERENCES roles(id),
    phone VARCHAR(40) DEFAULT '',
    location VARCHAR(150) DEFAULT '',
    region VARCHAR(100) DEFAULT 'Tamil Nadu, India',
    country VARCHAR(80) DEFAULT 'India',
    language VARCHAR(10) DEFAULT 'en',
    currency VARCHAR(10) DEFAULT 'INR',
    measurement_unit VARCHAR(20) DEFAULT 'metric',
    timezone_name VARCHAR(60) DEFAULT 'Asia/Kolkata',
    bio TEXT DEFAULT '',
    onboarding_completed BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_users_role_active ON users(role, is_active);

CREATE TABLE IF NOT EXISTS farms (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(140) NOT NULL,
    location VARCHAR(160) NOT NULL,
    region VARCHAR(100) DEFAULT '',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    total_area_acres DOUBLE PRECISION DEFAULT 1.0,
    soil_type VARCHAR(80) DEFAULT 'Loamy',
    irrigation_type VARCHAR(80) DEFAULT 'Drip',
    notes TEXT DEFAULT '',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farm_plots (
    id SERIAL PRIMARY KEY,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    area_acres DOUBLE PRECISION DEFAULT 0.5,
    soil_type VARCHAR(80) DEFAULT 'Loamy',
    status VARCHAR(40) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crops (
    id SERIAL PRIMARY KEY,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    plot_id INTEGER REFERENCES farm_plots(id) ON DELETE SET NULL,
    crop_name VARCHAR(100) NOT NULL,
    variety VARCHAR(100) DEFAULT '',
    cultivation_stage VARCHAR(60) DEFAULT 'vegetative',
    planting_date DATE,
    expected_harvest_date DATE,
    area_acres DOUBLE PRECISION DEFAULT 1.0,
    health_status VARCHAR(40) DEFAULT 'healthy',
    activities_notes TEXT DEFAULT '',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_crops_farm_stage ON crops(farm_id, cultivation_stage);

CREATE TABLE IF NOT EXISTS crop_analyses (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farm_id INTEGER REFERENCES farms(id) ON DELETE SET NULL,
    crop_id INTEGER REFERENCES crops(id) ON DELETE SET NULL,
    crop_type VARCHAR(100) DEFAULT 'Unknown',
    image_url VARCHAR(500) NOT NULL,
    image_filename VARCHAR(255) DEFAULT '',
    predicted_condition VARCHAR(200) NOT NULL,
    confidence DOUBLE PRECISION,
    confidence_note VARCHAR(255) DEFAULT '',
    visual_indicators JSONB DEFAULT '[]'::jsonb,
    recommendations JSONB DEFAULT '[]'::jsonb,
    severity VARCHAR(40) DEFAULT 'unknown',
    analysis_mode VARCHAR(40) DEFAULT 'demonstration',
    source_label VARCHAR(120) DEFAULT 'Demonstration Mode',
    expert_review_requested BOOLEAN DEFAULT FALSE,
    expert_status VARCHAR(40) DEFAULT 'not_requested',
    notes TEXT DEFAULT '',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_crop_analyses_status_created ON crop_analyses(expert_status, created_at);

CREATE TABLE IF NOT EXISTS expert_reviews (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER NOT NULL REFERENCES crop_analyses(id) ON DELETE CASCADE,
    expert_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(40) DEFAULT 'reviewed',
    expert_diagnosis VARCHAR(200) DEFAULT '',
    recommendations TEXT NOT NULL,
    response_to_farmer TEXT DEFAULT '',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS soil_records (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farm_id INTEGER REFERENCES farms(id) ON DELETE SET NULL,
    crop_type VARCHAR(100) DEFAULT 'General',
    soil_type VARCHAR(80) DEFAULT 'Loamy',
    location VARCHAR(150) DEFAULT '',
    ph DOUBLE PRECISION,
    nitrogen DOUBLE PRECISION,
    phosphorus DOUBLE PRECISION,
    potassium DOUBLE PRECISION,
    moisture DOUBLE PRECISION,
    temperature DOUBLE PRECISION,
    health_score DOUBLE PRECISION DEFAULT 0.0,
    health_label VARCHAR(40) DEFAULT 'Fair',
    missing_fields JSONB DEFAULT '[]'::jsonb,
    recommendations JSONB DEFAULT '[]'::jsonb,
    data_source VARCHAR(100) DEFAULT 'Manual Entry',
    measured_at TIMESTAMPTZ DEFAULT NOW(),
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weather_records (
    id SERIAL PRIMARY KEY,
    location VARCHAR(160) NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    temperature_c DOUBLE PRECISION DEFAULT 28.0,
    humidity_pct DOUBLE PRECISION DEFAULT 65.0,
    rainfall_prob_pct DOUBLE PRECISION DEFAULT 20.0,
    wind_kmh DOUBLE PRECISION DEFAULT 12.0,
    condition VARCHAR(100) DEFAULT 'Partly Cloudy',
    forecast_json JSONB DEFAULT '[]'::jsonb,
    advisories_json JSONB DEFAULT '[]'::jsonb,
    source VARCHAR(100) DEFAULT 'Open-Meteo',
    is_demo BOOLEAN DEFAULT FALSE,
    fetched_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS advisor_conversations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) DEFAULT 'Agricultural Advisory Session',
    crop_context VARCHAR(100) DEFAULT '',
    location_context VARCHAR(150) DEFAULT '',
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS advisor_messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER NOT NULL REFERENCES advisor_conversations(id) ON DELETE CASCADE,
    sender VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    context_snapshot JSONB DEFAULT '{}'::jsonb,
    source_mode VARCHAR(40) DEFAULT 'demonstration',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS market_prices (
    id SERIAL PRIMARY KEY,
    crop_name VARCHAR(100) NOT NULL,
    category VARCHAR(80) DEFAULT 'Grains',
    market_name VARCHAR(140) NOT NULL,
    region VARCHAR(100) NOT NULL,
    min_price DOUBLE PRECISION NOT NULL,
    max_price DOUBLE PRECISION NOT NULL,
    modal_price DOUBLE PRECISION NOT NULL,
    unit VARCHAR(30) DEFAULT 'kg',
    currency VARCHAR(10) DEFAULT 'INR',
    price_date DATE NOT NULL,
    source VARCHAR(120) DEFAULT 'Demonstration Dataset',
    is_demo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_market_prices_crop_date ON market_prices(crop_name, price_date);

CREATE TABLE IF NOT EXISTS demand_forecasts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    crop_name VARCHAR(100) NOT NULL,
    category VARCHAR(80) DEFAULT 'Vegetables',
    market_location VARCHAR(140) DEFAULT 'Chennai',
    horizon_days INTEGER DEFAULT 14,
    model_used VARCHAR(100) DEFAULT 'Holt Linear + Seasonal Index',
    data_sufficient BOOLEAN DEFAULT TRUE,
    historical_series JSONB DEFAULT '[]'::jsonb,
    forecast_series JSONB DEFAULT '[]'::jsonb,
    recommendations JSONB DEFAULT '[]'::jsonb,
    uncertainty_note VARCHAR(255) DEFAULT '',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_items (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farm_id INTEGER REFERENCES farms(id) ON DELETE SET NULL,
    crop_name VARCHAR(100) NOT NULL,
    category VARCHAR(80) DEFAULT 'Produce',
    quantity_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    reserved_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    low_stock_threshold_kg DOUBLE PRECISION DEFAULT 50.0,
    unit VARCHAR(20) DEFAULT 'kg',
    harvest_date DATE,
    expiry_date DATE,
    storage_location VARCHAR(160) DEFAULT 'Main Warehouse',
    quality_grade VARCHAR(40) DEFAULT 'Grade A',
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_movements (
    id SERIAL PRIMARY KEY,
    inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    change_kg DOUBLE PRECISION NOT NULL,
    reason VARCHAR(120) NOT NULL,
    reference_order_id INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    inventory_item_id INTEGER REFERENCES inventory_items(id) ON DELETE SET NULL,
    title VARCHAR(160) NOT NULL,
    crop_name VARCHAR(100) NOT NULL,
    category VARCHAR(80) NOT NULL,
    description TEXT DEFAULT '',
    available_quantity_kg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    min_order_kg DOUBLE PRECISION DEFAULT 10.0,
    price_per_kg DOUBLE PRECISION NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    location VARCHAR(150) NOT NULL,
    quality_grade VARCHAR(40) DEFAULT 'Grade A',
    image_url VARCHAR(500) DEFAULT '',
    is_active BOOLEAN DEFAULT TRUE,
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_products_active_category ON products(is_active, category);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_code VARCHAR(40) UNIQUE NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quantity_kg DOUBLE PRECISION NOT NULL,
    unit_price DOUBLE PRECISION NOT NULL,
    total_amount DOUBLE PRECISION NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    status VARCHAR(40) NOT NULL DEFAULT 'Requested',
    delivery_address VARCHAR(300) DEFAULT '',
    buyer_notes TEXT DEFAULT '',
    dispatch_carrier VARCHAR(120) DEFAULT '',
    tracking_number VARCHAR(100) DEFAULT '',
    origin_location VARCHAR(150) DEFAULT '',
    destination_location VARCHAR(150) DEFAULT '',
    estimated_delivery_date DATE,
    is_delayed BOOLEAN DEFAULT FALSE,
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_events (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status VARCHAR(40) NOT NULL,
    location VARCHAR(150) DEFAULT '',
    description TEXT DEFAULT '',
    is_simulated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(50) DEFAULT 'system',
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255) DEFAULT '',
    is_read BOOLEAN DEFAULT FALSE,
    is_demo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_notifications_user_read ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) DEFAULT '',
    entity_id VARCHAR(80) DEFAULT '',
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
