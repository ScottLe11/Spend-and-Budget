CREATE TABLE transactions (
    id integer primary key AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'uncategorized',
    merchant TEXT NOT NULL,
    cost integer NOT NULL,
    purchased_on DATE NOT NULL,
    tx_hash TEXT UNIQUE
)