#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
finanzas_container='easy-finanzas-web-local'
finanzas_image='easy-finanzas-web:local'
finanzas_url='http://localhost:5173'
finanzas_api_upstream=${LOCAL_API_UPSTREAM:-http://easy-finanzas-api-local:8080}
finanzas_network='easy-finanzas-local'
if ! docker network inspect "$finanzas_network" >/dev/null 2>&1; then
  docker network create --label "com.easyfinanzas.workspace=$(dirname "$PWD")" "$finanzas_network" >/dev/null
fi
[[ "$(docker network inspect --format '{{index .Labels "com.easyfinanzas.workspace"}}' "$finanzas_network")" == "$(dirname "$PWD")" ]] || { printf '%s\n' 'La red local pertenece a otro proyecto.' >&2; exit 1; }
mkdir -p artifacts
if docker container inspect "$finanzas_container" >/dev/null 2>&1; then
  finanzas_owner=$(docker inspect --format '{{index .Config.Labels "com.easyfinanzas.project"}}' "$finanzas_container")
  [[ "$finanzas_owner" == "$PWD" ]] || { printf '%s\n' 'Ese nombre pertenece a otro contenedor; no se modificó.' >&2; exit 1; }
  if [[ "$(docker inspect --format '{{.State.Running}}' "$finanzas_container")" != true ]]; then
    docker rm "$finanzas_container" >/dev/null
  fi
fi
if ! docker container inspect "$finanzas_container" >/dev/null 2>&1; then
  printf '%s\n' 'Preparando el contenedor independiente del frontend...'
  if ! docker build --build-arg VITE_API_URL=/api --tag "$finanzas_image" . > artifacts/frontend-image.log 2>&1; then
    tail -n 30 artifacts/frontend-image.log >&2
    exit 1
  fi
  docker run --detach --name "$finanzas_container" --label "com.easyfinanzas.project=$PWD" \
    --network "$finanzas_network" --env "API_UPSTREAM=$finanzas_api_upstream" \
    --publish 127.0.0.1:5173:8080 "$finanzas_image" >/dev/null
fi
for finanzas_attempt in {1..60}; do
  if curl --fail --silent --max-time 1 "$finanzas_url/login" >/dev/null; then
    printf '%s\n' "Frontend disponible en $finanzas_url/login." \
      "Registro: docker logs -f $finanzas_container" 'Para detenerlo: bash scripts/stop-local.sh'
    exit 0
  fi
  sleep 0.5
done
docker logs --tail 30 "$finanzas_container" >&2
exit 1
