import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  listLots,
  getLot,
  createLot,
  updateLot,
  deleteLot,
  bulkCreateLots,
  createSession,
  getSession,
  deleteSession,
  listProposalsByLot,
  getProposal,
  createProposal,
  updateProposal,
  deleteProposal,
  DB_PATH,
  UPLOADS_DIR
} from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ANALIZ_API_URL = (process.env.ANALIZ_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const AUTH_USERNAME = process.env.AUTH_USERNAME || 'Tender';
const DEFAULT_PASSWORD_SHA256 = '5de7545b72060ba72e6c142e437585359fa7771b9b45318d68487de1edebc7eb';
const SESSION_COOKIE = 'tender_session';
const SESSION_TTL_SEC = 30 * 24 * 60 * 60;

const loginAttempts = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message, extraHeaders = {}) {
  sendJson(res, status, { error: message }, extraHeaders);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https' || Boolean(req.socket.encrypted);
}

function buildCookieHeader(req, value, maxAgeSec) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function timingSafeEqualStr(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const record = loginAttempts.get(ip);
  if (!record || now - record.firstAt > windowMs) {
    return { allowed: true };
  }
  if (record.count >= 15) {
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - record.firstAt)) / 1000) };
  }
  return { allowed: true };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const record = loginAttempts.get(ip);
  if (!record || now - record.firstAt > windowMs) {
    loginAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    record.count += 1;
  }
}

function clearLoginAttempts(ip) {
  loginAttempts.delete(ip);
}

function getAuthenticatedSession(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  return getSession(token);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalSize = 0;
  for await (const chunk of req) {
    totalSize += chunk.length;
    if (totalSize > 6 * 1024 * 1024) {
      throw Object.assign(new Error('Payload too large (max 4 MB file)'), { status: 413 });
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('Invalid JSON payload'), { status: 400 });
  }
}

function sanitizeUrl(value) {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^https?:\/\//i.test(str)) return str;
  if (/^www\./i.test(str)) return `https://${str}`;
  return '';
}

function parseAmount(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
  }
  const cleaned = String(value)
    .replace(/uzs|сум|so'm|so‘m/gi, '')
    .replace(/[\s,_'\u00A0]/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

function normalizeDateTime(value) {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) {
    return str.slice(0, 16);
  }
  const mdy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (mdy) {
    const [, m, d, y, hh = '00', mm = '00'] = mdy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${hh.padStart(2, '0')}:${mm}`;
  }
  const dmy = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dmy) {
    const [, d, m, y, hh = '00', mm = '00'] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${hh.padStart(2, '0')}:${mm}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
  }
  return str;
}

function validateLotPayload(body, isPartial = false) {
  const result = {};

  if (!isPartial || body.company_product !== undefined) {
    const companyProduct = String(body.company_product ?? '').trim();
    if (!companyProduct) {
      throw Object.assign(new Error('Mahsulot / kompaniya nomi kiritilishi shart'), { status: 400 });
    }
    result.company_product = companyProduct;
  }

  if (!isPartial || body.trader !== undefined) {
    result.trader = String(body.trader ?? '').trim();
  }

  if (!isPartial || body.lot_type !== undefined) {
    result.lot_type = String(body.lot_type ?? 'Тендер').trim() || 'Тендер';
  }

  if (!isPartial || body.lot_url !== undefined) {
    const rawUrl = String(body.lot_url ?? '').trim();
    const safeUrl = sanitizeUrl(rawUrl);
    if (rawUrl && !safeUrl) {
      throw Object.assign(new Error('Lot havolasi http:// yoki https:// bilan boshlanishi kerak'), { status: 400 });
    }
    result.lot_url = safeUrl;
  }

  if (!isPartial || body.end_date !== undefined) {
    result.end_date = normalizeDateTime(body.end_date);
  }

  if (!isPartial || body.starting_amount !== undefined) {
    result.starting_amount = parseAmount(body.starting_amount);
  }

  if (!isPartial || body.proposed_amount !== undefined) {
    result.proposed_amount = parseAmount(body.proposed_amount);
  }

  if (!isPartial || body.lot_status !== undefined) {
    result.lot_status = String(body.lot_status ?? '').trim();
  }

  if (!isPartial || body.result !== undefined) {
    result.result = String(body.result ?? '').trim();
  }

  if (!isPartial || body.source_note !== undefined) {
    result.source_note = String(body.source_note ?? '').trim();
  }

  if (!isPartial || body.source_url !== undefined) {
    const rawSourceUrl = String(body.source_url ?? '').trim();
    result.source_url = rawSourceUrl ? sanitizeUrl(rawSourceUrl) : '';
  }

  return result;
}

const ALLOWED_CURRENCIES = new Set(['UZS', 'USD', 'RUB', 'EUR']);
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function parseDecimal(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  const cleaned = String(value)
    .replace(/uzs|usd|rub|eur|сум|so'm|so‘m/gi, '')
    .replace(/[\s,_'\u00A0]/g, (m) => (m === ',' ? '.' : ''));
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function validateProposalPayload(body, isPartial = false) {
  const result = {};

  if (!isPartial || body.supplier_name !== undefined) {
    const supplier = String(body.supplier_name ?? '').trim();
    if (!supplier) {
      throw Object.assign(new Error('Yetkazib beruvchi nomi kiritilishi shart'), { status: 400 });
    }
    result.supplier_name = supplier;
  }

  if (!isPartial || body.supplier_contact !== undefined) {
    result.supplier_contact = String(body.supplier_contact ?? '').trim();
  }

  if (!isPartial || body.currency !== undefined) {
    const cur = String(body.currency ?? 'UZS').trim().toUpperCase();
    result.currency = ALLOWED_CURRENCIES.has(cur) ? cur : 'UZS';
  }

  if (!isPartial || body.price !== undefined) {
    const price = parseDecimal(body.price);
    if (price === null) {
      throw Object.assign(new Error('Taklif narxi to‘g‘ri kiritilishi shart'), { status: 400 });
    }
    result.price = price;
  }

  if (!isPartial || body.exchange_rate !== undefined) {
    result.exchange_rate = parseDecimal(body.exchange_rate);
  }

  if (!isPartial || body.terms !== undefined) {
    result.terms = String(body.terms ?? '').trim();
  }

  if (!isPartial || body.file_url !== undefined) {
    const rawUrl = String(body.file_url ?? '').trim();
    const safeUrl = sanitizeUrl(rawUrl);
    if (rawUrl && !safeUrl) {
      throw Object.assign(new Error('Fayl havolasi http:// yoki https:// bilan boshlanishi kerak'), { status: 400 });
    }
    result.file_url = safeUrl;
  }

  if (!isPartial || body.is_selected !== undefined) {
    result.is_selected = Boolean(body.is_selected);
  }

  if (result.currency === 'UZS' && result.price !== undefined) {
    result.exchange_rate = null;
    result.price_uzs = Math.round(result.price);
  } else if (result.price !== undefined) {
    result.price_uzs = result.exchange_rate ? Math.round(result.price * result.exchange_rate) : null;
  }

  return result;
}

async function saveLocalFileUpload(fileObj) {
  if (!fileObj || !fileObj.dataBase64 || !fileObj.name) return null;
  const buf = Buffer.from(String(fileObj.dataBase64), 'base64');
  if (buf.length === 0) return null;
  if (buf.length > MAX_UPLOAD_BYTES) {
    throw Object.assign(new Error('Fayl hajmi 4 MB dan oshmasligi kerak'), { status: 400 });
  }
  const safeName = path.basename(String(fileObj.name)).replace(/[^\w.\-\u0400-\u04FF ]+/g, '_').slice(0, 120) || 'proposal';
  const fileKey = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeName}`;
  await fs.writeFile(path.join(UPLOADS_DIR, fileKey), buf);
  return {
    file_key: fileKey,
    file_name: safeName,
    file_type: String(fileObj.type || 'application/octet-stream').slice(0, 120),
    file_size: buf.length
  };
}

function csvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatExcelDate(iso) {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  return `${Number(m[2])}/${Number(m[3])}/${m[1]} ${Number(m[4])}:${m[5]}`;
}

function formatExcelAmount(num) {
  if (num === null || num === undefined) return '';
  return `${Number(num).toLocaleString('en-US')} UZS`;
}

function buildCsv(lots) {
  const headers = [
    'Название кома / Продукт',
    'Трейдер / имя -тел',
    'Тендер /Отбор',
    'Ссылка на лот',
    'Дата окончание торга',
    'Стартовая сумма лота',
    'Предложенная сумма лота',
    'Статус лота',
    'Результат',
    'Примечание / Контакт',
    'Сайт / Источник'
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

  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

async function serveStatic(res, reqPath) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, `.${safePath}`);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    sendError(res, 403, 'Forbidden');
    return;
  }

  try {
    const data = await fs.readFile(resolved);
    const ext = path.extname(resolved);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  } catch (err) {
    if (err.code === 'ENOENT') {
      sendError(res, 404, 'Not found');
    } else {
      sendError(res, 500, 'Internal server error');
    }
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const { pathname } = url;

    /* Public health check for cloud load balancers */
    if (pathname === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, { ok: true });
      return;
    }

    /* Authentication endpoints */
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const session = getAuthenticatedSession(req);
      if (!session) {
        sendJson(res, 200, { authenticated: false });
        return;
      }
      sendJson(res, 200, { authenticated: true, username: session.username });
      return;
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const ip = getClientIp(req);
      const limit = checkRateLimit(ip);
      if (!limit.allowed) {
        sendError(res, 429, `Juda ko‘p urinish. ${limit.retryAfterSec} soniyadan keyin qayta urinib ko‘ring.`);
        return;
      }

      const body = await readJsonBody(req);
      const username = String(body.username ?? '').trim();
      const password = String(body.password ?? '');

      const validUser = timingSafeEqualStr(username, AUTH_USERNAME);
      const validPass = process.env.AUTH_PASSWORD
        ? timingSafeEqualStr(password, process.env.AUTH_PASSWORD)
        : crypto.timingSafeEqual(
            crypto.createHash('sha256').update(password).digest(),
            Buffer.from(DEFAULT_PASSWORD_SHA256, 'hex')
          );

      if (!validUser || !validPass) {
        recordFailedLogin(ip);
        sendError(res, 401, 'Login yoki parol noto‘g‘ri');
        return;
      }

      clearLoginAttempts(ip);
      const { token } = createSession(AUTH_USERNAME, SESSION_TTL_SEC * 1000);
      sendJson(
        res,
        200,
        { authenticated: true, username: AUTH_USERNAME },
        { 'Set-Cookie': buildCookieHeader(req, token, SESSION_TTL_SEC) }
      );
      return;
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const cookies = parseCookies(req);
      deleteSession(cookies[SESSION_COOKIE]);
      sendJson(
        res,
        200,
        { authenticated: false },
        { 'Set-Cookie': buildCookieHeader(req, '', 0) }
      );
      return;
    }

    /* Protect all /api/* routes below */
    if (pathname.startsWith('/api/')) {
      const session = getAuthenticatedSession(req);
      if (!session) {
        sendError(res, 401, 'Avtorizatsiya talab qilinadi');
        return;
      }
    }

    /* Proxy /api/analiz/* to Tender Analiz FastAPI service */
    if (pathname.startsWith('/api/analiz/')) {
      const subPath = pathname.slice('/api/analiz'.length);
      const targetUrl = `${ANALIZ_API_URL}/api${subPath}${url.search}`;
      const fetchOpts = {
        method: req.method,
        headers: { 'Content-Type': 'application/json' }
      };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const body = await readJsonBody(req);
        fetchOpts.body = JSON.stringify(body);
      }
      try {
        const upstream = await fetch(targetUrl, fetchOpts);
        const text = await upstream.text();
        res.writeHead(upstream.status, {
          'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        res.end(text);
      } catch (err) {
        sendError(res, 502, `Tender Analiz serveriga ulanib bo‘lmadi (${ANALIZ_API_URL}): ${err.message}`);
      }
      return;
    }

    if (pathname === '/api/lots' && req.method === 'GET') {
      sendJson(res, 200, { lots: listLots() });
      return;
    }

    if (pathname === '/api/lots' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const data = validateLotPayload(body, false);
      const created = createLot(data);
      sendJson(res, 201, { lot: created });
      return;
    }

    if (pathname === '/api/lots/import' && req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!Array.isArray(body.lots) || body.lots.length === 0) {
        sendError(res, 400, 'Import uchun kamida bitta qator bo‘lishi kerak');
        return;
      }
      const validated = body.lots.map((item) => validateLotPayload(item, false));
      const created = bulkCreateLots(validated);
      sendJson(res, 201, { lots: created, count: created.length });
      return;
    }

    if (pathname === '/api/export.csv' && req.method === 'GET') {
      const lots = listLots();
      const csv = buildCsv(lots);
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="tender-reestr.csv"',
        'Cache-Control': 'no-store'
      });
      res.end(csv);
      return;
    }

    const lotMatch = pathname.match(/^\/api\/lots\/(\d+)$/);
    if (lotMatch) {
      const id = Number(lotMatch[1]);
      if (req.method === 'GET') {
        const lot = getLot(id);
        if (!lot) return sendError(res, 404, 'Lot topilmadi');
        return sendJson(res, 200, { lot });
      }
      if (req.method === 'PATCH' || req.method === 'PUT') {
        const body = await readJsonBody(req);
        const data = validateLotPayload(body, req.method === 'PATCH');
        const updated = updateLot(id, data);
        if (!updated) return sendError(res, 404, 'Lot topilmadi');
        return sendJson(res, 200, { lot: updated });
      }
      if (req.method === 'DELETE') {
        const deleted = deleteLot(id);
        if (!deleted) return sendError(res, 404, 'Lot topilmadi');
        return sendJson(res, 200, { deleted: true, id });
      }
    }

    const lotProposalsMatch = pathname.match(/^\/api\/lots\/(\d+)\/proposals$/);
    if (lotProposalsMatch) {
      const lotId = Number(lotProposalsMatch[1]);
      const lot = getLot(lotId);
      if (!lot) return sendError(res, 404, 'Lot topilmadi');

      if (req.method === 'GET') {
        return sendJson(res, 200, { lot, proposals: listProposalsByLot(lotId) });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const data = validateProposalPayload(body, false);
        const uploaded = await saveLocalFileUpload(body.file);
        const created = createProposal({
          lot_id: lotId,
          ...data,
          file_key: uploaded?.file_key || '',
          file_name: uploaded?.file_name || '',
          file_type: uploaded?.file_type || '',
          file_size: uploaded?.file_size || 0
        });
        return sendJson(res, 201, { proposal: created, lot: getLot(lotId) });
      }
    }

    const proposalFileMatch = pathname.match(/^\/api\/proposals\/(\d+)\/file$/);
    if (proposalFileMatch && req.method === 'GET') {
      const id = Number(proposalFileMatch[1]);
      const prop = getProposal(id);
      if (!prop || !prop.file_key) return sendError(res, 404, 'Fayl topilmadi');
      const target = path.join(UPLOADS_DIR, path.basename(prop.file_key));
      try {
        const data = await fs.readFile(target);
        const encodedName = encodeURIComponent(prop.file_name || 'proposal');
        res.writeHead(200, {
          'Content-Type': prop.file_type || 'application/octet-stream',
          'Content-Disposition': `inline; filename*=UTF-8''${encodedName}`,
          'Cache-Control': 'private, max-age=300'
        });
        res.end(data);
      } catch {
        sendError(res, 404, 'Fayl topilmadi');
      }
      return;
    }

    const proposalMatch = pathname.match(/^\/api\/proposals\/(\d+)$/);
    if (proposalMatch) {
      const id = Number(proposalMatch[1]);
      const existing = getProposal(id);
      if (!existing) return sendError(res, 404, 'Taklif topilmadi');

      if (req.method === 'PATCH' || req.method === 'PUT') {
        const body = await readJsonBody(req);
        const data = validateProposalPayload(body, req.method === 'PATCH');

        if (req.method === 'PATCH' && (body.price !== undefined || body.currency !== undefined || body.exchange_rate !== undefined)) {
          const effCurrency = data.currency ?? existing.currency;
          const effPrice = data.price !== undefined ? data.price : existing.price;
          const effRate = data.exchange_rate !== undefined ? data.exchange_rate : existing.exchange_rate;
          if (effCurrency === 'UZS') {
            data.exchange_rate = null;
            data.price_uzs = Math.round(effPrice);
          } else {
            data.price_uzs = effRate ? Math.round(effPrice * effRate) : null;
          }
        }

        const uploaded = await saveLocalFileUpload(body.file);
        if (uploaded) {
          if (existing.file_key) {
            const oldFile = path.join(UPLOADS_DIR, path.basename(existing.file_key));
            fs.unlink(oldFile).catch(() => {});
          }
          Object.assign(data, uploaded);
        } else if (body.remove_file && existing.file_key) {
          const oldFile = path.join(UPLOADS_DIR, path.basename(existing.file_key));
          fs.unlink(oldFile).catch(() => {});
          Object.assign(data, { file_key: '', file_name: '', file_type: '', file_size: 0 });
        }

        const updated = updateProposal(id, data);
        return sendJson(res, 200, { proposal: updated, lot: getLot(existing.lot_id) });
      }
      if (req.method === 'DELETE') {
        const lotId = existing.lot_id;
        deleteProposal(id);
        return sendJson(res, 200, { deleted: true, id, lot: getLot(lotId) });
      }
    }

    if (pathname.startsWith('/api/')) {
      sendError(res, 404, 'Endpoint not found');
      return;
    }

    await serveStatic(res, pathname);
  } catch (err) {
    const status = err.status || 500;
    sendError(res, status, err.message || 'Server error');
  }
});

let analizProc = null;

async function ensureAnalizBackend() {
  if (process.env.ANALIZ_AUTO_START === 'false' || process.env.ANALIZ_API_URL) return;
  const analizDir = path.join(__dirname, 'analiz');
  const pythonBin = path.join(analizDir, '.venv', 'bin', 'python');
  if (!fsSync.existsSync(pythonBin)) return;

  try {
    const probe = await fetch(`${ANALIZ_API_URL}/api/stats`, { signal: AbortSignal.timeout(1200) });
    if (probe.ok) return;
  } catch {
    // Not running yet, spawn it below
  }

  analizProc = spawn(
    pythonBin,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000'],
    { cwd: analizDir, stdio: 'inherit' }
  );
  analizProc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`Tender Analiz backend exited with code ${code}`);
    }
    analizProc = null;
  });
  console.log('Tender Analiz backend starting at http://127.0.0.1:8000');
}

function stopChildren() {
  if (analizProc && !analizProc.killed) {
    analizProc.kill('SIGTERM');
    analizProc = null;
  }
}

process.on('SIGINT', () => {
  stopChildren();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopChildren();
  process.exit(0);
});
process.on('exit', stopChildren);

server.listen(PORT, HOST, () => {
  console.log(`TenderReestr server running at http://${HOST}:${PORT} (DB: ${DB_PATH})`);
  ensureAnalizBackend();
});
