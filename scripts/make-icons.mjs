// Erzeugt die App-Icons (PNG + SVG) ohne externe Abhängigkeiten.
// Aufruf: make icons   (bzw. npm run icons im Container)
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

const BG = [0x1f, 0x2a, 0x2e];
const BOARD = [0xf4, 0xef, 0xe6];
const BOARD_ALT = [0xe6, 0xdc, 0xcb];
const BLOCK = [0x5b, 0x8f, 0xc7];
const ACCENT = [0xf2, 0xb8, 0x4b];

// 3×3-Motiv: L-förmiger Klotz + ein goldenes Feld
const MOTIF = [
  ['block', 'board', 'board'],
  ['block', 'alt', 'accent'],
  ['block', 'block', 'board'],
];
const COLORS = { block: BLOCK, board: BOARD, alt: BOARD_ALT, accent: ACCENT };

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y);
      raw[o++] = r;
      raw[o++] = g;
      raw[o++] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bittiefe
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Abgerundetes Rechteck: liegt (x,y) innerhalb? */
function inRounded(x, y, x0, y0, w, h, rad) {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
  const cx = Math.min(Math.max(x, x0 + rad), x0 + w - rad);
  const cy = Math.min(Math.max(y, y0 + rad), y0 + h - rad);
  return (x - cx) ** 2 + (y - cy) ** 2 <= rad ** 2;
}

/** padding: Anteil des Rands (für maskable Icons größer). */
function drawIcon(size, padding) {
  const area = size * (1 - 2 * padding);
  const start = size * padding;
  const gap = area * 0.05;
  const cell = (area - 2 * gap) / 3;
  return png(size, (x, y) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x0 = start + c * (cell + gap);
        const y0 = start + r * (cell + gap);
        if (inRounded(x + 0.5, y + 0.5, x0, y0, cell, cell, cell * 0.18)) {
          return COLORS[MOTIF[r][c]];
        }
      }
    }
    return BG;
  });
}

function svg() {
  const gap = 5;
  const cell = (100 - 2 * gap - 2 * 8) / 3;
  let rects = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const [R, G, B] = COLORS[MOTIF[r][c]];
      const fill = `rgb(${R},${G},${B})`;
      rects += `<rect x="${(8 + c * (cell + gap)).toFixed(2)}" y="${(8 + r * (cell + gap)).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" rx="5" fill="${fill}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="rgb(${BG.join(',')})"/>${rects}</svg>\n`;
}

writeFileSync(join(OUT, 'icon-192.png'), drawIcon(192, 0.1));
writeFileSync(join(OUT, 'icon-512.png'), drawIcon(512, 0.1));
writeFileSync(join(OUT, 'icon-maskable-512.png'), drawIcon(512, 0.2));
writeFileSync(join(OUT, 'apple-touch-icon.png'), drawIcon(180, 0.12));
writeFileSync(join(OUT, 'favicon.svg'), svg());
console.log(`Icons geschrieben nach ${OUT}`);
