from dataclasses import dataclass

from app.connectors.base import BaseConnector
from app.connectors.mobiuz import MobiuzConnector
from app.connectors.uzairports import UzAirportsConnector
from app.connectors.xarid_uzex import XaridUzexConnector
from app.connectors.xt_xarid import XtXaridConnector


@dataclass(frozen=True)
class SourceSpec:
    key: str
    name: str
    url: str


ALL_SOURCES: list[SourceSpec] = [
    SourceSpec("cooperation", "Электронный кооперационный портал", "https://stat-new.cooperation.uz/all-deals"),
    SourceSpec("uzex", "Узбекская республиканская товарно-сырьевая биржа", "http://uzex.uz"),
    SourceSpec("tender_mc", "Минстрой и ЖКХ РУз (Shaffof Xarid)", "https://tender.mc.uz/"),
    SourceSpec("xt_xarid", "XT-XARID", "https://xt-xarid.uz/"),
    SourceSpec("tenderweek", "Tenderweek", "http://tenderweek.com"),
    SourceSpec("ucell", "Ucell", "https://tender.ucell.uz/"),
    SourceSpec("uz_kor", "Uz-Kor Gas Chemical", "https://www.uz-kor.com"),
    SourceSpec("beeline", "Beeline UZ", "https://beeline.uz/ru/about/tenderi"),
    SourceSpec("mobiuz", "Mobiuz", "https://company.mobi.uz/ru/purchase/"),
    SourceSpec("tashkentsteel", "Toshkent Metallurgiya Zavodi", "http://tashkentsteel.uz/contests/"),
    SourceSpec("adb", "Asian Development Bank", "https://www.adb.org/"),
    SourceSpec("hamkorbank", "Hamkorbank", "https://hamkorbank.uz/press-center/tenders/"),
    SourceSpec("uzairports", "Uzbekistan Airports", "https://uzairports.com/tender"),
    SourceSpec("bnect", "Bnect UZ", "https://uz.bnect.pro/procurement"),
    SourceSpec("tendersontime", "TendersOnTime", "https://www.tendersontime.com/uzbekistan-tenders/"),
    SourceSpec("tendergpt", "TenderGPT", "https://tendergpt.uz/"),
    SourceSpec("ssv", "Минздрав РУз", "https://ssv.uz/ru/"),
    SourceSpec("saneg", "Saneg", "https://www.saneg.com/"),
    SourceSpec("kapitalbank", "Kapitalbank", "https://www.kapitalbank.uz"),
    SourceSpec("uzavtoyul", "Комитет по автомобильным дорогам РУз", "https://www.uzavtoyul.uz/ru/"),
    SourceSpec("exarid_uzex", "Закупки силовых ведомств (exarid)", "http://exarid.uzex.uz"),
]

ACTIVE_CONNECTORS: dict[str, BaseConnector] = {
    "uzex": XaridUzexConnector(),
    "xt_xarid": XtXaridConnector(),
    "uzairports": UzAirportsConnector(),
    "mobiuz": MobiuzConnector(),
}
