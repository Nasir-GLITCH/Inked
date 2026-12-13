import { createStickyRepository } from '@/db/stickyRepository';
import { createCategoryRepository } from '@/db/categoryRepository';
import { createNoteRepository } from '@/db/noteRepository';
import type { Repositories } from '@/db/DatabaseProvider';
import type { FilingDraft } from '@/features/editor/FilingDraftProvider';
import { createTestDatabase } from '@/test/testDatabase';

import { saveFailureMessage, saveNote } from './saveNote';

const mockPersist = jest.fn();
const mockRemove = jest.fn();

jest.mock('@/features/capture/pageImageStorage', () => ({
  persistPageImage: (...args: unknown[]) => mockPersist(...args),
  removePageImage: (...args: unknown[]) => mockRemove(...args),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'generated-id' }));

const draft: FilingDraft = {
  pages: [
    { imageUri: 'file:///cache/scan.jpg', text: 'Filed text', engine: 'cloud', confidence: null },
  ],
  memo: 'a memo',
};

async function setup() {
  const db = await createTestDatabase();
  const categories = createCategoryRepository(db);
  const notes = createNoteRepository(db);
  const category = await categories.create({ name: 'Research' });
  const repositories: Repositories = {
    userId: 'user-1',
    notes,
    categories,
    stickies: createStickyRepository(db),
  };
  return { repositories, category, notes };
}

describe('saveNote', () => {
  beforeEach(() => {
    mockPersist.mockReset().mockResolvedValue('file:///docs/pages/user-1/generated-id.jpg');
    mockRemove.mockReset();
  });

  it('copies the image, then saves the note under the same id', async () => {
    const { repositories, category, notes } = await setup();

    const result = await saveNote(repositories, draft, {
      categoryId: category.id,
      tags: ['#Books'],
      pinned: true,
    });

    expect(mockPersist).toHaveBeenCalledWith('user-1', 'generated-id', 0, 'file:///cache/scan.jpg');
    expect(result).toMatchObject({
      ok: true,
      note: {
        id: 'generated-id',
        imageUri: 'file:///docs/pages/user-1/generated-id.jpg',
        tags: ['books'],
        pinned: true,
        engine: 'cloud',
      },
    });
    expect(await notes.list()).toHaveLength(1);
  });

  it('uses the id it is given instead of generating one', async () => {
    const { repositories, category } = await setup();

    const result = await saveNote(repositories, draft, {
      id: 'chosen-id',
      categoryId: category.id,
      tags: [],
      pinned: false,
    });

    expect(mockPersist).toHaveBeenCalledWith('user-1', 'chosen-id', 0, 'file:///cache/scan.jpg');
    expect(result).toMatchObject({ ok: true, note: { id: 'chosen-id' } });
  });

  it('saves nothing when the image cannot be copied', async () => {
    const { repositories, category, notes } = await setup();
    mockPersist.mockRejectedValue(new Error('disk full'));

    await expect(
      saveNote(repositories, draft, { categoryId: category.id, tags: [], pinned: false }),
    ).resolves.toEqual({ ok: false, failure: 'image_failed' });
    expect(await notes.list()).toHaveLength(0);
  });

  it('removes the copied image when the note cannot be saved', async () => {
    const { repositories } = await setup();

    const result = await saveNote(repositories, draft, {
      categoryId: 'missing',
      tags: [],
      pinned: false,
    });

    expect(result).toEqual({ ok: false, failure: 'unknown_category' });
    expect(mockRemove).toHaveBeenCalledWith('file:///docs/pages/user-1/generated-id.jpg');
  });

  it('saves every page of a multi-page draft as one note', async () => {
    const { repositories, category } = await setup();
    mockPersist.mockImplementation(
      async (_user: string, id: string, index: number) => `file:///docs/${id}-${index + 1}.jpg`,
    );
    const multi: FilingDraft = {
      memo: '',
      pages: [
        { imageUri: 'file:///a.jpg', text: 'First page', engine: 'on_device', confidence: 0.9 },
        { imageUri: 'file:///b.jpg', text: 'Second page', engine: 'cloud', confidence: null },
      ],
    };

    const result = await saveNote(repositories, multi, {
      categoryId: category.id,
      tags: [],
      pinned: false,
    });

    expect(result.ok && result.note.body).toBe('First page\n\nSecond page');
    expect(result.ok && result.note.engine).toBe('cloud');
    expect(result.ok && result.note.imageUri).toBe('file:///docs/generated-id-1.jpg');
    expect(result.ok && result.note.pages.map((page) => page.imageUri)).toEqual([
      'file:///docs/generated-id-1.jpg',
      'file:///docs/generated-id-2.jpg',
    ]);
  });

  it('removes already-copied images when a later page cannot be copied', async () => {
    const { repositories, category } = await setup();
    mockPersist.mockResolvedValueOnce('file:///docs/one.jpg').mockRejectedValueOnce(new Error('x'));
    const multi: FilingDraft = {
      memo: '',
      pages: [
        { imageUri: 'file:///a.jpg', text: 'A', engine: 'cloud', confidence: null },
        { imageUri: 'file:///b.jpg', text: 'B', engine: 'cloud', confidence: null },
      ],
    };

    const result = await saveNote(repositories, multi, {
      categoryId: category.id,
      tags: [],
      pinned: false,
    });

    expect(result).toEqual({ ok: false, failure: 'image_failed' });
    expect(mockRemove).toHaveBeenCalledWith('file:///docs/one.jpg');
  });

  it('has a message for every failure', () => {
    for (const failure of ['unknown_category', 'empty_text', 'image_failed', 'failed'] as const) {
      expect(saveFailureMessage(failure)).not.toBe('');
    }
  });
});
