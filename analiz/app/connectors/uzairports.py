import re
from datetime import datetime, timezone

from bs4 import BeautifulSoup

from app.connectors.base import BaseConnector, NormalizedLot


def _parse_uz_date(text: str) -> datetime | None:
    """Parse DD-MM-YYYY date strings found on uzairports.com."""
    match = re.search(r"(\d{2}-\d{2}-\d{4})", text)
    if not match:
        return None
    return datetime.strptime(match.group(1), "%d-%m-%Y").replace(tzinfo=timezone.utc)


class UzAirportsConnector(BaseConnector):
    """Connector for Uzbekistan Airports tenders (https://uzairports.com/tender)."""

    source_key = "uzairports"
    source_name = "Uzbekistan Airports"
    base_url = "https://uzairports.com/tender"

    async def fetch_lots(self) -> list[NormalizedLot]:
        async with self.build_client() as client:
            resp = await client.get(self.base_url)
            resp.raise_for_status()
        return self.parse_html(resp.text)

    def parse_html(self, html: str) -> list[NormalizedLot]:
        """Parse tender cards from UzAirports HTML."""
        soup = BeautifulSoup(html, "lxml")
        lots: list[NormalizedLot] = []

        for anchor in soup.select("a.tingle.ajax"):
            card = anchor.select_one(".card--traffic-stats")
            if not card:
                continue

            href = (anchor.get("href") or "").strip()
            if not href:
                continue

            title_el = card.select_one("p.title")
            if not title_el:
                continue

            lot_num_el = title_el.select_one("span")
            lot_number = lot_num_el.get_text(" ", strip=True) if lot_num_el else ""
            full_title = title_el.get_text(" ", strip=True)
            if lot_number and full_title.startswith(lot_number):
                title = full_title[len(lot_number) :].strip()
            else:
                title = full_title

            external_id = lot_number or href.rstrip("/").split("/")[-1]

            published_at: datetime | None = None
            deadline_at: datetime | None = None
            for p_tag in card.select(".rich-text-content p"):
                txt = p_tag.get_text(" ", strip=True)
                low = txt.lower()
                if "nashr" in low or "опублик" in low or "publish" in low:
                    published_at = _parse_uz_date(txt)
                elif "tugash" in low or "оконч" in low or "deadline" in low:
                    deadline_at = _parse_uz_date(txt)

            lots.append(
                NormalizedLot(
                    external_id=external_id,
                    title=title,
                    url=href,
                    customer="Uzbekistan Airports",
                    published_at=published_at,
                    deadline_at=deadline_at,
                    raw_data={"lot_number": lot_number, "href": href},
                )
            )

        return lots
