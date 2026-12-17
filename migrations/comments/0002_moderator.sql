CREATE TABLE ir_comment_moderator(singleton INTEGER PRIMARY KEY CHECK(singleton=1), owner TEXT NOT NULL, created_at INTEGER NOT NULL);
