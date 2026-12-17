// Sendera — tests del repertorio ampliado de rutas, sin BD.
import { describe, expect, it } from 'vitest';
import { EXTRA_ROUTES } from '../src/lib/extraRoutes';
import { SEED_ROUTE_TITLES } from '../src/lib/seed';

describe('rutas extra — repertorio ampliado', () => {
  it('son 12 rutas con títulos únicos y distintos del seed', () => {
    expect(EXTRA_ROUTES.length).toBe(12);
    const titles = EXTRA_ROUTES.map((r) => r.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const title of titles) {
      expect(SEED_ROUTE_TITLES).not.toContain(title);
    }
  });

  it('cada ruta trae datos completos en español y catalán', () => {
    for (const r of EXTRA_ROUTES) {
      expect(r.description.length, r.title).toBeGreaterThan(40);
      expect(r.descriptionCa.length, r.title).toBeGreaterThan(40);
      expect(r.guide.length, r.title).toBeGreaterThan(200);
      expect(r.guideCa.length, r.title).toBeGreaterThan(200);
      expect(r.transitNote.length, r.title).toBeGreaterThan(20);
      expect(r.transitNoteCa.length, r.title).toBeGreaterThan(20);
      expect(r.distanceKm, r.title).toBeGreaterThan(0);
      expect(r.elevationM, r.title).toBeGreaterThan(0);
      expect(r.durationMin, r.title).toBeGreaterThan(0);
      expect(r.latitude, r.title).toBeGreaterThan(41);
      expect(r.latitude, r.title).toBeLessThan(42.5);
      expect(r.longitude, r.title).toBeGreaterThan(1);
      expect(r.longitude, r.title).toBeLessThan(3);
    }
  });

  it('hay rutas desde la ciudad y de alrededores variados', () => {
    const zones = new Set(EXTRA_ROUTES.map((r) => r.zone));
    for (const zone of ['Barcelona', 'Collserola', 'Montserrat', 'Garraf', 'Montseny']) {
      expect(zones.has(zone), zone).toBe(true);
    }
  });
});
