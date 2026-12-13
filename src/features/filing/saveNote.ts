import { randomUUID } from 'expo-crypto';

import { NoteError, type Note } from '@/db/noteRepository';
import type { Repositories } from '@/db/DatabaseProvider';
import { persistPageImage, removePageImage } from '@/features/capture/pageImageStorage';
import { draftConfidence, draftEngine, draftText } from '@/features/editor/filingDraft';
import type { FilingDraft } from '@/features/editor/FilingDraftProvider';

export type SaveFailure = 'unknown_category' | 'empty_text' | 'image_failed' | 'failed';

export type SaveResult = { ok: true; note: Note } | { ok: false; failure: SaveFailure };

export type SaveOptions = {
  /** Id to save the note under. The Filing screen shows it as the archive id. */
  id?: string;
  categoryId: string;
  tags: readonly string[];
  pinned: boolean;
};

/**
 * Saves a filed page: copies its page images into app storage, then writes the note. If the
 * database write fails, the copied image is removed again so nothing is left behind.
 * Never throws.
 */
export async function saveNote(
  repositories: Repositories,
  draft: FilingDraft,
  options: SaveOptions,
): Promise<SaveResult> {
  const id = options.id ?? randomUUID();

  const storedUris: string[] = [];
  try {
    for (const [index, page] of draft.pages.entries()) {
      storedUris.push(await persistPageImage(repositories.userId, id, index, page.imageUri));
    }
  } catch {
    for (const uri of storedUris) removePageImage(uri);
    return { ok: false, failure: 'image_failed' };
  }

  try {
    const note = await repositories.notes.create({
      id,
      categoryId: options.categoryId,
      body: draftText(draft),
      memo: draft.memo,
      engine: draftEngine(draft),
      confidence: draftConfidence(draft),
      imageUri: storedUris[0] ?? null,
      pages: draft.pages.map((page, index) => ({
        imageUri: storedUris[index] ?? page.imageUri,
        text: page.text.trim(),
        engine: page.engine,
        confidence: page.confidence,
      })),
      pinned: options.pinned,
      tags: options.tags,
    });
    return { ok: true, note };
  } catch (error) {
    for (const uri of storedUris) removePageImage(uri);
    if (error instanceof NoteError) {
      return { ok: false, failure: error.code === 'empty_body' ? 'empty_text' : error.code };
    }
    return { ok: false, failure: 'failed' };
  }
}

const SAVE_MESSAGES: Record<SaveFailure, string> = {
  unknown_category: 'That category no longer exists. Choose another one.',
  empty_text: 'There is no text to save.',
  image_failed:
    'The page image could not be saved on this phone. Check your free storage and try again.',
  failed: 'The note could not be saved. Please try again.',
};

export function saveFailureMessage(failure: SaveFailure): string {
  return SAVE_MESSAGES[failure];
}
