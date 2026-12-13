import { createStickyRepository, MAX_STICKY_LENGTH, StickyError } from './stickyRepository';
import { createTestDatabase } from '@/test/testDatabase';

async function setup() {
  const db = await createTestDatabase();
  let n = 0;
  let tick = 0;
  return createStickyRepository(
    db,
    () => new Date(2026, 0, 1, 0, 0, ++tick),
    () => `s-${++n}`,
  );
}

describe('stickyRepository', () => {
  it('creates a trimmed sticky and lists newest first', async () => {
    const stickies = await setup();
    await stickies.create({ body: '  first  ', kind: 'note' });
    await stickies.create({ body: 'second', kind: 'todo' });

    const list = await stickies.list();
    expect(list.map((s) => s.body)).toEqual(['second', 'first']);
    expect(list[0]).toMatchObject({ kind: 'todo', done: false });
  });

  it('rejects empty and over-long text', async () => {
    const stickies = await setup();
    await expect(stickies.create({ body: '   ', kind: 'note' })).rejects.toMatchObject({
      code: 'empty',
    });
    await expect(
      stickies.create({ body: 'x'.repeat(MAX_STICKY_LENGTH + 1), kind: 'note' }),
    ).rejects.toBeInstanceOf(StickyError);
  });

  it('marks a to-do done and back, but ignores plain notes', async () => {
    const stickies = await setup();
    const todo = await stickies.create({ body: 'verify edition', kind: 'todo' });
    const note = await stickies.create({ body: 'a line', kind: 'note' });

    await stickies.setDone(todo.id, true);
    await stickies.setDone(note.id, true);
    let list = await stickies.list();
    expect(list.find((s) => s.id === todo.id)?.done).toBe(true);
    expect(list.find((s) => s.id === note.id)?.done).toBe(false);

    await stickies.setDone(todo.id, false);
    list = await stickies.list();
    expect(list.find((s) => s.id === todo.id)?.done).toBe(false);
  });

  it('removes a sticky', async () => {
    const stickies = await setup();
    const sticky = await stickies.create({ body: 'x', kind: 'note' });
    await stickies.remove(sticky.id);
    expect(await stickies.list()).toEqual([]);
  });
});
