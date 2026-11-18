#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
finanzas_network='easy-finanzas-review'
finanzas_container='easy-finanzas-web-review'
finanzas_image='easy-finanzas-web:review'
finanzas_owner="$(dirname "$PWD")"
mkdir -p artifacts
if ! docker network inspect "$finanzas_network" >/dev/null 2>&1; then
  docker network create --label "com.easyfinanzas.workspace=$finanzas_owner" "$finanzas_network" >/dev/null
fi
[[ "$(docker network inspect --format '{{index .Labels "com.easyfinanzas.workspace"}}' "$finanzas_network")" == "$finanzas_owner" ]] || { printf '%s\n' 'La red de revisión pertenece a otro proyecto.' >&2; exit 1; }
if docker inspect "$finanzas_container" >/dev/null 2>&1; then
  [[ "$(docker inspect --format '{{index .Config.Labels "com.easyfinanzas.project"}}' "$finanzas_container")" == "$PWD" ]] || { printf '%s\n' 'El contenedor de revisión pertenece a otro proyecto.' >&2; exit 1; }
fi
if ! docker build --build-arg VITE_API_URL=/api --tag "$finanzas_image" . > artifacts/review-web-build.log 2>&1; then tail -n 30 artifacts/review-web-build.log; exit 1; fi
if docker inspect "$finanzas_container" >/dev/null 2>&1; then docker rm --force "$finanzas_container" >/dev/null; fi
docker run --detach --name "$finanzas_container" --network "$finanzas_network" --label "com.easyfinanzas.project=$PWD" \
  --env API_UPSTREAM=http://easy-finanzas-api-review:8080 --publish 127.0.0.1:5183:8080 "$finanzas_image" >/dev/null
for finanzas_attempt in {1..60}; do
  if curl --fail --silent --max-time 2 http://127.0.0.1:5183/login >/dev/null; then
    printf '%s\n' 'Frontend de revisión listo en http://127.0.0.1:5183/login.' 'El backend se levanta aparte desde su repositorio.'
    exit 0
  fi
  sleep 0.5
done
docker logs --tail 30 "$finanzas_container" >&2
exit 1
