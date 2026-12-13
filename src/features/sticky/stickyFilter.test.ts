import type { Sticky } from '@/db/stickyRepository';

import { filterStickies, timeAgo } from './stickyFilter';

const s = (id: string, kind: 'note' | 'todo', body: string): Sticky => ({
  id,
  kind,
  body,
  done: false,
  createdAt: '2026-01-01T00:00:00Z',
});
const list = [s('1', 'note', 'Memory outside the body'), s('2', 'todo', 'Verify 1888 edition')];

describe('filterStickies', () => {
  it('filters by kind and by every search word', () => {
    expect(filterStickies(list, { filter: 'todo', search: '' }).map((x) => x.id)).toEqual(['2']);
    expect(filterStickies(list, { filter: 'all', search: 'MEMORY body' }).map((x) => x.id)).toEqual(
      ['1'],
    );
    expect(filterStickies(list, { filter: 'note', search: '1888' })).toEqual([]);
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  it('describes recent times briefly', () => {
    expect(timeAgo('2026-01-10T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-01-10T11:55:00Z', now)).toBe('5m ago');
    expect(timeAgo('2026-01-10T10:00:00Z', now)).toBe('2h ago');
    expect(timeAgo('2026-01-07T12:00:00Z', now)).toBe('3d ago');
  });
  it('never shows a negative time and tolerates bad input', () => {
    expect(timeAgo('2026-01-10T13:00:00Z', now)).toBe('just now');
    expect(timeAgo('nonsense', now)).toBe('');
  });
});
