// Farbschemata für die Spielklötze.

export const DEFAULT_THEME = 'blau';

export const PRESETS = [
  { id: 'blau', name: 'Ruhiges Blau', color: '#5b8fc7' },
  { id: 'petrol', name: 'Petrol', color: '#3e9a9a' },
  { id: 'salbei', name: 'Salbei', color: '#7fa58a' },
  { id: 'lavendel', name: 'Lavendel', color: '#9a86c9' },
  { id: 'schiefer', name: 'Schiefer', color: '#7d8b99' },
  { id: 'sand', name: 'Sand', color: '#c9a25e' },
  { id: 'koralle', name: 'Koralle', color: '#e07a7a' },
  { id: 'terrakotta', name: 'Terrakotta', color: '#d9703c' },
];

const HEX = /^#[0-9a-f]{6}$/i;

export const isHexColor = (v) => typeof v === 'string' && HEX.test(v);

function toRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb) {
  return `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Mischt `hex` mit `target` (RGB) im Verhältnis `amount` (0..1). */
function mix(hex, target, amount) {
  return toHex(toRgb(hex).map((v, i) => v + (target[i] - v) * amount));
}

/** Leitet aus einer Grundfarbe Licht- und Schattenton für den Klotz-Verlauf ab. */
export function paletteFor(color) {
  const base = isHexColor(color) ? color.toLowerCase() : PRESETS[0].color;
  return {
    block: base,
    hi: mix(base, [255, 255, 255], 0.3),
    lo: mix(base, [0, 0, 0], 0.28),
  };
}

/** Theme-Einstellung (Preset-ID oder eigene Hex-Farbe) → Grundfarbe. */
export function resolveTheme(setting) {
  const preset = PRESETS.find((p) => p.id === setting);
  if (preset) return preset.color;
  if (isHexColor(setting)) return setting.toLowerCase();
  return PRESETS.find((p) => p.id === DEFAULT_THEME).color;
}
