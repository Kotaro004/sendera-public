#!/usr/bin/env bash
# Sendera — prueba end-to-end real contra la API en local.
# Requisitos: PostgreSQL levantada, migraciones aplicadas y servidor en
# http://localhost:3000 (npm run dev). No usa mocks: todo va por HTTP.
# Uso: bash scripts/e2e.sh [BASE_URL]
set -u
BASE="${1:-http://localhost:3000}"
# Contraseña que el E2E pone a los usuarios que registra (BD de pruebas,
# desechable). No es la contraseña del seed: esa sale de SEED_PASSWORD.
E2E_PASSWORD='e2e-test-password-123'
PASS=0
FAIL=0

ok()   { PASS=$((PASS+1)); echo "  PASS $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  FAIL $1"; }

# call METHOD PATH [TOKEN] [BODY] -> imprime "HTTP_CODE BODY" en variables
call() {
  local method="$1" path="$2" token="${3:-}" body="${4:-}"
  local args=(-s -w "\n%{http_code}" -X "$method" "$BASE$path" -H 'Content-Type: application/json')
  [ -n "$token" ] && args+=(-H "Authorization: Bearer $token")
  [ -n "$body" ] && args+=(-d "$body")
  RESP=$(curl "${args[@]}")
  CODE=$(echo "$RESP" | tail -n1)
  BODY=$(echo "$RESP" | sed '$d')
}

expect_code() { # expect_code ESPERADO ETIQUETA
  if [ "$CODE" = "$1" ]; then ok "$2 (HTTP $1)"; else bad "$2 (esperado $1, obtenido $CODE) — $BODY"; fi
}
expect_field() { # expect_field JSONPATH VALOR_ESPERADO ETIQUETA
  local v
  v=$(echo "$BODY" | jq -r "$1")
  if [ "$v" = "$2" ]; then ok "$3 ($1=$2)"; else bad "$3 (esperado $2, obtenido $v) — $BODY"; fi
}

echo "== 1. Salud =="
call GET /health
expect_code 200 "GET /health"
expect_field '.status' 'ok' "health.status"

echo "== 2. Registro de usuarios =="
call POST /auth/register '' '{"name":"Marta Soler","email":"marta@sendera.test","password":"'"$E2E_PASSWORD"'","role":"ORGANIZER"}'
expect_code 201 "registro ORGANIZER Marta"
TOKEN_ORG=$(echo "$BODY" | jq -r '.token')
call POST /auth/register '' '{"name":"Jordi Puig","email":"jordi@sendera.test","password":"'"$E2E_PASSWORD"'","role":"PARTICIPANT"}'
expect_code 201 "registro PARTICIPANT Jordi"
TOKEN_JORDI=$(echo "$BODY" | jq -r '.token')
call POST /auth/register '' '{"name":"Laia Ferrer","email":"laia@sendera.test","password":"'"$E2E_PASSWORD"'","role":"PARTICIPANT"}'
expect_code 201 "registro PARTICIPANT Laia"
TOKEN_LAIA=$(echo "$BODY" | jq -r '.token')
call POST /auth/register '' '{"name":"Pol Vila","email":"pol@sendera.test","password":"'"$E2E_PASSWORD"'","role":"PARTICIPANT"}'
expect_code 201 "registro PARTICIPANT Pol"
TOKEN_POL=$(echo "$BODY" | jq -r '.token')

echo "== 3. Login =="
call POST /auth/login '' '{"email":"marta@sendera.test","password":"'"$E2E_PASSWORD"'"}'
expect_code 200 "login ORGANIZER correcto"
[ "$(echo "$BODY" | jq -r '.token' | cut -c1-10)" != "null" ] && ok "login devuelve token" || bad "login devuelve token"

echo "== 4. Rutas reales de Barcelona/Catalunya =="
call POST /routes "$TOKEN_ORG" '{"title":"Collserola: Tibidabo - Vallvidrera","description":"Ruta circular por Collserola con vistas a Barcelona, desde el Tibidabo hasta Vallvidrera.","zone":"Collserola","distanceKm":12.5,"elevationM":350,"durationMin":240,"difficulty":"MEDIA","terrainType":"Sendero"}'
expect_code 201 "crear ruta Collserola"
ROUTE1=$(echo "$BODY" | jq -r '.id')
call POST /routes "$TOKEN_ORG" '{"title":"Montserrat: Sant Jeroni des de Monistrol","description":"Subida clásica a Sant Jeroni, el punto más alto de Montserrat, con vistas al Pirineo y al mar.","zone":"Montserrat","distanceKm":10.2,"elevationM":720,"durationMin":300,"difficulty":"DIFICIL","terrainType":"Sendero de montaña"}'
expect_code 201 "crear ruta Montserrat"
ROUTE2=$(echo "$BODY" | jq -r '.id')
call POST /routes "$TOKEN_ORG" "{\"title\":\"Montseny: Turó de l'Home des de Fontmartina\",\"description\":\"Ruta al Turó de l'Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo.\",\"zone\":\"Montseny\",\"distanceKm\":9,\"elevationM\":480,\"durationMin\":270,\"difficulty\":\"MEDIA\",\"terrainType\":\"Pista forestal\"}" 
expect_code 201 "crear ruta Montseny"
ROUTE3=$(echo "$BODY" | jq -r '.id')
call GET /routes
expect_code 200 "listar rutas"
[ "$(echo "$BODY" | jq '.total')" -ge 3 ] && ok "hay al menos 3 rutas" || bad "hay al menos 3 rutas"

echo "== 5. Quedada con 2 plazas =="
MEETUP_DATE=$(date -u -d '+14 days' +%Y-%m-%dT09:00:00.000Z)
call POST /meetups "$TOKEN_ORG" "{\"routeId\":\"$ROUTE1\",\"dateTime\":\"$MEETUP_DATE\",\"meetingPoint\":\"Parada FGC Tibidabo, Barcelona\",\"totalSpots\":2,\"description\":\"Quedada por Collserola. Ritmo tranquilo.\"}"
expect_code 201 "crear quedada (2 plazas)"
MEETUP=$(echo "$BODY" | jq -r '.id')
expect_field '.totalSpots' '2' "quedada.totalSpots"

echo "== 6. Inscripciones con control de plazas =="
call POST "/meetups/$MEETUP/registrations" "$TOKEN_JORDI"
expect_code 201 "Jordi se inscribe"
expect_field '.status' 'CONFIRMADA' "Jordi CONFIRMADA"
call POST "/meetups/$MEETUP/registrations" "$TOKEN_LAIA"
expect_code 201 "Laia se inscribe"
expect_field '.status' 'CONFIRMADA' "Laia CONFIRMADA"
call POST "/meetups/$MEETUP/registrations" "$TOKEN_POL"
expect_code 201 "Pol se inscribe (sin plazas)"
expect_field '.status' 'LISTA_ESPERA' "Pol LISTA_ESPERA"

echo "== 7. Inscripción duplicada =="
call POST "/meetups/$MEETUP/registrations" "$TOKEN_JORDI"
expect_code 409 "Jordi se inscribe dos veces -> 409"
expect_field '.error.code' 'ALREADY_REGISTERED' "código ALREADY_REGISTERED"

echo "== 8. Cancelación y promoción automática (Fase 2) =="
call DELETE "/meetups/$MEETUP/registrations/me" "$TOKEN_LAIA"
expect_code 200 "Laia cancela su inscripción"
expect_field '.status' 'CANCELADA' "Laia CANCELADA"
# Al liberarse una plaza, Pol debe promocionar de LISTA_ESPERA a CONFIRMADA.
[ "$(echo "$BODY" | jq -r '.promoted[0].status')" = "CONFIRMADA" ] && ok "respuesta incluye la promoción de Pol" || bad "respuesta incluye la promoción de Pol — $BODY"
call GET "/meetups/$MEETUP"
expect_code 200 "ver quedada con inscripciones"
# Comprobación por estado agregado:
N_CONF=$(echo "$BODY" | jq '[.registrations[] | select(.status=="CONFIRMADA")] | length')
N_WAIT=$(echo "$BODY" | jq '[.registrations[] | select(.status=="LISTA_ESPERA")] | length')
N_CANC=$(echo "$BODY" | jq '[.registrations[] | select(.status=="CANCELADA")] | length')
[ "$N_CONF" = "2" ] && ok "2 CONFIRMADA tras cancelar (Jordi + Pol promocionado)" || bad "2 CONFIRMADA tras cancelar (hay $N_CONF)"
[ "$N_WAIT" = "0" ] && ok "0 LISTA_ESPERA tras cancelar (promoción automática)" || bad "0 LISTA_ESPERA tras cancelar (hay $N_WAIT)"
[ "$N_CANC" = "1" ] && ok "1 CANCELADA tras cancelar" || bad "1 CANCELADA tras cancelar (hay $N_CANC)"

echo "== 9. Errores =="
call POST /routes '' '{"title":"Sin token","description":"No debería crearse esta ruta de prueba.","zone":"Collserola","distanceKm":5,"elevationM":100,"durationMin":120,"difficulty":"FACIL","terrainType":"Sendero"}'
expect_code 401 "crear ruta sin token -> 401"
call POST /routes "$TOKEN_JORDI" '{"title":"Como participante","description":"Un participante no debería poder crear rutas.","zone":"Collserola","distanceKm":5,"elevationM":100,"durationMin":120,"difficulty":"FACIL","terrainType":"Sendero"}'
expect_code 403 "crear ruta como PARTICIPANT -> 403"
call POST /auth/login '' '{"email":"marta@sendera.test","password":"ClaveIncorrecta123"}'
expect_code 401 "login con contraseña incorrecta -> 401"
call POST /auth/login '' '{"email":"no-es-un-email","password":"x"}'
expect_code 400 "login con body inválido -> 400 VALIDATION_ERROR"
call GET /routes/00000000-0000-0000-0000-000000000000
expect_code 404 "ruta inexistente -> 404"

echo "== 10. Favoritos y valoraciones (Fase 2) =="
call POST "/routes/$ROUTE1/favorite" "$TOKEN_JORDI"
expect_code 201 "Jordi marca Collserola como favorita"
call POST "/routes/$ROUTE1/favorite" "$TOKEN_JORDI"
expect_code 201 "volver a marcar favorita no duplica (201 idempotente)"
call GET "/me/favorites" "$TOKEN_JORDI"
expect_code 200 "mis favoritas"
[ "$(echo "$BODY" | jq -r '.[0].route.id')" = "$ROUTE1" ] && ok "Collserola está en mis favoritas" || bad "Collserola está en mis favoritas — $BODY"
call POST "/routes/$ROUTE1/ratings" "$TOKEN_JORDI" '{"score":5,"comment":"Muy buena ruta"}'
expect_code 201 "Jordi valora Collserola con 5"
call POST "/routes/$ROUTE1/ratings" "$TOKEN_JORDI" '{"score":4}'
expect_code 201 "volver a valorar actualiza (no duplica)"
call GET "/routes/$ROUTE1/ratings"
expect_code 200 "listar valoraciones"
expect_field '.total' '1' "solo 1 valoración (actualizada)"
expect_field '.average' '4' "media 4 tras actualizar"
call POST "/routes/$ROUTE1/ratings" "$TOKEN_JORDI" '{"score":0}'
expect_code 400 "valorar con 0 -> 400"
call DELETE "/routes/$ROUTE1/favorite" "$TOKEN_JORDI"
expect_code 200 "quitar favorita"
call GET "/me/favorites" "$TOKEN_JORDI"
[ "$(echo "$BODY" | jq 'length')" = "0" ] && ok "mis favoritas vacías tras quitarla" || bad "mis favoritas vacías tras quitarla — $BODY"

echo "== 11. Editar y cancelar quedada (Fase 2) =="
call POST /meetups "$TOKEN_ORG" "{\"routeId\":\"$ROUTE2\",\"dateTime\":\"$MEETUP_DATE\",\"meetingPoint\":\"Monistrol de Montserrat\",\"totalSpots\":1,\"description\":\"Quedada de prueba para editar y cancelar.\"}"
expect_code 201 "crear segunda quedada (Montserrat)"
MEETUP2=$(echo "$BODY" | jq -r '.id')
call POST "/meetups/$MEETUP2/registrations" "$TOKEN_JORDI"
expect_code 201 "Jordi se inscribe en la segunda quedada"
call PATCH "/meetups/$MEETUP2" "$TOKEN_JORDI" '{"meetingPoint":"Otro sitio"}'
expect_code 403 "un participante no puede editar la quedada -> 403"
call PATCH "/meetups/$MEETUP2" "$TOKEN_ORG" '{"meetingPoint":"Monistrol de Montserrat, parking","totalSpots":2}'
expect_code 200 "la organizadora edita la quedada"
expect_field '.meetingPoint' 'Monistrol de Montserrat, parking' "punto de encuentro actualizado"
call POST "/meetups/$MEETUP2/cancel" "$TOKEN_ORG"
expect_code 200 "la organizadora cancela la quedada"
expect_field '.status' 'CANCELADA' "quedada CANCELADA"
call GET "/meetups/$MEETUP2"
[ "$(echo "$BODY" | jq '[.registrations[] | select(.status=="CANCELADA")] | length')" = "1" ] && ok "la inscripción queda CANCELADA al cancelar la quedada" || bad "la inscripción queda CANCELADA al cancelar la quedada — $BODY"
call PATCH "/meetups/$MEETUP2" "$TOKEN_ORG" '{"meetingPoint":"Otro sitio"}'
expect_code 400 "editar una quedada cancelada -> 400"

echo "== 12. Endpoints /me (Fase 2) =="
call GET "/me/meetups" "$TOKEN_ORG"
expect_code 200 "mis quedadas (organizadora)"
[ "$(echo "$BODY" | jq '.total')" -ge 2 ] && ok "la organizadora ve sus 2 quedadas" || bad "la organizadora ve sus 2 quedadas — $BODY"
call GET "/me/registrations" "$TOKEN_POL"
expect_code 200 "mis inscripciones (Pol)"
expect_field '.data[0].status' 'CONFIRMADA' "Pol tiene su inscripción CONFIRMADA tras la promoción"
call GET "/me/registrations?status=CANCELADA" "$TOKEN_POL"
expect_field '.total' '0' "filtro status=CANCELADA de Pol -> 0"
call GET "/me/registrations" "$TOKEN_JORDI"
expect_field '.total' '2' "Jordi tiene 2 inscripciones (quedada 1 y quedada de plazo 0)"
call GET "/me/registrations?status=CONFIRMADA" "$TOKEN_JORDI"
expect_field '.total' '1' "Jordi tiene 1 CONFIRMADA"
call GET "/me/registrations?status=CANCELADA" "$TOKEN_JORDI"
expect_field '.total' '1' "Jordi tiene 1 CANCELADA"
TOMORROW=$(date -u -d '+1 day' +%Y-%m-%dT00:00:00.000Z)
YESTERDAY=$(date -u -d '-1 day' +%Y-%m-%dT00:00:00.000Z)
call GET "/me/registrations?dateFrom=$TOMORROW" "$TOKEN_JORDI"
expect_field '.total' '2' "filtro dateFrom de Jordi -> 2"
call GET "/me/registrations?dateTo=$YESTERDAY" "$TOKEN_JORDI"
expect_field '.total' '0' "filtro dateTo (pasado) de Jordi -> 0"
call GET "/me/registrations?status=NO_EXISTE" "$TOKEN_JORDI"
expect_code 400 "filtro status inválido -> 400"
call GET "/me/registrations"
expect_code 401 "mis inscripciones sin token -> 401"

echo "== 13. Paginación y filtros (Fase 2) =="
call GET "/routes?limit=2&page=1"
expect_code 200 "rutas página 1 (limit 2)"
[ "$(echo "$BODY" | jq '.data | length')" = "2" ] && ok "página 1 tiene 2 rutas" || bad "página 1 tiene 2 rutas — $BODY"
expect_field '.total' '3' "total 3 rutas"
expect_field '.totalPages' '2' "totalPages 2"
call GET "/routes?limit=2&page=2"
[ "$(echo "$BODY" | jq '.data | length')" = "1" ] && ok "página 2 tiene 1 ruta" || bad "página 2 tiene 1 ruta — $BODY"
call GET "/routes?zone=Montserrat"
expect_field '.total' '1' "filtro por zona Montserrat"
call GET "/routes?difficulty=DIFICIL"
expect_field '.total' '1' "filtro por dificultad DIFICIL"
TOMORROW=$(date -u -d '+1 day' +%Y-%m-%dT00:00:00.000Z)
YESTERDAY=$(date -u -d '-1 day' +%Y-%m-%dT00:00:00.000Z)
call GET "/meetups?dateFrom=$TOMORROW"
[ "$(echo "$BODY" | jq '.total')" -ge 1 ] && ok "filtro de quedadas por dateFrom" || bad "filtro de quedadas por dateFrom — $BODY"
call GET "/meetups?dateTo=$YESTERDAY"
expect_field '.total' '0' "filtro de quedadas por dateTo (pasado, vacío)"

echo "== 14. Fase 3: búsqueda, notificaciones, plazo y asistencia, admin =="
call GET "/routes?q=collserola"
expect_code 200 "buscar rutas q=collserola"
expect_field '.total' '1' "q=collserola encuentra 1 ruta"
call GET "/routes?q=MONTSERRAT"
expect_code 200 "buscar rutas q=MONTSERRAT (insensible a mayúsculas)"
expect_field '.total' '1' "q=MONTSERRAT encuentra 1 ruta"
call GET "/routes?q=zzz-no-existe"
expect_code 200 "buscar rutas sin resultados"
expect_field '.total' '0' "q sin resultados -> total 0"
call GET "/routes?q=collserola&zone=Montserrat"
expect_code 200 "búsqueda combinada con filtro de zona"
expect_field '.total' '0' "q=collserola + zone=Montserrat -> total 0"
call GET "/meetups?q=tibidabo"
expect_code 200 "buscar quedadas q=tibidabo (punto de encuentro)"
expect_field '.total' '1' "q=tibidabo encuentra 1 quedada"
call GET "/meetups?q=collserola"
expect_field '.total' '1' "q=collserola encuentra 1 quedada (título de ruta)"

# Notificaciones: Pol fue promocionado en la sección 8.
call GET "/me/notifications" "$TOKEN_POL"
expect_code 200 "notificaciones de Pol"
expect_field '.total' '1' "Pol tiene 1 notificación"
expect_field '.data[0].type' 'PROMOTED' "la notificación es de tipo PROMOTED"
expect_field '.data[0].read' 'false' "la notificación está sin leer"
NOTIF_ID=$(echo "$BODY" | jq -r '.data[0].id')
call GET "/me/notifications/unread-count" "$TOKEN_POL"
expect_code 200 "contador de no leídas de Pol"
expect_field '.unread' '1' "Pol tiene 1 sin leer"
call PATCH "/me/notifications/$NOTIF_ID/read" "$TOKEN_POL"
expect_code 200 "marcar notificación como leída"
expect_field '.read' 'true' "notificación leída"
call GET "/me/notifications/unread-count" "$TOKEN_POL"
expect_field '.unread' '0' "Pol ya no tiene sin leer tras marcarla"
call GET "/me/notifications/unread-count" "$TOKEN_JORDI"
expect_field '.unread' '0' "Jordi no tiene notificaciones sin leer"

# Plazo de cancelación: quedada dentro de 2 h con plazo por defecto (24 h).
SOON=$(date -u -d '+2 hours' +%Y-%m-%dT%H:%M:%S.000Z)
call POST /meetups "$TOKEN_ORG" "{\"routeId\":\"$ROUTE1\",\"dateTime\":\"$SOON\",\"meetingPoint\":\"Parada FGC Tibidabo\",\"totalSpots\":5,\"description\":\"Quedada cercana para probar el plazo.\"}"
expect_code 201 "crear quedada dentro de 2 h"
expect_field '.cancelCutoffHours' '24' "plazo por defecto 24 h"
MEETUP3=$(echo "$BODY" | jq -r '.id')
call POST "/meetups/$MEETUP3/registrations" "$TOKEN_JORDI"
expect_code 201 "Jordi se inscribe en la quedada cercana"
call DELETE "/meetups/$MEETUP3/registrations/me" "$TOKEN_JORDI"
expect_code 400 "cancelar dentro del plazo -> 400"
expect_field '.error.code' 'CANCELLATION_CLOSED' "código CANCELLATION_CLOSED"
# Con plazo 0 se puede cancelar hasta que empiece.
call POST /meetups "$TOKEN_ORG" "{\"routeId\":\"$ROUTE1\",\"dateTime\":\"$SOON\",\"meetingPoint\":\"Parada FGC Tibidabo\",\"totalSpots\":5,\"cancelCutoffHours\":0,\"description\":\"Quedada cercana con plazo 0.\"}"
expect_code 201 "crear quedada cercana con plazo 0"
MEETUP4=$(echo "$BODY" | jq -r '.id')
call POST "/meetups/$MEETUP4/registrations" "$TOKEN_JORDI"
expect_code 201 "Jordi se inscribe en la quedada de plazo 0"
call DELETE "/meetups/$MEETUP4/registrations/me" "$TOKEN_JORDI"
expect_code 200 "cancelar con plazo 0 -> 200"
# El plazo se puede editar.
call PATCH "/meetups/$MEETUP4" "$TOKEN_ORG" '{"cancelCutoffHours":48}'
expect_code 200 "editar el plazo de cancelación"
expect_field '.cancelCutoffHours' '48' "plazo actualizado a 48 h"

# Confirmación de asistencia: Jordi está CONFIRMADA en la primera quedada.
call POST "/meetups/$MEETUP/registrations/me/confirm" "$TOKEN_JORDI"
expect_code 200 "Jordi confirma asistencia"
expect_field '.attendanceConfirmed' 'true' "attendanceConfirmed true"
# Laia canceló su inscripción en la sección 8: ya no puede confirmar.
call POST "/meetups/$MEETUP/registrations/me/confirm" "$TOKEN_LAIA"
expect_code 404 "confirmar sin inscripción activa -> 404"
# En lista de espera tampoco se puede confirmar.
call POST /meetups "$TOKEN_ORG" "{\"routeId\":\"$ROUTE1\",\"dateTime\":\"$MEETUP_DATE\",\"meetingPoint\":\"Parada FGC Tibidabo\",\"totalSpots\":1,\"description\":\"Quedada de 1 plaza para probar la confirmación.\"}"
expect_code 201 "crear quedada de 1 plaza"
MEETUP5=$(echo "$BODY" | jq -r '.id')
call POST "/meetups/$MEETUP5/registrations" "$TOKEN_JORDI"
expect_code 201 "Jordi se inscribe en la quedada de 1 plaza"
call POST "/meetups/$MEETUP5/registrations" "$TOKEN_LAIA"
expect_code 201 "Laia entra en lista de espera"
expect_field '.status' 'LISTA_ESPERA' "Laia LISTA_ESPERA"
call POST "/meetups/$MEETUP5/registrations/me/confirm" "$TOKEN_LAIA"
expect_code 400 "confirmar en lista de espera -> 400"
# La organizadora ve quién ha confirmado en el detalle.
call GET "/meetups/$MEETUP"
[ "$(echo "$BODY" | jq '[.registrations[] | select(.attendanceConfirmed==true)] | length')" = "1" ] && ok "el detalle muestra 1 asistencia confirmada" || bad "el detalle muestra 1 asistencia confirmada — $BODY"

# Panel de ADMIN: un PARTICIPANT no puede entrar (en el E2E no hay
# admin por API; el flujo positivo de admin está en los tests de integración).
call GET "/admin/stats" "$TOKEN_JORDI"
expect_code 403 "PARTICIPANT en /admin/stats -> 403"
call GET "/admin/users" "$TOKEN_JORDI"
expect_code 403 "PARTICIPANT en /admin/users -> 403"
call PATCH "/admin/users/00000000-0000-0000-0000-000000000000/role" "$TOKEN_JORDI" '{"role":"ORGANIZER"}'
expect_code 403 "PARTICIPANT cambiando un rol -> 403"
call DELETE "/admin/routes/$ROUTE1" "$TOKEN_JORDI"
expect_code 403 "PARTICIPANT borrando una ruta -> 403"
call GET "/admin/stats"
expect_code 401 "admin sin token -> 401"

echo "== 15. Fase 4: /me, cambio de contraseña, asistentes y OpenAPI =="
call GET /health
expect_field '.version' '0.6.0' "versión 0.6.0 en /health"
call GET "/me" "$TOKEN_JORDI"
expect_code 200 "GET /me"
expect_field '.email' 'jordi@sendera.test' "perfil de Jordi"
expect_field '.role' 'PARTICIPANT' "rol de Jordi"
[ "$(echo "$BODY" | jq -r '.passwordHash')" = "null" ] && ok "GET /me no expone passwordHash" || bad "GET /me no expone passwordHash — $BODY"
call GET "/me"
expect_code 401 "GET /me sin token -> 401"
call POST /auth/change-password "$TOKEN_JORDI" '{"currentPassword":"ClaveMala123","newPassword":"NuevaClave123"}'
expect_code 401 "cambiar contraseña con la actual incorrecta -> 401"
call POST /auth/change-password "$TOKEN_JORDI" '{"currentPassword":"'"$E2E_PASSWORD"'","newPassword":"corta"}'
expect_code 400 "nueva contraseña demasiado corta -> 400"
call POST /auth/change-password "$TOKEN_JORDI" '{"currentPassword":"'"$E2E_PASSWORD"'","newPassword":"NuevaClave123"}'
expect_code 200 "cambio de contraseña correcto"
call POST /auth/login '' '{"email":"jordi@sendera.test","password":"'"$E2E_PASSWORD"'"}'
expect_code 401 "la contraseña antigua ya no sirve"
call POST /auth/login '' '{"email":"jordi@sendera.test","password":"NuevaClave123"}'
expect_code 200 "login con la contraseña nueva"
# El token antiguo sigue siendo válido tras el cambio.
call GET "/me" "$TOKEN_JORDI"
expect_code 200 "el token antiguo sigue válido tras cambiar la contraseña"

# Asistentes públicos en el detalle de la quedada (sin emails).
call GET "/meetups/$MEETUP"
[ "$(echo "$BODY" | jq '.attendees | length')" = "2" ] && ok "la quedada tiene 2 asistentes" || bad "la quedada tiene 2 asistentes — $BODY"
[ "$(echo "$BODY" | jq -r '[.attendees[] | select(.name=="Jordi Puig" and .attendanceConfirmed==true)] | length')" = "1" ] && ok "Jordi aparece como asistente con asistencia confirmada" || bad "Jordi aparece como asistente con asistencia confirmada — $BODY"
echo "$BODY" | grep -q 'sendera.test' && bad "el detalle de la quedada expone emails — $BODY" || ok "el detalle de la quedada no expone emails"

# OpenAPI.
call GET /openapi.json
expect_code 200 "GET /openapi.json"
expect_field '.info.version' '0.6.0' "OpenAPI versión 0.6.0"
[ "$(echo "$BODY" | jq -r '.paths | has("/auth/change-password") and has("/routes/{id}/cover") and has("/meetups/{id}/comments") and has("/me") and has("/admin/stats")')" = "true" ] && ok "OpenAPI cubre los endpoints nuevos" || bad "OpenAPI cubre los endpoints nuevos — $BODY"
DOCS_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/docs")
[ "$DOCS_CODE" = "200" ] && ok "GET /docs (HTTP 200)" || bad "GET /docs (esperado 200, obtenido $DOCS_CODE)"
curl -s "$BASE/docs" | grep -q 'openapi.json' && ok "la página /docs enlaza a /openapi.json" || bad "la página /docs enlaza a /openapi.json"

echo "== 16. Fase 4: comentarios en quedadas =="
call GET "/meetups/$MEETUP/comments"
expect_code 200 "listar comentarios (vacío)"
expect_field '.total' '0' "sin comentarios al principio"
call POST "/meetups/$MEETUP/comments" '' '{"text":"Hola, ¡nos vemos el domingo!"}'
expect_code 401 "comentar sin token -> 401"
call POST "/meetups/$MEETUP/comments" "$TOKEN_JORDI" '{"text":""}'
expect_code 400 "comentario vacío -> 400"
LONG_TEXT=$(printf 'x%.0s' $(seq 1 501))
call POST "/meetups/$MEETUP/comments" "$TOKEN_JORDI" "{\"text\":\"$LONG_TEXT\"}"
expect_code 400 "comentario de 501 caracteres -> 400"
call POST "/meetups/$MEETUP/comments" "$TOKEN_JORDI" '{"text":"¡Nos vemos en la salida del FGC!"}'
expect_code 201 "Jordi comenta en la quedada"
expect_field '.text' '¡Nos vemos en la salida del FGC!' "texto del comentario"
COMMENT_ID=$(echo "$BODY" | jq -r '.id')
call POST "/meetups/no-existe/comments" "$TOKEN_JORDI" '{"text":"Hola"}'
expect_code 404 "comentar en una quedada inexistente -> 404"
call GET "/meetups/no-existe/comments"
expect_code 404 "listar comentarios de una quedada inexistente -> 404"
call GET "/meetups/$MEETUP/comments"
expect_field '.total' '1' "1 comentario en la quedada"
call DELETE "/meetups/$MEETUP/comments/$COMMENT_ID" "$TOKEN_LAIA"
expect_code 403 "otra usuaria no puede borrar el comentario -> 403"
call DELETE "/meetups/$MEETUP/comments/$COMMENT_ID" "$TOKEN_JORDI"
expect_code 200 "el autor borra su comentario"
call DELETE "/meetups/$MEETUP/comments/$COMMENT_ID" "$TOKEN_JORDI"
expect_code 404 "borrar el comentario de nuevo -> 404"
call GET "/meetups/$MEETUP/comments"
expect_field '.total' '0' "sin comentarios tras borrarlo"

echo "== 17. Fase 4: foto de portada de ruta =="
# PNG de 1x1 píxel válido y un archivo de texto para el caso inválido.
node -e "require('fs').writeFileSync('/tmp/sendera-cover.png', Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082','hex'))"
printf 'no es una imagen' > /tmp/sendera-nota.txt
call_upload() { # call_upload PATH TOKEN FILE [FILENAME]
  RESP=$(curl -s -w "\n%{http_code}" -X POST "$BASE$1" -H "Authorization: Bearer $2" -F "cover=@$3${4:+;filename=$4}")
  CODE=$(echo "$RESP" | tail -n1)
  BODY=$(echo "$RESP" | sed '$d')
}
call_upload "/routes/$ROUTE1/cover" "$TOKEN_JORDI" /tmp/sendera-cover.png
expect_code 403 "un participante no puede subir la portada -> 403"
RESP=$(curl -s -w "\n%{http_code}" -X POST "$BASE/routes/$ROUTE1/cover" -H "Authorization: Bearer $TOKEN_ORG")
CODE=$(echo "$RESP" | tail -n1); BODY=$(echo "$RESP" | sed '$d')
expect_code 400 "subir sin archivo -> 400"
call_upload "/routes/$ROUTE1/cover" "$TOKEN_ORG" /tmp/sendera-nota.txt
expect_code 400 "subir un .txt -> 400"
expect_field '.error.code' 'INVALID_FILE' "código INVALID_FILE"
call_upload "/routes/no-existe/cover" "$TOKEN_ORG" /tmp/sendera-cover.png
expect_code 404 "subir portada a una ruta inexistente -> 404"
call_upload "/routes/$ROUTE1/cover" "$TOKEN_ORG" /tmp/sendera-cover.png
expect_code 200 "la organizadora sube la portada"
COVER_URL=$(echo "$BODY" | jq -r '.coverImageUrl')
echo "$COVER_URL" | grep -q '^/uploads/.*\.png$' && ok "coverImageUrl bajo /uploads/ ($COVER_URL)" || bad "coverImageUrl bajo /uploads/ — $BODY"
COVER_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$COVER_URL")
[ "$COVER_CODE" = "200" ] && ok "la foto se sirve en $COVER_URL" || bad "la foto se sirve en $COVER_URL (esperado 200, obtenido $COVER_CODE)"
call GET "/routes/$ROUTE1"
expect_field '.coverImageUrl' "$COVER_URL" "el detalle de la ruta expone coverImageUrl"
# Limpieza: la foto de prueba no se queda en el disco.
rm -f "public/uploads/$(basename "$COVER_URL")" /tmp/sendera-cover.png /tmp/sendera-nota.txt

echo "== 18. Fase 5: coordenadas, guía, PATCH /routes/:id y mapa =="
# La ruta creada en la sección 4 no tiene coordenadas todavía.
call GET "/routes/$ROUTE1"
expect_field '.latitude' 'null' "ruta sin coordenadas -> latitude null"
expect_field '.guide' 'null' "ruta sin guía -> guide null"
# Crear con coordenadas y guía.
call POST /routes "$TOKEN_ORG" '{"title":"Collserola: Tibidabo - Vallvidrera (mapa)","description":"Ruta de prueba con coordenadas y guía para el mapa.","zone":"Collserola","distanceKm":12.5,"elevationM":350,"durationMin":240,"difficulty":"MEDIA","terrainType":"Sendero","latitude":41.42152,"longitude":2.11907,"guide":"Cómo llegar: en autobús hasta la Plaça del Tibidabo."}'
expect_code 201 "crear ruta con coordenadas y guía"
ROUTE_MAP=$(echo "$BODY" | jq -r '.id')
expect_field '.latitude' '41.42152' "latitude 41.42152 al crear"
expect_field '.longitude' '2.11907' "longitude 2.11907 al crear"
expect_field '.guide' 'Cómo llegar: en autobús hasta la Plaça del Tibidabo.' "guía al crear"
call GET "/routes/$ROUTE_MAP"
expect_field '.latitude' '41.42152' "el detalle devuelve latitude"
expect_field '.guide' 'Cómo llegar: en autobús hasta la Plaça del Tibidabo.' "el detalle devuelve guide"
# Editar con PATCH: la creadora.
call PATCH "/routes/$ROUTE_MAP" "$TOKEN_ORG" '{"latitude":41.4215,"guide":"Guía actualizada desde el E2E."}'
expect_code 200 "la creadora edita la ruta (PATCH)"
expect_field '.latitude' '41.4215' "latitude actualizada"
expect_field '.guide' 'Guía actualizada desde el E2E.' "guía actualizada"
expect_field '.distanceKm' '12.5' "los campos no enviados quedan igual"
# PATCH parcial solo con la guía en la ruta de la sección 4.
call PATCH "/routes/$ROUTE1" "$TOKEN_ORG" '{"guide":"Guía añadida después de crear la ruta."}'
expect_code 200 "PATCH solo con la guía"
expect_field '.guide' 'Guía añadida después de crear la ruta.' "guía añadida con PATCH"
# Errores de PATCH.
call PATCH "/routes/$ROUTE_MAP" "$TOKEN_JORDI" '{"guide":"Intento de participante"}'
expect_code 403 "un participante no puede editar la ruta -> 403"
call PATCH "/routes/$ROUTE_MAP" "$TOKEN_ORG" '{"latitude":91}'
expect_code 400 "latitud 91 -> 400"
call PATCH "/routes/$ROUTE_MAP" "$TOKEN_ORG" '{"longitude":200}'
expect_code 400 "longitud 200 -> 400"
call PATCH "/routes/$ROUTE_MAP" "$TOKEN_ORG" '{"latitude":-91}'
expect_code 400 "latitud -91 -> 400"
call PATCH "/routes/no-existe" "$TOKEN_ORG" '{"guide":"Nada"}'
expect_code 404 "editar una ruta inexistente -> 404"
call PATCH "/routes/$ROUTE_MAP" '' '{"guide":"Sin token"}'
expect_code 401 "editar sin token -> 401"
# Otra organizadora no puede editar una ruta ajena.
call POST /auth/register '' '{"name":"Núria Soler","email":"nuria@sendera.test","password":"'"$E2E_PASSWORD"'","role":"ORGANIZER"}'
expect_code 201 "registro ORGANIZER Núria"
TOKEN_NURIA=$(echo "$BODY" | jq -r '.token')
call PATCH "/routes/$ROUTE_MAP" "$TOKEN_NURIA" '{"guide":"Intento de otra organizadora"}'
expect_code 403 "otra organizadora no puede editar la ruta -> 403"
# OpenAPI documenta el PATCH.
call GET /openapi.json
[ "$(echo "$BODY" | jq -r '.paths["/routes/{id}"] | has("patch")')" = "true" ] && ok "OpenAPI documenta PATCH /routes/{id}" || bad "OpenAPI documenta PATCH /routes/{id} — $BODY"
[ "$(echo "$BODY" | jq -r '.components.schemas.Route.properties | has("latitude") and has("longitude") and has("guide") and has("descriptionCa") and has("guideCa")')" = "true" ] && ok "OpenAPI: Route tiene latitude, longitude, guide, descriptionCa y guideCa" || bad "OpenAPI: Route tiene latitude, longitude, guide, descriptionCa y guideCa — $BODY"
# CSP: las teselas de Esri deben estar permitidas.
CSP=$(curl -s -D - -o /dev/null "$BASE/health" | grep -i '^content-security-policy:' | tr -d '\r')
echo "$CSP" | grep -q 'server.arcgisonline.com' && ok "la CSP permite las teselas de Esri" || bad "la CSP permite las teselas de Esri — $CSP"
echo "$CSP" | grep -q "script-src 'self'" && ok "la CSP sigue limitando los scripts a 'self'" || bad "la CSP sigue limitando los scripts a 'self' — $CSP"
# Frontend compilado: mapa y guía en el bundle.
APPJS=$(curl -s "$BASE/app.js")
echo "$APPJS" | grep -q 'server.arcgisonline.com' && ok "app.js incluye las teselas de Esri (Leaflet)" || bad "app.js incluye las teselas de Esri (Leaflet)"
echo "$APPJS" | grep -q 'basemaps.cartocdn.com' && bad "app.js aún menciona CARTO (proveedor retirado)" || ok "app.js ya no menciona CARTO"
echo "$APPJS" | grep -q 'route-map' && ok "app.js incluye el contenedor del mapa" || bad "app.js incluye el contenedor del mapa"
echo "$APPJS" | grep -q 'Gu' && ok "app.js incluye la sección de guía" || bad "app.js incluye la sección de guía"
STYLES=$(curl -s "$BASE/styles.css")
echo "$STYLES" | grep -q 'leaflet-container' && ok "styles.css incluye el CSS de Leaflet" || bad "styles.css incluye el CSS de Leaflet"
echo "$STYLES" | grep -q 'route-map' && ok "styles.css incluye el estilo del mapa" || bad "styles.css incluye el estilo del mapa"
MARKER_FILE=$(echo "$APPJS" | grep -o '/marker-icon-[A-Za-z0-9]*\.png' | head -n1)
[ -n "$MARKER_FILE" ] && MARKER_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$MARKER_FILE") || MARKER_CODE="000"
[ "$MARKER_CODE" = "200" ] && ok "el icono del marcador de Leaflet se sirve en $MARKER_FILE" || bad "el icono del marcador de Leaflet se sirve (esperado 200, obtenido $MARKER_CODE)"

echo "== 19. Contenido bilingüe (v0.6.0) =="
# La ruta Montseny creada en la sección 4 no tiene catalán todavía.
call GET "/routes/$ROUTE3"
expect_field '.descriptionCa' 'null' "ruta sin catalán -> descriptionCa null"
expect_field '.guideCa' 'null' "ruta sin guía en catalán -> guideCa null"
# PATCH con la descripción y la guía en catalán.
call PATCH "/routes/$ROUTE3" "$TOKEN_ORG" '{"descriptionCa":"Ruta al Turó de l'"'"'Home, sostre del Montseny, per fagedes i crestes.","guideCa":"Com arribar-hi: amb cotxe per la BV-5114 des de Sant Celoni."}'
expect_code 200 "PATCH con descriptionCa y guideCa"
expect_field '.descriptionCa' "Ruta al Turó de l'Home, sostre del Montseny, per fagedes i crestes." "descriptionCa guardada"
expect_field '.guideCa' "Com arribar-hi: amb cotxe per la BV-5114 des de Sant Celoni." "guideCa guardada"
expect_field '.description' "Ruta al Turó de l'Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo." "la descripción en español queda igual"
# La búsqueda encuentra la ruta por una palabra solo en catalán.
call GET "/routes?q=fagedes"
expect_field '.total' '1' "q=fagedes encuentra la ruta por descriptionCa"
# Crear con catalán desde el principio.
call POST /routes "$TOKEN_ORG" '{"title":"Collserola: ruta bilingüe","description":"Ruta de prueba bilingüe.","descriptionCa":"Ruta de prova bilingüe.","zone":"Collserola","distanceKm":5,"elevationM":100,"durationMin":120,"difficulty":"FACIL","terrainType":"Sendero","guideCa":"Guia en català."}'
expect_code 201 "crear ruta con descriptionCa y guideCa"
ROUTE_CA=$(echo "$BODY" | jq -r '.id')
expect_field '.descriptionCa' 'Ruta de prova bilingüe.' "descriptionCa al crear"
# Quedada con descripción en catalán.
call POST /meetups "$TOKEN_ORG" "{\"routeId\":\"$ROUTE1\",\"dateTime\":\"$MEETUP_DATE\",\"meetingPoint\":\"Parada FGC Tibidabo, Barcelona\",\"totalSpots\":2,\"description\":\"Quedada por Collserola. Ritmo tranquilo.\",\"descriptionCa\":\"Trobada per Collserola. Ritme tranquil.\"}"
expect_code 201 "crear quedada con descriptionCa"
MEETUP_CA=$(echo "$BODY" | jq -r '.id')
expect_field '.descriptionCa' 'Trobada per Collserola. Ritme tranquil.' "descriptionCa de la quedada"
call PATCH "/meetups/$MEETUP_CA" "$TOKEN_ORG" '{"descriptionCa":"Trobada actualitzada."}'
expect_code 200 "PATCH de la quedada con descriptionCa"
expect_field '.descriptionCa' 'Trobada actualitzada.' "descriptionCa actualizada"
# El bundle compilado trae el diccionario en catalán.
echo "$APPJS" | grep -q 'Trobades' && ok "app.js incluye el catalán (Trobades)" || bad "app.js incluye el catalán (Trobades)"
echo "$APPJS" | grep -q 'sendera.language' && ok "app.js incluye el selector de idioma" || bad "app.js incluye el selector de idioma"

echo "== 20. Registro como organizador y organizador en quedada ajena =="
call POST /auth/register '' '{"name":"Carla Roca","email":"carla@sendera.test","password":"'"$E2E_PASSWORD"'","role":"ORGANIZER"}'
expect_code 201 "registro ORGANIZER Carla"
expect_field '.user.role' 'ORGANIZER' "Carla nace ORGANIZER"
TOKEN_CARLA=$(echo "$BODY" | jq -r '.token')
call POST /auth/register '' '{"name":"Marc Soler","email":"marc@sendera.test","password":"'"$E2E_PASSWORD"'"}'
expect_code 201 "registro sin rol"
expect_field '.user.role' 'PARTICIPANT' "sin rol -> PARTICIPANT por defecto"
call POST /auth/register '' '{"name":"Admin Falso","email":"falso@sendera.test","password":"'"$E2E_PASSWORD"'","role":"ADMIN"}'
expect_code 400 "registro con role ADMIN -> 400"
# Carla crea ruta y quedada de 1 plaza; Núria (organizadora) se apunta.
call POST /routes "$TOKEN_CARLA" '{"title":"Collserola: ruta de Carla","description":"Ruta de prueba de Carla.","zone":"Collserola","distanceKm":6,"elevationM":150,"durationMin":150,"difficulty":"FACIL","terrainType":"Sendero"}'
expect_code 201 "Carla crea una ruta"
ROUTE_CARLA=$(echo "$BODY" | jq -r '.id')
call POST /meetups "$TOKEN_CARLA" "{\"routeId\":\"$ROUTE_CARLA\",\"dateTime\":\"$MEETUP_DATE\",\"meetingPoint\":\"Parada FGC Tibidabo, Barcelona\",\"totalSpots\":1,\"description\":\"Quedada de Carla.\"}"
expect_code 201 "Carla crea una quedada (1 plaza)"
MEETUP_CARLA=$(echo "$BODY" | jq -r '.id')
call POST "/meetups/$MEETUP_CARLA/registrations" "$TOKEN_NURIA"
expect_code 201 "Núria (organizadora) se apunta a la quedada de Carla"
expect_field '.status' 'CONFIRMADA' "Núria CONFIRMADA en quedada ajena"
# Con la quedada completa, Marta (organizadora) entra en lista de espera.
call POST "/meetups/$MEETUP_CARLA/registrations" "$TOKEN_ORG"
expect_code 201 "Marta se apunta a la quedada completa de Carla"
expect_field '.status' 'LISTA_ESPERA' "Marta LISTA_ESPERA en quedada ajena"
# El bundle compilado trae el selector de rol del registro.
echo "$APPJS" | grep -q 'Tu papel en Sendera' && ok "app.js incluye el selector de rol del registro" || bad "app.js incluye el selector de rol del registro"
echo "$APPJS" | grep -q 'Organizar quedadas' && ok "app.js incluye la opción de organizar" || bad "app.js incluye la opción de organizar"

echo ""
echo "Resultado: $PASS PASS, $FAIL FAIL"
[ "$FAIL" -eq 0 ]
