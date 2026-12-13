import { render, screen, userEvent } from '@testing-library/react-native';

import { CaptureScreen } from './CaptureScreen';

const mockPush = jest.fn();
const mockScanPages = jest.fn();
const mockPickImages = jest.fn();
const mockAddImages = jest.fn();
let mockPages: { id: string }[] = [];

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, navigate: jest.fn() }) }));
jest.mock('@/features/batch/BatchProvider', () => ({
  useBatch: () => ({ pages: mockPages, addImages: mockAddImages }),
}));
jest.mock('@/features/profile/ProfileButton', () => ({ ProfileButton: () => null }));
jest.mock('./documentScanner', () => ({
  scanPages: (...args: unknown[]) => mockScanPages(...args),
  scanFailureMessage: () => 'The page scanner is not available in this build of the app.',
}));
jest.mock('./imageImport', () => ({ pickImages: (...args: unknown[]) => mockPickImages(...args) }));

describe('CaptureScreen', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockScanPages.mockReset();
    mockPickImages.mockReset();
    mockAddImages.mockReset();
    mockPages = [];
  });

  it('adds scanned pages to the batch and opens the queue', async () => {
    mockScanPages.mockResolvedValue({
      status: 'success',
      imageUris: ['file:///scan1.jpg', 'file:///scan2.jpg'],
    });
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Scan page' }));

    expect(mockScanPages).toHaveBeenCalledWith(20);
    expect(mockAddImages).toHaveBeenCalledWith(['file:///scan1.jpg', 'file:///scan2.jpg']);
    expect(mockPush).toHaveBeenCalledWith('/batch');
  });

  it('adds imported photos to the batch and opens the queue', async () => {
    mockPickImages.mockResolvedValue({ status: 'success', imageUris: ['file:///photo.jpg'] });
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Import from gallery' }));

    expect(mockAddImages).toHaveBeenCalledWith(['file:///photo.jpg']);
    expect(mockPush).toHaveBeenCalledWith('/batch');
  });

  it('only asks for as many pages as still fit in the batch', async () => {
    mockPages = Array.from({ length: 18 }, (_, i) => ({ id: `p${i}` }));
    mockScanPages.mockResolvedValue({ status: 'cancelled' });
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Scan page' }));

    expect(mockScanPages).toHaveBeenCalledWith(2);
  });

  it('offers to continue a batch that already has pages', async () => {
    mockPages = [{ id: 'a' }, { id: 'b' }];
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Continue batch (2 pages)' }));

    expect(mockPush).toHaveBeenCalledWith('/batch');
  });

  it('says so when the batch is full', async () => {
    mockPages = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}` }));
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Scan page' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/up to 20 pages/);
    expect(mockScanPages).not.toHaveBeenCalled();
  });

  it('stays on the screen when the user cancels', async () => {
    mockScanPages.mockResolvedValue({ status: 'cancelled' });
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Scan page' }));

    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('announces an error when the scanner cannot open', async () => {
    mockScanPages.mockResolvedValue({ status: 'error', code: 'unavailable' });
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    await user.press(screen.getByRole('button', { name: 'Scan page' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not available in this build/);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('tells the user that page images are sent to Google', async () => {
    await render(<CaptureScreen />);
    expect(screen.getByText(/sent to Google/)).toBeOnTheScreen();
  });
});
