#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
finanzas_container="easy-finanzas-web-smoke-$$"
finanzas_cleanup() {
  finanzas_status=$?
  if [[ "$finanzas_status" != 0 ]]; then
    printf '%s\n' 'Falló la verificación Docker del frontend. Últimos registros:' >&2
    docker logs --tail 40 "$finanzas_container" >&2 2>/dev/null || true
  fi
  docker stop "$finanzas_container" >/dev/null 2>&1 || true
}
trap finanzas_cleanup EXIT
docker build --build-arg VITE_API_URL=/api --tag easy-finanzas-web:smoke .
docker run --rm -d --name "$finanzas_container" -p 127.0.0.1::8080 easy-finanzas-web:smoke >/dev/null
finanzas_address=$(docker port "$finanzas_container" 8080/tcp)
finanzas_url="http://127.0.0.1:${finanzas_address##*:}"
for finanzas_attempt in {1..60}; do
  if curl --fail --silent --max-time 1 "$finanzas_url/login" >/dev/null; then break; fi
  sleep 0.25
done
finanzas_html=$(curl --fail --silent --max-time 5 "$finanzas_url/clientes")
[[ "$finanzas_html" == *'id="root"'* ]]
docker exec "$finanzas_container" sh -c 'test ! -f /usr/share/nginx/html/.env'
test "$(docker exec "$finanzas_container" id -u)" != 0
for finanzas_path in /login /clientes /trabajos /abonos /cuentas /gastos /transferencias /transacciones /deudas /prestamos /tarjetas /cotizaciones /historial /reportes /actividad-economica /usuarios /assets/no-existe.js; do
  finanzas_headers=$(curl --silent --show-error --head --max-time 5 "$finanzas_url$finanzas_path")
  [[ "$finanzas_headers" == *'X-Content-Type-Options: nosniff'* ]]
  [[ "$finanzas_headers" == *'Referrer-Policy: strict-origin-when-cross-origin'* ]]
  [[ "$finanzas_headers" == *'Content-Security-Policy:'* ]]
done
finanzas_api_status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' --max-time 5 "$finanzas_url/api/auth/me")
[[ "$finanzas_api_status" == 503 ]] || { printf 'API ausente: se esperaba HTTP 503, se recibió %s.\n' "$finanzas_api_status" >&2; exit 1; }
printf '%s\n' 'Frontend Docker verificado de forma independiente; rutas SPA correctas.'
