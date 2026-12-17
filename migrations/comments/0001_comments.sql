CREATE TABLE ir_comments (
 id TEXT PRIMARY KEY, article TEXT NOT NULL, owner TEXT NOT NULL, display_name TEXT NOT NULL, body TEXT NOT NULL,
 created_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected'))
);
CREATE INDEX ir_comment_article ON ir_comments(article,state,created_at);
CREATE INDEX ir_comment_owner ON ir_comments(owner,article,created_at);
CREATE INDEX ir_comment_moderation ON ir_comments(state,created_at);
CREATE TABLE ir_comment_sessions (id TEXT PRIMARY KEY,owner TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX ir_comment_session_expiry ON ir_comment_sessions(expires);
CREATE TABLE ir_comment_nonce(id TEXT PRIMARY KEY,nonce TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX ir_comment_nonce_expiry ON ir_comment_nonce(expires);
CREATE TABLE ir_comment_limits(k TEXT NOT NULL,slot INTEGER NOT NULL,n INTEGER NOT NULL,PRIMARY KEY(k,slot));
CREATE INDEX ir_comment_limit_expiry ON ir_comment_limits(slot);
CREATE TABLE ir_comment_reports(id TEXT NOT NULL REFERENCES ir_comments(id) ON DELETE CASCADE,
 reporter TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(id,reporter));
