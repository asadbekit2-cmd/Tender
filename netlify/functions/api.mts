import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { syncAnalizLotsToDb } from "./analiz-sync-lib.mts";

const db = getDatabase();
const proposalsStore = getStore({ name: "proposals", consistency: "strong" });

const SESSION_COOKIE = "tender_session";
const SESSION_TTL_SEC = 30 * 24 * 60 * 60;
const DEFAULT_PASSWORD_SHA256 = "5de7545b72060ba72e6c142e437585359fa7771b9b45318d68487de1edebc7eb";

const loginAttempts = new Map<string, { count: number; firstAt: number }>();

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(payload, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function errorResponse(message: string, status = 400) {
  return jsonResponse({ error: message }, status);
}

function sha256Hex(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function timingSafeEqualHex(hexA: string, hexB: string) {
  const bufA = Buffer.from(hexA, "hex");
  const bufB = Buffer.from(hexB, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyCredentials(username: string, password: string) {
  const expectedUser = Netlify.env.get("AUTH_USERNAME") || "Tender";
  const envPass = Netlify.env.get("AUTH_PASSWORD");
  const expectedPassHash = envPass ? sha256Hex(envPass) : DEFAULT_PASSWORD_SHA256;

  const userMatch = timingSafeEqualHex(sha256Hex(username), sha256Hex(expectedUser));
  const passMatch = timingSafeEqualHex(sha256Hex(password), expectedPassHash);
  return { ok: userMatch && passMatch, username: expectedUser };
}

function buildCookieHeader(req: Request, value: string, maxAgeSec: number) {
  const proto = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  const isHttps = proto === "https" || req.url.startsWith("https://");
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

function checkRateLimit(ip: string) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const record = loginAttempts.get(ip);
  if (!record || now - record.firstAt > windowMs) return { allowed: true, retryAfterSec: 0 };
  if (record.count >= 15) {
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - record.firstAt)) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedLogin(ip: string) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const record = loginAttempts.get(ip);
  if (!record || now - record.firstAt > windowMs) {
    loginAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    record.count += 1;
  }
}

async function getAuthenticatedSession(context: Context) {
  const token = context.cookies.get(SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = sha256Hex(token);
  const rows = await db.sql<{ username: string; expires_at: string | number }>`
    SELECT username, expires_at FROM sessions WHERE token_hash = ${tokenHash} LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    await db.sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
    return null;
  }
  return { username: row.username };
}

function sanitizeUrl(value: unknown) {
  const str = String(value ?? "").trim();
  if (!str) return "";
  if (/^https?:\/\//i.test(str)) return str;
  if (/^www\./i.test(str)) return `https://${str}`;
  return "";
}

function parseAmount(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
  }
  const cleaned = String(value)
    .replace(/uzs|сум|so'm|so‘m/gi, "")
    .replace(/[\s,_'\u00A0]/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

function normalizeDateTime(value: unknown) {
  const str = String(value ?? "").trim();
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) return str.slice(0, 16);
  const mdy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (mdy) {
    const [, m, d, y, hh = "00", mm = "00"] = mdy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T${hh.padStart(2, "0")}:${mm}`;
  }
  const dmy = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dmy) {
    const [, d, m, y, hh = "00", mm = "00"] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T${hh.padStart(2, "0")}:${mm}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
  }
  return str;
}

interface LotInput {
  company_product?: string;
  trader?: string;
  lot_type?: string;
  lot_url?: string;
  end_date?: string;
  starting_amount?: number | null;
  proposed_amount?: number | null;
  lot_status?: string;
  result?: string;
  source_note?: string;
  source_url?: string;
}

function validateLotPayload(body: Record<string, unknown>, isPartial = false): LotInput {
  const result: LotInput = {};

  if (!isPartial || body.company_product !== undefined) {
    const companyProduct = String(body.company_product ?? "").trim();
    if (!companyProduct) {
      throw Object.assign(new Error("Mahsulot / kompaniya nomi kiritilishi shart"), { status: 400 });
    }
    result.company_product = companyProduct;
  }
  if (!isPartial || body.trader !== undefined) result.trader = String(body.trader ?? "").trim();
  if (!isPartial || body.lot_type !== undefined) result.lot_type = String(body.lot_type ?? "Тендер").trim() || "Тендер";
  if (!isPartial || body.lot_url !== undefined) {
    const rawUrl = String(body.lot_url ?? "").trim();
    const safeUrl = sanitizeUrl(rawUrl);
    if (rawUrl && !safeUrl) {
      throw Object.assign(new Error("Lot havolasi http:// yoki https:// bilan boshlanishi kerak"), { status: 400 });
    }
    result.lot_url = safeUrl;
  }
  if (!isPartial || body.end_date !== undefined) result.end_date = normalizeDateTime(body.end_date);
  if (!isPartial || body.starting_amount !== undefined) result.starting_amount = parseAmount(body.starting_amount);
  if (!isPartial || body.proposed_amount !== undefined) result.proposed_amount = parseAmount(body.proposed_amount);
  if (!isPartial || body.lot_status !== undefined) result.lot_status = String(body.lot_status ?? "").trim();
  if (!isPartial || body.result !== undefined) result.result = String(body.result ?? "").trim();
  if (!isPartial || body.source_note !== undefined) result.source_note = String(body.source_note ?? "").trim();
  if (!isPartial || body.source_url !== undefined) {
    const rawSourceUrl = String(body.source_url ?? "").trim();
    result.source_url = rawSourceUrl ? sanitizeUrl(rawSourceUrl) : "";
  }
  return result;
}

function normalizeLotRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    company_product: String(row.company_product ?? ""),
    trader: String(row.trader ?? ""),
    lot_type: String(row.lot_type ?? "Тендер"),
    lot_url: String(row.lot_url ?? ""),
    end_date: String(row.end_date ?? ""),
    starting_amount: row.starting_amount !== null && row.starting_amount !== undefined ? Number(row.starting_amount) : null,
    proposed_amount: row.proposed_amount !== null && row.proposed_amount !== undefined ? Number(row.proposed_amount) : null,
    lot_status: String(row.lot_status ?? ""),
    result: String(row.result ?? ""),
    source_note: String(row.source_note ?? ""),
    source_url: String(row.source_url ?? ""),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

const ALLOWED_CURRENCIES = new Set(["UZS", "USD", "RUB", "EUR"]);
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function parseDecimal(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  const cleaned = String(value)
    .replace(/uzs|usd|rub|eur|сум|so'm|so‘m/gi, "")
    .replace(/[\s,_'\u00A0]/g, (m) => (m === "," ? "." : ""));
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

interface ProposalInput {
  supplier_name?: string;
  supplier_contact?: string;
  price?: number;
  currency?: string;
  exchange_rate?: number | null;
  price_uzs?: number | null;
  terms?: string;
  file_url?: string;
  is_selected?: boolean;
  file_key?: string;
  file_name?: string;
  file_type?: string;
  file_size?: number;
}

function validateProposalPayload(body: Record<string, unknown>, isPartial = false): ProposalInput {
  const result: ProposalInput = {};

  if (!isPartial || body.supplier_name !== undefined) {
    const supplier = String(body.supplier_name ?? "").trim();
    if (!supplier) {
      throw Object.assign(new Error("Yetkazib beruvchi nomi kiritilishi shart"), { status: 400 });
    }
    result.supplier_name = supplier;
  }
  if (!isPartial || body.supplier_contact !== undefined) {
    result.supplier_contact = String(body.supplier_contact ?? "").trim();
  }
  if (!isPartial || body.currency !== undefined) {
    const cur = String(body.currency ?? "UZS").trim().toUpperCase();
    result.currency = ALLOWED_CURRENCIES.has(cur) ? cur : "UZS";
  }
  if (!isPartial || body.price !== undefined) {
    const price = parseDecimal(body.price);
    if (price === null) {
      throw Object.assign(new Error("Taklif narxi to‘g‘ri kiritilishi shart"), { status: 400 });
    }
    result.price = price;
  }
  if (!isPartial || body.exchange_rate !== undefined) {
    result.exchange_rate = parseDecimal(body.exchange_rate);
  }
  if (!isPartial || body.terms !== undefined) {
    result.terms = String(body.terms ?? "").trim();
  }
  if (!isPartial || body.file_url !== undefined) {
    const rawUrl = String(body.file_url ?? "").trim();
    const safeUrl = sanitizeUrl(rawUrl);
    if (rawUrl && !safeUrl) {
      throw Object.assign(new Error("Fayl havolasi http:// yoki https:// bilan boshlanishi kerak"), { status: 400 });
    }
    result.file_url = safeUrl;
  }
  if (!isPartial || body.is_selected !== undefined) {
    result.is_selected = Boolean(body.is_selected);
  }

  if (result.currency === "UZS" && result.price !== undefined) {
    result.exchange_rate = null;
    result.price_uzs = Math.round(result.price);
  } else if (result.price !== undefined) {
    result.price_uzs = result.exchange_rate ? Math.round(result.price * result.exchange_rate) : null;
  }

  return result;
}

function normalizeProposalRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    lot_id: Number(row.lot_id),
    supplier_name: String(row.supplier_name ?? ""),
    supplier_contact: String(row.supplier_contact ?? ""),
    price: Number(row.price ?? 0),
    currency: String(row.currency ?? "UZS"),
    exchange_rate: row.exchange_rate !== null && row.exchange_rate !== undefined ? Number(row.exchange_rate) : null,
    price_uzs: row.price_uzs !== null && row.price_uzs !== undefined ? Number(row.price_uzs) : null,
    terms: String(row.terms ?? ""),
    file_key: String(row.file_key ?? ""),
    file_name: String(row.file_name ?? ""),
    file_type: String(row.file_type ?? ""),
    file_size: Number(row.file_size ?? 0),
    file_url: String(row.file_url ?? ""),
    is_selected: Boolean(row.is_selected),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

async function enrichLotsWithProposals(lotRows: Record<string, unknown>[]) {
  const lots = lotRows.map(normalizeLotRow);
  if (lots.length === 0) return [];
  const allProposals = await db.sql`
    SELECT id, lot_id, supplier_name, price, currency, price_uzs, is_selected
    FROM proposals
    ORDER BY is_selected DESC, id DESC
  `;
  const byLot = new Map<number, ReturnType<typeof normalizeProposalRow>[]>();
  for (const r of allProposals) {
    const p = normalizeProposalRow(r);
    if (!byLot.has(p.lot_id)) byLot.set(p.lot_id, []);
    byLot.get(p.lot_id)!.push(p);
  }
  return lots.map((lot) => {
    const list = byLot.get(lot.id) || [];
    const selected = list.find((p) => p.is_selected) || null;
    const uzsPrices = list.map((p) => p.price_uzs).filter((v): v is number => typeof v === "number");
    const minPriceUzs = uzsPrices.length ? Math.min(...uzsPrices) : null;
    return {
      ...lot,
      proposals_count: list.length,
      min_price_uzs: minPriceUzs,
      selected_proposal: selected
        ? {
            id: selected.id,
            supplier_name: selected.supplier_name,
            price: selected.price,
            currency: selected.currency,
            price_uzs: selected.price_uzs
          }
        : null
    };
  });
}

async function getEnrichedLot(id: number) {
  const rows = await db.sql`SELECT * FROM lots WHERE id = ${id} LIMIT 1`;
  if (!rows[0]) return null;
  const enriched = await enrichLotsWithProposals([rows[0]]);
  return enriched[0];
}

async function saveBlobUpload(fileObj: unknown) {
  if (!fileObj || typeof fileObj !== "object") return null;
  const f = fileObj as { name?: unknown; type?: unknown; dataBase64?: unknown };
  if (!f.dataBase64 || !f.name) return null;
  const buf = Buffer.from(String(f.dataBase64), "base64");
  if (buf.length === 0) return null;
  if (buf.length > MAX_UPLOAD_BYTES) {
    throw Object.assign(new Error("Fayl hajmi 4 MB dan oshmasligi kerak"), { status: 400 });
  }
  const safeName = String(f.name).split(/[\\/]/).pop()?.replace(/[^\w.\-\u0400-\u04FF ]+/g, "_").slice(0, 120) || "proposal";
  const fileKey = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}-${safeName}`;
  const contentType = String(f.type || "application/octet-stream").slice(0, 120);
  await proposalsStore.set(fileKey, new Blob([buf], { type: contentType }), {
    metadata: { fileName: safeName, contentType }
  });
  return {
    file_key: fileKey,
    file_name: safeName,
    file_type: contentType,
    file_size: buf.length
  };
}

function csvCell(value: unknown) {
  const str = String(value ?? "");
  if (/[",\r\n;]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function formatExcelDate(iso: string) {
  if (!iso) return "";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  return `${Number(m[2])}/${Number(m[3])}/${m[1]} ${Number(m[4])}:${m[5]}`;
}

function formatExcelAmount(num: number | null) {
  if (num === null || num === undefined) return "";
  return `${Number(num).toLocaleString("en-US")} UZS`;
}

function buildCsv(lots: ReturnType<typeof normalizeLotRow>[]) {
  const headers = [
    "Название кома / Продукт",
    "Трейдер / имя -тел",
    "Тендер /Отбор",
    "Ссылка на лот",
    "Дата окончание торга",
    "Стартовая сумма лота",
    "Предложенная сумма лота",
    "Статус лота",
    "Результат",
    "Примечание / Контакт",
    "Сайт / Источник"
  ];
  const rows = lots.map((lot) => [
    lot.company_product,
    lot.trader,
    lot.lot_type,
    lot.lot_url,
    formatExcelDate(lot.end_date),
    formatExcelAmount(lot.starting_amount),
    formatExcelAmount(lot.proposed_amount),
    lot.lot_status,
    lot.result,
    lot.source_note,
    lot.source_url
  ]);
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","));
  return "\uFEFF" + lines.join("\r\n");
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    return (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  } catch {
    throw Object.assign(new Error("Invalid JSON payload"), { status: 400 });
  }
}

export default async (req: Request, context: Context) => {
  try {
    const url = new URL(req.url);
    const { pathname } = url;

    if (pathname === "/api/health" && req.method === "GET") {
      return jsonResponse({ ok: true });
    }

    if (pathname === "/api/auth/me" && req.method === "GET") {
      const session = await getAuthenticatedSession(context);
      if (!session) return jsonResponse({ authenticated: false });
      return jsonResponse({ authenticated: true, username: session.username });
    }

    if (pathname === "/api/auth/login" && req.method === "POST") {
      const ip = context.ip || "unknown";
      const limit = checkRateLimit(ip);
      if (!limit.allowed) {
        return errorResponse(`Juda ko‘p urinish. ${limit.retryAfterSec} soniyadan keyin qayta urinib ko‘ring.`, 429);
      }

      const body = await readJson(req);
      const username = String(body.username ?? "").trim();
      const password = String(body.password ?? "");

      const auth = verifyCredentials(username, password);
      if (!auth.ok) {
        recordFailedLogin(ip);
        return errorResponse("Login yoki parol noto‘g‘ri", 401);
      }

      loginAttempts.delete(ip);
      const token = crypto.randomBytes(32).toString("hex");
      const now = Date.now();
      const expiresAt = now + SESSION_TTL_SEC * 1000;
      await db.sql`DELETE FROM sessions WHERE expires_at < ${now}`;
      await db.sql`
        INSERT INTO sessions (token_hash, username, expires_at, created_at)
        VALUES (${sha256Hex(token)}, ${auth.username}, ${expiresAt}, ${now})
      `;

      return jsonResponse(
        { authenticated: true, username: auth.username },
        200,
        { "Set-Cookie": buildCookieHeader(req, token, SESSION_TTL_SEC) }
      );
    }

    if (pathname === "/api/auth/logout" && req.method === "POST") {
      const token = context.cookies.get(SESSION_COOKIE);
      if (token) {
        await db.sql`DELETE FROM sessions WHERE token_hash = ${sha256Hex(token)}`;
      }
      return jsonResponse(
        { authenticated: false },
        200,
        { "Set-Cookie": buildCookieHeader(req, "", 0) }
      );
    }

    /* Protected endpoints */
    const session = await getAuthenticatedSession(context);
    if (!session) {
      return errorResponse("Avtorizatsiya talab qilinadi", 401);
    }

    /* /api/analiz/*: proxy if ANALIZ_API_URL is set, otherwise run natively in Netlify DB */
    if (pathname.startsWith("/api/analiz/")) {
      const analizBase = (Netlify.env.get("ANALIZ_API_URL") || "").replace(/\/+$/, "");
      if (analizBase) {
        const subPath = pathname.slice("/api/analiz".length);
        const targetUrl = `${analizBase}/api${subPath}${url.search}`;
        const fetchOpts: RequestInit = {
          method: req.method,
          headers: { "Content-Type": "application/json" }
        };
        if (req.method !== "GET" && req.method !== "HEAD") {
          fetchOpts.body = await req.text();
        }
        try {
          const upstream = await fetch(targetUrl, fetchOpts);
          const text = await upstream.text();
          return new Response(text, {
            status: upstream.status,
            headers: {
              "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
              "Cache-Control": "no-store"
            }
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Upstream error";
          return errorResponse(`Tender Analiz serveriga ulanib bo‘lmadi: ${msg}`, 502);
        }
      }

      if (pathname === "/api/analiz/stats" && req.method === "GET") {
        const statsRows = await db.sql`
          SELECT
            COUNT(*)::int AS total_lots,
            COUNT(*) FILTER (WHERE user_status = 'new')::int AS new_lots,
            COUNT(*) FILTER (WHERE user_status = 'reviewing')::int AS reviewing_lots,
            COUNT(*) FILTER (WHERE reestr_lot_id IS NOT NULL)::int AS sent_to_reestr
          FROM analiz_lots
        `;
        return jsonResponse(statsRows[0] || { total_lots: 0, new_lots: 0, reviewing_lots: 0, sent_to_reestr: 0 });
      }

      if (pathname === "/api/analiz/sync" && req.method === "POST") {
        const summary = await syncAnalizLotsToDb();
        return jsonResponse(summary);
      }

      if (pathname === "/api/analiz/lots" && req.method === "GET") {
        const countRows = await db.sql`SELECT COUNT(*)::int AS cnt FROM analiz_lots`;
        if (Number(countRows[0]?.cnt || 0) === 0) {
          await syncAnalizLotsToDb().catch(() => {});
        }

        const q = (url.searchParams.get("q") || "").trim();
        const source = (url.searchParams.get("source") || "").trim();
        const category = (url.searchParams.get("category") || "").trim();
        const status = (url.searchParams.get("status") || "").trim();
        const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit") || 400)));
        const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));

        const conditions: string[] = [];
        const params: unknown[] = [];
        if (q) {
          params.push(`%${q}%`);
          const p = `$${params.length}`;
          conditions.push(`(title ILIKE ${p} OR COALESCE(customer, '') ILIKE ${p} OR external_id ILIKE ${p} OR COALESCE(user_notes, '') ILIKE ${p})`);
        }
        if (source) {
          params.push(source);
          conditions.push(`source_key = $${params.length}`);
        }
        if (category) {
          params.push(category);
          conditions.push(`category = $${params.length}`);
        }
        if (status) {
          params.push(status);
          conditions.push(`user_status = $${params.length}`);
        }

        const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        params.push(limit, offset);
        const querySql = `
          SELECT id, source_key, source_name, external_id, title, customer, category,
                 start_price, currency, published_at, deadline_at, url,
                 user_status, user_notes, reestr_lot_id, created_at, updated_at
          FROM analiz_lots
          ${whereSql}
          ORDER BY COALESCE(published_at, created_at) DESC, id DESC
          LIMIT $${params.length - 1} OFFSET $${params.length}
        `;
        const res = await db.pool.query(querySql, params);
        const normalized = res.rows.map((r) => ({
          ...r,
          id: Number(r.id),
          start_price: r.start_price !== null && r.start_price !== undefined ? Number(r.start_price) : null,
          reestr_lot_id: r.reestr_lot_id !== null && r.reestr_lot_id !== undefined ? Number(r.reestr_lot_id) : null
        }));
        return jsonResponse(normalized);
      }

      const analizLotPatch = pathname.match(/^\/api\/analiz\/lots\/(\d+)$/);
      if (analizLotPatch && req.method === "PATCH") {
        const id = Number(analizLotPatch[1]);
        const existingRows = await db.sql`SELECT * FROM analiz_lots WHERE id = ${id} LIMIT 1`;
        if (!existingRows[0]) return errorResponse("Lot topilmadi", 404);
        const body = await readJson(req);
        const nextStatus = body.user_status !== undefined ? String(body.user_status) : String(existingRows[0].user_status);
        const nextNotes = body.user_notes !== undefined ? String(body.user_notes ?? "") : (existingRows[0].user_notes ?? null);
        const updated = await db.sql`
          UPDATE analiz_lots SET user_status = ${nextStatus}, user_notes = ${nextNotes}, updated_at = NOW()
          WHERE id = ${id}
          RETURNING *
        `;
        return jsonResponse(updated[0]);
      }

      const sendToReestrMatch = pathname.match(/^\/api\/analiz\/lots\/(\d+)\/send-to-reestr$/);
      if (sendToReestrMatch && req.method === "POST") {
        const id = Number(sendToReestrMatch[1]);
        const rows = await db.sql`SELECT * FROM analiz_lots WHERE id = ${id} LIMIT 1`;
        const lot = rows[0];
        if (!lot) return errorResponse("Lot topilmadi", 404);
        if (lot.reestr_lot_id !== null && lot.reestr_lot_id !== undefined) {
          return jsonResponse(lot);
        }

        const body = await readJson(req);
        const lotType = String(body.lot_type || "Тендер").trim() || "Тендер";
        const trader = String(body.trader || "").trim();
        const endDateIso = lot.deadline_at ? new Date(String(lot.deadline_at)).toISOString().slice(0, 16) : "";
        const startAmt = lot.start_price !== null && lot.start_price !== undefined ? Math.round(Number(lot.start_price)) : null;
        const sourceNote = `${lot.source_name} · #${lot.external_id}`;

        const client = await db.pool.connect();
        let updatedAnaliz: Record<string, unknown>;
        try {
          await client.query("BEGIN");
          const ins = await client.query(
            `INSERT INTO lots (
              company_product, trader, lot_type, lot_url, end_date,
              starting_amount, proposed_amount, lot_status, result,
              source_note, source_url
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
            [
              String(lot.title),
              trader,
              lotType,
              String(lot.url),
              endDateIso,
              startAmt,
              null,
              "Новый",
              "",
              sourceNote,
              String(lot.url)
            ]
          );
          const reestrId = Number(ins.rows[0].id);
          const upd = await client.query(
            `UPDATE analiz_lots SET reestr_lot_id = $1, user_status = 'participating', updated_at = NOW()
             WHERE id = $2 RETURNING *`,
            [reestrId, id]
          );
          updatedAnaliz = upd.rows[0];
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }
        return jsonResponse(updatedAnaliz);
      }

      return errorResponse("Endpoint not found", 404);
    }

    if (pathname === "/api/lots" && req.method === "GET") {
      const rows = await db.sql`SELECT * FROM lots ORDER BY id DESC`;
      return jsonResponse({ lots: await enrichLotsWithProposals(rows) });
    }

    if (pathname === "/api/lots" && req.method === "POST") {
      const body = await readJson(req);
      const data = validateLotPayload(body, false);
      const rows = await db.sql`
        INSERT INTO lots (
          company_product, trader, lot_type, lot_url, end_date,
          starting_amount, proposed_amount, lot_status, result,
          source_note, source_url
        ) VALUES (
          ${data.company_product}, ${data.trader}, ${data.lot_type}, ${data.lot_url}, ${data.end_date},
          ${data.starting_amount}, ${data.proposed_amount}, ${data.lot_status}, ${data.result},
          ${data.source_note}, ${data.source_url}
        )
        RETURNING *
      `;
      return jsonResponse({ lot: (await enrichLotsWithProposals([rows[0]]))[0] }, 201);
    }

    if (pathname === "/api/lots/import" && req.method === "POST") {
      const body = await readJson(req);
      if (!Array.isArray(body.lots) || body.lots.length === 0) {
        return errorResponse("Import uchun kamida bitta qator bo‘lishi kerak", 400);
      }
      const validated = body.lots.map((item) =>
        validateLotPayload((item && typeof item === "object" ? item : {}) as Record<string, unknown>, false)
      );
      const client = await db.pool.connect();
      const created: ReturnType<typeof normalizeLotRow>[] = [];
      try {
        await client.query("BEGIN");
        for (const item of validated) {
          const res = await client.query(
            `INSERT INTO lots (
              company_product, trader, lot_type, lot_url, end_date,
              starting_amount, proposed_amount, lot_status, result,
              source_note, source_url
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
            [
              item.company_product,
              item.trader,
              item.lot_type,
              item.lot_url,
              item.end_date,
              item.starting_amount,
              item.proposed_amount,
              item.lot_status,
              item.result,
              item.source_note,
              item.source_url
            ]
          );
          created.push(normalizeLotRow(res.rows[0]));
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
      return jsonResponse({ lots: created, count: created.length }, 201);
    }

    if (pathname === "/api/export.csv" && req.method === "GET") {
      const rows = await db.sql`SELECT * FROM lots ORDER BY id DESC`;
      const csv = buildCsv(rows.map(normalizeLotRow));
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="tender-reestr.csv"',
          "Cache-Control": "no-store"
        }
      });
    }

    const lotMatch = pathname.match(/^\/api\/lots\/(\d+)$/);
    if (lotMatch) {
      const id = Number(lotMatch[1]);
      if (req.method === "GET") {
        const lot = await getEnrichedLot(id);
        if (!lot) return errorResponse("Lot topilmadi", 404);
        return jsonResponse({ lot });
      }
      if (req.method === "PATCH" || req.method === "PUT") {
        const existingRows = await db.sql`SELECT * FROM lots WHERE id = ${id} LIMIT 1`;
        if (!existingRows[0]) return errorResponse("Lot topilmadi", 404);
        const existing = normalizeLotRow(existingRows[0]);

        const body = await readJson(req);
        const data = validateLotPayload(body, req.method === "PATCH");
        const merged = {
          company_product: data.company_product ?? existing.company_product,
          trader: data.trader ?? existing.trader,
          lot_type: data.lot_type ?? existing.lot_type,
          lot_url: data.lot_url ?? existing.lot_url,
          end_date: data.end_date ?? existing.end_date,
          starting_amount: data.starting_amount !== undefined ? data.starting_amount : existing.starting_amount,
          proposed_amount: data.proposed_amount !== undefined ? data.proposed_amount : existing.proposed_amount,
          lot_status: data.lot_status ?? existing.lot_status,
          result: data.result ?? existing.result,
          source_note: data.source_note ?? existing.source_note,
          source_url: data.source_url ?? existing.source_url
        };

        const updatedRows = await db.sql`
          UPDATE lots SET
            company_product = ${merged.company_product},
            trader = ${merged.trader},
            lot_type = ${merged.lot_type},
            lot_url = ${merged.lot_url},
            end_date = ${merged.end_date},
            starting_amount = ${merged.starting_amount},
            proposed_amount = ${merged.proposed_amount},
            lot_status = ${merged.lot_status},
            result = ${merged.result},
            source_note = ${merged.source_note},
            source_url = ${merged.source_url},
            updated_at = NOW()
          WHERE id = ${id}
          RETURNING *
        `;
        return jsonResponse({ lot: (await enrichLotsWithProposals([updatedRows[0]]))[0] });
      }
      if (req.method === "DELETE") {
        const propFiles = await db.sql`SELECT file_key FROM proposals WHERE lot_id = ${id} AND file_key != ''`;
        const deleted = await db.sql`DELETE FROM lots WHERE id = ${id} RETURNING id`;
        if (!deleted[0]) return errorResponse("Lot topilmadi", 404);
        for (const f of propFiles) {
          if (f.file_key) await proposalsStore.delete(String(f.file_key)).catch(() => {});
        }
        return jsonResponse({ deleted: true, id });
      }
    }

    const lotProposalsMatch = pathname.match(/^\/api\/lots\/(\d+)\/proposals$/);
    if (lotProposalsMatch) {
      const lotId = Number(lotProposalsMatch[1]);
      const lot = await getEnrichedLot(lotId);
      if (!lot) return errorResponse("Lot topilmadi", 404);

      if (req.method === "GET") {
        const propRows = await db.sql`
          SELECT * FROM proposals WHERE lot_id = ${lotId} ORDER BY is_selected DESC, id DESC
        `;
        return jsonResponse({ lot, proposals: propRows.map(normalizeProposalRow) });
      }

      if (req.method === "POST") {
        const body = await readJson(req);
        const data = validateProposalPayload(body, false);
        const uploaded = await saveBlobUpload(body.file);

        const client = await db.pool.connect();
        let createdRow: Record<string, unknown>;
        try {
          await client.query("BEGIN");
          if (data.is_selected) {
            await client.query("UPDATE proposals SET is_selected = FALSE WHERE lot_id = $1", [lotId]);
          }
          const ins = await client.query(
            `INSERT INTO proposals (
              lot_id, supplier_name, supplier_contact, price, currency,
              exchange_rate, price_uzs, terms, file_key, file_name,
              file_type, file_size, file_url, is_selected
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
            [
              lotId,
              data.supplier_name,
              data.supplier_contact || "",
              data.price,
              data.currency || "UZS",
              data.exchange_rate ?? null,
              data.price_uzs ?? null,
              data.terms || "",
              uploaded?.file_key || "",
              uploaded?.file_name || "",
              uploaded?.file_type || "",
              uploaded?.file_size || 0,
              data.file_url || "",
              Boolean(data.is_selected)
            ]
          );
          createdRow = ins.rows[0];
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }
        return jsonResponse({ proposal: normalizeProposalRow(createdRow), lot: await getEnrichedLot(lotId) }, 201);
      }
    }

    const proposalFileMatch = pathname.match(/^\/api\/proposals\/(\d+)\/file$/);
    if (proposalFileMatch && req.method === "GET") {
      const id = Number(proposalFileMatch[1]);
      const rows = await db.sql`SELECT file_key, file_name, file_type FROM proposals WHERE id = ${id} LIMIT 1`;
      const prop = rows[0];
      if (!prop || !prop.file_key) return errorResponse("Fayl topilmadi", 404);
      const buf = await proposalsStore.get(String(prop.file_key), { type: "arrayBuffer" });
      if (buf === null) return errorResponse("Fayl topilmadi", 404);
      const encodedName = encodeURIComponent(String(prop.file_name || "proposal"));
      return new Response(buf, {
        status: 200,
        headers: {
          "Content-Type": String(prop.file_type || "application/octet-stream"),
          "Content-Disposition": `inline; filename*=UTF-8''${encodedName}`,
          "Cache-Control": "private, max-age=300"
        }
      });
    }

    const proposalMatch = pathname.match(/^\/api\/proposals\/(\d+)$/);
    if (proposalMatch) {
      const id = Number(proposalMatch[1]);
      const existingRows = await db.sql`SELECT * FROM proposals WHERE id = ${id} LIMIT 1`;
      if (!existingRows[0]) return errorResponse("Taklif topilmadi", 404);
      const existing = normalizeProposalRow(existingRows[0]);

      if (req.method === "PATCH" || req.method === "PUT") {
        const body = await readJson(req);
        const data = validateProposalPayload(body, req.method === "PATCH");

        const merged = {
          supplier_name: data.supplier_name ?? existing.supplier_name,
          supplier_contact: data.supplier_contact ?? existing.supplier_contact,
          price: data.price !== undefined ? data.price : existing.price,
          currency: data.currency ?? existing.currency,
          exchange_rate: data.exchange_rate !== undefined ? data.exchange_rate : existing.exchange_rate,
          terms: data.terms ?? existing.terms,
          file_url: data.file_url ?? existing.file_url,
          is_selected: data.is_selected !== undefined ? data.is_selected : existing.is_selected,
          file_key: existing.file_key,
          file_name: existing.file_name,
          file_type: existing.file_type,
          file_size: existing.file_size,
          price_uzs: existing.price_uzs
        };

        if (merged.currency === "UZS") {
          merged.exchange_rate = null;
          merged.price_uzs = Math.round(merged.price);
        } else {
          merged.price_uzs = merged.exchange_rate ? Math.round(merged.price * merged.exchange_rate) : null;
        }

        const uploaded = await saveBlobUpload(body.file);
        if (uploaded) {
          if (existing.file_key) await proposalsStore.delete(existing.file_key).catch(() => {});
          Object.assign(merged, uploaded);
        } else if (body.remove_file && existing.file_key) {
          await proposalsStore.delete(existing.file_key).catch(() => {});
          Object.assign(merged, { file_key: "", file_name: "", file_type: "", file_size: 0 });
        }

        const client = await db.pool.connect();
        let updatedRow: Record<string, unknown>;
        try {
          await client.query("BEGIN");
          if (merged.is_selected) {
            await client.query("UPDATE proposals SET is_selected = FALSE WHERE lot_id = $1 AND id != $2", [existing.lot_id, id]);
          }
          const upd = await client.query(
            `UPDATE proposals SET
              supplier_name = $1,
              supplier_contact = $2,
              price = $3,
              currency = $4,
              exchange_rate = $5,
              price_uzs = $6,
              terms = $7,
              file_key = $8,
              file_name = $9,
              file_type = $10,
              file_size = $11,
              file_url = $12,
              is_selected = $13,
              updated_at = NOW()
            WHERE id = $14 RETURNING *`,
            [
              merged.supplier_name,
              merged.supplier_contact,
              merged.price,
              merged.currency,
              merged.exchange_rate,
              merged.price_uzs,
              merged.terms,
              merged.file_key,
              merged.file_name,
              merged.file_type,
              merged.file_size,
              merged.file_url,
              merged.is_selected,
              id
            ]
          );
          updatedRow = upd.rows[0];
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }
        return jsonResponse({
          proposal: normalizeProposalRow(updatedRow),
          lot: await getEnrichedLot(existing.lot_id)
        });
      }

      if (req.method === "DELETE") {
        await db.sql`DELETE FROM proposals WHERE id = ${id}`;
        if (existing.file_key) await proposalsStore.delete(existing.file_key).catch(() => {});
        return jsonResponse({ deleted: true, id, lot: await getEnrichedLot(existing.lot_id) });
      }
    }

    return errorResponse("Endpoint not found", 404);
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    const message = err instanceof Error ? err.message : "Server error";
    return errorResponse(message, status);
  }
};

export const config: Config = {
  path: "/api/*"
};
