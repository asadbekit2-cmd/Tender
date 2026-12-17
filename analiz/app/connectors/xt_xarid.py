from datetime import datetime, timezone
from typing import Any

from app.connectors.base import BaseConnector, NormalizedLot

XT_RPC_URL = "https://api.xt-xarid.uz/rpc"


def _parse_iso_dt(value: Any) -> datetime | None:
    if not value or not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


class XtXaridConnector(BaseConnector):
    """Connector for xt-xarid.uz open public schedules, online shop, and announcements."""

    source_key = "xt_xarid"
    source_name = "xt-xarid.uz"
    base_url = "https://xt-xarid.uz"

    async def _rpc(self, client, method: str, params: dict[str, Any]) -> list[dict[str, Any]]:
        try:
            res = await client.post(
                XT_RPC_URL,
                json={"jsonrpc": "2.0", "method": method, "params": params, "id": 1},
            )
            res.raise_for_status()
            payload = res.json()
            result = payload.get("result")
            return result if isinstance(result, list) else []
        except Exception:
            return []

    async def fetch_lots(self) -> list[NormalizedLot]:
        lots: list[NormalizedLot] = []
        seen_ids: set[str] = set()

        async with self.build_client() as client:
            # 1. Public procurement schedules / tenders
            schedule_items = await self._rpc(
                client,
                "ref_public_schedule",
                {"ref": "schedule_position", "op": "read", "limit": 50, "offset": 0},
            )
            for item in schedule_items:
                if not isinstance(item, dict):
                    continue
                ext_id = str(item.get("id") or "").strip()
                if not ext_id or ext_id in seen_ids:
                    continue
                seen_ids.add(ext_id)

                title = str(item.get("name") or f"XT-Xarid #{ext_id}").strip()
                company = item.get("company")
                customer = str(company.get("title")).strip() if isinstance(company, dict) and company.get("title") else None
                if customer and len(customer) > 250:
                    customer = customer[:247] + "..."

                total_price = item.get("total_price")
                start_price = float(total_price) if isinstance(total_price, (int, float)) else None
                currency = str(item.get("currency") or "UZS").strip() or "UZS"

                lots.append(
                    NormalizedLot(
                        external_id=ext_id,
                        title=title,
                        url=f"https://xt-xarid.uz/workspace/pgz/{ext_id}",
                        customer=customer,
                        category="Тендер",
                        start_price=start_price,
                        currency=currency,
                        published_at=_parse_iso_dt(item.get("publicated_at")),
                        deadline_at=None,
                        raw_data=item,
                    )
                )

            # 2. Online shop public lots
            shop_items = await self._rpc(
                client,
                "contract_ref",
                {"ref": "online_shop_buisness_contract_public_registry", "op": "read", "limit": 30, "offset": 0},
            )
            for item in shop_items:
                if not isinstance(item, dict):
                    continue
                raw_id = item.get("id") or item.get("number")
                if not raw_id:
                    continue
                ext_id = f"shop-{raw_id}"
                if ext_id in seen_ids:
                    continue
                seen_ids.add(ext_id)

                specs = item.get("spec")
                first_spec = specs[0] if isinstance(specs, list) and specs and isinstance(specs[0], dict) else {}
                title = str(
                    item.get("title")
                    or first_spec.get("product_name")
                    or first_spec.get("name")
                    or f"XT-Xarid Do‘kon #{raw_id}"
                ).strip()
                customer = str(item.get("buyer_name") or item.get("customer_name") or "").strip() or None
                cost = item.get("spec_totalcost") or item.get("total_cost")
                start_price = float(cost) if isinstance(cost, (int, float)) else None
                number = item.get("number") or raw_id

                lots.append(
                    NormalizedLot(
                        external_id=ext_id,
                        title=title,
                        url=f"https://xt-xarid.uz/contract/{number}",
                        customer=customer,
                        category="Elektron do‘kon",
                        start_price=start_price,
                        currency="UZS",
                        published_at=_parse_iso_dt(item.get("updated_at") or item.get("created_at")),
                        deadline_at=None,
                        raw_data=item,
                    )
                )

        return lots
