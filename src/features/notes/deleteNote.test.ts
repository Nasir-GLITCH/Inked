import { createStickyRepository } from '@/db/stickyRepository';
import { createCategoryRepository } from '@/db/categoryRepository';
import type { Repositories } from '@/db/DatabaseProvider';
import { createNoteRepository } from '@/db/noteRepository';
import { createTestDatabase } from '@/test/testDatabase';

import { deleteNote } from './deleteNote';

const mockRemoveImage = jest.fn();
jest.mock('@/features/capture/pageImageStorage', () => ({
  removePageImage: (...args: unknown[]) => mockRemoveImage(...args),
}));

async function setup() {
  const db = await createTestDatabase();
  let n = 0;
  const newId = () => `id-${++n}`;
  const categories = createCategoryRepository(db, () => new Date(), newId);
  const notes = createNoteRepository(db, () => new Date(), newId);
  const category = await categories.create({ name: 'Research' });
  const note = await notes.create({
    categoryId: category.id,
    body: 'x',
    engine: 'cloud',
    confidence: null,
    imageUri: 'file:///img.jpg',
  });
  const repositories: Repositories = {
    userId: 'u',
    notes,
    categories,
    stickies: createStickyRepository(db),
  };
  return { repositories, note, notes };
}

describe('deleteNote', () => {
  beforeEach(() => mockRemoveImage.mockClear());

  it('removes the note and its image', async () => {
    const { repositories, note, notes } = await setup();
    await expect(deleteNote(repositories, note)).resolves.toBe(true);
    expect(await notes.get(note.id)).toBeNull();
    expect(mockRemoveImage).toHaveBeenCalledWith('file:///img.jpg');
  });

  it('removes the image of every page', async () => {
    const { repositories, notes } = await setup();
    const multi = await notes.create({
      categoryId: (await repositories.categories.list())[0]!.id,
      body: 'x',
      engine: 'cloud',
      confidence: null,
      imageUri: 'file:///p1.jpg',
      pages: [
        { imageUri: 'file:///p1.jpg', text: 'a', engine: 'cloud', confidence: null },
        { imageUri: 'file:///p2.jpg', text: 'b', engine: 'cloud', confidence: null },
      ],
    });
    await deleteNote(repositories, multi);
    expect(mockRemoveImage).toHaveBeenCalledWith('file:///p1.jpg');
    expect(mockRemoveImage).toHaveBeenCalledWith('file:///p2.jpg');
    expect(mockRemoveImage).toHaveBeenCalledTimes(2);
  });

  it('keeps the image when the note cannot be deleted', async () => {
    const { repositories, note } = await setup();
    const failing = {
      ...repositories,
      notes: { ...repositories.notes, remove: jest.fn().mockRejectedValue(new Error('locked')) },
    };
    await expect(deleteNote(failing, note)).resolves.toBe(false);
    expect(mockRemoveImage).not.toHaveBeenCalled();
  });
});
