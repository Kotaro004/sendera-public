# Sendera — imagen de producción (Node 20 + Prisma + PostgreSQL)
# Multi-stage: en la fase de build se instalan todas las dependencias,
# se genera el cliente de Prisma y se compila TypeScript. En la imagen
# final solo va lo necesario para arrancar, más la CLI de Prisma
# (imprescindible para `prisma migrate deploy` en el arranque).
# Los node_modules locales NO entran en la imagen: .dockerignore los
# excluye y aquí se instalan desde cero con `npm ci`.
# El seed NO se ejecuta en el arranque (ver DEPLOY.md).

# ---------- Build ----------
FROM node:20-slim AS build
WORKDIR /app

# OpenSSL es necesario para los binarios de Prisma (schema engine y
# query engine) en imágenes slim basadas en Debian.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

# El cliente de Prisma se genera a partir del schema antes de compilar.
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Frontend React (web/): se compila aquí, en la imagen, igual que en
# Render. esbuild escribe public/app.js y public/styles.css a partir
# de web/src; public/index.html viene del repo. Sin este paso, la
# imagen serviría el bundle versionado y un cambio en web/src no
# llegaría a producción. "npm ci --include=dev" es necesario porque
# esbuild es una devDependency de web/ y con NODE_ENV=production
# npm omitiría las devDependencies.
COPY web/package.json web/package-lock.json ./web/
RUN npm ci --include=dev --prefix web
COPY web ./web
COPY public/index.html ./public/index.html
RUN npm run build --prefix web

# ---------- Runtime ----------
FROM node:20-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Dependencias (incluye la CLI de Prisma, necesaria para migrate deploy)
# y el cliente ya generado en la fase de build.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
# Código compilado, frontend compilado en la fase de build,
# documentación OpenAPI y schema + migraciones.
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
COPY docs ./docs
COPY prisma ./prisma

# Render (y otros hosts) inyectan el puerto en $PORT; la app lo lee
# de process.env.PORT (por defecto 3000). Sin EXPOSE fijo: el puerto
# lo decide el entorno.
USER node

# Aplica las migraciones pendientes y arranca el servidor.
# Si la BD no está disponible, el proceso sale y el host lo reintenta.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
