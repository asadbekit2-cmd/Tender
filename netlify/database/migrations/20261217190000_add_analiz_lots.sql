CREATE TABLE IF NOT EXISTS analiz_lots (
  id SERIAL PRIMARY KEY,
  source_key TEXT NOT NULL,
  source_name TEXT NOT NULL,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  customer TEXT,
  category TEXT,
  start_price NUMERIC(18, 2),
  currency TEXT NOT NULL DEFAULT 'UZS',
  published_at TIMESTAMPTZ,
  deadline_at TIMESTAMPTZ,
  url TEXT NOT NULL,
  user_status TEXT NOT NULL DEFAULT 'new',
  user_notes TEXT,
  reestr_lot_id INTEGER REFERENCES lots(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_analiz_source_ext UNIQUE (source_key, external_id)
);

CREATE INDEX IF NOT EXISTS idx_analiz_source ON analiz_lots(source_key);
CREATE INDEX IF NOT EXISTS idx_analiz_category ON analiz_lots(category);
CREATE INDEX IF NOT EXISTS idx_analiz_status ON analiz_lots(user_status);
