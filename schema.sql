CREATE TABLE users (
    id integer primary key AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE transactions (
    id integer primary key AUTOINCREMENT,
    user_id integer NOT NULL,
    category TEXT NOT NULL DEFAULT 'uncategorized',
    merchant TEXT NOT NULL,
    cost integer NOT NULL,
    purchased_on DATE NOT NULL,
    tx_hash TEXT,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (user_id, tx_hash)
);

CREATE TABLE sessions (
    id integer primary key AUTOINCREMENT
    user_id integer NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_on TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE

);

-- uses user_id to create speed up data retrieval on larger sets of users
CREATE INDEX index_transactions_user_id ON transactions(users_id);
CREATE INDEX index_sessions_user_id ON sessions(user_id);