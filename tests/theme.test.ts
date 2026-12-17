// Sendera — tests unitarios del modo oscuro (v0.7.0): la decisión de
// tema es pura (pickTheme) y no toca el DOM, así que se prueba sin
// navegador: lo guardado manda y, si no hay nada guardado, manda el
// sistema (prefers-color-scheme).
import { describe, expect, it } from 'vitest';
import { domainProgress, pickTheme } from '../web/src/theme';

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

describe('expansión de dominio — domainProgress', () => {
  it('va de 0 a 1 y es monótona', () => {
    expect(domainProgress(0)).toBe(0);
    expect(domainProgress(1)).toBe(1);
    let prev = 0;
    for (let i = 1; i <= 20; i++) {
      const p = domainProgress(i / 20);
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it('nace sin quedarse clavada y frena en cola larga, sin acelerón', () => {
    // A los 80 ms (10 %) ya se ha movido; a mitad de tiempo va
    // avanzada y el último tramo apenas se mueve: velocidad continua.
    expect(domainProgress(0.1)).toBeGreaterThan(0.05);
    expect(domainProgress(0.5)).toBeGreaterThan(0.75);
    expect(domainProgress(1) - domainProgress(0.85)).toBeLessThan(0.03);
  });
});
