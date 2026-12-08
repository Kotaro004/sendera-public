// Sendera — tests de contenido sin BD: la fuente (seed y guías) no
// puede contener la errata «Turó de lHome» (sin apóstrofo).
//
// Son unitarios a propósito: no dependen de PostgreSQL y fallan en
// cualquier máquina si alguien vuelve a escribir «lHome» en el seed
// o en routeGuides.ts. La corrección en BDs que ya existen vive en
// la migración 20261208161400_montseny_description_typo, probada
// en tests/integration.test.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ROUTE_GUIDES } from '../src/lib/routeGuides';
import { ROUTE_METRICS } from '../src/lib/routeMetrics';
import { SEED_ROUTE_TITLES } from '../src/lib/seed';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('contenido — sin la errata «lHome»', () => {
  it('el seed no contiene «lHome» y sí la descripción corregida', () => {
    const seed = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'lib', 'seed.ts'), 'utf-8');
    expect(seed).not.toContain('lHome');
    expect(seed).toContain(
      "Ruta al Turó de l'Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo.",
    );
  });

  it('routeGuides.ts no contiene «lHome» en ningún título, descripción ni guía', () => {
    const source = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'lib', 'routeGuides.ts'),
      'utf-8',
    );
    expect(source).not.toContain('lHome');
    for (const [title, data] of Object.entries(ROUTE_GUIDES)) {
      for (const value of [title, data.guide, data.descriptionCa, data.guideCa]) {
        expect(value).not.toContain('lHome');
      }
    }
    expect(ROUTE_GUIDES["Montseny: Turó de l'Home des de Fontmartina"].guide).toContain(
      "Turó de l'Home",
    );
  });
});

describe('métricas — ROUTE_METRICS cubre las 7 rutas del seed (v0.8.0)', () => {
  it('hay métricas para los 7 títulos del seed, ni más ni menos', () => {
    expect(Object.keys(ROUTE_METRICS).sort()).toEqual([...SEED_ROUTE_TITLES].sort());
  });

  it('cada ruta tiene coche, tren o nota, gasolina, comida, estado y 2 fotos', () => {
    for (const [title, m] of Object.entries(ROUTE_METRICS)) {
      expect(m.driveKm, title).toBeGreaterThan(0);
      expect(m.driveMinutes, title).toBeGreaterThan(0);
      expect(m.transitNote.length, title).toBeGreaterThan(20);
      expect(m.transitNoteCa.length, title).toBeGreaterThan(20);
      expect(m.fuelCostEur, title).toBeGreaterThan(0);
      expect(m.foodInfo.length, title).toBeGreaterThan(10);
      expect(m.foodInfoCa.length, title).toBeGreaterThan(10);
      expect(['ABIERTO', 'PRECAUCION', 'CERRADO']).toContain(m.trailStatus);
      expect(m.photos.length, title).toBe(2);
      for (const p of m.photos) {
        expect(p.imageUrl, title).toMatch(/^https:\/\/upload\.wikimedia\.org\/|^https:\/\/thumb\.wikimedia\.org\//);
        expect(p.caption, title).toContain('Wikimedia Commons');
        expect(p.captionCa, title).toContain('Wikimedia Commons');
      }
    }
  });

  it('la gasolina sigue la fórmula ida y vuelta (7 L/100 km, 1,46 €/L), redondeada a 0,50 €', () => {
    for (const [title, m] of Object.entries(ROUTE_METRICS)) {
      const expected = Math.round((m.driveKm * 2 * 0.07 * 1.46) / 0.5) * 0.5;
      expect(m.fuelCostEur, title).toBeCloseTo(expected, 5);
    }
  });

  it('Montseny no tiene tren directo: transitMinutes vacío y nota que lo explica', () => {
    const montseny = ROUTE_METRICS["Montseny: Turó de l'Home des de Fontmartina"];
    expect(montseny.transitMinutes).toBeNull();
    expect(montseny.transitNote).toContain('Sant Celoni');
    expect(montseny.transitNoteCa).toContain('Sant Celoni');
  });

  it('Montseny y Montserrat avisan de hielo en invierno, sin inventar cierres', () => {
    for (const title of [
      "Montseny: Turó de l'Home des de Fontmartina",
      'Montserrat: Sant Jeroni des de Monistrol',
      'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir',
    ]) {
      const m = ROUTE_METRICS[title];
      expect(m.trailStatus).toBe('ABIERTO');
      expect(m.trailStatusNote ?? '').toContain('hielo');
      expect(m.trailStatusNoteCa ?? '').toContain('gel');
    }
  });
});
