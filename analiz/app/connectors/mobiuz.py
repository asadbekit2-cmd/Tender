import json
from datetime import datetime

from bs4 import BeautifulSoup

from app.connectors.base import BaseConnector, NormalizedLot


class MobiuzConnector(BaseConnector):
    """Connector for Mobiuz procurement announcements (https://company.mobi.uz/ru/purchase/)."""

    source_key = "mobiuz"
    source_name = "Mobiuz"
    base_url = "https://company.mobi.uz/ru/purchase/"

    async def fetch_lots(self) -> list[NormalizedLot]:
        async with self.build_client() as client:
            resp = await client.get(self.base_url)
            resp.raise_for_status()
        return self.parse_html(resp.text)

    def _extract_articles(self, node: object, out: list[dict]) -> None:
        if isinstance(node, list):
            for item in node:
                self._extract_articles(item, out)
        elif isinstance(node, dict):
            if node.get("headline") and node.get("url"):
                out.append(node)
            for val in node.values():
                if isinstance(val, (dict, list)):
                    self._extract_articles(val, out)

    def parse_html(self, html: str) -> list[NormalizedLot]:
        """Extract procurement items from JSON-LD embedded in the page."""
        soup = BeautifulSoup(html, "lxml")
        lots: list[NormalizedLot] = []
        seen_ids: set[str] = set()

        for script in soup.select('script[type="application/ld+json"]'):
            raw = (script.string or "").strip()
            if not raw:
                continue
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            items: list[dict] = []
            self._extract_articles(data, items)

            for item in items:
                title = (item.get("headline") or "").strip()
                url = (item.get("url") or "").strip()
                if not title or not url:
                    continue

                external_id = url.rstrip("/").split("/")[-1]
                if external_id in seen_ids:
                    continue
                seen_ids.add(external_id)

                published_at = None
                date_str = item.get("datePublished")
                if isinstance(date_str, str):
                    try:
                        published_at = datetime.fromisoformat(date_str)
                    except ValueError:
                        published_at = None

                lots.append(
                    NormalizedLot(
                        external_id=external_id,
                        title=title,
                        url=url,
                        customer="Mobiuz (ООО «UMS»)",
                        published_at=published_at,
                        raw_data=item,
                    )
                )

        return lots
