import type { SqlDatabase } from './sqlTypes';

/**
 * Versioned, append-only schema migrations. The applied version is kept in SQLite's
 * `PRAGMA user_version`. Never edit a migration that has shipped: add a new one.
 */
export const MIGRATIONS: readonly string[] = [
  // 1: categories, notes and tags
  `
  CREATE TABLE categories (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    subtitle TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE notes (
    id TEXT PRIMARY KEY NOT NULL,
    category_id TEXT NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    memo TEXT,
    engine TEXT NOT NULL CHECK (engine IN ('on_device', 'cloud')),
    confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    word_count INTEGER NOT NULL CHECK (word_count >= 0),
    char_count INTEGER NOT NULL CHECK (char_count >= 0),
    image_uri TEXT,
    pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX notes_category_idx ON notes (category_id, created_at DESC);
  CREATE INDEX notes_list_idx ON notes (pinned DESC, created_at DESC);

  CREATE TABLE note_tags (
    note_id TEXT NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    PRIMARY KEY (note_id, tag)
  );
  CREATE INDEX note_tags_tag_idx ON note_tags (tag);
  `,
  // 2: a note can have several pages, each with its own image and text.
  // Existing notes that have an image become one-page notes.
  `
  CREATE TABLE note_pages (
    note_id TEXT NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position >= 0),
    image_uri TEXT NOT NULL,
    text TEXT NOT NULL,
    engine TEXT NOT NULL CHECK (engine IN ('on_device', 'cloud')),
    confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    PRIMARY KEY (note_id, position)
  );

  INSERT INTO note_pages (note_id, position, image_uri, text, engine, confidence)
    SELECT id, 0, image_uri, body, engine, confidence FROM notes WHERE image_uri IS NOT NULL;
  `,
  // 3: sticky notes, short jottings and to-dos that live apart from scanned notes.
  `
  CREATE TABLE stickies (
    id TEXT PRIMARY KEY NOT NULL,
    body TEXT NOT NULL CHECK (length(trim(body)) > 0),
    kind TEXT NOT NULL CHECK (kind IN ('note', 'todo')),
    done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
    created_at TEXT NOT NULL
  );
  CREATE INDEX stickies_created_idx ON stickies (created_at DESC);
  `,
];

export async function getSchemaVersion(db: SqlDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Brings the database up to the latest schema. Safe to call on every launch. */
export async function migrate(db: SqlDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const current = await getSchemaVersion(db);
  for (let version = current; version < MIGRATIONS.length; version++) {
    const sql = MIGRATIONS[version];
    if (sql === undefined) break;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      // PRAGMA does not accept bound parameters; the number comes from our own array index.
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
