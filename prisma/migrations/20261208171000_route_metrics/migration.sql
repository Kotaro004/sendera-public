-- CreateEnum
CREATE TYPE "TrailStatus" AS ENUM ('ABIERTO', 'PRECAUCION', 'CERRADO');

-- AlterTable
ALTER TABLE "routes" ADD COLUMN "driveKm" DOUBLE PRECISION,
ADD COLUMN "driveMinutes" INTEGER,
ADD COLUMN "transitMinutes" INTEGER,
ADD COLUMN "transitNote" TEXT,
ADD COLUMN "transitNoteCa" TEXT,
ADD COLUMN "fuelCostEur" DOUBLE PRECISION,
ADD COLUMN "foodInfo" TEXT,
ADD COLUMN "foodInfoCa" TEXT,
ADD COLUMN "trailStatus" "TrailStatus" NOT NULL DEFAULT 'ABIERTO',
ADD COLUMN "trailStatusNote" TEXT,
ADD COLUMN "trailStatusNoteCa" TEXT;

-- CreateTable
CREATE TABLE "route_photos" (
    "id" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "caption" TEXT,
    "captionCa" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "route_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "route_photos_routeId_idx" ON "route_photos"("routeId");

-- AddForeignKey
ALTER TABLE "route_photos" ADD CONSTRAINT "route_photos_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
