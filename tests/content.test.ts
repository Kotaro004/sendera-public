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
