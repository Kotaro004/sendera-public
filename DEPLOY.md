# Desplegar Sendera

Sendera está desplegada en producción en https://sendera-q61e.onrender.com
(Render, plan free, web + PostgreSQL) desde el repo público
Kotaro004/sendera-public. Esta guía explica cómo volver a
desplegarla o desplegarla en otro host.

## Variables de entorno (producción)

| Variable | Obligatoria | Valor |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL, p. ej. `postgresql://usuario:contraseña@host:5432/sendera?schema=public` |
| `JWT_SECRET` | Sí | Secreto aleatorio de **al menos 32 caracteres**. La app no arranca en producción si es corto o es un valor por defecto (`change-me`, `secret`, …) |
| `NODE_ENV` | Sí | `production` |
| `PORT` | No | La pone el host (Render la inyecta). Por defecto `3000` |
| `SEED_ON_BOOT` | No | `true` siembra los datos de demo al arrancar, **solo si la BD está vacía (0 usuarios)**. Por defecto `false`. En Render va en `true` (ver `render.yaml`); en local, déjalo en `false` y usa `npm run db:seed` |
| `SEED_PASSWORD` | Sí, para sembrar | Contraseña de las cuentas demo (mínimo 12 caracteres). No hay ninguna contraseña por defecto en el código: sin ella, en producción las cuentas demo se crean con una contraseña aleatoria desconocida. En Render se genera con `generateValue` (ver `render.yaml`) y se consulta en el panel → Environment. En local va en `.env` |
| `JWT_EXPIRES_IN` | No | Vigencia del JWT. Por defecto `24h` y cualquier valor mayor se recorta a `24h` |
| `HOOKRELAY_URL` | No | URL de HookRelay para webhooks de inscripciones/quedadas. Si no está, no se emite nada |

Nunca subas un `.env` real al repo. Las variables se ponen en el
panel del host (Render → Environment).

## Opción A: Render con Blueprint (recomendado)

1. Sube el proyecto a un repo de GitHub (sin `.env`, sin `node_modules/`, sin `dist/`).
2. En Render: **New → Blueprint** y elige el repo. Render lee
   [`render.yaml`](render.yaml) y crea dos cosas:
   - Servicio web `sendera` (plan free, Node): build `npm install --include=dev && npx prisma generate && npm run build && npm run build:web`, start `npm run start:prod`. El paso `npm run build:web` compila el frontend React (`web/src` → `public/`) en cada despliegue; sin él, Render serviría el bundle versionado. **Ojo:** el Build Command del panel de Render se editó a mano una vez y puede no seguir a `render.yaml`; tras este cambio, comprueba en el panel que el Build Command incluye `npm run build:web` y actualízalo a mano si no.
   - Base de datos PostgreSQL `sendera-db` (plan free), con `DATABASE_URL` enlazada automáticamente.
3. `JWT_SECRET` y `SEED_PASSWORD` se generan solos en el primer despliegue (`generateValue`); `SEED_PASSWORD` se consulta en el panel → Environment.
4. El arranque aplica las migraciones (`prisma migrate deploy`) y
   comprueba `GET /health` como health check.
5. Abre la URL que te dé Render y comprueba `/health` → `{"status":"ok",...}`.

## Opción B: Render manual (sin Blueprint)

1. **New → PostgreSQL** (plan free, base de datos `sendera`, usuario `sendera`) y copia su *Internal Database URL*.
2. **New → Web Service** (Node, plan free) conectado al repo, con:
   - Build Command: `npm install --include=dev && npx prisma generate && npm run build && npm run build:web`
   - Start Command: `npm run start:prod`
   - Health Check Path: `/health`
   - Variables: `NODE_ENV=production`, `DATABASE_URL=<la del paso 1>`, `JWT_SECRET=<secreto aleatorio de 32+ caracteres>`, `SEED_ON_BOOT=true`.
3. Despliega y comprueba `/health`.

## Opción C: Docker (cualquier host)

```bash
docker build -t sendera .
docker run -p 3000:3000 \
  -e NODE_ENV=production \
  -e DATABASE_URL="postgresql://usuario:contraseña@host:5432/sendera?schema=public" \
  -e JWT_SECRET="secreto-aleatorio-de-al-menos-32-caracteres" \
  sendera
```

La imagen aplica las migraciones al arrancar (`prisma migrate deploy`)
y sirve la API y el frontend React (`public/`, compilado en la
imagen a partir de `web/src` con `npm run build:web`) en el mismo
puerto. El `public/app.js` y `public/styles.css` versionados en el
repo son solo un fallback y el build de la imagen los sobrescribe.

## Seed: automático al arrancar si la BD está vacía

El plan Free de Render no tiene Shell, así que el seed no se puede
ejecutar a mano en producción. Por eso el servidor siembra solo al
arrancar cuando `SEED_ON_BOOT=true` **y la base de datos está vacía
(0 usuarios)**. La lógica está en `src/lib/seed.ts` y el arranque en
`src/index.ts`. Si la BD ya tiene usuarios, no se siembra nada; si
el seed falla, el servidor arranca igualmente con la BD vacía y el
error queda en el log. `render.yaml` ya pone `SEED_ON_BOOT=true`.

En local, `SEED_ON_BOOT` va en `false` por defecto y el seed se
ejecuta a mano cuando se quiera (es idempotente: se puede repetir
sin duplicar los datos de demo):

```bash
npm run db:seed
# o: npx tsx prisma/seed.ts
# o apuntando a otra BD: DATABASE_URL="<otra>" JWT_SECRET="<secreto>" npm run db:seed
```

Crea 5 cuentas de demo (contraseña de todas: la de `SEED_PASSWORD`,
nunca se imprime):

- `marta@sendera.test` — ORGANIZER
- `admin@sendera.test` — ADMIN
- `jordi@sendera.test`, `laia@sendera.test`, `pol@sendera.test` — PARTICIPANT

Y 7 rutas más una quedada en Collserola con 2 plazas (Jordi y Laia
confirmadas, Pol en lista de espera).

**Cuentas demo anteriores (ITV de seguridad):** si la BD ya tenía las
cuentas `@sendera.test` creadas con la antigua contraseña pública, al
arrancar el servidor se neutralizan automáticamente (contraseña
aleatoria desconocida, sesiones invalidadas, contenido intacto; ver
`src/lib/demoAccounts.ts`). No hace falta hacer nada a mano, pero
tampoco se podrá entrar con esas cuentas hasta ponerles una
contraseña nueva en la BD o volver a sembrar.

## Notas del plan free de Render

- El servicio web se duerme tras ~15 min sin tráfico: la primera
  petición tras dormir tarda ~30-60 s en responder.
- La base de datos free de Render caduca a los 90 días; para un uso
  continuado conviene pasarla a un plan de pago o migrar los datos
  antes de esa fecha.
- Si la VM local se reinicia, la demo local (`localhost:3000`) hay que
  volver a levantarla; eso no afecta al despliegue en Render.
