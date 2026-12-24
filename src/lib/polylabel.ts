/**
 * Pole of inaccessibility: the point inside a polygon that is furthest from its edges.
 * A label placed there always sits inside the shape, unlike the centroid, which can land
 * in a neighbour for concave (C- or L-shaped) districts. Port of Mapbox's polylabel
 * (ISC licence), written without enums/namespaces so Node can run it with type stripping.
 */
export type Ring = [number, number][];
export interface LabelPoint { x: number; y: number; /** distance to the nearest edge */ r: number }

interface Cell { x: number; y: number; h: number; d: number; max: number }

export function polylabel(polygon: Ring[], precision = 1): LabelPoint {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of polygon[0]) {
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  const w = maxX - minX, h = maxY - minY;
  const size = Math.min(w, h);
  if (size === 0) return { x: minX, y: minY, r: 0 };

  const cell = (x: number, y: number, half: number): Cell => {
    const d = pointToPolygonDist(x, y, polygon);
    return { x, y, h: half, d, max: d + half * Math.SQRT2 };
  };

  // max-heap on `max`
  const heap: Cell[] = [];
  const push = (c: Cell) => {
    heap.push(c);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].max >= heap[i].max) break;
      [heap[p], heap[i]] = [heap[i], heap[p]]; i = p;
    }
  };
  const pop = (): Cell => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].max > heap[m].max) m = l;
        if (r < heap.length && heap[r].max > heap[m].max) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
    }
    return top;
  };

  const cellSize = Math.max(precision, size);
  const half = cellSize / 2;
  for (let x = minX; x < maxX; x += cellSize)
    for (let y = minY; y < maxY; y += cellSize) push(cell(x + half, y + half, half));

  let best = centroidCell(polygon, cell);
  const bboxCell = cell(minX + w / 2, minY + h / 2, 0);
  if (bboxCell.d > best.d) best = bboxCell;

  while (heap.length) {
    const c = pop();
    if (c.d > best.d) best = c;
    if (c.max - best.d <= precision) continue;
    const hh = c.h / 2;
    push(cell(c.x - hh, c.y - hh, hh));
    push(cell(c.x + hh, c.y - hh, hh));
    push(cell(c.x - hh, c.y + hh, hh));
    push(cell(c.x + hh, c.y + hh, hh));
  }
  return { x: best.x, y: best.y, r: Math.max(0, best.d) };
}

/** signed distance from a point to the polygon outline (negative outside) */
function pointToPolygonDist(x: number, y: number, polygon: Ring[]): number {
  let inside = false, min = Infinity;
  for (const ring of polygon) {
    for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      min = Math.min(min, segDistSq(x, y, a, b));
    }
  }
  return min === 0 ? 0 : (inside ? 1 : -1) * Math.sqrt(min);
}

function centroidCell(polygon: Ring[], cell: (x: number, y: number, h: number) => Cell): Cell {
  let area = 0, x = 0, y = 0;
  const pts = polygon[0];
  for (let i = 0, len = pts.length, j = len - 1; i < len; j = i++) {
    const a = pts[i], b = pts[j], f = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * f; y += (a[1] + b[1]) * f; area += f * 3;
  }
  return area === 0 ? cell(pts[0][0], pts[0][1], 0) : cell(x / area, y / area, 0);
}

function segDistSq(px: number, py: number, a: [number, number], b: [number, number]): number {
  let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = px - x; dy = py - y;
  return dx * dx + dy * dy;
}

/** Shoelace area of a ring (absolute). */
export function ringArea(ring: Ring): number {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(s / 2);
}

/**
 * Label point for a GeoJSON Polygon/MultiPolygon: polylabel of its largest part,
 * after mapping every vertex through `project` (so distances are in screen units).
 */
export function labelPoint(
  geom: { type: string; coordinates: unknown },
  project: (p: [number, number]) => [number, number] | null,
  precision = 0.5,
): LabelPoint | null {
  const parts = (geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates) as [number, number][][][];
  let best: Ring[] | null = null, bestArea = -1;
  for (const poly of parts) {
    const projected = poly.map(ring => ring.map(p => project(p)).filter((q): q is [number, number] => !!q));
    const a = ringArea(projected[0]);
    if (a > bestArea) { bestArea = a; best = projected; }
  }
  return best ? polylabel(best, precision) : null;
}
