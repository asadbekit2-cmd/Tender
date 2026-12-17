import httpx

from app.config import settings
from app.models import SavedFilter, TenderLot


def lot_matches_filter(lot: TenderLot, flt: SavedFilter) -> bool:
    """Return True if a lot matches a saved filter's source and keyword rules."""
    if flt.source_keys:
        allowed = {s.strip() for s in flt.source_keys.split(",") if s.strip()}
        if allowed and lot.source_key not in allowed:
            return False

    keywords = [k.strip().lower() for k in flt.keywords.split(",") if k.strip()]
    if not keywords:
        return False

    haystack = f"{lot.title} {lot.customer or ''} {lot.category or ''}".lower()
    return any(kw in haystack for kw in keywords)


async def send_telegram_alert(lot: TenderLot, filter_name: str) -> bool:
    """Send a Telegram notification if bot token and chat ID are configured."""
    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        return False

    price_line = f"\nNarx: {lot.start_price:,.0f} {lot.currency or ''}" if lot.start_price else ""
    deadline_line = f"\nMuddat: {lot.deadline_at.strftime('%Y-%m-%d')}" if lot.deadline_at else ""
    text = (
        f"🔔 <b>Yangi lot</b> [{filter_name}]\n"
        f"<b>Manba:</b> {lot.source_name}\n"
        f"<b>Nomi:</b> {lot.title}"
        f"{price_line}"
        f"{deadline_line}\n"
        f"{lot.url}"
    )

    api_url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            api_url,
            json={"chat_id": settings.telegram_chat_id, "text": text, "parse_mode": "HTML"},
        )
        return resp.status_code == 200
