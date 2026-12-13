from datetime import date, datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.advisor import AdvisorConversation, AdvisorMessage
from app.models.commerce import InventoryItem, InventoryMovement, Order, OrderEvent, Product
from app.models.crop_analysis import CropAnalysis, ExpertReview
from app.models.farm import Crop, Farm, FarmPlot
from app.models.market_forecast import DemandForecast, MarketPrice
from app.models.soil_weather import SoilRecord, WeatherRecord
from app.models.system import AuditLog, Notification
from app.models.user import Role, User
from app.services.forecast_service import generate_demand_forecast
from app.services.soil_service import evaluate_soil_record


def seed_database(db: Session) -> None:
    """Idempotently seed roles, demo accounts, and clearly labelled demonstration agricultural data."""
    if db.query(Role).count() == 0:
        roles = [
            Role(
                name="farmer",
                display_name="Farmer",
                description="Manage farms, crops, disease scans, soil, inventory, and marketplace listings.",
                permissions=["farms:write", "crops:write", "analysis:create", "soil:write", "inventory:write", "products:write", "orders:manage"],
            ),
            Role(
                name="expert",
                display_name="Agricultural Expert",
                description="Review crop disease cases, provide diagnoses, and advise farmers.",
                permissions=["cases:read", "cases:review", "trends:read"],
            ),
            Role(
                name="buyer",
                display_name="Buyer / Retailer",
                description="Browse marketplace listings, place purchase orders, and track deliveries.",
                permissions=["products:read", "orders:create", "orders:track"],
            ),
            Role(
                name="admin",
                display_name="Administrator",
                description="Monitor platform analytics, manage users/roles, system health, and audit logs.",
                permissions=["admin:all", "users:manage", "roles:manage", "logs:read"],
            ),
        ]
        db.add_all(roles)
        db.commit()

    if db.query(User).count() > 0:
        return

    role_map = {r.name: r.id for r in db.query(Role).all()}
    demo_pw = hash_password("AgriDemo#2026")

    farmer1 = User(
        email="farmer@agrisphere.demo",
        password_hash=demo_pw,
        full_name="Karthik Sundaram (Demo Farmer)",
        role="farmer",
        role_id=role_map.get("farmer"),
        phone="+91-98400-11223",
        location="Coimbatore, Tamil Nadu",
        region="Tamil Nadu, India",
        country="India",
        language="en",
        currency="INR",
        bio="Organic rice, tomato, and groundnut cultivator in Western Tamil Nadu (Demonstration Account).",
        onboarding_completed=True,
        is_demo=True,
    )
    farmer2 = User(
        email="meena.farmer@agrisphere.demo",
        password_hash=demo_pw,
        full_name="Meena Lakshmanan (Demo Farmer)",
        role="farmer",
        role_id=role_map.get("farmer"),
        phone="+91-98400-33445",
        location="Thanjavur, Tamil Nadu",
        region="Tamil Nadu, India",
        country="India",
        language="ta",
        currency="INR",
        bio="Cauvery delta paddy and pulses grower (Demonstration Account).",
        onboarding_completed=True,
        is_demo=True,
    )
    expert = User(
        email="expert@agrisphere.demo",
        password_hash=demo_pw,
        full_name="Dr. Aravind Narayanan (Demo Expert)",
        role="expert",
        role_id=role_map.get("expert"),
        phone="+91-98400-55667",
        location="TNAU Research Hub, Coimbatore",
        region="Tamil Nadu, India",
        country="India",
        language="en",
        currency="INR",
        bio="Plant Pathology & Integrated Pest Management Specialist (Demonstration Account).",
        onboarding_completed=True,
        is_demo=True,
    )
    buyer = User(
        email="buyer@agrisphere.demo",
        password_hash=demo_pw,
        full_name="Priya FreshMart Procurement (Demo Buyer)",
        role="buyer",
        role_id=role_map.get("buyer"),
        phone="+91-98400-77889",
        location="Chennai, Tamil Nadu",
        region="Tamil Nadu, India",
        country="India",
        language="en",
        currency="INR",
        bio="Regional retail & cold-chain produce buyer (Demonstration Account).",
        onboarding_completed=True,
        is_demo=True,
    )
    admin = User(
        email="admin@agrisphere.demo",
        password_hash=demo_pw,
        full_name="AgriSphere Platform Admin (Demo)",
        role="admin",
        role_id=role_map.get("admin"),
        phone="+91-98400-99000",
        location="Bengaluru, India",
        region="South India",
        country="India",
        language="en",
        currency="INR",
        bio="Ecosystem administrator & operations lead (Demonstration Account).",
        onboarding_completed=True,
        is_demo=True,
    )
    db.add_all([farmer1, farmer2, expert, buyer, admin])
    db.commit()
    for u in [farmer1, farmer2, expert, buyer, admin]:
        db.refresh(u)

    # Farms & Plots
    farm1 = Farm(
        farmer_id=farmer1.id,
        name="GreenValley Drip Farm [DEMO]",
        location="Pollachi, Coimbatore",
        region="Tamil Nadu, India",
        latitude=10.6589,
        longitude=77.0087,
        total_area_acres=12.5,
        soil_type="Red Loamy",
        irrigation_type="Solar Drip",
        notes="Demonstration farm profile with multi-crop blocks.",
        is_demo=True,
    )
    farm2 = Farm(
        farmer_id=farmer2.id,
        name="Cauvery Delta Paddy Estate [DEMO]",
        location="Thanjavur, Tamil Nadu",
        region="Tamil Nadu, India",
        latitude=10.7870,
        longitude=79.1378,
        total_area_acres=18.0,
        soil_type="Alluvial Clay Loam",
        irrigation_type="Canal + Alternate Wetting",
        notes="Demonstration paddy estate.",
        is_demo=True,
    )
    db.add_all([farm1, farm2])
    db.commit()
    db.refresh(farm1)
    db.refresh(farm2)

    plot1 = FarmPlot(farm_id=farm1.id, name="Block A - Polyhouse", area_acres=4.5, soil_type="Red Loamy", status="active")
    plot2 = FarmPlot(farm_id=farm1.id, name="Block B - Open Field", area_acres=8.0, soil_type="Sandy Loam", status="active")
    plot3 = FarmPlot(farm_id=farm2.id, name="East Basin Plot", area_acres=10.0, soil_type="Alluvial", status="active")
    db.add_all([plot1, plot2, plot3])
    db.commit()
    db.refresh(plot1)
    db.refresh(plot2)
    db.refresh(plot3)

    today = date.today()
    crop1 = Crop(
        farm_id=farm1.id,
        plot_id=plot1.id,
        crop_name="Tomato",
        variety="Arka Rakshak F1",
        cultivation_stage="fruiting",
        planting_date=today - timedelta(days=52),
        expected_harvest_date=today + timedelta(days=18),
        area_acres=4.5,
        health_status="watch",
        activities_notes="Drip fertigation scheduled every 3 days; scouting lower leaves.",
        is_demo=True,
    )
    crop2 = Crop(
        farm_id=farm1.id,
        plot_id=plot2.id,
        crop_name="Groundnut",
        variety="TMV-7",
        cultivation_stage="vegetative",
        planting_date=today - timedelta(days=30),
        expected_harvest_date=today + timedelta(days=65),
        area_acres=8.0,
        health_status="healthy",
        activities_notes="Gypsum application planned at pegging stage.",
        is_demo=True,
    )
    crop3 = Crop(
        farm_id=farm2.id,
        plot_id=plot3.id,
        crop_name="Rice",
        variety="Ponni Samba",
        cultivation_stage="tillering",
        planting_date=today - timedelta(days=40),
        expected_harvest_date=today + timedelta(days=75),
        area_acres=10.0,
        health_status="watch",
        activities_notes="Leaf folder monitoring active.",
        is_demo=True,
    )
    db.add_all([crop1, crop2, crop3])
    db.commit()
    db.refresh(crop1)
    db.refresh(crop3)

    # Soil Records
    soil_samples = [
        (farmer1.id, farm1.id, "Tomato", "Red Loamy", "Pollachi, Coimbatore", 6.3, 108.0, 52.0, 128.0, 58.0, 26.2, -18),
        (farmer1.id, farm1.id, "Tomato", "Red Loamy", "Pollachi, Coimbatore", 5.4, 72.0, 38.0, 92.0, 41.0, 29.5, -3),
        (farmer2.id, farm2.id, "Rice", "Alluvial", "Thanjavur, Tamil Nadu", 6.1, 95.0, 44.0, 50.0, 74.0, 27.8, -5),
    ]
    for fid, farm_id, ctype, stype, loc, ph, n, p, k, moist, temp, offset in soil_samples:
        eval_res = evaluate_soil_record(ctype, ph, n, p, k, moist, temp)
        db.add(
            SoilRecord(
                farmer_id=fid,
                farm_id=farm_id,
                crop_type=ctype,
                soil_type=stype,
                location=loc,
                ph=ph,
                nitrogen=n,
                phosphorus=p,
                potassium=k,
                moisture=moist,
                temperature=temp,
                health_score=eval_res["health_score"],
                health_label=eval_res["health_label"],
                missing_fields=eval_res["missing_fields"],
                recommendations=eval_res["recommendations"],
                data_source="Demonstration Soil Dataset",
                measured_at=datetime.now(timezone.utc) + timedelta(days=offset),
                is_demo=True,
            )
        )
    db.commit()

    # Crop Disease Analyses & Expert Review
    analysis1 = CropAnalysis(
        farmer_id=farmer1.id,
        farm_id=farm1.id,
        crop_id=crop1.id,
        crop_type="Tomato",
        image_url="https://images.unsplash.com/photo-1592841200221-a6898f307baa?auto=format&fit=crop&w=600&q=80",
        image_filename="demo_tomato_leaf.jpg",
        predicted_condition="Suspected Early Blight (Demonstration Sample)",
        confidence=None,
        confidence_note="Seeded demonstration sample — not an active live inference.",
        visual_indicators=["Concentric dark spots on lower leaf sample", "Mild yellow halo around lesion margins"],
        recommendations=[
            "Remove affected lower leaves carefully.",
            "Avoid overhead wetting during evening hours.",
            "Await Agricultural Expert confirmation before targeted sprays.",
        ],
        severity="moderate",
        analysis_mode="demonstration",
        source_label="Demonstration Seeded Case",
        expert_review_requested=True,
        expert_status="reviewed",
        notes="Observed after humid week in Block A.",
        is_demo=True,
    )
    analysis2 = CropAnalysis(
        farmer_id=farmer2.id,
        farm_id=farm2.id,
        crop_id=crop3.id,
        crop_type="Rice",
        image_url="https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=600&q=80",
        image_filename="demo_rice_leaf.jpg",
        predicted_condition="Unable to determine reliably. Expert review recommended.",
        confidence=None,
        confidence_note="Demonstration low-clarity case queued for expert verification.",
        visual_indicators=["Faint spindle-like markings along midrib", "Needs field-level confirmation"],
        recommendations=["Submit additional close-up photo and nitrogen application dates."],
        severity="unknown",
        analysis_mode="demonstration",
        source_label="Demonstration Seeded Case",
        expert_review_requested=True,
        expert_status="pending",
        notes="Leaf spots spotted on East Basin Plot.",
        is_demo=True,
    )
    db.add_all([analysis1, analysis2])
    db.commit()
    db.refresh(analysis1)

    db.add(
        ExpertReview(
            analysis_id=analysis1.id,
            expert_id=expert.id,
            status="reviewed",
            expert_diagnosis="Early Blight (Alternaria solani) — Mild Stage [Demo Review]",
            recommendations="Sanitize pruned foliage, ensure spacing airflow, and monitor upper canopy over 5 days.",
            response_to_farmer="Good early catch. Keep drip irrigation targeted at roots and upload a follow-up photo next week.",
            is_demo=True,
        )
    )
    db.commit()

    # Weather Demo Snapshot
    db.add(
        WeatherRecord(
            location="Coimbatore, India",
            latitude=11.0168,
            longitude=76.9558,
            temperature_c=29.2,
            humidity_pct=68.0,
            rainfall_prob_pct=30.0,
            wind_kmh=13.5,
            condition="Partly Cloudy",
            forecast_json=[],
            advisories_json=[{"level": "info", "title": "Demo Snapshot", "detail": "Live weather fetched on demand via Open-Meteo / OpenWeatherMap."}],
            source="Seeded Demonstration Baseline",
            is_demo=True,
        )
    )

    # Market Price History (21 days across 4 crops & 3 markets)
    crops_markets = [
        ("Tomato", "Vegetables", [("Coimbatore Uzhavar Market", "Tamil Nadu", 24.0), ("Chennai Koyambedu", "Tamil Nadu", 29.0), ("Bengaluru KR Market", "Karnataka", 26.5)]),
        ("Rice", "Grains", [("Thanjavur Mandi", "Tamil Nadu", 46.0), ("Chennai Koyambedu", "Tamil Nadu", 51.0), ("Madurai Grain Hub", "Tamil Nadu", 48.0)]),
        ("Groundnut", "Oilseeds", [("Pollachi Market", "Tamil Nadu", 78.0), ("Erode Mandi", "Tamil Nadu", 81.0), ("Bengaluru KR Market", "Karnataka", 83.0)]),
        ("Maize", "Grains", [("Salem Agri Exchange", "Tamil Nadu", 22.0), ("Coimbatore Uzhavar Market", "Tamil Nadu", 23.5), ("Erode Mandi", "Tamil Nadu", 22.8)]),
    ]
    for day_idx in range(21):
        d = today - timedelta(days=20 - day_idx)
        for crop_name, cat, markets in crops_markets:
            for m_idx, (m_name, reg, base_p) in enumerate(markets):
                wave = ((day_idx + m_idx) % 5 - 2) * 1.1 + day_idx * 0.18
                modal = round(base_p + wave, 2)
                db.add(
                    MarketPrice(
                        crop_name=crop_name,
                        category=cat,
                        market_name=m_name,
                        region=reg,
                        min_price=round(modal * 0.9, 2),
                        max_price=round(modal * 1.12, 2),
                        modal_price=modal,
                        unit="kg",
                        currency="INR",
                        price_date=d,
                        source="Demonstration Market Dataset",
                        is_demo=True,
                    )
                )
    db.commit()

    # Seed Demand Forecast
    hist_pts = [
        {"date": (today - timedelta(days=20 - i)).isoformat(), "demand_kg": round(420 + i * 9 + ((i % 7) - 3) * 24, 1)}
        for i in range(21)
    ]
    fc_out = generate_demand_forecast("Tomato", "Chennai Koyambedu", hist_pts, horizon_days=14, current_inventory_kg=1250.0, is_demo=True)
    db.add(
        DemandForecast(
            user_id=farmer1.id,
            crop_name="Tomato",
            category="Vegetables",
            market_location="Chennai Koyambedu",
            horizon_days=14,
            model_used=fc_out["model_used"],
            data_sufficient=fc_out["data_sufficient"],
            historical_series=fc_out["historical_series"],
            forecast_series=fc_out["forecast_series"],
            recommendations=fc_out["recommendations"],
            uncertainty_note=fc_out["uncertainty_note"],
            is_demo=True,
        )
    )

    # Inventory & Marketplace Products
    inv1 = InventoryItem(
        farmer_id=farmer1.id,
        farm_id=farm1.id,
        crop_name="Tomato",
        category="Vegetables",
        quantity_kg=1250.0,
        reserved_kg=150.0,
        low_stock_threshold_kg=200.0,
        harvest_date=today - timedelta(days=2),
        expiry_date=today + timedelta(days=10),
        storage_location="Pollachi Cold Room #1",
        quality_grade="Grade A Export",
        is_demo=True,
    )
    inv2 = InventoryItem(
        farmer_id=farmer1.id,
        farm_id=farm1.id,
        crop_name="Groundnut",
        category="Oilseeds",
        quantity_kg=840.0,
        reserved_kg=0.0,
        low_stock_threshold_kg=150.0,
        harvest_date=today - timedelta(days=8),
        expiry_date=today + timedelta(days=120),
        storage_location="Pollachi Dry Silo B",
        quality_grade="Grade A",
        is_demo=True,
    )
    inv3 = InventoryItem(
        farmer_id=farmer2.id,
        farm_id=farm2.id,
        crop_name="Rice",
        category="Grains",
        quantity_kg=3200.0,
        reserved_kg=0.0,
        low_stock_threshold_kg=400.0,
        harvest_date=today - timedelta(days=14),
        expiry_date=today + timedelta(days=180),
        storage_location="Thanjavur Granary 2",
        quality_grade="Premium Ponni",
        is_demo=True,
    )
    db.add_all([inv1, inv2, inv3])
    db.commit()
    for inv in [inv1, inv2, inv3]:
        db.refresh(inv)
        db.add(InventoryMovement(inventory_item_id=inv.id, change_kg=inv.quantity_kg, reason="Initial Demo Harvest Stock"))

    prod1 = Product(
        farmer_id=farmer1.id,
        inventory_item_id=inv1.id,
        title="Fresh Drip-Irrigated Arka Rakshak Tomatoes [DEMO]",
        crop_name="Tomato",
        category="Vegetables",
        description="Hand-graded firm tomatoes harvested from Pollachi solar drip farm. Suitable for retail chains and hospitality.",
        available_quantity_kg=1100.0,
        min_order_kg=25.0,
        price_per_kg=28.0,
        currency="INR",
        location="Coimbatore, Tamil Nadu",
        quality_grade="Grade A Export",
        image_url="https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=700&q=80",
        is_active=True,
        is_demo=True,
    )
    prod2 = Product(
        farmer_id=farmer1.id,
        inventory_item_id=inv2.id,
        title="Sun-Dried TMV-7 Groundnut Pods [DEMO]",
        crop_name="Groundnut",
        category="Oilseeds",
        description="High-oil-content groundnuts stored in moisture-controlled silos.",
        available_quantity_kg=840.0,
        min_order_kg=50.0,
        price_per_kg=82.0,
        currency="INR",
        location="Pollachi, Tamil Nadu",
        quality_grade="Grade A",
        image_url="https://images.unsplash.com/photo-1567892320421-1c657571ea4a?auto=format&fit=crop&w=700&q=80",
        is_active=True,
        is_demo=True,
    )
    prod3 = Product(
        farmer_id=farmer2.id,
        inventory_item_id=inv3.id,
        title="Aged Ponni Samba Raw Rice [DEMO]",
        crop_name="Rice",
        category="Grains",
        description="Clean-milled Cauvery delta Ponni rice packed in 25kg/50kg breathable bags.",
        available_quantity_kg=3200.0,
        min_order_kg=100.0,
        price_per_kg=52.0,
        currency="INR",
        location="Thanjavur, Tamil Nadu",
        quality_grade="Premium Ponni",
        image_url="https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=700&q=80",
        is_active=True,
        is_demo=True,
    )
    db.add_all([prod1, prod2, prod3])
    db.commit()
    db.refresh(prod1)

    # Demo Order & Supply Chain Events
    order1 = Order(
        order_code="AGS-DEMO-1001",
        product_id=prod1.id,
        buyer_id=buyer.id,
        farmer_id=farmer1.id,
        quantity_kg=150.0,
        unit_price=28.0,
        total_amount=4200.0,
        currency="INR",
        status="Dispatched",
        delivery_address="Koyambedu Cold Hub, Chennai",
        buyer_notes="Deliver in ventilated 25kg crates before 7 AM.",
        dispatch_carrier="AgriCold Express (Simulated)",
        tracking_number="TRK-TN-88412",
        origin_location="Pollachi, Coimbatore",
        destination_location="Chennai, Tamil Nadu",
        estimated_delivery_date=today + timedelta(days=1),
        is_delayed=False,
        is_demo=True,
    )
    db.add(order1)
    db.commit()
    db.refresh(order1)

    events = [
        ("Requested", "Chennai, Tamil Nadu", "Buyer submitted purchase request for 150 kg Tomato.", False),
        ("Accepted", "Pollachi, Coimbatore", "Farmer accepted order and reserved 150 kg from cold room.", False),
        ("Ready for Dispatch", "Pollachi Cold Room #1", "Crates weighed, quality-checked, and staged.", True),
        ("Dispatched", "Salem Highway Transit Hub", "Simulated GPS check-in: refrigerated van en route to Chennai.", True),
    ]
    for st, loc, desc, sim in events:
        db.add(OrderEvent(order_id=order1.id, status=st, location=loc, description=desc, is_simulated=sim))

    # Advisor demo conversation
    conv = AdvisorConversation(
        user_id=farmer1.id,
        title="Tomato Early Blight & Drip Irrigation Plan [DEMO]",
        crop_context="Tomato",
        location_context="Pollachi, Coimbatore",
        language="en",
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    db.add_all([
        AdvisorMessage(conversation_id=conv.id, sender="user", content="My lower tomato leaves show concentric spots and soil pH dipped to 5.4. What should I check first?", source_mode="demonstration", is_demo=True),
        AdvisorMessage(conversation_id=conv.id, sender="assistant", content="Based on your Pollachi farm context (Tomato, Soil pH 5.4, Moderate Early Blight demonstration case), prioritize drip-zone irrigation rather than overhead wetting, prune heavily spotted lower leaves, and review Dr. Aravind's expert note before any treatment.", source_mode="demonstration", is_demo=True),
    ])

    # Notifications & Audit Logs
    db.add_all([
        Notification(user_id=farmer1.id, category="order", title="Order Dispatched (Demo)", message="Order AGS-DEMO-1001 (150 kg Tomato) is in transit to Chennai.", link="/supply-chain", is_demo=True),
        Notification(user_id=farmer1.id, category="expert", title="Expert Review Completed (Demo)", message="Dr. Aravind reviewed your Tomato leaf case.", link="/disease-detection", is_demo=True),
        Notification(user_id=buyer.id, category="order", title="Shipment En Route (Demo)", message="AGS-DEMO-1001 dispatched via AgriCold Express (Simulated).", link="/supply-chain", is_demo=True),
        Notification(user_id=expert.id, category="expert", title="Pending Case Assigned (Demo)", message="New Rice leaf case from Thanjavur awaits expert review.", link="/expert", is_demo=True),
        AuditLog(user_id=admin.id, action="SEED_DEMO_DATA", entity_type="system", entity_id="0", details={"note": "Initial demonstration ecosystem seeded"}),
    ])
    db.commit()
