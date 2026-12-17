-- Sendera: paquete social (nombres de usuario, perfil, comentarios
-- en rutas, me gusta y fotos de quedada). Migración aditiva: no
-- borra datos. username queda nullable y se rellena al arrancar
-- (ensureUsernames) y en el login, sin romper cuentas existentes.

ALTER TABLE "users" ADD COLUMN "username" TEXT;
ALTER TABLE "users" ADD COLUMN "avatarUrl" TEXT;
ALTER TABLE "users" ADD COLUMN "bio" TEXT;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

ALTER TABLE "comments" ALTER COLUMN "meetupId" DROP NOT NULL;
ALTER TABLE "comments" ADD COLUMN "routeId" TEXT;
CREATE INDEX "comments_routeId_idx" ON "comments"("routeId");
ALTER TABLE "comments" ADD CONSTRAINT "comments_routeId_fkey"
  FOREIGN KEY ("routeId") REFERENCES "routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "comment_likes" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "comment_likes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "comment_likes_commentId_idx" ON "comment_likes"("commentId");
CREATE UNIQUE INDEX "comment_likes_commentId_userId_key" ON "comment_likes"("commentId", "userId");
ALTER TABLE "comment_likes" ADD CONSTRAINT "comment_likes_commentId_fkey"
  FOREIGN KEY ("commentId") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comment_likes" ADD CONSTRAINT "comment_likes_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "meetup_photos" (
    "id" TEXT NOT NULL,
    "meetupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "caption" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "meetup_photos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "meetup_photos_meetupId_idx" ON "meetup_photos"("meetupId");
CREATE INDEX "meetup_photos_userId_idx" ON "meetup_photos"("userId");
ALTER TABLE "meetup_photos" ADD CONSTRAINT "meetup_photos_meetupId_fkey"
  FOREIGN KEY ("meetupId") REFERENCES "meetups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "meetup_photos" ADD CONSTRAINT "meetup_photos_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
