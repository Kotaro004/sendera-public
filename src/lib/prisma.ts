import { PrismaClient } from '@prisma/client';

// Un solo cliente de Prisma para toda la app (patrón recomendado).
// En desarrollo con tsx watch, evita crear un cliente nuevo en cada recarga.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
