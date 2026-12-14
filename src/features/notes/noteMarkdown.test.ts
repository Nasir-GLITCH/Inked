import type { Note } from '@/db/noteRepository';

import { noteToMarkdown } from './noteMarkdown';

const base: Note = {
  id: 'n',
  categoryId: 'c',
  categoryName: 'Research "A"',
  title: 'Sea voyage',
  body: 'Ships and tides',
  memo: null,
  engine: 'cloud',
  confidence: null,
  wordCount: 3,
  charCount: 15,
  imageUri: null,
  pages: [],
  pinned: false,
  tags: ['sea', 'ships'],
  createdAt: '2026-01-02T03:04:05.000Z',
  updatedAt: '2026-01-02T03:04:05.000Z',
};

describe('noteToMarkdown', () => {
  it('writes front matter, a title and the text', () => {
    const md = noteToMarkdown(base);
    expect(md).toContain('title: "Sea voyage"');
    expect(md).toContain('collection: "Research \\"A\\""');
    expect(md).toContain('tags: ["sea", "ships"]');
    expect(md).toContain('# Sea voyage\n\nShips and tides');
    expect(md).not.toContain('## Page');
  });

  it('adds a heading per page for multi-page notes and the memo when present', () => {
    const md = noteToMarkdown({
      ...base,
      memo: 'from 1890 ed.',
      pages: [
        { position: 0, imageUri: 'a', text: 'First', engine: 'cloud', confidence: null },
        { position: 1, imageUri: 'b', text: 'Second', engine: 'cloud', confidence: null },
      ],
    });
    expect(md).toContain('## Page 1\n\nFirst');
    expect(md).toContain('## Page 2\n\nSecond');
    expect(md).toContain('Memo: from 1890 ed.');
  });
});
