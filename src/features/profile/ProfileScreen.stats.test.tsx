import { render, screen } from '@testing-library/react-native';

import { createCategoryRepository } from '@/db/categoryRepository';
import type { DatabaseState } from '@/db/DatabaseProvider';
import { createNoteRepository } from '@/db/noteRepository';
import { createStickyRepository } from '@/db/stickyRepository';
import { createTestDatabase } from '@/test/testDatabase';

import { ProfileScreen } from './ProfileScreen';

let mockDatabase: DatabaseState;

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'x' }));
jest.mock('@/db/DatabaseProvider', () => ({ useDatabase: () => mockDatabase }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ status: 'signedIn', user: { id: 'u1', email: 'alex@example.com' } }),
}));
jest.mock('@/features/auth/authService', () => ({ signOut: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('./profileService', () => ({
  fetchProfile: jest.fn().mockResolvedValue({
    ok: true,
    data: { displayName: 'Alex Sterling', plan: 'free' },
  }),
}));

describe('ProfileScreen archive stats', () => {
  it('shows real counts from the phone', async () => {
    const db = await createTestDatabase();
    let n = 0;
    const newId = () => `id-${++n}`;
    const categories = createCategoryRepository(db, () => new Date(), newId);
    const notes = createNoteRepository(db, () => new Date(), newId);
    const stickies = createStickyRepository(db, () => new Date(), newId);
    const category = await categories.create({ name: 'Research' });
    await notes.create({
      categoryId: category.id,
      body: 'one two three four',
      engine: 'cloud',
      confidence: null,
      imageUri: null,
    });
    await stickies.create({ body: 'x', kind: 'note' });
    await stickies.create({ body: 'y', kind: 'todo' });
    mockDatabase = {
      status: 'ready',
      repositories: { userId: 'u1', notes, categories, stickies },
    };

    await render(<ProfileScreen />);

    expect(await screen.findByLabelText('Scanned Folios: 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sticky Jottings: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Words Indexed: 4')).toBeOnTheScreen();
    expect(screen.getByText('Sign Out of Alex Sterling')).toBeOnTheScreen();
  });
});
