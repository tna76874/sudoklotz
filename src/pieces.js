// Klotz-Formen als Listen von [zeile, spalte]-Koordinaten.
// Aus jeder Grundform werden alle Drehungen und Spiegelungen erzeugt.

const BASE_SHAPES = {
  dot: [[0, 0]],
  line2: [[0, 0], [0, 1]],
  line3: [[0, 0], [0, 1], [0, 2]],
  line4: [[0, 0], [0, 1], [0, 2], [0, 3]],
  line5: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  square: [[0, 0], [0, 1], [1, 0], [1, 1]],
  corner: [[0, 0], [1, 0], [1, 1]],
  ell: [[0, 0], [1, 0], [2, 0], [2, 1]],
  tee: [[0, 0], [0, 1], [0, 2], [1, 1]],
  zig: [[0, 1], [0, 2], [1, 0], [1, 1]],
  bigCorner: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  bigTee: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]],
  cup: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]],
  plus: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]],
  diag2: [[0, 0], [1, 1]],
  diag3: [[0, 0], [1, 1], [2, 2]],
};

/** Verschiebt eine Form so, dass min(zeile) = min(spalte) = 0, und sortiert sie. */
export function normalize(cells) {
  const minR = Math.min(...cells.map(([r]) => r));
  const minC = Math.min(...cells.map(([, c]) => c));
  return cells
    .map(([r, c]) => [r - minR, c - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

const key = (cells) => cells.map(([r, c]) => `${r},${c}`).join(';');
const rotate = (cells) => cells.map(([r, c]) => [c, -r]);
const mirror = (cells) => cells.map(([r, c]) => [r, -c]);

/** Alle eindeutigen Ausrichtungen (Drehungen + Spiegelungen) einer Form. */
export function orientations(cells) {
  const seen = new Map();
  let cur = cells;
  for (let i = 0; i < 4; i++) {
    for (const variant of [cur, mirror(cur)]) {
      const n = normalize(variant);
      seen.set(key(n), n);
    }
    cur = rotate(cur);
  }
  return [...seen.values()];
}

/** Gruppen: pro Grundform eine Liste ihrer Ausrichtungen. */
export const SHAPE_GROUPS = Object.entries(BASE_SHAPES).map(([name, cells]) => ({
  name,
  variants: orientations(cells),
}));

/** Zufällige Form: erst Grundform gleichverteilt, dann Ausrichtung gleichverteilt. */
export function randomShape(rng = Math.random) {
  const group = SHAPE_GROUPS[Math.floor(rng() * SHAPE_GROUPS.length)];
  const cells = group.variants[Math.floor(rng() * group.variants.length)];
  return { name: group.name, cells };
}

export function shapeSize(cells) {
  return {
    rows: Math.max(...cells.map(([r]) => r)) + 1,
    cols: Math.max(...cells.map(([, c]) => c)) + 1,
  };
}
