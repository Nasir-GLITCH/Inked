import { randomUUID } from 'expo-crypto';

import type { SqlDatabase } from './sqlTypes';

export type StickyKind = 'note' | 'todo';

export type Sticky = {
  id: string;
  body: string;
  kind: StickyKind;
  /** Only meaningful for to-dos. */
  done: boolean;
  createdAt: string;
};

export const MAX_STICKY_LENGTH = 500;

export type StickyErrorCode = 'empty' | 'too_long';

export class StickyError extends Error {
  constructor(readonly code: StickyErrorCode) {
    super(code);
    this.name = 'StickyError';
  }
}

type StickyRow = { id: string; body: string; kind: StickyKind; done: number; created_at: string };

function toSticky(row: StickyRow): Sticky {
  return {
    id: row.id,
    body: row.body,
    kind: row.kind,
    done: row.done === 1,
    createdAt: row.created_at,
  };
}

/** Quick jottings and to-dos stored on the phone. */
export function createStickyRepository(
  db: SqlDatabase,
  now: () => Date = () => new Date(),
  newId: () => string = randomUUID,
) {
  return {
    async create(input: { body: string; kind: StickyKind }): Promise<Sticky> {
      const body = input.body.trim();
      if (body === '') throw new StickyError('empty');
      if (body.length > MAX_STICKY_LENGTH) throw new StickyError('too_long');
      const id = newId();
      const createdAt = now().toISOString();
      await db.runAsync(
        'INSERT INTO stickies (id, body, kind, done, created_at) VALUES (?, ?, ?, 0, ?)',
        [id, body, input.kind, createdAt],
      );
      return { id, body, kind: input.kind, done: false, createdAt };
    },

    /** Newest first. */
    async list(): Promise<Sticky[]> {
      const rows = await db.getAllAsync<StickyRow>(
        'SELECT * FROM stickies ORDER BY created_at DESC, id',
      );
      return rows.map(toSticky);
    },

    async setDone(id: string, done: boolean): Promise<void> {
      await db.runAsync("UPDATE stickies SET done = ? WHERE id = ? AND kind = 'todo'", [
        done ? 1 : 0,
        id,
      ]);
    },

    async remove(id: string): Promise<void> {
      await db.runAsync('DELETE FROM stickies WHERE id = ?', [id]);
    },
  };
}

export type StickyRepository = ReturnType<typeof createStickyRepository>;
