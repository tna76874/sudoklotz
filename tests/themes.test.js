import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, PRESETS, isHexColor, paletteFor, resolveTheme } from '../src/themes.js';

describe('themes', () => {
  it('Standard ist ruhiges Blau', () => {
    expect(DEFAULT_THEME).toBe('blau');
    expect(resolveTheme(undefined)).toBe('#5b8fc7');
    expect(resolveTheme('quatsch')).toBe('#5b8fc7');
  });

  it('löst Presets und eigene Farben auf', () => {
    expect(resolveTheme('salbei')).toBe('#7fa58a');
    expect(resolveTheme('#ABCDEF')).toBe('#abcdef');
  });

  it('alle Presets sind gültige Farben mit eindeutiger ID', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const p of PRESETS) expect(isHexColor(p.color)).toBe(true);
  });

  it('leitet hellen und dunklen Ton ab', () => {
    expect(paletteFor('#000000')).toEqual({ block: '#000000', hi: '#4d4d4d', lo: '#000000' });
    expect(paletteFor('#ffffff')).toEqual({ block: '#ffffff', hi: '#ffffff', lo: '#b8b8b8' });
  });
});
