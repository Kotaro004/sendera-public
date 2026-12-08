import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    // Los tests de esta Fase 1 son unitarios y no necesitan BD.
    // Los tests de integración con PostgreSQL quedan para la Fase 2.
  },
});
