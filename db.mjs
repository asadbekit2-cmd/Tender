import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'data', 'tender.db');
const UPLOADS_DIR = path.join(path.dirname(DB_PATH), 'uploads');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Migrate legacy tender.db from project root if present and target doesn't exist yet
const LEGACY_DB_PATH = path.join(__dirname, 'tender.db');
if (!process.env.DB_PATH && fs.existsSync(LEGACY_DB_PATH) && !fs.existsSync(DB_PATH)) {
  fs.copyFileSync(LEGACY_DB_PATH, DB_PATH);
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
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

  CREATE TABLE IF NOT EXISTS proposals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lot_id INTEGER NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
    supplier_name TEXT NOT NULL,
    supplier_contact TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'UZS',
    exchange_rate REAL,
    price_uzs INTEGER,
    terms TEXT NOT NULL DEFAULT '',
    file_key TEXT NOT NULL DEFAULT '',
    file_name TEXT NOT NULL DEFAULT '',
    file_type TEXT NOT NULL DEFAULT '',
    file_size INTEGER NOT NULL DEFAULT 0,
    file_url TEXT NOT NULL DEFAULT '',
    is_selected INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_proposals_lot_id ON proposals(lot_id);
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
function enrichLotsWithProposals(lotRows) {
  if (lotRows.length === 0) return [];
  const allProposals = db.prepare(`
    SELECT id, lot_id, supplier_name, price, currency, price_uzs, is_selected
    FROM proposals
    ORDER BY is_selected DESC, id DESC
  `).all();

  const byLot = new Map();
  for (const p of allProposals) {
    if (!byLot.has(p.lot_id)) byLot.set(p.lot_id, []);
    byLot.get(p.lot_id).push(p);
  }

  return lotRows.map((lot) => {
    const list = byLot.get(lot.id) || [];
    const selected = list.find((p) => Boolean(p.is_selected)) || null;
    const uzsPrices = list.map((p) => p.price_uzs).filter((v) => typeof v === 'number');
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

export function listLots() {
  const rows = db.prepare('SELECT * FROM lots ORDER BY id DESC').all();
  return enrichLotsWithProposals(rows);
}

export function getLot(id) {
  const row = db.prepare('SELECT * FROM lots WHERE id = ?').get(id);
  if (!row) return null;
  return enrichLotsWithProposals([row])[0];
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
  const files = db.prepare('SELECT file_key FROM proposals WHERE lot_id = ? AND file_key != ""').all(id);
  const info = db.prepare('DELETE FROM lots WHERE id = ?').run(id);
  if (info.changes > 0) {
    for (const f of files) {
      const target = path.join(UPLOADS_DIR, path.basename(f.file_key));
      if (fs.existsSync(target)) fs.unlinkSync(target);
    }
    return true;
  }
  return false;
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

/* Proposals (Commercial Offers) CRUD */
function normalizeProposalRow(row) {
  if (!row) return null;
  return {
    ...row,
    is_selected: Boolean(row.is_selected)
  };
}

export function listProposalsByLot(lotId) {
  const rows = db
    .prepare('SELECT * FROM proposals WHERE lot_id = ? ORDER BY is_selected DESC, id DESC')
    .all(lotId);
  return rows.map(normalizeProposalRow);
}

export function getProposal(id) {
  const row = db.prepare('SELECT * FROM proposals WHERE id = ?').get(id);
  return normalizeProposalRow(row);
}

export function createProposal(data) {
  db.exec('BEGIN');
  try {
    if (data.is_selected) {
      db.prepare('UPDATE proposals SET is_selected = 0 WHERE lot_id = ?').run(data.lot_id);
    }
    const info = db.prepare(`
      INSERT INTO proposals (
        lot_id, supplier_name, supplier_contact, price, currency,
        exchange_rate, price_uzs, terms, file_key, file_name,
        file_type, file_size, file_url, is_selected
      ) VALUES (
        @lot_id, @supplier_name, @supplier_contact, @price, @currency,
        @exchange_rate, @price_uzs, @terms, @file_key, @file_name,
        @file_type, @file_size, @file_url, @is_selected
      )
    `).run({ ...data, is_selected: data.is_selected ? 1 : 0 });
    db.exec('COMMIT');
    return getProposal(Number(info.lastInsertRowid));
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateProposal(id, data) {
  const existing = getProposal(id);
  if (!existing) return null;

  const merged = {
    id,
    supplier_name: data.supplier_name ?? existing.supplier_name,
    supplier_contact: data.supplier_contact ?? existing.supplier_contact,
    price: data.price !== undefined ? data.price : existing.price,
    currency: data.currency ?? existing.currency,
    exchange_rate: data.exchange_rate !== undefined ? data.exchange_rate : existing.exchange_rate,
    price_uzs: data.price_uzs !== undefined ? data.price_uzs : existing.price_uzs,
    terms: data.terms ?? existing.terms,
    file_key: data.file_key ?? existing.file_key,
    file_name: data.file_name ?? existing.file_name,
    file_type: data.file_type ?? existing.file_type,
    file_size: data.file_size !== undefined ? data.file_size : existing.file_size,
    file_url: data.file_url ?? existing.file_url,
    is_selected: data.is_selected !== undefined ? (data.is_selected ? 1 : 0) : (existing.is_selected ? 1 : 0)
  };

  db.exec('BEGIN');
  try {
    if (merged.is_selected) {
      db.prepare('UPDATE proposals SET is_selected = 0 WHERE lot_id = ? AND id != ?').run(existing.lot_id, id);
    }
    db.prepare(`
      UPDATE proposals SET
        supplier_name = @supplier_name,
        supplier_contact = @supplier_contact,
        price = @price,
        currency = @currency,
        exchange_rate = @exchange_rate,
        price_uzs = @price_uzs,
        terms = @terms,
        file_key = @file_key,
        file_name = @file_name,
        file_type = @file_type,
        file_size = @file_size,
        file_url = @file_url,
        is_selected = @is_selected,
        updated_at = datetime('now')
      WHERE id = @id
    `).run(merged);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getProposal(id);
}

export function deleteProposal(id) {
  const existing = getProposal(id);
  if (!existing) return false;
  const info = db.prepare('DELETE FROM proposals WHERE id = ?').run(id);
  if (info.changes > 0 && existing.file_key) {
    const target = path.join(UPLOADS_DIR, path.basename(existing.file_key));
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
  return info.changes > 0;
}

export { DB_PATH, UPLOADS_DIR };
