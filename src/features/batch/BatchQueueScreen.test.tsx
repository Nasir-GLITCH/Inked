import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { initialDraft } from '@/features/editor/draftReducer';

import { BatchQueueScreen } from './BatchQueueScreen';
import type { BatchPage } from './batchReducer';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockClear = jest.fn();
const mockMove = jest.fn();
const mockRemove = jest.fn();
const mockAddFrom = jest.fn();
let mockPages: BatchPage[] = [];

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: mockBack }) }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@/features/profile/ProfileButton', () => ({ ProfileButton: () => null }));
jest.mock('./BatchProvider', () => ({
  useBatch: () => ({
    pages: mockPages,
    clear: mockClear,
    movePage: mockMove,
    removePage: mockRemove,
  }),
}));
jest.mock('./useAddPages', () => ({
  useAddPages: () => ({ addFrom: mockAddFrom, busy: false, notice: null }),
}));
// The drag layer needs real layout; list the cards plainly instead.
jest.mock('./SortableGrid', () => ({
  SortableGrid: ({
    items,
    renderItem,
  }: {
    items: { id: string }[];
    renderItem: (item: { id: string }, index: number) => React.ReactNode;
  }) => {
    const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
    const { Fragment } = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports -- see above
    return (
      <View>
        {items.map((item, index) => (
          <Fragment key={item.id}>{renderItem(item, index)}</Fragment>
        ))}
      </View>
    );
  },
}));

function page(id: string, text: string | null): BatchPage {
  const done = text !== null;
  return {
    id,
    imageUri: `file:///${id}.jpg`,
    name: `${id}.jpg`,
    memo: '',
    cloudAttempt: 0,
    cloudStarted: done,
    draft: {
      ...initialDraft,
      text: text ?? '',
      onDevice: done ? { status: 'failed', code: 'unavailable' } : { status: 'running' },
      cloud: done ? { status: 'done', model: 'm' } : { status: 'running' },
    } as BatchPage['draft'],
  };
}

describe('BatchQueueScreen', () => {
  afterEach(() => jest.restoreAllMocks());

  beforeEach(() => {
    [mockPush, mockBack, mockClear, mockMove, mockRemove, mockAddFrom].forEach((m) =>
      m.mockReset(),
    );
    mockPages = [page('a', 'one two three'), page('b', null)];
  });

  it('shows the page count, each page and the real progress', async () => {
    await render(<BatchQueueScreen />);
    expect(screen.getByText(/2 Pages Selected · Multi-Page Note/)).toBeOnTheScreen();
    expect(screen.getByText('PAGE 1')).toBeOnTheScreen();
    expect(screen.getByText('PAGE 2')).toBeOnTheScreen();
    expect(screen.getByText('Extracted  ·  3w')).toBeOnTheScreen();
    expect(screen.getByText('Reading…')).toBeOnTheScreen();
    expect(screen.getByText('50%')).toBeOnTheScreen();
    expect(screen.getByText('Overall status: 1 of 2 pages transcribed')).toBeOnTheScreen();
  });

  it('starts reviewing from the first page', async () => {
    const user = userEvent.setup();
    await render(<BatchQueueScreen />);
    await user.press(screen.getByRole('button', { name: /Process batch and review all 2 pages/ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/editor', params: { pageId: 'a' } });
  });

  it('offers camera and photos when adding a page', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<BatchQueueScreen />);
    await user.press(screen.getByRole('button', { name: 'Add page from camera or photos' }));
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    expect(buttons.map((b) => b.text)).toEqual([
      'Scan with camera',
      'Choose from photos',
      'Cancel',
    ]);
    buttons[0]?.onPress?.();
    expect(mockAddFrom).toHaveBeenCalledTimes(1);
  });

  it('moves and removes pages from the page menu', async () => {
    const user = userEvent.setup();
    await render(<BatchQueueScreen />);

    await user.press(screen.getByRole('button', { name: 'Options for page 2' }));
    expect(screen.queryByText('Move later')).toBeNull();
    await user.press(screen.getByText('Move earlier'));
    expect(mockMove).toHaveBeenCalledWith(1, 0);

    await user.press(screen.getByRole('button', { name: 'Options for page 1' }));
    await user.press(screen.getByText('Remove page'));
    expect(mockRemove).toHaveBeenCalledWith('a');
  });

  it('asks before clearing everything', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<BatchQueueScreen />);
    await user.press(screen.getByRole('button', { name: 'Clear all pages' }));
    expect(mockClear).not.toHaveBeenCalled();
    alert.mock.calls[0]?.[2]?.[1]?.onPress?.();
    expect(mockClear).toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalled();
  });

  it('marks unavailable options as coming soon', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<BatchQueueScreen />);
    await user.press(
      screen.getByRole('button', { name: 'Auto-deskew & crease fix. Coming soon.' }),
    );
    expect(alert).toHaveBeenCalledWith('Coming soon', expect.stringContaining('Auto-deskew'));
  });
});
