from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

import httpx

from app.config import settings


@dataclass
class NormalizedLot:
    """Standardized tender lot returned by every connector."""

    external_id: str
    title: str
    url: str
    customer: str | None = None
    category: str | None = None
    start_price: float | None = None
    currency: str | None = None
    published_at: datetime | None = None
    deadline_at: datetime | None = None
    raw_data: dict[str, Any] = field(default_factory=dict)


class BaseConnector(ABC):
    """Base interface that every site-specific connector must implement."""

    source_key: str
    source_name: str
    base_url: str

    def build_client(self) -> httpx.AsyncClient:
        """Return a configured async HTTP client with standard headers."""
        return httpx.AsyncClient(
            timeout=settings.request_timeout_seconds,
            follow_redirects=True,
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                )
            },
        )

    @abstractmethod
    async def fetch_lots(self) -> list[NormalizedLot]:
        """Fetch and normalize recent tender lots from the target site."""
