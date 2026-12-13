import type { Repositories } from '@/db/DatabaseProvider';
import type { Note } from '@/db/noteRepository';
import { removePageImage } from '@/features/capture/pageImageStorage';

/**
 * Deletes a note and then its page images. Returns false if the note could not be deleted.
 * A leftover image file is only wasted space, so a failure to remove it is not an error.
 */
export async function deleteNote(repositories: Repositories, note: Note): Promise<boolean> {
  try {
    await repositories.notes.remove(note.id);
  } catch {
    return false;
  }
  const uris = new Set([...note.pages.map((page) => page.imageUri), note.imageUri]);
  for (const uri of uris) if (uri) removePageImage(uri);
  return true;
}
