import json
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.connectors.base import BaseConnector
from app.connectors.registry import ACTIVE_CONNECTORS
from app.models import ConnectorRun, SavedFilter, TenderLot
from app.services.notifier import lot_matches_filter, send_telegram_alert


async def sync_connector(db: Session, connector: BaseConnector) -> ConnectorRun:
    """Fetch lots from a single connector, deduplicate, save, and notify."""
    run = ConnectorRun(source_key=connector.source_key, status="running")
    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        lots = await connector.fetch_lots()
        run.fetched_count = len(lots)

        new_lots: list[TenderLot] = []
        for item in lots:
            existing = db.scalar(
                select(TenderLot).where(
                    TenderLot.source_key == connector.source_key,
                    TenderLot.external_id == item.external_id,
                )
            )
            if existing:
                # Update mutable fields if changed
                existing.title = item.title
                existing.url = item.url
                if item.deadline_at:
                    existing.deadline_at = item.deadline_at
                if item.start_price is not None:
                    existing.start_price = item.start_price
                continue

            lot = TenderLot(
                source_key=connector.source_key,
                source_name=connector.source_name,
                external_id=item.external_id,
                title=item.title,
                customer=item.customer,
                category=item.category,
                start_price=item.start_price,
                currency=item.currency,
                published_at=item.published_at,
                deadline_at=item.deadline_at,
                url=item.url,
                raw_json=json.dumps(item.raw_data, ensure_ascii=False, default=str),
            )
            db.add(lot)
            new_lots.append(lot)

        db.commit()
        for lot in new_lots:
            db.refresh(lot)

        run.new_count = len(new_lots)
        run.status = "success"
        run.finished_at = datetime.now(timezone.utc)
        db.commit()

        # Trigger Telegram alerts for new lots matching saved filters
        if new_lots:
            filters = list(db.scalars(select(SavedFilter).where(SavedFilter.notify_telegram.is_(True))))
            for lot in new_lots:
                for flt in filters:
                    if lot_matches_filter(lot, flt):
                        await send_telegram_alert(lot, flt.name)
                        break

        return run
    except Exception as exc:
        db.rollback()
        run.status = "error"
        run.error_message = str(exc)
        run.finished_at = datetime.now(timezone.utc)
        db.add(run)
        db.commit()
        return run


async def sync_all_connectors(db: Session, source_key: str | None = None) -> list[ConnectorRun]:
    """Run all active connectors or a single connector by source_key."""
    targets = (
        [ACTIVE_CONNECTORS[source_key]]
        if source_key and source_key in ACTIVE_CONNECTORS
        else list(ACTIVE_CONNECTORS.values())
    )
    runs: list[ConnectorRun] = []
    for connector in targets:
        runs.append(await sync_connector(db, connector))
    return runs
