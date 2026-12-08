import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import crypto from "node:crypto";

const db = getDatabase();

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

    if (pathname === "/api/lots" && req.method === "GET") {
      const rows = await db.sql`SELECT * FROM lots ORDER BY id DESC`;
      return jsonResponse({ lots: rows.map(normalizeLotRow) });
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
      return jsonResponse({ lot: normalizeLotRow(rows[0]) }, 201);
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
        const rows = await db.sql`SELECT * FROM lots WHERE id = ${id} LIMIT 1`;
        if (!rows[0]) return errorResponse("Lot topilmadi", 404);
        return jsonResponse({ lot: normalizeLotRow(rows[0]) });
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
        return jsonResponse({ lot: normalizeLotRow(updatedRows[0]) });
      }
      if (req.method === "DELETE") {
        const deleted = await db.sql`DELETE FROM lots WHERE id = ${id} RETURNING id`;
        if (!deleted[0]) return errorResponse("Lot topilmadi", 404);
        return jsonResponse({ deleted: true, id });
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
