import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { CaptureScreen } from './CaptureScreen';

const mockPush = jest.fn();
const mockScanPages = jest.fn();
const mockPickImages = jest.fn();
const mockAddImages = jest.fn();
const mockTakePicture = jest.fn();
const mockRequestPermission = jest.fn();
let mockPages: { id: string }[] = [];
let mockPermission: { granted: boolean; canAskAgain: boolean } | null = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => true,
}));
jest.mock('expo-camera', () => {
  const { forwardRef, useImperativeHandle, useEffect } = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
  return {
    useCameraPermissions: () => [mockPermission, mockRequestPermission],
    CameraView: forwardRef(function FakeCamera(
      { onCameraReady }: { onCameraReady?: () => void },
      ref: unknown,
    ) {
      useImperativeHandle(ref, () => ({ takePictureAsync: mockTakePicture }));
      useEffect(() => onCameraReady?.(), [onCameraReady]);
      return null;
    }),
  };
});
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
    [mockPush, mockScanPages, mockPickImages, mockAddImages, mockTakePicture].forEach((m) =>
      m.mockReset(),
    );
    mockRequestPermission.mockReset();
    mockPages = [];
    mockPermission = { granted: true, canAskAgain: true };
  });

  it('adds a photo from the shutter to the batch and counts it', async () => {
    mockTakePicture.mockResolvedValue({ uri: 'file:///shot.jpg' });
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    expect(screen.getByText('Folio Page #1')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(mockAddImages).toHaveBeenCalledWith(['file:///shot.jpg']);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows the batch size and opens the queue from the Batch button', async () => {
    mockPages = [{ id: 'a' }, { id: 'b' }];
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    expect(screen.getByText('Folio Page #3')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Batch, 2 of 20 pages' }));
    expect(mockPush).toHaveBeenCalledWith('/batch');
  });

  it('cannot open an empty batch', async () => {
    await render(<CaptureScreen />);
    expect(screen.getByRole('button', { name: 'Batch, 0 of 20 pages' })).toBeDisabled();
  });

  it('reports a failed photo', async () => {
    mockTakePicture.mockRejectedValue(new Error('x'));
    const user = userEvent.setup();
    await render(<CaptureScreen />);
    await user.press(screen.getByRole('button', { name: 'Take photo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/photo could not be taken/);
    expect(mockAddImages).not.toHaveBeenCalled();
  });

  it('asks for camera permission and disables the shutter until it is granted', async () => {
    mockPermission = { granted: false, canAskAgain: true };
    const user = userEvent.setup();
    await render(<CaptureScreen />);

    expect(screen.getByRole('button', { name: 'Take photo' })).toBeDisabled();
    await user.press(screen.getByRole('button', { name: 'Allow camera' }));
    expect(mockRequestPermission).toHaveBeenCalled();
  });

  it('adds imported photos and opens the queue', async () => {
    mockPickImages.mockResolvedValue({ status: 'success', imageUris: ['file:///a.jpg'] });
    const user = userEvent.setup();
    await render(<CaptureScreen />);
    await user.press(screen.getByRole('button', { name: 'Import photos' }));
    expect(mockPickImages).toHaveBeenCalledWith(20);
    expect(mockAddImages).toHaveBeenCalledWith(['file:///a.jpg']);
    expect(mockPush).toHaveBeenCalledWith('/batch');
  });

  it('uses the page scanner for auto-crop and announces scanner errors', async () => {
    mockScanPages.mockResolvedValue({ status: 'error', code: 'unavailable' });
    const user = userEvent.setup();
    await render(<CaptureScreen />);
    await user.press(screen.getByRole('button', { name: 'Auto-crop with the page scanner' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available in this build/);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('only asks for the pages that still fit, and says when the batch is full', async () => {
    mockPages = Array.from({ length: 19 }, (_, i) => ({ id: `p${i}` }));
    mockPickImages.mockResolvedValue({ status: 'cancelled' });
    const user = userEvent.setup();
    const { unmount } = await render(<CaptureScreen />);
    await user.press(screen.getByRole('button', { name: 'Import photos' }));
    expect(mockPickImages).toHaveBeenCalledWith(1);
    await unmount();

    mockPages = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}` }));
    await render(<CaptureScreen />);
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeDisabled();
  });

  it('marks unfinished modes as coming soon and says pages go to Google', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<CaptureScreen />);
    expect(screen.getByText(/sent to Google/)).toBeOnTheScreen();
    await user.press(screen.getByRole('tab', { name: 'Book Spread. Coming soon.' }));
    expect(alert).toHaveBeenCalledWith('Coming soon', expect.stringContaining('Book Spread'));
    alert.mockRestore();
  });
});
