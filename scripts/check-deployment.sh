#!/usr/bin/env bash
set -euo pipefail
finanzas_web_url=${1:?Indica la URL pública del frontend}
finanzas_web_url=${finanzas_web_url%/}
finanzas_headers=$(curl --fail --silent --show-error --head --max-time 15 "$finanzas_web_url/login")
[[ "${finanzas_headers,,}" == *'x-content-type-options: nosniff'* ]]
[[ "${finanzas_headers,,}" == *'content-security-policy:'* ]]
finanzas_code=$(curl --silent --show-error --max-time 15 --output /dev/null --write-out '%{http_code}' \
  --request POST --header 'X-EasyFinanzas-Client: web' --header "Origin: $finanzas_web_url" "$finanzas_web_url/api/auth/refresh")
[[ "$finanzas_code" == 401 ]] || { printf '%s\n' 'El proxy no devolvió la respuesta esperada de autenticación.' >&2; exit 1; }
finanzas_code=$(curl --silent --show-error --max-time 15 --output /dev/null --write-out '%{http_code}' \
  --request POST --header 'X-EasyFinanzas-Client: web' --header 'Origin: https://origen-no-autorizado.example.test' "$finanzas_web_url/api/auth/refresh")
[[ "$finanzas_code" == 403 ]]
printf '%s\n' 'Frontend, cabeceras, proxy y protección de origen disponibles; sin usar credenciales.'
