import {
  formatCompactCount,
  formatNoteDate,
  formatNoteTime,
  noteBadge,
  noteExcerpt,
  noteOcrBadge,
} from './format';

describe('formatNoteDate', () => {
  it('formats a valid ISO date', () => {
    expect(formatNoteDate('2026-11-24T10:00:00.000Z', 'en-US')).toBe('Nov 24, 2026');
  });
  it('returns an empty string for invalid input', () => {
    expect(formatNoteDate('not a date')).toBe('');
  });
});

describe('noteBadge', () => {
  it('shows CLOUD TEXT without a percentage for cloud notes', () => {
    expect(noteBadge({ engine: 'cloud', confidence: null })).toBe('CLOUD TEXT');
  });
  it('shows the real confidence for on-device notes', () => {
    expect(noteBadge({ engine: 'on_device', confidence: 0.838 })).toBe('83.8% CONF');
  });
  it('shows ON-DEVICE when there is no score', () => {
    expect(noteBadge({ engine: 'on_device', confidence: null })).toBe('ON-DEVICE');
  });
});

describe('noteExcerpt', () => {
  it('skips the title line and joins the rest', () => {
    expect(noteExcerpt({ title: 'T', body: 'Title\nsecond  line\nthird' })).toBe(
      'second line third',
    );
  });
  it('has no excerpt for a one-line note, since the title already shows it', () => {
    expect(noteExcerpt({ title: 'Only line', body: 'Only line' })).toBe('');
  });
  it('shows the full line when a one-line note title was shortened', () => {
    expect(noteExcerpt({ title: 'Only…', body: 'Only line here' })).toBe('Only line here');
  });
  it('shortens long text with an ellipsis', () => {
    const result = noteExcerpt({ title: 'T', body: `Title\n${'a'.repeat(300)}` }, 20);
    expect(result).toHaveLength(20);
    expect(result.endsWith('…')).toBe(true);
  });
});

describe('formatNoteTime', () => {
  it('formats a valid ISO date as a time', () => {
    expect(formatNoteTime('2026-11-24T09:14:00', 'en-US')).toMatch(/9:14\s?AM/);
  });
  it('returns an empty string for invalid input', () => {
    expect(formatNoteTime('nope')).toBe('');
  });
});

describe('noteOcrBadge', () => {
  it('words on-device confidence as OCR', () => {
    expect(noteOcrBadge({ engine: 'on_device', confidence: 0.984 })).toBe('98.4% OCR');
  });
  it('never invents a percentage for cloud text', () => {
    expect(noteOcrBadge({ engine: 'cloud', confidence: null })).toBe('CLOUD TEXT');
  });
});

describe('formatCompactCount', () => {
  it('abbreviates thousands and millions', () => {
    expect(formatCompactCount(0)).toBe('0');
    expect(formatCompactCount(950)).toBe('950');
    expect(formatCompactCount(1000)).toBe('1K');
    expect(formatCompactCount(1400)).toBe('1.4K');
    expect(formatCompactCount(12_400)).toBe('12K');
    expect(formatCompactCount(1_400_000)).toBe('1.4M');
  });
});
