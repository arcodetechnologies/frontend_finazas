#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
finanzas_container='easy-finanzas-web-local'
if ! docker container inspect "$finanzas_container" >/dev/null 2>&1; then
  printf '%s\n' 'No hay un contenedor local del frontend.'
  exit 0
fi
finanzas_owner=$(docker inspect --format '{{index .Config.Labels "com.easyfinanzas.project"}}' "$finanzas_container")
[[ "$finanzas_owner" == "$PWD" ]] || { printf '%s\n' 'El contenedor pertenece a otro proyecto; no se detuvo.' >&2; exit 1; }
docker stop "$finanzas_container" >/dev/null
docker rm "$finanzas_container" >/dev/null
printf '%s\n' 'Frontend local detenido.'
