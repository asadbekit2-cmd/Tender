import httpx

from app.config import settings
from app.models import TenderLot


class ReestrError(RuntimeError):
    """Raised when pushing a lot to the TenderReestr app fails."""


async def push_lot_to_reestr(lot: TenderLot, lot_type: str = "Тендер", trader: str = "") -> int:
    """Authenticate against TenderReestr and create a lot in its registry."""
    if not settings.reestr_username or not settings.reestr_password:
        raise ReestrError("REESTR_USERNAME va REESTR_PASSWORD .env faylida ko'rsatilmagan")

    base = settings.reestr_url.rstrip("/")
    payload = {
        "company_product": lot.title,
        "trader": trader,
        "lot_type": lot_type or "Тендер",
        "lot_url": lot.url,
        "end_date": lot.deadline_at.strftime("%Y-%m-%dT%H:%M") if lot.deadline_at else "",
        "starting_amount": int(lot.start_price) if lot.start_price is not None else None,
        "lot_status": "Новый",
        "source_note": f"{lot.source_name} · #{lot.external_id}",
        "source_url": lot.url,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        login_res = await client.post(
            f"{base}/api/auth/login",
            json={"username": settings.reestr_username, "password": settings.reestr_password},
        )
        if login_res.status_code != 200:
            raise ReestrError(f"Reestr login xatosi ({login_res.status_code}): {login_res.text}")

        create_res = await client.post(f"{base}/api/lots", json=payload)
        if create_res.status_code not in (200, 201):
            raise ReestrError(f"Reestrga saqlash xatosi ({create_res.status_code}): {create_res.text}")

        data = create_res.json()
        created_lot = data.get("lot") or {}
        lot_id = created_lot.get("id")
        if lot_id is None:
            raise ReestrError("Reestr javobida lot ID qaytmadi")
        return int(lot_id)
