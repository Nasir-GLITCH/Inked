import { createStickyRepository } from '@/db/stickyRepository';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { createCategoryRepository } from '@/db/categoryRepository';
import type { DatabaseState } from '@/db/DatabaseProvider';
import { createNoteRepository } from '@/db/noteRepository';
import type { FilingDraft } from '@/features/editor/FilingDraftProvider';
import { createTestDatabase } from '@/test/testDatabase';

import { FilingScreen } from './FilingScreen';

const mockBack = jest.fn();
const mockDismissTo = jest.fn();
const mockSetDraft = jest.fn();
const mockSave = jest.fn();
let mockDraft: FilingDraft | null;
let mockDatabase: DatabaseState;

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, dismissTo: mockDismissTo }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'ab12cd34-0000-4000-8000-000000000000' }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@/db/DatabaseProvider', () => ({ useDatabase: () => mockDatabase }));
jest.mock('@/features/editor/FilingDraftProvider', () => ({
  useFilingDraft: () => ({ draft: mockDraft, setDraft: mockSetDraft }),
}));
jest.mock('@/features/batch/BatchProvider', () => ({
  useBatch: () => ({ clear: mockClearBatch }),
}));
jest.mock('@/features/profile/ProfileButton', () => ({ ProfileButton: () => null }));
jest.mock('@/features/profile/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' } }),
}));
jest.mock('./saveNote', () => ({
  ...jest.requireActual('./saveNote'),
  saveNote: (...args: unknown[]) => mockSave(...args),
}));

const cloudDraft: FilingDraft = {
  pages: [
    {
      imageUri: 'file:///cache/scan.jpg',
      text: 'Hello filed world',
      engine: 'cloud' as const,
      confidence: null,
    },
  ],
  memo: '',
};
const mockClearBatch = jest.fn();

async function setup(
  draft: FilingDraft | null = cloudDraft,
  seed: { name: string; subtitle?: string }[] = [{ name: 'Research', subtitle: 'Empirical data' }],
) {
  const db = await createTestDatabase();
  let counter = 0;
  const newId = () => `id-${++counter}`;
  const categories = createCategoryRepository(db, () => new Date(), newId);
  const notes = createNoteRepository(db, () => new Date(), newId);
  for (const category of seed) await categories.create(category);
  mockDatabase = {
    status: 'ready',
    repositories: { userId: 'u1', notes, categories, stickies: createStickyRepository(db) },
  };
  mockDraft = draft;
}

describe('FilingScreen', () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockDismissTo.mockClear();
    mockSetDraft.mockClear();
    mockSave.mockReset().mockResolvedValue({ ok: true, note: { id: 'n1' } });
  });

  it('shows an empty state when there is no draft', async () => {
    await setup(null);
    await render(<FilingScreen />);
    expect(screen.getByText('Nothing to file')).toBeOnTheScreen();
  });

  it('shows the step bar with the archive id the note will be saved under', async () => {
    await setup();
    await render(<FilingScreen />);
    expect(screen.getByText('Step 2 of 2 • Filing & Taxonomy')).toBeOnTheScreen();
    expect(screen.getByText('ARCHIVE_ID #AB1-2')).toBeOnTheScreen();
    expect(screen.getByText('INKED')).toBeOnTheScreen();
  });

  it('shows the excerpt in quotes with counts and the cloud badge, without a percentage', async () => {
    await setup();
    await render(<FilingScreen />);
    expect(screen.getByText('“Hello filed world”')).toBeOnTheScreen();
    expect(screen.getByText('3 words  •  17 chars')).toBeOnTheScreen();
    expect(screen.getByText('CLOUD TEXT')).toBeOnTheScreen();
  });

  it('shows the real confidence for on-device text', async () => {
    await setup({
      ...cloudDraft,
      pages: [{ imageUri: 'file:///a.jpg', text: 'Hello', engine: 'on_device', confidence: 0.838 }],
    });
    await render(<FilingScreen />);
    expect(screen.getByText('CONFIDENCE: 83.8%')).toBeOnTheScreen();
  });

  it('lists each category with its description and note count', async () => {
    await setup();
    await render(<FilingScreen />);
    expect(await screen.findByRole('radio', { name: 'Research, 0 notes' })).toBeOnTheScreen();
    expect(screen.getByText('Empirical data')).toBeOnTheScreen();
    expect(screen.getByText('0 notes')).toBeOnTheScreen();
  });

  it('keeps both Save buttons disabled until a category is chosen', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<FilingScreen />);

    expect(await screen.findByRole('button', { name: 'Save & Index Note' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save note' })).toBeDisabled();

    await user.press(await screen.findByRole('radio', { name: 'Research, 0 notes' }));
    expect(screen.getByRole('button', { name: 'Save & Index Note' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save note' })).toBeEnabled();
  });

  it('saves with the id, category, tags and pin, then leaves the flow', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<FilingScreen />);

    await user.press(await screen.findByRole('radio', { name: 'Research, 0 notes' }));
    await user.type(screen.getByLabelText('Add a tag'), 'Books', { submitEditing: true });
    await user.press(screen.getByRole('checkbox', { name: 'Pin to Home Screen container' }));
    await user.press(screen.getByRole('button', { name: 'Save & Index Note' }));

    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/'));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1' }),
      cloudDraft,
      expect.objectContaining({
        id: 'ab12cd34-0000-4000-8000-000000000000',
        tags: ['books'],
        pinned: true,
      }),
    );
    expect(mockSetDraft).toHaveBeenCalledWith(null);
    expect(mockClearBatch).toHaveBeenCalled();
  });

  it('combines the pages of a multi-page draft into one excerpt', async () => {
    await setup({
      memo: '',
      pages: [
        { imageUri: 'file:///a.jpg', text: 'First page text', engine: 'cloud', confidence: null },
        { imageUri: 'file:///b.jpg', text: 'Second page text', engine: 'cloud', confidence: null },
      ],
    });
    await render(<FilingScreen />);

    expect(await screen.findByText(/First page text Second page text/)).toBeOnTheScreen();
    expect(screen.getByText('2 pages • Stored on this phone')).toBeOnTheScreen();
    expect(screen.getByText(/6 words/)).toBeOnTheScreen();
  });

  it('saves from the top Save note button too', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<FilingScreen />);

    await user.press(await screen.findByRole('radio', { name: 'Research, 0 notes' }));
    await user.press(screen.getByRole('button', { name: 'Save note' }));

    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/'));
  });

  it('shows the failure and stays on the screen when saving fails', async () => {
    await setup();
    mockSave.mockResolvedValue({ ok: false, failure: 'image_failed' });
    const user = userEvent.setup();
    await render(<FilingScreen />);

    await user.press(await screen.findByRole('radio', { name: 'Research, 0 notes' }));
    await user.press(screen.getByRole('button', { name: 'Save & Index Note' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/page image could not be saved/i);
    expect(mockDismissTo).not.toHaveBeenCalled();
    expect(mockSetDraft).not.toHaveBeenCalled();
  });

  it('creates a category with a description inline and selects it', async () => {
    await setup(cloudDraft, []);
    const user = userEvent.setup();
    await render(<FilingScreen />);

    expect(await screen.findByText(/no categories yet/i)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Create new category' }));
    await user.type(screen.getByLabelText('New category name'), 'Journal');
    await user.type(screen.getByLabelText('New category description'), 'Daily reflections');
    await user.press(screen.getByRole('button', { name: 'Create' }));

    const option = await screen.findByRole('radio', { name: 'Journal, 0 notes' });
    expect(option).toBeChecked();
    expect(screen.getByText('Daily reflections')).toBeOnTheScreen();
  });

  it('explains a duplicate category name', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<FilingScreen />);

    await user.press(await screen.findByRole('button', { name: 'Create new category' }));
    await user.type(screen.getByLabelText('New category name'), 'research');
    await user.press(screen.getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already have a category/i);
  });

  it('counts applied tags and removes one when it is pressed', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<FilingScreen />);

    expect(screen.getByText('0 applied')).toBeOnTheScreen();
    await user.type(screen.getByLabelText('Add a tag'), 'alpha', { submitEditing: true });
    expect(screen.getByText('1 applied')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Remove tag alpha' }));

    expect(screen.queryByRole('button', { name: 'Remove tag alpha' })).not.toBeOnTheScreen();
    expect(screen.getByText('0 applied')).toBeOnTheScreen();
  });

  it('shows the AI summary option as not available yet', async () => {
    await setup();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const user = userEvent.setup();
    await render(<FilingScreen />);

    expect(screen.getByText('Soon')).toBeOnTheScreen();
    await user.press(
      screen.getByRole('checkbox', { name: 'Auto-generate AI executive summary upon save' }),
    );

    expect(alert).toHaveBeenCalledWith('Coming soon', 'AI summaries is not available yet.');
    alert.mockRestore();
  });

  it('goes back to the editor with Back to edit', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<FilingScreen />);
    await user.press(screen.getByRole('button', { name: 'Back to edit' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('pins via the preference card state', async () => {
    await setup();
    await render(<FilingScreen />);
    const pin = screen.getByRole('checkbox', { name: 'Pin to Home Screen container' });
    expect(pin).not.toBeChecked();
    await fireEvent.press(pin);
    expect(screen.getByRole('checkbox', { name: 'Pin to Home Screen container' })).toBeChecked();
  });
});
