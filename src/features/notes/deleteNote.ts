import type { Repositories } from '@/db/DatabaseProvider';
import type { Note } from '@/db/noteRepository';
import { removePageImage } from '@/features/capture/pageImageStorage';

/**
 * Deletes a note and then its page image. Returns false if the note could not be deleted.
 * A leftover image file is only wasted space, so a failure to remove it is not an error.
 */
export async function deleteNote(repositories: Repositories, note: Note): Promise<boolean> {
  try {
    await repositories.notes.remove(note.id);
  } catch {
    return false;
  }
  if (note.imageUri) removePageImage(note.imageUri);
  return true;
}
