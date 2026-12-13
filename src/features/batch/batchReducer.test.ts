import {
  batchProgress,
  batchReducer,
  initialBatch,
  pageStatus,
  pageWordCount,
  type BatchState,
} from './batchReducer';

const recognition = {
  text: 'two words',
  imageWidth: 10,
  imageHeight: 10,
  durationMs: 1,
  blocks: [],
};

function withPages(ids: string[]): BatchState {
  return batchReducer(initialBatch, {
    type: 'add',
    pages: ids.map((id) => ({ id, imageUri: `file:///${id}.jpg`, name: `${id}.jpg` })),
  });
}

describe('batchReducer', () => {
  it('adds pages after the existing ones, each starting unread', () => {
    const state = batchReducer(withPages(['a']), {
      type: 'add',
      pages: [{ id: 'b', imageUri: 'file:///b.jpg', name: 'b.jpg' }],
    });
    expect(state.pages.map((p) => p.id)).toEqual(['a', 'b']);
    expect(state.pages[1]?.draft.onDevice.status).toBe('running');
    expect(state.pages[1]?.cloudStarted).toBe(false);
  });

  it('removes and clears pages', () => {
    const state = batchReducer(withPages(['a', 'b']), { type: 'remove', id: 'a' });
    expect(state.pages.map((p) => p.id)).toEqual(['b']);
    expect(batchReducer(state, { type: 'clear' }).pages).toEqual([]);
  });

  it('moves a page to a new position and ignores impossible moves', () => {
    const state = withPages(['a', 'b', 'c']);
    expect(batchReducer(state, { type: 'move', from: 0, to: 2 }).pages.map((p) => p.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(batchReducer(state, { type: 'move', from: 2, to: 0 }).pages.map((p) => p.id)).toEqual([
      'c',
      'a',
      'b',
    ]);
    expect(batchReducer(state, { type: 'move', from: 0, to: 9 })).toBe(state);
    expect(batchReducer(state, { type: 'move', from: 1, to: 1 })).toBe(state);
  });

  it('applies draft results to the right page and keeps edits over late cloud text', () => {
    let state = withPages(['a', 'b']);
    state = batchReducer(state, {
      type: 'draft',
      id: 'b',
      action: { type: 'onDeviceDone', recognition },
    });
    state = batchReducer(state, { type: 'draft', id: 'b', action: { type: 'edit', text: 'mine' } });
    state = batchReducer(state, {
      type: 'draft',
      id: 'b',
      action: { type: 'cloudDone', text: 'cloud words', model: 'm' },
    });

    expect(state.pages[0]?.draft.text).toBe('');
    expect(state.pages[1]?.draft.text).toBe('mine');
    expect(state.pages[1]?.draft.cloudOffered).toBe(true);
  });

  it('drops results for a page that was removed', () => {
    const state = withPages(['a']);
    const next = batchReducer(state, {
      type: 'draft',
      id: 'gone',
      action: { type: 'onDeviceDone', recognition },
    });
    expect(next).toBe(state);
  });

  it('starts a new cloud attempt on retry', () => {
    let state = withPages(['a']);
    state = batchReducer(state, { type: 'cloudStarted', id: 'a' });
    state = batchReducer(state, {
      type: 'draft',
      id: 'a',
      action: { type: 'cloudFailed', code: 'busy' },
    });
    state = batchReducer(state, { type: 'retryCloud', id: 'a' });
    expect(state.pages[0]).toMatchObject({ cloudAttempt: 1, cloudStarted: false });
    expect(state.pages[0]?.draft.cloud.status).toBe('running');
  });

  it('stores a memo per page', () => {
    const state = batchReducer(withPages(['a', 'b']), { type: 'memo', id: 'a', memo: 'shelf 3' });
    expect(state.pages.map((p) => p.memo)).toEqual(['shelf 3', '']);
  });
});

describe('pageStatus and batchProgress', () => {
  it('walks a page from reading, to queued for the cloud, to extracted', () => {
    let state = withPages(['a']);
    expect(pageStatus(state.pages[0]!)).toBe('reading');

    state = batchReducer(state, {
      type: 'draft',
      id: 'a',
      action: { type: 'onDeviceDone', recognition },
    });
    expect(pageStatus(state.pages[0]!)).toBe('queued');
    expect(pageWordCount(state.pages[0]!)).toBe(2);

    state = batchReducer(state, { type: 'cloudStarted', id: 'a' });
    expect(pageStatus(state.pages[0]!)).toBe('reading');

    state = batchReducer(state, {
      type: 'draft',
      id: 'a',
      action: { type: 'cloudDone', text: 'better text here', model: 'm' },
    });
    expect(pageStatus(state.pages[0]!)).toBe('extracted');
  });

  it('reports no_text when both engines finish empty', () => {
    let state = withPages(['a']);
    state = batchReducer(state, {
      type: 'draft',
      id: 'a',
      action: { type: 'onDeviceFailed', code: 'recognition_failed' },
    });
    state = batchReducer(state, {
      type: 'draft',
      id: 'a',
      action: { type: 'cloudFailed', code: 'busy' },
    });
    expect(pageStatus(state.pages[0]!)).toBe('no_text');
  });

  it('computes progress as finished pages over all pages', () => {
    let state = withPages(['a', 'b', 'c', 'd']);
    for (const id of ['a', 'b']) {
      state = batchReducer(state, {
        type: 'draft',
        id,
        action: { type: 'onDeviceDone', recognition },
      });
      state = batchReducer(state, {
        type: 'draft',
        id,
        action: { type: 'cloudFailed', code: 'busy' },
      });
    }
    expect(batchProgress(state.pages)).toEqual({ total: 4, finished: 2, percent: 50 });
    expect(batchProgress([])).toEqual({ total: 0, finished: 0, percent: 0 });
  });
});
