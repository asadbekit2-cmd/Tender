from datetime import datetime, timezone, timedelta
from typing import Any

from app.connectors.base import BaseConnector, NormalizedLot

TASHKENT_TZ = timezone(timedelta(hours=5))

ETENDER_TRADE_LIST_URL = "https://apietender.uzex.uz/api/common/TradeList"
AUCTION_LOT_LIST_URL = "https://xarid-api-auction.uzex.uz/Common/GetMinimizedLotsList"
AUCTIONX_LOT_LIST_URL = "https://xarid-api-auctionx.uzex.uz/api/Lot/GetList"
SHOP_OFFERS_LIST_URL = "https://xarid-api-shop.uzex.uz/Common/GetOffersList"

TYPE_LABELS: dict[int, str] = {
    1: "Тендер",
    2: "Отбор",
    3: "Аукцион",
    5: "Elektron do‘kon",
}


def _parse_uzex_dt(value: Any) -> datetime | None:
    if not value or not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TASHKENT_TZ)
        return dt
    except ValueError:
        return None


class XaridUzexConnector(BaseConnector):
    """Connector for xarid.uzex.uz (etender.uzex.uz public lots across trade types)."""

    source_key = "uzex"
    source_name = "xarid.uzex.uz"
    base_url = "https://xarid.uzex.uz"

    async def fetch_lots(self) -> list[NormalizedLot]:
        lots: list[NormalizedLot] = []
        seen_ids: set[str] = set()

        async with self.build_client() as client:
            for type_id in (1, 2):
                try:
                    res = await client.post(
                        ETENDER_TRADE_LIST_URL,
                        json={"from": 1, "to": 50, "typeId": type_id},
                    )
                    res.raise_for_status()
                    items = res.json()
                except Exception:
                    continue

                if not isinstance(items, list):
                    continue

                for item in items:
                    if not isinstance(item, dict):
                        continue
                    raw_id = item.get("id")
                    if raw_id is None:
                        continue
                    ext_id = str(raw_id)
                    if ext_id in seen_ids:
                        continue
                    seen_ids.add(ext_id)

                    title = str(item.get("name") or f"Lot #{ext_id}").strip()
                    seller = str(item.get("seller_name") or "").strip()
                    region = str(item.get("region_name") or "").strip()
                    customer = f"{seller} ({region})" if seller and region else (seller or region or None)
                    if customer and len(customer) > 250:
                        customer = customer[:247] + "..."

                    actual_type_id = item.get("type_id") or type_id
                    category = TYPE_LABELS.get(int(actual_type_id), "Тендер")

                    cost = item.get("cost")
                    start_price = float(cost) if isinstance(cost, (int, float)) else None
                    currency = str(item.get("currency_codeabc") or "UZS").strip() or "UZS"

                    lots.append(
                        NormalizedLot(
                            external_id=ext_id,
                            title=title,
                            url=f"https://etender.uzex.uz/lot/{ext_id}",
                            customer=customer,
                            category=category,
                            start_price=start_price,
                            currency=currency,
                            published_at=_parse_uzex_dt(item.get("start_date")),
                            deadline_at=_parse_uzex_dt(item.get("end_date")),
                            raw_data=item,
                        )
                    )

            # Fetch classic Auksion lots from xarid-api-auction.uzex.uz (max 20 per page)
            classic_auction_items = []
            for start_row, end_row in ((1, 20), (21, 40)):
                try:
                    res = await client.post(
                        AUCTION_LOT_LIST_URL,
                        json={"from": start_row, "to": end_row},
                    )
                    res.raise_for_status()
                    page_items = res.json()
                    if isinstance(page_items, list):
                        classic_auction_items.extend(page_items)
                except Exception:
                    continue

            if isinstance(classic_auction_items, list):
                for item in classic_auction_items:
                    if not isinstance(item, dict):
                        continue
                    raw_id = item.get("id")
                    if raw_id is None:
                        continue
                    ext_id = f"auc-{raw_id}"
                    if ext_id in seen_ids:
                        continue
                    seen_ids.add(ext_id)

                    cat_name = str(item.get("category_name") or "").strip()
                    disp = str(item.get("display_no") or raw_id)
                    title = f"{cat_name} (№ {disp})" if cat_name else f"Auksion № {disp}"
                    region = str(item.get("region_name") or "").strip()
                    district = str(item.get("district_name") or "").strip()
                    cust_type = str(item.get("customer_type") or "").strip()
                    customer = ", ".join(p for p in (region, district, cust_type) if p) or None
                    if customer and len(customer) > 250:
                        customer = customer[:247] + "..."

                    cost = item.get("start_cost")
                    start_price = float(cost) if isinstance(cost, (int, float)) else None

                    lots.append(
                        NormalizedLot(
                            external_id=ext_id,
                            title=title,
                            url=f"https://xarid.uzex.uz/auction/detail/{raw_id}",
                            customer=customer,
                            category="Аукцион",
                            start_price=start_price,
                            currency="UZS",
                            published_at=None,
                            deadline_at=_parse_uzex_dt(item.get("end_date")),
                            raw_data=item,
                        )
                    )

            # Fetch Mahalliy Auksion lots from xarid-api-auctionx.uzex.uz
            try:
                res = await client.post(
                    AUCTIONX_LOT_LIST_URL,
                    json={"from": 1, "to": 50},
                )
                res.raise_for_status()
                payload = res.json()
                auction_items = payload.get("Data") if isinstance(payload, dict) else []
            except Exception:
                auction_items = []

            if isinstance(auction_items, list):
                for item in auction_items:
                    if not isinstance(item, dict):
                        continue
                    raw_id = item.get("id")
                    if raw_id is None:
                        continue
                    ext_id = f"auction-{raw_id}"
                    if ext_id in seen_ids:
                        continue
                    seen_ids.add(ext_id)

                    title = str(
                        item.get("categoryName")
                        or item.get("description")
                        or f"Auksion #{item.get('displayNo') or raw_id}"
                    ).strip()
                    seller = str(item.get("customerName") or "").strip()
                    region = str(item.get("regionName") or "").strip()
                    customer = f"{seller} ({region})" if seller and region else (seller or region or None)
                    if customer and len(customer) > 250:
                        customer = customer[:247] + "..."

                    cost = item.get("startCost")
                    start_price = float(cost) if isinstance(cost, (int, float)) else None

                    lots.append(
                        NormalizedLot(
                            external_id=ext_id,
                            title=title,
                            url=f"https://xarid.uzex.uz/new-auction/detail/{raw_id}",
                            customer=customer,
                            category="Аукцион",
                            start_price=start_price,
                            currency="UZS",
                            published_at=_parse_uzex_dt(item.get("startDate")),
                            deadline_at=_parse_uzex_dt(item.get("endDate")),
                            raw_data=item,
                        )
                    )

            # Fetch Elektron do'kon offers from xarid-api-shop.uzex.uz
            try:
                res = await client.post(
                    SHOP_OFFERS_LIST_URL,
                    json={"from": 1, "to": 20},
                )
                res.raise_for_status()
                shop_items = res.json()
            except Exception:
                shop_items = []

            if isinstance(shop_items, list):
                for item in shop_items:
                    if not isinstance(item, dict):
                        continue
                    raw_id = item.get("id")
                    if raw_id is None:
                        continue
                    ext_id = f"shop-{raw_id}"
                    if ext_id in seen_ids:
                        continue
                    seen_ids.add(ext_id)

                    title = str(item.get("product_name") or f"Do‘kon #{raw_id}").strip()
                    country = str(item.get("producer_country_name") or "").strip()
                    unit = str(item.get("unit_name") or "").strip()
                    customer = f"{country} · {unit}" if country and unit else (country or unit or None)
                    price = item.get("price")
                    start_price = float(price) if isinstance(price, (int, float)) else None

                    lots.append(
                        NormalizedLot(
                            external_id=ext_id,
                            title=title,
                            url="https://xarid.uzex.uz/shop/products-list/eshop",
                            customer=customer,
                            category="Elektron do‘kon",
                            start_price=start_price,
                            currency="UZS",
                            published_at=None,
                            deadline_at=None,
                            raw_data=item,
                        )
                    )

        return lots
