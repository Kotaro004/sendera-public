-- Sendera — corrección de la descripción en español de Montseny.
-- La migración bilingüe (20261208160000) corrigió el título y los
-- campos en catalán, pero dejó la descripción en español con la
-- errata «Turó de lHome» (sin apóstrofo). Esta migración de datos
-- la corrige a «Turó de l'Home» en las BDs que ya tienen la ruta.
-- Idempotente: UPDATE por título; si la fila no existe o ya tiene
-- el valor correcto, no actualiza nada. No toca coordenadas ni
-- los campos en catalán.

UPDATE "routes" SET "description" = 'Ruta al Turó de l''Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo.', "updatedAt" = NOW() WHERE "title" = 'Montseny: Turó de l''Home des de Fontmartina';
