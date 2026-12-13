/** Columns of the page grid in the Batch OCR Queue. */
export const GRID_COLUMNS = 2;

export type GridMetrics = {
  cardWidth: number;
  cardHeight: number;
  gap: number;
};

export type Point = { x: number; y: number };

/** Card size for a grid of the given width; the height follows from the card's proportions. */
export function gridMetrics(
  containerWidth: number,
  gap: number,
  cardHeightFor: (cardWidth: number) => number,
): GridMetrics {
  const cardWidth = Math.max((containerWidth - gap * (GRID_COLUMNS - 1)) / GRID_COLUMNS, 0);
  return { cardWidth, cardHeight: cardHeightFor(cardWidth), gap };
}

/** Top-left corner of the card at a given index, relative to the grid. */
export function slotPosition(index: number, metrics: GridMetrics): Point {
  const column = index % GRID_COLUMNS;
  const row = Math.floor(index / GRID_COLUMNS);
  return {
    x: column * (metrics.cardWidth + metrics.gap),
    y: row * (metrics.cardHeight + metrics.gap),
  };
}

export function gridHeight(count: number, metrics: GridMetrics): number {
  if (count === 0) return 0;
  const rows = Math.ceil(count / GRID_COLUMNS);
  return rows * metrics.cardHeight + (rows - 1) * metrics.gap;
}

/** The slot a point (relative to the grid) falls in, limited to slots that exist. */
export function indexAtPoint(point: Point, count: number, metrics: GridMetrics): number {
  if (count <= 0) return 0;
  const rows = Math.ceil(count / GRID_COLUMNS);
  const column = clamp(
    Math.floor(point.x / (metrics.cardWidth + metrics.gap)),
    0,
    GRID_COLUMNS - 1,
  );
  const row = clamp(Math.floor(point.y / (metrics.cardHeight + metrics.gap)), 0, rows - 1);
  return clamp(row * GRID_COLUMNS + column, 0, count - 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
