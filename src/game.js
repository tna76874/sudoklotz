// Reine Spiellogik ohne DOM – testbar mit Vitest.
import { randomShape } from './pieces.js';

export const SIZE = 9;
export const TRAY_SIZE = 3;

export const createBoard = () => new Array(SIZE * SIZE).fill(0);
export const idx = (r, c) => r * SIZE + c;

export function canPlace(board, cells, row, col) {
  for (const [dr, dc] of cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return false;
    if (board[idx(r, c)]) return false;
  }
  return true;
}

export function fitsAnywhere(board, cells) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (canPlace(board, cells, r, c)) return true;
    }
  }
  return false;
}

/** Liefert alle vollständig gefüllten Gruppen (Reihen, Spalten, 3×3-Quadrate). */
export function findCompleteGroups(board) {
  const groups = [];
  for (let r = 0; r < SIZE; r++) {
    const cells = [];
    for (let c = 0; c < SIZE; c++) cells.push(idx(r, c));
    if (cells.every((i) => board[i])) groups.push({ type: 'row', index: r, cells });
  }
  for (let c = 0; c < SIZE; c++) {
    const cells = [];
    for (let r = 0; r < SIZE; r++) cells.push(idx(r, c));
    if (cells.every((i) => board[i])) groups.push({ type: 'col', index: c, cells });
  }
  for (let b = 0; b < SIZE; b++) {
    const br = Math.floor(b / 3) * 3;
    const bc = (b % 3) * 3;
    const cells = [];
    for (let r = br; r < br + 3; r++) for (let c = bc; c < bc + 3; c++) cells.push(idx(r, c));
    if (cells.every((i) => board[i])) groups.push({ type: 'box', index: b, cells });
  }
  return groups;
}

/**
 * Punkte für einen Zug:
 *  - 1 Punkt pro gesetztem Feld
 *  - 18 Punkte pro geräumter Gruppe, Mehrfach-Räumungen zählen überproportional
 *  - Serienbonus, wenn mehrere Züge in Folge etwas räumen
 */
export function scoreMove(cellsPlaced, groupsCleared, streak) {
  let points = cellsPlaced;
  if (groupsCleared > 0) {
    points += 18 * groupsCleared * groupsCleared;
    points += 10 * Math.max(0, streak - 1);
  }
  return points;
}

/** Simuliert das Setzen inkl. Räumen, ohne den Zustand zu verändern. */
export function previewPlacement(board, cells, row, col) {
  if (!canPlace(board, cells, row, col)) return null;
  const next = board.slice();
  const placed = cells.map(([dr, dc]) => idx(row + dr, col + dc));
  for (const i of placed) next[i] = 1;
  const groups = findCompleteGroups(next);
  const cleared = new Set(groups.flatMap((g) => g.cells));
  for (const i of cleared) next[i] = 0;
  return { board: next, placed, groups, cleared: [...cleared] };
}

export class Game {
  constructor({ rng = Math.random, best = 0 } = {}) {
    this.rng = rng;
    this.best = best;
    this.reset();
  }

  reset() {
    this.board = createBoard();
    this.score = 0;
    this.streak = 0;
    this.moves = 0;
    this.over = false;
    this.refillTray();
  }

  refillTray() {
    this.tray = Array.from({ length: TRAY_SIZE }, () => randomShape(this.rng));
  }

  canPlacePiece(slot, row, col) {
    const piece = this.tray[slot];
    return !!piece && !this.over && canPlace(this.board, piece.cells, row, col);
  }

  /** Setzt den Klotz aus Slot `slot` an (row, col). Gibt Zugdetails zurück oder null. */
  place(slot, row, col) {
    if (!this.canPlacePiece(slot, row, col)) return null;
    const piece = this.tray[slot];
    const result = previewPlacement(this.board, piece.cells, row, col);
    this.board = result.board;
    this.tray[slot] = null;
    this.moves++;

    this.streak = result.groups.length > 0 ? this.streak + 1 : 0;
    const points = scoreMove(piece.cells.length, result.groups.length, this.streak);
    this.score += points;
    if (this.score > this.best) this.best = this.score;

    if (this.tray.every((p) => p === null)) this.refillTray();
    this.over = !this.hasAnyMove();

    return { ...result, points, streak: this.streak, over: this.over };
  }

  hasAnyMove() {
    return this.tray.some((p) => p && fitsAnywhere(this.board, p.cells));
  }

  pieceFits(slot) {
    const p = this.tray[slot];
    return !!p && fitsAnywhere(this.board, p.cells);
  }

  toJSON() {
    return {
      board: this.board,
      tray: this.tray,
      score: this.score,
      streak: this.streak,
      moves: this.moves,
      over: this.over,
    };
  }

  load(state) {
    if (!state || !Array.isArray(state.board) || state.board.length !== SIZE * SIZE) return false;
    if (!Array.isArray(state.tray) || state.tray.length !== TRAY_SIZE) return false;
    this.board = state.board.map((v) => (v ? 1 : 0));
    this.tray = state.tray;
    this.score = state.score | 0;
    this.streak = state.streak | 0;
    this.moves = state.moves | 0;
    this.over = !this.hasAnyMove();
    return true;
  }
}
