-- Sendera — migración de datos, Fase 3.
-- Inserta las 4 rutas nuevas de Wikiloc (Garraf, La Mola,
-- Vallvidrera–Tibidabo y Funicular de Sant Joan) a nombre de Marta
-- Soler (marta@sendera.test), la organizadora del seed.
-- Idempotente: solo inserta una ruta si no existe ya otra con ese
-- título (NOT EXISTS). Si Marta no existe en la base de datos donde
-- se aplica (por ejemplo, una BD limpia sin seed), no inserta nada
-- y la migración no falla: así la BD de producción de Render —que ya
-- tiene usuarios y no vuelve a ejecutar el seed— recibe también estas
-- rutas al aplicar las migraciones en el redeploy.
-- Datos orientativos tomados de rutas públicas de Wikiloc (wikiloc.com);
-- descripciones redactadas con palabras propias.

INSERT INTO "routes" ("id", "title", "description", "zone", "distanceKm", "elevationM", "durationMin", "difficulty", "terrainType", "createdById", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Garraf: Garraf – Vallcarca – Sitges', 'Recorrido lineal por el macizo del Garraf siguiendo el GR-92, de la estación de Garraf a Sitges entre viñedos, monte mediterráneo y vistas al mar.', 'Garraf', 15.5, 575, 300, 'MEDIA', 'Sendero', u."id", NOW(), NOW()
FROM "users" u
WHERE u."email" = 'marta@sendera.test'
  AND NOT EXISTS (SELECT 1 FROM "routes" r WHERE r."title" = 'Garraf: Garraf – Vallcarca – Sitges');

INSERT INTO "routes" ("id", "title", "description", "zone", "distanceKm", "elevationM", "durationMin", "difficulty", "terrainType", "createdById", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Sant Llorenç del Munt: La Mola por el Camí dels Monjos', 'Subida clásica a La Mola, el techo del Vallès Occidental, por el Camí dels Monjos desde Matadepera hasta el monasterio románico de la cima.', 'Sant Llorenç del Munt', 5.9, 444, 180, 'FACIL', 'Sendero', u."id", NOW(), NOW()
FROM "users" u
WHERE u."email" = 'marta@sendera.test'
  AND NOT EXISTS (SELECT 1 FROM "routes" r WHERE r."title" = 'Sant Llorenç del Munt: La Mola por el Camí dels Monjos');

INSERT INTO "routes" ("id", "title", "description", "zone", "distanceKm", "elevationM", "durationMin", "difficulty", "terrainType", "createdById", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües', 'Vuelta por Collserola desde el Baixador de Vallvidrera: subida al Tibidabo por senderos y regreso por la Carretera de les Aigües con vistas a Barcelona.', 'Collserola', 11.2, 551, 310, 'MEDIA', 'Sendero', u."id", NOW(), NOW()
FROM "users" u
WHERE u."email" = 'marta@sendera.test'
  AND NOT EXISTS (SELECT 1 FROM "routes" r WHERE r."title" = 'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües');

INSERT INTO "routes" ("id", "title", "description", "zone", "distanceKm", "elevationM", "durationMin", "difficulty", "terrainType", "createdById", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir', 'La excursión clásica de Montserrat: funicular hasta Sant Joan, cima de Sant Jeroni y bajada al monasterio por el Camí Vell.', 'Montserrat', 8.1, 261, 240, 'FACIL', 'Sendero', u."id", NOW(), NOW()
FROM "users" u
WHERE u."email" = 'marta@sendera.test'
  AND NOT EXISTS (SELECT 1 FROM "routes" r WHERE r."title" = 'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir');
