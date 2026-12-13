import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { createCategoryRepository } from '@/db/categoryRepository';
import type { DatabaseState } from '@/db/DatabaseProvider';
import { createNoteRepository } from '@/db/noteRepository';
import { createStickyRepository } from '@/db/stickyRepository';
import { createTestDatabase } from '@/test/testDatabase';

import { StickyScreen } from './StickyScreen';

let mockDatabase: DatabaseState;

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/db/DatabaseProvider', () => ({ useDatabase: () => mockDatabase }));
jest.mock('@/components/layout/AppHeader', () => ({ AppHeader: () => null }));

async function setup() {
  const db = await createTestDatabase();
  let n = 0;
  const newId = () => `s-${++n}`;
  const stickies = createStickyRepository(db, () => new Date(), newId);
  mockDatabase = {
    status: 'ready',
    repositories: {
      userId: 'u',
      notes: createNoteRepository(db),
      categories: createCategoryRepository(db),
      stickies,
    },
  };
  return stickies;
}

describe('StickyScreen', () => {
  it('starts empty, then pins a note and a to-do', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<StickyScreen />);
    expect(await screen.findByText('No sticky notes yet')).toBeOnTheScreen();

    await user.type(screen.getByLabelText('New sticky'), 'A fleeting thought');
    await user.press(screen.getByRole('button', { name: 'Pin' }));
    expect(await screen.findByText('A fleeting thought')).toBeOnTheScreen();
    expect(screen.getByText('#NOTE')).toBeOnTheScreen();

    await user.press(screen.getByRole('switch', { name: 'Pin as a to-do' }));
    await user.type(screen.getByLabelText('New sticky'), 'Verify the edition');
    await user.press(screen.getByRole('button', { name: 'Pin' }));
    expect(await screen.findByText('Verify the edition')).toBeOnTheScreen();
    expect(screen.getByText('All (2)')).toBeOnTheScreen();
  });

  it('asks for text before pinning', async () => {
    await setup();
    const user = userEvent.setup();
    await render(<StickyScreen />);
    await user.press(await screen.findByRole('button', { name: 'Pin' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Write something to pin first.');
  });

  it('marks a to-do done and filters by kind', async () => {
    const stickies = await setup();
    await stickies.create({ body: 'a quote', kind: 'note' });
    await stickies.create({ body: 'check archive', kind: 'todo' });
    const user = userEvent.setup();
    await render(<StickyScreen />);

    await user.press(await screen.findByRole('checkbox', { name: 'check archive' }));
    expect(await screen.findByRole('button', { name: 'Mark not done' })).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'To-dos (1)' }));
    expect(screen.queryByText('a quote')).toBeNull();
  });

  it('searches the text of stickies', async () => {
    const stickies = await setup();
    await stickies.create({ body: 'alpha idea', kind: 'note' });
    await stickies.create({ body: 'beta idea', kind: 'note' });
    const user = userEvent.setup();
    await render(<StickyScreen />);
    await screen.findByText('alpha idea');

    await user.type(screen.getByLabelText('Filter snippets or search notes'), 'beta');
    expect(screen.queryByText('alpha idea')).toBeNull();
    expect(screen.getByText('beta idea')).toBeOnTheScreen();
  });

  it('deletes a sticky after confirmation', async () => {
    const stickies = await setup();
    await stickies.create({ body: 'to delete', kind: 'note' });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<StickyScreen />);

    await user.press(await screen.findByRole('button', { name: 'Delete sticky' }));
    const confirm = alert.mock.calls[0]?.[2]?.[1];
    await confirm?.onPress?.();
    expect(await screen.findByText('No sticky notes yet')).toBeOnTheScreen();
    alert.mockRestore();
  });
});
