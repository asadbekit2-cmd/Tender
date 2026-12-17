from contextlib import asynccontextmanager
from pathlib import Path

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import desc, func, inspect, or_, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.connectors.registry import ACTIVE_CONNECTORS, ALL_SOURCES
from app.database import Base, SessionLocal, engine, get_db
from app.models import ConnectorRun, SavedFilter, TenderLot
from app.schemas import (
    SavedFilterCreate,
    SavedFilterOut,
    SendToReestrRequest,
    SourceInfoOut,
    TenderLotOut,
    TenderLotUpdate,
)
from app.services.reestr_client import ReestrError, push_lot_to_reestr
from app.services.sync_service import sync_all_connectors

STATIC_DIR = Path(__file__).parent / "static"


async def _scheduled_sync() -> None:
    db = SessionLocal()
    try:
        await sync_all_connectors(db)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Ensure new columns exist on pre-existing SQLite databases
    if engine.dialect.name == "sqlite":
        cols = {c["name"] for c in inspect(engine).get_columns("tender_lots")}
        if "reestr_lot_id" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tender_lots ADD COLUMN reestr_lot_id INTEGER"))
    scheduler = AsyncIOScheduler()
    if settings.enable_scheduler:
        scheduler.add_job(_scheduled_sync, "interval", minutes=settings.sync_interval_minutes, id="sync_all")
        scheduler.start()
    try:
        yield
    finally:
        if scheduler.running:
            scheduler.shutdown(wait=False)


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", include_in_schema=False)
def serve_dashboard():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/lots", response_model=list[TenderLotOut])
def list_lots(
    q: str | None = Query(default=None, description="Search in title or customer"),
    source: str | None = Query(default=None),
    category: str | None = Query(default=None),
    status: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = select(TenderLot)
    if q:
        pattern = f"%{q.strip().casefold()}%"
        stmt = stmt.where(
            or_(
                func.lower(TenderLot.title).like(pattern),
                func.lower(func.coalesce(TenderLot.customer, "")).like(pattern),
                func.lower(TenderLot.external_id).like(pattern),
                func.lower(func.coalesce(TenderLot.user_notes, "")).like(pattern),
            )
        )
    if source:
        stmt = stmt.where(TenderLot.source_key == source)
    if category:
        stmt = stmt.where(TenderLot.category == category)
    if status:
        stmt = stmt.where(TenderLot.user_status == status)

    stmt = (
        stmt.order_by(desc(func.coalesce(TenderLot.published_at, TenderLot.created_at)), desc(TenderLot.id))
        .offset(offset)
        .limit(limit)
    )
    return list(db.scalars(stmt))


@app.patch("/api/lots/{lot_id}", response_model=TenderLotOut)
def update_lot(lot_id: int, payload: TenderLotUpdate, db: Session = Depends(get_db)):
    lot = db.get(TenderLot, lot_id)
    if not lot:
        raise HTTPException(status_code=404, detail="Lot not found")
    if payload.user_status is not None:
        lot.user_status = payload.user_status
    if payload.user_notes is not None:
        lot.user_notes = payload.user_notes
    db.commit()
    db.refresh(lot)
    return lot


@app.post("/api/lots/{lot_id}/send-to-reestr", response_model=TenderLotOut)
async def send_lot_to_reestr(
    lot_id: int,
    payload: SendToReestrRequest | None = None,
    db: Session = Depends(get_db),
):
    lot = db.get(TenderLot, lot_id)
    if not lot:
        raise HTTPException(status_code=404, detail="Lot not found")
    if lot.reestr_lot_id is not None:
        return lot

    req = payload or SendToReestrRequest()
    try:
        reestr_id = await push_lot_to_reestr(lot, lot_type=req.lot_type, trader=req.trader)
    except ReestrError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    lot.reestr_lot_id = reestr_id
    lot.user_status = "participating"
    db.commit()
    db.refresh(lot)
    return lot


@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db)):
    total_lots = db.scalar(select(func.count(TenderLot.id))) or 0
    new_lots = db.scalar(select(func.count(TenderLot.id)).where(TenderLot.user_status == "new")) or 0
    reviewing_lots = db.scalar(select(func.count(TenderLot.id)).where(TenderLot.user_status == "reviewing")) or 0
    sent_to_reestr = db.scalar(select(func.count(TenderLot.id)).where(TenderLot.reestr_lot_id.is_not(None))) or 0
    return {
        "total_lots": total_lots,
        "new_lots": new_lots,
        "reviewing_lots": reviewing_lots,
        "sent_to_reestr": sent_to_reestr,
    }


@app.get("/api/sources", response_model=list[SourceInfoOut])
def list_sources(db: Session = Depends(get_db)):
    counts = dict(
        db.execute(select(TenderLot.source_key, func.count(TenderLot.id)).group_by(TenderLot.source_key)).all()
    )
    results: list[SourceInfoOut] = []
    for src in ALL_SOURCES:
        last_run = db.scalar(
            select(ConnectorRun)
            .where(ConnectorRun.source_key == src.key)
            .order_by(desc(ConnectorRun.started_at))
            .limit(1)
        )
        results.append(
            SourceInfoOut(
                key=src.key,
                name=src.name,
                url=src.url,
                implemented=src.key in ACTIVE_CONNECTORS,
                total_lots=counts.get(src.key, 0),
                last_status=last_run.status if last_run else None,
                last_run_at=last_run.started_at if last_run else None,
                last_error=last_run.error_message if last_run else None,
            )
        )
    return results


@app.post("/api/sync")
async def trigger_sync(source_key: str | None = None, db: Session = Depends(get_db)):
    if source_key and source_key not in ACTIVE_CONNECTORS:
        raise HTTPException(status_code=400, detail=f"Connector '{source_key}' is not implemented yet")
    runs = await sync_all_connectors(db, source_key=source_key)
    return [
        {
            "source_key": r.source_key,
            "status": r.status,
            "fetched_count": r.fetched_count,
            "new_count": r.new_count,
            "error_message": r.error_message,
        }
        for r in runs
    ]


@app.get("/api/filters", response_model=list[SavedFilterOut])
def list_filters(db: Session = Depends(get_db)):
    return list(db.scalars(select(SavedFilter).order_by(desc(SavedFilter.created_at))))


@app.post("/api/filters", response_model=SavedFilterOut, status_code=201)
def create_filter(payload: SavedFilterCreate, db: Session = Depends(get_db)):
    flt = SavedFilter(
        name=payload.name,
        keywords=payload.keywords,
        source_keys=payload.source_keys,
        notify_telegram=payload.notify_telegram,
    )
    db.add(flt)
    db.commit()
    db.refresh(flt)
    return flt


@app.delete("/api/filters/{filter_id}", status_code=204)
def delete_filter(filter_id: int, db: Session = Depends(get_db)):
    flt = db.get(SavedFilter, filter_id)
    if not flt:
        raise HTTPException(status_code=404, detail="Filter not found")
    db.delete(flt)
    db.commit()
