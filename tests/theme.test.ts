// Sendera — tests unitarios del modo oscuro (v0.7.0): la decisión de
// tema es pura (pickTheme) y no toca el DOM, así que se prueba sin
// navegador: lo guardado manda y, si no hay nada guardado, manda el
// sistema (prefers-color-scheme).
import { describe, expect, it } from 'vitest';
import { pickTheme } from '../web/src/theme';

describe('modo oscuro — pickTheme', () => {
  it('lo guardado manda sobre el sistema', () => {
    expect(pickTheme('dark', false)).toBe('dark');
    expect(pickTheme('light', true)).toBe('light');
  });

  it('sin nada guardado sigue al sistema', () => {
    expect(pickTheme(null, true)).toBe('dark');
    expect(pickTheme(null, false)).toBe('light');
  });

  it('un valor guardado no válido se ignora y sigue al sistema', () => {
    expect(pickTheme('banana', true)).toBe('dark');
    expect(pickTheme('', false)).toBe('light');
  });
});
