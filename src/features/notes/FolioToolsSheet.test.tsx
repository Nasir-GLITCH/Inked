import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert, Share } from 'react-native';

import type { Note } from '@/db/noteRepository';

import { FolioToolsSheet } from './FolioToolsSheet';

const note: Note = {
  id: 'n',
  categoryId: 'c',
  categoryName: 'Research',
  title: 'Sea voyage',
  body: 'Ships and tides',
  memo: null,
  engine: 'cloud',
  confidence: null,
  wordCount: 3,
  charCount: 15,
  imageUri: null,
  pages: [],
  pinned: false,
  tags: ['sea'],
  createdAt: '2026-01-02T03:04:05.000Z',
  updatedAt: '2026-01-02T03:04:05.000Z',
};

describe('FolioToolsSheet', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shares the note as Markdown', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const user = userEvent.setup();
    await render(<FolioToolsSheet visible note={note} onClose={jest.fn()} />);

    await user.press(screen.getByRole('button', { name: 'Markdown (.md)' }));

    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('# Sea voyage') }),
    );
  });

  it('reports a failed share', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('x'));
    const user = userEvent.setup();
    await render(<FolioToolsSheet visible note={note} onClose={jest.fn()} />);
    await user.press(screen.getByRole('button', { name: 'Markdown (.md)' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be shared/);
  });

  it('marks the unbuilt tools as coming soon', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<FolioToolsSheet visible note={note} onClose={jest.fn()} />);
    await user.press(screen.getByRole('button', { name: 'Searchable PDF. Coming soon.' }));
    expect(alert).toHaveBeenCalledWith('Coming soon', expect.stringContaining('PDF'));
  });

  it('closes from Done', async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await render(<FolioToolsSheet visible note={note} onClose={onClose} />);
    await user.press(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalled();
  });
});
