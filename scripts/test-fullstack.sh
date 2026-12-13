#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
finanzas_backend=$(cd "${1:-${EASY_FINANZAS_BACKEND_DIR:-../backend_finanzas}}" && pwd)
if [[ "$#" -gt 0 ]]; then shift; fi
[[ -f "$finanzas_backend/EasyFinanzas.Api.csproj" ]] || { printf '%s\n' 'Indica el checkout independiente del backend.' >&2; exit 1; }
finanzas_prefix="easy-finanzas-e2e-$$"
finanzas_network="$finanzas_prefix-net"
finanzas_db="$finanzas_prefix-db"
finanzas_api="$finanzas_prefix-api"
finanzas_web="$finanzas_prefix-web"
finanzas_api_image="$finanzas_prefix-api:local"
finanzas_web_image="$finanzas_prefix-web:local"
mkdir -p artifacts
finanzas_cleanup() {
  if [[ "$?" != 0 ]]; then docker logs --tail 40 "$finanzas_api" 2>/dev/null || true; fi
  docker rm --force --volumes "$finanzas_web" "$finanzas_api" "$finanzas_db" >/dev/null 2>&1 || true
  docker network rm "$finanzas_network" >/dev/null 2>&1 || true
  docker image rm "$finanzas_api_image" "$finanzas_web_image" >/dev/null 2>&1 || true
}
trap finanzas_cleanup EXIT
docker network create "$finanzas_network" >/dev/null
if ! docker build --tag "$finanzas_api_image" "$finanzas_backend" > artifacts/fullstack-api-build.log 2>&1; then tail -n 30 artifacts/fullstack-api-build.log; exit 1; fi
if ! docker build --build-arg VITE_API_URL=/api --tag "$finanzas_web_image" . > artifacts/fullstack-web-build.log 2>&1; then tail -n 30 artifacts/fullstack-web-build.log; exit 1; fi
docker run --detach --name "$finanzas_db" --network "$finanzas_network" \
  --env POSTGRES_PASSWORD=local-e2e-only --env POSTGRES_DB=easy_finanzas_e2e postgres:18-alpine >/dev/null
for finanzas_attempt in {1..60}; do
  if docker exec "$finanzas_db" pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 0.5
done
docker run --detach --name "$finanzas_web" --network "$finanzas_network" \
  --env "API_UPSTREAM=http://$finanzas_api:8080" --publish 127.0.0.1::8080 "$finanzas_web_image" >/dev/null
finanzas_address=$(docker port "$finanzas_web" 8080/tcp)
finanzas_url="http://127.0.0.1:${finanzas_address##*:}"
finanzas_secret=$(openssl rand -hex 32)
finanzas_api_env=(--env "ConnectionStrings__DefaultConnection=Host=$finanzas_db;Database=easy_finanzas_e2e;Username=postgres;Password=local-e2e-only" \
  --env "Jwt__Secret=$finanzas_secret" --env "Cors__FrontendOrigin=$finanzas_url" \
  --env LoginProtection__AttemptsPerEmail=100 --env LoginProtection__RequestsPerIp=1000)
# No lee .env. Solo el PostgreSQL recién creado, aislado en esta red y sin puerto publicado.
docker run --rm --network "$finanzas_network" "${finanzas_api_env[@]}" "$finanzas_api_image" --migrate > artifacts/fullstack-migrate.log 2>&1
docker exec -i "$finanzas_db" psql -v ON_ERROR_STOP=1 -U postgres -d easy_finanzas_e2e > artifacts/fullstack-seed.log <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
INSERT INTO roles (nombre) VALUES ('Admin'), ('User');
INSERT INTO usuarios (rol_id, nombre_completo, email, password_hash)
SELECT id, 'Admin Integración', 'admin@e2e.example.test', crypt('PruebaIntegrada123!', gen_salt('bf', 4)) FROM roles WHERE nombre='Admin';
INSERT INTO usuarios (rol_id, nombre_completo, email, password_hash)
SELECT id, 'Usuario Consulta', 'user@e2e.example.test', crypt('ConsultaIntegrada123!', gen_salt('bf', 4)) FROM roles WHERE nombre='User';
SQL
docker run --detach --name "$finanzas_api" --network "$finanzas_network" "${finanzas_api_env[@]}" "$finanzas_api_image" >/dev/null
finanzas_ready=false
for finanzas_attempt in {1..60}; do
  if docker exec "$finanzas_web" wget -q -O /dev/null "http://$finanzas_api:8080/health/ready" 2>/dev/null; then finanzas_ready=true; break; fi
  sleep 0.5
done
[[ "$finanzas_ready" == true ]] || { printf '%s\n' 'El entorno integrado no está listo.' >&2; exit 1; }
E2E_BASE_URL="$finanzas_url" npx playwright test --config playwright.fullstack.config.ts "$@"
# Comprueba que readiness detecta una caída real de PostgreSQL y liveness conserva su significado.
docker stop "$finanzas_db" >/dev/null
docker exec "$finanzas_web" wget -q -O /dev/null "http://$finanzas_api:8080/health"
if docker exec "$finanzas_web" wget -q -O /dev/null "http://$finanzas_api:8080/health/ready" 2>/dev/null; then
  printf '%s\n' 'Readiness no detectó la caída de PostgreSQL.' >&2; exit 1
fi
printf '%s\n' 'Integración real verificada; base y contenedores temporales eliminados al salir.'
