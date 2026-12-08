-- Sendera — hacer ORGANIZER la cuenta de Boris (hello@borismitkov.com).
-- Boris, dueño del proyecto, entra con esta cuenta (PARTICIPANT) y no
-- ve el formulario «Programar una quedada»: solo ORGANIZER/ADMIN pueden
-- crear quedadas (requireRole en POST /meetups). Él pidió explícitamente
-- que su cuenta sea organizadora.
-- Idempotente: UPDATE por email con role = 'PARTICIPANT'; si la cuenta
-- aún no existe (0 filas) o ya es ORGANIZER, no cambia nada. No toca
-- ningún otro usuario, ni rutas, ni quedadas, ni coordenadas, ni
-- traducciones.

UPDATE "users" SET "role" = 'ORGANIZER', "updatedAt" = NOW() WHERE "email" = 'hello@borismitkov.com' AND "role" = 'PARTICIPANT';
