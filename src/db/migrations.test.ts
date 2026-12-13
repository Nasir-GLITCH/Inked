import { createTestDatabase } from '@/test/testDatabase';

import { getSchemaVersion, migrate, MIGRATIONS } from './migrations';

describe('migrate', () => {
  it('brings a new database to the latest version', async () => {
    const db = await createTestDatabase();
    expect(await getSchemaVersion(db)).toBe(MIGRATIONS.length);
  });

  it('is safe to run again and keeps existing data', async () => {
    const db = await createTestDatabase();
    await db.runAsync(
      "INSERT INTO categories (id, name, name_key, created_at) VALUES ('c1', 'A', 'a', 'now')",
    );
    await migrate(db);
    const rows = await db.getAllAsync('SELECT id FROM categories');
    expect(rows).toHaveLength(1);
    expect(await getSchemaVersion(db)).toBe(MIGRATIONS.length);
  });

  it('turns existing notes with an image into one-page notes', async () => {
    const db = await createTestDatabase({ migrate: false });
    await db.execAsync('PRAGMA foreign_keys = ON');
    await db.execAsync(MIGRATIONS[0]!);
    await db.execAsync('PRAGMA user_version = 1');
    await db.execAsync(
      "INSERT INTO categories (id, name, name_key, created_at) VALUES ('c', 'C', 'c', 't')",
    );
    for (const [id, image] of [
      ['with-image', "'file:///a.jpg'"],
      ['no-image', 'NULL'],
    ] as const) {
      await db.execAsync(
        `INSERT INTO notes (id, category_id, title, body, engine, confidence, word_count, char_count,
                            image_uri, pinned, created_at, updated_at)
         VALUES ('${id}', 'c', 't', 'Body text', 'cloud', NULL, 2, 9, ${image}, 0, 't', 't')`,
      );
    }

    await migrate(db);

    const rows = await db.getAllAsync<{ note_id: string; position: number; text: string }>(
      'SELECT note_id, position, text FROM note_pages',
    );
    expect(rows).toEqual([{ note_id: 'with-image', position: 0, text: 'Body text' }]);
    expect(await getSchemaVersion(db)).toBe(MIGRATIONS.length);
  });
});
