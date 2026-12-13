import type { DraftEngine } from './draftReducer';
import type { FilingDraft } from './FilingDraftProvider';

/** The note body: the text of each page in order, separated by a blank line. */
export function draftText(draft: FilingDraft): string {
  return draft.pages
    .map((page) => page.text.trim())
    .filter((text) => text !== '')
    .join('\n\n');
}

/** Cloud as soon as any page was read in the cloud; otherwise on-device. */
export function draftEngine(draft: FilingDraft): DraftEngine {
  return draft.pages.some((page) => page.engine === 'cloud') ? 'cloud' : 'on_device';
}

/**
 * Average confidence of the on-device pages, weighted by text length. Null when the note
 * contains cloud text (which has no score) or no page has a score.
 */
export function draftConfidence(draft: FilingDraft): number | null {
  if (draftEngine(draft) === 'cloud') return null;
  let weight = 0;
  let total = 0;
  for (const page of draft.pages) {
    if (page.confidence === null) continue;
    const length = Math.max(page.text.trim().length, 1);
    weight += length;
    total += page.confidence * length;
  }
  return weight === 0 ? null : total / weight;
}
