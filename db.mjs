import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'data', 'tender.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// Migrate legacy tender.db from project root if present and target doesn't exist yet
const LEGACY_DB_PATH = path.join(__dirname, 'tender.db');
if (!process.env.DB_PATH && fs.existsSync(LEGACY_DB_PATH) && !fs.existsSync(DB_PATH)) {
  fs.copyFileSync(LEGACY_DB_PATH, DB_PATH);
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS lots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_product TEXT NOT NULL,
    trader TEXT NOT NULL DEFAULT '',
    lot_type TEXT NOT NULL DEFAULT 'Тендер',
    lot_url TEXT NOT NULL DEFAULT '',
    end_date TEXT NOT NULL DEFAULT '',
    starting_amount INTEGER,
    proposed_amount INTEGER,
    lot_status TEXT NOT NULL DEFAULT '',
    result TEXT NOT NULL DEFAULT '',
    source_note TEXT NOT NULL DEFAULT '',
    source_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

const SEED_LOTS = [
  {
    company_product: 'Бульдозер',
    trader: 'Иванов Олег',
    lot_type: 'Отбор',
    lot_url: 'https://etender.uzex.uz/lot/345624',
    end_date: '2024-03-15T19:16',
    starting_amount: 2851219900,
    proposed_amount: 2600000000,
    lot_status: 'Подали',
    result: 'Торг не состоялся',
    source_note: 'API · Диана · 861561234',
    source_url: 'http://www.api.com/'
  },
  {
    company_product: 'Трубы',
    trader: 'Петров Дима',
    lot_type: 'Тендер',
    lot_url: 'https://etender.uzex.uz/lot/345624',
    end_date: '2024-03-16T19:15',
    starting_amount: 2851219900,
    proposed_amount: 2600000000,
    lot_status: 'Подали',
    result: 'Ожидаем протокол',
    source_note: '',
    source_url: ''
  },
  {
    company_product: 'Мебель в ассортименте',
    trader: 'Соколов Максим',
    lot_type: 'Аукцион',
    lot_url: 'https://etender.uzex.uz/lot/345624',
    end_date: '2024-03-17T19:15',
    starting_amount: 2851219900,
    proposed_amount: 2600000000,
    lot_status: 'Подали',
    result: 'Выигрыш',
    source_note: '',
    source_url: ''
  },
  {
    company_product: 'Чугун в чушках',
    trader: 'Гурова Наталья',
    lot_type: 'Тендер',
    lot_url: 'https://etender.uzex.uz/lot/345624',
    end_date: '2024-03-18T19:15',
    starting_amount: 2851219900,
    proposed_amount: 2600000000,
    lot_status: 'Подали',
    result: 'Перевыставили',
    source_note: '',
    source_url: ''
  },
  {
    company_product: 'Сервер',
    trader: 'Дима',
    lot_type: 'Тендер',
    lot_url: 'https://etender.uzex.uz/lot/472356',
    end_date: '2026-03-30T09:57',
    starting_amount: 7006122500,
    proposed_amount: null,
    lot_status: '',
    result: '',
    source_note: '',
    source_url: ''
  }
];

export function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM lots').get();
  if (row.count === 0) {
    const insert = db.prepare(`
      INSERT INTO lots (
        company_product, trader, lot_type, lot_url, end_date,
        starting_amount, proposed_amount, lot_status, result,
        source_note, source_url
      ) VALUES (
        @company_product, @trader, @lot_type, @lot_url, @end_date,
        @starting_amount, @proposed_amount, @lot_status, @result,
        @source_note, @source_url
      )
    `);
    for (const lot of SEED_LOTS) {
      insert.run(lot);
    }
  }
}

seedIfEmpty();

/* Session persistence (multi-device & restart safe) */
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(username, ttlMs = 30 * 24 * 60 * 60 * 1000) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + ttlMs;
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  db.prepare(`
    INSERT INTO sessions (token_hash, username, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(hashToken(token), username, expiresAt, now);
  return { token, expiresAt };
}

export function getSession(token) {
  if (!token) return null;
  const row = db.prepare('SELECT username, expires_at FROM sessions WHERE token_hash = ?').get(hashToken(token));
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    return null;
  }
  return row;
}

export function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

/* Lot CRUD */
export function listLots() {
  return db.prepare('SELECT * FROM lots ORDER BY id DESC').all();
}

export function getLot(id) {
  return db.prepare('SELECT * FROM lots WHERE id = ?').get(id);
}

export function createLot(data) {
  const stmt = db.prepare(`
    INSERT INTO lots (
      company_product, trader, lot_type, lot_url, end_date,
      starting_amount, proposed_amount, lot_status, result,
      source_note, source_url
    ) VALUES (
      @company_product, @trader, @lot_type, @lot_url, @end_date,
      @starting_amount, @proposed_amount, @lot_status, @result,
      @source_note, @source_url
    )
  `);
  const info = stmt.run(data);
  return getLot(Number(info.lastInsertRowid));
}

export function updateLot(id, data) {
  const existing = getLot(id);
  if (!existing) return null;

  const merged = {
    id,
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

  db.prepare(`
    UPDATE lots SET
      company_product = @company_product,
      trader = @trader,
      lot_type = @lot_type,
      lot_url = @lot_url,
      end_date = @end_date,
      starting_amount = @starting_amount,
      proposed_amount = @proposed_amount,
      lot_status = @lot_status,
      result = @result,
      source_note = @source_note,
      source_url = @source_url,
      updated_at = datetime('now')
    WHERE id = @id
  `).run(merged);

  return getLot(id);
}

export function deleteLot(id) {
  const info = db.prepare('DELETE FROM lots WHERE id = ?').run(id);
  return info.changes > 0;
}

export function bulkCreateLots(items) {
  const insert = db.prepare(`
    INSERT INTO lots (
      company_product, trader, lot_type, lot_url, end_date,
      starting_amount, proposed_amount, lot_status, result,
      source_note, source_url
    ) VALUES (
      @company_product, @trader, @lot_type, @lot_url, @end_date,
      @starting_amount, @proposed_amount, @lot_status, @result,
      @source_note, @source_url
    )
  `);
  const created = [];
  db.exec('BEGIN');
  try {
    for (const item of items) {
      const info = insert.run(item);
      created.push(getLot(Number(info.lastInsertRowid)));
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return created;
}

export { DB_PATH };
