import { draftConfidence, draftEngine, draftText } from './filingDraft';
import type { FilingDraft } from './FilingDraftProvider';

const page = (text: string, engine: 'on_device' | 'cloud', confidence: number | null) => ({
  imageUri: 'file:///p.jpg',
  text,
  engine,
  confidence,
});

describe('filing draft helpers', () => {
  it('joins page texts with a blank line and skips empty pages', () => {
    const draft: FilingDraft = {
      memo: '',
      pages: [
        page(' one ', 'on_device', 0.9),
        page('  ', 'on_device', 0.9),
        page('two', 'on_device', 0.9),
      ],
    };
    expect(draftText(draft)).toBe('one\n\ntwo');
  });

  it('is a cloud note if any page is cloud text, and then has no confidence', () => {
    const draft: FilingDraft = {
      memo: '',
      pages: [page('a', 'on_device', 0.9), page('b', 'cloud', null)],
    };
    expect(draftEngine(draft)).toBe('cloud');
    expect(draftConfidence(draft)).toBeNull();
  });

  it('weights on-device confidence by text length', () => {
    const draft: FilingDraft = {
      memo: '',
      pages: [page('aaaa', 'on_device', 1), page('bbbbbbbbbbbb', 'on_device', 0.5)],
    };
    expect(draftConfidence(draft)).toBeCloseTo((4 * 1 + 12 * 0.5) / 16);
  });

  it('has no confidence when no page has a score', () => {
    expect(draftConfidence({ memo: '', pages: [page('a', 'on_device', null)] })).toBeNull();
  });
});
