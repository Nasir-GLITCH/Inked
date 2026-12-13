import { createStickyRepository } from '@/db/stickyRepository';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { createCategoryRepository } from '@/db/categoryRepository';
import type { DatabaseState } from '@/db/DatabaseProvider';
import { createNoteRepository } from '@/db/noteRepository';
import { NotesScreen } from '@/features/notes/NotesScreen';
import { createTestDatabase } from '@/test/testDatabase';

const mockNavigate = jest.fn();
const mockPush = jest.fn();
let mockDatabase: DatabaseState;

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, push: mockPush }),
  useFocusEffect: (effect: () => void) => {
    // Stand-in for the real hook: run the effect once on mount.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot reference imports
    require('react').useEffect(effect, [effect]);
  },
}));
jest.mock('@/db/DatabaseProvider', () => ({ useDatabase: () => mockDatabase }));
jest.mock('@/features/profile/ProfileButton', () => ({ ProfileButton: () => null }));
jest.mock('@/features/profile/useProfile', () => ({
  useProfile: () => ({ state: { status: 'ready', profile: { displayName: 'A', plan: 'free' } } }),
}));
jest.mock('@/features/capture/pageImageStorage', () => ({ removePageImage: jest.fn() }));

async function setup() {
  const db = await createTestDatabase();
  let counter = 0;
  const newId = () => `id-${++counter}`;
  const categories = createCategoryRepository(db, () => new Date(), newId);
  const notes = createNoteRepository(db, () => new Date(), newId);
  mockDatabase = {
    status: 'ready',
    repositories: { userId: 'u1', notes, categories, stickies: createStickyRepository(db) },
  };
  return { categories, notes };
}

const base = { engine: 'cloud', confidence: null, imageUri: null } as const;

describe('NotesScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockPush.mockClear();
  });

  it('shows a header and the empty state when there are no notes', async () => {
    await setup();
    await render(<NotesScreen />);

    expect(await screen.findByText('INKED')).toBeOnTheScreen();
    expect(await screen.findByText('No notes yet')).toBeOnTheScreen();
  });

  it('sends the user to Capture from the empty state', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<NotesScreen />);

    await user.press(await screen.findByRole('button', { name: 'Scan a page' }));

    expect(mockNavigate).toHaveBeenCalledWith('/capture');
  });

  it('shows the top bar with the brand, plan and subtitle', async () => {
    await setup();
    await render(<NotesScreen />);
    expect(await screen.findByText('INKED')).toBeOnTheScreen();
    expect(screen.getByText('FREE')).toBeOnTheScreen();
    expect(screen.getByText('Knowledge & Synthesis')).toBeOnTheScreen();
  });

  it('reads the newest note in a card with category, title, badge and text', async () => {
    const { categories, notes } = await setup();
    const research = await categories.create({ name: 'Research' });
    await notes.create({
      ...base,
      categoryId: research.id,
      body: 'Field notes\nTide tables were off',
      memo: 'shelf 3',
    });
    await render(<NotesScreen />);

    expect(await screen.findByRole('header', { name: 'Field notes' })).toBeOnTheScreen();
    expect(screen.getByText(/Tide tables were off/)).toBeOnTheScreen();
    expect(screen.getByText('CLOUD TEXT')).toBeOnTheScreen();
    expect(screen.getByText('shelf 3')).toBeOnTheScreen();
    expect(screen.getByText('Notebook: All Notes')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'All (1)' })).toBeOnTheScreen();
  });

  it('moves between notes with Prev and Next', async () => {
    const { categories, notes } = await setup();
    const c = await categories.create({ name: 'Research' });
    await notes.create({ ...base, categoryId: c.id, body: 'Older note' });
    await notes.create({ ...base, categoryId: c.id, body: 'Newer note' });
    const user = userEvent.setup();
    await render(<NotesScreen />);

    expect(await screen.findByText('Note 1 of 2')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous note' })).toBeDisabled();
    await user.press(screen.getByRole('button', { name: 'Next note' }));

    expect(await screen.findByText('Note 2 of 2')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next note' })).toBeDisabled();
  });

  it('filters by category chip and by the notebook list', async () => {
    const { categories, notes } = await setup();
    const a = await categories.create({ name: 'Research' });
    const b = await categories.create({ name: 'Journal' });
    await notes.create({ ...base, categoryId: a.id, body: 'Alpha note' });
    await notes.create({ ...base, categoryId: b.id, body: 'Beta note' });
    const user = userEvent.setup();
    await render(<NotesScreen />);

    await user.press(await screen.findByRole('tab', { name: 'Journal (1)' }));
    expect(await screen.findByRole('header', { name: 'Beta note' })).toBeOnTheScreen();
    expect(screen.getByText('Notebook: Journal')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Choose notebook' }));
    await user.press(await screen.findByRole('radio', { name: 'Research, 1 notes' }));
    expect(await screen.findByRole('header', { name: 'Alpha note' })).toBeOnTheScreen();
  });

  it('deletes the shown note after the menu and a confirmation', async () => {
    const { categories, notes } = await setup();
    const c = await categories.create({ name: 'Research' });
    const saved = await notes.create({ ...base, categoryId: c.id, body: 'Delete me' });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    const user = userEvent.setup();
    await render(<NotesScreen />);

    await user.press(await screen.findByRole('button', { name: 'More actions' }));

    await waitFor(async () => expect(await notes.get(saved.id)).toBeNull());
    expect(await screen.findByText('No notes yet')).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('says plainly that search is not available yet', async () => {
    await setup();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const user = userEvent.setup();
    await render(<NotesScreen />);

    await user.press(await screen.findByRole('button', { name: 'Search' }));

    expect(alert).toHaveBeenCalledWith('Coming soon', 'Search is not available yet.');
    alert.mockRestore();
  });

  it('opens the scanner from the floating button', async () => {
    const { categories, notes } = await setup();
    const c = await categories.create({ name: 'Research' });
    await notes.create({ ...base, categoryId: c.id, body: 'A note' });
    const user = userEvent.setup();
    await render(<NotesScreen />);

    await user.press(await screen.findByRole('button', { name: 'Scan or capture' }));

    expect(mockNavigate).toHaveBeenCalledWith('/capture');
  });

  it('offers a retry when the database failed to open', async () => {
    mockDatabase = { status: 'error' };
    await render(<NotesScreen />);

    expect(await screen.findByText('Notes could not be loaded')).toBeOnTheScreen();
  });
});
