import { describe, expect, it } from 'vitest';
import {
  Game,
  SIZE,
  canPlace,
  createBoard,
  findCompleteGroups,
  fitsAnywhere,
  idx,
  previewPlacement,
  scoreMove,
} from '../src/game.js';
import { SHAPE_GROUPS, normalize, orientations } from '../src/pieces.js';

const fillRow = (board, r, except = -1) => {
  for (let c = 0; c < SIZE; c++) if (c !== except) board[idx(r, c)] = 1;
};

describe('pieces', () => {
  it('normalisiert Formen', () => {
    expect(normalize([[2, 3], [3, 4]])).toEqual([[0, 0], [1, 1]]);
  });

  it('erzeugt die richtige Anzahl Ausrichtungen', () => {
    const count = (name) => SHAPE_GROUPS.find((g) => g.name === name).variants.length;
    expect(count('dot')).toBe(1);
    expect(count('square')).toBe(1);
    expect(count('plus')).toBe(1);
    expect(count('line3')).toBe(2);
    expect(count('diag2')).toBe(2);
    expect(count('corner')).toBe(4);
    expect(count('tee')).toBe(4);
    expect(count('zig')).toBe(4);
    expect(count('ell')).toBe(8);
  });

  it('alle Ausrichtungen passen in 5×5', () => {
    for (const g of SHAPE_GROUPS) {
      for (const v of g.variants) {
        for (const [r, c] of v) {
          expect(r).toBeLessThan(5);
          expect(c).toBeLessThan(5);
        }
      }
    }
    expect(orientations([[0, 0]])).toHaveLength(1);
  });
});

describe('board', () => {
  it('canPlace prüft Grenzen und Belegung', () => {
    const b = createBoard();
    const line3 = [[0, 0], [0, 1], [0, 2]];
    expect(canPlace(b, line3, 0, 6)).toBe(true);
    expect(canPlace(b, line3, 0, 7)).toBe(false);
    b[idx(4, 5)] = 1;
    expect(canPlace(b, line3, 4, 3)).toBe(false);
    expect(canPlace(b, line3, 4, 6)).toBe(true);
  });

  it('erkennt volle Reihen, Spalten und Quadrate', () => {
    const b = createBoard();
    fillRow(b, 2);
    for (let r = 0; r < SIZE; r++) b[idx(r, 7)] = 1;
    for (let r = 6; r < 9; r++) for (let c = 0; c < 3; c++) b[idx(r, c)] = 1;
    const groups = findCompleteGroups(b).map((g) => `${g.type}${g.index}`);
    expect(groups.sort()).toEqual(['box6', 'col7', 'row2']);
  });

  it('previewPlacement räumt Gruppen inkl. Überschneidungen', () => {
    const b = createBoard();
    fillRow(b, 0, 4);
    for (let r = 1; r < SIZE; r++) b[idx(r, 4)] = 1;
    const res = previewPlacement(b, [[0, 0]], 0, 4);
    expect(res.groups).toHaveLength(2);
    expect(res.cleared).toHaveLength(17);
    expect(res.board.every((v) => v === 0)).toBe(true);
  });

  it('fitsAnywhere', () => {
    const b = createBoard().fill(1);
    expect(fitsAnywhere(b, [[0, 0]])).toBe(false);
    b[idx(8, 8)] = 0;
    expect(fitsAnywhere(b, [[0, 0]])).toBe(true);
    expect(fitsAnywhere(b, [[0, 0], [0, 1]])).toBe(false);
  });
});

describe('scoring', () => {
  it('zählt Felder, Räumungen und Serien', () => {
    expect(scoreMove(4, 0, 0)).toBe(4);
    expect(scoreMove(3, 1, 1)).toBe(3 + 18);
    expect(scoreMove(3, 2, 1)).toBe(3 + 72);
    expect(scoreMove(1, 1, 3)).toBe(1 + 18 + 20);
  });
});

describe('Game', () => {
  const seeded = (seed = 1) => () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  it('füllt die Ablage nach drei gesetzten Klötzen neu', () => {
    const g = new Game({ rng: seeded(7) });
    g.tray = [
      { name: 'dot', cells: [[0, 0]] },
      { name: 'dot', cells: [[0, 0]] },
      { name: 'dot', cells: [[0, 0]] },
    ];
    expect(g.place(0, 0, 0)).not.toBeNull();
    expect(g.place(0, 0, 1)).toBeNull();
    g.place(1, 0, 1);
    expect(g.tray.filter(Boolean)).toHaveLength(1);
    g.place(2, 0, 2);
    expect(g.tray.filter(Boolean)).toHaveLength(3);
    expect(g.score).toBe(3);
  });

  it('erkennt Spielende', () => {
    const g = new Game({ rng: seeded(3) });
    // Schachbrettmuster: keine zwei freien Felder nebeneinander, keine volle Gruppe
    g.board = createBoard().map((_, i) => ((Math.floor(i / SIZE) + (i % SIZE)) % 2 === 0 ? 1 : 0));
    g.tray = [{ name: 'dot', cells: [[0, 0]] }, null, { name: 'line2', cells: [[0, 0], [0, 1]] }];
    expect(g.hasAnyMove()).toBe(true);
    const res = g.place(0, 0, 1);
    expect(res.over).toBe(true);
    expect(g.over).toBe(true);
  });

  it('speichert und lädt den Zustand', () => {
    const g = new Game({ rng: seeded(11) });
    g.place(0, 0, 0) || g.place(1, 0, 0) || g.place(2, 0, 0);
    const copy = new Game({ rng: seeded(99) });
    expect(copy.load(JSON.parse(JSON.stringify(g)))).toBe(true);
    expect(copy.board).toEqual(g.board);
    expect(copy.score).toBe(g.score);
  });
});
