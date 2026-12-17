CREATE TABLE IF NOT EXISTS reader_sessions (
  token_hash TEXT PRIMARY KEY, google_sub TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS reader_sessions_sub ON reader_sessions(google_sub);
CREATE INDEX IF NOT EXISTS reader_sessions_expiry ON reader_sessions(expires_at);
CREATE TABLE IF NOT EXISTS reader_used_challenges (nonce_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS reader_challenges_expiry ON reader_used_challenges(expires_at);
CREATE TABLE IF NOT EXISTS reader_bookmarks (
  google_sub TEXT NOT NULL, url TEXT NOT NULL, title TEXT NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (google_sub,url)
);
