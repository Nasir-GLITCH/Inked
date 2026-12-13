import { useRef, useState } from 'react';

import { scanFailureMessage, type ScanResult } from '@/features/capture/documentScanner';

import { useBatch } from './BatchProvider';
import { MAX_BATCH_PAGES } from './batchReducer';

type PageSource = (maxPages: number) => Promise<ScanResult>;

/**
 * Adds pages to the batch from a source (the scanner or the photo picker). Ignores taps
 * while a source is already open, respects the page limit, and reports problems as a notice.
 */
export function useAddPages() {
  const { pages, addImages } = useBatch();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);

  /** Resolves true when at least one page was added. */
  async function addFrom(source: PageSource): Promise<boolean> {
    if (inFlight.current) return false;
    const room = MAX_BATCH_PAGES - pages.length;
    if (room <= 0) {
      setNotice(`A note can hold up to ${MAX_BATCH_PAGES} pages.`);
      return false;
    }
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const result = await source(room);
      if (result.status === 'error') {
        setNotice(scanFailureMessage(result.code));
        return false;
      }
      if (result.status !== 'success') return false;
      const uris = result.imageUris.slice(0, room);
      addImages(uris);
      if (uris.length < result.imageUris.length) {
        setNotice(
          `Only the first ${uris.length} pages were added: the limit is ${MAX_BATCH_PAGES}.`,
        );
      }
      return uris.length > 0;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return { addFrom, busy, notice };
}
