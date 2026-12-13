import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { DraftEngine } from './draftReducer';

/** One proofread page of a draft. */
export type FilingDraftPage = {
  imageUri: string;
  text: string;
  engine: DraftEngine;
  /** 0 to 1, only for on-device text. */
  confidence: number | null;
};

/** The proofread pages waiting to be filed (given a category and tags) and saved as one note. */
export type FilingDraft = {
  /** In reading order; at least one. */
  pages: FilingDraftPage[];
  memo: string;
};

type FilingDraftContextValue = {
  draft: FilingDraft | null;
  setDraft: (draft: FilingDraft | null) => void;
};

const FilingDraftContext = createContext<FilingDraftContextValue | undefined>(undefined);

/**
 * Carries the confirmed text from the Transcription Editor to the Filing screen.
 * Kept in memory only: it is cleared after saving or discarding.
 */
export function FilingDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<FilingDraft | null>(null);
  const value = useMemo(() => ({ draft, setDraft }), [draft]);
  return <FilingDraftContext.Provider value={value}>{children}</FilingDraftContext.Provider>;
}

export function useFilingDraft(): FilingDraftContextValue {
  const context = useContext(FilingDraftContext);
  if (!context) throw new Error('useFilingDraft must be used inside FilingDraftProvider');
  return context;
}
