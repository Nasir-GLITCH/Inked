import { useEffect, useState } from 'react';

import { useDatabase } from '@/db/DatabaseProvider';

export type ArchiveStats = { folios: number; stickies: number; words: number };

/** Counts for the Profile tiles, read from the on-device database. Null until known. */
export function useArchiveStats(): ArchiveStats | null {
  const database = useDatabase();
  const [stats, setStats] = useState<ArchiveStats | null>(null);

  useEffect(() => {
    if (database.status !== 'ready') return;
    let active = true;
    Promise.all([database.repositories.notes.list(), database.repositories.stickies.list()])
      .then(([notes, stickies]) => {
        if (!active) return;
        setStats({
          folios: notes.length,
          stickies: stickies.length,
          words: notes.reduce((sum, note) => sum + note.wordCount, 0),
        });
      })
      .catch(() => {
        if (active) setStats(null);
      });
    return () => {
      active = false;
    };
  }, [database]);

  return database.status === 'ready' ? stats : null;
}
