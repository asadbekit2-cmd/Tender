from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


UserStatus = Literal["new", "reviewing", "participating", "won", "lost", "ignored"]


class TenderLotOut(BaseModel):
    id: int
    source_key: str
    source_name: str
    external_id: str
    title: str
    customer: str | None = None
    category: str | None = None
    start_price: float | None = None
    currency: str | None = None
    published_at: datetime | None = None
    deadline_at: datetime | None = None
    url: str
    user_status: str
    user_notes: str | None = None
    reestr_lot_id: int | None = None
    created_at: datetime


class SendToReestrRequest(BaseModel):
    lot_type: str = "Тендер"
    trader: str = ""

    model_config = {"from_attributes": True}


class TenderLotUpdate(BaseModel):
    user_status: UserStatus | None = None
    user_notes: str | None = None


class SavedFilterCreate(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    keywords: str = Field(min_length=1)
    source_keys: str | None = None
    notify_telegram: bool = True


class SavedFilterOut(BaseModel):
    id: int
    name: str
    keywords: str
    source_keys: str | None = None
    notify_telegram: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SourceInfoOut(BaseModel):
    key: str
    name: str
    url: str
    implemented: bool
    total_lots: int = 0
    last_status: str | None = None
    last_run_at: datetime | None = None
    last_error: str | None = None
