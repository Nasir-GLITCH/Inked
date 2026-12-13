import type { Note } from '@/db/noteRepository';

import { filterNotes } from './libraryFilter';

function note(id: string, overrides: Partial<Note>): Note {
  return {
    id,
    categoryId: 'c1',
    categoryName: 'Research',
    title: id,
    body: id,
    memo: null,
    engine: 'cloud',
    confidence: null,
    wordCount: 1,
    charCount: 1,
    imageUri: null,
    pages: [],
    pinned: false,
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const notes = [
  note('a', { title: 'Sea voyage', body: 'Ships and tides', createdAt: '2026-01-01T00:00:00Z' }),
  note('b', {
    categoryId: 'c2',
    categoryName: 'Poems',
    body: 'Roses',
    tags: ['spring'],
    createdAt: '2026-03-01T00:00:00Z',
  }),
  note('c', { body: 'Tides again', memo: 'from 1890 ed.', createdAt: '2026-02-01T00:00:00Z' }),
];

const all = { search: '', categoryId: null, sort: 'recent' as const };

describe('filterNotes', () => {
  it('orders newest first, or oldest first', () => {
    expect(filterNotes(notes, all).map((n) => n.id)).toEqual(['b', 'c', 'a']);
    expect(filterNotes(notes, { ...all, sort: 'oldest' }).map((n) => n.id)).toEqual([
      'a',
      'c',
      'b',
    ]);
  });

  it('limits to one collection', () => {
    expect(filterNotes(notes, { ...all, categoryId: 'c2' }).map((n) => n.id)).toEqual(['b']);
  });

  it('matches every search word in the text, memo, tags or collection, ignoring case', () => {
    expect(filterNotes(notes, { ...all, search: 'TIDES' }).map((n) => n.id)).toEqual(['c', 'a']);
    expect(filterNotes(notes, { ...all, search: 'tides ships' }).map((n) => n.id)).toEqual(['a']);
    expect(filterNotes(notes, { ...all, search: '1890' }).map((n) => n.id)).toEqual(['c']);
    expect(filterNotes(notes, { ...all, search: 'spring' }).map((n) => n.id)).toEqual(['b']);
    expect(filterNotes(notes, { ...all, search: 'poems' }).map((n) => n.id)).toEqual(['b']);
  });

  it('returns nothing when no note matches and does not change the input', () => {
    const copy = [...notes];
    expect(filterNotes(notes, { ...all, search: 'zzz' })).toEqual([]);
    expect(notes).toEqual(copy);
  });
});
