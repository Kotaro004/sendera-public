-- Sendera — migración inicial, Fase 1
-- Generada a mano para que coincida con prisma/schema.prisma.
-- En un entorno con BD, la forma normal es `npx prisma migrate dev`
-- y Prisma genera este archivo solo. Aquí se deja la SQL ya escrita
-- para que `prisma migrate deploy` pueda aplicarla sin BD en el
-- momento de generar el proyecto.
-- No ejecutar dos veces: Prisma registra las migraciones aplicadas
-- en la tabla _prisma_migrations.

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PARTICIPANT', 'ORGANIZER', 'ADMIN');
CREATE TYPE "Difficulty" AS ENUM ('FACIL', 'MEDIA', 'DIFICIL');
CREATE TYPE "MeetupStatus" AS ENUM ('ABIERTA', 'COMPLETA', 'CANCELADA');
CREATE TYPE "RegistrationStatus" AS ENUM ('CONFIRMADA', 'LISTA_ESPERA', 'CANCELADA');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'PARTICIPANT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "routes" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "elevationM" INTEGER NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "difficulty" "Difficulty" NOT NULL,
    "terrainType" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "routes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "meetups" (
    "id" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "meetingPoint" TEXT NOT NULL,
    "totalSpots" INTEGER NOT NULL,
    "description" TEXT,
    "status" "MeetupStatus" NOT NULL DEFAULT 'ABIERTA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "meetups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "registrations" (
    "id" TEXT NOT NULL,
    "meetupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'CONFIRMADA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "registrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "favorites" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ratings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "routes_zone_idx" ON "routes"("zone");
CREATE INDEX "routes_difficulty_idx" ON "routes"("difficulty");
CREATE INDEX "routes_createdById_idx" ON "routes"("createdById");
CREATE INDEX "meetups_routeId_idx" ON "meetups"("routeId");
CREATE INDEX "meetups_organizerId_idx" ON "meetups"("organizerId");
CREATE INDEX "meetups_dateTime_idx" ON "meetups"("dateTime");
CREATE INDEX "meetups_status_idx" ON "meetups"("status");
CREATE UNIQUE INDEX "registrations_meetupId_userId_key" ON "registrations"("meetupId", "userId");
CREATE INDEX "registrations_meetupId_idx" ON "registrations"("meetupId");
CREATE INDEX "registrations_userId_idx" ON "registrations"("userId");
CREATE UNIQUE INDEX "favorites_userId_routeId_key" ON "favorites"("userId", "routeId");
CREATE INDEX "favorites_userId_idx" ON "favorites"("userId");
CREATE INDEX "favorites_routeId_idx" ON "favorites"("routeId");
CREATE UNIQUE INDEX "ratings_userId_routeId_key" ON "ratings"("userId", "routeId");
CREATE INDEX "ratings_routeId_idx" ON "ratings"("routeId");

-- AddForeignKey
ALTER TABLE "routes" ADD CONSTRAINT "routes_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "meetups" ADD CONSTRAINT "meetups_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "meetups" ADD CONSTRAINT "meetups_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_meetupId_fkey" FOREIGN KEY ("meetupId") REFERENCES "meetups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
