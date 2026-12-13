import type { Note } from '@/db/noteRepository';

export type LibrarySort = 'recent' | 'oldest';

export type LibraryQuery = {
  /** Free text; matches the title, body, memo, tags and category name. */
  search: string;
  /** null = all collections. */
  categoryId: string | null;
  sort: LibrarySort;
};

/** Filters and orders notes for the Library list. Never mutates its input. */
export function filterNotes(notes: readonly Note[], query: LibraryQuery): Note[] {
  const terms = query.search
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term !== '');
  const matches = notes.filter((note) => {
    if (query.categoryId !== null && note.categoryId !== query.categoryId) return false;
    if (terms.length === 0) return true;
    const haystack = [note.title, note.body, note.memo ?? '', note.categoryName, ...note.tags]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
  const direction = query.sort === 'recent' ? -1 : 1;
  return matches.sort((a, b) => direction * a.createdAt.localeCompare(b.createdAt));
}
