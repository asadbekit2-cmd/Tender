CREATE TABLE IF NOT EXISTS lots (
  id SERIAL PRIMARY KEY,
  company_product TEXT NOT NULL,
  trader TEXT NOT NULL DEFAULT '',
  lot_type TEXT NOT NULL DEFAULT 'Тендер',
  lot_url TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  starting_amount BIGINT,
  proposed_amount BIGINT,
  lot_status TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL DEFAULT '',
  source_note TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);

INSERT INTO lots (
  company_product, trader, lot_type, lot_url, end_date,
  starting_amount, proposed_amount, lot_status, result,
  source_note, source_url
)
SELECT * FROM (VALUES
  (
    'Бульдозер',
    'Иванов Олег',
    'Отбор',
    'https://etender.uzex.uz/lot/345624',
    '2024-03-15T19:16',
    2851219900::BIGINT,
    2600000000::BIGINT,
    'Подали',
    'Торг не состоялся',
    'API · Диана · 861561234',
    'http://www.api.com/'
  ),
  (
    'Трубы',
    'Петров Дима',
    'Тендер',
    'https://etender.uzex.uz/lot/345624',
    '2024-03-16T19:15',
    2851219900::BIGINT,
    2600000000::BIGINT,
    'Подали',
    'Ожидаем протокол',
    '',
    ''
  ),
  (
    'Мебель в ассортименте',
    'Соколов Максим',
    'Аукцион',
    'https://etender.uzex.uz/lot/345624',
    '2024-03-17T19:15',
    2851219900::BIGINT,
    2600000000::BIGINT,
    'Подали',
    'Выигрыш',
    '',
    ''
  ),
  (
    'Чугун в чушках',
    'Гурова Наталья',
    'Тендер',
    'https://etender.uzex.uz/lot/345624',
    '2024-03-18T19:15',
    2851219900::BIGINT,
    2600000000::BIGINT,
    'Подали',
    'Перевыставили',
    '',
    ''
  ),
  (
    'Сервер',
    'Дима',
    'Тендер',
    'https://etender.uzex.uz/lot/472356',
    '2026-03-30T09:57',
    7006122500::BIGINT,
    NULL::BIGINT,
    '',
    '',
    '',
    ''
  )
) AS seed(
  company_product, trader, lot_type, lot_url, end_date,
  starting_amount, proposed_amount, lot_status, result,
  source_note, source_url
)
WHERE NOT EXISTS (SELECT 1 FROM lots LIMIT 1);
