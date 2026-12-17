-- Sendera: ITV de seguridad, bloque 1. Migración aditiva: no borra
-- ni reescribe datos existentes.
--
-- tokenVersion: versión de token del usuario. Va en el JWT y el
-- middleware de auth la compara con la BD en cada petición; sube al
-- cambiar la contraseña, al cambiar el rol y al neutralizar una
-- cuenta demo, invalidando los JWT anteriores.
--
-- demoNeutralizedAt: marcador de neutralización de las cuentas
-- demo del seed (@sendera.test). Queda NULL en las cuentas ya
-- existentes: al arrancar, neutralizeDemoAccounts() les pone una
-- contraseña aleatoria desconocida y rellena esta marca (ver
-- src/lib/demoAccounts.ts). El seed la rellena al crear cuentas
-- nuevas con SEED_PASSWORD.

ALTER TABLE "users" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "demoNeutralizedAt" TIMESTAMP(3);
