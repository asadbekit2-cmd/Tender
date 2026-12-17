import json
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.connectors.mobiuz import MobiuzConnector
from app.connectors.uzairports import UzAirportsConnector
from app.database import Base, get_db
from app.main import app


def test_uzairports_parse_html():
    html = """
    <a href="https://uzairports.com/tender/341" class="tingle ajax">
      <div class="card card--details card--traffic-stats">
        <p class="title"><span>341/26</span> Rentgen qurilmaga ehtiyot qismlar</p>
        <div class="rich-text-content">
          <p>Nashr qilingan sana: 16-12-2026</p>
          <p>Tugash sanasi: 26-12-2026</p>
        </div>
      </div>
    </a>
    """
    lots = UzAirportsConnector().parse_html(html)
    assert len(lots) == 1
    assert lots[0].external_id == "341/26"
    assert lots[0].title == "Rentgen qurilmaga ehtiyot qismlar"
    assert lots[0].deadline_at is not None
    assert lots[0].deadline_at.day == 26


def test_mobiuz_parse_html():
    payload = {
        "@type": "ItemList",
        "itemListElement": [
            {
                "@type": "NewsArticle",
                "headline": "Закупка серверов для ООО «UMS»",
                "url": "https://company.mobi.uz/ru/purchase/2026/110887/",
                "datePublished": "2026-12-17T09:31:35+05:00",
            }
        ],
    }
    html = f'<script type="application/ld+json">{json.dumps(payload)}</script>'
    lots = MobiuzConnector().parse_html(html)
    assert len(lots) == 1
    assert lots[0].external_id == "110887"
    assert "серверов" in lots[0].title


def test_api_crud_and_sources(tmp_path: Path):
    db_file = tmp_path / "test.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    settings.enable_scheduler = False
    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as client:
            sources_res = client.get("/api/sources")
            assert sources_res.status_code == 200
            sources = sources_res.json()
            assert len(sources) == 21
            assert any(s["key"] == "uzairports" and s["implemented"] for s in sources)

            flt_res = client.post("/api/filters", json={"name": "IT", "keywords": "server, kompyuter"})
            assert flt_res.status_code == 201
            flt_id = flt_res.json()["id"]

            list_res = client.get("/api/filters")
            assert len(list_res.json()) == 1

            del_res = client.delete(f"/api/filters/{flt_id}")
            assert del_res.status_code == 204

            # Seed a lot and test send-to-reestr
            from app.models import TenderLot
            import app.main as main_mod

            db = TestingSessionLocal()
            lot = TenderLot(
                source_key="uzairports",
                source_name="Uzbekistan Airports",
                external_id="999/26",
                title="Test server",
                url="https://uzairports.com/tender/999",
            )
            db.add(lot)
            db.commit()
            db.refresh(lot)
            lot_id = lot.id
            db.close()

            async def fake_push(_lot, lot_type="Тендер", trader=""):
                return 42

            orig_push = main_mod.push_lot_to_reestr
            main_mod.push_lot_to_reestr = fake_push
            try:
                res = client.post(f"/api/lots/{lot_id}/send-to-reestr", json={"lot_type": "Тендер"})
                assert res.status_code == 200
                body = res.json()
                assert body["reestr_lot_id"] == 42
                assert body["user_status"] == "participating"
            finally:
                main_mod.push_lot_to_reestr = orig_push
    finally:
        app.dependency_overrides.clear()
