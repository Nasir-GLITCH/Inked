import { gridHeight, gridMetrics, indexAtPoint, slotPosition } from './gridGeometry';

const metrics = gridMetrics(210, 10, (width) => width * 2); // cards 100 x 200, gap 10

describe('gridMetrics', () => {
  it('splits the width into two columns with a gap', () => {
    expect(metrics).toEqual({ cardWidth: 100, cardHeight: 200, gap: 10 });
  });

  it('never returns a negative width', () => {
    expect(gridMetrics(0, 10, (w) => w).cardWidth).toBe(0);
  });
});

describe('slotPosition', () => {
  it('lays cards out left to right, then top to bottom', () => {
    expect(slotPosition(0, metrics)).toEqual({ x: 0, y: 0 });
    expect(slotPosition(1, metrics)).toEqual({ x: 110, y: 0 });
    expect(slotPosition(2, metrics)).toEqual({ x: 0, y: 210 });
    expect(slotPosition(3, metrics)).toEqual({ x: 110, y: 210 });
  });
});

describe('gridHeight', () => {
  it('is zero for no cards and counts rows otherwise', () => {
    expect(gridHeight(0, metrics)).toBe(0);
    expect(gridHeight(1, metrics)).toBe(200);
    expect(gridHeight(2, metrics)).toBe(200);
    expect(gridHeight(3, metrics)).toBe(410);
  });
});

describe('indexAtPoint', () => {
  it('finds the slot under a point', () => {
    expect(indexAtPoint({ x: 10, y: 10 }, 4, metrics)).toBe(0);
    expect(indexAtPoint({ x: 150, y: 10 }, 4, metrics)).toBe(1);
    expect(indexAtPoint({ x: 10, y: 300 }, 4, metrics)).toBe(2);
    expect(indexAtPoint({ x: 150, y: 300 }, 4, metrics)).toBe(3);
  });

  it('clamps points outside the grid to the nearest slot', () => {
    expect(indexAtPoint({ x: -50, y: -50 }, 4, metrics)).toBe(0);
    expect(indexAtPoint({ x: 900, y: 900 }, 4, metrics)).toBe(3);
  });

  it('never returns a slot that does not exist', () => {
    expect(indexAtPoint({ x: 150, y: 300 }, 3, metrics)).toBe(2);
    expect(indexAtPoint({ x: 150, y: 10 }, 1, metrics)).toBe(0);
    expect(indexAtPoint({ x: 0, y: 0 }, 0, metrics)).toBe(0);
  });
});
