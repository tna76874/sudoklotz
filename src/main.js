import './style.css';
import { Game, SIZE, idx, previewPlacement } from './game.js';
import { shapeSize } from './pieces.js';
import { DEFAULT_THEME, PRESETS, paletteFor, resolveTheme } from './themes.js';

const STATE_KEY = 'sudoklotz:state';
const BEST_KEY = 'sudoklotz:best';
const THEME_KEY = 'sudoklotz:theme';

const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const trayEl = $('tray');
const scoreEl = $('score');
const bestEl = $('best');
const toastEl = $('toast');
const overlayEl = $('gameover');

const storage = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* privater Modus o.ä. – ignorieren */
    }
  },
};

// ---------- Klotzfarbe ----------

const colorsEl = $('colors');
const swatchesEl = $('swatches');
const customColorEl = $('custom-color');
let themeSetting = storage.get(THEME_KEY) || DEFAULT_THEME;

function applyTheme(setting) {
  themeSetting = setting;
  const { block, hi, lo } = paletteFor(resolveTheme(setting));
  const root = document.documentElement.style;
  root.setProperty('--block', block);
  root.setProperty('--block-hi', hi);
  root.setProperty('--block-lo', lo);
  customColorEl.value = block;
  for (const el of swatchesEl.children) {
    const active = el.dataset.theme === setting;
    el.classList.toggle('active', active);
    el.setAttribute('aria-checked', active);
  }
}

function chooseTheme(setting) {
  applyTheme(setting);
  storage.set(THEME_KEY, setting);
}

for (const preset of PRESETS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'swatch';
  btn.dataset.theme = preset.id;
  btn.title = preset.name;
  btn.setAttribute('role', 'radio');
  btn.setAttribute('aria-label', preset.name);
  const { block, hi, lo } = paletteFor(preset.color);
  btn.style.background = `linear-gradient(145deg, ${hi}, ${block} 45%, ${lo})`;
  btn.addEventListener('click', () => chooseTheme(preset.id));
  swatchesEl.appendChild(btn);
}
customColorEl.addEventListener('input', () => chooseTheme(customColorEl.value));

$('open-colors').addEventListener('click', () => {
  colorsEl.hidden = false;
  (swatchesEl.querySelector('.active') || customColorEl).focus();
});
const closeColors = () => (colorsEl.hidden = true);
$('close-colors').addEventListener('click', closeColors);
colorsEl.addEventListener('click', (ev) => ev.target === colorsEl && closeColors());
document.addEventListener('keydown', (ev) => ev.key === 'Escape' && closeColors());

applyTheme(themeSetting);

// ---------- Spiel ----------

const game = new Game({ best: Number(storage.get(BEST_KEY)) || 0 });
const saved = storage.get(STATE_KEY);
if (saved && !saved.over) game.load(saved);

// ---------- Spielfeld ----------

const cellEls = [];
for (let r = 0; r < SIZE; r++) {
  for (let c = 0; c < SIZE; c++) {
    const el = document.createElement('div');
    el.className = 'cell';
    if ((Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 1) el.classList.add('alt');
    if (c % 3 === 2 && c < SIZE - 1) el.classList.add('edge-r');
    if (r % 3 === 2 && r < SIZE - 1) el.classList.add('edge-b');
    el.setAttribute('role', 'gridcell');
    boardEl.appendChild(el);
    cellEls.push(el);
  }
}

function renderBoard() {
  game.board.forEach((v, i) => cellEls[i].classList.toggle('filled', !!v));
}

function renderScore() {
  scoreEl.textContent = game.score;
  bestEl.textContent = game.best;
}

// ---------- Ablage ----------

function pieceEl(cells, className) {
  const { rows, cols } = shapeSize(cells);
  const el = document.createElement('div');
  el.className = className;
  el.style.setProperty('--rows', rows);
  el.style.setProperty('--cols', cols);
  for (const [r, c] of cells) {
    const b = document.createElement('div');
    b.className = 'block';
    b.style.gridRow = r + 1;
    b.style.gridColumn = c + 1;
    el.appendChild(b);
  }
  return el;
}

function renderTray() {
  trayEl.replaceChildren();
  game.tray.forEach((piece, slot) => {
    const slotEl = document.createElement('div');
    slotEl.className = 'slot';
    slotEl.dataset.slot = slot;
    if (piece) {
      slotEl.appendChild(pieceEl(piece.cells, 'piece'));
      slotEl.classList.toggle('blocked', !game.pieceFits(slot));
      slotEl.addEventListener('pointerdown', startDrag);
    } else {
      slotEl.classList.add('empty');
    }
    trayEl.appendChild(slotEl);
  });
}

function render() {
  renderBoard();
  renderTray();
  renderScore();
}

// ---------- Drag & Drop ----------

let drag = null;

function boardMetrics() {
  const first = cellEls[0].getBoundingClientRect();
  const last = cellEls[SIZE - 1].getBoundingClientRect();
  const pitch = (last.left - first.left) / (SIZE - 1);
  return { left: first.left, top: first.top, pitch, cell: first.width };
}

function startDrag(ev) {
  if (game.over || drag) return;
  const slotEl = ev.currentTarget;
  const slot = Number(slotEl.dataset.slot);
  const piece = game.tray[slot];
  if (!piece) return;
  ev.preventDefault();

  const m = boardMetrics();
  const ghost = pieceEl(piece.cells, 'piece ghost');
  ghost.style.setProperty('--cell', `${m.cell}px`);
  ghost.style.setProperty('--gap', `${m.pitch - m.cell}px`);
  document.body.appendChild(ghost);

  const { rows, cols } = shapeSize(piece.cells);
  // Bei Touch den Klotz über dem Finger anzeigen, damit er sichtbar bleibt.
  const lift = ev.pointerType === 'touch' ? m.pitch * 1.6 : 0;
  drag = {
    slot,
    piece,
    slotEl,
    ghost,
    metrics: m,
    width: cols * m.pitch,
    height: rows * m.pitch,
    lift,
    target: null,
    pointerId: ev.pointerId,
  };
  slotEl.classList.add('dragging');
  slotEl.setPointerCapture(ev.pointerId);
  slotEl.addEventListener('pointermove', moveDrag);
  slotEl.addEventListener('pointerup', endDrag);
  slotEl.addEventListener('pointercancel', cancelDrag);
  moveDrag(ev);
}

function moveDrag(ev) {
  if (!drag || ev.pointerId !== drag.pointerId) return;
  const x = ev.clientX - drag.width / 2;
  const y = ev.clientY - drag.height / 2 - drag.lift;
  drag.ghost.style.transform = `translate(${x}px, ${y}px)`;

  const m = drag.metrics;
  const col = Math.round((x - m.left) / m.pitch);
  const row = Math.round((y - m.top) / m.pitch);
  const key = `${row},${col}`;
  if (drag.target?.key === key) return;
  const preview = previewPlacement(game.board, drag.piece.cells, row, col);
  drag.target = { key, row, col, preview };
  showPreview(preview);
}

function showPreview(preview) {
  for (const el of cellEls) el.classList.remove('preview', 'will-clear');
  drag?.ghost.classList.toggle('valid', !!preview);
  if (!preview) return;
  for (const i of preview.placed) cellEls[i].classList.add('preview');
  for (const i of preview.cleared) cellEls[i].classList.add('will-clear');
}

function finishDrag() {
  const { slotEl, ghost } = drag;
  slotEl.removeEventListener('pointermove', moveDrag);
  slotEl.removeEventListener('pointerup', endDrag);
  slotEl.removeEventListener('pointercancel', cancelDrag);
  slotEl.classList.remove('dragging');
  ghost.remove();
  showPreview(null);
  drag = null;
}

function cancelDrag() {
  if (drag) finishDrag();
}

function endDrag(ev) {
  if (!drag || ev.pointerId !== drag.pointerId) return;
  const { slot, target } = drag;
  finishDrag();
  if (!target?.preview) return;
  const result = game.place(slot, target.row, target.col);
  if (!result) return;
  afterMove(result);
}

// ---------- Effekte & Zustand ----------

let toastTimer;
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.remove('show');
  void toastEl.offsetWidth; // Animation neu starten
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1100);
}

function afterMove(result) {
  render();
  for (const i of result.placed) {
    if (!result.cleared.includes(i)) cellEls[i].classList.add('pop');
  }
  for (const i of result.cleared) cellEls[i].classList.add('clearing');
  setTimeout(() => {
    for (const el of cellEls) el.classList.remove('pop', 'clearing');
  }, 450);

  if (result.groups.length) {
    const parts = [`+${result.points}`];
    if (result.groups.length > 1) parts.push(`${result.groups.length}× Räumung`);
    if (result.streak > 1) parts.push(`Serie ${result.streak}`);
    toast(parts.join(' · '));
    navigator.vibrate?.(20);
  }

  storage.set(BEST_KEY, game.best);
  storage.set(STATE_KEY, game.toJSON());
  if (result.over) setTimeout(showGameOver, 600);
}

function showGameOver() {
  $('final-score').textContent = game.score;
  $('final-best').textContent =
    game.score >= game.best && game.score > 0 ? 'Neuer Rekord!' : `Rekord: ${game.best}`;
  overlayEl.hidden = false;
  $('again').focus();
}

function newGame() {
  overlayEl.hidden = true;
  game.reset();
  storage.set(STATE_KEY, game.toJSON());
  render();
}

$('new-game').addEventListener('click', () => {
  if (game.moves === 0 || game.over || confirm('Aktuelles Spiel abbrechen und neu starten?')) newGame();
});
$('again').addEventListener('click', newGame);
window.addEventListener('resize', cancelDrag);

render();
if (game.over) showGameOver();
