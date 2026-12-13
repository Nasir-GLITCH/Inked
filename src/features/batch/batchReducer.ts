import { countWords } from '@/features/ocr/confidence';
import {
  draftReducer,
  initialDraft,
  type DraftAction,
  type DraftState,
} from '@/features/editor/draftReducer';

/** One page of a capture session: its image, what the OCR engines found, and the user's edits. */
export type BatchPage = {
  id: string;
  imageUri: string;
  /** File name shown in the queue. */
  name: string;
  draft: DraftState;
  /** Index note typed for this page in the editor. */
  memo: string;
  /** Bumped on each cloud retry so the processor knows to start a new request. */
  cloudAttempt: number;
  /** The cloud request for the current attempt has been sent (not still waiting its turn). */
  cloudStarted: boolean;
};

export type BatchState = { pages: BatchPage[] };

export type NewBatchPage = { id: string; imageUri: string; name: string };

export type BatchAction =
  | { type: 'add'; pages: readonly NewBatchPage[] }
  | { type: 'remove'; id: string }
  | { type: 'move'; from: number; to: number }
  | { type: 'clear' }
  | { type: 'draft'; id: string; action: DraftAction }
  | { type: 'memo'; id: string; memo: string }
  | { type: 'cloudStarted'; id: string }
  | { type: 'retryCloud'; id: string };

export const initialBatch: BatchState = { pages: [] };

function updatePage(
  state: BatchState,
  id: string,
  change: (page: BatchPage) => BatchPage,
): BatchState {
  if (!state.pages.some((page) => page.id === id)) return state;
  return { pages: state.pages.map((page) => (page.id === id ? change(page) : page)) };
}

export function batchReducer(state: BatchState, action: BatchAction): BatchState {
  switch (action.type) {
    case 'add':
      return {
        pages: [
          ...state.pages,
          ...action.pages.map((page) => ({
            ...page,
            draft: initialDraft,
            memo: '',
            cloudAttempt: 0,
            cloudStarted: false,
          })),
        ],
      };
    case 'remove':
      return { pages: state.pages.filter((page) => page.id !== action.id) };
    case 'move': {
      const { from, to } = action;
      const last = state.pages.length - 1;
      if (from === to || from < 0 || to < 0 || from > last || to > last) return state;
      const pages = [...state.pages];
      const [moved] = pages.splice(from, 1);
      if (!moved) return state;
      pages.splice(to, 0, moved);
      return { pages };
    }
    case 'clear':
      return initialBatch;
    case 'draft':
      // Results can arrive after a page was removed; they are dropped.
      return updatePage(state, action.id, (page) => ({
        ...page,
        draft: draftReducer(page.draft, action.action),
      }));
    case 'memo':
      return updatePage(state, action.id, (page) => ({ ...page, memo: action.memo }));
    case 'cloudStarted':
      return updatePage(state, action.id, (page) => ({ ...page, cloudStarted: true }));
    case 'retryCloud':
      return updatePage(state, action.id, (page) => ({
        ...page,
        draft: draftReducer(page.draft, { type: 'cloudRetry' }),
        cloudAttempt: page.cloudAttempt + 1,
        cloudStarted: false,
      }));
  }
}

export type PageStatus = 'queued' | 'reading' | 'extracted' | 'no_text';

/**
 * Where a page is in the queue. "queued" means the cloud reading is waiting for its turn;
 * "no_text" means both engines finished without finding any text.
 */
export function pageStatus(page: BatchPage): PageStatus {
  const { onDevice, cloud, text } = page.draft;
  const settled = onDevice.status !== 'running' && cloud.status !== 'running';
  if (settled) return text.trim() === '' ? 'no_text' : 'extracted';
  if (onDevice.status !== 'running' && !page.cloudStarted) return 'queued';
  return 'reading';
}

export function pageWordCount(page: BatchPage): number {
  return countWords(page.draft.text);
}

export type BatchProgress = {
  total: number;
  /** Pages whose reading has finished (with or without text). */
  finished: number;
  /** 0 to 100, whole number. */
  percent: number;
};

export function batchProgress(pages: readonly BatchPage[]): BatchProgress {
  const finished = pages.filter((page) => {
    const status = pageStatus(page);
    return status === 'extracted' || status === 'no_text';
  }).length;
  const total = pages.length;
  return { total, finished, percent: total === 0 ? 0 : Math.round((finished / total) * 100) };
}

/** Pages one note can hold. Keeps memory, upload time and cloud use bounded. */
export const MAX_BATCH_PAGES = 20;
