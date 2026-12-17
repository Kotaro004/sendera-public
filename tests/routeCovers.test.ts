// Sendera — tests de las portadas épicas de rutas, sin BD.
import { describe, expect, it } from 'vitest';
import { ROUTE_COVERS } from '../src/lib/routeCovers';
import { EXTRA_ROUTES } from '../src/lib/extraRoutes';
import { SEED_ROUTE_TITLES } from '../src/lib/seed';

describe('portadas de rutas — fotos épicas de Wikimedia Commons', () => {
  it('cubre las 19 rutas del repertorio (7 seed + 12 extra) sin duplicados', () => {
    const titles = ROUTE_COVERS.map((c) => c.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const title of SEED_ROUTE_TITLES) expect(titles).toContain(title);
    for (const route of EXTRA_ROUTES) expect(titles).toContain(route.title);
    expect(ROUTE_COVERS.length).toBe(SEED_ROUTE_TITLES.length + EXTRA_ROUTES.length);
  });

  it('cada foto es miniatura estable de Wikimedia con autor, licencia y fuente', () => {
    for (const cover of ROUTE_COVERS) {
      expect(cover.url, cover.title).toMatch(
        /^https:\/\/thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/1280px-.+/,
      );
      expect(cover.author.length, cover.title).toBeGreaterThan(1);
      expect(cover.license, cover.title).toMatch(/CC BY|Dominio público/);
      expect(cover.source, cover.title).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });
});
