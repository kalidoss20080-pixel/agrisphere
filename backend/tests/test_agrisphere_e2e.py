import io
import os
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ["DATABASE_URL"] = "sqlite:///./test_agrisphere.db"

from app.main import app  # noqa: E402


def _make_sample_png() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(34, 139, 34))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_complete_end_to_end_agrisphere_journey():
    test_db = Path("test_agrisphere.db")
    if test_db.exists():
        test_db.unlink()


def test_rbac_soil_csv_and_order_cancellation():
    test_db = Path("test_agrisphere_rbac.db")
    if test_db.exists():
        test_db.unlink()
    os.environ["DATABASE_URL"] = "sqlite:///./test_agrisphere_rbac.db"

    with TestClient(app) as client:
        buyer_login = client.post("/api/auth/login", json={"email": "buyer@agrisphere.demo", "password": "AgriDemo#2026"})
        b_headers = {"Authorization": f"Bearer {buyer_login.json()['access_token']}"}
        farmer_login = client.post("/api/auth/login", json={"email": "farmer@agrisphere.demo", "password": "AgriDemo#2026"})
        f_headers = {"Authorization": f"Bearer {farmer_login.json()['access_token']}"}

        # Buyer cannot create a farm or access admin analytics
        assert client.post("/api/farms", headers=b_headers, json={"name": "X", "location": "Y"}).status_code == 403
        assert client.get("/api/admin/analytics", headers=b_headers).status_code == 403
        assert client.get("/api/admin/analytics", headers=f_headers).status_code == 403

        # Soil CSV upload & missing field detection
        csv_content = b"crop_type,ph,nitrogen,moisture\nTomato,6.2,100,\n"
        csv_res = client.post(
            "/api/soil-records/upload-csv",
            headers=f_headers,
            files={"file": ("sample.csv", csv_content, "text/csv")},
        )
        assert csv_res.status_code == 201
        assert "moisture" in csv_res.json()["records"][0]["missing_fields"]

        # Order placement & cancellation restores product quantity
        prods = client.get("/api/products").json()
        p = prods[0]
        orig_avail = p["available_quantity_kg"]
        ord_res = client.post(
            "/api/orders",
            headers=b_headers,
            json={"product_id": p["id"], "quantity_kg": p["min_order_kg"], "delivery_address": "Chennai"},
        )
        assert ord_res.status_code == 201
        oid = ord_res.json()["id"]

        cancel_res = client.put(f"/api/orders/{oid}/status", headers=b_headers, json={"status": "Cancelled"})
        assert cancel_res.status_code == 200
        p_after = client.get(f"/api/products/{p['id']}").json()
        assert p_after["available_quantity_kg"] == orig_avail

    if test_db.exists():
        test_db.unlink()

    with TestClient(app) as client:
        # 1. Health check
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"

        # 2. Farmer registers & logs in
        reg_f = client.post(
            "/api/auth/register",
            json={
                "email": "e2e.farmer@example.com",
                "password": "Password123!",
                "full_name": "E2E Farmer",
                "role": "farmer",
                "location": "Erode, Tamil Nadu",
            },
        )
        assert reg_f.status_code == 201, reg_f.text
        farmer_token = reg_f.json()["access_token"]
        f_headers = {"Authorization": f"Bearer {farmer_token}"}

        login_f = client.post(
            "/api/auth/login",
            json={"email": "e2e.farmer@example.com", "password": "Password123!"},
        )
        assert login_f.status_code == 200

        # 3. Farmer creates a farm & plot
        farm_res = client.post(
            "/api/farms",
            headers=f_headers,
            json={
                "name": "E2E Sunrise Farm",
                "location": "Erode, Tamil Nadu",
                "region": "Tamil Nadu",
                "total_area_acres": 5.0,
                "soil_type": "Red Loamy",
                "irrigation_type": "Drip",
            },
        )
        assert farm_res.status_code == 201
        farm_id = farm_res.json()["id"]

        # 4. Farmer adds crop
        crop_res = client.post(
            "/api/crops",
            headers=f_headers,
            json={
                "farm_id": farm_id,
                "crop_name": "Tomato",
                "variety": "Sivam",
                "cultivation_stage": "flowering",
                "area_acres": 2.5,
            },
        )
        assert crop_res.status_code == 201
        crop_id = crop_res.json()["id"]

        # 5 & 6. Farmer uploads crop image & gets analysis (demo mode if no key)
        png_bytes = _make_sample_png()
        ana_res = client.post(
            "/api/crop-analysis",
            headers=f_headers,
            data={"crop_type": "Tomato", "farm_id": str(farm_id), "crop_id": str(crop_id), "request_expert_review": "true"},
            files={"image": ("tomato_leaf.png", png_bytes, "image/png")},
        )
        assert ana_res.status_code == 201
        analysis_id = ana_res.json()["id"]
        assert ana_res.json()["expert_status"] == "pending"

        # 7. Soil record & analytics
        soil_res = client.post(
            "/api/soil-records",
            headers=f_headers,
            json={"farm_id": farm_id, "crop_type": "Tomato", "ph": 6.4, "nitrogen": 110, "phosphorus": 55, "potassium": 130, "moisture": 58},
        )
        assert soil_res.status_code == 201
        assert soil_res.json()["health_label"] == "Optimal"

        # 8. Weather
        weather_res = client.get("/api/weather/current?location=Erode", headers=f_headers)
        assert weather_res.status_code == 200
        assert "temperature_c" in weather_res.json()

        # 9. AI Advisor
        adv_res = client.post(
            "/api/advisor/chat",
            headers=f_headers,
            json={"question": "How should I manage irrigation and soil this week?", "crop_context": "Tomato", "language": "en"},
        )
        assert adv_res.status_code == 200
        assert "reply" in adv_res.json()

        # 10. Market intelligence
        mkt_res = client.get("/api/market/prices?crop=Tomato", headers=f_headers)
        assert mkt_res.status_code == 200
        assert len(mkt_res.json()["items"]) > 0

        # 11. Demand forecast
        fc_res = client.post(
            "/api/forecast/generate",
            headers=f_headers,
            json={"crop_name": "Tomato", "market_location": "Chennai Koyambedu", "horizon_days": 7},
        )
        assert fc_res.status_code == 200
        assert fc_res.json()["data_sufficient"] is True

        # Insufficient data test
        bad_fc = client.post(
            "/api/forecast/generate",
            headers=f_headers,
            json={"crop_name": "ExoticSaffron", "market_location": "Local", "horizon_days": 7},
        )
        assert bad_fc.status_code == 200
        assert bad_fc.json()["data_sufficient"] is False

        # 12. Inventory
        inv_res = client.post(
            "/api/inventory",
            headers=f_headers,
            json={"farm_id": farm_id, "crop_name": "Tomato", "category": "Vegetables", "quantity_kg": 500, "low_stock_threshold_kg": 100},
        )
        assert inv_res.status_code == 201
        inv_id = inv_res.json()["id"]

        # 13. Marketplace listing
        prod_res = client.post(
            "/api/products",
            headers=f_headers,
            json={
                "inventory_item_id": inv_id,
                "title": "E2E Fresh Tomatoes",
                "crop_name": "Tomato",
                "category": "Vegetables",
                "available_quantity_kg": 500,
                "min_order_kg": 10,
                "price_per_kg": 30,
                "location": "Erode, Tamil Nadu",
            },
        )
        assert prod_res.status_code == 201
        prod_id = prod_res.json()["id"]

        # 14 & 15 & 16. Buyer logs in, browses, submits order
        buyer_login = client.post(
            "/api/auth/login",
            json={"email": "buyer@agrisphere.demo", "password": "AgriDemo#2026"},
        )
        assert buyer_login.status_code == 200
        b_headers = {"Authorization": f"Bearer {buyer_login.json()['access_token']}"}

        browse = client.get("/api/products?crop=Tomato", headers=b_headers)
        assert browse.status_code == 200
        assert any(p["id"] == prod_id for p in browse.json())

        order_res = client.post(
            "/api/orders",
            headers=b_headers,
            json={"product_id": prod_id, "quantity_kg": 100, "delivery_address": "Chennai Hub"},
        )
        assert order_res.status_code == 201
        order_id = order_res.json()["id"]

        # 17 & 18 & 19. Farmer accepts and dispatches order; inventory deducts
        acc = client.put(f"/api/orders/{order_id}/status", headers=f_headers, json={"status": "Accepted"})
        assert acc.status_code == 200
        assert acc.json()["status"] == "Accepted"

        inv_after = client.get("/api/inventory", headers=f_headers).json()
        target_inv = next(i for i in inv_after if i["id"] == inv_id)
        assert target_inv["quantity_kg"] == 400.0

        disp = client.put(
            f"/api/orders/{order_id}/status",
            headers=f_headers,
            json={"status": "Dispatched", "dispatch_carrier": "AgriExpress", "tracking_number": "TRK-E2E-1"},
        )
        assert disp.status_code == 200

        sc = client.get("/api/supply-chain/tracking", headers=b_headers)
        assert sc.status_code == 200
        assert any(s["id"] == order_id for s in sc.json()["shipments"])

        # 20. Notifications received by both
        f_notes = client.get("/api/notifications", headers=f_headers).json()
        b_notes = client.get("/api/notifications", headers=b_headers).json()
        assert len(f_notes["items"]) > 0
        assert len(b_notes["items"]) > 0

        # Expert reviews the submitted case
        exp_login = client.post("/api/auth/login", json={"email": "expert@agrisphere.demo", "password": "AgriDemo#2026"})
        e_headers = {"Authorization": f"Bearer {exp_login.json()['access_token']}"}
        rev = client.post(
            f"/api/expert/cases/{analysis_id}/review",
            headers=e_headers,
            json={"status": "reviewed", "expert_diagnosis": "Healthy sample", "recommendations": "Continue routine care."},
        )
        assert rev.status_code == 201
        assert rev.json()["expert_status"] == "reviewed"

        # 21. Admin monitors ecosystem
        adm_login = client.post("/api/auth/login", json={"email": "admin@agrisphere.demo", "password": "AgriDemo#2026"})
        a_headers = {"Authorization": f"Bearer {adm_login.json()['access_token']}"}
        adm_stats = client.get("/api/admin/analytics", headers=a_headers)
        assert adm_stats.status_code == 200
        assert adm_stats.json()["kpis"]["total_orders"] >= 2

    if test_db.exists():
        test_db.unlink()


def test_rbac_soil_csv_and_order_cancellation():
    test_db = Path("test_agrisphere_rbac.db")
    if test_db.exists():
        test_db.unlink()
    os.environ["DATABASE_URL"] = "sqlite:///./test_agrisphere_rbac.db"

    with TestClient(app) as client:
        buyer_login = client.post("/api/auth/login", json={"email": "buyer@agrisphere.demo", "password": "AgriDemo#2026"})
        b_headers = {"Authorization": f"Bearer {buyer_login.json()['access_token']}"}
        farmer_login = client.post("/api/auth/login", json={"email": "farmer@agrisphere.demo", "password": "AgriDemo#2026"})
        f_headers = {"Authorization": f"Bearer {farmer_login.json()['access_token']}"}

        # Buyer cannot create a farm or access admin analytics
        assert client.post("/api/farms", headers=b_headers, json={"name": "X", "location": "Y"}).status_code == 403
        assert client.get("/api/admin/analytics", headers=b_headers).status_code == 403
        assert client.get("/api/admin/analytics", headers=f_headers).status_code == 403

        # Soil CSV upload & missing field detection
        csv_content = b"crop_type,ph,nitrogen,moisture\nTomato,6.2,100,\n"
        csv_res = client.post(
            "/api/soil-records/upload-csv",
            headers=f_headers,
            files={"file": ("sample.csv", csv_content, "text/csv")},
        )
        assert csv_res.status_code == 201
        assert "moisture" in csv_res.json()["records"][0]["missing_fields"]

        # Order placement & cancellation restores product quantity
        prods = client.get("/api/products").json()
        p = prods[0]
        orig_avail = p["available_quantity_kg"]
        ord_res = client.post(
            "/api/orders",
            headers=b_headers,
            json={"product_id": p["id"], "quantity_kg": p["min_order_kg"], "delivery_address": "Chennai"},
        )
        assert ord_res.status_code == 201
        oid = ord_res.json()["id"]

        cancel_res = client.put(f"/api/orders/{oid}/status", headers=b_headers, json={"status": "Cancelled"})
        assert cancel_res.status_code == 200
        p_after = client.get(f"/api/products/{p['id']}").json()
        assert p_after["available_quantity_kg"] == orig_avail

    if test_db.exists():
        test_db.unlink()
