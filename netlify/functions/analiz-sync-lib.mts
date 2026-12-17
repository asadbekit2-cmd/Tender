import { getDatabase } from "@netlify/database";

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface FetchedAnalizLot {
  source_key: string;
  source_name: string;
  external_id: string;
  title: string;
  customer: string | null;
  category: string | null;
  start_price: number | null;
  currency: string;
  published_at: string | null;
  deadline_at: string | null;
  url: string;
}

function parseUzexDate(value: unknown): string | null {
  if (!value || typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;
  // Treat naive timestamps from uzex as Asia/Tashkent (+05:00)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) && !/[Z+-]\d{2}:?\d{2}$/i.test(raw) && !raw.endsWith("Z")) {
    return `${raw}+05:00`;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseIsoDate(value: unknown): string | null {
  if (!value || typeof value !== "string") return null;
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function fetchJson(url: string, body: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function fetchUzexLots(): Promise<FetchedAnalizLot[]> {
  const results: FetchedAnalizLot[] = [];
  const seen = new Set<string>();

  const pushLot = (lot: FetchedAnalizLot) => {
    if (seen.has(lot.external_id)) return;
    seen.add(lot.external_id);
    results.push(lot);
  };

  const jobs = [
    // 1. eTender (Тендер & Отбор)
    ...[1, 2].map(async (typeId) => {
      const items = await fetchJson("https://apietender.uzex.uz/api/common/TradeList", {
        from: 1,
        to: 50,
        typeId
      });
      if (!Array.isArray(items)) return;
      for (const item of items) {
        if (!item || typeof item !== "object" || item.id == null) continue;
        const extId = String(item.id);
        const seller = String(item.seller_name || "").trim();
        const region = String(item.region_name || "").trim();
        const customer = seller && region ? `${seller} (${region})` : seller || region || null;
        const actualType = Number(item.type_id || typeId);
        pushLot({
          source_key: "uzex",
          source_name: "xarid.uzex.uz",
          external_id: extId,
          title: String(item.name || `Lot #${extId}`).trim(),
          customer: customer ? customer.slice(0, 250) : null,
          category: actualType === 2 ? "Отбор" : "Тендер",
          start_price: typeof item.cost === "number" ? item.cost : null,
          currency: String(item.currency_codeabc || "UZS").trim() || "UZS",
          published_at: parseUzexDate(item.start_date),
          deadline_at: parseUzexDate(item.end_date),
          url: `https://etender.uzex.uz/lot/${extId}`
        });
      }
    }),

    // 2. Classic Auksion (max 20 per page)
    ...[
      [1, 20],
      [21, 40]
    ].map(async ([from, to]) => {
      const items = await fetchJson("https://xarid-api-auction.uzex.uz/Common/GetMinimizedLotsList", { from, to });
      if (!Array.isArray(items)) return;
      for (const item of items) {
        if (!item || typeof item !== "object" || item.id == null) continue;
        const rawId = String(item.id);
        const cat = String(item.category_name || "").trim();
        const disp = String(item.display_no || rawId);
        const customer = [item.region_name, item.district_name, item.customer_type]
          .map((v) => String(v || "").trim())
          .filter(Boolean)
          .join(", ");
        pushLot({
          source_key: "uzex",
          source_name: "xarid.uzex.uz",
          external_id: `auc-${rawId}`,
          title: cat ? `${cat} (№ ${disp})` : `Auksion № ${disp}`,
          customer: customer ? customer.slice(0, 250) : null,
          category: "Аукцион",
          start_price: typeof item.start_cost === "number" ? item.start_cost : null,
          currency: "UZS",
          published_at: null,
          deadline_at: parseUzexDate(item.end_date),
          url: `https://xarid.uzex.uz/auction/detail/${rawId}`
        });
      }
    }),

    // 3. Mahalliy Auksion (auctionx)
    (async () => {
      const payload = (await fetchJson("https://xarid-api-auctionx.uzex.uz/api/Lot/GetList", {
        from: 1,
        to: 50
      })) as { Data?: unknown };
      const items = Array.isArray(payload?.Data) ? payload.Data : [];
      for (const item of items) {
        if (!item || typeof item !== "object" || item.id == null) continue;
        const rawId = String(item.id);
        const seller = String(item.customerName || "").trim();
        const region = String(item.regionName || "").trim();
        const customer = seller && region ? `${seller} (${region})` : seller || region || null;
        pushLot({
          source_key: "uzex",
          source_name: "xarid.uzex.uz",
          external_id: `auction-${rawId}`,
          title: String(item.categoryName || item.description || `Auksion #${item.displayNo || rawId}`).trim(),
          customer: customer ? customer.slice(0, 250) : null,
          category: "Аукцион",
          start_price: typeof item.startCost === "number" ? item.startCost : null,
          currency: "UZS",
          published_at: parseUzexDate(item.startDate),
          deadline_at: parseUzexDate(item.endDate),
          url: `https://xarid.uzex.uz/new-auction/detail/${rawId}`
        });
      }
    })(),

    // 4. Elektron do'kon
    (async () => {
      const items = await fetchJson("https://xarid-api-shop.uzex.uz/Common/GetOffersList", { from: 1, to: 20 });
      if (!Array.isArray(items)) return;
      for (const item of items) {
        if (!item || typeof item !== "object" || item.id == null) continue;
        const rawId = String(item.id);
        const country = String(item.producer_country_name || "").trim();
        const unit = String(item.unit_name || "").trim();
        const customer = country && unit ? `${country} · ${unit}` : country || unit || null;
        pushLot({
          source_key: "uzex",
          source_name: "xarid.uzex.uz",
          external_id: `shop-${rawId}`,
          title: String(item.product_name || `Do‘kon #${rawId}`).trim(),
          customer,
          category: "Elektron do‘kon",
          start_price: typeof item.price === "number" ? item.price : null,
          currency: "UZS",
          published_at: null,
          deadline_at: null,
          url: "https://xarid.uzex.uz/shop/products-list/eshop"
        });
      }
    })()
  ];

  await Promise.allSettled(jobs);
  return results;
}

async function fetchXtXaridLots(): Promise<FetchedAnalizLot[]> {
  const results: FetchedAnalizLot[] = [];
  const seen = new Set<string>();

  const pushLot = (lot: FetchedAnalizLot) => {
    if (seen.has(lot.external_id)) return;
    seen.add(lot.external_id);
    results.push(lot);
  };

  const jobs = [
    // 1. Public schedule / tenders
    (async () => {
      const payload = (await fetchJson("https://api.xt-xarid.uz/rpc", {
        jsonrpc: "2.0",
        method: "ref_public_schedule",
        params: { ref: "schedule_position", op: "read", limit: 50, offset: 0 },
        id: 1
      })) as { result?: unknown };
      const items = Array.isArray(payload?.result) ? payload.result : [];
      for (const item of items) {
        if (!item || typeof item !== "object" || !item.id) continue;
        const extId = String(item.id).trim();
        const companyTitle =
          item.company && typeof item.company === "object" && item.company.title
            ? String(item.company.title).trim().slice(0, 250)
            : null;
        pushLot({
          source_key: "xt_xarid",
          source_name: "xt-xarid.uz",
          external_id: extId,
          title: String(item.name || `XT-Xarid #${extId}`).trim(),
          customer: companyTitle,
          category: "Тендер",
          start_price: typeof item.total_price === "number" ? item.total_price : null,
          currency: String(item.currency || "UZS").trim() || "UZS",
          published_at: parseIsoDate(item.publicated_at),
          deadline_at: null,
          url: `https://xt-xarid.uz/workspace/pgz/${extId}`
        });
      }
    })(),

    // 2. Online shop public registry
    (async () => {
      const payload = (await fetchJson("https://api.xt-xarid.uz/rpc", {
        jsonrpc: "2.0",
        method: "contract_ref",
        params: { ref: "online_shop_buisness_contract_public_registry", op: "read", limit: 30, offset: 0 },
        id: 2
      })) as { result?: unknown };
      const items = Array.isArray(payload?.result) ? payload.result : [];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const rawId = item.id || item.number;
        if (!rawId) continue;
        const specs = Array.isArray(item.spec) && item.spec[0] && typeof item.spec[0] === "object" ? item.spec[0] : {};
        const cost = item.spec_totalcost ?? item.total_cost;
        const num = item.number || rawId;
        pushLot({
          source_key: "xt_xarid",
          source_name: "xt-xarid.uz",
          external_id: `shop-${rawId}`,
          title: String(item.title || specs.product_name || specs.name || `XT-Xarid Do‘kon #${rawId}`).trim(),
          customer: String(item.buyer_name || item.customer_name || "").trim() || null,
          category: "Elektron do‘kon",
          start_price: typeof cost === "number" ? cost : null,
          currency: "UZS",
          published_at: parseIsoDate(item.updated_at || item.created_at),
          deadline_at: null,
          url: `https://xt-xarid.uz/contract/${num}`
        });
      }
    })()
  ];

  await Promise.allSettled(jobs);
  return results;
}

export async function syncAnalizLotsToDb() {
  const db = getDatabase();
  const [uzexRes, xtRes] = await Promise.allSettled([fetchUzexLots(), fetchXtXaridLots()]);
  const allLots: FetchedAnalizLot[] = [
    ...(uzexRes.status === "fulfilled" ? uzexRes.value : []),
    ...(xtRes.status === "fulfilled" ? xtRes.value : [])
  ];

  if (allLots.length === 0) {
    return { fetched_count: 0 };
  }

  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    for (const lot of allLots) {
      await client.query(
        `INSERT INTO analiz_lots (
          source_key, source_name, external_id, title, customer, category,
          start_price, currency, published_at, deadline_at, url
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (source_key, external_id) DO UPDATE SET
          title = EXCLUDED.title,
          customer = COALESCE(EXCLUDED.customer, analiz_lots.customer),
          category = COALESCE(EXCLUDED.category, analiz_lots.category),
          start_price = COALESCE(EXCLUDED.start_price, analiz_lots.start_price),
          deadline_at = COALESCE(EXCLUDED.deadline_at, analiz_lots.deadline_at),
          url = EXCLUDED.url,
          updated_at = NOW()`,
        [
          lot.source_key,
          lot.source_name,
          lot.external_id,
          lot.title,
          lot.customer,
          lot.category,
          lot.start_price,
          lot.currency,
          lot.published_at,
          lot.deadline_at,
          lot.url
        ]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return {
    fetched_count: allLots.length,
    uzex_count: uzexRes.status === "fulfilled" ? uzexRes.value.length : 0,
    xt_xarid_count: xtRes.status === "fulfilled" ? xtRes.value.length : 0
  };
}
