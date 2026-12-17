# Sendera

Plataforma de senderismo y quedadas en Barcelona y Catalunya.

Backend en TypeScript + Node.js + PostgreSQL + Prisma + JWT.
Fase 1: auth, rutas, quedadas e inscripciones con control de plazas.
Fase 2: promoción automática de lista de espera, favoritos y
valoraciones, edición/cancelación de quedadas, endpoints `/me`,
paginación, tests de integración, rate limiting y webhooks opcionales
con HookRelay.
Fase 3: búsqueda de texto (`?q=`), notificaciones en la app al
promocionar de lista de espera, plazo de cancelación y confirmación
de asistencia, panel de ADMIN, 4 rutas reales de Wikiloc en el seed
y en producción vía migración de datos, y 7 rutas en total en demo.
Fase 4: filtros en `GET /me/registrations`, email opcional al
promocionar de lista de espera y recordatorios de quedadas próximas,
lista pública de asistentes, fotos de portada de rutas, comentarios
en quedadas, `GET /me` y cambio de contraseña, y documentación
OpenAPI (`docs/openapi.yaml`, servida en `GET /openapi.json` y
`GET /docs`) para el frontend.

## Qué hace en la Fase 1, la Fase 2, la Fase 3, la Fase 4, la Fase 5 y la v0.8.0

- **Auth:** registro y login con contraseña hasheada (bcrypt) y JWT.
  Roles: `PARTICIPANT`, `ORGANIZER`, `ADMIN`. El formulario de
  registro permite elegir entre participar u organizar quedadas
  (`role` opcional: `PARTICIPANT` por defecto, `ORGANIZER` si se
  elige; `ADMIN` no se puede pedir en registro). Un organizador
  puede apuntarse a las quedadas de otros organizadores como
  cualquier participante. Rate limiting por IP
  en `/auth` (por defecto 30 peticiones/minuto; 429 `RATE_LIMITED`).
  En producción (`NODE_ENV=production`) el servidor no arranca si
  `JWT_SECRET` falta o es débil (menos de 32 caracteres).
- **Rutas:** listar (público) y crear (solo `ORGANIZER` / `ADMIN`).
  Campos: título, descripción, zona, distancia, desnivel, duración,
  dificultad (`FACIL` / `MEDIA` / `DIFICIL`) y tipo de terreno.
  El detalle de una ruta incluye su `averageRating`.
- **Mapa y guías de ruta (Fase 5):** cada ruta puede llevar las
  coordenadas de su punto de inicio (`latitude` -90..90,
  `longitude` -180..180) y una guía escrita (`guide`: cómo llegar,
  recorrido, puntos de interés, dificultad y consejos). El detalle
  de la ruta muestra un mapa (Leaflet + teselas Esri World Street
  Map, sin clave API) con un marcador en el punto de inicio y la guía por
  párrafos. El organizador creador o un `ADMIN` puede editar la
  ruta (`PATCH /routes/:id`, parcial). Las 7 rutas del seed ya
  llevan coordenadas verificadas y guía escrita.
- **Métricas y fotos de las vistas (v0.8.0):** el detalle de la ruta
  y el de la quedada muestran un panel con lo que se mira antes de
  salir: distancia, duración a pie, dificultad, desnivel, estado del
  sendero (`trailStatus`: `ABIERTO` / `PRECAUCION` / `CERRADO`, con
  nota), tiempo en coche y en tren (con nota de cómo llegar),
  gasolina estimada (ida y vuelta) y comida cerca del inicio. Si un
  dato está vacío, su fila no se muestra (nunca «—» ni ceros
  inventados). La quedada muestra además la previsión del día en las
  coordenadas de la ruta (Open-Meteo, gratis y sin clave, hasta 16
  días; si la fecha queda más lejos o la API falla, «Previsión no
  disponible» sin romper la página). El detalle de la ruta tiene una
  galería de fotos de las vistas (`RoutePhoto`, máx. 5 por ruta; el
  creador o un `ADMIN` puede añadir por URL https o subir archivo, y
  borrar). Las 7 rutas del seed llevan 2 fotos cada una, de
  Wikimedia Commons (licencia libre, con autor y licencia en el pie).
  Campos opcionales, editables por el creador o `ADMIN` con
  `PATCH /routes/:id` y en el formulario de crear/editar ruta.
  De dónde sale cada dato (ver «Métricas» más abajo): coche con
  OSRM desde Plaça de Catalunya; tren con los tiempos de FGC y
  Rodalies; gasolina con 7 L/100 km y 1,46 €/L (media en España,
  MITECO, 8 dic 2026).
- **Quedadas (meetups):** listar y crear (solo `ORGANIZER` / `ADMIN`).
  Fecha, punto de encuentro, plazas totales y estado
  (`ABIERTA` / `COMPLETA` / `CANCELADA`). El organizador creador o
  un `ADMIN` puede editarla (`PATCH /meetups/:id`: fecha, punto de
  encuentro, plazas, descripción) y cancelarla
  (`POST /meetups/:id/cancel`), lo que cancela también sus
  inscripciones `CONFIRMADA` / `LISTA_ESPERA` y sus propuestas
  abiertas de cambio de fecha (v0.7.0). Al ampliar las plazas,
  se promociona la lista de espera.
- **Propuestas de cambio de día/hora (v0.7.0):** un inscrito con
  plaza `CONFIRMADA` puede proponer otra fecha y hora para la
  quedada (`POST /meetups/:id/proposals`, motivo opcional, fecha
  futura; solo una propuesta `ABIERTA` por quedada). Votan quienes
  tenían plaza confirmada al crear la propuesta (conjunto fijo: la
  lista de espera ve la propuesta pero no vota; quien se apunta
  después tampoco); el voto del proponente cuenta como SÍ y cada
  voto se puede cambiar mientras la propuesta siga abierta. Cuando
  todos los votantes han votado, la mayoría decide: si SÍ > NO la
  propuesta se `ACEPTA` y la fecha de la quedada cambia a la
  propuesta en la misma transacción; si no, se `RECHAZA`. Al
  resolverse se notifica en la app a todos los inscritos (español
  y catalán). El proponente, el organizador o un `ADMIN` pueden
  cancelar una propuesta abierta. Si un votante cancela su
  inscripción, se borra su voto y se re-evalúa la resolución.
- **Modo oscuro (v0.7.0):** interruptor sol/luna en la cabecera.
  Se guarda en `localStorage` como `sendera.theme`; sin preferencia
  guardada se sigue la del sistema (`prefers-color-scheme`). El tema
  se aplica con `data-theme` en `<html>` (también con un script en
  línea en `public/index.html` para aplicarlo antes del primer
  pintado). Paleta oscura en `web/src/styles.css` con variables CSS;
  las teselas del mapa se quedan claras.
- **Inscripciones:** inscribirse y cancelar la propia inscripción.
  Control de plazas en transacción con bloqueo explícito
  (`SELECT … FOR UPDATE` sobre la quedada): si no quedan plazas
  confirmadas, la inscripción entra en `LISTA_ESPERA`. Al cancelar
  una inscripción, la primera de la lista de espera promociona
  automáticamente a `CONFIRMADA` en la misma transacción. Un usuario
  no puede inscribirse dos veces a la misma quedada
  (índice único `meetupId + userId`).
- **Favoritos y valoraciones de rutas:** marcar/quitar favorita
  (`POST` / `DELETE /routes/:id/favorite`), ver favoritas
  (`GET /me/favorites`), valorar una ruta de 1 a 5 con comentario
  opcional (`POST /routes/:id/ratings`, una por usuario y ruta,
  actualizable) y listar valoraciones con su media
  (`GET /routes/:id/ratings`).
- **Endpoints `/me`:** `GET /me` (perfil propio: id, nombre, email,
  rol y fecha de creación, sin hash), `GET /me/meetups` (quedadas que
  organizo), `GET /me/registrations` (mis inscripciones, con estado y
  quedada; Fase 4: filtros `?dateFrom=&dateTo=&status=` combinables
  con la paginación) y `GET /me/favorites` (mis rutas favoritas).
- **Auth para el frontend (Fase 4):** `POST /auth/change-password`
  (autenticado: `currentPassword` + `newPassword` de mínimo 8
  caracteres; el token actual sigue siendo válido tras el cambio).
- **Paginación y filtros:** `GET /routes` y `GET /meetups` aceptan
  `?page=&limit=&zone=&difficulty=&dateFrom=&dateTo=` y devuelven
  `{ data, page, limit, total, totalPages }`. `dateFrom`/`dateTo` son
  fechas ISO y filtran por la fecha de la quedada.
- **Búsqueda de texto (Fase 3):** `GET /routes` y `GET /meetups`
  aceptan `?q=`, insensible a mayúsculas y combinable con los filtros
  y la paginación. En rutas busca en título, descripción y zona; en
  quedadas, en el título de la ruta, el punto de encuentro y la
  descripción.
- **Notificaciones en la app (Fase 3):** cuando una inscripción pasa
  de `LISTA_ESPERA` a `CONFIRMADA` (al cancelar otro participante o
  al ampliar plazas), se crea una `Notification` para ese usuario
  (“¡Tienes plaza en \<ruta\>!”) en la misma transacción.
  `GET /me/notifications` (paginado, más recientes primero),
  `GET /me/notifications/unread-count` y
  `PATCH /me/notifications/:id/read`. Cada usuario solo ve las suyas.
- **Plazo de cancelación y asistencia (Fase 3):** cada quedada tiene
  `cancelCutoffHours` (entero, por defecto 24, editable por el
  organizador al crearla o editarla). Cancelar una inscripción menos
  de ese plazo antes de la quedada devuelve 400
  (`CANCELLATION_CLOSED`). La confirmación de asistencia es
  `POST /meetups/:id/registrations/me/confirm` (solo si la inscripción
  está `CONFIRMADA` y la quedada no ha empezado); el organizador ve
  quién ha confirmado en el detalle de la quedada
  (`attendanceConfirmed` en cada inscripción).
- **Webhooks opcionales con HookRelay:** si `HOOKRELAY_URL` está
  configurada en `.env`, al crear, cancelar o promocionar una
  inscripción y al cancelar una quedada se emite un `POST` con
  `{ event, meetupId, userId, status }` (eventos
  `registration.created`, `registration.cancelled`,
  `registration.promoted` y `meetup.cancelled`). Sin la variable,
  no se emite nada y la app funciona igual. Los errores del webhook
  nunca rompen la operación (timeout 3 s).
- **Panel de ADMIN (Fase 3):** endpoints bajo `/admin`, solo rol
  `ADMIN`: `GET /admin/stats` (totales de usuarios, rutas, quedadas,
  inscripciones por estado y notificaciones sin leer),
  `GET /admin/users` (paginado, filtro `?role=`),
  `PATCH /admin/users/:id/role` (cambiar rol; un admin no puede
  cambiarse el suyo) y `DELETE /admin/routes/:id` y
  `DELETE /admin/meetups/:id` (borrado moderado). Un `PARTICIPANT`
  recibe 403 en todos ellos.
- **Email opcional al promocionar (Fase 4):** cuando una inscripción
  promociona de `LISTA_ESPERA` a `CONFIRMADA`, además de la
  notificación en la app (Fase 3) y del webhook `registration.promoted`
  (si `HOOKRELAY_URL` está puesta), se envía un email al usuario si
  el SMTP está configurado (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS`, `SMTP_FROM`; ver Variables de entorno). Sin SMTP no se
  envía nada y nada falla: mismo patrón que los webhooks. El email se
  envía después de responder, fuera de la transacción de cancelación.
- **Recordatorios y asistentes (Fase 4):** el detalle de quedada
  (`GET /meetups/:id`) incluye `attendees`, una lista pública con el
  nombre de cada usuario con inscripción `CONFIRMADA` y si confirmó
  asistencia (`attendanceConfirmed`), sin exponer emails. Las
  inscripciones del detalle tampoco exponen emails.
  `npm run reminders` ejecuta `scripts/reminders.ts`: busca las
  quedadas de las próximas 24 horas con sus inscritos confirmados y,
  si el SMTP está configurado, les envía un recordatorio por email;
  si no, solo lo registra en log. Para enviarlos de verdad hay que
  programarlo (ver abajo, “Recordatorios”).
- **Fotos de portada y comentarios (Fase 4):** cada ruta tiene
  `coverImageUrl` (opcional). `POST /routes/:id/cover` sube una foto
  (multipart, campo `cover`, solo jpeg/png/webp, máximo 5 MB, solo el
  organizador creador o un `ADMIN`); se guarda en disco bajo
  `public/uploads/` y se sirve en `/uploads/...`. En el plan Free de
  Render el disco es efímero: las fotos se pierden al redeplegar o
  reiniciar el servicio. Los comentarios de quedadas son el modelo
  `Comment` (`id`, `meetupId`, `userId`, `text` máx. 500 caracteres,
  `createdAt`): `GET /meetups/:id/comments` (público, paginado),
  `POST /meetups/:id/comments` (autenticado) y
  `DELETE /meetups/:id/comments/:commentId` (autor o `ADMIN`).
- **Documentación OpenAPI (Fase 4):** `docs/openapi.yaml` describe
  TODOS los endpoints (auth, rutas, favoritos, valoraciones, quedadas,
  inscripciones, `/me`, notificaciones, admin, comentarios y subida
  de portada) con su autenticación, parámetros, bodies y respuestas
  de error. Se sirve en `GET /openapi.json` (JSON) y se explica en
  `GET /docs` (página HTML). Es la fuente de verdad para construir
  el frontend sin adivinar.
- **Frontend React:** el código está en `web/src` (React + esbuild)
  y se compila a `public/app.js` + `public/styles.css`, servidos por
  el propio servidor en `http://localhost:3000/`. Permite iniciar
  sesión, ver rutas y quedadas con filtros, buscador y paginación,
  inscribirse, cancelar, crear rutas (como ORGANIZER), marcar
  favoritas, valorar, ver “mis cosas” (con notificaciones y contador
  de no leídas), confirmar asistencia, editar/cancelar quedadas como
  organizador y, si eres ADMIN, ver el panel de administración
  (estadísticas, usuarios y cambio de rol). La pantalla de entrada
  no muestra las cuentas del seed.
  El frontend se compila en cada despliegue (ver “Frontend (React)”
  abajo): el bundle versionado en `public/` es solo un fallback y
  el build lo sobrescribe. Sin logo nuevo: diseño simple.
- **Seed y E2E:** `prisma/seed.ts` crea los datos de demo y
  `scripts/e2e.sh` prueba el flujo completo por HTTP (Fase 1 + Fase 2
  + Fase 3 + Fase 4, ver abajo).

## Recordatorios (Fase 4)

`scripts/reminders.ts` no es un servidor: es un script que se ejecuta
una vez y termina. Busca las quedadas que empiezan en las próximas
24 horas (por defecto; `npm run reminders -- --hours 48` para otra
ventana) con sus inscritos confirmados y, si el SMTP está configurado,
les envía un recordatorio por email; si no, solo escribe en el log
cuántas quedadas y cuántos recordatorios habría enviado.

```bash
npm run reminders            # próximas 24 h
npm run reminders -- --hours 48
```

Para que los recordatorios lleguen de verdad hay que programar el
script con un cron externo (por ejemplo, una vez al día por la
mañana) o ejecutarlo a mano. En Render (plan Free) no hay cron
integrado y no existe un endpoint HTTP para dispararlo (a propósito:
no se expone la BD por HTTP). Un cron externo debe ejecutar el
script con la `DATABASE_URL` de producción, por ejemplo desde un
trabajo programado en otro host o en CI. Sin SMTP configurado, el
script solo registra en log lo que habría enviado.

## Seed (datos de demo)

```bash
npm run db:seed
# o: npx tsx prisma/seed.ts
```

Crea 5 usuarios (Marta ORGANIZER; admin@sendera.test ADMIN; Jordi,
Laia y Pol PARTICIPANT), 7 rutas y 1 quedada en Collserola
con 2 plazas (Jordi y Laia CONFIRMADA, Pol en LISTA_ESPERA).
Contraseña de todos: la de la variable de entorno `SEED_PASSWORD`
(mínimo 12 caracteres, ver `.env.example`). No hay ninguna contraseña
por defecto en el código: sin `SEED_PASSWORD` el seed no se ejecuta
(en producción, si falta, las cuentas se crean con una contraseña
aleatoria que nadie conoce).
Las 7 rutas son: Collserola Tibidabo–Vallvidrera, Montserrat Sant
Jeroni, Montseny Turó de l'Home y 4 rutas reales de Wikiloc
(Garraf–Vallcarca–Sitges, La Mola por el Camí dels Monjos en Sant
Llorenç del Munt, Baixador de Vallvidrera–Tibidabo–Carretera de les
Aigües en Collserola y Funicular de Sant Joan–Sant Jeroni–Monestir
en Montserrat), con distancia, desnivel, duración y dificultad reales
tomadas de las fichas públicas de Wikiloc y descripciones redactadas
con palabras propias. Atribución: los datos de esas 4 rutas son
orientativos, tomados de rutas públicas de Wikiloc (wikiloc.com).
Cada una de las 7 rutas lleva además sus coordenadas de inicio
verificadas y su guía escrita (Fase 5, ver
`src/lib/routeGuides.ts`): Plaça del Tibidabo, estación FGC de
Monistrol de Montserrat, Fontmartina (GR 5.2), Plaça de l'Estació
de Garraf, Camí dels Monjos en Matadepera, Baixador de
Vallvidrera y estación superior del Funicular de Sant Joan.
El seed es idempotente: se puede ejecutar tantas veces como se quiera.
`npx prisma migrate reset` lo ejecuta solo al final.
La lógica está en `src/lib/seed.ts` y `prisma/seed.ts` es solo el
envoltorio para ejecutarlo a mano.

**Neutralización de cuentas demo (ITV de seguridad):** las cuentas
`@sendera.test` creadas antes de este arreglo tenían una contraseña
pública. Al arrancar el servidor —siempre, no solo con
`SEED_ON_BOOT`— `neutralizeDemoAccounts()` (`src/lib/demoAccounts.ts`)
les pone una contraseña aleatoria desconocida, incrementa su
`tokenVersion` (invalida sus JWT) y rellena `demoNeutralizedAt`, sin
borrar su contenido. Es idempotente y cubre también
`admin@sendera.test` si existe. Las cuentas creadas después por el
seed llevan la marca puesta (su contraseña sale de `SEED_PASSWORD`),
así que no se neutralizan. Para recuperar acceso a una cuenta demo
neutralizada hay que ponerle una contraseña nueva directamente en la
BD o volver a sembrar (el seed borra y recrea los datos de demo).

**Siembra automática al arrancar:** si `SEED_ON_BOOT=true` y la base
de datos está vacía (0 usuarios), el servidor siembra los datos de
demo al arrancar (ver `src/index.ts`). Si ya hay usuarios, no hace
nada; si el seed falla, el servidor arranca igualmente con la BD
vacía. En Render va en `true` (ver `render.yaml`), porque el plan
Free no tiene Shell y es la única forma de poblar la BD de producción.
En local va en `false` por defecto (ver `.env.example`).

**Usuario ADMIN en producción:** el seed solo corre si la BD está
vacía, así que en producción (donde ya hay usuarios) el usuario
`admin@sendera.test` no aparece solo. Para hacer admin a un usuario
existente, con la BD de producción (o con Prisma Studio):

```sql
UPDATE "users" SET "role" = 'ADMIN' WHERE "email" = 'marta@sendera.test';
```

o con Prisma, en un script con `DATABASE_URL` de producción:

```ts
await prisma.user.update({ where: { email: 'marta@sendera.test' }, data: { role: 'ADMIN' } });
```

## Migración de datos de Wikiloc (Fase 3)

`prisma/migrations/20261208020516_wikiloc_routes/migration.sql` es
una **migración de datos** (no de esquema): inserta las 4 rutas
nuevas de Wikiloc a nombre de Marta Soler (`marta@sendera.test`),
la organizadora del seed, con `INSERT … SELECT … WHERE NOT EXISTS`
por título. Es **idempotente** (aplicarla dos veces no duplica nada)
y **no falla si Marta no existe**: en ese caso no inserta nada
(por ejemplo, en una BD limpia sin seed). Existe porque el seed
solo corre si la BD está vacía, así que la BD de producción de
Render —que ya tiene usuarios— no recibiría las rutas nuevas solo
con el seed: al redeplegar, `npm run start:prod` ejecuta
`prisma migrate deploy` y esta migración las inserta allí también.
Las 4 rutas son las mismas que añade el seed (mismos títulos y
datos), así que en una BD nueva no hay duplicados: el seed borra y
recrea las rutas del seed por título.

## Migración de datos de coordenadas y guías (Fase 5)

`prisma/migrations/20261208032805_route_coords_guide/migration.sql`
añade las columnas `latitude`, `longitude` y `guide` a `routes`, y
`prisma/migrations/20261208032806_route_coords_guide_data/migration.sql`
es una **migración de datos** (no de esquema): rellena las
coordenadas del punto de inicio y la guía escrita de las 7 rutas
del seed con `UPDATE … WHERE title = …`. Es **idempotente**
(aplicarla dos veces deja los mismos valores) y **no falla si una
ruta no existe**: en ese caso no actualiza nada. Existe por el
mismo motivo que la de Wikiloc: el seed solo corre si la BD está
vacía, así que la BD de producción de Render —que ya tiene las
rutas— no recibiría coordenadas ni guías solo con el seed: al
redeplegar, `npm run start:prod` ejecuta `prisma migrate deploy`
y esta migración las rellena allí también. Las coordenadas están
verificadas (ver `src/lib/routeGuides.ts`) y las guías están
redactadas con palabras propias; los datos de Garraf, La Mola,
Vallvidrera–Tibidabo y Funicular de Sant Joan son orientativos y
proceden de rutas públicas de Wikiloc (wikiloc.com).

## Migración de contenido bilingüe (v0.6.0)

`prisma/migrations/20261208160000_bilingual_content/migration.sql`
añade las columnas `descriptionCa` y `guideCa` a `routes`,
`descriptionCa` a `meetups` y `titleCa`/`messageCa` a
`notifications`, y es una **migración de datos** (no solo de
esquema): rellena la descripción y la guía en catalán de las 7
rutas del seed con `UPDATE … WHERE title = …`, corrige el título
de Montseny (`Turó de lHome` → `Turó de l'Home`) y la descripción
de la quedada de ejemplo (decía «domingo» y la quedada es un
martes; en español queda «Quedada por Collserola. Ritmo
tranquilo.» y en catalán «Trobada per Collserola. Ritme
tranquil.»). Es **idempotente** y **no falla si una fila no
existe**. No toca los valores en español (salvo esas dos erratas)
ni las coordenadas. Los textos catalanes viven en
`src/lib/routeGuides.ts`, que es la única fuente: el seed y esta
migración usan los mismos valores.

## Migración de datos de métricas (v0.8.0)

`prisma/migrations/20261208171001_route_metrics_data/migration.sql`
rellena las métricas de las 7 rutas del seed con `UPDATE …
WHERE title = …` y siembra sus 2 fotos por ruta (14 en total)
con `INSERT … SELECT … FROM routes WHERE title = …`, tras
borrar las fotos anteriores de esas rutas. Es **idempotente** y
**no falla si una fila no existe**. No toca coordenadas, guías ni
traducciones. La única fuente es `src/lib/routeMetrics.ts`: el
seed y esta migración usan los mismos valores.

### Métricas: de dónde sale cada dato

- **Coche (`driveKm`, `driveMinutes`):** distancia y tiempo por
  carretera desde Plaça de Catalunya, Barcelona (41.3864, 2.1700)
  hasta el punto de inicio de cada ruta, calculados con OSRM
  (router.project-osrm.org, gratis y sin clave) el 8 dic 2026.
- **Tren (`transitMinutes`, `transitNote`):** tiempos reales de
  FGC y Rodalies desde Barcelona hasta la estación más cercana,
  según la información pública de los operadores (fgc.cat,
  rodalies.gencat.cat). Montseny (Fontmartina) no tiene transporte
  público directo: `transitMinutes` queda vacío y la nota explica
  la alternativa (R2 Nord a Sant Celoni + taxi o coche compartido).
- **Gasolina (`fuelCostEur`):** coste estimado ida y vuelta con
  7 L/100 km y gasolina 95 a 1,46 €/L (media en España, MITECO,
  8 dic 2026), redondeado a 0,50 €. Es orientativo, no un precio
  exacto: `driveKm * 2 * 7/100 * 1,46`.
- **Comida (`foodInfo`):** bares, restaurantes o tiendas cerca
  del inicio, o aviso de que no hay nada y hay que llevar comida
  y agua (Fontmartina, y entre Monistrol y el monasterio).
- **Estado del sendero (`trailStatus`, `trailStatusNote`):** si el
  sendero existe y se puede hacer. Las 7 rutas están `ABIERTO`;
  Montseny y Montserrat llevan nota de hielo/niebla en invierno.
  No se inventa ningún cierre.
- **Fotos:** 2 por ruta, de Wikimedia Commons (licencia libre, con
  autor y licencia en el pie). URLs comprobadas: todas devuelven
  `image/jpeg`. La galería admite además fotos subidas por el
  creador de la ruta o un ADMIN.
- **Previsión del día:** Open-Meteo
  (`api.open-meteo.com/v1/forecast`, gratis y sin clave;
  `temperature_2m_max`/`min`, `precipitation_probability_max`,
  `weathercode`, zona `Europe/Madrid`), consultada directamente
  desde el frontend en las coordenadas de la ruta. Cubre hasta
  16 días; si la fecha queda más lejos o la API falla, se muestra
  «Previsión no disponible» sin romper la página. La CSP permite
  `api.open-meteo.com` en `connect-src` y `upload.wikimedia.org` /
  `thumb.wikimedia.org` en `img-src`.

## Prueba end-to-end (E2E)

```bash
bash scripts/e2e.sh
# o: npm run e2e
```

Prueba por HTTP, sin mocks: salud, registro y login, creación de
3 rutas y 1 quedada de 2 plazas, inscripciones (2 CONFIRMADA,
1 LISTA_ESPERA), duplicado (409 `ALREADY_REGISTERED`), cancelación
con promoción automática de lista de espera (Pol pasa a CONFIRMADA),
errores (sin token 401, PARTICIPANT creando ruta 403, contraseña
incorrecta 401, body inválido 400, ruta inexistente 404), las
novedades de la Fase 2: favoritos y valoraciones, edición y
cancelación de quedadas, endpoints `/me` y paginación/filtros, y
las novedades de la Fase 3 (sección 14): búsqueda de texto
(`q=collserola`, `q=MONTSERRAT` insensible a mayúsculas, `q` sin
resultados, `q` combinado con `zone`, `q=tibidabo` y
`q=collserola` en quedadas), notificaciones (Pol tiene 1
`PROMOTED` sin leer, contador 1 → marcar leída → 0; Jordi 0),
plazo de cancelación (quedada a 2 h con plazo 24 h → 400
`CANCELLATION_CLOSED`; con plazo 0 se puede cancelar; editar el
plazo a 48), confirmación de asistencia (Jordi 200, Laia sin
inscripción activa 404, en lista de espera 400, el detalle de la
quedada muestra quién confirmó) y checks negativos del panel de
ADMIN (PARTICIPANT 403, sin token 401). El flujo positivo de ADMIN
está cubierto en los tests de integración, porque el E2E no puede
crear un usuario ADMIN por la API. Y las novedades de la Fase 4
(secciones 15–17): versión 0.7.0 en `/health`, `GET /me` y cambio
de contraseña (actual incorrecta 401, nueva corta 400, la antigua
deja de servir, el token sigue válido), asistentes públicos en el
detalle de la quedada (2 asistentes, sin emails), OpenAPI
(`GET /openapi.json` válido con los endpoints nuevos y `GET /docs`),
comentarios (crear, validar, listar, borrar con 403/404) y subida
de portada (403, sin archivo 400, tipo no válido `INVALID_FILE`,
ruta inexistente 404, subida correcta y foto servida en
`/uploads/`). Y las novedades de la Fase 5 (sección 18): versión
0.6.0 en `/health`, crear ruta con coordenadas y guía y verlas en
el detalle, `PATCH /routes/:id` (la creadora edita, otra
organizadora 403, participante 403, sin token 401, inexistente
404, latitud/longitud fuera de rango 400, los campos no enviados
quedan igual), OpenAPI con el `PATCH` y los campos nuevos, la CSP
permite las teselas de Esri y sigue limitando los scripts
a `'self'`, y el frontend compilado incluye el mapa (Leaflet con
teselas de Esri, contenedor `.route-map` y CSS de Leaflet)
y la guía. Y el contenido bilingüe (sección 19): versión 0.6.0
en `/health`, crear y editar ruta y quedada con `descriptionCa` /
`guideCa`, búsqueda por texto solo en catalán y el bundle con el
diccionario en catalán. Y el registro como organizador (sección
20): registro `ORGANIZER`, `PARTICIPANT` por defecto, `ADMIN`
rechazado y un organizador apuntado a la quedada de otro. Y las
propuestas de cambio de fecha y el modo oscuro (sección 21,
v0.7.0): propuesta con voto automático del proponente, segunda
propuesta 409, mayoría que acepta y cambia la fecha, notificación
`PROPOSAL_ACCEPTED`, y el bundle con las cadenas de propuestas,
`sendera.theme` y la paleta oscura en `styles.css`.
Resultado verificado en esta VM: **247 PASS, 0 FAIL**.

Nota: el E2E registra los mismos emails del seed, así que hay que
ejecutarlo con la BD limpia (`npx prisma migrate reset --force --skip-seed`)
o volver a sembrar después con `npm run db:seed`.

## Puesta en marcha en esta VM (sin Docker)

En esta VM no hay Docker, así que la BD es PostgreSQL 16 real
instalado con `apt` (Ubuntu 24.04, paquete `postgresql-16`).
El clúster se arranca con `pg_ctlcluster 16 main start` y escucha
en `localhost:5432`. Usuario/BD `sendera` (contraseña de desarrollo
en `docker-compose.yml` / `.env.example`, solo local).

Además, en esta VM la descarga de binarios de Prisma desde Node
falla con `ECONNRESET` por el proxy (también `prisma migrate deploy`).
Los binarios ya están descargados en `node_modules/@prisma/engines/`
y hay que exportar estas dos variables antes de `generate`/`migrate`:

```bash
export PRISMA_SCHEMA_ENGINE_BINARY=$PWD/node_modules/@prisma/engines/schema-engine-debian-openssl-3.0.x
export PRISMA_QUERY_ENGINE_LIBRARY=$PWD/node_modules/@prisma/engines/libquery_engine-debian-openssl-3.0.x.so.node
```

Con eso, el flujo completo en esta VM es:

```bash
pg_ctlcluster 16 main start            # si la BD no está levantada
cd ~/workspace/sendera
npm install
cp .env.example .env                   # rellenar JWT_SECRET
npm run prisma:generate:local          # o prisma generate con las variables de arriba
npx prisma migrate deploy              # con las variables de arriba
npm run db:seed                        # datos de demo
npx tsx src/index.ts                   # servidor en http://localhost:3000
```

El servidor de esta verificación quedó arrancado en segundo plano
(log en `/tmp/sendera-server.log`, pid en `/tmp/sendera-server.pid`).
Para pararlo: `kill $(cat /tmp/sendera-server.pid)` — ojo, hay que
matar también el proceso hijo de `tsx` si se rearranca a mano, o el
puerto 3000 seguirá ocupado y el nuevo arranque dará `EADDRINUSE`.

## Requisitos

- Node.js 20 o superior
- Docker y Docker Compose (solo para la base de datos local)
- PostgreSQL 16 (viene en `docker-compose.yml`)

## Instalación

```bash
cd sendera
npm install
cp .env.example .env
# Edita .env si quieres cambiar el secreto JWT o el puerto.
# No subas nunca un .env real a git.
```

## Base de datos

Levantar PostgreSQL local:

```bash
npm run db:up
# o: docker compose up -d db
```

Crear / aplicar migraciones (con la BD levantada):

```bash
npm run prisma:migrate
# Equivale a: npx prisma migrate dev
```

Generar el cliente Prisma (sin BD también funciona):

```bash
npm run prisma:generate
```

> Nota del entorno donde se creó este proyecto (diciembre de 2026):
> la descarga de los binarios de Prisma desde Node fallaba con
> `ECONNRESET` por el proxy de salida, aunque `curl` sí descargaba
> los mismos archivos. Los binarios se descargaron con `curl` y se
> colocaron en `node_modules/@prisma/engines/` y en
> `~/.cache/prisma/`. En una máquina normal, `npm install` descarga
> esos binarios solo con el postinstall y no hace falta nada de esto.
> Si en tu máquina `prisma generate` falla igual, usa el atajo
> local, que apunta a los binarios ya descargados:
>
> ```bash
> npm run prisma:generate:local
> ```
>
> En tu máquina, con Docker y red normal, el flujo es
> `npm install` → `npm run db:up` → `npm run prisma:migrate` →
> `npm run dev`, sin atajos.

Ver la BD en el navegador:

```bash
npm run prisma:studio
```

Parar la BD:

```bash
npm run db:down
```

La migración inicial está en `prisma/migrations/20261208000000_init/migration.sql`
y coincide con `prisma/schema.prisma`.

## Arrancar el servidor

Con la BD levantada y las migraciones aplicadas:

```bash
npm run dev
# Servidor en http://localhost:3000
```

Comprobar que responde (no necesita BD):

```bash
curl http://localhost:3000/health
# {"status":"ok","service":"sendera","version":"0.8.0"}
```

Producción (compilar y arrancar):

```bash
npm run build
npm start
```

## Variables de entorno

Ver `.env.example`. Obligatorias:

- `DATABASE_URL` — PostgreSQL, por ejemplo
  `postgresql://sendera:sendera_dev@localhost:5432/sendera?schema=public`
- `JWT_SECRET` — secreto largo y aleatorio. Sin valor por defecto.
  En producción (`NODE_ENV=production`) debe tener al menos 32
  caracteres y no ser un valor débil conocido, o el servidor no arranca.
- `JWT_EXPIRES_IN` — por defecto `24h`; valores mayores se recortan a `24h` (ITV de seguridad)
- `PORT` — por defecto `3000`
- `NODE_ENV` — `development` / `production`

Opcionales:

- `HOOKRELAY_URL` — URL del endpoint de HookRelay (o compatible).
  Si se define, se emite un webhook al crear, cancelar o promocionar
  una inscripción y al cancelar una quedada. Si no se define, no se
  emite nada.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` —
  servidor SMTP para los emails de la Fase 4 (promoción de lista de
  espera y recordatorios de `npm run reminders`). `SMTP_USER` y
  `SMTP_PASS` son opcionales: algunos servidores no exigen
  autenticación. Sin `SMTP_HOST` no se envía ningún email y la app
  funciona igual. No inventes credenciales: pon las reales en `.env`
  (nunca en el repositorio).
- `SEED_ON_BOOT` — `true` siembra los datos de demo al arrancar
  (solo si la BD está vacía). En Render va en `true` porque el plan
  Free no tiene Shell; en local, `false`.
- `SEED_PASSWORD` — contraseña de las cuentas demo del seed (mínimo
  12 caracteres). Obligatoria para sembrar en local; en Render la
  genera `render.yaml` (`generateValue`) y se consulta en el panel.
  Sin ella no hay contraseña por defecto: en producción las cuentas
  demo se crean con una aleatoria desconocida.
- `RATE_LIMIT_AUTH_MAX` — peticiones por ventana en `/auth`
  (por defecto `30`)
- `RATE_LIMIT_AUTH_WINDOW_MS` — ventana del rate limiting en ms
  (por defecto `60000`)
- `TEST_DATABASE_URL` — BD de PostgreSQL para los tests de integración
  (por defecto `postgresql://sendera:sendera_dev@localhost:5432/sendera_test?schema=public`)

## Endpoints (Fase 1, Fase 2, Fase 3, Fase 4 y Fase 5)

Base: `http://localhost:3000`

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| GET | `/health` | — | Salud del servidor (`{ status, service, version }`) |
| GET | `/openapi.json` | — | Documentación OpenAPI 3.0 en JSON (Fase 4) |
| GET | `/docs` | — | Página HTML con enlaces a la documentación (Fase 4) |
| POST | `/auth/register` | — | Registro. Body: `name`, `email`, `password`, `role?` (`PARTICIPANT` o `ORGANIZER`) |
| POST | `/auth/login` | — | Login. Devuelve `{ user, token }` |
| POST | `/auth/change-password` | Bearer | Cambiar mi contraseña. Body: `currentPassword`, `newPassword` (mín. 8). Invalida todos los tokens anteriores y devuelve `{ user, token }` con un token nuevo |
| GET | `/routes` | — | Listar rutas, paginado. Filtros: `?q=&zone=&difficulty=&page=&limit=`. Devuelve `{ data, page, limit, total, totalPages }` |
| GET | `/routes/:id` | — | Una ruta, con sus quedadas, `averageRating`, `coverImageUrl`, coordenadas de inicio (`latitude`, `longitude`) y guía (`guide`, null si no las tiene) (Fase 5), métricas (`driveKm`, `driveMinutes`, `transitMinutes`/`transitNote`, `fuelCostEur`, `foodInfo`, `trailStatus`/`trailStatusNote`, con sus versiones `Ca`) y galería `photos` (v0.8.0) |
| POST | `/routes` | Bearer + `ORGANIZER`/`ADMIN` | Crear ruta. Campos opcionales (Fase 5): `latitude` (-90..90), `longitude` (-180..180) y `guide` (máx. 20000 caracteres). Campos opcionales (v0.8.0): `driveKm` (> 0), `driveMinutes` (> 0), `transitMinutes` (> 0), `transitNote`/`transitNoteCa` (máx. 1000), `fuelCostEur` (>= 0), `foodInfo`/`foodInfoCa` (máx. 2000), `trailStatus` (`ABIERTO`/`PRECAUCION`/`CERRADO`), `trailStatusNote`/`trailStatusNoteCa` (máx. 1000) |
| PATCH | `/routes/:id` | Bearer 🔒 creador o `ADMIN` | Editar ruta (parcial). Body: cualquiera de `title`, `description`, `zone`, `distanceKm`, `elevationM`, `durationMin`, `difficulty`, `terrainType`, `latitude`, `longitude`, `guide`. Solo se actualizan los campos enviados (Fase 5). Desde v0.8.0 también: `driveKm`, `driveMinutes`, `transitMinutes`, `transitNote`/`transitNoteCa`, `fuelCostEur`, `foodInfo`/`foodInfoCa`, `trailStatus`, `trailStatusNote`/`trailStatusNoteCa` |
| POST | `/routes/:id/photos` | Bearer 🔒 creador o `ADMIN` | Añadir una foto de las vistas (v0.8.0): archivo en multipart (campo `photo`, jpeg/png/webp, máx. 5 MB) o URL externa https en JSON (`imageUrl`, `caption?`, `captionCa?`). Máximo 5 fotos por ruta (400) |
| DELETE | `/routes/:id/photos/:photoId` | Bearer 🔒 creador o `ADMIN` | Borrar una foto de las vistas (v0.8.0). Si era un archivo subido, también se borra de disco |
| POST | `/routes/:id/cover` | Bearer + creador o `ADMIN` | Subir foto de portada (multipart, campo `cover`, jpeg/png/webp, máx. 5 MB). Devuelve la ruta con `coverImageUrl` (Fase 4) |
| POST | `/routes/:id/favorite` | Bearer | Marcar ruta como favorita (idempotente, 201) |
| DELETE | `/routes/:id/favorite` | Bearer | Quitar favorita |
| POST | `/routes/:id/ratings` | Bearer | Valorar 1–5 con comentario opcional. Una por usuario y ruta, actualizable |
| GET | `/routes/:id/ratings` | — | Valoraciones paginadas, con `average` y `total` |
| GET | `/meetups` | — | Listar quedadas, paginado. Filtros: `?q=&zone=&difficulty=&dateFrom=&dateTo=&status=&page=&limit=` |
| GET | `/meetups/:id` | — | Una quedada, con inscripciones (incluye `attendanceConfirmed`) y `attendees` públicos (nombre + asistencia confirmada, sin emails) (Fase 4) |
| POST | `/meetups` | Bearer + `ORGANIZER`/`ADMIN` | Crear quedada. Body: `routeId`, `dateTime` (ISO), `meetingPoint`, `totalSpots`, `description?`, `cancelCutoffHours?` (0–720, por defecto 24) |
| PATCH | `/meetups/:id` | Bearer + organizador creador o `ADMIN` | Editar quedada. Body parcial: `dateTime`, `meetingPoint`, `totalSpots`, `description`, `cancelCutoffHours`. No se puede editar si está `CANCELADA` |
| POST | `/meetups/:id/cancel` | Bearer + organizador creador o `ADMIN` | Cancelar quedada. Sus inscripciones pasan a `CANCELADA` |
| POST | `/meetups/:id/proposals` | Bearer + plaza confirmada | Proponer otro día/hora (v0.7.0). Body: `proposedDateTime` (ISO, futura), `note?` (máx. 500). Solo una propuesta abierta por quedada (409) |
| GET | `/meetups/:id/proposals` | Bearer + inscrito, organizador o `ADMIN` | Listar las propuestas de cambio de fecha de una quedada (v0.7.0) |
| POST | `/meetups/:id/proposals/:proposalId/vote` | Bearer + votante | Votar en una propuesta abierta (v0.7.0). Body: `vote` (true = a favor, false = en contra). El voto se puede cambiar |
| POST | `/meetups/:id/proposals/:proposalId/cancel` | Bearer + proponente, organizador o `ADMIN` | Cancelar una propuesta abierta (v0.7.0) |
| POST | `/meetups/:meetupId/registrations` | Bearer | Inscribirse. Si no hay plazas, entra en lista de espera |
| DELETE | `/meetups/:meetupId/registrations/me` | Bearer | Cancelar la propia inscripción. Promociona la primera de la lista de espera y devuelve `promoted`. Dentro del plazo de cancelación, 400 `CANCELLATION_CLOSED` |
| POST | `/meetups/:id/registrations/me/confirm` | Bearer | Confirmar asistencia (solo si la inscripción está `CONFIRMADA` y la quedada no ha empezado) |
| GET | `/meetups/:id/comments` | — | Comentarios de la quedada, paginados (Fase 4) |
| POST | `/meetups/:id/comments` | Bearer | Comentar (texto máx. 500 caracteres) (Fase 4) |
| DELETE | `/meetups/:id/comments/:commentId` | Bearer + autor o `ADMIN` | Borrar un comentario (Fase 4) |
| GET | `/me` | Bearer | Mi perfil: `id`, `name`, `email`, `role`, `createdAt` (sin hash) (Fase 4) |
| GET | `/me/meetups` | Bearer | Quedadas que organizo (paginado) |
| GET | `/me/registrations` | Bearer | Mis inscripciones, con estado y quedada. Filtros `?dateFrom=&dateTo=&status=` + paginación (Fase 4) |
| GET | `/me/favorites` | Bearer | Mis rutas favoritas |
| GET | `/me/notifications` | Bearer | Mis notificaciones, paginadas, más recientes primero |
| GET | `/me/notifications/unread-count` | Bearer | `{ unreadCount }` |
| PATCH | `/me/notifications/:id/read` | Bearer | Marcar una notificación propia como leída |
| GET | `/admin/stats` | Bearer + `ADMIN` | Totales de usuarios, rutas, quedadas, inscripciones por estado y notificaciones sin leer |
| GET | `/admin/users` | Bearer + `ADMIN` | Usuarios paginados, filtro `?role=` |
| PATCH | `/admin/users/:id/role` | Bearer + `ADMIN` | Cambiar el rol de un usuario (`PARTICIPANT` / `ORGANIZER` / `ADMIN`). Un admin no puede cambiarse el suyo |
| DELETE | `/admin/routes/:id` | Bearer + `ADMIN` | Borrar una ruta (moderado) |
| DELETE | `/admin/meetups/:id` | Bearer + `ADMIN` | Borrar una quedada (moderado) |

Ejemplo con curl:

```bash
# Registro
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Alex García","email":"alex@example.com","password":"contraseña-segura-123","role":"ORGANIZER"}'

# Login (guarda el token)
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alex@example.com","password":"contraseña-segura-123"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

# Crear una ruta
curl -X POST http://localhost:3000/routes \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Collserola: Tibidabo - Vallvidrera","description":"Ruta circular por Collserola con vistas a Barcelona.","zone":"Collserola","distanceKm":12.5,"elevationM":350,"durationMin":240,"difficulty":"MEDIA","terrainType":"Sendero"}'
```

Errores: JSON con `{ error: { code, message } }`.
Códigos: `VALIDATION_ERROR` (400), `CANCELLATION_CLOSED` (400),
`BAD_REQUEST` (400), `INVALID_FILE` (400), `FILE_TOO_LARGE` (400),
`UPLOAD_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403),
`NOT_FOUND` (404), `CONFLICT` / `EMAIL_TAKEN` / `ALREADY_REGISTERED`
(409), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500).

## Tests

```bash
npm test                 # unitarios + integración (60 tests)
npm run test:integration # solo tests de integración (30 tests)
# o en modo watch: npm run test:watch
```

Unitarios (`tests/auth.test.ts`, `tests/routes.test.ts`,
`tests/mail.test.ts`, 30 tests) y
**no necesitan base de datos** (hash de contraseña, JWT, validación
con zod, creación y edición de ruta con Prisma mockeado y envío de email con
transporte mock o sin SMTP).

Tests de integración (`tests/integration.test.ts`, 30 tests) con
PostgreSQL real, en una BD de test separada (`sendera_test`, nunca
la de desarrollo). Crearla una vez:

```bash
sudo -u postgres psql -c "CREATE DATABASE sendera_test OWNER sendera;"
```

El test aplica las migraciones en la BD de test, levanta el servidor
en el puerto 3101 y comprueba por HTTP: promoción de lista de espera
al cancelar, concurrencia (dos inscripciones a la vez con 1 plaza:
una `CONFIRMADA` y una `LISTA_ESPERA`; el mismo usuario dos veces:
una 201 y una 409), favoritos y valoraciones, edición y cancelación
de quedadas, paginación y filtros, endpoints `/me` y rate limiting
en `/auth` (429), y las novedades de la Fase 3: búsqueda de texto,
notificaciones al promocionar (también al ampliar plazas, y solo el
dueño puede marcarlas como leídas), plazo de cancelación
(`CANCELLATION_CLOSED`, plazo 0, edición del plazo), confirmación
de asistencia, panel de ADMIN (estadísticas, usuarios y filtro por
rol, cambio de rol con sus errores, borrado de ruta y quedada,
PARTICIPANT 403 y sin token 401), seed con 5 usuarios y 7 rutas
(idempotente) y la migración de datos de Wikiloc (idempotente, no
inserta nada sin Marta, inserta las 4 rutas con Marta). Y las
novedades de la Fase 4: filtros por fecha y estado en
`GET /me/registrations` (combinados y con paginación, parámetros
inválidos → 400), `GET /me` y cambio de contraseña (actual
incorrecta → 401, nueva corta → 400, la antigua deja de servir y el
token sigue válido), lista pública de asistentes en el detalle de
quedada (sin emails), comentarios (crear, validar, listar, borrar
con 403/404), subida de portada (401/403/404, tipo no válido,
archivo >5 MB, subida correcta y archivo servido en `/uploads/`),
recordatorios con transporte mock y sin SMTP (no-op), y
`GET /openapi.json` válido con todos los endpoints y `GET /docs`.
Si la BD de test no existe o no responde, los tests de integración
se saltan sin fallar.

Resultado verificado en esta VM: **36/36 PASS** (15 unitarios +
21 de integración), `tsc --noEmit` OK y `npm run build` OK.

## Estructura

```
sendera/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│       ├── 20261208000000_init/migration.sql
│       ├── 20261208020116_fase3/migration.sql   # Notification, cancelCutoffHours, attendanceConfirmed
│       ├── 20261208020516_wikiloc_routes/migration.sql  # datos: 4 rutas de Wikiloc (idempotente)
│       └── 20261208021859_fase4/migration.sql   # Comment, Route.coverImageUrl
├── docs/
│   └── openapi.yaml           # Documentación OpenAPI 3.0 de toda la API (Fase 4)
├── scripts/
│   ├── e2e.sh                 # E2E real por HTTP (Fase 1 + 2 + 3 + 4)
│   └── reminders.ts           # Recordatorios de quedadas próximas (Fase 4)
├── src/
│   ├── app.ts                 # Express: middlewares, rutas, errores
│   ├── index.ts               # Arranque: conecta a BD y escucha
│   ├── config/env.ts          # Variables de entorno (obligatorias)
│   ├── lib/prisma.ts          # Cliente Prisma único
│   ├── lib/errors.ts          # AppError + helpers 400/401/403/404/409
│   ├── lib/pagination.ts      # parsePagination + paginatedResponse
│   ├── lib/webhooks.ts        # Webhooks opcionales a HookRelay
│   ├── lib/mail.ts            # Email opcional con nodemailer/SMTP (Fase 4)
│   ├── lib/reminders.ts       # Quedadas próximas + envío de recordatorios (Fase 4)
│   ├── lib/seed.ts            # Siembra de demo (vacía: 0 usuarios)
│   ├── middlewares/
│   │   ├── auth.ts            # requireAuth + requireRole
│   │   ├── errorHandler.ts    # Respuesta de error uniforme
│   │   ├── rateLimit.ts       # Rate limiting por IP (en /auth)
│   │   ├── upload.ts          # Multer: foto de portada (Fase 4)
│   │   └── validate.ts        # Validación de body con Zod
│   ├── modules/
│   │   ├── auth/              # register/login, JWT, bcrypt, cambio de contraseña
│   │   ├── routes/            # rutas de senderismo (+ búsqueda ?q=, portada)
│   │   ├── meetups/           # quedadas (crear, editar, cancelar, plazo, asistencia, asistentes)
│   │   ├── registrations/     # inscripciones con control de plazas
│   │   ├── favorites/         # favoritos de rutas
│   │   ├── ratings/           # valoraciones de rutas
│   │   ├── comments/          # comentarios en quedadas (Fase 4)
│   │   ├── notifications/     # notificaciones en la app (Fase 3)
│   │   ├── admin/             # panel de ADMIN (Fase 3)
│   │   └── me/                # perfil, mis quedadas / inscripciones / favoritos / notificaciones
│   └── utils/
│       ├── jwt.ts
│       └── password.ts
├── tests/
│   ├── auth.test.ts
│   ├── routes.test.ts
│   ├── mail.test.ts           # email opcional con transporte mock (Fase 4)
│   └── integration.test.ts    # 21 tests con PostgreSQL real (sendera_test)
├── docker-compose.yml         # PostgreSQL 16 local
├── .env.example
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

## Decisiones de diseño (Fase 1)

- **PostgreSQL, no SQLite:** la app necesita transacciones,
  índices únicos y tipos enum. SQLite no es el objetivo de despliegue.
- **Prisma + migraciones versionadas:** el esquema es la fuente de
  verdad. La migración inicial está escrita a mano para coincidir
  con el esquema; en local, `prisma migrate dev` es el flujo normal.
- **Cancelación como estado, no borrado:** `Registration` cambia a
  `CANCELADA`. Queda historial y se puede re-inscribir de forma
  controlada. Lo mismo para quedadas (`CANCELADA`, no borrado).
- **Plazas contadas solo con `CONFIRMADA`:** las de lista de espera
  no ocupan plaza. Al liberarse una plaza, la primera de la lista de
  espera promociona automáticamente en la misma transacción, con
  bloqueo explícito (`SELECT … FOR UPDATE`) para que dos inscripciones
  concurrentes no puedan sobre-reservar la misma plaza.
- **Cancelación de quedada en cascada:** al cancelar una quedada,
  sus inscripciones `CONFIRMADA` / `LISTA_ESPERA` pasan a `CANCELADA`
  en la misma transacción; la quedada no se borra.
- **Webhooks opcionales y sin romper nada:** `lib/webhooks.ts` solo
  emite si `HOOKRELAY_URL` está configurada; cualquier error se traga
  y la operación original sigue su curso. No se inventan credenciales:
  la URL es la que ponga el usuario en `.env`. El email de la Fase 4
  (`lib/mail.ts`) sigue el mismo patrón con el SMTP: sin
  `SMTP_HOST` no se envía nada, los errores se tragan y el email de
  promoción se envía después de responder, fuera de la transacción.
- **Fotos en disco efímero (Fase 4):** la portada se guarda en
  `public/uploads/` con un nombre único (`<routeId>-<hex>.<ext>`).
  Si la subida se rechaza (403 no es el creador, 404 ruta
  inexistente), el archivo ya guardado por multer se borra en el
  controlador; si se reemplaza la portada, se borra la anterior.
  En el plan Free de Render el disco no persiste: las fotos se
  pierden al redeplegar o reiniciar. Si se quieren fotos persistentes
  hace falta almacenamiento externo (por ejemplo, S3 o Cloudinary),
  fuera de esta fase.
- **OpenAPI como contrato del frontend (Fase 4):** `docs/openapi.yaml`
  es la fuente de verdad para el frontend. `GET /openapi.json` lo
  sirve tal cual (parseado con `js-yaml` en el arranque; si el YAML
  no parsea, el servidor falla al arrancar para que el error no pase
  desapercibido). Cualquier endpoint nuevo debe añadirse también
  aquí.
- **Roles en el JWT:** el token lleva `sub`, `email`, `role` y
  `tokenVersion`, y caduca como máximo a las 24 h. El middleware de
  auth revalida `tokenVersion` contra la BD en cada petición (y usa
  el rol de la BD): cambiar la contraseña o el rol lo incrementa e
  invalida los tokens anteriores. El middleware `requireRole`
  protege la creación de rutas y quedadas.
- **CORS y proxy:** CORS solo para el mismo origen (y localhost en
  desarrollo); `trust proxy` (1 salto) solo en producción/Render,
  para que el rate limiting use la IP real sin aceptar
  `X-Forwarded-For` de cualquiera.
- **URL de foto estricta:** solo `/uploads/<nombre-seguro>` o https
  de Wikimedia Commons (`upload`/`thumb.wikimedia.org`); el borrado
  de archivos resuelve siempre dentro de `public/uploads/`
  (`src/lib/photoUrl.ts`), así un valor con traversal guardado en la
  BD no puede borrar fuera.
- **Contraseñas nunca en claro:** solo se guarda `passwordHash`
  (bcrypt, 10 rondas). Las respuestas de auth nunca devuelven el hash.
- **Validación en el borde:** Zod en `validateBody`, antes del
  controlador. Los servicios no confían en datos sin validar.
- **Un solo cliente Prisma:** `src/lib/prisma.ts`, con caché en
  desarrollo para no crear clientes nuevos con `tsx watch`.

## Qué queda pendiente

- **Frontend:** ya está hecho (React en `web/src`, fusionado en
  `main`) y se compila en cada despliegue (ver “Frontend (React)”
  abajo). Queda el typecheck de `web/` (no hay `typescript` ni
  `tsconfig` en `web/`, solo `esbuild`) y que el bundle generado en
  un build limpio no sale byte a byte idéntico al versionado: al
  compilarse en cada despliegue, eso ya no afecta a producción.
- **Recordatorios programados:** `npm run reminders` existe, pero
  hay que programarlo con un cron externo para que los emails
  lleguen de verdad (ver “Recordatorios”).
- Repositorio público con la información saneada (el actual es
  privado).
- Logo y diseño visual de la demo (Boris dijo en Fase 2 que el logo
  no le llamaba; quedó fuera de scope a propósito).

## Frontend (React)

El código está en `web/src` (React 19 + esbuild, sin framework de
build). La compilación escribe `public/app.js` y `public/styles.css`
(`web/build.mjs`, `npm run build` dentro de `web/`).

**El frontend se compila en cada despliegue, no se sirve el bundle
versionado.** El `buildCommand` de `render.yaml` y el Dockerfile
ejecutan `npm run build:web` (raíz), que instala las dependencias
de `web/` con `npm ci --include=dev` (hay `web/package-lock.json`)
y compila. Así, un cambio en `web/src` llega a producción sin
recompilar ni versionar el bundle a mano. El `public/app.js` y el
`public/styles.css` versionados quedan como fallback (por ejemplo,
si se arranca el servidor sin haber compilado) y el build los
sobrescribe; la fuente de verdad es siempre `web/src`.

En local, `npm run dev` ya compila el frontend una vez antes de
arrancar el backend. Para trabajar solo en el frontend:

```bash
npm run build:web            # compila una vez (web/src -> public/)
cd web && npm run build      # lo mismo, directo
cd web && npm run watch      # recompila al guardar cambios
```

**Mapa en el detalle de la ruta (Fase 5).** El detalle de cada
ruta muestra un mapa con Leaflet 1.9.4 + teselas Esri World Street
Map (gratis, sin clave API; atribución © Esri, HERE, Garmin,
© OpenStreetMap contributors), empaquetado en el bundle local
(`web/src/map.tsx`): el CSS de Leaflet se importa en
`web/src/styles.css` y esbuild copia los iconos del marcador a
`public/` (`loader: { '.png': 'file' }` en `web/build.mjs`). No
hay CDN: la CSP de helmet solo permite scripts propios
(`script-src 'self'`), y en `src/app.ts` se amplía únicamente
`img-src` con `https://server.arcgisonline.com` para que las
teselas carguen; sin esa excepción el mapa saldría en blanco.
Historia del proveedor: primero las teselas se pedían directas a
`tile.openstreetmap.org`, pero OSM bloquea por IP algunas salidas
de centros de datos (403 «Access blocked») y el mapa salía roto
para esos visitantes; luego se usó CARTO (`light_all`), pero
ahora exige clave de API y sus teselas llegan como un placeholder
de «API KEY REQUIRED» (un 200 no prueba nada: el placeholder pesa
~2 KB frente a los 30-45 KB de una tesela real). Esri World Street
Map no pide clave y sirve JPEG reales. OJO: la URL de Esri usa el
orden `{z}/{y}/{x}`, al revés que OSM/CARTO (`{z}/{x}/{y}`), y no
se usa `detectRetina` porque Esri ignora el sufijo `@2x` y
devuelve la misma tesela de 256 px. El mapa marca el punto de
inicio (`latitude`/`longitude`) y, si la ruta no tiene
coordenadas, muestra un mensaje en vez de romperse. Debajo, la sección “Guía de la ruta” muestra el texto
por párrafos. El formulario de crear ruta y el de editar (detalle,
solo creador o `ADMIN`, con `PATCH /routes/:id`) incluyen latitud,
longitud y guía.
