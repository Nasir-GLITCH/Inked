import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';

import { recognizeTextInCloud } from '@/features/ocr/cloudOcrService';
import { recognizeText } from '@/features/ocr/ocrService';

import { batchReducer, initialBatch, type BatchPage, type NewBatchPage } from './batchReducer';

/** Cloud requests running at the same time. Keeps a big batch from hitting rate limits. */
export const CLOUD_CONCURRENCY = 2;

type BatchContextValue = {
  pages: readonly BatchPage[];
  addImages: (uris: readonly string[]) => void;
  removePage: (id: string) => void;
  movePage: (from: number, to: number) => void;
  clear: () => void;
  editText: (id: string, text: string) => void;
  applyCloudText: (id: string) => void;
  retryCloud: (id: string) => void;
  setMemo: (id: string, memo: string) => void;
};

const BatchContext = createContext<BatchContextValue | undefined>(undefined);

function fileName(uri: string): string {
  const last = decodeURIComponent(uri.split('?')[0]?.split('/').pop() ?? '');
  return last === '' ? 'Page' : last;
}

/**
 * The pages of the current capture session, kept in memory until they are saved or
 * discarded. It also runs the reading: every added page is read on the device at once and in
 * the cloud a couple at a time, and the results are merged by the draft rules (an edit by
 * the user is never overwritten silently).
 */
export function BatchProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(batchReducer, initialBatch);
  const nextId = useRef(0);
  const startedOnDevice = useRef(new Set<string>());
  const startedCloud = useRef(new Set<string>());

  useEffect(() => {
    // Pages that were cleared must be allowed to start again if the ids are ever reused.
    if (state.pages.length === 0) {
      startedOnDevice.current.clear();
      startedCloud.current.clear();
      return;
    }

    for (const page of state.pages) {
      if (page.draft.onDevice.status === 'running' && !startedOnDevice.current.has(page.id)) {
        startedOnDevice.current.add(page.id);
        void recognizeText(page.imageUri).then((result) => {
          dispatch({
            type: 'draft',
            id: page.id,
            action: result.ok
              ? { type: 'onDeviceDone', recognition: result.recognition }
              : { type: 'onDeviceFailed', code: result.code },
          });
        });
      }
    }

    let inFlight = state.pages.filter(
      (page) =>
        page.draft.cloud.status === 'running' &&
        startedCloud.current.has(`${page.id}:${page.cloudAttempt}`),
    ).length;
    for (const page of state.pages) {
      const key = `${page.id}:${page.cloudAttempt}`;
      if (page.draft.cloud.status !== 'running' || startedCloud.current.has(key)) continue;
      if (inFlight >= CLOUD_CONCURRENCY) break;
      startedCloud.current.add(key);
      inFlight += 1;
      dispatch({ type: 'cloudStarted', id: page.id });
      void recognizeTextInCloud(page.imageUri).then((result) => {
        dispatch({
          type: 'draft',
          id: page.id,
          action: result.ok
            ? { type: 'cloudDone', text: result.text, model: result.model }
            : { type: 'cloudFailed', code: result.code },
        });
      });
    }
  }, [state.pages]);

  const addImages = useCallback((uris: readonly string[]) => {
    const pages: NewBatchPage[] = uris.map((imageUri) => ({
      id: `page-${++nextId.current}`,
      imageUri,
      name: fileName(imageUri),
    }));
    dispatch({ type: 'add', pages });
  }, []);

  const value = useMemo<BatchContextValue>(
    () => ({
      pages: state.pages,
      addImages,
      removePage: (id) => dispatch({ type: 'remove', id }),
      movePage: (from, to) => dispatch({ type: 'move', from, to }),
      clear: () => dispatch({ type: 'clear' }),
      editText: (id, text) => dispatch({ type: 'draft', id, action: { type: 'edit', text } }),
      applyCloudText: (id) => dispatch({ type: 'draft', id, action: { type: 'useCloudText' } }),
      retryCloud: (id) => dispatch({ type: 'retryCloud', id }),
      setMemo: (id, memo) => dispatch({ type: 'memo', id, memo }),
    }),
    [state.pages, addImages],
  );

  return <BatchContext.Provider value={value}>{children}</BatchContext.Provider>;
}

export function useBatch(): BatchContextValue {
  const context = useContext(BatchContext);
  if (!context) throw new Error('useBatch must be used inside BatchProvider');
  return context;
}
