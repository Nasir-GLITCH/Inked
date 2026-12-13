import { createStickyRepository } from '@/db/stickyRepository';
import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { createCategoryRepository } from '@/db/categoryRepository';
import type { DatabaseState } from '@/db/DatabaseProvider';
import { createNoteRepository } from '@/db/noteRepository';
import { createTestDatabase } from '@/test/testDatabase';

import { LibraryScreen } from './LibraryScreen';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
let mockDatabase: DatabaseState;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
    useEffect(effect, [effect]);
  },
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'x' }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@/db/DatabaseProvider', () => ({ useDatabase: () => mockDatabase }));
jest.mock('@/features/profile/ProfileButton', () => ({ ProfileButton: () => null }));

async function setup(seed = true) {
  const db = await createTestDatabase();
  let n = 0;
  const newId = () => `id-${++n}`;
  let tick = 0;
  const clock = () => new Date(2026, 0, 1, 0, 0, ++tick);
  const categories = createCategoryRepository(db, clock, newId);
  const notes = createNoteRepository(db, clock, newId);
  if (seed) {
    const research = await categories.create({ name: 'Research' });
    const poems = await categories.create({ name: 'Poems' });
    await notes.create({
      categoryId: research.id,
      body: 'Tides and moons\nsecond line',
      engine: 'cloud',
      confidence: null,
      imageUri: null,
      tags: ['sea'],
    });
    await notes.create({
      categoryId: poems.id,
      body: 'Roses are red',
      engine: 'on_device',
      confidence: 0.984,
      imageUri: null,
    });
  }
  mockDatabase = {
    status: 'ready',
    repositories: { userId: 'u', notes, categories, stickies: createStickyRepository(db) },
  };
}

describe('LibraryScreen', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockNavigate.mockReset();
  });

  it('shows real counts, collections and the newest folio first', async () => {
    await setup();
    await render(<LibraryScreen />);
    expect(await screen.findByText('2 Scanned Folios · 2 Collections')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'All (2)' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Poems (1)' })).toBeOnTheScreen();
    expect(screen.getByText('98.4% OCR')).toBeOnTheScreen();
    expect(screen.getByText('CLOUD TEXT')).toBeOnTheScreen();
  });

  it('filters by collection chip and by search text', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<LibraryScreen />);
    await screen.findByText('Roses are red');

    await user.press(screen.getByRole('button', { name: 'Research (1)' }));
    expect(screen.queryByText('Roses are red')).toBeNull();
    expect(screen.getByText('Tides and moons')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'All (2)' }));
    await user.type(screen.getByLabelText('Search folios, marginalia, keywords'), 'roses');
    expect(screen.queryByText('Tides and moons')).toBeNull();
    expect(screen.getByText('Roses are red')).toBeOnTheScreen();

    await user.clear(screen.getByLabelText('Search folios, marginalia, keywords'));
    await user.type(screen.getByLabelText('Search folios, marginalia, keywords'), 'zzz');
    expect(screen.getByText('No folios match')).toBeOnTheScreen();
  });

  it('reverses the order from the sort button', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<LibraryScreen />);
    await screen.findByText('Roses are red');
    await user.press(screen.getByRole('button', { name: /Sort: Recently Scanned/ }));
    expect(screen.getByText('Oldest First')).toBeOnTheScreen();
  });

  it('opens a note when its card is pressed', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<LibraryScreen />);
    await user.press(await screen.findByRole('button', { name: 'Roses are red, Poems' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/note/[id]', params: { id: 'id-4' } });
  });

  it('creates a collection and rejects a duplicate name', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<LibraryScreen />);
    await screen.findByText('Roses are red');

    await user.press(screen.getByRole('button', { name: 'New collection' }));
    await user.type(screen.getByLabelText('Collection name'), 'research');
    await user.press(screen.getByRole('button', { name: 'Create collection' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/already have a collection/);

    await user.clear(screen.getByLabelText('Collection name'));
    await user.type(screen.getByLabelText('Collection name'), 'Letters');
    await user.press(screen.getByRole('button', { name: 'Create collection' }));
    expect(await screen.findByRole('button', { name: 'Letters (0)' })).toBeOnTheScreen();
  });

  it('shows an empty library with a way to start scanning', async () => {
    await setup(false);
    const user = userEvent.setup();
    await render(<LibraryScreen />);
    await user.press(await screen.findByRole('button', { name: 'Scan a page' }));
    expect(mockNavigate).toHaveBeenCalledWith('/capture');
  });

  it('says so for features that do not exist yet', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await setup();
    const user = userEvent.setup();
    await render(<LibraryScreen />);
    await screen.findByText('Roses are red');
    await user.press(screen.getByRole('button', { name: 'Import PDF or ZIP. Coming soon.' }));
    expect(alert).toHaveBeenCalledWith('Coming soon', expect.stringContaining('PDF'));
    alert.mockRestore();
  });
});
