import type { Sticky } from '@/db/stickyRepository';

export type StickyFilter = 'all' | 'note' | 'todo';

/** Keeps the stickies of one kind that contain every search word (case-insensitive). */
export function filterStickies(
  stickies: readonly Sticky[],
  options: { filter: StickyFilter; search: string },
): Sticky[] {
  const terms = options.search
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term !== '');
  return stickies.filter((sticky) => {
    if (options.filter !== 'all' && sticky.kind !== options.filter) return false;
    const body = sticky.body.toLowerCase();
    return terms.every((term) => body.includes(term));
  });
}

/** Short relative time such as "just now", "5m ago", "2h ago", "3d ago"; a date after a month. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '';
  const seconds = Math.max(Math.floor((now.getTime() - then.getTime()) / 1000), 0);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(then);
}
